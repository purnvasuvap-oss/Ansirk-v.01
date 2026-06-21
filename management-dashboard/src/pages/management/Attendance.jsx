import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { CalendarCheck, Check, Clock, UserCheck, UserRound, X } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const teacherAttendanceSeed = [
  { id: 'TA001', teacher: 'Lakshmi Iyer', role: 'Principal', date: '2026-06-11', checkIn: '08:25 AM', checkOut: '-', method: 'Face Recognition', status: 'Present', assignedClasses: 'Administration' },
  { id: 'TA002', teacher: 'Naveen Kumar', role: 'Class Teacher', date: '2026-06-11', checkIn: '08:31 AM', checkOut: '-', method: 'Face Recognition', status: 'Present', assignedClasses: '6A, 6B Mathematics' },
  { id: 'TA003', teacher: 'Farah Khan', role: 'Subject Teacher', date: '2026-06-11', checkIn: '-', checkOut: '-', method: 'Approved leave', status: 'Leave', assignedClasses: '7A, 8B Science' },
  { id: 'TA004', teacher: 'Rohit Menon', role: 'Subject Teacher', date: '2026-06-11', checkIn: '08:52 AM', checkOut: '-', method: 'Manual correction', status: 'Late', assignedClasses: 'Science Substitute' },
]

const leaveSeed = [
  { id: 'LEV001', teacher: 'Farah Khan', role: 'Subject Teacher', fromDate: '2026-06-11', toDate: '2026-06-11', reason: 'Medical appointment', affectedClasses: ['7A P2 Science', '8B P4 Science'], substitute: 'Rohit Menon', status: 'Pending', actionNote: '' },
  { id: 'LEV002', teacher: 'Mary Joseph', role: 'English Teacher', fromDate: '2026-06-12', toDate: '2026-06-13', reason: 'Family function', affectedClasses: ['6A P3 English', '7A P5 English'], substitute: '', status: 'Pending', actionNote: '' },
]

