'use server'

import { revalidatePath } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'
import { checkActionAccess } from '@/lib/auth/permissions'
import { loadBudgets } from '@/lib/lead-budget'

/** Modules → Budget. Managing = Super Admin; reading = anyone with Leads access. */

export interface Budget { id: string; name: string; sort_order: number }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function refresh() { revalidatePath('/crm/modules'); revalidatePath('/crm/leads') }

/** Budget names for the lead form dropdown. */
export async function getBudgetOptions(): Promise<string[]> {
  const auth = await checkActionAccess('leads', 'view')
  if (!auth.authorized) return []
  return loadBudgets(createServiceClient())
}

export async function getBudgetsAdmin(): Promise<{ data: Budget[]; error?: string }> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { data: [], error: auth.error }
  const { data, error } = await createServiceClient().from('lead_budgets').select('id, name, sort_order').order('sort_order', { ascending: true }).order('name', { ascending: true })
  return { data: (data || []) as Budget[], error: error?.message }
}

const cleanName = (n: string) => String(n || '').replace(/\s+/g, ' ').trim()

export async function addBudget(name: string): Promise<{ success: boolean; data?: Budget; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  const n = cleanName(name)
  if (!n || n.length > 40) return { success: false, error: 'Use 1 to 40 characters, e.g. 5-10 Lakhs.' }
  const db = createServiceClient()
  const { data: last } = await db.from('lead_budgets').select('sort_order').order('sort_order', { ascending: false }).limit(1)
  const { data, error } = await db.from('lead_budgets').insert({ name: n, sort_order: (last?.[0]?.sort_order || 0) + 1 }).select('id, name, sort_order').single()
  if (error) return { success: false, error: /duplicate|unique/i.test(error.message) ? `"${n}" already exists.` : error.message }
  refresh()
  return { success: true, data: data as Budget }
}

export async function renameBudget(id: string, name: string): Promise<{ success: boolean; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  const n = cleanName(name)
  if (!UUID_RE.test(String(id || ''))) return { success: false, error: 'Invalid budget.' }
  if (!n || n.length > 40) return { success: false, error: 'Use 1 to 40 characters, e.g. 5-10 Lakhs.' }
  const db = createServiceClient()
  const { data: old } = await db.from('lead_budgets').select('name').eq('id', id).maybeSingle()
  const { error } = await db.from('lead_budgets').update({ name: n }).eq('id', id)
  if (error) return { success: false, error: /duplicate|unique/i.test(error.message) ? `"${n}" already exists.` : error.message }
  // Leads keep pointing at the renamed budget
  if (old?.name && old.name !== n) await db.from('leads').update({ budget: n }).eq('budget', old.name)
  refresh()
  return { success: true }
}

/** Deleting a budget leaves existing leads' value as text (shown as "not in list" until changed). */
export async function deleteBudget(id: string): Promise<{ success: boolean; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  if (!UUID_RE.test(String(id || ''))) return { success: false, error: 'Invalid budget.' }
  const { error } = await createServiceClient().from('lead_budgets').delete().eq('id', id)
  if (error) return { success: false, error: error.message }
  refresh()
  return { success: true }
}
