'use client'

import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DEV_PREVIEW_ROLES,
  parseDevPreviewRole,
  type DevPreviewRole,
} from '@/lib/dev-role-preview'
import { DEV_AREA_NONE } from '@/lib/dev-area-preview'
import type { DevAreasStatus } from '@/components/providers/dev-role-preview-provider'
import type { Area } from '@/types'

const ROLE_LABEL: Record<DevPreviewRole, string> = {
  gate: 'Portero',
  officer: 'Funcionario',
  manager: 'Gerente',
  admin: 'Admin',
}

type DevRolePreviewBarProps = {
  role: DevPreviewRole | null
  onRoleChange: (role: DevPreviewRole) => void
  area: string | null
  onAreaChange: (area: string | null) => void
  /** Catálogo real de coordinaciones (solo lo usa el rol Funcionario). */
  areas: Area[]
  areasStatus: DevAreasStatus
}

export function DevRolePreviewBar({
  role,
  onRoleChange,
  area,
  onAreaChange,
  areas,
  areasStatus,
}: DevRolePreviewBarProps) {
  if (process.env.NODE_ENV !== 'development') return null

  // La coordinación solo la pide el funcionario: Portero no tiene área y
  // Gerente/Admin ven todas, así que el filtro no les aplica.
  const showArea = role === 'officer'

  // Si la coordinación recordada ya no está en el catálogo se muestra igual
  // para que no desaparezca sin explicación.
  const known = area && areas.some((item) => item.name === area)
  const options = area && !known ? [{ id: -1, name: area }, ...areas] : areas

  return (
    <div
      role="region"
      aria-label="Vista previa de rol"
      className="pointer-events-none fixed right-3 bottom-3 z-50 sm:right-4 sm:bottom-4"
    >
      <div className="pointer-events-auto flex max-w-[240px] flex-col gap-2 rounded-xl border border-border/70 bg-popover/95 p-3 shadow-panel backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <Badge variant="outline">DEV</Badge>
          <p className="text-[10px] font-medium text-muted-foreground">Vista previa</p>
        </div>

        {/* Selector de Rol */}
        <Select
          value={role ?? 'admin'}
          onValueChange={(value) => {
            const next = parseDevPreviewRole(value)
            if (next) onRoleChange(next)
          }}
        >
          <SelectTrigger size="sm" className="h-8 w-full rounded-xl" aria-label="Rol de vista previa">
            <SelectValue placeholder="Rol de vista previa" />
          </SelectTrigger>
          <SelectContent align="end" className="z-[60]">
            {DEV_PREVIEW_ROLES.map((item) => (
              <SelectItem key={item} value={item}>
                {ROLE_LABEL[item]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Selector de Coordinación: solo Funcionario */}
        {showArea ? (
          areasStatus === 'ready' ? (
            <Select
              value={area ?? DEV_AREA_NONE}
              onValueChange={(value) => {
                onAreaChange(value === DEV_AREA_NONE ? null : value)
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-8 w-full rounded-xl"
                aria-label="Coordinación de vista previa"
              >
                <SelectValue placeholder="Coordinación" />
              </SelectTrigger>
              <SelectContent align="end" className="z-[60]">
                {options.map((item) => (
                  <SelectItem key={`${item.id}-${item.name}`} value={item.name}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p
              className="rounded-xl border border-border/60 bg-surface-raised px-3 py-2 text-[11px] leading-4 text-muted-foreground"
              role="status"
            >
              {areasStatus === 'loading'
                ? 'Cargando coordinaciones…'
                : areasStatus === 'empty'
                  ? 'No hay coordinaciones creadas'
                  : 'No se pudo cargar el catálogo'}
            </p>
          )
        ) : null}

        <p className="text-[11px] leading-4 text-muted-foreground">
          {showArea
            ? 'Vista previa — los datos son los de esa coordinación'
            : 'Vista previa — el API sigue con tu sesión'}
        </p>
      </div>
    </div>
  )
}
