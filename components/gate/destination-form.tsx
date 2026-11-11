'use client'

import { FormEvent, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useLocale } from '@/components/providers/locale-provider'
import { listAreas } from '@/services/areas'
import { Area } from '@/types'
import type { GateIdentity } from '@/lib/gate/types'

interface DestinationFormProps {
  identity: GateIdentity
  loading?: boolean
  error?: string | null
  onSubmit: (values: { department: string }) => void
}

export function DestinationForm({ identity, loading, error, onSubmit }: DestinationFormProps) {
  const { t } = useLocale()
  // Catálogo dinámico: las áreas las crea el super administrador.
  const [areas, setAreas] = useState<Area[]>([])
  const [areasLoading, setAreasLoading] = useState(true)
  const [department, setDepartment] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const data = await listAreas()
        if (cancelled) return
        const active = data.filter((area) => area.active)
        setAreas(active)
        if (active.length === 1) setDepartment(active[0].name)
      } catch {
        if (!cancelled) setAreas([])
      } finally {
        if (!cancelled) setAreasLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!department) {
      setLocalError(t('gate.destination.departmentRequired'))
      return
    }
    setLocalError(null)
    onSubmit({ department })
  }

  return (
    <Card>
      <CardHeader>
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('gate.destination.label')}
        </p>
        <CardTitle className="text-2xl">{t('gate.destination.title')}</CardTitle>
        <CardDescription className="text-base">{t('gate.destination.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <p className="text-lg">
            <span className="text-muted-foreground">{t('gate.identity.cedula')}: </span>
            <span className="font-medium">{identity.cedula}</span>
          </p>
          <div className="space-y-2">
            <Label htmlFor="gate-department">{t('gate.destination.department')}</Label>
            <Select
              value={department}
              onValueChange={setDepartment}
              disabled={loading || areasLoading || areas.length === 0}
            >
              <SelectTrigger id="gate-department" className="h-14 w-full text-lg">
                <SelectValue
                  placeholder={
                    areasLoading
                      ? t('gate.destination.loadingAreas')
                      : t('gate.destination.noAreas')
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area.id} value={area.name}>
                    {area.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {(localError || error) && (
            <p className="text-sm text-destructive" role="alert">
              {localError || error}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="h-14 w-full text-lg"
            disabled={loading || areasLoading || areas.length === 0}
          >
            {loading ? <Loader2 className="size-5 animate-spin" /> : t('gate.destination.submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
