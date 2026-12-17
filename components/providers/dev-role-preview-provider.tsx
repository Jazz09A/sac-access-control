'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { DevRolePreviewBar } from '@/components/dev/dev-role-preview-bar'
import {
  DEV_PREVIEW_STORAGE_KEY,
  DEV_ROLE_HOME,
  parseDevPreviewRole,
  type DevPreviewRole,
} from '@/lib/dev-role-preview'
import {
  clearDevPreviewArea,
  getDevPreviewArea,
  setActiveDevScope,
  setDevPreviewArea,
} from '@/lib/dev-area-preview'
import { listAreas } from '@/services/areas'
import type { Area } from '@/types'

export type DevAreasStatus = 'loading' | 'ready' | 'empty' | 'error'

type DevRolePreviewContextValue = {
  role: DevPreviewRole | null
  setPreviewRole: (role: DevPreviewRole) => void
  /** Coordinación elegida en la barra (solo la usa el rol Funcionario). */
  previewArea: string | null
  setPreviewArea: (area: string | null) => void
  /** Catálogo real de coordinaciones (`GET /api/v1/areas`). */
  areas: Area[]
  areasStatus: DevAreasStatus
  /**
   * Se incrementa en cada cambio de rol o de coordinación. Las pantallas lo
   * ponen en las deps de su efecto de carga: así todos los datos se refrescan
   * sin tener que cablear cada pantalla a mano.
   */
  previewVersion: number
}

const DevRolePreviewContext = createContext<DevRolePreviewContextValue | null>(null)

const isDev = process.env.NODE_ENV === 'development'

