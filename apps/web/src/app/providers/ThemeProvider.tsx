import { useEffect, useState, type ReactNode } from 'react';
import { applyTheme, parseTheme, readTheme, ThemeContext } from '@/lib/theme';
import { DARK_MEDIA_QUERY, THEME, THEME_STORAGE_KEY, type Theme } from '@/lib/theme.constants';

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== THEME.SYSTEM) return;
    const media = window.matchMedia(DARK_MEDIA_QUERY);
    const handleChange = () => applyTheme(THEME.SYSTEM);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [theme]);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY || event.key === null) {
        setTheme(parseTheme(event.newValue));
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  function selectTheme(next: Theme) {
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      return;
    }
  }

  return <ThemeContext value={{ theme, selectTheme }}>{children}</ThemeContext>;
}
