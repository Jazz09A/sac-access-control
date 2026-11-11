'use client'

import { useEffect, useState } from 'react'
import { ClipboardList, History, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  createVisitAction,
  getVisitAudit,
  type VisitActionRecord,
  type VisitAudit,
  type VisitTransitionRecord
} from '@/services/visits'

/**
 * Panel del trámite (F3): bitácora libre con hora y autor + historial
 * auditado de transiciones (reversiones marcadas).
 */
const ACTION_PRESETS = [
  'Recepción de documentos',
  'Consulta de expediente',
  'Firma de acta',
  'Orientación al contribuyente',
  'Coordinación con fiscal'
]

function formatWhen(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })
}

export interface VisitDetailDialogProps {
  open: boolean
  visitId: string | null
  contributorName: string
  onClose: () => void
}

export function VisitDetailDialog({
  open,
  visitId,
  contributorName,
  onClose
}: VisitDetailDialogProps) {
  const [audit, setAudit] = useState<VisitAudit | null>(null)
  const [loading, setLoading] = useState(false)
  const [preset, setPreset] = useState('')
  const [detail, setDetail] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !visitId) return
    let cancelled = false
    void (async () => {
      setAudit(null)
      setLoading(true)
      try {
        const data = await getVisitAudit(visitId)
        if (!cancelled) setAudit(data)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'No se pudo cargar la bitácora')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, visitId])

  const actions: VisitActionRecord[] = audit?.actions ?? []
  const transitions: VisitTransitionRecord[] = audit?.transitions ?? []

  const handleSave = async () => {
    const action = preset.trim()
    const detailTrimmed = detail.trim()
    if (!action || !detailTrimmed || !visitId) return
    setSaving(true)
    try {
      const created = await createVisitAction(visitId, {
        action,
        detail: detailTrimmed
      })
      setAudit((prev) =>
        prev
          ? { ...prev, actions: [...prev.actions, created] }
          : { visit_id: visitId, transitions: [], actions: [created] }
      )
      setPreset('')
      setDetail('')
      toast.success('Acción registrada en la bitácora')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo registrar la acción')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setPreset('')
          setDetail('')
          onClose()
        }
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Trámite — {contributorName}</DialogTitle>
          <DialogDescription>
            Bitácora con hora y autor, y el historial auditado de la visita.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Cargando…
          </div>
        ) : (
          <div className="space-y-5">
            <section className="space-y-2">
              <h4 className="flex items-center gap-2 text-sm font-medium text-foreground">
                <ClipboardList className="size-4" /> Bitácora del trámite
              </h4>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,240px)_1fr]">
                <div className="space-y-1.5">
                  <Label htmlFor="action-preset">Acción</Label>
                  <Input
                    id="action-preset"
                    list="action-presets"
                    value={preset}
                    onChange={(event) => setPreset(event.target.value)}
                    placeholder="Elegí o escribí la acción"
                    maxLength={120}
                  />
                  <datalist id="action-presets">
                    {ACTION_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="action-detail">Detalle</Label>
                  <Textarea
                    id="action-detail"
                    value={detail}
                    onChange={(event) => setDetail(event.target.value)}
                    rows={2}
                    maxLength={2000}
                    placeholder="Qué se hizo, con qué documento o resultado"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={saving || !preset.trim() || !detail.trim()}
                  onClick={() => void handleSave()}
                >
                  {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                  Registrar acción
                </Button>
              </div>

              {actions.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin acciones registradas aún.</p>
              ) : (
                <ul className="space-y-1.5">
                  {actions.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-muted/30 p-2.5 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{item.action}</span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {formatWhen(item.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-muted-foreground">{item.detail}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        por {item.actor_name ?? item.actor_person_id}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2">
              <h4 className="flex items-center gap-2 text-sm font-medium text-foreground">
                <History className="size-4" /> Historial de estados (auditoría)
              </h4>
              {transitions.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin movimientos registrados.</p>
              ) : (
                <ol className="space-y-1.5">
                  {transitions.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-sm">
                      <span className="font-mono text-xs text-muted-foreground">
                        {formatWhen(item.created_at)}
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs">
                        {item.from_status}
                      </span>
                      <span aria-hidden>→</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs">
                        {item.to_status}
                      </span>
                      {item.is_reversal ? (
                        <Badge variant="destructive" className="text-[10px]">
                          reversión
                        </Badge>
                      ) : null}
                      {item.reason ? (
                        <span className="truncate text-xs text-muted-foreground" title={item.reason}>
                          “{item.reason}”
                        </span>
                      ) : null}
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                        {item.actor_name ?? item.actor_person_id}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
