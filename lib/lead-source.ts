/**
 * Lead source rules (REQ-94). Shared by client and server.
 * - Manually added leads pick a source from Modules → Lead Sources (the source KEY is stored,
 *   which is what the Leads filters and reports match on).
 * - Leads captured automatically (Meta) keep their source: it is locked when editing.
 */

export interface LeadSourceOption {
  key: string
  name: string
}

/** Sources used when the lead_sources table is empty or missing. */
export const FALLBACK_SOURCE_KEYS: readonly string[] = ['meta', 'website', 'whatsapp']

/**
 * Inbox = Meta leads + WhatsApp leads.
 * - Meta leads carry a `form_id` (new Meta leads, and existing leads that later submit a Meta form).
 * - WhatsApp leads carry `source_page` matching `whatsapp` (from the WhatsApp bot or manual/import),
 *   or have inbound WhatsApp chat activities recorded on their lead.
 * Manually added and website leads without either stay on the Leads page (REQ-98).
 */
export function onlyMetaLeads<Q>(query: Q): Q {
  return (query as any).not('form_id', 'is', null)
}

export type InboxSource = 'all' | 'meta' | 'whatsapp'

export const INBOX_SOURCE_OPTIONS: ReadonlyArray<{ value: InboxSource; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'meta', label: 'Meta' },
  { value: 'whatsapp', label: 'WhatsApp' },
]

/** Inbound WhatsApp activity types stored on lead_activities (current bot + older bot). */
export const WHATSAPP_INBOUND_ACTIVITY_TYPES: readonly string[] = [
  'whatsapp_in',
  'whatsapp_message',
  'Incoming WhatsApp',
]

export function normalizeInboxSource(value?: string | null): InboxSource {
  const v = String(value || '').trim().toLowerCase()
  if (v === 'meta' || v === 'whatsapp') return v
  return 'all'
}

export function isWhatsAppLead(
  lead: {
    source_page?: string | null
    has_whatsapp?: boolean
    lead_activities?: Array<{ activity_type?: string | null }> | null
  } | null | undefined
): boolean {
  if (!lead) return false
  if (lead.has_whatsapp === true) return true
  if (String(lead.source_page || '').toLowerCase().includes('whatsapp')) return true
  return (lead.lead_activities || []).some((a) => {
    const t = String(a?.activity_type || '').trim().toLowerCase()
    return t === 'whatsapp_in' || t === 'whatsapp_message' || t.includes('incoming whatsapp')
  })
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Applies the Inbox source scope/filter to a Supabase `leads` query.
 * `extraLeadIds` holds UUIDs of leads with non-WhatsApp `source_page` that received inbound WhatsApp chat.
 */
export function applyInboxSourceFilter<Q>(
  query: Q,
  source: InboxSource = 'all',
  extraLeadIds: readonly string[] = []
): Q {
  const safeIds = extraLeadIds.filter((id) => UUID_RE.test(String(id || '')))
  if (source === 'meta') {
    return onlyMetaLeads(query)
  }
  if (source === 'whatsapp') {
    if (safeIds.length > 0) {
      return (query as any).or(`source_page.ilike.%whatsapp%,id.in.(${safeIds.join(',')})`)
    }
    return (query as any).ilike('source_page', '%whatsapp%')
  }
  const parts = ['form_id.not.is.null', 'source_page.ilike.%whatsapp%']
  if (safeIds.length > 0) parts.push(`id.in.(${safeIds.join(',')})`)
  return (query as any).or(parts.join(','))
}

/** True for leads the CRM captured itself (Meta Lead Ads), whose source must not be edited. */
export function isAutoCapturedLead(sourcePage?: string | null, formId?: string | null): boolean {
  if (String(formId || '').trim()) return true
  return /^meta[_:]/i.test(String(sourcePage || '').trim())
}

/** The source option a stored value matches (case-insensitive key match), if any. */
export function matchSourceOption<T extends LeadSourceOption>(value: string | null | undefined, options: T[]): T | undefined {
  const v = String(value || '').trim().toLowerCase()
  if (!v) return undefined
  return options.find((o) => String(o.key || '').trim().toLowerCase() === v)
}

/** Display name for a stored source: the configured name for a known key, else the raw value. */
export function sourceLabel(value: string | null | undefined, options: LeadSourceOption[]): string {
  return matchSourceOption(value, options)?.name || String(value || '').trim()
}

export type ResolvedSource =
  | { ok: true; locked: true }
  | { ok: true; locked: false; source: string }
  | { ok: false; error: string }

/**
 * Decides what source_page to save.
 * - Editing an auto-captured lead: locked (keep what is stored).
 * - Otherwise the submitted value must be a configured source key, or (when editing) the
 *   lead's current value unchanged, so older free-text sources are not silently wiped.
 */
export function resolveLeadSource(
  submitted: string | null | undefined,
  current: { source_page?: string | null; form_id?: string | null } | null,
  allowedKeys: readonly string[]
): ResolvedSource {
  if (current && isAutoCapturedLead(current.source_page, current.form_id)) return { ok: true, locked: true }

  const value = String(submitted || '').trim()
  if (!value) return { ok: false, error: 'Please choose a source.' }

  const key = allowedKeys.find((k) => k.trim().toLowerCase() === value.toLowerCase())
  if (key) return { ok: true, locked: false, source: key.trim() }

  if (current && value === String(current.source_page || '').trim()) return { ok: true, locked: false, source: value }

  return { ok: false, error: 'Please choose a source from the list. New sources are added in Modules → Lead Sources.' }
}
