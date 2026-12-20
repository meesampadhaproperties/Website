import { cache } from 'react'
import { createServiceClient } from '@/lib/supabase/server'
import { SITE_CONTACT, SOCIAL_LINKS } from '@/lib/site-config'
import {
  FOOTER_CONTACT_KEY, FOOTER_SOCIAL_KEY, MAX_ADDRESS, MAX_EMAILS, MAX_PHONES, SOCIAL_KEYS, cleanWebUrl,
  phoneHref, type FooterContact, type FooterSocial,
} from '@/lib/footer-contact-config'

/** Website footer settings (Contact, Google Maps link, Follow Us icons). Managed in CRM → Modules & Access. Stored in crm_settings (server only). */
export * from '@/lib/footer-contact-config'

/** What the footer showed before this was configurable. Used until something is saved. */
export const DEFAULT_FOOTER_CONTACT: FooterContact = {
  address: SITE_CONTACT.address.lines.join('\n'),
  phones: [],
  emails: [...SITE_CONTACT.emails],
  mapsUrl: '',
}

/** The profiles that were hard-coded before, switched on. LinkedIn starts empty. */
export const DEFAULT_FOOTER_SOCIAL: FooterSocial = {
  instagram: { url: SOCIAL_LINKS.instagram || '', enabled: Boolean(SOCIAL_LINKS.instagram) },
  facebook: { url: SOCIAL_LINKS.facebook || '', enabled: Boolean(SOCIAL_LINKS.facebook) },
  linkedin: { url: '', enabled: false },
  youtube: { url: SOCIAL_LINKS.youtube || '', enabled: Boolean(SOCIAL_LINKS.youtube) },
}

const asObject = (raw: unknown): any => {
  const v = typeof raw === 'string' ? JSON.parse(raw) : raw
  return v && typeof v === 'object' ? v : null
}

/** Reads a stored value; anything missing or broken falls back to the defaults. */
export function parseFooterContact(raw: unknown): FooterContact {
  try {
    const v = asObject(raw)
    if (!v) return DEFAULT_FOOTER_CONTACT
    const list = (x: unknown, max: number) => (Array.isArray(x) ? x.map((s) => String(s || '').trim()).filter(Boolean).slice(0, max) : [])
    return {
      address: String(v.address || '').trim().slice(0, MAX_ADDRESS),
      phones: list(v.phones, MAX_PHONES),
      emails: list(v.emails, MAX_EMAILS),
      mapsUrl: cleanWebUrl(v.mapsUrl) || '',
    }
  } catch {
    return DEFAULT_FOOTER_CONTACT
  }
}

export function parseFooterSocial(raw: unknown): FooterSocial {
  try {
    const v = asObject(raw)
    if (!v) return DEFAULT_FOOTER_SOCIAL
    const out = {} as FooterSocial
    for (const k of SOCIAL_KEYS) out[k] = { url: cleanWebUrl(v[k]?.url) || '', enabled: Boolean(v[k]?.enabled) }
    return out
  } catch {
    return DEFAULT_FOOTER_SOCIAL
  }
}

async function readSetting<T>(key: string, parse: (raw: unknown) => T, fallback: T): Promise<T> {
  try {
    const { data, error } = await createServiceClient().from('crm_settings').select('value').eq('key', key).maybeSingle()
    if (error || !data) return fallback
    return parse(data.value)
  } catch {
    return fallback
  }
}

/** For the public footer. Never throws: falls back to the defaults if the database is down. */
export const loadFooterContact = cache(() => readSetting(FOOTER_CONTACT_KEY, parseFooterContact, DEFAULT_FOOTER_CONTACT))
export const loadFooterSocial = () => readSetting(FOOTER_SOCIAL_KEY, parseFooterSocial, DEFAULT_FOOTER_SOCIAL)

/** The primary phone number (the first one in Modules → Footer Contact). Used by every Call button on the website and the WhatsApp bot. */
/** null when no number is saved: the Call buttons are then hidden. */
export async function loadPrimaryPhone(): Promise<{ phone: string; href: string } | null> {
  const phone = (await loadFooterContact()).phones[0]
  return phone ? { phone, href: phoneHref(phone) } : null
}
