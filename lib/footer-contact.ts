import { createServiceClient } from '@/lib/supabase/server'
import { SITE_CONTACT } from '@/lib/site-config'

import { FOOTER_CONTACT_KEY, MAX_ADDRESS, MAX_EMAILS, MAX_PHONES, type FooterContact } from '@/lib/footer-contact-config'

/** Website footer "Contact" block. Managed in CRM → Modules & Access → Footer Contact. Stored in crm_settings (server only). */
export * from '@/lib/footer-contact-config'

/** What the footer showed before this was configurable. Used until something is saved. */
export const DEFAULT_FOOTER_CONTACT: FooterContact = {
  address: SITE_CONTACT.address.lines.join('\n'),
  phones: [SITE_CONTACT.phone],
  emails: [...SITE_CONTACT.emails],
}

/** Reads a stored value; anything missing or broken falls back to the defaults. */
export function parseFooterContact(raw: unknown): FooterContact {
  try {
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!v || typeof v !== 'object') return DEFAULT_FOOTER_CONTACT
    const list = (x: unknown, max: number) => (Array.isArray(x) ? x.map((s) => String(s || '').trim()).filter(Boolean).slice(0, max) : [])
    return {
      address: String((v as any).address || '').trim().slice(0, MAX_ADDRESS),
      phones: list((v as any).phones, MAX_PHONES),
      emails: list((v as any).emails, MAX_EMAILS),
    }
  } catch {
    return DEFAULT_FOOTER_CONTACT
  }
}

/** For the public footer. Never throws: falls back to the defaults if the database is down. */
export async function loadFooterContact(): Promise<FooterContact> {
  try {
    const { data, error } = await createServiceClient().from('crm_settings').select('value').eq('key', FOOTER_CONTACT_KEY).maybeSingle()
    if (error || !data) return DEFAULT_FOOTER_CONTACT
    return parseFooterContact(data.value)
  } catch {
    return DEFAULT_FOOTER_CONTACT
  }
}
