'use client'

import { useMemo, useState } from 'react'
import { Download, TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AdminSale } from '@/lib/admin-types'
import { calendarDate, daysInMonth, peruDateString } from '@/lib/admin-dates'

type ReportPeriod = 'daily' | 'fortnightly' | 'monthly'

type AdminReportsProps = {
  sales: AdminSale[]
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function escapeCsv(value: string | number) {
  const text = String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function AdminReports({ sales }: AdminReportsProps) {
  const [period, setPeriod] = useState<ReportPeriod>('monthly')
  const [today] = useState(() => peruDateString(new Date()))
  const [day, setDay] = useState(today)
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [half, setHalf] = useState<'first' | 'second'>('first')

  const range = useMemo(() => {
    if (period === 'daily') {
      const reportDay = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) ? day : today
      return { start: reportDay, end: reportDay }
    }
    const reportMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : today.slice(0, 7)
    const [year, monthNumber] = reportMonth.split('-').map(Number)
    const monthEnd = daysInMonth(year, monthNumber)
    if (period === 'fortnightly') {
      return half === 'first'
        ? { start: calendarDate(year, monthNumber, 1), end: calendarDate(year, monthNumber, 15) }
        : { start: calendarDate(year, monthNumber, 16), end: calendarDate(year, monthNumber, monthEnd) }
    }
    return { start: calendarDate(year, monthNumber, 1), end: calendarDate(year, monthNumber, monthEnd) }
  }, [day, half, month, period, today])

  const filteredSales = useMemo(
    () => sales.filter((sale) => {
      const date = peruDateString(new Date(sale.sold_at))
      return date >= range.start && date <= range.end
    }),
    [range, sales],
  )

  const summary = useMemo(() => {
    const revenue = filteredSales.reduce((total, sale) => total + Number(sale.unit_price) * sale.quantity, 0)
    const cost = filteredSales.reduce((total, sale) => total + Number(sale.unit_cost) * sale.quantity, 0)
    const byProduct = new Map<string, { name: string; units: number; revenue: number; profit: number }>()
    const byOrder = new Map<string, { id: string; soldAt: string; lines: number; units: number; revenue: number; cost: number; profit: number }>()
    for (const sale of filteredSales) {
      const productKey = sale.ice_cream_id ?? sale.product_name
      const lineRevenue = Number(sale.unit_price) * sale.quantity
      const lineCost = Number(sale.unit_cost) * sale.quantity
      const currentProduct = byProduct.get(productKey) ?? { name: sale.product_name, units: 0, revenue: 0, profit: 0 }
      currentProduct.units += sale.quantity
      currentProduct.revenue += lineRevenue
      currentProduct.profit += lineRevenue - lineCost
      byProduct.set(productKey, currentProduct)

      const orderKey = sale.sale_order_id ?? sale.id
      const currentOrder = byOrder.get(orderKey) ?? { id: orderKey, soldAt: sale.sold_at, lines: 0, units: 0, revenue: 0, cost: 0, profit: 0 }
      currentOrder.soldAt = currentOrder.soldAt < sale.sold_at ? currentOrder.soldAt : sale.sold_at
      currentOrder.lines += 1
      currentOrder.units += sale.quantity
      currentOrder.revenue += lineRevenue
      currentOrder.cost += lineCost
      currentOrder.profit += lineRevenue - lineCost
      byOrder.set(orderKey, currentOrder)
    }
    const rankedProducts = [...byProduct.values()].sort((a, b) => b.units - a.units)
    const rankedOrders = [...byOrder.values()].sort((a, b) => b.soldAt.localeCompare(a.soldAt))
    return {
      revenue,
      cost,
      profit: revenue - cost,
      orders: rankedOrders.length,
      units: filteredSales.reduce((total, sale) => total + sale.quantity, 0),
      rankedProducts,
      rankedOrders,
    }
  }, [filteredSales])

  function downloadReport() {
    const rows = [
      ['Orden', 'Fecha', 'Producto', 'Cantidad', 'Precio unitario', 'Costo unitario', 'Venta', 'Costo', 'Utilidad', 'Pago'],
      ...filteredSales.map((sale) => [
        sale.sale_order_id ?? sale.id,
        new Date(sale.sold_at).toLocaleString('es-PE'),
        sale.product_name,
        sale.quantity,
        Number(sale.unit_price).toFixed(2),
        Number(sale.unit_cost).toFixed(2),
        (Number(sale.unit_price) * sale.quantity).toFixed(2),
        (Number(sale.unit_cost) * sale.quantity).toFixed(2),
        ((Number(sale.unit_price) - Number(sale.unit_cost)) * sale.quantity).toFixed(2),
        sale.payment_method,
      ]),
    ]
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(';')).join('\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `bomu-reporte-${range.start}-${range.end}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const maxUnits = Math.max(1, ...summary.rankedProducts.map((product) => product.units))
  const periods: { value: ReportPeriod; label: string }[] = [
    { value: 'daily', label: 'Diario' },
    { value: 'fortnightly', label: 'Quincenal' },
    { value: 'monthly', label: 'Mensual' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Análisis de caja</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">Reportes de ventas</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Ingresos, costos y rentabilidad a partir de las ventas registradas.</p>
        </div>
        <Button type="button" variant="outline" className="h-11 rounded-full" onClick={downloadReport} disabled={filteredSales.length === 0}>
          <Download aria-hidden="true" data-icon="inline-start" />
          Descargar CSV
        </Button>
      </div>

      <Card className="border-0 shadow-sm">
        <CardContent className="flex flex-col gap-4 pt-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Periodo del reporte">
            {periods.map((item) => (
              <Button
                key={item.value}
                type="button"
                variant={period === item.value ? 'default' : 'outline'}
                className="h-10 rounded-full px-4"
                aria-pressed={period === item.value}
                onClick={() => setPeriod(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </div>
          {period === 'daily' ? (
            <label className="flex w-full max-w-xs flex-col gap-1.5 text-sm font-medium text-foreground">
              Día del reporte
              <input
                type="date"
                value={day}
                onChange={(event) => setDay(event.currentTarget.value)}
                className="h-11 rounded-xl border border-input bg-background px-3 font-sans text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex w-full max-w-xs flex-col gap-1.5 text-sm font-medium text-foreground">
                Mes del reporte
                <input
                  type="month"
                  value={month}
                  onChange={(event) => setMonth(event.currentTarget.value)}
                  className="h-11 rounded-xl border border-input bg-background px-3 font-sans text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </label>
              {period === 'fortnightly' && (
                <label className="flex w-full max-w-xs flex-col gap-1.5 text-sm font-medium text-foreground">
                  Quincena
                  <select
                    value={half}
                    onChange={(event) => setHalf(event.currentTarget.value as 'first' | 'second')}
                    className="h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <option value="first">Primera · del 1 al 15</option>
                    <option value="second">Segunda · del 16 al fin de mes</option>
                  </select>
                </label>
              )}
            </div>
          )}
          <p className="text-sm text-muted-foreground">Periodo: {range.start} al {range.end}</p>
        </CardContent>
      </Card>

      <section aria-label="Resumen del periodo" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Venta bruta" value={formatCurrency(summary.revenue)} detail={`${summary.orders} ${summary.orders === 1 ? 'venta' : 'ventas'}`} />
        <MetricCard label="Costo estimado" value={formatCurrency(summary.cost)} detail={`${summary.units} unidades`} />
        <MetricCard label="Utilidad bruta" value={formatCurrency(summary.profit)} detail={summary.revenue ? `${((summary.profit / summary.revenue) * 100).toFixed(1)}% de margen` : 'Sin ventas en el periodo'} positive={summary.profit >= 0} />
        <MetricCard label="Unidades vendidas" value={String(summary.units)} detail="Suma de productos registrados" />
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.9fr)]">
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle>Productos más vendidos</CardTitle>
            <CardDescription>Ordenados por unidades; la utilidad usa el costo guardado en cada venta.</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.rankedProducts.length ? (
              <div className="flex flex-col gap-4">
                <ol className="flex flex-col gap-4">
                {summary.rankedProducts.slice(0, 8).map((product) => (
                  <li key={product.name} className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate font-medium text-foreground">{product.name}</span>
                      <span className="shrink-0 font-mono tabular-nums text-muted-foreground">{product.units} u.</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-label={`${product.name}: ${product.units} unidades`}>
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(product.units / maxUnits) * 100}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground">Venta {formatCurrency(product.revenue)} · Utilidad {formatCurrency(product.profit)}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-6 border-t border-border pt-4">
                <p className="mb-3 text-sm font-medium text-foreground">Menos vendidos</p>
                <ul className="flex flex-col gap-2">
                  {[...summary.rankedProducts].sort((a, b) => a.units - b.units).slice(0, 3).map((product) => (
                    <li key={`least-${product.name}`} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-muted-foreground">{product.name}</span>
                      <span className="shrink-0 font-mono tabular-nums text-foreground">{product.units} u.</span>
                    </li>
                  ))}
                </ul>
              </div>
              </div>
            ) : (
              <EmptyReport />
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle>Rentabilidad por venta</CardTitle>
            <CardDescription>Consolida todos los productos de cada orden y muestra su utilidad real registrada.</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.rankedOrders.length ? (
              <div className="max-h-[32rem] overflow-auto">
                <table className="w-full min-w-[42rem] text-left text-sm">
                  <thead className="sticky top-0 bg-card text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="pb-3 pr-3 font-medium">Fecha</th><th className="pb-3 pr-3 font-medium">Orden</th><th className="pb-3 pr-3 text-right font-medium">Líneas</th><th className="pb-3 pr-3 text-right font-medium">Unid.</th><th className="pb-3 pr-3 text-right font-medium">Venta</th><th className="pb-3 pr-3 text-right font-medium">Costo</th><th className="pb-3 text-right font-medium">Utilidad</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summary.rankedOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">{new Date(order.soldAt).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">{order.id.slice(0, 8)}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{order.lines}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{order.units}</td>
                        <td className="whitespace-nowrap py-3 pr-3 text-right font-mono tabular-nums">{formatCurrency(order.revenue)}</td>
                        <td className="whitespace-nowrap py-3 pr-3 text-right font-mono tabular-nums">{formatCurrency(order.cost)}</td>
                        <td className="whitespace-nowrap py-3 text-right font-mono tabular-nums">{formatCurrency(order.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyReport />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function MetricCard({ label, value, detail, positive }: { label: string; value: string; detail: string; positive?: boolean }) {
  return (
    <Card className="border-0 shadow-sm">
      <CardContent className="flex flex-col gap-2 pt-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">{value}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {positive === true && <TrendingUp aria-hidden="true" className="size-3.5" />}
          {positive === false && <TrendingDown aria-hidden="true" className="size-3.5" />}
          {detail}
        </p>
      </CardContent>
    </Card>
  )
}

function EmptyReport() {
  return <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm leading-relaxed text-muted-foreground">No hay ventas para el periodo seleccionado.</p>
}
