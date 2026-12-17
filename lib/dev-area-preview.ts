// Dev-only helper: simulates the user being assigned to a specific area.
//
// Dos almacenamientos, con propósitos distintos:
//
//  - `sessionStorage` recuerda la coordinación elegida mientras viva la pestaña.
//    Por eso sobrevive a un cambio de rol: si vuelves a Funcionario retomas la
//    misma coordinación en vez de que te toque otra al azar.
//  - La **cookie** `sac_dev_preview_scope` es la que alimenta el header
//    `x-dev-preview-area`: solo existe mientras el rol activo es Funcionario
//    (el proxy de Next corre en el servidor y solo puede leer cookies).
//    Al salir de Funcionario se borra, así Gerente/Admin vuelven a ver todas
//    las coordinaciones.
//
// Solo activo en NODE_ENV === 'development'.

export const DEV_AREA_STORAGE_KEY = 'sac_dev_preview_area'

/** Cookie que el proxy Next convierte en el header hacia el backend. */
export const DEV_SCOPE_COOKIE = 'sac_dev_preview_scope'

export const DEV_AREA_NONE = '__none__'

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 12

export function getDevPreviewArea(): string | null {
  if (typeof window === 'undefined') return null
  const v = sessionStorage.getItem(DEV_AREA_STORAGE_KEY)
  return v && v !== DEV_AREA_NONE ? v : null
}

export function setDevPreviewArea(area: string): void {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(DEV_AREA_STORAGE_KEY, area)
  }
}

export function clearDevPreviewArea(): void {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(DEV_AREA_STORAGE_KEY, DEV_AREA_NONE)
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
  if (!match) return null
  const value = decodeURIComponent(match.slice(name.length + 1))
  return value && value !== DEV_AREA_NONE ? value : null
}

function writeCookie(name: string, value: string | null): void {
  if (typeof document === 'undefined') return
  if (!value) {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`
    return
  }
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`
}

/** Coordinación que el backend está aplicando ahora mismo (`null` = ninguna). */
export function getActiveDevScope(): string | null {
  return readCookie(DEV_SCOPE_COOKIE)
}

/**
 * Activa o desactiva el filtro de coordinación hacia el backend.
 * `null` apaga el override: el sistema vuelve a su comportamiento normal.
 */
export function setActiveDevScope(area: string | null): void {
  writeCookie(DEV_SCOPE_COOKIE, area)
}
