import { useEffect } from 'react';
import { LandingPage } from '@/pages/landing/LandingPage';
import { navigate, routes, usePathname } from './navigation';
import { useLanguage } from '@/i18n/useLanguage';
import { LoginPage } from '@/pages/login/LoginPage';
import { Button } from '@/components/ui/button';
import { MainLayout } from '@/layouts/main/MainLayout';
import { WarehousePage } from '@/pages/warehouse/WarehousePage';
import { getErrorMessage } from '@/i18n/errors';
import { useSessionQuery, useDemoAvailabilityQuery } from '@/queries/warehouse-queries';

function App() {
  const { t, language } = useLanguage();
  const sessionQuery = useSessionQuery();
  const demoQuery = useDemoAvailabilityQuery();
  const demoEnabled = demoQuery.data === true;
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== routes.landing && sessionQuery.isSuccess) {
      navigate(sessionQuery.data ? routes.app : routes.login, true);
    }
  }, [pathname, sessionQuery.isSuccess, sessionQuery.data]);

  if (pathname === routes.landing) {
    return (
      <LandingPage
        signedIn={Boolean(sessionQuery.data)}
        sessionPending={sessionQuery.isPending}
        demoEnabled={demoEnabled}
        demoPending={demoQuery.isPending}
      />
    );
  }

  if (sessionQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 text-sm text-muted-foreground">
        {t.checkingSession}
      </div>
    );
  }

  if (sessionQuery.isError) {
    const message = getErrorMessage(sessionQuery.error, language) ?? t.sessionFailed;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-muted/40 p-4 text-center">
        <p className="text-sm text-destructive">{message}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void sessionQuery.refetch()}
        >
          {t.retry}
        </Button>
      </div>
    );
  }

  const user = sessionQuery.data;
  if (!user) {
    return <LoginPage demoEnabled={demoEnabled} />;
  }

  return (
    <MainLayout user={user} demoMode={demoEnabled && user.email === 'stage-admin@warehouse.local'}>
      <WarehousePage user={user} />
    </MainLayout>
  );
}

export default App;
