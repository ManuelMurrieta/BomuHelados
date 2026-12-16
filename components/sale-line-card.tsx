'use client'

import { Minus, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel, FieldSet, FieldLegend } from '@/components/ui/field'
import type { CartLine, IceCreamProduct } from '@/lib/pos-types'

type SaleLineCardProps = {
  index: number
  line: CartLine
  products: IceCreamProduct[]
  canRemove: boolean
  disabled: boolean
  onProductChange: (productId: string) => void
  onQuantityChange: (quantity: number) => void
  onRemove: () => void
}

function formatCurrency(cents: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

function toCents(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100)
}

export function SaleLineCard({
  index,
  line,
  products,
  canRemove,
  disabled,
  onProductChange,
  onQuantityChange,
  onRemove,
}: SaleLineCardProps) {
  const product = products.find((item) => item.id === line.productId)
  const subtotal = product ? toCents(product.price) * line.quantity : 0
  const productLabelId = `product-${line.id}`
  const quantityGroupId = `quantity-${line.id}`

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="text-base">Producto {index + 1}</CardTitle>
          <CardDescription className="mt-1">
            {product ? `${formatCurrency(toCents(product.price))} por unidad` : 'Elige un helado del catálogo'}
          </CardDescription>
        </div>
        {canRemove && (
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 rounded-full"
              aria-label={`Quitar producto ${index + 1}`}
              disabled={disabled}
              onClick={onRemove}
            >
              <Trash2 aria-hidden="true" data-icon="inline-start" />
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent>
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor={productLabelId}>Helado</FieldLabel>
            <select
              id={productLabelId}
              value={line.productId}
              onChange={(event) => onProductChange(event.currentTarget.value)}
              disabled={disabled || products.length === 0}
              required
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Selecciona un helado</option>
              {products.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {formatCurrency(toCents(item.price))}
                </option>
              ))}
            </select>
          </Field>

          <FieldSet className="flex flex-row items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <FieldLegend variant="label">Cantidad</FieldLegend>
              <div id={quantityGroupId} role="group" aria-label={`Cantidad del producto ${index + 1}`} className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full"
                  aria-label={`Reducir cantidad del producto ${index + 1}`}
                  disabled={disabled || line.quantity <= 1}
                  onClick={() => onQuantityChange(Math.max(1, line.quantity - 1))}
                >
                  <Minus aria-hidden="true" data-icon="inline-start" />
                </Button>
                <output aria-live="polite" aria-atomic="true" htmlFor={quantityGroupId} className="min-w-10 text-center font-mono text-lg tabular-nums text-foreground">
                  {line.quantity}
                </output>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full"
                  aria-label={`Aumentar cantidad del producto ${index + 1}`}
                  disabled={disabled || line.quantity >= 9999}
                  onClick={() => onQuantityChange(Math.min(9999, line.quantity + 1))}
                >
                  <Plus aria-hidden="true" data-icon="inline-start" />
                </Button>
              </div>
            </div>
            <div className="pb-1 text-right">
              <p className="text-sm text-muted-foreground">Subtotal</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {formatCurrency(subtotal)}
              </p>
            </div>
          </FieldSet>
        </FieldGroup>
      </CardContent>
      <CardFooter className="sr-only">Línea {index + 1} de la venta</CardFooter>
    </Card>
  )
}
