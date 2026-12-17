'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DestinationForm } from '@/components/gate/destination-form'
import { ExitPanel } from '@/components/gate/exit-panel'
import { GateModeToggle } from '@/components/gate/mode-toggle'
import { TicketPanel } from '@/components/gate/ticket-panel'
import {
  ScanCamera,
  type ScanCameraHandle,
  type ScanCameraMode,
} from '@/components/scan/scan-camera'
import { ScanCedulaForm } from '@/components/scan/scan-cedula-form'
import {
  ScanBusyCard,
  ScanCameraErrorCard,
  ScanConfirmCard,
  ScanDecisionCard,
  ScanDisabledCard,
  ScanGalleryCard,
  ScanSourceCard,
} from '@/components/scan/scan-panels'
import { useLocale } from '@/components/providers/locale-provider'
import { useScanFeature } from '@/components/providers/scan-feature-provider'
import { ApiError } from '@/lib/api/client'
import { bestCandidate, extractCandidates } from '@/lib/scan/identifiers'
import { blobToFile, compressImageFile } from '@/lib/scan/capture'
import { QUALITY_STABLE_MS, type FrameQuality } from '@/lib/scan/quality'
import { cn } from '@/lib/utils'
import { createGateVisit, exitGateVisit, listOpenVisits } from '@/lib/gate/visits'
import type { GateMode } from '@/lib/gate/types'
import {
  ocrScanDocument,
  resolveScanIdentifier,
  type ScanDecision,
  type ScanSource,
} from '@/services/scanning'
import { Visit } from '@/types'

type ScanStep =
  | 'scanning'
  | 'resolving'
  | 'reading'
  | 'confirm'
  | 'denied'
  | 'cedula'
  | 'destination'
  | 'creating'
  | 'ticket'
  | 'exit-list'
  | 'exiting'
  | 'exit-done'
  | 'error'

/** Fotograma de evidencia que acompaña al ingreso (recorte de la guia). */
type Evidence = { file: File; bytes: number } | null

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.detail || error.message || fallback
  if (error instanceof Error) return error.message || fallback
  return fallback
}

function isAlreadyFinalized(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 400) return false
  const detail = `${error.detail || ''} ${error.message || ''}`.toLowerCase()
  return detail.includes('finalizada') || detail.includes('finalizado')
}

/**
 * Estacion de escaneo de identificaciones y certificados fiscales.
 *
 * Es una **forma mas de ingreso** en garita: no reemplaza la biometria facial
 * ni la captura manual de cedula que ya existen en `/gate`.
 *
 * Dos caminos de lectura:
 *
 * - **Codigo 2D**: se decodifica en el dispositivo, sin enviar la imagen.
 * - **Texto del documento**: el navegador recorta la foto a la guia visual, la
 *   comprime a unos pocos kilobytes y el servidor la lee y la cruza contra la
 *   base de datos en el mismo ciclo.
 */
