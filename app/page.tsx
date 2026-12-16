import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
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
            <CardDescription>Tu cuenta no tiene permiso para registrar ventas. Contacta a un administrador de Bomu.</CardDescription>
          </CardHeader>
        </Card>
      </main>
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
