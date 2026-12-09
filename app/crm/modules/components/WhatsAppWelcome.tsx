'use client'

import React, { useEffect, useState, useTransition } from 'react'
import { AlertCircle, Info, Loader2, MessageCircle, Send } from 'lucide-react'
import { toast } from 'sonner'
import { FormImportSwitch } from '@/components/FormImportSwitch'
import {
  getWelcomeWhatsAppAdmin,
  sendWelcomeWhatsAppTest,
  setWelcomeWhatsAppEnabled,
} from '../welcome-whatsapp-actions'

export default function WhatsAppWelcome() {
  const [loaded, setLoaded] = useState(false)
  const [configured, setConfigured] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [templateName, setTemplateName] = useState('crm_bulk_message')
  const [testPhone, setTestPhone] = useState('')
  const [saving, startSaving] = useTransition()
  const [testing, startTesting] = useTransition()

  useEffect(() => {
    let active = true
    getWelcomeWhatsAppAdmin().then((res) => {
      if (!active) return
      if ('error' in res) {
        toast.error(res.error)
      } else {
        setEnabled(res.enabled)
        setConfigured(res.configured)
        setTemplateName(res.templateName)
      }
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [])

  const handleToggle = () => {
    if (!enabled && !configured) {
      toast.error('Configure WhatsApp API credentials on the server before turning this ON.')
      return
    }
    const next = !enabled
    setEnabled(next)
    startSaving(async () => {
      const res = await setWelcomeWhatsAppEnabled(next)
      if (res.error) {
        setEnabled(!next)
        toast.error(res.error)
        return
      }
      toast.success(next ? 'Automatic WhatsApp welcome turned ON.' : 'Automatic WhatsApp welcome turned OFF.')
    })
  }

  const handleTest = () => {
    if (!testPhone.trim()) {
      toast.error('Enter a WhatsApp number to send the test message.')
      return
    }
    startTesting(async () => {
      const res = await sendWelcomeWhatsAppTest(testPhone)
      if (res.error) {
        toast.error(res.error)
      } else {
        toast.success(res.message || 'Test message sent.')
      }
    })
  }

  return (
    <div className="rounded-xl border border-[#e8ecf2] bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <MessageCircle className="h-5 w-5 text-[#16a34a] shrink-0" />
            <h3 className="text-base font-bold text-[#0f1d33]">Automatic WhatsApp Welcome</h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                enabled
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-[#f3f5f8] text-[#5a6a82] border border-[#e8ecf2]'
              }`}
            >
              {enabled ? 'Active' : 'Off'}
            </span>
            <span className="rounded-full bg-[#f8fafc] border border-[#e8ecf2] px-2.5 py-0.5 text-[11px] font-medium text-[#5a6a82]">
              Template: {templateName}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#5a6a82]">
            Automatically messages each new lead from the website form, Meta lead forms or Add Lead on WhatsApp. They reply "Hi" and the bot shows its menu (Explore projects). Leads who came through WhatsApp are skipped, and nobody is welcomed twice.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 min-h-[40px]">
          <FormImportSwitch
            on={enabled}
            onToggle={handleToggle}
            disabled={!loaded || saving || (!configured && !enabled)}
            onTitle="Automatic WhatsApp welcome is ON. Click to turn off."
            offTitle="Automatic WhatsApp welcome is OFF. Click to turn on."
          />
        </div>
      </div>

      {!loaded ? (
        <div className="mt-4 flex items-center gap-2 text-xs text-[#5a6a82]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading WhatsApp welcome settings...
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {!configured ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">WhatsApp API credentials missing on this server.</span> Configure{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-[11px]">WHATSAPP_ACCESS_TOKEN</code> and{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-[11px]">WHATSAPP_PHONE_NUMBER_ID</code> to enable automatic WhatsApp welcome sends.
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#e8ecf2] bg-[#f8fafc] p-3 text-xs text-[#5a6a82]">
              <Info className="h-4 w-4 text-[#1e3a5f] shrink-0 mt-0.5" />
              <div>
                Sends via Meta template <strong className="text-[#0f1d33]">{templateName}</strong> (paid template outside 24h window). Deliveries work once <strong className="text-[#0f1d33]">{templateName}</strong> is <strong className="text-[#0f1d33]">Approved</strong> on Meta and your Meta prepaid balance is funded.
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#e8ecf2] bg-[#f8fafc] p-3.5">
            <label htmlFor="wa-welcome-test-phone" className="block text-xs font-semibold text-[#0f1d33] mb-1.5">
              Send a test ({templateName})
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="wa-welcome-test-phone"
                type="tel"
                inputMode="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="10-digit WhatsApp number"
                className="flex-1 min-h-[42px] rounded-lg border border-[#e8ecf2] bg-white px-3 text-sm text-[#0f1d33] placeholder:text-[#8a99ad] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/25 focus:border-[#16a34a]"
              />
              <button
                type="button"
                disabled={!configured || testing}
                onClick={handleTest}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#16a34a] px-4 text-xs font-semibold text-white hover:bg-[#15803d] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Send test
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-[#8a99ad]">
              Tests the paid Meta template directly so you can confirm approval before switching ON.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
