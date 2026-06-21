import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  CheckCircle,
  DollarSign,
  Edit,
  Eye,
  Mail,
  Plus,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import FilterBar from '../../components/ui/FilterBar'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'

const revenueData = [
  { id: 1, school: 'Sri Vidya School', academicYear: '2026-27', students: 820, ratePerStudent: 100, paid: 82000, status: 'Paid', lastPayment: '01 May 2026', nextDue: '01 May 2027', invoices: 1 },
  { id: 2, school: 'Saraswathi High School', academicYear: '2026-27', students: 650, ratePerStudent: 100, paid: 65000, status: 'Paid', lastPayment: '08 Jan 2026', nextDue: '08 Jan 2027', invoices: 1 },
  { id: 3, school: 'Little Flowers Academy', academicYear: '2026-27', students: 430, ratePerStudent: 100, paid: 0, status: 'Pending', lastPayment: 'Never', nextDue: '01 Jun 2026', invoices: 0 },
  { id: 4, school: 'New Era Academy', academicYear: '2026-27', students: 570, ratePerStudent: 110, paid: 62700, status: 'Paid', lastPayment: '22 Apr 2026', nextDue: '22 Apr 2027', invoices: 1 },
  { id: 5, school: 'Bright Future School', academicYear: '2026-27', students: 390, ratePerStudent: 100, paid: 0, status: 'Overdue', lastPayment: '15 Mar 2025', nextDue: '15 Mar 2026', invoices: 1 },
  { id: 6, school: 'Gurukul Public School', academicYear: '2026-27', students: 710, ratePerStudent: 120, paid: 85200, status: 'Paid', lastPayment: '03 Sep 2025', nextDue: '03 Sep 2026', invoices: 1 },
]

const tooltipStyle = {
  background: '#1E293B',
  border: '1px solid #334155',
  borderRadius: 12,
  color: '#F1F5F9',
}

const emptyBilling = {
  school: '',
  academicYear: '2026-27',
  students: 0,
  ratePerStudent: 100,
  paid: 0,
  status: 'Pending',
  lastPayment: 'Never',
  nextDue: '01 Jun 2026',
  invoices: 0,
}

function currency(value) {
  return `₹${Number(value).toLocaleString('en-IN')}`
}

function annualAmount(row) {
  return Number(row.students || 0) * Number(row.ratePerStudent || 0)
}

function pendingAmount(row) {
  return Math.max(annualAmount(row) - Number(row.paid || 0), 0)
}

