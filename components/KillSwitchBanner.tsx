'use client'

import { useCallback, useEffect, useState } from 'react'
import { Power } from 'lucide-react'
import { getKillSwitchStatus } from '@/app/crm/modules/kill-switch-actions'
import { SWITCH_INFO, type SwitchKey } from '@/lib/kill-switch'

/** Which Kill Switches are off. Refreshes on load, every minute, when the tab is shown again, and when a switch is changed. */
export function useKillSwitchStatus() {
  const [off, setOff] = useState<{ key: SwitchKey; reason: string | null }[]>([])
  const load = useCallback(() => { getKillSwitchStatus().then((r) => setOff(r.off)).catch(() => {}) }, [])
  useEffect(() => {
    load()
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') load() }, 60000)
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    window.addEventListener('crm:kill_switch_changed', load)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.clearInterval(id); window.removeEventListener('crm:kill_switch_changed', load); document.removeEventListener('visibilitychange', onVis) }
  }, [load])
  return off
}

const EFFECT: Record<SwitchKey, string> = {
  crm: 'new leads are not being accepted',
  whatsapp: 'WhatsApp messages and bot replies are stopped',
  email: 'emails are stopped',
  sms: 'SMS is stopped',
}

export function KillSwitchBanner() {
  const off = useKillSwitchStatus().filter((o) => o.key !== 'sms') // SMS is disabled for now, so no warning for it
  if (off.length === 0) return null
  return (
    <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900 sm:text-sm">
      <Power className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        <span className="font-bold">Switched off:</span>{' '}
        {off.map((o, i) => (
          <span key={o.key}>{i > 0 ? ' · ' : ''}<b>{SWITCH_INFO[o.key].label}</b> ({EFFECT[o.key]}{o.reason ? `. ${o.reason}` : ''})</span>
        ))}
      </div>
    </div>
  )
}
