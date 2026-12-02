'use client'

import { useCallback, useEffect, useState } from 'react'
import { Mail, RefreshCw } from 'lucide-react'
import { getEmailQuota, type EmailQuota } from '@/app/crm/messaging/actions'

const n = (v: number) => v.toLocaleString('en-IN')

/** Live "emails left" from Resend. Same card size as the wallet cards; refreshes when `refreshKey` changes. */
export function useEmailQuota(refreshKey = 0) {
  const [q, setQ] = useState<EmailQuota | null>(null)
  const [loading, setLoading] = useState(false)
  const load = useCallback(async () => {
    setLoading(true)
    try { setQ(await getEmailQuota()) } catch { /* shown as unavailable */ } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load, refreshKey])
  return { q, loading, reload: load }
}

export function EmailQuotaCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const { q, loading, reload } = useEmailQuota(refreshKey)
  const ok = q && q.configured && !q.error && q.dailyLimit > 0
  const dayLeft = ok ? Math.max(q!.dailyLimit - q!.dailyUsed, 0) : 0
  const monthLeft = ok ? Math.max(q!.monthlyLimit - q!.monthlyUsed, 0) : 0
  const tone = !ok ? 'text-[#5a6a82]' : dayLeft === 0 || monthLeft === 0 ? 'text-red-600' : dayLeft <= 10 ? 'text-amber-600' : 'text-emerald-700'
  return (
    <button type="button" onClick={reload} disabled={loading} aria-label="Refresh emails left" title="Tap to refresh"
      className="w-full cursor-pointer rounded-xl border border-[#e8ecf2] bg-white px-3 py-2.5 text-left transition-colors hover:border-[#1e3a5f]/40 sm:w-72">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f1d33]"><Mail className="h-3.5 w-3.5 text-[#5a6a82]" /> Email allowance</span>
        <span className={`font-semibold ${tone}`}>
          {!q ? 'Loading...' : !q.configured ? 'Not set up' : !ok ? 'Unavailable' : `${n(dayLeft)} left today`}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-1 text-[10px] text-[#8a99ad]">
        {ok ? `${n(monthLeft)} left this month · tap to refresh` : q?.error || 'Add RESEND_API_KEY in Vercel'}
        {loading && <RefreshCw className="h-3 w-3 animate-spin" />}
      </p>
    </button>
  )
}
