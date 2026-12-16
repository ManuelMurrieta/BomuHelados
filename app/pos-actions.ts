'use server'

import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import type { PaymentMethod, StaffSale } from '@/lib/pos-types'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const VALID_METHODS = new Set<PaymentMethod>(['efectivo', 'virtual', 'mixto'])

export type RegisterSaleInput = {
  lines: { productId: string; quantity: number }[]
  paymentMethod: PaymentMethod
  cashCents: number
  virtualCents: number
  idempotencyKey: string
}

export type RegisterSaleResult =
  | {
      success: true
      mode: 'rpc' | 'direct'
      orderId: string | null
      saleIds: string[]
      sales: StaffSale[]
    }
  | {
      success: false
      reason: 'config' | 'unauthorized' | 'invalid' | 'product_unavailable' | 'payment_mismatch' | 'db_error'
      message: string
    }

function toCents(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100)
}

function normalizeSaleRow(row: Record<string, unknown>): StaffSale {
  const method = row.payment_method
  const safeMethod: PaymentMethod =
    method === 'efectivo' || method === 'virtual' || method === 'mixto' ? method : 'efectivo'

  return {
    id: String(row.id),
    sale_order_id: row.sale_order_id ? String(row.sale_order_id) : null,
    ice_cream_id: row.ice_cream_id ? String(row.ice_cream_id) : null,
    product_name: String(row.product_name ?? ''),
    quantity: Number(row.quantity ?? 0),
    unit_price: Number(row.unit_price ?? 0),
    unit_cost: Number(row.unit_cost ?? 0),
    payment_method: safeMethod,
    payment_provider: row.payment_provider ? String(row.payment_provider) : null,
    sold_at: String(row.sold_at ?? new Date().toISOString()),
    created_by: String(row.created_by ?? ''),
  }
}

function formatDbError(code: string | undefined, message: string) {
  if (code === '42501') {
    return 'Permiso denegado en Supabase (RLS) al guardar en la tabla sales. Revisa las políticas INSERT para tu rol.'
  }
  if (code === '23503') {
    return 'Error de referencia en Supabase (clave foránea). Verifica que el producto y el usuario existan.'
  }
  if (code === '23514') {
    return 'Los datos no cumplen una restricción de la tabla sales (verifica método de pago, precio o cantidad).'
  }
  if (code === '42703') {
    return `Falta una columna esperada en Supabase (${message}).`
  }
  return code ? `Supabase devolvió error ${code}: ${message}` : `No se pudo guardar en Supabase: ${message}`
}

