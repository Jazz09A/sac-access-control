/**
 * Decodificacion local de codigos 2D (QR y codigos de barras).
 *
 * Requisito del plan de arquitectura: la deteccion y decodificacion del
 * certificado fiscal se ejecuta **100% en el dispositivo**. Al servidor solo
 * llega el texto ya decodificado, nunca una imagen del codigo.
 *
 * Se usa `jsQR` (sin WASM, ~40 KB) porque lee QR y codigos de barras lineales
 * con la misma API y no necesita binarios adicionales.
 */

import jsQR from 'jsqr'

export interface Code2DResult {
  /** Texto crudo que codifica el simbolo. */
  raw: string
  /** Formato detectado (`QR_CODE`, `CODE_128`, ...). */
  format: string
}

/**
 * Intenta leer un codigo 2D en un lienzo.
 *
 * @param canvas Lienzo con el fotograma actual de la camara.
 * @param maxWidth Ancho maximo al que se reduce antes de decodificar.
 */
export function decodeCode2D(canvas: HTMLCanvasElement, maxWidth = 480): Code2DResult | null {
  const sourceWidth = canvas.width
  const sourceHeight = canvas.height
  if (!sourceWidth || !sourceHeight) return null

  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))

  const work = document.createElement('canvas')
  work.width = width
  work.height = height
  const context = work.getContext('2d', { willReadFrequently: true })
  if (!context) return null

  context.drawImage(canvas, 0, 0, width, height)
  const imageData = context.getImageData(0, 0, width, height)

  const result = jsQR(imageData.data, width, height, {
    inversionAttempts: 'attemptBoth',
  })

  if (!result || !result.data) return null
  return { raw: result.data, format: result.location ? 'QR_CODE' : 'BARCODE' }
}
