/** Budgets from Modules → Budget (e.g. "5-10 Lakhs"), for the lead form dropdown. Server-only (takes a service client). */
export async function loadBudgets(db: any): Promise<string[]> {
  const { data } = await db.from('lead_budgets').select('name').order('sort_order', { ascending: true }).order('name', { ascending: true })
  return (data || []).map((r: any) => String(r.name || '').trim()).filter(Boolean)
}

export const KEEP_BUDGET = '__keep__'

/**
 * Reads the Budget field of the lead form. Empty = not set (null). KEEP_BUDGET = leave an older value unchanged.
 * Anything else must be one of the configured budgets.
 */
export function resolveBudget(raw: string, allowed: string[]): { value: string | null } | { keep: true } | { error: string } {
  const v = String(raw || '').trim()
  if (!v) return { value: null }
  if (v === KEEP_BUDGET) return { keep: true }
  const hit = allowed.find((a) => a.toLowerCase() === v.toLowerCase())
  return hit ? { value: hit } : { error: 'Please choose a budget from the list (Modules → Budget).' }
}
