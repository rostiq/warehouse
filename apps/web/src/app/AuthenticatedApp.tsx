import type { ComponentProps } from 'react';
import { MainLayout } from '@/layouts/main/MainLayout';
import { WarehousePage } from '@/pages/warehouse/WarehousePage';

type AuthenticatedAppProps = Omit<ComponentProps<typeof MainLayout>, 'children'>;

export function AuthenticatedApp({ user, demoMode }: AuthenticatedAppProps) {
  return (
    <MainLayout user={user} demoMode={demoMode}>
      <WarehousePage user={user} />
    </MainLayout>
  );
}
