import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { ensureFirebaseAuthReady, firebaseDb } from '../lib/firebase'

export const defaultSchoolSettings = {
  academicYear: '2026-27',
  hostelEnabled: false,
  gradeFeeDefaults: {},
  hostelFeeDefault: 0,
  name: '',
  owner: '',
  contact: '',
  location: '',
  pincode: '',
  state: '',
  syllabus: '',
  gradeFrom: 'LKG',
  gradeTo: '10',
  sections: 1,
  language: 'English',
  logoPreview: '',
  customSubjects: [],
  schoolCode: '',
  schoolSequence: 0,
}

// Combines the admin-assigned code + permanent sequence number into the prefix baked
// into every login ID this school generates going forward (e.g. "3LF"), so login IDs
// stay globally unique across schools without needing a "select your school" login
// step anywhere -- mirrors admin-dashboard/src/data/schoolsRepository.js's
// schoolLoginPrefix exactly. schoolCode/schoolSequence are admin-managed only (set
// once when the school is created in admin-dashboard) -- not part of PROFILE_FIELD_KEYS
// below, so management staff can never edit them from their own Settings page.
export function schoolLoginPrefix(settings = {}) {
  return `${settings.schoolSequence || ''}${settings.schoolCode || ''}`
}

// Firestore document IDs can't contain "/" -- it's parsed as a path separator, so an ID
// like "EMP/2024/001" silently writes to a different, deeply nested document instead of
// throwing, and the record then never shows up in the flat collection the app reads from.
// Every user-supplied ID used as a doc ID is sanitized before use, here and at the point
// records are normalized for import.
export function sanitizeIdSegment(value = '') {
  return String(value)
    .trim()
    .replace(/[/\\]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^\.+$/, '')
}

// Profile fields use the exact same names as admin-dashboard's schoolsRepository.js
// (buildSchoolPayload/emptySchool) on purpose -- both apps read and write the same
// schools/{schoolId} document, so there is no separate "sync" step: an edit saved here
// is the same edit admin-dashboard's Schools page sees on its next read, and vice versa.
const PROFILE_FIELD_KEYS = ['name', 'owner', 'contact', 'location', 'pincode', 'state', 'syllabus', 'gradeFrom', 'gradeTo', 'language', 'logoPreview']

export async function getSchoolSettings(schoolId) {
  if (!schoolId) return defaultSchoolSettings

  const snapshot = await getDoc(doc(firebaseDb, 'schools', schoolId))
  const data = snapshot.exists() ? snapshot.data() : {}
  const profileFields = PROFILE_FIELD_KEYS.reduce((accumulator, key) => {
    accumulator[key] = data[key] || defaultSchoolSettings[key]
    return accumulator
  }, {})

  return {
    ...defaultSchoolSettings,
    academicYear: data.academicYear || data.settings?.academicYear || defaultSchoolSettings.academicYear,
    hostelEnabled: Boolean(data.hostelEnabled ?? data.settings?.hostelEnabled ?? false),
    gradeFeeDefaults: data.gradeFeeDefaults || data.settings?.gradeFeeDefaults || defaultSchoolSettings.gradeFeeDefaults,
    hostelFeeDefault: Number(data.hostelFeeDefault ?? data.settings?.hostelFeeDefault ?? 0),
    ...profileFields,
    sections: Number(data.sections ?? defaultSchoolSettings.sections),
    customSubjects: Array.isArray(data.customSubjects) ? data.customSubjects : defaultSchoolSettings.customSubjects,
    schoolCode: data.schoolCode || defaultSchoolSettings.schoolCode,
    schoolSequence: Number(data.schoolSequence || data.legacyId || defaultSchoolSettings.schoolSequence),
  }
}

