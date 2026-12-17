/**
 * Turnos API Service
 *
 * Módulo de turnos por área (pantalla pública + botón "Siguiente") y
 * enlace de turno por QR para el teléfono del portador.
 * Espeja /api/v1/turns del backend.
 */

import { ApiError, apiRequest } from '@/lib/api/client'
import type {
  AreaTurnConfig,
  TurnAccess,
  TurnCallDisplay,
  TurnDisplay,
  TurnMeState,
  TurnNextResponse,
  TurnPublicState,
  TurnStation,
  TurnStationCreateInput,
  TurnStationUpdateInput,
  VisitCloseStatus,
} from '@/types'

/** Error estructurado cuando el cierre exige nombre y/o motivo primero. */
export class TurnIntakeRequiredError extends Error {
  visitId: string
  ticketNo: string | null
  missingName: boolean
  missingReason: boolean
  contributorName: string | null

  constructor(
    visitId: string,
    ticketNo: string | null,
    missingName: boolean,
    missingReason: boolean,
    contributorName: string | null
  ) {
    super('La visita actual necesita nombre y motivo para cerrarla')
    this.name = 'TurnIntakeRequiredError'
    this.visitId = visitId
    this.ticketNo = ticketNo
    this.missingName = missingName
    this.missingReason = missingReason
    this.contributorName = contributorName
  }
}

interface IntakeDetail {
  visit_id: string
  ticket_no: string | null
  missing_name: boolean
  missing_reason: boolean
  contributor_name: string | null
}

function intakeDetail(error: unknown): IntakeDetail | null {
  if (!(error instanceof ApiError)) return null
  const payload = error.detailPayload
  if (
    typeof payload === 'object' &&
    payload !== null &&
    (payload as { code?: unknown }).code === 'intake_required' &&
    typeof (payload as { visit_id?: unknown }).visit_id === 'string'
  ) {
    const detail = payload as Partial<IntakeDetail> & { visit_id: string }
    return {
      visit_id: detail.visit_id,
      ticket_no: detail.ticket_no ?? null,
      missing_name: detail.missing_name ?? true,
      missing_reason: detail.missing_reason ?? true,
      contributor_name: detail.contributor_name ?? null,
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Admin: configuración por área
// ---------------------------------------------------------------------------

/** Config de turnos de todas las áreas configuradas (admin). */
export async function listTurnConfigs(): Promise<AreaTurnConfig[]> {
  const data = await apiRequest<AreaTurnConfig[]>('/api/v1/turns/config')
  return Array.isArray(data) ? data : []
}

export async function getAreaTurnConfig(areaId: number): Promise<AreaTurnConfig> {
  return apiRequest<AreaTurnConfig>(`/api/v1/turns/areas/${areaId}/config`)
}

export async function setAreaTurnConfig(
  areaId: number,
  enabled: boolean
): Promise<AreaTurnConfig> {
  return apiRequest<AreaTurnConfig>(`/api/v1/turns/areas/${areaId}/config`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  })
}

// ---------------------------------------------------------------------------
// Admin: puestos
// ---------------------------------------------------------------------------

export async function listAreaStations(
  areaId: number,
  includeInactive = true
): Promise<TurnStation[]> {
  const params = includeInactive ? '?include_inactive=true' : ''
  const data = await apiRequest<TurnStation[]>(
    `/api/v1/turns/areas/${areaId}/stations${params}`
  )
  return Array.isArray(data) ? data : []
}

export async function createAreaStation(
  areaId: number,
  input: TurnStationCreateInput
): Promise<TurnStation> {
  return apiRequest<TurnStation>(`/api/v1/turns/areas/${areaId}/stations`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateTurnStation(
  stationId: number,
  input: TurnStationUpdateInput
): Promise<TurnStation> {
  return apiRequest<TurnStation>(`/api/v1/turns/stations/${stationId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

/** Borrado lógico del puesto (desactivar). */
export async function deactivateTurnStation(stationId: number): Promise<TurnStation> {
  return apiRequest<TurnStation>(`/api/v1/turns/stations/${stationId}`, {
    method: 'DELETE',
  })
}

// ---------------------------------------------------------------------------
// Funcionario: estado, siguiente y repetir
// ---------------------------------------------------------------------------

export async function getMyTurnState(): Promise<TurnMeState> {
  return apiRequest<TurnMeState>('/api/v1/turns/me')
}

/**
 * Botón Siguiente: cierra la atención actual del puesto y llama al próximo
 * en espera. Lanza TurnIntakeRequiredError si la visita actual necesita
 * nombre/motivo antes de poder cerrarse.
 */
export async function nextTurn(closeStatus?: VisitCloseStatus): Promise<TurnNextResponse> {
  try {
    return await apiRequest<TurnNextResponse>('/api/v1/turns/next', {
      method: 'POST',
      body: JSON.stringify(closeStatus ? { close_status: closeStatus } : {}),
    })
  } catch (error) {
    const detail = intakeDetail(error)
    if (detail) {
      throw new TurnIntakeRequiredError(
        detail.visit_id,
        detail.ticket_no,
        detail.missing_name,
        detail.missing_reason,
        detail.contributor_name
      )
    }
    throw error
  }
}

/** Re-anuncia el turno en atención del puesto (sin avanzar la cola). */
export async function recallTurn(): Promise<TurnCallDisplay> {
  return apiRequest<TurnCallDisplay>('/api/v1/turns/recall', { method: 'POST' })
}

// ---------------------------------------------------------------------------
// Público: pantalla del área (sin sesión, solo lectura)
// ---------------------------------------------------------------------------

export async function getTurnDisplay(areaId: number): Promise<TurnDisplay> {
  return apiRequest<TurnDisplay>(`/api/v1/turns/display/${areaId}`)
}

// ---------------------------------------------------------------------------
// Público: enlace de turno por QR (la persona lo ve en su teléfono)
// ---------------------------------------------------------------------------

/**
 * Taquilla: token secreto de la visita para el QR (get-or-create).
 * Se pide al registrar el ingreso; el QR apunta a `/turno/{token}`.
 */
export async function getVisitTurnAccess(visitId: string): Promise<TurnAccess> {
  return apiRequest<TurnAccess>(`/api/v1/turns/visits/${visitId}/access`, {
    method: 'POST',
  })
}

/**
 * Estado del turno en el teléfono del portador (sin sesión).
 * Lanza ApiError 410 con detailPayload.code `released` cuando la persona
 * se retiró (número liberado) o `expired` al cambiar de día.
 */
export async function getPublicTurn(token: string): Promise<TurnPublicState> {
  return apiRequest<TurnPublicState>(`/api/v1/turns/public/${token}`)
}