function badgeType(value = '') {
  if (['Present', 'Approved', 'Covered'].includes(value)) return 'success'
  if (['Late', 'Leave', 'Pending'].includes(value)) return 'warning'
  if (['Absent', 'Rejected', 'Uncovered'].includes(value)) return 'danger'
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

export default function Attendance() {
  const { showToast } = useOutletContext()
  const [activeTab, setActiveTab] = useState('Teacher Attendance')
  const [attendance] = useState(teacherAttendanceSeed)
  const [leaves, setLeaves] = useState(leaveSeed)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [actionLeave, setActionLeave] = useState(null)
  const [actionDraft, setActionDraft] = useState({ substitute: '', actionNote: '', status: 'Approved' })

  const filteredAttendance = useMemo(() => {
    const query = search.trim().toLowerCase()
    return attendance.filter((record) => {
      const matchesSearch = !query || `${record.teacher} ${record.role} ${record.method} ${record.assignedClasses}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All' || record.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [attendance, search, statusFilter])

  const filteredLeaves = useMemo(() => {
    const query = search.trim().toLowerCase()
    return leaves.filter((leave) => {
      const matchesSearch = !query || `${leave.teacher} ${leave.role} ${leave.reason} ${leave.affectedClasses.join(' ')} ${leave.substitute}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All' || leave.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [leaves, search, statusFilter])

  const openLeaveAction = (leave, status) => {
    setActionLeave(leave)
    setActionDraft({ substitute: leave.substitute || '', actionNote: leave.actionNote || '', status })
  }

  const saveLeaveAction = () => {
    if (!actionLeave) return
    if (actionDraft.status === 'Approved' && !actionDraft.substitute.trim()) {
      showToast('Assign substitute faculty before approving leave.', 'warning')
      return
    }
    setLeaves((current) => current.map((leave) => (
      leave.id === actionLeave.id
        ? { ...leave, substitute: actionDraft.substitute, actionNote: actionDraft.actionNote, status: actionDraft.status }
        : leave
    )))
    setActionLeave(null)
    showToast(`Leave ${actionDraft.status.toLowerCase()} and timetable coverage updated.`, actionDraft.status === 'Approved' ? 'success' : 'warning')
  }

  const substitutions = leaves.flatMap((leave) => leave.affectedClasses.map((classPeriod) => ({
    id: `${leave.id}-${classPeriod}`,
    teacher: leave.teacher,
    classPeriod,
    substitute: leave.substitute,
    date: leave.fromDate === leave.toDate ? leave.fromDate : `${leave.fromDate} to ${leave.toDate}`,
    status: leave.status === 'Approved' && leave.substitute ? 'Covered' : 'Uncovered',
  })))

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Teacher Attendance & Leave" subtitle="View faculty attendance, approve or deny leave, and assign substitute faculty for affected class periods" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Teachers Present" value={attendance.filter((record) => record.status === 'Present').length} icon={UserCheck} color="emerald" />
        <StatCard title="On Leave" value={attendance.filter((record) => record.status === 'Leave').length} icon={CalendarCheck} color="amber" />
        <StatCard title="Pending Leaves" value={leaves.filter((leave) => leave.status === 'Pending').length} icon={Clock} color="blue" />
        <StatCard title="Uncovered Classes" value={substitutions.filter((item) => item.status === 'Uncovered').length} icon={UserRound} color="red" />
      </div>

      <div className="flex flex-wrap gap-2">
        {['Teacher Attendance', 'Leave Applications', 'Substitute Coverage'].map((tab) => (
          <button key={tab} type="button" onClick={() => { setActiveTab(tab); setStatusFilter('All'); setSearch('') }} className={`h-10 rounded-xl px-4 text-sm font-semibold ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_210px]">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search teacher, role, class period, leave reason, or substitute" />
          </label>
          <Field label="Status">
            <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              {(activeTab === 'Teacher Attendance' ? ['All', 'Present', 'Leave', 'Late', 'Absent'] : ['All', 'Pending', 'Approved', 'Rejected', 'Covered', 'Uncovered']).map((status) => <option key={status}>{status}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {activeTab === 'Teacher Attendance' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          {filteredAttendance.length ? (
            <DataTable columns={['Teacher', 'Role', 'Date', 'Check In', 'Check Out', 'Method', 'Assigned Classes', 'Status']} minWidth="1120px">
              {filteredAttendance.map((record) => (
                <tr key={record.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4 font-semibold text-slate-100">{record.teacher}</td>
                  <td className="py-3 pr-4 text-slate-300">{record.role}</td>
                  <td className="py-3 pr-4 text-slate-300">{record.date}</td>
                  <td className="py-3 pr-4 text-slate-300">{record.checkIn}</td>
                  <td className="py-3 pr-4 text-slate-300">{record.checkOut}</td>
                  <td className="py-3 pr-4 text-slate-300">{record.method}</td>
                  <td className="py-3 pr-4 text-slate-300">{record.assignedClasses}</td>
                  <td className="py-3 pr-4"><Badge label={record.status} type={badgeType(record.status)} /></td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState icon={UserRound} title="No teacher attendance records" subtitle="Change filters to view faculty attendance." />
          )}
        </section>
      )}

      {activeTab === 'Leave Applications' && (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredLeaves.map((leave) => (
            <div key={leave.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-bold text-slate-100">{leave.teacher}</p>
                  <p className="mt-1 text-sm text-slate-400">{leave.role} | {leave.fromDate} to {leave.toDate}</p>
                </div>
                <Badge label={leave.status} type={badgeType(leave.status)} />
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-300">{leave.reason}</p>
              <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Affected Class Periods</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {leave.affectedClasses.map((classPeriod) => <Badge key={classPeriod} label={classPeriod} type="neutral" />)}
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-400">Substitute: <span className="font-semibold text-slate-200">{leave.substitute || 'Not assigned'}</span></p>
              {leave.actionNote && <p className="mt-2 text-sm text-slate-500">Note: {leave.actionNote}</p>}
              {leave.status === 'Pending' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => openLeaveAction(leave, 'Approved')} className="flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600"><Check size={16} /> Approve</button>
                  <button type="button" onClick={() => openLeaveAction(leave, 'Rejected')} className="flex h-10 items-center gap-2 rounded-xl border border-red-400/50 px-4 text-sm font-semibold text-red-200 hover:bg-red-500/10"><X size={16} /> Deny</button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {activeTab === 'Substitute Coverage' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <DataTable columns={['Date', 'Original Faculty', 'Class Period', 'Substitute Faculty', 'Coverage Status']} minWidth="980px">
            {substitutions.filter((item) => statusFilter === 'All' || item.status === statusFilter).map((item) => (
              <tr key={item.id} className="border-t border-slate-700">
                <td className="py-3 pr-4 text-slate-300">{item.date}</td>
                <td className="py-3 pr-4 font-semibold text-slate-100">{item.teacher}</td>
                <td className="py-3 pr-4 text-slate-300">{item.classPeriod}</td>
                <td className="py-3 pr-4 text-slate-300">{item.substitute || '-'}</td>
                <td className="py-3 pr-4"><Badge label={item.status} type={badgeType(item.status)} /></td>
              </tr>
            ))}
          </DataTable>
        </section>
      )}

      <Modal isOpen={Boolean(actionLeave)} onClose={() => setActionLeave(null)} title={actionLeave ? `${actionDraft.status} Leave - ${actionLeave.teacher}` : 'Leave Action'} size="lg">
        {actionLeave && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="font-bold text-slate-100">{actionLeave.reason}</p>
              <p className="mt-2 text-sm text-slate-400">Affected: {actionLeave.affectedClasses.join(', ')}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Decision">
                <select className={inputClass(true)} value={actionDraft.status} onChange={(event) => setActionDraft((current) => ({ ...current, status: event.target.value }))}>
                  {['Approved', 'Rejected'].map((status) => <option key={status}>{status}</option>)}
                </select>
              </Field>
              <Field label="Substitute Faculty">
                <input className={inputClass(true)} value={actionDraft.substitute} onChange={(event) => setActionDraft((current) => ({ ...current, substitute: event.target.value }))} placeholder="Required if approving" />
              </Field>
              <Field label="Action Note">
                <textarea className={textareaClass} value={actionDraft.actionNote} onChange={(event) => setActionDraft((current) => ({ ...current, actionNote: event.target.value }))} />
              </Field>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setActionLeave(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={saveLeaveAction} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Decision</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
