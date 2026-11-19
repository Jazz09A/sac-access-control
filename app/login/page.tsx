import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth/login-form'

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = (await searchParams) ?? {}

  // Defensa en profundidad (el middleware ya limpia la URL): si por cualquier
  // vía llegan credenciales en la query string, se descartan sin procesarlas.
  if (params.password || params.username) {
    redirect('/login')
  }

  const errorCode = Array.isArray(params.error) ? params.error[0] : params.error
  const initialError =
    errorCode === 'credentials'
      ? 'Error de seguridad: las credenciales no deben enviarse por URL. Intente de nuevo.'
      : errorCode
        ? 'No se pudo iniciar sesión. Verifique sus credenciales e intente de nuevo.'
        : null

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <LoginForm initialError={initialError} />
      <p className="mt-8 max-w-md text-center text-xs text-muted-foreground">
        Acceso restringido a personal autorizado. Las credenciales las define el administrador del backend.
      </p>
    </div>
  )
}
