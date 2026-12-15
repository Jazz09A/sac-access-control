/**
 * Colores de estado de visita con tokens semánticos (--tag-*), no clases
 * fijas de Tailwind: se adaptan a modo claro y oscuro y usan la paleta de
 * acentos (azul / violeta / teal / ámbar) en vez de ser todo azul.
 *
 *   espera      azul (default)
 *   en_atencion violeta (en curso)
 *   atendido    teal (completo)
 *   finalizado  teal (completo)
 *   incompleto  ámbar (requiere atención)
 *   remitido    violeta (en tránsito a otra área)
 */

import { VisitStatus } from '@/types'

export const STATUS_TAG_CLASS: Record<VisitStatus, string> = {
  [VisitStatus.WAITING]: 'bg-tag text-tag-foreground',
  [VisitStatus.IN_SERVICE]: 'bg-tag-violet text-tag-violet-foreground',
  [VisitStatus.ATTENDED]: 'bg-tag-teal text-tag-teal-foreground',
  [VisitStatus.INCOMPLETE]: 'bg-tag-amber text-tag-amber-foreground',
  [VisitStatus.REFERRED]: 'bg-tag-violet text-tag-violet-foreground',
  [VisitStatus.FINISHED]: 'bg-tag-teal text-tag-teal-foreground',
}
