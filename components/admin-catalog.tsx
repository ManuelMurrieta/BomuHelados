'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { AdminProduct } from '@/lib/admin-types'
import { createClient } from '@/lib/supabase/client'

type AdminCatalogProps = {
  products: AdminProduct[]
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)
}

export function AdminCatalog({ products }: AdminCatalogProps) {
  const router = useRouter()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [flavor, setFlavor] = useState('')
  const [price, setPrice] = useState('')
  const [saving, setSaving] = useState(false)

  function resetForm() {
    setEditingId(null)
    setName('')
    setCategory('')
    setFlavor('')
    setPrice('')
  }

  function startEdit(product: AdminProduct) {
    setEditingId(product.id)
    setName(product.name)
    setCategory(product.category)
    setFlavor(product.flavor ?? '')
    setPrice(String(product.price))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount = Number(price)
    if (!name.trim() || !category.trim() || !Number.isFinite(amount) || amount < 0 || saving) return
    setSaving(true)
    const supabase = createClient()
    const values = { name: name.trim(), category: category.trim(), flavor: flavor.trim() || null, price: amount }
    const result = editingId
      ? await supabase.from('ice_creams').update(values).eq('id', editingId)
      : await supabase.from('ice_creams').insert(values)
    setSaving(false)
    if (result.error) {
      toast.error('No se pudo guardar el producto. Verifica el acceso de administrador.')
      return
    }
    toast.success(editingId ? 'Producto actualizado' : 'Producto agregado')
    resetForm()
    router.refresh()
  }

  async function toggleActive(product: AdminProduct) {
    const supabase = createClient()
    const { error } = await supabase.from('ice_creams').update({ active: !product.active }).eq('id', product.id)
    if (error) {
      toast.error('No se pudo cambiar el estado del producto.')
      return
    }
    toast.success(product.active ? 'Producto pausado en caja' : 'Producto activado en caja')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-primary">Catálogo BOMU</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">Productos</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Administra nombres, categorías, precios y disponibilidad para el personal de caja.</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(18rem,0.7fr)_minmax(0,1.3fr)]">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>{editingId ? 'Editar producto' : 'Agregar producto'}</CardTitle><CardDescription>El catálogo se comparte con la caja del personal.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <FieldGroup className="gap-3">
                <Field><FieldLabel htmlFor="catalog-name">Nombre</FieldLabel><Input id="catalog-name" value={name} onChange={(event) => setName(event.currentTarget.value)} maxLength={100} required /></Field>
                <Field><FieldLabel htmlFor="catalog-category">Categoría</FieldLabel><Input id="catalog-category" value={category} onChange={(event) => setCategory(event.currentTarget.value)} maxLength={80} placeholder="Helado, bebida…" required /></Field>
                <Field><FieldLabel htmlFor="catalog-flavor">Sabor o detalle</FieldLabel><Input id="catalog-flavor" value={flavor} onChange={(event) => setFlavor(event.currentTarget.value)} maxLength={120} /></Field>
                <Field><FieldLabel htmlFor="catalog-price">Precio de venta (S/)</FieldLabel><Input id="catalog-price" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.currentTarget.value)} required /></Field>
              </FieldGroup>
              <div className="flex gap-2">
                <Button type="submit" disabled={saving} className="h-11 flex-1 rounded-full"><Check aria-hidden="true" data-icon="inline-start" />{saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar producto'}</Button>
                {editingId && <Button type="button" variant="outline" className="h-11 rounded-full" onClick={resetForm} aria-label="Cancelar edición"><X aria-hidden="true" /></Button>}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Catálogo actual</CardTitle><CardDescription>{products.length} {products.length === 1 ? 'producto' : 'productos'} · productos pausados no aparecen en caja.</CardDescription></CardHeader>
          <CardContent>
            {products.length ? (
              <ul className="flex flex-col divide-y divide-border">
                {products.map((product) => (
                  <li key={product.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><p className="font-medium text-foreground">{product.name}</p><span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{product.category}</span><span className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">{product.active ? 'Activo' : 'Pausado'}</span></div>
                      <p className="mt-1 text-sm text-muted-foreground">{product.flavor || 'Sin detalle'} · {formatCurrency(Number(product.price))}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => startEdit(product)}><Pencil aria-hidden="true" data-icon="inline-start" />Editar</Button>
                      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => toggleActive(product)}>{product.active ? 'Pausar' : 'Activar'}</Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">Aún no hay productos.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