function badgeType(status) {
  if (status === 'Paid') return 'success'
  if (status === 'Pending') return 'warning'
  if (status === 'Overdue') return 'danger'
  return 'neutral'
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

export default function Revenue() {
  const { showToast } = useOutletContext()
  const [rows, setRows] = useState(revenueData)
  const [statusFilter, setStatusFilter] = useState('All')
  const [billingModalOpen, setBillingModalOpen] = useState(false)
  const [editingBilling, setEditingBilling] = useState(null)
  const [billingDraft, setBillingDraft] = useState(emptyBilling)
  const [markPaidRow, setMarkPaidRow] = useState(null)
  const [invoiceRow, setInvoiceRow] = useState(null)
  const [reminderRow, setReminderRow] = useState(null)
  const [payment, setPayment] = useState({
    method: 'Bank Transfer',
    date: '2026-06-09',
    reference: '',
  })
  const [reminderMessage, setReminderMessage] = useState('')

  const filteredRows = useMemo(() => {
    return rows.filter((row) => statusFilter === 'All' || row.status === statusFilter)
  }, [rows, statusFilter])

  const totalAnnual = rows.reduce((sum, row) => sum + annualAmount(row), 0)
  const collected = rows.reduce((sum, row) => sum + Number(row.paid || 0), 0)
  const pending = rows.reduce((sum, row) => sum + pendingAmount(row), 0)
  const overdue = rows.filter((row) => row.status === 'Overdue').reduce((sum, row) => sum + pendingAmount(row), 0)
  const chartRows = rows.map((row) => ({
    school: row.school.replace(' School', '').replace(' Academy', ''),
    collected: Number(row.paid || 0),
    pending: pendingAmount(row),
  }))

  const updateBillingDraft = (key, value) => {
    setBillingDraft((current) => ({ ...current, [key]: value }))
  }

  const openAddBilling = () => {
    setEditingBilling(null)
    setBillingDraft(emptyBilling)
    setBillingModalOpen(true)
  }

  const openEditBilling = (row) => {
    setEditingBilling(row)
    setBillingDraft(row)
    setBillingModalOpen(true)
  }

  const closeBillingModal = () => {
    setBillingModalOpen(false)
    setEditingBilling(null)
    setBillingDraft(emptyBilling)
  }

  const saveBilling = () => {
    if (!billingDraft.school.trim() || Number(billingDraft.students) <= 0 || Number(billingDraft.ratePerStudent) <= 0) {
      showToast('School, student count, and per-student yearly rate are required.', 'warning')
      return
    }

    const normalized = {
      ...billingDraft,
      students: Number(billingDraft.students),
      ratePerStudent: Number(billingDraft.ratePerStudent),
      paid: Number(billingDraft.paid),
    }

    if (editingBilling) {
      setRows((current) => current.map((row) => (row.id === editingBilling.id ? { ...normalized, id: editingBilling.id } : row)))
      showToast('Revenue entry updated', 'success')
      closeBillingModal()
      return
    }

    setRows((current) => [...current, { ...normalized, id: current.length ? Math.max(...current.map((row) => row.id)) + 1 : 1 }])
    showToast('Revenue entry added', 'success')
    closeBillingModal()
  }

  const openMarkPaid = (row) => {
    setMarkPaidRow(row)
    setPayment({ method: 'Bank Transfer', date: '2026-06-09', reference: '' })
  }

  const confirmPaid = () => {
    setRows((current) =>
      current.map((row) =>
        row.id === markPaidRow.id
          ? {
              ...row,
              paid: annualAmount(row),
              status: 'Paid',
              lastPayment: payment.date,
              invoices: row.invoices + 1,
            }
          : row,
      ),
    )
    showToast(`${markPaidRow.school} marked as paid`, 'success')
    setMarkPaidRow(null)
  }

  const openReminder = (row) => {
    setReminderRow(row)
    setReminderMessage(`Dear ${row.school}, your yearly Ansirk subscription payment of ${currency(pendingAmount(row))} is pending for ${row.academicYear}. This is calculated as ${row.students} students x ${currency(row.ratePerStudent)} per student.`)
  }

  const sendReminder = () => {
    showToast(`Reminder sent to ${reminderRow.school}`, 'success')
    setReminderRow(null)
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Revenue"
        subtitle="Track yearly school subscriptions using student count multiplied by each school's yearly per-student rate"
        action={{ label: 'Add Revenue Entry', icon: Plus, onClick: openAddBilling }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Calculated Yearly Revenue" value={currency(totalAnnual)} icon={DollarSign} color="blue" />
        <StatCard title="Collected This Year" value={currency(collected)} icon={CheckCircle} color="emerald" />
        <StatCard title="Pending Amount" value={currency(pending)} icon={DollarSign} color="amber" />
        <StatCard title="Overdue Amount" value={currency(overdue)} icon={DollarSign} color="red" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-100">Yearly Revenue by School</h2>
          <p className="mt-1 text-sm text-slate-400">Collected and pending amounts are based on each school&apos;s current student count and yearly rate per student.</p>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartRows}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="school" tick={{ fill: '#94A3B8', fontSize: 12 }} />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
              <Tooltip formatter={(value) => currency(value)} contentStyle={tooltipStyle} />
              <Bar dataKey="collected" fill="#3B82F6" radius={[8, 8, 0, 0]} />
              <Bar dataKey="pending" fill="#F59E0B" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <FilterBar>
        <div className="flex shrink-0 flex-nowrap gap-2 overflow-x-auto pb-1">
          {['All', 'Paid', 'Pending', 'Overdue'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`h-11 shrink-0 rounded-xl px-4 text-sm font-semibold transition ${
                statusFilter === status ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </FilterBar>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <DataTable columns={['School', 'Year', 'Students', 'Rate / Student / Year', 'Yearly Amount', 'Paid', 'Pending', 'Status', 'Actions']} minWidth="1280px">
          {filteredRows.map((row) => (
            <tr key={row.id} className="border-t border-slate-700">
              <td className="py-3 font-semibold text-slate-100">{row.school}</td>
              <td className="py-3 text-slate-400">{row.academicYear}</td>
              <td className="py-3 text-slate-300">{row.students.toLocaleString('en-IN')}</td>
              <td className="py-3 text-slate-300">{currency(row.ratePerStudent)}</td>
              <td className="py-3 font-semibold text-slate-100">{currency(annualAmount(row))}</td>
              <td className="py-3 text-emerald-400">{currency(row.paid)}</td>
              <td className="py-3 text-amber-400">{currency(pendingAmount(row))}</td>
              <td className="py-3">
                <Badge label={row.status} type={badgeType(row.status)} />
              </td>
              <td className="py-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openEditBilling(row)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                    <Edit size={15} />
                    Edit
                  </button>
                  {row.status !== 'Paid' && (
                    <button type="button" onClick={() => openMarkPaid(row)} className="flex h-9 items-center gap-2 rounded-xl border border-emerald-500/40 px-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/10">
                      <CheckCircle size={15} />
                      Mark Paid
                    </button>
                  )}
                  <button type="button" onClick={() => setInvoiceRow(row)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                    <Eye size={15} />
                    Invoices
                  </button>
                  {row.status !== 'Paid' && (
                    <button type="button" onClick={() => openReminder(row)} className="flex h-9 items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-300 hover:bg-blue-500/10">
                      <Mail size={15} />
                      Reminder
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      <Modal isOpen={billingModalOpen} onClose={closeBillingModal} title={editingBilling ? 'Edit Revenue Entry' : 'Add Revenue Entry'} size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="School">
            <input className={inputClass(true)} value={billingDraft.school} onChange={(event) => updateBillingDraft('school', event.target.value)} />
          </Field>
          <Field label="Academic Year">
            <input className={inputClass(true)} value={billingDraft.academicYear} onChange={(event) => updateBillingDraft('academicYear', event.target.value)} />
          </Field>
          <Field label="Current Student Count">
            <input type="number" min="0" className={inputClass(true)} value={billingDraft.students} onChange={(event) => updateBillingDraft('students', event.target.value)} />
          </Field>
          <Field label="Rate per Student per Year">
            <input type="number" min="0" className={inputClass(true)} value={billingDraft.ratePerStudent} onChange={(event) => updateBillingDraft('ratePerStudent', event.target.value)} />
          </Field>
          <Field label="Paid Amount">
            <input type="number" min="0" className={inputClass(true)} value={billingDraft.paid} onChange={(event) => updateBillingDraft('paid', event.target.value)} />
          </Field>
          <Field label="Payment Status">
            <select className={inputClass(true)} value={billingDraft.status} onChange={(event) => updateBillingDraft('status', event.target.value)}>
              <option>Paid</option>
              <option>Pending</option>
              <option>Overdue</option>
            </select>
          </Field>
          <Field label="Last Payment">
            <input className={inputClass(true)} value={billingDraft.lastPayment} onChange={(event) => updateBillingDraft('lastPayment', event.target.value)} />
          </Field>
          <Field label="Next Due">
            <input className={inputClass(true)} value={billingDraft.nextDue} onChange={(event) => updateBillingDraft('nextDue', event.target.value)} />
          </Field>
        </div>

        <div className="mt-5 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
          Calculated yearly amount: {currency(annualAmount(billingDraft))}. This is based on current student count multiplied by the per-student yearly rate. You can manually update the count, paid amount, and payment status after collecting school information.
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeBillingModal} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveBilling} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            {editingBilling ? 'Update Entry' : 'Add Entry'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(markPaidRow)} onClose={() => setMarkPaidRow(null)} title="Mark as Paid" size="md">
        {markPaidRow && (
          <>
            <div className="mb-5 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="font-bold text-slate-100">{markPaidRow.school}</p>
              <p className="mt-1 text-sm text-slate-400">
                Amount: {currency(pendingAmount(markPaidRow))} ({markPaidRow.students} students x {currency(markPaidRow.ratePerStudent)} yearly rate)
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Payment Method">
                <select className={inputClass(true)} value={payment.method} onChange={(event) => setPayment((current) => ({ ...current, method: event.target.value }))}>
                  <option>Bank Transfer</option>
                  <option>Cash</option>
                  <option>Cheque</option>
                  <option>Online</option>
                </select>
              </Field>
              <Field label="Payment Date">
                <input type="date" className={inputClass(true)} value={payment.date} onChange={(event) => setPayment((current) => ({ ...current, date: event.target.value }))} />
              </Field>
              <div className="md:col-span-2">
                <Field label="Reference Number">
                  <input className={inputClass(true)} value={payment.reference} onChange={(event) => setPayment((current) => ({ ...current, reference: event.target.value }))} />
                </Field>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setMarkPaidRow(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmPaid} className="h-10 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600">Confirm Payment</button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(reminderRow)} onClose={() => setReminderRow(null)} title="Send Reminder" size="md">
        {reminderRow && (
          <>
            <textarea
              className="min-h-44 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              value={reminderMessage}
              onChange={(event) => setReminderMessage(event.target.value)}
            />
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setReminderRow(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={sendReminder} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Send</button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(invoiceRow)} onClose={() => setInvoiceRow(null)} title="Invoices" size="md">
        {invoiceRow && (
          <div className="space-y-3">
            {Array.from({ length: Math.max(invoiceRow.invoices, 1) }).map((_, index) => (
              <div key={index} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-100">Invoice #{index + 1}</p>
                    <p className="text-sm text-slate-400">{invoiceRow.school} - {invoiceRow.academicYear}</p>
                  </div>
                  <span className="font-bold text-slate-100">{currency(annualAmount(invoiceRow))}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Calculation: {invoiceRow.students} students x {currency(invoiceRow.ratePerStudent)} per student per year
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
