import { useLanguage } from '@/i18n/useLanguage';
import { useState } from 'react';
import { LoginSchema } from '@warehouse/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFormError } from '@/i18n/errors';
import { useLoginMutation, useDemoLoginMutation } from '@/queries/warehouse-queries';

const SHOW_TEST_ACCOUNT =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_TEST_ACCOUNT === 'true';

interface TestAccount {
  email: string;
  password: string;
}

const TEST_ACCOUNT: TestAccount | null = SHOW_TEST_ACCOUNT
  ? { email: 'admin@warehouse.local', password: 'Admin12345!' }
  : null;

export function LoginForm({ demoEnabled }: { demoEnabled: boolean }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [useTestAccount, setUseTestAccount] = useState(false);
  const { formError, setFormError } = useFormError();

  const loginMutation = useLoginMutation();
  const demoMutation = useDemoLoginMutation();
  const busy = loginMutation.isPending || demoMutation.isPending;

  function handleDemoLogin(): void {
    setFormError(null);
    demoMutation.mutate(undefined, {
      onError: (error: unknown) => setFormError({ error, fallback: 'demoFailed' }),
    });
  }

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
    if (busy) return;
    setFormError(null);

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError({ message: firstIssue?.message, fallback: 'checkLogin' });
      return;
    }

    loginMutation.mutate(parsed.data, {
      onError: (error: unknown) => {
        setFormError({ error, fallback: 'connectionFailed' });
      },
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="block text-xs font-medium text-foreground"
        >
          {t.email}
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
          {t.password}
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
          {t.testAccount}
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
        disabled={busy}
      >
        {loginMutation.isPending ? t.signingIn : t.signIn}
      </Button>
      {demoEnabled && (
        <div className="space-y-2 border-t pt-4">
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={handleDemoLogin}>
            {demoMutation.isPending ? t.signingIn : t.tryDemo}
          </Button>
          <p className="text-center text-xs text-muted-foreground">{t.demoDisclaimer}</p>
        </div>
      )}
    </form>
  );
}
