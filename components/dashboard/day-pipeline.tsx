'use client'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/components/providers/locale-provider'
import type { VisitDayMetrics } from '@/services/visits'

interface PipelineStage {
  key: string
  labelKey: string
  value: number | null
}

interface DayPipelineProps {
  metrics: VisitDayMetrics | null
  incompleteCount: number | null
  isLoading: boolean
  error: string | null
  incompleteError: string | null
  onRetry: () => void
}

/**
 * Panel azul (`.panel`) con celdas blancas (`.stat`) — referencia SeguroMapaMock.
 */
export function DayPipeline({
  metrics,
  incompleteCount,
  isLoading,
  error,
  incompleteError,
  onRetry,
}: DayPipelineProps) {
  const { t } = useLocale()

  const waiting = metrics?.waiting ?? 0
  const inService = metrics?.in_service ?? 0
  const closed = metrics?.closed ?? 0
  const exited = metrics?.exited ?? 0
  const onPremises = waiting + inService + closed

  const stages: PipelineStage[] = [
    { key: 'waiting', labelKey: 'dashboard.pipeline.waiting', value: metrics ? waiting : null },
    { key: 'desk', labelKey: 'dashboard.pipeline.desk', value: metrics ? inService : null },
    { key: 'onPremises', labelKey: 'dashboard.pipeline.onPremises', value: metrics ? onPremises : null },
    { key: 'incomplete', labelKey: 'dashboard.pipeline.incomplete', value: incompleteCount },
    { key: 'exited', labelKey: 'dashboard.pipeline.exited', value: metrics ? exited : null },
  ]

  const allZero =
    Boolean(metrics) &&
    waiting === 0 &&
    inService === 0 &&
    onPremises === 0 &&
    (incompleteCount ?? 0) === 0 &&
    exited === 0

  if (error && !metrics) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-foreground" role="alert">
          {error}
        </p>
        <Button variant="outline" onClick={onRetry}>
          {t('dashboard.retry')}
        </Button>
      </div>
    )
  }

  return (
    <section
      className="rounded-sheet bg-surface-sunken p-4"
      aria-labelledby="dashboard-pipeline-title"
    >
      <h2 id="dashboard-pipeline-title" className="text-title text-foreground">
        {t('dashboard.pipelineTitle')}
      </h2>
      <dl
        className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"
        aria-busy={isLoading}
      >
        {stages.map((stage) => (
          <div
            key={stage.key}
            className="flex min-w-0 flex-col justify-between gap-1 rounded-xl bg-surface-raised px-3.5 py-3 shadow-card"
          >
            <dd className="text-stat tabular-nums text-foreground">
              {isLoading && stage.value === null ? (
                <Skeleton className="inline-block h-7 w-9 rounded-md" />
              ) : stage.value === null ? (
                '—'
              ) : (
                stage.value
              )}
            </dd>
            <dt className="truncate text-label text-muted-foreground">
              {t(stage.labelKey)}
            </dt>
          </div>
        ))}
      </dl>
      {incompleteError ? (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          {incompleteError}
        </p>
      ) : null}
      {!isLoading && allZero ? (
        <p className="mt-3 rounded-xl bg-surface-raised px-4 py-3 text-sm text-muted-foreground">
          {t('dashboard.pipelineEmpty')}
        </p>
      ) : null}
    </section>
  )
}
