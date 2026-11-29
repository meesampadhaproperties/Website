import { NextResponse } from 'next/server'
import { getCachedAuthSession } from '@/lib/auth/permissions'
import { buildMetaOAuthDialogUrl } from '@/lib/meta-scopes'
import { signDirectState } from '@/lib/meta-direct-state'
import { resolveSiteUrl } from '@/lib/site-config'

export const dynamic = 'force-dynamic'

/** "Connect to Meta" button: sends the signed-in Super Admin to Facebook to log in and pick what to share. */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host
  const origin = resolveSiteUrl(host, request.headers.get('x-forwarded-proto'))
  const back = (msg: string) => NextResponse.redirect(`${origin}/crm/meta?meta_error=${encodeURIComponent(msg)}`)

  const { user, role, permissions } = await getCachedAuthSession()
  if (!user) return NextResponse.redirect(`${origin}/crm/login`)
  if (role !== 'Super Admin' || permissions['meta'] !== 'edit') return back('Only the Super Admin can connect Meta accounts.')

  const appId = process.env.META_APP_ID
  if (!appId) return back('The Meta app is not set up yet (META_APP_ID in Vercel).')

  let state: string
  try { state = signDirectState(user.id) } catch { return back('CRON_SECRET is not set in Vercel, so the login cannot be secured.') }
  return NextResponse.redirect(buildMetaOAuthDialogUrl(appId, `${origin}/api/auth/meta/callback`, state))
}
