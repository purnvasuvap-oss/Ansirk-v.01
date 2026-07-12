import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  ChevronDown,
  Check,
  Edit,
  Eye,
  FileText,
  ImagePlus,
  Lock,
  MoreVertical,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react'
import ColumnMappingPreview from '../../components/import/ColumnMappingPreview'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { addAchievement, getAchievements, subscribeToAchievements } from '../../data/achievementsStore'
import {
  buildFeeEntry,
  feeCategoryOptions,
  getColumnMapping,
  importRecords,
  rowObjectsToHeaderRows,
  validateImportRows,
} from '../../data/bulkImportService'
import {
  loadRowsFromGoogleSheet,
  loadRowsFromSpreadsheetFile,
} from '../../data/spreadsheetImportService'
import { getExamMarks, subscribeToExamMarks } from '../../data/resultsStore'
import {
  deleteAllStudents,
  fetchStudents,
  fetchTeachers,
  fetchTransportRoutes,
  getSchoolSettings,
  saveStudentRecord,
  defaultSchoolSettings,
} from '../../data/schoolManagementRepository'
import { getActiveGradesForSchool, getSectionsForClass } from '../../utils/sectionHelper'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const grades = ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const fallbackSections = []
const addNewClassValue = '__ADD_NEW_CLASS__'
const addNewSectionValue = '__ADD_NEW_SECTION__'
const subjects = ['Mathematics', 'Science', 'Social Studies', 'English', 'Telugu', 'Hindi', 'Sanskrit', 'Computer Science', 'Moral Science', 'Art', 'Physical Education', 'Other']
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
const casteCategories = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority', 'Other']
const resultTypes = ['Slip Test', 'Surprise Test', 'Dictation', 'Unit Test', 'Half Yearly', 'Final Exam', 'Other']
const achievementCategories = ['Academic', 'Sports', 'Arts', 'Cultural', 'Other']
const feeCategoryChoices = feeCategoryOptions

const initialStudents = []

const emptyStudent = {
  rollNumber: '2526011',
  name: '',
  casteCategory: 'General',
  grade: '1',
  section: 'A',
  dateOfBirth: '',
  gender: 'Male',
  bloodGroup: 'O+',
  address: '',
  admissionDate: '2026-06-11',
  healthRecord: '',
  status: 'Active',
  fatherName: '',
  fatherOccupation: '',
  fatherContact: '',
  fatherEmail: '',
  motherName: '',
  motherOccupation: '',
  motherContact: '',
  motherEmail: '',
  guardianName: '',
  guardianRelation: '',
  guardianContact: '',
  guardianEmail: '',
  feeCategory: 'General',
  feesCategory: 'General',
  staffMemberId: '',
  staffMemberLink: '',
  hostelEnrolled: false,
  canteenSubscribed: false,
  transportRouteId: '',
  transportStopIndex: '',
  busRoute: 'Not using school bus',
  busStop: '',
  busNumber: 'AP 09 AB 1111',
  photoUrl: '',
  tuitionFeeAmount: '',
  hostelFeeAmount: '',
}

function badgeType(value = '') {
  if (['Active', 'Paid', 'A+', 'A'].includes(value)) return 'success'
  if (['Dropout', 'Overdue', 'F'].includes(value)) return 'danger'
  if (['Pending', 'Scholarship', 'Staff Ward', 'Staff Child'].includes(value)) return 'warning'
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

function gradeFromPercent(percent) {
  if (percent >= 90) return 'A+'
  if (percent >= 80) return 'A'
  if (percent >= 70) return 'B'
  if (percent >= 60) return 'C'
  if (percent >= 50) return 'D'
  return 'F'
}

function gradeOrder(grade) {
  const index = grades.indexOf(String(grade))
  return index === -1 ? Number.MAX_SAFE_INTEGER : index
}

const sortOptions = [
  { key: 'rollNumber', label: 'Roll Number' },
  { key: 'name', label: 'Alphabetical (Name)' },
  { key: 'gradeSection', label: 'Grade & Section' },
]

function compareStudentsBy(key, first, second) {
  if (key === 'name') return first.name.localeCompare(second.name)
  if (key === 'gradeSection') {
    return gradeOrder(first.grade) - gradeOrder(second.grade) || first.section.localeCompare(second.section)
  }
  return String(first.rollNumber).localeCompare(String(second.rollNumber), undefined, { numeric: true })
}

function sortGrades(values = []) {
  return Array.from(new Set(values.filter(Boolean))).sort((left, right) => (
    gradeOrder(left) - gradeOrder(right)
    || String(left).localeCompare(String(right), undefined, { numeric: true })
  ))
}

function sortSections(values = []) {
  return Array.from(new Set(values.filter(Boolean))).sort((left, right) => (
    String(left).localeCompare(String(right), undefined, { numeric: true })
  ))
}

function routeDisplayName(route = {}) {
  return route.routeName || route.route || route.name || route.bus || route.id || 'Route'
}

function routeStopsForRoute(route = {}) {
  const rawStops = route.stops || route.pickupCheckpoints || route.dropCheckpoints || []
  if (Array.isArray(rawStops)) {
    return rawStops
      .map((stop, index) => {
        if (typeof stop === 'string') {
          return { id: String(index), label: stop, distance: '', fee: stop.fee || '' }
        }
        return {
          id: String(stop.id ?? index),
          label: stop.label || stop.name || `Stop ${index + 1}`,
          distance: stop.distance || stop.km || '',
          fee: stop.fee || stop.amount || '',
        }
      })
      .filter((stop) => stop.label)
  }

  if (typeof rawStops === 'object' && rawStops) {
    return Object.entries(rawStops).map(([id, stop], index) => ({
      id: String(id ?? index),
      label: stop?.label || stop?.name || `Stop ${index + 1}`,
      distance: stop?.distance || '',
      fee: stop?.fee || '',
    }))
  }

  return []
}

function normalizeExamRecord(result, student) {
  if (result.subjects) {
    const totalMaxMarks = result.subjects.reduce((sum, subject) => sum + Number(subject.maxMarks || 0), 0)
    const totalMarksObtained = result.subjects.reduce((sum, subject) => sum + Number(subject.marksObtained || 0), 0)
    const percentage = totalMaxMarks ? Number(((totalMarksObtained / totalMaxMarks) * 100).toFixed(1)) : 0
    return {
      ...result,
      totalMaxMarks,
      totalMarksObtained,
      percentage,
      overallGrade: result.overallGrade || gradeFromPercent(percentage),
      locked: result.locked ?? true,
    }
  }

  const maxMarks = Number(result.maxMarks || 0)
  const marksObtained = Number(result.marks || 0)
  const percentage = maxMarks ? Number(((marksObtained / maxMarks) * 100).toFixed(1)) : 0

  return {
    id: result.id,
    examName: result.testName || result.examName || 'Uploaded Result',
    examType: result.testType || result.examType || 'Unit Test',
    className: student.grade,
    section: student.section,
    examDate: result.date || result.examDate || '2026-06-11',
    uploadedBy: result.uploadedBy || 'Management Desk',
    uploadDate: result.uploadDate || '2026-06-11',
    notes: result.notes || '',
    subjects: [
      {
        subject: result.subject || 'General',
        maxMarks,
        marksObtained,
        grade: result.grade || gradeFromPercent(percentage),
        remarks: result.notes || '',
      },
    ],
    totalMaxMarks: maxMarks,
    totalMarksObtained: marksObtained,
    percentage,
    overallGrade: result.grade || gradeFromPercent(percentage),
    locked: true,
  }
}

function normalizeFeeRecord(fee) {
  if (fee.totalAmount !== undefined) {
    const payments = fee.payments || []
    const totalPaid = payments.length
      ? payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
      : Number(fee.totalPaid || 0)
    const totalPending = Math.max(Number(fee.totalAmount || 0) - totalPaid, 0)
    return {
      ...fee,
      payments,
      totalPaid,
      totalPending,
      status: totalPending === 0 ? 'Paid' : totalPaid > 0 ? 'Partial' : fee.status || 'Pending',
    }
  }

  const totalAmount = Number(fee.amount || 0)
  const totalPaid = Number(fee.paid || 0)
  const totalPending = Math.max(totalAmount - totalPaid, 0)

  return {
    id: fee.id,
    type: fee.type,
    totalAmount,
    dueDate: fee.dueDate,
    academicYear: '2025-2026',
    payments: totalPaid
      ? [{
          id: `${fee.id}-PAY1`,
          amount: totalPaid,
          paidDate: fee.lastPayment && fee.lastPayment !== '-' ? fee.lastPayment : '2026-06-11',
          paidTime: '10:00 AM',
          method: 'Cash',
          reference: 'Legacy entry',
          receivedBy: 'Accounts Desk',
          notes: 'Migrated from earlier fee summary.',
        }]
      : [],
    totalPaid,
    totalPending,
    status: fee.status || (totalPending === 0 ? 'Paid' : 'Pending'),
  }
}

function studentFeeTotals(student) {
  const fees = student.fees || []
  return fees.reduce((summary, fee) => ({
    totalAmount: summary.totalAmount + Number(fee.totalAmount || 0),
    totalPaid: summary.totalPaid + Number(fee.totalPaid || 0),
    totalPending: summary.totalPending + Number(fee.totalPending || 0),
    hasFees: true,
  }), { totalAmount: 0, totalPaid: 0, totalPending: 0, hasFees: fees.length > 0 })
}

function normalizeStudent(student) {
  return {
    ...student,
    casteCategory: student.casteCategory || 'General',
    feeCategory: student.feeCategory || student.feesCategory || 'General',
    feesCategory: student.feesCategory || student.feeCategory || 'General',
    hostelEnrolled: csvBoolean(student.hostelEnrolled, false),
    canteenSubscribed: csvBoolean(student.canteenSubscribed, false),
    staffMemberId: student.staffMemberId || '',
    staffMemberLink: student.staffMemberLink || student.staffMemberId || '',
    transportRouteId: student.transportRouteId || '',
    transportStopIndex: student.transportStopIndex || '',
    results: (student.results || []).map((result) => normalizeExamRecord(result, student)),
    fees: (student.fees || []).map(normalizeFeeRecord),
  }
}

function csvBoolean(value, fallback = false) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (!normalized) return fallback
  return ['yes', 'y', 'true', '1', 'on'].includes(normalized)
}

function calculateExamTotals(subjectRows) {
  const normalizedSubjects = subjectRows
    .filter((subject) => subject.subject && subject.maxMarks !== '' && subject.marksObtained !== '')
    .map((subject) => {
      const maxMarks = Number(subject.maxMarks || 0)
      const marksObtained = Number(subject.marksObtained || 0)
      const percent = maxMarks ? (marksObtained / maxMarks) * 100 : 0
      return {
        subject: subject.subject,
        maxMarks,
        marksObtained,
        grade: subject.grade || gradeFromPercent(percent),
        remarks: subject.remarks || '',
      }
    })
  const totalMaxMarks = normalizedSubjects.reduce((sum, subject) => sum + subject.maxMarks, 0)
  const totalMarksObtained = normalizedSubjects.reduce((sum, subject) => sum + subject.marksObtained, 0)
  const percentage = totalMaxMarks ? Number(((totalMarksObtained / totalMaxMarks) * 100).toFixed(1)) : 0

  return {
    subjects: normalizedSubjects,
    totalMaxMarks,
    totalMarksObtained,
    percentage,
    overallGrade: gradeFromPercent(percentage),
  }
}

