/* eslint-disable no-restricted-globals */
/**
 * Service worker de la consola de acceso.
 *
 * Objetivo: que la estacion de escaneo siga abriendo aunque se caiga la red
 * de la LAN (el operador no puede quedarse sin la pantalla de la garita).
 *
 * Reglas:
 * - Las peticiones a la API **nunca** se cachean: un dato viejo en control
 *   de acceso es peor que no tener dato.
 * - Los estaticos (`/_next/static`, `/vendor`, iconos) se sirven desde cache.
 * - Las paginas usan red primero y caen a cache si la red falla.
 */

// v2: invalida caches v1 que pudieron guardar URLs de /login con credenciales.
const CACHE_NAME = 'sac-shell-v2'
const OFFLINE_URL = '/gate/scan'

// Nunca cachear peticiones que puedan contener credenciales o tokens.
const SENSITIVE_QUERY_KEYS = ['username', 'password', 'access_token', 'refresh_token']

const PRECACHE_URLS = ['/gate/scan', '/icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/vendor/') ||
    url.pathname.startsWith('/icon') ||
    url.pathname.startsWith('/apple-icon') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.wasm') ||
    url.pathname.endsWith('.task')
  )
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // La API nunca se cachea.
  if (url.pathname.startsWith('/api/')) return

  // El login tampoco: una URL antigua con ?password=... no debe persistir en
  // Cache Storage. Tampoco se cachea ninguna URL con claves sensibles.
  if (url.pathname === '/login') return
  if (SENSITIVE_QUERY_KEYS.some((key) => url.searchParams.has(key))) return

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined)
            return response
          }),
      ),
    )
    return
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone()
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined)
        return response
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || caches.match(OFFLINE_URL)),
      ),
  )
})
