import { createServiceClient } from '@/lib/supabase/server'
import { KILL_SWITCH_KEY, defaultKillSwitches, normalizeKillSwitches, type KillSwitches, type SwitchKey } from '@/lib/kill-switch'

/** Server only. Reads the Kill Switches on every call, so a switch takes effect immediately. */

/** If the setting cannot be read, everything keeps running as normal (a settings glitch must never stop the business). */
export async function loadKillSwitches(db?: any): Promise<KillSwitches> {
  try {
    const { data, error } = await (db || createServiceClient()).from('crm_settings').select('value').eq('key', KILL_SWITCH_KEY).maybeSingle()
    if (error) return defaultKillSwitches()
    return normalizeKillSwitches(data?.value)
  } catch {
    return defaultKillSwitches()
  }
}

export async function isSwitchOn(key: SwitchKey, db?: any): Promise<boolean> {
  return (await loadKillSwitches(db))[key].on
}
