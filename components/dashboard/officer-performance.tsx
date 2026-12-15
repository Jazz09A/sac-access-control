'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/components/providers/locale-provider'
import { useVisitLiveRefresh } from '@/hooks/use-visit-live'
import { getOfficersReport, type OfficerReportItem } from '@/services/reports'
import { Visit } from '@/types'

interface OfficerPerformanceProps {
  visits?: Visit[]
  isLoading?: boolean
  error?: string | null
  onRetry?: () => void
}

/**
 * Desempeño por funcionario: basado en pasajes atendidos por el funcionario
 * (getOfficersReport), no en fiscal_name o received_by.
 */
export function OfficerPerformance({
  isLoading: externalLoading,
  error: externalError,
  onRetry,
}: OfficerPerformanceProps) {
  const { t } = useLocale()
  const [officers, setOfficers] = useState<OfficerReportItem[]>([])
  const [internalLoading, setInternalLoading] = useState(true)
  const [internalError, setInternalError] = useState<string | null>(null)

  const loadOfficers = useCallback(async () => {
    try {
      const data = await getOfficersReport()
      setOfficers(data.items)
      setInternalError(null)
    } catch (err) {
      setInternalError(err instanceof Error ? err.message : t('reports.error'))
    } finally {
      setInternalLoading(false)
    }
  }, [t])

  useEffect(() => {
    void loadOfficers()
  }, [loadOfficers])

  useVisitLiveRefresh(loadOfficers)

  const isLoading = (externalLoading && officers.length === 0) || internalLoading
  const error = externalError || internalError

  return (
    <Card className="gap-3 rounded-sheet bg-surface-flat p-4">
      <CardHeader className="p-0">
        <p className="text-label text-foreground">{t('dashboard.officerLabel')}</p>
        <CardTitle className="mt-1 text-title">{t('dashboard.officerTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="space-y-1.5" aria-busy="true">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-11 w-full rounded-xl" />
            ))}
          </div>
        ) : error && officers.length === 0 ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-destructive" role="alert">
              {error}
            </p>
            {onRetry ? (
              <Button type="button" variant="outline" onClick={onRetry}>
                {t('dashboard.retry')}
              </Button>
            ) : null}
          </div>
        ) : officers.length === 0 ? (
          <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-muted-foreground">
            {t('dashboard.officerEmpty')}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {officers.map((row) => (
              <li
                key={row.actor_person_id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.actor_name || row.actor_person_id}
                  </p>
                  <p className="text-xs text-muted-foreground">{row.actor_person_id}</p>
                </div>
                <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
                  {row.atenciones} {t('dashboard.officerCount')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
