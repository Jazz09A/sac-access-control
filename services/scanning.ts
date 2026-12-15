/**
 * Cliente del modulo de escaneo (`/api/v1/scanning`).
 *
 * Dos caminos, segun de donde salio el identificador:
 *
 * - `resolveScanIdentifier`: el codigo 2D ya se decodifico en el dispositivo,
 *   asi que al servidor solo viaja el texto del identificador.
 * - `ocrScanDocument`: el documento exige lectura de texto; viaja el recorte
 *   comprimido y el servidor lo limpia, lo lee y lo cruza contra la base de
 *   datos en el mismo ciclo.
 */

import { ApiError, apiRequest } from '@/lib/api/client'
import { getAccessToken } from '@/lib/api/auth-token'
import { DEFAULT_LOCAL_BACKEND_URL } from '@/utils/constants'

export type ScanSource = 'code2d' | 'ocr' | 'manual'
export type ScanDocumentType = 'cedula' | 'rif' | 'certificate' | 'unknown'
export type ScanOutcome =
  | 'registered_contributor'
  | 'unregistered_identifier'
  | 'fiscal_officer'
  | 'invalid_identifier'
  | 'invalid_check_digit'
  | 'not_found'
  | 'low_confidence'
  | 'ocr_unavailable'
  | 'image_unreadable'

export interface ScanContributor {
  id: number
  cedula?: string | null
  rif?: string | null
  name?: string | null
}

export interface ScanReading {
  text: string
  confidence: number
  engine: string
}

export interface IdCardCandidate {
  nationality?: string | null
  digits: string
  normalized: string
  formatted: string
  score: number
  engine: string
  warnings: string[]
}

/** Extraccion del anverso de la cedula venezolana (numero con letra V/E). */
export interface IdCardResult {
  normalized: string
  formatted: string
  nationality?: string | null
  digits: string
  warnings: string[]
  candidates: IdCardCandidate[]
  frames_processed: number
  frames_agreed: number
}

export interface ScanDecision {
  allow: boolean
  outcome: ScanOutcome
  identifier?: string | null
  identifier_kind: 'cedula' | 'rif' | 'unknown'
  source: ScanSource
  confidence?: number | null
  contributor?: ScanContributor | null
  fiscal_officer: boolean
  readings: ScanReading[]
  /** Presente solo cuando el servidor extrajo un numero de cedula. */
  id_card?: IdCardResult | null
}

export interface ScanCapabilities {
  /** Feature flag del backend (`SCAN_ENABLED`). */
  enabled: boolean
  ocr_available: boolean
  ocr_engine?: string | null
  code2d_client_side: boolean
  max_upload_bytes: number
  /** Maximo de fotogramas aceptados por `/ocr` (`SCAN_MAX_FRAMES`). */
  max_frames: number
}

export async function getScanCapabilities(): Promise<ScanCapabilities> {
  return apiRequest<ScanCapabilities>('/api/v1/scanning/capabilities')
}

export async function resolveScanIdentifier(payload: {
  identifier: string
  document_type?: ScanDocumentType
  source?: ScanSource
}): Promise<ScanDecision> {
  return apiRequest<ScanDecision>('/api/v1/scanning/resolve', {
    method: 'POST',
    body: JSON.stringify({
      identifier: payload.identifier,
      document_type: payload.document_type ?? 'unknown',
      source: payload.source ?? 'code2d',
    }),
  })
}

/**
 * Envia los fotogramas del documento para lectura optica en el servidor.
 *
 * Acepta de 1 a `max_frames` archivos: para la cedula viaja una rafaga de
 * fotogramas del modo ID-1 y el servidor corre consenso entre ellos. Un solo
 * archivo tambien va por `images` (el backend lo trata igual que el campo
 * legado `image`).
 *
 * El `Content-Type` no se fija a proposito: el navegador debe agregar el
 * `boundary` del multipart.
 */
export async function ocrScanDocument(files: File[]): Promise<ScanDecision> {
  const formData = new FormData()
  for (const file of files.slice(0, 3)) {
    formData.append('images', file)
  }

  // En el navegador la llamada va al proxy same-origin (/api/v1/...) de esta
  // consola; en el servidor, directo al backend.
  const baseUrl =
    typeof window === 'undefined'
      ? (
          process.env.BACKEND_URL ||
          process.env.API_BASE_URL ||
          DEFAULT_LOCAL_BACKEND_URL
        ).replace(/\/+$/, '')
      : ''

  const token = await getAccessToken()
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${baseUrl}/api/v1/scanning/ocr`, {
    method: 'POST',
    body: formData,
    headers,
    cache: 'no-store',
  })

  if (!response.ok) {
    let detail: string | undefined
    try {
      const payload = await response.json()
      detail =
        typeof payload?.detail === 'string'
          ? payload.detail
          : typeof payload?.message === 'string'
            ? payload.message
            : undefined
    } catch {
      detail = undefined
    }
    throw new ApiError(
      detail || `La solicitud falló con código ${response.status}`,
      response.status,
      detail,
    )
  }

  return response.json() as Promise<ScanDecision>
}
