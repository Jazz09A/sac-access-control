'use client'

import { useEffect, useState } from 'react'
import { Loader2, Lock, ShieldCheck, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type LoginFormProps = {
  initialError?: string | null
}

export function LoginForm({ initialError = null }: LoginFormProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(initialError)
  const [loading, setLoading] = useState(false)

  // Defensa en profundidad: si alguien llega con credenciales en la URL
  // (enlace antiguo, submit nativo de una versión previa), se limpian del
  // historial. El arreglo de raíz es method="post" en el formulario y el
  // rechazo de credenciales en query string en el servidor.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const hasCredentials = url.searchParams.has('username') || url.searchParams.has('password')
    if (hasCredentials) {
      url.searchParams.delete('username')
      url.searchParams.delete('password')
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  async function doLogin() {
    // console.log('[LoginForm] ========== INICIO LOGIN ==========')

    if (!username.trim() || !password) {
      setError('Por favor ingrese cédula y contraseña')
      return
    }

    setError(null)
    setLoading(true)

    // console.log('[LoginForm] Enviando petición a /api/auth/login...')
    // console.log('[LoginForm] Username:', username.trim())

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })

      // console.log('[LoginForm] Response status:', res.status)
      // console.log('[LoginForm] Response headers:', Object.fromEntries(res.headers.entries()))

      let data: { ok?: boolean; detail?: string } = {}
      try {
        data = await res.json()
        // console.log('[LoginForm] Response data:', data)
      } catch (parseErr) {
        console.error('[LoginForm] Error parseando JSON:', parseErr)
      }

      if (!res.ok) {
        console.error('[LoginForm] Error en response:', data.detail || 'Credenciales incorrectas')
        setError(data.detail || 'Credenciales incorrectas')
        return
      }

      if (data.ok === true) {
        // console.log('[LoginForm] Login exitoso, redirigiendo...')
        // Force full page reload to trigger middleware cookie check
        window.location.href = '/'
      } else {
        console.error('[LoginForm] Respuesta inesperada:', data)
        setError('Respuesta inesperada del servidor')
      }
    } catch (err) {
      console.error('[LoginForm] ERROR en fetch:', err)
      console.error('[LoginForm] Error details:', err instanceof Error ? err.message : String(err))
      setError('No se pudo conectar. ¿Está el backend en marcha?')
    } finally {
      setLoading(false)
      // console.log('[LoginForm] ========== FIN LOGIN ==========')
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    void doLogin()
  }

  return (
    <Card className="w-full max-w-[400px] border-border/70 bg-card/90 shadow-panel backdrop-blur-xl">
      <CardHeader className="space-y-3 pb-2 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-logo bg-ink text-background shadow-card">
          <ShieldCheck className="size-7" />
        </div>
        <CardTitle className="font-display text-display tracking-[-0.02em]">Ingreso al sistema</CardTitle>
        <CardDescription className="text-balance text-sm">
          Control de ingresos — Introduce tus credenciales.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/*
          `method="post"` + `action` son obligatorios: si el JavaScript no
          hidrata, el submit nativo debe viajar en el cuerpo. Sin ellos el
          navegador usa GET y la contraseña termina en la URL (historial,
          logs del proxy, Referer). El flujo con JS sigue usando onSubmit.
        */}
        <form
          method="post"
          action="/api/auth/login"
          onSubmit={onSubmit}
          className="space-y-5"
          noValidate
        >
          <noscript>
            <div className="rounded-lg border border-border bg-muted px-3 py-2 text-center text-sm text-muted-foreground">
              JavaScript está deshabilitado. Puede iniciar sesión igualmente: el
              formulario envía las credenciales en el cuerpo del POST, nunca en la URL.
            </div>
          </noscript>
          <div className="space-y-2">
            <Label htmlFor="username" className="text-xs uppercase tracking-wider text-muted-foreground">
              Cédula
            </Label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="username"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 rounded-xl border-border bg-input pl-10"
                placeholder="V00000000"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs uppercase tracking-wider text-muted-foreground">
              Contraseña
            </Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl border-border bg-input pl-10"
                placeholder="••••••••"
                required
              />
            </div>
          </div>
          {error ? (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-xl text-base font-medium shadow-[0_0_24px_rgba(59,130,246,0.22)]"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Entrando…
              </>
            ) : (
              'Entrar'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
