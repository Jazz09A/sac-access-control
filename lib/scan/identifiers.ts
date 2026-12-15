/**
 * Identificadores fiscales: normalización en el dispositivo.
 *
 * Réplica en TypeScript de `src/services/scanning/identifiers.py` del backend.
 * El propósito es doble:
 *
 * 1. Decodificar el código 2D **en el dispositivo** (sin red) y-mostrarle al
 *    operador lo que se leyó antes de mandarlo al servidor.
 * 2. Evitar que el operador espere una ida al servidor para descubrir que el
 *    documento no trae un identificador legible.
 */

export type IdentifierKind = 'cedula' | 'rif' | 'unknown'

export interface IdentifierCandidate {
  value: string
  kind: IdentifierKind
}

const RIF_CANONICAL = /^([A-Z])-?(\d{8})-?(\d)$/
const CEDULA = /^(\d{6,8})$/
const RIF_LOOSE = /(?<![A-Z0-9])([A-Z])[\s.-]?(\d{8})[\s.-]?(\d)(?![0-9])/g
const CEDULA_LOOSE = /(?<!\d)(\d{6,8})(?!\d)/g

const IDENTIFIER_KEYS = [
  'rif',
  'jif',
  'rnc',
  'cedula',
  'ci',
  'documento',
  'identificacion',
  'ident',
  'numero',
  'nro',
  'doc',
  'codigo',
]

const REJECTED_CEDULA_STEMS = ['TEMP', 'PEND', 'NULO', 'NULL', 'NONE']

function stripAccents(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
}

export function normalizeRif(raw: string): string | null {
  const compact = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  const match = RIF_CANONICAL.exec(compact)
  if (!match) return null
  const [, prefix, body, check] = match
  return `${prefix}-${body}-${check}`
}

export function normalizeCedula(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  return CEDULA.test(digits) ? digits : null
}

const CEDULA_DOC_DIGITS = /^(\d{5,9})$/

/**
 * Normaliza la cedula con letra de nacionalidad: `V12345678`.
 * Espejo de `venezuela.py` del backend; la cedula no tiene digito verificador
 * publico, asi que la validacion es solo de formato y longitud.
 */
export function normalizeCedulaDoc(nationality: string, digits: string): string | null {
  const letter = nationality.trim().toUpperCase()
  if (!/^[VE]$/.test(letter)) return null
  const clean = digits.replace(/\D/g, '')
  return CEDULA_DOC_DIGITS.test(clean) ? `${letter}${clean}` : null
}

/** Formatea la cedula para mostrarla: `V-12.345.678`. */
export function formatCedulaDoc(nationality: string, digits: string): string {
  const letter = /^[VEve]$/.test(nationality.trim()) ? nationality.trim().toUpperCase() : 'V'
  const clean = digits.replace(/\D/g, '')
  const grouped = clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${letter}-${grouped}`
}

/** `["unusual_length"]` cuando los digitos salen del rango tipico 6-8. */
export function cedulaDocWarnings(digits: string): string[] {
  const length = digits.replace(/\D/g, '').length
  return length >= 6 && length <= 8 ? [] : ['unusual_length']
}

export function classify(raw: string): IdentifierCandidate | null {
  const compact = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  const rif = normalizeRif(compact)
  if (rif) return { value: rif, kind: 'rif' }
  const cedula = normalizeCedula(compact)
  if (cedula) return { value: cedula, kind: 'cedula' }
  return null
}

/**
 * Extrae identificadores de un payload de código 2D.
 *
 * Prioriza el orden de aparición y descarta duplicados. Un RIF gana siempre
 * sobre una cédula: los 8 dígitos de un RIF también encajarían como cédula.
 */
export function extractCandidates(payload: string): IdentifierCandidate[] {
  if (!payload) return []

  const text = stripAccents(payload).toUpperCase().replace(/[_.]/g, ' ').replace(/\s+/g, ' ')
  const candidates: IdentifierCandidate[] = []
  const seen = new Set<string>()

  const add = (candidate: IdentifierCandidate | null) => {
    if (!candidate) return
    const key = `${candidate.kind}:${candidate.value}`
    if (seen.has(key)) return
    seen.add(key)
    candidates.push(candidate)
  }

  // 1. Valores con clave explicita: son la senal mas fuerte.
  const keyed = /[?&\s,;|]([A-Za-z_]{2,12})\s*[=:]\s*([A-Za-z0-9-]{6,24})/g
  for (const match of text.matchAll(keyed)) {
    const key = match[1].toLowerCase()
    if (!IDENTIFIER_KEYS.includes(key)) continue
    add(classify(match[2]))
  }

  // 2. RIF sueltos en el texto.
  const rifSpans: Array<[number, number]> = []
  for (const match of text.matchAll(RIF_LOOSE)) {
    const index = match.index ?? 0
    rifSpans.push([index, index + match[0].length])
    add({ value: `${match[1]}-${match[2]}-${match[3]}`, kind: 'rif' })
  }

  // 3. Cedulas sueltas: se descartan las que ya son parte de un RIF.
  for (const match of text.matchAll(CEDULA_LOOSE)) {
    const index = match.index ?? 0
    if (rifSpans.some(([start, end]) => index >= start && index < end)) continue
    const digits = match[1]
    if (REJECTED_CEDULA_STEMS.some((stem) => digits.includes(stem))) continue
    add({ value: digits, kind: 'cedula' })
  }

  return candidates
}

export function bestCandidate(candidates: IdentifierCandidate[]): IdentifierCandidate | null {
  if (!candidates.length) return null
  return candidates.find((candidate) => candidate.kind === 'rif') ?? candidates[0]
}

/** Digito verificador del RIF (modulo 11 de la SENIAT). */
const RIF_PREFIX_VALUES: Record<string, number> = {
  V: 4,
  E: 8,
  J: 12,
  P: 16,
  G: 20,
  C: 24,
}
const RIF_DIGIT_WEIGHTS = [3, 2, 7, 6, 5, 4, 3, 2]

export function isValidRifCheckDigit(raw: string): boolean {
  const canonical = normalizeRif(raw)
  if (!canonical) return false
  const [prefix, body, check] = canonical.split('-')
  const prefixValue = RIF_PREFIX_VALUES[prefix]
  if (prefixValue === undefined) return false

  let total = prefixValue
  for (let index = 0; index < body.length; index += 1) {
    total += RIF_DIGIT_WEIGHTS[index] * Number(body[index])
  }
  let expected = 11 - (total % 11)
  if (expected >= 10) expected = 0
  return expected === Number(check)
}