export function ScanStation() {
  const { t } = useLocale()
  const { enabled: scanEnabled, loading: scanLoading, capabilities } = useScanFeature()
  const [mode, setMode] = useState<GateMode>('entry')
  const [step, setStep] = useState<ScanStep>('scanning')
  const [scanMode, setScanMode] = useState<ScanCameraMode>('cedula')
  const [decision, setDecision] = useState<ScanDecision | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [identifier, setIdentifier] = useState<string | null>(null)
  const [cedula, setCedula] = useState('')
  const [evidence, setEvidence] = useState<Evidence>(null)
  const [ticketNo, setTicketNo] = useState<string | null>(null)
  const [entryVisitId, setEntryVisitId] = useState<string | null>(null)
  const [department, setDepartment] = useState('')
  const [visits, setVisits] = useState<Visit[]>([])
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null)
  const [closedVisit, setClosedVisit] = useState<Visit | null>(null)
  const [cameraFailed, setCameraFailed] = useState(false)
  const [quality, setQuality] = useState<(FrameQuality & { stableMs: number }) | null>(null)
  // null = no se pudo consultar al servidor: se deja el botón disponible y
  // el error real aparece cuando se intenta leer.
  const ocrAvailable = capabilities?.ocr_available ?? null
  const maxFrames = Math.max(1, Math.min(3, capabilities?.max_frames ?? 3))
  const [busy, setBusy] = useState(false)
  const cameraRef = useRef<ScanCameraHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const autoFiredRef = useRef(false)

  // -- reinicio de la sesion ----------------------------------------------------

  const resetSession = useCallback(
    (nextMode: GateMode = mode) => {
      setMode(nextMode)
      setStep('scanning')
      setDecision(null)
      setError(null)
      setIdentifier(null)
      setCedula('')
      setEvidence(null)
      setTicketNo(null)
      setEntryVisitId(null)
      setDepartment('')
      setVisits([])
      setSelectedVisitId(null)
      setClosedVisit(null)
      setQuality(null)
      autoFiredRef.current = false
      setBusy(false)
    },
    [mode],
  )

  // -- captura de la evidencia --------------------------------------------------

  const captureEvidence = useCallback(async (): Promise<Evidence> => {
    const crop =
      scanMode === 'cedula'
        ? await cameraRef.current?.captureCedula()
        : await cameraRef.current?.captureDocument()
    if (!crop) return null
    return { file: blobToFile(crop.blob), bytes: crop.bytes }
  }, [scanMode])

  // -- salida -------------------------------------------------------------------

  const performExit = useCallback(
    async (visitId: string, fromList: boolean) => {
      setBusy(true)
      setSelectedVisitId(visitId)
      setStep('exiting')
      setError(null)
      try {
        const closed = await exitGateVisit(visitId)
        setClosedVisit(closed)
        setTicketNo(closed.ticket_no || closed.id)
        setStep('exit-done')
      } catch (err) {
        if (isAlreadyFinalized(err)) {
          setError(t('gate.exit.alreadyClosedBody'))
          setStep('error')
          return
        }
        setError(errorMessage(err, t('gate.error.exit')))
        setStep(fromList ? 'exit-list' : 'error')
      } finally {
        setBusy(false)
      }
    },
    [t],
  )

  // -- resolucion de una cedula contra las visitas abiertas ----------------------

  const resolveExit = useCallback(
    async (targetCedula: string, contributorId?: number | null) => {
      setBusy(true)
      try {
        const openVisits = await listOpenVisits({
          cedula: targetCedula,
          contributorId: contributorId ?? null,
        })
        setVisits(openVisits)
        if (openVisits.length === 1) {
          await performExit(openVisits[0].id, false)
          return
        }
        setStep('exit-list')
      } catch (err) {
        setError(errorMessage(err, t('gate.error.visits')))
        setStep('error')
      } finally {
        setBusy(false)
      }
    },
    [performExit, t],
  )

  // -- aplicacion de la decision ------------------------------------------------

  const applyDecision = useCallback(
    async (next: ScanDecision, nextEvidence: Evidence) => {
      setDecision(next)
      setEvidence(nextEvidence)
      setIdentifier(next.identifier ?? null)

      if (!next.allow) {
        setStep('denied')
        return
      }

      const contributorCedula = next.contributor?.cedula?.trim() || ''
      const readCedula =
        next.identifier_kind === 'cedula' ? (next.identifier ?? '').trim() : ''
      const resolvedCedula = contributorCedula || readCedula

      if (!resolvedCedula) {
        // El documento solo traia un RIF: hace falta la cedula para el ingreso.
        setCedula('')
        setStep('cedula')
        return
      }

      setCedula(resolvedCedula)

      if (mode === 'exit') {
        await resolveExit(resolvedCedula, next.contributor?.id ?? null)
        return
      }

      setStep('destination')
    },
    [mode, resolveExit],
  )

  // -- resolucion de un identificador ya leido -----------------------------------

  const resolveIdentifier = useCallback(
    async (value: string, nextEvidence: Evidence, source: ScanSource) => {
      setBusy(true)
      setStep('resolving')
      setError(null)
      try {
        const next = await resolveScanIdentifier({
          identifier: value,
          document_type: 'unknown',
          source,
        })
        await applyDecision(next, nextEvidence)
      } catch (err) {
        setError(errorMessage(err, t('scan.error.resolve')))
        setStep('error')
      } finally {
        setBusy(false)
      }
    },
    [applyDecision, t],
  )

  // -- codigo 2D (decodificacion local) ------------------------------------------

  const handleCode2D = useCallback(
    async (raw: string) => {
      if (busy) return
      const candidates = extractCandidates(raw)
      const candidate = bestCandidate(candidates)
      if (!candidate) {
        // El codigo leido no trae un identificador fiscal: se sigue escaneando.
        return
      }
      setIdentifier(candidate.value)
      const nextEvidence = await captureEvidence()
      await resolveIdentifier(candidate.value, nextEvidence, 'code2d')
    },
    [busy, captureEvidence, resolveIdentifier],
  )

  // -- lectura optica del documento ----------------------------------------------

  /**
   * Envia los fotogramas al servidor y enruta el resultado:
   *
   * - Con `id_card` -> paso de **confirmacion editable** (la cedula siempre
   *   la valida el operador antes de continuar).
   * - Sin `id_card` (certificado RIF, etc.) -> la decision se aplica directo,
   *   como ya funcionaba la lectura de franja.
   */
  const runOcr = useCallback(
    async (files: File[], bytes: number) => {
      const nextEvidence: Evidence = files.length
        ? { file: files[0], bytes }
        : null
      const next = await ocrScanDocument(files)
      if (next.id_card) {
        setDecision(next)
        setEvidence(nextEvidence)
        setIdentifier(next.identifier ?? null)
        setStep('confirm')
        return
      }
      await applyDecision(next, nextEvidence)
    },
    [applyDecision],
  )

  /** Lectura de franja (certificados fiscales): un solo recorte. */
  const handleDocumentRead = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setStep('reading')
    setError(null)
    try {
      const crop = await cameraRef.current?.captureDocument()
      if (!crop) {
        setError(t('scan.error.noCapture'))
        setStep('error')
        return
      }
      const file = blobToFile(crop.blob)
      await runOcr([file], crop.bytes)
    } catch (err) {
      setError(errorMessage(err, t('scan.error.read')))
      setStep('error')
    } finally {
      setBusy(false)
    }
  }, [busy, runOcr, t])

  /** Lectura de la cedula: rafaga de hasta `maxFrames` fotogramas. */
  const handleCedulaRead = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setStep('reading')
    setError(null)
    try {
      const burst = (await cameraRef.current?.captureCedulaBurst(maxFrames)) ?? []
      if (!burst.length) {
        setError(t('scan.error.noCapture'))
        setStep('error')
        return
      }
      const files = burst.map((crop, index) => blobToFile(crop.blob, `cedula-${index + 1}.jpg`))
      await runOcr(files, burst[0].bytes)
    } catch (err) {
      setError(errorMessage(err, t('scan.error.read')))
      setStep('error')
    } finally {
      setBusy(false)
    }
  }, [busy, maxFrames, runOcr, t])

  /** Fallback de galeria: la foto se comprime al tamano de un recorte. */
  const handleGalleryFile = useCallback(
    async (file: File) => {
      if (busy) return
      setBusy(true)
      setStep('reading')
      setError(null)
      try {
        const compressed = await compressImageFile(file)
        if (!compressed) {
          setError(t('scan.error.imageUnreadable'))
          setStep('error')
          return
        }
        await runOcr([compressed], compressed.size)
      } catch (err) {
        setError(errorMessage(err, t('scan.error.read')))
        setStep('error')
      } finally {
        setBusy(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    },
    [busy, runOcr, t],
  )

  // -- autocaptura de la cedula -------------------------------------------------

  useEffect(() => {
    if (quality?.state !== 'ok' || !quality.stableMs) {
      autoFiredRef.current = false
    }
    if (
      step !== 'scanning' ||
      scanMode !== 'cedula' ||
      busy ||
      !quality ||
      quality.state !== 'ok' ||
      quality.stableMs < QUALITY_STABLE_MS ||
      autoFiredRef.current
    ) {
      return
    }
    autoFiredRef.current = true
    void handleCedulaRead()
  }, [quality, step, scanMode, busy, handleCedulaRead])

  // -- confirmacion de la cedula leida -------------------------------------------

  const handleConfirm = useCallback(
    async (edited: { nationality: string; digits: string } | null) => {
      if (!edited) {
        if (decision) await applyDecision(decision, evidence)
        return
      }
      // El operador corrigio la lectura: se re-resuelve como entrada manual.
      await resolveIdentifier(edited.digits, evidence, 'manual')
    },
    [applyDecision, decision, evidence, resolveIdentifier],
  )

  // -- ingreso ------------------------------------------------------------------

  const handleDestinationSubmit = useCallback(
    async (values: { department: string }) => {
      if (!cedula) {
        setError(t('scan.error.noCedula'))
        setStep('cedula')
        return
      }
      setBusy(true)
      setStep('creating')
      setError(null)
      try {
        const photo = evidence?.file ?? (await captureEvidence())?.file
        if (!photo) {
          setError(t('scan.error.noCapture'))
          setStep('error')
          return
        }
        const visit = await createGateVisit({
          contributor_cedula: cedula,
          department: values.department,
          photo,
        })
        setDepartment(values.department)
        setTicketNo(visit.ticket_no || visit.id)
        setEntryVisitId(visit.id)
        setStep('ticket')
      } catch (err) {
        setError(errorMessage(err, t('gate.error.createVisit')))
        setStep('destination')
      } finally {
        setBusy(false)
      }
    },
    [captureEvidence, cedula, evidence, t],
  )

  const handleCedulaSubmit = useCallback(
    async (values: { cedula: string }) => {
      setCedula(values.cedula)
      if (mode === 'exit') {
        await resolveExit(values.cedula)
        return
      }
      setStep('destination')
    },
    [mode, resolveExit],
  )

  // -- render -------------------------------------------------------------------

  // Feature flag apagado en el servidor: la estacion no existe.
  if (!scanLoading && !scanEnabled) {
    return <ScanDisabledCard />
  }

  const scanning = step === 'scanning'
  const showDecision = step === 'denied' && decision
  const exitTicket = closedVisit?.ticket_no || ticketNo

  const qualityOverlay =
    scanning && scanMode === 'cedula' && quality
      ? {
          message: t(
            quality.state === 'ok'
              ? quality.stableMs > 0
                ? 'scan.capturing'
                : 'scan.quality.ready'
              : (`scan.quality.${quality.state}` as never),
          ),
          level: (quality.state === 'ok' ? 'ok' : 'warn') as 'ok' | 'warn',
        }
      : null

  const pickFromGallery = () => fileInputRef.current?.click()
  const goManual = () => {
    setError(null)
    setDecision(null)
    setStep('cedula')
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-8">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            {t('scan.brand')}
          </p>
          <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{t('scan.title')}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('scan.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <GateModeToggle mode={mode} disabled={busy} onChange={(next) => resetSession(next)} />
          <Button asChild variant="ghost" className="text-muted-foreground">
            <Link href="/gate">{t('scan.backToGate')}</Link>
          </Button>
          <Button asChild variant="ghost" className="text-muted-foreground">
            <Link href="/">{t('gate.backToConsole')}</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1400px] flex-1 grid-cols-1 gap-6 p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)] lg:p-8">
        <div>
          <ScanCamera
            ref={cameraRef}
            mode={scanMode}
            paused={!scanning || busy}
            overlayMessage={qualityOverlay?.message}
            overlayLevel={qualityOverlay?.level}
            onCode2D={(raw) => void handleCode2D(raw)}
            onStatusChange={(status) => {
              if (status === 'denied' || status === 'error') {
                setCameraFailed(true)
              }
            }}
            onQuality={setQuality}
          />

          {/* Entrada oculta para el fallback de galeria. */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void handleGalleryFile(file)
            }}
          />

          {scanning ? (
            <div className="mt-4 space-y-3">
              <div
                className="grid grid-cols-3 gap-2"
                role="group"
                aria-label={t('scan.source.label')}
              >
                {(['cedula', 'code2d', 'document'] as const).map((option) => (
                  <Button
                    key={option}
                    type="button"
                    size="lg"
                    variant={scanMode === option ? 'default' : 'outline'}
                    className={cn('h-12 text-base', scanMode !== option && 'text-muted-foreground')}
                    aria-pressed={scanMode === option}
                    disabled={
                      busy || (option !== 'code2d' && ocrAvailable === false)
                    }
                    onClick={() => {
                      setQuality(null)
                      autoFiredRef.current = false
                      setScanMode(option)
                    }}
                  >
                    {t(`scan.mode.${option}` as never)}
                  </Button>
                ))}
              </div>

              {scanMode === 'cedula' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    size="lg"
                    className="h-14 text-lg"
                    onClick={() => void handleCedulaRead()}
                    disabled={busy || ocrAvailable === false}
                  >
                    {t('scan.captureNow')}
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    className="h-14 text-lg"
                    onClick={pickFromGallery}
                    disabled={busy || ocrAvailable === false}
                  >
                    {t('scan.gallery.pick')}
                  </Button>
                </div>
              ) : null}

              {scanMode === 'document' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    size="lg"
                    className="h-14 text-lg"
                    onClick={() => void handleDocumentRead()}
                    disabled={busy || ocrAvailable === false}
                  >
                    {t('scan.capture')}
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    className="h-14 text-lg"
                    onClick={pickFromGallery}
                    disabled={busy || ocrAvailable === false}
                  >
                    {t('scan.gallery.pick')}
                  </Button>
                </div>
              ) : null}

              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="h-12 w-full text-base"
                onClick={goManual}
              >
                {t('scan.result.manualCedula')}
              </Button>
            </div>
          ) : null}
        </div>

        <section className="space-y-4" aria-live="polite">
          {step === 'scanning' && !cameraFailed ? (
            <ScanSourceCard
              ocrAvailable={ocrAvailable}
              onSelect={(option) => {
                setQuality(null)
                autoFiredRef.current = false
                setScanMode(option)
              }}
              onGallery={pickFromGallery}
              onManual={goManual}
            />
          ) : null}

          {step === 'scanning' && cameraFailed ? (
            <>
              <ScanCameraErrorCard onManual={goManual} />
              <ScanGalleryCard onPick={pickFromGallery} onManual={goManual} />
            </>
          ) : null}

          {step === 'resolving' ? <ScanBusyCard label={t('scan.overlay.resolving')} /> : null}

          {step === 'reading' ? <ScanBusyCard label={t('scan.overlay.reading')} /> : null}

          {step === 'confirm' && decision?.id_card ? (
            <ScanConfirmCard
              decision={decision}
              loading={busy}
              onConfirm={(edited) => void handleConfirm(edited)}
              onRetry={() => resetSession(mode)}
            />
          ) : null}

          {step === 'creating' ? <ScanBusyCard label={t('scan.overlay.creating')} /> : null}

          {step === 'exiting' ? <ScanBusyCard label={t('gate.overlay.exiting')} /> : null}

          {showDecision ? (
            <ScanDecisionCard
              decision={decision}
              onRetry={() => resetSession(mode)}
              onManual={() => {
                setError(null)
                setStep('cedula')
              }}
            />
          ) : null}

          {step === 'cedula' ? (
            <ScanCedulaForm
              identifier={identifier}
              loading={busy}
              error={error}
              onSubmit={(values) => void handleCedulaSubmit(values)}
            />
          ) : null}

          {step === 'destination' ? (
            <DestinationForm
              identity={{ cedula }}
              loading={busy}
              error={error}
              onSubmit={(values) => void handleDestinationSubmit(values)}
            />
          ) : null}

          {step === 'ticket' && ticketNo ? (
            <TicketPanel
              ticketNo={ticketNo}
              cedula={cedula}
              department={department}
              visitId={entryVisitId ?? undefined}
              onNext={() => resetSession('entry')}
            />
          ) : null}

          {step === 'exit-list' ? (
            <ExitPanel
              visits={visits}
              selectedId={selectedVisitId}
              loading={busy}
              error={error}
              onSelect={setSelectedVisitId}
              onConfirm={() => {
                if (selectedVisitId) void performExit(selectedVisitId, true)
              }}
              onSwitchToEntry={() => resetSession('entry')}
              onAskDocument={() => {
                setError(null)
                setStep('cedula')
              }}
            />
          ) : null}

          {step === 'exit-done' && exitTicket ? (
            <TicketPanel
              ticketNo={exitTicket}
              cedula={cedula}
              onNext={() => resetSession('exit')}
            />
          ) : null}

          {step === 'error' ? (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-2xl text-destructive">{t('gate.error.title')}</CardTitle>
                <CardDescription className="text-base text-foreground">
                  {error || t('scan.error.generic')}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Button
                  type="button"
                  size="lg"
                  className="h-14 text-lg"
                  onClick={() => resetSession(mode)}
                >
                  {t('error.tryAgain')}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-14 text-lg"
                  onClick={() => {
                    setError(null)
                    setStep('cedula')
                  }}
                >
                  {t('scan.result.manualCedula')}
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </section>
      </main>
    </div>
  )
}
