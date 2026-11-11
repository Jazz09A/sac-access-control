'use client'

import { useEffect } from 'react'

/**
 * Registra el service worker de la PWA.
 *
 * Sin service worker la aplicacion no es instalable, y el requisito del plan
 * de arquitectura es justamente que la estacion de escaneo se instale en el
 * dispositivo y se ejecute a pantalla completa.
 *
 * El registro es deliberadamente escueto: si el navegador no soporta service
 * workers (o la pagina se sirve desde un contexto inseguro), la estacion
 * sigue funcionando, solo que sin modo instalable.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!('serviceWorker' in navigator)) return
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
      return
    }

    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
        console.error('No se pudo registrar el service worker', error)
      })
    }

    if (document.readyState === 'complete') {
      register()
      return
    }
    window.addEventListener('load', register)
    return () => window.removeEventListener('load', register)
  }, [])

  return null
}
