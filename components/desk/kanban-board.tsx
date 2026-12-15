'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { KanbanCard } from '@/components/desk/kanban-card'
import { ReversalDialog } from '@/components/desk/reversal-dialog'
import { VisitDetailDialog } from '@/components/desk/visit-detail-dialog'
import { useVisitLiveRefresh } from '@/hooks/use-visit-live'
import {
  getVisitBoard,
  transitionVisit,
  type TransitionVisitRequest
} from '@/services/visits'
import {
  BOARD_COLUMNS,
  BOARD_MOVE_ERROR,
  BOARD_STATUSES,
  MIN_REVERSAL_REASON,
  STATUS_LABELS,
  classifyBoardMove
} from '@/lib/desk/transitions'
import { Visit, VisitStatus } from '@/types'

/** Estado de una tarjeta en vuelo o destino de reversión pendiente. */
interface PendingReversal {
  visit: Visit
  target: VisitStatus
}

interface KanbanBoardProps {
  /** Área adscrita del funcionario (solo informativa: la impone el backend). */
  area?: string | null
}

export function KanbanBoard({ area: _area }: KanbanBoardProps) {
  const [visits, setVisits] = useState<Visit[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [pendingReversal, setPendingReversal] = useState<PendingReversal | null>(null)
  const [detailVisitId, setDetailVisitId] = useState<string | null>(null)
  const hasLoadedRef = useRef(false)
  const requestIdRef = useRef(0)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const fetchBoard = useCallback(async () => {
    const requestId = ++requestIdRef.current
    try {
      const data = await getVisitBoard(_area ? { department: _area } : undefined)
      if (requestId !== requestIdRef.current) return
      setVisits(data)
      setErrorMessage(null)
      setLoadState('ready')
      hasLoadedRef.current = true
    } catch (error) {
      if (requestId !== requestIdRef.current) return
      const message = error instanceof Error ? error.message : 'No se pudo cargar el tablero'
      if (!hasLoadedRef.current) {
        setErrorMessage(message)
        setLoadState('error')
      } else {
        toast.error(message)
      }
    }
  }, [_area])

  const retry = useCallback(() => {
    setLoadState('loading')
    void fetchBoard()
  }, [fetchBoard])

  useEffect(() => {
    // Resetear estado al cambiar de área para mostrar el spinner de carga
    setLoadState('loading')
    hasLoadedRef.current = false
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchBoard()
  }, [fetchBoard])

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const connected = useVisitLiveRefresh(fetchBoard, true)

  const byStatus = useMemo(() => {
    const groups = new Map<VisitStatus, Visit[]>()
    for (const status of BOARD_COLUMNS) groups.set(status, [])
    for (const visit of visits) {
      const bucket = groups.get(visit.status)
      if (bucket) bucket.push(visit)
    }
    return groups
  }, [visits])

  const visitsById = useMemo(() => {
    const map = new Map<string, Visit>()
    for (const visit of visits) map.set(visit.id, visit)
    return map
  }, [visits])

  const elapsedSeconds = useCallback(
    (visit: Visit): number => {
      // Finalizada: el tiempo ya no corre; se muestra la permanencia total.
      if (visit.status === VisitStatus.FINISHED) {
        return typeof visit.stay_seconds === 'number' ? visit.stay_seconds : 0
      }
      const anchor =
        visit.status === VisitStatus.WAITING
          ? visit.queue_entered_at ?? visit.created_at
          : visit.status === VisitStatus.IN_SERVICE
            ? visit.called_at
            : visit.closed_at ?? visit.called_at ?? visit.queue_entered_at ?? visit.created_at
      if (!anchor) return 0
      const started = new Date(anchor).getTime()
      if (Number.isNaN(started)) return 0
      return Math.max(0, Math.floor((nowMs - started) / 1000))
    },
    [nowMs]
  )

  const applyTransition = useCallback(
    async (visit: Visit, target: VisitStatus, reason?: string) => {
      setSubmittingId(visit.id)
      try {
        const request: TransitionVisitRequest = {
          to_status: target,
          expected_status: visit.status
        }
        if (reason) request.reason = reason
        await transitionVisit(visit.id, request)
        toast.success(
          target === VisitStatus.FINISHED
            ? 'Salida registrada'
            : `${STATUS_LABELS[target] ?? target}: ${visit.contributor_name ?? ''}`
        )
        await fetchBoard()
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo mover la tarjeta'
        toast.error(message)
        await fetchBoard()
      } finally {
        setSubmittingId(null)
      }
    },
    [fetchBoard]
  )

  const onDragEnd = useCallback(
    (event: DragEndEvent) => {
      const visit = visitsById.get(String(event.active.id))
      const overId = event.over?.id
      if (!visit || !overId) return
      const target = overId as VisitStatus
      if (!BOARD_STATUSES.includes(target)) return

      const move = classifyBoardMove(visit.status, target)
      if (move === 'noop') return
      if (move === 'forbidden') {
        toast.error('Movimiento no permitido por la matriz de estados')
        return
      }
      if (move === 'reversal') {
        setPendingReversal({ visit, target })
        return
      }
      void applyTransition(visit, target)
    },
    [applyTransition, visitsById]
  )

  const handleReversalConfirm = useCallback(
    async (reason: string) => {
      if (!pendingReversal) return
      if (reason.trim().length < MIN_REVERSAL_REASON) {
        toast.error(BOARD_MOVE_ERROR)
        return
      }
      const { visit, target } = pendingReversal
      setPendingReversal(null)
      await applyTransition(visit, target, reason)
    },
    [applyTransition, pendingReversal]
  )

  if (loadState === 'error') {
    return (
      <Card className="border-red-400/20 bg-red-500/10 py-6">
        <CardContent className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">No se pudo cargar el tablero</p>
            <p className="mt-1 text-sm text-muted-foreground">{errorMessage}</p>
          </div>
          <button
            type="button"
            className="rounded-xl border border-border px-4 py-2 text-sm"
            onClick={retry}
          >
            Reintentar
          </button>
        </CardContent>
      </Card>
    )
  }

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="mb-2 flex items-center justify-end">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] ${
            connected
              ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
              : 'border-amber-400/30 bg-amber-400/10 text-amber-200'
          }`}
          title={
            connected
              ? 'WebSocket en vivo'
              : 'Sin WebSocket: refresco por sondeo cada 9 s'
          }
        >
          <span
            className={`size-1.5 rounded-full ${
              connected ? 'bg-emerald-400' : 'bg-amber-300 animate-pulse'
            }`}
          />
          {connected ? 'En vivo' : 'Sondeo'}
        </span>
      </div>
      {/* Panel en 4 columnas: En espera / En atención / Atendido / Finalizado. */}
      <div className="grid gap-3 pb-2 md:grid-cols-4">
        {BOARD_COLUMNS.map((status) => (
          <BoardColumn
            key={status}
            status={status}
            visits={byStatus.get(status) ?? []}
            elapsedSeconds={elapsedSeconds}
            submittingId={submittingId}
            onOpenDetail={setDetailVisitId}
          />
        ))}
      </div>

      <ReversalDialog
        open={pendingReversal !== null}
        contributorName={pendingReversal?.visit.contributor_name ?? ''}
        targetLabel={pendingReversal ? STATUS_LABELS[pendingReversal.target] ?? '' : ''}
        submitting={submittingId === pendingReversal?.visit.id}
        onConfirm={handleReversalConfirm}
        onCancel={() => setPendingReversal(null)}
      />

      <VisitDetailDialog
        open={detailVisitId !== null}
        visitId={detailVisitId}
        visit={detailVisitId ? visitsById.get(detailVisitId) ?? null : null}
        contributorName={
          detailVisitId ? visitsById.get(detailVisitId)?.contributor_name ?? '' : ''
        }
        onClose={() => setDetailVisitId(null)}
        onDerived={fetchBoard}
      />
    </DndContext>
  )
}

interface BoardColumnProps {
  status: VisitStatus
  visits: Visit[]
  elapsedSeconds: (visit: Visit) => number
  submittingId: string | null
  onOpenDetail: (visitId: string) => void
}

function BoardColumn({
  status,
  visits,
  elapsedSeconds,
  submittingId,
  onOpenDetail
}: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const collapsed = status === VisitStatus.FINISHED
  const label = STATUS_LABELS[status] ?? status

  return (
    <Card
      ref={setNodeRef}
      className={`flex min-h-[240px] flex-col bg-white/[0.03] py-2.5 ${
        isOver ? 'ring-2 ring-primary/50' : ''
      } ${collapsed ? 'opacity-80' : ''}`}
    >
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm font-medium">
          <span>{label}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {visits.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2 overflow-y-auto">
        {visits.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">Vacío</p>
        ) : (
          visits.map((visit) => (
            <KanbanCard
              key={visit.id}
              visitId={visit.id}
              ticket={visit.ticket_no ?? null}
              contributorName={visit.contributor_name ?? 'Contribuyente'}
              contributorCedula={visit.contributor_cedula ?? null}
              reason={visit.reason ?? null}
              elapsedSeconds={elapsedSeconds(visit)}
              disabled={status === VisitStatus.FINISHED}
              busy={submittingId === visit.id}
              onClick={() => onOpenDetail(visit.id)}
            />
          ))
        )}
      </CardContent>
    </Card>
  )
}
