'use client'

import Link from 'next/link'
import { Package, ScanFace, Ticket } from 'lucide-react'
import { useLocale } from '@/components/providers/locale-provider'

const stations = [
  {
    href: '/gate',
    titleKey: 'dashboard.cta.gateTitle',
    lineKey: 'dashboard.cta.gateLabel',
    icon: ScanFace,
  },
  {
    href: '/desk',
    titleKey: 'dashboard.cta.deskTitle',
    lineKey: 'dashboard.cta.deskLabel',
    icon: Ticket,
  },
  {
    href: '/assets',
    titleKey: 'dashboard.cta.assetsTitle',
    lineKey: 'dashboard.cta.assetsLabel',
    icon: Package,
  },
] as const

/**
 * Atajos de estación como pills elevadas (`.nav`) — referencia SeguroMapaMock.
 */
export function StationShortcuts() {
  const { t } = useLocale()

  return (
    <section aria-labelledby="dashboard-stations-title">
      <h2 id="dashboard-stations-title" className="mb-2 text-label text-foreground">
        {t('dashboard.stationsLabel')}
      </h2>
      <nav className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {stations.map((station) => {
          const Icon = station.icon
          return (
            <Link
              key={station.href}
              href={station.href}
              className="flex min-w-0 items-center gap-3 rounded-pill border border-border/70 bg-surface-raised px-4 py-2.5 shadow-card outline-none transition-all hover:bg-surface-flat focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-flat">
                <Icon className="size-4 text-brand" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">
                  {t(station.titleKey)}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {t(station.lineKey)}
                </span>
              </span>
            </Link>
          )
        })}
      </nav>
    </section>
  )
}
