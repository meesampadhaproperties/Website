'use client'

import { useEffect, useRef, useState } from 'react'
import type { WebsiteMenuLink } from '@/lib/website-menu'

const linkCls =
  'inline-flex min-h-11 items-center whitespace-nowrap rounded-md border border-site-ink/20 bg-white px-5 text-[15px] font-medium text-site-ink transition-colors hover:border-site-gold hover:text-[#9a6a12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-gold'

/**
 * Plain horizontal band under the hero: a small "Our Services" heading and the options from
 * CRM → Modules & Access → Menu in Website. While they fit on one line they sit centered; once
 * they no longer fit, they scroll slowly from right to left (pauses on hover; no motion if the
 * visitor prefers reduced motion, they can scroll it by hand instead).
 */
export function ServicesStrip({ links }: { links: WebsiteMenuLink[] }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<HTMLUListElement>(null)
  const [scrolling, setScrolling] = useState(false)
  const [seconds, setSeconds] = useState(20)

  useEffect(() => {
    const box = boxRef.current
    const group = groupRef.current
    if (!box || !group) return
    const measure = () => {
      const w = group.offsetWidth
      setScrolling(w > box.clientWidth)
      setSeconds(Math.max(12, Math.round(w / 45))) // about 45px per second
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    ro.observe(group)
    return () => ro.disconnect()
  }, [links])

  if (!links.length) return null

  const items = links.map((l) => (
    <li key={l.id}>
      <a href={l.url} target="_blank" rel="noopener" className={linkCls}>{l.name}</a>
    </li>
  ))

  return (
    <section className="border-y border-site-gold/20 bg-[#f5f1e8] py-7 sm:py-8" aria-labelledby="our-services-title">
      <h2 id="our-services-title" className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#8a5f0f]">Our Services</h2>
      <div
        ref={boxRef}
        className={`mt-5 flex overflow-hidden motion-reduce:overflow-x-auto ${scrolling ? 'justify-start' : 'justify-center'}`}
        style={scrolling ? { maskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)' } : undefined}
      >
        <div
          className={`flex w-max ${scrolling ? 'services-marquee' : ''}`}
          style={scrolling ? { animationDuration: `${seconds}s` } : undefined}
        >
          <ul ref={groupRef} className="flex shrink-0 items-center gap-3 px-1.5 pr-4">{items}</ul>
          {scrolling && (
            <ul className="flex shrink-0 items-center gap-3 px-1.5 pr-4 motion-reduce:hidden" aria-hidden="true">
              {links.map((l) => (
                <li key={l.id}><a href={l.url} target="_blank" rel="noopener" tabIndex={-1} className={linkCls}>{l.name}</a></li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
