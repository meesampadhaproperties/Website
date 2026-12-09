'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { WebsiteMenuLink } from '@/lib/website-menu'

// Rows with lines between them, like a simple table.
const itemCls = 'block px-4 py-3 text-center text-[15px] font-medium text-site-ink hover:bg-[#f5f1e8] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-site-gold'

/** Desktop: "Services" button in the header with a plain dropdown. Options come from CRM → Modules → Menu in Website. */
export function ServicesMenu({ links }: { links: WebsiteMenuLink[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  if (!links.length) return null
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="services-menu"
        className={`min-h-11 inline-flex items-center gap-1.5 rounded-lg px-4 text-sm font-medium tracking-wide transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-site-gold ${
          open ? 'bg-white/5 text-site-gold' : 'text-white/80 hover:text-site-gold'
        }`}
      >
        Services
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div id="services-menu" className="absolute left-1/2 top-full z-50 mt-5 w-60 -translate-x-1/2 max-h-64 divide-y divide-[#e8e2d4] overflow-y-auto overscroll-contain rounded-lg border border-[#d9d1bd] bg-white shadow-[0_24px_48px_rgba(20,40,29,0.18)]">
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener" className={itemCls}>{l.name}</a>
          ))}
        </div>
      )}
    </div>
  )
}

/** Phone menu: a "Services" row that expands into the list. */
export function MobileServicesMenu({ links }: { links: WebsiteMenuLink[] }) {
  const [open, setOpen] = useState(false)
  if (!links.length) return null
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-services"
        className={`flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-base font-medium ${open ? 'text-site-gold' : 'text-white/80'}`}
      >
        Services
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div id="mobile-services" className="mb-2 max-h-60 divide-y divide-[#e8e2d4] overflow-y-auto overscroll-contain rounded-lg border border-[#d9d1bd] bg-white">
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener" className={`${itemCls} min-h-11`}>{l.name}</a>
          ))}
        </div>
      )}
    </div>
  )
}
