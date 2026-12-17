'use client'

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { BellRing, CheckCircle2, Clock3, MapPin, RefreshCw, Users, Volume2, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api/client'
import { buildTurnsWebSocketUrl } from '@/lib/api/visits-ws'
import { announceTurn, unlockTurnAudio } from '@/lib/turns/sound'
import { getPublicTurn } from '@/services/turns'
import type { TurnPublicState } from '@/types'

const POLL_MS = 15000
const RECONNECT_MS = 12000
const REFRESH_DEBOUNCE_MS = 300

type ErrorKind = 'invalid' | 'released' | 'expired' | 'unavailable'

type LiveMessage = { type?: string; payload?: unknown }

/** "T-20261217-0042" → "0042" (mismo criterio que la pantalla de la TV). */
function ticketShort(ticket: string | null): string {
  return ticket ? ticket.replace(/^T-\d{8}-/, '') : '—'
}

function errorKindOf(error: unknown): ErrorKind {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'invalid'
    if (error.status === 410) {
      const payload = error.detailPayload as { code?: unknown } | null | undefined
      return payload?.code === 'expired' ? 'expired' : 'released'
    }
  }
  return 'unavailable'
}

/**
 * Turno en el teléfono del portador (página pública, llega por QR).
 *
 * Carga el snapshot personal por HTTP, escucha `turn.called`/`turn.refresh`
 * del canal público de su área y cae a polling si el socket no conecta.
 * Cuando la persona se retira, el backend responde 410 `released` y la
 * página muestra que el número fue liberado.
 */
