import { AdminDashboard } from '@/components/admin-dashboard'
import type { AdminProduct, AdminPurchase, AdminSale, ProductCosting } from '@/lib/admin-types'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LoginForm } from '@/components/login-form'
import { POSScreen } from '@/components/pos-screen'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { IceCreamProduct, PaymentMethod, StaffSale } from '@/lib/pos-types'

export const dynamic = 'force-dynamic'

function toPaymentMethod(value: unknown): PaymentMethod {
  return value === 'efectivo' || value === 'virtual' || value === 'mixto' ? value : 'efectivo'
}

export default async function Page() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
        <Card className="w-full max-w-md border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Configuración de Supabase pendiente</CardTitle>
            <CardDescription>
              Agrega las variables NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en tu entorno (por ejemplo en Vercel) para conectar Bomu Helados con tu base de datos.
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    )
  }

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
            <CardDescription>
              Tu cuenta no tiene un rol autorizado para acceder a Bomu. Contacta a un administrador.
            </CardDescription>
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
      cost: Number(product.cost ?? 0),
    }))

    const sales: AdminSale[] = (salesResult.data ?? []).map((sale) => ({
      ...sale,
      quantity: Number(sale.quantity),
      unit_price: Number(sale.unit_price),
      unit_cost: Number(sale.unit_cost ?? 0),
      payment_method: toPaymentMethod(sale.payment_method),
    }))

    const purchases: AdminPurchase[] = (purchasesResult.data ?? []).map((purchase) => ({
      ...purchase,
      packages: Number(purchase.packages),
      cost_per_package: Number(purchase.cost_per_package),
      units_per_package: Number(purchase.units_per_package),
      packaging_cost_per_unit: Number(purchase.packaging_cost_per_unit ?? 0),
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

    const failedTables: string[] = []
    if (productsResult.error) failedTables.push(`ice_creams (${productsResult.error.code ?? productsResult.error.message})`)
    if (salesResult.error) failedTables.push(`sales (${salesResult.error.code ?? salesResult.error.message})`)
    if (purchasesResult.error) failedTables.push(`purchases (${purchasesResult.error.code ?? purchasesResult.error.message})`)
    if (costingsResult.error) failedTables.push(`product_costing (${costingsResult.error.code ?? costingsResult.error.message})`)

    return (
      <AdminDashboard
        email={user.email ?? ''}
        products={products}
        sales={sales}
        purchases={purchases}
        costings={costings}
        loadWarning={
          failedTables.length
            ? `No se pudieron cargar algunas tablas: ${failedTables.join(', ')}. Verifica las políticas RLS y columnas en Supabase.`
            : undefined
        }
      />
    )
  }

  const [productsResult, staffSalesResult] = await Promise.all([
    supabase
      .from('ice_creams')
      .select('id, name, category, flavor, price')
      .eq('active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('sales')
      .select('id, sale_order_id, ice_cream_id, product_name, quantity, unit_price, unit_cost, payment_method, payment_provider, sold_at, created_by')
      .eq('created_by', user.id)
      .order('sold_at', { ascending: false })
      .limit(1000),
  ])

  if (productsResult.error) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
        <Card className="w-full max-w-md border-0 shadow-lg">
          <CardHeader>
            <CardTitle>No se pudo cargar el catálogo</CardTitle>
            <CardDescription>
              Actualiza la página. Si el problema continúa, revisa el acceso a Supabase ({productsResult.error.code ?? productsResult.error.message}).
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    )
  }

  const products: IceCreamProduct[] = (productsResult.data ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    flavor: product.flavor,
    price: Number(product.price),
  }))

  const initialSales: StaffSale[] = (staffSalesResult.data ?? []).map((sale) => ({
    id: String(sale.id),
    sale_order_id: sale.sale_order_id ? String(sale.sale_order_id) : null,
    ice_cream_id: sale.ice_cream_id ? String(sale.ice_cream_id) : null,
    product_name: String(sale.product_name),
    quantity: Number(sale.quantity),
    unit_price: Number(sale.unit_price),
    unit_cost: Number(sale.unit_cost ?? 0),
    payment_method: toPaymentMethod(sale.payment_method),
    payment_provider: sale.payment_provider ? String(sale.payment_provider) : null,
    sold_at: String(sale.sold_at),
    created_by: String(sale.created_by),
  }))

  const salesLoadWarning = staffSalesResult.error
    ? `No se pudo cargar el historial de ventas (${staffSalesResult.error.code ?? staffSalesResult.error.message}). Verifica la política SELECT en la tabla sales.`
    : undefined

  return (
    <POSScreen
      products={products}
      cashierEmail={user.email ?? ''}
      initialSales={initialSales}
      salesLoadWarning={salesLoadWarning}
    />
  )
}
