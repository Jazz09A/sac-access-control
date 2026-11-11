/**
 * Areas API Service
 *
 * Catálogo de áreas (lo crea el admin) y adscripción funcionario → área.
 * Reemplaza el `DEPARTMENTS` hardcodeado: la garita, la taquilla y la
 * adscripción de usuarios leen de este catálogo dinámico.
 */

import { apiRequest } from '@/lib/api/client'
import type {
  Area,
  AreaCreateInput,
  AreaUpdateInput,
  UserAssignment
} from '@/types'

export async function listAreas(): Promise<Area[]> {
  const data = await apiRequest<Area[]>('/api/v1/areas')
  return Array.isArray(data) ? data : []
}

export async function createArea(input: AreaCreateInput): Promise<Area> {
  return apiRequest<Area>('/api/v1/areas', {
    method: 'POST',
    body: JSON.stringify(input)
  })
}

export async function updateArea(areaId: number, input: AreaUpdateInput): Promise<Area> {
  return apiRequest<Area>(`/api/v1/areas/${areaId}`, {
    method: 'PATCH',
    body: JSON.stringify(input)
  })
}

/** Borrado lógico: desactiva el área; las visitas históricas conservan el nombre. */
export async function deactivateArea(areaId: number): Promise<Area> {
  return apiRequest<Area>(`/api/v1/areas/${areaId}`, { method: 'DELETE' })
}

/** Todos los usuarios con su área adscrita (panel admin). */
export async function listAssignments(): Promise<UserAssignment[]> {
  const data = await apiRequest<UserAssignment[]>('/api/v1/areas/assignments')
  return Array.isArray(data) ? data : []
}

/** Adscribe (o re-adscribe) un funcionario a un área. */
export async function assignUserArea(userId: string, areaId: number): Promise<UserAssignment> {
  return apiRequest<UserAssignment>(`/api/v1/areas/assignments/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({ area_id: areaId })
  })
}
