export const THEME = {
  LIGHT: 'light',
  DARK: 'dark',
  SYSTEM: 'system',
} as const;

export const themes = Object.values(THEME);
export type Theme = (typeof themes)[number];
export const DEFAULT_THEME: Theme = THEME.SYSTEM;
export const THEME_STORAGE_KEY = 'warehouse.theme';
export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
