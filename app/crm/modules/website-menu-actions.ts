'use server'

import { revalidatePath } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'
import { checkActionAccess } from '@/lib/auth/permissions'
import type { WebsiteMenuLink } from '@/lib/website-menu'

/** Modules → Menu in Website: the options in the website header's "Services" dropdown. */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE = 'website_menu_links'
const COLS = 'id, name, url, sort_order'
const MISSING = 'The website menu table is not set up yet. Run the SQL in A_Requirements/website_menu_links.sql in Supabase.'

// The header is on every public page, so refresh the whole site.
function refresh() { revalidatePath('/', 'layout'); revalidatePath('/crm/modules') }

const cleanName = (n: string) => String(n || '').replace(/\s+/g, ' ').trim()

/** Accepts "interiors.meesampadha.com" or a full https:// link. Returns null if it is not a valid web address. */
function cleanUrl(u: string): string | null {
  let s = String(u || '').trim()
  if (!s) return null
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const url = new URL(s)
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return null
    return url.toString().replace(/\/$/, '')
  } catch { return null }
}

function check(name: string, url: string): { name: string; url: string } | { error: string } {
  const n = cleanName(name)
  if (!n || n.length > 40) return { error: 'Name: use 1 to 40 characters, e.g. Interiors.' }
  const u = cleanUrl(url)
  if (!u) return { error: 'Link: enter a website address, e.g. https://interiors.meesampadha.com' }
  return { name: n, url: u }
}

const friendly = (msg: string) => (/does not exist|schema cache/i.test(msg) ? MISSING : msg)

export async function getWebsiteMenuAdmin(): Promise<{ data: WebsiteMenuLink[]; error?: string }> {
  const auth = await checkActionAccess('modules', 'view')
  if (!auth.authorized) return { data: [], error: auth.error }
  const { data, error } = await createServiceClient().from(TABLE).select(COLS)
    .order('sort_order', { ascending: true }).order('created_at', { ascending: true })
  return { data: (data || []) as WebsiteMenuLink[], error: error ? friendly(error.message) : undefined }
}

export async function addWebsiteMenuLink(name: string, url: string): Promise<{ success: boolean; data?: WebsiteMenuLink; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  const v = check(name, url)
  if ('error' in v) return { success: false, error: v.error }
  const db = createServiceClient()
  const { data: last } = await db.from(TABLE).select('sort_order').order('sort_order', { ascending: false }).limit(1)
  const { data, error } = await db.from(TABLE).insert({ ...v, sort_order: (last?.[0]?.sort_order || 0) + 1 }).select(COLS).single()
  if (error) return { success: false, error: friendly(error.message) }
  refresh()
  return { success: true, data: data as WebsiteMenuLink }
}

export async function updateWebsiteMenuLink(id: string, name: string, url: string): Promise<{ success: boolean; data?: WebsiteMenuLink; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  if (!UUID_RE.test(String(id || ''))) return { success: false, error: 'Invalid menu option.' }
  const v = check(name, url)
  if ('error' in v) return { success: false, error: v.error }
  const { data, error } = await createServiceClient().from(TABLE).update(v).eq('id', id).select(COLS).single()
  if (error) return { success: false, error: friendly(error.message) }
  refresh()
  return { success: true, data: data as WebsiteMenuLink }
}

export async function deleteWebsiteMenuLink(id: string): Promise<{ success: boolean; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  if (!UUID_RE.test(String(id || ''))) return { success: false, error: 'Invalid menu option.' }
  const { error } = await createServiceClient().from(TABLE).delete().eq('id', id)
  if (error) return { success: false, error: friendly(error.message) }
  refresh()
  return { success: true }
}

/** Moves an option one place up or down in the dropdown by swapping it with its neighbour. */
export async function moveWebsiteMenuLink(id: string, dir: 'up' | 'down'): Promise<{ success: boolean; data?: WebsiteMenuLink[]; error?: string }> {
  const auth = await checkActionAccess('modules', 'edit')
  if (!auth.authorized) return { success: false, error: auth.error }
  const db = createServiceClient()
  const { data, error } = await db.from(TABLE).select(COLS).order('sort_order', { ascending: true }).order('created_at', { ascending: true })
  if (error) return { success: false, error: friendly(error.message) }
  const list = (data || []) as WebsiteMenuLink[]
  const i = list.findIndex((x) => x.id === id)
  const j = dir === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) return { success: true, data: list }
  ;[list[i], list[j]] = [list[j], list[i]]
  // Renumber 1..n so the order is always clean
  await Promise.all(list.map((x, k) => db.from(TABLE).update({ sort_order: k + 1 }).eq('id', x.id)))
  refresh()
  return { success: true, data: list.map((x, k) => ({ ...x, sort_order: k + 1 })) }
}
