'use client'

import { useState } from 'react'
import { Loader2, Undo2 } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/**
 * Modal de reversión (F2/F3).
 *
 * Mover una tarjeta hacia atrás o lateralmente exige una razón de al menos
 * 10 caracteres: el backend la audita con `is_reversal=true` junto al actor
 * y la hora. Sin razón, la API rechaza la transición.
 */
const MIN_REASON = 10

export interface ReversalDialogProps {
  open: boolean
  /** Nombre del contribuyente a mostrar en el encabezado. */
  contributorName: string
  /** Estado destino (texto legible) de la reversión. */
  targetLabel: string
  submitting?: boolean
  onConfirm: (reason: string) => Promise<void> | void
  onCancel: () => void
}

export function ReversalDialog({
  open,
  contributorName,
  targetLabel,
  submitting,
  onConfirm,
  onCancel
}: ReversalDialogProps) {
  const [reason, setReason] = useState('')

  const trimmed = reason.trim()
  const tooShort = trimmed.length > 0 && trimmed.length < MIN_REASON
  const canSubmit = trimmed.length >= MIN_REASON && !submitting

  const handleConfirm = async () => {
    if (!canSubmit) return
    try {
      await onConfirm(trimmed)
      setReason('')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo revertir')
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !submitting) {
          setReason('')
          onCancel()
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Undo2 className="size-5 text-amber-500" />
            Reversión
          </DialogTitle>
          <DialogDescription>
            Mover a <span className="font-medium text-foreground">{contributorName}</span> hacia{' '}
            <span className="font-medium text-foreground">{targetLabel}</span> queda registrado en
            auditoría con tu nombre y la hora. Explica la razón del retroceso.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="reversal-reason">Razón (mínimo {MIN_REASON} caracteres)</Label>
          <Textarea
            id="reversal-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej.: Cerré por error, el trámite sigue pendiente de documentos"
            rows={4}
            aria-invalid={tooShort}
            autoFocus
          />
          <p
            className={`text-xs ${
              tooShort ? 'text-destructive' : 'text-muted-foreground'
            }`}
          >
            {trimmed.length}/{MIN_REASON} caracteres
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={submitting} onClick={onCancel}>
            Cancelar
          </Button>
          <Button disabled={!canSubmit} onClick={() => void handleConfirm()}>
            {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
            Confirmar reversión
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
