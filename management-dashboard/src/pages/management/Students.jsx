import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  ChevronDown,
  Check,
  Download,
  Edit,
  Eye,
  FileText,
  ImagePlus,
  Lock,
  MoreVertical,
  Plus,
  RotateCcw,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { addAchievement, getAchievements, subscribeToAchievements } from '../../data/achievementsStore'
import { getExamMarks, subscribeToExamMarks } from '../../data/resultsStore'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const grades = ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const sections = ['A', 'B', 'C']
const subjects = ['Mathematics', 'Science', 'Social Studies', 'English', 'Telugu', 'Hindi', 'Sanskrit', 'Computer Science', 'Moral Science', 'Art', 'Physical Education', 'Other']
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
const resultTypes = ['Slip Test', 'Surprise Test', 'Dictation', 'Unit Test', 'Half Yearly', 'Final Exam', 'Other']
const achievementCategories = ['Academic', 'Sports', 'Arts', 'Cultural', 'Other']

const initialStudents = [
  { id: 'STU001', rollNumber: '2526001', name: 'Arjun Reddy', grade: '7', section: 'A', dateOfBirth: '2013-03-14', gender: 'Male', bloodGroup: 'O+', address: 'Banjara Hills, Hyderabad', admissionDate: '2021-06-10', healthRecord: 'Wears spectacles.', status: 'Active', studentLoginId: '2526001', studentPassword: '2526001', parentLoginId: 'P2526001', parentPassword: 'P2526001', father: { name: 'Suresh Reddy', occupation: 'Software Engineer', contact: '+91 98765 43210', email: 'suresh.reddy@gmail.com' }, mother: { name: 'Anitha Reddy', occupation: 'Teacher', contact: '+91 91234 56789', email: 'anitha.reddy@gmail.com' }, guardian: null, busRoute: 'Route 3 - Banjara Hills', busNumber: 'AP 09 AB 3333', feesCategory: 'Regular', previousGrade: '6', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [{ id: 1, testName: 'Unit Test 1', subject: 'Science', date: '2026-06-04', maxMarks: 50, marks: 42, grade: 'A', uploadedBy: 'Praveen Reddy', uploadDate: '2026-06-05' }], achievements: [{ id: 1, title: 'Science Fair Participation', category: 'Academic', date: '2026-05-20', description: 'Represented Grade 7A in the school science fair.', uploadedBy: 'Praveen Reddy', uploadDate: '2026-05-20' }], fees: [{ id: 1, type: 'Tuition Fee', amount: 8000, dueDate: '2026-06-05', paid: 8000, pending: 0, status: 'Paid', lastPayment: '2026-06-03' }] },
  { id: 'STU002', rollNumber: '2526002', name: 'Meena Sharma', grade: '7', section: 'A', dateOfBirth: '2013-07-22', gender: 'Female', bloodGroup: 'A+', address: 'Jubilee Hills, Hyderabad', admissionDate: '2021-06-10', healthRecord: 'No known allergies.', status: 'Active', studentLoginId: '2526002', studentPassword: '2526002', parentLoginId: 'P2526002', parentPassword: 'P2526002', father: { name: 'Ramesh Sharma', occupation: 'Business Owner', contact: '+91 88776 65544', email: 'ramesh.sharma@gmail.com' }, mother: { name: 'Sunita Sharma', occupation: 'Homemaker', contact: '+91 77665 54433', email: 'sunita.sharma@gmail.com' }, guardian: null, busRoute: 'Route 1 - Jubilee Hills', busNumber: 'AP 09 AB 1111', feesCategory: 'Regular', previousGrade: '6', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [{ id: 1, type: 'Tuition Fee', amount: 8000, dueDate: '2026-06-05', paid: 0, pending: 8000, status: 'Pending', lastPayment: '-' }] },
  { id: 'STU003', rollNumber: '2526003', name: 'Kiran Kumar', grade: '8', section: 'B', dateOfBirth: '2012-01-05', gender: 'Male', bloodGroup: 'B+', address: 'Madhapur, Hyderabad', admissionDate: '2020-06-05', healthRecord: 'Asthma. Has inhaler permission.', status: 'Active', studentLoginId: '2526003', studentPassword: '2526003', parentLoginId: 'P2526003', parentPassword: 'P2526003', father: { name: 'Vijay Kumar', occupation: 'Bank Manager', contact: '+91 70011 22334', email: 'vijay.kumar@gmail.com' }, mother: { name: 'Kavitha Kumar', occupation: 'Accountant', contact: '+91 70022 33445', email: 'kavitha.kumar@gmail.com' }, guardian: null, busRoute: 'Route 2 - Madhapur', busNumber: 'AP 09 AB 2222', feesCategory: 'Regular', previousGrade: '7', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [{ id: 1, type: 'Tuition Fee', amount: 8000, dueDate: '2026-06-05', paid: 8000, pending: 0, status: 'Paid', lastPayment: '2026-06-01' }] },
  { id: 'STU004', rollNumber: '2526004', name: 'Priya Nair', grade: '10', section: 'A', dateOfBirth: '2010-09-18', gender: 'Female', bloodGroup: 'AB+', address: 'Gachibowli, Hyderabad', admissionDate: '2018-06-01', healthRecord: 'No known allergies.', status: 'Active', studentLoginId: '2526004', studentPassword: '2526004', parentLoginId: 'P2526004', parentPassword: 'P2526004', father: { name: 'Deepak Nair', occupation: 'Consultant', contact: '+91 99887 76655', email: 'deepak.nair@gmail.com' }, mother: { name: 'Rekha Nair', occupation: 'Doctor', contact: '+91 88998 87766', email: 'rekha.nair@gmail.com' }, guardian: null, busRoute: 'Route 4 - Secunderabad', busNumber: 'AP 09 AB 4444', feesCategory: 'Regular', previousGrade: '9', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [{ id: 1, type: 'Annual Day Event Fee', amount: 500, dueDate: '2026-06-10', paid: 0, pending: 500, status: 'Overdue', lastPayment: '-' }] },
  { id: 'STU005', rollNumber: '2526005', name: 'Ravi Teja', grade: '6', section: 'C', dateOfBirth: '2013-11-30', gender: 'Male', bloodGroup: 'O-', address: 'Kukatpally, Hyderabad', admissionDate: '2022-06-08', healthRecord: 'No known allergies.', status: 'Dropout', studentLoginId: '2526005', studentPassword: '2526005', parentLoginId: 'P2526005', parentPassword: 'P2526005', father: { name: 'Srinivas Teja', occupation: 'Sales Manager', contact: '+91 91111 22222', email: 'srinivas.teja@gmail.com' }, mother: { name: 'Padma Teja', occupation: 'Homemaker', contact: '+91 92222 33333', email: 'padma.teja@gmail.com' }, guardian: null, busRoute: 'Route 2 - Madhapur', busNumber: 'AP 09 AB 2222', feesCategory: 'Regular', previousGrade: '5', promotedOn: '2025-04-01', dropoutDate: '2026-02-14', dropoutReason: 'Family relocation', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [] },
  { id: 'STU006', rollNumber: '2526006', name: 'Sneha Patel', grade: '5', section: 'B', dateOfBirth: '2015-04-12', gender: 'Female', bloodGroup: 'A-', address: 'Ameerpet, Hyderabad', admissionDate: '2022-06-06', healthRecord: 'Lactose intolerant.', status: 'Active', studentLoginId: '2526006', studentPassword: '2526006', parentLoginId: 'P2526006', parentPassword: 'P2526006', father: { name: 'Mohan Patel', occupation: 'Pharmacist', contact: '+91 93333 44444', email: 'mohan.patel@gmail.com' }, mother: { name: 'Geeta Patel', occupation: 'Teacher', contact: '+91 94444 55555', email: 'geeta.patel@gmail.com' }, guardian: null, busRoute: 'Route 1 - Jubilee Hills', busNumber: 'AP 09 AB 1111', feesCategory: 'Scholarship', previousGrade: '4', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [{ id: 1, type: 'Canteen Fee', amount: 2000, dueDate: '2026-06-05', paid: 2000, pending: 0, status: 'Paid', lastPayment: '2026-06-02' }] },
  { id: 'STU007', rollNumber: '2526007', name: 'Rahul Verma', grade: '9', section: 'A', dateOfBirth: '2011-08-25', gender: 'Male', bloodGroup: 'B-', address: 'Secunderabad, Hyderabad', admissionDate: '2019-06-04', healthRecord: 'No known allergies.', status: 'Active', studentLoginId: '2526007', studentPassword: '2526007', parentLoginId: 'P2526007', parentPassword: 'P2526007', father: { name: 'Sunil Verma', occupation: 'Teacher', contact: '+91 95555 66666', email: 'sunil.verma@gmail.com' }, mother: { name: 'Neeta Verma', occupation: 'Nurse', contact: '+91 96666 77777', email: 'neeta.verma@gmail.com' }, guardian: null, busRoute: 'Route 3 - Banjara Hills', busNumber: 'AP 09 AB 3333', feesCategory: 'Staff Ward', previousGrade: '8', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [] },
  { id: 'STU008', rollNumber: '2526008', name: 'Divya Krishnan', grade: 'LKG', section: 'A', dateOfBirth: '2021-01-10', gender: 'Female', bloodGroup: 'O+', address: 'Himayatnagar, Hyderabad', admissionDate: '2025-06-01', healthRecord: 'No known allergies.', status: 'Active', studentLoginId: '2526008', studentPassword: '2526008', parentLoginId: 'P2526008', parentPassword: 'P2526008', father: { name: 'Anand Krishnan', occupation: 'Architect', contact: '+91 97777 88888', email: 'anand.krishnan@gmail.com' }, mother: { name: 'Lakshmi Krishnan', occupation: 'Designer', contact: '+91 98888 99999', email: 'lakshmi.krishnan@gmail.com' }, guardian: null, busRoute: 'Route 5 - Himayatnagar', busNumber: 'AP 09 AB 5555', feesCategory: 'Regular', previousGrade: '-', promotedOn: '', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [] },
  { id: 'STU009', rollNumber: '2526009', name: 'Aditya Singh', grade: '10', section: 'B', dateOfBirth: '2010-06-03', gender: 'Male', bloodGroup: 'A+', address: 'Begumpet, Hyderabad', admissionDate: '2018-06-02', healthRecord: 'No known allergies.', status: 'Active', studentLoginId: '2526009', studentPassword: '2526009', parentLoginId: 'P2526009', parentPassword: 'P2526009', father: { name: 'Rajesh Singh', occupation: 'Government Officer', contact: '+91 90000 11111', email: 'rajesh.singh@gmail.com' }, mother: { name: 'Meera Singh', occupation: 'Homemaker', contact: '+91 90001 22222', email: 'meera.singh@gmail.com' }, guardian: null, busRoute: 'Route 4 - Secunderabad', busNumber: 'AP 09 AB 4444', feesCategory: 'Regular', previousGrade: '9', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [] },
  { id: 'STU010', rollNumber: '2526010', name: 'Ananya Das', grade: '3', section: 'C', dateOfBirth: '2016-12-19', gender: 'Female', bloodGroup: 'AB-', address: 'Nampally, Hyderabad', admissionDate: '2023-06-03', healthRecord: 'No known allergies.', status: 'Active', studentLoginId: '2526010', studentPassword: '2526010', parentLoginId: 'P2526010', parentPassword: 'P2526010', father: { name: 'Arnab Das', occupation: 'Marketing Lead', contact: '+91 90002 33333', email: 'arnab.das@gmail.com' }, mother: { name: 'Piya Das', occupation: 'Homemaker', contact: '+91 90003 44444', email: 'piya.das@gmail.com' }, guardian: null, busRoute: 'Route 1 - Jubilee Hills', busNumber: 'AP 09 AB 1111', feesCategory: 'Regular', previousGrade: '2', promotedOn: '2026-04-01', dropoutDate: '', dropoutReason: '', rejoinDate: '', passoutDate: '', passoutYear: '', results: [], achievements: [], fees: [] },
]

