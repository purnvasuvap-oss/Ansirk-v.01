import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, Edit, Eye, ImagePlus, Plus, RefreshCw, Trash2, Upload, UserCheck, UserRound, Users, X } from 'lucide-react'
import ColumnMappingPreview from '../../components/import/ColumnMappingPreview'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import {
  divisionOptions,
  getColumnMapping,
  importRecords,
  parseUploadedFile,
  sanitizeIdSegment,
  splitCommaList,
  teacherRoleOptions,
  validateImportRows,
} from '../../data/bulkImportService'
import {
  convertStaffChildrenForTeacher,
  defaultSchoolSettings,
  deleteAllTeachers,
  fetchStudents,
  fetchTeacherLeaves,
  fetchTeachers,
  getSchoolSettings,
  saveTeacherRecord,
  schoolLoginPrefix,
} from '../../data/schoolManagementRepository'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const roleOptions = ['All', ...teacherRoleOptions]
const statusOptions = ['All', 'Active', 'On Leave', 'Inactive']
const leadershipRoles = ['Principal', 'Vice Principal', 'Headmaster / Headmistress']

const emptyTeacherDraft = {
  employeeId: '',
  name: '',
  photoUrl: '',
  gender: 'Male',
  dateOfBirth: '',
  phone: '',
  email: '',
  address: '',
  subjectAssignments: [{ subject: '', classes: [] }],
  roles: ['Subject Teacher'],
  classTeacherOf: '',
  yearInchargeOf: '',
  floorInchargeOf: '',
  divisionInchargeOf: '',
  qualifications: [],
  pastWorkExperience: [],
  experienceAtSchool: '',
  extracurricularAchievements: [],
  salary: '',
  status: 'Active',
  notes: '',
}

function badgeType(value = '') {
  if (['Active', 'Present', 'Approved'].includes(value)) return 'success'
  if (['Pending', 'On Leave', 'Leave'].includes(value)) return 'warning'
  if (['Rejected', 'Absent', 'Inactive'].includes(value)) return 'danger'
  return 'neutral'
}

function Field({ label, required = false, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}{required ? ' *' : ''}</span>
      {children}
    </label>
  )
}

function TagListInput({ label, required = false, values = [], onAdd, onRemove, placeholder = '', disabled = false }) {
  const [draftValue, setDraftValue] = useState('')

  const commit = () => {
    const trimmed = draftValue.trim()
    if (!trimmed) return
    onAdd(trimmed)
    setDraftValue('')
  }

  return (
    <Field label={label} required={required}>
      <div className="flex gap-2">
        <input
          className={inputClass(true)}
          value={draftValue}
          disabled={disabled}
          onChange={(event) => setDraftValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commit()
            }
          }}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={commit}
          disabled={disabled || !draftValue.trim()}
          className="flex h-11 shrink-0 items-center gap-1 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={15} />Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {values.map((value, index) => (
            <span key={`${value}-${index}`} className="inline-flex items-center gap-1.5 rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold text-slate-200">
              {value}
              {!disabled && (
                <button type="button" onClick={() => onRemove(index)} className="text-slate-400 hover:text-red-300" aria-label={`Remove ${value}`}>
                  <X size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </Field>
  )
}

function InfoCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-6 text-slate-100">{value || '-'}</p>
    </div>
  )
}

function SectionTitle({ children }) {
  return <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">{children}</h3>
}

function initialsFor(name = 'F') {
  return name.trim().slice(0, 1).toUpperCase() || 'F'
}

function displayList(value) {
  if (Array.isArray(value)) return value.join(', ')
  return value || ''
}

function teacherRoles(teacher = {}) {
  if (Array.isArray(teacher.roles) && teacher.roles.length) return teacher.roles
  return splitCommaList(teacher.role)
}

function deriveSubjectsAndClasses(subjectAssignments = []) {
  const assignments = subjectAssignments
    .map((assignment) => ({
      subject: (assignment.subject || '').trim(),
      classes: Array.isArray(assignment.classes) ? assignment.classes : splitCommaList(assignment.classes),
    }))
    .filter((assignment) => assignment.subject)

  return {
    assignments,
    subjects: assignments.map((assignment) => assignment.subject),
    classes: [...new Set(assignments.flatMap((assignment) => assignment.classes))],
  }
}

function teacherSubjectAssignments(teacher = {}) {
  if (Array.isArray(teacher.subjectAssignments) && teacher.subjectAssignments.length) {
    return teacher.subjectAssignments.map((assignment) => ({
      subject: assignment.subject || '',
      classes: Array.isArray(assignment.classes) ? assignment.classes : splitCommaList(assignment.classes),
    }))
  }

  const subjectList = splitCommaList(teacher.subjects || teacher.subject)
  const classList = splitCommaList(teacher.assignedClasses || teacher.classes)
  return subjectList.length ? subjectList.map((subject) => ({ subject, classes: classList })) : [{ subject: '', classes: [] }]
}

