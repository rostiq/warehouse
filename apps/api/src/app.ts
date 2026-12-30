import { API_ERROR_CODE, createApiErrorResponse } from '@warehouse/shared';
import cors from 'cors';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { createOpenApiDocument } from './lib/openapi.js';
import { OPENAPI_PATH, SWAGGER_UI_PATH } from './lib/swagger-ui-config.js';
import { createSwaggerUiRouter } from './lib/swagger-ui.js';
import { API_JSON_BODY_LIMIT_BYTES, DEFAULT_WEB_ORIGIN } from './lib/security.constants.js';
import { createCsrfGuard, privateApiHeaders, securityHeaders } from './middleware/security.js';
import { createRequestLog } from './middleware/request-log.js';
import { db } from './prisma/db.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { assertSessionConfiguration } from './lib/crypto.js';
import { itemsRouter } from './routes/items.routes.js';
import { locationsRouter } from './routes/locations.routes.js';
import { stockMovesRouter } from './routes/stock-moves.routes.js';
import { usersRouter } from './routes/users.routes.js';

export function createApp(additionalOrigins: readonly string[] = []): Express {
  assertSessionConfiguration();
  const app = express();
  const openApi = createOpenApiDocument();
  app.disable('x-powered-by');
  app.use(createRequestLog(Object.keys(openApi.paths).map(path => '/api' + path)));
  app.use(securityHeaders);

  const corsOrigin = process.env.CORS_ORIGIN ?? DEFAULT_WEB_ORIGIN;
  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    }),
  );

  const mutationGuard = createCsrfGuard(new Set([corsOrigin, ...additionalOrigins]));
  const parseJson = express.json({ limit: API_JSON_BODY_LIMIT_BYTES });

  app.get('/api/health', privateApiHeaders, (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  app.get('/api/ready', privateApiHeaders, async (_req: Request, res: Response) => {
    try {
      await db.orm.public.User.select('id').first();
      res.status(200).json({ ok: true });
    } catch {
      res.status(503).json(createApiErrorResponse(API_ERROR_CODE.DATABASE_UNAVAILABLE));
    }
  });

  app.get(OPENAPI_PATH, (_req: Request, res: Response) => {
    res.status(200).json(openApi);
  });

  app.use(SWAGGER_UI_PATH, createSwaggerUiRouter());
  app.use('/api/auth', privateApiHeaders, mutationGuard, parseJson, createAuthRouter());
  app.use('/api/users', privateApiHeaders, mutationGuard, parseJson, usersRouter);
  app.use('/api/locations', privateApiHeaders, mutationGuard, parseJson, locationsRouter);
  app.use('/api/items', privateApiHeaders, mutationGuard, parseJson, itemsRouter);
  app.use('/api/stock-moves', privateApiHeaders, mutationGuard, parseJson, stockMovesRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json(createApiErrorResponse(API_ERROR_CODE.NOT_FOUND));
  });

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
      if (err instanceof Error && 'type' in err && err.type === 'entity.too.large') {
        res.status(413).json(createApiErrorResponse(API_ERROR_CODE.REQUEST_TOO_LARGE));
        return;
      }
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json(createApiErrorResponse(API_ERROR_CODE.INVALID_JSON));
        return;
      }

      console.error(JSON.stringify({
        event: 'unhandled_api_error',
        requestId: res.locals.requestId,
        errorType: err instanceof Error ? err.name : 'unknown',
      }));
      res.status(500).json(createApiErrorResponse(API_ERROR_CODE.INTERNAL_ERROR));
    },
  );

  return app;
}
