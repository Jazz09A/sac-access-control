'use client'

import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useLocale } from '@/components/providers/locale-provider'
import { getVisitTurnAccess } from '@/services/turns'

interface TicketPanelProps {
  ticketNo: string
  cedula: string
  department?: string
  stayLabel?: string
  /** Presente al registrar el ingreso: habilita el QR de seguimiento. */
  visitId?: string
  onNext: () => void
}

export function TicketPanel({ ticketNo, cedula, department, stayLabel, visitId, onNext }: TicketPanelProps) {
  const { t } = useLocale()
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [qrFailed, setQrFailed] = useState(false)

  // Enlace secreto del turno (get-or-create en el backend) para el QR que
  // la persona escanea y ve su turno en el teléfono.
  useEffect(() => {
    if (!visitId) return
    let cancelled = false
    void (async () => {
      try {
        const access = await getVisitTurnAccess(visitId)
        if (!cancelled) setQrUrl(`${window.location.origin}/turno/${access.token}`)
      } catch {
        // El QR es un complemento: el ticket sigue siendo válido sin él.
        if (!cancelled) setQrFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [visitId])

  return (
    <Card className="border-primary/40">
      <CardHeader className="text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('gate.ticket.label')}
        </p>
        <CardTitle className="font-mono text-5xl tracking-tight sm:text-6xl">{ticketNo}</CardTitle>
        <CardDescription className="space-y-1 text-lg text-foreground">
          <span className="block">
            {t('gate.identity.cedula')}: {cedula}
            {department ? ` · ${department}` : ''}
          </span>
          {stayLabel ? (
            <span className="block">
              {t('gate.ticket.stay')}: {stayLabel}
            </span>
          ) : null}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {visitId ? (
          <div className="mb-5 flex flex-col items-center gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
            {qrUrl ? (
              <>
                <QRCodeSVG value={qrUrl} size={176} marginSize={2} />
                <p className="text-center text-sm text-muted-foreground">
                  {t('gate.ticket.qrTitle')}
                </p>
                <p className="text-center text-sm text-foreground/80">
                  {t('gate.ticket.qrBody')}
                </p>
              </>
            ) : (
              <p className="py-16 text-sm text-muted-foreground">
                {qrFailed ? t('gate.ticket.qrError') : t('gate.ticket.qrLoading')}
              </p>
            )}
          </div>
        ) : null}
        <Button type="button" size="lg" className="h-14 w-full text-lg" onClick={onNext}>
          {t('gate.ticket.next')}
        </Button>
      </CardContent>
    </Card>
  )
}
