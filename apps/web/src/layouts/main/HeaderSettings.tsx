import { Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import { useLanguage } from '@/i18n/useLanguage';

export function HeaderSettings() {
  const { t } = useLanguage();

  return (
    <Dialog>
      <DialogTrigger
        render={<Button type="button" variant="ghost" size="icon-lg" className="rounded-full" />}
        aria-label={t.settings}
        title={t.settings}
      >
        <Settings aria-hidden="true" className="size-5" />
      </DialogTrigger>
      <DialogContent className="p-5">
        <DialogHeader>
          <DialogTitle>{t.settings}</DialogTitle>
          <DialogDescription>{t.settingsDescription}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium">{t.theme}</span>
          <ThemeSwitcher />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <span className="font-medium">{t.language}</span>
          <LanguageSwitcher />
        </div>
      </DialogContent>
    </Dialog>
  );
}
