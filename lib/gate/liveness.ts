/**
 * Liveness pasivo para la garita (webcam RGB, sin retos al usuario).
 *
 * Comprueba señales de vida antes de capturar:
 *  1. Parpadeo natural: los blendshapes de MediaPipe suben `eyeBlink*` al
 *     parpadear; se registra el evento por borde ascendente (de ojo abierto
 *     a cerrado), así que una foto de ojos cerrados sostenida no lo falsifica.
 *  2. Micro-movimiento no rígido: quitando el desplazamiento global del
 *     rostro, una persona respira y se mueve levemente (residual correlado
 *     entre frames); una foto sostenida se mueve de forma rígida (residual
 *     ~ ruido del sensor) y una foto totalmente quieta queda bajo el piso.
 *
 * La coordenada z de MediaPipe NO se usa como discriminador: es profundidad
 * del modelo ajustado, no de un sensor real, y cambia igual para una foto.
 *
 * Umbrales a calibrar con la webcam del kiosco: MOTION_FLOOR / MOTION_CEIL.
 */

import type { FaceBlendshapes, LandmarkPoint } from './types'

/** Score de blendshape a partir del cual el ojo cuenta como cerrado. */
const BLINK_SCORE_ON = 0.5
/** Debe haber estado por debajo de este score para contar como evento. */
const BLINK_SCORE_OFF = 0.2
/** El parpadeo debe ser reciente para considerar vivo el rostro. */
const BLINK_MAX_AGE_MS = 4500
/** Ventana sobre la que se promedia el micro-movimiento. */
const MOTION_WINDOW_MS = 2000
/** Muestras con residual mínimo para promediar (amortigua el ruido). */
const MOTION_MIN_SAMPLES = 8
/** Piso del residual no rígido (foto quieta queda debajo). */
const MOTION_FLOOR = 0.0006
/** Techo del residual (persona moviéndose demasiado). */
const MOTION_CEIL = 0.05
/** Submuestreo de landmarks: 1 cada 16 (~30 puntos, cálculo barato). */
const SAMPLE_STEP = 16
/** Tamaño facial mínimo (diagonal del bbox) para calcular movimiento. */
const MIN_FACE_SIZE = 0.18

export type LivenessState = {
  /** Verdadero cuando las señales de vida están vigentes: se puede capturar. */
  alive: boolean
  blinkSeen: boolean
  /** Residual no rígido promedio, o null si no hay suficientes muestras. */
  motion: number | null
  /** Mensaje para el overlay de la cámara. */
  reason: string
}

type MotionSample = {
  at: number
  /** Posición de cada landmark relativa al centro facial (frame a frame). */
  rel: Float32Array
  faceSize: number
  /** Residual respecto al frame anterior; null en el primero. */
  residual: number | null
}

const MSG_VERIFYING = 'Verificación de vida: mantente de forma natural frente a la cámara'
const MSG_TOO_STILL = 'Quédate de forma natural; acércate un poco si no avanza'
const MSG_TOO_MUCH = 'Mantente quieto un momento'
const MSG_ALIVE = 'Rostro vivo verificado'

function centroidOf(pts: { x: number; y: number }[]) {
  let cx = 0
  let cy = 0
  for (const p of pts) {
    cx += p.x
    cy += p.y
  }
  return { x: cx / pts.length, y: cy / pts.length }
}

function faceDiagonal(landmarks: LandmarkPoint[]) {
  let minX = 1
  let minY = 1
  let maxX = 0
  let maxY = 0
  for (const p of landmarks) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return Math.hypot(maxX - minX, maxY - minY)
}

export class PassiveLiveness {
  private buffer: MotionSample[] = []
  private lastBlinkAt: number | null = null
  private prevBlinkScore = 0

  /** Limpia todo, incluido el parpadeo: cada verificación exige señales frescas. */
  reset() {
    this.buffer = []
    this.lastBlinkAt = null
    this.prevBlinkScore = 0
  }

  push(
    landmarks: LandmarkPoint[],
    blendshapes: FaceBlendshapes | null,
  ): LivenessState {
    const now = performance.now()

    // --- Parpadeo (borde ascendente del score de blendshape) ---
    if (blendshapes) {
      let left = 0
      let right = 0
      for (const cat of blendshapes.categories) {
        if (cat.categoryName === 'eyeBlinkLeft') left = cat.score
        else if (cat.categoryName === 'eyeBlinkRight') right = cat.score
      }
      const score = Math.max(left, right)
      if (score >= BLINK_SCORE_ON && this.prevBlinkScore < BLINK_SCORE_OFF) {
        this.lastBlinkAt = now
      }
      this.prevBlinkScore = score
    }

    // --- Muestra de micro-movimiento no rígido ---
    const faceSize = faceDiagonal(landmarks)
    if (faceSize < MIN_FACE_SIZE) {
      // Rostro muy lejos: el residual se vuelve ruido puro; no muestrear.
      return this.decide(now)
    }
    const pts: { x: number; y: number }[] = []
    for (let i = 0; i < landmarks.length; i += SAMPLE_STEP) {
      pts.push(landmarks[i])
    }
    const c = centroidOf(pts)
    const rel = new Float32Array(pts.length * 2)
    for (let i = 0; i < pts.length; i++) {
      rel[i * 2] = pts[i].x - c.x
      rel[i * 2 + 1] = pts[i].y - c.y
    }

    const previous = this.buffer[this.buffer.length - 1]
    let residual: number | null = null
    if (
      previous &&
      now - previous.at <= 150 &&
      previous.rel.length === rel.length
    ) {
      let sum = 0
      for (let i = 0; i < rel.length; i++) {
        sum += Math.abs(rel[i] - previous.rel[i])
      }
      // Normalizado por el tamaño del rostro: inválido con la distancia.
      residual = sum / rel.length / faceSize
    }
    this.buffer.push({ at: now, rel, faceSize, residual })
    while (this.buffer.length > 0 && now - this.buffer[0].at > MOTION_WINDOW_MS) {
      this.buffer.shift()
    }

    return this.decide(now)
  }

  private decide(now: number): LivenessState {
    const blinkFresh =
      this.lastBlinkAt !== null && now - this.lastBlinkAt <= BLINK_MAX_AGE_MS

    const recent = this.buffer.filter(
      (s) => s.residual !== null && now - s.at <= MOTION_WINDOW_MS,
    )
    const motion =
      recent.length >= MOTION_MIN_SAMPLES
        ? recent.reduce((sum, s) => sum + (s.residual ?? 0), 0) / recent.length
        : null

    const alive =
      blinkFresh &&
      motion !== null &&
      motion >= MOTION_FLOOR &&
      motion <= MOTION_CEIL

    let reason: string
    if (alive) {
      reason = MSG_ALIVE
    } else if (motion !== null && motion > MOTION_CEIL) {
      reason = MSG_TOO_MUCH
    } else if (motion !== null && motion < MOTION_FLOOR) {
      reason = MSG_TOO_STILL
    } else {
      reason = MSG_VERIFYING
    }

    return {
      alive,
      blinkSeen: blinkFresh,
      motion,
      reason,
    }
  }
}
