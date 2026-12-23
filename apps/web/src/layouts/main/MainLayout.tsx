import type { ReactNode } from 'react';
import type { UserDto } from '@warehouse/shared';
import { useLogoutMutation } from '@/queries/warehouse-queries';
import { MainHeader } from './MainHeader';

interface MainLayoutProps {
  user: UserDto;
  children: ReactNode;
}

export function MainLayout({ user, children }: MainLayoutProps) {
  const logoutMutation = useLogoutMutation();

  return (
    <div className="min-h-screen bg-muted/30">
      <MainHeader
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
