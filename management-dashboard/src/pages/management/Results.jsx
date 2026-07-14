import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import ColumnMappingPreview from '../../components/import/ColumnMappingPreview'
import { inputClass } from '../../utils/uiClasses'
import { gradeOrder as grades } from '../../utils/sectionHelper'
import {
  buildMarksImportFields,
  buildMarksSubjectsFromMappedRow,
  buildSubjectKey,
  createMarkTable,
  deleteMarkTable,
  deleteStudentMarks,
  fetchMarkTables,
  fetchMarksForTable,
  importStudentMarks,
  matchRosterRows,
  resolveMarkTableRoster,
  saveStudentMarks,
  validateMarksImportRows,
} from '../../data/resultsRepository'
import { applyMappingsToRow, getColumnMapping, rowObjectsToHeaderRows } from '../../data/bulkImportService'
import { loadRowsFromGoogleSheet, loadRowsFromSpreadsheetFile } from '../../data/spreadsheetImportService'
import { defaultSchoolSettings, fetchStudents, getSchoolSettings } from '../../data/schoolManagementRepository'

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function emptyTableDraft() {
  return {
    name: '',
    description: '',
    classes: [{ grade: '', section: '' }],
    subjectRows: [{ label: '', hasComponents: false, maxMarks: 100, components: [] }],
    gradingRows: [
      { minPercent: 90, maxPercent: 100, grade: 'A+', cgpa: 10 },
      { minPercent: 75, maxPercent: 89.99, grade: 'A', cgpa: 9 },
      { minPercent: 60, maxPercent: 74.99, grade: 'B', cgpa: 8 },
      { minPercent: 40, maxPercent: 59.99, grade: 'C', cgpa: 6 },
    ],
  }
}

function buildEmptyEntrySubjects(subjects = []) {
  return subjects.map((subject) => ({
    key: subject.key,
    label: subject.label,
    maxMarks: subject.maxMarks,
    hasComponents: subject.hasComponents,
    marksObtained: '',
    components: (subject.components || []).map((component) => ({ key: component.key, label: component.label, maxMarks: component.maxMarks, marksObtained: '' })),
  }))
}

function groupKey(grade, section) {
  return `${grade}||${section}`
}

function gradeBadgeType(grade = '') {
  if (grade === 'Fail') return 'danger'
  if (['A+', 'A'].includes(grade)) return 'success'
  if (['B', 'C'].includes(grade)) return 'warning'
  return 'neutral'
}

