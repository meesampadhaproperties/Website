'use server'

import { checkActionAccess } from '@/lib/auth/permissions'
import { createServiceClient } from '@/lib/supabase/server'
import { phoneMatchKey } from '@/lib/lead-phone'
import { BULK_TEMPLATE_NAME, sendWhatsAppTemplate, whatsappCredentialsConfigured } from '@/lib/whatsapp-bot'
import {
  WELCOME_WHATSAPP_KEY,
  WelcomeWhatsAppConfig,
  botWelcomeTemplateBody,
  normalizeWelcomeWhatsAppConfig,
} from '@/lib/welcome-whatsapp'
import { loadCrmCompanyName, loadWelcomeWhatsAppConfig } from '@/lib/welcome-whatsapp-send'

export async function getWelcomeWhatsAppAdmin(): Promise<
  { enabled: boolean; configured: boolean; templateName: string } | { error: string }
> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { error: auth.error || 'Access denied' }
  const config = await loadWelcomeWhatsAppConfig()
  return {
    enabled: config.enabled,
    configured: whatsappCredentialsConfigured(),
    templateName: BULK_TEMPLATE_NAME,
  }
}

export async function setWelcomeWhatsAppEnabled(
  enabled: boolean
): Promise<{ success?: boolean; config?: WelcomeWhatsAppConfig; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { error: auth.error || 'Access denied' }

  const config = normalizeWelcomeWhatsAppConfig({ enabled })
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
  phone: string
): Promise<{ success?: boolean; message?: string; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { error: auth.error || 'Access denied' }

  if (!whatsappCredentialsConfigured()) {
    return { error: 'WhatsApp API credentials are not configured on the server.' }
  }

  const key = phoneMatchKey(phone)
  if (!key) {
    return { error: 'Enter a valid 10-digit WhatsApp number (for example 9876543210).' }
  }

  const companyName = await loadCrmCompanyName()
  const bodyText = botWelcomeTemplateBody(companyName)
  const res = await sendWhatsAppTemplate(key.slice(1), 'Rohit', bodyText)

  if (!res.ok) {
    return { error: res.error || `Failed to send ${BULK_TEMPLATE_NAME} template.` }
  }
  return { success: true, message: `Bot welcome test (${BULK_TEMPLATE_NAME}) sent to ${key}.` }
}
