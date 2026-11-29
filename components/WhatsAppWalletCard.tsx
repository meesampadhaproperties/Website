'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { addWhatsAppRecharge, getWhatsAppWallet, removeWhatsAppRecharge, type WhatsAppWalletInfo } from '@/app/crm/messaging/wallet-actions'

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/**
 * Bulk Sender: WhatsApp balance. Meta does not share the prepaid balance with this app, so it is worked out as
 * "what you recharged" minus "what Meta says you spent since". Record each recharge here.
 */
export function WhatsAppWalletCard({ canManage }: { canManage: boolean }) {
  const [w, setW] = useState<WhatsAppWalletInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { setW(await getWhatsAppWallet()) } catch { /* shown as unavailable */ } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])

  if (!w) return <div className="h-[58px] w-full animate-pulse rounded-xl border border-[#e8ecf2] bg-white sm:w-72" aria-hidden="true" />

  const hasRecharge = w.recharged > 0
  const tone = !hasRecharge ? 'text-[#5a6a82]' : w.empty ? 'text-red-600' : w.low ? 'text-amber-600' : 'text-emerald-700'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const res = await addWhatsAppRecharge(Number(amount), note)
    setSaving(false)
    if (!res.success) { toast.error(res.error || 'Could not save'); return }
    toast.success(`Recharge of ${inr(Number(amount))} recorded`)
    setAmount(''); setNote(''); setOpen(false)
    load()
  }
  const remove = async (id: string) => {
    if (!window.confirm('Remove this recharge?')) return
    const res = await removeWhatsAppRecharge(id)
    if (!res.success) { toast.error(res.error || 'Could not remove'); return }
    load()
  }

  return (
    <div className="w-full rounded-xl border border-[#e8ecf2] bg-white px-3 py-2.5 sm:w-72" role="group" aria-label="WhatsApp wallet">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f1d33]"><Wallet className="h-3.5 w-3.5 text-[#5a6a82]" /> WhatsApp wallet</span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`font-semibold ${tone}`}>{hasRecharge ? `${inr(w.balance)} left` : 'No recharge recorded'}</span>
          <button type="button" onClick={load} disabled={loading} aria-label="Refresh WhatsApp wallet" className="inline-flex h-6 w-6 items-center justify-center rounded text-[#8a99ad] hover:text-[#0f1d33] cursor-pointer">
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </span>
      </div>
      <p className="mt-1 text-[10px] text-[#8a99ad]">
        {hasRecharge ? `Recharged ${inr(w.recharged)} · spent ${w.spend === null ? 'unknown' : inr(w.spend)}` : 'Add your recharge to track the balance'}
        {` · about ${inr(w.costPerMessage)} per template message`}
      </p>
      {(w.empty || w.low) && (
        <p className={`mt-1.5 rounded-md px-2 py-1 text-[11px] font-semibold ${w.empty ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
          {w.empty ? 'Balance is finished. Recharge in Meta Billing Hub, then record it here.' : `Low balance (under ${inr(w.lowAt)}). Recharge soon.`}
        </p>
      )}
      {w.spendError && <p className="mt-1 text-[10px] text-amber-700">Spend not read from Meta: {w.spendError}</p>}
      <p className="mt-1 text-[10px] text-[#8a99ad]">Estimated. Meta updates spending about once a day; the exact balance is in Meta Billing Hub.</p>

      {canManage && (
        <div className="mt-2 border-t border-[#eef1f6] pt-2">
          {!open ? (
            <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-[#1e3a5f] cursor-pointer"><Plus className="h-3.5 w-3.5" /> Record a recharge</button>
          ) : (
            <form onSubmit={submit} className="space-y-1.5">
              <input type="number" inputMode="decimal" min="1" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount recharged (₹)" required aria-label="Recharge amount"
                className="min-h-[40px] w-full rounded-lg border border-[#e8ecf2] px-3 text-sm text-[#0f1d33] outline-none focus:border-[#1e3a5f]" />
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="Note (optional)" aria-label="Note"
                className="min-h-[40px] w-full rounded-lg border border-[#e8ecf2] px-3 text-sm text-[#0f1d33] outline-none focus:border-[#1e3a5f]" />
              <div className="flex gap-2">
                <button type="submit" disabled={saving || !amount} className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0f1d33] px-3 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer">
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save
                </button>
                <button type="button" onClick={() => setOpen(false)} className="min-h-[40px] rounded-lg border border-[#e8ecf2] px-3 text-xs font-semibold text-[#5a6a82] cursor-pointer">Cancel</button>
              </div>
            </form>
          )}
          {w.recharges.length > 0 && (
            <ul className="mt-2 space-y-0.5">
              {w.recharges.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 text-[10px] text-[#5a6a82]">
                  <span className="min-w-0 truncate">{new Date(r.at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' })} · {inr(r.amount)}{r.note ? ` · ${r.note}` : ''}</span>
                  <button type="button" onClick={() => remove(r.id)} aria-label="Remove recharge" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#8a99ad] hover:text-red-600 cursor-pointer"><Trash2 className="h-3 w-3" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
