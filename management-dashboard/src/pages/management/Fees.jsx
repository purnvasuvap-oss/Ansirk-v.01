import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Calculator, CreditCard, FileText, Plus, Printer, ReceiptText, RefreshCw, Send, Users } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'
import { gradeOrder } from '../../utils/sectionHelper'
import { buildFeeEntry } from '../../data/bulkImportService'
import {
  applyFeeToStudents,
  defaultSchoolSettings,
  fetchFeeRecords,
  fetchStudents,
  getSchoolSettings,
  saveFeeRecord,
  saveSchoolSettings,
  saveStudentRecord,
  schoolLoginPrefix,
} from '../../data/schoolManagementRepository'

function badgeType(value = '') {
  if (['Paid', 'Active', 'Sent'].includes(value)) return 'success'
  if (['Partial', 'Scheduled', 'Draft'].includes(value)) return 'warning'
  if (['Overdue', 'Inactive'].includes(value)) return 'danger'
  return 'neutral'
}

// Payment date/time fields default to the moment the Add Payment form is opened, not a
// fixed placeholder -- otherwise a payment recorded without touching these fields would
// silently save whatever stale date/time happened to be hardcoded here.
function nowDateTime() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return {
    paidDate: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    paidTime: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  }
}

// Displays a 24-hour "HH:MM" value (what <input type="time"> stores) as "h:MM AM/PM" --
// raw 24-hour times are easy to misread as the wrong half of the day on a receipt.
function formatTime12h(value = '') {
  const [hoursRaw, minutes] = String(value).split(':')
  const hours = Number(hoursRaw)
  if (Number.isNaN(hours) || minutes === undefined) return value
  const period = hours >= 12 ? 'PM' : 'AM'
  const hours12 = hours % 12 || 12
  return `${hours12}:${minutes} ${period}`
}

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

