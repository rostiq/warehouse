import { z } from 'zod';
import {
  ApiErrorResponseSchema,
  CreateItemSchema,
  CreateLocationSchema,
  CreateStockMoveSchema,
  CreateUserSchema,
  LoginSchema,
  UserResponseSchema,
  UsersResponseSchema,
  LocationResponseSchema,
  LocationsResponseSchema,
  ItemResponseSchema,
  ItemsResponseSchema,
  ItemLevelResponseSchema,
  ItemParentOptionsResponseSchema,
  ItemParentOptionsPageResponseSchema,
  ItemMoveOptionsPageResponseSchema,
  ItemMoveOptionResponseSchema,
  CURSOR_PAGE_SIZE,
  ITEM_SEARCH_MAX_LENGTH,
  StockMoveResponseSchema,
  StockMovesResponseSchema,
  StockMovesPageResponseSchema,
  OkResponseSchema,
} from '@warehouse/shared';

function schema(value: z.ZodType, io: 'input' | 'output' = 'output') {
  const { $schema: _dialect, ...result } = z.toJSONSchema(value, { io });
  return result;
}

function ref(name: string) {
  return { $ref: `#/components/schemas/${name}` };
}

function jsonResponse(description: string, name: string) {
  return { description, content: { 'application/json': { schema: ref(name) } } };
}

function requestBody(name: string) {
  return { required: true, content: { 'application/json': { schema: ref(name) } } };
}

function errors(...codes: number[]) {
  const descriptions: Record<number, string> = {
    400: 'Invalid request or domain rule violation',
    401: 'Authentication required or invalid credentials',
    403: 'Insufficient permissions, inactive account or rejected request origin',
    404: 'Related record not found',
    409: 'Unique value already exists',
    413: 'Request JSON exceeds configured size limit',
    500: 'Internal server error',
    503: 'Database unavailable',
  };
  return Object.fromEntries(codes.map((code) => [
    String(code), jsonResponse(descriptions[code], 'Error'),
  ]));
}

const anonymous = { security: [] };
const itemSearchParameter = { name: 'search', in: 'query', schema: { type: 'string', minLength: 1, maxLength: ITEM_SEARCH_MAX_LENGTH } };
const queryParameters = [
  { name: 'locationId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  itemSearchParameter,
];

const cursorParameters = [
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: CURSOR_PAGE_SIZE.MAX, default: CURSOR_PAGE_SIZE.DEFAULT } },
  { name: 'afterCreatedAt', in: 'query', description: 'Pair with afterId from nextCursor.', schema: { type: 'string', format: 'date-time' } },
  { name: 'afterId', in: 'query', description: 'Pair with afterCreatedAt from nextCursor.', schema: { type: 'string', format: 'uuid' } },
];

const itemLevelParameters = [
  { name: 'parentItemId', in: 'query', description: 'Omit to list matching roots; set to a matching item ID to list its matching direct children.', schema: { type: 'string', format: 'uuid' } },
  ...queryParameters,
  ...cursorParameters,
];

