'use client'

import { useEffect, useState } from 'react'
import { Info, ShieldCheck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { KanbanBoard } from '@/components/desk/kanban-board'
import { TurnControls } from '@/components/desk/turn-controls'
import { getSessionUser } from '@/lib/api/me'
import { useDevRolePreview } from '@/components/providers/dev-role-preview-provider'

/**
 * Taquilla (F3): tablero Kanban con drag & drop.
 *
 * El área la impone el servidor según la adscripción del funcionario
 * (`PUT /areas/assignments`); esta consola solo la muestra. Las transiciones
 * se auditan en el backend: adelante libre, atrás con razón obligatoria.
 */
export function DeskStation() {
  const [department, setDepartment] = useState<string | null>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const { role, previewArea } = useDevRolePreview()

  // Solo el rol Funcionario filtra por la coordinación elegida en la barra DEV;
  // el resto ve la adscripción real de la sesión.
  const effectiveDepartment = role === 'officer' && previewArea ? previewArea : department

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const user = await getSessionUser()
        if (!cancelled && user?.area) setDepartment(user.area)
      } finally {
        if (!cancelled) setSessionReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-5 p-4 sm:p-5 lg:gap-6 lg:p-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-primary">
            <ShieldCheck className="size-3.5" />
            Tablero del área
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
              Atención del día
            </h1>
            <p className="max-w-3xl text-sm leading-6 text-muted-foreground md:text-base">
              Arrastra las tarjetas para mover a cada persona. Adelante es directo; un retroceso
              pide una razón y queda en auditoría con tu nombre.
            </p>
          </div>
        </div>

        <Card className="bg-white/[0.03] py-4">
          <CardHeader className="pb-0">
            <Label className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Departamento
            </Label>
            <CardTitle className="text-lg font-medium">
              {effectiveDepartment ?? (sessionReady ? 'Sin área adscrita' : '—')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-4">
            <p className="text-xs text-muted-foreground">
              Lo asigna el administrador; no es editable aquí
            </p>
            {!effectiveDepartment && sessionReady && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
                <Info className="mt-0.5 size-4 shrink-0" />
                Sin área adscrita verás las visitas de todas las áreas. Pide al administrador que te
                adscriba a la tuya (Usuarios → Área).
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <TurnControls />

      <KanbanBoard area={effectiveDepartment} />
    </div>
  )
}
