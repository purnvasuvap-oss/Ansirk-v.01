import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp } from 'firebase/firestore'
import { ensureFirebaseAuthReady, firebaseDb } from '../lib/firebase'

function liveClassesRef(schoolId) {
  return collection(firebaseDb, 'schools', schoolId, 'liveClasses')
}

export async function fetchLiveClasses(schoolId) {
  if (!schoolId) return []
  const snapshot = await getDocs(liveClassesRef(schoolId))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

// source: 'management' | 'teacher' -- always 'management' when posted from this page.
// A not-yet-built teacher-side posting screen (Flutter Ansirk-dashboard) could write
// into this same collection with source: 'teacher' and it would appear here unchanged.
export async function createLiveClass(schoolId, liveClass) {
  if (!schoolId) throw new Error('School ID is required.')
  if (!liveClass.link?.trim()) throw new Error('A meeting link is required.')
  await ensureFirebaseAuthReady()
  const docRef = await addDoc(liveClassesRef(schoolId), {
    ...liveClass,
    source: 'management',
    createdAt: serverTimestamp(),
  })
  return docRef.id
}

export async function deleteLiveClass(schoolId, classId) {
  if (!schoolId || !classId) throw new Error('School ID and class ID are required.')
  await ensureFirebaseAuthReady()
  await deleteDoc(doc(firebaseDb, 'schools', schoolId, 'liveClasses', classId))
}

// Status is derived from start/end time on every render, never stored, so it's always
// accurate without a background job to flip a stored status field as time passes.
// Instant meets often have no end time -- treated as still "Live Now" for 3 hours after
// start, then automatically falls to "Completed" so nothing stays live forever.
export function liveClassStatus(liveClass, now = new Date()) {
  const start = liveClass.startTime ? new Date(liveClass.startTime) : null
  const end = liveClass.endTime ? new Date(liveClass.endTime) : null
  if (start && now < start) return 'Upcoming'
  if (end) return now > end ? 'Completed' : 'Live Now'
  if (start && now - start > 3 * 60 * 60 * 1000) return 'Completed'
  return 'Live Now'
}
