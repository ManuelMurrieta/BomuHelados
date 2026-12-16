'use server'

import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/env'

export type PurchaseInput = {
  purchasedAt: string
  supplier: string
  productId: string
  presentation: string
  packages: number
  costPerPackage: number
  unitsPerPackage: number
  packagingCostPerUnit: number
  notes: string
}

const MAX_NUMERIC = 9_999_999_999.99
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function recordAdminPurchase(input: PurchaseInput) {
  if (!isSupabaseConfigured()) return { success: false, reason: 'config' as const }
  if (!input || typeof input !== 'object') return { success: false, reason: 'invalid' as const }

  const supplier = typeof input.supplier === 'string' ? input.supplier.trim() : ''
  const presentation = typeof input.presentation === 'string' ? input.presentation.trim() : ''
  const notes = typeof input.notes === 'string' ? input.notes.trim() : ''
  const purchasedAt = typeof input.purchasedAt === 'string' ? input.purchasedAt : ''
  const { packages, costPerPackage, unitsPerPackage, packagingCostPerUnit } = input

  if (
    !UUID_PATTERN.test(input.productId) ||
    supplier.length > 120 ||
    !presentation || presentation.length > 120 ||
    notes.length > 500 ||
    (purchasedAt && (!/^\d{4}-\d{2}-\d{2}$/.test(purchasedAt) || !Number.isFinite(Date.parse(`${purchasedAt}T00:00:00Z`)))) ||
    !Number.isFinite(packages) || packages <= 0 || packages > MAX_NUMERIC ||
    !Number.isFinite(costPerPackage) || costPerPackage < 0 || costPerPackage > MAX_NUMERIC ||
    packages * costPerPackage > MAX_NUMERIC ||
    !Number.isFinite(unitsPerPackage) || unitsPerPackage <= 0 || unitsPerPackage > MAX_NUMERIC ||
    !Number.isFinite(packagingCostPerUnit) || packagingCostPerUnit < 0 || packagingCostPerUnit > MAX_NUMERIC
  ) {
    return { success: false, reason: 'invalid' as const }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, reason: 'unauthorized' as const }

  const { data: role } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()
  if (role?.role !== 'admin') return { success: false, reason: 'unauthorized' as const }

  const { data: product, error: productError } = await supabase
    .from('ice_creams')
    .select('id, name')
    .eq('id', input.productId)
    .maybeSingle()
  if (productError || !product) return { success: false, reason: 'product' as const }

  const basePayload = {
    purchased_at: purchasedAt || undefined,
    supplier,
    ice_cream_id: product.id,
    product_name: product.name,
    presentation,
    packages,
    cost_per_package: costPerPackage,
    units_per_package: unitsPerPackage,
    packaging_cost_per_unit: packagingCostPerUnit,
    notes,
    created_by: user.id,
  }

  let { error } = await supabase.from('purchases').insert(basePayload)

  // If total_cost is a regular NOT NULL column instead of a generated column, retry with calculated total_cost.
  if (error?.code === '23502' && error.message.toLowerCase().includes('total_cost')) {
    const retry = await supabase.from('purchases').insert({
      ...basePayload,
      total_cost: Number((packages * costPerPackage).toFixed(2)),
    })
    error = retry.error
  }

  if (error) {
    return {
      success: false,
      reason: 'save' as const,
      detail: error.code ? `Error ${error.code}: ${error.message}` : error.message,
    }
  }
  return { success: true as const }
}
