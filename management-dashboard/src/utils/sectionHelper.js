import { collection, getDocs, getFirestore, query, where } from 'firebase/firestore'
import { firebaseApp } from '../lib/firebase.js'

export const gradeOrder = ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

const db = getFirestore(firebaseApp)

function normalizeGrade(value = '') {
  return String(value || '').trim()
}

function normalizeSection(value = '') {
  return String(value || '').trim().toUpperCase()
}

function uniqueSorted(values = []) {
  return Array.from(new Set(values.filter(Boolean))).sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
}

function studentCollectionRef(schoolId) {
  return collection(db, 'schools', schoolId, 'students')
}

export async function getActiveGradesForSchool(schoolId) {
  if (!schoolId) return []

  const snapshot = await getDocs(
    query(
      studentCollectionRef(schoolId),
      where('status', '==', 'Active'),
    ),
  )

  const grades = new Set()
  snapshot.forEach((documentSnapshot) => {
    const grade = normalizeGrade(documentSnapshot.data()?.grade || documentSnapshot.data()?.class)
    if (grade) {
      grades.add(grade)
    }
  })

  return gradeOrder.filter((grade) => grades.has(grade)).concat(
    uniqueSorted(Array.from(grades).filter((grade) => !gradeOrder.includes(grade))),
  )
}

export async function getSectionsForClass(schoolId, classGrade) {
  if (!schoolId || !classGrade) return []

  const snapshot = await getDocs(
    query(
      studentCollectionRef(schoolId),
      where('status', '==', 'Active'),
    ),
  )

  const sections = new Set()
  snapshot.forEach((documentSnapshot) => {
    const data = documentSnapshot.data() || {}
    const grade = normalizeGrade(data.grade || data.class || data.className)
    if (grade !== normalizeGrade(classGrade)) {
      return
    }

    const section = normalizeSection(data.section)
    if (section) {
      sections.add(section)
    }
  })

  return uniqueSorted(Array.from(sections))
}
