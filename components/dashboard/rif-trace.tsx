'use client'

import { useState } from 'react'
import { Search, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLocale } from '@/components/providers/locale-provider'
import { getVisitsHistory } from '@/services/visits'
import { getVenezuelaDate } from '@/utils/formatters'
import { VisitHistory } from '@/types'

/**
 * Panel plano (`.panel.plain`) con items elevados (`.item`) — referencia SeguroMapaMock.
 */
export function RifTrace() {
  const { t } = useLocale()
  const [rif, setRif] = useState('')
  const [items, setItems] = useState<VisitHistory[] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)

  const handleSearch = async () => {
    const query = rif.trim()
    if (!query) return
    setIsLoading(true)
    setError(null)
    setSearched(true)
    try {
      const today = getVenezuelaDate()
      const result = await getVisitsHistory({
        rif: query,
        fecha_desde: today,
        fecha_hasta: today,
        limit: 8,
      })
      setItems(result.items)
    } catch (err) {
      setItems(null)
      setError(err instanceof Error ? err.message : t('dashboard.rifError'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="gap-3 rounded-sheet bg-surface-flat p-4">
      <CardHeader className="p-0">
        <p className="text-label text-foreground">{t('dashboard.rifLabel')}</p>
        <CardTitle className="mt-1 text-title">{t('dashboard.rifTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-0">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="min-w-0 flex-1">
            <Label htmlFor="dashboard-rif" className="sr-only">
              {t('dashboard.rifTitle')}
            </Label>
            <Input
              id="dashboard-rif"
              value={rif}
              onChange={(event) => setRif(event.target.value)}
              placeholder={t('dashboard.rifPlaceholder')}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void handleSearch()
              }}
            />
          </div>
          <Button onClick={() => void handleSearch()} disabled={isLoading || !rif.trim()}>
            {isLoading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            {t('dashboard.rifSearch')}
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2" aria-busy="true">
            <div className="h-9 animate-pulse rounded-xl bg-surface-raised" />
            <div className="h-9 animate-pulse rounded-xl bg-surface-raised" />
          </div>
        ) : error ? (
          <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-destructive">{error}</p>
        ) : !searched ? (
          <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-muted-foreground">
            {t('dashboard.rifIdle')}
          </p>
        ) : !items || items.length === 0 ? (
          <p className="rounded-xl bg-surface-raised px-3.5 py-3 text-sm text-muted-foreground">
            {t('dashboard.rifEmptyHint')}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {items.map((visit) => (
              <li
                key={visit.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{visit.contribuyente}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {visit.depto || '—'} · {visit.motivo}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t(`dashboard.status.${visit.estado}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