export default function Fees() {
  const { session, school, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''
  const [activeTab, setActiveTab] = useState('Student Fee Lookup')
  const [feeTypes, setFeeTypes] = useState([])
  const [notices, setNotices] = useState([])
  const [schoolSettings, setSchoolSettings] = useState(defaultSchoolSettings)
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedFee, setSelectedFee] = useState(null)
  const [selectedPaymentIds, setSelectedPaymentIds] = useState([])
  const [paymentOpen, setPaymentOpen] = useState(null)
  const [editFeeOpen, setEditFeeOpen] = useState(null)
  const [editFeeAmountDraft, setEditFeeAmountDraft] = useState('')
  const [feeTypeOpen, setFeeTypeOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [applyingFee, setApplyingFee] = useState(false)
  const [applyFeeProgress, setApplyFeeProgress] = useState({ done: 0, total: 0 })
  const [savingDefaults, setSavingDefaults] = useState(false)
  const [gradeDefaultsDraft, setGradeDefaultsDraft] = useState({})
  const [hostelFeeDefaultDraft, setHostelFeeDefaultDraft] = useState('')
  const [receiptData, setReceiptData] = useState(null)
  const [paymentDraft, setPaymentDraft] = useState({ amount: '', method: 'Cash', reference: '', notes: '' })
  const [feeTypeDraft, setFeeTypeDraft] = useState({
    feeLabel: '',
    feeType: 'Academic',
    amount: '',
    dueDate: '2026-07-10',
    applyTo: 'All Students in School',
    className: '',
    section: '',
    specificStudents: [],
    status: 'Draft',
  })
  const [noticeDraft, setNoticeDraft] = useState({ title: '', audience: 'Pending fee parents', channel: 'Parent app + SMS', date: '2026-06-11', message: '' })
  const [studentSearch, setStudentSearch] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      if (!schoolId) return

      try {
        const [settings, studentRecords, feeRecords] = await Promise.all([
          getSchoolSettings(schoolId),
          fetchStudents(schoolId),
          fetchFeeRecords(schoolId),
        ])
        if (!active) return
        const resolvedSettings = settings || defaultSchoolSettings
        setSchoolSettings(resolvedSettings)
        setStudents(studentRecords || [])
        setFeeTypes(feeRecords || [])
        setGradeDefaultsDraft(resolvedSettings.gradeFeeDefaults || {})
        setHostelFeeDefaultDraft(resolvedSettings.hostelFeeDefault ? String(resolvedSettings.hostelFeeDefault) : '')
      } catch {
        if (active) {
          setSchoolSettings(defaultSchoolSettings)
          setStudents([])
          setFeeTypes([])
        }
      }
    }

    load()
    return () => {
      active = false
    }
  }, [schoolId])

  const studentFees = useMemo(() => students.flatMap((student) => (
    (student.fees || []).map((fee) => ({
      ...fee,
      studentId: student.rollNumber || student.id,
      student: student.name,
      rollNumber: student.rollNumber || student.id,
      className: `${student.grade}${student.section}`,
    }))
  )), [students])

  const filteredFees = useMemo(() => {
    const query = search.trim().toLowerCase()
    return studentFees.filter((fee) => {
      const matchesSearch = !query || `${fee.student} ${fee.rollNumber} ${fee.className} ${fee.type}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All' || fee.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [search, statusFilter, studentFees])

  const totals = useMemo(() => studentFees.reduce((summary, fee) => ({
    demand: summary.demand + Number(fee.totalAmount || 0),
    collected: summary.collected + Number(fee.totalPaid || 0),
    pending: summary.pending + Number(fee.totalPending || 0),
    overdue: summary.overdue + (fee.status === 'Overdue' ? Number(fee.totalPending || 0) : 0),
  }), { demand: 0, collected: 0, pending: 0, overdue: 0 }), [studentFees])

  const savePayment = async () => {
    if (!paymentOpen) return
    const amount = Number(paymentDraft.amount || 0)
    if (!amount || amount <= 0) {
      showToast('Enter a valid payment amount.', 'warning')
      return
    }

    const student = students.find((item) => (item.rollNumber || item.id) === paymentOpen.studentId)
    if (!student) {
      showToast('Student not found.', 'error')
      return
    }

    const payment = {
      id: `PAY${Date.now()}`,
      amount,
      // Captured fresh right now, not from a form field -- a payment's recorded time
      // must be the real moment it was entered, not whatever was pre-filled when the
      // modal happened to be opened (which could go stale while the form is filled in).
      ...nowDateTime(),
      method: paymentDraft.method,
      reference: paymentDraft.reference || `RCP-${Date.now()}`,
      notes: paymentDraft.notes,
      receivedBy: 'Accounts Desk',
    }

    const updatedFees = (student.fees || []).map((fee) => {
      if (fee.id !== paymentOpen.id) return fee
      const payments = [...(fee.payments || []), payment]
      const totalPaid = payments.reduce((sum, item) => sum + Number(item.amount || 0), 0)
      const totalPending = Math.max(Number(fee.totalAmount || 0) - totalPaid, 0)
      return { ...fee, payments, totalPaid, totalPending, status: totalPending === 0 ? 'Paid' : 'Partial' }
    })
    const updatedStudent = { ...student, fees: updatedFees }

    try {
      if (schoolId) await saveStudentRecord(schoolId, updatedStudent, schoolLoginPrefix(schoolSettings))
      setStudents((current) => current.map((item) => (item.id === updatedStudent.id ? updatedStudent : item)))
      setPaymentOpen(null)
      setPaymentDraft({ amount: '', method: 'Cash', reference: '', notes: '' })
      showToast('Payment recorded and receipt entry created.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to record payment.', 'error')
    }
  }

  const saveFeeAmountEdit = async () => {
    if (!editFeeOpen) return
    const totalAmount = Number(editFeeAmountDraft || 0)
    if (totalAmount < 0) {
      showToast('Enter a valid fee amount.', 'warning')
      return
    }

    const student = students.find((item) => (item.rollNumber || item.id) === editFeeOpen.studentId)
    if (!student) {
      showToast('Student not found.', 'error')
      return
    }

    const updatedFees = (student.fees || []).map((fee) => {
      if (fee.id !== editFeeOpen.id) return fee
      const totalPending = Math.max(totalAmount - Number(fee.totalPaid || 0), 0)
      return { ...fee, totalAmount, totalPending, status: totalPending === 0 ? 'Paid' : Number(fee.totalPaid || 0) > 0 ? 'Partial' : 'Pending' }
    })
    const updatedStudent = { ...student, fees: updatedFees }

    try {
      if (schoolId) await saveStudentRecord(schoolId, updatedStudent, schoolLoginPrefix(schoolSettings))
      setStudents((current) => current.map((item) => (item.id === updatedStudent.id ? updatedStudent : item)))
      setEditFeeOpen(null)
      showToast('Fee amount updated for this student. Grade Fee Defaults and other students are unaffected.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to update fee amount.', 'error')
    }
  }

  const saveFeeType = async () => {
    if (!feeTypeDraft.feeLabel.trim() || !feeTypeDraft.amount) {
      showToast('Fee label and amount are required.', 'warning')
      return
    }

    const amount = Number(feeTypeDraft.amount)
    const academicYear = schoolSettings.academicYear || defaultSchoolSettings.academicYear
    const newFeeTypeDoc = {
      id: `FEE-TYPE-${Date.now()}`,
      name: feeTypeDraft.feeLabel.trim(),
      feeType: feeTypeDraft.feeType,
      appliesTo: feeTypeDraft.applyTo,
      amount,
      dueDate: feeTypeDraft.dueDate,
      status: feeTypeDraft.status,
      academicYear,
      className: feeTypeDraft.className || '',
      section: feeTypeDraft.section || '',
      specificStudents: feeTypeDraft.specificStudents || [],
    }

    let targets
    if (feeTypeDraft.applyTo === 'All Students in School') {
      targets = students.filter((student) => student.status === 'Active')
    } else if (feeTypeDraft.applyTo === 'Selected Class/Section') {
      targets = students.filter((student) => (
        student.status === 'Active'
        && student.grade === feeTypeDraft.className
        && (!feeTypeDraft.section || student.section === feeTypeDraft.section)
      ))
    } else {
      targets = students.filter((student) => feeTypeDraft.specificStudents.includes(student.rollNumber || student.id))
    }

    if (!targets.length) {
      showToast('No matching students found for this fee -- adjust Apply To before saving.', 'warning')
      return
    }

    const studentFeeUpdates = targets.map((student) => ({
      id: student.rollNumber || student.id,
      fees: [
        ...(student.fees || []),
        buildFeeEntry({ type: newFeeTypeDoc.name, amount, dueDate: newFeeTypeDoc.dueDate, academicYear, idSuffix: 'adhoc' }),
      ],
    }))

    setApplyingFee(true)
    setApplyFeeProgress({ done: 0, total: studentFeeUpdates.length })
    try {
      if (schoolId) {
        await saveFeeRecord(schoolId, newFeeTypeDoc)
        await applyFeeToStudents(schoolId, studentFeeUpdates, (done, total) => setApplyFeeProgress({ done, total }))
      }
      setFeeTypes((current) => [...current, newFeeTypeDoc])
      setStudents((current) => current.map((student) => {
        const update = studentFeeUpdates.find((item) => item.id === (student.rollNumber || student.id))
        return update ? { ...student, fees: update.fees } : student
      }))
      setFeeTypeOpen(false)
      setFeeTypeDraft({
        feeLabel: '',
        feeType: 'Academic',
        amount: '',
        dueDate: '2026-07-10',
        applyTo: 'All Students in School',
        className: '',
        section: '',
        specificStudents: [],
        status: 'Draft',
      })
      setStudentSearch('')
      showToast(`Fee applied to ${targets.length} student${targets.length === 1 ? '' : 's'}.`, 'success')
    } catch (error) {
      showToast(error.message || 'Unable to save fee record.', 'error')
    } finally {
      setApplyingFee(false)
    }
  }

  const saveFeeDefaults = async () => {
    if (!schoolId) {
      showToast('School ID is required to save fee defaults.', 'warning')
      return
    }

    setSavingDefaults(true)
    try {
      const cleanedGradeDefaults = Object.fromEntries(
        Object.entries(gradeDefaultsDraft)
          .map(([grade, value]) => [grade, Number(value || 0)])
          .filter(([, value]) => value > 0),
      )
      const hostelFeeDefault = Number(hostelFeeDefaultDraft || 0)
      await saveSchoolSettings(schoolId, { ...schoolSettings, gradeFeeDefaults: cleanedGradeDefaults, hostelFeeDefault })
      setSchoolSettings((current) => ({ ...current, gradeFeeDefaults: cleanedGradeDefaults, hostelFeeDefault }))
      showToast('Fee defaults saved. New students will pre-fill from these amounts.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to save fee defaults.', 'error')
    } finally {
      setSavingDefaults(false)
    }
  }

  const sendNotice = () => {
    if (!noticeDraft.title.trim()) {
      showToast('Add notice title before sending.', 'warning')
      return
    }
    setNotices((current) => [{ ...noticeDraft, id: `NOTICE${Date.now()}`, status: 'Scheduled' }, ...current])
    setNoticeOpen(false)
    setNoticeDraft({ title: '', audience: 'Pending fee parents', channel: 'Parent app + SMS', date: '2026-06-11', message: '' })
    showToast('Fee notice scheduled.', 'success')
  }

  const printReceipt = (fee, payments) => {
    setReceiptData({ fee, payments, student: fee.student, rollNumber: fee.rollNumber, className: fee.className })
    window.setTimeout(() => window.print(), 50)
  }

  const togglePaymentSelection = (paymentId) => {
    setSelectedPaymentIds((current) => (
      current.includes(paymentId) ? current.filter((id) => id !== paymentId) : [...current, paymentId]
    ))
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Fees" subtitle="Track annual fees, custom fee types, payment history, receipts, and reminders" action={{ label: 'Add New Fee', icon: Plus, onClick: () => setFeeTypeOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Yearly Demand" value={`Rs. ${totals.demand.toLocaleString()}`} icon={Calculator} color="blue" />
        <StatCard title="Collected" value={`Rs. ${totals.collected.toLocaleString()}`} icon={CreditCard} color="emerald" />
        <StatCard title="Pending" value={`Rs. ${totals.pending.toLocaleString()}`} icon={ReceiptText} color="amber" />
        <StatCard title="Overdue" value={`Rs. ${totals.overdue.toLocaleString()}`} icon={FileText} color="red" />
      </div>

      <div className="flex flex-wrap gap-2">
        {['Student Fee Lookup', 'Fee Notices', 'Fee Types', 'Grade Fee Defaults'].map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`h-10 rounded-xl px-4 text-sm font-semibold ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Student Fee Lookup' && (
        <>
          <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_200px]">
              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
                <SearchBar value={search} onChange={setSearch} placeholder="Search student, roll number, class, or fee type" />
              </label>
              <Field label="Status">
                <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  {['All', 'Paid', 'Partial', 'Pending', 'Overdue'].map((status) => <option key={status}>{status}</option>)}
                </select>
              </Field>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
            {filteredFees.length ? (
              <DataTable columns={['Student', 'Class', 'Fee Type', 'Total', 'Paid', 'Pending', 'Due Date', 'Status', 'Actions']} minWidth="1100px">
                {filteredFees.map((fee) => (
                  <tr key={`${fee.studentId}-${fee.id}`} className="border-t border-slate-700">
                    <td className="py-3 pr-4 font-semibold text-slate-100">{fee.student}<span className="block text-xs text-slate-500">{fee.rollNumber}</span></td>
                    <td className="py-3 pr-4 text-slate-300">{fee.className}</td>
                    <td className="py-3 pr-4 text-slate-300">{fee.type}</td>
                    <td className="py-3 pr-4 text-slate-300">Rs. {fee.totalAmount}</td>
                    <td className="py-3 pr-4 text-slate-300">Rs. {fee.totalPaid}</td>
                    <td className="py-3 pr-4 text-slate-300">Rs. {fee.totalPending}</td>
                    <td className="py-3 pr-4 text-slate-300">{fee.dueDate || '-'}</td>
                    <td className="py-3 pr-4"><Badge label={fee.status} type={badgeType(fee.status)} /></td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setSelectedFee(fee); setSelectedPaymentIds([]) }} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">History</button>
                        <button type="button" onClick={() => { setEditFeeOpen(fee); setEditFeeAmountDraft(String(fee.totalAmount ?? '')) }} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Edit Amount</button>
                        {fee.totalPending > 0 && <button type="button" onClick={() => { setPaymentOpen(fee); setPaymentDraft({ amount: fee.totalPending || '', method: 'Cash', reference: '', notes: '' }) }} className="h-9 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">Add Payment</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <EmptyState icon={ReceiptText} title="No fee records found" subtitle="Change filters, or create a fee from Add New Fee / Grade Fee Defaults." />
            )}
          </section>
        </>
      )}

      {activeTab === 'Fee Notices' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <div className="mb-4 flex justify-end">
            <button type="button" onClick={() => setNoticeOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"><Send size={16} /> New Notice</button>
          </div>
          {notices.length ? (
            <DataTable columns={['Title', 'Audience', 'Channel', 'Date', 'Status']} minWidth="860px">
              {notices.map((notice) => (
                <tr key={notice.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4 font-semibold text-slate-100">{notice.title}</td>
                  <td className="py-3 pr-4 text-slate-300">{notice.audience}</td>
                  <td className="py-3 pr-4 text-slate-300">{notice.channel}</td>
                  <td className="py-3 pr-4 text-slate-300">{notice.date}</td>
                  <td className="py-3 pr-4"><Badge label={notice.status} type={badgeType(notice.status)} /></td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState icon={Send} title="No fee notices yet" subtitle="Create one when you're ready to notify parents." />
          )}
        </section>
      )}

      {activeTab === 'Fee Types' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          {feeTypes.length ? (
            <DataTable columns={['Fee Type', 'Applies To', 'Amount', 'Due Date', 'Status']} minWidth="860px">
              {feeTypes.map((feeType) => (
                <tr key={feeType.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4 font-semibold text-slate-100">
                    {feeType.name}
                    {feeType.feeType && <span className="block text-xs text-slate-500">{feeType.feeType}</span>}
                  </td>
                  <td className="py-3 pr-4 text-slate-300">
                    {feeType.appliesTo}
                    {feeType.className && <span className="block text-xs text-slate-500">{feeType.className}{feeType.section ? `-${feeType.section}` : ''}</span>}
                  </td>
                  <td className="py-3 pr-4 text-slate-300">Rs. {feeType.amount}</td>
                  <td className="py-3 pr-4 text-slate-300">{feeType.dueDate}</td>
                  <td className="py-3 pr-4"><Badge label={feeType.status} type={badgeType(feeType.status)} /></td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState icon={ReceiptText} title="No fee types created yet" subtitle="Use Add New Fee to create tuition, hostel, canteen, or event fees." />
          )}
        </section>
      )}

      {activeTab === 'Grade Fee Defaults' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <p className="text-sm leading-6 text-slate-400">
            Set a default annual tuition fee per grade, and a default hostel fee. When a new student is added in a
            grade below, this amount pre-fills automatically (still editable before submit). A bulk-import
            spreadsheet with its own fee column always overrides these defaults.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {gradeOrder.map((grade) => (
              <Field key={grade} label={`${grade} — Tuition Fee (₹)`}>
                <input
                  className={inputClass(true)}
                  type="number"
                  min="0"
                  value={gradeDefaultsDraft[grade] || ''}
                  onChange={(event) => setGradeDefaultsDraft((current) => ({ ...current, [grade]: event.target.value }))}
                  placeholder="0"
                />
              </Field>
            ))}
          </div>
          {schoolSettings.hostelEnabled && (
            <div className="mt-4 max-w-xs">
              <Field label="Hostel Fee — Default (₹)">
                <input
                  className={inputClass(true)}
                  type="number"
                  min="0"
                  value={hostelFeeDefaultDraft}
                  onChange={(event) => setHostelFeeDefaultDraft(event.target.value)}
                  placeholder="0"
                />
              </Field>
            </div>
          )}
          <button type="button" onClick={saveFeeDefaults} disabled={savingDefaults} className="mt-6 flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
            {savingDefaults && <RefreshCw size={14} className="animate-spin" />}
            {savingDefaults ? 'Saving...' : 'Save Fee Defaults'}
          </button>
        </section>
      )}

      <Modal isOpen={Boolean(selectedFee)} onClose={() => setSelectedFee(null)} title={selectedFee ? `${selectedFee.student} - Payment History` : 'Payment History'} size="lg">
        {selectedFee && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Tick two or more payments (e.g. separate installments) to print one combined receipt covering all of them, instead of printing each one separately.
            </p>
            <DataTable columns={['Select', 'Reference', 'Date', 'Time', 'Amount', 'Method', 'Receipt']} minWidth="900px">
              {selectedFee.payments.map((payment) => (
                <tr key={payment.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4">
                    <input
                      type="checkbox"
                      checked={selectedPaymentIds.includes(payment.id)}
                      onChange={() => togglePaymentSelection(payment.id)}
                      className="h-5 w-5 accent-blue-500"
                    />
                  </td>
                  <td className="py-3 pr-4 font-semibold text-slate-100">{payment.reference || '-'}</td>
                  <td className="py-3 pr-4 text-slate-300">{payment.paidDate}</td>
                  <td className="py-3 pr-4 text-slate-300">{formatTime12h(payment.paidTime)}</td>
                  <td className="py-3 pr-4 text-slate-300">Rs. {payment.amount}</td>
                  <td className="py-3 pr-4 text-slate-300">{payment.method}</td>
                  <td className="py-3 pr-4">
                    <button type="button" onClick={() => printReceipt(selectedFee, [payment])} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                      <Printer size={14} /> Print / Download
                    </button>
                  </td>
                </tr>
              ))}
            </DataTable>
            {selectedPaymentIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/25 bg-blue-500/10 p-3">
                <p className="text-sm font-semibold text-blue-100">
                  {selectedPaymentIds.length} payment{selectedPaymentIds.length === 1 ? '' : 's'} selected -- combined total Rs. {
                    selectedFee.payments.filter((payment) => selectedPaymentIds.includes(payment.id)).reduce((sum, payment) => sum + Number(payment.amount || 0), 0).toLocaleString()
                  }
                </p>
                <button
                  type="button"
                  onClick={() => printReceipt(selectedFee, selectedFee.payments.filter((payment) => selectedPaymentIds.includes(payment.id)))}
                  className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
                >
                  <Printer size={15} /> Print Combined Receipt
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(paymentOpen)} onClose={() => setPaymentOpen(null)} title={paymentOpen ? `Add Payment - ${paymentOpen.student}` : 'Add Payment'} size="lg">
        <p className="mb-4 rounded-xl border border-blue-500/25 bg-blue-500/10 p-3 text-sm leading-6 text-blue-100">
          This payment is timestamped automatically with the real date and time you click Save Payment -- it isn't editable, so the record always reflects when it was actually entered.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Amount"><input className={inputClass(true)} type="number" value={paymentDraft.amount} onChange={(event) => setPaymentDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label="Method"><select className={inputClass(true)} value={paymentDraft.method} onChange={(event) => setPaymentDraft((current) => ({ ...current, method: event.target.value }))}>{['Cash', 'UPI', 'Card', 'Bank Transfer', 'Cheque'].map((method) => <option key={method}>{method}</option>)}</select></Field>
          <Field label="Receipt Reference"><input className={inputClass(true)} value={paymentDraft.reference} onChange={(event) => setPaymentDraft((current) => ({ ...current, reference: event.target.value }))} placeholder="Auto-generated if left blank" /></Field>
          <Field label="Notes"><input className={inputClass(true)} value={paymentDraft.notes} onChange={(event) => setPaymentDraft((current) => ({ ...current, notes: event.target.value }))} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setPaymentOpen(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={savePayment} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Payment</button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(editFeeOpen)} onClose={() => setEditFeeOpen(null)} title={editFeeOpen ? `Edit Fee Amount - ${editFeeOpen.student}` : 'Edit Fee Amount'} size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-400">
            Changes only this student's fee amount. The Grade Fee Default and every other student stay unaffected.
          </p>
          <Field label="Total Fee Amount (₹)">
            <input className={inputClass(true)} type="number" min="0" value={editFeeAmountDraft} onChange={(event) => setEditFeeAmountDraft(event.target.value)} />
          </Field>
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setEditFeeOpen(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
            <button type="button" onClick={saveFeeAmountEdit} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Amount</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={feeTypeOpen} onClose={() => { if (!applyingFee) setFeeTypeOpen(false) }} title="Add New Fee" size="xl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Fee Label"><input className={inputClass(true)} value={feeTypeDraft.feeLabel} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, feeLabel: event.target.value }))} placeholder="Annual Tuition Fee" /></Field>
          <Field label="Fee Type">
            <select className={inputClass(true)} value={feeTypeDraft.feeType} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, feeType: event.target.value }))}>
              {['Academic', 'Bus', 'Canteen', ...(schoolSettings.hostelEnabled ? ['Hostel'] : []), 'Event', 'Extra Exam', 'Other'].map((option) => <option key={option}>{option}</option>)}
            </select>
          </Field>
          <Field label="Amount ₹"><input className={inputClass(true)} type="number" min="0" value={feeTypeDraft.amount} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label="Due Date"><input className={inputClass(true)} type="date" value={feeTypeDraft.dueDate} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, dueDate: event.target.value }))} /></Field>
          <Field label="Apply To">
            <div className="space-y-2">
              {['All Students in School', 'Selected Class/Section', 'Specific Students'].map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm text-slate-200">
                  <input type="radio" name="applyTo" checked={feeTypeDraft.applyTo === option} onChange={() => setFeeTypeDraft((current) => ({ ...current, applyTo: option }))} />
                  {option}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Academic Year">
            <input className={inputClass(true)} value={schoolSettings.academicYear || defaultSchoolSettings.academicYear} readOnly />
          </Field>

          {feeTypeDraft.applyTo === 'Selected Class/Section' && (
            <>
              <Field label="Class">
                <input className={inputClass(true)} value={feeTypeDraft.className} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, className: event.target.value }))} placeholder="7" />
              </Field>
              <Field label="Section (optional -- blank applies to whole class)">
                <input className={inputClass(true)} value={feeTypeDraft.section} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, section: event.target.value.toUpperCase() }))} placeholder="A" />
              </Field>
            </>
          )}

          {feeTypeDraft.applyTo === 'Specific Students' && (
            <div className="md:col-span-2 space-y-3">
              <Field label="Search Students">
                <input className={inputClass(true)} value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search student name or roll number" />
              </Field>
              <div className="max-h-60 space-y-2 overflow-auto rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
                {students
                  .filter((student) => `${student.name} ${student.rollNumber} ${student.grade}${student.section}`.toLowerCase().includes(studentSearch.trim().toLowerCase()))
                  .map((student) => {
                    const id = student.rollNumber || student.id
                    const selected = feeTypeDraft.specificStudents.includes(id)
                    return (
                      <label key={id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2">
                        <div>
                          <p className="font-semibold text-slate-100">{student.name}</p>
                          <p className="text-xs text-slate-500">{student.rollNumber} | {student.grade} - {student.section}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(event) => setFeeTypeDraft((current) => ({
                            ...current,
                            specificStudents: event.target.checked
                              ? [...current.specificStudents, id]
                              : current.specificStudents.filter((studentId) => studentId !== id),
                          }))}
                          className="h-5 w-5 accent-blue-500"
                        />
                      </label>
                    )
                  })}
                {!students.length && (
                  <div className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">
                    No students available for specific fee assignment.
                  </div>
                )}
              </div>
            </div>
          )}

          <Field label="Status">
            <select className={inputClass(true)} value={feeTypeDraft.status} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, status: event.target.value }))}>
              {['Draft', 'Active', 'Inactive'].map((status) => <option key={status}>{status}</option>)}
            </select>
          </Field>
        </div>
        {applyingFee && (
          <div className="mt-4 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-100">
              <RefreshCw size={16} className="animate-spin" />
              Applying fee to {applyFeeProgress.done} of {applyFeeProgress.total} students...
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-blue-950/50">
              <div
                className="h-full rounded-full bg-blue-400 transition-all duration-200 ease-out"
                style={{ width: `${applyFeeProgress.total ? Math.round((applyFeeProgress.done / applyFeeProgress.total) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setFeeTypeOpen(false)} disabled={applyingFee} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={saveFeeType} disabled={applyingFee} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
            {applyingFee && <RefreshCw size={14} className="animate-spin" />}
            {applyingFee ? 'Saving...' : 'Save Fee'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={noticeOpen} onClose={() => setNoticeOpen(false)} title="Schedule Fee Notice" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Title"><input className={inputClass(true)} value={noticeDraft.title} onChange={(event) => setNoticeDraft((current) => ({ ...current, title: event.target.value }))} /></Field>
          <Field label="Audience"><select className={inputClass(true)} value={noticeDraft.audience} onChange={(event) => setNoticeDraft((current) => ({ ...current, audience: event.target.value }))}>{['Pending fee parents', 'Overdue fee parents', 'Class 6 parents', 'All parents'].map((option) => <option key={option}>{option}</option>)}</select></Field>
          <Field label="Channel"><select className={inputClass(true)} value={noticeDraft.channel} onChange={(event) => setNoticeDraft((current) => ({ ...current, channel: event.target.value }))}>{['Parent app', 'Parent app + SMS', 'Email', 'WhatsApp draft'].map((option) => <option key={option}>{option}</option>)}</select></Field>
          <Field label="Send Date"><input className={inputClass(true)} type="date" value={noticeDraft.date} onChange={(event) => setNoticeDraft((current) => ({ ...current, date: event.target.value }))} /></Field>
          <Field label="Message"><textarea className={textareaClass} value={noticeDraft.message} onChange={(event) => setNoticeDraft((current) => ({ ...current, message: event.target.value }))} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setNoticeOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={sendNotice} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Schedule Notice</button>
        </div>
      </Modal>

      {receiptData && (() => {
        const receiptTotal = receiptData.payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
        return (
          <div id="receipt-print-root" className="fixed -left-[9999px] top-0 w-[720px] bg-white p-10 text-slate-900">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <p className="text-2xl font-bold">{school?.name || 'School'}</p>
                <p className="text-sm text-slate-600">{school?.location}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">Fee Receipt</p>
                <p className="text-sm text-slate-600">{receiptData.payments.length > 1 ? `${receiptData.payments.length} payments combined` : (receiptData.payments[0]?.reference || '-')}</p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
              <p><span className="font-semibold">Student:</span> {receiptData.student}</p>
              <p><span className="font-semibold">Roll Number:</span> {receiptData.rollNumber}</p>
              <p><span className="font-semibold">Class:</span> {receiptData.className}</p>
              <p><span className="font-semibold">Academic Year:</span> {receiptData.fee.academicYear}</p>
              <p><span className="font-semibold">Fee Type:</span> {receiptData.fee.type}</p>
            </div>

            <table className="mt-6 w-full text-sm">
              <thead>
                <tr className="border-b-2 border-slate-300 text-left">
                  <th className="py-1 pr-3 font-semibold">Date</th>
                  <th className="py-1 pr-3 font-semibold">Time</th>
                  <th className="py-1 pr-3 font-semibold">Method</th>
                  <th className="py-1 pr-3 font-semibold">Reference</th>
                  <th className="py-1 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {receiptData.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-slate-200">
                    <td className="py-1.5 pr-3">{payment.paidDate}</td>
                    <td className="py-1.5 pr-3">{formatTime12h(payment.paidTime)}</td>
                    <td className="py-1.5 pr-3">{payment.method}</td>
                    <td className="py-1.5 pr-3">{payment.reference || '-'}</td>
                    <td className="py-1.5 text-right">Rs. {payment.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-6 rounded-xl border border-slate-300 p-4">
              <div className="flex items-center justify-between text-sm"><span>Total Fee Amount</span><span>Rs. {receiptData.fee.totalAmount}</span></div>
              <div className="mt-2 flex items-center justify-between text-lg font-bold"><span>Amount Paid (this receipt)</span><span>Rs. {receiptTotal.toLocaleString()}</span></div>
              <div className="mt-2 flex items-center justify-between text-sm text-slate-600"><span>Remaining Balance (after all payments)</span><span>Rs. {receiptData.fee.totalPending}</span></div>
            </div>
            {receiptData.payments.some((payment) => payment.notes) && (
              <div className="mt-4 text-sm text-slate-600">
                {receiptData.payments.filter((payment) => payment.notes).map((payment) => (
                  <p key={payment.id}>Note ({payment.paidDate}): {payment.notes}</p>
                ))}
              </div>
            )}
            <p className="mt-10 text-xs text-slate-500">Received by: {receiptData.payments[0]?.receivedBy || 'Accounts Desk'}</p>
          </div>
        )
      })()}
    </div>
  )
}
