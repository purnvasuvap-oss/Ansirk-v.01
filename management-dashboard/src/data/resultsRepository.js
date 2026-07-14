import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { ensureFirebaseAuthReady, firebaseDb } from '../lib/firebase'
import { applyMappingsToRow, getFieldCoverage } from './bulkImportService'

function markTablesRef(schoolId) {
  return collection(firebaseDb, 'schools', schoolId, 'markTables')
}

function marksRef(schoolId, tableId) {
  return collection(firebaseDb, 'schools', schoolId, 'markTables', tableId, 'marks')
}

// -- pure grading/total math, shared by manual entry and Excel import --

export function computeSubjectTotal(subject) {
  if (subject.hasComponents) {
    return (subject.components || []).reduce((sum, component) => sum + Number(component.marksObtained || 0), 0)
  }
  return Number(subject.marksObtained || 0)
}

export function computeMarksTotals(subjects = []) {
  const normalizedSubjects = subjects.map((subject) => ({ ...subject, marksObtained: computeSubjectTotal(subject) }))
  const totalMaxMarks = normalizedSubjects.reduce((sum, subject) => sum + Number(subject.maxMarks || 0), 0)
  const totalMarksObtained = normalizedSubjects.reduce((sum, subject) => sum + Number(subject.marksObtained || 0), 0)
  const percentage = totalMaxMarks ? Number(((totalMarksObtained / totalMaxMarks) * 100).toFixed(1)) : 0
  return { subjects: normalizedSubjects, totalMaxMarks, totalMarksObtained, percentage }
}

// Bands are admin-defined at table-creation time; anything below every defined band
// is treated as a fail rather than throwing, since a school's lowest band rarely
// starts exactly at 0.
export function gradeFromScheme(percentage, gradingScheme = []) {
  const band = gradingScheme.find((row) => percentage >= Number(row.minPercent) && percentage <= Number(row.maxPercent))
  if (band) return { grade: band.grade, cgpa: band.cgpa === '' || band.cgpa === null || band.cgpa === undefined ? null : Number(band.cgpa) }
  return { grade: 'Fail', cgpa: 0 }
}

export function normalizeMarksRecord(record, gradingScheme = []) {
  const totals = computeMarksTotals(record.subjects || [])
  const { grade, cgpa } = gradeFromScheme(totals.percentage, gradingScheme)
  return {
    ...record,
    subjects: totals.subjects,
    totalMaxMarks: totals.totalMaxMarks,
    totalMarksObtained: totals.totalMarksObtained,
    percentage: totals.percentage,
    overallGrade: grade,
    cgpa,
  }
}

// -- roster / table structure helpers --

// Unions every tagged {grade,section} pair into one roster snapshot -- resolved once,
// at table-creation time, same permanence principle as Media/Achievements tagging, so
// entry progress ("who's still pending") is based on a fixed list, not a live re-query.
export function resolveMarkTableRoster({ classes = [], students = [] }) {
  const activeStudents = students.filter((student) => student.status === 'Active')
  const matched = new Map()
  classes.forEach(({ grade, section }) => {
    activeStudents
      .filter((student) => student.grade === grade && (!section || student.section === section))
      .forEach((student) => {
        const studentId = student.rollNumber || student.id
        matched.set(studentId, { studentId, studentName: student.name, grade: student.grade, section: student.section })
      })
  })
  return Array.from(matched.values()).sort((first, second) => String(first.studentId).localeCompare(String(second.studentId)))
}

export function buildSubjectKey(label, existingKeys = []) {
  const base = String(label || 'subject').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'subject'
  let key = base
  let suffix = 2
  while (existingKeys.includes(key)) {
    key = `${base}-${suffix}`
    suffix += 1
  }
  return key
}

// -- table CRUD --

