'use server'

import { checkActionAccess } from '@/lib/auth/permissions'
import { createServiceClient } from '@/lib/supabase/server'
import { phoneMatchKey } from '@/lib/lead-phone'
import { BULK_TEMPLATE_NAME, sendWhatsAppTemplate, whatsappCredentialsConfigured } from '@/lib/whatsapp-bot'
import {
  WELCOME_WHATSAPP_KEY,
  WelcomeWhatsAppConfig,
  firstNameOf,
  normalizeWelcomeWhatsAppConfig,
  renderWelcomeWhatsAppMessage,
} from '@/lib/welcome-whatsapp'
import { loadCrmCompanyName, loadWelcomeWhatsAppConfig } from '@/lib/welcome-whatsapp-send'

export async function getWelcomeWhatsAppAdmin(): Promise<
  | { config: WelcomeWhatsAppConfig; configured: boolean; templateName: string; companyName: string }
  | { error: string }
> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { error: auth.error || 'Access denied' }
  const [config, companyName] = await Promise.all([loadWelcomeWhatsAppConfig(), loadCrmCompanyName()])
  return {
    config,
    configured: whatsappCredentialsConfigured(),
    templateName: BULK_TEMPLATE_NAME,
    companyName,
  }
}

export async function saveWelcomeWhatsApp(
  raw: unknown
): Promise<{ success?: boolean; config?: WelcomeWhatsAppConfig; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { error: auth.error || 'Access denied' }

  const config = normalizeWelcomeWhatsAppConfig(raw)
  if (config.enabled && !whatsappCredentialsConfigured()) {
    return { error: 'WhatsApp API credentials are not configured on the server yet.' }
  }

  const { error } = await createServiceClient()
    .from('crm_settings')
    .upsert({
      key: WELCOME_WHATSAPP_KEY,
      value: JSON.stringify(config),
      updated_at: new Date().toISOString(),
    })

  if (error) return { error: error.message }
  return { success: true, config }
}

export async function sendWelcomeWhatsAppTest(
  phone: string,
  draft?: unknown
): Promise<{ success?: boolean; message?: string; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { error: auth.error || 'Access denied' }

  if (!whatsappCredentialsConfigured()) {
    return { error: 'WhatsApp API credentials are not configured on the server.' }
  }

  const key = phoneMatchKey(phone)
  if (!key) {
    return { error: 'Enter a valid 10-digit WhatsApp number (e.g. 9876543210).' }
  }

  const [cfg, companyName] = await Promise.all([
    draft !== undefined ? Promise.resolve(normalizeWelcomeWhatsAppConfig(draft)) : loadWelcomeWhatsAppConfig(),
    loadCrmCompanyName(),
  ])

  const sampleLead = { name: 'Rohit', project: 'Sample Project' }
  const bodyText = renderWelcomeWhatsAppMessage(cfg, sampleLead, companyName)
  const res = await sendWhatsAppTemplate(key.slice(1), firstNameOf(sampleLead.name), bodyText)

  if (!res.ok) {
    return { error: res.error || `Failed to send ${BULK_TEMPLATE_NAME} template.` }
  }
  return { success: true, message: `Test message (${BULK_TEMPLATE_NAME}) sent to ${key}.` }
}
