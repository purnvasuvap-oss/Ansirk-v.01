import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { BarChart2, Eye, FileText, GraduationCap, Plus, Upload } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { addStudentExamMarks, getExamMarks, subscribeToExamMarks } from '../../data/resultsStore'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const classOptions = ['All', '6A', '7A', '8B', '9A', '10A']
const examTypes = ['Internal Exam', 'Midterm Exam', 'Semi Final Exam', 'Final Exam', 'Promotion Exam']
const subjects = ['Mathematics', 'Science', 'Social Studies', 'English', 'Telugu', 'Hindi', 'Computer Science']
const sampleClassStudents = {
  '6A': [
    { studentId: 'STU011', studentName: 'Aarav Reddy', rollNumber: '2526011', className: '6', section: 'A' },
    { studentId: 'STU012', studentName: 'Diya Sharma', rollNumber: '2526012', className: '6', section: 'A' },
  ],
  '7A': [
    { studentId: 'STU001', studentName: 'Arjun Reddy', rollNumber: '2526001', className: '7', section: 'A' },
    { studentId: 'STU002', studentName: 'Meena Sharma', rollNumber: '2526002', className: '7', section: 'A' },
  ],
  '8B': [
    { studentId: 'STU003', studentName: 'Kiran Kumar', rollNumber: '2526003', className: '8', section: 'B' },
  ],
  '10A': [
    { studentId: 'STU004', studentName: 'Priya Nair', rollNumber: '2526004', className: '10', section: 'A' },
  ],
}

const initialExams = [
  {
    id: 'EXM001',
    name: 'Midterm Exam 2026',
    examType: 'Midterm Exam',
    className: '7A',
    examWindow: '2026-09-10 to 2026-09-18',
    students: 42,
    uploadedBy: 'Principal Office',
    status: 'Published',
    promotionReady: 'No',
    subjects: [
      { subject: 'Mathematics', testDate: '2026-09-10', maxMarks: 80, classAverage: 68, highest: 79, passCount: 39, needsReview: 3, teacher: 'Naveen Kumar' },
      { subject: 'Science', testDate: '2026-09-12', maxMarks: 80, classAverage: 64, highest: 78, passCount: 37, needsReview: 5, teacher: 'Farah Khan' },
      { subject: 'English', testDate: '2026-09-14', maxMarks: 80, classAverage: 71, highest: 80, passCount: 41, needsReview: 1, teacher: 'Mary Joseph' },
      { subject: 'Telugu', testDate: '2026-09-16', maxMarks: 80, classAverage: 66, highest: 77, passCount: 38, needsReview: 4, teacher: 'Anitha Rao' },
    ],
  },
  {
    id: 'EXM002',
    name: 'Final Exam 2026',
    examType: 'Final Exam',
    className: '10A',
    examWindow: '2026-03-04 to 2026-03-22',
    students: 38,
    uploadedBy: 'Exam Cell',
    status: 'Review',
    promotionReady: 'Yes',
    subjects: [
      { subject: 'Mathematics', testDate: '2026-03-04', maxMarks: 100, classAverage: 74, highest: 98, passCount: 35, needsReview: 3, teacher: 'Naveen Kumar' },
      { subject: 'Science', testDate: '2026-03-08', maxMarks: 100, classAverage: 72, highest: 96, passCount: 34, needsReview: 4, teacher: 'Farah Khan' },
      { subject: 'Social Studies', testDate: '2026-03-12', maxMarks: 100, classAverage: 78, highest: 95, passCount: 37, needsReview: 1, teacher: 'Anil Rao' },
      { subject: 'English', testDate: '2026-03-16', maxMarks: 100, classAverage: 81, highest: 97, passCount: 38, needsReview: 0, teacher: 'Mary Joseph' },
    ],
  },
  {
    id: 'EXM003',
    name: 'Internal Assessment Cycle 1',
    examType: 'Internal Exam',
    className: '6A',
    examWindow: '2026-07-01 to 2026-07-07',
    students: 44,
    uploadedBy: 'Academic Coordinator',
    status: 'Draft',
    promotionReady: 'No',
    subjects: [
      { subject: 'Mathematics', testDate: '2026-07-01', maxMarks: 40, classAverage: 31, highest: 39, passCount: 42, needsReview: 2, teacher: 'Naveen Kumar' },
      { subject: 'Science', testDate: '2026-07-03', maxMarks: 40, classAverage: 29, highest: 38, passCount: 40, needsReview: 4, teacher: 'Farah Khan' },
    ],
  },
]

