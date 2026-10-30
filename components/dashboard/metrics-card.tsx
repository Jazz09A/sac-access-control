import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface MetricsCardProps {
  title: string
  value: number | string
  icon: LucideIcon
  unit?: string
  description?: string
  trend?: {
    value: number
    label: string
  }
  isLoading?: boolean
}

/**
 * Stat card del design system SAC.
 * Referencia: `.stat` — superficie elevada, radio 20px, label muted 11px con
 * chip de icono circular, valor grande (28px) y unidad más chica (16px).
 */
export function MetricsCard({
  title,
  value,
  icon: Icon,
  unit,
  description,
  trend,
  isLoading = false
}: MetricsCardProps) {
  return (
    <Card className="min-h-[104px] justify-between gap-3 rounded-xl bg-surface-raised p-4 shadow-card transition-shadow hover:shadow-soft">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 p-0">
        <span className="flex min-w-0 items-center gap-2 text-label text-muted-foreground">
          <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-surface-flat">
            <Icon className="size-3 text-brand" aria-hidden />
          </span>
          <span className="truncate">{title}</span>
        </span>
        {trend ? (
          <span
            className={cn(
              'shrink-0 rounded-tag px-2 py-0.5 text-[11px] font-medium',
              trend.value > 0
                ? 'bg-tag text-tag-foreground'
                : 'bg-destructive/10 text-destructive'
            )}
          >
            {trend.value > 0 && '+'}
            {trend.value}% {trend.label}
          </span>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-1 p-0">
        {isLoading ? (
          <Skeleton className="h-8 w-16 rounded-md" />
        ) : (
          <div className="flex items-baseline gap-1.5">
            <span className="text-stat tabular-nums text-foreground">{value}</span>
            {unit ? (
              <span className="text-unit text-muted-foreground">{unit}</span>
            ) : null}
          </div>
        )}
        {description && (
          <p className="text-xs leading-5 text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  )
}
