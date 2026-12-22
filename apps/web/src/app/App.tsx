import { LoginPage } from '@/pages/login/LoginPage';
import { Button } from '@/components/ui/button';
import { WarehousePage } from '@/pages/warehouse/WarehousePage';
import { ApiError } from '@/lib/api-client';
import { useSessionQuery } from '@/queries/warehouse-queries';

function App() {
  const sessionQuery = useSessionQuery();

  if (sessionQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 text-sm text-muted-foreground">
        Перевірка сесії...
      </div>
    );
  }

  if (sessionQuery.isError) {
    const message =
      sessionQuery.error instanceof ApiError ||
      sessionQuery.error instanceof Error
        ? sessionQuery.error.message
        : 'Не вдалося перевірити сесію';

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-muted/40 p-4 text-center">
        <p className="text-sm text-destructive">{message}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void sessionQuery.refetch()}
        >
          Спробувати знову
        </Button>
      </div>
    );
  }

  const user = sessionQuery.data;
  if (!user) {
    return <LoginPage />;
  }

  return <WarehousePage user={user} />;
}

export default App;
