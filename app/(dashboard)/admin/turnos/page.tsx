'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  Copy,
  ExternalLink,
  Loader2,
  MonitorSmartphone,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { getSessionUser } from '@/lib/api/me'
import { listAreas, listAssignments } from '@/services/areas'
import {
  createAreaStation,
  deactivateTurnStation,
  listAreaStations,
  listTurnConfigs,
  setAreaTurnConfig,
  updateTurnStation,
} from '@/services/turns'
import type { Area, TurnStation, UserAssignment } from '@/types'

const NONE = '__none__'

/**
 * Configuración del sistema de turnos por coordinación (solo admin).
 *
 * Por área: interruptor opt-in, puestos (módulo/ventanilla/fiscal) con
 * funcionario fijo asignado, y el enlace de la pantalla pública de TV.
 */
export default function TurnsAdminPage() {
  const [checking, setChecking] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [areas, setAreas] = useState<Area[]>([])
  const [enabledByArea, setEnabledByArea] = useState<Record<number, boolean>>({})
  const [assignments, setAssignments] = useState<UserAssignment[]>([])
  const [stationsByArea, setStationsByArea] = useState<Record<number, TurnStation[]>>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [newStation, setNewStation] = useState<
    Record<number, { name: string; officerId: string; showName: boolean }>
  >({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [areaRows, configs, userRows] = await Promise.all([
        listAreas(),
        listTurnConfigs(),
        listAssignments(),
      ])
      const enabled: Record<number, boolean> = {}
      for (const config of configs) enabled[config.area_id] = config.enabled
      setAreas(areaRows)
      setEnabledByArea(enabled)
      setAssignments(userRows)

      const stationEntries = await Promise.all(
        areaRows
          .filter((area) => enabled[area.id])
          .map(async (area) => [area.id, await listAreaStations(area.id)] as const)
      )
      const stations: Record<number, TurnStation[]> = {}
      for (const [areaId, rows] of stationEntries) stations[areaId] = rows
      setStationsByArea(stations)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo cargar la configuración')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const user = await getSessionUser()
        if (!cancelled) setIsAdmin(user?.role === 'admin')
      } finally {
        if (!cancelled) setChecking(false)
      }
      if (!cancelled) void load()
    })()
    return () => {
      cancelled = true
    }
  }, [load])

  const officersOf = useCallback(
    (areaId: number): UserAssignment[] =>
      assignments.filter((row) => row.area_id === areaId && row.is_active),
    [assignments]
  )

  const displayUrl = (areaId: number): string =>
    typeof window === 'undefined' ? `/turnos/${areaId}` : `${window.location.origin}/turnos/${areaId}`

  const toggleArea = async (area: Area, enabled: boolean) => {
    const key = `area-${area.id}`
    setBusyKey(key)
    try {
      const config = await setAreaTurnConfig(area.id, enabled)
      setEnabledByArea((prev) => ({ ...prev, [area.id]: config.enabled }))
      if (config.enabled) {
        const stations = await listAreaStations(area.id)
        setStationsByArea((prev) => ({ ...prev, [area.id]: stations }))
      }
      toast.success(
        config.enabled
          ? `Turnos activados en ${area.name}`
          : `Turnos desactivados en ${area.name}`
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar')
    } finally {
      setBusyKey(null)
    }
  }

  const refreshStations = async (areaId: number) => {
    const stations = await listAreaStations(areaId)
    setStationsByArea((prev) => ({ ...prev, [areaId]: stations }))
  }

  const draftFor = (areaId: number) =>
    newStation[areaId] ?? { name: '', officerId: NONE, showName: true }

  const setDraft = (areaId: number, patch: Partial<{ name: string; officerId: string; showName: boolean }>) => {
    setNewStation((prev) => ({ ...prev, [areaId]: { ...draftFor(areaId), ...patch } }))
  }

  const handleCreateStation = async (area: Area) => {
    const draft = draftFor(area.id)
    const name = draft.name.trim()
    if (!name) return
    const key = `new-${area.id}`
    setBusyKey(key)
    try {
      await createAreaStation(area.id, {
        name,
        officer_user_id: draft.officerId === NONE ? null : draft.officerId,
        show_officer_name: draft.showName,
      })
      setDraft(area.id, { name: '', officerId: NONE })
      await refreshStations(area.id)
      toast.success(`Puesto "${name}" creado`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo crear el puesto')
    } finally {
      setBusyKey(null)
    }
  }

  const handleStationPatch = async (
    areaId: number,
    station: TurnStation,
    patch: { name?: string; officer_user_id?: string | null; show_officer_name?: boolean; active?: boolean }
  ) => {
    const key = `st-${station.id}`
    setBusyKey(key)
    try {
      await updateTurnStation(station.id, patch)
      await refreshStations(areaId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar el puesto')
    } finally {
      setBusyKey(null)
    }
  }

  const handleDeactivateStation = async (areaId: number, station: TurnStation) => {
    const key = `st-${station.id}`
    setBusyKey(key)
    try {
      await deactivateTurnStation(station.id)
      await refreshStations(areaId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo desactivar el puesto')
    } finally {
      setBusyKey(null)
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <p className="text-center text-muted-foreground">
          Solo el administrador puede configurar el sistema de turnos.
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild variant="outline">
            <Link href="/">Volver</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 p-4 sm:p-5 lg:p-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-primary">
          <MonitorSmartphone className="size-3.5" />
          Turnos
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
          Sistema de turnos por coordinación
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground md:text-base">
          Activa la pantalla de turnos en las coordinaciones que la usen, define sus puestos
          (módulo, ventanilla o fiscal) y asigna a cada uno su funcionario. La pantalla es
          pública: ábrela en la TV del área correspondiente.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Cargando áreas…
        </div>
      ) : areas.length === 0 ? (
        <Card className="bg-white/[0.03] py-4">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">
              No hay áreas creadas. Crea primero las coordinaciones en{' '}
              <Link href="/admin/areas" className="text-primary underline">
                Áreas
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      ) : (
        areas.map((area) => {
          const enabled = Boolean(enabledByArea[area.id])
          const stations = stationsByArea[area.id] ?? []
          const officers = officersOf(area.id)
          const draft = draftFor(area.id)
          const url = displayUrl(area.id)

          return (
            <Card key={area.id} className="bg-white/[0.03] py-4">
              <CardHeader className="pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Building2 className="size-5 text-muted-foreground" />
                    <div>
                      <CardTitle className="text-lg font-medium">{area.name}</CardTitle>
                      {area.description && (
                        <CardDescription>{area.description}</CardDescription>
                      )}
                    </div>
                    {!area.active && <Badge variant="outline">Área inactiva</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`turns-${area.id}`} className="text-sm text-muted-foreground">
                      Usar sistema de turnos
                    </Label>
                    <Switch
                      id={`turns-${area.id}`}
                      checked={enabled}
                      disabled={busyKey === `area-${area.id}` || !area.active}
                      onCheckedChange={(value) => void toggleArea(area, value)}
                    />
                  </div>
                </div>
              </CardHeader>

              {enabled && (
                <CardContent className="space-y-5 pt-4">
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-white/[0.02] p-3">
                    <span className="text-sm font-medium">Pantalla pública:</span>
                    <code className="rounded bg-white/5 px-2 py-1 text-xs">{url}</code>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => {
                        void navigator.clipboard?.writeText(url)
                        toast.success('Enlace copiado')
                      }}
                    >
                      <Copy className="size-3.5" />
                      Copiar
                    </Button>
                    <Button size="sm" variant="outline" className="gap-1.5" asChild>
                      <Link href={`/turnos/${area.id}`} target="_blank">
                        <ExternalLink className="size-3.5" />
                        Abrir pantalla
                      </Link>
                    </Button>
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-medium">
                      Puestos ({stations.length})
                    </p>
                    {stations.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        Sin puestos aún. Crea el primero abajo.
                      </p>
                    )}
                    <ul className="divide-y divide-border/60">
                      {stations.map((station) => (
                        <li key={station.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center">
                          <div className="flex min-w-[180px] flex-1 items-center gap-2">
                            <Input
                              defaultValue={station.name}
                              maxLength={120}
                              aria-label="Nombre del puesto"
                              className="max-w-[240px]"
                              onBlur={(event) => {
                                const value = event.target.value.trim()
                                if (value && value !== station.name) {
                                  void handleStationPatch(area.id, station, { name: value })
                                }
                              }}
                            />
                            {!station.active && (
                              <Badge variant="outline" className="border-amber-400/40 text-amber-300">
                                Inactivo
                              </Badge>
                            )}
                          </div>

                          <div className="flex min-w-[220px] items-center gap-2">
                            <Label className="text-xs text-muted-foreground">Funcionario</Label>
                            <Select
                              value={station.officer_user_id ?? NONE}
                              disabled={busyKey === `st-${station.id}`}
                              onValueChange={(value) =>
                                void handleStationPatch(area.id, station, {
                                  officer_user_id: value === NONE ? null : value,
                                })
                              }
                            >
                              <SelectTrigger className="h-9">
                                <SelectValue placeholder="Sin asignar" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={NONE}>Sin asignar</SelectItem>
                                {officers.map((officer) => (
                                  <SelectItem key={officer.user_id} value={officer.user_id}>
                                    {officer.full_name}
                                  </SelectItem>
                                ))}
                                {station.officer_user_id &&
                                  !officers.some((o) => o.user_id === station.officer_user_id) && (
                                    <SelectItem value={station.officer_user_id}>
                                      {station.officer_name ?? 'Funcionario actual'}
                                    </SelectItem>
                                  )}
                              </SelectContent>
                            </Select>
                          </div>

                          <label className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Checkbox
                              checked={station.show_officer_name}
                              disabled={busyKey === `st-${station.id}`}
                              onCheckedChange={(value) =>
                                void handleStationPatch(area.id, station, {
                                  show_officer_name: value === true,
                                })
                              }
                            />
                            Mostrar nombre en pantalla
                          </label>

                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyKey === `st-${station.id}`}
                            title={station.active ? 'Desactivar puesto' : 'Reactivar puesto'}
                            onClick={() => {
                              if (station.active) {
                                void handleDeactivateStation(area.id, station)
                              } else {
                                void handleStationPatch(area.id, station, { active: true })
                              }
                            }}
                          >
                            {station.active ? (
                              <Trash2 className="size-4" />
                            ) : (
                              <RotateCcw className="size-4" />
                            )}
                          </Button>
                        </li>
                      ))}
                    </ul>

                    <div className="grid gap-3 rounded-xl border border-dashed border-border/60 p-3 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)_auto_auto]">
                      <Input
                        value={draft.name}
                        maxLength={120}
                        placeholder="Nombre del puesto (ej. Módulo 3, Fiscal Pérez)"
                        onChange={(event) => setDraft(area.id, { name: event.target.value })}
                      />
                      <Select
                        value={draft.officerId}
                        onValueChange={(value) => setDraft(area.id, { officerId: value })}
                      >
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Funcionario (opcional)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>Sin asignar</SelectItem>
                          {officers.map((officer) => (
                            <SelectItem key={officer.user_id} value={officer.user_id}>
                              {officer.full_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Checkbox
                          checked={draft.showName}
                          onCheckedChange={(value) => setDraft(area.id, { showName: value === true })}
                        />
                        Mostrar nombre
                      </label>
                      <Button
                        size="sm"
                        className="gap-2"
                        disabled={busyKey === `new-${area.id}` || !draft.name.trim()}
                        onClick={() => void handleCreateStation(area)}
                      >
                        {busyKey === `new-${area.id}` ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Plus className="size-4" />
                        )}
                        Agregar puesto
                      </Button>
                    </div>
                    {officers.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        No hay funcionarios adscritos a esta área. Al asignar uno a un puesto,
                        queda adscrito automáticamente.
                      </p>
                    )}
                  </div>
                </CardContent>
              )}
            </Card>
          )
        })
      )}
    </div>
  )
}
