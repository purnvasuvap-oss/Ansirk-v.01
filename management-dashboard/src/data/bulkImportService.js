import * as XLSX from 'xlsx'
import { getImportFields } from './importSchemas'
import { extractSpreadsheetHeaders, normalizeSpreadsheetHeader, sheetToRows } from './spreadsheetImportService'
import { sanitizeIdSegment, saveStudentRecord, saveTeacherRecord } from './schoolManagementRepository'

export { sanitizeIdSegment }

export const teacherRoleOptions = [
  'Subject Teacher',
  'Class Teacher',
  'Year In-charge',
  'Floor In-charge',
  'Division In-charge',
  'Vice Principal',
  'Headmaster / Headmistress',
  'Principal',
]

export const feeCategoryOptions = [
  'General',
  'EWS',
  'SC',
  'ST',
  'OBC',
  'BC-A',
  'BC-B',
  'BC-C',
  'BC-D',
  'Scholarship',
  'Staff Child',
]

export const divisionOptions = ['Primary (LKG-5)', 'High School (6-10)', 'Both']

export function splitCommaList(value = '') {
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function booleanFromSheet(value, fallback = false) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (!normalized) return fallback
  return ['yes', 'y', 'true', '1', 'enabled', 'on'].includes(normalized)
}

export async function parseUploadedFile(file) {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { cellNF: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rows = sheetToRows(sheet)
  const headers = (rows[0] || []).map((header) => String(header || '').trim())
  const dataRows = rows
    .slice(1)
    .filter((row) => row.some((cell) => cell !== undefined && cell !== null && String(cell).trim() !== ''))
  return { headers, dataRows, sampleRows: dataRows.slice(0, 3) }
}

// Google Sheets / spreadsheetImportService rows arrive as row objects keyed by header
// (from parseCsvText / rowsFromWorkbook). This adapts them into the {headers, dataRows}
// shape the rest of this file works with, so both entry points share one pipeline.
export function rowObjectsToHeaderRows(rows = []) {
  const headers = extractSpreadsheetHeaders(rows)
  const dataRows = rows.map((row) => headers.map((header) => {
    const value = row[header]
    return value === undefined || value === null ? '' : String(value).trim()
  }))
  return { headers, dataRows, sampleRows: dataRows.slice(0, 3) }
}

function aliasesForField(field = {}) {
  return [field.key, field.label, ...(field.aliases || [])]
    .map((value) => normalizeSpreadsheetHeader(value))
    .filter(Boolean)
}

function buildFallbackColumnMapping(headers = [], importType = 'students', customFields = null) {
  const fields = customFields || getImportFields(importType === 'teachers' ? 'teacher' : 'student')
  const mappings = headers.map((header) => {
    const normalizedHeader = normalizeSpreadsheetHeader(header)
    const matchedField = fields.find((field) => aliasesForField(field).some((alias) => (
      normalizedHeader === alias || normalizedHeader.includes(alias) || alias.includes(normalizedHeader)
    )))

    return {
      sourceColumn: header,
      targetField: matchedField?.key || null,
      transformation: 'none',
      transformNote: matchedField ? 'Local alias match' : 'No confident match',
      confidence: matchedField ? 0.6 : 0,
    }
  })

  const groupedTargets = mappings.reduce((accumulator, mapping) => {
    if (!mapping.targetField) return accumulator
    accumulator[mapping.targetField] = [...(accumulator[mapping.targetField] || []), mapping.sourceColumn]
    return accumulator
  }, {})

  const mergeGroups = Object.entries(groupedTargets)
    .filter(([targetField, sourceColumns]) => !customFields && sourceColumns.length > 1 && ['fullAddress', 'address', 'qualifications'].includes(targetField))
    .map(([targetField, sourceColumns]) => ({
      targetField,
      sourceColumns,
      separator: targetField === 'qualifications' ? ', ' : ', ',
    }))

  const mergeTargets = new Set(mergeGroups.map((group) => group.targetField))
  return {
    importType,
    source: 'manual-fallback',
    mappings: mappings.map((mapping) => (
      mergeTargets.has(mapping.targetField)
        ? { ...mapping, transformation: 'merge', transformNote: `Merge into ${mapping.targetField}` }
        : mapping
    )),
    unmappedColumns: mappings.filter((mapping) => !mapping.targetField).map((mapping) => mapping.sourceColumn),
    mergeGroups,
  }
}

function cleanGeminiJson(text = '') {
  return String(text).replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
}

export async function getColumnMapping(headers, sampleRows, importType, apiKey, customFields = null) {
  const teacherFieldList = `
    employeeId, teacherName, gender, dateOfBirth, phone, email, address,
    subjects, assignedClasses, role, classTeacherOf, yearInchargeOf,
    qualifications, pastWorkExperience, experienceAtSchool,
    salary, status, notes
  `

  const studentFieldList = `
    rollNumber, admissionNumber, studentName, dateOfBirth, gender,
    bloodGroup, fullAddress, grade, section, feeCategory,
    busRoute, busStop, canteenSubscribed, hostelEnrolled,
    fatherName, fatherOccupation, fatherContact, fatherEmail,
    motherName, motherOccupation, motherContact, motherEmail,
    guardianName, guardianRelation, guardianContact, guardianEmail,
    healthRecord, admissionDate, academicFees, casteCategory
  `

  const fieldList = customFields
    ? customFields.map((field) => `${field.key} (${field.label})`).join(', ')
    : importType === 'teachers' ? teacherFieldList : studentFieldList

  const prompt = `
You are a data mapping assistant for an Indian school management system called ANSIRK.
You will receive column headers and sample data from a school Excel or CSV file.
Map each column to the correct field in our system.

Our ${importType} fields are:
${fieldList}

Column headers from the uploaded file:
${JSON.stringify(headers)}

Sample data row 1: ${JSON.stringify(sampleRows[0] || [])}
Sample data row 2: ${JSON.stringify(sampleRows[1] || [])}
Sample data row 3: ${JSON.stringify(sampleRows[2] || [])}

IMPORTANT RULES:
1. Column names may be in any format - abbreviations, Hindi words, merged columns.
2. Address may be split across multiple columns (door no, street, city, pincode) or merged
   -> map all of them to the address field for this import type (fullAddress for students,
   address for teachers) and note they should be merged.
3. Qualifications may be split (QUAL1, QUAL2, QUAL3) -> map all to qualifications, note merge.
4. Some columns may not match any field -> mark as unmapped.
5. Be smart: "DOB", "Date of Birth", "Birth Date", "जन्म तिथि" all = dateOfBirth.
6. "Father Mob", "Dad Number", "Father Mobile", "पिता का नंबर" all = fatherContact.
7. Return confidence score 0 to 1 for each mapping.

Return ONLY valid JSON, no explanation text:
{
  "importType": "${importType}",
  "mappings": [
    {
      "sourceColumn": "exact column name from file",
      "targetField": "our field name OR null if unmapped",
      "transformation": "none | merge | split | dateFormat | combine",
      "transformNote": "e.g. merge QUAL1+QUAL2+QUAL3 into qualifications",
      "confidence": 0.95
    }
  ],
  "unmappedColumns": ["columns that could not be mapped"],
  "mergeGroups": [
    {
      "targetField": "fullAddress",
      "sourceColumns": ["Door No", "Street", "City", "Pincode"],
      "separator": ", "
    }
  ]
}
`

  const trimmedKey = String(apiKey || import.meta.env.VITE_GEMINI_API_KEY || '').trim()
  if (!trimmedKey) {
    return buildFallbackColumnMapping(headers, importType, customFields)
  }

  try {
    const response = await fetch(
      // gemini-1.5-flash has been retired by Google (404s). gemini-2.5-flash is the
      // current stable flash-tier replacement. thinkingBudget: 0 is required --
      // gemini-2.5-flash reasons by default and those thinking tokens count against
      // maxOutputTokens, which previously starved the actual JSON output.
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(trimmedKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 8000, thinkingConfig: { thinkingBudget: 0 }, responseMimeType: 'application/json' },
        }),
      },
    )
    const data = await response.json()
    if (!response.ok) {
      throw new Error(data?.error?.message || 'Gemini mapping failed.')
    }

    const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim() || ''
    if (!text) {
      throw new Error('Gemini returned an empty mapping response.')
    }
    const parsed = JSON.parse(cleanGeminiJson(text))
    const fallback = buildFallbackColumnMapping(headers, importType, customFields)

    return {
      importType,
      source: 'gemini',
      mappings: headers.map((header) => {
        const mapping = parsed.mappings?.find((item) => item.sourceColumn === header)
        return mapping || fallback.mappings.find((item) => item.sourceColumn === header) || {
          sourceColumn: header,
          targetField: null,
          transformation: 'none',
          transformNote: 'No confident match',
          confidence: 0,
        }
      }),
      unmappedColumns: Array.isArray(parsed.unmappedColumns) ? parsed.unmappedColumns : fallback.unmappedColumns,
      mergeGroups: Array.isArray(parsed.mergeGroups) ? parsed.mergeGroups : fallback.mergeGroups,
    }
  } catch {
    return buildFallbackColumnMapping(headers, importType, customFields)
  }
}

