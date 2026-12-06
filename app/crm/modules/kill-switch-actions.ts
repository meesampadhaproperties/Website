'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { runLeadReconcile, catchUpDays } from '@/lib/meta-reconcile'
import { createServiceClient } from '@/lib/supabase/server'
import { checkActionAccess, getCachedAuthSession } from '@/lib/auth/permissions'
import { loadKillSwitches } from '@/lib/kill-switch-server'
import { KILL_SWITCH_KEY, REASON_MAX, SWITCH_KEYS, normalizeKillSwitches, offSwitches, type KillSwitches, type SwitchKey } from '@/lib/kill-switch'

/** Modules → Kill Switches. Changing = Super Admin (Modules access). The banner status is readable by any signed-in user. */

export interface KillSwitchLogRow { id: string; switch_key: string; turned_on: boolean; reason: string | null; changed_by_name: string | null; created_at: string }

/** For the red banner and greyed buttons: which switches are off, and why. */
export async function getKillSwitchStatus(): Promise<{ off: { key: SwitchKey; reason: string | null }[] }> {
  const session = await getCachedAuthSession()
  if (!session.user) return { off: [] }
  const s = await loadKillSwitches()
  return { off: offSwitches(s).map((key) => ({ key, reason: s[key].reason })) }
}

export async function getKillSwitchAdmin(): Promise<{ data: KillSwitches | null; log: KillSwitchLogRow[]; error?: string }> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { data: null, log: [], error: auth.error }
  const db = createServiceClient()
  const [data, { data: log }] = await Promise.all([
    loadKillSwitches(db),
    db.from('kill_switch_log').select('id, switch_key, turned_on, reason, changed_by_name, created_at').order('created_at', { ascending: false }).limit(10),
  ])
  return { data, log: (log || []) as KillSwitchLogRow[] }
}

export async function setKillSwitch(key: string, on: boolean, reason?: string): Promise<{ success: boolean; data?: KillSwitches; catchUpDays?: number; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  if (!(SWITCH_KEYS as readonly string[]).includes(key)) return { success: false, error: 'Unknown switch.' }
  const k = key as SwitchKey
  const why = on ? null : String(reason || '').trim().slice(0, REASON_MAX) || null

  const db = createServiceClient()
  const { data: prof } = await db.from('profiles').select('name, email').eq('id', auth.user?.id).maybeSingle()
  const by = String(prof?.name || '').trim() || prof?.email || auth.user?.email || 'Unknown user'
  const now = new Date().toISOString()

  // Save only this switch. If someone else saves at the same moment, read again and retry (nobody's change is lost).
  let saved: KillSwitches | null = null
  let before: KillSwitches | null = null
  for (let attempt = 0; attempt < 4 && !saved; attempt++) {
    const { data: row } = await db.from('crm_settings').select('value, updated_at').eq('key', KILL_SWITCH_KEY).maybeSingle()
    const current = normalizeKillSwitches(row?.value)
    const next: KillSwitches = { ...current, [k]: { on, changedAt: now, changedBy: by, reason: why } }
    const value = JSON.stringify(next)
    if (!row) {
      const { error } = await db.from('crm_settings').insert({ key: KILL_SWITCH_KEY, value, updated_at: now })
      if (!error) { saved = next; before = current }
    } else {
      const { data: upd, error } = await db.from('crm_settings').update({ value, updated_at: now }).eq('key', KILL_SWITCH_KEY).eq('updated_at', row.updated_at).select('key')
      if (!error && upd && upd.length > 0) { saved = next; before = current }
    }
  }
  if (!saved || !before) return { success: false, error: 'Could not save. Please try again.' }
  const next = saved

  await db.from('kill_switch_log').insert({ switch_key: k, turned_on: on, reason: why, changed_by: auth.user?.id || null, changed_by_name: by })
  revalidatePath('/crm/modules')

  // CRM switched back on: collect the Meta leads that arrived while it was off (in the background)
  let catchUpDaysBack: number | undefined
  if (k === 'crm' && on && !before.crm.on) {
    catchUpDaysBack = catchUpDays(before.crm.changedAt)
    after(async () => { try { await runLeadReconcile(createServiceClient(), catchUpDaysBack as number) } catch (e) { console.error('[Kill Switch] catch-up failed:', e) } })
  }
  return { success: true, data: next, catchUpDays: catchUpDaysBack }
}
