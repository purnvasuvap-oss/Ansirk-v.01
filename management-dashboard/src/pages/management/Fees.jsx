import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Calculator, CreditCard, FileText, Plus, ReceiptText, Send } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const initialFeeTypes = [
  { id: 'FEE-TYPE-1', name: 'Annual Tuition Fee', appliesTo: 'Whole School', amount: 32000, dueDate: '2026-07-10', status: 'Active' },
  { id: 'FEE-TYPE-2', name: 'Transport Fee', appliesTo: 'Bus Students', amount: 12000, dueDate: '2026-07-10', status: 'Active' },
  { id: 'FEE-TYPE-3', name: 'Annual Day Event Fee', appliesTo: 'Class 6', amount: 750, dueDate: '2026-06-20', status: 'Draft' },
]

const initialStudentFees = [
  { id: 'SF001', student: 'Arjun Reddy', rollNumber: '2526001', className: '7A', feeType: 'Annual Tuition Fee', totalAmount: 32000, paid: 32000, pending: 0, dueDate: '2026-07-10', status: 'Paid', payments: [{ id: 'PAY001', amount: 32000, date: '2026-06-03', time: '10:20 AM', method: 'UPI', receipt: 'RCP-1001' }] },
  { id: 'SF002', student: 'Meena Sharma', rollNumber: '2526002', className: '7A', feeType: 'Annual Tuition Fee', totalAmount: 32000, paid: 8000, pending: 24000, dueDate: '2026-07-10', status: 'Partial', payments: [{ id: 'PAY002', amount: 8000, date: '2026-06-04', time: '11:10 AM', method: 'Cash', receipt: 'RCP-1002' }] },
  { id: 'SF003', student: 'Priya Nair', rollNumber: '2526004', className: '10A', feeType: 'Annual Day Event Fee', totalAmount: 750, paid: 0, pending: 750, dueDate: '2026-06-10', status: 'Overdue', payments: [] },
]

const initialNotices = [
  { id: 'NOTICE001', title: 'Tuition fee reminder', audience: 'Pending fee parents', channel: 'Parent app + SMS', date: '2026-06-11', status: 'Scheduled' },
  { id: 'NOTICE002', title: 'Event fee due tomorrow', audience: 'Class 6 parents', channel: 'Parent app', date: '2026-06-09', status: 'Sent' },
]

