/**
 * Kill Switches (Modules): four separate on/off switches. Pure types and helpers, safe for client and server.
 * Saved in crm_settings under KILL_SWITCH_KEY. The server reads them in lib/kill-switch-server.ts.
 */
export const KILL_SWITCH_KEY = 'kill_switches'
export const REASON_MAX = 200

export const SWITCH_KEYS = ['crm', 'whatsapp', 'email', 'sms'] as const
export type SwitchKey = (typeof SWITCH_KEYS)[number]

export interface SwitchState {
  on: boolean
  changedAt: string | null
  changedBy: string | null
  reason: string | null
}
export type KillSwitches = Record<SwitchKey, SwitchState>

export const SWITCH_INFO: Record<SwitchKey, { label: string; title: string; whenOff: string; whenOn: string }> = {
  crm: {
    label: 'CRM',
    title: 'CRM: incoming leads',
    whenOn: 'New leads from Meta ads, WhatsApp and the website are saved.',
    whenOff: 'No new leads are accepted from Meta, WhatsApp or the website. Staff can still work on existing leads and add leads by hand.',
  },
  whatsapp: {
    label: 'WhatsApp',
    title: 'WhatsApp: outgoing messages',
    whenOn: 'The bot replies and the CRM can send WhatsApp messages and reports.',
    whenOff: 'Incoming messages are still received and saved. The bot does not reply, and no WhatsApp message, welcome message or report is sent.',
  },
  email: {
    label: 'Email',
    title: 'Email: outgoing emails',
    whenOn: 'The CRM can send emails: Bulk Sender, welcome emails and reports.',
    whenOff: 'No email is sent from the CRM (Bulk Sender, welcome emails, emailed reports). Staff login and password emails still work.',
  },
  sms: {
    label: 'SMS',
    title: 'SMS: outgoing messages (coming later)',
    whenOn: 'SMS can be sent once SMS is enabled for this CRM.',
    whenOff: 'No SMS is sent. SMS is disabled for now, so this switch has no effect yet.',
  },
}

const str = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

export function defaultKillSwitches(): KillSwitches {
  const on = (): SwitchState => ({ on: true, changedAt: null, changedBy: null, reason: null })
  return { crm: on(), whatsapp: on(), email: on(), sms: on() }
}

/** Reads the saved value (JSON text or object). Anything missing or unreadable means ON (normal running). */
export function normalizeKillSwitches(raw: unknown): KillSwitches {
  let obj: any = raw
  if (typeof raw === 'string') { try { obj = JSON.parse(raw) } catch { obj = null } }
  const out = defaultKillSwitches()
  if (!obj || typeof obj !== 'object') return out
  for (const k of SWITCH_KEYS) {
    const s = obj[k]
    if (!s || typeof s !== 'object') continue
    out[k] = { on: s.on !== false, changedAt: str(s.changedAt, 40), changedBy: str(s.changedBy, 120), reason: str(s.reason, REASON_MAX) }
  }
  return out
}

export const switchedOffMessage = (key: SwitchKey): string => `${SWITCH_INFO[key].label} is switched off (Modules → Kill Switches).`

export const offSwitches = (s: KillSwitches): SwitchKey[] => SWITCH_KEYS.filter((k) => !s[k].on)
