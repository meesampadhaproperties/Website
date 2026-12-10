'use server'

import { revalidatePath } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'
import { checkActionAccess } from '@/lib/auth/permissions'
import { FOOTER_CONTACT_KEY, MAX_ADDRESS, MAX_EMAILS, MAX_PHONES, loadFooterContact, type FooterContact } from '@/lib/footer-contact'

/** Modules → Footer Contact: address (one), phone numbers (max 2), emails (max 3) in the website footer. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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

  if (address.length > MAX_ADDRESS) return { success: false, error: `Address: keep it under ${MAX_ADDRESS} characters.` }
  if (phones.length > MAX_PHONES) return { success: false, error: `Phone numbers: at most ${MAX_PHONES}.` }
  if (emails.length > MAX_EMAILS) return { success: false, error: `Emails: at most ${MAX_EMAILS}.` }
  for (const p of phones) {
    const digits = p.replace(/\D/g, '')
    if (!/^[\d+\s()-]+$/.test(p) || digits.length < 10 || digits.length > 13) return { success: false, error: `"${p}" is not a valid phone number, e.g. +91 8977036622.` }
  }
  for (const e of emails) if (!EMAIL_RE.test(e) || e.length > 120) return { success: false, error: `"${e}" is not a valid email address.` }
  if (new Set(phones.map((p) => p.replace(/\D/g, ''))).size !== phones.length) return { success: false, error: 'The same phone number is added twice.' }
  if (new Set(emails).size !== emails.length) return { success: false, error: 'The same email is added twice.' }

  const saved: FooterContact = { address, phones, emails }
  const { error } = await createServiceClient().from('crm_settings')
    .upsert({ key: FOOTER_CONTACT_KEY, value: JSON.stringify(saved), updated_at: new Date().toISOString() })
  if (error) return { success: false, error: error.message }
  // The footer is on every public page
  revalidatePath('/', 'layout')
  revalidatePath('/crm/modules')
  return { success: true, data: saved }
}
