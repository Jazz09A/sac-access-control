'use client'

import { useDraggable } from '@dnd-kit/core'
import { GripVertical, Loader2, Ticket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

/**
 * Tarjeta del tablero Kanban (F3). Draggable: el movimiento entre columnas
 * lo resuelve el tablero aplicando la matriz de transiciones.
 */
export interface KanbanCardProps {
  visitId: string
  ticket: string | null
  contributorName: string
  contributorCedula: string | null
  reason: string | null
  /** Segundos transcurridos desde que entró al estado actual. */
  elapsedSeconds: number
  /** No se puede arrastrar (p. ej. finalizado es terminal). */
  disabled?: boolean
  busy?: boolean
  onClick?: () => void
}

function formatElapsed(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '—'
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60)
    return `${hours}h ${minutes % 60}m`
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function KanbanCard({
  visitId,
  ticket,
  contributorName,
  contributorCedula,
  reason,
  elapsedSeconds,
  disabled,
  busy,
  onClick
}: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: visitId,
    disabled: disabled || busy
  })

  return (
    <div
      ref={setNodeRef}
      className={`group rounded-2xl border border-border/70 bg-card p-3 shadow-sm transition-colors ${
        isDragging ? 'opacity-40' : ''
      } ${disabled ? 'opacity-80' : 'hover:border-primary/40'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={onClick}
          aria-label={`Detalle de ${contributorName}`}
        >
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            <Ticket className="size-3" />
            {ticket ?? 'sin ticket'}
          </div>
          <p className="mt-1 truncate text-sm font-medium text-foreground">
            {contributorName}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {contributorCedula ?? '—'}
            {reason ? ` · ${reason}` : ''}
          </p>
        </button>
        {!disabled ? (
          <button
            type="button"
            className="mt-1 cursor-grab touch-none rounded-md p-1 text-muted-foreground opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100 active:cursor-grabbing"
            aria-label="Arrastrar tarjeta"
            {...attributes}
            {...listeners}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <GripVertical className="size-4" />
            )}
          </button>
        ) : (
          <Badge variant="outline" className="shrink-0 text-[10px]">
            cerrada
          </Badge>
        )}
      </div>
      <p className="mt-2 text-right font-mono text-xs text-muted-foreground">
        {formatElapsed(elapsedSeconds)}
      </p>
    </div>
  )
}
