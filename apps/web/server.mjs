import { HTTP_SECURITY_HEADERS, WEB_CONTENT_SECURITY_POLICY } from '@warehouse/shared';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CONTENT_TYPES, MISSING_FILE_CODES, WEB_SERVER_DEFAULTS } from './server.constants.mjs';
import { parseApiOrigin, proxyToApi } from './server-proxy.mjs';

const defaultDistDir = fileURLToPath(new URL('./dist', import.meta.url));

function parsePath(target) {
  if (!target?.startsWith('/') || target.startsWith('//') || /[^\x21-\x7e]|#/.test(target)) return null;
  const rawPath = target.split('?')[0];
  if (/%2f|%5c/i.test(rawPath)) return null;

  try {
    const path = decodeURIComponent(rawPath);
    if (/[\\\x00-\x1f\x7f]/.test(path) || path.split('/').some((part) => part === '.' || part === '..')) {
      return null;
    }
    return path;
  } catch {
    return null;
  }
}

function sendText(res, status, message, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
  res.end(message);
}

async function sendFile(req, res, filePath) {
  const body = await readFile(filePath);
  const type = CONTENT_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
  res.end(req.method === 'HEAD' ? undefined : body);
}

async function serveStatic(req, res, distDir, path) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    req.resume();
    sendText(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    return;
  }

  const filePath = resolve(distDir, `.${path === '/' ? '/index.html' : path}`);
  if (filePath !== distDir && !filePath.startsWith(`${distDir}${sep}`)) {
    sendText(res, 400, 'Bad request');
    return;
  }

  try {
    await sendFile(req, res, filePath);
  } catch (error) {
    if (!MISSING_FILE_CODES.has(error.code)) {
      sendText(res, 500, 'Internal server error');
      return;
    }
    if (extname(path) || path.startsWith('/assets/')) {
      sendText(res, 404, 'Not found');
      return;
    }
    try {
      await sendFile(req, res, resolve(distDir, 'index.html'));
    } catch (fallbackError) {
      const missing = MISSING_FILE_CODES.has(fallbackError.code);
      sendText(res, missing ? 404 : 500, missing ? 'Not found' : 'Internal server error');
    }
  }
}

export function createWebServer({
  distDir = defaultDistDir,
  apiOrigin = process.env.API_ORIGIN ?? '',
  upstreamTimeout = WEB_SERVER_DEFAULTS.upstreamTimeout,
} = {}) {
  const root = resolve(distDir);
  const origin = parseApiOrigin(apiOrigin);
  return createServer({
    headersTimeout: WEB_SERVER_DEFAULTS.headersTimeout,
    requestTimeout: WEB_SERVER_DEFAULTS.requestTimeout,
  }, async (req, res) => {
    for (const [name, value] of Object.entries(HTTP_SECURITY_HEADERS)) res.setHeader(name, value);
    const path = parsePath(req.url);
    if (!path) {
      req.resume();
      sendText(res, 400, 'Bad request');
      return;
    }
    if (path === '/api' || path.startsWith('/api/')) {
      try {
        proxyToApi(req, res, origin, upstreamTimeout);
      } catch {
        req.resume();
        sendText(res, 502, 'Bad gateway');
      }
      return;
    }
    res.setHeader('Content-Security-Policy', WEB_CONTENT_SECURITY_POLICY);
    await serveStatic(req, res, root, path);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT ?? WEB_SERVER_DEFAULTS.port);
  const host = WEB_SERVER_DEFAULTS.host;
  createWebServer().listen(port, host, () => {
    console.log(`Warehouse Web listening on http://${host}:${port}`);
  });
}
