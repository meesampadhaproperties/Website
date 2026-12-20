import { createServiceClient } from '@/lib/supabase/server'
import { isSwitchOn } from '@/lib/kill-switch-server'
import { switchedOffMessage } from '@/lib/kill-switch'
import { loadPrimaryPhone } from '@/lib/footer-contact'
import { COMPANY_NAME, META_GRAPH_BASE_URL, SITE_CONTACT, getConfiguredSiteUrl } from '@/lib/site-config'
import { findLeadsByPhone } from '@/lib/lead-phone'
import { canonicalPhoneNumber } from '@/lib/phone-input'
import { mergeEnquiryProjects } from '@/lib/lead-fields'
import { PROJECT_DOCUMENTS_BUCKET } from '@/lib/project-documents'
import {
  MAX_DOCUMENTS, MAX_MESSAGE_AGE_SECONDS, clip, documentFileName, parseIncoming, projectRows, routeAction,
  type WaIncoming,
} from '@/lib/whatsapp-bot-core'

/**
 * WhatsApp bot (server only). Receives customer messages from the Meta webhook, saves the person as a CRM lead
 * (source: WhatsApp) and replies from the one business number. Rule-based, English, no staff takeover.
 * Switched on with WHATSAPP_BOT_ENABLED=true (plus WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Vercel).
 */

export function whatsappBotEnabled(): boolean {
  return String(process.env.WHATSAPP_BOT_ENABLED || '').trim().toLowerCase() === 'true' && !!process.env.WHATSAPP_ACCESS_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID
}

const siteUrl = () => getConfiguredSiteUrl() || 'https://meesampadha.com'

// ---------------------------------------------------------------- sending

export function whatsappCredentialsConfigured(): boolean {
  return !!process.env.WHATSAPP_ACCESS_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID
}

/** What the bot actually sent during the current customer message, per phone number (shown in the CRM chat). */
const outboxes = new Map<string, string[]>()

/** The text of a sent message, exactly as the customer sees it. */
function sentText(payload: any): string {
  if (payload?.type === 'text') return String(payload.text?.body || '')
  if (payload?.type === 'document') return `📄 ${payload.document?.filename || 'Document'}`
  if (payload?.type === 'interactive') {
    const i = payload.interactive || {}
    const body = String(i.body?.text || '')
    const items = i.type === 'list'
      ? (i.action?.sections || []).flatMap((sec: any) => (sec.rows || []).map((r: any) => r.title))
      : (i.action?.buttons || []).map((b: any) => b.reply?.title)
    return [body, ...items.map((t: string) => `[ ${t} ]`)].filter(Boolean).join('\n')
  }
  return ''
}

async function sendRaw(to: string, payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const result = await sendRawInner(to, payload)
  if (result.ok) outboxes.get(to)?.push(sentText(payload))
  return result
}

