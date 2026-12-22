import type { ReactNode } from 'react';
import type { UserDto } from '@warehouse/shared';
import { useLogoutMutation } from '@/queries/warehouse-queries';
import { WarehouseHeader } from './WarehouseHeader';

interface WarehouseLayoutProps {
  user: UserDto;
  children: ReactNode;
}

export function WarehouseLayout({ user, children }: WarehouseLayoutProps) {
  const logoutMutation = useLogoutMutation();

  return (
    <div className="min-h-screen bg-muted/30">
      <WarehouseHeader
        user={user}
        isLoggingOut={logoutMutation.isPending}
        onLogout={() => logoutMutation.mutate()}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
