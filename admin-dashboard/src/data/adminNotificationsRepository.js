import { deleteDoc, doc, collection, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'

const ADMIN_LOGIN_WARNINGS_COLLECTION = 'adminLoginWarnings'

function normalizeWarning(documentSnapshot) {
  const data = documentSnapshot.data()

  return {
    id: documentSnapshot.id,
    attemptedLoginId: data.attemptedLoginId || '-',
    normalizedLoginId: data.normalizedLoginId || '-',
    attemptedPasswordMasked: data.attemptedPasswordMasked || '-',
    attemptedPasswordLength: Number(data.attemptedPasswordLength || 0),
    reason: data.reason || 'Unauthorized admin login attempt',
    page: data.page || '',
    userAgent: data.userAgent || '',
    severity: data.severity || 'high',
    status: data.status || 'warning',
    readAt: data.readAt || null,
    attemptedAt: data.attemptedAt || '',
    createdAt: data.createdAt || null,
  }
}

export function subscribeToAdminLoginWarnings(onData, onError, itemLimit = 12) {
  const warningsRef = collection(firebaseDb, ADMIN_LOGIN_WARNINGS_COLLECTION)
  return onSnapshot(
    query(warningsRef, orderBy('createdAt', 'desc'), limit(itemLimit)),
    (snapshot) => onData(snapshot.docs.map(normalizeWarning)),
    onError,
  )
}

export async function markAdminLoginWarningAsRead(warningId) {
  await updateDoc(doc(firebaseDb, ADMIN_LOGIN_WARNINGS_COLLECTION, warningId), {
    status: 'read',
    readAt: serverTimestamp(),
  })
}

export async function clearAdminLoginWarning(warningId) {
  await deleteDoc(doc(firebaseDb, ADMIN_LOGIN_WARNINGS_COLLECTION, warningId))
}
