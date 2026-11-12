'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useLocale } from '@/components/providers/locale-provider'
import { getVenezuelaDate } from '@/utils/formatters'
import { useVisitLiveRefresh } from '@/hooks/use-visit-live'
import { toast } from 'sonner'
import { Download, RefreshCw } from 'lucide-react'
import {
  getAreasReport,
  getOfficersReport,
  getReversalsReport,
  type AreaReportResponse,
  type OfficerReportResponse,
  type ReversalReportResponse,
} from '@/services/reports'

type ReportTab = 'areas' | 'officers' | 'reversals'

/**
 * Página de reportes F4: por área, por funcionario y reversiones.
 * Mismo patrón que la página de fiscales (tablas + impresión en popup).
 */
export default function ReportsPage() {
  const { t } = useLocale()
  const [tab, setTab] = useState<ReportTab>('areas')
  const [dateFrom, setDateFrom] = useState(getVenezuelaDate())
  const [dateTo, setDateTo] = useState(getVenezuelaDate())
  const [areasReport, setAreasReport] = useState<AreaReportResponse | null>(null)
  const [officersReport, setOfficersReport] = useState<OfficerReportResponse | null>(null)
  const [reversalsReport, setReversalsReport] = useState<ReversalReportResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const hasLoadedRef = useRef(false)

  const loadReport = useCallback(async () => {
    const silent = hasLoadedRef.current
    if (!silent) setIsLoading(true)
    const range = { fecha_desde: dateFrom || undefined, fecha_hasta: dateTo || undefined }
    try {
      if (tab === 'areas') {
        const data = await getAreasReport(range)
        setAreasReport(data)
      } else if (tab === 'officers') {
        const data = await getOfficersReport(range)
        setOfficersReport(data)
      } else {
        const data = await getReversalsReport(range)
        setReversalsReport(data)
      }
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : t('reports.error')
      if (!silent) toast.error(message)
      setError(t('reports.error'))
    } finally {
      hasLoadedRef.current = true
      setIsLoading(false)
    }
  }, [dateFrom, dateTo, tab, t])

  useEffect(() => {
    // Carga por cambio de pestaña/rango: los setStates ocurren tras el await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadReport()
  }, [loadReport, reloadTick])

  useVisitLiveRefresh(loadReport)

  const formatMinutes = (seconds: number | null): string => {
    if (seconds == null) return '--'
    const minutes = Math.round(seconds / 60)
    if (minutes < 60) return `${minutes} min`
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
  }

  /** `created_at` viene naive-UTC desde el backend; se ancla a Z para que
   * la hora local del navegador (Venezuela) sea la correcta. */
  const formatInstant = (value: string | null): string => {
    if (!value) return '--'
    const iso = value.endsWith('Z') ? value : `${value}Z`
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return value
    return date.toLocaleString()
  }

  const statusLabel = (status: string) => {
    const key = `reports.status.${status}`
    const label = t(key)
    return label === key ? status : label
  }

  const areaRows = areasReport?.items ?? []
  const officerRows = officersReport?.items ?? []
  const reversalRows = reversalsReport?.items ?? []

  const currentRowsCount =
    tab === 'areas' ? areaRows.length : tab === 'officers' ? officerRows.length : reversalRows.length

  const printReport = () => {
    const reportDate = new Date().toLocaleString()
    const period =
      dateFrom && dateTo
        ? dateFrom === dateTo
          ? dateFrom
          : `${dateFrom} → ${dateTo}`
        : dateFrom || dateTo || getVenezuelaDate()

    const headers =
      tab === 'areas'
        ? [
            t('reports.table.area'),
            t('reports.table.total'),
            t('reports.table.waiting'),
            t('reports.table.inService'),
            t('reports.table.closed'),
            t('reports.table.finished'),
            t('reports.table.avgWait'),
            t('reports.table.avgAttention'),
          ]
        : tab === 'officers'
          ? [
              t('reports.table.officer'),
              t('reports.table.atentions'),
              t('reports.table.avgWait'),
              t('reports.table.avgAttention'),
            ]
          : [
              t('reports.table.dateTime'),
              t('reports.table.ticket'),
              t('reports.table.contributor'),
              t('reports.table.area'),
              t('reports.table.officer'),
              t('reports.table.movement'),
              t('reports.table.reason'),
            ]

    const rows =
      tab === 'areas'
        ? areaRows
            .map(
              (row) =>
                `<tr><td>${row.department}</td><td>${row.total}</td><td>${row.esperas}</td><td>${row.en_atencion}</td><td>${row.cerradas}</td><td>${row.finalizadas}</td><td>${formatMinutes(row.avg_wait_seconds)}</td><td>${formatMinutes(row.avg_attention_seconds)}</td></tr>`,
            )
            .join('')
        : tab === 'officers'
          ? officerRows
              .map(
                (row) =>
                  `<tr><td>${row.actor_name || row.actor_person_id}</td><td>${row.atenciones}</td><td>${formatMinutes(row.avg_wait_seconds)}</td><td>${formatMinutes(row.avg_attention_seconds)}</td></tr>`,
              )
              .join('')
          : reversalRows
              .map(
                (row) =>
                  `<tr><td>${formatInstant(row.created_at)}</td><td>${row.ticket_no ?? '-'}</td><td>${row.contributor_name ?? '-'}</td><td>${row.department ?? '-'}</td><td>${row.actor_name || row.actor_person_id}</td><td>${statusLabel(row.from_status)} → ${statusLabel(row.to_status)}</td><td>${row.reason ?? '-'}</td></tr>`,
              )
              .join('')

    const title =
      tab === 'areas'
        ? t('reports.areasTitle')
        : tab === 'officers'
          ? t('reports.officersTitle')
          : t('reports.reversalsTitle')

    const html = `
      <html>
        <head>
          <title>${t('reports.title')}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
            h1 { margin: 0 0 8px; font-size: 20px; }
            h2 { margin: 0 0 6px; font-size: 15px; font-weight: 700; }
            p { margin: 0 0 16px; color: #4b5563; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #e5e7eb; padding: 8px; font-size: 12px; text-align: left; vertical-align: top; }
            th { background: #f3f4f6; font-weight: 700; }
            .report-header { border: 1px solid #d1d5db; border-radius: 10px; padding: 14px; margin-bottom: 16px; }
            .report-meta { display: flex; justify-content: space-between; gap: 10px; margin-top: 8px; font-size: 12px; }
            .signature-wrap { margin-top: 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
            .signature-box { border-top: 1px solid #111827; padding-top: 6px; min-height: 64px; font-size: 12px; }
            .signature-label { color: #6b7280; font-size: 11px; }
            @media print { body { padding: 8px; } }
          </style>
        </head>
        <body>
          <div class="report-header">
            <h1>${t('reports.title').toUpperCase()}</h1>
            <h2>${title}</h2>
            <div class="report-meta">
              <span><strong>${t('reports.filters.from')} / ${t('reports.filters.to')}:</strong> ${period}</span>
              <span><strong>${t('reports.table.dateTime')}:</strong> ${reportDate}</span>
            </div>
          </div>
          <table>
            <thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead>
            <tbody>${rows || `<tr><td colspan="${headers.length}">${t('reports.empty')}</td></tr>`}</tbody>
          </table>
          <div class="signature-wrap">
            <div class="signature-box">
              <div>Firma del responsable</div>
              <div class="signature-label">Nombre y cargo</div>
            </div>
            <div class="signature-box">
              <div>Recibido por</div>
              <div class="signature-label">Gerencia</div>
            </div>
          </div>
        </body>
      </html>
    `

    const printWindow = window.open('', '_blank', 'width=1200,height=900')
    if (!printWindow) {
      toast.error(t('reports.printError'))
      return
    }
    printWindow.document.open()
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'areas', label: t('reports.tabAreas') },
    { id: 'officers', label: t('reports.tabOfficers') },
    { id: 'reversals', label: t('reports.tabReversals') },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 p-4 sm:p-5 lg:gap-6 lg:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
            {t('reports.title')}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{t('reports.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setReloadTick((v) => v + 1)} disabled={isLoading}>
            <RefreshCw className="size-4" />
            {t('reports.actions.refresh')}
          </Button>
          <Button onClick={printReport} disabled={isLoading}>
            <Download className="size-4" />
            {t('reports.actions.print')}
          </Button>
        </div>
      </div>

      {/* Toolbar pegajoso: pestañas y fechas siempre a la vista al scrollear la tabla */}
      <Card className="sticky top-2 z-20 py-4 shadow-card">
        <CardContent className="flex flex-col gap-3 pt-4 md:flex-row md:items-end">
          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant={tab === item.id ? 'default' : 'outline'}
                onClick={() => setTab(item.id)}
                disabled={isLoading}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{t('reports.filters.from')}</p>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{t('reports.filters.to')}</p>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="py-4">
        <CardHeader className="pb-0">
          <CardTitle className="text-lg">
            {tab === 'areas'
              ? t('reports.areasTitle')
              : tab === 'officers'
                ? t('reports.officersTitle')
                : t('reports.reversalsTitle')}
          </CardTitle>
          {tab === 'reversals' && reversalsReport ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {t('reports.reversalTotal').replace('{n}', String(reversalsReport.total))}
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading && currentRowsCount === 0 ? (
            <div className="space-y-2" aria-busy="true">
              {[...Array(6)].map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full" />
              ))}
            </div>
          ) : error && currentRowsCount === 0 ? (
            <div className="space-y-3">
              <p className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive" role="alert">
                {error}
              </p>
              <Button type="button" variant="outline" onClick={() => setReloadTick((v) => v + 1)}>
                {t('reports.actions.refresh')}
              </Button>
            </div>
          ) : currentRowsCount === 0 ? (
            <p className="text-sm text-muted-foreground">{t('reports.empty')}</p>
          ) : tab === 'areas' ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('reports.table.area')}</TableHead>
                    <TableHead>{t('reports.table.total')}</TableHead>
                    <TableHead>{t('reports.table.waiting')}</TableHead>
                    <TableHead>{t('reports.table.inService')}</TableHead>
                    <TableHead>{t('reports.table.closed')}</TableHead>
                    <TableHead>{t('reports.table.finished')}</TableHead>
                    <TableHead>{t('reports.table.avgWait')}</TableHead>
                    <TableHead>{t('reports.table.avgAttention')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {areaRows.map((row) => (
                    <TableRow key={row.department}>
                      <TableCell className="font-medium">{row.department}</TableCell>
                      <TableCell>{row.total}</TableCell>
                      <TableCell>{row.esperas}</TableCell>
                      <TableCell>
                        <Badge variant={row.en_atencion > 0 ? 'default' : 'outline'}>
                          {row.en_atencion}
                        </Badge>
                      </TableCell>
                      <TableCell>{row.cerradas}</TableCell>
                      <TableCell>{row.finalizadas}</TableCell>
                      <TableCell>{formatMinutes(row.avg_wait_seconds)}</TableCell>
                      <TableCell>{formatMinutes(row.avg_attention_seconds)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : tab === 'officers' ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('reports.table.officer')}</TableHead>
                    <TableHead>{t('reports.table.atentions')}</TableHead>
                    <TableHead>{t('reports.table.avgWait')}</TableHead>
                    <TableHead>{t('reports.table.avgAttention')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {officerRows.map((row) => (
                    <TableRow key={row.actor_person_id}>
                      <TableCell>
                        <p className="font-medium">{row.actor_name || t('reports.noName')}</p>
                        <p className="text-xs text-muted-foreground">{row.actor_person_id}</p>
                      </TableCell>
                      <TableCell>
                        <Badge>{row.atenciones}</Badge>
                      </TableCell>
                      <TableCell>{formatMinutes(row.avg_wait_seconds)}</TableCell>
                      <TableCell>{formatMinutes(row.avg_attention_seconds)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('reports.table.dateTime')}</TableHead>
                    <TableHead>{t('reports.table.ticket')}</TableHead>
                    <TableHead>{t('reports.table.contributor')}</TableHead>
                    <TableHead>{t('reports.table.area')}</TableHead>
                    <TableHead>{t('reports.table.officer')}</TableHead>
                    <TableHead>{t('reports.table.movement')}</TableHead>
                    <TableHead>{t('reports.table.reason')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reversalRows.map((row) => (
                    <TableRow key={row.transition_id}>
                      <TableCell className="whitespace-nowrap">{formatInstant(row.created_at)}</TableCell>
                      <TableCell>{row.ticket_no ?? '-'}</TableCell>
                      <TableCell>{row.contributor_name ?? '-'}</TableCell>
                      <TableCell>{row.department ?? t('reports.noArea')}</TableCell>
                      <TableCell>
                        <p className="font-medium">{row.actor_name || t('reports.noName')}</p>
                        <p className="text-xs text-muted-foreground">{row.actor_person_id}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {statusLabel(row.from_status)} → {statusLabel(row.to_status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <p className="max-w-[320px] whitespace-pre-wrap">{row.reason ?? '-'}</p>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
