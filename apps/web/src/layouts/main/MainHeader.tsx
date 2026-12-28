import { useLanguage } from '@/i18n/useLanguage';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import type { UserDto } from '@warehouse/shared';
import { Warehouse } from 'lucide-react';
import { AccountMenu } from './AccountMenu';

interface MainHeaderProps {
  user: UserDto;
  demoMode: boolean;
  isLoggingOut: boolean;
  onLogout: () => void;
}

export function MainHeader({
  user,
  demoMode,
  isLoggingOut,
  onLogout,
}: MainHeaderProps) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-20 shrink-0 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <Warehouse className="size-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">
              Warehouse ERP
            </h1>
            {demoMode && (
              <span className="inline-flex rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {t.demoMode}
              </span>
            )}
            <p className="hidden text-xs text-muted-foreground sm:block">
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <ThemeSwitcher />
          <LanguageSwitcher />
          <AccountMenu
            user={user}
            isLoggingOut={isLoggingOut}
            onLogout={onLogout}
          />
        </div>
      </div>
    </header>
  );
}
