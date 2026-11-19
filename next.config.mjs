/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Next 16 bloquea los recursos de dev (/_next/*, incl. el canal HMR) cuando el
  // Origin/Referer no está en la lista. Sin esto, entrar por un túnel de
  // Cloudflare o por la IP de la LAN responde 403 y el bundle no hidrata.
  //
  // OJO: esto es una comodidad de desarrollo, NO la protección contra fugas de
  // credenciales. Esa protección vive en el formulario (method="post") y en el
  // rechazo de credenciales en query string (middleware + route handlers).
  // Los subdominios de los quick tunnels son aleatorios: va el comodín.
  allowedDevOrigins: ['*.trycloudflare.com', '10.70.190.208'],
  async headers() {
    const securityHeaders = [
      {
        key: 'X-Frame-Options',
        value: 'DENY',
      },
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        // Evita que una URL con credenciales se filtre a terceros por Referer.
        key: 'Referrer-Policy',
        value: 'no-referrer',
      },
    ]

    // HSTS solo si el despliegue real va por HTTPS. En una LAN HTTP rompería
    // el acceso. Se activa explícitamente con ENABLE_HSTS=true.
    if (process.env.ENABLE_HSTS === 'true') {
      securityHeaders.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains',
      })
    }

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/login',
        headers: [{ key: 'Cache-Control', value: 'no-store, max-age=0' }],
      },
      {
        source: '/api/auth/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
          { key: 'Pragma', value: 'no-cache' },
        ],
      },
    ]
  },
}

export default nextConfig
