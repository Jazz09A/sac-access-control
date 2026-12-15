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
import {
  DEV_AREA_NONE,
} from '@/lib/dev-area-preview'

const ROLE_LABEL: Record<DevPreviewRole, string> = {
  gate: 'Portero',
  officer: 'Funcionario',
  manager: 'Gerente',
  admin: 'Admin',
}

// Áreas reales del sistema
const DEV_AREAS = [
  'Administración',
  'Atención al Contribuyente',
  'Fiscalización',
  'Jurídico',
  'Tributos Internos',
]

type DevRolePreviewBarProps = {
  role: DevPreviewRole | null
  onRoleChange: (role: DevPreviewRole) => void
  area: string | null
  onAreaChange: (area: string | null) => void
}

export function DevRolePreviewBar({ role, onRoleChange, area, onAreaChange }: DevRolePreviewBarProps) {
  if (process.env.NODE_ENV !== 'development') return null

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

        {/* Selector de Área */}
        <Select
          value={area ?? DEV_AREA_NONE}
          onValueChange={(value) => {
            onAreaChange(value === DEV_AREA_NONE ? null : value)
          }}
        >
          <SelectTrigger size="sm" className="h-8 w-full rounded-xl" aria-label="Área de vista previa">
            <SelectValue placeholder="Sin área (todas)" />
          </SelectTrigger>
          <SelectContent align="end" className="z-[60]">
            <SelectItem value={DEV_AREA_NONE}>
              <span className="text-muted-foreground">Sin área (todas)</span>
            </SelectItem>
            {DEV_AREAS.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <p className="text-[11px] leading-4 text-muted-foreground">
          Vista previa — el API sigue con tu sesión
        </p>
      </div>
    </div>
  )
}
