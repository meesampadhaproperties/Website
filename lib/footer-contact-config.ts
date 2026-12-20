/** Website footer settings: shared by the CRM forms (browser) and the server. No server imports here. */

/** Footer "Contact" block + the "View in Google Maps" link under the logo. */
export interface FooterContact { address: string; phones: string[]; emails: string[]; mapsUrl: string }

export const FOOTER_CONTACT_KEY = 'footer_contact'
/** Up to 2 numbers. The FIRST one is the primary number: the whole website (Call buttons, WhatsApp bot, search engines) uses it. */
export const MAX_PHONES = 2
export const MAX_EMAILS = 3
export const MAX_ADDRESS = 300

/** "Follow Us" icons. An icon shows only when it has a link AND is switched on. */
export const SOCIAL_KEYS = ['instagram', 'facebook', 'linkedin', 'youtube'] as const
export type SocialKey = (typeof SOCIAL_KEYS)[number]
export interface SocialLink { url: string; enabled: boolean }
export type FooterSocial = Record<SocialKey, SocialLink>
export const SOCIAL_LABELS: Record<SocialKey, string> = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube' }
export const FOOTER_SOCIAL_KEY = 'footer_social'

/** The icons to show on the website, in order. */
export const visibleSocials = (s: FooterSocial) => SOCIAL_KEYS.filter((k) => s[k].enabled && s[k].url).map((k) => ({ key: k, label: SOCIAL_LABELS[k], href: s[k].url }))

/** Accepts "instagram.com/x" or a full https:// link. Returns null if it is not a web address. */
export function cleanWebUrl(u: string): string | null {
  let s = String(u || '').trim()
  if (!s) return null
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const url = new URL(s)
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return null
    return url.toString()
  } catch { return null }
}

/** "tel:" link: keeps digits and a leading +. */
export const phoneHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`
