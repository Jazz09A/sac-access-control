'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Search,
  Settings,
  ShieldCheck,
  Command,
  Sparkles,
  UserCheck,
  ScanFace,
  ScanLine,
  Ticket,
  Building2,
  BarChart3,
  MonitorSmartphone,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { filterNavByPreviewRole } from '@/lib/dev-role-preview'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/components/providers/locale-provider'
import { useDevRolePreview } from '@/components/providers/dev-role-preview-provider'
import { useScanFeature } from '@/components/providers/scan-feature-provider'

const navConfig = [
  { href: '/', msgKey: 'nav.dashboard' as const, icon: LayoutDashboard },
  { href: '/gate', msgKey: 'nav.gate' as const, icon: ScanFace },
  { href: '/gate/scan', msgKey: 'nav.scan' as const, icon: ScanLine, feature: 'scan' as const },
  { href: '/desk', msgKey: 'nav.desk' as const, icon: Ticket },
  { href: '/search', msgKey: 'nav.search' as const, icon: Search },
  { href: '/fiscals', msgKey: 'nav.fiscals' as const, icon: UserCheck },
  { href: '/admin/areas', msgKey: 'nav.areas' as const, icon: Building2 },
  { href: '/admin/turnos', msgKey: 'nav.turns' as const, icon: MonitorSmartphone },
  { href: '/reports', msgKey: 'nav.reports' as const, icon: BarChart3 },
  { href: '/settings', msgKey: 'nav.settings' as const, icon: Settings },
]

function usePreviewNav() {
  const { role } = useDevRolePreview()
  const { enabled: scanEnabled } = useScanFeature()
  const items = filterNavByPreviewRole(navConfig, role)
  // La estacion de escaneo solo aparece si el backend la tiene habilitada.
  return items.filter((item) => !('feature' in item && item.feature === 'scan') || scanEnabled)
}

export function Sidebar() {
  const pathname = usePathname()
  const { t } = useLocale()
  const items = usePreviewNav()

  return (
    <aside className="hidden min-h-full w-[248px] flex-col border-r border-border/70 bg-sidebar px-3 py-4 lg:flex xl:w-[272px] xl:px-4 xl:py-5">
      <div className="border-b border-border/70 px-3 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-logo bg-ink text-background shadow-card">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-sidebar-foreground">{t('sidebar.brand')}</h1>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.24em] text-muted-foreground">
              {t('sidebar.subtitle')}
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-border/70 bg-surface-raised p-3">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <span>{t('sidebar.shift')}</span>
            <Command className="size-3.5" />
          </div>
          <p className="mt-3 text-sm font-medium text-sidebar-foreground">{t('sidebar.shiftTitle')}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{t('sidebar.shiftDesc')}</p>
        </div>
      </div>

      <div className="px-3 pb-3 pt-5">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('sidebar.nav')}
        </p>
      </div>

      <nav className="flex-1 space-y-1 px-2">
        {items.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`)
          const Icon = item.icon

          return (
            <Link key={item.href} href={item.href}>
              <Button
                variant="ghost"
                className={cn(
                  'h-12 w-full justify-start gap-3 rounded-pill px-4 text-sm transition-all',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-card hover:bg-primary/92'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <Icon className={cn('h-4 w-4', isActive ? 'text-primary-foreground' : 'text-muted-foreground')} />
                {t(item.msgKey)}
              </Button>
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-border/70 px-3 pt-5">
        <div className="rounded-xl border border-border/70 bg-surface-raised p-4">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-primary">
            <Sparkles className="size-3.5" />
            {t('sidebar.system')}
          </div>
          <p className="mt-3 text-sm font-medium text-sidebar-foreground">{t('sidebar.systemVersion')}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{t('sidebar.systemDesc')}</p>
        </div>
      </div>
    </aside>
  )
}

export function MobileNav() {
  const pathname = usePathname()
  const { t } = useLocale()
  const items = usePreviewNav()

  return (
    <div className="border-b border-border/70 px-4 py-3 lg:hidden">
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        {items.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`)
          const Icon = item.icon

          return (
            <Link key={item.href} href={item.href} className="w-full">
              <Button
                variant="ghost"
                className={cn(
                  'h-10 w-full justify-start rounded-pill px-3 text-sm',
                  isActive
                    ? 'bg-primary text-primary-foreground hover:bg-primary/92'
                    : 'border border-border/70 bg-surface-raised text-muted-foreground hover:bg-surface-flat hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4" />
                {t(item.msgKey)}
              </Button>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
