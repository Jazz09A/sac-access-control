import { jwtVerify } from 'jose'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const COOKIE = 'sac_token'

export async function middleware(request: NextRequest) {
  const secret = process.env.AUTH_JWT_SECRET
  const { pathname } = request.nextUrl
  const token = request.cookies.get(COOKIE)?.value
  if (process.env.NODE_ENV === 'production' && !secret) {
    throw new Error('AUTH_JWT_SECRET es obligatorio en producción')
  }

  // Credenciales o tokens en la query string: se eliminan antes de renderizar
  // cualquier página. En /login también se descarta `username`, porque ahí
  // forma parte del par de credenciales. No se procesan ni se reflejan.
  const sensitiveQueryKeys = new Set(['password', 'access_token', 'refresh_token'])
  if (pathname === '/login') sensitiveQueryKeys.add('username')
  if ([...sensitiveQueryKeys].some((key) => request.nextUrl.searchParams.has(key))) {
    const cleanUrl = request.nextUrl.clone()
    for (const key of sensitiveQueryKeys) cleanUrl.searchParams.delete(key)
    // En /login se conserva un aviso genérico; nunca el valor recibido.
    if (pathname === '/login') cleanUrl.searchParams.set('error', 'credentials')
    const target = `${cleanUrl.pathname}${cleanUrl.search}`
    const response = NextResponse.redirect(new URL(target, request.url), 307)
    response.headers.set('Cache-Control', 'no-store, max-age=0')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }

  const shouldVerifyJwt = process.env.NODE_ENV === 'production'

  // Logs de debugging
  // console.log('[Middleware] ========== REQUEST ==========')
  // console.log('[Middleware] Path:', pathname)
  // console.log('[Middleware] NODE_ENV:', process.env.NODE_ENV)
  // console.log('[Middleware] hasToken:', !!token)
  // console.log('[Middleware] tokenLength:', token?.length ?? 0)
  // console.log('[Middleware] hasJwtSecret:', !!secret)
  // console.log('[Middleware] shouldVerifyJwt:', shouldVerifyJwt)
  // console.log('[Middleware] All cookies:', request.cookies.getAll().map(c => c.name))

  // En desarrollo no validamos la firma del JWT del backend; basta con la cookie.
  if (!shouldVerifyJwt) {
    // console.log('[Middleware] Modo DESARROLLO - sin verificación JWT')

    // En /login: si hay cookie, ir al dashboard
    if (pathname === '/login') {
      if (token) {
        // console.log('[Middleware] Login con token -> redirect a /')
        return NextResponse.redirect(new URL('/', request.url))
      }
      // console.log('[Middleware] Login sin token -> permitir acceso')
      return NextResponse.next()
    }

    // En  cualquier otra ruta: si no hay cookie, ir al login
    if (!token) {
      // console.log('[Middleware] Ruta protegida sin token -> redirect a /login')
      return NextResponse.redirect(new URL('/login', request.url))
    }

    // console.log('[Middleware] Ruta protegida con token -> permitir acceso')
    return NextResponse.next()
  }

  // Modo producción: verificar JWT
  // console.log('[Middleware] Modo PRODUCCIÓN - con verificación JWT')

  if (pathname === '/login') {
    if (!token) {
      // console.log('[Middleware] Login sin token -> permitir acceso')
      return NextResponse.next()
    }
    try {
      await jwtVerify(token, new TextEncoder().encode(secret!))
      // console.log('[Middleware] Login con token válido -> redirect a /')
      return NextResponse.redirect(new URL('/', request.url))
    } catch (err) {
      // console.log('[Middleware] Login con token inválido -> permitir acceso para nuevo login')
      return NextResponse.next()
    }
  }

  if (!token) {
    // console.log('[Middleware] Ruta protegida sin token -> redirect a /login')
    return NextResponse.redirect(new URL('/login', request.url))
  }

  try {
    await jwtVerify(token, new TextEncoder().encode(secret!))
    // console.log('[Middleware] Token válido -> permitir acceso')
    return NextResponse.next()
  } catch (err) {
    // console.log('[Middleware] Token inválido -> redirect a /login y borrar cookie')
    // console.log('[Middleware] Error JWT:', err instanceof Error ? err.message : String(err))
    const res = NextResponse.redirect(new URL('/login', request.url))
    res.cookies.delete(COOKIE)
    return res
  }
}

export const config = {
  // `sw.js` y `.webmanifest` quedan fuera a proposito:
  //  - el service worker se pide por script; si el middleware lo redirigiera a
  //    /login, el registro fallaria ("behind a redirect") y la PWA no se
  //    podria instalar en el movil.
  //  - el manifest se pide sin sesion (lo lee el navegador antes de que el
  //    usuario haya entrado). Con el middleware delante se redirigía a /login
  //    y la app no era instalable.
  // `/turnos/...` (pantalla de la TV) y `/turno/{token}` (turno en el
  // telefono del portador, llega por QR) son publicos: no tienen sesion.
  matcher: ['/((?!api/|turnos(?:/|$)|turno(?:/|$)|sw\\.js|.*\\.webmanifest$|_next/static|_next/image|favicon.ico|vendor/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mjs|wasm|task)$).*)'],
}
