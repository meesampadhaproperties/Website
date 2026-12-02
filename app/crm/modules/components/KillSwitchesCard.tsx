'use client'

import { useEffect, useState } from 'react'
import { Loader2, Power, X } from 'lucide-react'
import { toast } from 'sonner'
import { SMS_ENABLED } from '@/lib/sms'
import { REASON_MAX, SWITCH_INFO, SWITCH_KEYS, type KillSwitches, type SwitchKey } from '@/lib/kill-switch'
import { getKillSwitchAdmin, setKillSwitch, type KillSwitchLogRow } from '../kill-switch-actions'

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')

/** Modules → Kill Switches: four separate switches. Off = stops that part immediately. */
export default function KillSwitchesCard() {
  const [state, setState] = useState<KillSwitches | null>(null)
  const [log, setLog] = useState<KillSwitchLogRow[]>([])
  const [confirm, setConfirm] = useState<{ key: SwitchKey; on: boolean } | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => getKillSwitchAdmin().then((r) => { if (r.error) toast.error(r.error); setState(r.data); setLog(r.log) })
  useEffect(() => { load() }, [])

  const apply = async () => {
    if (!confirm) return
    setBusy(true)
    const res = await setKillSwitch(confirm.key, confirm.on, reason)
    setBusy(false)
    if (!res.success || !res.data) { toast.error(res.error || 'Could not change the switch'); return }
    setState(res.data)
    toast.success(`${SWITCH_INFO[confirm.key].label} switched ${confirm.on ? 'on' : 'off'}`)
    if (res.catchUpDays) toast.info(`Collecting Meta leads missed in the last ${res.catchUpDays} days. This runs in the background.`)
    setConfirm(null); setReason('')
    window.dispatchEvent(new CustomEvent('crm:kill_switch_changed'))
    load()
  }

  return (
    <div className="rounded-xl border border-[#e8ecf2] bg-white shadow-xs">
      <div className="flex items-center gap-2 border-b border-[#e8ecf2] px-4 py-3">
        <Power className="h-5 w-5 text-red-600" />
        <div>
          <h2 className="text-base font-bold text-[#0f1d33]">Kill Switches</h2>
          <p className="text-xs text-[#5a6a82]">Turn a switch off to stop that part at once. Turn it on again to resume.</p>
        </div>
      </div>

      {!state ? (
        <p className="flex items-center gap-2 p-4 text-sm text-[#5a6a82]"><Loader2 className="h-4 w-4 animate-spin" /> Loading...</p>
      ) : (
        <ul className="divide-y divide-[#eef1f6]">
          {SWITCH_KEYS.map((k) => {
            const s = state[k]
            const info = SWITCH_INFO[k]
            const smsOff = k === 'sms' && !SMS_ENABLED
            return (
              <li key={k} className={`flex items-start justify-between gap-3 p-4 ${smsOff ? 'opacity-60' : ''}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0f1d33]">{info.title}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${smsOff ? 'bg-[#f3f5f8] text-[#5a6a82]' : s.on ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{smsOff ? 'OFF' : s.on ? 'ON' : 'OFF'}</span>
                    {smsOff && <span className="rounded-full bg-[#f3f5f8] px-2 py-0.5 text-[11px] font-semibold text-[#5a6a82]">Coming later</span>}
                  </div>
                  <p className="mt-1 text-xs text-[#5a6a82]">{smsOff ? 'SMS is disabled for now (it needs DLT registration). This switch will work once SMS is enabled.' : s.on ? info.whenOn : info.whenOff}</p>
                  {!smsOff && !s.on && (s.changedBy || s.reason) && (
                    <p className="mt-1 text-[11px] text-red-700">
                      Switched off{s.changedBy ? ` by ${s.changedBy}` : ''}{s.changedAt ? `, ${when(s.changedAt)}` : ''}{s.reason ? `. Reason: ${s.reason}` : ''}
                    </p>
                  )}
                </div>
                <button type="button" role="switch" aria-checked={smsOff ? false : s.on} aria-label={`${info.label} switch`} disabled={smsOff}
                  onClick={() => { setReason(''); setConfirm({ key: k, on: !s.on }) }}
                  className={`relative mt-0.5 inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${smsOff ? 'bg-[#c9d1dd] cursor-not-allowed' : s.on ? 'bg-emerald-500 cursor-pointer' : 'bg-red-500 cursor-pointer'}`}>
                  <span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${smsOff ? 'translate-x-1' : s.on ? 'translate-x-7' : 'translate-x-1'}`} />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {log.length > 0 && (
        <details className="border-t border-[#e8ecf2] px-4 py-3 text-xs text-[#5a6a82]">
          <summary className="cursor-pointer font-semibold text-[#0f1d33]">Recent changes</summary>
          <ul className="mt-2 space-y-1">
            {log.map((l) => (
              <li key={l.id}>
                <span className="font-semibold">{SWITCH_INFO[l.switch_key as SwitchKey]?.label || l.switch_key}</span> {l.turned_on ? 'switched on' : 'switched off'} by {l.changed_by_name || 'someone'}, {when(l.created_at)}{l.reason ? `. ${l.reason}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}

      {confirm && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={() => !busy && setConfirm(null)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full overflow-hidden rounded-t-2xl bg-white shadow-xl sm:max-w-md sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#e8ecf2] px-4 py-3">
              <h3 className="text-base font-bold text-[#0f1d33]">Switch {SWITCH_INFO[confirm.key].label} {confirm.on ? 'on' : 'off'}?</h3>
              <button type="button" onClick={() => setConfirm(null)} disabled={busy} aria-label="Close" className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#5a6a82] hover:bg-[#f3f5f8] cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 p-4 text-sm text-[#0f1d33]">
              <p className="text-[#5a6a82]">{confirm.on ? SWITCH_INFO[confirm.key].whenOn : SWITCH_INFO[confirm.key].whenOff}</p>
              {!confirm.on && (
                <label className="block text-xs font-semibold text-[#5a6a82]">Reason (optional, shown to your team)
                  <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={REASON_MAX} placeholder="e.g. Meta account under review"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[#e8ecf2] bg-[#f8fafc] px-3 text-sm text-[#0f1d33] focus:outline-none focus:ring-1 focus:ring-[#0f1d33]" />
                </label>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfirm(null)} disabled={busy} className="min-h-[44px] rounded-lg border border-[#d0d7e2] text-sm font-semibold text-[#0f1d33] hover:bg-[#f3f5f8] cursor-pointer">Cancel</button>
                <button type="button" onClick={apply} disabled={busy} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white cursor-pointer disabled:opacity-60 ${confirm.on ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} Switch {confirm.on ? 'on' : 'off'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
