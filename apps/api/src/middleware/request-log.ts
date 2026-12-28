import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { RequestHandler } from 'express';

export const requestLog: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  const started = performance.now();
  res.setHeader('X-Request-Id', requestId);
  res.locals.requestId = requestId;

  res.once('finish', () => {
    const status = res.statusCode;
    const event = {
      event: 'http_request',
      requestId,
      method: req.method,
      status,
      durationMs: Math.round(performance.now() - started),
    };
    const message = JSON.stringify(event);
    if (status >= 500) {
      console.error(message);
    } else {
      console.log(message);
    }
  });

  next();
};
