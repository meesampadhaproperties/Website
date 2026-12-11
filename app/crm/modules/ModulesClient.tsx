'use client'

import React, { useState, useRef, useTransition } from 'react'
import { Blocks } from 'lucide-react'
import { toast } from 'sonner'
import { 
  removeReportRecipient, 
  updateReportRecipient,
  testReportEmail, 
  addReportRecipient,
  sendEmailOtp,
  verifyAndAddEmail,
  ReportRecipient,
  WaRecipient,
  getWaRecipients,
  addWaRecipient,
  updateWaRecipient,
  testReportWa,
  removeWaRecipient,
  LeadStatus,
  LeadSource
} from './actions'
import { extractTenDigitWaPhone, normalizeWaRecipientPhone } from '@/lib/phone-input'
import { DEFAULT_REPORT_TIMES, masterTimesFor, normalizeReportTimes } from '@/lib/reports/slots'

import AutomatedReportsEmail from './components/AutomatedReportsEmail'
import WhatsAppReports from './components/WhatsAppReports'
import AccessControl from './components/AccessControl'
import LeadStatusManager from './components/LeadStatusManager'
import LeadSourceManager from './components/LeadSourceManager'
import BudgetManager from './components/BudgetManager'
import WebsiteMenuManager from './components/WebsiteMenuManager'
import FooterContactManager from './components/FooterContactManager'
import SocialLinksManager from './components/SocialLinksManager'
import KillSwitchesCard from './components/KillSwitchesCard'
import SmsTemplatesManager from './components/SmsTemplatesManager'
import SmsTemplatesDisabled from './components/SmsTemplatesDisabled'
import { SMS_ENABLED } from '@/lib/sms'
import EnquiryTypeManager from './components/EnquiryTypeManager'
import EmailTemplate from './components/EmailTemplate'
import WhatsAppWelcome from './components/WhatsAppWelcome'

interface ModulesClientProps {
  initialRecipients: ReportRecipient[]
  initialWaRecipients: WaRecipient[]
  roles: any[]
  users: any[]
  initialLeadStatuses?: LeadStatus[]
  initialLeadSources?: LeadSource[]
}

