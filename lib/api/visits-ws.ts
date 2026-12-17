import { DEFAULT_LOCAL_BACKEND_URL } from '@/utils/constants'
import { getActiveDevScope } from '@/lib/dev-area-preview'

/**
 * Base del WebSocket de visitas.
 *
 * El WebSocket NO puede pasar por el proxy HTTP de Next (una route handler no
 * hace upgrade de protocolo), asi que va directo al backend. Si no hay una
 * URL publica configurada, se usa el origen actual; y si tampoco conecta,
 * `use-visit-live` cae a polling de 9 s, que es un modo soportado.
 */
function websocketBase(): string {
  if (typeof window === 'undefined') {
    return (process.env.BACKEND_URL || DEFAULT_LOCAL_BACKEND_URL).replace(/\/+$/, '')
  }
  const publicBackend = process.env.NEXT_PUBLIC_BACKEND_URL
  if (publicBackend) return publicBackend.replace(/\/+$/, '')
  return window.location.origin
}

export function buildVisitsWebSocketUrl(accessToken: string): string {
  const httpUrl = new URL('/api/v1/ws/visits', websocketBase())
  httpUrl.searchParams.set('access_token', accessToken)
  // Vista previa DEV: el navegador no puede agregar headers a un WebSocket,
  // así que la coordinación elegida viaja como query param (solo en local
  // la escucha el backend). Ver `src/core/dev_preview.py`.
  const preview = getActiveDevScope()
  if (preview) httpUrl.searchParams.set('preview_area', preview)
  httpUrl.protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return httpUrl.toString()
}

/**
 * Canal público de la pantalla de turnos del área (sin JWT, solo lectura).
 * Mismo criterio que el WS de visitas: directo al backend, con respaldo de
 * polling en la pantalla si el socket no conecta.
 */
export function buildTurnsWebSocketUrl(areaId: number): string {
  const httpUrl = new URL(`/api/v1/ws/turns/${areaId}`, websocketBase())
  httpUrl.protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return httpUrl.toString()
}

export const VISIT_LIVE_EVENTS = new Set([
  'visit.created',
  'visit.called',
  'visit.closed',
  'visit.exited',
  'visit.updated',
  'visit.attended',
  'visit.deleted',
  'visit.derived',
  // F2/F3: transición genérica del tablero Kanban
  'visit.transitioned',
])

export function isVisitLiveEvent(eventType: unknown): boolean {
  return typeof eventType === 'string' && VISIT_LIVE_EVENTS.has(eventType)
}
