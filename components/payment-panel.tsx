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
  cashTenderMode: 'exact' | 'preset' | 'manual'
  cashTenderValue: string
  cashTenderCents: number | null
  onCashExact: () => void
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

export function PaymentPanel({
  method,
  totalCents,
  disabled,
  cashTenderMode,
  cashTenderValue,
  cashTenderCents,
  onCashExact,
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
      <h2 id="payment-title" className="mb-3 text-base font-semibold text-foreground">
        Medio de pago
      </h2>
      <div className="flex flex-col gap-5">
        <FieldSet className="gap-3">
          <FieldLegend variant="label" className="sr-only">
            Selecciona una forma de pago
          </FieldLegend>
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
            className="grid w-full grid-cols-3 gap-1.5"
          >
            <ToggleGroupItem
              value="efectivo"
              className="min-h-12 min-w-0 flex-col gap-0.5 rounded-2xl px-2 text-center transition-colors data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
            >
              <span className="text-sm font-semibold">Efectivo</span>
            </ToggleGroupItem>
            <ToggleGroupItem
              value="virtual"
              className="min-h-12 min-w-0 flex-col gap-0.5 rounded-2xl px-2 text-center transition-colors data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
            >
              <span className="text-sm font-semibold">Virtual</span>
              <span className="text-[11px] font-normal opacity-80">Yape/Plin</span>
            </ToggleGroupItem>
            <ToggleGroupItem
              value="mixto"
              className="min-h-12 min-w-0 flex-col gap-0.5 rounded-2xl px-2 text-center transition-colors data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
            >
              <span className="text-sm font-semibold">Mixto</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </FieldSet>

        {method === 'efectivo' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-foreground">Calcular vuelto</p>
              <div
                role="group"
                aria-label="Montos frecuentes de efectivo"
                className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3"
              >
                <Button
                  type="button"
                  variant={cashTenderMode === 'exact' ? 'default' : 'outline'}
                  disabled={disabled}
                  className="min-h-11 rounded-full px-3 text-sm font-medium tabular-nums"
                  onClick={onCashExact}
                >
                  Exacto
                </Button>
                {[500, 1000, 2000, 5000].map((amount) => {
                  const isActive = cashTenderMode === 'preset' && cashTenderCents === amount
                  return (
                    <Button
                      key={amount}
                      type="button"
                      variant={isActive ? 'default' : 'outline'}
                      disabled={disabled}
                      className="min-h-11 rounded-full px-3 text-sm font-medium tabular-nums"
                      onClick={() => onCashPreset(amount)}
                    >
                      S/ {amount / 100}
                    </Button>
                  )
                })}
              </div>
            </div>

            <FieldGroup className="gap-2">
              <Field data-invalid={cashInvalid}>
                <FieldLabel htmlFor="cash-tender">Paga con S/</FieldLabel>
                <Input
                  id="cash-tender"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  value={cashTenderValue}
                  onChange={(event) => onCashTenderChange(event.currentTarget.value)}
                  disabled={disabled}
                  aria-invalid={cashInvalid}
                  className="h-12 rounded-xl bg-card px-3 font-mono text-lg tabular-nums"
                />
                <FieldDescription>Opcional: ingresa el billete para ver el vuelto al instante.</FieldDescription>
                {cashInvalid && (
                  <FieldError>
                    {cashTenderCents === null
                      ? 'Ingresa un monto válido.'
                      : `Falta: ${formatCurrency(totalCents - cashTenderCents)}`}
                  </FieldError>
                )}
              </Field>
            </FieldGroup>

            <div
              role="status"
              aria-live="polite"
              className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold tabular-nums ${
                cashInvalid
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {cashTenderCents === null ? (
                <span className="font-normal">Escribe cuánto recibes para calcular el vuelto.</span>
              ) : cashTenderCents > totalCents ? (
                <>
                  <span>Vuelto</span>
                  <span className="font-mono text-lg">{formatCurrency(cashTenderCents - totalCents)}</span>
                </>
              ) : cashTenderCents === totalCents ? (
                <>
                  <span>Vuelto</span>
                  <span className="font-mono text-lg">{formatCurrency(0)} · Exacto</span>
                </>
              ) : (
                <>
                  <span>Falta</span>
                  <span className="font-mono text-lg">{formatCurrency(totalCents - cashTenderCents)}</span>
                </>
              )}
            </div>
          </div>
        )}

        {method === 'virtual' && (
          <p role="status" className="rounded-xl bg-secondary px-4 py-3 text-sm tabular-nums text-secondary-foreground">
            Cobra <strong className="font-mono">{formatCurrency(totalCents)}</strong> por Yape o Plin.
          </p>
        )}

        {method === 'mixto' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={mixedCashCents === null || mixedCashCents <= 0}>
                <FieldLabel htmlFor="mixed-cash">Efectivo S/</FieldLabel>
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
                <FieldLabel htmlFor="mixed-virtual">Virtual S/</FieldLabel>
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
            </div>
            <p
              role="status"
              aria-live="polite"
              className={`rounded-xl px-4 py-3 text-sm tabular-nums ${
                mixedInvalid
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {mixedInvalid
                ? mixedDifference === null
                  ? 'Ingresa ambos montos para cuadrar el total.'
                  : mixedDifference > 0
                    ? `Falta repartir ${formatCurrency(mixedDifference)}.`
                    : mixedDifference < 0
                      ? `El reparto excede el total por ${formatCurrency(Math.abs(mixedDifference))}.`
                      : 'Ambos medios deben ser mayores a S/ 0.00 en pago mixto.'
                : `Total cubierto: ${formatCurrency(totalCents)}.`}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
