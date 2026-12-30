import { lazy, Suspense, useEffect } from 'react';
import { LandingPage } from '@/pages/landing/LandingPage';
import { navigate, routes, usePathname } from './navigation';
import { useLanguage } from '@/i18n/useLanguage';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/i18n/errors';
import { useSessionQuery, useDemoAvailabilityQuery } from '@/queries/warehouse-queries';

const LoginPage = lazy(() => import('@/pages/login/LoginPage').then((module) => ({ default: module.LoginPage })));
const AuthenticatedApp = lazy(() => import('./AuthenticatedApp').then((module) => ({ default: module.AuthenticatedApp })));

function PageLoading({ message }: { message: string }) {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center bg-muted/40 text-sm text-muted-foreground">
      {message}
    </div>
  );
}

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
    return <PageLoading message={t.checkingSession} />;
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
  const demoMode = demoEnabled && user?.email === 'stage-admin@warehouse.local';
  return (
    <Suspense fallback={<PageLoading message={t.checkingSession} />}>
      {user
        ? <AuthenticatedApp user={user} demoMode={demoMode} />
        : <LoginPage demoEnabled={demoEnabled} />}
    </Suspense>
  );
}

export default App;
