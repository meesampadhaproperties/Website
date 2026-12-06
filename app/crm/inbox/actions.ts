'use server'

import { createServiceClient } from '@/lib/supabase/server'
import { checkActionAccess } from '@/lib/auth/permissions'
import { getDayBoundsIst, getIstCurrentDateString, getIstDaysAgoDateString } from '@/lib/timezone'
import { isFollowUpActivity } from '@/lib/lead-status'
import {
  applyInboxSourceFilter,
  normalizeInboxSource,
  onlyMetaLeads,
  WHATSAPP_INBOUND_ACTIVITY_TYPES,
  type InboxSource,
} from '@/lib/lead-source'

export type InboxDateRange = 'all' | 'today' | 'yesterday' | '7d' | '30d'
export type { InboxSource }

/**
 * Finds lead IDs that received inbound WhatsApp bot messages even when their `source_page`
 * is not `whatsapp` (e.g. an existing Meta/website lead who later chatted on WhatsApp).
 * Bounded to keep PostgREST `id.in.(...)` URLs well within HTTP limits.
 */
async function getExtraWhatsAppLeadIds(
  supabase: ReturnType<typeof createServiceClient>,
  source: InboxSource
): Promise<string[]> {
  if (source === 'meta') return []
  try {
    const { data, error } = await supabase
      .from('lead_activities')
      .select('lead_id, leads!inner(source_page, form_id)')
      .in('activity_type', [...WHATSAPP_INBOUND_ACTIVITY_TYPES])
      .order('created_at', { ascending: false })
      .limit(1000)

    if (error || !data) return []

    const ids: string[] = []
    const seen = new Set<string>()
    for (const row of data as any[]) {
      const leadId = String(row.lead_id || '').trim()
      if (!leadId || seen.has(leadId)) continue
      const lead = Array.isArray(row.leads) ? row.leads[0] : row.leads
      const hasWaSource = String(lead?.source_page || '').toLowerCase().includes('whatsapp')
      if (hasWaSource) continue
      if (source === 'all' && lead?.form_id) continue
      seen.add(leadId)
      ids.push(leadId)
      if (ids.length >= 120) break
    }
    return ids
  } catch {
    return []
  }
}

/** IST-aligned UTC bounds for a date preset (null = no date filter) */
function getInboxDateBounds(range?: InboxDateRange): { startUtc: string; endUtc: string } | null {
  if (!range || range === 'all') return null
  const today = getIstCurrentDateString()
  const end = getDayBoundsIst(today).endUtc
  if (range === 'today') return { startUtc: getDayBoundsIst(today).startUtc, endUtc: end }
  if (range === 'yesterday') {
    const b = getDayBoundsIst(getIstDaysAgoDateString(1))
    return { startUtc: b.startUtc, endUtc: b.endUtc }
  }
  // Last N days INCLUDING today
  const days = range === '7d' ? 6 : 29
  return { startUtc: getDayBoundsIst(getIstDaysAgoDateString(days)).startUtc, endUtc: end }
}

export async function getInboxFilterOptions() {
  const auth = await checkActionAccess('inbox', 'view')
  if (!auth.authorized) return { projects: [], forms: [] }

  const supabase = createServiceClient() // guarded by checkActionAccess/requireAdmin above; tables are server-only

  const [{ data: projects }, { data: forms }, { data: leadForms }] = await Promise.all([
    // A lead's project is a Projects-page project (REQ-95)
    supabase.from('projects').select('id, name, client_name').eq('kind', 'workspace').order('name', { ascending: true }),
    supabase.from('meta_forms').select('id, form_id, name, project_id, project_name').order('name', { ascending: true }),
    onlyMetaLeads(supabase.from('leads').select('form_id')).limit(5000),
  ])

  // Only forms of an existing Meta client, or forms that actually have leads here.
  // Leftovers from a deleted/never-connected client are hidden.
  const usedFormIds = new Set((leadForms || []).map((l: any) => l.form_id))
  return {
    projects: projects || [],
    forms: (forms || []).filter((f: any) => f.project_id || usedFormIds.has(f.form_id))
  }
}

