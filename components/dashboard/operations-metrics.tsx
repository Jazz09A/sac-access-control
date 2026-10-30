'use client'

import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/components/providers/locale-provider'
import { formatClockSeconds } from '@/utils/formatters'
import type { VisitDayMetrics } from '@/services/visits'

const CONGESTION_WAITING = 8
const CONGESTION_WAIT_SECONDS = 900

interface OperationsMetricsProps {
  metrics: VisitDayMetrics | null
  isLoading: boolean
}

export function isCongested(metrics: VisitDayMetrics | null): boolean {
  if (!metrics) return false
  const avgWait = metrics.avg_wait_seconds ?? 0
  return metrics.waiting >= CONGESTION_WAITING || avgWait >= CONGESTION_WAIT_SECONDS
}

/**
 * Panel plano (`.panel.plain`) con filas elevadas (`.item`) — referencia SeguroMapaMock.
 */
export function OperationsMetrics({
  metrics,
  isLoading,
}: OperationsMetricsProps) {
  const { t } = useLocale()
  const congested = isCongested(metrics)

  const rows = [
    { key: 'dashboard.timesWait', value: metrics?.avg_wait_seconds },
    { key: 'dashboard.timesAttention', value: metrics?.avg_attention_seconds },
    { key: 'dashboard.timesStay', value: metrics?.avg_stay_seconds },
  ]

  return (
    <section
      className="rounded-sheet bg-surface-flat p-4"
      aria-labelledby="dashboard-times-title"
    >
      <h2 id="dashboard-times-title" className="text-title text-foreground">
        {t('dashboard.timesTitle')}
      </h2>
      <ul className="mt-3 space-y-1.5">
        {rows.map((row) => (
          <li
            key={row.key}
            className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
          >
            <p className="text-sm text-muted-foreground">{t(row.key)}</p>
            {isLoading ? (
              <Skeleton className="h-5 w-14 rounded-md" />
            ) : (
              <p className="text-sm font-medium tabular-nums text-foreground">
                {formatClockSeconds(row.value)}
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-start gap-2 rounded-xl bg-surface-raised px-3.5 py-3 text-sm">
        {isLoading ? (
          <Skeleton className="h-5 w-48 rounded-md" />
        ) : congested ? (
          <>
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden />
            <span>
              <span className="font-medium text-foreground">{t('dashboard.congestionYes')}</span>
              <span className="text-muted-foreground">
                {' · '}
                {t('dashboard.congestionYesBody').replace('{waiting}', String(metrics?.waiting ?? 0))}
              </span>
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden />
            <span>
              <span className="font-medium text-foreground">{t('dashboard.congestionNo')}</span>
              <span className="text-muted-foreground">
                {' · '}
                {t('dashboard.congestionNoBody')}
              </span>
            </span>
          </>
        )}
      </div>
    </section>
  )
}
