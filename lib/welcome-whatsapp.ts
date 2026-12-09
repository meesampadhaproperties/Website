import { phoneMatchKey } from './lead-phone'
import { COMPANY_NAME, DEFAULT_COMPANY_NAME } from './site-config'

/**
 * Automatic WhatsApp bot welcome for non-WhatsApp leads (ON/OFF setting only).
 * Pure: safe on client and server.
 */

export const WELCOME_WHATSAPP_KEY = 'welcome_whatsapp'

export interface WelcomeWhatsAppConfig {
  enabled: boolean
}

export const DEFAULT_WELCOME_WHATSAPP: WelcomeWhatsAppConfig = {
  enabled: false,
}

const cleanField = (value: string, maxLen: number) =>
  value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, maxLen)

export function firstNameOf(name?: string | null): string {
  const first = String(name || '').trim().split(/\s+/)[0] || ''
  return cleanField(first, 60) || 'there'
}

export function isWhatsAppSourcePage(sourcePage?: string | null): boolean {
  return String(sourcePage || '').toLowerCase().includes('whatsapp')
}

export function normalizeWelcomeWhatsAppConfig(raw: unknown): WelcomeWhatsAppConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
  return { enabled: Boolean(r.enabled) }
}

export type WelcomeWhatsAppDecision =
  | { ok: true; phoneKey: string }
  | { ok: false; reason: 'disabled' | 'no_phone' | 'whatsapp_source' }

export function shouldSendWelcomeWhatsApp(
  lead: { phone?: string | null; source_page?: string | null },
  cfg: WelcomeWhatsAppConfig
): WelcomeWhatsAppDecision {
  if (!cfg.enabled) return { ok: false, reason: 'disabled' }
  if (isWhatsAppSourcePage(lead.source_page)) return { ok: false, reason: 'whatsapp_source' }
  const phoneKey = phoneMatchKey(lead.phone)
  if (!phoneKey) return { ok: false, reason: 'no_phone' }
  return { ok: true, phoneKey }
}

/** Single-line message for Meta template parameter {{2}}. The template has no buttons, so it asks the customer to reply; their reply opens the chat and the bot answers with the menu. */
export function botWelcomeTemplateBody(companyName?: string | null): string {
  const company = cleanField(String(companyName || ''), 80) || COMPANY_NAME || DEFAULT_COMPANY_NAME
  return `Thanks for your interest in ${company}! 🏡 Reply "Hi" to explore our projects and get their details.`
}

export function formatAutoWelcomeActivityText(firstName: string, bodyText: string): string {
  return `Hello ${cleanField(firstName, 60) || 'there'}, ${cleanField(bodyText, 900)}`
}
