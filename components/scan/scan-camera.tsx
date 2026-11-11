'use client'

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Loader2, Zap, ZapOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { decodeCode2D } from '@/lib/scan/code2d'
import { captureCrop, drawFrame, guideToSourceRect, type CapturedCrop } from '@/lib/scan/capture'
import {
  disableTorch,
  openRearCamera,
  stopStream,
  type RearCamera,
} from '@/lib/scan/camera'

export type ScanCameraMode = 'code2d' | 'document'

export type ScanCameraHandle = {
  /** Captura una imagen estatica recortada a la guia visual. */
  captureDocument: () => Promise<CapturedCrop | null>
}

export type CameraStatus = 'requesting' | 'ready' | 'denied' | 'error'

interface ScanCameraProps {
  mode: ScanCameraMode
  paused: boolean
  overlayMessage?: string
  overlayLevel?: 'ok' | 'warn' | 'error' | 'verifying'
  onCode2D: (raw: string) => void
  onStatusChange?: (status: CameraStatus, torch: boolean) => void
}

/** Guia de recorte, en porcentajes del area visible de la camara. */
const GUIDES: Record<ScanCameraMode, { left: number; top: number; width: number; height: number }> = {
  code2d: { left: 19, top: 12, width: 62, height: 62 },
  document: { left: 7, top: 20, width: 86, height: 32 },
}

/** Intervalo entre intentos de lectura de codigo 2D, en milisegundos. */
const DECODE_INTERVAL_MS = 120

export const ScanCamera = forwardRef<ScanCameraHandle, ScanCameraProps>(function ScanCamera(
  { mode, paused, overlayMessage, overlayLevel, onCode2D, onStatusChange },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const displayRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cameraRef = useRef<RearCamera | null>(null)
  const pausedRef = useRef(paused)
  const modeRef = useRef(mode)
  const busyRef = useRef(false)
  const onCode2DRef = useRef(onCode2D)

  const [status, setStatus] = useState<CameraStatus>('requesting')
  const [torchOn, setTorchOn] = useState(false)

  pausedRef.current = paused
  modeRef.current = mode
  onCode2DRef.current = onCode2D

  const reportStatus = useCallback(
    (next: CameraStatus, torch = false) => {
      setStatus(next)
      onStatusChange?.(next, torch)
    },
    [onStatusChange],
  )

  useImperativeHandle(ref, () => ({
    async captureDocument() {
      const video = videoRef.current
      const display = displayRef.current
      const camera = cameraRef.current
      if (!video || !display || !camera) return null

      const frame = { width: video.videoWidth, height: video.videoHeight }
      if (!frame.width || !frame.height) return null

      const box = display.getBoundingClientRect()
      const guide = GUIDES.document
      const crop = guideToSourceRect(
        {
          left: (guide.left / 100) * box.width,
          top: (guide.top / 100) * box.height,
          width: (guide.width / 100) * box.width,
          height: (guide.height / 100) * box.height,
        },
        { width: box.width, height: box.height },
        frame,
      )

      return captureCrop(video, crop)
    },
  }))

  // -- apertura de la camara ---------------------------------------------------

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    // Tipo explicito: TS no conserva el estrechamiento dentro del closure.
    const element: HTMLVideoElement = video

    let cancelled = false

    async function start() {
      try {
        reportStatus('requesting')
        const camera = await openRearCamera()
        if (cancelled) {
          stopStream(camera.stream)
          return
        }
        cameraRef.current = camera
        streamRef.current = camera.stream
        setTorchOn(camera.torch === 'on')
        element.srcObject = camera.stream
        element.muted = true
        element.playsInline = true
        await element.play().catch(() => {})
        if (cancelled) return
        reportStatus('ready', camera.torch === 'on')
      } catch (error) {
        console.error(error)
        if (!cancelled) {
          reportStatus(
            error instanceof DOMException && error.name === 'NotAllowedError'
              ? 'denied'
              : 'error',
          )
        }
      }
    }

    void start()

    return () => {
      cancelled = true
      const camera = cameraRef.current
      if (camera) {
        void disableTorch(camera.track)
      }
      stopStream(streamRef.current)
      streamRef.current = null
      cameraRef.current = null
    }
  }, [reportStatus])
  // -- lectura continua de codigos 2D (100% local) ----------------------------

  useEffect(() => {
    if (status !== 'ready') return

    const timer = window.setInterval(() => {
      if (pausedRef.current || busyRef.current) return
      if (modeRef.current !== 'code2d') return

      const video = videoRef.current
      const canvas = frameRef.current
      if (!video || !canvas) return

      try {
        if (!drawFrame(video, canvas)) return
        const decoded = decodeCode2D(canvas)
        if (!decoded) return
        busyRef.current = true
        onCode2DRef.current(decoded.raw)
      } catch (error) {
        console.error(error)
      }
    }, DECODE_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [status])

  useEffect(() => {
    if (!paused) {
      busyRef.current = false
    }
  }, [paused])

  const guide = GUIDES[mode]

  const liveMessage =
    overlayMessage ||
    (status === 'requesting'
      ? 'Solicitando acceso a la cámara...'
      : status === 'denied'
        ? 'No se pudo acceder a la cámara'
        : status === 'error'
          ? 'La cámara no está disponible'
          : mode === 'code2d'
            ? 'Encuadra el código 2D del documento'
            : 'Encuadra el número del documento dentro de la guía')

  const level =
    overlayLevel ||
    (status === 'denied' || status === 'error' ? 'error' : undefined)

  return (
    <div className="relative overflow-hidden rounded-[20px] border border-border bg-card">
      <div ref={displayRef} className="relative aspect-[4/3] bg-black">
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          playsInline
          muted
          autoPlay
          aria-label="Vista de la cámara de escaneo"
        />

        {/* Guia visual: el recorte que se envia al servidor. */}
        <div
          className="pointer-events-none absolute rounded-2xl border-2 border-dashed border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
          style={{
            left: `${guide.left}%`,
            top: `${guide.top}%`,
            width: `${guide.width}%`,
            height: `${guide.height}%`,
          }}
          aria-hidden
        />

        {status === 'requesting' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Loader2 className="size-10 animate-spin text-primary-foreground" aria-hidden />
          </div>
        )}

        <div
          className={cn(
            'absolute left-3 top-3 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-white',
            torchOn ? 'bg-amber-600/90' : 'bg-black/60',
          )}
        >
          {torchOn ? (
            <Zap className="size-3.5" aria-hidden />
          ) : (
            <ZapOff className="size-3.5" aria-hidden />
          )}
          {torchOn ? 'Linterna encendida' : 'Linterna no disponible'}
        </div>

        <div
          className={cn(
            'absolute inset-x-0 bottom-0 px-4 py-3 text-center text-lg font-medium text-white',
            level === 'ok' && 'bg-emerald-700/85',
            level === 'warn' && 'bg-amber-700/90',
            level === 'error' && 'bg-destructive/90',
            (level === 'verifying' || !level) && 'bg-black/70',
          )}
          role="status"
          aria-live="polite"
        >
          {liveMessage}
        </div>
      </div>
      <canvas ref={frameRef} className="hidden" />
    </div>
  )
})

ScanCamera.displayName = 'ScanCamera'