export async function getInboxLeadsWithActivity(
  page: number = 1,
  limit: number = 50,
  filters?: {
    project?: string,
    formId?: string,
    dateRange?: InboxDateRange,
    source?: InboxSource
  }
) {
  const auth = await checkActionAccess('inbox', 'view')
  if (!auth.authorized) return { data: [], count: 0, error: auth.error }

  const supabase = createServiceClient() // guarded by checkActionAccess/requireAdmin above; tables are server-only
  const from = (page - 1) * limit
  const to = from + limit - 1
  const source = normalizeInboxSource(filters?.source)
  const extraWhatsAppIds = await getExtraWhatsAppLeadIds(supabase, source)
  
  // Build query for inbox leads: Meta leads and WhatsApp leads (manual/website sources stay on Leads page)
  let query = applyInboxSourceFilter(supabase
    .from('leads')
    .select(`
      *,
      lead_activities (*)
    `, { count: 'exact' }), source, extraWhatsAppIds)

  // Apply project filter
  if (filters?.project && filters.project !== 'all') {
    query = query.eq('project', filters.project)
  }

  // Apply date range filter (IST calendar days)
  const bounds = getInboxDateBounds(filters?.dateRange)
  if (bounds) {
    query = query.gte('created_at', bounds.startUtc).lte('created_at', bounds.endUtc)
  }

  // Apply form filter (matches form_id column or source_page text; only applicable when not filtering to WhatsApp-only)
  // formId is interpolated into a PostgREST filter string: allow only plain identifiers (no , ( ) . : % injection)
  if (source !== 'whatsapp' && filters?.formId && filters.formId !== 'all' && /^[A-Za-z0-9_-]{1,64}$/.test(filters.formId)) {
    query = query.or(`form_id.eq.${filters.formId},source_page.ilike.%${filters.formId}%`)
  }

  // Latest enquiry first: a person who enquired again moves back to the top
  const { data, error, count } = await query
    .order('last_enquiry_at', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to)

  if (error) {
    console.error('Error fetching inbox leads:', error)
    return { data: [], count: 0, error: 'Failed to fetch inbox leads' }
  }

  // Ensure activities are ordered by created_at ascending (chronological) for each lead
  const formattedData = (data || []).map((lead: any) => {
    if (lead.lead_activities) {
      lead.lead_activities.sort((a: any, b: any) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
    }
    return lead
  })

  return { data: formattedData, count: count || 0, error: null }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getInboxLeadActivities(leadId: string) {
  const auth = await checkActionAccess('inbox', 'view')
  if (!auth.authorized) return { data: [], error: auth.error }
  if (!UUID_RE.test(String(leadId || ''))) return { data: [], error: 'Invalid lead.' }

  const supabase = createServiceClient() // guarded by checkActionAccess above; tables are server-only
  const { data, error } = await supabase
    .from('lead_activities')
    .select('*')
    .eq('lead_id', leadId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    console.error('Error fetching inbox lead activities:', error)
    return { data: [], error: 'Failed to fetch activities' }
  }

  return { data: data || [], error: null }
}

export async function getInboxAnalytics() {
  const auth = await checkActionAccess('inbox', 'view')
  if (!auth.authorized) return { totalLeads: 0, totalInteractions: 0, totalCallbacks: 0 }

  const supabase = createServiceClient() // guarded by checkActionAccess/requireAdmin above; tables are server-only
  
  // All Inbox leads (Meta + WhatsApp) to compute accurate analytics without pagination limits
  const extraWhatsAppIds = await getExtraWhatsAppLeadIds(supabase, 'all')
  const { data, count } = await applyInboxSourceFilter(supabase
    .from('leads')
    .select(`
      id,
      lead_activities ( activity_type )
    `, { count: 'exact' }), 'all', extraWhatsAppIds)

  if (!data) return { totalLeads: 0, totalInteractions: 0, totalCallbacks: 0 }

  // Customer interactions only: follow-up entries are CRM notes
  const totalInteractions = data.reduce((sum, lead) =>
    sum + (lead.lead_activities || []).filter((a: any) => !isFollowUpActivity(a.activity_type)).length, 0)
  const totalCallbacks = data.filter(lead => lead.lead_activities?.some((a: any) => a.activity_type === 'Requested Callback')).length

  return { totalLeads: count || 0, totalInteractions, totalCallbacks }
}

export async function getInboxUnreadCount(viewedIds: string[] = []) {
  try {
    // Sidebar badge: users without inbox access simply see 0
    const auth = await checkActionAccess('inbox', 'view')
    if (!auth.authorized) return 0

    const supabase = createServiceClient() // guarded by checkActionAccess/requireAdmin above; tables are server-only
    // Same scope as the Inbox: Meta and WhatsApp leads
    const extraWhatsAppIds = await getExtraWhatsAppLeadIds(supabase, 'all')
    const { data, error } = await applyInboxSourceFilter(supabase
      .from('leads')
      .select('id'), 'all', extraWhatsAppIds)
      .or('status.eq.new,status.is.null')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error || !data) return 0

    const viewedSet = new Set(viewedIds || [])
    const unread = data.filter(l => !viewedSet.has(l.id))
    return unread.length
  } catch (err) {
    console.error('Failed to get inbox unread count:', err)
    return 0
  }
}

/** IDs of every unread inquiry in the Inbox scope (for "Mark all as read"). Same rules as the badge count. */
export async function getInboxUnreadIds(): Promise<string[]> {
  try {
    const auth = await checkActionAccess('inbox', 'view')
    if (!auth.authorized) return []
    const supabase = createServiceClient()
    const extraWhatsAppIds = await getExtraWhatsAppLeadIds(supabase, 'all')
    const { data, error } = await applyInboxSourceFilter(supabase
      .from('leads')
      .select('id'), 'all', extraWhatsAppIds)
      .or('status.eq.new,status.is.null')
      .order('created_at', { ascending: false })
      .limit(2000)
    if (error || !data) return []
    return data.map((l: any) => String(l.id))
  } catch (err) {
    console.error('Failed to get unread inbox ids:', err)
    return []
  }
}

// Aliases for backwards compatibility
export const getWhatsappLeadsWithActivity = getInboxLeadsWithActivity
export const getWhatsappAnalytics = getInboxAnalytics
