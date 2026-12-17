import { MyTurnScreen } from '@/components/turns/my-turn-screen'

/**
 * Página pública del turno en el teléfono del portador (llega por QR).
 * Sin sesión: el token secreto de la URL da acceso solo a ese turno.
 */
export default async function TurnoTelefonoPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params

  // token_urlsafe(32) mide 43 caracteres; cualquier cosa más corta no es
  // un enlace real y ni siquiera se consulta.
  if (!token || token.length < 16) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-center">
        <div className="space-y-3">
          <p className="text-2xl font-semibold text-slate-100">Enlace de turno no válido</p>
          <p className="text-slate-400">Vuelva a escanear el código QR de su ticket.</p>
        </div>
      </div>
    )
  }

  return <MyTurnScreen token={token} />
}
