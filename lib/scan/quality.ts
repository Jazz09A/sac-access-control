/**
 * Control de calidad del fotograma antes de mandar la cedula al servidor.
 *
 * La cedula laminada del SAIME falla de dos formas tipicas:
 *
 * 1. **Desenfoque**: el operador mueve la tarjeta o la camara aun no enfoca.
 *    Se mide con la varianza del Laplaciano sobre el recorte de la guia: una
 *    imagen nitida tiene bordes fuertes y la varianza sube.
 * 2. **Reflejos**: el laminado devuelve la luz de la linterna y quema zonas
 *    del texto. Se mide como porcentaje de pixeles casi saturados.
 *
 * Ademas se vigilan la luz ambiente (brillo medio) y que la tarjeta llene la
 * guia (densidad de bordes: una guia vacia o lejana no tiene textura).
 *
 * Todo corre sobre un lienzo reducido (~320 px de lado mayor) para no frenar
 * el bucle de ~10 fps que vive en `ScanCamera`. Los umbrales son empiricos y
 * estan documentados para afinarlos con cedulas reales.
 */

/** Estado clasificado del fotograma dentro de la guia. */
export type FrameQualityState = 'ok' | 'blur' | 'glare' | 'dark' | 'far'

export interface FrameMetrics {
  /** Varianza del Laplaciano en grises (nitidez; mayor = mas foco). */
  blur: number
  /** Fraccion de pixeles casi saturados, 0..1 (reflejos del laminado). */
  glare: number
  /** Brillo medio en grises, 0..255. */
  brightness: number
  /** Densidad de bordes, 0..1 (que tanta textura tiene la guia). */
  texture: number
}

export interface FrameQuality {
  state: FrameQualityState
  metrics: FrameMetrics
}

/** Milisegundos de calidad `ok` sostenida antes de disparar la autocaptura. */
export const QUALITY_STABLE_MS = 500

/**
 * Varianza minima del Laplaciano para dar el foco por bueno. Por debajo la
 * imagen esta movida o desenfocada para el OCR del numero.
 */
export const BLUR_MIN_VARIANCE = 45

/** Fraccion maxima de pixeles quemados antes de pedir inclinar la tarjeta. */
export const GLARE_MAX_RATIO = 0.18

/** Umbral de pixel "casi saturado" (0..255) que cuenta como reflejo. */
export const GLARE_PIXEL_MIN = 245

/** Brillo medio minimo: por debajo la escena necesita mas luz. */
export const BRIGHTNESS_MIN = 55

/**
 * Densidad minima de bordes dentro de la guia. Una guia vacia (o con la
 * tarjeta demasiado lejos para llenarla) casi no produce gradiente.
 */
export const TEXTURE_MIN_RATIO = 0.02

/** Lado mayor del lienzo de analisis; basta para medir foco y reflejos. */
export const ANALYSIS_MAX_EDGE = 320

const LAPLACIAN = [0, 1, 0, 1, -4, 1, 0, 1, 0]

/**
 * Analiza el contenido de un lienzo (el recorte de la guia ya reducido).
 * Devuelve las metricas crudas; la clasificacion vive en `classifyMetrics`.
 */
export function analyzeFrame(canvas: HTMLCanvasElement): FrameMetrics {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const width = canvas.width
  const height = canvas.height
  if (!context || width < 4 || height < 4) {
    return { blur: 0, glare: 1, brightness: 0, texture: 0 }
  }

  const { data } = context.getImageData(0, 0, width, height)
  const gray = new Float32Array(width * height)
  let brightnessSum = 0
  let glareCount = 0

  for (let index = 0, pixel = 0; index < data.length; index += 4, pixel += 1) {
    const value =
      data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114
    gray[pixel] = value
    brightnessSum += value
    if (value >= GLARE_PIXEL_MIN) glareCount += 1
  }

  const total = width * height
  let laplacianSum = 0
  let laplacianSqSum = 0
  let laplacianCount = 0
  let edgeCount = 0

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const center = y * width + x
      const response =
        gray[center - width - 1] * LAPLACIAN[0] +
        gray[center - width] * LAPLACIAN[1] +
        gray[center - width + 1] * LAPLACIAN[2] +
        gray[center - 1] * LAPLACIAN[3] +
        gray[center] * LAPLACIAN[4] +
        gray[center + 1] * LAPLACIAN[5] +
        gray[center + width - 1] * LAPLACIAN[6] +
        gray[center + width] * LAPLACIAN[7] +
        gray[center + width + 1] * LAPLACIAN[8]
      laplacianSum += response
      laplacianSqSum += response * response
      laplacianCount += 1

      const gradient =
        Math.abs(gray[center + 1] - gray[center - 1]) +
        Math.abs(gray[center + width] - gray[center - width])
      if (gradient > 60) edgeCount += 1
    }
  }

  const mean = laplacianCount ? laplacianSum / laplacianCount : 0
  const variance = laplacianCount
    ? laplacianSqSum / laplacianCount - mean * mean
    : 0

  return {
    blur: variance,
    glare: glareCount / total,
    brightness: brightnessSum / total,
    texture: laplacianCount ? edgeCount / laplacianCount : 0,
  }
}

/**
 * Traduce las metricas a un estado accionable. El orden importa: un reflejo
 * fuerte tambien baja la nitidez, asi que se reporta primero el problema que
 * el operador puede corregir moviendo la tarjeta.
 */
export function classifyMetrics(metrics: FrameMetrics): FrameQualityState {
  if (metrics.brightness < BRIGHTNESS_MIN) return 'dark'
  if (metrics.glare > GLARE_MAX_RATIO) return 'glare'
  if (metrics.texture < TEXTURE_MIN_RATIO) return 'far'
  if (metrics.blur < BLUR_MIN_VARIANCE) return 'blur'
  return 'ok'
}

/**
 * Dibuja la region de la guia del fotograma en un lienzo pequeno para el
 * analisis. Devuelve el lienzo listo o `null` si el video no esta listo.
 */
export function sampleGuideRegion(
  video: HTMLVideoElement,
  crop: { x: number; y: number; width: number; height: number },
  maxEdge = ANALYSIS_MAX_EDGE,
): HTMLCanvasElement | null {
  if (!video.videoWidth || !video.videoHeight) return null
  const scale = Math.min(1, maxEdge / Math.max(crop.width, crop.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(4, Math.round(crop.width * scale))
  canvas.height = Math.max(4, Math.round(crop.height * scale))
  const context = canvas.getContext('2d')
  if (!context) return null
  context.drawImage(
    video,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    canvas.width,
    canvas.height,
  )
  return canvas
}
