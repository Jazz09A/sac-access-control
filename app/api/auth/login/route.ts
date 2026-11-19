import { NextResponse } from 'next/server'

const COOKIE = 'sac_token'
const USER_NAME_COOKIE = 'sac_user_name'

/**
 * Claves que NUNCA deben viajar en la query string. La contraseña en una URL
 * queda en el historial del navegador, en los logs del proxy y en el Referer.
 */
const SENSITIVE_QUERY_KEYS = [
  'username',
  'password',
  'person_id',
  'access_token',
  'refresh_token',
] as const

const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
}

function hasSensitiveQuery(url: URL): boolean {
  return SENSITIVE_QUERY_KEYS.some((key) => url.searchParams.has(key))
}

/** Un submit nativo del formulario (sin JS) envía Sec-Fetch-Mode: navigate. */
function isNativeFormPost(request: Request): boolean {
  if (request.headers.get('sec-fetch-mode') === 'navigate') return true
  return (request.headers.get('accept') ?? '').includes('text/html')
}

function redirectTo(requestUrl: URL, pathname: string): NextResponse {
  const response = NextResponse.redirect(new URL(pathname, requestUrl.origin), 303)
  response.headers.set('Cache-Control', NO_STORE_HEADERS['Cache-Control'])
  response.headers.set('Pragma', NO_STORE_HEADERS.Pragma)
  return response
}

/** Origen del API (solo host:puerto). Si en .env pusiste .../api/v1, se quita para no duplicar la ruta. */
function normalizeBackendOrigin(raw: string): string {
  let u = raw.trim().replace(/\/+$/, '')
  if (u.endsWith('/api/v1')) {
    u = u.slice(0, -'/api/v1'.length).replace(/\/+$/, '')
  }
  return u
}

function backendLoginUrl(base: string) {
  return `${normalizeBackendOrigin(base)}/api/v1/auth/login`
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url)

  // Nunca procesar credenciales que llegaron por URL: se rechazan sin
  // reflejarlas en la respuesta.
  if (hasSensitiveQuery(requestUrl)) {
    return NextResponse.json(
      { detail: 'Las credenciales deben enviarse en el cuerpo de la petición, nunca en la URL.' },
      { status: 400, headers: NO_STORE_HEADERS },
    )
  }

  const nativeForm = isNativeFormPost(request)
  const backendRaw = process.env.BACKEND_URL ?? 'http://127.0.0.1:8000'
  const backend = normalizeBackendOrigin(backendRaw)

  // Logs de diagnóstico detallados
  // console.log('[API Login] ========== INICIO LOGIN ==========')
  // console.log('[API Login] BACKEND_URL env:', process.env.BACKEND_URL)
  // console.log('[API Login] BACKEND_URL usado:', backendRaw)
  // console.log('[API Login] Backend normalizado:', backend)
  // console.log('[API Login] NODE_ENV:', process.env.NODE_ENV)
  // console.log('[API Login] Request URL:', request.url)
  // console.log('[API Login] Request headers:', Object.fromEntries(request.headers.entries()))

  let body: { username?: string; password?: string }
  const contentType = request.headers.get('content-type') || ''

  try {
    if (contentType.includes('application/json')) {
      body = await request.json()
    } else if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      body = {
        username: formData.get('username')?.toString(),
        password: formData.get('password')?.toString()
      }
    } else {
      // Try JSON as default
      body = await request.json()
    }
    // console.log('[API Login] Body recibido:', { username: body.username, hasPassword: !!body.password })
  } catch (err) {
    console.error('[API Login] Error parseando body:', err)
    if (nativeForm) return redirectTo(requestUrl, '/login?error=1')
    return NextResponse.json(
      { detail: 'Cuerpo inválido' },
      { status: 400, headers: NO_STORE_HEADERS },
    )
  }

  const url = backendLoginUrl(backendRaw)
  // console.log('[API Login] URL backend completa:', url)
  // console.log('[API Login] Enviando petición al backend...')

  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        person_id: body.username ?? '',
        password: body.password ?? '',
      }),
      cache: 'no-store',
    })
    // console.log('[API Login] Backend response status:', res.status)
    // console.log('[API Login] Backend response headers:', Object.fromEntries(res.headers.entries()))
  } catch (err) {
    console.error('[API Login] ERROR conectando al backend:', err)
    console.error('[API Login] Error details:', err instanceof Error ? err.message : String(err))
    if (nativeForm) return redirectTo(requestUrl, '/login?error=backend')
    return NextResponse.json(
      {
        detail:
          `No hay conexión con el API en ${backend}. Error: ${err instanceof Error ? err.message : String(err)}`,
      },
      { status: 503, headers: NO_STORE_HEADERS },
    )
  }

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    if (nativeForm) return redirectTo(requestUrl, '/login?error=1')
    if (res.status === 404) {
      return NextResponse.json(
        {
          detail:
            'El backend respondió 404 en /api/v1/auth/login. Revisa: (1) BACKEND_URL en .env.local debe ser solo el origen, p. ej. http://127.0.0.1:8000 — sin /api/v1 al final; (2) reinicia uvicorn con el código actual; (3) en http://127.0.0.1:8000/docs debe existir POST /api/v1/auth/login.',
        },
        { status: 502, headers: NO_STORE_HEADERS },
      )
    }
    const raw =
      typeof data === 'object' && data !== null && 'detail' in data
        ? (data as { detail: unknown }).detail
        : null
    const detail =
      typeof raw === 'string'
        ? raw
        : Array.isArray(raw)
          ? 'Datos inválidos'
          : 'No se pudo iniciar sesión'
    return NextResponse.json({ detail }, { status: res.status, headers: NO_STORE_HEADERS })
  }

  const accessToken = (data as { access_token?: string }).access_token
  const loginFullName = (data as { full_name?: string }).full_name
  //  console.log('[API Login] access_token presente:', !!accessToken)
  //  console.log('[API Login] Data recibida del backend:', JSON.stringify(data, null, 2).substring(0, 500))

  if (!accessToken) {
    console.error('[API Login] ERROR: No se recibió access_token del backend')
    if (nativeForm) return redirectTo(requestUrl, '/login?error=1')
    return NextResponse.json(
      { detail: 'Respuesta del servidor incompleta' },
      { status: 502, headers: NO_STORE_HEADERS },
    )
  }

  // console.log('[API Login] Token recibido correctamente, configurando cookies...')

  // Submit nativo (sin JS): el navegador espera HTML, no JSON. Se redirige
  // al dashboard con 303 para que la cookie recién creada aplique.
  const response = nativeForm
    ? redirectTo(requestUrl, '/')
    : NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
  const maxAge = 60 * 30 // 30 minutos
  const fullName = loginFullName || body.username || null

  // Determinar configuración de cookies según el entorno
  const isProduction = process.env.NODE_ENV === 'production'
  const isSecure = isProduction // Secure solo en producción (requiere HTTPS)

  // console.log('[API Login] Configuración cookies:', {
  //   isProduction,
  //   isSecure,
  //   maxAge,
  //   hasToken: !!accessToken,
  //   fullName: fullName ?? body.username
  // })

  // Cookie del token (httpOnly - no accesible desde JavaScript)
  response.cookies.set(COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge,
  })

  // Cookie del nombre de usuario (accesible desde JavaScript para mostrar en UI)
  response.cookies.set(USER_NAME_COOKIE, fullName ?? body.username ?? '', {
    httpOnly: false,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge,
  })

  // console.log('[API Login] Cookies configuradas correctamente')
  // console.log('[API Login] ========== FIN LOGIN (EXITO) ==========')
  return response
}
