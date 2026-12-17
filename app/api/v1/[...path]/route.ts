import { NextRequest, NextResponse } from 'next/server'
import { DEV_AREA_NONE, DEV_SCOPE_COOKIE } from '@/lib/dev-area-preview'

/**
 * Proxy same-origin hacia la API del backend.
 *
 * Por qué existe: el navegador solo puede hablar con el backend a través de
 * un túnel de Cloudflare, y ese túnel cambia de subdominio cada vez que se
 * reinicia. Con el proxy, el navegador llama SIEMPRE al mismo origen (el de
 * esta consola) y es el servidor Next quien habla con el backend por
 * `BACKEND_URL` (localhost dentro de la LAN).
 *
 * Efecto práctico:
 *  - Un solo túnel en vez de dos (solo el del frontend).
 *  - Cero CORS: el navegador nunca hace una petición cross-origin.
 *  - `ALLOWED_ORIGINS` del backend ya no hay que tocarlo al reiniciar el túnel.
 *  - Las fotos (`/api/v1/files/...`) también llegan: el backend devuelve
 *    rutas relativas y antes se pedian al origen equivocado.
 */

const COOKIE = 'sac_token'

export const dynamic = 'force-dynamic'

function normalizeBackendOrigin(raw: string): string {
  let value = raw.trim().replace(/\/+$/, '')
  if (value.endsWith('/api/v1')) {
    value = value.slice(0, -'/api/v1'.length).replace(/\/+$/, '')
  }
  return value
}

type RouteContext = { params: Promise<{ path?: string[] }> }

async function proxy(request: NextRequest, context: RouteContext): Promise<Response> {
  const backendRaw = process.env.BACKEND_URL ?? 'http://127.0.0.1:8000'
  const origin = normalizeBackendOrigin(backendRaw)

  const { path } = await context.params
  const segments = path ?? []
  const suffix = segments.map((segment) => encodeURIComponent(segment)).join('/')

  // La barra final importa: el backend registra `/contributors/` y redirige
  // (307) si se pide `/contributors`. Sin preservarla, el proxy devolveria
  // ese redirect y el navegador entraria en un bucle.
  const hasTrailingSlash = request.nextUrl.pathname.endsWith('/')

  const target = new URL(`${origin}/api/v1/${suffix}${hasTrailingSlash ? '/' : ''}`)
  const incoming = request.nextUrl.searchParams
  incoming.forEach((value, key) => target.searchParams.append(key, value))

  const headers = new Headers()
  const contentType = request.headers.get('content-type')
  if (contentType) headers.set('content-type', contentType)
  const accept = request.headers.get('accept')
  if (accept) headers.set('accept', accept)

  const token = request.cookies.get(COOKIE)?.value
  if (token) headers.set('authorization', `Bearer ${token}`)

  // Vista previa de la barra DEV: la consola manda la coordinación elegida y
  // el backend solo la escucha en entornos locales. La cookie solo existe
  // mientras el rol activo es Funcionario, así que el header viaja únicamente
  // cuando se está pidiendo.
  if (process.env.NODE_ENV === 'development') {
    const preview = request.cookies.get(DEV_SCOPE_COOKIE)?.value
    if (preview && preview !== DEV_AREA_NONE) {
      headers.set('x-dev-preview-area', preview)
    }
  }

  const method = request.method.toUpperCase()
  const hasBody = method !== 'GET' && method !== 'HEAD'

  try {
    // `redirect: 'follow'` es clave: el backend responde 307 en las rutas que
    // quiere con barra final (`/visits/`). Si ese redirect se devolviera al
    // navegador apuntaria a http://localhost:8001, que el movil no alcanza.
    // Siguiendo la redireccion aqui, el navegador solo ve la respuesta final.
    const upstream = await fetch(target, {
      method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: 'no-store',
      redirect: 'follow',
    })

    const responseHeaders = new Headers()
    const upstreamType = upstream.headers.get('content-type')
    if (upstreamType) responseHeaders.set('content-type', upstreamType)

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    })
  } catch (error) {
    console.error('Proxy al backend falló', error)
    return NextResponse.json(
      { detail: 'No hay conexión con el backend. Revisa que esté corriendo.' },
      { status: 503 },
    )
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}