function badgeType(value = '') {
  if (['Published', 'Yes'].includes(value)) return 'success'
  if (['Review', 'Draft', 'No'].includes(value)) return 'warning'
  if (['Blocked'].includes(value)) return 'danger'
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

function examSummary(exam) {
  const totalMax = exam.subjects.reduce((sum, subject) => sum + Number(subject.maxMarks || 0), 0)
  const average = exam.subjects.length
    ? Math.round(exam.subjects.reduce((sum, subject) => sum + Number(subject.classAverage || 0), 0) / exam.subjects.length)
    : 0
  const reviewCount = exam.subjects.reduce((sum, subject) => sum + Number(subject.needsReview || 0), 0)
  return { totalMax, average, reviewCount }
}

function buildStudentMarksFromExam(exam, source) {
  const classStudents = sampleClassStudents[exam.className] || []
  return classStudents.map((student, studentIndex) => ({
    ...student,
    examName: exam.name,
    examType: exam.examType,
    examDate: exam.examWindow.split(' to ').pop() || '2026-06-11',
    examWindow: exam.examWindow,
    uploadedBy: exam.uploadedBy,
    uploadDate: '2026-06-11',
    uploadSource: source,
    subjects: exam.subjects.map((subject, subjectIndex) => ({
      subject: subject.subject,
      maxMarks: subject.maxMarks,
      marksObtained: Math.max(0, Math.min(Number(subject.maxMarks || 0), Number(subject.classAverage || 0) + 4 - studentIndex * 3 - subjectIndex)),
      remarks: `${source} mapped from ${subject.teacher}`,
    })),
  }))
}

export default function Results() {
  const { showToast } = useOutletContext()
  const [exams, setExams] = useState(initialExams)
  const [studentMarks, setStudentMarks] = useState(() => getExamMarks())
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('All')
  const [typeFilter, setTypeFilter] = useState('All')
  const [selectedExam, setSelectedExam] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importDraft, setImportDraft] = useState({
    source: 'CSV File',
    examName: 'Imported Midterm Marks',
    examType: 'Midterm Exam',
    className: '7A',
    examWindow: '2026-09-10 to 2026-09-18',
    uploadedBy: 'Exam Cell',
    googleSheetUrl: '',
  })
  const [draft, setDraft] = useState({
    name: '',
    examType: 'Midterm Exam',
    className: '7A',
    examWindow: '',
    students: '',
    uploadedBy: 'Exam Cell',
    status: 'Draft',
    promotionReady: 'No',
    subjectRows: [{ subject: 'Mathematics', testDate: '2026-06-11', maxMarks: 80, classAverage: '', highest: '', passCount: '', needsReview: '', teacher: '' }],
  })

  useEffect(() => subscribeToExamMarks((records) => setStudentMarks([...records])), [])

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase()
    return exams.filter((exam) => {
      const matchesSearch = !query || `${exam.name} ${exam.examType} ${exam.className} ${exam.uploadedBy}`.toLowerCase().includes(query)
      const matchesClass = classFilter === 'All' || exam.className === classFilter
      const matchesType = typeFilter === 'All' || exam.examType === typeFilter
      return matchesSearch && matchesClass && matchesType
    })
  }, [classFilter, exams, search, typeFilter])

  const totals = exams.reduce((summary, exam) => {
    const { reviewCount } = examSummary(exam)
    return {
      exams: summary.exams + 1,
      subjects: summary.subjects + exam.subjects.length,
      review: summary.review + reviewCount,
      promotionReady: summary.promotionReady + (exam.promotionReady === 'Yes' ? 1 : 0),
    }
  }, { exams: 0, subjects: 0, review: 0, promotionReady: 0 })

  const updateSubjectRow = (index, key, value) => {
    setDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((subject, subjectIndex) => (subjectIndex === index ? { ...subject, [key]: value } : subject)),
    }))
  }

  const addSubjectRow = () => {
    setDraft((current) => ({
      ...current,
      subjectRows: [...current.subjectRows, { subject: 'Mathematics', testDate: '2026-06-11', maxMarks: 80, classAverage: '', highest: '', passCount: '', needsReview: '', teacher: '' }],
    }))
  }

  const removeSubjectRow = (index) => {
    setDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.length === 1 ? current.subjectRows : current.subjectRows.filter((_, subjectIndex) => subjectIndex !== index),
    }))
  }

  const saveExam = () => {
    if (!draft.name.trim() || !draft.examWindow.trim()) {
      showToast('Exam name and exam window are required.', 'warning')
      return
    }

    const subjectsToSave = draft.subjectRows.filter((subject) => subject.subject && subject.teacher).map((subject) => ({
      ...subject,
      maxMarks: Number(subject.maxMarks || 0),
      classAverage: Number(subject.classAverage || 0),
      highest: Number(subject.highest || 0),
      passCount: Number(subject.passCount || 0),
      needsReview: Number(subject.needsReview || 0),
    }))
    if (!subjectsToSave.length) {
      showToast('Add at least one subject test row with assigned teacher.', 'warning')
      return
    }

    const exam = {
      id: `EXM${Date.now()}`,
      name: draft.name,
      examType: draft.examType,
      className: draft.className,
      examWindow: draft.examWindow,
      students: Number(draft.students || 0),
      uploadedBy: draft.uploadedBy,
      status: draft.status,
      promotionReady: draft.promotionReady,
      subjects: subjectsToSave,
    }
    setExams((current) => [exam, ...current])
    addStudentExamMarks(buildStudentMarksFromExam(exam, 'Manual management entry'))
    setDraft({
      name: '',
      examType: 'Midterm Exam',
      className: '7A',
      examWindow: '',
      students: '',
      uploadedBy: 'Exam Cell',
      status: 'Draft',
      promotionReady: 'No',
      subjectRows: [{ subject: 'Mathematics', testDate: '2026-06-11', maxMarks: 80, classAverage: '', highest: '', passCount: '', needsReview: '', teacher: '' }],
    })
    setAddOpen(false)
    showToast('Exam result set created and sample student marks linked.', 'success')
  }

  const importMarks = () => {
    if (!importDraft.examName.trim() || !importDraft.examWindow.trim()) {
      showToast('Exam name and window are required for import.', 'warning')
      return
    }

    const importedSubjects = subjects.slice(0, 4).map((subject, index) => ({
      subject,
      testDate: importDraft.examWindow.split(' to ')[0] || '2026-06-11',
      maxMarks: importDraft.examType === 'Final Exam' ? 100 : 80,
      classAverage: 62 + index * 3,
      highest: importDraft.examType === 'Final Exam' ? 96 - index : 78 - index,
      passCount: 38 - index,
      needsReview: 2 + index,
      teacher: ['Naveen Kumar', 'Farah Khan', 'Mary Joseph', 'Anitha Rao'][index],
    }))
    const exam = {
      id: `EXM${Date.now()}`,
      name: importDraft.examName,
      examType: importDraft.examType,
      className: importDraft.className,
      examWindow: importDraft.examWindow,
      students: sampleClassStudents[importDraft.className]?.length || 0,
      uploadedBy: importDraft.uploadedBy,
      status: 'Review',
      promotionReady: importDraft.examType === 'Final Exam' ? 'Yes' : 'No',
      subjects: importedSubjects,
    }
    setExams((current) => [exam, ...current])
    addStudentExamMarks(buildStudentMarksFromExam(exam, importDraft.source))
    setImportOpen(false)
    showToast(`${importDraft.source} imported and linked to student profiles.`, 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Results & Exams" subtitle="Manage exam result sets, subject test collections, class averages, promotion readiness, and bulk marks imports" action={{ label: 'Add Exam Set', icon: Plus, onClick: () => setAddOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Exam Sets" value={totals.exams} icon={FileText} color="blue" />
        <StatCard title="Subject Tests" value={totals.subjects} icon={BarChart2} color="emerald" />
        <StatCard title="Needs Review" value={totals.review} icon={Eye} color="amber" />
        <StatCard title="Student Mark Records" value={studentMarks.length} icon={GraduationCap} color="violet" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_190px_220px_auto] xl:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search Exams</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search exam, class, type, or uploader" />
          </label>
          <Field label="Class">
            <select className={inputClass(true)} value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>{classOptions.map((item) => <option key={item}>{item}</option>)}</select>
          </Field>
          <Field label="Exam Type">
            <select className={inputClass(true)} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              {['All', ...examTypes].map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <button type="button" onClick={() => setImportOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            <Upload size={16} />
            Import Marks
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {filteredExams.length ? (
          <DataTable columns={['Exam', 'Class', 'Window', 'Subjects', 'Class Avg', 'Review', 'Promotion', 'Status', 'Actions']} minWidth="1180px">
            {filteredExams.map((exam) => {
              const summary = examSummary(exam)
              return (
                <tr key={exam.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-100">{exam.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{exam.examType} | Uploaded by {exam.uploadedBy}</p>
                  </td>
                  <td className="py-3 pr-4 text-slate-300">{exam.className}</td>
                  <td className="py-3 pr-4 text-slate-300">{exam.examWindow}</td>
                  <td className="py-3 pr-4 text-slate-300">{exam.subjects.length}</td>
                  <td className="py-3 pr-4 text-slate-300">{summary.average}%</td>
                  <td className="py-3 pr-4 text-slate-300">{summary.reviewCount}</td>
                  <td className="py-3 pr-4"><Badge label={exam.promotionReady} type={badgeType(exam.promotionReady)} /></td>
                  <td className="py-3 pr-4"><Badge label={exam.status} type={badgeType(exam.status)} /></td>
                  <td className="py-3">
                    <button type="button" onClick={() => setSelectedExam(exam)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"><Eye size={15} /> View Subjects</button>
                  </td>
                </tr>
              )
            })}
          </DataTable>
        ) : (
          <EmptyState icon={FileText} title="No exam result sets" subtitle="Add an exam set or change filters." />
        )}
      </section>

      <Modal isOpen={Boolean(selectedExam)} onClose={() => setSelectedExam(null)} title={selectedExam ? selectedExam.name : 'Exam Subjects'} size="xl">
        {selectedExam && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Class</p>
                <p className="mt-1 text-lg font-bold text-slate-100">{selectedExam.className}</p>
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Students</p>
                <p className="mt-1 text-lg font-bold text-slate-100">{selectedExam.students}</p>
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Exam Type</p>
                <p className="mt-1 text-lg font-bold text-slate-100">{selectedExam.examType}</p>
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Promotion Ready</p>
                <p className="mt-1 text-lg font-bold text-slate-100">{selectedExam.promotionReady}</p>
              </div>
            </div>
            <DataTable columns={['Subject Test', 'Date', 'Max Marks', 'Class Average', 'Highest', 'Passed', 'Needs Review', 'Teacher']} minWidth="1020px">
              {selectedExam.subjects.map((subject) => (
                <tr key={`${selectedExam.id}-${subject.subject}`} className="border-t border-slate-700">
                  <td className="py-3 pr-4 font-semibold text-slate-100">{subject.subject}</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.testDate}</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.maxMarks}</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.classAverage}%</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.highest}</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.passCount}</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.needsReview}</td>
                  <td className="py-3 pr-4 text-slate-300">{subject.teacher}</td>
                </tr>
              ))}
            </DataTable>
          </div>
        )}
      </Modal>

      <Modal isOpen={importOpen} onClose={() => setImportOpen(false)} title="Import Exam Marks" size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Import Source">
              <select className={inputClass(true)} value={importDraft.source} onChange={(event) => setImportDraft((current) => ({ ...current, source: event.target.value }))}>
                {['CSV File', 'Excel Sheet', 'Google Sheet'].map((source) => <option key={source}>{source}</option>)}
              </select>
            </Field>
            <Field label="Exam Name"><input className={inputClass(true)} value={importDraft.examName} onChange={(event) => setImportDraft((current) => ({ ...current, examName: event.target.value }))} /></Field>
            <Field label="Exam Type"><select className={inputClass(true)} value={importDraft.examType} onChange={(event) => setImportDraft((current) => ({ ...current, examType: event.target.value }))}>{examTypes.map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Class"><select className={inputClass(true)} value={importDraft.className} onChange={(event) => setImportDraft((current) => ({ ...current, className: event.target.value }))}>{classOptions.slice(1).map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Exam Window"><input className={inputClass(true)} value={importDraft.examWindow} onChange={(event) => setImportDraft((current) => ({ ...current, examWindow: event.target.value }))} /></Field>
            <Field label="Uploaded By"><input className={inputClass(true)} value={importDraft.uploadedBy} onChange={(event) => setImportDraft((current) => ({ ...current, uploadedBy: event.target.value }))} /></Field>
            {importDraft.source === 'Google Sheet' ? (
              <Field label="Google Sheet Link"><input className={inputClass(true)} value={importDraft.googleSheetUrl} onChange={(event) => setImportDraft((current) => ({ ...current, googleSheetUrl: event.target.value }))} placeholder="Paste sheet URL" /></Field>
            ) : (
              <Field label="Upload File"><input className={inputClass(true)} type="file" accept=".csv,.xlsx,.xls" /></Field>
            )}
          </div>
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100">
            Expected columns: student ID, roll number, student name, class, section, exam name, subject, max marks, marks obtained, teacher, remarks. The backend parser can later map the real file into these same student profile records.
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setImportOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={importMarks} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Import & Link Marks</button>
        </div>
      </Modal>

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Exam Result Set" size="xl">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="Exam Name"><input className={inputClass(true)} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></Field>
            <Field label="Exam Type"><select className={inputClass(true)} value={draft.examType} onChange={(event) => setDraft((current) => ({ ...current, examType: event.target.value }))}>{examTypes.map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Class"><select className={inputClass(true)} value={draft.className} onChange={(event) => setDraft((current) => ({ ...current, className: event.target.value }))}>{classOptions.slice(1).map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Exam Window"><input className={inputClass(true)} value={draft.examWindow} onChange={(event) => setDraft((current) => ({ ...current, examWindow: event.target.value }))} placeholder="2026-09-10 to 2026-09-18" /></Field>
            <Field label="Students Count"><input className={inputClass(true)} type="number" value={draft.students} onChange={(event) => setDraft((current) => ({ ...current, students: event.target.value }))} /></Field>
            <Field label="Uploaded By"><input className={inputClass(true)} value={draft.uploadedBy} onChange={(event) => setDraft((current) => ({ ...current, uploadedBy: event.target.value }))} /></Field>
            <Field label="Status"><select className={inputClass(true)} value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>{['Draft', 'Review', 'Published'].map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Promotion Ready"><select className={inputClass(true)} value={draft.promotionReady} onChange={(event) => setDraft((current) => ({ ...current, promotionReady: event.target.value }))}>{['No', 'Yes'].map((item) => <option key={item}>{item}</option>)}</select></Field>
          </div>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Subject Tests Inside This Exam</h3>
              <button type="button" onClick={addSubjectRow} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Add Subject</button>
            </div>
            <div className="space-y-3">
              {draft.subjectRows.map((subject, index) => (
                <div key={index} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-700 bg-slate-900/50 p-3 md:grid-cols-[1fr_150px_repeat(4,120px)_1fr_auto]">
                  <select className={inputClass(true)} value={subject.subject} onChange={(event) => updateSubjectRow(index, 'subject', event.target.value)}>{subjects.map((item) => <option key={item}>{item}</option>)}</select>
                  <input className={inputClass(true)} type="date" value={subject.testDate} onChange={(event) => updateSubjectRow(index, 'testDate', event.target.value)} />
                  <input className={inputClass(true)} type="number" value={subject.maxMarks} onChange={(event) => updateSubjectRow(index, 'maxMarks', event.target.value)} placeholder="Max" />
                  <input className={inputClass(true)} type="number" value={subject.classAverage} onChange={(event) => updateSubjectRow(index, 'classAverage', event.target.value)} placeholder="Avg" />
                  <input className={inputClass(true)} type="number" value={subject.highest} onChange={(event) => updateSubjectRow(index, 'highest', event.target.value)} placeholder="High" />
                  <input className={inputClass(true)} type="number" value={subject.passCount} onChange={(event) => updateSubjectRow(index, 'passCount', event.target.value)} placeholder="Pass" />
                  <input className={inputClass(true)} type="number" value={subject.needsReview} onChange={(event) => updateSubjectRow(index, 'needsReview', event.target.value)} placeholder="Review" />
                  <input className={inputClass(true)} value={subject.teacher} onChange={(event) => updateSubjectRow(index, 'teacher', event.target.value)} placeholder="Teacher" />
                  <button type="button" onClick={() => removeSubjectRow(index)} className="h-11 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Remove</button>
                </div>
              ))}
            </div>
          </section>

          <textarea className={textareaClass} placeholder="Management notes for this exam set, weak areas, and promotion remarks" />
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setAddOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveExam} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Exam Set</button>
        </div>
      </Modal>
    </div>
  )
}