export function applyMappingsToRow(rawRow, headers, mappings, mergeGroups) {
  const result = {}

  mappings.forEach((mapping) => {
    if (!mapping.targetField) return
    const colIndex = headers.indexOf(mapping.sourceColumn)
    if (colIndex === -1) return
    const value = rawRow[colIndex]
    if (value === undefined || value === null || value === '') return
    result[mapping.targetField] = String(value).trim()
  })

  mergeGroups.forEach((group) => {
    const parts = group.sourceColumns
      .map((col) => {
        const idx = headers.indexOf(col)
        return idx !== -1 ? String(rawRow[idx] || '').trim() : ''
      })
      .filter(Boolean)
    if (parts.length > 0) {
      result[group.targetField] = parts.join(group.separator || ', ')
    }
  })

  return result
}

const leadershipRoleOptions = ['Principal', 'Vice Principal', 'Headmaster / Headmistress']

function looksLikePhone(value = '') {
  const digitsOnly = String(value).replace(/[\s-()]/g, '')
  return /^(\+?91)?[6-9]\d{9}$/.test(digitsOnly)
}

function looksLikeEmail(value = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())
}

const roleFieldRequirements = [
  ['Class Teacher', 'classTeacherOf', 'Class Teacher Of'],
  ['Year In-charge', 'yearInchargeOf', 'Year In-charge Of'],
  ['Floor In-charge', 'floorInchargeOf', 'Floor In-charge Of'],
  ['Division In-charge', 'divisionInchargeOf', 'Division In-charge Of'],
]

