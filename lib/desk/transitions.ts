/**
 * Matriz de transiciones del tablero (espejo del backend).
 *
 * Fuente de verdad: `sac-administrative-backend/src/services/transition_matrix.py`.
 * El backend es quien decide al final; aquí la matriz solo elige la UX
 * (drag directo vs. modal de reversión vs. error).
 */
import { VisitStatus } from '@/types'

export const BOARD_STATUSES: VisitStatus[] = [
  VisitStatus.WAITING,
  VisitStatus.IN_SERVICE,
  VisitStatus.ATTENDED,
  VisitStatus.INCOMPLETE,
  VisitStatus.REFERRED,
  VisitStatus.FINISHED
]

/**
 * Columnas visibles en el tablero (panel 2x2). Incompleto y Remitido no
 * tienen columna: solo se alcanzan desde el cierre de la taquilla.
 */
export const BOARD_COLUMNS: VisitStatus[] = [
  VisitStatus.WAITING,
  VisitStatus.IN_SERVICE,
  VisitStatus.ATTENDED,
  VisitStatus.FINISHED
]

export const STATUS_LABELS: Record<string, string> = {
  espera: 'En espera',
  en_atencion: 'En atención',
  atendido: 'Atendido',
  incompleto: 'Incompleto',
  remitido: 'Remitido',
  finalizado: 'Finalizado'
}

const FORWARD = new Set<string>([
  'espera>en_atencion',
  'en_atencion>atendido',
  'en_atencion>incompleto',
  'en_atencion>remitido',
  'espera>finalizado',
  'en_atencion>finalizado',
  'atendido>finalizado',
  'incompleto>finalizado',
  'remitido>finalizado',
  'espera>rechazado',
  'espera>reprogramado'
])

const REVERSALS = new Set<string>([
  'en_atencion>espera',
  'atendido>en_atencion',
  'incompleto>en_atencion',
  'remitido>en_atencion',
  'atendido>espera',
  'incompleto>espera',
  'remitido>espera',
  'rechazado>espera',
  'reprogramado>espera',
  'incompleto>atendido',
  'remitido>atendido',
  'atendido>incompleto',
  'remitido>incompleto',
  'atendido>remitido',
  'incompleto>remitido'
])

export type BoardMove = 'forward' | 'reversal' | 'forbidden' | 'noop'

export function classifyBoardMove(from: string, to: string): BoardMove {
  if (from === to) return 'noop'
  const key = `${from}>${to}`
  if (FORWARD.has(key)) return 'forward'
  if (REVERSALS.has(key)) return 'reversal'
  return 'forbidden'
}

/** La reversión exige una razón igual que en el backend. */
export const MIN_REVERSAL_REASON = 10

export const BOARD_MOVE_ERROR = 'La reversión exige una razón de al menos 10 caracteres'