export async function saveSchoolSettings(schoolId, settings = {}) {
  if (!schoolId) return
  await ensureFirebaseAuthReady()

  const academicYear = settings.academicYear || defaultSchoolSettings.academicYear
  const hostelEnabled = Boolean(settings.hostelEnabled)
  const gradeFeeDefaults = settings.gradeFeeDefaults || {}
  const hostelFeeDefault = Number(settings.hostelFeeDefault || 0)

  const profileFields = {}
  PROFILE_FIELD_KEYS.forEach((key) => {
    if (settings[key] !== undefined) profileFields[key] = settings[key]
  })
  if (settings.sections !== undefined) profileFields.sections = Number(settings.sections)
  if (settings.customSubjects !== undefined) profileFields.customSubjects = settings.customSubjects

  await setDoc(
    doc(firebaseDb, 'schools', schoolId),
    {
      academicYear,
      hostelEnabled,
      gradeFeeDefaults,
      hostelFeeDefault,
      ...profileFields,
      settings: {
        academicYear,
        hostelEnabled,
        gradeFeeDefaults,
        hostelFeeDefault,
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function fetchTeachers(schoolId) {
  if (!schoolId) return []

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'teachers'))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function deleteAllTeachers(schoolId, onProgress) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'teachers'))
  const employeeIds = snapshot.docs.map((item) => item.id)
  const total = employeeIds.length
  const chunkSize = 100

  let deleted = 0
  onProgress?.(deleted, total)

  for (let start = 0; start < employeeIds.length; start += chunkSize) {
    const chunk = employeeIds.slice(start, start + chunkSize)
    const batch = writeBatch(firebaseDb)
    chunk.forEach((employeeId) => {
      batch.delete(doc(firebaseDb, 'schools', schoolId, 'teachers', employeeId))
      batch.delete(doc(firebaseDb, 'users', employeeId))
    })
    await batch.commit()
    deleted += chunk.length
    onProgress?.(deleted, total)
  }

  return total
}

export async function deleteAllStudents(schoolId, onProgress) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'students'))
  const students = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
  const total = students.length
  const chunkSize = 100

  let deleted = 0
  onProgress?.(deleted, total)

  for (let start = 0; start < students.length; start += chunkSize) {
    const chunk = students.slice(start, start + chunkSize)
    const batch = writeBatch(firebaseDb)
    chunk.forEach((student) => {
      const rollNumber = student.id
      const parentLoginId = student.parentLoginId || `P${rollNumber}`
      batch.delete(doc(firebaseDb, 'schools', schoolId, 'students', rollNumber))
      batch.delete(doc(firebaseDb, 'users', rollNumber))
      batch.delete(doc(firebaseDb, 'users', parentLoginId))
    })
    await batch.commit()
    deleted += chunk.length
    onProgress?.(deleted, total)
  }

  return total
}

// Batched writer for applying a newly created fee (or any fees[] change) to many
// students at once -- studentFeeUpdates is [{ id, fees }] where `fees` is the FULL
// updated fees array for that student (Firestore array fields are replaced wholesale
// on write, not deep-merged, so callers must pass the complete array).
export async function applyFeeToStudents(schoolId, studentFeeUpdates, onProgress) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()

  const total = studentFeeUpdates.length
  const chunkSize = 100
  let done = 0
  onProgress?.(done, total)

  for (let start = 0; start < studentFeeUpdates.length; start += chunkSize) {
    const chunk = studentFeeUpdates.slice(start, start + chunkSize)
    const batch = writeBatch(firebaseDb)
    chunk.forEach(({ id, fees }) => {
      batch.update(doc(firebaseDb, 'schools', schoolId, 'students', id), { fees, updatedAt: serverTimestamp() })
    })
    await batch.commit()
    done += chunk.length
    onProgress?.(done, total)
  }

  return total
}

