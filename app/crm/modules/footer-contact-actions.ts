'use server'

import { revalidatePath } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'
import { checkActionAccess } from '@/lib/auth/permissions'
import {
  FOOTER_CONTACT_KEY, FOOTER_SOCIAL_KEY, MAX_ADDRESS, MAX_EMAILS, MAX_PHONES, SOCIAL_KEYS, SOCIAL_LABELS, cleanWebUrl,
  loadFooterContact, loadFooterSocial, type FooterContact, type FooterSocial,
} from '@/lib/footer-contact'

/** Modules → Footer Contact (address, phones, emails, Google Maps link) and Social Links (Follow Us icons). */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function store(key: string, value: unknown): Promise<string | null> {
  const { error } = await createServiceClient().from('crm_settings')
    .upsert({ key, value: JSON.stringify(value), updated_at: new Date().toISOString() })
  if (error) return error.message
  // The footer is on every public page
  revalidatePath('/', 'layout')
  revalidatePath('/crm/modules')
  return null
}

export async function getFooterContactAdmin(): Promise<{ data: FooterContact | null; error?: string }> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { data: null, error: auth.error }
  return { data: await loadFooterContact() }
}

export async function saveFooterContact(input: FooterContact): Promise<{ success: boolean; data?: FooterContact; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }

  const address = String(input?.address || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n')
  const phones = (input?.phones || []).map((p) => String(p || '').trim()).filter(Boolean)
  const emails = (input?.emails || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean)
  const rawMaps = String(input?.mapsUrl || '').trim()
  const mapsUrl = rawMaps ? cleanWebUrl(rawMaps) : ''

  if (address.length > MAX_ADDRESS) return { success: false, error: `Address: keep it under ${MAX_ADDRESS} characters.` }
  if (phones.length > MAX_PHONES) return { success: false, error: `Phone numbers: at most ${MAX_PHONES}.` }
  if (emails.length > MAX_EMAILS) return { success: false, error: `Emails: at most ${MAX_EMAILS}.` }
  for (const p of phones) {
    const digits = p.replace(/\D/g, '')
    if (!/^[\d+\s()-]+$/.test(p) || digits.length < 10 || digits.length > 13) return { success: false, error: `"${p}" is not a valid phone number, e.g. +91 98765 43210.` }
  }
  for (const e of emails) if (!EMAIL_RE.test(e) || e.length > 120) return { success: false, error: `"${e}" is not a valid email address.` }
  if (new Set(phones.map((p) => p.replace(/\D/g, ''))).size !== phones.length) return { success: false, error: 'The same phone number is added twice.' }
  if (new Set(emails).size !== emails.length) return { success: false, error: 'The same email is added twice.' }
  if (mapsUrl === null || mapsUrl.length > 1000) return { success: false, error: 'Google Maps link: paste the full link, e.g. https://maps.app.goo.gl/...' }

  const saved: FooterContact = { address, phones, emails, mapsUrl }
  const err = await store(FOOTER_CONTACT_KEY, saved)
  return err ? { success: false, error: err } : { success: true, data: saved }
}

export async function getFooterSocialAdmin(): Promise<{ data: FooterSocial | null; error?: string }> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { data: null, error: auth.error }
  return { data: await loadFooterSocial() }
}

export async function saveFooterSocial(input: FooterSocial): Promise<{ success: boolean; data?: FooterSocial; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  const saved = {} as FooterSocial
  for (const k of SOCIAL_KEYS) {
    const raw = String(input?.[k]?.url || '').trim()
    const url = raw ? cleanWebUrl(raw) : ''
    if (url === null || url.length > 500) return { success: false, error: `${SOCIAL_LABELS[k]}: enter a full link, e.g. https://www.${k}.com/yourpage` }
    saved[k] = { url, enabled: Boolean(input?.[k]?.enabled) }
  }
  const err = await store(FOOTER_SOCIAL_KEY, saved)
  return err ? { success: false, error: err } : { success: true, data: saved }
}
