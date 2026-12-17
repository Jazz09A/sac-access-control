'use client'

import { useEffect, useRef } from 'react'
import { useDevRolePreview } from '@/components/providers/dev-role-preview-provider'

/**
 * Re-ejecuta `callback` cuando cambia la vista previa de la barra DEV
 * (rol o coordinación).
 *
 * Existe para que las pantallas no tengan que meter `previewVersion` en las
 * deps de su loader: ahí el linter lo acusa de dependencia innecesaria porque
 * el callback no lo lee. Aquí el contador se consume de verdad y el mount
 * normal sigue mandando el loader de siempre (con `useEffect(..., [load])`).
 *
 * No se ejecuta en el montaje: solo ante un cambio real de versión.
 */
export function usePreviewRefresh(callback: () => void): void {
  const { previewVersion } = useDevRolePreview()
  const callbackRef = useRef(callback)
  const versionRef = useRef(previewVersion)

  // Se actualiza antes del efecto de versión para que dispare el callback
  // más reciente (los efectos corren en orden de declaración).
  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  useEffect(() => {
    if (versionRef.current === previewVersion) return
    versionRef.current = previewVersion
    callbackRef.current()
  }, [previewVersion])
}
