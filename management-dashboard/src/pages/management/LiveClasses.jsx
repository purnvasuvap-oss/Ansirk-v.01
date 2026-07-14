import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Clock, ExternalLink, Plus, Radio, RefreshCw, Trash2, Video } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'
import { gradeOrder as grades } from '../../utils/sectionHelper'
import { createLiveClass, deleteLiveClass, fetchLiveClasses, liveClassStatus } from '../../data/liveClassesRepository'
import { fetchStudents, fetchTeachers } from '../../data/schoolManagementRepository'

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function statusBadgeType(status) {
  if (status === 'Live Now') return 'danger'
  if (status === 'Upcoming') return 'info'
  return 'neutral'
}

function nowDateTimeLocal() {
  const now = new Date()
  now.setSeconds(0, 0)
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

function emptyCreateDraft() {
  return {
    subject: '',
    teacherId: '',
    classes: [{ grade: '', section: '' }],
    link: '',
    startTime: nowDateTimeLocal(),
    endTime: '',
  }
}

function formatDateTime(value) {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '--'
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })
}

export default function LiveClasses() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''

  const [liveClasses, setLiveClasses] = useState([])
  const [teachers, setTeachers] = useState([])
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')

  const [createOpen, setCreateOpen] = useState(false)
  const [createDraft, setCreateDraft] = useState(emptyCreateDraft)
  const [creating, setCreating] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true

    const load = async () => {
      if (!schoolId) {
        setLoading(false)
        return
      }
      try {
        const [classRecords, teacherRecords, studentRecords] = await Promise.all([
          fetchLiveClasses(schoolId),
          fetchTeachers(schoolId),
          fetchStudents(schoolId),
        ])
        if (!active) return
        setLiveClasses(classRecords)
        setTeachers(teacherRecords)
        setStudents(studentRecords)
      } catch {
        if (active) {
          setLiveClasses([])
          setTeachers([])
          setStudents([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [schoolId])

  const sectionsForGrade = (grade) => Array.from(new Set(
    students.filter((student) => student.status === 'Active' && student.grade === grade).map((student) => student.section).filter(Boolean),
  )).sort()

  const classified = useMemo(() => {
    const query = search.trim().toLowerCase()
    const withStatus = liveClasses
      .filter((item) => {
        const classesText = (item.classes || []).map((tag) => `${tag.grade}${tag.section}`).join(' ')
        const matchesSearch = !query || `${item.subject} ${item.teacherName} ${classesText}`.toLowerCase().includes(query)
        return matchesSearch
      })
      .map((item) => ({ ...item, status: liveClassStatus(item) }))

    const liveNow = withStatus.filter((item) => item.status === 'Live Now').sort((first, second) => new Date(first.startTime) - new Date(second.startTime))
    const upcoming = withStatus.filter((item) => item.status === 'Upcoming').sort((first, second) => new Date(first.startTime) - new Date(second.startTime))
    const completed = withStatus.filter((item) => item.status === 'Completed').sort((first, second) => new Date(second.startTime) - new Date(first.startTime))
    return { liveNow, upcoming, completed }
  }, [liveClasses, search])

  const visibleGroups = useMemo(() => {
    if (statusFilter === 'Live Now') return [{ label: 'Live Now', items: classified.liveNow }]
    if (statusFilter === 'Upcoming') return [{ label: 'Upcoming', items: classified.upcoming }]
    if (statusFilter === 'Completed') return [{ label: 'Completed', items: classified.completed }]
    return [
      { label: 'Live Now', items: classified.liveNow },
      { label: 'Upcoming', items: classified.upcoming },
      { label: 'Completed', items: classified.completed },
    ]
  }, [classified, statusFilter])

  const totalVisible = visibleGroups.reduce((sum, group) => sum + group.items.length, 0)

  const openCreate = () => {
    setCreateDraft(emptyCreateDraft())
    setCreateOpen(true)
  }

  const updateClassRow = (index, key, value) => {
    setCreateDraft((current) => ({
      ...current,
      classes: current.classes.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value, ...(key === 'grade' ? { section: '' } : {}) } : row)),
    }))
  }
  const addClassRow = () => setCreateDraft((current) => ({ ...current, classes: [...current.classes, { grade: '', section: '' }] }))
  const removeClassRow = (index) => setCreateDraft((current) => ({
    ...current,
    classes: current.classes.length === 1 ? current.classes : current.classes.filter((_, rowIndex) => rowIndex !== index),
  }))

  const createSubmit = async () => {
    if (!schoolId) {
      showToast('School ID is required.', 'warning')
      return
    }
    if (!createDraft.subject.trim()) {
      showToast('Subject is required.', 'warning')
      return
    }
    if (!createDraft.link.trim()) {
      showToast('Paste the meeting link (Zoom, Google Meet, Teams, or any other).', 'warning')
      return
    }
    if (!createDraft.startTime) {
      showToast('Start time is required.', 'warning')
      return
    }
    const classes = createDraft.classes.filter((row) => row.grade)
    if (!classes.length) {
      showToast('Tag at least one class.', 'warning')
      return
    }
    const teacher = teachers.find((item) => (item.employeeId || item.id) === createDraft.teacherId)

    setCreating(true)
    try {
      await createLiveClass(schoolId, {
        subject: createDraft.subject.trim(),
        teacherId: createDraft.teacherId || '',
        teacherName: teacher?.name || 'Unassigned',
        classes,
        link: createDraft.link.trim(),
        startTime: new Date(createDraft.startTime).toISOString(),
        endTime: createDraft.endTime ? new Date(createDraft.endTime).toISOString() : '',
        createdBy: session?.user?.name || 'Management',
      })
      const refreshed = await fetchLiveClasses(schoolId)
      setLiveClasses(refreshed)
      setCreateOpen(false)
      showToast('Live class link posted.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to post live class.', 'error')
    } finally {
      setCreating(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteLiveClass(schoolId, deleteTarget.id)
      setLiveClasses((current) => current.filter((item) => item.id !== deleteTarget.id))
      setDeleteTarget(null)
      showToast('Live class removed.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to remove live class.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Live Classes" subtitle="Post class meeting links -- instant, scheduled, or already finished -- for the right teacher, subject, and classes" action={{ label: 'Post Live Class', icon: Plus, onClick: openCreate }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Live Now" value={classified.liveNow.length} icon={Radio} color="amber" />
        <StatCard title="Upcoming" value={classified.upcoming.length} icon={Clock} color="blue" />
        <StatCard title="Completed" value={classified.completed.length} icon={Video} color="emerald" />
        <StatCard title="Total Posted" value={liveClasses.length} icon={Video} color="violet" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_220px] lg:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search subject, teacher, or class" />
          </label>
          <Field label="Status">
            <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              {['All', 'Live Now', 'Upcoming', 'Completed'].map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {loading ? (
        <div className="flex justify-center py-16 text-sm text-slate-400">Loading live classes...</div>
      ) : totalVisible ? (
        <div className="space-y-6">
          {visibleGroups.filter((group) => group.items.length).map((group) => (
            <section key={group.label}>
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">{group.label}</h3>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                {group.items.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-bold text-slate-100">{item.subject}</p>
                        <p className="mt-1 text-sm text-slate-400">{item.teacherName}</p>
                      </div>
                      <Badge label={item.status} type={statusBadgeType(item.status)} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(item.classes || []).map((tag) => (
                        <Badge key={`${tag.grade}-${tag.section}`} label={`${tag.grade}${tag.section ? `-${tag.section}` : ''}`} type="neutral" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-slate-400">
                      {formatDateTime(item.startTime)}{item.endTime ? ` -- ${formatDateTime(item.endTime)}` : ''}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <a href={item.link} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">
                        <ExternalLink size={14} /> Open Link
                      </a>
                      <button type="button" onClick={() => setDeleteTarget(item)} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState icon={Video} title="No live classes yet" subtitle="Post a meeting link to get started -- instant, scheduled, or a record of one that already happened." />
      )}

      <Modal isOpen={createOpen} onClose={() => { if (!creating) setCreateOpen(false) }} title="Post Live Class" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Subject"><input className={inputClass(true)} value={createDraft.subject} onChange={(event) => setCreateDraft((current) => ({ ...current, subject: event.target.value }))} placeholder="Mathematics" /></Field>
          <Field label="Teacher">
            <select className={inputClass(true)} value={createDraft.teacherId} onChange={(event) => setCreateDraft((current) => ({ ...current, teacherId: event.target.value }))}>
              <option value="">Select teacher</option>
              {teachers.map((teacher) => {
                const id = teacher.employeeId || teacher.id
                return <option key={id} value={id}>{teacher.name}</option>
              })}
            </select>
          </Field>

          <div className="md:col-span-2">
            <Field label="Meeting Link">
              <input className={inputClass(true)} value={createDraft.link} onChange={(event) => setCreateDraft((current) => ({ ...current, link: event.target.value }))} placeholder="https://meet.google.com/... or https://zoom.us/... or any link" />
            </Field>
            <p className="mt-1.5 text-xs text-slate-500">Any link works -- Zoom, Google Meet, Teams, or anything else. Clicking "Open Link" just takes you there.</p>
          </div>

          <Field label="Start Time">
            <input className={inputClass(true)} type="datetime-local" value={createDraft.startTime} onChange={(event) => setCreateDraft((current) => ({ ...current, startTime: event.target.value }))} />
          </Field>
          <Field label="Approximate End Time (optional)">
            <input className={inputClass(true)} type="datetime-local" value={createDraft.endTime} onChange={(event) => setCreateDraft((current) => ({ ...current, endTime: event.target.value }))} />
          </Field>

          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Classes</span>
              <button type="button" onClick={addClassRow} className="h-8 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700">Add Class</button>
            </div>
            {createDraft.classes.map((row, index) => (
              <div key={index} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto]">
                <select className={inputClass(true)} value={row.grade} onChange={(event) => updateClassRow(index, 'grade', event.target.value)}>
                  <option value="">Select grade</option>
                  {grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                </select>
                <select className={inputClass(true)} value={row.section} onChange={(event) => updateClassRow(index, 'section', event.target.value)} disabled={!row.grade}>
                  <option value="">All sections</option>
                  {sectionsForGrade(row.grade).map((section) => <option key={section} value={section}>{section}</option>)}
                </select>
                <button type="button" onClick={() => removeClassRow(index)} className="h-11 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Remove</button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={createSubmit} disabled={creating} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
            {creating && <RefreshCw size={14} className="animate-spin" />}
            {creating ? 'Posting...' : 'Post Live Class'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteTarget)} onClose={() => { if (!deleting) setDeleteTarget(null) }} title="Delete Live Class" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-300">This will permanently remove <span className="font-bold text-red-300">{deleteTarget?.subject}</span> ({deleteTarget?.teacherName}) from the list. This cannot be undone.</p>
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={confirmDelete} disabled={deleting} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
              {deleting && <RefreshCw size={14} className="animate-spin" />}
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
