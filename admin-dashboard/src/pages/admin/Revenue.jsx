import { useEffect, useMemo, useState } from 'react'
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { useOutletContext } from 'react-router-dom'
import {
  CheckCircle,
  DollarSign,
  Edit,
  Eye,
  Mail,
  Megaphone,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import {
  defaultRevenueSettings,
  ensureRevenueSettings,
  subscribeToRevenueSettings,
} from '../../data/revenueSettingsRepository'
import {
  firebaseErrorMessage,
  SCHOOLS_COLLECTION,
  schoolsSeed,
  seedMissingSchools,
  subscribeToSchools,
} from '../../data/schoolsRepository'
import { firebaseDb } from '../../lib/firebase'
import { inputClass } from '../../utils/uiClasses'

const tooltipStyle = {
  background: '#1E293B',
  border: '1px solid #334155',
  borderRadius: 12,
  color: '#F1F5F9',
}

function currency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

function badgeType(status) {
  if (status === 'Paid') return 'success'
  if (status === 'Pending') return 'warning'
  if (status === 'Inactive') return 'danger'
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

function shortSchoolName(name = '') {
  return name
    .replace(' School', '')
    .replace(' Academy', '')
    .replace(' Public', '')
    .slice(0, 14)
}

function revenueStatusForSchool(school) {
  if (school.status === 'Inactive') return 'Inactive'
  return school.revenue?.paymentStatus || (school.status === 'Active' ? 'Paid' : 'Pending')
}

function schoolStatusForRevenue(status) {
  if (status === 'Paid') return 'Active'
  if (status === 'Inactive') return 'Inactive'
  return 'Pending'
}

function buildRevenueRows(schools, settings) {
  return schools.map((school) => {
    const revenue = school.revenue || {}
    const students = Number(school.students || 0)
    const collectionRatePerStudent = Number(school.collectionRatePerStudent ?? revenue.collectionRatePerStudent ?? settings.collectionRatePerStudent ?? 0)
    const ansirkSharePerStudent = Number(settings.ansirkSharePerStudent || 0)
    const grossCollection = students * collectionRatePerStudent
    const ansirkShare = students * ansirkSharePerStudent
    const marketingShare = Math.max(grossCollection - ansirkShare, 0)
    const paymentStatus = revenueStatusForSchool(school)
    const paidAmount = revenue.paidAmount !== undefined
      ? Number(revenue.paidAmount || 0)
      : paymentStatus === 'Paid'
        ? grossCollection
        : 0

    return {
      id: school.id,
      schoolId: school.id,
      schoolName: school.name,
      city: school.location,
      state: school.state,
      pincode: school.pincode,
      academicYear: revenue.academicYear || settings.academicYear,
      students,
      collectionRatePerStudent,
      ansirkSharePerStudent,
      grossCollection,
      ansirkShare,
      marketingShare,
      paidAmount,
      pendingAmount: Math.max(grossCollection - paidAmount, 0),
      paymentStatus,
      lastPayment: revenue.lastPayment || (paymentStatus === 'Paid' ? school.joined : 'Never'),
      nextDue: revenue.nextDue || '',
      paymentMethod: revenue.paymentMethod || 'Bank Transfer',
      reference: revenue.reference || '',
      invoices: Number(revenue.invoices || (paymentStatus === 'Paid' ? 1 : 0)),
      notes: revenue.notes || '',
      originalSchool: school,
    }
  })
}

export default function Revenue() {
  const { showToast } = useOutletContext()
  const [schools, setSchools] = useState([])
  const [settings, setSettings] = useState(defaultRevenueSettings)
  const [loading, setLoading] = useState(true)
  const [databaseReady, setDatabaseReady] = useState(false)
  const [databaseError, setDatabaseError] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [editingRow, setEditingRow] = useState(null)
  const [draft, setDraft] = useState(null)
  const [markPaidRow, setMarkPaidRow] = useState(null)
  const [invoiceRow, setInvoiceRow] = useState(null)
  const [reminderRow, setReminderRow] = useState(null)
  const [reminderMessage, setReminderMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let unsubscribeSchools = () => {}
    let unsubscribeSettings = () => {}
    let cancelled = false

    const connectRevenue = async () => {
      try {
        await seedMissingSchools()
        await ensureRevenueSettings()

        unsubscribeSettings = subscribeToRevenueSettings(
          (nextSettings) => {
            if (cancelled) return
            setSettings(nextSettings)
          },
          (error) => {
            if (cancelled) return
            setDatabaseReady(false)
            setDatabaseError(firebaseErrorMessage(error))
          },
        )

        unsubscribeSchools = subscribeToSchools(
          (items) => {
            if (cancelled) return
            setSchools(items)
            setLoading(false)
            setDatabaseReady(true)
            setDatabaseError('')
          },
          (error) => {
            if (cancelled) return
            setSchools(schoolsSeed)
            setLoading(false)
            setDatabaseReady(false)
            setDatabaseError(firebaseErrorMessage(error))
          },
        )
      } catch (error) {
        if (cancelled) return
        setSchools(schoolsSeed)
        setLoading(false)
        setDatabaseReady(false)
        setDatabaseError(firebaseErrorMessage(error))
      }
    }

    connectRevenue()

    return () => {
      cancelled = true
      unsubscribeSchools()
      unsubscribeSettings()
    }
  }, [])

  const rows = useMemo(() => buildRevenueRows(schools, settings), [schools, settings])
  const filteredRows = useMemo(() => rows.filter((row) => statusFilter === 'All' || row.paymentStatus === statusFilter), [rows, statusFilter])

  const totals = useMemo(() => {
    return rows.reduce((summary, row) => ({
      grossCollection: summary.grossCollection + row.grossCollection,
      ansirkShare: summary.ansirkShare + row.ansirkShare,
      marketingShare: summary.marketingShare + row.marketingShare,
      pendingAmount: summary.pendingAmount + row.pendingAmount,
      paidAmount: summary.paidAmount + row.paidAmount,
      students: summary.students + row.students,
    }), {
      grossCollection: 0,
      ansirkShare: 0,
      marketingShare: 0,
      pendingAmount: 0,
      paidAmount: 0,
      students: 0,
    })
  }, [rows])

  const chartRows = rows.map((row) => ({
    school: shortSchoolName(row.schoolName),
    ansirkShare: row.ansirkShare,
    marketingShare: row.marketingShare,
    pending: row.pendingAmount,
  }))

  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const openEditRevenue = (row) => {
    setEditingRow(row)
    setDraft({
      academicYear: row.academicYear,
      collectionRatePerStudent: row.collectionRatePerStudent,
      paidAmount: row.paidAmount,
      paymentStatus: row.paymentStatus,
      lastPayment: row.lastPayment === 'Never' ? '' : row.lastPayment,
      nextDue: row.nextDue,
      paymentMethod: row.paymentMethod,
      reference: row.reference,
      notes: row.notes,
      invoices: row.invoices,
    })
  }

  const closeEditRevenue = () => {
    setEditingRow(null)
    setDraft(null)
  }

  const saveRevenue = async () => {
    if (!databaseReady || !editingRow || !draft) {
      showToast(databaseError || 'Firebase revenue database is not ready yet.', 'error')
      return
    }

    const paidAmount = Number(draft.paidAmount || 0)
    const collectionRatePerStudent = Number(draft.collectionRatePerStudent || 0)

    if (collectionRatePerStudent < settings.ansirkSharePerStudent) {
      showToast('Total collection per student should not be lower than Ansirk share per student.', 'warning')
      return
    }

    setSaving(true)
    try {
      await updateDoc(doc(firebaseDb, SCHOOLS_COLLECTION, editingRow.schoolId), {
        collectionRatePerStudent,
        status: schoolStatusForRevenue(draft.paymentStatus),
        revenue: {
          academicYear: draft.academicYear || settings.academicYear,
          collectionRatePerStudent,
          paidAmount,
          paymentStatus: draft.paymentStatus,
          lastPayment: draft.lastPayment || 'Never',
          nextDue: draft.nextDue || '',
          paymentMethod: draft.paymentMethod || 'Bank Transfer',
          reference: draft.reference || '',
          notes: draft.notes || '',
          invoices: Number(draft.invoices || 0),
          updatedAt: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      })
      showToast(`${editingRow.schoolName} revenue updated`, 'success')
      closeEditRevenue()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const openMarkPaid = (row) => {
    setMarkPaidRow(row)
  }

  const confirmPaid = async () => {
    if (!databaseReady || !markPaidRow) {
      showToast(databaseError || 'Firebase revenue database is not ready yet.', 'error')
      return
    }

    setSaving(true)
    try {
      await updateDoc(doc(firebaseDb, SCHOOLS_COLLECTION, markPaidRow.schoolId), {
        collectionRatePerStudent: markPaidRow.collectionRatePerStudent,
        status: 'Active',
        revenue: {
          academicYear: markPaidRow.academicYear,
          collectionRatePerStudent: markPaidRow.collectionRatePerStudent,
          paidAmount: markPaidRow.grossCollection,
          paymentStatus: 'Paid',
          lastPayment: today(),
          nextDue: '',
          paymentMethod: 'Bank Transfer',
          reference: markPaidRow.reference || '',
          notes: markPaidRow.notes || '',
          invoices: markPaidRow.invoices + 1,
          updatedAt: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      })
      showToast(`${markPaidRow.schoolName} marked as paid and active`, 'success')
      setMarkPaidRow(null)
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const openReminder = (row) => {
    setReminderRow(row)
    setReminderMessage(
      `Dear ${row.schoolName}, your yearly Ansirk payment for ${row.academicYear} is pending.\n\nTotal collection: ${currency(row.grossCollection)} (${row.students} students x ${currency(row.collectionRatePerStudent)}).\nAnsirk share: ${currency(row.ansirkShare)} (${row.students} students x ${currency(row.ansirkSharePerStudent)}).\nPending amount: ${currency(row.pendingAmount)}.`,
    )
  }

  const sendReminder = () => {
    showToast(`Reminder prepared for ${reminderRow.schoolName}. Messaging backend can send it later.`, 'success')
    setReminderRow(null)
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Revenue"
        subtitle="Yearly school revenue calculated from live school student counts"
      />

      <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
        databaseReady
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
      }`}>
        {databaseReady
          ? `Firebase linked: revenue is calculated from each school's student count and collection rate. Ansirk share is fixed at ${currency(settings.ansirkSharePerStudent)} per student.`
          : databaseError || 'Connecting revenue page to Firebase schools and pricing settings...'}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Collection" value={currency(totals.grossCollection)} icon={DollarSign} color="blue" />
        <StatCard title="Ansirk Share" value={currency(totals.ansirkShare)} icon={CheckCircle} color="emerald" />
        <StatCard title="Marketing Share" value={currency(totals.marketingShare)} icon={Megaphone} color="violet" />
        <StatCard title="Pending Collection" value={currency(totals.pendingAmount)} icon={DollarSign} color="amber" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[3fr_1fr]">
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-100">School Revenue Split</h2>
            <p className="mt-1 text-sm text-slate-400">Ansirk share and marketing share are calculated from the same live school student count.</p>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="school" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip formatter={(value) => currency(value)} contentStyle={tooltipStyle} />
                <Legend />
                <Bar dataKey="ansirkShare" fill="#10B981" radius={[8, 8, 0, 0]} name="Ansirk Share" />
                <Bar dataKey="marketingShare" fill="#8B5CF6" radius={[8, 8, 0, 0]} name="Marketing Share" />
                <Bar dataKey="pending" fill="#F59E0B" radius={[8, 8, 0, 0]} name="Pending" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="text-lg font-bold text-slate-100">Pricing Rule</h2>
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl bg-slate-900/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Collection / student</p>
              <p className="mt-1 text-2xl font-bold text-slate-100">Per school</p>
            </div>
            <div className="rounded-2xl bg-slate-900/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ansirk share / student</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">{currency(settings.ansirkSharePerStudent)}</p>
            </div>
            <div className="rounded-2xl bg-slate-900/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Marketing share / student</p>
              <p className="mt-1 text-2xl font-bold text-violet-300">Varies</p>
            </div>
            <p className="text-sm leading-6 text-slate-400">School collection rates are edited here. Fixed Ansirk share is edited from Settings - Subscription Pricing.</p>
          </div>
        </section>
      </div>

      <FilterBar>
        <div className="flex shrink-0 flex-nowrap gap-2 overflow-x-auto pb-1">
          {['All', 'Paid', 'Pending', 'Inactive'].map((status) => (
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
        {loading ? (
          <p className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-400">Loading revenue from Firebase schools.</p>
        ) : (
          <DataTable columns={['School', 'Students', 'Collection / Student', 'Total Collection', 'Ansirk Share', 'Marketing Share', 'Paid', 'Pending', 'Status', 'Actions']} minWidth="1480px">
            {filteredRows.map((row) => (
              <tr key={row.id} className="border-t border-slate-700">
                <td className="py-3">
                  <p className="font-semibold text-slate-100">{row.schoolName}</p>
                  <p className="text-xs text-slate-500">{row.city}, {row.state} {row.pincode}</p>
                </td>
                <td className="py-3 text-slate-300">{row.students.toLocaleString('en-IN')}</td>
                <td className="py-3 text-slate-300">{currency(row.collectionRatePerStudent)}</td>
                <td className="py-3 font-semibold text-slate-100">{currency(row.grossCollection)}</td>
                <td className="py-3 text-emerald-300">{currency(row.ansirkShare)}</td>
                <td className="py-3 text-violet-300">{currency(row.marketingShare)}</td>
                <td className="py-3 text-blue-300">{currency(row.paidAmount)}</td>
                <td className="py-3 text-amber-300">{currency(row.pendingAmount)}</td>
                <td className="py-3">
                  <Badge label={row.paymentStatus} type={badgeType(row.paymentStatus)} />
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => openEditRevenue(row)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                      <Edit size={15} />
                      Edit
                    </button>
                    {row.paymentStatus !== 'Paid' && row.paymentStatus !== 'Inactive' && (
                      <button type="button" onClick={() => openMarkPaid(row)} className="flex h-9 items-center gap-2 rounded-xl border border-emerald-500/40 px-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/10">
                        <CheckCircle size={15} />
                        Mark Paid
                      </button>
                    )}
                    <button type="button" onClick={() => setInvoiceRow(row)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                      <Eye size={15} />
                      Invoice
                    </button>
                    {row.pendingAmount > 0 && row.paymentStatus !== 'Inactive' && (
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
        )}
      </section>

      <Modal isOpen={Boolean(editingRow)} onClose={closeEditRevenue} title="Edit School Revenue" size="lg">
        {editingRow && draft && (
          <>
            <div className="mb-5 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="font-bold text-slate-100">{editingRow.schoolName}</p>
              <p className="mt-1 text-sm text-slate-400">
                {editingRow.students} students. Ansirk share is fixed from Settings at {currency(settings.ansirkSharePerStudent)} per student.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Academic Year">
                <input className={inputClass(true)} value={draft.academicYear} onChange={(event) => updateDraft('academicYear', event.target.value)} />
              </Field>
              <Field label="Total Collection per Student">
                <input type="number" min="0" className={inputClass(true)} value={draft.collectionRatePerStudent} onChange={(event) => updateDraft('collectionRatePerStudent', event.target.value)} />
              </Field>
              <Field label="Total Amount Received">
                <input type="number" min="0" className={inputClass(true)} value={draft.paidAmount} onChange={(event) => updateDraft('paidAmount', event.target.value)} />
              </Field>
              <Field label="Payment / School Status">
                <select className={inputClass(true)} value={draft.paymentStatus} onChange={(event) => updateDraft('paymentStatus', event.target.value)}>
                  <option>Paid</option>
                  <option>Pending</option>
                  <option>Inactive</option>
                </select>
              </Field>
              <Field label="Last Payment">
                <input type="date" className={inputClass(true)} value={draft.lastPayment} onChange={(event) => updateDraft('lastPayment', event.target.value)} />
              </Field>
              <Field label="Next Due">
                <input type="date" className={inputClass(true)} value={draft.nextDue} onChange={(event) => updateDraft('nextDue', event.target.value)} />
              </Field>
              <Field label="Payment Method">
                <select className={inputClass(true)} value={draft.paymentMethod} onChange={(event) => updateDraft('paymentMethod', event.target.value)}>
                  <option>Bank Transfer</option>
                  <option>Cash</option>
                  <option>Cheque</option>
                  <option>Online</option>
                </select>
              </Field>
              <Field label="Reference Number">
                <input className={inputClass(true)} value={draft.reference} onChange={(event) => updateDraft('reference', event.target.value)} />
              </Field>
              <div className="md:col-span-2">
                <Field label="Notes">
                  <textarea className={`${inputClass(true)} min-h-24 py-3`} value={draft.notes} onChange={(event) => updateDraft('notes', event.target.value)} />
                </Field>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
              Total collection: {currency(editingRow.students * Number(draft.collectionRatePerStudent || 0))}. Ansirk share: {currency(editingRow.students * settings.ansirkSharePerStudent)}. Marketing share: {currency(Math.max(editingRow.students * Number(draft.collectionRatePerStudent || 0) - editingRow.students * settings.ansirkSharePerStudent, 0))}.
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={closeEditRevenue} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={saveRevenue} disabled={saving} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Revenue'}
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(markPaidRow)} onClose={() => setMarkPaidRow(null)} title="Mark as Paid" size="md">
        {markPaidRow && (
          <>
            <div className="mb-5 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="font-bold text-slate-100">{markPaidRow.schoolName}</p>
              <p className="mt-1 text-sm text-slate-400">
                This will mark the school active and store total received amount as {currency(markPaidRow.grossCollection)}.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 text-sm">
              <div className="rounded-xl bg-slate-900/60 p-3">
                <p className="text-slate-500">Ansirk Share</p>
                <p className="mt-1 font-bold text-emerald-300">{currency(markPaidRow.ansirkShare)}</p>
              </div>
              <div className="rounded-xl bg-slate-900/60 p-3">
                <p className="text-slate-500">Marketing Share</p>
                <p className="mt-1 font-bold text-violet-300">{currency(markPaidRow.marketingShare)}</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setMarkPaidRow(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmPaid} disabled={saving} className="h-10 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60">
                {saving ? 'Saving...' : 'Confirm Paid'}
              </button>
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
              <button type="button" onClick={sendReminder} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Prepare Reminder</button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(invoiceRow)} onClose={() => setInvoiceRow(null)} title="Revenue Invoice" size="md">
        {invoiceRow && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-100">{invoiceRow.schoolName}</p>
                  <p className="text-sm text-slate-400">{invoiceRow.academicYear}</p>
                </div>
                <Badge label={invoiceRow.paymentStatus} type={badgeType(invoiceRow.paymentStatus)} />
              </div>
            </div>
            {[
              ['Students', invoiceRow.students.toLocaleString('en-IN')],
              ['Total Collection', currency(invoiceRow.grossCollection)],
              ['Ansirk Share', currency(invoiceRow.ansirkShare)],
              ['Marketing Agent Amount', currency(invoiceRow.marketingShare)],
              ['Paid Amount', currency(invoiceRow.paidAmount)],
              ['Pending Amount', currency(invoiceRow.pendingAmount)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-xl bg-slate-900/60 p-3">
                <p className="text-sm text-slate-400">{label}</p>
                <p className="text-sm font-bold text-slate-100">{value}</p>
              </div>
            ))}
            <p className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-3 text-xs leading-5 text-blue-100/80">
              Calculation: {invoiceRow.students} students x {currency(invoiceRow.collectionRatePerStudent)} = {currency(invoiceRow.grossCollection)}. Ansirk share uses {currency(invoiceRow.ansirkSharePerStudent)} per student.
            </p>
          </div>
        )}
      </Modal>
    </div>
  )
}
