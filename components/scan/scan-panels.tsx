'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AlertTriangle, CheckCircle2, FileSearch, IdCard, ImageUp, Loader2, ScanLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLocale } from '@/components/providers/locale-provider'
import { cedulaDocWarnings, formatCedulaDoc } from '@/lib/scan/identifiers'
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

interface ScanConfirmCardProps {
  decision: ScanDecision
  loading?: boolean
  /**
   * `null` cuando el operador confirmo sin editar: se usa la decision que el
   * servidor ya devolvio. Con valores cuando edito: se re-resuelve a mano.
   */
  onConfirm: (edited: { nationality: string; digits: string } | null) => void
  onRetry: () => void
}

/**
 * Confirmacion de la cedula leida por OCR. El operador **siempre** confirma
 * antes de continuar: puede corregir la letra de nacionalidad y los digitos
 * antes de cruzar de nuevo contra la base de datos.
 */
export function ScanConfirmCard({ decision, loading, onConfirm, onRetry }: ScanConfirmCardProps) {
  const { t } = useLocale()
  const idCard = decision.id_card
  const [nationality, setNationality] = useState(idCard?.nationality || 'V')
  const [digits, setDigits] = useState(idCard?.digits ?? '')

  const cleanDigits = digits.replace(/\D/g, '')
  const warnings = idCard
    ? [...new Set([...idCard.warnings, ...cedulaDocWarnings(cleanDigits)])]
    : cedulaDocWarnings(cleanDigits)
  const edited =
    nationality !== (idCard?.nationality || 'V') || cleanDigits !== (idCard?.digits ?? '')
  const score = idCard?.candidates?.[0]?.score ?? decision.confidence ?? null
  const valid = cleanDigits.length >= 5 && cleanDigits.length <= 9

  return (
    <Card className={decision.allow ? 'border-emerald-600/40' : 'border-amber-600/50'}>
      <CardHeader>
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('scan.confirm.label')}
        </p>
        <CardTitle className="flex items-center gap-3 text-2xl">
          <IdCard className="size-6 text-brand" aria-hidden />
          {t('scan.confirm.title')}
        </CardTitle>
        <CardDescription className="text-base">{t('scan.confirm.body')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="font-mono text-4xl font-medium tracking-tight" aria-live="polite">
          {formatCedulaDoc(nationality, cleanDigits || '0')}
        </p>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,7rem)_minmax(0,1fr)]">
          <div className="space-y-2">
            <Label htmlFor="scan-confirm-nationality">{t('scan.confirm.nationality')}</Label>
            <select
              id="scan-confirm-nationality"
              className="h-14 w-full rounded-md border border-input bg-background px-3 text-lg"
              value={nationality}
              onChange={(event) => setNationality(event.target.value)}
              disabled={loading}
            >
              <option value="V">V</option>
              <option value="E">E</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="scan-confirm-digits">{t('scan.confirm.digits')}</Label>
            <Input
              id="scan-confirm-digits"
              inputMode="numeric"
              autoComplete="off"
              className="h-14 font-mono text-lg"
              value={cleanDigits}
              onChange={(event) =>
                setDigits(event.target.value.replace(/\D/g, '').slice(0, 9))
              }
              disabled={loading}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          {score != null ? (
            <span className="rounded-full bg-surface-flat px-3 py-1 text-muted-foreground">
              {t('scan.result.confidence')} {Math.round(score * 100)}%
            </span>
          ) : null}
          {idCard && idCard.frames_processed > 1 ? (
            <span className="rounded-full bg-surface-flat px-3 py-1 text-muted-foreground">
              {t('scan.confirm.frames')}: {idCard.frames_agreed}/{idCard.frames_processed}
            </span>
          ) : null}
          {warnings.includes('unusual_length') ? (
            <span className="rounded-full bg-amber-600/15 px-3 py-1 text-amber-700 dark:text-amber-400">
              {t('scan.confirm.unusualLength')}
            </span>
          ) : null}
        </div>

        {decision.contributor ? (
          <div className="rounded-xl border border-border bg-surface-flat p-4 text-lg">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {t('gate.identity.label')}
            </p>
            <p className="mt-1 font-medium">
              {decision.contributor.name || t('gate.identity.unknownName')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('gate.identity.cedula')}: {decision.contributor.cedula || '—'}
            </p>
          </div>
        ) : null}

        {!decision.allow ? (
          <p className="text-sm text-amber-700 dark:text-amber-400" role="note">
            {t(`scan.outcome.${decision.outcome}` as never)}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="button"
            size="lg"
            className="h-14 flex-1 text-lg"
            disabled={!valid || loading}
            onClick={() =>
              onConfirm(edited ? { nationality, digits: cleanDigits } : null)
            }
          >
            {loading ? <Loader2 className="size-5 animate-spin" /> : t('scan.confirm.accept')}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="h-14 flex-1 text-lg"
            onClick={onRetry}
            disabled={loading}
          >
            {t('scan.confirm.retry')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/** Fallback cuando no hay camara o se nego el permiso: subir foto. */
export function ScanGalleryCard({
  onPick,
  onManual,
  loading,
}: {
  onPick: () => void
  onManual: () => void
  loading?: boolean
}) {
  const { t } = useLocale()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">{t('scan.gallery.title')}</CardTitle>
        <CardDescription className="text-base">{t('scan.gallery.body')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-16 w-full justify-start gap-4 text-left text-lg"
          onClick={onPick}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="size-6 shrink-0 animate-spin text-brand" aria-hidden />
          ) : (
            <ImageUp className="size-6 shrink-0 text-brand" aria-hidden />
          )}
          <span>
            <span className="block font-medium">{t('scan.gallery.pick')}</span>
            <span className="block text-sm font-normal text-muted-foreground">
              {t('scan.gallery.pickHint')}
            </span>
          </span>
        </Button>
        <Button type="button" variant="ghost" size="lg" className="h-14 w-full text-lg" onClick={onManual}>
          {t('scan.result.manualCedula')}
        </Button>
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
  onSelect,
  onGallery,
  onManual,
  ocrAvailable,
}: {
  onSelect: (mode: 'cedula' | 'code2d' | 'document') => void
  onGallery: () => void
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
        <button
          type="button"
          className="flex w-full items-start gap-3 rounded-xl border border-brand/40 bg-surface-flat p-4 text-left transition-colors hover:bg-accent disabled:opacity-50"
          onClick={() => onSelect('cedula')}
          disabled={ocrDisabled}
        >
          <IdCard className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <span>
            <span className="block font-medium">{t('scan.source.cedula')}</span>
            <span className="block text-sm text-muted-foreground">
              {ocrDisabled
                ? t('scan.source.documentUnavailable')
                : t('scan.source.cedulaHint')}
            </span>
          </span>
        </button>
        <button
          type="button"
          className="flex w-full items-start gap-3 rounded-xl border border-border bg-surface-flat p-4 text-left transition-colors hover:bg-accent"
          onClick={() => onSelect('code2d')}
        >
          <ScanLine className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <span>
            <span className="block font-medium">{t('scan.source.code2d')}</span>
            <span className="block text-sm text-muted-foreground">
              {t('scan.source.code2dHint')}
            </span>
          </span>
        </button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-16 w-full justify-start gap-4 text-left text-lg"
          onClick={() => onSelect('document')}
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
          variant="outline"
          size="lg"
          className="h-16 w-full justify-start gap-4 text-left text-lg"
          onClick={onGallery}
          disabled={ocrDisabled}
        >
          <ImageUp className="size-6 shrink-0 text-brand" aria-hidden />
          <span>
            <span className="block font-medium">{t('scan.gallery.pick')}</span>
            <span className="block text-sm font-normal text-muted-foreground">
              {t('scan.gallery.pickHint')}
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
