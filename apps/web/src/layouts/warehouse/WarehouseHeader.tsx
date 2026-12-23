import { useLanguage } from '@/i18n/useLanguage';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import type { UserDto } from '@warehouse/shared';
import { Warehouse } from 'lucide-react';
import { AccountMenu } from './AccountMenu';

interface WarehouseHeaderProps {
  user: UserDto;
  isLoggingOut: boolean;
  onLogout: () => void;
}

export function WarehouseHeader({
  user,
  isLoggingOut,
  onLogout,
}: WarehouseHeaderProps) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Warehouse className="size-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">
              Warehouse ERP
            </h1>
            <p className="hidden text-xs text-muted-foreground sm:block">
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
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
