import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/i18n/useLanguage';
import { useTheme } from '@/lib/theme';
import { THEME, themes } from '@/lib/theme.constants';

const themeIcons = { [THEME.LIGHT]: Sun, [THEME.DARK]: Moon, [THEME.SYSTEM]: Monitor };

export function ThemeSwitcher() {
  const { t } = useLanguage();
  const { theme, selectTheme } = useTheme();

  return (
    <div role="group" aria-label={t.theme} className="flex shrink-0 items-center rounded-full border bg-muted p-0.5">
      {themes.map((value) => {
        const Icon = themeIcons[value];
        return (
          <Button
            key={value}
            type="button"
            variant={theme === value ? 'default' : 'ghost'}
            size="icon-sm"
            className="rounded-full"
            aria-label={t.themeOptions[value]}
            title={t.themeOptions[value]}
            aria-pressed={theme === value}
            onClick={() => selectTheme(value)}
          >
            <Icon aria-hidden="true" className="size-3.5" />
          </Button>
        );
      })}
    </div>
  );
}
