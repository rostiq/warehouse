import { ArrowRight, ArrowRightLeft, Boxes, ChevronRight, Code2, Database, Layers3, MapPin, ShieldCheck, Warehouse } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { navigate, routes } from '@/app/navigation';
import { useLanguage } from '@/i18n/useLanguage';
import { getErrorMessage } from '@/i18n/errors';
import { landingMessages } from '@/i18n/landing';
import { useDemoLoginMutation } from '@/queries/warehouse-queries';
import { LandingPreview } from './LandingPreview';

const STAGE_URL = 'https://stage.reservoir.pp.ua/';
const FEATURE_ICONS = [MapPin, Boxes, ArrowRightLeft, ShieldCheck];
const WORKFLOW_ICONS = [MapPin, Layers3, ArrowRightLeft];
const STACK = ['React', 'TypeScript', 'Express', 'PostgreSQL', 'Prisma', 'Zod', 'Playwright'];
const PRIMARY_LINK = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-violet-400 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-violet-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300';
const SECONDARY_LINK = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/50 px-5 py-3 text-sm font-medium text-slate-100 transition-colors hover:border-slate-400 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300';

interface LandingPageProps {
  signedIn: boolean;
  sessionPending: boolean;
  demoEnabled: boolean;
  demoPending: boolean;
}

