'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/components/providers/locale-provider'
import { useVisitLiveRefresh } from '@/hooks/use-visit-live'
import { usePreviewRefresh } from '@/hooks/use-preview-refresh'
import {
  getAreasReport,
  getLiveActive,
  getOfficersReport,
  type ActiveAttentionItem,
  type AreaReportItem,
  type OfficerReportItem,
} from '@/services/reports'

/**
 * Panel de gerencia en vivo (F4): cómo van las colas de cada área,
 * quién está atendiendo a quién y el ranking del día.
 *
 * Los tres bloques se refrescan con el WebSocket (con debounce) y el
 * servidor limita los datos al área adscrita del usuario.
 */
export function LiveOverview() {
  const { t } = useLocale()
  const [active, setActive] = useState<ActiveAttentionItem[]>([])
  const [areaRows, setAreaRows] = useState<AreaReportItem[]>([])
  const [ranking, setRanking] = useState<OfficerReportItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const hasLoadedRef = useRef(false)

  const loadLive = useCallback(async () => {
    const silent = hasLoadedRef.current
    if (!silent) setIsLoading(true)
    const [activeResult, areasResult, officersResult] = await Promise.allSettled([
      getLiveActive(),
      getAreasReport(),
      getOfficersReport(),
    ])
    if (activeResult.status === 'fulfilled') {
      setActive(activeResult.value)
    }
    if (areasResult.status === 'fulfilled') {
      setAreaRows(areasResult.value.items)
    }
    if (officersResult.status === 'fulfilled') {
      setRanking(officersResult.value.items)
    }
    const failed =
      activeResult.status === 'rejected' &&
      areasResult.status === 'rejected' &&
      officersResult.status === 'rejected'
    setError(failed ? t('reports.error') : null)
    hasLoadedRef.current = true
    setIsLoading(false)
  }, [t])

  useEffect(() => {
    // Carga inicial del panel: los setStates ocurren tras los awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadLive()
  }, [loadLive])

  // Refresco al cambiar de rol o de coordinación en la barra DEV.
  usePreviewRefresh(() => void loadLive())

  useVisitLiveRefresh(loadLive)

  const formatMinutes = (seconds: number | null): string => {
    if (seconds == null) return '--'
    const minutes = Math.round(seconds / 60)
    if (minutes < 60) return `${minutes} min`
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
  }

  /** Hora local de la llamada (el backend guarda naive-UTC). */
  const formatCallTime = (value: string | null): string => {
    if (!value) return '--:--'
    const iso = value.endsWith('Z') ? value : `${value}Z`
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '--:--'
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const groupedActive = useMemo(() => {
    const groups = new Map<string, ActiveAttentionItem[]>()
    for (const item of active) {
      const key = item.department?.trim() || t('live.noArea')
      const bucket = groups.get(key)
      if (bucket) {
        bucket.push(item)
      } else {
        groups.set(key, [item])
      }
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [active, t])

  const topRanking = ranking.slice(0, 5)
  const showEmptyAreas = !isLoading && areaRows.length === 0 && !error
  const showEmptyActive = !isLoading && groupedActive.length === 0 && !error
  const showEmptyRanking = !isLoading && topRanking.length === 0 && !error

  return (
    <section className="flex flex-col gap-4" aria-labelledby="live-overview-title">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-300">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
              {t('live.title')}
            </span>
          </div>
          <p id="live-overview-title" className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {t('live.subtitle')}
          </p>
        </div>
      </header>

      {error && areaRows.length === 0 && active.length === 0 ? (
        <p className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-foreground" role="alert">
          {error}
        </p>
      ) : null}

      {/* Colas de hoy por área: cómo se vacían */}
      <Card className="gap-3 rounded-sheet bg-surface-flat p-4">
        <CardHeader className="p-0">
          <CardTitle className="text-title">{t('live.areasTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
              {[...Array(4)].map((_, idx) => (
                <Skeleton key={idx} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : showEmptyAreas ? (
            <p className="rounded-xl bg-surface-raised px-4 py-4 text-sm text-muted-foreground">
              {t('live.areasEmpty')}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {areaRows.map((row) => (
                <div
                  key={row.department}
                  className="rounded-xl border border-border/60 bg-surface-raised px-3.5 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">{row.department}</p>
                    <Badge variant="outline">{row.visitas ?? row.total} {t('reports.table.visitas').toLowerCase()}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="text-amber-300">
                      {row.esperando ?? row.esperas} {t('live.waiting')}
                    </span>
                    <span className="text-emerald-300">
                      {row.en_atencion} {t('live.inService')}
                    </span>
                    <span>
                      {row.cerradas} {t('reports.table.closed').toLowerCase()}
                    </span>
                    {row.derivadas > 0 && (
                      <span className="text-violet-300">
                        {row.derivadas} {t('reports.table.derivadas').toLowerCase()}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <span>
                      {t('live.avgWait')}: {formatMinutes(row.avg_wait_seconds)}
                    </span>
                    <span>
                      {t('live.avgAttention')}: {formatMinutes(row.avg_attention_seconds)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        {/* Quién atiende qué: solo nombres */}
        <Card className="gap-3 rounded-sheet bg-surface-flat p-4">
          <CardHeader className="p-0">
            <CardTitle className="text-title">{t('live.title')}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[...Array(4)].map((_, idx) => (
                  <Skeleton key={idx} className="h-11 w-full rounded-xl" />
                ))}
              </div>
            ) : showEmptyActive ? (
              <p className="rounded-xl bg-surface-raised px-4 py-4 text-sm text-muted-foreground">
                {t('live.empty')}
              </p>
            ) : (
              <div className="space-y-3">
                {groupedActive.map(([area, items]) => (
                  <div key={area}>
                    <p className="px-1 pb-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      {area}
                    </p>
                    <ul className="space-y-1.5">
                      {items.map((item) => (
                        <li
                          key={item.visit_id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {item.actor_name || item.actor_person_id || '—'}
                              <span className="mx-1.5 text-muted-foreground">→</span>
                              {item.contributor_name || '—'}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.ticket_no ? `${item.ticket_no} · ` : ''}
                              {formatCallTime(item.called_at)}
                            </p>
                          </div>
                          <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.14em] text-emerald-300">
                            {t('live.inService')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Ranking del día por funcionario */}
        <Card className="gap-3 rounded-sheet bg-surface-flat p-4">
          <CardHeader className="p-0">
            <CardTitle className="text-title">{t('live.rankingTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[...Array(4)].map((_, idx) => (
                  <Skeleton key={idx} className="h-11 w-full rounded-xl" />
                ))}
              </div>
            ) : showEmptyRanking ? (
              <p className="rounded-xl bg-surface-raised px-4 py-4 text-sm text-muted-foreground">
                {t('live.rankingEmpty')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {topRanking.map((row, index) => (
                  <li
                    key={row.actor_person_id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-background">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {row.actor_name || row.actor_person_id}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {t('live.avgAttention')}: {formatMinutes(row.avg_attention_seconds)}
                        </p>
                      </div>
                    </div>
                    <Badge>{row.atenciones}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
