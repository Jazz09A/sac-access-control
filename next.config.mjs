/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Next 16 bloquea los recursos de dev (/_next/*, incl. el canal HMR) cuando el
  // Origin/Referer no está en la lista. Sin esto, entrar por un túnel de
  // Cloudflare o por la IP de la LAN responde 403: el bundle no hidrata, el
  // login hace submit nativo (GET) y la contraseña queda en la URL.
  // Los subdominios de los quick tunnels son aleatorios: va el comodín.
  allowedDevOrigins: ['*.trycloudflare.com', '10.70.190.208'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
    ]
  },
}

export default nextConfig
