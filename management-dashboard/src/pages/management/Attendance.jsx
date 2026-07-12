import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, Clock, Plus, RefreshCw, UserRound, X } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { splitCommaList } from '../../data/bulkImportService'
import { fetchTeacherLeaves, fetchTeachers, saveTeacherLeaveRecord } from '../../data/schoolManagementRepository'
import { inputClass, textareaClass } from '../../utils/uiClasses'

function badgeType(value = '') {
  if (['Approved', 'Covered'].includes(value)) return 'success'
  if (['Pending'].includes(value)) return 'warning'
  if (['Rejected', 'Uncovered'].includes(value)) return 'danger'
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

function teacherRoleLabel(teacher) {
  if (!teacher) return ''
  if (Array.isArray(teacher.roles) && teacher.roles.length) return teacher.roles.join(', ')
  return teacher.role || ''
}

const emptyCreateDraft = {
  teacherId: '',
  fromDate: '',
  toDate: '',
  reason: '',
  affectedClasses: '',
}

export default function Attendance() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''

  const [teachers, setTeachers] = useState([])
  const [leaves, setLeaves] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('Leave Applications')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [actionLeave, setActionLeave] = useState(null)
  const [actionDraft, setActionDraft] = useState({ substitute: '', actionNote: '', status: 'Approved' })
  const [actionSaving, setActionSaving] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [createDraft, setCreateDraft] = useState(emptyCreateDraft)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (!schoolId) {
      setLoading(false)
      return undefined
    }
    let active = true

    Promise.all([fetchTeachers(schoolId), fetchTeacherLeaves(schoolId)])
      .then(([teacherRecords, leaveRecords]) => {
        if (!active) return
        setTeachers(teacherRecords.map((teacher) => ({ ...teacher, id: teacher.employeeId || teacher.id })))
        setLeaves(leaveRecords)
      })
      .catch(() => {
        if (active) setLeaves([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [schoolId])

  const filteredLeaves = useMemo(() => {
    const query = search.trim().toLowerCase()
    return leaves.filter((leave) => {
      const affectedClasses = Array.isArray(leave.affectedClasses) ? leave.affectedClasses : []
      const matchesSearch = !query || `${leave.teacher} ${leave.role} ${leave.reason} ${affectedClasses.join(' ')} ${leave.substitute}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All' || leave.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [leaves, search, statusFilter])

  const substitutions = useMemo(() => leaves.flatMap((leave) => (
    (Array.isArray(leave.affectedClasses) ? leave.affectedClasses : []).map((classPeriod) => ({
      id: `${leave.id}-${classPeriod}`,
      teacher: leave.teacher,
      classPeriod,
      substitute: leave.substitute,
      date: leave.fromDate === leave.toDate ? leave.fromDate : `${leave.fromDate} to ${leave.toDate}`,
      status: leave.status === 'Approved' && leave.substitute ? 'Covered' : 'Uncovered',
    }))
  )), [leaves])

  const openLeaveAction = (leave, status) => {
    setActionLeave(leave)
    setActionDraft({ substitute: leave.substitute || '', actionNote: leave.actionNote || '', status })
  }

  const saveLeaveAction = async () => {
    if (!actionLeave || actionSaving) return
    if (actionDraft.status === 'Approved' && !actionDraft.substitute.trim()) {
      showToast('Assign substitute faculty before approving leave.', 'warning')
      return
    }
    setActionSaving(true)
    try {
      const payload = { ...actionLeave, substitute: actionDraft.substitute.trim(), actionNote: actionDraft.actionNote.trim(), status: actionDraft.status }
      await saveTeacherLeaveRecord(schoolId, payload)
      setLeaves((current) => current.map((leave) => (leave.id === actionLeave.id ? payload : leave)))
      setActionLeave(null)
      showToast(`Leave ${actionDraft.status.toLowerCase()} and timetable coverage updated.`, actionDraft.status === 'Approved' ? 'success' : 'warning')
    } catch (error) {
      showToast(error.message || 'Unable to update leave request.', 'error')
    } finally {
      setActionSaving(false)
    }
  }

  const openCreateLeave = () => {
    setCreateDraft(emptyCreateDraft)
    setCreateOpen(true)
  }

  const submitCreateLeave = async () => {
    if (creating) return
    if (!createDraft.teacherId || !createDraft.fromDate || !createDraft.toDate || !createDraft.reason.trim()) {
      showToast('Teacher, dates, and reason are required.', 'warning')
      return
    }
    setCreating(true)
    try {
      const teacher = teachers.find((item) => (item.employeeId || item.id) === createDraft.teacherId)
      const payload = {
        teacherId: createDraft.teacherId,
        teacher: teacher?.name || '',
        role: teacherRoleLabel(teacher),
        fromDate: createDraft.fromDate,
        toDate: createDraft.toDate,
        reason: createDraft.reason.trim(),
        affectedClasses: splitCommaList(createDraft.affectedClasses),
        substitute: '',
        status: 'Pending',
        actionNote: '',
      }
      const leaveId = await saveTeacherLeaveRecord(schoolId, payload)
      setLeaves((current) => [...current, { ...payload, id: leaveId }])
      setCreateOpen(false)
      showToast('Leave request recorded.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to record leave request.', 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Teacher Leave"
        subtitle="Record, approve or deny leave requests, and assign substitute faculty for affected class periods"
        action={{ label: 'Record Leave Request', icon: Plus, onClick: openCreateLeave }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Teachers" value={teachers.length} icon={UserRound} color="blue" />
        <StatCard title="Pending Leaves" value={leaves.filter((leave) => leave.status === 'Pending').length} icon={Clock} color="amber" />
        <StatCard title="Approved Leaves" value={leaves.filter((leave) => leave.status === 'Approved').length} icon={Check} color="emerald" />
        <StatCard title="Uncovered Classes" value={substitutions.filter((item) => item.status === 'Uncovered').length} icon={UserRound} color="red" />
      </div>

      <div className="flex flex-wrap gap-2">
        {['Leave Applications', 'Substitute Coverage'].map((tab) => (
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
              {(activeTab === 'Leave Applications' ? ['All', 'Pending', 'Approved', 'Rejected'] : ['All', 'Covered', 'Uncovered']).map((status) => <option key={status}>{status}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {loading ? (
        <div className="flex justify-center py-16 text-sm text-slate-400"><RefreshCw className="animate-spin" size={20} /></div>
      ) : (
        <>
          {activeTab === 'Leave Applications' && (
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {filteredLeaves.length ? filteredLeaves.map((leave) => (
                <div key={leave.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold text-slate-100">{leave.teacher}</p>
                      <p className="mt-1 text-sm text-slate-400">{leave.role} | {leave.fromDate} to {leave.toDate}</p>
                    </div>
                    <Badge label={leave.status} type={badgeType(leave.status)} />
                  </div>
                  <p className="mt-4 text-sm leading-6 text-slate-300">{leave.reason}</p>
                  {Array.isArray(leave.affectedClasses) && leave.affectedClasses.length > 0 && (
                    <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Affected Class Periods</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {leave.affectedClasses.map((classPeriod) => <Badge key={classPeriod} label={classPeriod} type="neutral" />)}
                      </div>
                    </div>
                  )}
                  <p className="mt-3 text-sm text-slate-400">Substitute: <span className="font-semibold text-slate-200">{leave.substitute || 'Not assigned'}</span></p>
                  {leave.actionNote && <p className="mt-2 text-sm text-slate-500">Note: {leave.actionNote}</p>}
                  {leave.status === 'Pending' && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" onClick={() => openLeaveAction(leave, 'Approved')} className="flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600"><Check size={16} /> Approve</button>
                      <button type="button" onClick={() => openLeaveAction(leave, 'Rejected')} className="flex h-10 items-center gap-2 rounded-xl border border-red-400/50 px-4 text-sm font-semibold text-red-200 hover:bg-red-500/10"><X size={16} /> Deny</button>
                    </div>
                  )}
                </div>
              )) : (
                <div className="xl:col-span-2">
                  <EmptyState icon={UserRound} title="No leave requests" subtitle="Use Record Leave Request to log one for a teacher." />
                </div>
              )}
            </section>
          )}

          {activeTab === 'Substitute Coverage' && (
            <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
              {substitutions.length ? (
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
              ) : (
                <EmptyState icon={UserRound} title="No affected class periods" subtitle="Substitute coverage appears here once a leave request lists affected classes." />
              )}
            </section>
          )}
        </>
      )}

      <Modal isOpen={Boolean(actionLeave)} onClose={() => { if (!actionSaving) setActionLeave(null) }} title={actionLeave ? `${actionDraft.status} Leave - ${actionLeave.teacher}` : 'Leave Action'} size="lg">
        {actionLeave && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="font-bold text-slate-100">{actionLeave.reason}</p>
              {Array.isArray(actionLeave.affectedClasses) && actionLeave.affectedClasses.length > 0 && (
                <p className="mt-2 text-sm text-slate-400">Affected: {actionLeave.affectedClasses.join(', ')}</p>
              )}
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
              <button type="button" onClick={() => setActionLeave(null)} disabled={actionSaving} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={saveLeaveAction} disabled={actionSaving} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">{actionSaving ? 'Saving...' : 'Save Decision'}</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={createOpen} onClose={() => { if (!creating) setCreateOpen(false) }} title="Record Leave Request" size="lg">
        <div className="space-y-4">
          <Field label="Teacher">
            <select className={inputClass(true)} value={createDraft.teacherId} onChange={(event) => setCreateDraft((current) => ({ ...current, teacherId: event.target.value }))}>
              <option value="">Select teacher</option>
              {teachers.map((teacher) => <option key={teacher.employeeId || teacher.id} value={teacher.employeeId || teacher.id}>{teacher.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="From Date">
              <input type="date" className={inputClass(true)} value={createDraft.fromDate} onChange={(event) => setCreateDraft((current) => ({ ...current, fromDate: event.target.value }))} />
            </Field>
            <Field label="To Date">
              <input type="date" className={inputClass(true)} value={createDraft.toDate} onChange={(event) => setCreateDraft((current) => ({ ...current, toDate: event.target.value }))} />
            </Field>
          </div>
          <Field label="Reason">
            <textarea className={textareaClass} value={createDraft.reason} onChange={(event) => setCreateDraft((current) => ({ ...current, reason: event.target.value }))} placeholder="Medical appointment, family event, etc." />
          </Field>
          <Field label="Affected Class Periods (comma-separated, optional)">
            <input className={inputClass(true)} value={createDraft.affectedClasses} onChange={(event) => setCreateDraft((current) => ({ ...current, affectedClasses: event.target.value }))} placeholder="7A P2 Science, 8B P4 Science" />
          </Field>
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={submitCreateLeave} disabled={creating} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">{creating ? 'Saving...' : 'Record Leave Request'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
