'use client'

import { useEffect, useState } from 'react'
import { Loader2, Mail, Map, MapPin, Phone, Plus, Save, Star, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { MAX_ADDRESS, MAX_EMAILS, MAX_PHONES, type FooterContact } from '@/lib/footer-contact-config'
import { getFooterContactAdmin, saveFooterContact } from '../footer-contact-actions'

/** Modules → Footer Contact: the Contact block in the website footer. */
export default function FooterContactManager() {
  const [form, setForm] = useState<FooterContact | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getFooterContactAdmin().then((r) => { setForm(r.data); setLoadError(r.error || null) })
  }, [])

  const save = async () => {
    if (!form) return
    setSaving(true)
    const res = await saveFooterContact(form)
    setSaving(false)
    if (!res.success || !res.data) { toast.error(res.error || 'Could not save'); return }
    setForm(res.data)
    toast.success('Footer contact saved. The website shows it now.')
  }

  const setList = (k: 'phones' | 'emails', list: string[]) => setForm((f) => (f ? { ...f, [k]: list } : f))

  const input = 'min-h-[40px] w-full rounded-lg border border-[#e8ecf2] bg-white px-3 text-sm text-[#0f1d33] outline-none focus:border-[#0f1d33]'
  const delBtn = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 cursor-pointer'
  const addBtn = 'mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e8ecf2] px-3 text-sm font-medium text-[#0f1d33] hover:bg-[#f3f5f8] cursor-pointer'
  const label = 'flex items-center gap-1.5 text-sm font-semibold text-[#0f1d33]'

  const listEditor = (k: 'phones' | 'emails', max: number, placeholder: string, type: string) => {
    const list = form![k]
    return (
      <>
        <div className="mt-2 space-y-2">
          {list.length === 0 && <p className="text-xs text-[#8a99ad]">None added. This line is hidden on the website.</p>}
          {list.map((v, i) => (
            <div key={i} className="flex gap-2">
              <input value={v} type={type} inputMode={type === 'tel' ? 'tel' : 'email'} placeholder={placeholder} aria-label={`${k === 'phones' ? 'Phone' : 'Email'} ${i + 1}`}
                onChange={(e) => setList(k, list.map((x, j) => (j === i ? e.target.value : x)))} className={input} />
              {k === 'phones' && (i === 0
                ? <span className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700" title="The website uses this number everywhere"><Star className="h-3.5 w-3.5 fill-current" /> Primary</span>
                : <button type="button" onClick={() => setList(k, [v, ...list.filter((_, j) => j !== i)])} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-[#e8ecf2] px-2.5 text-xs font-medium text-[#0f1d33] hover:bg-[#f3f5f8] cursor-pointer" title="Use this number across the website"><Star className="h-3.5 w-3.5" /> Make primary</button>)}
              <button type="button" onClick={() => setList(k, list.filter((_, j) => j !== i))} className={delBtn} aria-label={`Delete ${v || 'this one'}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        {list.length < max
          ? <button type="button" onClick={() => setList(k, [...list, ''])} className={addBtn}><Plus className="h-4 w-4" /> Add {k === 'phones' ? 'phone' : 'email'}</button>
          : <p className="mt-2 text-xs text-[#8a99ad]">Maximum {max} reached.</p>}
      </>
    )
  }

  return (
    <div className="rounded-xl border border-[#e8ecf2] bg-white p-4 sm:p-5 shadow-xs">
      <h3 className="flex items-center gap-2 text-base font-bold text-[#0f1d33]"><MapPin className="h-5 w-5 text-[#1e3a5f]" /> Footer Contact</h3>
      <p className="mt-1 text-xs text-[#5a6a82]">The <b>Contact</b> section at the bottom of every website page: one address, up to {MAX_PHONES} phone numbers and up to {MAX_EMAILS} emails, plus the Google Maps link under the logo. Click Save to update the website.</p>

      {loadError && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{loadError}</p>}
      {!form ? (!loadError && <p className="mt-3 text-sm text-[#5a6a82]">Loading...</p>) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-3">
          <div>
            <p className={label}><MapPin className="h-4 w-4" /> Address</p>
            <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={4} maxLength={MAX_ADDRESS}
              placeholder={'Flat 401, Siddarth Enclave,\nGajularamaram, Hyderabad'} aria-label="Address" className={`${input} mt-2 py-2`} />
            <p className="mt-1 text-xs text-[#8a99ad]">Each new line shows as a new line. Leave empty to hide.</p>
          </div>
          <div>
            <p className={label}><Phone className="h-4 w-4" /> Phone numbers <span className="font-normal text-[#8a99ad]">({form.phones.length}/{MAX_PHONES})</span></p>
            {listEditor('phones', MAX_PHONES, '+91 98765 43210', 'tel')}
            <p className="mt-1 text-xs text-[#8a99ad]">The <b>Primary</b> number is used on the whole website (Call buttons, WhatsApp bot replies). Only one number can be primary. Click Save after changing it.</p>
          </div>
          <div>
            <p className={label}><Mail className="h-4 w-4" /> Emails <span className="font-normal text-[#8a99ad]">({form.emails.length}/{MAX_EMAILS})</span></p>
            {listEditor('emails', MAX_EMAILS, 'info@meesampadha.com', 'email')}
          </div>
          <div className="lg:col-span-3">
            <p className={label}><Map className="h-4 w-4" /> Google Maps link (office location)</p>
            <input value={form.mapsUrl} onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })} inputMode="url" aria-label="Google Maps link"
              placeholder="https://maps.app.goo.gl/..." className={`${input} mt-2`} />
            <p className="mt-1 text-xs text-[#8a99ad]">Shows as <b>View in Google Maps</b> under the logo in the footer. In Google Maps, open your office, tap Share, copy the link and paste it here. Leave empty to hide.</p>
          </div>
        </div>
      )}

      {form && (
        <div className="mt-5 flex justify-end">
          <button type="button" onClick={save} disabled={saving} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0f1d33] px-4 text-sm font-semibold text-white hover:bg-[#1e3a5f] disabled:opacity-60 cursor-pointer">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
          </button>
        </div>
      )}
    </div>
  )
}
