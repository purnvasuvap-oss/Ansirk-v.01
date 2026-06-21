function gradeFromPercent(percent) {
  if (percent >= 90) return 'A+'
  if (percent >= 80) return 'A'
  if (percent >= 70) return 'B'
  if (percent >= 60) return 'C'
  if (percent >= 50) return 'D'
  return 'F'
}

function normalizeExamMark(record) {
  const subjects = (record.subjects || []).map((subject) => {
    const maxMarks = Number(subject.maxMarks || 0)
    const marksObtained = Number(subject.marksObtained || subject.marks || 0)
    const percent = maxMarks ? (marksObtained / maxMarks) * 100 : 0
    return {
      ...subject,
      maxMarks,
      marksObtained,
      grade: subject.grade || gradeFromPercent(percent),
    }
  })
  const totalMaxMarks = subjects.reduce((sum, subject) => sum + Number(subject.maxMarks || 0), 0)
  const totalMarksObtained = subjects.reduce((sum, subject) => sum + Number(subject.marksObtained || 0), 0)
  const percentage = totalMaxMarks ? Number(((totalMarksObtained / totalMaxMarks) * 100).toFixed(1)) : 0

  return {
    ...record,
    id: record.id || `SMR${Date.now()}${Math.floor(Math.random() * 1000)}`,
    subjects,
    totalMaxMarks,
    totalMarksObtained,
    percentage,
    overallGrade: record.overallGrade || gradeFromPercent(percentage),
    locked: true,
  }
}

let studentExamMarks = [
  normalizeExamMark({
    id: 'SMR001',
    studentId: 'STU001',
    studentName: 'Arjun Reddy',
    rollNumber: '2526001',
    className: '7',
    section: 'A',
    examName: 'Midterm Exam 2026',
    examType: 'Midterm Exam',
    examDate: '2026-09-18',
    examWindow: '2026-09-10 to 2026-09-18',
    uploadedBy: 'Principal Office',
    uploadDate: '2026-06-11',
    uploadSource: 'Management dashboard',
    subjects: [
      { subject: 'Mathematics', maxMarks: 80, marksObtained: 74, remarks: 'Strong performance' },
      { subject: 'Science', maxMarks: 80, marksObtained: 68, remarks: 'Needs revision in diagrams' },
      { subject: 'English', maxMarks: 80, marksObtained: 72, remarks: 'Good writing' },
      { subject: 'Telugu', maxMarks: 80, marksObtained: 69, remarks: 'Steady' },
    ],
  }),
  normalizeExamMark({
    id: 'SMR002',
    studentId: 'STU002',
    studentName: 'Meena Sharma',
    rollNumber: '2526002',
    className: '7',
    section: 'A',
    examName: 'Midterm Exam 2026',
    examType: 'Midterm Exam',
    examDate: '2026-09-18',
    examWindow: '2026-09-10 to 2026-09-18',
    uploadedBy: 'Principal Office',
    uploadDate: '2026-06-11',
    uploadSource: 'Management dashboard',
    subjects: [
      { subject: 'Mathematics', maxMarks: 80, marksObtained: 66, remarks: 'Good' },
      { subject: 'Science', maxMarks: 80, marksObtained: 61, remarks: 'Revise physics numericals' },
      { subject: 'English', maxMarks: 80, marksObtained: 75, remarks: 'Excellent grammar' },
      { subject: 'Telugu', maxMarks: 80, marksObtained: 64, remarks: 'Good' },
    ],
  }),
]

let listeners = []

export function getExamMarks() {
  return studentExamMarks
}

export function getStudentExamMarks(studentId) {
  return studentExamMarks.filter((record) => record.studentId === studentId)
}

export function addStudentExamMarks(records) {
  const normalized = records.map(normalizeExamMark)
  studentExamMarks = [...normalized, ...studentExamMarks]
  listeners.forEach((listener) => listener(studentExamMarks))
  return normalized
}

export function subscribeToExamMarks(listener) {
  listeners.push(listener)
  return () => {
    listeners = listeners.filter((item) => item !== listener)
  }
}
