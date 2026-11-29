import { phoneMatchKey } from './lead-phone'
import { isAutoCapturedLead } from './lead-source'
import { COMPANY_NAME, DEFAULT_COMPANY_NAME } from './site-config'

/**
 * Automatic WhatsApp welcome configuration and rendering for non-WhatsApp leads.
 * Pure: safe on client and server.
 */

export const WELCOME_WHATSAPP_KEY = 'welcome_whatsapp'
export const WELCOME_WHATSAPP_MAX_CHARS = 900

export type WelcomeWhatsAppChannel = 'website' | 'meta' | 'manual'

export interface WelcomeWhatsAppSources {
  website: boolean
  meta: boolean
  manual: boolean
}

export interface WelcomeWhatsAppConfig {
  enabled: boolean
  message: string
  sources: WelcomeWhatsAppSources
}

export const DEFAULT_WELCOME_WHATSAPP_MESSAGE =
  'Thank you for your enquiry with {company} regarding {project}. Our team has received your details and will connect with you shortly.'

export const DEFAULT_WELCOME_WHATSAPP: WelcomeWhatsAppConfig = {
  enabled: false,
  message: DEFAULT_WELCOME_WHATSAPP_MESSAGE,
  sources: {
    website: true,
    meta: true,
    manual: true,
  },
}

const cleanTemplateField = (value: string, maxLen: number) =>
  value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, maxLen)

export function firstNameOf(name?: string | null): string {
  const first = String(name || '').trim().split(/\s+/)[0] || ''
  return cleanTemplateField(first, 60) || 'there'
}

export function isWhatsAppSourcePage(sourcePage?: string | null): boolean {
  return String(sourcePage || '').toLowerCase().includes('whatsapp')
}

export function normalizeWelcomeWhatsAppConfig(raw: unknown): WelcomeWhatsAppConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
  const src = (r.sources && typeof r.sources === 'object' ? r.sources : {}) as Record<string, any>
  const rawMessage = typeof r.message === 'string' ? r.message.replace(/\r\n/g, '\n').trim() : ''

  return {
    enabled: Boolean(r.enabled),
    message: (rawMessage || DEFAULT_WELCOME_WHATSAPP_MESSAGE).slice(0, WELCOME_WHATSAPP_MAX_CHARS),
    sources: {
      website: src.website === undefined ? true : Boolean(src.website),
      meta: src.meta === undefined ? true : Boolean(src.meta),
      manual: src.manual === undefined ? true : Boolean(src.manual),
    },
  }
}

export function resolveWelcomeWhatsAppChannel(
  lead: { source_page?: string | null; form_id?: string | null },
  explicitChannel?: WelcomeWhatsAppChannel
): WelcomeWhatsAppChannel | 'whatsapp' {
  // Leads originating from WhatsApp already get interactive replies from the bot — never double-message them
  if (isWhatsAppSourcePage(lead.source_page)) return 'whatsapp'
  if (explicitChannel === 'website' || explicitChannel === 'meta' || explicitChannel === 'manual') {
    return explicitChannel
  }
  if (isAutoCapturedLead(lead.source_page, lead.form_id)) return 'meta'
  if (String(lead.source_page || '').trim().toLowerCase() === 'website') return 'website'
  return 'manual'
}

export type WelcomeWhatsAppDecision =
  | { ok: true; channel: WelcomeWhatsAppChannel; phoneKey: string }
  | { ok: false; reason: 'disabled' | 'no_phone' | 'whatsapp_source' | 'source_disabled' }

export function shouldSendWelcomeWhatsApp(
  lead: { phone?: string | null; source_page?: string | null; form_id?: string | null },
  cfg: WelcomeWhatsAppConfig,
  explicitChannel?: WelcomeWhatsAppChannel
): WelcomeWhatsAppDecision {
  if (!cfg.enabled) return { ok: false, reason: 'disabled' }
  const phoneKey = phoneMatchKey(lead.phone)
  if (!phoneKey) return { ok: false, reason: 'no_phone' }
  const channel = resolveWelcomeWhatsAppChannel(lead, explicitChannel)
  if (channel === 'whatsapp') return { ok: false, reason: 'whatsapp_source' }
  if (!cfg.sources[channel]) return { ok: false, reason: 'source_disabled' }
  return { ok: true, channel, phoneKey }
}

export function renderWelcomeWhatsAppMessage(
  cfg: WelcomeWhatsAppConfig,
  lead: { name?: string | null; project?: string | null },
  companyName?: string | null
): string {
  const firstName = firstNameOf(lead.name)
  const fullName = cleanTemplateField(String(lead.name || ''), 100) || 'there'
  const project = cleanTemplateField(String(lead.project || ''), 120) || 'our projects'
  const company = cleanTemplateField(String(companyName || ''), 80) || COMPANY_NAME || DEFAULT_COMPANY_NAME

  const replaced = String(cfg.message || DEFAULT_WELCOME_WHATSAPP_MESSAGE)
    .replace(/\{name\}/gi, firstName)
    .replace(/\{full_name\}/gi, fullName)
    .replace(/\{project\}/gi, project)
    .replace(/\{company\}/gi, company)

  return cleanTemplateField(replaced, WELCOME_WHATSAPP_MAX_CHARS) || cleanTemplateField(DEFAULT_WELCOME_WHATSAPP_MESSAGE.replace(/\{company\}/gi, company).replace(/\{project\}/gi, project), WELCOME_WHATSAPP_MAX_CHARS)
}

export function formatAutoWelcomeActivityText(firstName: string, bodyText: string): string {
  return `Hello ${cleanTemplateField(firstName, 60) || 'there'}, ${cleanTemplateField(bodyText, WELCOME_WHATSAPP_MAX_CHARS)}`
}