export async function fetchMarkTables(schoolId) {
  if (!schoolId) return []
  const snapshot = await getDocs(markTablesRef(schoolId))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function fetchMarkTable(schoolId, tableId) {
  if (!schoolId || !tableId) return null
  const snapshot = await getDoc(doc(firebaseDb, 'schools', schoolId, 'markTables', tableId))
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null
}

export async function createMarkTable(schoolId, table) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()
  const docRef = await addDoc(markTablesRef(schoolId), { ...table, createdAt: serverTimestamp() })
  return docRef.id
}

export async function deleteMarkTable(schoolId, tableId) {
  if (!schoolId || !tableId) throw new Error('School ID and table ID are required.')
  await ensureFirebaseAuthReady()

  const marksSnapshot = await getDocs(marksRef(schoolId, tableId))
  const chunkSize = 100
  for (let start = 0; start < marksSnapshot.docs.length; start += chunkSize) {
    const chunk = marksSnapshot.docs.slice(start, start + chunkSize)
    const batch = writeBatch(firebaseDb)
    chunk.forEach((item) => batch.delete(doc(firebaseDb, 'schools', schoolId, 'markTables', tableId, 'marks', item.id)))
    await batch.commit()
  }

  await deleteDoc(doc(firebaseDb, 'schools', schoolId, 'markTables', tableId))
}

// -- per-student marks CRUD --

