import { getAccessToken } from '@/lib/api/auth-token'
import { DEFAULT_LOCAL_BACKEND_URL } from '@/utils/constants'

export class ApiError extends Error {
  status: number
  detail?: string
  /** `detail` crudo del cuerpo de error (puede ser objeto, p. ej. código de error). */
  detailPayload?: unknown

  constructor(message: string, status: number, detail?: string, detailPayload?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.detailPayload = detailPayload
  }
}

export const getApiBaseUrl = () => {
  const isServer = typeof window === 'undefined'

  if (!isServer) {
    // En el navegador siempre same-origin: la petición pasa por el proxy
    // /api/v1/[...path] de esta misma consola. Así el backend no necesita
    // ser público (ni CORS, ni actualizar ALLOWED_ORIGINS cuando cambia el
    // subdominio del túnel de Cloudflare).
    return ''
  }

  // En el servidor se habla directo con el backend: BACKEND_URL es el origen
  // sin /api/v1.
  const serverUrl =
    process.env.BACKEND_URL || process.env.API_BASE_URL || DEFAULT_LOCAL_BACKEND_URL

  return serverUrl.replace(/\/+$/, '')
}

const buildUrl = (path: string) => `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers)

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (!headers.has('Authorization')) {
    const token = await getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  const response = await fetch(buildUrl(path), {
    ...init,
    headers,
    cache: 'no-store',
  })

  if (!response.ok) {
    let detail: string | undefined
    let errorDetail: unknown

    try {
      const payload = await response.json()
      errorDetail = payload?.detail
      detail =
        typeof errorDetail === 'string'
          ? errorDetail
          : typeof payload?.message === 'string'
            ? payload.message
            : typeof errorDetail === 'object' &&
                errorDetail !== null &&
                typeof (errorDetail as { message?: unknown }).message === 'string'
              ? (errorDetail as { message: string }).message
              : undefined
    } catch {
      detail = undefined
    }

    throw new ApiError(
      detail || `La solicitud a la API falló con código ${response.status}.`,
      response.status,
      detail,
      errorDetail
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}