export function validateTeacherRecord(record = {}) {
  const issues = []

  const employeeIdRaw = String(record.employeeId || '').trim()
  if (!employeeIdRaw) {
    issues.push({ field: 'employeeId', severity: 'required', message: 'Missing Employee ID' })
  } else {
    const sanitized = sanitizeIdSegment(employeeIdRaw)
    if (sanitized !== employeeIdRaw) {
      issues.push({ field: 'employeeId', severity: 'info', message: `Employee ID "${employeeIdRaw}" contains a "/" which Firestore cannot store in a document ID -- it will be saved as "${sanitized}" (login ID/password will use this corrected value too).` })
    }
  }

  if (!String(record.teacherName || record.name || '').trim()) issues.push({ field: 'teacherName', severity: 'required', message: 'Missing Teacher Name' })
  if (!String(record.gender || '').trim()) issues.push({ field: 'gender', severity: 'required', message: 'Missing Gender' })

  const phone = String(record.phone || '').trim()
  if (!phone) issues.push({ field: 'phone', severity: 'required', message: 'Missing Phone' })
  else if (!looksLikePhone(phone)) issues.push({ field: 'phone', severity: 'required', message: `Phone "${phone}" does not look like a valid 10-digit mobile number` })

  const email = String(record.email || '').trim()
  if (email && !looksLikeEmail(email)) issues.push({ field: 'email', severity: 'recommended', message: `Email "${email}" does not look valid` })

  if (!String(record.address || '').trim()) issues.push({ field: 'address', severity: 'recommended', message: 'Missing Home Address' })

  if (!String(record.subjects || '').trim()) issues.push({ field: 'subjects', severity: 'required', message: 'Missing Subject(s)' })

  const roles = splitCommaList(record.role)
  const isLeadership = roles.some((role) => leadershipRoleOptions.includes(role))
  if (!isLeadership && !String(record.assignedClasses || '').trim()) {
    issues.push({ field: 'assignedClasses', severity: 'required', message: 'Missing Assigned Classes (needed unless role is Principal / Vice Principal / Headmaster)' })
  }

  const subjectCount = splitCommaList(record.subjects).length
  if (subjectCount > 1) {
    issues.push({ field: 'subjectAssignments', severity: 'info', message: `${subjectCount} subjects listed (${record.subjects}) but a spreadsheet can only give one flat class list -- the same classes will be applied to every subject. Open this teacher after import and adjust per-subject classes individually if they actually differ.` })
  }

  roleFieldRequirements.forEach(([roleName, key, label]) => {
    if (roles.includes(roleName) && !String(record[key] || '').trim()) {
      issues.push({ field: key, severity: 'required', message: `Role "${roleName}" is set but "${label}" is missing -- which class/year/floor/division is not specified.` })
    }
  })

  if (!String(record.qualifications || '').trim()) issues.push({ field: 'qualifications', severity: 'required', message: 'Missing Qualifications' })
  if (!String(record.photoUrl || '').trim()) issues.push({ field: 'photoUrl', severity: 'info', message: 'No photo provided -- can be added later from the teacher profile.' })

  return issues
}

