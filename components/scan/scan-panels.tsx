'use client'

import Link from 'next/link'
import { AlertTriangle, CheckCircle2, FileSearch, Loader2, ScanLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useLocale } from '@/components/providers/locale-provider'
import type { ScanDecision } from '@/services/scanning'

interface ScanDecisionCardProps {
  decision: ScanDecision
  onRetry: () => void
  onManual: () => void
}

/**
 * Resultado de la lectura: que se leyo, con que confianza y si el acceso
 * queda autorizado.
 */
export function ScanDecisionCard({ decision, onRetry, onManual }: ScanDecisionCardProps) {
  const { t } = useLocale()
  const outcomeKey = `scan.outcome.${decision.outcome}` as never
  const contributor = decision.contributor
  const confidence =
    decision.confidence != null ? `${Math.round(decision.confidence * 100)}%` : null

  return (
    <Card className={decision.allow ? 'border-emerald-600/40' : 'border-destructive/50'}>
      <CardHeader>
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('scan.result.label')}
        </p>
        <CardTitle className="flex items-center gap-3 text-2xl">
          {decision.allow ? (
            <CheckCircle2 className="size-6 text-emerald-600" aria-hidden />
          ) : (
            <AlertTriangle className="size-6 text-destructive" aria-hidden />
          )}
          {decision.allow ? t('scan.result.allowed') : t('scan.result.denied')}
        </CardTitle>
        <CardDescription className="text-base">
          {t(outcomeKey)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {decision.identifier ? (
          <div className="rounded-xl border border-border bg-surface-flat p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {t('scan.result.identifier')}
            </p>
            <p className="mt-1 font-mono text-3xl font-medium tracking-tight">
              {decision.identifier}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {decision.identifier_kind === 'rif'
                ? t('scan.result.kindRif')
                : t('scan.result.kindCedula')}
              {confidence ? ` · ${t('scan.result.confidence')} ${confidence}` : ''}
            </p>
          </div>
        ) : null}

        {contributor ? (
          <div className="rounded-xl border border-border bg-surface-flat p-4 text-lg">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {t('gate.identity.label')}
            </p>
            <p className="mt-1 font-medium">{contributor.name || t('gate.identity.unknownName')}</p>
            <p className="text-sm text-muted-foreground">
              {t('gate.identity.cedula')}: {contributor.cedula || '—'}
              {contributor.rif ? ` · ${t('gate.identity.rif')}: ${contributor.rif}` : ''}
            </p>
          </div>
        ) : null}

        {decision.fiscal_officer ? (
          <p className="text-sm text-muted-foreground">{t('scan.result.fiscalOfficer')}</p>
        ) : null}

        {decision.readings.length ? (
          <details className="rounded-xl border border-border bg-surface-flat p-4 text-sm">
            <summary className="cursor-pointer font-medium">{t('scan.result.readings')}</summary>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              {decision.readings.slice(0, 4).map((reading, index) => (
                <li key={`${reading.text}-${index}`} className="font-mono">
                  {reading.text}
                  <span className="ml-2 font-sans">
                    ({reading.engine} · {Math.round(reading.confidence * 100)}%)
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="button" size="lg" className="h-14 flex-1 text-lg" onClick={onRetry}>
            {t('error.tryAgain')}
          </Button>
          <Button type="button" size="lg" variant="outline" className="h-14 flex-1 text-lg" onClick={onManual}>
            {t('scan.result.manualCedula')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/** La estacion esta apagada en el servidor (feature flag SCAN_ENABLED). */
export function ScanDisabledCard() {
  const { t } = useLocale()

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="border-b border-border px-4 py-4 sm:px-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('scan.brand')}
        </p>
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{t('scan.title')}</h1>
      </header>
      <main className="mx-auto flex w-full max-w-[1400px] flex-1 items-start p-4 lg:p-8">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <CardTitle className="text-2xl">{t('scan.disabled.title')}</CardTitle>
            <CardDescription className="text-base text-foreground">
              {t('scan.disabled.body')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="lg" className="h-14 w-full text-lg">
              <Link href="/gate">{t('scan.backToGate')}</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

/** Estado inicial: el operador decide como leer el documento. */
export function ScanSourceCard({
  onCapture,
  onManual,
  ocrAvailable,
}: {
  onCapture: () => void
  onManual: () => void
  ocrAvailable: boolean | null
}) {
  const { t } = useLocale()
  const ocrDisabled = ocrAvailable === false

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">{t('scan.start.title')}</CardTitle>
        <CardDescription className="text-base">{t('scan.start.body')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-flat p-4">
          <ScanLine className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <div>
            <p className="font-medium">{t('scan.source.code2d')}</p>
            <p className="text-sm text-muted-foreground">{t('scan.source.code2dHint')}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-16 w-full justify-start gap-4 text-left text-lg"
          onClick={onCapture}
          disabled={ocrDisabled}
        >
          <FileSearch className="size-6 shrink-0 text-brand" aria-hidden />
          <span>
            <span className="block font-medium">{t('scan.source.document')}</span>
            <span className="block text-sm font-normal text-muted-foreground">
              {ocrDisabled
                ? t('scan.source.documentUnavailable')
                : t('scan.source.documentHint')}
            </span>
          </span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="h-14 w-full text-lg"
          onClick={onManual}
        >
          {t('scan.result.manualCedula')}
        </Button>
      </CardContent>
    </Card>
  )
}

/** Aviso de que la camara no pudo iniciarse. */
export function ScanCameraErrorCard({ onManual }: { onManual: () => void }) {
  const { t } = useLocale()

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-2xl text-destructive">{t('gate.camera.failedTitle')}</CardTitle>
        <CardDescription className="text-base text-foreground">
          {t('gate.camera.failedBody')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" size="lg" className="h-14 w-full text-lg" onClick={onManual}>
          {t('scan.result.manualCedula')}
        </Button>
      </CardContent>
    </Card>
  )
}

export function ScanBusyCard({ label }: { label: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 py-8 text-xl">
        <Loader2 className="size-6 animate-spin" aria-hidden />
        {label}
      </CardContent>
    </Card>
  )
}
