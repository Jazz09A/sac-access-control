/**
 * Resolución canónica del origen del backend.
 *
 * Antes esta lógica estaba duplicada en `lib/api/client.ts` y `services/visits.ts`,
 * con listas de fallbacks distintas. Eso hacía que una ruta could funcionar y otra
 * no según dónde se llamara. Ahora hay una sola fuente.
 *
 * Reglas:
 *  - El navegador SOLO puede leer variables `NEXT_PUBLIC_*`. En el cliente,
 *    `BACKEND_URL` / `API_BASE_URL` son `undefined` aunque estén en el `.env`.
 *  - El origen se normaliza: sin barra final y sin el sufijo `/api/v1`
 *    (las rutas ya lo agregan).
 *  - `DEFAULT_LOCAL_BACKEND_URL` es el último recurso para desarrollo local.
 */

export const DEFAULT_LOCAL_BACKEND_URL = 'http://localhost:8000'

/** Quita la barra final y el sufijo `/api/v1` si viniera pegado. */
export function normalizeBackendOrigin(raw: string): string {
  let value = raw.trim().replace(/\/+$/, '')
  if (value.endsWith('/api/v1')) {
    value = value.slice(0, -'/api/v1'.length).replace(/\/+$/, '')
  }
  return value
}

/**
 * Origen del backend para el contexto actual (servidor o navegador).
 *
 * En el servidor se evalúan `BACKEND_URL` y `API_BASE_URL`; en el cliente,
 * solo los `NEXT_PUBLIC_*`.
 */
export function getBackendOrigin(): string {
  const isServer = typeof window === 'undefined'

  const candidate = isServer
    ? process.env.BACKEND_URL || process.env.API_BASE_URL
    : undefined

  const publicCandidate =
    process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_BASE_URL

  const raw = publicCandidate || candidate || DEFAULT_LOCAL_BACKEND_URL

  return normalizeBackendOrigin(raw)
}

/**
 * Origen del backend con el prefijo `/api/v1` listo para concatenar.
 *
 * OJO con la convención: `lib/api/client.ts` arma las URLs como
 * `base + path` donde el `path` YA empieza con `/api/v1/...`.
 * Por eso el "base" de ese helper es el ORIGEN pelado, no esta función.
 */
export function getApiV1BaseUrl(): string {
  return `${getBackendOrigin()}/api/v1`
}
