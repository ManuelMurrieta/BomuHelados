'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Calculator, CircleDollarSign } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { AdminProduct, ProductCosting } from '@/lib/admin-types'
import { createClient } from '@/lib/supabase/client'

type AdminPricingProps = {
  products: AdminProduct[]
  costings: ProductCosting[]
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)
}

export function AdminPricing({ products, costings }: AdminPricingProps) {
  const router = useRouter()
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const currentCosting = costings.find((costing) => costing.ice_cream_id === productId)
  const [presentation, setPresentation] = useState(currentCosting?.purchase_presentation ?? '')
  const [purchaseCost, setPurchaseCost] = useState(currentCosting ? String(currentCosting.purchase_cost) : '')
  const [units, setUnits] = useState(currentCosting ? String(currentCosting.units_per_purchase) : '1')
  const [packaging, setPackaging] = useState(currentCosting ? String(currentCosting.packaging_cost) : '0')
  const [margin, setMargin] = useState(currentCosting ? String(Number(currentCosting.desired_margin) * 100) : '40')
  const [saving, setSaving] = useState(false)

  const product = products.find((item) => item.id === productId)
  const cost = Number(purchaseCost) / Number(units) + Number(packaging)
  const marginRatio = Number(margin) / 100
  const suggestedPrice = cost / (1 - marginRatio)
  const valid = Boolean(
    product &&
    presentation.trim() &&
    Number(purchaseCost) >= 0 &&
    Number(units) > 0 &&
    Number(packaging) >= 0 &&
    marginRatio >= 0 &&
    marginRatio < 0.95 &&
    Number.isFinite(suggestedPrice) &&
    !saving,
  )

  function handleProductChange(nextProductId: string) {
    const nextCosting = costings.find((costing) => costing.ice_cream_id === nextProductId)
    setProductId(nextProductId)
    setPresentation(nextCosting?.purchase_presentation ?? '')
    setPurchaseCost(nextCosting ? String(nextCosting.purchase_cost) : '')
    setUnits(nextCosting ? String(nextCosting.units_per_purchase) : '1')
    setPackaging(nextCosting ? String(nextCosting.packaging_cost) : '0')
    setMargin(nextCosting ? String(Number(nextCosting.desired_margin) * 100) : '40')
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid || !product) return
    setSaving(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('product_costing')
      .upsert({
        ice_cream_id: product.id,
        purchase_presentation: presentation.trim(),
        purchase_cost: Number(purchaseCost),
        units_per_purchase: Number(units),
        packaging_cost: Number(packaging),
        desired_margin: marginRatio,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'ice_cream_id' })
      .select('unit_cost, suggested_price')
      .single()

    if (error || !data) {
      setSaving(false)
      toast.error('No se pudo guardar el cálculo de costos. Revisa los datos e intenta otra vez.')
      return
    }

    const { error: priceError } = await supabase
      .from('ice_creams')
      .update({ price: Number(data.suggested_price) })
      .eq('id', product.id)

    setSaving(false)
    if (priceError) {
      toast.error('Se guardó el costo, pero no se pudo actualizar el precio del producto.')
      router.refresh()
      return
    }
    toast.success(`Costo guardado; precio actualizado a ${formatCurrency(Number(data.suggested_price))}.`)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-primary">Costos y márgenes</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">Calculadora de precios</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">El costo unitario y el precio sugerido siguen la fórmula guardada en la base de datos.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.72fr)]">
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><Calculator aria-hidden="true" /></span>
              <div><CardTitle>Base del cálculo</CardTitle><CardDescription>Actualiza el costo de compra y el margen deseado.</CardDescription></div>
            </div>
          </CardHeader>
          <CardContent>
            {products.length ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FieldGroup className="gap-3">
                  <Field>
                    <FieldLabel htmlFor="cost-product">Producto</FieldLabel>
                    <select id="cost-product" value={productId} onChange={(event) => handleProductChange(event.currentTarget.value)} className="h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                      {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="cost-presentation">Presentación de compra</FieldLabel>
                    <Input id="cost-presentation" value={presentation} onChange={(event) => setPresentation(event.currentTarget.value)} maxLength={120} placeholder="Balde de 5 litros" required />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="cost-purchase">Costo de compra (S/)</FieldLabel>
                      <Input id="cost-purchase" type="number" min="0" step="0.01" value={purchaseCost} onChange={(event) => setPurchaseCost(event.currentTarget.value)} required />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="cost-units">Unidades que rinde</FieldLabel>
                      <Input id="cost-units" type="number" min="0.01" step="0.01" value={units} onChange={(event) => setUnits(event.currentTarget.value)} required />
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="cost-packaging">Empaque por unidad (S/)</FieldLabel>
                      <Input id="cost-packaging" type="number" min="0" step="0.01" value={packaging} onChange={(event) => setPackaging(event.currentTarget.value)} required />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="cost-margin">Margen objetivo (%)</FieldLabel>
                      <Input id="cost-margin" type="number" min="0" max="94.99" step="0.01" value={margin} onChange={(event) => setMargin(event.currentTarget.value)} required />
                      <FieldDescription>Debe ser menor a 95%.</FieldDescription>
                    </Field>
                  </div>
                </FieldGroup>
                <Button type="submit" disabled={!valid} className="h-11 rounded-full">{saving ? 'Guardando…' : 'Guardar costo y actualizar precio'}</Button>
              </form>
            ) : (
              <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">Agrega un producto para comenzar a calcular.</p>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="border-0 bg-primary text-primary-foreground shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CircleDollarSign aria-hidden="true" />Precio recomendado</CardTitle>
              <CardDescription className="text-primary-foreground/75">{product?.name ?? 'Selecciona un producto'}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="font-mono text-4xl font-semibold tabular-nums">{formatCurrency(Number.isFinite(suggestedPrice) ? suggestedPrice : 0)}</p>
              <div className="flex flex-col gap-2 rounded-xl bg-primary-foreground/10 p-4 text-sm">
                <div className="flex justify-between gap-3"><span className="text-primary-foreground/75">Costo unitario</span><span className="font-mono tabular-nums">{formatCurrency(Number.isFinite(cost) ? cost : 0)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-primary-foreground/75">Margen objetivo</span><span className="font-mono tabular-nums">{Number.isFinite(marginRatio) ? `${(marginRatio * 100).toFixed(1)}%` : '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-primary-foreground/75">Precio actual</span><span className="font-mono tabular-nums">{formatCurrency(Number(product?.price ?? 0))}</span></div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle className="text-base">Fórmula aplicada</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
              <p>Costo unitario = (costo de compra ÷ unidades por presentación) + empaque por unidad.</p>
              <p>Precio sugerido = costo unitario ÷ (1 − margen objetivo).</p>
              <p className="text-xs">La base de datos calcula ambos valores; el panel los muestra y aplica el precio sugerido al catálogo.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
