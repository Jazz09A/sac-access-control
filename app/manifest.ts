import type { MetadataRoute } from 'next'

/**
 * Manifest de la PWA.
 *
 * `display: 'fullscreen'` es el requisito del plan de arquitectura: la
 * estacion de escaneo se instala en el dispositivo del garita y se ejecuta
 * sin barras del navegador, para que el area util sea toda la pantalla.
 */
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Control de Ingresos - Escaneo',
    short_name: 'Escaneo',
    description:
      'Estacion de escaneo de identificaciones y certificados fiscales para el control de acceso.',
    start_url: '/gate/scan',
    scope: '/',
    display: 'fullscreen',
    orientation: 'portrait',
    background_color: '#031330',
    theme_color: '#031330',
    categories: ['business', 'productivity'],
    icons: [
      {
        src: '/icon-light-32x32.png',
        sizes: '32x32',
        type: 'image/png',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  }
}
