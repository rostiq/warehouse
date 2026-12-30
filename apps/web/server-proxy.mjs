import { HTTP_SECURITY_HEADERS } from '@warehouse/shared';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { HOP_BY_HOP_HEADERS } from './server.constants.mjs';

export function parseApiOrigin(value) {
  try {
    const url = new URL(value);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash
    ) return null;
    return url;
  } catch {
    return null;
  }
}

function connectionOptions(headers) {
  return (headers.connection ?? '').split(',').map((value) => value.trim().toLowerCase());
}

function forwardingHeaders(headers, { fromClient = false } = {}) {
  const excluded = new Set([...HOP_BY_HOP_HEADERS, ...connectionOptions(headers)]);
  return Object.fromEntries(Object.entries(headers).filter(([name]) =>
    !excluded.has(name) &&
    !(fromClient && (name === 'forwarded' || name.startsWith('x-forwarded-'))),
  ));
}

function gatewayError(res, status, message) {
  if (res.destroyed || res.writableEnded) return;
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify({ error: message }));
}

export function proxyToApi(req, res, origin, upstreamTimeout) {
  if (!origin) {
    req.resume();
    gatewayError(res, 502, 'API origin is unavailable');
    return;
  }

  if (
    connectionOptions(req.headers).includes('content-length') ||
    (req.headers['transfer-encoding'] && req.headers['transfer-encoding'].toLowerCase() !== 'chunked')
  ) {
    req.resume();
    gatewayError(res, 400, 'Invalid request framing');
    return;
  }

  const headers = forwardingHeaders(req.headers, { fromClient: true });
  headers.host = origin.host;
  if (req.headers['transfer-encoding']) headers['transfer-encoding'] = 'chunked';
  const requestFn = origin.protocol === 'https:' ? httpsRequest : httpRequest;
  const upstream = requestFn(origin, {
    method: req.method,
    path: req.url,
    headers,
  });

  const fail = (status, message) => {
    req.unpipe(upstream);
    req.resume();
    gatewayError(res, status, message);
    upstream.destroy();
  };

  const deadline = setTimeout(() => fail(504, 'Gateway timeout'), upstreamTimeout);
  deadline.unref();

  upstream.on('response', (response) => {
    response.on('error', () => fail(502, 'Bad gateway'));
    response.on('close', () => {
      if (!response.complete) fail(502, 'Bad gateway');
    });

    if (res.destroyed || res.writableEnded) {
      response.destroy();
      return;
    }
    if (
      connectionOptions(response.headers).includes('content-length') ||
      (response.headers['transfer-encoding'] && response.headers['transfer-encoding'].toLowerCase() !== 'chunked')
    ) {
      response.destroy();
      fail(502, 'Bad gateway');
      return;
    }

    const responseHeaders = forwardingHeaders(response.headers);
    for (const [name, value] of Object.entries(HTTP_SECURITY_HEADERS)) {
      responseHeaders[name.toLowerCase()] = value;
    }
    res.writeHead(response.statusCode ?? 502, responseHeaders);
    response.pipe(res);
  });

  upstream.on('error', () => fail(502, 'Bad gateway'));
  req.on('error', () => upstream.destroy());
  req.on('aborted', () => upstream.destroy());
  res.on('close', () => {
    clearTimeout(deadline);
    if (!res.writableFinished || !upstream.writableFinished) upstream.destroy();
  });
  req.pipe(upstream);
}
