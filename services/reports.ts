/**
 * Reportes y vista en vivo de gerencia (F4).
 *
 * Espejo de los modelos del backend en
 * `sac-administrative-backend/src/models/visit_audit.py`
 * (AreaReport*, OfficerReport*, ReversalReport*, ActiveAttention*).
 */

import { apiRequest } from '@/lib/api/client'
import { getVenezuelaDate } from '@/utils/formatters'

/** Agregado de un área en el rango consultado (base: pasaje/tramo). */
export interface AreaReportItem {
  department: string
  total: number
  /** Personas distintas que pasaron por el área. */
  visitas: number
  /** Tramos atendidos en el área (una persona derivada cuenta en cada área). */
  atenciones: number
  esperas: number
  esperando: number
  en_atencion: number
  cerradas: number
  derivadas: number
  finalizadas: number
  avg_wait_seconds: number | null
  avg_attention_seconds: number | null
}

export interface AreaReportResponse {
  date_from: string
  date_to: string
  items: AreaReportItem[]
}

/**
 * Agregado de un funcionario. Quien llamó atiende: el actor se deriva
 * de la transición `espera → en_atencion` en la auditoría.
 */
export interface OfficerReportItem {
  actor_person_id: string
  actor_name: string | null
  atenciones: number
  avg_wait_seconds: number | null
  avg_attention_seconds: number | null
}

export interface OfficerReportResponse {
  date_from: string
  date_to: string
  items: OfficerReportItem[]
}

/** Una reversión auditada: quién movió hacia atrás y por qué. */
export interface ReversalReportItem {
  transition_id: number
  visit_id: string
  ticket_no: string | null
  department: string | null
  contributor_name: string | null
  from_status: string
  to_status: string
  reason: string | null
  actor_person_id: string
  actor_name: string | null
  created_at: string | null
}

export interface ReversalReportResponse {
  date_from: string
  date_to: string
  total: number
  items: ReversalReportItem[]
}

/** Una derivación entre áreas: origen, destino, motivo y funcionario. */
export interface DerivationReportItem {
  handoff_id: number
  visit_id: string
  ticket_no: string | null
  contributor_name: string | null
  from_area_name: string
  to_area_name: string
  reason: string
  actor_person_id: string
  actor_name: string | null
  created_at: string | null
}

export interface DerivationReportResponse {
  date_from: string
  date_to: string
  total: number
  items: DerivationReportItem[]
}

/** Fila de la vista en vivo 'quién atiende qué' (solo nombres). */
export interface ActiveAttentionItem {
  visit_id: string
  ticket_no: string | null
  department: string | null
  contributor_name: string | null
  actor_person_id: string | null
  actor_name: string | null
  called_at: string | null
}

export interface ActiveAttentionResponse {
  items: ActiveAttentionItem[]
}

/** Rango de fechas de los reportes; el backend aplica hoy por defecto. */
export interface ReportRange {
  fecha_desde?: string
  fecha_hasta?: string
  departamento?: string
}

function rangeParams(range: ReportRange): URLSearchParams {
  const params = new URLSearchParams()
  if (range.fecha_desde) params.set('fecha_desde', range.fecha_desde)
  if (range.fecha_hasta) params.set('fecha_hasta', range.fecha_hasta)
  if (range.departamento) params.set('departamento', range.departamento)
  return params
}

function todayRange(): ReportRange {
  const today = getVenezuelaDate()
  return { fecha_desde: today, fecha_hasta: today }
}

/** Reporte por área: volúmenes por estado y tiempos promedio. */
export async function getAreasReport(range: ReportRange = {}): Promise<AreaReportResponse> {
  const effective = range.fecha_desde || range.fecha_hasta ? range : todayRange()
  const qs = rangeParams(effective).toString()
  return apiRequest<AreaReportResponse>(`/api/v1/visits/reports/areas${qs ? `?${qs}` : ''}`)
}

/** Reporte por funcionario: cuántas personas atendió y sus tiempos. */
export async function getOfficersReport(range: ReportRange = {}): Promise<OfficerReportResponse> {
  const effective = range.fecha_desde || range.fecha_hasta ? range : todayRange()
  const qs = rangeParams(effective).toString()
  return apiRequest<OfficerReportResponse>(`/api/v1/visits/reports/officers${qs ? `?${qs}` : ''}`)
}

/** Reversiones auditadas: quién movió hacia atrás, cuándo y con qué razón. */
export async function getReversalsReport(range: ReportRange = {}): Promise<ReversalReportResponse> {
  const effective = range.fecha_desde || range.fecha_hasta ? range : todayRange()
  const qs = rangeParams(effective).toString()
  return apiRequest<ReversalReportResponse>(`/api/v1/visits/reports/reversals${qs ? `?${qs}` : ''}`)
}

/** Reporte de derivaciones entre áreas en el rango seleccionado. */
export async function getDerivationsReport(range: ReportRange = {}): Promise<DerivationReportResponse> {
  const effective = range.fecha_desde || range.fecha_hasta ? range : todayRange()
  const qs = rangeParams(effective).toString()
  return apiRequest<DerivationReportResponse>(`/api/v1/visits/reports/derivations${qs ? `?${qs}` : ''}`)
}

/**
 * Vista en vivo 'quién atiende qué'. El servidor limita el resultado al
 * área adscrita del funcionario (admin/manager ve todas).
 */
export async function getLiveActive(departamento?: string): Promise<ActiveAttentionItem[]> {
  const qs = departamento ? `?departamento=${encodeURIComponent(departamento)}` : ''
  const response = await apiRequest<ActiveAttentionResponse>(
    `/api/v1/visits/live/active${qs}`
  )
  return Array.isArray(response.items) ? response.items : []
}
