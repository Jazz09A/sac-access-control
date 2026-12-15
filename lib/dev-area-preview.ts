// Dev-only helper: simulates the user being assigned to a specific area.
// Stored in sessionStorage so it resets on tab close.
// Only active in NODE_ENV === 'development'.

export const DEV_AREA_STORAGE_KEY = 'sac_dev_preview_area'

export const DEV_AREA_NONE = '__none__'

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
