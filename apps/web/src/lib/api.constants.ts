export const API_BASE_URL = import.meta.env.VITE_API_URL ?? '';
export const CONTENT_TYPE_HEADER = 'Content-Type';
export { JSON_MEDIA_TYPE } from '@warehouse/shared';
export const INVALID_API_RESPONSE_MESSAGE = 'Invalid API response. Refresh before retrying.';

export const HTTP_STATUS = { UNAUTHORIZED: 401 } as const;

export const API_PATH = {
  CURRENT_USER: '/api/auth/me',
  LOGIN: '/api/auth/login',
  LOGOUT: '/api/auth/logout',
  DEMO_STATUS: '/api/demo/status',
  DEMO_LOGIN: '/api/demo/login',
  LOCATIONS: '/api/locations',
  ITEMS: '/api/items',
  ITEM_LEVEL: '/api/items/level',
  ITEM_PARENT_OPTIONS_PAGE: '/api/items/parent-options/page',
  ITEM_MOVE_OPTIONS: '/api/items/move-options',
  ITEM_MOVE_OPTIONS_PAGE: '/api/items/move-options/page',
  STOCK_MOVES: '/api/stock-moves',
  STOCK_MOVES_PAGE: '/api/stock-moves/page',
} as const;
