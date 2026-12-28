import { useLanguage } from '@/i18n/useLanguage';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Warehouse } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { LoginForm } from '@/features/auth';

export function LoginPage({ demoEnabled }: { demoEnabled: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Warehouse className="size-5" />
            </div>
            <div>
              <CardTitle>Warehouse ERP</CardTitle>
              <CardDescription>{t.loginDescription}</CardDescription>
            </div>
            <div className="ml-auto">
              <LanguageSwitcher />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <LoginForm demoEnabled={demoEnabled} />
        </CardContent>
      </Card>
    </div>
  );
}
