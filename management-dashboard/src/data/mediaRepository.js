import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import { ensureFirebaseAuthReady, firebaseDb } from '../lib/firebase'

function galleriesRef(schoolId) {
  return collection(firebaseDb, 'schools', schoolId, 'galleries')
}

export async function fetchGalleries(schoolId) {
  if (!schoolId) return []
  const snapshot = await getDocs(galleriesRef(schoolId))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

// A gallery is just event metadata plus a Google Drive folder link -- the actual
// photos/videos stay in the school's own Drive, never copied into our Storage. This
// keeps our storage cost at zero and means we never hold a copy of a school's content
// (which could include anything from dance recitals to sensitive event footage).
export async function createGallery(schoolId, gallery) {
  if (!schoolId) throw new Error('School ID is required.')
  if (!gallery.driveLink) throw new Error('A Google Drive folder link is required.')
  await ensureFirebaseAuthReady()

  const docRef = await addDoc(galleriesRef(schoolId), {
    ...gallery,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return docRef.id
}

export async function updateGalleryLink(schoolId, galleryId, driveLink) {
  if (!schoolId || !galleryId) throw new Error('School ID and gallery ID are required.')
  await ensureFirebaseAuthReady()
  await setDoc(
    doc(firebaseDb, 'schools', schoolId, 'galleries', galleryId),
    { driveLink, updatedAt: serverTimestamp() },
    { merge: true },
  )
}

export async function deleteGallery(schoolId, galleryId) {
  if (!schoolId || !galleryId) throw new Error('School ID and gallery ID are required.')
  await ensureFirebaseAuthReady()
  await deleteDoc(doc(firebaseDb, 'schools', schoolId, 'galleries', galleryId))
}

function normalizeClassToken(value = '') {
  return String(value).replace(/[\s-]+/g, '').toUpperCase()
}

// Resolves a tagging selection into a concrete, permanent snapshot of student roll numbers.
// This snapshot -- not a live "students currently in this grade" lookup -- is what a
// gallery's visibility is based on, so it stays correct for the exact cohort even after
// those students are promoted to later grades in future years.
export function resolveStudentIds({ mode, grade, section, specificStudentIds = [], students = [] }) {
  if (mode === 'specific') {
    return Array.from(new Set(specificStudentIds))
  }

  const activeStudents = students.filter((student) => student.status === 'Active')

  if (mode === 'wholeSchool') {
    return activeStudents.map((student) => student.rollNumber || student.id)
  }

  if (mode === 'classSection') {
    return activeStudents
      .filter((student) => student.grade === grade && (!section || student.section === section))
      .map((student) => student.rollNumber || student.id)
  }

  return []
}

// Best-effort auto-suggestion only -- teacher class-assignment strings aren't guaranteed to
// match the Students grade/section format exactly, so the caller always shows this as an
// editable starting point, never a silent binding.
export function suggestTeacherIds({ grade, section, teachers = [] }) {
  if (!grade) return []
  const target = normalizeClassToken(`${grade}${section || ''}`)

  return teachers
    .filter((teacher) => {
      const classes = [
        ...(teacher.assignedClasses || []),
        ...(teacher.subjectAssignments || []).flatMap((assignment) => assignment.classes || []),
      ]
      return classes.some((classValue) => {
        const normalized = normalizeClassToken(classValue)
        return normalized === target || (!section && normalized.startsWith(normalizeClassToken(grade)))
      })
    })
    .map((teacher) => teacher.employeeId || teacher.id)
}