export function DevRolePreviewProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)
  const [role, setRole] = useState<DevPreviewRole | null>(null)
  const [previewArea, setAreaState] = useState<string | null>(null)
  const [areas, setAreas] = useState<Area[]>([])
  const [areasStatus, setAreasStatus] = useState<DevAreasStatus>('loading')
  const [previewVersion, setPreviewVersion] = useState(0)

  const areasRef = useRef<Area[]>([])
  const areasRequestRef = useRef<Promise<Area[]> | null>(null)
  const areasErrorRef = useRef(false)

  /** Catálogo de coordinaciones, cargado una vez y reintentable si falla. */
  const loadAreas = useCallback(async (): Promise<Area[]> => {
    if (areasRef.current.length > 0) return areasRef.current
    if (!areasRequestRef.current) {
      areasRequestRef.current = listAreas()
        .then((list) => {
          const active = list.filter((area) => area.active)
          areasRef.current = active
          areasErrorRef.current = false
          setAreas(active)
          setAreasStatus(active.length > 0 ? 'ready' : 'empty')
          return active
        })
        .catch(() => {
          // Se limpia para que el siguiente intento vuelva a consultar.
          areasRequestRef.current = null
          areasErrorRef.current = true
          setAreasStatus('error')
          return [] as Area[]
        })
    }
    return areasRequestRef.current
  }, [])

  /**
   * La cookie que alimenta el header hacia el backend solo existe mientras el
   * rol activo es Funcionario. Al salir de ahí se apaga el filtro y
   * Gerente/Admin vuelven a ver todas las coordinaciones; la selección queda
   * guardada para cuando vuelvas.
   */
  const syncScope = useCallback((nextRole: DevPreviewRole | null, nextArea: string | null) => {
    setActiveDevScope(nextRole === 'officer' && nextArea ? nextArea : null)
  }, [])

  /**
   * Garantiza que Funcionario tenga una coordinación vigente. Si la recordada
   * no existe en el catálogo (o no hay ninguna), elige una al azar, la
   * persiste y devuelve la efectiva.
   *
   * `notify` controla el aviso: solo al cambiar de rol, no en cada recarga.
   */
  const ensureOfficerArea = useCallback(
    async (current: string | null, notify: boolean): Promise<string | null> => {
      const catalogue = await loadAreas()
      if (catalogue.length === 0) {
        if (notify) {
          toast.error(
            areasErrorRef.current
              ? 'No se pudo cargar el catálogo de coordinaciones'
              : 'No hay coordinaciones creadas en el catálogo',
          )
        }
        return current
      }

      const known = Boolean(current) && catalogue.some((item) => item.name === current)
      if (known) return current

      const picked = catalogue[Math.floor(Math.random() * catalogue.length)]
      setDevPreviewArea(picked.name)
      if (notify) {
        toast.info(
          current
            ? `La coordinación "${current}" ya no existe. Nueva: ${picked.name}`
            : `Coordinación asignada: ${picked.name} — cámbiala desde la barra DEV`,
        )
      }
      return picked.name
    },
    [loadAreas],
  )

  useEffect(() => {
    if (!isDev) return
    const storedRole = parseDevPreviewRole(sessionStorage.getItem(DEV_PREVIEW_STORAGE_KEY))
    const storedArea = getDevPreviewArea()
    setRole(storedRole)
    setAreaState(storedArea)
    syncScope(storedRole, storedArea)
    setMounted(true)
    // El catálogo solo lo necesita Funcionario: así el resto de roles no
    // disparan una consulta extra en cada carga de página.
    if (storedRole !== 'officer') return
    // Recuperar la sesión también garantiza coordinación: si la guardada ya
    // no existe, se sustituye por una al azar (sin avisar en cada recarga).
    void ensureOfficerArea(storedArea, false).then((area) => {
      if (area === storedArea) return
      setAreaState(area)
      syncScope('officer', area)
    })
  }, [ensureOfficerArea, syncScope])

  /**
   * Refresco global: avanza la versión (las pantallas refetchean) y recarga
   * los componentes de servidor de la ruta actual.
   */
  const applyChange = useCallback(
    (navigateTo?: string) => {
      setPreviewVersion((version) => version + 1)
      if (navigateTo && navigateTo !== pathname) {
        router.push(navigateTo)
      } else {
        router.refresh()
      }
    },
    [pathname, router],
  )

  const setPreviewRole = useCallback(
    (next: DevPreviewRole) => {
      if (!isDev) return
      sessionStorage.setItem(DEV_PREVIEW_STORAGE_KEY, next)

      if (next === 'officer') {
        // El funcionario nunca se queda sin coordinación: si no hay una
        // elegida (o la que había ya no existe en el catálogo), se asigna
        // una al azar y se avisa para que se pueda cambiar desde la barra.
        void ensureOfficerArea(getDevPreviewArea(), true).then((area) => {
          setRole(next)
          setAreaState(area)
          syncScope(next, area)
          applyChange(DEV_ROLE_HOME[next])
        })
        return
      }

      // Fuera de Funcionario el filtro se apaga, pero la coordinación elegida
      // se recuerda por si vuelves al rol.
      const area = getDevPreviewArea()
      setRole(next)
      setAreaState(area)
      syncScope(next, area)
      applyChange(DEV_ROLE_HOME[next])
    },
    [applyChange, ensureOfficerArea, syncScope],
  )

  const setPreviewArea = useCallback(
    (area: string | null) => {
      if (!isDev) return
      if (area) {
        setDevPreviewArea(area)
      } else {
        clearDevPreviewArea()
      }
      setAreaState(area)
      syncScope(role, area)
      // Cambiar de coordinación refresca todos los datos de la pantalla.
      applyChange()
    },
    [applyChange, role, syncScope],
  )

  const value = useMemo(
    () => ({
      role,
      setPreviewRole,
      previewArea,
      setPreviewArea,
      areas,
      areasStatus,
      previewVersion,
    }),
    [role, setPreviewRole, previewArea, setPreviewArea, areas, areasStatus, previewVersion],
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
          areas={areas}
          areasStatus={areasStatus}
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
      areas: [] as Area[],
      areasStatus: 'loading' as DevAreasStatus,
      previewVersion: 0,
    }
  }
  return ctx
}
