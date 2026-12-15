'use client'

import { useEffect, useState } from 'react'
import { ArrowRightLeft, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useLocale } from '@/components/providers/locale-provider'
import { listAreas } from '@/services/areas'
import { deriveVisit } from '@/services/visits'
import { Area, Visit } from '@/types'

const MIN_DERIVE_REASON_LENGTH = 10

interface DeriveDialogProps {
  open: boolean
  visit: Visit | null
  currentDepartment?: string | null
  onClose: () => void
  onSuccess: (updatedVisit: Visit) => void
}

export function DeriveDialog({
  open,
  visit,
  currentDepartment,
  onClose,
  onSuccess,
}: DeriveDialogProps) {
  const { t } = useLocale()
  const [areas, setAreas] = useState<Area[]>([])
  const [selectedDepartment, setSelectedDepartment] = useState<string>('')
  const [reason, setReason] = useState<string>('')
  const [loadingAreas, setLoadingAreas] = useState<boolean>(false)
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const activeDepartment = currentDepartment ?? visit?.department ?? ''

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoadingAreas(true)
    setError(null)
    setSelectedDepartment('')
    setReason('')

    void (async () => {
      try {
        const data = await listAreas()
        if (cancelled) return
        const active = data.filter(
          (area) =>
            area.active &&
            area.name.trim().toLowerCase() !== activeDepartment.trim().toLowerCase()
        )
        setAreas(active)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar áreas')
        }
      } finally {
        if (!cancelled) {
          setLoadingAreas(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [open, activeDepartment])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!visit) return

    const trimmedReason = reason.trim()
    if (!selectedDepartment) {
      setError(t('desk.deriveDestinationPlaceholder'))
      return
    }
    if (trimmedReason.length < MIN_DERIVE_REASON_LENGTH) {
      setError(t('desk.deriveReason'))
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const updated = await deriveVisit(visit.id, {
        to_department: selectedDepartment,
        reason: trimmedReason,
        expected_status: visit.status,
      })
      toast.success(t('desk.deriveSuccess'))
      onSuccess(updated)
      onClose()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al derivar visita'
      setError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary">
              <ArrowRightLeft className="size-5" />
              <DialogTitle>{t('desk.deriveTitle')}</DialogTitle>
            </div>
            <DialogDescription>{t('desk.deriveDesc')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="derive-destination" className="text-xs uppercase tracking-wider text-muted-foreground">
                {t('desk.deriveDestination')}
              </Label>
              <Select
                value={selectedDepartment}
                onValueChange={(val) => {
                  setSelectedDepartment(val)
                  if (error) setError(null)
                }}
                disabled={loadingAreas || submitting}
              >
                <SelectTrigger id="derive-destination" className="w-full">
                  <SelectValue placeholder={t('desk.deriveDestinationPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {areas.map((area) => (
                    <SelectItem key={area.id} value={area.name}>
                      {area.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="derive-reason" className="text-xs uppercase tracking-wider text-muted-foreground">
                {t('desk.deriveReason')}
              </Label>
              <Textarea
                id="derive-reason"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                  if (error) setError(null)
                }}
                placeholder={t('desk.deriveReasonPlaceholder')}
                rows={3}
                disabled={submitting}
                maxLength={1000}
                className="resize-none"
              />
              <p className="text-right text-[11px] text-muted-foreground">
                {reason.trim().length} / 1000
              </p>
            </div>

            {error ? (
              <p className="text-sm font-medium text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              {t('desk.deriveCancel')}
            </Button>
            <Button
              type="submit"
              disabled={submitting || !selectedDepartment || reason.trim().length < MIN_DERIVE_REASON_LENGTH}
            >
              {submitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              {t('desk.deriveConfirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
