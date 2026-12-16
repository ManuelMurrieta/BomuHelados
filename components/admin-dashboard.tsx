'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { BarChart3, Boxes, ClipboardList, IceCreamBowl, LogOut, ShoppingBasket, Snowflake } from 'lucide-react'
import { toast } from 'sonner'
import { AdminCatalog } from '@/components/admin-catalog'
import { AdminPricing } from '@/components/admin-pricing'
import { AdminPurchases } from '@/components/admin-purchases'
import { AdminReports } from '@/components/admin-reports'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { AdminProduct, AdminPurchase, AdminSale, AdminSection, ProductCosting } from '@/lib/admin-types'
import { peruDateString } from '@/lib/admin-dates'
import { createClient } from '@/lib/supabase/client'

type AdminDashboardProps = {
  email: string
  products: AdminProduct[]
  sales: AdminSale[]
  purchases: AdminPurchase[]
  costings: ProductCosting[]
  loadWarning?: string
}

const sections: { id: AdminSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'resumen', label: 'Resumen', icon: BarChart3 },
  { id: 'ventas', label: 'Ventas', icon: ClipboardList },
  { id: 'compras', label: 'Compras', icon: ShoppingBasket },
  { id: 'precios', label: 'Costos y precios', icon: IceCreamBowl },
  { id: 'productos', label: 'Productos', icon: Boxes },
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)
}

export function AdminDashboard({ email, products, sales, purchases, costings, loadWarning }: AdminDashboardProps) {
  const router = useRouter()
  const [activeSection, setActiveSection] = useState<AdminSection>('resumen')
  const [signingOut, setSigningOut] = useState(false)

  const today = peruDateString(new Date())
  const todaysSales = sales.filter((sale) => new Date(sale.sold_at).toLocaleDateString('en-CA') === today)
  const todayRevenue = todaysSales.reduce((total, sale) => total + Number(sale.unit_price) * sale.quantity, 0)
  const todayProfit = todaysSales.reduce((total, sale) => total + (Number(sale.unit_price) - Number(sale.unit_cost)) * sale.quantity, 0)

  async function handleSignOut() {
    setSigningOut(true)
    const { error } = await createClient().auth.signOut()
    if (error) {
      setSigningOut(false)
      toast.error('No se pudo cerrar la sesión. Intenta otra vez.')
      return
    }
    router.replace('/login')
    router.refresh()
  }

  function renderSection() {
    if (activeSection === 'ventas') return <AdminReports sales={sales} />
    if (activeSection === 'compras') return <AdminPurchases products={products} purchases={purchases} />
    if (activeSection === 'precios') return <AdminPricing products={products} costings={costings} />
    if (activeSection === 'productos') return <AdminCatalog products={products} />

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Panel de administración</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">Hola, equipo BOMU</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Control de ventas, abastecimiento y catálogo desde un solo lugar.</p>
          </div>
          <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>

        {loadWarning && <p role="status" className="rounded-xl border border-border bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">Algunos datos no se pudieron cargar. Revisa la conexión y vuelve a actualizar.</p>}

        <section aria-label="Resumen de hoy" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryMetric label="Venta de hoy" value={formatCurrency(todayRevenue)} detail={`${todaysSales.length} líneas de venta`} />
          <SummaryMetric label="Utilidad bruta" value={formatCurrency(todayProfit)} detail="Según costos guardados al vender" />
          <SummaryMetric label="Productos activos" value={String(products.filter((product) => product.active).length)} detail={`de ${products.length} en catálogo`} />
          <SummaryMetric label="Compras registradas" value={String(purchases.length)} detail="En el historial reciente" />
        </section>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle>Ventas recientes</CardTitle></CardHeader>
            <CardContent>
              {sales.length ? (
                <div className="max-h-80 overflow-auto">
                  <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead className="sticky top-0 bg-card text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="pb-3 pr-3 font-medium">Fecha</th><th className="pb-3 pr-3 font-medium">Producto</th><th className="pb-3 pr-3 text-right font-medium">Unidades</th><th className="pb-3 text-right font-medium">Venta</th></tr></thead>
                    <tbody className="divide-y divide-border">{sales.slice(0, 8).map((sale, index) => <tr key={`${sale.id}-${index}`}><td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">{new Date(sale.sold_at).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td className="max-w-40 truncate py-3 pr-3 font-medium text-foreground">{sale.product_name}</td><td className="py-3 pr-3 text-right font-mono tabular-nums">{sale.quantity}</td><td className="whitespace-nowrap py-3 text-right font-mono tabular-nums">{formatCurrency(Number(sale.unit_price) * sale.quantity)}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">Todavía no hay ventas registradas.</p>}
            </CardContent>
          </Card>
          <Card className="border-0 bg-secondary text-secondary-foreground shadow-sm">
            <CardHeader><CardTitle>Accesos de administración</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-3">
              <QuickLink icon={ClipboardList} title="Revisar rentabilidad" description="Compara ingresos, costos y unidades por periodo." onClick={() => setActiveSection('ventas')} />
              <QuickLink icon={ShoppingBasket} title="Registrar una compra" description="Mantén el historial de proveedor y presentaciones." onClick={() => setActiveSection('compras')} />
              <QuickLink icon={IceCreamBowl} title="Actualizar precios" description="Calcula el precio recomendado según el margen." onClick={() => setActiveSection('precios')} />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Snowflake className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0"><p className="font-semibold tracking-tight text-foreground">BOMU <span className="font-normal text-muted-foreground">· Admin</span></p><p className="truncate text-xs text-muted-foreground">{email}</p></div>
          </div>
          <Button type="button" variant="outline" className="h-10 shrink-0 rounded-full" onClick={handleSignOut} disabled={signingOut}>
            <LogOut aria-hidden="true" data-icon="inline-start" />{signingOut ? 'Saliendo…' : 'Cerrar sesión'}
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-[90rem] px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        <nav aria-label="Secciones de administración" className="mb-6 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div role="tablist" className="flex w-max gap-2 rounded-2xl bg-secondary p-1.5">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`admin-tab-${id}`}
                aria-selected={activeSection === id}
                aria-controls="admin-panel"
                onClick={() => setActiveSection(id)}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${activeSection === id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:bg-card/60 hover:text-foreground'}`}
              >
                <Icon className="size-4" aria-hidden="true" />{label}
              </button>
            ))}
          </div>
        </nav>
        <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${activeSection}`}>
          {renderSection()}
        </div>
        <footer className="mt-10 border-t border-border pt-5 text-xs text-muted-foreground">BOMU Helados · Administración · Sesión protegida por rol</footer>
      </div>
    </main>
  )
}

function SummaryMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <Card className="border-0 shadow-sm"><CardContent className="flex flex-col gap-2 pt-4"><p className="text-sm text-muted-foreground">{label}</p><p className="font-mono text-2xl font-semibold tabular-nums text-foreground">{value}</p><p className="text-xs text-muted-foreground">{detail}</p></CardContent></Card>
}

function QuickLink({ icon: Icon, title, description, onClick }: { icon: typeof ClipboardList; title: string; description: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="flex min-h-16 items-center gap-3 rounded-xl bg-background/70 px-3 py-3 text-left text-foreground transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><Icon className="size-5 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0"><span className="block text-sm font-medium">{title}</span><span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{description}</span></span></button>
}
