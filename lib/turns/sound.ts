'use client'

/**
 * Sonido de aviso de turno para la pantalla pública.
 *
 * Campanilla de dos tonos generada con Web Audio (sin assets) y, si el
 * navegador la soporta, lectura del turno con speechSynthesis en es-VE.
 *
 * Los navegadores bloquean el audio hasta que el usuario interactúa con la
 * página: la pantalla pide un toque/clic inicial ("activar sonido") que
 * llama `unlockTurnAudio()` antes de reproducir nada.
 */

let audioContext: AudioContext | null = null
let audioEnabled = false

/** Desbloquea el contexto de audio tras un gesto del usuario. */
export async function unlockTurnAudio(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    if (!audioContext) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return false
      audioContext = new Ctor()
    }
    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }
    audioEnabled = audioContext.state === 'running'
    return audioEnabled
  } catch {
    return false
  }
}

export function isTurnAudioEnabled(): boolean {
  return audioEnabled
}

function chime(frequency: number, startAt: number, duration: number): void {
  if (!audioContext) return
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, startAt)
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(0.35, startAt + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + duration + 0.05)
}

/** Campanilla de dos tonos (como en mostradores). */
export function playTurnChime(): void {
  if (!audioEnabled || !audioContext) return
  const start = audioContext.currentTime + 0.02
  chime(880, start, 0.45)
  chime(660, start + 0.32, 0.6)
}

/** Lee el anuncio en voz alta (opcional; silencioso si no hay soporte). */
export function speakTurnAnnouncement(text: string): void {
  if (!audioEnabled) return
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'es-VE'
    utterance.rate = 0.95
    utterance.pitch = 1
    window.speechSynthesis.speak(utterance)
  } catch {
    // La voz es un extra: el chime ya avisó.
  }
}

/** Anuncio completo: chime + (opcional) voz del ticket y puesto. */
export function announceTurn(
  label: string,
  stationName: string,
  { speak = true }: { speak?: boolean } = {}
): void {
  playTurnChime()
  if (!speak) return
  const spoken = label.startsWith('T-')
    ? `Turno ${label.replace(/^T-\d{8}-/, '')}`
    : label
  speakTurnAnnouncement(`${spoken}, ${stationName}`)
}
