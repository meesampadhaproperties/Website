import { createServiceClient } from '@/lib/supabase/server'

/** One option in the website header's "Services" dropdown. Managed in CRM → Modules & Access → Menu in Website. */
export interface WebsiteMenuLink { id: string; name: string; url: string; sort_order: number }

/** Links for the public website header. Never throws: returns [] if the table is missing or the database is down. */
export async function loadWebsiteMenu(): Promise<WebsiteMenuLink[]> {
  try {
    const { data, error } = await createServiceClient()
      .from('website_menu_links')
      .select('id, name, url, sort_order')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
    if (error) return []
    return (data || []) as WebsiteMenuLink[]
  } catch {
    return []
  }
}
