'use client'

import { FormEvent, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLocale } from '@/components/providers/locale-provider'

interface ScanCedulaFormProps {
  /** Identificador que se leyo en el documento (RIF, por ejemplo). */
  identifier?: string | null
  loading?: boolean
  error?: string | null
  onSubmit: (values: { cedula: string }) => void
}

/**
 * Formulario de cedula para cuando el documento no trae una, o para rehacer
 * la lectura a mano. Es el mismo camino que ya existe en la garita.
 */
export function ScanCedulaForm({ identifier, loading, error, onSubmit }: ScanCedulaFormProps) {
  const { t } = useLocale()
  const [cedula, setCedula] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const clean = cedula.replace(/[^0-9]/g, '')
    if (clean.length < 6) {
      setLocalError(t('gate.document.cedulaInvalid'))
      return
    }
    setLocalError(null)
    onSubmit({ cedula: clean })
  }

  return (
    <Card>
      <CardHeader>
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          {t('scan.cedula.label')}
        </p>
        <CardTitle className="text-2xl">{t('scan.cedula.title')}</CardTitle>
        <CardDescription className="text-base">
          {identifier ? t('scan.cedula.subtitleWithIdentifier') : t('scan.cedula.subtitle')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {identifier ? (
            <p className="text-lg">
              <span className="text-muted-foreground">{t('scan.cedula.document')}: </span>
              <span className="font-mono font-medium">{identifier}</span>
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="scan-cedula">{t('gate.document.cedula')}</Label>
            <Input
              id="scan-cedula"
              inputMode="numeric"
              autoComplete="off"
              className="h-14 text-lg"
              autoFocus
              value={cedula}
              onChange={(event) => setCedula(event.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
              disabled={loading}
            />
          </div>
          {(localError || error) && (
            <p className="text-sm text-destructive" role="alert">
              {localError || error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-14 w-full text-lg" disabled={loading}>
            {loading ? <Loader2 className="size-5 animate-spin" /> : t('gate.document.submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
