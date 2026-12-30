import { useLanguage } from '@/i18n/useLanguage';
import type { UserDto } from '@warehouse/shared';
import { Warehouse } from 'lucide-react';
import { AccountMenu } from './AccountMenu';
import { HeaderSettings } from './HeaderSettings';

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
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <Warehouse className="size-4" />
          </div>
          <h1 className="text-sm font-semibold tracking-tight whitespace-nowrap">
            Warehouse ERP
          </h1>
          {demoMode && (
            <span className="inline-flex shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {t.demoMode}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <HeaderSettings />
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
