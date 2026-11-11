'use client'

import { useEffect, useRef, useState } from 'react'
import { getAccessToken } from '@/lib/api/auth-token'
import { buildVisitsWebSocketUrl, isVisitLiveEvent } from '@/lib/api/visits-ws'

const POLL_MS = 9000
const RECONNECT_MS = 12000
/**
 * Anti-tormenta: el backend emite visit.updated + visit.transitioned por la
 * misma acción; sin debounce el tablero re-fetch 2-3 veces por movimiento.
 */
const REFRESH_DEBOUNCE_MS = 250

type LiveMessage = {
  event_type?: string
  type?: string
  event?: string
}

function eventTypeFromPayload(raw: string): string | null {
  try {
    const payload = JSON.parse(raw) as LiveMessage
    const eventType = payload.event_type ?? payload.type ?? payload.event
    return typeof eventType === 'string' ? eventType : null
  } catch {
    return null
  }
}

/**
 * Keeps visit lists/metrics fresh via WebSocket. Falls back to polling if the
 * socket cannot stay open so the queue is never silent.
 *
 * Devuelve `connected`: true si el WebSocket está vivo, false si se está
 * usando el polling de respaldo (la UI lo muestra como estado degradado).
 */
export function useVisitLiveRefresh(onRefresh: () => void, enabled = true): boolean {
  const onRefreshRef = useRef(onRefresh)
  // El ref se sincroniza en un efecto, no durante el render (react-hooks/refs).
  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    let cancelled = false
    let socket: WebSocket | null = null
    let pollId: number | null = null
    let reconnectId: number | null = null
    let debounceId: number | null = null

    const refresh = () => {
      if (debounceId != null) window.clearTimeout(debounceId)
      debounceId = window.setTimeout(() => {
        debounceId = null
        if (!cancelled) onRefreshRef.current()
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
      pollId = window.setInterval(refresh, POLL_MS)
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

    const connect = async () => {
      if (cancelled) return
      const token = await getAccessToken()
      if (cancelled) return

      if (!token) {
        startPolling()
        return
      }

      try {
        socket = new WebSocket(buildVisitsWebSocketUrl(token))
      } catch {
        startPolling()
        return
      }

      socket.onopen = () => {
        stopPolling()
        setConnected(true)
      }

      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') {
          refresh()
          return
        }
        const eventType = eventTypeFromPayload(event.data)
        if (!eventType || isVisitLiveEvent(eventType)) {
          refresh()
        }
      }

      socket.onerror = () => {
        // onclose handles fallback
      }

      socket.onclose = () => {
        socket = null
        setConnected(false)
        if (cancelled) return
        startPolling()
        reconnectId = window.setTimeout(() => {
          reconnectId = null
          void connect()
        }, RECONNECT_MS)
      }
    }

    void connect()

    return () => {
      cancelled = true
      stopPolling()
      if (debounceId != null) window.clearTimeout(debounceId)
      if (reconnectId != null) window.clearTimeout(reconnectId)
      disconnectSocket()
      setConnected(false)
    }
  }, [enabled])

  return connected
}
