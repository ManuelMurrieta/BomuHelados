'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, ReceiptText } from 'lucide-react'
import { recordAdminPurchase } from '@/app/admin-actions'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { AdminProduct, AdminPurchase } from '@/lib/admin-types'
import { peruDateString } from '@/lib/admin-dates'

type AdminPurchasesProps = {
  products: AdminProduct[]
  purchases: AdminPurchase[]
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)
}

export function AdminPurchases({ products, purchases }: AdminPurchasesProps) {
  const router = useRouter()
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const [supplier, setSupplier] = useState('')
  const [presentation, setPresentation] = useState('')
  const [packages, setPackages] = useState('1')
  const [costPerPackage, setCostPerPackage] = useState('')
  const [unitsPerPackage, setUnitsPerPackage] = useState('1')
  const [packagingCost, setPackagingCost] = useState('0')
  const [purchasedAt, setPurchasedAt] = useState(() => peruDateString(new Date()))
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const selectedProduct = products.find((product) => product.id === productId)
  const totalCost = Number(packages) * Number(costPerPackage)
  const canSave = Boolean(
    selectedProduct &&
    presentation.trim() &&
    Number(packages) > 0 &&
    Number(costPerPackage) >= 0 &&
    Number(unitsPerPackage) > 0 &&
    Number(packagingCost) >= 0 &&
    !saving,
  )

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave || !selectedProduct) return
    setSaving(true)
    const result = await recordAdminPurchase({
      purchasedAt,
      supplier,
      productId: selectedProduct.id,
      presentation,
      packages: Number(packages),
      costPerPackage: Number(costPerPackage),
      unitsPerPackage: Number(unitsPerPackage),
      packagingCostPerUnit: Number(packagingCost),
      notes,
    })
    setSaving(false)
    if (!result.success) {
      toast.error(
        result.reason === 'unauthorized'
          ? 'La sesión no tiene permiso para registrar compras.'
          : 'detail' in result && result.detail
            ? result.detail
            : 'No se pudo guardar la compra. Verifica los datos e intenta de nuevo.',
      )
      return
    }
    toast.success('Compra guardada en el historial')
    setSupplier('')
    setPresentation('')
    setPackages('1')
    setCostPerPackage('')
    setUnitsPerPackage('1')
    setPackagingCost('0')
    setNotes('')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-primary">Abastecimiento</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">Compras</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Registra cada compra para conservar costos, proveedor y presentación.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(20rem,0.8fr)_minmax(0,1.2fr)]">
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle>Nueva compra</CardTitle>
            <CardDescription>El total se calcula con el número de paquetes y su costo.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel htmlFor="purchase-product">Producto</FieldLabel>
                  <select id="purchase-product" value={productId} onChange={(event) => setProductId(event.currentTarget.value)} className="h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    {products.map((product) => <option key={product.id} value={product.id}>{product.name}{product.active ? '' : ' · inactivo'}</option>)}
                  </select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="purchase-supplier">Proveedor</FieldLabel>
                  <Input id="purchase-supplier" value={supplier} onChange={(event) => setSupplier(event.currentTarget.value)} maxLength={120} placeholder="Nombre del proveedor" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="purchase-date">Fecha de compra</FieldLabel>
                  <Input id="purchase-date" type="date" value={purchasedAt} onChange={(event) => setPurchasedAt(event.currentTarget.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="purchase-presentation">Presentación de compra</FieldLabel>
                  <Input id="purchase-presentation" value={presentation} onChange={(event) => setPresentation(event.currentTarget.value)} maxLength={120} placeholder="Caja, balde, bolsa…" required />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="purchase-packages">Paquetes</FieldLabel>
                    <Input id="purchase-packages" type="number" min="0.01" step="0.01" value={packages} onChange={(event) => setPackages(event.currentTarget.value)} required />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="purchase-cost">Costo por paquete (S/)</FieldLabel>
                    <Input id="purchase-cost" type="number" min="0" step="0.01" value={costPerPackage} onChange={(event) => setCostPerPackage(event.currentTarget.value)} required />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="purchase-units">Unidades por paquete</FieldLabel>
                    <Input id="purchase-units" type="number" min="0.01" step="0.01" value={unitsPerPackage} onChange={(event) => setUnitsPerPackage(event.currentTarget.value)} required />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="purchase-packaging">Empaque por unidad (S/)</FieldLabel>
                    <Input id="purchase-packaging" type="number" min="0" step="0.01" value={packagingCost} onChange={(event) => setPackagingCost(event.currentTarget.value)} />
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="purchase-notes">Notas</FieldLabel>
                  <Input id="purchase-notes" value={notes} onChange={(event) => setNotes(event.currentTarget.value)} maxLength={500} placeholder="Opcional" />
                  <FieldDescription>Incluye detalles útiles para revisar la compra después.</FieldDescription>
                </Field>
              </FieldGroup>
              <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
                <span>Total de compra</span><strong className="font-mono tabular-nums">{formatCurrency(Number.isFinite(totalCost) ? totalCost : 0)}</strong>
              </div>
              <Button type="submit" disabled={!canSave || products.length === 0} className="h-11 rounded-full">
                <Plus aria-hidden="true" data-icon="inline-start" />{saving ? 'Guardando…' : 'Guardar compra'}
              </Button>
              {products.length === 0 && <p className="text-sm text-muted-foreground">Primero agrega un producto en la sección Productos.</p>}
            </form>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div><CardTitle>Historial de compras</CardTitle><CardDescription>Registros recientes, más nuevos primero.</CardDescription></div>
              <ReceiptText className="size-5 text-primary" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            {purchases.length ? (
              <div className="max-h-[44rem] overflow-auto">
                <table className="w-full min-w-[42rem] text-left text-sm">
                  <thead className="sticky top-0 bg-card text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="pb-3 pr-3 font-medium">Fecha</th><th className="pb-3 pr-3 font-medium">Producto / proveedor</th><th className="pb-3 pr-3 font-medium">Presentación</th><th className="pb-3 pr-3 text-right font-medium">Cantidad</th><th className="pb-3 text-right font-medium">Total</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {purchases.map((purchase) => (
                      <tr key={purchase.id}>
                        <td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">{new Date(`${purchase.purchased_at}T12:00:00`).toLocaleDateString('es-PE')}</td>
                        <td className="py-3 pr-3"><p className="font-medium text-foreground">{purchase.product_name}</p><p className="text-xs text-muted-foreground">{purchase.supplier || 'Sin proveedor'}</p></td>
                        <td className="py-3 pr-3 text-muted-foreground">{purchase.presentation}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{Number(purchase.packages)} × {Number(purchase.units_per_package)}</td>
                        <td className="whitespace-nowrap py-3 text-right font-mono tabular-nums">{formatCurrency(Number(purchase.total_cost))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm leading-relaxed text-muted-foreground">Aún no hay compras registradas.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