function AvatarPreview({ name, photoUrl, size = 'h-10 w-10', textSize = 'text-sm' }) {
  return (
    <div className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-500 ${textSize} font-bold text-white`}>
      {photoUrl ? (
        <img src={photoUrl} alt={`${name || 'Faculty'} profile`} className="h-full w-full object-cover" />
      ) : (
        initialsFor(name)
      )}
    </div>
  )
}

function PhotoField({ value, name, onChange }) {
  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    onChange(URL.createObjectURL(file))
  }

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 md:col-span-2">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <AvatarPreview name={name} photoUrl={value} size="h-20 w-20" textSize="text-xl" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-sm font-bold text-slate-100">Faculty ID-card Photo</p>
            <p className="mt-1 text-xs text-slate-500">Upload a photo or paste an existing image URL.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[auto_1fr]">
            <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-500/40 px-4 text-sm font-semibold text-blue-200 hover:bg-blue-500/10">
              <ImagePlus size={16} />
              Upload Photo
              <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </label>
            <input className={inputClass(true)} value={value || ''} onChange={(event) => onChange(event.target.value)} placeholder="Or paste photo URL" />
          </div>
        </div>
      </div>
    </div>
  )
}

function teacherToDraft(teacher = {}) {
  const roles = teacherRoles(teacher)
  return {
    ...emptyTeacherDraft,
    ...teacher,
    employeeId: teacher.employeeId || teacher.id || '',
    subjectAssignments: teacherSubjectAssignments(teacher),
    roles: roles.length ? roles : emptyTeacherDraft.roles,
    qualifications: splitCommaList(teacher.qualifications || teacher.qualification),
    pastWorkExperience: Array.isArray(teacher.pastWorkExperience)
      ? teacher.pastWorkExperience
      : (teacher.pastWorkExperience ? [teacher.pastWorkExperience] : []),
    experienceAtSchool: teacher.experienceAtSchool || teacher.experience || '',
    extracurricularAchievements: teacher.extracurricularAchievements || [],
    salary: teacher.salary || '',
    notes: teacher.notes || '',
  }
}

function buildTeacherPayload(draft, loginPrefix = '') {
  const roles = draft.roles
  const isLeadership = roles.some((role) => leadershipRoles.includes(role))
  const employeeId = sanitizeIdSegment(draft.employeeId)
  const { subjects, classes, assignments } = deriveSubjectsAndClasses(draft.subjectAssignments)
  const assignedClasses = isLeadership ? ['All Classes'] : classes

  return {
    employeeId,
    id: employeeId,
    name: draft.name.trim(),
    photoUrl: draft.photoUrl.trim(),
    gender: draft.gender,
    dateOfBirth: draft.dateOfBirth,
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    address: draft.address.trim(),
    subjects,
    subjectAssignments: assignments,
    assignedClasses,
    roles,
    role: roles.join(', '),
    classTeacherOf: roles.includes('Class Teacher') ? draft.classTeacherOf.trim() : '',
    yearInchargeOf: roles.includes('Year In-charge') ? draft.yearInchargeOf.trim() : '',
    floorInchargeOf: roles.includes('Floor In-charge') ? draft.floorInchargeOf.trim() : '',
    divisionInchargeOf: roles.includes('Division In-charge') ? draft.divisionInchargeOf : '',
    qualifications: draft.qualifications,
    pastWorkExperience: draft.pastWorkExperience,
    experienceAtSchool: draft.experienceAtSchool.trim(),
    extracurricularAchievements: draft.extracurricularAchievements || [],
    salary: draft.salary === '' ? '' : Number(draft.salary),
    status: draft.status,
    notes: draft.notes.trim(),
    loginId: `${loginPrefix}${employeeId}`,
    defaultPassword: `${loginPrefix}${employeeId}`,
    passwordChanged: false,
    credentials: { loginId: `${loginPrefix}${employeeId}`, defaultPassword: `${loginPrefix}${employeeId}` },
  }
}

export default function Teachers() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''
  const [teachers, setTeachers] = useState([])
  const [teachersLoading, setTeachersLoading] = useState(true)
  const [students, setStudents] = useState([])
  const [schoolSettings, setSchoolSettings] = useState(defaultSchoolSettings)
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedTeacher, setSelectedTeacher] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingTeacherId, setEditingTeacherId] = useState(null)
  const [draft, setDraft] = useState(emptyTeacherDraft)
  const [customRoleInput, setCustomRoleInput] = useState('')
  const [credentialsNotice, setCredentialsNotice] = useState(null)
  const [deactivationReview, setDeactivationReview] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importFileName, setImportFileName] = useState('')
  const [importHeaders, setImportHeaders] = useState([])
  const [importRows, setImportRows] = useState([])
  const [importMappings, setImportMappings] = useState([])
  const [importMergeGroups, setImportMergeGroups] = useState([])
  const [importSource, setImportSource] = useState('')
  const [mappingLoading, setMappingLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(null)
  const [importSummary, setImportSummary] = useState(null)
  const autoCloseImportTimeoutRef = useRef(null)
  const [deleteAllOpen, setDeleteAllOpen] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)
  const [deleteAllProgress, setDeleteAllProgress] = useState({ done: 0, total: 0 })

  useEffect(() => () => {
    if (autoCloseImportTimeoutRef.current) window.clearTimeout(autoCloseImportTimeoutRef.current)
  }, [])

  useEffect(() => {
    if (!schoolId) {
      setTeachersLoading(false)
      return undefined
    }
    let active = true

    const load = async () => {
      try {
        const [teacherRecords, studentRecords, leaveRecords, settings] = await Promise.all([fetchTeachers(schoolId), fetchStudents(schoolId), fetchTeacherLeaves(schoolId), getSchoolSettings(schoolId)])
        if (!active) return
        setTeachers(teacherRecords.map((teacher) => ({ ...teacher, id: teacher.employeeId || teacher.id })))
        setStudents(studentRecords)
        setPendingLeaveCount(leaveRecords.filter((leave) => leave.status === 'Pending').length)
        setSchoolSettings(settings || defaultSchoolSettings)
      } catch {
        if (active) setStudents([])
      } finally {
        if (active) setTeachersLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [schoolId])

  const filteredTeachers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return teachers.filter((teacher) => {
      const roles = teacherRoles(teacher)
      const subjectText = displayList(teacher.subjects || teacher.subject)
      const classText = displayList(teacher.assignedClasses || teacher.classes)
      const matchesSearch = !query || `${teacher.name} ${roles.join(' ')} ${subjectText} ${classText} ${teacher.phone}`.toLowerCase().includes(query)
      const matchesRole = roleFilter === 'All' || roles.includes(roleFilter)
      const matchesStatus = statusFilter === 'All' || teacher.status === statusFilter
      return matchesSearch && matchesRole && matchesStatus
    })
  }, [roleFilter, search, statusFilter, teachers])

  const importValidation = useMemo(() => validateImportRows({
    dataRows: importRows,
    headers: importHeaders,
    mappings: importMappings,
    mergeGroups: importMergeGroups,
    importType: 'teachers',
  }), [importRows, importHeaders, importMappings, importMergeGroups])

  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const toggleRole = (role) => {
    setDraft((current) => {
      const nextRoles = current.roles.includes(role) ? current.roles.filter((item) => item !== role) : [...current.roles, role]
      const next = { ...current, roles: nextRoles }
      if (!nextRoles.includes('Class Teacher')) next.classTeacherOf = ''
      if (!nextRoles.includes('Year In-charge')) next.yearInchargeOf = ''
      if (!nextRoles.includes('Floor In-charge')) next.floorInchargeOf = ''
      if (!nextRoles.includes('Division In-charge')) next.divisionInchargeOf = ''
      return next
    })
  }

  const addCustomRole = (roleName) => {
    const trimmed = roleName.trim()
    if (!trimmed) return
    setDraft((current) => (current.roles.includes(trimmed) ? current : { ...current, roles: [...current.roles, trimmed] }))
  }

  const addListItem = (field, value) => {
    setDraft((current) => ({ ...current, [field]: [...current[field], value] }))
  }

  const removeListItem = (field, index) => {
    setDraft((current) => ({ ...current, [field]: current[field].filter((_, itemIndex) => itemIndex !== index) }))
  }

  const addSubjectAssignmentRow = () => {
    setDraft((current) => ({ ...current, subjectAssignments: [...current.subjectAssignments, { subject: '', classes: [] }] }))
  }

  const removeSubjectAssignmentRow = (index) => {
    setDraft((current) => ({ ...current, subjectAssignments: current.subjectAssignments.filter((_, rowIndex) => rowIndex !== index) }))
  }

  const updateSubjectAssignmentSubject = (index, value) => {
    setDraft((current) => ({
      ...current,
      subjectAssignments: current.subjectAssignments.map((assignment, rowIndex) => (rowIndex === index ? { ...assignment, subject: value } : assignment)),
    }))
  }

  const addClassToAssignment = (index, value) => {
    setDraft((current) => ({
      ...current,
      subjectAssignments: current.subjectAssignments.map((assignment, rowIndex) => (rowIndex === index ? { ...assignment, classes: [...assignment.classes, value] } : assignment)),
    }))
  }

  const removeClassFromAssignment = (index, classIndex) => {
    setDraft((current) => ({
      ...current,
      subjectAssignments: current.subjectAssignments.map((assignment, rowIndex) => (
        rowIndex === index ? { ...assignment, classes: assignment.classes.filter((_, i) => i !== classIndex) } : assignment
      )),
    }))
  }

  const openTeacherEditor = (teacher = null) => {
    setCredentialsNotice(null)
    setCustomRoleInput('')
    if (!teacher) {
      setEditingTeacherId(null)
      setDraft(emptyTeacherDraft)
      setEditorOpen(true)
      return
    }

    setEditingTeacherId(teacher.employeeId || teacher.id)
    setDraft(teacherToDraft(teacher))
    setEditorOpen(true)
  }

  const closeTeacherEditor = () => {
    setEditorOpen(false)
    setEditingTeacherId(null)
    setDraft(emptyTeacherDraft)
  }

  const validateDraft = () => {
    if (!draft.employeeId.trim() || !draft.name.trim() || !draft.gender || !draft.phone.trim()) {
      return 'Employee ID, teacher name, gender, and phone are required.'
    }
    if (!draft.roles.length) return 'At least one role is required.'
    const incompleteSubjectRow = draft.subjectAssignments.some((assignment) => assignment.subject.trim() && !assignment.classes.length)
    if (incompleteSubjectRow) return 'Add at least one class for each subject.'
    const isLeadershipOnly = draft.roles.every((role) => leadershipRoles.includes(role))
    const { subjects } = deriveSubjectsAndClasses(draft.subjectAssignments)
    if (!isLeadershipOnly && !subjects.length) return 'Add at least one subject and its classes.'
    if (draft.roles.includes('Class Teacher') && !draft.classTeacherOf.trim()) return 'Class Teacher Of is required.'
    if (draft.roles.includes('Year In-charge') && !draft.yearInchargeOf.trim()) return 'Year In-charge Of is required.'
    if (draft.roles.includes('Floor In-charge') && !draft.floorInchargeOf.trim()) return 'Floor In-charge Of is required.'
    if (draft.roles.includes('Division In-charge') && !draft.divisionInchargeOf) return 'Division In-charge Of is required.'
    if (!draft.qualifications.length) return 'Qualifications are required.'
    if (!draft.status) return 'Status is required.'
    return ''
  }

  const staffChildStudentsForTeacher = (employeeId) => students.filter((student) => (
    (student.feeCategory || student.feesCategory) === 'Staff Child'
    && (student.staffMemberId || student.staffMemberLink) === employeeId
  ))

  const persistTeacher = async (payload, options = {}) => {
    setTeachers((current) => {
      const exists = current.some((teacher) => (teacher.employeeId || teacher.id) === payload.employeeId)
      return exists
        ? current.map((teacher) => ((teacher.employeeId || teacher.id) === payload.employeeId ? payload : teacher))
        : [...current, payload]
    })

    if (schoolId) {
      await saveTeacherRecord(schoolId, payload, schoolLoginPrefix(schoolSettings))
      if (options.convertStaffChildren) {
        await convertStaffChildrenForTeacher(schoolId, payload.employeeId)
      }
    }

    setCredentialsNotice({ employeeId: payload.employeeId, loginId: payload.loginId })
    showToast(`Teacher ${editingTeacherId ? 'updated' : 'added'} with login credentials.`, 'success')
    closeTeacherEditor()
  }

  const saveTeacher = async () => {
    const validationMessage = validateDraft()
    if (validationMessage) {
      showToast(validationMessage, 'warning')
      return
    }

    const payload = buildTeacherPayload(draft, schoolLoginPrefix(schoolSettings))
    const existingTeacher = editingTeacherId ? teachers.find((teacher) => (teacher.employeeId || teacher.id) === editingTeacherId) : null
    const affectedStaffChildren = existingTeacher?.status !== 'Inactive' && payload.status === 'Inactive'
      ? staffChildStudentsForTeacher(payload.employeeId)
      : []

    if (affectedStaffChildren.length) {
      setDeactivationReview({ teacher: payload, affectedStaffChildren })
      return
    }

    try {
      await persistTeacher(payload)
    } catch (error) {
      showToast(error.message || 'Unable to save teacher.', 'error')
    }
  }

  const confirmTeacherDeactivation = async (convertStaffChildren) => {
    if (!deactivationReview) return
    try {
      await persistTeacher(deactivationReview.teacher, { convertStaffChildren })
      if (convertStaffChildren) {
        setStudents((current) => current.map((student) => (
          deactivationReview.affectedStaffChildren.some((item) => item.id === student.id)
            ? { ...student, feeCategory: 'General', feesCategory: 'General', staffMemberId: '', staffMemberLink: '' }
            : student
        )))
      }
      setDeactivationReview(null)
    } catch (error) {
      showToast(error.message || 'Unable to update staff child fee category.', 'error')
    }
  }

  const confirmDeleteAllTeachers = async () => {
    if (!schoolId || deletingAll) return
    setDeletingAll(true)
    setDeleteAllProgress({ done: 0, total: teachers.length })
    try {
      await deleteAllTeachers(schoolId, (done, total) => setDeleteAllProgress({ done, total }))
      setTeachers([])
      showToast('All faculty records have been deleted.', 'success')
      setDeleteAllOpen(false)
    } catch (error) {
      showToast(error.message || 'Unable to delete all faculty records.', 'error')
    } finally {
      setDeletingAll(false)
    }
  }

  const addAchievementRow = () => {
    setDraft((current) => ({
      ...current,
      extracurricularAchievements: [...(current.extracurricularAchievements || []), { name: '', date: '', description: '' }],
    }))
  }

  const updateAchievementRow = (index, key, value) => {
    setDraft((current) => ({
      ...current,
      extracurricularAchievements: current.extracurricularAchievements.map((item, itemIndex) => (
        itemIndex === index ? { ...item, [key]: value } : item
      )),
    }))
  }

  const removeAchievementRow = (index) => {
    setDraft((current) => ({
      ...current,
      extracurricularAchievements: current.extracurricularAchievements.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const resetImportState = () => {
    setImportFileName('')
    setImportHeaders([])
    setImportRows([])
    setImportMappings([])
    setImportMergeGroups([])
    setImportSource('')
    setMappingLoading(false)
    setImporting(false)
    setImportProgress(null)
    setImportSummary(null)
  }

  const closeImport = () => {
    if (autoCloseImportTimeoutRef.current) {
      window.clearTimeout(autoCloseImportTimeoutRef.current)
      autoCloseImportTimeoutRef.current = null
    }
    setImportOpen(false)
    resetImportState()
  }

  const handleImportFileSelect = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    setImportFileName(file.name)
    setImportSummary(null)
    setMappingLoading(true)

    try {
      const parsed = await parseUploadedFile(file)
      setImportHeaders(parsed.headers)
      setImportRows(parsed.dataRows)
      const mapping = await getColumnMapping(parsed.headers, parsed.sampleRows, 'teachers')
      setImportMappings(mapping.mappings || [])
      setImportMergeGroups(mapping.mergeGroups || [])
      setImportSource(mapping.source || 'manual')
      showToast(`Parsed ${parsed.dataRows.length} teacher rows. Review mapping before importing.`, 'success')
    } catch (error) {
      resetImportState()
      setImportFileName(file.name)
      showToast(error.message || 'Unable to read teacher spreadsheet.', 'warning')
    } finally {
      setMappingLoading(false)
      event.target.value = ''
    }
  }

  const changeImportMapping = (index, targetField) => {
    setImportMappings((current) => current.map((mapping, itemIndex) => (
      itemIndex === index
        ? {
            ...mapping,
            targetField,
            transformation: targetField ? mapping.transformation || 'none' : 'none',
            confidence: targetField ? mapping.confidence || 0.5 : 0,
          }
        : mapping
    )))
  }

  const confirmImport = async () => {
    if (!schoolId) {
      showToast('School ID is required before importing to Firestore.', 'warning')
      return
    }

    setImporting(true)
    setImportSummary(null)
    try {
      const result = await importRecords({
        dataRows: importRows,
        headers: importHeaders,
        mappings: importMappings,
        mergeGroups: importMergeGroups,
        importType: 'teachers',
        schoolId,
        onProgress: setImportProgress,
        loginPrefix: schoolLoginPrefix(schoolSettings),
      })
      setTeachers((current) => {
        const byId = new Map(current.map((teacher) => [teacher.employeeId || teacher.id, teacher]))
        result.importedRecords.forEach((teacher) => byId.set(teacher.employeeId, teacher))
        return Array.from(byId.values())
      })
      setImportSummary(result)
      if (result.success === 0 && result.errors.length > 0) {
        showToast(`Import failed for all ${result.errors.length} row(s) -- download the error report below.`, 'error')
      } else if (result.errors.length > 0) {
        showToast(`${result.success} teacher records imported, ${result.errors.length} row(s) failed -- download the error report below.`, 'warning')
      } else {
        showToast(`${result.success} teacher records imported.`, 'success')
        autoCloseImportTimeoutRef.current = window.setTimeout(() => {
          autoCloseImportTimeoutRef.current = null
          closeImport()
        }, 1400)
      }
    } catch (error) {
      showToast(error.message || 'Teacher import failed.', 'error')
    } finally {
      setImporting(false)
      setImportProgress('')
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Teachers" subtitle="Manage teachers, roles, subject assignments, and credentials. Leave requests are tracked on the Leave page." action={{ label: 'Add Teacher', icon: Plus, onClick: () => openTeacherEditor() }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Teachers" value={teachers.length} icon={Users} color="blue" />
        <StatCard title="Class Teachers" value={teachers.filter((teacher) => teacherRoles(teacher).includes('Class Teacher')).length} icon={UserCheck} color="emerald" />
        <StatCard title="On Leave" value={teachers.filter((teacher) => teacher.status === 'On Leave').length} icon={UserRound} color="amber" />
        <StatCard title="Pending Leaves" value={pendingLeaveCount} icon={Check} color="violet" />
      </div>

      {credentialsNotice && (
        <section className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100">
          Login credentials created: Login ID = {credentialsNotice.loginId || credentialsNotice.employeeId}, Password = {credentialsNotice.loginId || credentialsNotice.employeeId} (teacher should change on first login)
        </section>
      )}

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_180px_180px_auto] xl:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search teacher, role, subject, class, or phone" />
          </label>
          <Field label="Role">
            <select className={inputClass(true)} value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>{roleOptions.map((role) => <option key={role}>{role}</option>)}</select>
          </Field>
          <Field label="Status">
            <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select>
          </Field>
          <button type="button" onClick={() => setImportOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            <Upload size={16} />
            Import from Excel / CSV
          </button>
        </div>
        {teachers.length > 0 && (
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => setDeleteAllOpen(true)} className="flex h-10 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
              <Trash2 size={15} />
              Delete All Faculty ({teachers.length})
            </button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {teachersLoading ? (
          <div className="flex justify-center py-16 text-sm text-slate-400">Loading faculty records...</div>
        ) : filteredTeachers.length ? (
          <DataTable columns={['Photo', 'Employee ID', 'Teacher', 'Role', 'Subjects', 'Classes', 'Contact', 'Status', 'Actions']} minWidth="1200px">
            {filteredTeachers.map((teacher) => (
              <tr key={teacher.employeeId || teacher.id} className="border-t border-slate-700">
                <td className="py-3 pr-4">
                  <AvatarPreview name={teacher.name} photoUrl={teacher.photoUrl} />
                </td>
                <td className="py-3 pr-4 font-semibold text-slate-100">{teacher.employeeId || teacher.id}</td>
                <td className="py-3 pr-4 font-semibold text-slate-100">{teacher.name}</td>
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap gap-1.5">
                    {teacherRoles(teacher).map((role) => <Badge key={role} label={role} type="neutral" />)}
                  </div>
                </td>
                <td className="py-3 pr-4 text-slate-300">{displayList(teacher.subjects || teacher.subject)}</td>
                <td className="py-3 pr-4 text-slate-300">{displayList(teacher.assignedClasses || teacher.classes)}</td>
                <td className="py-3 pr-4 text-slate-300">{teacher.phone}</td>
                <td className="py-3 pr-4"><Badge label={teacher.status} type={badgeType(teacher.status)} /></td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setSelectedTeacher(teacher)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700" aria-label="View teacher">
                      <Eye size={15} />
                    </button>
                    <button type="button" onClick={() => openTeacherEditor(teacher)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-500/10" aria-label="Edit teacher">
                      <Edit size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState icon={Users} title="No teachers found" subtitle="Change filters or add a new teacher." />
        )}
      </section>

      <Modal isOpen={Boolean(selectedTeacher)} onClose={() => setSelectedTeacher(null)} title={selectedTeacher ? `${selectedTeacher.name} - Teacher Profile` : 'Teacher Profile'} size="lg">
        {selectedTeacher && (
          <div className="space-y-4">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4 md:flex-row md:items-center">
              <AvatarPreview name={selectedTeacher.name} photoUrl={selectedTeacher.photoUrl} size="h-24 w-24" textSize="text-2xl" />
              <div>
                <p className="text-lg font-bold text-slate-100">{selectedTeacher.name}</p>
                <p className="mt-1 text-sm text-slate-400">Login ID: {selectedTeacher.loginId || selectedTeacher.credentials?.loginId || selectedTeacher.employeeId || selectedTeacher.id}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[
                ['Employee ID', selectedTeacher.employeeId || selectedTeacher.id],
                ['Login ID', selectedTeacher.loginId || selectedTeacher.credentials?.loginId || selectedTeacher.employeeId || selectedTeacher.id],
                ['Gender', selectedTeacher.gender],
                ['Date of Birth', selectedTeacher.dateOfBirth],
                ['Role(s)', displayList(teacherRoles(selectedTeacher))],
                ['Subjects & Classes Taught', teacherSubjectAssignments(selectedTeacher).filter((assignment) => assignment.subject).map((assignment) => `${assignment.subject}: ${assignment.classes.join(', ') || '-'}`).join('\n') || '-'],
                ['Assigned Classes (overall)', displayList(selectedTeacher.assignedClasses || selectedTeacher.classes)],
                ['Phone', selectedTeacher.phone],
                ['Email', selectedTeacher.email],
                ['Home Address', selectedTeacher.address],
                ['Qualifications', displayList(selectedTeacher.qualifications || selectedTeacher.qualification)],
                ['Past Work Experience', displayList(selectedTeacher.pastWorkExperience)],
                ['Experience at this school', selectedTeacher.experienceAtSchool || selectedTeacher.experience],
                ['Monthly Salary', selectedTeacher.salary ? `₹${selectedTeacher.salary}` : ''],
                ['Status', selectedTeacher.status],
                ['Default Password', selectedTeacher.defaultPassword || selectedTeacher.credentials?.defaultPassword || selectedTeacher.loginId || selectedTeacher.employeeId],
              ].map(([label, value]) => <InfoCard key={label} label={label} value={value} />)}
            </div>
            <p className="text-xs text-slate-500">Fields showing "-" have no data yet -- click Edit to fill them in.</p>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setSelectedTeacher(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const teacher = selectedTeacher
                  setSelectedTeacher(null)
                  openTeacherEditor(teacher)
                }}
                className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
              >
                <Edit size={16} />
                Edit Teacher
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={editorOpen} onClose={closeTeacherEditor} title={editingTeacherId ? 'Edit Teacher' : 'Add Teacher'} size="xl">
        <div className="space-y-5">
          <section className="space-y-3">
            <SectionTitle>Photo & Identity</SectionTitle>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <PhotoField name={draft.name} value={draft.photoUrl} onChange={(value) => updateDraft('photoUrl', value)} />
              <Field label="Employee ID" required>
                <input className={inputClass(true)} value={draft.employeeId} disabled={Boolean(editingTeacherId)} onChange={(event) => updateDraft('employeeId', event.target.value)} />
              </Field>
              <Field label="Teacher Name" required>
                <input className={inputClass(true)} value={draft.name} onChange={(event) => updateDraft('name', event.target.value)} />
              </Field>
              <Field label="Gender" required>
                <select className={inputClass(true)} value={draft.gender} onChange={(event) => updateDraft('gender', event.target.value)}>{['Male', 'Female', 'Other'].map((option) => <option key={option}>{option}</option>)}</select>
              </Field>
              <Field label="Date of Birth">
                <input className={inputClass(true)} type="date" value={draft.dateOfBirth} onChange={(event) => updateDraft('dateOfBirth', event.target.value)} />
              </Field>
            </div>
          </section>

          <section className="space-y-3">
            <SectionTitle>Contact</SectionTitle>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Phone" required>
                <input className={inputClass(true)} value={draft.phone} onChange={(event) => updateDraft('phone', event.target.value)} />
              </Field>
              <Field label="Email">
                <input className={inputClass(true)} type="email" value={draft.email} onChange={(event) => updateDraft('email', event.target.value)} />
              </Field>
              <div className="md:col-span-2">
                <Field label="Home Address">
                  <textarea className={textareaClass} value={draft.address} onChange={(event) => updateDraft('address', event.target.value)} placeholder="House / flat no., street, area, city, PIN code" />
                </Field>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <SectionTitle>Academic Role</SectionTitle>
            <p className="text-xs leading-5 text-slate-500">A faculty member can hold more than one role at once -- for example a Principal or Year In-charge who also teaches a subject. Select every role that applies, or add a custom one (PT Master, Lab Assistant, Junior Trainee, etc.) if it isn't listed.</p>
            <div className="grid grid-cols-1 gap-4">
              <Field label="Role(s) -- select all that apply" required>
                <div className="flex flex-wrap gap-2">
                  {[...new Set([...teacherRoleOptions, ...draft.roles])].map((role) => {
                    const active = draft.roles.includes(role)
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleRole(role)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? 'border-blue-500 bg-blue-500/20 text-blue-200' : 'border-slate-600 bg-slate-900/40 text-slate-300 hover:bg-slate-800'}`}
                      >
                        {role}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    className={inputClass(true)}
                    value={customRoleInput}
                    onChange={(event) => setCustomRoleInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addCustomRole(customRoleInput)
                        setCustomRoleInput('')
                      }
                    }}
                    placeholder="Custom role, e.g. PT Master, Lab Assistant"
                  />
                  <button
                    type="button"
                    onClick={() => { addCustomRole(customRoleInput); setCustomRoleInput('') }}
                    disabled={!customRoleInput.trim()}
                    className="flex h-11 shrink-0 items-center gap-1 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={15} />Add Role
                  </button>
                </div>
              </Field>

              <div className="space-y-3">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Subjects &amp; Classes Taught{!draft.roles.every((role) => leadershipRoles.includes(role)) ? ' *' : ''}
                </span>
                <div className="space-y-3">
                  {draft.subjectAssignments.map((assignment, index) => (
                    <div key={index} className="rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                      <div className="flex items-center gap-2">
                        <input
                          className={inputClass(true)}
                          value={assignment.subject}
                          onChange={(event) => updateSubjectAssignmentSubject(index, event.target.value)}
                          placeholder="Subject, e.g. Mathematics"
                        />
                        {draft.subjectAssignments.length > 1 && (
                          <button type="button" onClick={() => removeSubjectAssignmentRow(index)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/40 text-red-300 hover:bg-red-500/10" aria-label="Remove subject">
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <div className="mt-2">
                        <TagListInput
                          label="Classes for this subject"
                          values={assignment.classes}
                          onAdd={(value) => addClassToAssignment(index, value)}
                          onRemove={(classIndex) => removeClassFromAssignment(index, classIndex)}
                          placeholder="e.g. 7A"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={addSubjectAssignmentRow} className="w-full rounded-xl border border-dashed border-slate-600 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800">+ Add Subject</button>
              </div>

              {(draft.roles.includes('Class Teacher') || draft.roles.includes('Year In-charge') || draft.roles.includes('Floor In-charge') || draft.roles.includes('Division In-charge')) && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {draft.roles.includes('Class Teacher') && (
                    <Field label="Class Teacher Of" required>
                      <input className={inputClass(true)} value={draft.classTeacherOf} onChange={(event) => updateDraft('classTeacherOf', event.target.value)} placeholder="7A" />
                    </Field>
                  )}
                  {draft.roles.includes('Year In-charge') && (
                    <Field label="Year In-charge Of" required>
                      <input className={inputClass(true)} value={draft.yearInchargeOf} onChange={(event) => updateDraft('yearInchargeOf', event.target.value)} placeholder="Grade 7" />
                    </Field>
                  )}
                  {draft.roles.includes('Floor In-charge') && (
                    <Field label="Floor In-charge Of" required>
                      <input className={inputClass(true)} value={draft.floorInchargeOf} onChange={(event) => updateDraft('floorInchargeOf', event.target.value)} placeholder="Ground Floor" />
                    </Field>
                  )}
                  {draft.roles.includes('Division In-charge') && (
                    <Field label="Division In-charge Of" required>
                      <select className={inputClass(true)} value={draft.divisionInchargeOf} onChange={(event) => updateDraft('divisionInchargeOf', event.target.value)}>
                        <option value="">Select division</option>
                        {divisionOptions.map((option) => <option key={option}>{option}</option>)}
                      </select>
                    </Field>
                  )}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <SectionTitle>Professional Background</SectionTitle>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TagListInput
                label="Education qualifications, degrees, certifications"
                required
                values={draft.qualifications}
                onAdd={(value) => addListItem('qualifications', value)}
                onRemove={(index) => removeListItem('qualifications', index)}
                placeholder="e.g. M.Sc Mathematics"
              />
              <TagListInput
                label="Work history before joining this school"
                values={draft.pastWorkExperience}
                onAdd={(value) => addListItem('pastWorkExperience', value)}
                onRemove={(index) => removeListItem('pastWorkExperience', index)}
                placeholder="e.g. 2 years at ABC School as Math Teacher (2016-2018)"
              />
              <Field label="Experience at this school">
                <input className={inputClass(true)} value={draft.experienceAtSchool} onChange={(event) => updateDraft('experienceAtSchool', event.target.value)} placeholder="8 years" />
              </Field>
            </div>
          </section>

          {editingTeacherId && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SectionTitle>Extracurricular Records</SectionTitle>
                <button type="button" onClick={addAchievementRow} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                  <Plus size={16} />
                  Add Achievement
                </button>
              </div>
              <div className="space-y-3">
                {(draft.extracurricularAchievements || []).map((achievement, index) => (
                  <div key={index} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-700 bg-slate-900/50 p-3 md:grid-cols-[1fr_180px_1.4fr_auto]">
                    <input className={inputClass(true)} value={achievement.name} onChange={(event) => updateAchievementRow(index, 'name', event.target.value)} placeholder="Event/Activity Name" />
                    <input className={inputClass(true)} type="date" value={achievement.date} onChange={(event) => updateAchievementRow(index, 'date', event.target.value)} />
                    <input className={inputClass(true)} value={achievement.description} onChange={(event) => updateAchievementRow(index, 'description', event.target.value)} placeholder="Description" />
                    <button type="button" onClick={() => removeAchievementRow(index)} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-red-400/50 px-3 text-sm font-semibold text-red-200 hover:bg-red-500/10">
                      <Trash2 size={15} />
                      Remove
                    </button>
                  </div>
                ))}
                {!draft.extracurricularAchievements?.length && (
                  <p className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-500">No extracurricular records added yet.</p>
                )}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <SectionTitle>Employment</SectionTitle>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Monthly Salary (₹) — Optional">
                <input className={inputClass(true)} type="number" min="0" value={draft.salary} onChange={(event) => updateDraft('salary', event.target.value)} />
              </Field>
              <Field label="Status" required>
                <select className={inputClass(true)} value={draft.status} onChange={(event) => updateDraft('status', event.target.value)}>{statusOptions.slice(1).map((status) => <option key={status}>{status}</option>)}</select>
              </Field>
            </div>
          </section>

          <section className="space-y-3">
            <SectionTitle>Notes</SectionTitle>
            <Field label="Onboarding Notes">
              <textarea className={textareaClass} value={draft.notes} onChange={(event) => updateDraft('notes', event.target.value)} />
            </Field>
          </section>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeTeacherEditor} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveTeacher} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">{editingTeacherId ? 'Update Teacher' : 'Add Teacher'}</button>
        </div>
      </Modal>

      <Modal isOpen={deleteAllOpen} onClose={() => { if (!deletingAll) setDeleteAllOpen(false) }} title="Delete All Faculty" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-300">
            This will <span className="font-bold text-red-300">permanently delete all {teachers.length} faculty records</span> for
            this school, including their login credentials. This action cannot be undone -- the only way to bring the data back
            is to re-upload it (manually or via Import from Excel / CSV).
          </p>
          <p className="text-sm font-semibold text-slate-200">Are you sure you want to continue?</p>
          {deletingAll && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
              <RefreshCw size={14} className="animate-spin" />
              Deleting {deleteAllProgress.done} of {deleteAllProgress.total} faculty records, please wait...
            </div>
          )}
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setDeleteAllOpen(false)} disabled={deletingAll} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={confirmDeleteAllTeachers} disabled={deletingAll} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
              {deletingAll && <RefreshCw size={14} className="animate-spin" />}
              {deletingAll ? 'Deleting...' : `Yes, Delete All ${teachers.length} Faculty`}
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deactivationReview)} onClose={() => setDeactivationReview(null)} title="Staff Child Fee Category Review" size="lg">
        {deactivationReview && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
              This teacher has {deactivationReview.affectedStaffChildren.length} student(s) with Staff Child fee category. What would you like to do?
            </div>
            <div className="grid grid-cols-1 gap-3">
              <button type="button" onClick={() => confirmTeacherDeactivation(false)} className="rounded-2xl border border-slate-600 bg-slate-900/60 p-4 text-left text-sm font-semibold text-slate-200 hover:bg-slate-700">
                Keep as Staff Child (concession continues)
              </button>
              <button type="button" onClick={() => confirmTeacherDeactivation(true)} className="rounded-2xl border border-blue-500/40 bg-blue-500/10 p-4 text-left text-sm font-semibold text-blue-100 hover:bg-blue-500/20">
                Convert to General fee category
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={importOpen} onClose={closeImport} title="Import Teacher Records" size="xl">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-6 text-slate-400">Upload .xlsx, .xls, or .csv. Import will not write to Firestore until Confirm & Import is clicked.</p>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              <Upload size={16} />
              Import from Excel / CSV
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleImportFileSelect} />
            </label>
          </div>
          {importFileName && <p className="text-xs font-semibold text-slate-500">Loaded file: {importFileName}</p>}
          {mappingLoading ? (
            <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm text-blue-100">Reading spreadsheet and preparing Gemini column mapping...</div>
          ) : importHeaders.length ? (
            <ColumnMappingPreview
              importType="teachers"
              headers={importHeaders}
              mappings={importMappings}
              mergeGroups={importMergeGroups}
              recordCount={importRows.length}
              mappingSource={importSource}
              fieldCoverage={importValidation.fieldCoverage}
              rowIssues={importValidation.rowIssues}
              onChangeMapping={changeImportMapping}
              onSkipUnmapped={() => showToast('Unmapped columns will be skipped during import.', 'info')}
              onCancel={closeImport}
              onConfirm={confirmImport}
              importing={importing}
              importProgress={importProgress}
              importSummary={importSummary}
            />
          ) : (
            <EmptyState icon={Upload} title="No spreadsheet selected" subtitle="Choose a teacher Excel or CSV file to preview column mapping." />
          )}
        </div>
      </Modal>
    </div>
  )
}
