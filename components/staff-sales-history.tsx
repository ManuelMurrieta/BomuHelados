'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  addDaysToDateString,
  calendarDate,
  daysInMonth,
  formatShortDateLabel,
  peruDateString,
  peruShortDateTime,
  peruTimeString,
  peruWeekRange,
} from '@/lib/admin-dates'
import type { PaymentMethod, StaffSale } from '@/lib/pos-types'

type HistoryPeriod = 'diario' | 'semanal' | 'mensual'

type StaffSalesHistoryProps = {
  sales: StaffSale[]
  isRefreshing: boolean
  loadWarning?: string
  onRefresh: () => void
}

type GroupedOrder = {
  key: string
  soldAt: string
  paymentMethod: PaymentMethod
  paymentProvider: string | null
  totalUnits: number
  totalAmount: number
  items: { productName: string; quantity: number; subtotal: number }[]
}

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function paymentMethodLabel(method: PaymentMethod) {
  if (method === 'virtual') return 'Virtual (Yape/Plin)'
  if (method === 'mixto') return 'Mixto'
  return 'Efectivo'
}

export function StaffSalesHistory({
  sales,
  isRefreshing,
  loadWarning,
  onRefresh,
}: StaffSalesHistoryProps) {
  const todayPeru = peruDateString(new Date())
  const [todayYear, todayMonth] = todayPeru.split('-').map(Number)

  const [period, setPeriod] = useState<HistoryPeriod>('diario')
  const [selectedDay, setSelectedDay] = useState(todayPeru)
  const [weekAnchor, setWeekAnchor] = useState(todayPeru)
  const [selectedMonth, setSelectedMonth] = useState(todayMonth)
  const [selectedYear, setSelectedYear] = useState(todayYear)

  const range = useMemo(() => {
    if (period === 'diario') {
      return {
        start: selectedDay,
        end: selectedDay,
        label:
          selectedDay === todayPeru
            ? `Hoy · ${formatShortDateLabel(selectedDay)}`
            : formatShortDateLabel(selectedDay),
      }
    }
    if (period === 'semanal') {
      const { start, end } = peruWeekRange(weekAnchor)
      return {
        start,
        end,
        label: `${formatShortDateLabel(start)} – ${formatShortDateLabel(end)}`,
      }
    }
    const lastDay = daysInMonth(selectedYear, selectedMonth)
    return {
      start: calendarDate(selectedYear, selectedMonth, 1),
      end: calendarDate(selectedYear, selectedMonth, lastDay),
      label: `${MONTHS[selectedMonth - 1]} ${selectedYear}`,
    }
  }, [period, selectedDay, weekAnchor, selectedMonth, selectedYear, todayPeru])

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const saleDay = peruDateString(new Date(sale.sold_at))
      return saleDay >= range.start && saleDay <= range.end
    })
  }, [sales, range.start, range.end])

  const groupedOrders = useMemo<GroupedOrder[]>(() => {
    const map = new Map<string, GroupedOrder>()

    for (const sale of filteredSales) {
      // Group lines sharing a sale_order_id, or direct-inserted batch lines from the exact same second
      const groupKey =
        sale.sale_order_id ?? `${sale.sold_at.slice(0, 19)}-${sale.payment_method}`
      const lineTotal = Number(sale.unit_price) * sale.quantity
      const existing = map.get(groupKey)

      if (existing) {
        existing.totalUnits += sale.quantity
        existing.totalAmount += lineTotal
        existing.items.push({
          productName: sale.product_name,
          quantity: sale.quantity,
          subtotal: lineTotal,
        })
      } else {
        map.set(groupKey, {
          key: groupKey,
          soldAt: sale.sold_at,
          paymentMethod: sale.payment_method,
          paymentProvider: sale.payment_provider,
          totalUnits: sale.quantity,
          totalAmount: lineTotal,
          items: [
            {
              productName: sale.product_name,
              quantity: sale.quantity,
              subtotal: lineTotal,
            },
          ],
        })
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.soldAt).getTime() - new Date(a.soldAt).getTime(),
    )
  }, [filteredSales])

  const summary = useMemo(() => {
    let totalRevenue = 0
    let totalUnits = 0
    let cashTotal = 0
    let virtualTotal = 0
    let mixedTotal = 0

    for (const sale of filteredSales) {
      const amount = Number(sale.unit_price) * sale.quantity
      totalRevenue += amount
      totalUnits += sale.quantity
      if (sale.payment_method === 'efectivo') cashTotal += amount
      else if (sale.payment_method === 'virtual') virtualTotal += amount
      else mixedTotal += amount
    }

    return {
      totalRevenue,
      totalUnits,
      orderCount: groupedOrders.length,
      lineCount: filteredSales.length,
      cashTotal,
      virtualTotal,
      mixedTotal,
    }
  }, [filteredSales, groupedOrders.length])

  const availableYears = useMemo(() => {
    const years = new Set<number>([todayYear])
    for (const sale of sales) {
      const year = Number(peruDateString(new Date(sale.sold_at)).slice(0, 4))
      if (Number.isFinite(year)) years.add(year)
    }
    return Array.from(years).sort((a, b) => b - a)
  }, [sales, todayYear])

  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-primary">Mis ventas registradas</p>
          <h1
            id="history-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance"
          >
            Historial de ventas
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Consulta tus cobros por día, semana o mes.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isRefreshing}
          onClick={onRefresh}
          className="min-h-11 shrink-0 whitespace-nowrap rounded-full px-4"
        >
          <RefreshCw
            aria-hidden="true"
            data-icon="inline-start"
            className={isRefreshing ? 'animate-spin' : undefined}
          />
          {isRefreshing ? 'Actualizando…' : 'Actualizar'}
        </Button>
      </div>

      {loadWarning && (
        <p
          role="status"
          className="rounded-xl border border-border bg-muted px-4 py-3 text-sm leading-relaxed text-foreground"
        >
          {loadWarning}
        </p>
      )}

      <Card className="border-0 shadow-sm">
        <CardContent className="flex flex-col gap-4 pt-5">
          <div
            role="tablist"
            aria-label="Periodo del historial"
            className="grid grid-cols-3 gap-1.5 rounded-2xl bg-secondary p-1.5"
          >
            {(
              [
                { id: 'diario', label: 'Diario' },
                { id: 'semanal', label: 'Semanal' },
                { id: 'mensual', label: 'Mensual' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={period === item.id}
                onClick={() => setPeriod(item.id)}
                className={`min-h-11 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                  period === item.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {period === 'diario' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full"
                  aria-label="Día anterior"
                  onClick={() => setSelectedDay(addDaysToDateString(selectedDay, -1))}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <input
                  type="date"
                  aria-label="Seleccionar fecha"
                  value={selectedDay}
                  onChange={(event) => {
                    if (event.currentTarget.value) setSelectedDay(event.currentTarget.value)
                  }}
                  className="h-11 rounded-xl border border-input bg-background px-3 text-sm tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full"
                  aria-label="Día siguiente"
                  disabled={selectedDay >= todayPeru}
                  onClick={() => setSelectedDay(addDaysToDateString(selectedDay, 1))}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
              {selectedDay !== todayPeru && (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 rounded-full px-4 text-sm"
                  onClick={() => setSelectedDay(todayPeru)}
                >
                  Ir a hoy
                </Button>
              )}
            </div>
          )}

          {period === 'semanal' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full"
                  aria-label="Semana anterior"
                  onClick={() => setWeekAnchor(addDaysToDateString(weekAnchor, -7))}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <span className="px-2 text-sm font-medium tabular-nums text-foreground">
                  {range.label}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 rounded-full"
                  aria-label="Semana siguiente"
                  disabled={range.end >= todayPeru}
                  onClick={() => setWeekAnchor(addDaysToDateString(weekAnchor, 7))}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
              {range.end < todayPeru && (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 rounded-full px-4 text-sm"
                  onClick={() => setWeekAnchor(todayPeru)}
                >
                  Esta semana
                </Button>
              )}
            </div>
          )}

          {period === 'mensual' && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Mes"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(Number(event.currentTarget.value))}
                className="h-11 min-w-36 flex-1 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-none"
              >
                {MONTHS.map((monthName, idx) => (
                  <option key={monthName} value={idx + 1}>
                    {monthName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Año"
                value={selectedYear}
                onChange={(event) => setSelectedYear(Number(event.currentTarget.value))}
                className="h-11 rounded-xl border border-input bg-background px-3 text-sm tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          )}

          <p className="text-xs text-muted-foreground tabular-nums">
            Mostrando del {range.start} al {range.end}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="flex flex-col gap-1.5 pt-4">
            <p className="text-xs text-muted-foreground">Total vendido</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
              {formatCurrency(summary.totalRevenue)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {summary.orderCount} {summary.orderCount === 1 ? 'pedido' : 'pedidos'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="flex flex-col gap-1.5 pt-4">
            <p className="text-xs text-muted-foreground">Unidades</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
              {summary.totalUnits}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {summary.lineCount} {summary.lineCount === 1 ? 'línea' : 'líneas'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="flex flex-col gap-1.5 pt-4">
            <p className="text-xs text-muted-foreground">Efectivo</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
              {formatCurrency(summary.cashTotal)}
            </p>
            <p className="text-xs text-muted-foreground">Cobros en caja</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="flex flex-col gap-1.5 pt-4">
            <p className="text-xs text-muted-foreground">Virtual / Mixto</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
              {formatCurrency(summary.virtualTotal + summary.mixedTotal)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Virtual {formatCurrency(summary.virtualTotal)} · Mixto {formatCurrency(summary.mixedTotal)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Detalle de pedidos</CardTitle>
          <CardDescription>
            {groupedOrders.length > 0
              ? `${groupedOrders.length} ${groupedOrders.length === 1 ? 'venta registrada' : 'ventas registradas'} en ${range.label}.`
              : `No hay ventas registradas en ${range.label}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {groupedOrders.length === 0 ? (
            <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">
              Aún no hay ventas en este periodo. Cuando registres una venta en caja aparecerá aquí automáticamente.
            </p>
          ) : (
            <>
              {/* Mobile list view */}
              <ul className="flex flex-col divide-y divide-border sm:hidden">
                {groupedOrders.map((order) => (
                  <li key={order.key} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {period === 'diario'
                          ? peruTimeString(new Date(order.soldAt))
                          : peruShortDateTime(new Date(order.soldAt))}
                        {' · '}
                        {paymentMethodLabel(order.paymentMethod)}
                      </p>
                      <p className="font-mono text-base font-semibold tabular-nums text-foreground">
                        {formatCurrency(order.totalAmount)}
                      </p>
                    </div>
                    <ul className="flex flex-col gap-1 text-sm text-foreground">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${order.key}-${idx}`}
                          className="flex items-baseline justify-between gap-2"
                        >
                          <span className="min-w-0 truncate">
                            <span className="font-mono tabular-nums text-muted-foreground">
                              {item.quantity}×
                            </span>{' '}
                            {item.productName}
                          </span>
                          <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                            {formatCurrency(item.subtotal)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>

              {/* Tablet / Desktop table view */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[38rem] text-left text-sm">
                  <thead className="border-b border-border text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-3 pr-3 font-medium">Fecha y hora</th>
                      <th className="pb-3 pr-3 font-medium">Productos</th>
                      <th className="pb-3 pr-3 font-medium">Medio de pago</th>
                      <th className="pb-3 pr-3 text-right font-medium">Unid.</th>
                      <th className="pb-3 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {groupedOrders.map((order) => (
                      <tr key={order.key}>
                        <td className="whitespace-nowrap py-3 pr-3 text-muted-foreground tabular-nums">
                          {peruShortDateTime(new Date(order.soldAt))}
                        </td>
                        <td className="py-3 pr-3 text-foreground">
                          {order.items
                            .map((item) => `${item.quantity}× ${item.productName}`)
                            .join(', ')}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">
                          {paymentMethodLabel(order.paymentMethod)}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">
                          {order.totalUnits}
                        </td>
                        <td className="whitespace-nowrap py-3 text-right font-mono font-semibold tabular-nums text-foreground">
                          {formatCurrency(order.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
