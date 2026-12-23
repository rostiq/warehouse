import { Button } from '@/components/ui/button';
import { languages } from '@/i18n/messages';
import { useLanguage } from '@/i18n/useLanguage';

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t.language}
      className="flex shrink-0 rounded-full border bg-muted p-0.5"
    >
      {languages.map(({ code, label, name }) => (
        <Button
          key={code}
          type="button"
          lang={code}
          aria-label={name}
          aria-pressed={language === code}
          variant={language === code ? 'default' : 'ghost'}
          size="sm"
          className="w-11 rounded-full text-xs font-semibold"
          onClick={() => setLanguage(code)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