export default function Results() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''

  const [tables, setTables] = useState([])
  const [students, setStudents] = useState([])
  const [schoolSettings, setSchoolSettings] = useState(defaultSchoolSettings)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const [selectedTable, setSelectedTable] = useState(null)
  const [tableMarks, setTableMarks] = useState([])
  const [marksLoading, setMarksLoading] = useState(false)
  const [rosterSearch, setRosterSearch] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [createDraft, setCreateDraft] = useState(emptyTableDraft)
  const [creatingTable, setCreatingTable] = useState(false)

  const [entryGroup, setEntryGroup] = useState(null)
  const [entryQueue, setEntryQueue] = useState([])
  const [entryIndex, setEntryIndex] = useState(0)
  const [entryValues, setEntryValues] = useState([])
  const [savingEntry, setSavingEntry] = useState(false)

  const [importOpen, setImportOpen] = useState(false)
  const [importStage, setImportStage] = useState('upload')
  const [importHeaders, setImportHeaders] = useState([])
  const [importRows, setImportRows] = useState([])
  const [sheetLink, setSheetLink] = useState('')
  const [parsingImport, setParsingImport] = useState(false)
  const [identifierColumn, setIdentifierColumn] = useState('')
  const [rosterMatches, setRosterMatches] = useState([])
  const [importMappings, setImportMappings] = useState([])
  const [importMergeGroups, setImportMergeGroups] = useState([])
  const [mappingSource, setMappingSource] = useState('')
  const [mappingLoading, setMappingLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(null)
  const [importSummary, setImportSummary] = useState(null)

  const [reportCardTarget, setReportCardTarget] = useState(null)
  const [deleteTableTarget, setDeleteTableTarget] = useState(null)
  const [deletingTable, setDeletingTable] = useState(false)
  const [deleteMarksTarget, setDeleteMarksTarget] = useState(null)
  const [deletingMarks, setDeletingMarks] = useState(false)

  useEffect(() => {
    let active = true

    const load = async () => {
      if (!schoolId) {
        setLoading(false)
        return
      }
      try {
        const [tableRecords, studentRecords, settings] = await Promise.all([
          fetchMarkTables(schoolId),
          fetchStudents(schoolId),
          getSchoolSettings(schoolId),
        ])
        if (!active) return
        setTables(tableRecords)
        setStudents(studentRecords)
        setSchoolSettings(settings || defaultSchoolSettings)
      } catch {
        if (active) {
          setTables([])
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

  useEffect(() => {
    let active = true

    const loadMarks = async () => {
      if (!selectedTable) {
        setTableMarks([])
        return
      }
      setMarksLoading(true)
      try {
        const records = await fetchMarksForTable(schoolId, selectedTable.id)
        if (active) setTableMarks(records)
      } catch {
        if (active) setTableMarks([])
      } finally {
        if (active) setMarksLoading(false)
      }
    }

    loadMarks()
    return () => {
      active = false
    }
  }, [schoolId, selectedTable])

  const filteredTables = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tables
      .filter((table) => !query || `${table.name} ${table.description || ''}`.toLowerCase().includes(query))
      .sort((first, second) => (second.createdAt?.seconds || 0) - (first.createdAt?.seconds || 0))
  }, [tables, search])

  const sectionsForGrade = (grade) => Array.from(new Set(
    students.filter((student) => student.status === 'Active' && student.grade === grade).map((student) => student.section).filter(Boolean),
  )).sort()

  const previewRoster = useMemo(() => resolveMarkTableRoster({
    classes: createDraft.classes.filter((row) => row.grade),
    students,
  }), [createDraft.classes, students])

  const submittedIds = useMemo(() => new Set(tableMarks.map((mark) => mark.id)), [tableMarks])

  const groupedRoster = useMemo(() => {
    if (!selectedTable) return []
    const groups = new Map()
    selectedTable.roster.forEach((student) => {
      const key = groupKey(student.grade, student.section)
      if (!groups.has(key)) groups.set(key, { grade: student.grade, section: student.section, students: [] })
      groups.get(key).students.push(student)
    })
    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        students: group.students.sort((first, second) => String(first.studentId).localeCompare(String(second.studentId))),
        pendingCount: group.students.filter((student) => !submittedIds.has(student.studentId)).length,
      }))
      .sort((first, second) => first.grade.localeCompare(second.grade) || first.section.localeCompare(second.section))
  }, [selectedTable, submittedIds])

  const pendingGroups = groupedRoster.filter((group) => group.pendingCount > 0)
  const completedGroups = groupedRoster.filter((group) => group.pendingCount === 0)

  const filteredRoster = useMemo(() => {
    if (!selectedTable) return []
    const query = rosterSearch.trim().toLowerCase()
    return selectedTable.roster
      .filter((student) => !query || `${student.studentName} ${student.grade}${student.section}`.toLowerCase().includes(query))
      .sort((first, second) => String(first.studentId).localeCompare(String(second.studentId)))
  }, [selectedTable, rosterSearch])

  // -- Create table --

  const openCreate = () => {
    setCreateDraft(emptyTableDraft())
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

  const updateSubjectRow = (index, key, value) => {
    setCreateDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
    }))
  }
  const addSubjectRow = () => setCreateDraft((current) => ({ ...current, subjectRows: [...current.subjectRows, { label: '', hasComponents: false, maxMarks: 100, components: [] }] }))
  const removeSubjectRow = (index) => setCreateDraft((current) => ({
    ...current,
    subjectRows: current.subjectRows.length === 1 ? current.subjectRows : current.subjectRows.filter((_, rowIndex) => rowIndex !== index),
  }))
  const toggleSubjectComponents = (index) => {
    setCreateDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((row, rowIndex) => (
        rowIndex === index ? { ...row, hasComponents: !row.hasComponents, components: row.hasComponents ? [] : [{ label: '', maxMarks: 50 }] } : row
      )),
    }))
  }
  const addComponentRow = (subjectIndex) => {
    setCreateDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((row, rowIndex) => (rowIndex === subjectIndex ? { ...row, components: [...row.components, { label: '', maxMarks: 50 }] } : row)),
    }))
  }
  const updateComponentRow = (subjectIndex, componentIndex, key, value) => {
    setCreateDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((row, rowIndex) => (
        rowIndex === subjectIndex
          ? { ...row, components: row.components.map((component, cIndex) => (cIndex === componentIndex ? { ...component, [key]: value } : component)) }
          : row
      )),
    }))
  }
  const removeComponentRow = (subjectIndex, componentIndex) => {
    setCreateDraft((current) => ({
      ...current,
      subjectRows: current.subjectRows.map((row, rowIndex) => (
        rowIndex === subjectIndex ? { ...row, components: row.components.filter((_, cIndex) => cIndex !== componentIndex) } : row
      )),
    }))
  }

  const updateGradingRow = (index, key, value) => {
    setCreateDraft((current) => ({
      ...current,
      gradingRows: current.gradingRows.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
    }))
  }
  const addGradingRow = () => setCreateDraft((current) => ({ ...current, gradingRows: [...current.gradingRows, { minPercent: '', maxPercent: '', grade: '', cgpa: '' }] }))
  const removeGradingRow = (index) => setCreateDraft((current) => ({
    ...current,
    gradingRows: current.gradingRows.length === 1 ? current.gradingRows : current.gradingRows.filter((_, rowIndex) => rowIndex !== index),
  }))

  const createTableSubmit = async () => {
    if (!schoolId) {
      showToast('School ID is required.', 'warning')
      return
    }
    if (!createDraft.name.trim()) {
      showToast('Table name is required.', 'warning')
      return
    }
    const classes = createDraft.classes.filter((row) => row.grade)
    if (!classes.length) {
      showToast('Tag at least one class.', 'warning')
      return
    }
    const subjectLabels = createDraft.subjectRows.filter((row) => row.label.trim())
    if (!subjectLabels.length) {
      showToast('Add at least one subject.', 'warning')
      return
    }
    const gradingRows = createDraft.gradingRows.filter((row) => row.grade.trim() && row.minPercent !== '' && row.maxPercent !== '')
    if (!gradingRows.length) {
      showToast('Add at least one grading band.', 'warning')
      return
    }

    const subjectKeys = []
    const subjects = subjectLabels.map((row) => {
      const key = buildSubjectKey(row.label, subjectKeys)
      subjectKeys.push(key)
      if (row.hasComponents) {
        const componentKeys = []
        const components = row.components.filter((component) => component.label.trim()).map((component) => {
          const componentKey = buildSubjectKey(component.label, componentKeys)
          componentKeys.push(componentKey)
          return { key: componentKey, label: component.label.trim(), maxMarks: Number(component.maxMarks || 0) }
        })
        return { key, label: row.label.trim(), hasComponents: true, maxMarks: components.reduce((sum, component) => sum + component.maxMarks, 0), components }
      }
      return { key, label: row.label.trim(), hasComponents: false, maxMarks: Number(row.maxMarks || 0), components: [] }
    })

    const gradingScheme = gradingRows.map((row) => ({
      minPercent: Number(row.minPercent),
      maxPercent: Number(row.maxPercent),
      grade: row.grade.trim(),
      cgpa: row.cgpa === '' ? null : Number(row.cgpa),
    }))

    const roster = resolveMarkTableRoster({ classes, students })
    if (!roster.length) {
      showToast('No active students match the tagged classes.', 'warning')
      return
    }

    setCreatingTable(true)
    try {
      const tableId = await createMarkTable(schoolId, {
        name: createDraft.name.trim(),
        description: createDraft.description.trim(),
        academicYear: schoolSettings.academicYear || defaultSchoolSettings.academicYear,
        classes,
        subjects,
        gradingScheme,
        roster,
        createdBy: session?.user?.name || 'Management',
      })
      const refreshed = await fetchMarkTables(schoolId)
      setTables(refreshed)
      setCreateOpen(false)
      showToast(`Mark table created with ${roster.length} student(s) across ${classes.length} class(es).`, 'success')
      const created = refreshed.find((table) => table.id === tableId)
      if (created) setSelectedTable(created)
    } catch (error) {
      showToast(error.message || 'Unable to create mark table.', 'error')
    } finally {
      setCreatingTable(false)
    }
  }

  // -- Manual entry --

  const openEntryGroup = (group) => {
    const queue = group.students.filter((student) => !submittedIds.has(student.studentId))
    if (!queue.length) return
    setEntryGroup(group)
    setEntryQueue(queue)
    setEntryIndex(0)
    setEntryValues(buildEmptyEntrySubjects(selectedTable.subjects))
  }

  const updateEntryValue = (subjectKey, componentKey, value) => {
    setEntryValues((current) => current.map((subject) => {
      if (subject.key !== subjectKey) return subject
      if (componentKey) {
        return { ...subject, components: subject.components.map((component) => (component.key === componentKey ? { ...component, marksObtained: value } : component)) }
      }
      return { ...subject, marksObtained: value }
    }))
  }

  const entryHasErrors = () => entryValues.some((subject) => {
    if (subject.hasComponents) {
      return subject.components.some((component) => component.marksObtained !== '' && (Number(component.marksObtained) < 0 || Number(component.marksObtained) > Number(component.maxMarks)))
    }
    return subject.marksObtained !== '' && (Number(subject.marksObtained) < 0 || Number(subject.marksObtained) > Number(subject.maxMarks))
  })

  const saveAndNext = async () => {
    if (entryHasErrors()) {
      showToast('One or more marks exceed the max marks for that field.', 'warning')
      return
    }
    const currentStudent = entryQueue[entryIndex]
    setSavingEntry(true)
    try {
      await saveStudentMarks(schoolId, selectedTable.id, {
        studentId: currentStudent.studentId,
        studentName: currentStudent.studentName,
        grade: currentStudent.grade,
        section: currentStudent.section,
        subjects: entryValues,
        source: 'manual',
        enteredBy: session?.user?.name || 'Management',
      }, selectedTable.gradingScheme)

      const refreshedMarks = await fetchMarksForTable(schoolId, selectedTable.id)
      setTableMarks(refreshedMarks)

      if (entryIndex + 1 < entryQueue.length) {
        setEntryIndex((current) => current + 1)
        setEntryValues(buildEmptyEntrySubjects(selectedTable.subjects))
      } else {
        showToast(`${entryGroup.grade}-${entryGroup.section} marks entry complete.`, 'success')
        setEntryGroup(null)
        setEntryQueue([])
        setEntryIndex(0)
      }
    } catch (error) {
      showToast(error.message || 'Unable to save marks.', 'error')
    } finally {
      setSavingEntry(false)
    }
  }

  // -- Excel import --

  const openImport = () => {
    setImportStage('upload')
    setImportHeaders([])
    setImportRows([])
    setSheetLink('')
    setIdentifierColumn('')
    setRosterMatches([])
    setImportMappings([])
    setImportMergeGroups([])
    setImportSummary(null)
    setImportProgress(null)
    setImportOpen(true)
  }

  // Real mark sheets title this column all sorts of ways -- "Pupil Name", "Pupil Full
  // Name", "Candidate Name", "Learner Name", "S.Name", roll number variants, etc. Rather
  // than a short exact-match list (which silently mis-guesses and defaults to column 1),
  // this tries exact aliases first, then any header containing the word "name" that
  // clearly isn't a parent/guardian/teacher column, then anything containing "roll".
  // The admin can always override the guess from the dropdown either way.
  const identifierAliases = [
    'name', 'student name', 'studentname', 'pupil name', 'pupil full name', 'pupilname',
    'pupilfullname', 'full name', 'fullname', 'student full name', 'studentfullname',
    'candidate name', 'candidatename', 'learner name', 'learnername', 'name of student',
    'nameofstudent', 'roll number', 'rollnumber', 'roll no', 'rollno', 'admission number', 'admissionnumber',
  ]
  const excludedNameAliases = /father|mother|parent|guardian|teacher|staff/
  const guessIdentifierColumn = (headers) => {
    const normalized = headers.map((header) => ({ header, key: header.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') }))
    const exact = normalized.find((item) => identifierAliases.includes(item.key))
    if (exact) return exact.header
    const nameLike = normalized.find((item) => item.key.includes('name') && !excludedNameAliases.test(item.key))
    if (nameLike) return nameLike.header
    const rollLike = normalized.find((item) => item.key.includes('roll'))
    if (rollLike) return rollLike.header
    return headers[0] || ''
  }

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setParsingImport(true)
    try {
      const { rows } = await loadRowsFromSpreadsheetFile(file)
      const parsed = rowObjectsToHeaderRows(rows)
      setImportHeaders(parsed.headers)
      setImportRows(parsed.dataRows)
      setIdentifierColumn(guessIdentifierColumn(parsed.headers))
      setImportStage('identify')
    } catch (error) {
      showToast(error.message || 'Unable to read that file.', 'error')
    } finally {
      setParsingImport(false)
      event.target.value = ''
    }
  }

  const handleImportSheetLink = async () => {
    if (!sheetLink.trim()) {
      showToast('Paste a Google Sheet link.', 'warning')
      return
    }
    setParsingImport(true)
    try {
      const { rows } = await loadRowsFromGoogleSheet(sheetLink.trim())
      const parsed = rowObjectsToHeaderRows(rows)
      setImportHeaders(parsed.headers)
      setImportRows(parsed.dataRows)
      setIdentifierColumn(guessIdentifierColumn(parsed.headers))
      setImportStage('identify')
    } catch (error) {
      showToast(error.message || 'Unable to load that Google Sheet.', 'error')
    } finally {
      setParsingImport(false)
    }
  }

  const runRosterMatch = () => {
    const matches = matchRosterRows({ dataRows: importRows, headers: importHeaders, identifierColumn, roster: selectedTable.roster })
    setRosterMatches(matches)
  }

  const setManualMatch = (rowIndex, studentId) => {
    setRosterMatches((current) => current.map((match) => (match.row === rowIndex ? {
      ...match,
      studentId,
      studentName: studentId ? selectedTable.roster.find((student) => student.studentId === studentId)?.studentName || '' : '',
      matched: Boolean(studentId),
      skipped: !studentId,
    } : match)))
  }

  const allRowsResolved = rosterMatches.length > 0 && rosterMatches.every((match) => match.matched || match.skipped)
  const matchedRows = rosterMatches.filter((match) => match.matched)

  const proceedToMapping = async () => {
    setMappingLoading(true)
    try {
      // The identifier column was already consumed by the roster-match step above --
      // it isn't one of the table's subjects, so it's deliberately excluded here rather
      // than left in to inevitably show up as "Not mapped" in the preview below (which
      // reads as a missed/lost column even though it was already used correctly).
      const mappableHeaders = importHeaders.filter((header) => header !== identifierColumn)
      const mappableSampleRows = importRows.slice(0, 3).map((row) => mappableHeaders.map((header) => row[importHeaders.indexOf(header)]))
      const fields = buildMarksImportFields(selectedTable)
      const mapping = await getColumnMapping(mappableHeaders, mappableSampleRows, 'results', undefined, fields)
      setImportMappings(mapping.mappings)
      setImportMergeGroups(mapping.mergeGroups)
      setMappingSource(mapping.source)
      setImportStage('mapping')
    } catch (error) {
      showToast(error.message || 'Unable to map columns.', 'error')
    } finally {
      setMappingLoading(false)
    }
  }

  const changeImportMapping = (index, targetField) => {
    setImportMappings((current) => current.map((mapping, mappingIndex) => (mappingIndex === index ? { ...mapping, targetField } : mapping)))
  }
  const skipUnmappedImport = () => {
    setImportMappings((current) => current.map((mapping) => (mapping.targetField ? mapping : { ...mapping, transformation: 'none' })))
  }

  const subjectFields = selectedTable ? buildMarksImportFields(selectedTable) : []
  const importValidation = useMemo(() => {
    if (!selectedTable || importStage !== 'mapping') return { rowIssues: [], fieldCoverage: [], totalRows: 0 }
    const matchedDataRows = matchedRows.map((match) => importRows[match.row])
    return validateMarksImportRows({ dataRows: matchedDataRows, headers: importHeaders, mappings: importMappings, mergeGroups: importMergeGroups, subjectFields })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTable, importStage, importMappings, importMergeGroups, importHeaders, rosterMatches])

  const confirmMarksImport = async () => {
    setImporting(true)
    try {
      const records = matchedRows.map((match) => {
        const mappedRow = applyMappingsToRow(importRows[match.row], importHeaders, importMappings, importMergeGroups)
        const rosterStudent = selectedTable.roster.find((student) => student.studentId === match.studentId)
        return {
          studentId: match.studentId,
          studentName: match.studentName,
          grade: rosterStudent?.grade || '',
          section: rosterStudent?.section || '',
          subjects: buildMarksSubjectsFromMappedRow(mappedRow, selectedTable.subjects),
          source: 'excel-import',
          enteredBy: session?.user?.name || 'Management',
        }
      })
      const result = await importStudentMarks({
        schoolId,
        tableId: selectedTable.id,
        gradingScheme: selectedTable.gradingScheme,
        records,
        existingStudentIds: tableMarks.map((mark) => mark.id),
        onProgress: setImportProgress,
      })
      setImportSummary(result)
      const refreshedMarks = await fetchMarksForTable(schoolId, selectedTable.id)
      setTableMarks(refreshedMarks)
      showToast(`${result.success} student(s) imported.`, result.errors.length ? 'warning' : 'success')
    } catch (error) {
      showToast(error.message || 'Unable to import marks.', 'error')
    } finally {
      setImporting(false)
    }
  }

  // -- Delete --

  const confirmDeleteTable = async () => {
    if (!deleteTableTarget) return
    setDeletingTable(true)
    try {
      await deleteMarkTable(schoolId, deleteTableTarget.id)
      setTables((current) => current.filter((table) => table.id !== deleteTableTarget.id))
      if (selectedTable?.id === deleteTableTarget.id) setSelectedTable(null)
      setDeleteTableTarget(null)
      showToast('Mark table deleted.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to delete mark table.', 'error')
    } finally {
      setDeletingTable(false)
    }
  }

  const confirmDeleteMarks = async () => {
    if (!deleteMarksTarget) return
    setDeletingMarks(true)
    try {
      await deleteStudentMarks(schoolId, selectedTable.id, deleteMarksTarget.id)
      setTableMarks((current) => current.filter((mark) => mark.id !== deleteMarksTarget.id))
      setDeleteMarksTarget(null)
      if (reportCardTarget?.id === deleteMarksTarget.id) setReportCardTarget(null)
      showToast('Marks deleted -- re-enter when ready.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to delete marks.', 'error')
    } finally {
      setDeletingMarks(false)
    }
  }

  if (selectedTable) {
    return (
      <div className="space-y-6 pb-20 lg:pb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setSelectedTable(null)} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
            <ArrowLeft size={15} /> Back to Mark Tables
          </button>
          <button type="button" onClick={openImport} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            <FileSpreadsheet size={16} /> Import from Excel
          </button>
        </div>

        <PageHeader title={selectedTable.name} subtitle={selectedTable.description || `${selectedTable.subjects.length} subject(s) -- academic year ${selectedTable.academicYear}`} />

        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard title="Roster" value={selectedTable.roster.length} icon={Users} color="blue" />
          <StatCard title="Submitted" value={tableMarks.length} icon={CheckCircle2} color="emerald" />
          <StatCard title="Pending" value={selectedTable.roster.length - tableMarks.length} icon={Clock} color="amber" />
          <StatCard title="Subjects" value={selectedTable.subjects.length} icon={GraduationCap} color="violet" />
        </div>

        {pendingGroups.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Pending Classes</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {pendingGroups.map((group) => (
                <div key={groupKey(group.grade, group.section)} className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4">
                  <p className="text-lg font-bold text-slate-100">{group.grade}-{group.section}</p>
                  <p className="mt-1 text-sm text-slate-400">{group.pendingCount} of {group.students.length} pending</p>
                  <button type="button" onClick={() => openEntryGroup(group)} className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 text-sm font-semibold text-slate-950 hover:bg-amber-400">
                    Enter Marks
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {completedGroups.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Completed Classes</h3>
            <div className="flex flex-wrap gap-2">
              {completedGroups.map((group) => (
                <Badge key={groupKey(group.grade, group.section)} label={`${group.grade}-${group.section} -- all ${group.students.length} submitted`} type="success" />
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Roster & Report Cards</h3>
            <div className="w-full max-w-xs">
              <SearchBar value={rosterSearch} onChange={setRosterSearch} placeholder="Search student" />
            </div>
          </div>
          {marksLoading ? (
            <div className="flex justify-center py-8 text-sm text-slate-400">Loading marks...</div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {filteredRoster.map((student) => {
                const mark = tableMarks.find((item) => item.id === student.studentId)
                return (
                  <button
                    key={student.studentId}
                    type="button"
                    onClick={() => mark && setReportCardTarget(mark)}
                    disabled={!mark}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left ${mark ? 'border-slate-700 bg-slate-900/50 hover:bg-slate-900' : 'cursor-not-allowed border-dashed border-slate-700/60 bg-slate-900/20'}`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-100">{student.studentName}</p>
                      <p className="text-xs text-slate-500">{student.studentId} | {student.grade}-{student.section}{mark ? ` | ${mark.percentage}% (${mark.overallGrade})` : ''}</p>
                    </div>
                    <Badge label={mark ? 'Submitted' : 'Pending'} type={mark ? 'success' : 'neutral'} />
                  </button>
                )
              })}
              {!filteredRoster.length && <EmptyState icon={Users} title="No students match" subtitle="Adjust your search." />}
            </div>
          )}
        </section>

        <div className="flex justify-end">
          <button type="button" onClick={() => setDeleteTableTarget(selectedTable)} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
            <Trash2 size={14} /> Delete This Mark Table
          </button>
        </div>

        {/* Manual entry modal */}
        <Modal isOpen={Boolean(entryGroup)} onClose={() => { if (!savingEntry) { setEntryGroup(null); setEntryQueue([]); setEntryIndex(0) } }} title={entryGroup ? `${entryGroup.grade}-${entryGroup.section} -- ${entryIndex + 1} of ${entryQueue.length}` : 'Enter Marks'} size="lg">
          {entryGroup && entryQueue[entryIndex] && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-3">
                <p className="text-lg font-bold text-slate-100">{entryQueue[entryIndex].studentName}</p>
                <p className="text-xs text-slate-500">{entryQueue[entryIndex].studentId} | {entryQueue[entryIndex].grade}-{entryQueue[entryIndex].section}</p>
              </div>
              <div className="space-y-3">
                {entryValues.map((subject) => (
                  <div key={subject.key} className="rounded-xl border border-slate-700 bg-slate-900/30 p-3">
                    <p className="mb-2 text-sm font-bold text-slate-200">{subject.label} <span className="text-xs font-normal text-slate-500">(out of {subject.maxMarks})</span></p>
                    {subject.hasComponents ? (
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                        {subject.components.map((component) => (
                          <Field key={component.key} label={`${component.label} (/${component.maxMarks})`}>
                            <input className={inputClass(true)} type="number" value={component.marksObtained} onChange={(event) => updateEntryValue(subject.key, component.key, event.target.value)} />
                          </Field>
                        ))}
                      </div>
                    ) : (
                      <input className={inputClass(true)} type="number" value={subject.marksObtained} onChange={(event) => updateEntryValue(subject.key, null, event.target.value)} placeholder="Marks obtained" />
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
                <button type="button" onClick={() => { setEntryGroup(null); setEntryQueue([]); setEntryIndex(0) }} disabled={savingEntry} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
                <button type="button" onClick={saveAndNext} disabled={savingEntry} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {savingEntry && <RefreshCw size={14} className="animate-spin" />}
                  {savingEntry ? 'Saving...' : entryIndex + 1 < entryQueue.length ? 'Save & Next' : 'Save & Finish'}
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Excel import modal */}
        <Modal isOpen={importOpen} onClose={() => { if (!importing) setImportOpen(false) }} title={`Import Marks -- ${selectedTable.name}`} size="xl">
          {importStage === 'upload' && (
            <div className="space-y-4">
              <Field label="Upload Excel / CSV File">
                <input type="file" accept=".csv,.xlsx,.xls,.txt,.tsv" onChange={handleImportFile} disabled={parsingImport} className={inputClass(true)} />
              </Field>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto] md:items-end">
                <Field label="Or Google Sheet Link">
                  <input className={inputClass(true)} value={sheetLink} onChange={(event) => setSheetLink(event.target.value)} placeholder="https://docs.google.com/spreadsheets/..." />
                </Field>
                <button type="button" onClick={handleImportSheetLink} disabled={parsingImport} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {parsingImport ? <RefreshCw size={15} className="animate-spin" /> : <Upload size={15} />}
                  Load Sheet
                </button>
              </div>
              <p className="text-xs text-slate-500">Expected shape: student names (or roll numbers) in one column, then one column per subject or subject component.</p>
            </div>
          )}

          {importStage === 'identify' && (
            <div className="space-y-4">
              <Field label="Which column identifies the student?">
                <select className={inputClass(true)} value={identifierColumn} onChange={(event) => setIdentifierColumn(event.target.value)}>
                  {importHeaders.map((header) => <option key={header} value={header}>{header}</option>)}
                </select>
              </Field>
              <button type="button" onClick={runRosterMatch} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">Match Against Roster</button>

              {rosterMatches.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-slate-400">{matchedRows.length} of {rosterMatches.length} row(s) matched.</p>
                  <div className="max-h-64 space-y-2 overflow-auto rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                    {rosterMatches.filter((match) => !match.matched).map((match) => (
                      <div key={match.row} className="flex items-center justify-between gap-3 rounded-lg bg-slate-800/70 px-3 py-2">
                        <p className="text-sm text-slate-300">Row {match.row + 1}: <span className="font-semibold text-slate-100">{match.rawValue || '(blank)'}</span></p>
                        <select className={inputClass(true)} value={match.skipped ? '__skip__' : ''} onChange={(event) => setManualMatch(match.row, event.target.value === '__skip__' ? '' : event.target.value)}>
                          <option value="">Pick student...</option>
                          {selectedTable.roster.map((student) => <option key={student.studentId} value={student.studentId}>{student.studentName} ({student.studentId})</option>)}
                          <option value="__skip__">Skip this row</option>
                        </select>
                      </div>
                    ))}
                    {rosterMatches.every((match) => match.matched) && <p className="text-sm text-emerald-300">All rows matched.</p>}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
                <button type="button" onClick={() => setImportOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
                <button type="button" onClick={proceedToMapping} disabled={!allRowsResolved || mappingLoading} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {mappingLoading && <RefreshCw size={14} className="animate-spin" />}
                  Continue to Column Mapping
                </button>
              </div>
            </div>
          )}

          {importStage === 'mapping' && (
            <div className="space-y-4">
              <p className="rounded-xl border border-slate-700 bg-slate-900/40 px-3 py-2 text-xs text-slate-400">
                &quot;{identifierColumn}&quot; was already used to match students against the roster in the previous step, so it's excluded from the mapping below on purpose -- only subject/marks columns need mapping here.
              </p>
              <ColumnMappingPreview
                importType="results"
                fields={subjectFields}
                mappings={importMappings}
                mergeGroups={importMergeGroups}
                recordCount={matchedRows.length}
                mappingSource={mappingSource}
                fieldCoverage={importValidation.fieldCoverage}
                rowIssues={importValidation.rowIssues}
                onChangeMapping={changeImportMapping}
                onSkipUnmapped={skipUnmappedImport}
                onCancel={() => setImportOpen(false)}
                onConfirm={confirmMarksImport}
                importing={importing}
                importProgress={importProgress}
                importSummary={importSummary}
              />
            </div>
          )}
        </Modal>

        {/* Report card modal */}
        <Modal isOpen={Boolean(reportCardTarget)} onClose={() => setReportCardTarget(null)} title={reportCardTarget ? `${reportCardTarget.studentName} -- Report Card` : 'Report Card'} size="lg">
          {reportCardTarget && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-400">{reportCardTarget.studentId} | {reportCardTarget.grade}-{reportCardTarget.section}</p>
                  <p className="text-sm text-slate-500">Source: {reportCardTarget.source === 'excel-import' ? 'Excel import' : 'Manual entry'} by {reportCardTarget.enteredBy}</p>
                </div>
                <Badge label={`${reportCardTarget.overallGrade}${reportCardTarget.cgpa !== null && reportCardTarget.cgpa !== undefined ? ` -- CGPA ${reportCardTarget.cgpa}` : ''}`} type={gradeBadgeType(reportCardTarget.overallGrade)} />
              </div>

              <div className="space-y-2">
                {reportCardTarget.subjects.map((subject) => (
                  <div key={subject.key} className="rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-slate-100">{subject.label}</p>
                      <p className="text-sm text-slate-300">{subject.marksObtained} / {subject.maxMarks}</p>
                    </div>
                    {subject.hasComponents && (
                      <div className="mt-2 space-y-1 pl-3">
                        {subject.components.map((component) => (
                          <div key={component.key} className="flex items-center justify-between text-sm text-slate-400">
                            <span>{component.label}</span>
                            <span>{component.marksObtained} / {component.maxMarks}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-3 text-sm text-slate-300">
                Total: <span className="font-bold text-slate-100">{reportCardTarget.totalMarksObtained} / {reportCardTarget.totalMaxMarks}</span> ({reportCardTarget.percentage}%)
              </div>

              <div className="flex justify-end border-t border-slate-700 pt-4">
                <button type="button" onClick={() => setDeleteMarksTarget(reportCardTarget)} className="flex h-10 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
                  <Trash2 size={14} /> Delete & Re-enter
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Delete marks confirm */}
        <Modal isOpen={Boolean(deleteMarksTarget)} onClose={() => { if (!deletingMarks) setDeleteMarksTarget(null) }} title="Delete Marks" size="sm">
          <div className="space-y-4">
            <p className="text-sm leading-6 text-slate-300">This will permanently delete <span className="font-bold text-red-300">{deleteMarksTarget?.studentName}</span>'s marks for this table so they can be re-entered.</p>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setDeleteMarksTarget(null)} disabled={deletingMarks} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={confirmDeleteMarks} disabled={deletingMarks} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
                {deletingMarks && <RefreshCw size={14} className="animate-spin" />}
                {deletingMarks ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </Modal>

        {/* Delete table confirm */}
        <Modal isOpen={Boolean(deleteTableTarget)} onClose={() => { if (!deletingTable) setDeleteTableTarget(null) }} title="Delete Mark Table" size="sm">
          <div className="space-y-4">
            <p className="text-sm leading-6 text-slate-300">This will permanently delete <span className="font-bold text-red-300">{deleteTableTarget?.name}</span> and every student's marks in it. This cannot be undone.</p>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setDeleteTableTarget(null)} disabled={deletingTable} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={confirmDeleteTable} disabled={deletingTable} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
                {deletingTable && <RefreshCw size={14} className="animate-spin" />}
                {deletingTable ? 'Deleting...' : `Yes, Delete ${deleteTableTarget?.name || ''}`}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Results" subtitle="Create mark tables per exam, enter marks by class roster or Excel import, and auto-generate graded report cards" action={{ label: 'Create Mark Table', icon: Plus, onClick: openCreate }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Mark Tables" value={tables.length} icon={FileText} color="blue" />
        <StatCard title="Total Roster Entries" value={tables.reduce((sum, table) => sum + (table.roster?.length || 0), 0)} icon={Users} color="emerald" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <SearchBar value={search} onChange={setSearch} placeholder="Search mark tables" />
      </section>

      {loading ? (
        <div className="flex justify-center py-16 text-sm text-slate-400">Loading mark tables...</div>
      ) : filteredTables.length ? (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {filteredTables.map((table) => (
            <div key={table.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
              <p className="text-lg font-bold text-slate-100">{table.name}</p>
              {table.description && <p className="mt-1 text-sm text-slate-400">{table.description}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {(table.classes || []).map((classTag) => (
                  <Badge key={`${classTag.grade}-${classTag.section}`} label={`${classTag.grade}${classTag.section ? `-${classTag.section}` : ''}`} type="neutral" />
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/60 p-3">
                  <p className="text-xs text-slate-500">Subjects</p>
                  <p className="mt-1 text-xl font-bold text-slate-100">{table.subjects?.length || 0}</p>
                </div>
                <div className="rounded-xl bg-slate-900/60 p-3">
                  <p className="text-xs text-slate-500">Roster</p>
                  <p className="mt-1 text-xl font-bold text-slate-100">{table.roster?.length || 0}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setSelectedTable(table)} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Open</button>
                <button type="button" onClick={() => setDeleteTableTarget(table)} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={14} /> Delete</button>
              </div>
            </div>
          ))}
        </section>
      ) : (
        <EmptyState icon={FileText} title="No mark tables yet" subtitle="Create a mark table to define subjects and grading for an exam, then enter marks by class or Excel import." />
      )}

      <Modal isOpen={createOpen} onClose={() => { if (!creatingTable) setCreateOpen(false) }} title="Create Mark Table" size="xl">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Table Name"><input className={inputClass(true)} value={createDraft.name} onChange={(event) => setCreateDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Half Yearly Exam 2026" /></Field>
            <Field label="Description (optional)"><input className={inputClass(true)} value={createDraft.description} onChange={(event) => setCreateDraft((current) => ({ ...current, description: event.target.value }))} /></Field>
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Classes</h3>
              <button type="button" onClick={addClassRow} className="h-8 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700">Add Class</button>
            </div>
            <div className="space-y-2">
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
            <p className="mt-2 text-xs text-slate-400">Will apply to <span className="font-bold text-slate-200">{previewRoster.length}</span> active student(s).</p>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Subjects</h3>
              <button type="button" onClick={addSubjectRow} className="h-8 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700">Add Subject</button>
            </div>
            <div className="space-y-3">
              {createDraft.subjectRows.map((row, index) => (
                <div key={index} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_auto_auto]">
                    <input className={inputClass(true)} value={row.label} onChange={(event) => updateSubjectRow(index, 'label', event.target.value)} placeholder="Mathematics" />
                    {!row.hasComponents && (
                      <input className={inputClass(true)} type="number" value={row.maxMarks} onChange={(event) => updateSubjectRow(index, 'maxMarks', event.target.value)} placeholder="Max marks" />
                    )}
                    <button type="button" onClick={() => removeSubjectRow(index)} className="h-11 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Remove</button>
                  </div>
                  <label className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                    <input type="checkbox" checked={row.hasComponents} onChange={() => toggleSubjectComponents(index)} className="h-4 w-4 accent-blue-500" />
                    Split into components (e.g. Internal Assessment + Final Exam)
                  </label>
                  {row.hasComponents && (
                    <div className="mt-2 space-y-2">
                      {row.components.map((component, componentIndex) => (
                        <div key={componentIndex} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_140px_auto]">
                          <input className={inputClass(true)} value={component.label} onChange={(event) => updateComponentRow(index, componentIndex, 'label', event.target.value)} placeholder="Internal Assessment" />
                          <input className={inputClass(true)} type="number" value={component.maxMarks} onChange={(event) => updateComponentRow(index, componentIndex, 'maxMarks', event.target.value)} placeholder="Max marks" />
                          <button type="button" onClick={() => removeComponentRow(index, componentIndex)} className="h-11 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Remove</button>
                        </div>
                      ))}
                      <button type="button" onClick={() => addComponentRow(index)} className="h-8 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700">Add Component</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Grading Scheme</h3>
              <button type="button" onClick={addGradingRow} className="h-8 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700">Add Band</button>
            </div>
            <div className="space-y-2">
              {createDraft.gradingRows.map((row, index) => (
                <div key={index} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                  <input className={inputClass(true)} type="number" value={row.minPercent} onChange={(event) => updateGradingRow(index, 'minPercent', event.target.value)} placeholder="Min %" />
                  <input className={inputClass(true)} type="number" value={row.maxPercent} onChange={(event) => updateGradingRow(index, 'maxPercent', event.target.value)} placeholder="Max %" />
                  <input className={inputClass(true)} value={row.grade} onChange={(event) => updateGradingRow(index, 'grade', event.target.value)} placeholder="Grade (A+)" />
                  <input className={inputClass(true)} type="number" value={row.cgpa} onChange={(event) => updateGradingRow(index, 'cgpa', event.target.value)} placeholder="CGPA (optional)" />
                  <button type="button" onClick={() => removeGradingRow(index)} className="h-11 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Remove</button>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Anything below every band you define is automatically marked Fail.</p>
          </section>

          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
            Once the first student's marks are submitted, this table's subjects and grading scheme lock -- delete and recreate the table if the structure needs to change.
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setCreateOpen(false)} disabled={creatingTable} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={createTableSubmit} disabled={creatingTable} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
            {creatingTable && <RefreshCw size={14} className="animate-spin" />}
            {creatingTable ? 'Creating...' : 'Create Mark Table'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteTableTarget)} onClose={() => { if (!deletingTable) setDeleteTableTarget(null) }} title="Delete Mark Table" size="sm">
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-300">This will permanently delete <span className="font-bold text-red-300">{deleteTableTarget?.name}</span> and every student's marks in it. This cannot be undone.</p>
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
            <button type="button" onClick={() => setDeleteTableTarget(null)} disabled={deletingTable} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={confirmDeleteTable} disabled={deletingTable} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60">
              {deletingTable && <RefreshCw size={14} className="animate-spin" />}
              {deletingTable ? 'Deleting...' : `Yes, Delete ${deleteTableTarget?.name || ''}`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
