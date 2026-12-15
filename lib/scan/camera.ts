/**
 * Control de hardware de la camara para la estacion de escaneo.
 *
 * El plan de arquitectura pide tres cosas en el cliente:
 *
 * 1. **Camara trasera siempre**: se enumeran los dispositivos y se elige el
 *    que el navegador reporta como trasero, con `facingMode: 'environment'`
 *    como plan B.
 * 2. **Linterna encendida de forma continua**: estandariza la luz, elimina
 *    sombras y evita que la camara pierda milisegundos reajustando la
 *    exposicion.
 * 3. **Enfoque continuo**: se piden las restricciones `focusMode:
 *    'continuous'` para evitar el efecto de "respiracion" de la lente.
 *
 * Ninguna de estas capacidades existe en todos los navegadores: cada una se
 * aplica con `applyConstraints` y se ignora en silencio si el dispositivo no
 * la soporta. El modulo sigue siendo usable sin linterna ni enfoque fijo.
 */

/** Capacidades de la camara que los navegadores exponen como extendidas. */
export interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  torch?: boolean
  focusMode?: string
  focusDistance?: { min: number; max: number }
  zoom?: number
}

export interface ExtendedTrackConstraints extends MediaTrackConstraintSet {
  advanced?: Array<Record<string, unknown>>
}

export type TorchState = 'on' | 'off' | 'unsupported'

export interface RearCamera {
  stream: MediaStream
  track: MediaStreamTrack
  torch: TorchState
  focusContinuous: boolean
  usingEnvironmentCamera: boolean
}

const BACK_CAMERA_HINTS = ['back', 'rear', 'trasera', 'environment', 'externa']

function isBackCameraLabel(label: string): boolean {
  const normalized = label.toLowerCase()
  return BACK_CAMERA_HINTS.some((hint) => normalized.includes(hint))
}

/**
 * Enumera las camaras y devuelve el id de la trasera.
 *
 * Antes de pedir permiso, los labels vienen vacios por politica de
 * privacidad; en ese caso se devuelve `null` y se usa `facingMode`.
 */
async function findRearCameraId(): Promise<string | null> {
  if (!navigator.mediaDevices?.enumerateDevices) return null
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const rear = devices.find(
      (device) => device.kind === 'videoinput' && isBackCameraLabel(device.label),
    )
    return rear?.deviceId ?? null
  } catch {
    return null
  }
}

export interface RearCameraOptions {
  /** Resolucion ideal del stream; la camara negocia lo mas cercano. */
  width?: number
  height?: number
}

/**
 * Abre la camara trasera con la linterna encendida y el enfoque continuo.
 *
 * `resolution` sube a 1080p en el modo cedula: el numero impreso es chico y
 * el OCR del servidor necesita mas pixeles por letra que un codigo 2D.
 */
export async function openRearCamera(options: RearCameraOptions = {}): Promise<RearCamera> {
  const width = options.width ?? 1280
  const height = options.height ?? 720

  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Este navegador no permite el uso de la camara')
  }

  const deviceId = await findRearCameraId()

  const attempts: MediaStreamConstraints[] = deviceId
    ? [
        {
          video: {
            deviceId: { exact: deviceId },
            width: { ideal: width },
            height: { ideal: height },
          },
        },
        {
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: width },
            height: { ideal: height },
          },
        },
      ]
    : [
        {
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: width },
            height: { ideal: height },
          },
        },
        {
          video: {
            width: { ideal: width },
            height: { ideal: height },
          },
        },
      ]

  let stream: MediaStream | null = null
  let lastError: unknown = null

  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints)
      break
    } catch (error) {
      lastError = error
    }
  }

  if (!stream) {
    throw lastError instanceof Error
      ? lastError
      : new Error('No se pudo abrir la camara del dispositivo')
  }

  const track = stream.getVideoTracks()[0]
  const torch = await enableTorch(track)
  const focusContinuous = await enableContinuousFocus(track)

  return {
    stream,
    track,
    torch,
    focusContinuous,
    usingEnvironmentCamera: deviceId !== null,
  }
}

/** Enciende la linterna si el dispositivo la expone. */
export async function enableTorch(track: MediaStreamTrack): Promise<TorchState> {
  const capabilities = track.getCapabilities() as ExtendedTrackCapabilities
  if (!capabilities.torch) return 'unsupported'
  try {
    await track.applyConstraints({
      advanced: [{ torch: true }],
    } as ExtendedTrackConstraints)
    return 'on'
  } catch {
    return 'unsupported'
  }
}

/** Pide enfoque continuo para que la lente no "respire". */
export async function enableContinuousFocus(track: MediaStreamTrack): Promise<boolean> {
  try {
    await track.applyConstraints({
      advanced: [{ focusMode: 'continuous' }],
    } as ExtendedTrackConstraints)
    return true
  } catch {
    return false
  }
}

/** Apaga la linterna (por ejemplo al salir de la pantalla de escaneo). */
export async function disableTorch(track: MediaStreamTrack): Promise<void> {
  const capabilities = track.getCapabilities() as ExtendedTrackCapabilities
  if (!capabilities.torch) return
  try {
    await track.applyConstraints({
      advanced: [{ torch: false }],
    } as ExtendedTrackConstraints)
  } catch {
    // Si el dispositivo no permite apagarla, se deja como esta.
  }
}

export function stopStream(stream: MediaStream | null): void {
  if (!stream) return
  stream.getTracks().forEach((track) => track.stop())
}
