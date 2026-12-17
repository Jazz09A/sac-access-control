/**
 * Core Type Definitions for Taxpayer Entry/Exit Management System
 *
 * Nullability mirrors the API contract: every field the backend declares as
 * `Optional[...]` is serialized as `null` when absent, so it is typed as
 * `string | null` here instead of `string | undefined`.
 */

export enum ContributorType {
  NATURAL = 'persona_natural',
  LEGAL = 'persona_juridica',
  REPRESENTATIVE = 'representante',
  MANAGER = 'gestor'
}

export enum VisitStatus {
  WAITING = 'espera',
  IN_SERVICE = 'en_atencion',
  ATTENDED = 'atendido',
  INCOMPLETE = 'incompleto',
  REFERRED = 'remitido',
  FINISHED = 'finalizado'
}

export const VISIT_CLOSE_STATUSES = [
  VisitStatus.ATTENDED,
  VisitStatus.INCOMPLETE,
  VisitStatus.REFERRED,
] as const

export type VisitCloseStatus = (typeof VISIT_CLOSE_STATUSES)[number]

export interface Contributor {
  id: string
  rif: string | null
  name: string | null
  type: ContributorType
  occupation: string | null
  phone: string | null
  email: string | null
  createdAt: Date
}

export interface VisitPhoto {
  id: number
  visit_id: string
  photo_url: string
  created_at: string
}

export interface Visit {
  id: string
  contributor_id: number
  contributor_name?: string | null
  contributor_cedula?: string | null
  contributor_rif?: string | null
  ticket_no?: string | null
  fiscal_id: number
  fiscal_name?: string | null
  reason?: string | null
  observations?: string | null
  received_by: string | null
  responsible_person: string
  department: string | null
  file_number?: string | null
  entry_date: string
  entry_time: string
  exit_date?: string | null
  exit_time?: string | null
  signature_image_url?: string | null
  status: VisitStatus
  created_at: string
  queue_entered_at?: string | null
  called_at?: string | null
  closed_at?: string | null
  wait_seconds?: number | null
  attention_seconds?: number | null
  stay_seconds?: number | null
  photos?: VisitPhoto[]
  passages?: VisitPassage[]
  handoffs?: VisitHandoff[]
}

export interface VisitPassage {
  id: number
  visit_id: string
  sequence: number
  area_id?: number | null
  area_name: string
  entered_at?: string | null
  called_at?: string | null
  called_by_person_id?: string | null
  called_by_name?: string | null
  closed_at?: string | null
  ended_at?: string | null
  end_reason?: string | null
}

export interface VisitHandoff {
  id: number
  visit_id: string
  from_passage_id: number
  from_area_name: string
  to_area_name: string
  reason: string
  actor_person_id: string
  actor_name?: string | null
  created_at?: string | null
}

/**
 * Single visit as returned by the detail endpoint.
 *
 * The API sends the optional exit/signature fields as `null`; the service
 * normalizes them to `undefined` so the UI can treat "no value" as one case.
 */
export interface VisitDetail
  extends Omit<Visit, 'exit_date' | 'exit_time' | 'signature_image_url'> {
  exit_date?: string
  exit_time?: string
  signature_image_url?: string
}

export interface VisitHistory {
  id: string
  rif: string | null
  contribuyente: string | null
  registro?: string | null
  depto: string | null
  motivo: string | null
  estado: VisitStatus
}

export interface DashboardMetrics {
  totalEntriesToday: number
  currentlyInside: number
  attendedVisits: number
  pendingVisits: number
}

export interface HourlyData {
  hour: string
  visits: number
}

export interface SearchFilters {
  rif?: string
  contribuyente?: string
  registro?: string
  departamento?: string
  fecha_desde?: string
  fecha_hasta?: string
  skip?: number
  limit?: number
}

export interface Fiscal {
  id: number
  external_id: string
  name: string
  person_id: number
  email: string
  group_id: string
  supervisor_id: string
  status: boolean
}

/**
 * Área de trabajo (catálogo creado por el super administrador).
 * Reemplaza el `DEPARTMENTS` hardcodeado: la garita, la taquilla y los
 * reportes trabajan contra este catálogo dinámico.
 */
export interface Area {
  id: number
  name: string
  description: string | null
  active: boolean
  created_at: string | null
}

export interface AreaCreateInput {
  name: string
  description?: string | null
}

export interface AreaUpdateInput {
  name?: string
  description?: string | null
  active?: boolean
}

/** Adscripción funcionario → área (PUT /areas/assignments/{user_id}). */
export interface UserAssignment {
  user_id: string
  person_id: string
  full_name: string
  role: string
  is_active: boolean
  area_id: number | null
  area_name: string | null
}

/* ---------------------------------------------------------------------------
 * Turnos por área (pantalla pública + botón "Siguiente" en taquilla).
 * Espejan src/models/turn.py del backend.
 * ------------------------------------------------------------------------ */

export interface AreaTurnConfig {
  area_id: number
  enabled: boolean
}

export interface TurnStation {
  id: number
  area_id: number
  name: string
  officer_user_id: string | null
  officer_name: string | null
  show_officer_name: boolean
  active: boolean
}

export interface TurnStationCreateInput {
  name: string
  officer_user_id?: string | null
  show_officer_name?: boolean
}

export interface TurnStationUpdateInput {
  name?: string
  officer_user_id?: string | null
  show_officer_name?: boolean
  active?: boolean
}

/** Llamado sanitizado que ve la pantalla (nunca cédula/RIF). */
export interface TurnCallDisplay {
  visit_id: string
  ticket_no: string | null
  label: string
  station_id: number
  station_name: string
  officer_name: string | null
  called_at: string
  is_recall: boolean
}

export interface TurnWaitingItem {
  visit_id: string
  ticket_no: string | null
  label: string
}

/** Snapshot de la pantalla pública del área. */
export interface TurnDisplay {
  area_id: number
  area_name: string
  current_calls: TurnCallDisplay[]
  recent: TurnCallDisplay[]
  waiting: TurnWaitingItem[]
  waiting_count: number
  generated_at: string
}

/** Enlace secreto (QR) del turno de una visita, emitido en la taquilla. */
export interface TurnAccess {
  visit_id: string
  ticket_no: string | null
  token: string
}

/** Estado del turno en el teléfono del portador (GET /turns/public/{token}). */
export interface TurnPublicState {
  area_id: number | null
  area_name: string
  ticket_no: string | null
  state: 'waiting' | 'in_service' | 'finished'
  /** Personas delante en la cola (solo en espera). */
  position: number | null
  waiting_count: number
  station_name: string | null
  called_at: string | null
  generated_at: string
}

export interface TurnMeStation {
  id: number
  name: string
  show_officer_name: boolean
}

export interface TurnMeCurrent {
  visit_id: string
  ticket_no: string | null
  called_at: string | null
}

/** GET /turns/me: estado del funcionario en el módulo de turnos. */
export interface TurnMeState {
  enabled: boolean
  area_id: number | null
  area_name: string | null
  station: TurnMeStation | null
  current: TurnMeCurrent | null
  waiting_count: number
}

export interface TurnNextResponse {
  closed_visit_id: string | null
  closed_status: string | null
  called: TurnCallDisplay | null
  waiting_count: number
}
