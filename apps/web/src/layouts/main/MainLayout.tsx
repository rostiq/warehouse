import type { ReactNode } from 'react';
import type { UserDto } from '@warehouse/shared';
import { useLogoutMutation } from '@/queries/warehouse-queries';
import { MainHeader } from './MainHeader';

interface MainLayoutProps {
  user: UserDto;
  demoMode: boolean;
  children: ReactNode;
}

export function MainLayout({ user, children, demoMode }: MainLayoutProps) {
  const logoutMutation = useLogoutMutation();

  return (
    <div className="min-h-dvh bg-background lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      <MainHeader
        user={user}
        demoMode={demoMode}
        isLoggingOut={logoutMutation.isPending}
        onLogout={() => logoutMutation.mutate()}
      />

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        {children}
      </main>
    </div>
  );
}
