'use client'

import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Globe, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import TablePagination from '@/components/TablePagination'
import { usePaged } from '@/components/usePaged'
import type { WebsiteMenuLink } from '@/lib/website-menu'
import { addWebsiteMenuLink, deleteWebsiteMenuLink, getWebsiteMenuAdmin, moveWebsiteMenuLink, updateWebsiteMenuLink } from '../website-menu-actions'

/** Modules → Menu in Website: the options in the website header's "Services" dropdown. */
export default function WebsiteMenuManager() {
  const [links, setLinks] = useState<WebsiteMenuLink[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string; url: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const paged = usePaged(links || [], 10)

  useEffect(() => {
    getWebsiteMenuAdmin().then((r) => { setLinks(r.data); setLoadError(r.error || null) })
  }, [])

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy('new')
    const res = await addWebsiteMenuLink(newName, newUrl)
    setBusy(null)
    if (!res.success || !res.data) { toast.error(res.error || 'Could not add'); return }
    setLinks((l) => [...(l || []), res.data!])
    setNewName(''); setNewUrl('')
    toast.success('Added to the website menu')
  }
  const save = async () => {
    if (!editing) return
    setBusy(editing.id)
    const res = await updateWebsiteMenuLink(editing.id, editing.name, editing.url)
    setBusy(null)
    if (!res.success || !res.data) { toast.error(res.error || 'Could not save'); return }
    setLinks((l) => (l || []).map((x) => (x.id === editing.id ? res.data! : x)))
    setEditing(null)
    toast.success('Saved')
  }
  const remove = async (l: WebsiteMenuLink) => {
    if (!window.confirm(`Remove "${l.name}" from the website menu?`)) return
    setBusy(l.id)
    const res = await deleteWebsiteMenuLink(l.id)
    setBusy(null)
    if (!res.success) { toast.error(res.error || 'Could not delete'); return }
    setLinks((x) => (x || []).filter((y) => y.id !== l.id))
  }
  const move = async (l: WebsiteMenuLink, dir: 'up' | 'down') => {
    setBusy(l.id)
    const res = await moveWebsiteMenuLink(l.id, dir)
    setBusy(null)
    if (!res.success) { toast.error(res.error || 'Could not move'); return }
    if (res.data) setLinks(res.data)
  }

  const input = 'min-h-[40px] w-full rounded-lg border border-[#e8ecf2] bg-white px-3 text-sm text-[#0f1d33] outline-none focus:border-[#0f1d33]'
  const iconBtn = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-default'
  return (
    <div className="rounded-xl border border-[#e8ecf2] bg-white p-4 sm:p-5 shadow-xs">
      <h3 className="flex items-center gap-2 text-base font-bold text-[#0f1d33]"><Globe className="h-5 w-5 text-[#1e3a5f]" /> Menu in Website</h3>
      <p className="mt-1 text-xs text-[#5a6a82]">These options appear in the <b>Services</b> dropdown at the top of the website. When a visitor clicks one, that site opens in a new tab. If the list is empty, the Services menu is hidden.</p>

      <form onSubmit={add} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder="Name, e.g. Interiors" aria-label="Name" className={`${input} sm:max-w-[14rem]`} />
        <input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="Link, e.g. https://interiors.meesampadha.com" aria-label="Link" inputMode="url" className={input} />
        <button type="submit" disabled={!newName.trim() || !newUrl.trim() || busy === 'new'} className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0f1d33] px-3 text-sm font-semibold text-white hover:bg-[#1e3a5f] disabled:opacity-60 cursor-pointer">
          {busy === 'new' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save
        </button>
      </form>

      {loadError && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{loadError}</p>}

      <ul className="mt-3 max-h-96 divide-y divide-[#eef1f6] overflow-y-auto rounded-lg border border-[#e8ecf2]">
        {links === null ? <li className="p-3 text-sm text-[#5a6a82]">Loading...</li>
          : links.length === 0 ? <li className="p-3 text-sm text-[#5a6a82]">No menu options yet. Add the first one above.</li>
          : paged.pageItems.map((l, idx) => { const i = paged.offset + idx; return (
            <li key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5 sm:flex-nowrap">
              {editing?.id === l.id ? (
                <>
                  <input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={40} aria-label="Name" className={`${input} sm:max-w-[14rem]`}
                    onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(null) }} />
                  <input value={editing.url} onChange={(e) => setEditing({ ...editing, url: e.target.value })} aria-label="Link" inputMode="url" className={input}
                    onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(null) }} />
                  <button type="button" onClick={save} disabled={busy === l.id} className={`${iconBtn} text-emerald-700 hover:bg-emerald-50`} aria-label="Save"><Check className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setEditing(null)} className={`${iconBtn} text-[#5a6a82] hover:bg-[#f3f5f8]`} aria-label="Cancel"><X className="h-4 w-4" /></button>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-[#0f1d33]">{l.name}</span>
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-[#5a6a82] hover:underline">{l.url}</a>
                  </span>
                  <button type="button" onClick={() => move(l, 'up')} disabled={i === 0 || busy === l.id} className={`${iconBtn} text-[#5a6a82] hover:bg-[#f3f5f8]`} aria-label={`Move ${l.name} up`}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => move(l, 'down')} disabled={i === links.length - 1 || busy === l.id} className={`${iconBtn} text-[#5a6a82] hover:bg-[#f3f5f8]`} aria-label={`Move ${l.name} down`}><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setEditing({ id: l.id, name: l.name, url: l.url })} className={`${iconBtn} text-[#5a6a82] hover:bg-[#f3f5f8]`} aria-label={`Edit ${l.name}`}><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => remove(l)} disabled={busy === l.id} className={`${iconBtn} text-red-500 hover:bg-red-50`} aria-label={`Delete ${l.name}`}><Trash2 className="h-4 w-4" /></button>
                </>
              )}
            </li>
          ) })}
      </ul>
      <TablePagination page={paged.page} pageSize={paged.pageSize} total={paged.total} onPageChange={paged.setPage} label="menu options" />
    </div>
  )
}
