import { createServiceClient } from '@/lib/supabase/server'
import { META_GRAPH_BASE_URL } from '@/lib/site-config'
import { fetchPageLeadForms, type MetaPageAccount } from '@/lib/meta'
import { connectPageToProject } from '@/lib/meta-connect'
import { META_MAX_ACCOUNTS } from '@/lib/meta-direct-state'

/**
 * "Connect to Meta": the Super Admin logs in with a Facebook profile and every page that profile manages
 * (and that has lead forms) becomes a Meta client in the CRM, with its forms found and leads synced.
 * Up to META_MAX_ACCOUNTS Facebook profiles. Server only.
 */

export interface DirectConnectResult {
  success: boolean
  accountName?: string
  connected: string[]
  /** Pages with no lead forms: not added */
  skippedNoForms: string[]
  failed: string[]
  error?: string
}

export async function connectDirectAccount(params: { userToken: string; pages: MetaPageAccount[]; connectedBy: string }): Promise<DirectConnectResult> {
  const out: DirectConnectResult = { success: false, connected: [], skippedNoForms: [], failed: [] }
  const db = createServiceClient()

  // 1. Who is this Facebook profile?
  let fbId = '', fbName = ''
  try {
    const me = await (await fetch(`${META_GRAPH_BASE_URL}/me?fields=id,name&access_token=${encodeURIComponent(params.userToken)}`)).json()
    fbId = String(me?.id || ''); fbName = String(me?.name || '')
  } catch { /* handled below */ }
  if (!fbId) return { ...out, error: 'Could not read your Facebook profile. Please try again.' }

  // 2. The limit: at most META_MAX_ACCOUNTS different Facebook profiles. An account with no connected page left does not count.
  const [{ data: known }, { data: used }] = await Promise.all([
    db.from('meta_accounts').select('id, fb_user_id'),
    db.from('project_integrations').select('meta_account_id').eq('is_connected', true).not('meta_account_id', 'is', null),
  ])
  const activeIds = new Set((used || []).map((r: any) => r.meta_account_id))
  const existing = (known || []).find((a: any) => a.fb_user_id === fbId)
  const activeCount = (known || []).filter((a: any) => activeIds.has(a.id)).length
  if (!(existing && activeIds.has(existing.id)) && activeCount >= META_MAX_ACCOUNTS) {
    return { ...out, accountName: fbName, error: `You already connected ${META_MAX_ACCOUNTS} Facebook accounts, which is the limit. Disconnect the pages of one account first.` }
  }
  const { data: account, error: accErr } = await db.from('meta_accounts')
    .upsert({ fb_user_id: fbId, fb_name: fbName, connected_by: params.connectedBy, updated_at: new Date().toISOString() }, { onConflict: 'fb_user_id' })
    .select('id').single()
  if (accErr || !account) return { ...out, accountName: fbName, error: accErr?.message || 'Could not save the Facebook account.' }

  // 3. Every page this profile manages
  for (const page of params.pages) {
    try {
      // Pages with no lead forms are not worth a client entry (if the forms cannot be read, connect anyway)
      const forms = await fetchPageLeadForms(page.id, page.access_token)
      if (forms.success && forms.forms.length === 0) { out.skippedNoForms.push(page.name); continue }

      // Already connected (by this or another profile): update it. Otherwise make a new Meta client for the page.
      const { data: current } = await db.from('project_integrations').select('project_id').eq('page_id', page.id).maybeSingle()
      let projectId: string | undefined = current?.project_id
      if (!projectId) {
        const { data: proj, error: pErr } = await db.from('projects').insert({
          kind: 'meta', name: page.name, client_name: fbName || page.name, location: '', email: '', phone_numbers: [], updated_at: new Date().toISOString(),
        }).select('id').single()
        if (pErr || !proj) { out.failed.push(page.name); continue }
        projectId = proj.id
      }
      const res = await connectPageToProject({
        projectId: projectId as string, projectName: page.name, pageId: page.id, pageName: page.name, accessToken: page.access_token, metaAccountId: account.id,
      })
      if (res.success) out.connected.push(page.name); else out.failed.push(page.name)
    } catch {
      out.failed.push(page.name)
    }
  }

  return { ...out, success: out.connected.length > 0, accountName: fbName, error: out.connected.length === 0 && out.failed.length === 0 ? 'None of your pages has lead forms yet.' : undefined }
}
