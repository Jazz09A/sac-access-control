'use client'

import { useCallback, useEffect, useState } from 'react'
import { BellRing, Loader2, SkipForward, Volume2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useVisitLiveRefresh } from '@/hooks/use-visit-live'
import { usePreviewRefresh } from '@/hooks/use-preview-refresh'
import {
  getMyTurnState,
  nextTurn,
  recallTurn,
  TurnIntakeRequiredError,
} from '@/services/turns'
import { intakeVisit } from '@/services/visits'
import { VISIT_REASONS } from '@/utils/constants'
import { VisitStatus, type TurnMeState, type VisitCloseStatus } from '@/types'

const CLOSE_OPTIONS: { value: VisitCloseStatus; label: string }[] = [
  { value: VisitStatus.ATTENDED, label: 'Atendido' },
  { value: VisitStatus.INCOMPLETE, label: 'Incompleto' },
  { value: VisitStatus.REFERRED, label: 'Remitido' },
]

const REASON_OPTIONS = [...new Set(VISIT_REASONS.map((reason) => reason.trim()).filter(Boolean))]

/**
 * Controles del módulo de turnos en taquilla: "Siguiente" cierra la atención
 * actual del puesto y llama al próximo de la cola; "Repetir" re-anuncia.
 *
 * Solo se muestra si el funcionario tiene un puesto en un área con turnos
 * activos (`GET /turns/me`). Sin puesto, el tablero funciona como antes.
 */