export function MyTurnScreen({ token }: { token: string }) {
  const [state, setState] = useState<TurnPublicState | null>(null)
  const [error, setError] = useState<ErrorKind | null>(null)
  const [connected, setConnected] = useState(false)
  const [audioReady, setAudioReady] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)

  const stateRef = useRef<TurnPublicState | null>(null)

  const refresh = useCallback(async () => {
    try {
      const data = await getPublicTurn(token)
      const previous = stateRef.current
      stateRef.current = data
      setState(data)
      setError(null)
      setUpdatedAt(new Date())
      // Lo llamaron: aviso sonoro en el teléfono (si el usuario lo activó).
      if (previous?.state === 'waiting' && data.state === 'in_service') {
        announceTurn(
          data.ticket_no ?? 'Turno',
          data.station_name ?? 'el módulo de atención'
        )
      }
    } catch (err) {
      const kind = errorKindOf(err)
      // 404/410 son terminales: el enlace ya no sirve, se deja de consultar.
      if (kind !== 'unavailable') {
        stateRef.current = null
        setState(null)
      }
      setError(kind)
    }
  }, [token])

  // Carga inicial.
  useEffect(() => {
    void refresh()
  }, [refresh])

  const terminal = error !== null && error !== 'unavailable'
  const areaId = state?.area_id ?? null

  // Canal en vivo del área (mismo canal que la pantalla de la TV).
  useEffect(() => {
    if (terminal || areaId == null) return
    let cancelled = false
    let socket: WebSocket | null = null
    let reconnectId: number | null = null
    let debounceId: number | null = null

    const scheduleRefresh = () => {
      if (debounceId != null) window.clearTimeout(debounceId)
      debounceId = window.setTimeout(() => {
        debounceId = null
        if (!cancelled) void refresh()
      }, REFRESH_DEBOUNCE_MS)
    }

    const disconnectSocket = () => {
      if (!socket) return
      socket.onopen = null
      socket.onmessage = null
      socket.onerror = null
      socket.onclose = null
      socket.close()
      socket = null
    }

    const connect = () => {
      if (cancelled) return
      try {
        socket = new WebSocket(buildTurnsWebSocketUrl(areaId))
      } catch {
        // El polling de respaldo se encarga.
        return
      }
      socket.onopen = () => {
        if (!cancelled) setConnected(true)
      }
      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') return
        let message: LiveMessage
        try {
          message = JSON.parse(event.data) as LiveMessage
        } catch {
          scheduleRefresh()
          return
        }
        if (message.type === 'turn.called' || message.type === 'turn.refresh') {
          scheduleRefresh()
        }
      }
      socket.onerror = () => {
        // onclose decide el respaldo
      }
      socket.onclose = () => {
        socket = null
        if (!cancelled) setConnected(false)
        if (cancelled) return
        reconnectId = window.setTimeout(connect, RECONNECT_MS)
      }
    }

    connect()

    return () => {
      cancelled = true
      if (debounceId != null) window.clearTimeout(debounceId)
      if (reconnectId != null) window.clearTimeout(reconnectId)
      disconnectSocket()
      setConnected(false)
    }
  }, [areaId, terminal, refresh])

  // Respaldo: refresco periódico aunque el WS esté caído.
  useEffect(() => {
    if (terminal) return
    const id = window.setInterval(() => void refresh(), POLL_MS)
    return () => window.clearInterval(id)
  }, [terminal, refresh])

  const activateAudio = async () => {
    const ok = await unlockTurnAudio()
    setAudioReady(ok)
    if (ok && stateRef.current) {
      // Prueba breve para que el usuario escuche que quedó activo.
      announceTurn(stateRef.current.ticket_no ?? 'Turno', 'aviso de turno', {
        speak: false,
      })
    }
  }

  if (error === 'invalid') {
    return (
      <MessageScreen
        title="Enlace de turno no válido"
        body="Este enlace no corresponde a ningún turno. Vuelva a escanear el código QR de su ticket."
      />
    )
  }

  if (error === 'released') {
    return (
      <MessageScreen
        title="Turno finalizado"
        body="Su número de turno fue liberado porque ya se retiró. Gracias por su visita."
        icon={<CheckCircle2 className="size-14 text-emerald-400" />}
      />
    )
  }

  if (error === 'expired') {
    return (
      <MessageScreen
        title="Turno de otro día"
        body="El orden de turnos se reinicia cada día. Este enlace pertenece a un turno anterior."
        icon={<Clock3 className="size-14 text-amber-300" />}
      />
    )
  }

  if (error === 'unavailable' && !state) {
    return (
      <MessageScreen
        title="No se pudo consultar su turno"
        body="Revise su conexión e intente de nuevo."
        action={
          <Button size="lg" className="h-12 px-8" onClick={() => void refresh()}>
            <RefreshCw className="mr-2 size-4" />
            Reintentar
          </Button>
        }
      />
    )
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="animate-pulse text-lg text-slate-400">Cargando su turno…</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-slate-400">
            Su turno en
          </p>
          <h1 className="text-lg font-semibold tracking-tight">{state.area_name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {!connected && (
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <WifiOff className="size-4" />
              Reconectando
            </span>
          )}
          {!audioReady && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-amber-400/40 text-amber-200"
              onClick={() => void activateAudio()}
            >
              <Volume2 className="mr-1.5 size-4" />
              Activar aviso
            </Button>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-8 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.4em] text-amber-300">
          Turno
        </p>
        <p className="font-black leading-none tracking-tight text-slate-50 text-[5.5rem] sm:text-[7rem]">
          {ticketShort(state.ticket_no)}
        </p>

        {state.state === 'waiting' && (
          <section className="w-full max-w-sm space-y-4 rounded-3xl border border-white/10 bg-slate-900/60 p-6">
            <p className="text-xl font-semibold text-slate-100">En espera</p>
            <div className="flex items-center justify-center gap-2 text-3xl font-bold tabular-nums text-amber-300">
              <Users className="size-7" />
              {state.position ?? 0}
              <span className="text-base font-medium text-slate-300">
                {state.position === 1 ? 'persona antes' : 'personas antes'}
              </span>
            </div>
            <p className="text-sm text-slate-400">
              {state.waiting_count} en espera en total
            </p>
          </section>
        )}

        {state.state === 'in_service' && (
          <section className="w-full max-w-sm space-y-4 rounded-3xl border border-amber-400/40 bg-amber-400/10 p-6">
            <p className="text-xl font-semibold text-amber-200">
              Lo están atendiendo
            </p>
            {state.station_name && (
              <div className="flex items-center justify-center gap-2 text-2xl font-bold uppercase tracking-wide text-amber-300">
                <MapPin className="size-6" />
                {state.station_name}
              </div>
            )}
            <p className="text-sm text-slate-300">
              Diríjase al módulo indicado.
            </p>
          </section>
        )}

        {state.state === 'finished' && (
          <section className="w-full max-w-sm space-y-3 rounded-3xl border border-white/10 bg-slate-900/60 p-6">
            <CheckCircle2 className="mx-auto size-10 text-emerald-400" />
            <p className="text-xl font-semibold text-slate-100">
              Atención finalizada
            </p>
            <p className="text-sm text-slate-400">
              Su trámite fue cerrado. Puede retirarse.
            </p>
          </section>
        )}

        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <BellRing className="size-3.5" />
          Mantenga esta página abierta para recibir el aviso cuando lo llamen.
        </p>
      </main>

      {updatedAt && (
        <footer className="border-t border-white/10 px-5 py-3 text-center text-[11px] text-slate-600">
          Actualizado{' '}
          {updatedAt.toLocaleTimeString('es-VE', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </footer>
      )}
    </div>
  )
}

function MessageScreen({
  title,
  body,
  icon,
  action,
}: {
  title: string
  body: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-8 text-center">
      <div className="max-w-sm space-y-4">
        {icon ?? <BellRing className="mx-auto size-14 text-slate-500" />}
        <h1 className="text-2xl font-semibold text-slate-100">{title}</h1>
        <p className="text-slate-400">{body}</p>
        {action}
      </div>
    </div>
  )
}
