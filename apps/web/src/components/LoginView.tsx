import { useState } from 'react';
import { LoginSchema } from '@warehouse/shared';
import { Warehouse } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api-client';
import { useLoginMutation } from '@/queries/warehouse-queries';

// Чекбокс тестового акаунта показуємо лише в dev або коли явно увімкнено
// через VITE_SHOW_TEST_ACCOUNT=true. Так пароль адміна не потрапляє на прод.
const SHOW_TEST_ACCOUNT =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_TEST_ACCOUNT === 'true';

// Дані тестового акаунта з seed-скрипта (див. README).
// У прод-збірці без VITE_SHOW_TEST_ACCOUNT константа стає null,
// тому пароль не потрапляє в бандл.
interface TestAccount {
  email: string;
  password: string;
}

const TEST_ACCOUNT: TestAccount | null = SHOW_TEST_ACCOUNT
  ? { email: 'admin@warehouse.local', password: 'Admin12345!' }
  : null;

export function LoginView() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [useTestAccount, setUseTestAccount] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loginMutation = useLoginMutation();

  function handleTestAccountChange(checked: boolean): void {
    if (!TEST_ACCOUNT) {
      return;
    }
    setUseTestAccount(checked);
    if (checked) {
      setEmail(TEST_ACCOUNT.email);
      setPassword(TEST_ACCOUNT.password);
      return;
    }
    // Очищаємо поля лише якщо там досі дані тестового акаунта.
    if (email === TEST_ACCOUNT.email && password === TEST_ACCOUNT.password) {
      setEmail('');
      setPassword('');
    }
  }

  function handleEmailChange(value: string): void {
    setEmail(value);
    if (useTestAccount && TEST_ACCOUNT && value !== TEST_ACCOUNT.email) {
      setUseTestAccount(false);
    }
  }

  function handlePasswordChange(value: string): void {
    setPassword(value);
    if (useTestAccount && TEST_ACCOUNT && value !== TEST_ACCOUNT.password) {
      setUseTestAccount(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message ?? 'Перевірте введені дані');
      return;
    }

    loginMutation.mutate(parsed.data, {
      onError: (error: unknown) => {
        if (error instanceof ApiError) {
          setFormError(error.message);
          return;
        }
        setFormError('Не вдалося з’єднатися із сервером');
      },
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Warehouse className="size-5" />
            </div>
            <div>
              <CardTitle>Warehouse ERP</CardTitle>
              <CardDescription>
                Складська система у стилі Odoo
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-foreground"
              >
                Email
              </label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="admin@warehouse.local"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-foreground"
              >
                Пароль (мін. 8 символів)
              </label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => handlePasswordChange(e.target.value)}
                required
              />
            </div>

            {SHOW_TEST_ACCOUNT ? (
              <label
                htmlFor="login-test-account"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              >
                <input
                  id="login-test-account"
                  type="checkbox"
                  className="size-4 cursor-pointer rounded border-input accent-primary"
                  checked={useTestAccount}
                  onChange={(e) => handleTestAccountChange(e.target.checked)}
                />
                Тестовий акаунт
              </label>
            ) : null}

            {formError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {formError}
              </div>
            ) : null}

            <Button
              type="submit"
              className="w-full"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? 'Вхід...' : 'Увійти в систему'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