export function LandingPage({ signedIn, sessionPending, demoEnabled, demoPending }: LandingPageProps) {
  const { language, setLanguage, t } = useLanguage();
  const copy = landingMessages[language];
  const demoMutation = useDemoLoginMutation();
  const busy = sessionPending || demoPending || demoMutation.isPending;
  const stageUnavailable = !demoEnabled && window.location.origin === new URL(STAGE_URL).origin;
  const accessHref = signedIn ? routes.app : routes.login;
  const accessLabel = signedIn ? copy.open : copy.login;

  function startDemo() {
    if (busy || !demoEnabled || signedIn) return;
    demoMutation.mutate(undefined, { onSuccess: () => navigate(routes.app) });
  }

  function renderDemoAction() {
    if (signedIn) return <a className={PRIMARY_LINK} href={routes.app}>{copy.open}<ArrowRight aria-hidden="true" className="size-4" /></a>;
    if (!busy && !demoEnabled && !stageUnavailable) {
      return <a className={PRIMARY_LINK} href={STAGE_URL}>{copy.demo}<ArrowRight aria-hidden="true" className="size-4" /></a>;
    }
    return (
      <Button
        type="button"
        disabled={busy || stageUnavailable}
        onClick={startDemo}
        className="h-auto min-h-12 gap-2 rounded-lg bg-violet-400 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-violet-300 focus-visible:ring-violet-300"
      >
        {busy ? t.checkingSession : stageUnavailable ? copy.demoUnavailable : copy.demo}
        <ArrowRight aria-hidden="true" className="size-4" />
      </Button>
    );
  }

  const demoError = demoMutation.isError ? getErrorMessage(demoMutation.error, language) ?? t.demoFailed : null;

  return (
    <div className="min-h-dvh bg-[#0b1018] text-slate-100 selection:bg-violet-300 selection:text-slate-950">
      <header className="border-b border-slate-800/80">
        <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <a href="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-violet-300">
            <span className="flex size-9 items-center justify-center rounded-lg border border-violet-400/30 bg-violet-400/10 text-violet-300"><Warehouse aria-hidden="true" className="size-5" /></span>
            <span className="text-base font-bold tracking-tight">Warehouse <span className="font-medium text-slate-400">ERP</span></span>
          </a>
          <nav aria-label={copy.navFeatures} className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
            <a className="rounded hover:text-violet-300 focus-visible:outline-2 focus-visible:outline-violet-300" href="#features">{copy.navFeatures}</a>
            <a className="rounded hover:text-violet-300 focus-visible:outline-2 focus-visible:outline-violet-300" href="#workflow">{copy.navWorkflow}</a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <div role="group" aria-label={copy.language} className="flex rounded-md border border-slate-700 p-0.5">
              {(['uk', 'en'] as const).map((value) => (
                <button key={value} type="button" aria-pressed={language === value} onClick={() => setLanguage(value)} className={`rounded px-2 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-violet-300 ${language === value ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}>{value === 'uk' ? 'UA' : 'EN'}</button>
              ))}
            </div>
            <a href={accessHref} className="rounded-md border border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-violet-300 sm:text-sm">{accessLabel}</a>
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate overflow-hidden border-b border-slate-800/80">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_38%,#6d28d929,transparent_60%),linear-gradient(#94a3b80a_1px,transparent_1px),linear-gradient(90deg,#94a3b80a_1px,transparent_1px)] bg-size-[auto,44px_44px,44px_44px]" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:min-h-[650px] lg:grid-cols-[.95fr_1.05fr] lg:gap-10">
            <div className="min-w-0">
              <p className="mb-5 flex items-center gap-2 text-xs font-semibold tracking-[.13em] text-violet-300"><span className="h-px w-7 bg-violet-400" />{copy.eyebrow}</p>
              <h1 className="max-w-2xl text-[clamp(2.65rem,5vw,4.85rem)] font-semibold leading-[1.04] tracking-[-.055em]">{copy.headline} <span className="block text-violet-300">{copy.accent}</span></h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">{copy.intro}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                {renderDemoAction()}
                <a href="#features" className={SECONDARY_LINK}>{copy.navFeatures}<ChevronRight aria-hidden="true" className="size-4 text-slate-400" /></a>
              </div>
              <p className="mt-4 text-xs leading-5 text-slate-400">{copy.demoNote}</p>
              {demoError && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{demoError}</p>}
            </div>
            <LandingPreview />
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl scroll-mt-8 px-5 py-16 sm:px-8 sm:py-24">
          <h2 className="mb-9 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{copy.featuresTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.features.map((feature, index) => {
              const Icon = FEATURE_ICONS[index];
              return (
                <article key={feature.title} className="rounded-xl border border-slate-800 bg-[#111923] p-6">
                  <div className="mb-7 flex size-11 items-center justify-center rounded-lg border border-violet-400/20 bg-violet-400/10 text-violet-300"><Icon aria-hidden="true" className="size-5" /></div>
                  <h3 className="mb-2 text-lg font-semibold tracking-tight">{feature.title}</h3>
                  <p className="text-sm leading-6 text-slate-300">{feature.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="workflow" className="scroll-mt-8 border-y border-slate-800 bg-[#101720]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[.85fr_1.15fr] lg:items-center">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{copy.workflowTitle}</h2>
              <p className="mt-4 max-w-md text-base leading-7 text-slate-300">{copy.ctaDescription}</p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-3">
              {copy.workflow.map((step, index) => {
                const Icon = WORKFLOW_ICONS[index];
                return <li key={step.title} className="rounded-xl border border-slate-700/70 bg-[#0b1018] p-5"><Icon aria-hidden="true" className="mb-5 size-6 text-violet-300" /><h3 className="font-semibold">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-400">{step.description}</p></li>;
              })}
            </ol>
          </div>
        </section>

        <section className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-12 sm:px-8 sm:py-16 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="flex items-center gap-2 text-xl font-semibold"><Code2 aria-hidden="true" className="size-5 text-violet-300" />{copy.techTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{copy.techDescription}</p>
          </div>
          <ul aria-label={copy.techTitle} className="flex flex-wrap gap-2">
            {STACK.map((technology) => <li key={technology} className="rounded-md border border-slate-700 bg-slate-900/50 px-3 py-2 text-xs font-medium text-slate-300">{technology}</li>)}
          </ul>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-24">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-violet-400/30 bg-[radial-gradient(ellipse_at_top_right,#4c1d9560,transparent_70%),linear-gradient(110deg,#181c2f,#111923)] p-7 sm:p-10 lg:flex-row lg:items-center">
            <div><h2 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl">{copy.ctaTitle}</h2><p className="text-sm leading-6 text-slate-300">{copy.demoNote}</p></div>
            <div className="space-y-2">
              {renderDemoAction()}
              {demoError && <p role="alert" className="max-w-xs text-sm text-rose-200">{demoError}</p>}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-slate-400 sm:px-8">
          <span className="flex items-center gap-2 font-medium text-slate-300"><Warehouse aria-hidden="true" className="size-4 text-violet-300" />Warehouse ERP</span>
          <span className="flex items-center gap-2"><Database aria-hidden="true" className="size-3.5" />{copy.footer}</span>
        </div>
      </footer>
    </div>
  );
}
