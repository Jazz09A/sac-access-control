import { TurnDisplayScreen } from '@/components/turns/turn-display-screen'

export default async function TurnosAreaPage({
  params,
}: {
  params: Promise<{ areaId: string }>
}) {
  const { areaId } = await params
  const id = Number(areaId)

  if (!Number.isInteger(id) || id <= 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-8">
        <p className="text-2xl font-semibold text-slate-100">Pantalla de turnos no válida</p>
      </div>
    )
  }

  return <TurnDisplayScreen areaId={id} />
}