export async function registerSaleOrder(input: RegisterSaleInput): Promise<RegisterSaleResult> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      reason: 'config',
      message: 'Supabase no está configurado en este entorno.',
    }
  }

  if (
    !input ||
    !Array.isArray(input.lines) ||
    input.lines.length === 0 ||
    input.lines.length > 20 ||
    !VALID_METHODS.has(input.paymentMethod) ||
    !Number.isInteger(input.cashCents) ||
    input.cashCents < 0 ||
    !Number.isInteger(input.virtualCents) ||
    input.virtualCents < 0 ||
    typeof input.idempotencyKey !== 'string' ||
    !input.idempotencyKey.trim()
  ) {
    return {
      success: false,
      reason: 'invalid',
      message: 'Revisa los productos y montos del pedido antes de registrar.',
    }
  }

  // Merge duplicate products defensively and validate each line
  const mergedMap = new Map<string, number>()
  for (const line of input.lines) {
    if (
      !line ||
      typeof line.productId !== 'string' ||
      !UUID_PATTERN.test(line.productId) ||
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 9999
    ) {
      return {
        success: false,
        reason: 'invalid',
        message: 'Uno de los productos o cantidades no es válido.',
      }
    }
    const nextQty = (mergedMap.get(line.productId) ?? 0) + line.quantity
    if (nextQty > 9999) {
      return {
        success: false,
        reason: 'invalid',
        message: 'La cantidad máxima por producto es 9,999.',
      }
    }
    mergedMap.set(line.productId, nextQty)
  }

  const normalizedLines = Array.from(mergedMap.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }))

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      success: false,
      reason: 'unauthorized',
      message: 'Tu sesión expiró. Vuelve a iniciar sesión.',
    }
  }

  const { data: roleRecord } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!roleRecord || !['staff', 'admin'].includes(roleRecord.role)) {
    return {
      success: false,
      reason: 'unauthorized',
      message: 'Tu usuario no tiene permiso para registrar ventas.',
    }
  }

  const productIds = normalizedLines.map((l) => l.productId)
  const { data: dbProducts, error: productsError } = await supabase
    .from('ice_creams')
    .select('id, name, price, cost, active')
    .in('id', productIds)

  if (productsError || !dbProducts) {
    return {
      success: false,
      reason: 'db_error',
      message: formatDbError(productsError?.code, productsError?.message ?? 'Error al leer productos'),
    }
  }

  const productsById = new Map(dbProducts.map((item) => [item.id, item]))
  let totalCents = 0
  for (const line of normalizedLines) {
    const product = productsById.get(line.productId)
    if (!product || product.active === false) {
      return {
        success: false,
        reason: 'product_unavailable',
        message: 'Uno de los helados fue pausado o eliminado. Actualiza la pantalla e intenta de nuevo.',
      }
    }
    totalCents += toCents(Number(product.price)) * line.quantity
  }

  const effectiveCashCents =
    input.paymentMethod === 'efectivo'
      ? totalCents
      : input.paymentMethod === 'virtual'
        ? 0
        : input.cashCents
  const effectiveVirtualCents =
    input.paymentMethod === 'efectivo'
      ? 0
      : input.paymentMethod === 'virtual'
        ? totalCents
        : input.virtualCents

  if (
    input.paymentMethod === 'mixto' &&
    (effectiveCashCents <= 0 ||
      effectiveVirtualCents <= 0 ||
      effectiveCashCents + effectiveVirtualCents !== totalCents)
  ) {
    return {
      success: false,
      reason: 'payment_mismatch',
      message: 'En pago mixto, Efectivo + Virtual debe coincidir exactamente con el total a cobrar.',
    }
  }

  // Primary path: call atomic RPC create_sale_order when available in Supabase
  const { data: rpcData, error: rpcError } = await supabase.rpc('create_sale_order', {
    p_lines: normalizedLines.map((line) => ({
      ice_cream_id: line.productId,
      quantity: line.quantity,
    })),
    p_payment_method: input.paymentMethod,
    p_cash_amount: Number((effectiveCashCents / 100).toFixed(2)),
    p_virtual_amount: Number((effectiveVirtualCents / 100).toFixed(2)),
    p_idempotency_key: input.idempotencyKey,
  })

  if (!rpcError && rpcData) {
    const orderId = typeof rpcData === 'object' && rpcData !== null && 'id' in rpcData
      ? String((rpcData as { id: unknown }).id)
      : String(rpcData)

    const { data: insertedRows } = await supabase
      .from('sales')
      .select(
        'id, sale_order_id, ice_cream_id, product_name, quantity, unit_price, unit_cost, payment_method, payment_provider, sold_at, created_by',
      )
      .eq('sale_order_id', orderId)
      .order('sold_at', { ascending: false })

    const sales = (insertedRows ?? []).map((row) => normalizeSaleRow(row as Record<string, unknown>))
    return {
      success: true,
      mode: 'rpc',
      orderId,
      saleIds: sales.map((s) => s.id),
      sales,
    }
  }

  // If the RPC rejected due to an explicit business error, report it directly without duplicating inserts
  const rpcMessageLower = rpcError?.message?.toLowerCase() ?? ''
  if (rpcMessageLower.includes('product_unavailable')) {
    return {
      success: false,
      reason: 'product_unavailable',
      message: 'El catálogo o el precio cambió. Actualiza la pantalla y vuelve a registrar.',
    }
  }
  if (rpcMessageLower.includes('payment_total_mismatch')) {
    return {
      success: false,
      reason: 'payment_mismatch',
      message: 'El monto del pago no coincide con el total actual. Actualiza e intenta de nuevo.',
    }
  }
  if (rpcMessageLower.includes('not_authorized')) {
    return {
      success: false,
      reason: 'unauthorized',
      message: 'Tu usuario no tiene permiso para registrar ventas.',
    }
  }

  // Fallback path: insert directly into public.sales matching the exact table schema
  const paymentProvider =
    input.paymentMethod === 'virtual'
      ? 'yape_plin'
      : input.paymentMethod === 'mixto'
        ? `efectivo:${(effectiveCashCents / 100).toFixed(2)}|virtual:${(effectiveVirtualCents / 100).toFixed(2)}`
        : null

  const soldAt = new Date().toISOString()
  const rowsToInsert = normalizedLines.map((line) => {
    const product = productsById.get(line.productId)!
    return {
      ice_cream_id: product.id,
      product_name: product.name,
      quantity: line.quantity,
      unit_price: Number(Number(product.price).toFixed(2)),
      unit_cost: Number(Number(product.cost ?? 0).toFixed(2)),
      payment_method: input.paymentMethod,
      payment_provider: paymentProvider,
      sold_at: soldAt,
      created_by: user.id,
      sale_order_id: null,
    }
  })

  const { data: directRows, error: directError } = await supabase
    .from('sales')
    .insert(rowsToInsert)
    .select(
      'id, sale_order_id, ice_cream_id, product_name, quantity, unit_price, unit_cost, payment_method, payment_provider, sold_at, created_by',
    )

  if (!directError && directRows && directRows.length > 0) {
    const sales = directRows.map((row) => normalizeSaleRow(row as Record<string, unknown>))
    return {
      success: true,
      mode: 'direct',
      orderId: null,
      saleIds: sales.map((s) => s.id),
      sales,
    }
  }

  // If SELECT after INSERT was blocked by RLS, attempt a bare INSERT so the sale is still recorded
  if (directError?.code === '42501') {
    const { error: bareInsertError } = await supabase.from('sales').insert(rowsToInsert)
    if (!bareInsertError) {
      return {
        success: true,
        mode: 'direct',
        orderId: null,
        saleIds: [],
        sales: rowsToInsert.map((row, idx) =>
          normalizeSaleRow({ ...row, id: `local-${Date.now()}-${idx}` }),
        ),
      }
    }
  }

  return {
    success: false,
    reason: 'db_error',
    message: formatDbError(
      directError?.code ?? rpcError?.code,
      directError?.message ?? rpcError?.message ?? 'Error desconocido al guardar la venta',
    ),
  }
}

