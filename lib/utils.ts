import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * `tailwind-merge` no conoce la escala tipográfica del design system SAC
 * (`text-display`, `text-title`, `text-stat`, `text-label`, `text-unit`), así que
 * los clasifica como *colores* y termina borrando `text-foreground` /
 * `text-muted-foreground` (o al revés) al fusionar clases.
 *
 * Registrarlos como `font-size` hace que convivan con las utilidades de color.
 * Es una extensión aditiva: no cambia el comportamiento de ninguna otra clase.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display', 'title', 'stat', 'label', 'unit'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
