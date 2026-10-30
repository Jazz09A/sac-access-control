'use client'

import Link from 'next/link'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/components/providers/locale-provider'
import { Visit, VisitStatus } from '@/types'
import { formatTimeAgoLocaleFromStrings } from '@/utils/formatters'
import { Eye } from 'lucide-react'
import { cn } from '@/lib/utils'

interface RecentVisitsProps {
  visits: Visit[]
  isLoading?: boolean
}

/**
 * Panel plano (`.panel.plain`) con items elevados (`.item`) — referencia SeguroMapaMock.
 */
export function RecentVisits({ visits, isLoading = false }: RecentVisitsProps) {
  const { t, locale } = useLocale()

  const statusClasses: Record<VisitStatus, string> = {
    [VisitStatus.WAITING]: 'text-amber-600 dark:text-amber-200',
    [VisitStatus.IN_SERVICE]: 'text-sky-600 dark:text-sky-200',
    [VisitStatus.ATTENDED]: 'text-emerald-600 dark:text-emerald-200',
    [VisitStatus.INCOMPLETE]: 'text-orange-600 dark:text-orange-200',
    [VisitStatus.REFERRED]: 'text-violet-600 dark:text-violet-200',
    [VisitStatus.FINISHED]: 'text-green-600 dark:text-green-200',
  }

  const statusLabel = (s: VisitStatus) => t(`dashboard.status.${s}`)

  return (
    <section className="rounded-sheet bg-surface-flat p-3" aria-labelledby="dashboard-recent-title">
      <div className="px-1.5 pb-3">
        <p className="text-label text-foreground">{t('recent.sectionLabel')}</p>
        <h2 id="dashboard-recent-title" className="mt-1 text-title text-foreground">
          {t('recent.title')}
        </h2>
      </div>
      {isLoading ? (
        <ul className="space-y-1.5" aria-busy="true">
          {[...Array(4)].map((_, i) => (
            <li key={i} className="rounded-xl bg-surface-raised px-3.5 py-3">
              <Skeleton className="h-4 w-3/4 rounded-md" />
              <Skeleton className="mt-2 h-3 w-1/2 rounded-md" />
            </li>
          ))}
        </ul>
      ) : visits.length === 0 ? (
        <p className="rounded-xl bg-surface-raised px-4 py-4 text-sm text-muted-foreground">
          {t('recent.empty')}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {visits.map((visit) => (
            <li
              key={visit.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <p className="min-w-0 truncate text-sm font-medium text-foreground">
                    {visit.contributor_name}
                  </p>
                  <span className={cn('text-xs', statusClasses[visit.status])}>
                    {statusLabel(visit.status)}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {formatTimeAgoLocaleFromStrings(visit.entry_date, visit.entry_time, locale)}
                  {visit.reason ? ` · ${visit.reason}` : ''}
                  {visit.department ? ` · ${visit.department}` : ''}
                </p>
              </div>
              <Link
                href={`/${visit.id}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <Eye className="size-4" aria-hidden />
                <span className="sr-only">{visit.contributor_name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