export async function fetchTeacherLeaves(schoolId) {
  if (!schoolId) return []

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'teacherLeaves'))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function saveTeacherLeaveRecord(schoolId, leave) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()

  const leaveId = leave.id || doc(collection(firebaseDb, 'schools', schoolId, 'teacherLeaves')).id

  await setDoc(
    doc(firebaseDb, 'schools', schoolId, 'teacherLeaves', leaveId),
    {
      ...leave,
      id: leaveId,
      updatedAt: serverTimestamp(),
      createdAt: leave.createdAt || serverTimestamp(),
    },
    { merge: true },
  )

  return leaveId
}

export async function fetchStudents(schoolId) {
  if (!schoolId) return []

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'students'))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function fetchTransportRoutes(schoolId) {
  if (!schoolId) return []

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'transport'))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function saveTeacherRecord(schoolId, teacher, loginPrefix = '') {
  if (!schoolId) throw new Error('School ID is required.')
  if (!teacher.employeeId) throw new Error('Employee ID is required.')
  await ensureFirebaseAuthReady()

  const employeeId = sanitizeIdSegment(teacher.employeeId) || teacher.employeeId
  // The prefix goes into both the login ID and the initial password -- they start
  // out identical (e.g. "1GPSEMP001" for both) so a teacher only needs to remember
  // one string to sign in, and can change the password to something private later.
  // The canonical record still lives at schools/{schoolId}/teachers/{employeeId}
  // (already uniquely scoped by nesting) with a bare employeeId doc ID.
  const loginId = `${loginPrefix}${employeeId}`

  const payload = {
    ...teacher,
    employeeId,
    id: employeeId,
    loginId,
    defaultPassword: loginId,
    passwordChanged: teacher.passwordChanged ?? false,
    updatedAt: serverTimestamp(),
  }

  await setDoc(
    doc(firebaseDb, 'schools', schoolId, 'teachers', employeeId),
    {
      ...payload,
      createdAt: teacher.createdAt || serverTimestamp(),
    },
    { merge: true },
  )

  // This document's key is now the prefixed loginId, not the bare employeeId -- that
  // is what actually fixes the cross-school collision: two schools' "EMP001" used to
  // write to the exact same users/EMP001 doc and silently overwrite each other, since
  // the default password (also employeeId) gave no independent way to tell them apart.
  // A globally-unique key removes the collision at its source.
  await setDoc(
    doc(firebaseDb, 'users', loginId),
    {
      loginId,
      password: loginId,
      name: teacher.name || teacher.teacherName || '',
      type: 'teacher',
      role: teacher.role,
      schoolId,
      employeeId,
      passwordChanged: false,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function saveStudentRecord(schoolId, rawStudent, loginPrefix = '') {
  if (!schoolId) throw new Error('School ID is required.')
  if (!rawStudent.rollNumber) throw new Error('Roll number is required.')
  await ensureFirebaseAuthReady()

  const rollNumber = sanitizeIdSegment(rawStudent.rollNumber) || rawStudent.rollNumber
  const student = { ...rawStudent, rollNumber, id: rollNumber }
  const loginId = `${loginPrefix}${rollNumber}`
  const parentLoginId = student.parentLoginId || `${loginPrefix}P${rollNumber}`
  // Login ID and initial password start out identical (e.g. "1GPS2526001" for
  // both) -- one string to remember, changeable later from the person's own
  // profile once a change-password flow exists.
  await setDoc(
    doc(firebaseDb, 'schools', schoolId, 'students', rollNumber),
    {
      ...student,
      rollNumber,
      id: rollNumber,
      loginId,
      defaultPassword: loginId,
      passwordChanged: false,
      parentLoginId,
      parentDefaultPassword: parentLoginId,
      feeCategory: student.feeCategory || student.feesCategory || 'General',
      feesCategory: student.feesCategory || student.feeCategory || 'General',
      staffMemberId: student.staffMemberId || '',
      staffMemberLink: student.staffMemberLink || student.staffMemberId || '',
      transportRouteId: student.transportRouteId || '',
      transportStopIndex: student.transportStopIndex || '',
      updatedAt: serverTimestamp(),
      createdAt: student.createdAt || serverTimestamp(),
    },
    { merge: true },
  )

  await setDoc(
    doc(firebaseDb, 'users', loginId),
    {
      loginId,
      password: loginId,
      name: student.studentName || student.name || '',
      type: 'student',
      schoolId,
      rollNumber,
      grade: student.grade || '',
      section: student.section || '',
      passwordChanged: false,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  )

  await setDoc(
    doc(firebaseDb, 'users', parentLoginId),
    {
      loginId: parentLoginId,
      password: parentLoginId,
      name: student.fatherName || student.motherName || student.father?.name || student.mother?.name || 'Parent',
      type: 'parent',
      schoolId,
      studentId: rollNumber,
      studentName: student.studentName || student.name || '',
      passwordChanged: false,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  )

  if (student.transportRouteId && student.transportStopIndex !== undefined && student.transportStopIndex !== null && student.transportStopIndex !== '') {
    await linkStudentToTransportStop(schoolId, student.transportRouteId, student.transportStopIndex, student)
  }
}

export async function linkStudentToTransportStop(schoolId, routeId, stopIndex, student) {
  if (!schoolId || !routeId || stopIndex === '' || stopIndex === undefined || stopIndex === null) return
  await ensureFirebaseAuthReady()

  await addDoc(
    collection(firebaseDb, 'schools', schoolId, 'transport', routeId, 'stops', String(stopIndex), 'students'),
    {
      studentId: student.rollNumber || student.id,
      studentName: student.name || student.studentName || '',
      class: student.grade || '',
      section: student.section || '',
      rollNumber: student.rollNumber || '',
      createdAt: serverTimestamp(),
    },
  )
}

export async function saveFeeRecord(schoolId, fee) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()

  await addDoc(collection(firebaseDb, 'schools', schoolId, 'fees'), {
    ...fee,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function fetchFeeRecords(schoolId) {
  if (!schoolId) return []

  const snapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'fees'))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function convertStaffChildrenForTeacher(schoolId, employeeId) {
  await ensureFirebaseAuthReady()
  const students = await fetchStudents(schoolId)
  const affected = students.filter((student) => (
    (student.feeCategory || student.feesCategory) === 'Staff Child'
    && (student.staffMemberId || student.staffMemberLink) === employeeId
  ))

  await Promise.all(
    affected.map((student) => updateDoc(doc(firebaseDb, 'schools', schoolId, 'students', student.id), {
      feeCategory: 'General',
      feesCategory: 'General',
      staffMemberId: '',
      staffMemberLink: '',
      updatedAt: serverTimestamp(),
    })),
  )

  return affected.length
}

// Keeps schools/{schoolId}.students (the count admin-dashboard's Revenue and Schools
// pages already read -- billing is students * collectionRatePerStudent, computed live
// there) in sync with the real roster, instead of relying on someone manually updating
// that number. Called after a student is added (single add or bulk import), never on
// the critical path -- if this fails, the student is still saved; only the admin-side
// count would lag until the next successful sync.
export async function syncStudentCountToAdmin(schoolId) {
  if (!schoolId) return

  try {
    const studentsSnapshot = await getDocs(collection(firebaseDb, 'schools', schoolId, 'students'))
    const actualCount = studentsSnapshot.size

    const schoolRef = doc(firebaseDb, 'schools', schoolId)
    const schoolSnapshot = await getDoc(schoolRef)
    if (!schoolSnapshot.exists()) return

    const previousCount = Number(schoolSnapshot.data().students || 0)
    if (actualCount === previousCount) return

    await ensureFirebaseAuthReady()
    await updateDoc(schoolRef, {
      students: actualCount,
      lastStudentCountUpdate: serverTimestamp(),
    })
  } catch (error) {
    // Secondary sync -- never block or surface errors on the student add/import flow.
    console.error('syncStudentCountToAdmin error:', error)
  }
}