function nextGrade(grade) {
  const index = grades.indexOf(grade)
  if (index === -1) return grade
  return grades[index + 1] || 'Passout'
}

function lifecycleStamp() {
  const now = new Date()
  return {
    date: now.toLocaleDateString('en-CA'),
    timestamp: now.toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }),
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

function InfoCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-6 text-slate-100">{value || '-'}</p>
    </div>
  )
}

function initialsFor(name = 'S') {
  return name.trim().slice(0, 1).toUpperCase() || 'S'
}

function AvatarPreview({ name, photoUrl, size = 'h-10 w-10', textSize = 'text-sm' }) {
  return (
    <div className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-500 ${textSize} font-bold text-white`}>
      {photoUrl ? (
        <img src={photoUrl} alt={`${name || 'Student'} profile`} className="h-full w-full object-cover" />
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
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <AvatarPreview name={name} photoUrl={value} size="h-20 w-20" textSize="text-xl" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-sm font-bold text-slate-100">Student ID-card Photo</p>
            <p className="mt-1 text-xs text-slate-500">Frontend preview only. Later this can save to Firebase Storage and sync to student/parent/teacher dashboards.</p>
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

function ResultCard({ result }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold text-slate-100">{result.examName}</p>
            <Badge label={result.examType} type="neutral" />
            <Badge label={`Locked ${result.overallGrade}`} type={badgeType(result.overallGrade)} />
          </div>
          <p className="mt-2 text-sm text-slate-400">
            {result.examDate} | Class {result.className || result.class}{result.section ? `-${result.section}` : ''} | {result.totalMarksObtained}/{result.totalMaxMarks} | {result.percentage}%
          </p>
          <p className="mt-1 text-xs text-slate-500">Uploaded by {result.uploadedBy} on {result.uploadDate}</p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700"
        >
          Subjects
          <ChevronDown size={16} className={`transition ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {expanded && (
        <div className="mt-4">
          <DataTable columns={['Subject', 'Max Marks', 'Marks Obtained', 'Grade', 'Remarks']} minWidth="720px">
            {result.subjects.map((subject) => (
              <tr key={`${result.id}-${subject.subject}`} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{subject.subject}</td>
                <td className="py-3 pr-4 text-slate-300">{subject.maxMarks}</td>
                <td className="py-3 pr-4 text-slate-300">{subject.marksObtained}</td>
                <td className="py-3 pr-4"><Badge label={subject.grade} type={badgeType(subject.grade)} /></td>
                <td className="py-3 pr-4 text-slate-400">{subject.remarks || '-'}</td>
              </tr>
            ))}
          </DataTable>
        </div>
      )}
    </div>
  )
}

