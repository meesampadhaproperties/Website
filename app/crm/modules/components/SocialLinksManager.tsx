'use client'

import { useEffect, useState } from 'react'
import { Facebook, Instagram, Linkedin, Loader2, Save, Share2, Youtube } from 'lucide-react'
import { toast } from 'sonner'
import { FormImportSwitch } from '@/components/FormImportSwitch'
import { SOCIAL_KEYS, SOCIAL_LABELS, type FooterSocial, type SocialKey } from '@/lib/footer-contact-config'
import { getFooterSocialAdmin, saveFooterSocial } from '../footer-contact-actions'

const ICONS: Record<SocialKey, typeof Instagram> = { instagram: Instagram, facebook: Facebook, linkedin: Linkedin, youtube: Youtube }
const PLACEHOLDER: Record<SocialKey, string> = {
  instagram: 'https://www.instagram.com/yourpage',
  facebook: 'https://www.facebook.com/yourpage',
  linkedin: 'https://www.linkedin.com/company/yourpage',
  youtube: 'https://www.youtube.com/@yourchannel',
}

/** Modules → Social Links: the "Follow Us" icons on the website. An icon shows only with a link and the switch on. */
export default function SocialLinksManager() {
  const [form, setForm] = useState<FooterSocial | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getFooterSocialAdmin().then((r) => { setForm(r.data); setLoadError(r.error || null) })
  }, [])

  const set = (k: SocialKey, patch: Partial<FooterSocial[SocialKey]>) => setForm((f) => (f ? { ...f, [k]: { ...f[k], ...patch } } : f))

  const save = async () => {
    if (!form) return
    setSaving(true)
    const res = await saveFooterSocial(form)
    setSaving(false)
    if (!res.success || !res.data) { toast.error(res.error || 'Could not save'); return }
    setForm(res.data)
    toast.success('Social links saved. The website shows them now.')
  }

  const input = 'min-h-[40px] w-full rounded-lg border border-[#e8ecf2] bg-white px-3 text-sm text-[#0f1d33] outline-none focus:border-[#0f1d33]'
  return (
    <div className="rounded-xl border border-[#e8ecf2] bg-white p-4 sm:p-5 shadow-xs">
      <h3 className="flex items-center gap-2 text-base font-bold text-[#0f1d33]"><Share2 className="h-5 w-5 text-[#1e3a5f]" /> Social Links</h3>
      <p className="mt-1 text-xs text-[#5a6a82]">The <b>Follow Us</b> icons on the website (footer and home page). An icon shows only when it has a link <b>and</b> its switch is Active. Click Save to update the website.</p>

      {loadError && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{loadError}</p>}
      {!form ? (!loadError && <p className="mt-3 text-sm text-[#5a6a82]">Loading...</p>) : (
        <ul className="mt-3 divide-y divide-[#eef1f6] rounded-lg border border-[#e8ecf2]">
          {SOCIAL_KEYS.map((k) => {
            const Icon = ICONS[k]
            const s = form[k]
            const live = s.enabled && s.url.trim()
            return (
              <li key={k} className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap">
                <span className="flex w-28 shrink-0 items-center gap-2 text-sm font-medium text-[#0f1d33]"><Icon className="h-4 w-4 text-[#1e3a5f]" /> {SOCIAL_LABELS[k]}</span>
                <input value={s.url} onChange={(e) => set(k, { url: e.target.value })} placeholder={PLACEHOLDER[k]} aria-label={`${SOCIAL_LABELS[k]} link`} inputMode="url" className={`${input} min-w-0 flex-1 basis-full sm:basis-auto`} />
                <FormImportSwitch on={s.enabled} onToggle={() => set(k, { enabled: !s.enabled })}
                  onTitle={`${SOCIAL_LABELS[k]} icon is shown. Click to hide.`} offTitle={`${SOCIAL_LABELS[k]} icon is hidden. Click to show.`} />
                <span className={`hidden w-24 text-xs lg:inline ${live ? 'text-emerald-700' : 'text-[#8a99ad]'}`}>{live ? 'Shown on site' : s.enabled ? 'Add a link' : 'Hidden'}</span>
              </li>
            )
          })}
        </ul>
      )}

      {form && (
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={save} disabled={saving} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0f1d33] px-4 text-sm font-semibold text-white hover:bg-[#1e3a5f] disabled:opacity-60 cursor-pointer">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
          </button>
        </div>
      )}
    </div>
  )
}
