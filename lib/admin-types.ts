export type AdminProduct = {
  id: string
  name: string
  category: string
  flavor: string | null
  price: number
  active: boolean
  cost: number
}

export type AdminSale = {
  id: string
  sale_order_id: string | null
  ice_cream_id: string | null
  product_name: string
  quantity: number
  unit_price: number
  unit_cost: number
  payment_method: 'efectivo' | 'virtual' | 'mixto'
  payment_provider: string | null
  sold_at: string
  created_by: string
}

export type AdminPurchase = {
  id: string
  purchased_at: string
  supplier: string
  ice_cream_id: string
  product_name: string
  presentation: string
  packages: number
  cost_per_package: number
  units_per_package: number
  packaging_cost_per_unit: number
  total_cost: number
  notes: string
  created_by: string
}

export type ProductCosting = {
  ice_cream_id: string
  purchase_presentation: string
  purchase_cost: number
  units_per_purchase: number
  packaging_cost: number
  desired_margin: number
  unit_cost: number
  suggested_price: number
  updated_at: string
}

export type AdminSection = 'resumen' | 'ventas' | 'compras' | 'precios' | 'productos'