export default function Students() {
  const { session, school, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''
  const [students, setStudents] = useState(() => initialStudents.map(normalizeStudent))
  const [globalAchievements, setGlobalAchievements] = useState(() => getAchievements())
  const [sharedExamMarks, setSharedExamMarks] = useState(() => getExamMarks())
  const [schoolGrades, setSchoolGrades] = useState([])
  const [schoolSettings, setSchoolSettings] = useState(defaultSchoolSettings)
  const [teachers, setTeachers] = useState([])
  const [transportRoutes, setTransportRoutes] = useState([])
  const [filterSections, setFilterSections] = useState([])
  const [draftSections, setDraftSections] = useState([])
  const [search, setSearch] = useState('')
  const [gradeFilter, setGradeFilter] = useState('All')
  const [sectionFilter, setSectionFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [genderFilter, setGenderFilter] = useState('All')
  const [feeFilter, setFeeFilter] = useState('All')
  const [sortPrimary, setSortPrimary] = useState('rollNumber')
  const [sortSecondary, setSortSecondary] = useState('none')
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [activeTab, setActiveTab] = useState('Personal Info')
  const [showCredentials, setShowCredentials] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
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
  const [sheetLink, setSheetLink] = useState('')
  const [deleteAllOpen, setDeleteAllOpen] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)
  const [deleteAllProgress, setDeleteAllProgress] = useState({ done: 0, total: 0 })
  const [promotionOpen, setPromotionOpen] = useState(false)
  const [promotionStep, setPromotionStep] = useState(1)
  const [promotedYear, setPromotedYear] = useState('')
  const [exceptions, setExceptions] = useState([])
  const [exceptionSearch, setExceptionSearch] = useState('')
  const [moreRowId, setMoreRowId] = useState(null)
  const [editingStudentId, setEditingStudentId] = useState(null)
  const [gradeSelectionMode, setGradeSelectionMode] = useState('existing')
  const [sectionSelectionMode, setSectionSelectionMode] = useState('existing')
  const [customGradeValue, setCustomGradeValue] = useState('')
  const [customSectionValue, setCustomSectionValue] = useState('')
  const [studentDraft, setStudentDraft] = useState(emptyStudent)
  const [staffSearch, setStaffSearch] = useState('')
  const [savingStudent, setSavingStudent] = useState(false)
  const [examDraft, setExamDraft] = useState({
    examName: '',
    examType: 'Unit Test',
    examDate: '2026-06-11',
    subjectRows: [{ subject: 'Mathematics', maxMarks: 50, marksObtained: '', remarks: '' }],
  })
  const [achievementDraft, setAchievementDraft] = useState({ title: '', category: 'Academic', date: '2026-06-11', description: '' })
  const [paymentFeeId, setPaymentFeeId] = useState(null)
  const [paymentDraft, setPaymentDraft] = useState({ amount: '', method: 'Cash', reference: '', notes: '' })
  const [editFeeId, setEditFeeId] = useState(null)
  const [editFeeAmountDraft, setEditFeeAmountDraft] = useState('')
  const [selectedPaymentsByFee, setSelectedPaymentsByFee] = useState({})
  const [receiptData, setReceiptData] = useState(null)

  useEffect(() => subscribeToAchievements((records) => setGlobalAchievements([...records])), [])
  useEffect(() => subscribeToExamMarks((records) => setSharedExamMarks([...records])), [])
  useEffect(() => () => {
    if (autoCloseImportTimeoutRef.current) window.clearTimeout(autoCloseImportTimeoutRef.current)
  }, [])
  useEffect(() => {
    let active = true

    const loadSchoolData = async () => {
      if (!schoolId) {
        setTeachers([])
        setTransportRoutes([])
        setSchoolSettings(defaultSchoolSettings)
        return
      }

      try {
        const [settings, teacherRecords, routeRecords] = await Promise.all([
          getSchoolSettings(schoolId),
          fetchTeachers(schoolId),
          fetchTransportRoutes(schoolId),
        ])
        if (!active) return
        setSchoolSettings(settings || defaultSchoolSettings)
        setTeachers(teacherRecords || [])
        setTransportRoutes(routeRecords || [])
      } catch {
        if (active) {
          setSchoolSettings(defaultSchoolSettings)
          setTeachers([])
          setTransportRoutes([])
        }
      }
    }

    loadSchoolData()
    return () => {
      active = false
    }
  }, [schoolId])

  useEffect(() => {
    let active = true

    const loadStudents = async () => {
      if (!schoolId) return
      try {
        const records = await fetchStudents(schoolId)
        if (active) {
          setStudents((Array.isArray(records) ? records : []).map(normalizeStudent))
        }
      } catch {
        if (active) {
          // keep local state if Firestore fetch fails
        }
      }
    }

    loadStudents()
    return () => {
      active = false
    }
  }, [schoolId])

  useEffect(() => {
    let active = true

    const loadGrades = async () => {
      if (!schoolId) {
        setSchoolGrades([])
        return
      }

      try {
        const activeGrades = await getActiveGradesForSchool(schoolId)
        if (active) {
          setSchoolGrades(activeGrades)
        }
      } catch {
        if (active) {
          setSchoolGrades([])
        }
      }
    }

    loadGrades()
    return () => {
      active = false
    }
  }, [schoolId])

  useEffect(() => {
    let active = true

    const loadSections = async () => {
      if (!schoolId) {
        setFilterSections([])
        return
      }

      try {
        if (gradeFilter === 'All') {
          if (!schoolGrades.length) {
            if (active) {
              setFilterSections([])
            }
          } else {
            const responses = await Promise.all(schoolGrades.map((grade) => getSectionsForClass(schoolId, grade)))
            const merged = sortSections(responses.flat())
            if (active) {
              setFilterSections(merged)
            }
          }
        } else {
          const response = await getSectionsForClass(schoolId, gradeFilter)
          if (active) {
            setFilterSections(response)
          }
        }
      } catch {
        if (active) {
          setFilterSections([])
        }
      }
    }

    loadSections()
    return () => {
      active = false
    }
  }, [gradeFilter, schoolId, schoolGrades])

  const activeDraftGrade = gradeSelectionMode === 'custom' ? customGradeValue.trim() : studentDraft.grade
  useEffect(() => {
    let active = true

    const loadDraftSections = async () => {
      if (!schoolId || !activeDraftGrade) {
        setDraftSections([])
        return
      }

      try {
        const response = await getSectionsForClass(schoolId, activeDraftGrade)
        if (active) {
          setDraftSections(response)
        }
      } catch {
        if (active) {
          setDraftSections([])
        }
      }
    }

    loadDraftSections()
    return () => {
      active = false
    }
  }, [activeDraftGrade, schoolId])

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesSearch = !query || `${student.name} ${student.rollNumber} ${student.father?.name || ''} ${student.mother?.name || ''} ${student.father?.contact || ''}`.toLowerCase().includes(query)
      const matchesGrade = gradeFilter === 'All' || student.grade === gradeFilter
      const matchesSection = sectionFilter === 'All' || student.section === sectionFilter
      const matchesStatus = statusFilter === 'All' || student.status === statusFilter
      const matchesGender = genderFilter === 'All' || student.gender === genderFilter
      const matchesFee = feeFilter === 'All' || (student.feeCategory || student.feesCategory || 'General') === feeFilter
      return matchesSearch && matchesGrade && matchesSection && matchesStatus && matchesGender && matchesFee
    }).sort((first, second) => (
      compareStudentsBy(sortPrimary, first, second)
      || (sortSecondary !== 'none' && sortSecondary !== sortPrimary ? compareStudentsBy(sortSecondary, first, second) : 0)
      || compareStudentsBy('rollNumber', first, second)
    ))
  }, [feeFilter, genderFilter, gradeFilter, search, sectionFilter, sortPrimary, sortSecondary, statusFilter, students])

  const selectedAchievements = useMemo(
    () => (selectedStudent ? globalAchievements.filter((achievement) => achievement.studentId === selectedStudent.id) : []),
    [globalAchievements, selectedStudent],
  )
  const selectedImportedResults = useMemo(
    () => (selectedStudent ? sharedExamMarks.filter((record) => record.studentId === selectedStudent.id) : []),
    [selectedStudent, sharedExamMarks],
  )
  const selectedProfileResults = selectedStudent ? [...selectedStudent.results, ...selectedImportedResults] : []

  const activeStudents = students.filter((student) => student.status === 'Active')
  const gradeSummary = grades.map((grade) => {
    const count = activeStudents.filter((student) => student.grade === grade).length
    return { grade, count, promotedTo: nextGrade(grade) }
  }).filter((row) => row.count)
  const searchedExceptions = activeStudents.filter((student) => `${student.name} ${student.grade}${student.section}`.toLowerCase().includes(exceptionSearch.trim().toLowerCase()))
  const promotedCount = activeStudents.filter((student) => !exceptions.includes(student.id) && student.grade !== '10').length
  const passoutCount = activeStudents.filter((student) => !exceptions.includes(student.id) && student.grade === '10').length
  const availableGrades = schoolGrades
  const availableFilterSections = filterSections
  const availableDraftSections = draftSections

  useEffect(() => {
    if (sectionFilter !== 'All' && !availableFilterSections.includes(sectionFilter)) {
      setSectionFilter('All')
    }
  }, [availableFilterSections, sectionFilter])

  useEffect(() => {
    if (!addOpen || !editingStudentId) return
    if (gradeSelectionMode === 'custom' && customGradeValue && availableGrades.includes(customGradeValue)) {
      setGradeSelectionMode('existing')
      setStudentDraft((current) => ({ ...current, grade: customGradeValue }))
      setCustomGradeValue('')
    }
  }, [addOpen, availableGrades, customGradeValue, editingStudentId, gradeSelectionMode])

  useEffect(() => {
    if (!addOpen || !editingStudentId) return
    if (sectionSelectionMode === 'custom' && customSectionValue && availableDraftSections.includes(customSectionValue)) {
      setSectionSelectionMode('existing')
      setStudentDraft((current) => ({ ...current, section: customSectionValue }))
      setCustomSectionValue('')
    }
  }, [addOpen, availableDraftSections, customSectionValue, editingStudentId, sectionSelectionMode])

  useEffect(() => {
    if (!addOpen || editingStudentId) return
    if (gradeSelectionMode === 'existing' && availableGrades.length && !availableGrades.includes(studentDraft.grade)) {
      setStudentDraft((current) => ({ ...current, grade: availableGrades[0], section: availableDraftSections[0] || '' }))
    }
  }, [addOpen, availableDraftSections, availableGrades, editingStudentId, gradeSelectionMode, studentDraft.grade])

  useEffect(() => {
    if (!addOpen || editingStudentId) return
    if (sectionSelectionMode === 'existing' && availableDraftSections.length && !availableDraftSections.includes(studentDraft.section)) {
      setStudentDraft((current) => ({ ...current, section: availableDraftSections[0] }))
    }
  }, [addOpen, availableDraftSections, editingStudentId, sectionSelectionMode, studentDraft.section])

  // Fee defaults are only fetched once at page mount. If they were changed on the Fees
  // page in the same session, this page wouldn't otherwise see the update without a full
  // reload -- called (fire-and-forget) whenever Add Student / Bulk Import is opened so the
  // auto-fill and import preview use the latest saved defaults, not what loaded at mount.
  const refreshSchoolSettings = () => {
    if (!schoolId) return
    getSchoolSettings(schoolId).then(setSchoolSettings).catch(() => {})
  }

  const openStudentEditor = (student = null) => {
    if (!student) {
      setEditingStudentId(null)
      setGradeSelectionMode('existing')
      setSectionSelectionMode('existing')
      setCustomGradeValue('')
      setCustomSectionValue('')
      setStaffSearch('')
      const initialGrade = availableGrades[0] || ''
      setStudentDraft({
        ...emptyStudent,
        grade: initialGrade,
        section: '',
        feeCategory: 'General',
        feesCategory: 'General',
        hostelEnrolled: false,
        canteenSubscribed: false,
        busRoute: 'Not using school bus',
        busStop: '',
        transportRouteId: '',
        transportStopIndex: '',
        tuitionFeeAmount: schoolSettings.gradeFeeDefaults?.[initialGrade] || '',
        hostelFeeAmount: schoolSettings.hostelFeeDefault || '',
      })
      setAddOpen(true)
      return
    }

    setEditingStudentId(student.id)
    setGradeSelectionMode(schoolGrades.includes(student.grade) || grades.includes(student.grade) ? 'existing' : 'custom')
    setSectionSelectionMode(availableDraftSections.includes(student.section) ? 'existing' : 'custom')
    setCustomGradeValue(schoolGrades.includes(student.grade) || grades.includes(student.grade) ? '' : student.grade)
    setCustomSectionValue(availableDraftSections.includes(student.section) ? '' : student.section)
    setStaffSearch('')
    setStudentDraft({
      ...emptyStudent,
      ...student,
      fatherName: student.father?.name || '',
      fatherOccupation: student.father?.occupation || '',
      fatherContact: student.father?.contact || '',
      fatherEmail: student.father?.email || '',
      motherName: student.mother?.name || '',
      motherOccupation: student.mother?.occupation || '',
      motherContact: student.mother?.contact || '',
      motherEmail: student.mother?.email || '',
      guardianName: student.guardian?.name || '',
      guardianRelation: student.guardian?.relation || '',
      guardianContact: student.guardian?.contact || '',
      guardianEmail: student.guardian?.email || '',
      grade: student.grade,
      section: student.section,
      feeCategory: student.feeCategory || student.feesCategory || 'General',
      feesCategory: student.feesCategory || student.feeCategory || 'General',
      staffMemberId: student.staffMemberId || '',
      staffMemberLink: student.staffMemberLink || student.staffMemberId || '',
      hostelEnrolled: Boolean(student.hostelEnrolled),
      canteenSubscribed: Boolean(student.canteenSubscribed),
      busRoute: student.busRoute || 'Not using school bus',
      busStop: student.busStop || '',
      transportRouteId: student.transportRouteId || '',
      transportStopIndex: student.transportStopIndex || '',
    })
    setAddOpen(true)
  }

  const closeStudentEditor = (nextDraft = { ...emptyStudent }) => {
    setAddOpen(false)
    setEditingStudentId(null)
    setGradeSelectionMode('existing')
    setSectionSelectionMode('existing')
    setCustomGradeValue('')
    setCustomSectionValue('')
    setStaffSearch('')
    setStudentDraft(nextDraft)
  }

  const updateDraft = (key, value) => {
    setStudentDraft((current) => {
      const next = { ...current, [key]: value }
      if (key === 'rollNumber') {
        next.studentLoginId = value
        next.studentPassword = value
        next.parentLoginId = `P${value}`
        next.parentPassword = `P${value}`
      }
      if (key === 'feeCategory') {
        next.feesCategory = value
        if (value !== 'Staff Child') {
          next.staffMemberId = ''
          next.staffMemberLink = ''
        }
      }
      if (key === 'feesCategory') {
        next.feeCategory = value
        if (value !== 'Staff Child') {
          next.staffMemberId = ''
          next.staffMemberLink = ''
        }
      }
      if (key === 'staffMemberId' || key === 'staffMemberLink') {
        next.staffMemberId = value
        next.staffMemberLink = value
      }
      if (key === 'busRoute') {
        next.busRoute = value
        next.transportRouteId = value && value !== 'Not using school bus' ? value : ''
        next.busStop = ''
        next.transportStopIndex = ''
      }
      if (key === 'transportRouteId') {
        next.transportRouteId = value
        const matchedRoute = transportRoutes.find((route) => route.id === value)
        next.busRoute = matchedRoute ? routeDisplayName(matchedRoute) : (value || 'Not using school bus')
        next.busStop = ''
        next.transportStopIndex = ''
      }
      if (key === 'busStop') {
        next.busStop = value
      }
      if (key === 'transportStopIndex') {
        next.transportStopIndex = value
      }
      if (key === 'hostelEnrolled' && value) {
        next.canteenSubscribed = false
      }
      if (key === 'grade' && !editingStudentId) {
        next.tuitionFeeAmount = schoolSettings.gradeFeeDefaults?.[value] || ''
      }
      if (key === 'hostelEnrolled' && value && !next.hostelFeeAmount) {
        next.hostelFeeAmount = schoolSettings.hostelFeeDefault || ''
      }
      return next
    })
  }

  const saveStudent = async () => {
    const resolvedGrade = (gradeSelectionMode === 'custom' ? customGradeValue : studentDraft.grade).trim()
    const resolvedSection = (sectionSelectionMode === 'custom' ? customSectionValue : studentDraft.section).trim().toUpperCase()
    const resolvedFeeCategory = studentDraft.feeCategory || studentDraft.feesCategory || 'General'
    const resolvedStaffMember = String(studentDraft.staffMemberLink || studentDraft.staffMemberId || '').trim()

    if (!studentDraft.name.trim() || !studentDraft.dateOfBirth || !studentDraft.fatherContact.trim()) {
      showToast('Student name, date of birth, and at least father contact are required.', 'warning')
      return
    }

    if (!resolvedGrade) {
      showToast('Choose or add a class before saving the student.', 'warning')
      return
    }

    if (!resolvedSection) {
      showToast('Choose or add a section before saving the student.', 'warning')
      return
    }

    if (resolvedFeeCategory === 'Staff Child' && !resolvedStaffMember) {
      showToast('Select the staff member linked to this Staff Child student.', 'warning')
      return
    }

    const existingStudent = editingStudentId ? students.find((student) => student.id === editingStudentId) : null
    if (existingStudent && existingStudent.section !== resolvedSection) {
      const proceed = window.confirm(`Changing the section from ${existingStudent.section} to ${resolvedSection} will keep all existing records. Continue?`)
      if (!proceed) return
    }

    let fees = existingStudent?.fees || []
    if (!editingStudentId) {
      const tuitionAmount = Number(studentDraft.tuitionFeeAmount || 0)
      if (tuitionAmount > 0) {
        fees = [...fees, buildFeeEntry({ type: 'Annual Tuition Fee', amount: tuitionAmount, academicYear: schoolSettings.academicYear, idSuffix: 'tuition' })]
      }
    }
    const hostelJustEnabled = Boolean(studentDraft.hostelEnrolled) && !existingStudent?.hostelEnrolled
    if (hostelJustEnabled) {
      const hostelAmount = Number(studentDraft.hostelFeeAmount || 0)
      const alreadyHasHostelFee = fees.some((fee) => fee.type === 'Hostel Fee' && fee.academicYear === schoolSettings.academicYear)
      if (hostelAmount > 0 && !alreadyHasHostelFee) {
        fees = [...fees, buildFeeEntry({ type: 'Hostel Fee', amount: hostelAmount, academicYear: schoolSettings.academicYear, idSuffix: 'hostel' })]
      }
    }

    const baseStudent = {
      id: existingStudent?.id || `STU${String(students.length + 1).padStart(3, '0')}`,
      rollNumber: String(studentDraft.rollNumber || '').trim(),
      name: String(studentDraft.name || '').trim(),
      casteCategory: String(studentDraft.casteCategory || 'General').trim(),
      grade: resolvedGrade,
      section: resolvedSection,
      dateOfBirth: studentDraft.dateOfBirth,
      gender: studentDraft.gender,
      bloodGroup: studentDraft.bloodGroup,
      address: studentDraft.address,
      photoUrl: studentDraft.photoUrl,
      admissionDate: studentDraft.admissionDate,
      healthRecord: studentDraft.healthRecord,
      status: studentDraft.status,
      feeCategory: resolvedFeeCategory,
      feesCategory: resolvedFeeCategory,
      staffMemberId: resolvedStaffMember,
      staffMemberLink: resolvedStaffMember,
      hostelEnrolled: Boolean(studentDraft.hostelEnrolled),
      canteenSubscribed: Boolean(studentDraft.canteenSubscribed),
      transportRouteId: studentDraft.transportRouteId || '',
      transportStopIndex: studentDraft.transportStopIndex || '',
      busRoute: studentDraft.busRoute,
      busStop: studentDraft.busStop,
      busNumber: studentDraft.busNumber,
      fatherName: studentDraft.fatherName,
      fatherOccupation: studentDraft.fatherOccupation,
      fatherContact: studentDraft.fatherContact,
      fatherEmail: studentDraft.fatherEmail,
      motherName: studentDraft.motherName,
      motherOccupation: studentDraft.motherOccupation,
      motherContact: studentDraft.motherContact,
      motherEmail: studentDraft.motherEmail,
      guardianName: studentDraft.guardianName,
      guardianRelation: studentDraft.guardianRelation,
      guardianContact: studentDraft.guardianContact,
      guardianEmail: studentDraft.guardianEmail,
      studentLoginId: String(studentDraft.rollNumber || '').trim(),
      studentPassword: String(studentDraft.rollNumber || '').trim(),
      parentLoginId: `P${String(studentDraft.rollNumber || '').trim()}`,
      parentPassword: `P${String(studentDraft.rollNumber || '').trim()}`,
      father: { name: studentDraft.fatherName, occupation: studentDraft.fatherOccupation, contact: studentDraft.fatherContact, email: studentDraft.fatherEmail },
      mother: { name: studentDraft.motherName, occupation: studentDraft.motherOccupation, contact: studentDraft.motherContact, email: studentDraft.motherEmail },
      guardian: studentDraft.guardianName ? { name: studentDraft.guardianName, relation: studentDraft.guardianRelation, contact: studentDraft.guardianContact, email: studentDraft.guardianEmail } : null,
      previousGrade: existingStudent?.previousGrade || '',
      promotedOn: existingStudent?.promotedOn || '',
      promotedAt: existingStudent?.promotedAt || '',
      dropoutDate: existingStudent?.dropoutDate || '',
      dropoutAt: existingStudent?.dropoutAt || '',
      dropoutReason: existingStudent?.dropoutReason || '',
      rejoinDate: existingStudent?.rejoinDate || '',
      rejoinAt: existingStudent?.rejoinAt || '',
      passoutDate: existingStudent?.passoutDate || '',
      passoutAt: existingStudent?.passoutAt || '',
      passoutYear: existingStudent?.passoutYear || '',
      results: existingStudent?.results || [],
      achievements: existingStudent?.achievements || [],
      fees,
    }

    setSavingStudent(true)
    try {
      if (schoolId) {
        await saveStudentRecord(schoolId, baseStudent)
      }

      if (editingStudentId) {
        setStudents((current) => current.map((student) => (student.id === editingStudentId ? { ...student, ...baseStudent, results: student.results || [], achievements: student.achievements || [], fees: student.fees || [] } : student)))
        setSelectedStudent((current) => (current?.id === editingStudentId ? { ...current, ...baseStudent, results: current.results || [], achievements: current.achievements || [], fees: current.fees || [] } : current))
        showToast('Student updated and previous records preserved.', 'success')
        closeStudentEditor()
      } else {
        setStudents((current) => [...current, baseStudent])
        closeStudentEditor({ ...emptyStudent, rollNumber: String(Number(studentDraft.rollNumber) + 1) })
        showToast('Student added and credentials generated', 'success')
      }
    } catch (error) {
      showToast(error.message || 'Unable to save student.', 'error')
    } finally {
      setSavingStudent(false)
    }

    if (resolvedGrade && !schoolGrades.includes(resolvedGrade)) {
      setSchoolGrades((current) => sortGrades([...current, resolvedGrade]))
    }
    if (resolvedSection) {
      setFilterSections((current) => sortSections([...current, resolvedSection]))
      setDraftSections((current) => sortSections([...current, resolvedSection]))
    }

  }

  const updateStudent = async (id, updater) => {
    const current = students.find((student) => student.id === id)
    if (!current) return
    const nextStudent = updater(current)

    setStudents((currentList) => currentList.map((student) => (student.id === id ? nextStudent : student)))
    setSelectedStudent((currentSelected) => (currentSelected?.id === id ? nextStudent : currentSelected))

    if (schoolId) {
      try {
        await saveStudentRecord(schoolId, nextStudent)
      } catch (error) {
        showToast(error.message || 'Unable to save changes to Firestore.', 'error')
      }
    }
  }

  const resetCredentials = (student) => {
    updateStudent(student.id, (item) => ({
      ...item,
      studentLoginId: item.rollNumber,
      studentPassword: item.rollNumber,
      parentLoginId: `P${item.rollNumber}`,
      parentPassword: `P${item.rollNumber}`,
    }))
    showToast(`Credentials reset for ${student.name}`, 'success')
  }

  const markDropout = (student) => {
    const stamp = lifecycleStamp()
    updateStudent(student.id, (item) => ({ ...item, status: 'Dropout', dropoutDate: stamp.date, dropoutAt: stamp.timestamp, lastLifecycleUpdateAt: stamp.timestamp, dropoutReason: item.dropoutReason || 'Marked by management' }))
    showToast(`${student.name} marked as dropout`, 'warning')
  }

  const markRejoined = (student) => {
    const stamp = lifecycleStamp()
    updateStudent(student.id, (item) => ({ ...item, status: 'Active', rejoinDate: stamp.date, rejoinAt: stamp.timestamp, lastLifecycleUpdateAt: stamp.timestamp }))
    showToast(`${student.name} marked as rejoined`, 'success')
  }

  const updateSubjectRow = (index, key, value) => {
    setExamDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((subject, subjectIndex) => (subjectIndex === index ? { ...subject, [key]: value } : subject)),
    }))
  }

  const addSubjectRow = () => {
    setExamDraft((current) => ({
      ...current,
      subjectRows: [...current.subjectRows, { subject: 'Mathematics', maxMarks: 50, marksObtained: '', remarks: '' }],
    }))
  }

  const removeSubjectRow = (index) => {
    setExamDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.length === 1 ? current.subjectRows : current.subjectRows.filter((_, subjectIndex) => subjectIndex !== index),
    }))
  }

  const uploadExamResult = () => {
    if (!selectedStudent || !examDraft.examName.trim()) {
      showToast('Add exam name before uploading result.', 'warning')
      return
    }

    const totals = calculateExamTotals(examDraft.subjectRows)
    if (!totals.subjects.length) {
      showToast('Add at least one subject with marks before uploading result.', 'warning')
      return
    }

    const record = {
      id: Date.now(),
      examName: examDraft.examName,
      examType: examDraft.examType,
      className: selectedStudent.grade,
      section: selectedStudent.section,
      examDate: examDraft.examDate,
      uploadedBy: 'Lakshmi Devi',
      uploadDate: '2026-06-11',
      locked: true,
      ...totals,
    }
    updateStudent(selectedStudent.id, (student) => ({ ...student, results: [...student.results, record] }))
    setExamDraft({
      examName: '',
      examType: 'Unit Test',
      examDate: '2026-06-11',
      subjectRows: [{ subject: 'Mathematics', maxMarks: 50, marksObtained: '', remarks: '' }],
    })
    showToast('Exam result uploaded and locked', 'success')
  }

  const uploadAchievement = () => {
    if (!selectedStudent || !achievementDraft.title.trim()) {
      showToast('Add achievement title before uploading.', 'warning')
      return
    }

    addAchievement({
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      studentRollNumber: selectedStudent.rollNumber,
      class: selectedStudent.grade,
      section: selectedStudent.section,
      ...achievementDraft,
      uploadedBy: 'Lakshmi Devi',
      uploadDate: '2026-06-11',
      source: 'student_profile',
    })
    setAchievementDraft({ title: '', category: 'Academic', date: '2026-06-11', description: '' })
    showToast('Achievement uploaded, locked, and linked to the student profile', 'success')
  }

  const openPaymentModal = (fee) => {
    setPaymentFeeId(fee.id)
    setPaymentDraft({
      amount: fee.totalPending || '',
      method: 'Cash',
      reference: '',
      notes: '',
    })
  }

  const savePayment = () => {
    if (!selectedStudent || !paymentFeeId) return

    const amount = Number(paymentDraft.amount || 0)
    if (!amount || amount <= 0) {
      showToast('Enter a valid payment amount.', 'warning')
      return
    }

    updateStudent(selectedStudent.id, (student) => ({
      ...student,
      fees: student.fees.map((fee) => {
        if (fee.id !== paymentFeeId) return fee

        const payments = [
          ...fee.payments,
          {
            id: `PAY${Date.now()}`,
            amount,
            // Captured fresh right now, not from a form field -- a payment's recorded
            // time must be the real moment it was entered, not a pre-filled value that
            // could go stale while the form is being filled in.
            ...nowDateTime(),
            method: paymentDraft.method,
            reference: paymentDraft.reference,
            notes: paymentDraft.notes,
            receivedBy: 'Lakshmi Devi',
          },
        ]
        const totalPaid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
        const totalPending = Math.max(Number(fee.totalAmount || 0) - totalPaid, 0)

        return {
          ...fee,
          payments,
          totalPaid,
          totalPending,
          status: totalPending === 0 ? 'Paid' : 'Partial',
        }
      }),
    }))
    setPaymentFeeId(null)
    showToast('Payment added to fee history', 'success')
  }

  const openEditFeeAmount = (fee) => {
    setEditFeeId(fee.id)
    setEditFeeAmountDraft(String(fee.totalAmount ?? ''))
  }

  const saveFeeAmountEdit = () => {
    if (!selectedStudent || !editFeeId) return

    const totalAmount = Number(editFeeAmountDraft || 0)
    if (totalAmount < 0) {
      showToast('Enter a valid fee amount.', 'warning')
      return
    }

    updateStudent(selectedStudent.id, (student) => ({
      ...student,
      fees: student.fees.map((fee) => {
        if (fee.id !== editFeeId) return fee
        const totalPending = Math.max(totalAmount - Number(fee.totalPaid || 0), 0)
        return {
          ...fee,
          totalAmount,
          totalPending,
          status: totalPending === 0 ? 'Paid' : Number(fee.totalPaid || 0) > 0 ? 'Partial' : 'Pending',
        }
      }),
    }))
    setEditFeeId(null)
    showToast('Fee amount updated for this student. Grade Fee Defaults and other students are unaffected.', 'success')
  }

  const togglePaymentSelection = (feeId, paymentId) => {
    setSelectedPaymentsByFee((current) => {
      const selected = current[feeId] || []
      return {
        ...current,
        [feeId]: selected.includes(paymentId) ? selected.filter((id) => id !== paymentId) : [...selected, paymentId],
      }
    })
  }

  const printReceipt = (fee, payments) => {
    setReceiptData({ fee, payments, student: selectedStudent.name, rollNumber: selectedStudent.rollNumber, className: `${selectedStudent.grade}${selectedStudent.section}` })
    window.setTimeout(() => window.print(), 50)
  }

  const completePromotion = () => {
    const stamp = lifecycleStamp()
    setStudents((current) => current.map((student) => {
      if (student.status !== 'Active' || exceptions.includes(student.id)) return student
      if (student.grade === '10') {
        return { ...student, status: 'Passout', passoutDate: stamp.date, passoutAt: stamp.timestamp, lastLifecycleUpdateAt: stamp.timestamp, passoutYear: '2025-2026' }
      }
      return { ...student, previousGrade: student.grade, grade: nextGrade(student.grade), promotedOn: stamp.date, promotedAt: stamp.timestamp, lastLifecycleUpdateAt: stamp.timestamp }
    }))
    setPromotionOpen(false)
    setPromotionStep(1)
    setPromotedYear('2025-2026')
    showToast(`Promotion complete. ${promotedCount} students promoted, ${passoutCount} students passed out.`, 'success')
  }

  const copyCredentials = () => {
    showToast('Credentials copied simulation ready for browser clipboard integration.', 'success')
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
    setSheetLink('')
    resetImportState()
  }

  const runColumnMapping = async (parsed, sourceLabel) => {
    setImportFileName(sourceLabel)
    setImportSummary(null)
    setMappingLoading(true)

    try {
      setImportHeaders(parsed.headers)
      setImportRows(parsed.dataRows)
      const mapping = await getColumnMapping(parsed.headers, parsed.sampleRows, 'students')
      setImportMappings(mapping.mappings || [])
      setImportMergeGroups(mapping.mergeGroups || [])
      setImportSource(mapping.source || 'manual')
      showToast(`Parsed ${parsed.dataRows.length} student rows. Review mapping before importing.`, 'success')
    } catch (error) {
      resetImportState()
      setImportFileName(sourceLabel)
      showToast(error.message || 'Unable to read student spreadsheet.', 'warning')
    } finally {
      setMappingLoading(false)
    }
  }

  const handleImportFileSelect = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const { rows } = await loadRowsFromSpreadsheetFile(file)
      if (!rows.length) {
        resetImportState()
        setImportFileName(file.name)
        showToast('The spreadsheet file did not contain any data rows.', 'warning')
        return
      }
      await runColumnMapping(rowObjectsToHeaderRows(rows), file.name)
    } catch (error) {
      resetImportState()
      setImportFileName(file.name)
      showToast(error.message || 'Unable to read this spreadsheet file.', 'warning')
    } finally {
      event.target.value = ''
    }
  }

  const loadGoogleSheetForImport = async () => {
    try {
      const { rows } = await loadRowsFromGoogleSheet(sheetLink)
      if (!rows.length) {
        resetImportState()
        setImportFileName(sheetLink)
        showToast('The Google Sheet did not contain any data rows.', 'warning')
        return
      }
      await runColumnMapping(rowObjectsToHeaderRows(rows), sheetLink)
    } catch (error) {
      resetImportState()
      setImportFileName(sheetLink)
      showToast(error.message || 'Unable to fetch the Google Sheet. Make it public or export it as CSV / Excel and upload the file.', 'warning')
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

  const importValidation = useMemo(() => validateImportRows({
    dataRows: importRows,
    headers: importHeaders,
    mappings: importMappings,
    mergeGroups: importMergeGroups,
    importType: 'students',
    gradeFeeDefaults: schoolSettings.gradeFeeDefaults,
  }), [importRows, importHeaders, importMappings, importMergeGroups, schoolSettings.gradeFeeDefaults])

  const confirmImport = async () => {
    if (!schoolId) {
      showToast('School ID is required before importing to Firestore.', 'warning')
      return
    }

    setImporting(true)
    setImportSummary(null)
    try {
      // Re-fetch settings right before importing rather than trusting whatever this page
      // loaded at mount time -- if Grade Fee Defaults were changed on the Fees page in the
      // same session without a full reload here, the page-load-time schoolSettings state
      // would otherwise still be used, silently applying stale defaults.
      const latestSettings = await getSchoolSettings(schoolId)
      const result = await importRecords({
        dataRows: importRows,
        headers: importHeaders,
        mappings: importMappings,
        mergeGroups: importMergeGroups,
        importType: 'students',
        schoolId,
        onProgress: setImportProgress,
        gradeFeeDefaults: latestSettings.gradeFeeDefaults,
        hostelFeeDefault: latestSettings.hostelFeeDefault,
      })
      setStudents((current) => {
        const byId = new Map(current.map((student) => [student.rollNumber || student.id, student]))
        result.importedRecords.forEach((student) => byId.set(student.rollNumber, normalizeStudent(student)))
        return Array.from(byId.values())
      })
      setImportSummary(result)
      if (result.success === 0 && result.errors.length > 0) {
        showToast(`Import failed for all ${result.errors.length} row(s) -- download the error report below.`, 'error')
      } else if (result.errors.length > 0) {
        showToast(`${result.success} students imported, ${result.errors.length} row(s) failed -- download the error report below.`, 'warning')
      } else {
        showToast(`${result.success} students imported successfully.`, 'success')
        autoCloseImportTimeoutRef.current = window.setTimeout(() => {
          autoCloseImportTimeoutRef.current = null
          closeImport()
        }, 1400)
      }
    } catch (error) {
      showToast(error.message || 'Unable to import students.', 'error')
    } finally {
      setImporting(false)
      setImportProgress(null)
    }
  }

  const confirmDeleteAllStudents = async () => {
    if (!schoolId || deletingAll) return
    setDeletingAll(true)
    setDeleteAllProgress({ done: 0, total: students.length })
    try {
      await deleteAllStudents(schoolId, (done, total) => setDeleteAllProgress({ done, total }))
      setStudents([])
      showToast('All student records have been deleted.', 'success')
      setDeleteAllOpen(false)
    } catch (error) {
      showToast(error.message || 'Unable to delete all student records.', 'error')
    } finally {
      setDeletingAll(false)
    }
  }

  const selectedPaymentFee = selectedStudent?.fees.find((fee) => fee.id === paymentFeeId)

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Students" subtitle="Manage student records, parent details, credentials, reports, achievements, fees, and promotion" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Students" value={students.length} icon={Users} color="blue" />
        <StatCard title="Active" value={students.filter((student) => student.status === 'Active').length} icon={UserCheck} color="emerald" />
        <StatCard title="Dropout" value={students.filter((student) => student.status === 'Dropout').length} icon={UserX} color="amber" />
        <StatCard title="Non-General Fee Category" value={students.filter((student) => (student.feeCategory || student.feesCategory || 'General') !== 'General').length} icon={FileText} color="violet" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(320px,1fr)_repeat(5,minmax(130px,170px))] xl:items-end">
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
              <SearchBar value={search} onChange={setSearch} placeholder="Search student, roll number, or parent name" />
            </label>
            {[
              ['Grade', gradeFilter, setGradeFilter, ['All', ...availableGrades]],
              ['Section', sectionFilter, setSectionFilter, ['All', ...availableFilterSections]],
              ['Status', statusFilter, setStatusFilter, ['All', 'Active', 'Dropout', 'Passout', 'Inactive']],
              ['Gender', genderFilter, setGenderFilter, ['All', 'Male', 'Female']],
              ['Fees', feeFilter, setFeeFilter, ['All', ...feeCategoryChoices]],
            ].map(([label, value, setter, options]) => (
              <label key={label} className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
                <select className={inputClass(true)} value={value} onChange={(event) => setter(event.target.value)}>
                  {options.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:max-w-md">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Sort By</span>
            <select className={inputClass(true)} value={sortPrimary} onChange={(event) => setSortPrimary(event.target.value)}>
              {sortOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Then By</span>
            <select className={inputClass(true)} value={sortSecondary} onChange={(event) => setSortSecondary(event.target.value)}>
              <option value="none">None</option>
              {sortOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <p className="text-sm text-slate-400">Showing {filteredStudents.length} of {students.length} students</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { refreshSchoolSettings(); openStudentEditor() }} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              <Plus size={16} />
              Add Student
            </button>
            <button type="button" onClick={() => { refreshSchoolSettings(); setImportOpen(true) }} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">
              <Upload size={16} />
              Bulk Import Spreadsheet
            </button>
            <button type="button" disabled={Boolean(promotedYear)} onClick={() => setPromotionOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:bg-slate-600">
              <Check size={16} />
              {promotedYear ? `Promoted ${promotedYear}` : 'Promote All Students'}
            </button>
          </div>
        </div>
        {students.length > 0 && (
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => setDeleteAllOpen(true)} className="flex h-10 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
              <Trash2 size={15} />
              Delete All Students ({students.length})
            </button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {filteredStudents.length ? (
          <DataTable columns={['Photo', 'Roll No', 'Student Name', 'Caste Category', 'Grade & Section', 'Parent Name', 'Contact', 'Bus Route', 'Fees', 'Status', 'Actions']} minWidth="1360px">
            {filteredStudents.map((student) => {
              const feeTotals = studentFeeTotals(student)
              return (
              <tr key={student.id} className="border-t border-slate-700">
                <td className="py-3 pr-4">
                  <AvatarPreview name={student.name} photoUrl={student.photoUrl} />
                </td>
                <td className="py-3 pr-4 font-semibold text-slate-100">{student.rollNumber}</td>
                <td className="py-3 pr-4">
                  <button type="button" onClick={() => { setSelectedStudent(student); setActiveTab('Personal Info') }} className="font-semibold text-blue-300 hover:text-blue-200">{student.name}</button>
                </td>
                <td className="py-3 pr-4 text-slate-300">{student.casteCategory}</td>
                <td className="py-3 pr-4 text-slate-300">{student.grade} - {student.section}</td>
                <td className="py-3 pr-4 text-slate-300">{student.father?.name || '-'}</td>
                <td className="py-3 pr-4 text-slate-300">{student.father?.contact || '-'}</td>
                <td className="py-3 pr-4 text-slate-300">{student.busRoute}</td>
                <td className="py-3 pr-4">
                  {feeTotals.hasFees ? (
                    <button type="button" onClick={() => { setSelectedStudent(student); setActiveTab('Fees Summary') }} className="text-left hover:opacity-80">
                      <p className="text-sm font-semibold text-slate-100">₹{feeTotals.totalPending > 0 ? feeTotals.totalPending.toLocaleString() : feeTotals.totalAmount.toLocaleString()}</p>
                      <Badge label={feeTotals.totalPending === 0 ? 'Paid' : feeTotals.totalPaid > 0 ? 'Partial' : 'Pending'} type={feeTotals.totalPending === 0 ? 'success' : feeTotals.totalPaid > 0 ? 'warning' : 'danger'} />
                    </button>
                  ) : (
                    <Badge label="No Fee Set" type="neutral" />
                  )}
                </td>
                <td className="py-3 pr-4"><Badge label={student.status} type={badgeType(student.status)} /></td>
                <td className="py-3">
                  <div className="relative flex gap-2">
                    <button type="button" onClick={() => { setSelectedStudent(student); setActiveTab('Personal Info') }} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700" aria-label="View">
                      <Eye size={15} />
                    </button>
                    <button type="button" onClick={() => openStudentEditor(student)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-500/10" aria-label="Edit">
                      <Edit size={15} />
                    </button>
                    <button type="button" onClick={() => setMoreRowId((value) => (value === student.id ? null : student.id))} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700" aria-label="More">
                      <MoreVertical size={15} />
                    </button>
                    {moreRowId === student.id && (
                      <div className="absolute right-0 top-10 z-20 w-56 rounded-2xl border border-slate-700 bg-slate-800 p-2 shadow-2xl">
                        <button type="button" onClick={() => { student.status === 'Dropout' ? markRejoined(student) : markDropout(student); setMoreRowId(null) }} className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-300 hover:bg-slate-700">
                          {student.status === 'Dropout' ? 'Mark as Rejoined' : 'Mark as Dropout'}
                        </button>
                        <button type="button" onClick={() => { resetCredentials(student); setMoreRowId(null) }} className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-300 hover:bg-slate-700">Reset Password</button>
                        <button type="button" onClick={() => { setSelectedStudent(student); setActiveTab('Login Credentials'); setMoreRowId(null) }} className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-300 hover:bg-slate-700">View Login Credentials</button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
              )
            })}
          </DataTable>
        ) : (
          <EmptyState icon={Users} title="No students found" subtitle="Change filters or add a new student." />
        )}
      </section>

      <Modal isOpen={Boolean(selectedStudent)} onClose={() => setSelectedStudent(null)} title={selectedStudent ? `${selectedStudent.name} - Student Profile` : 'Student Profile'} size="xl">
        {selectedStudent && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {['Personal Info', 'Parent & Guardian Info', 'Login Credentials', 'Results & Marks', 'Achievements & Certificates', 'Fees Summary', 'Dropout / History'].map((tab) => (
                <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`h-10 rounded-xl px-4 text-sm font-semibold ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                  {tab}
                </button>
              ))}
            </div>

            {activeTab === 'Personal Info' && (
              <div className="space-y-3">
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4 md:flex-row md:items-center">
                  <AvatarPreview name={selectedStudent.name} photoUrl={selectedStudent.photoUrl} size="h-24 w-24" textSize="text-2xl" />
                  <div>
                    <p className="text-lg font-bold text-slate-100">{selectedStudent.name}</p>
                    <p className="mt-1 text-sm text-slate-400">ID-card photo used for student, parent, and teacher dashboard profile display.</p>
                  </div>
                </div>
                {(() => {
                  const feeTotals = studentFeeTotals(selectedStudent)
                  return (
                    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="font-bold text-slate-100">Fees</p>
                        <button type="button" onClick={() => setActiveTab('Fees Summary')} className="text-sm font-semibold text-blue-300 hover:text-blue-200">View full Fees Summary &rarr;</button>
                      </div>
                      {feeTotals.hasFees ? (
                        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                          <InfoCard label="Total Fee" value={`₹${feeTotals.totalAmount.toLocaleString()}`} />
                          <InfoCard label="Total Paid" value={`₹${feeTotals.totalPaid.toLocaleString()}`} />
                          <InfoCard label="Pending" value={`₹${feeTotals.totalPending.toLocaleString()}`} />
                        </div>
                      ) : (
                        <p className="mt-3 rounded-xl border border-dashed border-slate-700 bg-slate-800/60 p-4 text-sm text-slate-400">
                          No fee record yet -- this can happen if the student was added/imported before a Grade Fee Default was set for {selectedStudent.grade || 'this grade'} on the Fees page. Edit this student to add one, or set a Grade Fee Default and add fees from the Fees page's Add New Fee flow.
                        </p>
                      )}
                    </div>
                  )
                })()}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {[
                    ['Name', selectedStudent.name],
                    ['Roll Number', selectedStudent.rollNumber],
                    ['Caste Category', selectedStudent.casteCategory],
                    ['Date of Birth', selectedStudent.dateOfBirth],
                    ['Gender', selectedStudent.gender],
                    ['Blood Group', selectedStudent.bloodGroup],
                    ['Grade / Section', `${selectedStudent.grade} - ${selectedStudent.section}`],
                    ['Admission Date', selectedStudent.admissionDate],
                    ['Status', selectedStudent.status],
                    ['Address', selectedStudent.address],
                    ['Health Record', selectedStudent.healthRecord],
                    ['Fee Category', selectedStudent.feeCategory || selectedStudent.feesCategory],
                    ['Hostel Enrolled', selectedStudent.hostelEnrolled ? 'Yes' : 'No'],
                    ['Canteen Subscribed', selectedStudent.canteenSubscribed ? 'Yes' : 'No'],
                    ['Staff Child Link', selectedStudent.staffMemberLink || selectedStudent.staffMemberId],
                    ['Bus Route', selectedStudent.busRoute],
                    ['Bus Stop', selectedStudent.busStop],
                    ['Bus Number', selectedStudent.busNumber],
                  ].map(([label, value]) => <InfoCard key={label} label={label} value={value} />)}
                </div>
              </div>
            )}

            {activeTab === 'Parent & Guardian Info' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <InfoCard label="Father" value={`${selectedStudent.father.name}\n${selectedStudent.father.occupation}\n${selectedStudent.father.contact}\n${selectedStudent.father.email}`} />
                <InfoCard label="Mother" value={`${selectedStudent.mother.name}\n${selectedStudent.mother.occupation}\n${selectedStudent.mother.contact}\n${selectedStudent.mother.email}`} />
                <InfoCard label="Guardian" value={selectedStudent.guardian ? `${selectedStudent.guardian.name}\n${selectedStudent.guardian.relation}\n${selectedStudent.guardian.contact}\n${selectedStudent.guardian.email}` : 'No guardian assigned'} />
                <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100 lg:col-span-3">
                  Parent login ID: {selectedStudent.parentLoginId}. Parent must change password on first login.
                </div>
              </div>
            )}

            {activeTab === 'Login Credentials' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-bold text-slate-100">Secure Credentials</p>
                      <p className="mt-1 text-sm text-slate-400">Hidden by default. Reset requires confirmation in backend later.</p>
                    </div>
                    <button type="button" onClick={() => setShowCredentials((value) => !value)} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                      <Eye size={16} />
                      {showCredentials ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {[
                      ['Student Login ID', selectedStudent.studentLoginId],
                      ['Student Password', selectedStudent.studentPassword],
                      ['Parent Login ID', selectedStudent.parentLoginId],
                      ['Parent Password', selectedStudent.parentPassword],
                    ].map(([label, value]) => <InfoCard key={label} label={label} value={showCredentials ? value : '********'} />)}
                  </div>
                </div>
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
                  Share credentials securely. Student and parent must change passwords on first login. For forgotten passwords, school management contacts Ansirk admin for reset.
                </div>
                <button type="button" onClick={() => resetCredentials(selectedStudent)} className="flex h-10 items-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white hover:bg-violet-600">
                  <RotateCcw size={16} />
                  Reset Credentials
                </button>
              </div>
            )}

            {activeTab === 'Results & Marks' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="font-bold text-slate-100">Upload Exam Result</p>
                      <p className="mt-1 text-sm text-slate-400">One exam can contain all subjects. Uploaded results are locked and shown as an exam table.</p>
                    </div>
                    <Badge label="Add-only" type="neutral" />
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <input className={inputClass(true)} value={examDraft.examName} onChange={(event) => setExamDraft((current) => ({ ...current, examName: event.target.value }))} placeholder="Exam name" />
                    <select className={inputClass(true)} value={examDraft.examType} onChange={(event) => setExamDraft((current) => ({ ...current, examType: event.target.value }))}>{resultTypes.map((type) => <option key={type}>{type}</option>)}</select>
                    <input className={inputClass(true)} type="date" value={examDraft.examDate} onChange={(event) => setExamDraft((current) => ({ ...current, examDate: event.target.value }))} />
                  </div>

                  <div className="mt-4 space-y-3">
                    {examDraft.subjectRows.map((subjectRow, index) => (
                      <div key={index} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-700 bg-slate-800/70 p-3 md:grid-cols-[1.2fr_0.7fr_0.7fr_1fr_auto]">
                        <select className={inputClass(true)} value={subjectRow.subject} onChange={(event) => updateSubjectRow(index, 'subject', event.target.value)}>
                          {subjects.map((subject) => <option key={subject}>{subject}</option>)}
                        </select>
                        <input className={inputClass(true)} type="number" value={subjectRow.maxMarks} onChange={(event) => updateSubjectRow(index, 'maxMarks', event.target.value)} placeholder="Max marks" />
                        <input className={inputClass(true)} type="number" value={subjectRow.marksObtained} onChange={(event) => updateSubjectRow(index, 'marksObtained', event.target.value)} placeholder="Marks" />
                        <input className={inputClass(true)} value={subjectRow.remarks} onChange={(event) => updateSubjectRow(index, 'remarks', event.target.value)} placeholder="Remarks / solution note" />
                        <button type="button" onClick={() => removeSubjectRow(index)} className="h-11 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Remove</button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" onClick={addSubjectRow} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                      <Plus size={16} />
                      Add Subject
                    </button>
                    <button type="button" onClick={uploadExamResult} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                      <Upload size={16} />
                      Upload Exam Result
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-400">Total exam records: {selectedProfileResults.length}</p>
                  <Badge label={`${selectedImportedResults.length} imported / synced`} type="info" />
                </div>
                <div className="space-y-3">
                  {selectedProfileResults.length ? selectedProfileResults.map((result) => (
                    <ResultCard key={result.id} result={result} />
                  )) : (
                    <EmptyState icon={FileText} title="No result records" subtitle="Exam records will appear here after upload." />
                  )}
                </div>
              </div>
            )}

            {activeTab === 'Achievements & Certificates' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="font-bold text-slate-100">Upload Achievement</p>
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <input className={inputClass(true)} value={achievementDraft.title} onChange={(event) => setAchievementDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Achievement title" />
                    <select className={inputClass(true)} value={achievementDraft.category} onChange={(event) => setAchievementDraft((current) => ({ ...current, category: event.target.value }))}>{achievementCategories.map((category) => <option key={category}>{category}</option>)}</select>
                    <input className={inputClass(true)} type="date" value={achievementDraft.date} onChange={(event) => setAchievementDraft((current) => ({ ...current, date: event.target.value }))} />
                    <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                      <Upload size={16} />
                      Certificate file
                      <input type="file" className="hidden" />
                    </label>
                    <textarea className={`${textareaClass} md:col-span-2`} value={achievementDraft.description} onChange={(event) => setAchievementDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Description" />
                  </div>
                  <button type="button" onClick={uploadAchievement} className="mt-4 flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                    <Upload size={16} />
                    Upload Achievement
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {selectedAchievements.length ? selectedAchievements.map((achievement) => (
                    <div key={achievement.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-100">{achievement.title}</p>
                          <p className="mt-1 text-sm text-slate-400">{achievement.date} | {achievement.description}</p>
                          <p className="mt-1 text-xs text-slate-500">Uploaded by {achievement.uploadedBy} on {achievement.uploadDate}</p>
                        </div>
                        <Badge label={achievement.category} type="violet" />
                      </div>
                      <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-500"><Lock size={13} /> Locked upload</p>
                    </div>
                  )) : (
                    <EmptyState icon={FileText} title="No achievements yet" subtitle="Achievements added here or in the Achievements page will appear in this profile." />
                  )}
                </div>
              </div>
            )}

            {activeTab === 'Fees Summary' && (
              <div className="space-y-3">
                {selectedStudent.fees.length ? selectedStudent.fees.map((fee) => (
                  <div key={fee.id} className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <p className="font-bold text-slate-100">{fee.type}</p>
                        <p className="mt-1 text-sm text-slate-400">Academic year {fee.academicYear} | Due {fee.dueDate}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge label={fee.status} type={badgeType(fee.status)} />
                        <button type="button" onClick={() => openEditFeeAmount(fee)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                          <Edit size={14} />
                          Edit Amount
                        </button>
                        {fee.totalPending > 0 && (
                          <button type="button" onClick={() => openPaymentModal(fee)} className="flex h-9 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">
                            <Plus size={15} />
                            Add Payment
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <InfoCard label="Total Fee" value={`₹${fee.totalAmount}`} />
                      <InfoCard label="Total Paid" value={`₹${fee.totalPaid}`} />
                      <InfoCard label="Pending" value={`₹${fee.totalPending}`} />
                    </div>

                    <div>
                      <p className="mb-2 text-sm font-bold text-slate-200">Payment History</p>
                      {fee.payments.length ? (
                        <>
                          <DataTable columns={['Select', 'Date', 'Time', 'Amount', 'Method', 'Reference', 'Received By', 'Receipt']} minWidth="900px">
                            {fee.payments.map((payment) => (
                              <tr key={payment.id} className="border-t border-slate-700">
                                <td className="py-3 pr-4">
                                  <input
                                    type="checkbox"
                                    checked={(selectedPaymentsByFee[fee.id] || []).includes(payment.id)}
                                    onChange={() => togglePaymentSelection(fee.id, payment.id)}
                                    className="h-5 w-5 accent-blue-500"
                                  />
                                </td>
                                <td className="py-3 pr-4 text-slate-300">{payment.paidDate}</td>
                                <td className="py-3 pr-4 text-slate-300">{formatTime12h(payment.paidTime)}</td>
                                <td className="py-3 pr-4 font-semibold text-slate-100">₹{payment.amount}</td>
                                <td className="py-3 pr-4 text-slate-300">{payment.method}</td>
                                <td className="py-3 pr-4 text-slate-400">{payment.reference || '-'}</td>
                                <td className="py-3 pr-4 text-slate-300">{payment.receivedBy}</td>
                                <td className="py-3 pr-4">
                                  <button type="button" onClick={() => printReceipt(fee, [payment])} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                                    <Printer size={14} /> Print
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </DataTable>
                          {(selectedPaymentsByFee[fee.id] || []).length > 0 && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/25 bg-blue-500/10 p-3">
                              <p className="text-sm font-semibold text-blue-100">
                                {selectedPaymentsByFee[fee.id].length} payment{selectedPaymentsByFee[fee.id].length === 1 ? '' : 's'} selected -- combined total ₹{
                                  fee.payments.filter((payment) => selectedPaymentsByFee[fee.id].includes(payment.id)).reduce((sum, payment) => sum + Number(payment.amount || 0), 0).toLocaleString()
                                }
                              </p>
                              <button
                                type="button"
                                onClick={() => printReceipt(fee, fee.payments.filter((payment) => selectedPaymentsByFee[fee.id].includes(payment.id)))}
                                className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
                              >
                                <Printer size={15} /> Print Combined Receipt
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="rounded-xl border border-dashed border-slate-700 bg-slate-800/60 p-4 text-sm text-slate-400">No payment entries added yet.</p>
                      )}
                    </div>
                  </div>
                )) : <EmptyState icon={FileText} title="No fee entries" subtitle="Fee records will appear here after fee generation." />}
              </div>
            )}

            {activeTab === 'Dropout / History' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="font-bold text-slate-100">History Timeline</p>
                  <div className="mt-4 space-y-3">
                    <p className="rounded-xl bg-slate-800 p-3 text-sm text-slate-300">Admission: {selectedStudent.admissionDate}</p>
                    {selectedStudent.promotedOn && <p className="rounded-xl bg-slate-800 p-3 text-sm text-slate-300">Promoted from Grade {selectedStudent.previousGrade} on {selectedStudent.promotedAt || selectedStudent.promotedOn}</p>}
                    {selectedStudent.dropoutDate && <p className="rounded-xl bg-slate-800 p-3 text-sm text-slate-300">Dropout: {selectedStudent.dropoutAt || selectedStudent.dropoutDate} - {selectedStudent.dropoutReason}</p>}
                    {selectedStudent.rejoinDate && <p className="rounded-xl bg-slate-800 p-3 text-sm text-slate-300">Rejoined: {selectedStudent.rejoinAt || selectedStudent.rejoinDate}</p>}
                    {selectedStudent.passoutDate && <p className="rounded-xl bg-slate-800 p-3 text-sm text-slate-300">Passout: {selectedStudent.passoutAt || selectedStudent.passoutDate} - {selectedStudent.passoutYear}</p>}
                    {selectedStudent.lastLifecycleUpdateAt && <p className="rounded-xl bg-blue-500/10 p-3 text-sm text-blue-100">Last lifecycle update: {selectedStudent.lastLifecycleUpdateAt}</p>}
                  </div>
                </div>
                <button type="button" onClick={() => selectedStudent.status === 'Dropout' ? markRejoined(selectedStudent) : markDropout(selectedStudent)} className="h-10 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white hover:bg-violet-600">
                  {selectedStudent.status === 'Dropout' ? 'Mark as Rejoined' : 'Mark as Dropout'}
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(selectedPaymentFee)} onClose={() => setPaymentFeeId(null)} title={selectedPaymentFee ? `Add Payment - ${selectedPaymentFee.type}` : 'Add Payment'} size="lg">
        {selectedPaymentFee && (
          <div className="space-y-4">
            <p className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-3 text-sm leading-6 text-blue-100">
              This payment is timestamped automatically with the real date and time you click Save Payment -- it isn't editable, so the record always reflects when it was actually entered.
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <InfoCard label="Total Fee" value={`₹${selectedPaymentFee.totalAmount}`} />
              <InfoCard label="Paid" value={`₹${selectedPaymentFee.totalPaid}`} />
              <InfoCard label="Pending" value={`₹${selectedPaymentFee.totalPending}`} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Amount">
                <input className={inputClass(true)} type="number" value={paymentDraft.amount} onChange={(event) => setPaymentDraft((current) => ({ ...current, amount: event.target.value }))} />
              </Field>
              <Field label="Payment Method">
                <select className={inputClass(true)} value={paymentDraft.method} onChange={(event) => setPaymentDraft((current) => ({ ...current, method: event.target.value }))}>
                  {['Cash', 'UPI', 'Card', 'Bank Transfer', 'Cheque', 'Razorpay'].map((method) => <option key={method}>{method}</option>)}
                </select>
              </Field>
              <Field label="Reference">
                <input className={inputClass(true)} value={paymentDraft.reference} onChange={(event) => setPaymentDraft((current) => ({ ...current, reference: event.target.value }))} placeholder="Receipt or transaction ID" />
              </Field>
              <Field label="Notes">
                <input className={inputClass(true)} value={paymentDraft.notes} onChange={(event) => setPaymentDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Optional notes" />
              </Field>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setPaymentFeeId(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={savePayment} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Payment</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(editFeeId)} onClose={() => setEditFeeId(null)} title="Edit Fee Amount" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-400">
            Changes only this student's fee amount. The Grade Fee Default on the Fees page, and every other student, stay unaffected.
          </p>
          <Field label="Total Fee Amount (₹)">
            <input className={inputClass(true)} type="number" min="0" value={editFeeAmountDraft} onChange={(event) => setEditFeeAmountDraft(event.target.value)} />
          </Field>
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setEditFeeId(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
            <button type="button" onClick={saveFeeAmountEdit} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Amount</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={addOpen} onClose={closeStudentEditor} title={editingStudentId ? 'Edit Student & Preserve Records' : 'Add Student & Generate Credentials'} size="xl">
        <div className="space-y-5">
          <PhotoField
            name={studentDraft.name}
            value={studentDraft.photoUrl}
            onChange={(value) => updateDraft('photoUrl', value)}
          />
          {[
            ['Student Information', ['name', 'rollNumber', 'casteCategory', 'dateOfBirth', 'gender', 'bloodGroup', 'address', 'healthRecord', 'admissionDate', 'grade', 'section', 'feeCategory', 'staffMemberId', 'busRoute', 'busStop', 'hostelEnrolled', 'hostelFeeAmount', 'canteenSubscribed', 'tuitionFeeAmount']],
            ['Father Information', ['fatherName', 'fatherOccupation', 'fatherContact', 'fatherEmail']],
            ['Mother Information', ['motherName', 'motherOccupation', 'motherContact', 'motherEmail']],
            ['Guardian Optional', ['guardianName', 'guardianRelation', 'guardianContact', 'guardianEmail']],
          ].map(([sectionTitle, keys]) => (
            <section key={sectionTitle}>
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">{sectionTitle}</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {keys.map((key) => {
                  if (key === 'hostelEnrolled' && !schoolSettings.hostelEnabled) return null
                  if (key === 'hostelFeeAmount' && (!schoolSettings.hostelEnabled || !studentDraft.hostelEnrolled)) return null
                  if (key === 'tuitionFeeAmount' && editingStudentId) return null
                  if (key === 'staffMemberId' && (studentDraft.feeCategory || studentDraft.feesCategory) !== 'Staff Child') return null

                  return (
                  <Field
                    key={key}
                    label={
                      {
                        casteCategory: 'Caste Category',
                        feeCategory: 'Fee Category',
                        feesCategory: 'Fee Category',
                        staffMemberId: 'Staff Child Link',
                        busRoute: 'Bus Route',
                        busStop: 'Bus Stop',
                        hostelEnrolled: 'Hostel Enrolled',
                        canteenSubscribed: 'Canteen Subscribed',
                        tuitionFeeAmount: 'Tuition Fee (₹) — from Grade Fee Defaults, editable',
                        hostelFeeAmount: 'Hostel Fee (₹) — from Fee Defaults, editable',
                      }[key] || key.replace(/([A-Z])/g, ' $1')
                    }
                  >
                    {key === 'address' || key === 'healthRecord' ? (
                      <textarea className={textareaClass} value={studentDraft[key] || ''} onChange={(event) => updateDraft(key, event.target.value)} />
                    ) : key === 'grade' ? (
                      <div className="space-y-2">
                        <select
                          className={inputClass(true)}
                          value={gradeSelectionMode === 'custom' ? addNewClassValue : studentDraft.grade}
                          onChange={(event) => {
                            const value = event.target.value
                            if (value === addNewClassValue) {
                              setGradeSelectionMode('custom')
                              setCustomGradeValue('')
                              updateDraft('grade', '')
                              updateDraft('section', '')
                              setSectionSelectionMode('existing')
                              setCustomSectionValue('')
                              return
                            }

                            setGradeSelectionMode('existing')
                            setCustomGradeValue('')
                            updateDraft('grade', value)
                            updateDraft('section', '')
                            setSectionSelectionMode('existing')
                            setCustomSectionValue('')
                          }}
                        >
                          <option value="" disabled>{availableGrades.length ? 'Select or add a class' : 'No active classes found'}</option>
                          {availableGrades.map((option) => <option key={option} value={option}>{option}</option>)}
                          <option value={addNewClassValue}>Add New Class</option>
                        </select>
                        {gradeSelectionMode === 'custom' && (
                          <input
                            className={inputClass(true)}
                            value={customGradeValue}
                            onChange={(event) => setCustomGradeValue(event.target.value)}
                            placeholder="Type a new class / grade"
                          />
                        )}
                      </div>
                    ) : key === 'section' ? (
                      <div className="space-y-2">
                        <select
                          className={inputClass(true)}
                          value={sectionSelectionMode === 'custom' ? addNewSectionValue : studentDraft.section}
                          onChange={(event) => {
                            const value = event.target.value
                            if (value === addNewSectionValue) {
                              setSectionSelectionMode('custom')
                              setCustomSectionValue('')
                              updateDraft('section', '')
                              return
                            }

                            setSectionSelectionMode('existing')
                            setCustomSectionValue('')
                            updateDraft('section', value)
                          }}
                        >
                          <option value="" disabled>{availableDraftSections.length ? 'Select or add a section' : 'No sections found yet'}</option>
                          {availableDraftSections.map((option) => <option key={option} value={option}>{option}</option>)}
                          <option value={addNewSectionValue}>Add New Section</option>
                        </select>
                        {sectionSelectionMode === 'custom' && (
                          <input
                            className={inputClass(true)}
                            value={customSectionValue}
                            onChange={(event) => setCustomSectionValue(event.target.value.toUpperCase())}
                            placeholder="Type a new section"
                          />
                        )}
                      </div>
                    ) : key === 'gender' ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}><option>Male</option><option>Female</option><option>Other</option></select>
                    ) : key === 'bloodGroup' ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}>{bloodGroups.map((option) => <option key={option}>{option}</option>)}</select>
                    ) : key === 'casteCategory' ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}>{casteCategories.map((option) => <option key={option}>{option}</option>)}</select>
                    ) : key === 'feeCategory' || key === 'feesCategory' ? (
                      <select className={inputClass(true)} value={studentDraft.feeCategory || studentDraft.feesCategory} onChange={(event) => updateDraft('feeCategory', event.target.value)}>
                        {feeCategoryChoices.map((option) => <option key={option}>{option}</option>)}
                      </select>
                    ) : key === 'hostelEnrolled' ? (
                      <select className={inputClass(true)} value={String(Boolean(studentDraft.hostelEnrolled))} onChange={(event) => updateDraft('hostelEnrolled', event.target.value === 'true')}>
                        <option value="false">No</option>
                        <option value="true">Yes</option>
                      </select>
                    ) : key === 'canteenSubscribed' ? (
                      <select className={inputClass(true)} value={String(Boolean(studentDraft.canteenSubscribed))} onChange={(event) => updateDraft('canteenSubscribed', event.target.value === 'true')}>
                        <option value="false">No</option>
                        <option value="true">Yes</option>
                      </select>
                    ) : key === 'busRoute' ? (
                      <div className="space-y-2">
                        <select
                          className={inputClass(true)}
                          value={studentDraft.transportRouteId || studentDraft.busRoute || 'Not using school bus'}
                          onChange={(event) => updateDraft('transportRouteId', event.target.value)}
                        >
                          <option value="">Not using school bus</option>
                          <option value="Not using school bus">Not using school bus</option>
                          {transportRoutes.map((route) => (
                            <option key={route.id} value={route.id}>{routeDisplayName(route)}</option>
                          ))}
                        </select>
                        <input className={inputClass(true)} value={studentDraft.busRoute} onChange={(event) => updateDraft('busRoute', event.target.value)} placeholder="Route label shown in profile" />
                      </div>
                    ) : key === 'busStop' ? (
                      <div className="space-y-2">
                        <select
                          className={inputClass(true)}
                          value={String(studentDraft.transportStopIndex || '')}
                          onChange={(event) => updateDraft('transportStopIndex', event.target.value)}
                          disabled={!studentDraft.transportRouteId || studentDraft.transportRouteId === 'Not using school bus'}
                        >
                          <option value="">Select bus stop</option>
                          {routeStopsForRoute(transportRoutes.find((route) => route.id === studentDraft.transportRouteId)).map((stop, index) => (
                            <option key={`${stop.id}-${index}`} value={stop.id}>{stop.label}{stop.distance ? ` • ${stop.distance}` : ''}{stop.fee ? ` • ₹${stop.fee}` : ''}</option>
                          ))}
                        </select>
                        <input className={inputClass(true)} value={studentDraft.busStop} onChange={(event) => updateDraft('busStop', event.target.value)} placeholder="Bus stop label" />
                      </div>
                    ) : key === 'tuitionFeeAmount' || key === 'hostelFeeAmount' ? (
                      <input className={inputClass(true)} type="number" min="0" value={studentDraft[key] || ''} onChange={(event) => updateDraft(key, event.target.value)} placeholder="0" />
                    ) : key === 'staffMemberId' ? (
                      <div className="space-y-2">
                        <input
                          className={inputClass(true)}
                          value={staffSearch}
                          onChange={(event) => setStaffSearch(event.target.value)}
                          placeholder="Search teacher name or employee ID"
                          disabled={(studentDraft.feeCategory || studentDraft.feesCategory) !== 'Staff Child'}
                        />
                        <select
                          className={inputClass(true)}
                          value={studentDraft.staffMemberLink || studentDraft.staffMemberId}
                          onChange={(event) => updateDraft('staffMemberLink', event.target.value)}
                          disabled={(studentDraft.feeCategory || studentDraft.feesCategory) !== 'Staff Child'}
                        >
                          <option value="">Select teacher</option>
                          {teachers
                            .filter((teacher) => `${teacher.name} ${teacher.employeeId}`.toLowerCase().includes(staffSearch.trim().toLowerCase()))
                            .map((teacher) => (
                              <option key={teacher.employeeId || teacher.id} value={teacher.employeeId || teacher.id}>
                                {teacher.name} ({teacher.employeeId || teacher.id})
                              </option>
                            ))}
                        </select>
                      </div>
                    ) : (
                      <input className={inputClass(true)} type={key.includes('Date') ? 'date' : 'text'} value={studentDraft[key] || ''} onChange={(event) => updateDraft(key, event.target.value)} />
                    )}
                  </Field>
                  )
                })}
              </div>
            </section>
          ))}

          <section className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4">
            <p className="font-bold text-blue-100">Login Credentials</p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
              <InfoCard label="Student Login ID" value={studentDraft.rollNumber} />
              <InfoCard label="Student Password" value={studentDraft.rollNumber} />
              <InfoCard label="Parent Login ID" value={`P${studentDraft.rollNumber}`} />
              <InfoCard label="Parent Password" value={`P${studentDraft.rollNumber}`} />
            </div>
            <button type="button" onClick={copyCredentials} className="mt-4 h-10 rounded-xl border border-blue-400/40 px-4 text-sm font-semibold text-blue-100 hover:bg-blue-500/10">Copy Credentials</button>
          </section>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeStudentEditor} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveStudent} disabled={savingStudent} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-70">
            {savingStudent ? 'Saving...' : editingStudentId ? 'Update Student' : 'Add Student & Generate Credentials'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={importOpen} onClose={closeImport} title="Import Student Records" size="xl">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-6 text-slate-400">Upload a spreadsheet file or paste a public Google Sheets link. Import will not write to Firestore until Confirm & Import is clicked.</p>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              <Upload size={16} />
              Upload Spreadsheet
              <input type="file" accept=".csv,.tsv,.xls,.xlsx,.xlsm,.ods,.numbers,text/csv,text/tab-separated-values,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet" className="hidden" onChange={handleImportFileSelect} />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-700 bg-slate-900/50 p-4 md:grid-cols-[1fr_auto] md:items-end">
            <Field label="Google Sheets Link">
              <input
                className={inputClass(true)}
                value={sheetLink}
                onChange={(event) => setSheetLink(event.target.value)}
                placeholder="Paste public Google Sheets link"
              />
            </Field>
            <button type="button" onClick={loadGoogleSheetForImport} className="h-11 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white hover:bg-violet-600">
              Load Sheet
            </button>
          </div>
          {importFileName && <p className="text-xs font-semibold text-slate-500">Loaded: {importFileName}</p>}
          {mappingLoading ? (
            <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm text-blue-100">Reading spreadsheet and preparing Gemini column mapping...</div>
          ) : importHeaders.length ? (
            <ColumnMappingPreview
              importType="students"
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
            <EmptyState icon={FileText} title="No spreadsheet selected" subtitle="Choose a student Excel/CSV file or load a Google Sheet to preview column mapping." />
          )}
        </div>
      </Modal>

      <Modal isOpen={deleteAllOpen} onClose={() => { if (!deletingAll) setDeleteAllOpen(false) }} title="Delete All Students" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-300">
            This will <span className="font-bold text-red-300">permanently delete all {students.length} student records</span> for
            this school, including their login credentials and parent login credentials. This action cannot be undone -- the only
            way to bring the data back is to re-upload it (manually or via Bulk Import Spreadsheet).
          </p>
          <p className="text-sm font-semibold text-slate-200">Are you sure you want to continue?</p>
          {deletingAll && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
              <RefreshCw size={14} className="animate-spin" />
              Deleting {deleteAllProgress.done} of {deleteAllProgress.total} student records, please wait...
            </div>
          )}
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setDeleteAllOpen(false)} disabled={deletingAll} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={confirmDeleteAllStudents} disabled={deletingAll} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
              {deletingAll && <RefreshCw size={14} className="animate-spin" />}
              {deletingAll ? 'Deleting...' : `Yes, Delete All ${students.length} Students`}
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={promotionOpen} onClose={() => setPromotionOpen(false)} title="Year-End Student Promotion - Academic Year 2025-2026" size="xl">
        <div className="space-y-5">
          {promotionStep === 1 ? (
            <>
              <div className="rounded-2xl border border-red-500/25 bg-red-500/10 p-4 text-sm leading-6 text-red-100">
                This action promotes all active students to the next grade. Grade 10 students are marked as passout. Select failed exceptions before confirming.
              </div>
              <DataTable columns={['Current Grade', 'Students Count', 'Promoted To', 'Action']} minWidth="720px">
                {gradeSummary.map((row) => (
                  <tr key={row.grade} className="border-t border-slate-700">
                    <td className="py-3">{row.grade}</td>
                    <td>{row.count}</td>
                    <td>{row.promotedTo === 'Passout' ? 'Passout' : `Grade ${row.promotedTo}`}</td>
                    <td>{row.promotedTo === 'Passout' ? 'Mark Passout' : 'Promote'}</td>
                  </tr>
                ))}
              </DataTable>
              <div>
                <p className="mb-2 font-bold text-slate-100">Exceptions - Students NOT to be promoted</p>
                <SearchBar value={exceptionSearch} onChange={setExceptionSearch} placeholder="Search exception student" />
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-2xl border border-slate-700 p-3">
                  {searchedExceptions.map((student) => (
                    <label key={student.id} className="flex items-center gap-3 rounded-xl bg-slate-900/60 p-3 text-sm text-slate-300">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-blue-500"
                        checked={exceptions.includes(student.id)}
                        onChange={(event) => setExceptions((current) => event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id))}
                      />
                      {student.name} - Grade {student.grade}{student.section}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setPromotionStep(2)} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Next: Review & Confirm</button>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <StatCard title="To Promote" value={promotedCount} icon={UserCheck} color="emerald" />
                <StatCard title="To Passout" value={passoutCount} icon={Check} color="blue" />
                <StatCard title="Exceptions" value={exceptions.length} icon={X} color="amber" />
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="font-bold text-slate-100">Excluded Students</p>
                <p className="mt-2 text-sm text-slate-400">{exceptions.length ? students.filter((student) => exceptions.includes(student.id)).map((student) => `${student.name} (${student.grade}${student.section})`).join(', ') : 'No exceptions selected.'}</p>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setPromotionStep(1)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Go Back</button>
                <button type="button" onClick={completePromotion} className="h-11 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600">Confirm Promotion</button>
              </div>
            </>
          )}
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
                    <td className="py-1.5 text-right">₹{payment.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-6 rounded-xl border border-slate-300 p-4">
              <div className="flex items-center justify-between text-sm"><span>Total Fee Amount</span><span>₹{receiptData.fee.totalAmount}</span></div>
              <div className="mt-2 flex items-center justify-between text-lg font-bold"><span>Amount Paid (this receipt)</span><span>₹{receiptTotal.toLocaleString()}</span></div>
              <div className="mt-2 flex items-center justify-between text-sm text-slate-600"><span>Remaining Balance (after all payments)</span><span>₹{receiptData.fee.totalPending}</span></div>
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
