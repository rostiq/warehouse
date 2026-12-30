import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { RequestHandler } from 'express';
import { OPENAPI_PATH, SWAGGER_UI_PATH } from '../lib/swagger-ui-config.js';

const UNKNOWN_ROUTE = 'other';

export function createRequestLog(documentedPaths: readonly string[]): RequestHandler {
  const knownPaths = new Set([...documentedPaths, OPENAPI_PATH, SWAGGER_UI_PATH]);
  return (req, res, next) => {
    const requestId = randomUUID();
    const started = performance.now();
    const path = req.path.replace(/\/+$/, '') || '/';
    const route = knownPaths.has(path)
      ? path
      : path.startsWith(SWAGGER_UI_PATH + '/') ? SWAGGER_UI_PATH : UNKNOWN_ROUTE;
    res.setHeader('X-Request-Id', requestId);
    res.locals.requestId = requestId;

    res.once('finish', () => {
      const status = res.statusCode;
      const event = {
        event: 'http_request',
        requestId,
        method: req.method,
        route,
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
}