function badgeType(value = '') {
  if (['Paid', 'Active', 'Sent'].includes(value)) return 'success'
  if (['Partial', 'Scheduled', 'Draft'].includes(value)) return 'warning'
  if (['Overdue', 'Inactive'].includes(value)) return 'danger'
  return 'neutral'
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
  const { showToast } = useOutletContext()
  const [activeTab, setActiveTab] = useState('Student Fee Lookup')
  const [feeTypes, setFeeTypes] = useState(initialFeeTypes)
  const [studentFees, setStudentFees] = useState(initialStudentFees)
  const [notices, setNotices] = useState(initialNotices)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedFee, setSelectedFee] = useState(null)
  const [paymentOpen, setPaymentOpen] = useState(null)
  const [feeTypeOpen, setFeeTypeOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [paymentDraft, setPaymentDraft] = useState({ amount: '', date: '2026-06-11', time: '10:00', method: 'Cash', receipt: '' })
  const [feeTypeDraft, setFeeTypeDraft] = useState({ name: '', appliesTo: 'Whole School', amount: '', dueDate: '2026-07-10', status: 'Draft' })
  const [noticeDraft, setNoticeDraft] = useState({ title: '', audience: 'Pending fee parents', channel: 'Parent app + SMS', date: '2026-06-11', message: '' })

  const filteredFees = useMemo(() => {
    const query = search.trim().toLowerCase()
    return studentFees.filter((fee) => {
      const matchesSearch = !query || `${fee.student} ${fee.rollNumber} ${fee.className} ${fee.feeType}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All' || fee.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [search, statusFilter, studentFees])

  const totals = useMemo(() => studentFees.reduce((summary, fee) => ({
    demand: summary.demand + fee.totalAmount,
    collected: summary.collected + fee.paid,
    pending: summary.pending + fee.pending,
    overdue: summary.overdue + (fee.status === 'Overdue' ? fee.pending : 0),
  }), { demand: 0, collected: 0, pending: 0, overdue: 0 }), [studentFees])

  const savePayment = () => {
    if (!paymentOpen) return
    const amount = Number(paymentDraft.amount || 0)
    if (!amount || amount <= 0) {
      showToast('Enter a valid payment amount.', 'warning')
      return
    }

    setStudentFees((current) => current.map((fee) => {
      if (fee.id !== paymentOpen.id) return fee
      const payments = [...fee.payments, { ...paymentDraft, id: `PAY${Date.now()}`, amount, receipt: paymentDraft.receipt || `RCP-${Date.now()}` }]
      const paid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
      const pending = Math.max(fee.totalAmount - paid, 0)
      return { ...fee, payments, paid, pending, status: pending === 0 ? 'Paid' : 'Partial' }
    }))
    setPaymentOpen(null)
    setPaymentDraft({ amount: '', date: '2026-06-11', time: '10:00', method: 'Cash', receipt: '' })
    showToast('Payment recorded and receipt entry created.', 'success')
  }

  const saveFeeType = () => {
    if (!feeTypeDraft.name.trim() || !feeTypeDraft.amount) {
      showToast('Fee name and amount are required.', 'warning')
      return
    }
    setFeeTypes((current) => [...current, { ...feeTypeDraft, id: `FEE-TYPE-${Date.now()}`, amount: Number(feeTypeDraft.amount) }])
    setFeeTypeOpen(false)
    setFeeTypeDraft({ name: '', appliesTo: 'Whole School', amount: '', dueDate: '2026-07-10', status: 'Draft' })
    showToast('Fee type created.', 'success')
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

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Fees" subtitle="Track annual fees, custom fee types, payment history, receipts, and reminders" action={{ label: 'Create Fee Type', icon: Plus, onClick: () => setFeeTypeOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Yearly Demand" value={`Rs. ${totals.demand.toLocaleString()}`} icon={Calculator} color="blue" />
        <StatCard title="Collected" value={`Rs. ${totals.collected.toLocaleString()}`} icon={CreditCard} color="emerald" />
        <StatCard title="Pending" value={`Rs. ${totals.pending.toLocaleString()}`} icon={ReceiptText} color="amber" />
        <StatCard title="Overdue" value={`Rs. ${totals.overdue.toLocaleString()}`} icon={FileText} color="red" />
      </div>

      <div className="flex flex-wrap gap-2">
        {['Student Fee Lookup', 'Fee Notices', 'Fee Types'].map((tab) => (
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
                  <tr key={fee.id} className="border-t border-slate-700">
                    <td className="py-3 pr-4 font-semibold text-slate-100">{fee.student}<span className="block text-xs text-slate-500">{fee.rollNumber}</span></td>
                    <td className="py-3 pr-4 text-slate-300">{fee.className}</td>
                    <td className="py-3 pr-4 text-slate-300">{fee.feeType}</td>
                    <td className="py-3 pr-4 text-slate-300">Rs. {fee.totalAmount}</td>
                    <td className="py-3 pr-4 text-slate-300">Rs. {fee.paid}</td>
                    <td className="py-3 pr-4 text-slate-300">Rs. {fee.pending}</td>
                    <td className="py-3 pr-4 text-slate-300">{fee.dueDate}</td>
                    <td className="py-3 pr-4"><Badge label={fee.status} type={badgeType(fee.status)} /></td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setSelectedFee(fee)} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">History</button>
                        {fee.pending > 0 && <button type="button" onClick={() => setPaymentOpen(fee)} className="h-9 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">Add Payment</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <EmptyState icon={ReceiptText} title="No fee records found" subtitle="Change filters or create fee records later." />
            )}
          </section>
        </>
      )}

      {activeTab === 'Fee Notices' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <div className="mb-4 flex justify-end">
            <button type="button" onClick={() => setNoticeOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"><Send size={16} /> New Notice</button>
          </div>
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
        </section>
      )}

      {activeTab === 'Fee Types' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <DataTable columns={['Fee Type', 'Applies To', 'Amount', 'Due Date', 'Status']} minWidth="860px">
            {feeTypes.map((feeType) => (
              <tr key={feeType.id} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{feeType.name}</td>
                <td className="py-3 pr-4 text-slate-300">{feeType.appliesTo}</td>
                <td className="py-3 pr-4 text-slate-300">Rs. {feeType.amount}</td>
                <td className="py-3 pr-4 text-slate-300">{feeType.dueDate}</td>
                <td className="py-3 pr-4"><Badge label={feeType.status} type={badgeType(feeType.status)} /></td>
              </tr>
            ))}
          </DataTable>
        </section>
      )}

      <Modal isOpen={Boolean(selectedFee)} onClose={() => setSelectedFee(null)} title={selectedFee ? `${selectedFee.student} - Payment History` : 'Payment History'} size="lg">
        {selectedFee && (
          <DataTable columns={['Receipt', 'Date', 'Time', 'Amount', 'Method']} minWidth="720px">
            {selectedFee.payments.map((payment) => (
              <tr key={payment.id} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{payment.receipt}</td>
                <td className="py-3 pr-4 text-slate-300">{payment.date}</td>
                <td className="py-3 pr-4 text-slate-300">{payment.time}</td>
                <td className="py-3 pr-4 text-slate-300">Rs. {payment.amount}</td>
                <td className="py-3 pr-4 text-slate-300">{payment.method}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Modal>

      <Modal isOpen={Boolean(paymentOpen)} onClose={() => setPaymentOpen(null)} title={paymentOpen ? `Add Payment - ${paymentOpen.student}` : 'Add Payment'} size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Amount"><input className={inputClass(true)} type="number" value={paymentDraft.amount} onChange={(event) => setPaymentDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label="Date"><input className={inputClass(true)} type="date" value={paymentDraft.date} onChange={(event) => setPaymentDraft((current) => ({ ...current, date: event.target.value }))} /></Field>
          <Field label="Time"><input className={inputClass(true)} type="time" value={paymentDraft.time} onChange={(event) => setPaymentDraft((current) => ({ ...current, time: event.target.value }))} /></Field>
          <Field label="Method"><select className={inputClass(true)} value={paymentDraft.method} onChange={(event) => setPaymentDraft((current) => ({ ...current, method: event.target.value }))}>{['Cash', 'UPI', 'Card', 'Bank Transfer', 'Cheque'].map((method) => <option key={method}>{method}</option>)}</select></Field>
          <Field label="Receipt Reference"><input className={inputClass(true)} value={paymentDraft.receipt} onChange={(event) => setPaymentDraft((current) => ({ ...current, receipt: event.target.value }))} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setPaymentOpen(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={savePayment} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Payment</button>
        </div>
      </Modal>

      <Modal isOpen={feeTypeOpen} onClose={() => setFeeTypeOpen(false)} title="Create Fee Type" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Fee Name"><input className={inputClass(true)} value={feeTypeDraft.name} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, name: event.target.value }))} /></Field>
          <Field label="Applies To"><select className={inputClass(true)} value={feeTypeDraft.appliesTo} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, appliesTo: event.target.value }))}>{['Whole School', 'Class 6', 'Class 10', 'Individual Student', 'Bus Students'].map((option) => <option key={option}>{option}</option>)}</select></Field>
          <Field label="Amount"><input className={inputClass(true)} type="number" value={feeTypeDraft.amount} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, amount: event.target.value }))} /></Field>
          <Field label="Due Date"><input className={inputClass(true)} type="date" value={feeTypeDraft.dueDate} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, dueDate: event.target.value }))} /></Field>
          <Field label="Status"><select className={inputClass(true)} value={feeTypeDraft.status} onChange={(event) => setFeeTypeDraft((current) => ({ ...current, status: event.target.value }))}>{['Draft', 'Active', 'Inactive'].map((status) => <option key={status}>{status}</option>)}</select></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setFeeTypeOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveFeeType} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Create Fee Type</button>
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
    </div>
  )
}
