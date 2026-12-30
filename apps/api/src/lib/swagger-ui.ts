import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Router } from 'express';
import {
  SWAGGER_UI_ASSETS,
  SWAGGER_UI_CSP,
  SWAGGER_UI_OPTIONS,
  SWAGGER_UI_PATH,
} from './swagger-ui-config.js';

const require = createRequire(import.meta.url);
const assetDirectory = dirname(require.resolve('swagger-ui-dist/swagger-ui.css'));

export function createSwaggerUiRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.set('Content-Security-Policy', SWAGGER_UI_CSP);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Warehouse ERP API documentation</title>
  <link rel="stylesheet" href="${SWAGGER_UI_PATH}/${SWAGGER_UI_ASSETS[0]}">
  <script defer src="${SWAGGER_UI_PATH}/${SWAGGER_UI_ASSETS[1]}"></script>
  <script defer src="${SWAGGER_UI_PATH}/init.js"></script>
</head>
<body>
  <main id="swagger-ui"></main>
</body>
</html>`);
  });

  for (const asset of SWAGGER_UI_ASSETS) {
    router.get(`/${asset}`, (_req, res) => {
      res.set('X-Content-Type-Options', 'nosniff');
      res.sendFile(join(assetDirectory, asset));
    });
  }

  router.get('/init.js', (_req, res) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.type('js').send(`SwaggerUIBundle(${JSON.stringify(SWAGGER_UI_OPTIONS)});`);
  });

  return router;
}
