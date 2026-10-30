'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts'
import { HourlyData } from '@/types'

interface ChartSectionProps {
  data: HourlyData[]
  title?: string
  height?: number
}

/**
 * Panel plano (`.panel.plain`) con el chart dentro — referencia SeguroMapaMock.
 */
export function ChartSection({
  data,
  title = 'Visitantes por Hora',
  height = 248
}: ChartSectionProps) {
  return (
    <Card className="rounded-sheet bg-surface-flat p-4">
      <CardHeader className="p-0">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-label text-foreground">
              Flujo operativo
            </p>
            <CardTitle className="mt-1 text-title">{title}</CardTitle>
          </div>
          <div className="rounded-tag bg-tag px-3 py-1 text-[11px] font-medium text-tag-foreground">
            Hoy
          </div>
        </div>
      </CardHeader>
      <CardContent className="mt-4 p-0">
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="hour"
              stroke="var(--muted-foreground)"
              style={{ fontSize: '12px' }}
            />
            <YAxis
              stroke="var(--muted-foreground)"
              style={{ fontSize: '12px' }}
            />
            <Tooltip
              cursor={{ stroke: 'var(--border)' }}
              contentStyle={{
                backgroundColor: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: '16px',
                color: 'var(--popover-foreground)',
                fontSize: '12px'
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Line
              type="monotone"
              dataKey="visits"
              stroke="var(--primary)"
              strokeWidth={3}
              dot={{ fill: 'var(--primary)', r: 0 }}
              activeDot={{ r: 6, fill: 'var(--primary)', stroke: 'var(--card)', strokeWidth: 2 }}
              name="Visitas"
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
