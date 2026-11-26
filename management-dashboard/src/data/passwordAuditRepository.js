import { addDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore'
import { ensureFirebaseAuthReady, firebaseDb } from '../lib/firebase'

// Login credentials are deterministic, not stored as a separate mutable "current
// password" anywhere yet (there's no self-service change-password flow until the
// teacher/student/parent app exists) -- so "reset" here means looking up what the
// person's default login already is, so management can read it out to them over a
// call, not writing a new value into Firestore.
export function defaultLoginCredential(userType, person, loginPrefix = '') {
  if (userType === 'Teacher') {
    const employeeId = person.employeeId || person.id
    const loginId = `${loginPrefix}${employeeId}`
    return { loginId, password: loginId }
  }
  if (userType === 'Parent') {
    const rollNumber = person.rollNumber || person.id
    const loginId = `${loginPrefix}P${rollNumber}`
    return { loginId, password: loginId }
  }
  const rollNumber = person.rollNumber || person.id
  const loginId = `${loginPrefix}${rollNumber}`
  return { loginId, password: loginId }
}

function auditRef(schoolId) {
  return collection(firebaseDb, 'schools', schoolId, 'passwordResets')
}

export async function fetchPasswordAuditLog(schoolId) {
  if (!schoolId) return []
  const snapshot = await getDocs(auditRef(schoolId))
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((first, second) => (second.resetAt?.seconds || 0) - (first.resetAt?.seconds || 0))
}

export async function recordPasswordReset(schoolId, entry) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()
  await addDoc(auditRef(schoolId), {
    ...entry,
    resetAt: serverTimestamp(),
  })
}