export function validateStudentRecord(record = {}, gradeFeeDefaults = {}) {
  const issues = []

  const rollNumberRaw = String(record.rollNumber || '').trim()
  if (!rollNumberRaw) {
    issues.push({ field: 'rollNumber', severity: 'required', message: 'Missing Roll Number' })
  } else {
    const sanitized = sanitizeIdSegment(rollNumberRaw)
    if (sanitized !== rollNumberRaw) {
      issues.push({ field: 'rollNumber', severity: 'info', message: `Roll Number "${rollNumberRaw}" contains a "/" which Firestore cannot store in a document ID -- it will be saved as "${sanitized}" (login ID/password will use this corrected value too).` })
    }
  }

  if (!String(record.studentName || record.name || '').trim()) issues.push({ field: 'studentName', severity: 'required', message: 'Missing Student Name' })
  if (!String(record.grade || '').trim()) issues.push({ field: 'grade', severity: 'required', message: 'Missing Grade' })
  if (!String(record.section || '').trim()) issues.push({ field: 'section', severity: 'required', message: 'Missing Section' })
  if (!String(record.feeCategory || '').trim()) issues.push({ field: 'feeCategory', severity: 'required', message: 'Missing Fee Category' })

  if (!String(record.fatherContact || '').trim() && !String(record.motherContact || '').trim() && !String(record.guardianContact || '').trim()) {
    issues.push({ field: 'fatherContact', severity: 'recommended', message: 'No parent/guardian contact number given (father, mother, or guardian)' })
  }
  if (!String(record.fullAddress || record.address || '').trim()) issues.push({ field: 'fullAddress', severity: 'recommended', message: 'Missing Full Address' })
  if (!String(record.dateOfBirth || '').trim()) issues.push({ field: 'dateOfBirth', severity: 'recommended', message: 'Missing Date of Birth' })

  const fatherContact = String(record.fatherContact || '').trim()
  if (fatherContact && !looksLikePhone(fatherContact)) issues.push({ field: 'fatherContact', severity: 'recommended', message: `Father Contact "${fatherContact}" does not look like a valid mobile number` })
  const motherContact = String(record.motherContact || '').trim()
  if (motherContact && !looksLikePhone(motherContact)) issues.push({ field: 'motherContact', severity: 'recommended', message: `Mother Contact "${motherContact}" does not look like a valid mobile number` })
  const guardianContact = String(record.guardianContact || '').trim()
  if (guardianContact && !looksLikePhone(guardianContact)) issues.push({ field: 'guardianContact', severity: 'recommended', message: `Guardian Contact "${guardianContact}" does not look like a valid mobile number` })
  const fatherEmail = String(record.fatherEmail || '').trim()
  if (fatherEmail && !looksLikeEmail(fatherEmail)) issues.push({ field: 'fatherEmail', severity: 'recommended', message: `Father Email "${fatherEmail}" does not look valid` })
  const motherEmail = String(record.motherEmail || '').trim()
  if (motherEmail && !looksLikeEmail(motherEmail)) issues.push({ field: 'motherEmail', severity: 'recommended', message: `Mother Email "${motherEmail}" does not look valid` })

  const busRoute = String(record.busRoute || '').trim()
  if (busRoute && busRoute.toLowerCase() !== 'not using school bus' && !String(record.busStop || '').trim()) {
    issues.push({ field: 'busStop', severity: 'info', message: `Bus route "${busRoute}" given but no Bus Stop specified.` })
  }
  if (!String(record.photoUrl || '').trim()) issues.push({ field: 'photoUrl', severity: 'info', message: 'No photo provided -- can be added later from the student profile.' })

  const gradeKey = String(record.grade || '').trim()
  const gradeDefaultAmount = Number(gradeFeeDefaults[gradeKey] || 0)
  if (gradeDefaultAmount > 0) {
    issues.push({ field: 'academicFees', severity: 'info', message: `Academic Fee will be Rs.${gradeDefaultAmount} from the Grade Fee Default set for "${gradeKey}"${record.academicFees ? ` (the sheet's own Academic Fees value of Rs.${Number(record.academicFees)} for this row is not used)` : ''}.` })
  } else {
    issues.push({ field: 'academicFees', severity: 'info', message: `No Grade Fee Default is configured for grade "${gradeKey || '(missing)'}" -- this student will be imported with no fee record. Set a Grade Fee Default on the Fees page, or add one manually afterward.` })
  }

  return issues
}

export function getFieldCoverage(mappings = [], importType = 'students', filledCounts = {}, totalRows = 0, customFields = null) {
  const fields = customFields || getImportFields(importType === 'teachers' ? 'teacher' : 'student')
  return fields.map((field) => {
    const mapping = mappings.find((item) => item.targetField === field.key)
    return {
      key: field.key,
      label: field.label,
      required: Boolean(field.required),
      mapped: Boolean(mapping),
      sourceColumn: mapping?.sourceColumn || '',
      filledRows: filledCounts[field.key] || 0,
      totalRows,
    }
  })
}

export function validateImportRows({ dataRows = [], headers = [], mappings = [], mergeGroups = [], importType = 'students', gradeFeeDefaults = {} }) {
  const fields = getImportFields(importType === 'teachers' ? 'teacher' : 'student')
  const rowIssues = []
  const filledCounts = {}
  fields.forEach((field) => { filledCounts[field.key] = 0 })

  dataRows.forEach((raw, index) => {
    const record = applyMappingsToRow(raw, headers, mappings, mergeGroups)
    fields.forEach((field) => {
      if (String(record[field.key] || '').trim()) filledCounts[field.key] += 1
    })
    const issues = importType === 'teachers' ? validateTeacherRecord(record) : validateStudentRecord(record, gradeFeeDefaults)
    if (issues.length) {
      rowIssues.push({ row: index + 1, issues })
    }
  })

  return {
    rowIssues,
    rowsWithIssues: rowIssues.length,
    totalRows: dataRows.length,
    fieldCoverage: getFieldCoverage(mappings, importType, filledCounts, dataRows.length),
  }
}

export function buildSubjectAssignments(subjects = [], classes = []) {
  if (!subjects.length) return []
  // A flat sheet cannot express "Math -> 7A,7B / Science -> 8A" unless it has
  // structured per-subject columns, which is rare. Best-effort default:
  // associate every listed class with every listed subject.
  return subjects.map((subject) => ({ subject, classes: [...classes] }))
}

export function normalizeTeacherImportRecord(record = {}, index = 0, loginPrefix = '') {
  const fallbackId = `EMP${String(index + 1).padStart(3, '0')}`
  const employeeId = sanitizeIdSegment(record.employeeId || fallbackId) || fallbackId
  const parsedRoles = splitCommaList(record.role)
  const roles = parsedRoles.length ? parsedRoles : ['Subject Teacher']
  const isLeadership = roles.some((role) => leadershipRoleOptions.includes(role))
  const subjects = splitCommaList(record.subjects)
  const classes = isLeadership ? ['All Classes'] : splitCommaList(record.assignedClasses)

  return {
    employeeId,
    name: record.teacherName || record.name || '',
    gender: record.gender || 'Other',
    dateOfBirth: record.dateOfBirth || '',
    phone: record.phone || '',
    email: record.email || '',
    address: record.address || '',
    subjects,
    subjectAssignments: buildSubjectAssignments(subjects, classes),
    assignedClasses: classes,
    roles,
    role: roles.join(', '),
    classTeacherOf: roles.includes('Class Teacher') ? record.classTeacherOf || '' : '',
    yearInchargeOf: roles.includes('Year In-charge') ? record.yearInchargeOf || '' : '',
    floorInchargeOf: roles.includes('Floor In-charge') ? record.floorInchargeOf || '' : '',
    divisionInchargeOf: roles.includes('Division In-charge') ? record.divisionInchargeOf || '' : '',
    qualifications: splitCommaList(record.qualifications),
    pastWorkExperience: String(record.pastWorkExperience || '').trim() ? [String(record.pastWorkExperience).trim()] : [],
    experienceAtSchool: record.experienceAtSchool || '',
    extracurricularAchievements: [],
    salary: record.salary ? Number(record.salary) : '',
    status: record.status || 'Active',
    notes: record.notes || '',
    photoUrl: record.photoUrl || '',
    loginId: `${loginPrefix}${employeeId}`,
    defaultPassword: `${loginPrefix}${employeeId}`,
    passwordChanged: false,
  }
}

// Shared shape for a single fee ledger entry on a student, matching normalizeFeeRecord
// in Students.jsx: totalAmount is fixed at creation, payments[] accrues over time, and
// totalPaid/totalPending/status are always derived from payments -- never stored stale.
export function buildFeeEntry({ type, amount, dueDate = '', academicYear = '', idSuffix = '' }) {
  const totalAmount = Number(amount || 0)
  return {
    id: `FEE-${Date.now()}-${idSuffix || Math.random().toString(36).slice(2, 7)}`,
    type,
    totalAmount,
    dueDate,
    academicYear,
    payments: [],
    totalPaid: 0,
    totalPending: totalAmount,
    status: 'Pending',
  }
}

export function normalizeStudentImportRecord(record = {}, index = 0, gradeFeeDefaults = {}, hostelFeeDefault = 0, loginPrefix = '') {
  const fallbackRollNumber = String(index + 1).padStart(3, '0')
  const rollNumber = sanitizeIdSegment(record.rollNumber || fallbackRollNumber) || fallbackRollNumber
  const hostelEnrolled = booleanFromSheet(record.hostelEnrolled, false)
  const canteenSubscribed = booleanFromSheet(record.canteenSubscribed, hostelEnrolled ? false : Boolean(record.canteenSubscribed))
  const studentName = record.studentName || record.name || ''
  const feeCategory = feeCategoryOptions.includes(record.feeCategory) ? record.feeCategory : 'General'
  const staffMemberLink = String(record.staffMemberLink || record.staffMemberId || '').trim()
  const grade = record.grade || ''

  // Grade Fee Default always seeds the Annual Tuition Fee at creation, for both manual
  // Add Student and bulk import -- an Academic Fees column in the sheet is intentionally
  // NOT used to override it (a school's historical export may carry stale/placeholder
  // amounts). Per-student adjustments happen afterward via Edit Amount, never at import.
  //
  // Admission Fee is deliberately NOT auto-generated here. It's a one-time charge for a
  // genuinely new enrollment, not something every student record should get just by being
  // added/imported (most rows in a bulk import are existing students at an already-running
  // school, not new admissions). When a student really is a new admission, add that fee for
  // them specifically from the Fees page's Add New Fee flow.
  const tuitionAmount = Number(gradeFeeDefaults[grade] || 0)
  const fees = []
  if (tuitionAmount > 0) fees.push(buildFeeEntry({ type: 'Annual Tuition Fee', amount: tuitionAmount, idSuffix: 'tuition' }))
  if (hostelEnrolled && Number(hostelFeeDefault) > 0) fees.push(buildFeeEntry({ type: 'Hostel Fee', amount: hostelFeeDefault, idSuffix: 'hostel' }))

  return {
    id: rollNumber,
    rollNumber,
    admissionNumber: record.admissionNumber || '',
    name: studentName,
    studentName,
    dateOfBirth: record.dateOfBirth || '',
    gender: record.gender || 'Male',
    bloodGroup: record.bloodGroup || '',
    address: record.fullAddress || record.address || '',
    fullAddress: record.fullAddress || record.address || '',
    grade: record.grade || '',
    section: record.section || '',
    feeCategory,
    feesCategory: feeCategory,
    staffMemberId: record.staffMemberId || '',
    staffMemberLink,
    transportRouteId: record.transportRouteId || '',
    transportStopIndex: record.transportStopIndex || '',
    hostelEnrolled,
    canteenSubscribed,
    busRoute: record.busRoute || 'Not using school bus',
    busStop: record.busStop || '',
    fatherName: record.fatherName || '',
    fatherOccupation: record.fatherOccupation || '',
    fatherContact: record.fatherContact || '',
    fatherEmail: record.fatherEmail || '',
    motherName: record.motherName || '',
    motherOccupation: record.motherOccupation || '',
    motherContact: record.motherContact || '',
    motherEmail: record.motherEmail || '',
    guardianName: record.guardianName || '',
    guardianRelation: record.guardianRelation || '',
    guardianContact: record.guardianContact || '',
    guardianEmail: record.guardianEmail || '',
    father: { name: record.fatherName || '', occupation: record.fatherOccupation || '', contact: record.fatherContact || '', email: record.fatherEmail || '' },
    mother: { name: record.motherName || '', occupation: record.motherOccupation || '', contact: record.motherContact || '', email: record.motherEmail || '' },
    guardian: record.guardianName ? { name: record.guardianName, relation: record.guardianRelation || '', contact: record.guardianContact || '', email: record.guardianEmail || '' } : null,
    healthRecord: record.healthRecord || '',
    admissionDate: record.admissionDate || '',
    academicFees: record.academicFees ? Number(record.academicFees) : '',
    casteCategory: record.casteCategory || 'General',
    status: record.status || 'Active',
    photoUrl: record.photoUrl || '',
    studentLoginId: `${loginPrefix}${rollNumber}`,
    studentPassword: `${loginPrefix}${rollNumber}`,
    parentLoginId: `${loginPrefix}P${rollNumber}`,
    parentPassword: `${loginPrefix}P${rollNumber}`,
    results: [],
    achievements: [],
    fees,
  }
}

export async function importRecords({ dataRows, headers, mappings, mergeGroups, importType, schoolId, onProgress, gradeFeeDefaults = {}, hostelFeeDefault = 0, loginPrefix = '' }) {
  const results = { success: 0, skipped: 0, errors: [], importedRecords: [] }

  for (let i = 0; i < dataRows.length; i += 1) {
    const raw = dataRows[i]
    const record = applyMappingsToRow(raw, headers, mappings, mergeGroups)
    onProgress?.({ current: i + 1, total: dataRows.length })

    try {
      if (importType === 'teachers') {
        const teacher = normalizeTeacherImportRecord(record, i, loginPrefix)
        await saveTeacherRecord(schoolId, teacher, loginPrefix)
        results.importedRecords.push(teacher)
      } else {
        const student = normalizeStudentImportRecord(record, i, gradeFeeDefaults, hostelFeeDefault, loginPrefix)
        await saveStudentRecord(schoolId, student, loginPrefix)
        results.importedRecords.push(student)
      }

      results.success += 1
    } catch (error) {
      results.errors.push({ row: i + 1, error: error.message })
      results.skipped += 1
    }
  }

  onProgress?.(null)
  return results
}
