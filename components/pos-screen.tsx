'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { IceCreamCone, LogOut, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PaymentPanel } from '@/components/payment-panel'
import { SaleLineCard } from '@/components/sale-line-card'
import type { CartLine, IceCreamProduct, PaymentMethod } from '@/lib/pos-types'
import { createClient } from '@/lib/supabase/client'

type POSScreenProps = {
  products: IceCreamProduct[]
  cashierEmail: string
}

function toCents(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100)
}

function formatCurrency(cents: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

function formatInput(cents: number) {
  return (cents / 100).toFixed(2)
}

function parseMoney(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!normalized || !/^\d*(?:\.\d{0,2})?$/.test(normalized) || normalized === '.') {
    return null
  }

  const amount = Number(normalized)
  if (!Number.isFinite(amount) || amount < 0) return null
  return Math.round((amount + Number.EPSILON) * 100)
}

export function POSScreen({ products, cashierEmail }: POSScreenProps) {
  const router = useRouter()
  const [lines, setLines] = useState<CartLine[]>([
    { id: 'first-line', productId: '', quantity: 1 },
  ])
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo')
  const [cashTenderMode, setCashTenderMode] = useState<'exact' | 'preset' | 'manual'>('exact')
  const [cashPresetCents, setCashPresetCents] = useState(0)
  const [cashManualValue, setCashManualValue] = useState('')
  const [mixedAnchor, setMixedAnchor] = useState<'cash' | 'virtual' | null>(null)
  const [mixedAnchorValue, setMixedAnchorValue] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const idempotencyKey = useRef<string | null>(null)

  const productsById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  )
  const totalCents = useMemo(
    () => lines.reduce((sum, line) => {
      const product = productsById.get(line.productId)
      return product ? sum + toCents(product.price) * line.quantity : sum
    }, 0),
    [lines, productsById],
  )
  const cashTenderValue =
    cashTenderMode === 'exact'
      ? formatInput(totalCents)
      : cashTenderMode === 'preset'
        ? formatInput(cashPresetCents)
        : cashManualValue
  const cashTenderCents = parseMoney(cashTenderValue)

  const mixedDefaultCash = Math.floor(totalCents / 2)
  const mixedDefaultVirtual = totalCents - mixedDefaultCash
  const mixedCashCents =
    mixedAnchor === 'cash'
      ? parseMoney(mixedAnchorValue)
      : mixedAnchor === 'virtual'
        ? (() => {
            const virtual = parseMoney(mixedAnchorValue)
            return virtual === null ? null : Math.max(0, totalCents - virtual)
          })()
        : mixedDefaultCash
  const mixedVirtualCents =
    mixedAnchor === 'virtual'
      ? parseMoney(mixedAnchorValue)
      : mixedAnchor === 'cash'
        ? (() => {
            const cash = parseMoney(mixedAnchorValue)
            return cash === null ? null : Math.max(0, totalCents - cash)
          })()
        : mixedDefaultVirtual
  const mixedCashValue =
    mixedAnchor === 'cash'
      ? mixedAnchorValue
      : mixedCashCents === null
        ? '0.00'
        : formatInput(mixedCashCents)
  const mixedVirtualValue =
    mixedAnchor === 'virtual'
      ? mixedAnchorValue
      : mixedVirtualCents === null
        ? '0.00'
        : formatInput(mixedVirtualCents)

  const hasCompleteProducts =
    lines.length > 0 && lines.length <= 20 && lines.every((line) => productsById.has(line.productId))
  const mixedPaymentValid =
    mixedCashCents !== null &&
    mixedVirtualCents !== null &&
    mixedCashCents > 0 &&
    mixedVirtualCents > 0 &&
    mixedCashCents + mixedVirtualCents === totalCents
  const paymentValid =
    paymentMethod === 'efectivo'
      ? cashTenderCents !== null && cashTenderCents >= totalCents
      : paymentMethod === 'virtual'
        ? true
        : mixedPaymentValid
  const canRegister = hasCompleteProducts && paymentValid && !isSubmitting

  function invalidateIdempotencyKey() {
    idempotencyKey.current = null
  }

  function handleProductChange(lineIndex: number, productId: string) {
    if (isSubmitting) return
    invalidateIdempotencyKey()

    const currentLine = lines[lineIndex]
    if (!currentLine) return

    if (productId) {
      const duplicateIndex = lines.findIndex(
        (line, index) => index !== lineIndex && line.productId === productId,
      )
      if (duplicateIndex !== -1) {
        const mergedQuantity = lines[duplicateIndex].quantity + currentLine.quantity
        if (mergedQuantity > 9999) {
          toast.error('La cantidad máxima por producto es 9,999.')
          return
        }
        const remainingLines = lines.filter((_, index) => index !== lineIndex)
        const adjustedDuplicateIndex = duplicateIndex > lineIndex ? duplicateIndex - 1 : duplicateIndex
        remainingLines[adjustedDuplicateIndex] = {
          ...remainingLines[adjustedDuplicateIndex],
          quantity: mergedQuantity,
        }
        setLines(remainingLines)
        toast.message('Producto ya agregado', {
          description: 'Sumé la cantidad en la línea existente.',
          duration: 2200,
        })
        return
      }
    }

    setLines(lines.map((line, index) =>
      index === lineIndex ? { ...line, productId } : line,
    ))
  }

  function handleQuantityChange(lineIndex: number, quantity: number) {
    if (isSubmitting) return
    invalidateIdempotencyKey()
    setLines(lines.map((line, index) =>
      index === lineIndex ? { ...line, quantity: Math.max(1, Math.min(9999, quantity)) } : line,
    ))
  }

  function handleAddLine() {
    if (isSubmitting || lines.length >= 20) return
    invalidateIdempotencyKey()
    setLines([...lines, { id: window.crypto.randomUUID(), productId: '', quantity: 1 }])
  }

  function handleRemoveLine(lineIndex: number) {
    if (isSubmitting || lines.length <= 1) return
    invalidateIdempotencyKey()
    setLines(lines.filter((_, index) => index !== lineIndex))
  }

  function handleMethodChange(method: PaymentMethod) {
    invalidateIdempotencyKey()
    setPaymentMethod(method)
    if (method === 'efectivo') setCashTenderMode('exact')
    if (method === 'mixto') {
      setMixedAnchor(null)
      setMixedAnchorValue('')
    }
  }

  function handleCashTenderChange(value: string) {
    invalidateIdempotencyKey()
    setCashTenderMode('manual')
    setCashManualValue(value)
  }

  function handleCashPreset(cents: number) {
    invalidateIdempotencyKey()
    setCashTenderMode('preset')
    setCashPresetCents(cents)
  }

  function handleMixedCashChange(value: string) {
    invalidateIdempotencyKey()
    setMixedAnchor('cash')
    setMixedAnchorValue(value)
  }

  function handleMixedVirtualChange(value: string) {
    invalidateIdempotencyKey()
    setMixedAnchor('virtual')
    setMixedAnchorValue(value)
  }

  async function handleRegister() {
    if (!canRegister) return
    setIsSubmitting(true)

    const orderKey = idempotencyKey.current ?? window.crypto.randomUUID()
    idempotencyKey.current = orderKey
    const cashAmount =
      paymentMethod === 'efectivo'
        ? totalCents
        : paymentMethod === 'virtual'
          ? 0
          : mixedCashCents ?? 0
    const virtualAmount =
      paymentMethod === 'efectivo'
        ? 0
        : paymentMethod === 'virtual'
          ? totalCents
          : mixedVirtualCents ?? 0
    const lineCount = lines.length
    const submittedTotal = totalCents
    const supabase = createClient()
    const { data, error } = await supabase.rpc('create_sale_order', {
      p_lines: lines.map((line) => ({
        ice_cream_id: line.productId,
        quantity: line.quantity,
      })),
      p_payment_method: paymentMethod,
      p_cash_amount: cashAmount / 100,
      p_virtual_amount: virtualAmount / 100,
      p_idempotency_key: orderKey,
    })

    if (error || !data) {
      const errorText = error?.message.toLowerCase() ?? ''
      if (errorText.includes('product_unavailable') || errorText.includes('payment_total_mismatch')) {
        toast.error('El catálogo o el precio cambió. Actualiza la pantalla y vuelve a registrar.')
      } else if (errorText.includes('not_authorized')) {
        toast.error('Tu usuario no tiene permiso para registrar ventas.')
      } else {
        toast.error('No se pudo registrar la venta. Revisa la conexión e intenta de nuevo.')
      }
      setIsSubmitting(false)
      return
    }

    const orderId = String(data)
    idempotencyKey.current = null
    setLines([{ id: 'first-line', productId: '', quantity: 1 }])
    setPaymentMethod('efectivo')
    setCashTenderMode('exact')
    setCashPresetCents(0)
    setCashManualValue('')
    setMixedAnchor(null)
    setMixedAnchorValue('')
    setIsSubmitting(false)

    let toastId: string | number
    toastId = toast.success('Venta registrada', {
      description: `${lineCount} ${lineCount === 1 ? 'producto' : 'productos'} · ${formatCurrency(submittedTotal)}`,
      duration: 5000,
      action: {
        label: 'Deshacer',
        onClick: async () => {
          toast.dismiss(toastId)
          const { data: undone, error: undoError } = await supabase.rpc('undo_sale_order', {
            p_order_id: orderId,
          })
          if (undoError || undone !== true) {
            toast.error('Ya pasó el plazo de 5 segundos para deshacer esta venta.')
            return
          }
          toast.success('Venta deshecha')
        },
      },
    })
  }

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.refresh()
  }

  return (
    <main className="min-h-dvh bg-background pb-4">
      <header className="border-b border-border/80 bg-card/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <IceCreamCone aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-[0.14em] text-foreground">BOMU HELADOS</p>
              <p className="text-sm text-muted-foreground">Punto de venta</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:inline">{cashierEmail}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 rounded-full"
              onClick={handleSignOut}
              aria-label="Cerrar sesión"
            >
              <LogOut aria-hidden="true" data-icon="inline-start" />
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-8 lg:py-8">
        <section aria-labelledby="sale-heading" className="flex min-w-0 flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-primary">Nueva venta</p>
              <h1 id="sale-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">
                Agrega helados
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Hasta 20 productos por venta.</p>
            </div>
            <span className="hidden rounded-full bg-secondary px-3 py-1.5 font-mono text-sm tabular-nums text-secondary-foreground sm:inline-flex">
              {lines.length}/20
            </span>
          </div>

          <div className="flex flex-col gap-3" aria-label="Productos de la venta">
            {lines.map((line, index) => (
              <SaleLineCard
                key={line.id}
                index={index}
                line={line}
                products={products}
                canRemove={lines.length > 1}
                disabled={isSubmitting}
                onProductChange={(productId) => handleProductChange(index, productId)}
                onQuantityChange={(quantity) => handleQuantityChange(index, quantity)}
                onRemove={() => handleRemoveLine(index)}
              />
            ))}
          </div>

          {products.length === 0 && (
            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle>No hay helados activos</CardTitle>
                <CardDescription>Un administrador debe habilitar productos en el catálogo para registrar ventas.</CardDescription>
              </CardHeader>
            </Card>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting || lines.length >= 20 || products.length === 0}
            className="h-12 w-full rounded-full sm:w-fit sm:px-6"
            onClick={handleAddLine}
          >
            <Plus aria-hidden="true" data-icon="inline-start" />
            Agregar producto
          </Button>
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Pago</CardTitle>
              <CardDescription>Elige el medio y confirma el monto.</CardDescription>
            </CardHeader>
            <CardContent>
              <PaymentPanel
                method={paymentMethod}
                totalCents={totalCents}
                disabled={isSubmitting}
                cashTenderValue={cashTenderValue}
                cashTenderCents={cashTenderCents}
                onCashTenderChange={handleCashTenderChange}
                onCashPreset={handleCashPreset}
                mixedCashValue={mixedCashValue}
                mixedVirtualValue={mixedVirtualValue}
                mixedCashCents={mixedCashCents}
                mixedVirtualCents={mixedVirtualCents}
                onMixedCashChange={handleMixedCashChange}
                onMixedVirtualChange={handleMixedVirtualChange}
                onMethodChange={handleMethodChange}
              />
            </CardContent>
          </Card>
        </aside>
      </div>

      <footer className="sticky bottom-0 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between sm:block">
            <p className="text-sm text-muted-foreground">Total de la venta</p>
            <p aria-live="polite" aria-atomic="true" className="font-mono text-2xl font-semibold tabular-nums text-foreground sm:mt-1">
              {formatCurrency(totalCents)}
            </p>
          </div>
          <Button
            type="button"
            onClick={handleRegister}
            disabled={!canRegister}
            className="h-14 w-full rounded-full text-base sm:max-w-sm"
          >
            {isSubmitting
              ? 'Registrando…'
              : !hasCompleteProducts
                ? 'Selecciona un helado'
                : !paymentValid
                  ? 'Completa el pago'
                  : `Registrar venta · ${formatCurrency(totalCents)}`}
          </Button>
        </div>
      </footer>
    </main>
  )
}
