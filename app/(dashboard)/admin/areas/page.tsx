'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Building2, Loader2, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLocale } from '@/components/providers/locale-provider'
import {
  createArea,
  deactivateArea,
  listAreas,
  updateArea
} from '@/services/areas'
import { Area } from '@/types'

/**
 * CRUD de áreas (solo admin). Las áreas sustituyen al listado fijo de
 * departamentos: la garita, la taquilla y los reportes leen de este catálogo.
 * El borrado es lógico (desactivar): las visitas históricas conservan el nombre.
 */
export default function AreasAdminPage() {
  const { t } = useLocale()
  const [checking, setChecking] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  const [areas, setAreas] = useState<Area[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingDescription, setEditingDescription] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const data = await listAreas()
      setAreas(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('areas.listError'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    let cancel = false
    void (async () => {
      try {
        const res = await fetch('/api/auth/me')
        const data = await res.json().catch(() => null)
        const admin = Boolean(data?.role === 'admin')
        if (cancel) return
        setIsAdmin(admin)
        if (admin) await refresh()
      } catch {
        if (!cancel) setIsAdmin(false)
      } finally {
        if (!cancel) setChecking(false)
      }
    })()
    return () => {
      cancel = true
    }
    // refresh depende solo de t(): carga inicial única, sin setState en el cuerpo del efecto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setCreating(true)
    try {
      await createArea({ name: trimmed, description: description.trim() || null })
      setName('')
      setDescription('')
      toast.success(t('areas.created'))
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('areas.createError'))
    } finally {
      setCreating(false)
    }
  }

  const startEdit = (area: Area) => {
    setEditingId(area.id)
    setEditingName(area.name)
    setEditingDescription(area.description ?? '')
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditingName('')
    setEditingDescription('')
  }

  const handleSaveEdit = async (area: Area) => {
    const trimmed = editingName.trim()
    if (!trimmed) return
    setSavingId(area.id)
    try {
      await updateArea(area.id, {
        name: trimmed,
        description: editingDescription.trim() || null
      })
      toast.success(t('areas.updated'))
      cancelEdit()
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('areas.updateError'))
    } finally {
      setSavingId(null)
    }
  }

  const handleToggleActive = async (area: Area) => {
    setSavingId(area.id)
    try {
      if (area.active) {
        await deactivateArea(area.id)
        toast.success(t('areas.deactivated'))
      } else {
        await updateArea(area.id, { active: true })
        toast.success(t('areas.activated'))
      }
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('areas.updateError'))
    } finally {
      setSavingId(null)
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <p className="text-center text-muted-foreground">{t('areas.forbidden')}</p>
        <div className="mt-6 flex justify-center">
          <Button asChild variant="outline">
            <Link href="/">{t('areas.back')}</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 p-4 sm:p-5 lg:p-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-primary">
          <Building2 className="size-3.5" />
          {t('areas.badge')}
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
          {t('areas.title')}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground md:text-base">
          {t('areas.subtitle')}
        </p>
      </div>

      <Card className="bg-white/[0.03] py-4">
        <CardHeader className="pb-0">
          <CardTitle className="text-lg font-medium">{t('areas.newTitle')}</CardTitle>
          <CardDescription>{t('areas.newSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <form
            className="grid gap-3 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)_auto]"
            onSubmit={(event) => {
              event.preventDefault()
              void handleCreate()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="area-name">{t('areas.name')}</Label>
              <Input
                id="area-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('areas.namePlaceholder')}
                maxLength={255}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="area-description">{t('areas.description')}</Label>
              <Input
                id="area-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t('areas.descriptionPlaceholder')}
                maxLength={500}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={creating || !name.trim()} className="gap-2">
                {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                {t('areas.create')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white/[0.03] py-4">
        <CardHeader className="pb-0">
          <CardTitle className="text-lg font-medium">{t('areas.listTitle')}</CardTitle>
          <CardDescription>
            {t('areas.listSubtitle').replace('{count}', String(areas.length))}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              {t('areas.loading')}
            </div>
          ) : areas.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">{t('areas.empty')}</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {areas.map((area) => (
                <li key={area.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                  {editingId === area.id ? (
                    <div className="grid flex-1 gap-3 sm:grid-cols-2">
                      <Input
                        value={editingName}
                        onChange={(event) => setEditingName(event.target.value)}
                        maxLength={255}
                        aria-label={t('areas.name')}
                      />
                      <Input
                        value={editingDescription}
                        onChange={(event) => setEditingDescription(event.target.value)}
                        maxLength={500}
                        placeholder={t('areas.descriptionPlaceholder')}
                        aria-label={t('areas.description')}
                      />
                    </div>
                  ) : (
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{area.name}</span>
                        {!area.active && (
                          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-amber-200">
                            {t('areas.inactiveBadge')}
                          </span>
                        )}
                      </div>
                      {area.description && (
                        <p className="mt-0.5 text-sm text-muted-foreground">{area.description}</p>
                      )}
                    </div>
                  )}

                  <div className="flex shrink-0 items-center gap-2">
                    {editingId === area.id ? (
                      <>
                        <Button
                          size="sm"
                          disabled={savingId === area.id || !editingName.trim()}
                          onClick={() => void handleSaveEdit(area)}
                        >
                          {savingId === area.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            t('areas.save')
                          )}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={cancelEdit}>
                          <X className="size-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="sm" variant="outline" onClick={() => startEdit(area)}>
                          {t('areas.rename')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={savingId === area.id}
                          title={area.active ? t('areas.deactivate') : t('areas.activate')}
                          onClick={() => void handleToggleActive(area)}
                        >
                          {area.active ? (
                            <Trash2 className="size-4" />
                          ) : (
                            <RotateCcw className="size-4" />
                          )}
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