export function TurnControls() {
  const [state, setState] = useState<TurnMeState | null>(null)
  const [ready, setReady] = useState(false)
  const [closeStatus, setCloseStatus] = useState<VisitCloseStatus>(VisitStatus.ATTENDED)
  const [busy, setBusy] = useState<'next' | 'recall' | null>(null)
  const [intakeOpen, setIntakeOpen] = useState(false)
  const [pendingVisitId, setPendingVisitId] = useState<string | null>(null)
  const [intakeName, setIntakeName] = useState('')
  const [intakeReason, setIntakeReason] = useState('')
  const [intakeRif, setIntakeRif] = useState('')
  const [intakeNeedsName, setIntakeNeedsName] = useState(true)
  const [intakeNeedsReason, setIntakeNeedsReason] = useState(true)
  const [intakeBusy, setIntakeBusy] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setState(await getMyTurnState())
    } catch {
      // Sin respuesta: el módulo se considera apagado para esta consola.
      setState(null)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [refresh])

  // Refresco al cambiar de rol o de coordinación en la barra DEV: el backend
  // solo devuelve puesto si hay uno en esa coordinación.
  usePreviewRefresh(() => void refresh())

  useVisitLiveRefresh(() => void refresh(), ready)

  const handleNext = useCallback(async () => {
    setBusy('next')
    try {
      const result = await nextTurn(closeStatus)
      if (result.called) {
        toast.success(`Turno ${result.called.ticket_no ?? result.called.label} → ${result.called.station_name}`)
      } else {
        toast.info('No hay más turnos en espera')
      }
      await refresh()
    } catch (error) {
      if (error instanceof TurnIntakeRequiredError) {
        setPendingVisitId(error.visitId)
        setIntakeName(error.contributorName ?? '')
        setIntakeReason('')
        setIntakeRif('')
        setIntakeNeedsName(error.missingName)
        setIntakeNeedsReason(error.missingReason)
        setIntakeOpen(true)
      } else {
        toast.error(error instanceof Error ? error.message : 'No se pudo llamar al siguiente')
      }
    } finally {
      setBusy(null)
    }
  }, [closeStatus, refresh])

  const handleRecall = useCallback(async () => {
    setBusy('recall')
    try {
      await recallTurn()
      toast.success('Turno anunciado nuevamente')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo repetir el llamado')
    } finally {
      setBusy(null)
    }
  }, [])

  const handleIntakeSubmit = async () => {
    const name = intakeName.trim()
    const reason = intakeReason.trim()
    if (!pendingVisitId || (intakeNeedsName && !name) || (intakeNeedsReason && !reason)) return
    setIntakeBusy(true)
    try {
      const rif = intakeRif.trim()
      await intakeVisit(pendingVisitId, rif ? { name, reason, rif } : { name, reason })
      setIntakeOpen(false)
      setPendingVisitId(null)
      await handleNext()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo completar la ficha')
    } finally {
      setIntakeBusy(false)
    }
  }

  // Atajo de mostrador: Enter llama al siguiente (fuera de inputs).
  useEffect(() => {
    if (!state?.enabled || !state.station) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat) return
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) return
      if (intakeOpen || busy) return
      void handleNext()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state?.enabled, state?.station, intakeOpen, busy, handleNext])

  if (!ready || !state?.enabled || !state.station) return null

  return (
    <>
      <Card className="border-primary/25 bg-primary/[0.04] py-4">
        <CardHeader className="pb-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-medium">
                Turnos — {state.station.name}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {state.current
                  ? `En atención: ${state.current.ticket_no ?? 'turno'}`
                  : 'Sin turno en atención'}
                {' · '}
                {state.waiting_count} en espera
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={closeStatus}
                onValueChange={(value) => setCloseStatus(value as VisitCloseStatus)}
              >
                <SelectTrigger className="h-10 w-[150px]" aria-label="Resultado del cierre">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLOSE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                className="gap-2"
                disabled={busy !== null || !state.current}
                onClick={() => void handleRecall()}
                title="Anunciar el turno actual nuevamente"
              >
                {busy === 'recall' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Volume2 className="size-4" />
                )}
                Repetir
              </Button>
              <Button
                size="lg"
                className="gap-2 text-base"
                disabled={busy !== null}
                onClick={() => void handleNext()}
              >
                {busy === 'next' ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <SkipForward className="size-5" />
                )}
                Siguiente
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-3">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <BellRing className="size-3.5" />
            El turno se anuncia en la pantalla del área con el puesto y suena el aviso.
            Enter = siguiente.
          </p>
        </CardContent>
      </Card>

      <Dialog open={intakeOpen} onOpenChange={setIntakeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Completar ficha para cerrar</DialogTitle>
            <DialogDescription>
              {intakeNeedsName
                ? 'El turno en atención necesita nombre y motivo antes de cerrarse y llamar al siguiente.'
                : 'El turno en atención necesita el motivo antes de cerrarse y llamar al siguiente.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {intakeNeedsName ? (
              <div className="space-y-1.5">
                <Label htmlFor="turn-intake-name">Nombre del contribuyente</Label>
                <Input
                  id="turn-intake-name"
                  value={intakeName}
                  maxLength={255}
                  onChange={(event) => setIntakeName(event.target.value)}
                />
              </div>
            ) : (
              <p className="text-sm">
                <span className="text-muted-foreground">Contribuyente: </span>
                <span className="font-medium">{intakeName}</span>
              </p>
            )}
            {intakeNeedsReason && (
              <div className="space-y-1.5">
                <Label htmlFor="turn-intake-reason">Motivo</Label>
                <Select value={intakeReason} onValueChange={setIntakeReason}>
                  <SelectTrigger id="turn-intake-reason">
                    <SelectValue placeholder="Selecciona el motivo" />
                  </SelectTrigger>
                  <SelectContent>
                    {REASON_OPTIONS.map((reason) => (
                      <SelectItem key={reason} value={reason}>
                        {reason}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="turn-intake-rif">RIF (opcional)</Label>
              <Input
                id="turn-intake-rif"
                value={intakeRif}
                maxLength={20}
                placeholder="J-12345678-9"
                onChange={(event) => setIntakeRif(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIntakeOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={
                intakeBusy ||
                (intakeNeedsName && !intakeName.trim()) ||
                (intakeNeedsReason && !intakeReason.trim())
              }
              onClick={() => void handleIntakeSubmit()}
            >
              {intakeBusy ? <Loader2 className="size-4 animate-spin" /> : 'Cerrar y llamar siguiente'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