export function createOpenApiDocument() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Warehouse ERP API',
      version: '1.0.0',
      description: 'Mutating requests from browsers require a trusted origin; non-browser clients without origin headers must send application/json. Inventory catalog, location hierarchy, session authentication, and stock movement history. Swagger UI supports read-only requests; to use protected endpoints, [sign in](/login) in the same browser first.',
    },
    servers: [{ url: '/api' }],
    security: [{ sessionCookie: [] }],
    paths: {
      '/health': { get: { ...anonymous, summary: 'Process liveness', responses: { 200: jsonResponse('Alive', 'Ok') } } },
      '/ready': { get: { ...anonymous, summary: 'Database readiness', responses: { 200: jsonResponse('Ready', 'Ok'), ...errors(503) } } },
      '/auth/login': { post: {
        ...anonymous, summary: 'Create a session', requestBody: requestBody('Login'),
        responses: {
          200: { ...jsonResponse('Authenticated; sets httpOnly session cookie', 'UserResponse'),
            headers: { 'Set-Cookie': { schema: { type: 'string' } } } },
          ...errors(400, 401, 403, 413, 500),
          429: { ...jsonResponse('Login attempt or concurrent authentication limit reached', 'Error'), headers: { 'Retry-After': { schema: { type: 'integer' } } } },
        },
      } },
      '/auth/logout': { post: { ...anonymous, summary: 'Clear session cookie', responses: { 200: jsonResponse('Logged out', 'Ok'), ...errors(403, 413) } } },
      '/auth/me': { get: { summary: 'Current user', responses: { 200: jsonResponse('Current user', 'UserResponse'), ...errors(401, 500) } } },
      '/users': {
        get: { summary: 'List users (admin)', responses: { 200: jsonResponse('Users', 'UsersResponse'), ...errors(401, 403, 500) } },
        post: { summary: 'Create user (admin)', requestBody: requestBody('CreateUser'), responses: { 201: jsonResponse('Created', 'UserResponse'), ...errors(400, 401, 403, 409, 413, 500) } },
      },
      '/locations': {
        get: { summary: 'List storage locations', responses: { 200: jsonResponse('Locations', 'LocationsResponse'), ...errors(401, 500) } },
        post: { summary: 'Create location (admin or manager)', requestBody: requestBody('CreateLocation'), responses: { 201: jsonResponse('Created', 'LocationResponse'), ...errors(400, 401, 403, 404, 409, 413, 500) } },
      },
      '/items': {
        get: { summary: 'List inventory', parameters: queryParameters, responses: { 200: jsonResponse('Items', 'ItemsResponse'), ...errors(400, 401, 500) } },
        post: { summary: 'Create item (admin or manager)', requestBody: requestBody('CreateItem'), responses: { 201: jsonResponse('Created', 'ItemResponse'), ...errors(400, 401, 403, 404, 409, 413, 500) } },
      },
      '/items/parent-options': {
        get: {
          summary: 'List parent item choices (admin or manager)',
          responses: { 200: jsonResponse('Parent item labels', 'ItemParentOptionsResponse'), ...errors(401, 403, 500) },
        },
      },
      '/items/parent-options/page': {
        get: {
          summary: 'Page parent item choices (admin or manager)',
          description: 'Filter by SKU or name; pass both nextCursor fields to continue the same search.',
          parameters: [itemSearchParameter, ...cursorParameters],
          responses: { 200: jsonResponse('Parent item choices page', 'ItemParentOptionsPageResponse'), ...errors(400, 401, 403, 500) },
        },
      },
      '/items/move-options/page': {
        get: {
          summary: 'Page compact stock movement item choices',
          description: 'Filter by SKU or name; continue with both nextCursor fields.',
          parameters: [itemSearchParameter, ...cursorParameters],
          responses: { 200: jsonResponse('Movement choices page', 'ItemMoveOptionsPageResponse'), ...errors(400, 401, 500) },
        },
      },
      '/items/move-options/{id}': {
        get: {
          summary: 'Read current stock movement item choice',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { 200: jsonResponse('Movement item choice', 'ItemMoveOptionResponse'), ...errors(400, 401, 404, 500) },
        },
      },
      '/items/level': {
        get: {
          summary: 'Page one inventory hierarchy level',
          description: 'Returns matching roots or direct children, newest first with ID as a tie-breaker. A matching item with no matching immediate parent is a root. Keep filters and both nextCursor fields when continuing the same level.',
          parameters: itemLevelParameters,
          responses: { 200: jsonResponse('Item level', 'ItemLevelResponse'), ...errors(400, 401, 500) },
        },
      },
      '/stock-moves/page': {
        get: {
          summary: 'Page stock movement history',
          description: 'Newest first with ID as a tie-breaker. Pass both nextCursor fields to continue.',
          parameters: cursorParameters,
          responses: { 200: jsonResponse('History page', 'StockMovesPageResponse'), ...errors(400, 401, 500) },
        },
      },
      '/stock-moves': {
        get: { summary: 'List stock movement history', responses: { 200: jsonResponse('History', 'StockMovesResponse'), ...errors(401, 500) } },
        post: {
          summary: 'Record receipt, dispatch or transfer',
          description: 'At least one endpoint is required; source and destination must differ. A dispatch cannot exceed available stock. A transfer must move the entire positive item balance. A receipt for an item with stock must use its current location; an empty item may receive stock at another location. Supply an operationId (UUID v4) for a new movement and reuse it with the same details when retrying an uncertain result; a matching committed movement is returned without changing stock again. Reusing an ID with different details or another user returns 409.',
          requestBody: requestBody('CreateStockMove'),
          responses: { 201: jsonResponse('Movement recorded or matching prior movement returned', 'StockMoveResponse'), ...errors(400, 401, 403, 404, 409, 413, 500) },
        },
      },
    },
    components: {
      securitySchemes: { sessionCookie: { type: 'apiKey', in: 'cookie', name: 'warehouse_session' } },
      schemas: {
        Login: schema(LoginSchema, 'input'),
        CreateUser: schema(CreateUserSchema, 'input'),
        CreateLocation: schema(CreateLocationSchema, 'input'),
        CreateItem: schema(CreateItemSchema, 'input'),
        CreateStockMove: schema(CreateStockMoveSchema, 'input'),
        UserResponse: schema(UserResponseSchema),
        UsersResponse: schema(UsersResponseSchema),
        LocationResponse: schema(LocationResponseSchema),
        LocationsResponse: schema(LocationsResponseSchema),
        ItemResponse: schema(ItemResponseSchema),
        ItemsResponse: schema(ItemsResponseSchema),
        ItemLevelResponse: schema(ItemLevelResponseSchema),
        ItemParentOptionsResponse: schema(ItemParentOptionsResponseSchema),
        ItemParentOptionsPageResponse: schema(ItemParentOptionsPageResponseSchema),
        ItemMoveOptionsPageResponse: schema(ItemMoveOptionsPageResponseSchema),
        ItemMoveOptionResponse: schema(ItemMoveOptionResponseSchema),
        StockMoveResponse: schema(StockMoveResponseSchema),
        StockMovesResponse: schema(StockMovesResponseSchema),
        StockMovesPageResponse: schema(StockMovesPageResponseSchema),
        Ok: schema(OkResponseSchema),
        Error: schema(ApiErrorResponseSchema),
      },
    },
  };
}
