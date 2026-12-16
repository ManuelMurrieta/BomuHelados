'use client'

import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Button } from '@/components/ui/button'
import type { PaymentMethod } from '@/lib/pos-types'

type PaymentPanelProps = {
  method: PaymentMethod
  totalCents: number
  disabled: boolean
  cashTenderValue: string
  cashTenderCents: number | null
  onCashTenderChange: (value: string) => void
  onCashPreset: (cents: number) => void
  mixedCashValue: string
  mixedVirtualValue: string
  mixedCashCents: number | null
  mixedVirtualCents: number | null
  onMixedCashChange: (value: string) => void
  onMixedVirtualChange: (value: string) => void
  onMethodChange: (method: PaymentMethod) => void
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

export function PaymentPanel({
  method,
  totalCents,
  disabled,
  cashTenderValue,
  cashTenderCents,
  onCashTenderChange,
  onCashPreset,
  mixedCashValue,
  mixedVirtualValue,
  mixedCashCents,
  mixedVirtualCents,
  onMixedCashChange,
  onMixedVirtualChange,
  onMethodChange,
}: PaymentPanelProps) {
  const cashInvalid = cashTenderCents === null || cashTenderCents < totalCents
  const mixedInvalid =
    mixedCashCents === null ||
    mixedVirtualCents === null ||
    mixedCashCents <= 0 ||
    mixedVirtualCents <= 0 ||
    mixedCashCents + mixedVirtualCents !== totalCents
  const mixedDifference =
    mixedCashCents === null || mixedVirtualCents === null
      ? null
      : totalCents - mixedCashCents - mixedVirtualCents

  return (
    <section aria-labelledby="payment-title">
      <h2 id="payment-title" className="mb-3 text-lg font-semibold text-foreground">Forma de pago</h2>
      <div className="flex flex-col gap-5">
        <FieldSet className="gap-3">
          <FieldLegend variant="label" className="sr-only">Selecciona una forma de pago</FieldLegend>
          <ToggleGroup
            value={[method]}
            onValueChange={(value) => {
              const selected = value[0]
              if (selected === 'efectivo' || selected === 'virtual' || selected === 'mixto') {
                onMethodChange(selected)
              }
            }}
            variant="outline"
            size="lg"
            disabled={disabled}
            aria-label="Forma de pago"
            className="grid w-full grid-cols-3"
          >
            <ToggleGroupItem value="efectivo" className="min-h-12 min-w-0 flex-col gap-0.5 whitespace-normal rounded-2xl px-2 text-center">
              <span>Efectivo</span>
              <span className="text-xs font-normal text-muted-foreground">Con vuelto</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="virtual" className="min-h-12 min-w-0 flex-col gap-0.5 whitespace-normal rounded-2xl px-2 text-center">
              <span>Virtual</span>
              <span className="text-xs font-normal text-muted-foreground">Yape / Plin</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="mixto" className="min-h-12 min-w-0 flex-col gap-0.5 whitespace-normal rounded-2xl px-2 text-center">
              <span>Mixto</span>
              <span className="text-xs font-normal text-muted-foreground">Dos medios</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </FieldSet>

        {method === 'efectivo' && (
          <div className="flex flex-col gap-4">
            <FieldGroup className="gap-2">
              <Field data-invalid={cashInvalid}>
                <FieldLabel htmlFor="cash-tender">Paga con (S/)</FieldLabel>
                <Input
                  id="cash-tender"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={cashTenderValue}
                  onChange={(event) => onCashTenderChange(event.currentTarget.value)}
                  disabled={disabled}
                  aria-invalid={cashInvalid}
                  className="h-12 rounded-xl bg-card px-3 font-mono text-lg tabular-nums"
                />
                <FieldDescription>El vuelto se calcula automáticamente.</FieldDescription>
                {cashInvalid && (
                  <FieldError>
                    {cashTenderCents === null
                      ? 'Ingresa un monto válido.'
                      : `Falta ${formatCurrency(totalCents - cashTenderCents)} para completar el pago.`}
                  </FieldError>
                )}
              </Field>
            </FieldGroup>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-foreground">Atajos de efectivo</p>
              <div role="group" aria-label="Montos frecuentes de efectivo" className="flex flex-wrap gap-2">
                {[500, 1000, 2000, 5000].map((amount) => (
                  <Button
                    key={amount}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    className="h-11 flex-1 rounded-full px-3"
                    onClick={() => onCashPreset(amount)}
                  >
                    S/ {amount / 100}
                  </Button>
                ))}
              </div>
            </div>
            <p role="status" aria-live="polite" className="rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
              {cashTenderCents === null
                ? 'Escribe cuánto recibes para calcular el vuelto.'
                : cashTenderCents > totalCents
                  ? `Vuelto: ${formatCurrency(cashTenderCents - totalCents)}`
                  : cashTenderCents === totalCents
                    ? 'Pago exacto.'
                    : `Falta ${formatCurrency(totalCents - cashTenderCents)} para completar el pago.`}
            </p>
          </div>
        )}

        {method === 'virtual' && (
          <p role="status" className="rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
            Cobra {formatCurrency(totalCents)} por Yape o Plin.
          </p>
        )}

        {method === 'mixto' && (
          <div className="flex flex-col gap-3">
            <FieldGroup className="gap-3">
              <Field data-invalid={mixedCashCents === null || mixedCashCents <= 0}>
                <FieldLabel htmlFor="mixed-cash">Efectivo (S/)</FieldLabel>
                <Input
                  id="mixed-cash"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={mixedCashValue}
                  onChange={(event) => onMixedCashChange(event.currentTarget.value)}
                  disabled={disabled}
                  aria-invalid={mixedCashCents === null || mixedCashCents <= 0}
                  className="h-12 rounded-xl bg-card px-3 font-mono text-lg tabular-nums"
                />
              </Field>
              <Field data-invalid={mixedVirtualCents === null || mixedVirtualCents <= 0}>
                <FieldLabel htmlFor="mixed-virtual">Virtual — Yape / Plin (S/)</FieldLabel>
                <Input
                  id="mixed-virtual"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={mixedVirtualValue}
                  onChange={(event) => onMixedVirtualChange(event.currentTarget.value)}
                  disabled={disabled}
                  aria-invalid={mixedVirtualCents === null || mixedVirtualCents <= 0}
                  className="h-12 rounded-xl bg-card px-3 font-mono text-lg tabular-nums"
                />
              </Field>
            </FieldGroup>
            <p role="status" aria-live="polite" className="rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
              {mixedInvalid
                ? mixedDifference === null
                  ? 'Ingresa ambos montos para completar el pago.'
                  : mixedDifference > 0
                    ? `Falta repartir ${formatCurrency(mixedDifference)}.`
                    : mixedDifference < 0
                      ? `El reparto excede el total por ${formatCurrency(Math.abs(mixedDifference))}.`
                      : 'El pago mixto debe tener un monto mayor a cero en cada medio.'
                : `Total cubierto: ${formatCurrency(totalCents)}.`}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
