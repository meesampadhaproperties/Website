'use client'

import { useEffect, useRef } from 'react'
import { MessageCircle, X } from 'lucide-react'
import { whatsappBubble } from '@/lib/whatsapp-activity'

export interface WhatsAppActivityLead {
  id: string
  name?: string | null
  phone?: string | null
}

/**
 * WhatsApp conversation modal (customer bubbles on the left, bot replies on the right).
 * Shared by the Leads page and the Inbox page.
 */
export default function WhatsAppActivityModal({
  lead,
  activities,
  isLoading = false,
  onClose,
}: {
  lead: WhatsAppActivityLead
  activities: any[]
  isLoading?: boolean
  onClose: () => void
}) {
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isLoading && activities.length > 0) {
      const timer = window.setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }, 80)
      return () => window.clearTimeout(timer)
    }
  }, [lead.id, isLoading, activities.length])

  useEffect(() => {
    const orig = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = orig
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1d33]/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Activity"
    >
      <div className="w-full max-w-lg rounded-xl bg-white p-4 sm:p-6 shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-[#e8ecf2] gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-green-100 p-2 rounded-full text-green-600 shrink-0">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#0f1d33] truncate">WhatsApp Activity</h2>
              <p className="text-xs sm:text-sm text-[#5a6a82] truncate">
                {lead.name || 'Anonymous Lead'}{lead.phone ? ` (${lead.phone})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close WhatsApp activity"
            onClick={onClose}
            className="text-[#5a6a82] hover:text-[#0f1d33] min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-[#f3f5f8] transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#5a6a82] mb-3 sm:mb-4">Chat history and bot interactions for this lead.</p>
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-[#efeae2] flex flex-col relative rounded-lg border border-[#e8ecf2]">
          <div className="relative z-10 flex flex-col gap-3 pb-4">
            {isLoading ? (
              <div className="text-center py-8 text-[#5a6a82]">Loading history...</div>
            ) : activities.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-[#5a6a82]">
                <MessageCircle className="h-10 w-10 text-[#5a6a82]/30 mb-3" />
                <p>No messages recorded yet.</p>
              </div>
            ) : (
              activities.map((activity, idx) => {
                const time = new Date(activity.created_at).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
                const bubble = whatsappBubble(activity)

                // Customer on the left (white), the business bot on the right (green), like the WhatsApp Business app
                if (bubble.side === 'customer' || bubble.side === 'bot') {
                  const mine = bubble.side === 'bot'
                  return (
                    <div key={activity.id || idx} className={`flex flex-col max-w-[85%] mt-1 ${mine ? 'items-end self-end' : 'items-start self-start'}`}>
                      <div className={`px-3 pt-2 pb-1.5 rounded-lg shadow-sm text-sm border text-[#111b21] ${mine ? 'bg-[#d9fdd3] border-[#c3e8bd] rounded-tr-none' : 'bg-white border-[#e8ecf2] rounded-tl-none'}`}>
                        <span className={`block mb-0.5 text-[11px] font-bold leading-tight ${mine ? 'text-[#025c4c]' : 'text-[#1e3a5f]'}`}>
                          {mine ? 'WhatsApp bot' : (lead.name || 'Customer')}
                        </span>
                        <div className="whitespace-pre-wrap break-words leading-snug">{bubble.text}</div>
                        <div className="mt-1 text-right text-[10px] text-[#667781]">{time}</div>
                      </div>
                    </div>
                  )
                }

                if (bubble.side === 'hidden') return null
                // Anything else in the lead's history (enquiries, status changes, emails) is a small grey note
                return (
                  <div key={activity.id || idx} className="flex justify-center my-2">
                    <div className="max-w-[90%] bg-[#f3f5f8] text-[#5a6a82] px-3 py-1.5 rounded-2xl text-[11px] font-medium shadow-sm border border-[#e8ecf2] text-center break-words">
                      {bubble.text} • {time}
                    </div>
                  </div>
                )
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>
    </div>
  )
}
