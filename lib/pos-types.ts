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
