export const OPENAPI_PATH = '/api/openapi.json';
export const SWAGGER_UI_PATH = '/api/docs';

export const SWAGGER_UI_ASSETS = [
  'swagger-ui.css',
  'swagger-ui-bundle.js',
] as const;

export const SWAGGER_UI_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
].join('; ');

export const SWAGGER_UI_OPTIONS = {
  url: OPENAPI_PATH,
  dom_id: '#swagger-ui',
  deepLinking: true,
  validatorUrl: null,
  supportedSubmitMethods: ['get'],
  queryConfigEnabled: false,
  persistAuthorization: false,
  withCredentials: true,
};
