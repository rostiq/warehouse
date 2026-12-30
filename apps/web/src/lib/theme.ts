import { createContext, useContext } from 'react';

import { DEFAULT_THEME, DARK_MEDIA_QUERY, THEME, THEME_STORAGE_KEY, themes, type Theme } from './theme.constants';

export function isTheme(value: unknown): value is Theme {
  return themes.some((theme) => theme === value);
}

export function parseTheme(value: unknown): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}

export function readTheme(): Theme {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme: Theme): void {
  const dark = theme === THEME.DARK || (theme === THEME.SYSTEM && window.matchMedia(DARK_MEDIA_QUERY).matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.theme = theme;
}

interface ThemeContextValue {
  theme: Theme;
  selectTheme: (theme: Theme) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('ThemeProvider is required');
  return context;
}
