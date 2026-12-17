'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Volume2, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { buildTurnsWebSocketUrl } from '@/lib/api/visits-ws'
import { useDevRolePreview } from '@/components/providers/dev-role-preview-provider'
import { announceTurn, unlockTurnAudio } from '@/lib/turns/sound'
import { getTurnDisplay } from '@/services/turns'
import type { TurnCallDisplay, TurnDisplay } from '@/types'

const POLL_MS = 8000
const RECONNECT_MS = 12000
const REFRESH_DEBOUNCE_MS = 300
const FLASH_MS = 12000

type LiveMessage = { type?: string; payload?: unknown }

/**
 * Pantalla pública de turnos del área (TV, sin sesión).
 *
 * Carga el snapshot por HTTP, escucha `turn.called`/`turn.refresh` por el WS
 * público y cae a polling cada 8 s si el socket no conecta. El audio exige
 * un gesto inicial del usuario (política del navegador).
 */
export function TurnDisplayScreen({ areaId }: { areaId: number }) {
  // Vista previa DEV: mientras el rol activo sea Funcionario, la pantalla
  // muestra la coordinación elegida en la barra en vez de la de la URL.
  const { role, areas, previewArea } = useDevRolePreview()
  const previewAreaId =
    role === 'officer' && previewArea
      ? areas.find((item) => item.name === previewArea)?.id ?? null
      : null
  const effectiveAreaId = previewAreaId ?? areaId

  const [display, setDisplay] = useState<TurnDisplay | null>(null)
  const [error, setError] = useState<'notfound' | 'unavailable' | null>(null)
  const [audioReady, setAudioReady] = useState(false)
  const [flash, setFlash] = useState<TurnCallDisplay | null>(null)
  const [connected, setConnected] = useState(false)
  const [now, setNow] = useState(() => new Date())

  const lastAnnouncedRef = useRef<string | null>(null)
  const flashTimerRef = useRef<number | null>(null)

  const refresh = useCallback(async () => {
    try {
      const data = await getTurnDisplay(effectiveAreaId)
      setDisplay(data)
      setError(null)
    } catch (err) {
      const status = (err as { status?: number })?.status
      setError(status === 404 ? 'notfound' : 'unavailable')
    }
  }, [effectiveAreaId])

  const announce = useCallback((call: TurnCallDisplay) => {
    const key = `${call.visit_id}:${call.called_at}:${call.is_recall}`
    if (lastAnnouncedRef.current === key) return
    lastAnnouncedRef.current = key
    announceTurn(call.label, call.station_name)
    setFlash(call)
    if (flashTimerRef.current != null) window.clearTimeout(flashTimerRef.current)
    flashTimerRef.current = window.setTimeout(() => setFlash(null), FLASH_MS)
  }, [])

  // Reloj de la pantalla.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  // Carga inicial + canal en vivo con respaldo de polling.
  useEffect(() => {
    let cancelled = false
    let socket: WebSocket | null = null
    let pollId: number | null = null
    let reconnectId: number | null = null
    let debounceId: number | null = null

    const scheduleRefresh = () => {
      if (debounceId != null) window.clearTimeout(debounceId)
      debounceId = window.setTimeout(() => {
        debounceId = null
        if (!cancelled) void refresh()
      }, REFRESH_DEBOUNCE_MS)
    }

    const stopPolling = () => {
      if (pollId != null) {
        window.clearInterval(pollId)
        pollId = null
      }
    }

    const startPolling = () => {
      if (cancelled || pollId != null) return
      pollId = window.setInterval(() => void refresh(), POLL_MS)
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

    const handleMessage = (raw: string) => {
      let message: LiveMessage
      try {
        message = JSON.parse(raw) as LiveMessage
      } catch {
        scheduleRefresh()
        return
      }
      if (message.type === 'turn.called' && message.payload) {
        announce(message.payload as TurnCallDisplay)
        scheduleRefresh()
        return
      }
      if (message.type === 'turn.snapshot') {
        setDisplay(message.payload as TurnDisplay)
        return
      }
      if (message.type === 'turn.refresh') {
        scheduleRefresh()
      }
    }

    const connect = () => {
      if (cancelled) return
      try {
        socket = new WebSocket(buildTurnsWebSocketUrl(effectiveAreaId))
      } catch {
        startPolling()
        return
      }
      socket.onopen = () => {
        stopPolling()
        setConnected(true)
      }
      socket.onmessage = (event) => {
        if (typeof event.data === 'string') handleMessage(event.data)
      }
      socket.onerror = () => {
        // onclose decide el respaldo
      }
      socket.onclose = () => {
        socket = null
        setConnected(false)
        if (cancelled) return
        startPolling()
        reconnectId = window.setTimeout(connect, RECONNECT_MS)
      }
    }

    const initialId = window.setTimeout(() => void refresh(), 0)
    connect()
    startPolling()

    return () => {
      cancelled = true
      window.clearTimeout(initialId)
      stopPolling()
      if (debounceId != null) window.clearTimeout(debounceId)
      if (reconnectId != null) window.clearTimeout(reconnectId)
      disconnectSocket()
      setConnected(false)
    }
  }, [effectiveAreaId, announce, refresh])

  const activate = async () => {
    const ok = await unlockTurnAudio()
    setAudioReady(ok)
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      // Fullscreen es un plus; el kiosko puede ya estar en pantalla completa.
    }
  }

  const headline = useMemo(() => {
    // El turno anunciado tiene prioridad durante unos segundos; luego manda
    // el último llamado del snapshot.
    if (flash) return flash
    return display?.current_calls[0] ?? null
  }, [flash, display])

  if (error === 'notfound') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-center">
        <div className="space-y-3">
          <p className="text-2xl font-semibold text-slate-100">
            Esta coordinación no tiene pantalla de turnos
          </p>
          <p className="text-slate-400">
            El administrador puede activarla desde Configuración de turnos.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-50">
      {!audioReady && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-8">
          <div className="max-w-md space-y-6 text-center">
            <Volume2 className="mx-auto size-14 text-amber-300" />
            <h1 className="text-3xl font-bold">Pantalla de turnos</h1>
            <p className="text-slate-400">
              Toca para activar el sonido de los anuncios y abrir la pantalla completa.
            </p>
            <Button size="lg" className="h-14 px-10 text-xl" onClick={() => void activate()}>
              Activar pantalla
            </Button>
          </div>
        </div>
      )}

      <header className="flex items-center justify-between border-b border-white/10 px-8 py-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-slate-400">
            Coordinación
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {display?.area_name ?? 'Sistema de turnos'}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {!connected && (
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <WifiOff className="size-4" />
              Reconectando
            </span>
          )}
          <div className="text-right">
            <p className="text-3xl font-bold tabular-nums leading-none">
              {now.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="text-xs capitalize text-slate-400">
              {now.toLocaleDateString('es-VE', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
          </div>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="flex flex-col rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900 to-slate-950 p-8">
          <p className="text-center text-sm font-medium uppercase tracking-[0.4em] text-amber-300">
            Turno
          </p>
          <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
            {headline ? (
              <>
                <p
                  className={`text-center font-black leading-none tracking-tight ${
                    headline.ticket_no ? 'text-[7rem] xl:text-[9rem]' : 'text-[5rem] xl:text-[7rem]'
                  } ${flash ? 'animate-pulse text-amber-300' : 'text-slate-50'}`}
                >
                  {headline.ticket_no
                    ? headline.ticket_no.replace(/^T-\d{8}-/, '')
                    : headline.label}
                </p>
                {headline.ticket_no && headline.label !== headline.ticket_no && (
                  <p className="text-3xl font-semibold text-slate-200">{headline.label}</p>
                )}
                {headline.is_recall && (
                  <p className="text-sm font-medium uppercase tracking-[0.3em] text-amber-200">
                    Llamado nuevamente
                  </p>
                )}
                <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-10 py-5">
                  <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-amber-200">
                    Diríjase a
                  </p>
                  <p className="text-4xl font-bold uppercase tracking-wide text-amber-300 xl:text-5xl">
                    {headline.station_name}
                  </p>
                  {headline.officer_name && (
                    <p className="text-xl text-slate-200">{headline.officer_name}</p>
                  )}
                </div>
              </>
            ) : (
              <p className="text-3xl font-medium text-slate-500">
                {display ? 'Esperando el primer llamado del día' : 'Cargando…'}
              </p>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-6">
          <section className="flex-1 rounded-3xl border border-white/10 bg-slate-900/60 p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-slate-400">
              Últimos llamados
            </h2>
            <ul className="space-y-3">
              {display?.recent.length ? (
                display.recent.map((call, index) => (
                  <li
                    key={`${call.visit_id}-${call.called_at}`}
                    className={`flex items-center justify-between rounded-2xl border border-white/5 px-5 py-4 ${
                      index === 0 ? 'bg-white/10' : 'bg-white/[0.03]'
                    }`}
                  >
                    <span className="text-2xl font-bold tabular-nums">
                      {call.ticket_no ? call.ticket_no.replace(/^T-\d{8}-/, '') : call.label}
                    </span>
                    <span className="max-w-[55%] truncate text-right text-lg text-slate-300">
                      {call.station_name}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-slate-500">Sin llamados aún</li>
              )}
            </ul>
          </section>

          <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-6">
            <h2 className="mb-4 flex items-center justify-between text-sm font-semibold uppercase tracking-[0.3em] text-slate-400">
              En espera
              <span className="rounded-full bg-white/10 px-3 py-1 text-base font-bold text-slate-100">
                {display?.waiting_count ?? 0}
              </span>
            </h2>
            <ul className="grid grid-cols-2 gap-2">
              {(display?.waiting ?? []).slice(0, 8).map((item) => (
                <li
                  key={item.visit_id}
                  className="rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 text-center text-xl font-semibold tabular-nums text-slate-200"
                >
                  {item.ticket_no ? item.ticket_no.replace(/^T-\d{8}-/, '') : item.label}
                </li>
              ))}
              {display && display.waiting.length === 0 && (
                <li className="col-span-2 py-2 text-slate-500">Sin personas en espera</li>
              )}
            </ul>
          </section>
        </aside>
      </main>
    </div>
  )
}
