import { after } from 'next/server'
import { createServiceClient } from './supabase/server'
import { findLeadsByPhone } from './lead-phone'
import { COMPANY_NAME } from './site-config'
import { windowStart } from './whatsapp-window'
import { BULK_TEMPLATE_NAME, sendWhatsAppTemplate, sendWhatsAppText, whatsappCredentialsConfigured } from './whatsapp-bot'
import {
  WELCOME_WHATSAPP_KEY,
  WelcomeWhatsAppChannel,
  WelcomeWhatsAppConfig,
  firstNameOf,
  formatAutoWelcomeActivityText,
  normalizeWelcomeWhatsAppConfig,
  renderWelcomeWhatsAppMessage,
  shouldSendWelcomeWhatsApp,
} from './welcome-whatsapp'

const INBOUND_WINDOW_TYPES = ['whatsapp_in', 'whatsapp_message', 'incoming whatsapp', 'Incoming WhatsApp']

export async function loadWelcomeWhatsAppConfig(): Promise<WelcomeWhatsAppConfig> {
  const { data } = await createServiceClient()
    .from('crm_settings')
    .select('value')
    .eq('key', WELCOME_WHATSAPP_KEY)
    .maybeSingle()
  try {
    return normalizeWelcomeWhatsAppConfig(data?.value ? JSON.parse(data.value) : null)
  } catch {
    return normalizeWelcomeWhatsAppConfig(null)
  }
}

export async function loadCrmCompanyName(db = createServiceClient()): Promise<string> {
  const { data } = await db.from('crm_settings').select('value').eq('key', 'company_name').maybeSingle()
  return String(data?.value || '').trim() || COMPANY_NAME
}

export async function sendWelcomeWhatsAppToLead(
  leadId: string,
  explicitChannel?: WelcomeWhatsAppChannel
): Promise<{ sent: boolean; reason?: string; error?: string }> {
  if (!leadId) return { sent: false, reason: 'missing_lead' }
  if (!whatsappCredentialsConfigured()) return { sent: false, reason: 'not_configured' }

  const cfg = await loadWelcomeWhatsAppConfig()
  if (!cfg.enabled) return { sent: false, reason: 'disabled' }

  const db = createServiceClient()
  const { data: lead } = await db
    .from('leads')
    .select('id, name, phone, project, source_page, form_id')
    .eq('id', leadId)
    .maybeSingle()

  if (!lead) return { sent: false, reason: 'missing_lead' }

  const decision = shouldSendWelcomeWhatsApp(lead, cfg, explicitChannel)
  if ('reason' in decision) return { sent: false, reason: decision.reason }
  if (!decision.ok) return { sent: false, reason: 'blocked' }

  // Dedupe across sibling leads with the same phone number so a person is never welcomed twice,
  // and detect whether this phone already holds an open 24h free customer-service window.
  const siblings = await findLeadsByPhone(db, lead.phone, 'id', 50)
  const siblingIds = Array.from(new Set([lead.id, ...siblings.map((s) => s.id)]))

  const { data: recentWa } = await db
    .from('lead_activities')
    .select('lead_id, activity_type, metadata, created_at')
    .in('lead_id', siblingIds)
    .in('activity_type', ['whatsapp_out', 'whatsapp_failed', ...INBOUND_WINDOW_TYPES])
    .order('created_at', { ascending: false })
    .limit(50)

  const cutoffMs = windowStart().getTime()
  let hasOpenWindow = false

  for (const row of recentWa || []) {
    const meta = row.metadata && typeof row.metadata === 'object' ? (row.metadata as Record<string, any>) : {}
    if (meta._auto_welcome === true) {
      if (row.activity_type === 'whatsapp_out') return { sent: false, reason: 'already_welcomed' }
      if (row.lead_id === lead.id && row.activity_type === 'whatsapp_failed') return { sent: false, reason: 'already_attempted' }
    }
    const typeLower = String(row.activity_type || '').trim().toLowerCase()
    const isInbound =
      typeLower === 'whatsapp_in' ||
      typeLower === 'whatsapp_message' ||
      typeLower.includes('incoming whatsapp')
    if (isInbound && Date.parse(String(row.created_at || '')) >= cutoffMs) {
      hasOpenWindow = true
    }
  }

  const companyName = await loadCrmCompanyName(db)
  const firstName = firstNameOf(lead.name)
  const bodyText = renderWelcomeWhatsAppMessage(cfg, lead, companyName)
  const activityText = formatAutoWelcomeActivityText(firstName, bodyText)
  const to = decision.phoneKey.slice(1)
  const now = new Date().toISOString()

  const res = hasOpenWindow
    ? await sendWhatsAppText(to, activityText)
    : await sendWhatsAppTemplate(to, firstName, bodyText)

  const activityMeta = {
    _auto_welcome: true,
    channel: decision.channel,
    paid_template: !hasOpenWindow,
    template: hasOpenWindow ? null : BULK_TEMPLATE_NAME,
    source_page: lead.source_page || null,
  }

  if (res.ok) {
    await db.from('lead_activities').insert({
      lead_id: lead.id,
      activity_type: 'whatsapp_out',
      description: activityText,
      metadata: activityMeta,
      created_at: now,
    })
    return { sent: true }
  }

  await db.from('lead_activities').insert({
    lead_id: lead.id,
    activity_type: 'whatsapp_failed',
    description: res.error || 'Automatic WhatsApp welcome failed',
    metadata: { ...activityMeta, intended_message: activityText, error: res.error || null },
    created_at: now,
  })
  return { sent: false, error: res.error }
}

/** Runs after the response returns so Website, Meta and Add-Lead saves stay instant. */
export function queueWelcomeWhatsApp(
  leadId: string | null | undefined,
  channel?: WelcomeWhatsAppChannel
): void {
  if (!leadId) return
  after(() =>
    sendWelcomeWhatsAppToLead(leadId, channel).catch((err) => {
      console.error('[welcome-whatsapp] background send failed:', err)
    })
  )
}
