/** Website footer "Contact" block: shared by the CRM form (browser) and the server. No server imports here. */
export interface FooterContact { address: string; phones: string[]; emails: string[] }

export const FOOTER_CONTACT_KEY = 'footer_contact'
export const MAX_PHONES = 2
export const MAX_EMAILS = 3
export const MAX_ADDRESS = 300

/** "tel:" link: keeps digits and a leading +. */
export const phoneHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`