const emptyStudent = {
  rollNumber: '2526011',
  name: '',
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
  busRoute: 'Route 1 - Jubilee Hills',
  busNumber: 'AP 09 AB 1111',
  feesCategory: 'Regular',
  photoUrl: '',
}

function badgeType(value = '') {
  if (['Active', 'Paid', 'A+', 'A'].includes(value)) return 'success'
  if (['Dropout', 'Overdue', 'F'].includes(value)) return 'danger'
  if (['Pending', 'Scholarship', 'Staff Ward'].includes(value)) return 'warning'
  return 'neutral'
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

function normalizeStudent(student) {
  return {
    ...student,
    results: (student.results || []).map((result) => normalizeExamRecord(result, student)),
    fees: (student.fees || []).map(normalizeFeeRecord),
  }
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
  const { showToast } = useOutletContext()
  const [students, setStudents] = useState(() => initialStudents.map(normalizeStudent))
  const [globalAchievements, setGlobalAchievements] = useState(() => getAchievements())
  const [sharedExamMarks, setSharedExamMarks] = useState(() => getExamMarks())
  const [search, setSearch] = useState('')
  const [gradeFilter, setGradeFilter] = useState('All')
  const [sectionFilter, setSectionFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [genderFilter, setGenderFilter] = useState('All')
  const [feeFilter, setFeeFilter] = useState('All')
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [activeTab, setActiveTab] = useState('Personal Info')
  const [showCredentials, setShowCredentials] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [csvOpen, setCsvOpen] = useState(false)
  const [promotionOpen, setPromotionOpen] = useState(false)
  const [promotionStep, setPromotionStep] = useState(1)
  const [promotedYear, setPromotedYear] = useState('')
  const [exceptions, setExceptions] = useState([])
  const [exceptionSearch, setExceptionSearch] = useState('')
  const [moreRowId, setMoreRowId] = useState(null)
  const [studentDraft, setStudentDraft] = useState(emptyStudent)
  const [examDraft, setExamDraft] = useState({
    examName: '',
    examType: 'Unit Test',
    examDate: '2026-06-11',
    subjectRows: [{ subject: 'Mathematics', maxMarks: 50, marksObtained: '', remarks: '' }],
  })
  const [achievementDraft, setAchievementDraft] = useState({ title: '', category: 'Academic', date: '2026-06-11', description: '' })
  const [paymentFeeId, setPaymentFeeId] = useState(null)
  const [paymentDraft, setPaymentDraft] = useState({ amount: '', paidDate: '2026-06-11', paidTime: '10:00', method: 'Cash', reference: '', notes: '' })

  useEffect(() => subscribeToAchievements((records) => setGlobalAchievements([...records])), [])
  useEffect(() => subscribeToExamMarks((records) => setSharedExamMarks([...records])), [])

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesSearch = !query || `${student.name} ${student.rollNumber} ${student.father.name} ${student.mother.name} ${student.father.contact}`.toLowerCase().includes(query)
      const matchesGrade = gradeFilter === 'All' || student.grade === gradeFilter
      const matchesSection = sectionFilter === 'All' || student.section === sectionFilter
      const matchesStatus = statusFilter === 'All' || student.status === statusFilter
      const matchesGender = genderFilter === 'All' || student.gender === genderFilter
      const matchesFee = feeFilter === 'All' || student.feesCategory === feeFilter
      return matchesSearch && matchesGrade && matchesSection && matchesStatus && matchesGender && matchesFee
    }).sort((first, second) => (
      gradeOrder(first.grade) - gradeOrder(second.grade)
      || first.section.localeCompare(second.section)
      || String(first.rollNumber).localeCompare(String(second.rollNumber), undefined, { numeric: true })
      || first.name.localeCompare(second.name)
    ))
  }, [feeFilter, genderFilter, gradeFilter, search, sectionFilter, statusFilter, students])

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

  const updateDraft = (key, value) => {
    setStudentDraft((current) => {
      const next = { ...current, [key]: value }
      if (key === 'rollNumber') {
        next.studentLoginId = value
        next.studentPassword = value
        next.parentLoginId = `P${value}`
        next.parentPassword = `P${value}`
      }
      return next
    })
  }

  const saveStudent = () => {
    if (!studentDraft.name.trim() || !studentDraft.dateOfBirth || !studentDraft.fatherContact.trim()) {
      showToast('Student name, date of birth, and at least father contact are required.', 'warning')
      return
    }

    const student = {
      id: `STU${String(students.length + 1).padStart(3, '0')}`,
      rollNumber: studentDraft.rollNumber,
      name: studentDraft.name,
      grade: studentDraft.grade,
      section: studentDraft.section,
      dateOfBirth: studentDraft.dateOfBirth,
      gender: studentDraft.gender,
      bloodGroup: studentDraft.bloodGroup,
      address: studentDraft.address,
      photoUrl: studentDraft.photoUrl,
      admissionDate: studentDraft.admissionDate,
      healthRecord: studentDraft.healthRecord,
      status: studentDraft.status,
      studentLoginId: studentDraft.rollNumber,
      studentPassword: studentDraft.rollNumber,
      parentLoginId: `P${studentDraft.rollNumber}`,
      parentPassword: `P${studentDraft.rollNumber}`,
      father: { name: studentDraft.fatherName, occupation: studentDraft.fatherOccupation, contact: studentDraft.fatherContact, email: studentDraft.fatherEmail },
      mother: { name: studentDraft.motherName, occupation: studentDraft.motherOccupation, contact: studentDraft.motherContact, email: studentDraft.motherEmail },
      guardian: studentDraft.guardianName ? { name: studentDraft.guardianName, relation: studentDraft.guardianRelation, contact: studentDraft.guardianContact, email: studentDraft.guardianEmail } : null,
      busRoute: studentDraft.busRoute,
      busNumber: studentDraft.busNumber,
      feesCategory: studentDraft.feesCategory,
      previousGrade: '',
      promotedOn: '',
      promotedAt: '',
      dropoutDate: '',
      dropoutAt: '',
      dropoutReason: '',
      rejoinDate: '',
      rejoinAt: '',
      passoutDate: '',
      passoutAt: '',
      passoutYear: '',
      results: [],
      achievements: [],
      fees: [],
    }

    setStudents((current) => [...current, student])
    setStudentDraft({ ...emptyStudent, rollNumber: String(Number(studentDraft.rollNumber) + 1) })
    setAddOpen(false)
    showToast('Student added and credentials generated', 'success')
  }

  const updateStudent = (id, updater) => {
    setStudents((current) => current.map((student) => (student.id === id ? updater(student) : student)))
    setSelectedStudent((current) => (current?.id === id ? updater(current) : current))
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
      paidDate: '2026-06-11',
      paidTime: '10:00',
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
            paidDate: paymentDraft.paidDate,
            paidTime: paymentDraft.paidTime,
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

  const importCsv = () => {
    setCsvOpen(false)
    showToast('5 students imported successfully', 'success')
  }

  const selectedPaymentFee = selectedStudent?.fees.find((fee) => fee.id === paymentFeeId)

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Students" subtitle="Manage student records, parent details, credentials, reports, achievements, fees, and promotion" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Students" value={students.length} icon={Users} color="blue" />
        <StatCard title="Active" value={students.filter((student) => student.status === 'Active').length} icon={UserCheck} color="emerald" />
        <StatCard title="Dropout" value={students.filter((student) => student.status === 'Dropout').length} icon={UserX} color="amber" />
        <StatCard title="Scholarship / Staff Ward" value={students.filter((student) => student.feesCategory !== 'Regular').length} icon={FileText} color="violet" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(320px,1fr)_repeat(5,minmax(130px,170px))] xl:items-end">
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
              <SearchBar value={search} onChange={setSearch} placeholder="Search student, roll number, or parent name" />
            </label>
            {[
              ['Grade', gradeFilter, setGradeFilter, ['All', ...grades]],
              ['Section', sectionFilter, setSectionFilter, ['All', ...sections]],
              ['Status', statusFilter, setStatusFilter, ['All', 'Active', 'Dropout', 'Passout', 'Inactive']],
              ['Gender', genderFilter, setGenderFilter, ['All', 'Male', 'Female']],
              ['Fees', feeFilter, setFeeFilter, ['All', 'Regular', 'Scholarship', 'Staff Ward']],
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
        <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <p className="text-sm text-slate-400">Showing {filteredStudents.length} of {students.length} students</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setAddOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              <Plus size={16} />
              Add Student
            </button>
            <button type="button" onClick={() => setCsvOpen(true)} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">
              <Upload size={16} />
              Bulk Import CSV
            </button>
            <button type="button" disabled={Boolean(promotedYear)} onClick={() => setPromotionOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:bg-slate-600">
              <Check size={16} />
              {promotedYear ? `Promoted ${promotedYear}` : 'Promote All Students'}
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {filteredStudents.length ? (
          <DataTable columns={['Photo', 'Roll No', 'Student Name', 'Grade & Section', 'Parent Name', 'Contact', 'Bus Route', 'Fees Category', 'Status', 'Actions']} minWidth="1180px">
            {filteredStudents.map((student) => (
              <tr key={student.id} className="border-t border-slate-700">
                <td className="py-3 pr-4">
                  <AvatarPreview name={student.name} photoUrl={student.photoUrl} />
                </td>
                <td className="py-3 pr-4 font-semibold text-slate-100">{student.rollNumber}</td>
                <td className="py-3 pr-4">
                  <button type="button" onClick={() => { setSelectedStudent(student); setActiveTab('Personal Info') }} className="font-semibold text-blue-300 hover:text-blue-200">{student.name}</button>
                </td>
                <td className="py-3 pr-4 text-slate-300">{student.grade} - {student.section}</td>
                <td className="py-3 pr-4 text-slate-300">{student.father.name}</td>
                <td className="py-3 pr-4 text-slate-300">{student.father.contact}</td>
                <td className="py-3 pr-4 text-slate-300">{student.busRoute}</td>
                <td className="py-3 pr-4"><Badge label={student.feesCategory} type={badgeType(student.feesCategory)} /></td>
                <td className="py-3 pr-4"><Badge label={student.status} type={badgeType(student.status)} /></td>
                <td className="py-3">
                  <div className="relative flex gap-2">
                    <button type="button" onClick={() => { setSelectedStudent(student); setActiveTab('Personal Info') }} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700" aria-label="View">
                      <Eye size={15} />
                    </button>
                    <button type="button" onClick={() => { setStudentDraft({ ...emptyStudent, ...student, fatherName: student.father.name, fatherOccupation: student.father.occupation, fatherContact: student.father.contact, fatherEmail: student.father.email, motherName: student.mother.name, motherOccupation: student.mother.occupation, motherContact: student.mother.contact, motherEmail: student.mother.email }); setAddOpen(true) }} className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-500/10" aria-label="Edit">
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
            ))}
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
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {[
                    ['Name', selectedStudent.name],
                    ['Roll Number', selectedStudent.rollNumber],
                    ['Date of Birth', selectedStudent.dateOfBirth],
                    ['Gender', selectedStudent.gender],
                    ['Blood Group', selectedStudent.bloodGroup],
                    ['Grade / Section', `${selectedStudent.grade} - ${selectedStudent.section}`],
                    ['Admission Date', selectedStudent.admissionDate],
                    ['Status', selectedStudent.status],
                    ['Address', selectedStudent.address],
                    ['Health Record', selectedStudent.healthRecord],
                    ['Bus Route', selectedStudent.busRoute],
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
                        <DataTable columns={['Date', 'Time', 'Amount', 'Method', 'Reference', 'Received By']} minWidth="760px">
                          {fee.payments.map((payment) => (
                            <tr key={payment.id} className="border-t border-slate-700">
                              <td className="py-3 pr-4 text-slate-300">{payment.paidDate}</td>
                              <td className="py-3 pr-4 text-slate-300">{payment.paidTime}</td>
                              <td className="py-3 pr-4 font-semibold text-slate-100">₹{payment.amount}</td>
                              <td className="py-3 pr-4 text-slate-300">{payment.method}</td>
                              <td className="py-3 pr-4 text-slate-400">{payment.reference || '-'}</td>
                              <td className="py-3 pr-4 text-slate-300">{payment.receivedBy}</td>
                            </tr>
                          ))}
                        </DataTable>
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
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <InfoCard label="Total Fee" value={`₹${selectedPaymentFee.totalAmount}`} />
              <InfoCard label="Paid" value={`₹${selectedPaymentFee.totalPaid}`} />
              <InfoCard label="Pending" value={`₹${selectedPaymentFee.totalPending}`} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Amount">
                <input className={inputClass(true)} type="number" value={paymentDraft.amount} onChange={(event) => setPaymentDraft((current) => ({ ...current, amount: event.target.value }))} />
              </Field>
              <Field label="Paid Date">
                <input className={inputClass(true)} type="date" value={paymentDraft.paidDate} onChange={(event) => setPaymentDraft((current) => ({ ...current, paidDate: event.target.value }))} />
              </Field>
              <Field label="Paid Time">
                <input className={inputClass(true)} type="time" value={paymentDraft.paidTime} onChange={(event) => setPaymentDraft((current) => ({ ...current, paidTime: event.target.value }))} />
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

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Student & Generate Credentials" size="xl">
        <div className="space-y-5">
          <PhotoField
            name={studentDraft.name}
            value={studentDraft.photoUrl}
            onChange={(value) => updateDraft('photoUrl', value)}
          />
          {[
            ['Student Information', ['name', 'rollNumber', 'dateOfBirth', 'gender', 'bloodGroup', 'address', 'healthRecord', 'admissionDate', 'grade', 'section', 'feesCategory', 'busRoute']],
            ['Father Information', ['fatherName', 'fatherOccupation', 'fatherContact', 'fatherEmail']],
            ['Mother Information', ['motherName', 'motherOccupation', 'motherContact', 'motherEmail']],
            ['Guardian Optional', ['guardianName', 'guardianRelation', 'guardianContact', 'guardianEmail']],
          ].map(([sectionTitle, keys]) => (
            <section key={sectionTitle}>
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">{sectionTitle}</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {keys.map((key) => (
                  <Field key={key} label={key.replace(/([A-Z])/g, ' $1')}>
                    {key === 'address' || key === 'healthRecord' ? (
                      <textarea className={textareaClass} value={studentDraft[key] || ''} onChange={(event) => updateDraft(key, event.target.value)} />
                    ) : ['grade'].includes(key) ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}>{grades.map((option) => <option key={option}>{option}</option>)}</select>
                    ) : ['section'].includes(key) ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}>{sections.map((option) => <option key={option}>{option}</option>)}</select>
                    ) : key === 'gender' ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}><option>Male</option><option>Female</option><option>Other</option></select>
                    ) : key === 'bloodGroup' ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}>{bloodGroups.map((option) => <option key={option}>{option}</option>)}</select>
                    ) : key === 'feesCategory' ? (
                      <select className={inputClass(true)} value={studentDraft[key]} onChange={(event) => updateDraft(key, event.target.value)}><option>Regular</option><option>Scholarship</option><option>Staff Ward</option></select>
                    ) : (
                      <input className={inputClass(true)} type={key.includes('Date') ? 'date' : 'text'} value={studentDraft[key] || ''} onChange={(event) => updateDraft(key, event.target.value)} />
                    )}
                  </Field>
                ))}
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
          <button type="button" onClick={() => setAddOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveStudent} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Add Student & Generate Credentials</button>
        </div>
      </Modal>

      <Modal isOpen={csvOpen} onClose={() => setCsvOpen(false)} title="Bulk CSV Import" size="lg">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-400">Download the CSV template, fill in student and parent details, add optional photoUrl/photo file reference, and upload. This simulation previews the first five rows before import.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => showToast('CSV template download simulated', 'info')} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">
              <Download size={16} />
              Download Template
            </button>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              <Upload size={16} />
              Upload CSV
              <input type="file" accept=".csv" className="hidden" />
            </label>
          </div>
          <DataTable columns={['Roll No', 'Name', 'Grade', 'Section', 'Father', 'Contact']} minWidth="720px">
            {initialStudents.slice(0, 5).map((student) => (
              <tr key={student.id} className="border-t border-slate-700">
                <td className="py-3">{student.rollNumber}</td>
                <td>{student.name}</td>
                <td>{student.grade}</td>
                <td>{student.section}</td>
                <td>{student.father.name}</td>
                <td>{student.father.contact}</td>
              </tr>
            ))}
          </DataTable>
          <button type="button" onClick={importCsv} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Import Students</button>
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
    </div>
  )
}
