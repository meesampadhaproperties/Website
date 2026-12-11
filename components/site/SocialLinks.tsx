import { Facebook, Instagram, Linkedin, Youtube } from 'lucide-react'
import { visibleSocials, type FooterSocial, type SocialKey } from '@/lib/footer-contact-config'

const ICONS: Record<SocialKey, typeof Instagram> = { instagram: Instagram, facebook: Facebook, linkedin: Linkedin, youtube: Youtube }

/**
 * Instagram, Facebook, LinkedIn and YouTube round buttons. One look for the footer and the home page banner.
 * Managed in CRM → Modules & Access → Social Links: only icons with a link that are switched on are shown.
 */
export function SocialLinks({ links, className = '' }: { links: FooterSocial; className?: string }) {
  const items = visibleSocials(links)
  if (items.length === 0) return null
  return (
    <ul className={`flex gap-4 ${className}`} aria-label="Social media">
      {items.map(({ key, label, href }) => {
        const Icon = ICONS[key]
        return (
          <li key={key}>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-site-gold hover:text-site-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-site-gold">
              <Icon className="h-5 w-5" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}
