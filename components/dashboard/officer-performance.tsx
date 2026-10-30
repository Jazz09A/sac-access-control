'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/components/providers/locale-provider'
import { Visit, VisitStatus } from '@/types'

interface OfficerRow {
  name: string
  count: number
}

function groupAttentions(visits: Visit[], unassignedLabel: string): OfficerRow[] {
  const counts = new Map<string, number>()

  for (const visit of visits) {
    if (visit.status === VisitStatus.WAITING) continue
    const name = (visit.fiscal_name || visit.received_by || '').trim() || unassignedLabel
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

interface OfficerPerformanceProps {
  visits: Visit[]
  isLoading: boolean
  error?: string | null
  onRetry?: () => void
}

/**
 * Panel plano (`.panel.plain`) con items elevados (`.item`) — referencia SeguroMapaMock.
 */
export function OfficerPerformance({ visits, isLoading, error, onRetry }: OfficerPerformanceProps) {
  const { t } = useLocale()
  const rows = groupAttentions(visits, t('dashboard.officerUnassigned'))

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
        ) : error ? (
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
        ) : rows.length === 0 ? (
          <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-muted-foreground">
            {t('dashboard.officerEmpty')}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {rows.map((row) => (
              <li
                key={row.name}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
              >
                <p className="truncate text-sm font-medium text-foreground">{row.name}</p>
                <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
                  {row.count} {t('dashboard.officerCount')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