export async function undoSaleOrder(input: {
  mode: 'rpc' | 'direct'
  orderId: string | null
  saleIds: string[]
}): Promise<{ success: boolean; message?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, message: 'Supabase no está configurado.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, message: 'Tu sesión expiró.' }
  }

  const { data: roleRecord } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!roleRecord || !['staff', 'admin'].includes(roleRecord.role)) {
    return { success: false, message: 'Sin permiso para deshacer ventas.' }
  }

  if (input.mode === 'rpc' && input.orderId) {
    const { data: undone, error: undoError } = await supabase.rpc('undo_sale_order', {
      p_order_id: input.orderId,
    })
    if (!undoError && undone === true) {
      return { success: true }
    }
  }

  const validIds = (input.saleIds ?? []).filter((id) => UUID_PATTERN.test(id))
  if (validIds.length > 0) {
    const { error: deleteError } = await supabase
      .from('sales')
      .delete()
      .in('id', validIds)
      .eq('created_by', user.id)

    if (!deleteError) {
      return { success: true }
    }
  }

  return {
    success: false,
    message: 'Ya pasó el plazo o no se pudo deshacer esta venta.',
  }
}

export async function fetchStaffSales(): Promise<
  { success: true; sales: StaffSale[] } | { success: false; message: string }
> {
  if (!isSupabaseConfigured()) {
    return { success: false, message: 'Supabase no está configurado.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, message: 'Tu sesión expiró.' }
  }

  const { data, error } = await supabase
    .from('sales')
    .select(
      'id, sale_order_id, ice_cream_id, product_name, quantity, unit_price, unit_cost, payment_method, payment_provider, sold_at, created_by',
    )
    .eq('created_by', user.id)
    .order('sold_at', { ascending: false })
    .limit(1000)

  if (error) {
    return {
      success: false,
      message: formatDbError(error.code, error.message),
    }
  }

  return {
    success: true,
    sales: (data ?? []).map((row) => normalizeSaleRow(row as Record<string, unknown>)),
  }
}
