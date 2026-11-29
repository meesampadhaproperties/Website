'use client'

import React, { useEffect, useState, useTransition } from 'react'
import { AlertCircle, CheckCircle2, Info, Loader2, MessageCircle, RotateCcw, Save, Send } from 'lucide-react'
import { toast } from 'sonner'
import { FormImportSwitch } from '@/components/FormImportSwitch'
import {
  DEFAULT_WELCOME_WHATSAPP,
  DEFAULT_WELCOME_WHATSAPP_MESSAGE,
  WELCOME_WHATSAPP_MAX_CHARS,
  WelcomeWhatsAppConfig,
  renderWelcomeWhatsAppMessage,
} from '@/lib/welcome-whatsapp'
import {
  getWelcomeWhatsAppAdmin,
  saveWelcomeWhatsApp,
  sendWelcomeWhatsAppTest,
} from '../welcome-whatsapp-actions'

const SOURCE_OPTIONS = [
  { key: 'website', label: 'Website enquiry form', hint: 'Sends when a new visitor submits the website form' },
  { key: 'meta', label: 'Meta Lead Ads', hint: 'Sends for fresh leads (< 24h) captured from Facebook / Instagram' },
  { key: 'manual', label: 'Manual (+ Add Lead)', hint: 'Sends when staff add a non-WhatsApp lead manually' },
] as const

const TOKENS = ['{name}', '{project}', '{company}'] as const

