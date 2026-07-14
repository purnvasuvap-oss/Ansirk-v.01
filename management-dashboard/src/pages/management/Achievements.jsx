import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Award, Globe2, Plus, RefreshCw, Star, Trash2, Users } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'
import { achievementCategories, achievementLevels, createAchievement, deleteAchievement, fetchAchievements, getAchievementMembers } from '../../data/achievementsRepository'
import { defaultSchoolSettings, fetchStudents, getSchoolSettings } from '../../data/schoolManagementRepository'

function levelBadgeType(level = '') {
  if (level === 'International') return 'success'
  if (level === 'National') return 'violet'
  if (level === 'State') return 'warning'
  if (level === 'District') return 'info'
  return 'neutral'
}

function todayDate() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function emptyCreateDraft() {
  return {
    mode: 'individual',
    studentIds: [],
    title: '',
    level: 'School',
    category: 'Academic',
    date: todayDate(),
    description: '',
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

export default function Achievements() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''

  const [achievements, setAchievements] = useState([])
  const [students, setStudents] = useState([])
  const [schoolSettings, setSchoolSettings] = useState(defaultSchoolSettings)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [yearFilter, setYearFilter] = useState('All')

  const [createOpen, setCreateOpen] = useState(false)
  const [createDraft, setCreateDraft] = useState(emptyCreateDraft)
  const [studentSearch, setStudentSearch] = useState('')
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
        const [achievementRecords, studentRecords, settings] = await Promise.all([
          fetchAchievements(schoolId),
          fetchStudents(schoolId),
          getSchoolSettings(schoolId),
        ])
        if (!active) return
        setAchievements(achievementRecords)
        setStudents(studentRecords)
        setSchoolSettings(settings || defaultSchoolSettings)
      } catch {
        if (active) {
          setAchievements([])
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

  const academicYearOptions = useMemo(() => {
    const years = new Set(achievements.map((achievement) => achievement.academicYear).filter(Boolean))
    years.add(schoolSettings.academicYear || defaultSchoolSettings.academicYear)
    return ['All', ...Array.from(years).sort().reverse()]
  }, [achievements, schoolSettings.academicYear])

  const filteredAchievements = useMemo(() => {
    const query = search.trim().toLowerCase()
    return achievements
      .filter((achievement) => {
        const members = getAchievementMembers(achievement)
        const memberText = members.map((member) => `${member.studentName} ${member.grade || ''}${member.section || ''}`).join(' ')
        const matchesSearch = !query || `${memberText} ${achievement.title}`.toLowerCase().includes(query)
        const matchesLevel = levelFilter === 'All' || achievement.level === levelFilter
        const matchesCategory = categoryFilter === 'All' || achievement.category === categoryFilter
        const matchesYear = yearFilter === 'All' || achievement.academicYear === yearFilter
        return matchesSearch && matchesLevel && matchesCategory && matchesYear
      })
      .sort((first, second) => (second.createdAt?.seconds || 0) - (first.createdAt?.seconds || 0))
  }, [achievements, categoryFilter, levelFilter, search, yearFilter])

  const totals = useMemo(() => {
    const uniqueStudents = new Set()
    achievements.forEach((achievement) => getAchievementMembers(achievement).forEach((member) => uniqueStudents.add(member.studentId)))
    return {
      total: achievements.length,
      grand: achievements.filter((achievement) => ['National', 'International'].includes(achievement.level)).length,
      thisYear: achievements.filter((achievement) => achievement.academicYear === (schoolSettings.academicYear || defaultSchoolSettings.academicYear)).length,
      studentsRecognized: uniqueStudents.size,
    }
  }, [achievements, schoolSettings.academicYear])

  const selectedStudents = useMemo(
    () => students.filter((student) => createDraft.studentIds.includes(student.rollNumber || student.id)),
    [students, createDraft.studentIds],
  )

  const openCreate = () => {
    setCreateDraft(emptyCreateDraft())
    setStudentSearch('')
    setCreateOpen(true)
  }

  const setMode = (mode) => {
    setCreateDraft((current) => ({ ...current, mode, studentIds: mode === 'individual' ? current.studentIds.slice(0, 1) : current.studentIds }))
  }

  const toggleStudent = (id) => {
    setCreateDraft((current) => {
      if (current.mode === 'individual') {
        return { ...current, studentIds: current.studentIds[0] === id ? [] : [id] }
      }
      return {
        ...current,
        studentIds: current.studentIds.includes(id) ? current.studentIds.filter((studentId) => studentId !== id) : [...current.studentIds, id],
      }
    })
  }

  const createSubmit = async () => {
    if (!schoolId) {
      showToast('School ID is required.', 'warning')
      return
    }
    if (!selectedStudents.length) {
      showToast(createDraft.mode === 'team' ? 'Pick at least one team member for this achievement.' : 'Pick a student for this achievement.', 'warning')
      return
    }
    if (!createDraft.title.trim()) {
      showToast('Achievement title is required.', 'warning')
      return
    }

    setCreating(true)
    try {
      await createAchievement(schoolId, {
        students: selectedStudents.map((student) => ({
          studentId: student.rollNumber || student.id,
          studentName: student.name,
          grade: student.grade,
          section: student.section,
        })),
        academicYear: schoolSettings.academicYear || defaultSchoolSettings.academicYear,
        title: createDraft.title.trim(),
        level: createDraft.level,
        category: createDraft.category,
        date: createDraft.date,
        description: createDraft.description.trim(),
        uploadedBy: session?.user?.name || 'Management',
      })

      const refreshed = await fetchAchievements(schoolId)
      setAchievements(refreshed)
      setCreateOpen(false)
      showToast(
        selectedStudents.length > 1
          ? `Team achievement recorded for ${selectedStudents.length} students.`
          : `Achievement recorded for ${selectedStudents[0].name}.`,
        'success',
      )
    } catch (error) {
      showToast(error.message || 'Unable to record achievement.', 'error')
    } finally {
      setCreating(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteAchievement(schoolId, deleteTarget.id)
      setAchievements((current) => current.filter((achievement) => achievement.id !== deleteTarget.id))
      setDeleteTarget(null)
      showToast('Achievement deleted.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to delete achievement.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Achievements" subtitle="Track the awards, honors, and recognitions that make the school proud, permanently linked to the student(s) and their academic year" action={{ label: 'Add Achievement', icon: Plus, onClick: openCreate }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Achievements" value={totals.total} icon={Award} color="blue" />
        <StatCard title="National / International" value={totals.grand} icon={Globe2} color="violet" />
        <StatCard title="This Academic Year" value={totals.thisYear} icon={Star} color="amber" />
        <StatCard title="Students Recognized" value={totals.studentsRecognized} icon={Users} color="emerald" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_180px_180px_160px] lg:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search student name, title, or class" />
          </label>
          <Field label="Level">
            <select className={inputClass(true)} value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}>
              <option value="All">All</option>
              {achievementLevels.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <select className={inputClass(true)} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value="All">All</option>
              {achievementCategories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </Field>
          <Field label="Academic Year">
            <select className={inputClass(true)} value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}>
              {academicYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {loading ? (
        <div className="flex justify-center py-16 text-sm text-slate-400">Loading achievements...</div>
      ) : filteredAchievements.length ? (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {filteredAchievements.map((achievement) => {
            const members = getAchievementMembers(achievement)
            const isTeam = members.length > 1
            return (
              <div key={achievement.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {isTeam ? (
                      <>
                        <p className="text-lg font-bold text-slate-100">Team ({members.length} students)</p>
                        <p className="mt-1 text-sm text-slate-400">{members.map((member) => member.studentName).join(', ')}</p>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-bold text-slate-100">{members[0]?.studentName || 'Unknown student'}</p>
                        <p className="mt-1 text-sm text-slate-400">
                          {members[0]?.grade}{members[0]?.section ? `-${members[0].section}` : ''} | AY {achievement.academicYear}
                        </p>
                      </>
                    )}
                  </div>
                  <Badge label={achievement.level} type={levelBadgeType(achievement.level)} />
                </div>
                <div className="mt-4 space-y-1.5">
                  <p className="font-semibold text-slate-100">{achievement.title}</p>
                  {achievement.description && <p className="text-sm leading-6 text-slate-400">{achievement.description}</p>}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {isTeam && <Badge label={`AY ${achievement.academicYear}`} type="neutral" />}
                    <Badge label={achievement.category} type="neutral" />
                    <Badge label={achievement.date} type="neutral" />
                  </div>
                  <button type="button" onClick={() => setDeleteTarget(achievement)} className="flex h-8 items-center gap-1.5 rounded-lg border border-red-500/40 px-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/10">
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
                <p className="mt-3 text-xs text-slate-500">Recorded by {achievement.uploadedBy}</p>
              </div>
            )
          })}
        </section>
      ) : (
        <EmptyState icon={Award} title="No achievements yet" subtitle="Add an achievement to record a student's or team's award, honor, or recognition." />
      )}

      <Modal isOpen={createOpen} onClose={() => { if (!creating) setCreateOpen(false) }} title="Add Achievement" size="lg">
        <div className="grid grid-cols-1 gap-4">
          <Field label="Achievement Type">
            <div className="flex gap-2">
              <button type="button" onClick={() => setMode('individual')} className={`h-10 flex-1 rounded-xl border px-3 text-sm font-semibold ${createDraft.mode === 'individual' ? 'border-blue-500 bg-blue-500/10 text-blue-200' : 'border-slate-600 text-slate-300 hover:bg-slate-700'}`}>
                Individual Student
              </button>
              <button type="button" onClick={() => setMode('team')} className={`h-10 flex-1 rounded-xl border px-3 text-sm font-semibold ${createDraft.mode === 'team' ? 'border-blue-500 bg-blue-500/10 text-blue-200' : 'border-slate-600 text-slate-300 hover:bg-slate-700'}`}>
                Team (Multiple Students)
              </button>
            </div>
          </Field>

          <div>
            <Field label={createDraft.mode === 'team' ? 'Team Members' : 'Student'}>
              <input className={inputClass(true)} value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search student name or roll number" />
            </Field>
            <div className="mt-2 max-h-52 space-y-2 overflow-auto rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
              {students
                .filter((student) => `${student.name} ${student.rollNumber} ${student.grade}${student.section}`.toLowerCase().includes(studentSearch.trim().toLowerCase()))
                .slice(0, 40)
                .map((student) => {
                  const id = student.rollNumber || student.id
                  const selected = createDraft.studentIds.includes(id)
                  return (
                    <label key={id} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${selected ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 bg-slate-800/70'}`}>
                      <div>
                        <p className="font-semibold text-slate-100">{student.name}</p>
                        <p className="text-xs text-slate-500">{student.rollNumber} | {student.grade} - {student.section}</p>
                      </div>
                      <input
                        type={createDraft.mode === 'team' ? 'checkbox' : 'radio'}
                        name="achievementStudent"
                        checked={selected}
                        onChange={() => toggleStudent(id)}
                        className={createDraft.mode === 'team' ? 'h-5 w-5 accent-blue-500' : 'h-4 w-4 accent-blue-500'}
                      />
                    </label>
                  )
                })}
              {!students.length && <div className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No students available.</div>}
            </div>
            {Boolean(selectedStudents.length) && (
              <p className="mt-2 text-xs text-slate-400">
                Recording for <span className="font-semibold text-slate-200">{selectedStudents.map((student) => student.name).join(', ')}</span>, academic year {schoolSettings.academicYear || defaultSchoolSettings.academicYear} -- stays permanently linked to this cohort.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Achievement Title"><input className={inputClass(true)} value={createDraft.title} onChange={(event) => setCreateDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Inter-School Basketball -- Champions" /></Field>
            <Field label="Date">
              <input className={inputClass(true)} type="date" value={createDraft.date} onChange={(event) => setCreateDraft((current) => ({ ...current, date: event.target.value }))} />
            </Field>
            <Field label="Level">
              <select className={inputClass(true)} value={createDraft.level} onChange={(event) => setCreateDraft((current) => ({ ...current, level: event.target.value }))}>
                {achievementLevels.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </Field>
            <Field label="Category">
              <select className={inputClass(true)} value={createDraft.category} onChange={(event) => setCreateDraft((current) => ({ ...current, category: event.target.value }))}>
                {achievementCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Remarks / Description">
                <textarea className={textareaClass} value={createDraft.description} onChange={(event) => setCreateDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Details of the achievement, the event, and the recognition received" />
              </Field>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={createSubmit} disabled={creating} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
            {creating && <RefreshCw size={14} className="animate-spin" />}
            {creating ? 'Saving...' : 'Save Achievement'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteTarget)} onClose={() => { if (!deleting) setDeleteTarget(null) }} title="Delete Achievement" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-300">
            This will permanently remove <span className="font-bold text-red-300">{deleteTarget?.title}</span>
            {deleteTarget ? ` for ${getAchievementMembers(deleteTarget).map((member) => member.studentName).join(', ')}` : ''}. This cannot be undone.
          </p>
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