export async function fetchMarksForTable(schoolId, tableId) {
  if (!schoolId || !tableId) return []
  const snapshot = await getDocs(marksRef(schoolId, tableId))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

// No collectionGroup query (consistent with every other repository in this app) --
// a school has at most a few dozen mark tables a year, so looping tables and getDoc-ing
// the one doc keyed by studentId per table is cheap and needs no composite index.
export async function fetchStudentReportCards(schoolId, studentId) {
  if (!schoolId || !studentId) return []
  const tables = await fetchMarkTables(schoolId)
  const cards = await Promise.all(tables.map(async (table) => {
    const snapshot = await getDoc(doc(firebaseDb, 'schools', schoolId, 'markTables', table.id, 'marks', studentId))
    if (!snapshot.exists()) return null
    return { tableId: table.id, tableName: table.name, academicYear: table.academicYear, ...snapshot.data() }
  }))
  return cards.filter(Boolean).sort((first, second) => (second.submittedAt?.seconds || 0) - (first.submittedAt?.seconds || 0))
}

// setDoc (not addDoc) since docId = studentId makes this a natural upsert. Once written,
// a record is add-only from the UI's perspective -- corrections go through
// deleteStudentMarks + re-entry, same "locked, delete-to-correct" precedent as Achievements.
export async function saveStudentMarks(schoolId, tableId, record, gradingScheme = []) {
  if (!schoolId || !tableId || !record?.studentId) throw new Error('School ID, table ID, and student are required.')
  await ensureFirebaseAuthReady()
  const normalized = normalizeMarksRecord(record, gradingScheme)
  await setDoc(doc(firebaseDb, 'schools', schoolId, 'markTables', tableId, 'marks', record.studentId), {
    ...normalized,
    submittedAt: serverTimestamp(),
    locked: true,
  })
}

export async function deleteStudentMarks(schoolId, tableId, studentId) {
  if (!schoolId || !tableId || !studentId) throw new Error('School ID, table ID, and student ID are required.')
  await ensureFirebaseAuthReady()
  await deleteDoc(doc(firebaseDb, 'schools', schoolId, 'markTables', tableId, 'marks', studentId))
}

// -- Excel import support --

// Flattens a table's subjects/components into a dynamic field list -- this is what
// makes getColumnMapping/ColumnMappingPreview work for marks import despite having no
// fixed schema (every table's subject list is different).
export function buildMarksImportFields(table) {
  const fields = []
  ;(table?.subjects || []).forEach((subject) => {
    if (subject.hasComponents) {
      (subject.components || []).forEach((component) => {
        fields.push({
          key: `${subject.key}::${component.key}`,
          label: `${subject.label} - ${component.label}`,
          aliases: [`${subject.label} ${component.label}`],
          required: false,
          maxMarks: component.maxMarks,
        })
      })
    } else {
      fields.push({
        key: subject.key,
        label: subject.label,
        aliases: [subject.label],
        required: false,
        maxMarks: subject.maxMarks,
      })
    }
  })
  return fields
}

function normalizeNameForMatch(value = '') {
  return String(value).trim().toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ')
}

// This import matches rows to EXISTING roster students -- unlike Students/Teachers
// import, which creates new records, marks import is a join against a fixed roster.
export function matchRosterRows({ dataRows = [], headers = [], identifierColumn, roster = [] }) {
  const colIndex = headers.indexOf(identifierColumn)
  return dataRows.map((row, index) => {
    const rawValue = colIndex !== -1 ? String(row[colIndex] || '').trim() : ''
    const byId = roster.find((student) => student.studentId === rawValue)
    const byName = !byId ? roster.find((student) => normalizeNameForMatch(student.studentName) === normalizeNameForMatch(rawValue)) : null
    const match = byId || byName
    return {
      row: index,
      rawValue,
      studentId: match?.studentId || '',
      studentName: match?.studentName || '',
      matched: Boolean(match),
    }
  })
}

export function buildMarksSubjectsFromMappedRow(mappedRow, tableSubjects = []) {
  return tableSubjects.map((subject) => {
    if (subject.hasComponents) {
      return {
        key: subject.key,
        label: subject.label,
        maxMarks: subject.maxMarks,
        hasComponents: true,
        components: (subject.components || []).map((component) => ({
          key: component.key,
          label: component.label,
          maxMarks: component.maxMarks,
          marksObtained: Number(mappedRow[`${subject.key}::${component.key}`] || 0),
        })),
      }
    }
    return {
      key: subject.key,
      label: subject.label,
      maxMarks: subject.maxMarks,
      hasComponents: false,
      components: [],
      marksObtained: Number(mappedRow[subject.key] || 0),
    }
  })
}

export function validateMarksImportRows({ dataRows = [], headers = [], mappings = [], mergeGroups = [], subjectFields = [] }) {
  const rowIssues = []
  const filledCounts = {}
  subjectFields.forEach((field) => { filledCounts[field.key] = 0 })

  dataRows.forEach((raw, index) => {
    const mappedRow = applyMappingsToRow(raw, headers, mappings, mergeGroups)
    const issues = []
    subjectFields.forEach((field) => {
      const value = mappedRow[field.key]
      if (value === undefined || value === '') return
      filledCounts[field.key] += 1
      const numeric = Number(value)
      if (Number.isNaN(numeric)) {
        issues.push({ field: field.key, severity: 'required', message: `"${field.label}" value "${value}" is not a number.` })
      } else if (numeric > Number(field.maxMarks || 0)) {
        issues.push({ field: field.key, severity: 'required', message: `"${field.label}" value ${numeric} exceeds max marks ${field.maxMarks}.` })
      } else if (numeric < 0) {
        issues.push({ field: field.key, severity: 'required', message: `"${field.label}" value ${numeric} is negative.` })
      }
    })
    if (issues.length) rowIssues.push({ row: index + 1, issues })
  })

  return {
    rowIssues,
    rowsWithIssues: rowIssues.length,
    totalRows: dataRows.length,
    fieldCoverage: getFieldCoverage(mappings, 'results', filledCounts, dataRows.length, subjectFields),
  }
}

export async function importStudentMarks({ schoolId, tableId, gradingScheme = [], records = [], existingStudentIds = [], onProgress }) {
  const results = { success: 0, skipped: 0, errors: [] }
  const existing = new Set(existingStudentIds)

  for (let i = 0; i < records.length; i += 1) {
    const record = records[i]
    onProgress?.({ current: i + 1, total: records.length })
    if (existing.has(record.studentId)) {
      results.skipped += 1
      continue
    }
    try {
      await saveStudentMarks(schoolId, tableId, record, gradingScheme)
      results.success += 1
    } catch (error) {
      results.errors.push({ row: i + 1, error: error.message })
      results.skipped += 1
    }
  }

  onProgress?.(null)
  return results
}
