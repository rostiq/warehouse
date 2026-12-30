import { Settings, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger,
} from '@/components/ui/popover';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import { useLanguage } from '@/i18n/useLanguage';

export function HeaderSettings() {
  const { t } = useLanguage();

  return (
    <Popover>
      <PopoverTrigger
        render={<Button type="button" variant="ghost" size="icon-lg" className="rounded-full" />}
        aria-label={t.settings}
        aria-haspopup="dialog"
        title={t.settings}
      >
        <Settings aria-hidden="true" className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10}
        className="w-72 max-w-[calc(100vw-2rem)] gap-3 rounded-xl p-4 shadow-lg">
        <PopoverHeader className="flex-row items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <PopoverTitle>{t.settings}</PopoverTitle>
            <PopoverDescription className="text-xs">{t.settingsDescription}</PopoverDescription>
          </div>
          <PopoverClose render={<Button type="button" variant="ghost" size="icon-sm" />} aria-label={t.close}>
            <X aria-hidden="true" className="size-4" />
          </PopoverClose>
        </PopoverHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">{t.theme}</span>
          <ThemeSwitcher />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <span className="font-medium">{t.language}</span>
          <LanguageSwitcher />
        </div>
      </PopoverContent>
    </Popover>
  );
}