async function sendRawInner(to: string, payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  // Kill Switch (Modules): every outgoing WhatsApp message goes through here
  if (!(await isSwitchOn('whatsapp'))) return { ok: false, error: switchedOffMessage('whatsapp') }
  try {
    const res = await fetch(`${META_GRAPH_BASE_URL}/${encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID as string)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, ...payload }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      const reason = String(data?.error?.message || `WhatsApp error ${res.status}`)
      console.error('[WhatsApp bot] send failed:', res.status, reason)
      return { ok: false, error: reason }
    }
    return { ok: true }
  } catch (e) {
    const reason = e instanceof Error ? e.message : 'Could not reach WhatsApp'
    console.error('[WhatsApp bot] send error:', reason)
    return { ok: false, error: reason }
  }
}

async function send(to: string, payload: Record<string, unknown>): Promise<boolean> {
  return (await sendRaw(to, payload)).ok
}

/** A plain text message (used by the Bulk Sender). Only works inside the 24-hour window; WhatsApp refuses it otherwise. */
export const sendWhatsAppText = (to: string, body: string) => sendRaw(to, { type: 'text', text: { body: body.slice(0, 4000), preview_url: false } })

/** Approved paid template for leads outside the 24-hour window. Body: "Hello {{1}}, … {{2}} …". Costs money (taken from the WhatsApp wallet by Meta). */
export const BULK_TEMPLATE_NAME = 'crm_bulk_message'
export const sendWhatsAppTemplate = (to: string, firstName: string, message: string) =>
  sendRaw(to, {
    type: 'template',
    template: {
      name: BULK_TEMPLATE_NAME, language: { code: 'en' },
      components: [{ type: 'body', parameters: [
        { type: 'text', text: (firstName || 'there').replace(/\s+/g, ' ').slice(0, 60) },
        { type: 'text', text: message.replace(/\s*\n+\s*/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, 900) },
      ] }],
    },
  })

const sendText = (to: string, body: string) => send(to, { type: 'text', text: { body: body.slice(0, 4000), preview_url: false } })

const sendButtonsRaw = (to: string, body: string, buttons: { id: string; title: string }[]) =>
  sendRaw(to, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: clip(body, 1000) },
      action: { buttons: buttons.slice(0, 3).map((b) => ({ type: 'reply', reply: { id: b.id, title: clip(b.title, 20) } })) },
    },
  })

const sendButtons = async (to: string, body: string, buttons: { id: string; title: string }[]) =>
  (await sendButtonsRaw(to, body, buttons)).ok

const sendList = (to: string, body: string, rows: { id: string; title: string; description?: string }[]) =>
  send(to, {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: clip(body, 1000) },
      action: { button: 'View projects', sections: [{ title: 'Projects', rows }] },
    },
  })

const sendDocument = (to: string, link: string, filename: string, caption: string) =>
  send(to, { type: 'document', document: { link, filename, caption: clip(caption, 200) } })

// ---------------------------------------------------------------- replies

const MENU_BUTTONS = [{ id: 'explore', title: 'Explore projects' }, { id: 'contact', title: 'Contact us' }]

export const botWelcomeMenuText = (companyName = COMPANY_NAME) =>
  `Welcome to ${companyName}! 🏡\n\nPlease select an option.`

export const sendWhatsAppWelcomeMenu = (to: string, companyName = COMPANY_NAME) =>
  sendButtonsRaw(to, botWelcomeMenuText(companyName), MENU_BUTTONS)

async function replyWelcome(to: string) {
  await sendWhatsAppWelcomeMenu(to, COMPANY_NAME)
}

/** "Call us on <primary number>" text, or a WhatsApp-reply line when no number is saved in Modules. */
async function callUsLine(template: string) {
  const phone = (await loadPrimaryPhone())?.phone
  return phone ? template.replace('%s', phone) : 'Reply here and our team will help you.'
}

async function replyContact(to: string) {
  const phone = (await loadPrimaryPhone())?.phone
  // A blank line between each item so it is easy to read on a phone
  await sendText(to, [
    `*${COMPANY_NAME}*`,
    ...(phone ? [`📞 ${phone}`] : []),
    `✉️ ${SITE_CONTACT.emails[0]}`,
    `🌐 ${siteUrl()}`,
  ].join('\n\n'))
  await sendButtons(to, 'Anything else?', [{ id: 'explore', title: 'Explore projects' }, { id: 'menu', title: 'Main menu' }])
}

async function loadProjectList(db: any) {
  const { data } = await db.from('website_projects').select('id, title, location').eq('is_published', true).order('created_at', { ascending: false })
  return (data || []) as { id: string; title: string; location: string | null }[]
}

async function replyProjectList(to: string, page: number) {
  const db = createServiceClient()
  const projects = await loadProjectList(db)
  if (projects.length === 0) {
    await sendText(to, `Our projects are being updated. ${await callUsLine('Please call us on %s and we will help you right away.')}`)
    await sendButtons(to, 'Anything else?', [{ id: 'contact', title: 'Contact us' }, { id: 'menu', title: 'Main menu' }])
    return
  }
  const { rows } = projectRows(projects, page)
  await sendList(to, 'Choose a project to get its documents.', rows)
}

const FOLLOW_UP_BUTTONS = [{ id: 'explore', title: 'More projects' }, { id: 'contact', title: 'Contact us' }, { id: 'menu', title: 'Main menu' }]

/** Sends only the project's documents (no details text). Returns the project's title (for the lead history), or null if not found. */
async function replyProject(to: string, projectId: string): Promise<{ title: string; crmProjectId: string | null; sent: string[] } | null> {
  const db = createServiceClient()
  const { data: p } = await db.from('website_projects')
    .select('id, title, crm_project_id, website_project_documents(sort_order, project_documents(id, name, doc_type, url, storage_path, mime_type))')
    .eq('id', projectId).eq('is_published', true).maybeSingle()
  if (!p) {
    await sendText(to, 'Sorry, that project is no longer available.')
    await replyProjectList(to, 1)
    return null
  }


  const docs = (((p as any).website_project_documents || []) as any[])
    .filter((l) => l.project_documents)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((l) => l.project_documents as { id: string; name: string; doc_type: string; url: string | null; storage_path: string | null })
  const shown = docs.slice(0, MAX_DOCUMENTS)
  const sentNames: string[] = []

  if (shown.length === 0) {
    await sendText(to, `The brochure and documents for this project are coming soon. ${await callUsLine('Call us on %s for details.')}`)
  }
  for (const d of shown) {
    if (d.doc_type === 'link' && d.url && /^https?:\/\//i.test(d.url)) {
      await sendText(to, `${clip(d.name, 80)}: ${d.url}`)
      sentNames.push(`${d.name} (link)`)
      continue
    }
    let sent = false
    if (d.storage_path) {
      // A short-lived link: WhatsApp fetches the file right away
      const { data } = await db.storage.from(PROJECT_DOCUMENTS_BUCKET).createSignedUrl(d.storage_path, 600)
      if (data?.signedUrl) sent = await sendDocument(to, data.signedUrl, documentFileName(d.name, d.storage_path), d.name)
    }
    // If WhatsApp could not take the file, send the website link instead
    if (!sent) await sendText(to, `${clip(d.name, 80)}: ${siteUrl()}/api/website-projects/download/${d.id}`)
    sentNames.push(sent ? d.name : `${d.name} (website link)`)
  }
  if (docs.length > shown.length) await sendText(to, `More documents for this project are on our website: ${siteUrl()}/projects`)

  await sendButtons(to, 'What would you like to do next?', FOLLOW_UP_BUTTONS)
  return { title: p.title, crmProjectId: (p as any).crm_project_id || null, sent: sentNames }
}

// ---------------------------------------------------------------- CRM lead

/** Saves the person as a lead (one lead per phone number) and writes what they did in the lead's history. */
async function recordInCrm(db: any, m: WaIncoming, said: string, replies: string[], project?: { title: string; crmProjectId: string | null } | null) {
  const phone = canonicalPhoneNumber(m.from)
  const now = new Date().toISOString()
  const [existing] = await findLeadsByPhone(db, phone, 'id, name, enquiry_count, last_enquiry_at, enquiry_projects', 1)

  let leadId: string | undefined = existing?.id
  let crmProject: { id: string; name: string } | null = null
  if (project?.crmProjectId) {
    const { data } = await db.from('projects').select('id, name').eq('id', project.crmProjectId).maybeSingle()
    if (data) crmProject = data
  }

  if (!leadId) {
    // Kill Switch (Modules): CRM off means no new leads from outside
    if (!(await isSwitchOn('crm', db))) return
    const { data, error } = await db.from('leads').insert({
      name: m.name || `WhatsApp ${phone.slice(-4)}`,
      phone, email: null, source_page: 'whatsapp', status: 'new',
      message: m.text || null,
      enquiry_count: 1, last_enquiry_at: now,
      enquiry_projects: project ? mergeEnquiryProjects([], project.title, true) : [],
      ...(crmProject ? { project: crmProject.name, project_id: crmProject.id } : {}),
    }).select('id').single()
    if (error || !data) throw new Error(error?.message || 'Could not save the WhatsApp lead')
    leadId = data.id
    // Two messages from a new number can arrive at the same moment and both create a lead.
    // The oldest lead wins: a newer duplicate removes itself and uses the oldest one.
    const all = await findLeadsByPhone(db, phone, 'id, created_at')
    if (all[0] && all[0].id !== leadId) {
      await db.from('leads').delete().eq('id', leadId)
      leadId = all[0].id
    }
  } else {
    // A new conversation (12 hours after the last one) counts as another enquiry; messages in the same chat do not
    const last = existing.last_enquiry_at ? new Date(existing.last_enquiry_at).getTime() : 0
    const newChat = Date.now() - last > 12 * 60 * 60 * 1000
    await db.from('leads').update({
      updated_at: now,
      ...(newChat ? { enquiry_count: (Number(existing.enquiry_count) || 1) + 1, last_enquiry_at: now } : {}),
      ...(project ? { enquiry_projects: mergeEnquiryProjects(existing.enquiry_projects, project.title, true) } : {}),
      ...(crmProject ? { project: crmProject.name, project_id: crmProject.id } : {}),
    }).eq('id', leadId)
  }

  // Both sides of the chat, in order: what the customer sent (at the time they sent it), then the bot's reply
  const nowMs = Date.now()
  const sentAt = m.timestamp && m.timestamp * 1000 < nowMs ? m.timestamp * 1000 : nowMs - 1000
  const rows: Record<string, unknown>[] = [
    { lead_id: leadId, activity_type: 'whatsapp_in', description: said, metadata: { wa_message_id: m.id, from: m.from, type: m.type }, created_at: new Date(sentAt).toISOString() },
  ]
  replies.forEach((text, i) => rows.push({
    lead_id: leadId, activity_type: 'whatsapp_out', description: text, metadata: { reply_to: m.id },
    created_at: new Date(Math.max(nowMs, sentAt + 1) + i).toISOString(),
  }))
  await db.from('lead_activities').insert(rows)
}

// ---------------------------------------------------------------- entry point

async function handleMessage(m: WaIncoming) {
  const db = createServiceClient()

  // Meta can deliver the same message twice: handle each only once
  const { data: seen } = await db.from('lead_activities').select('id').eq('metadata->>wa_message_id', m.id).limit(1)
  if (seen && seen.length > 0) return
  if (m.timestamp && Date.now() / 1000 - m.timestamp > MAX_MESSAGE_AGE_SECONDS) return

  // Kill Switch (Modules): CRM off means no new leads. A new number gets no reply either (nothing would be saved, so a repeat delivery would be answered twice).
  if (!(await isSwitchOn('crm', db))) {
    const [known] = await findLeadsByPhone(db, canonicalPhoneNumber(m.from), 'id', 1)
    if (!known) return
  }

  const action = routeAction(m)
  // Exactly what the customer typed, or the button they tapped
  const said = m.text ? clip(m.text, 1000) : m.actionTitle || `[${m.type || 'message'}]`
  let project: { title: string; crmProjectId: string | null; sent: string[] } | null = null

  outboxes.set(m.from, [])
  let replies: string[] = []
  const botOn = await isSwitchOn('whatsapp', db) // Kill Switch: still record the incoming message, but do not reply
  try {
    if (botOn) switch (action.kind) {
      case 'explore':
        await replyProjectList(m.from, action.page)
        break
      case 'project':
        project = await replyProject(m.from, action.id)
        break
      case 'contact':
        await replyContact(m.from)
        break
      default:
        await replyWelcome(m.from)
    }
  } finally {
    replies = outboxes.get(m.from) || []
    outboxes.delete(m.from)
  }

  await recordInCrm(db, m, said, replies, project)
}

/** Handles a WhatsApp webhook payload. Never throws: one bad message must not block the others. */
export async function handleWhatsAppWebhook(body: unknown): Promise<void> {
  if (!whatsappBotEnabled()) return
  for (const m of parseIncoming(body)) {
    try {
      await handleMessage(m)
    } catch (e) {
      console.error('[WhatsApp bot] message failed:', e instanceof Error ? e.message : e)
    }
  }
}
