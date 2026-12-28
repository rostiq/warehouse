import { useLanguage } from '@/i18n/useLanguage';
import { ThemeSwitcher } from '@/components/common/ThemeSwitcher';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { landingMessages } from '@/i18n/landing';
import { ArrowLeft, Warehouse } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { LoginForm } from '@/features/auth';

export function LoginPage({ demoEnabled }: { demoEnabled: boolean }) {
  const { t, language } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-4">
      <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-2">
        <a href="/" className="flex items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2">
          <ArrowLeft aria-hidden="true" className="size-4" />{landingMessages[language].back}
        </a>
        <ThemeSwitcher />
      </div>
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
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