export default function ModulesClient({ initialRecipients, initialWaRecipients, roles, users, initialLeadStatuses = [], initialLeadSources = [] }: ModulesClientProps) {
  const [isPending, startTransition] = useTransition()
  
  const [recipients, setRecipients] = useState<ReportRecipient[]>(initialRecipients)
  const [waRecipients, setWaRecipients] = useState<WaRecipient[]>(initialWaRecipients)
  
  // Modal State ('email' | 'wa' | null)
  const [activeModal, setActiveModal] = useState<'email' | 'wa' | null>(null)

  // Add Email Flow States
  const [newEmailName, setNewEmailName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [isSendingOtp, setIsSendingOtp] = useState(false)
  const [showOtpField, setShowOtpField] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [deletingEmailId, setDeletingEmailId] = useState<string | null>(null)
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null)
  const [editEmailName, setEditEmailName] = useState('')
  const [editEmailAddress, setEditEmailAddress] = useState('')
  const [editEmailTimings, setEditEmailTimings] = useState<string[]>([])
  const [editEmailMaster, setEditEmailMaster] = useState<string[]>([])
  const [isSavingEmailEdit, setIsSavingEmailEdit] = useState(false)

  // Inline Test Trigger States
  const [testingRowId, setTestingRowId] = useState<string | null>(null)
  const [selectedTestHour, setSelectedTestHour] = useState<string>('current')
  const [isExecutingTest, setIsExecutingTest] = useState(false)

  // WhatsApp Flow States
  const [newWaName, setNewWaName] = useState('')
  const [newWaNumber, setNewWaNumber] = useState('')
  const [isAddingWa, setIsAddingWa] = useState(false)
  const [deletingWaId, setDeletingWaId] = useState<string | null>(null)
  const [editingWaId, setEditingWaId] = useState<string | null>(null)
  const [editWaName, setEditWaName] = useState('')
  const [editWaPhone, setEditWaPhone] = useState('')
  const [editWaTimings, setEditWaTimings] = useState<string[]>([])
  const [editWaMaster, setEditWaMaster] = useState<string[]>([])
  const [isSavingWaEdit, setIsSavingWaEdit] = useState(false)
  const [isRefreshingWa, setIsRefreshingWa] = useState(false)

  // Synchronous double-click mutex refs
  const isSendingOtpRef = useRef(false)
  const isVerifyingRef = useRef(false)
  const isSavingEmailEditRef = useRef(false)
  const deletingEmailIdRef = useRef<string | null>(null)
  const isAddingWaRef = useRef(false)
  const isSavingWaEditRef = useRef(false)
  const deletingWaIdRef = useRef<string | null>(null)
  const isExecutingTestRef = useRef(false)

  const refreshWaRecipients = async () => {
    setIsRefreshingWa(true)
    try {
      const res = await getWaRecipients()
      if (res.data) {
        setWaRecipients(res.data)
      }
    } catch (e) {
      console.error('Failed to sync WA recipients:', e)
    } finally {
      setIsRefreshingWa(false)
    }
  }

  // --- Email Handlers ---
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSendingOtpRef.current) return
    const trimmedEmail = newEmail.toLowerCase().trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      toast.error('Please enter a valid email address')
      return
    }
    
    isSendingOtpRef.current = true
    setIsSendingOtp(true)
    try {
      const trimmedName = newEmailName.trim() || null
      const res = await addReportRecipient(trimmedEmail, trimmedName)
      if (res.success && res.data) {
        toast.success('Email recipient added successfully!')
        setRecipients(prev => [...prev, res.data!])
        setNewEmail('')
        setNewEmailName('')
      } else {
        toast.error('Failed to add email recipient', { description: res.error })
      }
    } finally {
      isSendingOtpRef.current = false
      setIsSendingOtp(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isVerifyingRef.current) return
    if (!otpCode || otpCode.length !== 6) {
      toast.error('Please enter a valid 6-digit code')
      return
    }

    isVerifyingRef.current = true
    setIsVerifying(true)
    try {
      const trimmedEmail = newEmail.toLowerCase().trim()
      const trimmedName = newEmailName.trim() || null
      const res = await verifyAndAddEmail(trimmedEmail, otpCode.trim(), trimmedName)
      if (res.success) {
        toast.success('Email verified and added!')
        const addedRecipient = res.data || { 
          id: Date.now().toString(), 
          email: trimmedEmail, 
          name: trimmedName, 
          created_at: new Date().toISOString() 
        }
        setRecipients([...recipients, addedRecipient])
        setNewEmail('')
        setNewEmailName('')
        setOtpCode('')
        setShowOtpField(false)
      } else {
        toast.error('Verification failed', { description: res.error })
      }
    } finally {
      isVerifyingRef.current = false
      setIsVerifying(false)
    }
  }

  const handleStartEditEmail = (r: ReportRecipient) => {
    if (testingRowId === r.id) setTestingRowId(null)
    setEditingEmailId(r.id)
    setEditEmailName(r.name || '')
    setEditEmailAddress(r.email)
    const t = normalizeReportTimes(r.report_times)
    setEditEmailTimings(t.length ? t : DEFAULT_REPORT_TIMES)
    setEditEmailMaster(masterTimesFor(t.length ? t : DEFAULT_REPORT_TIMES, r.master_times))
  }

  const handleSaveEmailEdit = async (id: string) => {
    if (isSavingEmailEditRef.current) return
    isSavingEmailEditRef.current = true
    setIsSavingEmailEdit(true)
    const trimmedName = editEmailName.trim() || null
    const trimmedEmail = editEmailAddress.trim().toLowerCase()

    try {
      const res = await updateReportRecipient(id, {
        name: trimmedName,
        email: trimmedEmail || undefined,
        report_times: editEmailTimings,
        master_times: editEmailMaster
      })

      if (res.success) {
        toast.success('Recipient updated successfully!')
        setRecipients(prev => prev.map(r => r.id === id ? {
          ...r,
          name: trimmedName,
          email: trimmedEmail || r.email,
          report_times: normalizeReportTimes(editEmailTimings),
          master_times: masterTimesFor(editEmailTimings, editEmailMaster)
        } : r))
        setEditingEmailId(null)
      } else {
        toast.error('Failed to update recipient', { description: res.error })
      }
    } finally {
      isSavingEmailEditRef.current = false
      setIsSavingEmailEdit(false)
    }
  }

  const handleDeleteEmail = async (id: string, email: string) => {
    if (deletingEmailIdRef.current) return
    if (!window.confirm(`Are you sure you want to remove ${email} from the report recipients list?`)) return
    
    deletingEmailIdRef.current = id
    setDeletingEmailId(id)
    try {
      const res = await removeReportRecipient(id)
      if (res.success) {
        toast.success('Email removed')
        setRecipients(recipients.filter(r => r.id !== id))
      } else {
        toast.error('Failed to remove email', { description: res.error })
      }
    } finally {
      deletingEmailIdRef.current = null
      setDeletingEmailId(null)
    }
  }

  // --- WhatsApp Handlers ---
    const handleAddWa = async (e: React.FormEvent) => {
      e.preventDefault()
      if (isAddingWaRef.current) return

      const clean = normalizeWaRecipientPhone(newWaNumber)
      if (!clean.valid) {
        toast.error(clean.error || 'Please enter a valid 10-digit Indian phone number')
        return
      }
      
      isAddingWaRef.current = true
      setIsAddingWa(true)
      try {
        const trimmedName = newWaName.trim() || null
        const res = await addWaRecipient(clean.phone, trimmedName)
        if (res.success && res.data) {
          toast.success('WhatsApp recipient added!')
          setWaRecipients(prev => [...prev, res.data!])
          setNewWaNumber('')
          setNewWaName('')
        } else {
          toast.error('Failed to add number', { description: res.error })
          if (res.error?.includes('already')) {
            refreshWaRecipients()
          }
        }
      } finally {
        isAddingWaRef.current = false
        setIsAddingWa(false)
      }
    } 

  const handleStartEditWa = (r: WaRecipient) => {
    if (testingRowId === r.id) setTestingRowId(null)
    setEditingWaId(r.id)
    setEditWaName(r.name || '')
    const cleanPhone = extractTenDigitWaPhone(r.phone_number)
    setEditWaPhone(cleanPhone)
    const wt = normalizeReportTimes(r.report_times)
    setEditWaTimings(wt.length ? wt : DEFAULT_REPORT_TIMES)
    setEditWaMaster(masterTimesFor(wt.length ? wt : DEFAULT_REPORT_TIMES, r.master_times))
  }

  const handleSaveWaEdit = async (id: string) => {
    if (isSavingWaEditRef.current) return

    const clean = normalizeWaRecipientPhone(editWaPhone)
    if (!clean.valid) {
      toast.error(clean.error || 'Please enter a valid 10-digit Indian phone number')
      return
    }

    isSavingWaEditRef.current = true
    setIsSavingWaEdit(true)
    try {
      const trimmedName = editWaName.trim() || null
      const normalizedTimings = normalizeReportTimes(editWaTimings)

      const res = await updateWaRecipient(id, {
        name: trimmedName,
        phone_number: clean.phone,
        report_times: normalizedTimings,
        master_times: editWaMaster
      })

      if (res.success && res.data) {
        toast.success('Recipient updated successfully!')
        setWaRecipients(waRecipients.map(r => r.id === id ? res.data! : r))
        setEditingWaId(null)
      } else {
        toast.error('Failed to update recipient', { description: res.error })
        if (res.error?.includes('not found') || res.error?.includes('another device')) {
          refreshWaRecipients()
        }
      }
    } finally {
      isSavingWaEditRef.current = false
      setIsSavingWaEdit(false)
    }
  }

  const handleDeleteWa = async (id: string, phone: string) => {
    if (deletingWaIdRef.current) return
    if (!window.confirm(`Are you sure you want to remove ${phone} from the WhatsApp report recipients?`)) return
    
    deletingWaIdRef.current = id
    setDeletingWaId(id)
    try {
      const res = await removeWaRecipient(id)
      if (res.success) {
        toast.success('Number removed')
        setWaRecipients(waRecipients.filter(r => r.id !== id))
      } else {
        toast.error('Failed to remove number', { description: res.error })
      }
    } finally {
      deletingWaIdRef.current = null
      setDeletingWaId(null)
    }
  }

  // --- Inline Test Handlers ---
  const handleToggleInlineTest = (id: string) => {
    if (testingRowId === id) {
      setTestingRowId(null)
    } else {
      setTestingRowId(id)
      setSelectedTestHour('current')
    }
  }

  const handleExecuteInlineTest = async (type: 'email' | 'wa', target: string) => {
    if (isExecutingTestRef.current) return
    isExecutingTestRef.current = true
    setIsExecutingTest(true)
    const hourNum = selectedTestHour === 'current' ? undefined : parseInt(selectedTestHour, 10)

    try {
      if (type === 'email') {
        const res = await testReportEmail(target, hourNum)
        if (res.success) {
          toast.success(`Test report email sent to ${target}`)
          setTestingRowId(null)
        } else {
          toast.error('Failed to send test email', { description: res.error })
        }
      } else {
        const res = await testReportWa(target, hourNum)
        if (res.success) {
          toast.success(`Test report WhatsApp sent to +${target}`)
          setTestingRowId(null)
        } else {
          toast.error('Failed to send test message', { description: res.error })
        }
      }
    } catch (err: any) {
      toast.error('Test execution failed', { description: err.message })
    } finally {
      isExecutingTestRef.current = false
      setIsExecutingTest(false)
    }
  }

  return (
    <div className="p-1 md:p-2 flex flex-col relative">
      {/* Header */}
      <div className="flex flex-col mb-6 shrink-0">
        <h1 className="text-2xl font-bold text-[#0f1d33] flex items-center gap-2">
          <Blocks className="w-6 h-6 text-brand" />
          Modules
        </h1>
        <p className="text-[#5a6a82] text-sm mt-1">
          Configure and manage CRM system modules, pipeline stages, and access controls.
        </p>
      </div>

      {/* Lead Pipeline & Statuses Module */}
      <div className="mb-6">
        <LeadStatusManager initialStatuses={initialLeadStatuses} />
      </div>

      {/* Lead Sources Module */}
      <div className="mb-6">
        <LeadSourceManager initialSources={initialLeadSources} />
      </div>

      {/* Budget Module */}
      <div className="mb-6">
        <BudgetManager />
      </div>

      {/* Website header "Services" dropdown */}
      <div className="mb-6">
        <WebsiteMenuManager />
      </div>

      {/* Website footer "Contact" section */}
      <div className="mb-6">
        <FooterContactManager />
      </div>

      {/* Website "Follow Us" icons */}
      <div className="mb-6">
        <SocialLinksManager />
      </div>

      {/* Enquiry Types Module */}
      <div className="mb-6">
        <EnquiryTypeManager />
      </div>

      {/* Welcome Email Template Module */}
      <div className="mb-6">
        <EmailTemplate />
      </div>

      {/* Automatic WhatsApp Welcome Module */}
      <div className="mb-6">
        <WhatsAppWelcome />
      </div>

      {/* SMS Templates (MSG91) Module */}
      <div className="mb-6">
        {SMS_ENABLED ? <SmsTemplatesManager /> : <SmsTemplatesDisabled />}
      </div>

      {/* Modules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start pb-20">
        {/* Left Column: Access Control */}
        <div className="space-y-6">
          <AccessControl roles={roles} users={users} />
        </div>

        {/* Right Column: Reports Modules */}
        <div className="space-y-6">
          <AutomatedReportsEmail
            recipients={recipients}
            newName={newEmailName}
            setNewName={setNewEmailName}
            newEmail={newEmail}
            setNewEmail={setNewEmail}
            isSendingOtp={isSendingOtp}
            showOtpField={showOtpField}
            setShowOtpField={setShowOtpField}
            otpCode={otpCode}
            setOtpCode={setOtpCode}
            isVerifying={isVerifying}
            onSendOtp={handleSendOtp}
            onVerifyOtp={handleVerifyOtp}
            isModalOpen={activeModal === 'email'}
            onOpenModal={() => setActiveModal('email')}
            onCloseModal={() => {
              setActiveModal(null)
              setTestingRowId(null)
              setEditingEmailId(null)
            }}
            editingEmailId={editingEmailId}
            editEmailName={editEmailName}
            setEditEmailName={setEditEmailName}
            editEmailAddress={editEmailAddress}
            setEditEmailAddress={setEditEmailAddress}
            editEmailTimings={editEmailTimings}
            setEditEmailTimings={setEditEmailTimings}
            editEmailMaster={editEmailMaster}
            setEditEmailMaster={setEditEmailMaster}
            isSavingEmailEdit={isSavingEmailEdit}
            onStartEditEmail={handleStartEditEmail}
            onSaveEmailEdit={handleSaveEmailEdit}
            onCancelEditEmail={() => setEditingEmailId(null)}
            testingRowId={testingRowId}
            onToggleInlineTest={handleToggleInlineTest}
            selectedTestHour={selectedTestHour}
            onSelectTestHour={setSelectedTestHour}
            isExecutingTest={isExecutingTest}
            onExecuteInlineTest={handleExecuteInlineTest}
            onCancelInlineTest={() => setTestingRowId(null)}
            deletingEmailId={deletingEmailId}
            onDeleteEmail={handleDeleteEmail}
          />

          <WhatsAppReports
            recipientsCount={waRecipients.length}
            newWaName={newWaName}
            setNewWaName={setNewWaName}
            newWaNumber={newWaNumber}
            setNewWaNumber={setNewWaNumber}
            isAddingWa={isAddingWa}
            onAddWa={handleAddWa}
            isModalOpen={activeModal === 'wa'}
            onOpenModal={() => {
              setActiveModal('wa')
              refreshWaRecipients()
            }}
            onCloseModal={() => {
              setActiveModal(null)
              setTestingRowId(null)
              setEditingWaId(null)
            }}
            isRefreshing={isRefreshingWa}
            onRefresh={refreshWaRecipients}
            waRecipients={waRecipients}
            editingWaId={editingWaId}
            editWaName={editWaName}
            setEditWaName={setEditWaName}
            editWaPhone={editWaPhone}
            setEditWaPhone={setEditWaPhone}
            editWaTimings={editWaTimings}
            setEditWaTimings={setEditWaTimings}
            editWaMaster={editWaMaster}
            setEditWaMaster={setEditWaMaster}
            isSavingWaEdit={isSavingWaEdit}
            onStartEditWa={handleStartEditWa}
            onSaveWaEdit={handleSaveWaEdit}
            onCancelEditWa={() => setEditingWaId(null)}
            testingRowId={testingRowId}
            onToggleInlineTest={handleToggleInlineTest}
            selectedTestHour={selectedTestHour}
            onSelectTestHour={setSelectedTestHour}
            isExecutingTest={isExecutingTest}
            onExecuteInlineTest={handleExecuteInlineTest}
            onCancelInlineTest={() => setTestingRowId(null)}
            deletingWaId={deletingWaId}
            onDeleteWa={handleDeleteWa}
          />
        </div>
      </div>

      {/* Kill Switches (last) */}
      <div className="mt-6">
        <KillSwitchesCard />
      </div>
    </div>
  )
}