export default function WhatsAppWelcome() {
  const [loaded, setLoaded] = useState(false)
  const [configured, setConfigured] = useState(false)
  const [templateName, setTemplateName] = useState('crm_bulk_message')
  const [companyName, setCompanyName] = useState('Company')
  const [cfg, setCfg] = useState<WelcomeWhatsAppConfig>(DEFAULT_WELCOME_WHATSAPP)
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
        setCfg(res.config)
        setConfigured(res.configured)
        setTemplateName(res.templateName)
        setCompanyName(res.companyName)
      }
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [])

  const persist = (next: WelcomeWhatsAppConfig, okToast: string) => {
    startSaving(async () => {
      const res = await saveWelcomeWhatsApp(next)
      if (res.error) {
        toast.error(res.error)
        return
      }
      if (res.config) setCfg(res.config)
      toast.success(okToast)
    })
  }

  const handleToggle = () => {
    if (!cfg.enabled && !configured) {
      toast.error('Configure WhatsApp API credentials on the server before turning this ON.')
      return
    }
    const next: WelcomeWhatsAppConfig = { ...cfg, enabled: !cfg.enabled }
    setCfg(next)
    persist(next, next.enabled ? 'Automatic WhatsApp welcome turned ON.' : 'Automatic WhatsApp welcome turned OFF.')
  }

  const toggleSource = (key: 'website' | 'meta' | 'manual') => {
    setCfg((prev) => ({
      ...prev,
      sources: { ...prev.sources, [key]: !prev.sources[key] },
    }))
  }

  const appendToken = (token: string) => {
    setCfg((prev) => {
      const base = prev.message.trimEnd()
      const joined = base ? `${base} ${token}` : token
      return { ...prev, message: joined.slice(0, WELCOME_WHATSAPP_MAX_CHARS) }
    })
  }

  const handleTest = () => {
    if (!testPhone.trim()) {
      toast.error('Enter a WhatsApp number to send the test message.')
      return
    }
    startTesting(async () => {
      const res = await sendWelcomeWhatsAppTest(testPhone, cfg)
      if (res.error) {
        toast.error(res.error)
      } else {
        toast.success(res.message || 'Test message sent.')
      }
    })
  }

  const previewBody = renderWelcomeWhatsAppMessage(
    cfg,
    { name: 'Rohit Sharma', project: 'Sample Project' },
    companyName
  )

  return (
    <div className="rounded-xl border border-[#e8ecf2] bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <MessageCircle className="h-5 w-5 text-[#16a34a] shrink-0" />
            <h3 className="text-base font-bold text-[#0f1d33]">Automatic WhatsApp Welcome</h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                cfg.enabled
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-[#f3f5f8] text-[#5a6a82] border border-[#e8ecf2]'
              }`}
            >
              {cfg.enabled ? 'Active' : 'Off'}
            </span>
            <span className="rounded-full bg-[#f8fafc] border border-[#e8ecf2] px-2.5 py-0.5 text-[11px] font-medium text-[#5a6a82]">
              Template: {templateName}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#5a6a82]">
            Automatically sends a WhatsApp greeting to new non-WhatsApp leads (WhatsApp bot leads and Excel imports are never double-messaged).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 min-h-[40px]">
          <FormImportSwitch
            on={cfg.enabled}
            onToggle={handleToggle}
            disabled={!loaded || saving || (!configured && !cfg.enabled)}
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
        <div className="mt-4 space-y-4">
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
                Uses Meta template <strong className="text-[#0f1d33]">{templateName}</strong> (paid marketing template outside the 24-hour window). Deliveries succeed once <strong className="text-[#0f1d33]">{templateName}</strong> is <strong className="text-[#0f1d33]">Approved</strong> by Meta and your Meta prepaid balance is funded.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Configuration side */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#0f1d33] mb-2">Send automatically when a new lead arrives from:</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {SOURCE_OPTIONS.map((opt) => {
                    const checked = cfg.sources[opt.key]
                    return (
                      <label
                        key={opt.key}
                        title={opt.hint}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 min-h-[42px] cursor-pointer text-xs transition-colors ${
                          checked
                            ? 'border-emerald-200 bg-emerald-50 text-[#0f1d33]'
                            : 'border-[#e8ecf2] bg-white text-[#5a6a82] hover:bg-[#f8fafc]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSource(opt.key)}
                          className="h-4 w-4 rounded border-[#cbd5e1] accent-[#16a34a]"
                        />
                        <span className="font-medium leading-tight">{opt.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="wa-welcome-msg" className="text-xs font-semibold text-[#0f1d33]">
                    Welcome message body ({'{{2}}'})
                  </label>
                  <span className="text-[11px] text-[#8a99ad]">
                    {cfg.message.length} / {WELCOME_WHATSAPP_MAX_CHARS}
                  </span>
                </div>
                <textarea
                  id="wa-welcome-msg"
                  rows={4}
                  maxLength={WELCOME_WHATSAPP_MAX_CHARS}
                  value={cfg.message}
                  onChange={(e) => setCfg((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder={DEFAULT_WELCOME_WHATSAPP_MESSAGE}
                  className="w-full rounded-lg border border-[#e8ecf2] bg-white px-3 py-2 text-sm text-[#0f1d33] placeholder:text-[#8a99ad] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/25 focus:border-[#16a34a]"
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5a6a82] mr-1">Insert:</span>
                  {TOKENS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => appendToken(t)}
                      className="rounded-md border border-[#e8ecf2] bg-[#f8fafc] px-2 py-1 text-[11px] font-mono text-[#0f1d33] hover:bg-[#eef2f6] transition-colors min-h-[28px]"
                    >
                      {t}
                    </button>
                  ))}
                  <span className="text-[11px] text-[#8a99ad] ml-auto">
                    Line breaks join cleanly into one line for Meta.
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persist(cfg, 'WhatsApp welcome settings saved.')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0f1d33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a5f] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save settings
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setCfg((prev) => ({ ...prev, message: DEFAULT_WELCOME_WHATSAPP_MESSAGE }))}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#e8ecf2] bg-white px-3 py-2 text-xs font-semibold text-[#5a6a82] hover:bg-[#f8fafc] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset text
                </button>
              </div>
            </div>

            {/* Preview & Test side */}
            <div className="lg:col-span-5 space-y-3">
              <div className="rounded-xl border border-[#e8ecf2] bg-[#f8fafc] p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5a6a82]">
                    WhatsApp Preview ({templateName})
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#16a34a]" />
                </div>
                <div className="rounded-xl rounded-tl-none border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-[#0f1d33] shadow-xs">
                  <p>
                    Hello <span className="font-semibold">Rohit</span>, {previewBody}
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-emerald-200 pt-2 text-center text-[11px] font-semibold text-[#16a34a]">
                    <div className="rounded-md bg-white py-1.5 border border-emerald-200">Explore projects</div>
                    <div className="rounded-md bg-white py-1.5 border border-emerald-200">Contact us</div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#e8ecf2] bg-white p-3.5">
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
          </div>
        </div>
      )}
    </div>
  )
}
