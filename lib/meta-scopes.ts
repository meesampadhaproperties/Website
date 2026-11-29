import { META_GRAPH_VERSION } from '@/lib/site-config'

/** Facebook Login scopes (shared by server + the client connect page).
 * pages_manage_metadata is required to subscribe the page to the leadgen webhook. */
export const META_OAUTH_SCOPES = 'pages_show_list,pages_read_engagement,pages_manage_ads,pages_manage_metadata,leads_retrieval,business_management'

/**
 * Facebook Login for Business: apps created through newer use cases (like WhatsApp) log people in through a saved
 * "login configuration" (config_id, made in the app dashboard under Facebook Login for Business → Configurations).
 * Set NEXT_PUBLIC_META_LOGIN_CONFIG_ID to use it. Without it, the classic permission list (scope) is used.
 */
export const META_LOGIN_CONFIG_ID = (process.env.NEXT_PUBLIC_META_LOGIN_CONFIG_ID || '').trim()

/** The Facebook Login dialog URL (one builder for server and client). */
export function buildMetaOAuthDialogUrl(appId: string, redirectUri: string, state: string, configId: string = META_LOGIN_CONFIG_ID): string {
  const base = `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}&response_type=code`
  return configId
    ? `${base}&config_id=${encodeURIComponent(configId)}&override_default_response_type=true`
    : `${base}&scope=${encodeURIComponent(META_OAUTH_SCOPES)}&auth_type=rerequest`
}
