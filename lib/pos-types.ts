export type PaymentMethod = 'efectivo' | 'virtual' | 'mixto'

export type IceCreamProduct = {
  id: string
  name: string
  category: string
  flavor: string | null
  price: number
}

export type CartLine = {
  id: string
  productId: string
  quantity: number
}

export type StaffSale = {
  id: string
  sale_order_id: string | null
  ice_cream_id: string | null
  product_name: string
  quantity: number
  unit_price: number
  unit_cost: number
  payment_method: PaymentMethod
  payment_provider: string | null
  sold_at: string
  created_by: string
}
