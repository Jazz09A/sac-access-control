'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useRouter } from 'next/navigation'
import { DevRolePreviewBar } from '@/components/dev/dev-role-preview-bar'
import {
  DEV_PREVIEW_STORAGE_KEY,
  DEV_ROLE_HOME,
  parseDevPreviewRole,
  type DevPreviewRole,
} from '@/lib/dev-role-preview'
import {
  DEV_AREA_STORAGE_KEY,
  DEV_AREA_NONE,
  getDevPreviewArea,
  setDevPreviewArea,
  clearDevPreviewArea,
} from '@/lib/dev-area-preview'

type DevRolePreviewContextValue = {
  role: DevPreviewRole | null
  setPreviewRole: (role: DevPreviewRole) => void
  previewArea: string | null
  setPreviewArea: (area: string | null) => void
}

const DevRolePreviewContext = createContext<DevRolePreviewContextValue | null>(null)

const isDev = process.env.NODE_ENV === 'development'

export function DevRolePreviewProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [role, setRole] = useState<DevPreviewRole | null>(null)
  const [previewArea, setAreaState] = useState<string | null>(null)

  useEffect(() => {
    if (!isDev) return
    setRole(parseDevPreviewRole(sessionStorage.getItem(DEV_PREVIEW_STORAGE_KEY)))
    setAreaState(getDevPreviewArea())
    setMounted(true)
  }, [])

  const setPreviewRole = useCallback(
    (next: DevPreviewRole) => {
      if (!isDev) return
      sessionStorage.setItem(DEV_PREVIEW_STORAGE_KEY, next)
      setRole(next)
      router.push(DEV_ROLE_HOME[next])
    },
    [router],
  )

  const setPreviewArea = useCallback((area: string | null) => {
    if (!isDev) return
    if (area) {
      setDevPreviewArea(area)
    } else {
      clearDevPreviewArea()
    }
    setAreaState(area)
  }, [])

  const value = useMemo(
    () => ({ role, setPreviewRole, previewArea, setPreviewArea }),
    [role, setPreviewRole, previewArea, setPreviewArea],
  )

  return (
    <DevRolePreviewContext.Provider value={value}>
      {children}
      {isDev && mounted ? (
        <DevRolePreviewBar
          role={role}
          onRoleChange={setPreviewRole}
          area={previewArea}
          onAreaChange={setPreviewArea}
        />
      ) : null}
    </DevRolePreviewContext.Provider>
  )
}

export function useDevRolePreview() {
  const ctx = useContext(DevRolePreviewContext)
  if (!ctx) {
    return {
      role: null as DevPreviewRole | null,
      setPreviewRole: (_role: DevPreviewRole) => {},
      previewArea: null as string | null,
      setPreviewArea: (_area: string | null) => {},
    }
  }
  return ctx
}
