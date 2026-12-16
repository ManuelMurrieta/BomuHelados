import { AdminDashboard } from '@/components/admin-dashboard'
import type { AdminProduct, AdminPurchase, AdminSale, ProductCosting } from '@/lib/admin-types'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { LoginForm } from '@/components/login-form'
import { POSScreen } from '@/components/pos-screen'
import { createClient } from '@/lib/supabase/server'
import type { IceCreamProduct } from '@/lib/pos-types'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return <LoginForm />

  const { data: roleRecord, error: roleError } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (roleError || !roleRecord || !['admin', 'staff'].includes(roleRecord.role)) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
        <Card className="w-full max-w-md border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Acceso no autorizado</CardTitle>
            <CardDescription>Tu cuenta no tiene un rol autorizado para acceder a Bomu. Contacta a un administrador.</CardDescription>
          </CardHeader>
        </Card>
      </main>
    )
  }

  if (roleRecord.role === 'admin') {
    const [productsResult, salesResult, purchasesResult, costingsResult] = await Promise.all([
      supabase
        .from('ice_creams')
        .select('id, name, category, flavor, price, active, cost')
        .order('category', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('sales')
        .select('id, sale_order_id, ice_cream_id, product_name, quantity, unit_price, unit_cost, payment_method, payment_provider, sold_at, created_by')
        .order('sold_at', { ascending: false })
        .limit(1000),
      supabase
        .from('purchases')
        .select('id, purchased_at, supplier, ice_cream_id, product_name, presentation, packages, cost_per_package, units_per_package, packaging_cost_per_unit, total_cost, notes, created_by')
        .order('purchased_at', { ascending: false })
        .limit(500),
      supabase
        .from('product_costing')
        .select('ice_cream_id, purchase_presentation, purchase_cost, units_per_purchase, packaging_cost, desired_margin, unit_cost, suggested_price, updated_at')
        .order('updated_at', { ascending: false }),
    ])

    const products: AdminProduct[] = (productsResult.data ?? []).map((product) => ({
      ...product,
      price: Number(product.price),
      cost: Number(product.cost),
    }))
    const sales: AdminSale[] = (salesResult.data ?? []).map((sale) => ({
      ...sale,
      quantity: Number(sale.quantity),
      unit_price: Number(sale.unit_price),
      unit_cost: Number(sale.unit_cost),
    }))
    const purchases: AdminPurchase[] = (purchasesResult.data ?? []).map((purchase) => ({
      ...purchase,
      packages: Number(purchase.packages),
      cost_per_package: Number(purchase.cost_per_package),
      units_per_package: Number(purchase.units_per_package),
      packaging_cost_per_unit: Number(purchase.packaging_cost_per_unit),
      total_cost: Number(purchase.total_cost),
    }))
    const costings: ProductCosting[] = (costingsResult.data ?? []).map((costing) => ({
      ...costing,
      purchase_cost: Number(costing.purchase_cost),
      units_per_purchase: Number(costing.units_per_purchase),
      packaging_cost: Number(costing.packaging_cost),
      desired_margin: Number(costing.desired_margin),
      unit_cost: Number(costing.unit_cost),
      suggested_price: Number(costing.suggested_price),
    }))
    const loadWarning = Boolean(productsResult.error || salesResult.error || purchasesResult.error || costingsResult.error)

    return (
      <AdminDashboard
        email={user.email ?? ''}
        products={products}
        sales={sales}
        purchases={purchases}
        costings={costings}
        loadWarning={loadWarning ? 'Datos parciales' : undefined}
      />
    )
  }

  const { data, error } = await supabase
    .from('ice_creams')
    .select('id, name, category, flavor, price')
    .eq('active', true)
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  if (error) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
        <Card className="w-full max-w-md border-0 shadow-lg">
          <CardHeader>
            <CardTitle>No se pudo cargar el catálogo</CardTitle>
            <CardDescription>Actualiza la página. Si el problema continúa, revisa el acceso a Supabase.</CardDescription>
          </CardHeader>
        </Card>
      </main>
    )
  }

  const products: IceCreamProduct[] = (data ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    flavor: product.flavor,
    price: Number(product.price),
  }))

  return <POSScreen products={products} cashierEmail={user.email ?? ''} />
}
