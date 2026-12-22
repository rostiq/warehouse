import type { UserDto, UserRole } from '@warehouse/shared';
import { LogOut, ShieldCheck, Warehouse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { USER_ROLE_LABELS } from '@/features/auth';

interface WarehouseHeaderProps {
  user: UserDto;
  isLoggingOut: boolean;
  onLogout: () => void;
}

const ROLE_BADGE_VARIANTS: Record<
  UserRole,
  'default' | 'secondary' | 'outline'
> = {
  admin: 'default',
  manager: 'secondary',
  staff: 'outline',
};

export function WarehouseHeader({
  user,
  isLoggingOut,
  onLogout,
}: WarehouseHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Warehouse className="size-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">
              Warehouse ERP
            </h1>
            <p className="text-xs text-muted-foreground">
              Локації · Вкладені айтеми · Рухи запасів
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5">
            <ShieldCheck className="size-4 text-muted-foreground" />
            <div className="text-right">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium">{user.name}</span>
                <Badge variant={ROLE_BADGE_VARIANTS[user.role]}>
                  {USER_ROLE_LABELS[user.role]} ({user.role})
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">{user.email}</p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onLogout}
            disabled={isLoggingOut}
          >
            <LogOut className="size-3.5" />
            {isLoggingOut ? 'Вихід...' : 'Вийти'}
          </Button>
        </div>
      </div>
    </header>
  );
}
