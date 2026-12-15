/**
 * Captura recortada y comprimida para lectura optica en el servidor.
 *
 * El plan de arquitectura exige dos cosas antes de enviar la imagen:
 *
 * 1. **Recorte aislado**: solo la region de la guia visual, sin el fondo.
 * 2. **Compresion agresiva**: una carga util de unos pocos decenas de
 *    kilobytes.
 *
 * Aqui no se envia ningun stream de video: el operador (o la deteccion
 * automatica) dispara **una** captura estatica.
 */

/** Tamano maximo del lienzo recortado, en el lado mayor. */
export const MAX_CAPTURE_EDGE = 1400

/** Peso del archivo objetivo, en kilobytes. */
export const TARGET_BYTES = 45 * 1024

/** Calidad JPEG con la que se empieza a comprimir. */
const START_QUALITY = 0.78

/** Reducciones sucesivas de calidad si el archivo sigue pesando. */
const QUALITY_STEPS = [0.78, 0.68, 0.58, 0.48, 0.38, 0.3]

export interface CropRect {
  /**.Left del recorte en pixeles del fotograma de origen. */
  x: number
  y: number
  width: number
  height: number
}

export interface CapturedCrop {
  blob: Blob
  /** Ancho y alto finales del recorte. */
  width: number
  height: number
  /** Peso real del archivo enviado. */
  bytes: number
}

/**
 * Calcula el recorte en el fotograma de la camara a partir de la guia
 * dibujada en pantalla.
 *
 * El video se muestra con `object-cover`: la guia visible no coincide con el
 * fotograma real, asi que hay que deshacer la escala y el recorte central.
 */
export function guideToSourceRect(
  guide: { left: number; top: number; width: number; height: number },
  display: { width: number; height: number },
  frame: { width: number; height: number },
): CropRect {
  const scale = Math.max(display.width / frame.width, display.height / frame.height)
  const offsetX = (display.width - frame.width * scale) / 2
  const offsetY = (display.height - frame.height * scale) / 2

  const x = (guide.left - offsetX) / scale
  const y = (guide.top - offsetY) / scale
  const width = guide.width / scale
  const height = guide.height / scale

  return {
    x: Math.max(0, Math.min(frame.width - 1, Math.round(x))),
    y: Math.max(0, Math.min(frame.height - 1, Math.round(y))),
    width: Math.max(1, Math.min(frame.width, Math.round(width))),
    height: Math.max(1, Math.min(frame.height, Math.round(height))),
  }
}

/** Dibuja el fotograma completo de la camara en un lienzo. */
export function drawFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): boolean {
  if (!video.videoWidth || !video.videoHeight) return false
  const context = canvas.getContext('2d')
  if (!context) return false
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return true
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality)
  })
}

/**
 * Recorta el fotograma y lo comprime hasta el peso objetivo.
 *
 * Si con la calidad minima sigue pesando demasiado, se reduce el lienzo en
 * pasos y se vuelve a comprimir.
 */
export async function captureCrop(
  video: HTMLVideoElement,
  crop: CropRect,
  options: { maxEdge?: number; targetBytes?: number } = {},
): Promise<CapturedCrop | null> {
  const maxEdge = options.maxEdge ?? MAX_CAPTURE_EDGE
  const targetBytes = options.targetBytes ?? TARGET_BYTES

  if (!video.videoWidth || !video.videoHeight) return null

  const scale = Math.min(1, maxEdge / Math.max(crop.width, crop.height))
  const width = Math.max(1, Math.round(crop.width * scale))
  const height = Math.max(1, Math.round(crop.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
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
    width,
    height,
  )

  let blob: Blob | null = null
  for (const quality of QUALITY_STEPS) {
    const candidate = await canvasToBlob(canvas, quality)
    if (!candidate) continue
    blob = candidate
    if (candidate.size <= targetBytes) break
  }

  if (!blob) return null

  // Si sigue pesando de mas, se reduce el lienzo y se reintenta una vez.
  if (blob.size > targetBytes && width > 480 && height > 240) {
    const reduced = document.createElement('canvas')
    reduced.width = Math.round(width * 0.7)
    reduced.height = Math.round(height * 0.7)
    const reducedContext = reduced.getContext('2d')
    if (reducedContext) {
      reducedContext.drawImage(canvas, 0, 0, reduced.width, reduced.height)
      for (const quality of QUALITY_STEPS) {
        const candidate = await canvasToBlob(reduced, quality)
        if (!candidate) continue
        blob = candidate
        if (candidate.size <= targetBytes) break
      }
      canvas.width = reduced.width
      canvas.height = reduced.height
    }
  }

  return { blob, width: canvas.width, height: canvas.height, bytes: blob.size }
}

export function blobToFile(blob: Blob, name = 'documento.jpg'): File {
  return new File([blob], name, { type: blob.type || 'image/jpeg' })
}

/**
 * Comprime una foto subida desde la galeria al mismo tamano que un recorte
 * de la camara: JPEG de lado mayor `maxEdge`. `createImageBitmap` respeta la
 * orientacion EXIF en los navegadores actuales, y el servidor vuelve a
 * revisar la orientacion con Pillow.
 */
export async function compressImageFile(
  file: File,
  maxEdge = 1600,
  quality = 0.82,
): Promise<File | null> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) {
      bitmap.close()
      return null
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await canvasToBlob(canvas, quality)
    if (!blob) return null
    const base = file.name.replace(/\.[a-z0-9]+$/i, '') || 'documento'
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg' })
  } catch {
    return null
  }
}
