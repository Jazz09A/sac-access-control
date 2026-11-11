'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getScanCapabilities, type ScanCapabilities } from '@/services/scanning'

/**
 * Estado del modulo de escaneo (feature flag).
 *
 * La fuente de verdad es el backend (`SCAN_ENABLED`): la consola pregunta y
 * esconde la estacion cuando esta apagada. Asi se puede encender o apagar
 * desde el servidor sin recompilar el frontend.
 *
 * Si la consulta falla (backend caido, red, etc.) se asume DESHABILITADO:
 * fail closed. Un modulo de acceso que no se puede verificar no se expone.
 */
type ScanFeatureContextValue = {
  enabled: boolean
  loading: boolean
  capabilities: ScanCapabilities | null
}

const ScanFeatureContext = createContext<ScanFeatureContextValue>({
  enabled: false,
  loading: true,
  capabilities: null,
})

export function ScanFeatureProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [capabilities, setCapabilities] = useState<ScanCapabilities | null>(null)

  useEffect(() => {
    let cancelled = false

    getScanCapabilities()
      .then((result) => {
        if (cancelled) return
        setCapabilities(result)
        setEnabled(Boolean(result.enabled))
      })
      .catch(() => {
        if (!cancelled) setEnabled(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo(
    () => ({ enabled, loading, capabilities }),
    [enabled, loading, capabilities],
  )

  return <ScanFeatureContext.Provider value={value}>{children}</ScanFeatureContext.Provider>
}

export function useScanFeature(): ScanFeatureContextValue {
  return useContext(ScanFeatureContext)
}
