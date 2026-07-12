import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Cloud,
  ExternalLink,
  Folder,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'
import { gradeOrder as grades } from '../../utils/sectionHelper'
import {
  createGallery,
  deleteGallery,
  fetchGalleries,
  resolveStudentIds,
  suggestTeacherIds,
} from '../../data/mediaRepository'
import { isValidDriveLink } from '../../data/googleDriveImportService'
import { defaultSchoolSettings, fetchStudents, fetchTeachers, getSchoolSettings } from '../../data/schoolManagementRepository'

const taggingLabels = { wholeSchool: 'Whole School', classSection: 'Class / Section', specific: 'Specific Students' }

function badgeType(value = '') {
  if (value === 'wholeSchool') return 'success'
  if (value === 'classSection') return 'warning'
  if (value === 'specific') return 'violet'
  return 'neutral'
}

function todayDate() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function emptyCreateDraft() {
  return {
    name: '',
    eventName: '',
    eventDate: todayDate(),
    taggingMode: 'classSection',
    grade: '',
    section: '',
    specificStudentIds: [],
    teacherIds: [],
    driveLink: '',
  }
}

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

export default function Media() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''

  const [galleries, setGalleries] = useState([])
  const [students, setStudents] = useState([])
  const [teachers, setTeachers] = useState([])
  const [schoolSettings, setSchoolSettings] = useState(defaultSchoolSettings)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [taggingFilter, setTaggingFilter] = useState('All')

  const [selectedGallery, setSelectedGallery] = useState(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [createDraft, setCreateDraft] = useState(emptyCreateDraft)
  const [creating, setCreating] = useState(false)
  const [studentSearch, setStudentSearch] = useState('')

  const [deleteGalleryTarget, setDeleteGalleryTarget] = useState(null)
  const [deletingGallery, setDeletingGallery] = useState(false)

  useEffect(() => {
    let active = true

    const load = async () => {
      if (!schoolId) {
        setLoading(false)
        return
      }
      try {
        const [galleryRecords, studentRecords, teacherRecords, settings] = await Promise.all([
          fetchGalleries(schoolId),
          fetchStudents(schoolId),
          fetchTeachers(schoolId),
          getSchoolSettings(schoolId),
        ])
        if (!active) return
        setGalleries(galleryRecords)
        setStudents(studentRecords)
        setTeachers(teacherRecords)
        setSchoolSettings(settings || defaultSchoolSettings)
      } catch {
        if (active) {
          setGalleries([])
          setStudents([])
          setTeachers([])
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

  const filteredGalleries = useMemo(() => {
    const query = search.trim().toLowerCase()
    return galleries.filter((gallery) => {
      const matchesSearch = !query || `${gallery.name} ${gallery.eventName} ${gallery.grade || ''}${gallery.section || ''}`.toLowerCase().includes(query)
      const matchesTagging = taggingFilter === 'All' || gallery.taggingMode === taggingFilter
      return matchesSearch && matchesTagging
    }).sort((first, second) => (second.createdAt?.seconds || 0) - (first.createdAt?.seconds || 0))
  }, [galleries, search, taggingFilter])

  const sectionsForGrade = (grade) => Array.from(new Set(
    students.filter((student) => student.status === 'Active' && student.grade === grade).map((student) => student.section).filter(Boolean),
  )).sort()

  const resolvedStudentIds = useMemo(() => resolveStudentIds({
    mode: createDraft.taggingMode,
    grade: createDraft.grade,
    section: createDraft.section,
    specificStudentIds: createDraft.specificStudentIds,
    students,
  }), [createDraft.taggingMode, createDraft.grade, createDraft.section, createDraft.specificStudentIds, students])

  const updateCreateDraft = (key, value) => {
    setCreateDraft((current) => {
      const next = { ...current, [key]: value }
      if (key === 'grade') next.section = ''
      return next
    })
  }

  const toggleSpecificStudent = (id) => {
    setCreateDraft((current) => ({
      ...current,
      specificStudentIds: current.specificStudentIds.includes(id)
        ? current.specificStudentIds.filter((studentId) => studentId !== id)
        : [...current.specificStudentIds, id],
    }))
  }

  const toggleTeacher = (id) => {
    setCreateDraft((current) => ({
      ...current,
      teacherIds: current.teacherIds.includes(id) ? current.teacherIds.filter((teacherId) => teacherId !== id) : [...current.teacherIds, id],
    }))
  }

  const autoSuggestTeachers = () => {
    const suggested = suggestTeacherIds({ grade: createDraft.grade, section: createDraft.section, teachers })
    if (!suggested.length) {
      showToast('No teachers matched this class/section automatically -- add them manually below.', 'info')
      return
    }
    setCreateDraft((current) => ({ ...current, teacherIds: Array.from(new Set([...current.teacherIds, ...suggested])) }))
  }

  const openCreate = () => {
    setCreateDraft(emptyCreateDraft())
    setStudentSearch('')
    setCreateOpen(true)
  }

  const createGallerySubmit = async () => {
    if (!schoolId) {
      showToast('School ID is required.', 'warning')
      return
    }
    if (!createDraft.name.trim()) {
      showToast('Gallery name is required.', 'warning')
      return
    }
    if (!isValidDriveLink(createDraft.driveLink)) {
      showToast('Paste a valid Google Drive link, shared as "Anyone with the link can view".', 'warning')
      return
    }
    if (createDraft.taggingMode === 'classSection' && !createDraft.grade) {
      showToast('Choose a grade for Class/Section tagging.', 'warning')
      return
    }
    if (createDraft.taggingMode === 'specific' && !createDraft.specificStudentIds.length) {
      showToast('Pick at least one student for Specific Students tagging.', 'warning')
      return
    }
    if (!resolvedStudentIds.length) {
      showToast('No active students match this tagging -- adjust before creating.', 'warning')
      return
    }

    setCreating(true)
    try {
      await createGallery(schoolId, {
        name: createDraft.name.trim(),
        eventName: createDraft.eventName.trim(),
        eventDate: createDraft.eventDate,
        academicYear: schoolSettings.academicYear || defaultSchoolSettings.academicYear,
        taggingMode: createDraft.taggingMode,
        grade: createDraft.taggingMode === 'classSection' ? createDraft.grade : '',
        section: createDraft.taggingMode === 'classSection' ? createDraft.section : '',
        studentIds: resolvedStudentIds,
        teacherIds: createDraft.teacherIds,
        driveLink: createDraft.driveLink.trim(),
        createdBy: session?.user?.name || 'Management',
      })

      const refreshed = await fetchGalleries(schoolId)
      setGalleries(refreshed)
      setCreateOpen(false)
      showToast(`Gallery created, visible to ${resolvedStudentIds.length} student(s).`, 'success')
    } catch (error) {
      showToast(error.message || 'Unable to create gallery.', 'error')
    } finally {
      setCreating(false)
    }
  }

  const confirmDeleteGallery = async () => {
    if (!deleteGalleryTarget) return
    setDeletingGallery(true)
    try {
      await deleteGallery(schoolId, deleteGalleryTarget.id)
      setGalleries((current) => current.filter((gallery) => gallery.id !== deleteGalleryTarget.id))
      if (selectedGallery?.id === deleteGalleryTarget.id) setSelectedGallery(null)
      setDeleteGalleryTarget(null)
      showToast('Gallery deleted.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to delete gallery.', 'error')
    } finally {
      setDeletingGallery(false)
    }
  }

  const taggingFields = (
    <>
      <Field label="Tagging">
        <div className="space-y-2">
          {Object.entries(taggingLabels).map(([mode, label]) => (
            <label key={mode} className="flex items-center gap-2 text-sm text-slate-200">
              <input type="radio" name="taggingMode" checked={createDraft.taggingMode === mode} onChange={() => updateCreateDraft('taggingMode', mode)} />
              {label}
            </label>
          ))}
        </div>
      </Field>

      {createDraft.taggingMode === 'classSection' && (
        <>
          <Field label="Grade">
            <select className={inputClass(true)} value={createDraft.grade} onChange={(event) => updateCreateDraft('grade', event.target.value)}>
              <option value="">Select grade</option>
              {grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </Field>
          <Field label="Section (optional -- blank applies to all sections)">
            <select className={inputClass(true)} value={createDraft.section} onChange={(event) => updateCreateDraft('section', event.target.value)} disabled={!createDraft.grade}>
              <option value="">All sections</option>
              {sectionsForGrade(createDraft.grade).map((section) => <option key={section} value={section}>{section}</option>)}
            </select>
          </Field>
        </>
      )}

      {createDraft.taggingMode === 'specific' && (
        <div className="md:col-span-2 space-y-3">
          <Field label="Search Students">
            <input className={inputClass(true)} value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search student name or roll number" />
          </Field>
          <div className="max-h-52 space-y-2 overflow-auto rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
            {students
              .filter((student) => `${student.name} ${student.rollNumber} ${student.grade}${student.section}`.toLowerCase().includes(studentSearch.trim().toLowerCase()))
              .map((student) => {
                const id = student.rollNumber || student.id
                const selected = createDraft.specificStudentIds.includes(id)
                return (
                  <label key={id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2">
                    <div>
                      <p className="font-semibold text-slate-100">{student.name}</p>
                      <p className="text-xs text-slate-500">{student.rollNumber} | {student.grade} - {student.section}</p>
                    </div>
                    <input type="checkbox" checked={selected} onChange={() => toggleSpecificStudent(id)} className="h-5 w-5 accent-blue-500" />
                  </label>
                )
              })}
            {!students.length && <div className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No students available.</div>}
          </div>
        </div>
      )}

      <div className="md:col-span-2 rounded-xl border border-slate-700 bg-slate-900/50 p-3 text-sm text-slate-300">
        Will be visible to <span className="font-bold text-slate-100">{resolvedStudentIds.length}</span> student(s) and their parents (academic year {schoolSettings.academicYear || defaultSchoolSettings.academicYear}) -- permanently, even after they're promoted to later grades.
      </div>

      <div className="md:col-span-2 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Teachers (optional)</span>
          <button type="button" onClick={autoSuggestTeachers} disabled={!createDraft.grade} className="text-xs font-semibold text-blue-300 hover:text-blue-200 disabled:cursor-not-allowed disabled:opacity-50">
            Auto-suggest from class
          </button>
        </div>
        <div className="max-h-40 space-y-2 overflow-auto rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
          {teachers.map((teacher) => {
            const id = teacher.employeeId || teacher.id
            const selected = createDraft.teacherIds.includes(id)
            return (
              <label key={id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2">
                <p className="text-sm font-semibold text-slate-100">{teacher.name} <span className="text-xs font-normal text-slate-500">({id})</span></p>
                <input type="checkbox" checked={selected} onChange={() => toggleTeacher(id)} className="h-5 w-5 accent-blue-500" />
              </label>
            )
          })}
          {!teachers.length && <div className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No teachers available.</div>}
        </div>
      </div>
    </>
  )

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Media" subtitle="Link event photos and videos from Google Drive, tagged so only the right students, parents, and teachers see them" action={{ label: 'Create Gallery', icon: Plus, onClick: openCreate }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Galleries" value={galleries.length} icon={Folder} color="blue" />
        <StatCard title="Whole School" value={galleries.filter((gallery) => gallery.taggingMode === 'wholeSchool').length} icon={Users} color="emerald" />
        <StatCard title="Class/Section Galleries" value={galleries.filter((gallery) => gallery.taggingMode === 'classSection').length} icon={Users} color="amber" />
        <StatCard title="Specific Student Galleries" value={galleries.filter((gallery) => gallery.taggingMode === 'specific').length} icon={Users} color="violet" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_220px] lg:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search gallery name, event, or class" />
          </label>
          <Field label="Tagging">
            <select className={inputClass(true)} value={taggingFilter} onChange={(event) => setTaggingFilter(event.target.value)}>
              <option value="All">All</option>
              {Object.entries(taggingLabels).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {loading ? (
        <div className="flex justify-center py-16 text-sm text-slate-400">Loading galleries...</div>
      ) : filteredGalleries.length ? (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {filteredGalleries.map((gallery) => (
            <div key={gallery.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-bold text-slate-100">{gallery.name}</p>
                  <p className="mt-1 text-sm text-slate-400">{gallery.eventName || 'No event name'} | {gallery.eventDate}</p>
                </div>
                <Badge label="Drive" type="neutral" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge label={taggingLabels[gallery.taggingMode] || gallery.taggingMode} type={badgeType(gallery.taggingMode)} />
                {gallery.grade && <Badge label={`${gallery.grade}${gallery.section ? `-${gallery.section}` : ''} (AY ${gallery.academicYear})`} type="neutral" />}
                <Badge label={`${(gallery.studentIds || []).length} students`} type="neutral" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={gallery.driveLink} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">
                  <Cloud size={14} /> Open Google Drive
                </a>
                <button type="button" onClick={() => setSelectedGallery(gallery)} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Details</button>
                <button type="button" onClick={() => setDeleteGalleryTarget(gallery)} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={14} /> Delete</button>
              </div>
            </div>
          ))}
        </section>
      ) : (
        <EmptyState icon={Folder} title="No galleries yet" subtitle="Create a gallery and link its Google Drive folder to make it visible to the right students, parents, and teachers." />
      )}

      <Modal isOpen={Boolean(selectedGallery)} onClose={() => setSelectedGallery(null)} title={selectedGallery ? selectedGallery.name : 'Gallery'} size="md">
        {selectedGallery && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge label={taggingLabels[selectedGallery.taggingMode] || selectedGallery.taggingMode} type={badgeType(selectedGallery.taggingMode)} />
              <Badge label={`${(selectedGallery.studentIds || []).length} students`} type="neutral" />
              {selectedGallery.teacherIds?.length > 0 && <Badge label={`${selectedGallery.teacherIds.length} teachers`} type="neutral" />}
            </div>
            <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-300">
              <p><span className="text-slate-500">Event:</span> {selectedGallery.eventName || '--'}</p>
              <p><span className="text-slate-500">Date:</span> {selectedGallery.eventDate || '--'}</p>
              <p><span className="text-slate-500">Academic Year:</span> {selectedGallery.academicYear || '--'}</p>
              {selectedGallery.grade && <p><span className="text-slate-500">Class:</span> {selectedGallery.grade}{selectedGallery.section ? `-${selectedGallery.section}` : ''}</p>}
            </div>
            <a href={selectedGallery.driveLink} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              <ExternalLink size={16} /> Open Google Drive Folder
            </a>
          </div>
        )}
      </Modal>

      <Modal isOpen={createOpen} onClose={() => { if (!creating) setCreateOpen(false) }} title="Create Gallery" size="xl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Gallery / Folder Name"><input className={inputClass(true)} value={createDraft.name} onChange={(event) => updateCreateDraft('name', event.target.value)} placeholder="Annual Day 2026" /></Field>
          <Field label="Event Name"><input className={inputClass(true)} value={createDraft.eventName} onChange={(event) => updateCreateDraft('eventName', event.target.value)} placeholder="Annual Day" /></Field>
          <Field label="Event Date"><input className={inputClass(true)} type="date" value={createDraft.eventDate} onChange={(event) => updateCreateDraft('eventDate', event.target.value)} /></Field>
          <Field label="Academic Year"><input className={inputClass(true)} value={schoolSettings.academicYear || defaultSchoolSettings.academicYear} readOnly /></Field>

          <div className="md:col-span-2">
            <Field label="Google Drive Folder Link">
              <input className={inputClass(true)} value={createDraft.driveLink} onChange={(event) => updateCreateDraft('driveLink', event.target.value)} placeholder="https://drive.google.com/drive/folders/..." />
            </Field>
            <p className="mt-1.5 text-xs text-slate-500">Share the folder as &quot;Anyone with the link can view&quot; in Google Drive first -- photos and videos stay in your own Drive, we only store this link.</p>
          </div>

          {taggingFields}
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={createGallerySubmit} disabled={creating} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
            {creating && <RefreshCw size={14} className="animate-spin" />}
            {creating ? 'Creating...' : 'Create Gallery'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteGalleryTarget)} onClose={() => { if (!deletingGallery) setDeleteGalleryTarget(null) }} title="Delete Gallery" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-300">
            This will permanently remove <span className="font-bold text-red-300">{deleteGalleryTarget?.name}</span> from
            the gallery list. The photos/videos themselves stay in your Google Drive -- this only removes the link and
            tagging from Ansirk.
          </p>
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setDeleteGalleryTarget(null)} disabled={deletingGallery} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={confirmDeleteGallery} disabled={deletingGallery} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
              {deletingGallery && <RefreshCw size={14} className="animate-spin" />}
              {deletingGallery ? 'Deleting...' : `Yes, Delete ${deleteGalleryTarget?.name || ''}`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
