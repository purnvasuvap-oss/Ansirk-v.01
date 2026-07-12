import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'

export const SYLLABUS_SETTINGS_COLLECTION = 'appSettings'
export const SYLLABUS_SETTINGS_DOCUMENT = 'syllabusTypes'

export const defaultSyllabusTypes = ['CBSE', 'State Board', 'ICSE', 'IB']
export const fixedSyllabusTypes = ['CBSE', 'State Board']

function normalizeSyllabusTypes(types) {
  const seen = new Set()
  return (Array.isArray(types) ? types : defaultSyllabusTypes)
    .map((type) => String(type || '').trim())
    .filter(Boolean)
    .filter((type) => {
      const key = type.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

export function syllabusSettingsRef() {
  return doc(firebaseDb, SYLLABUS_SETTINGS_COLLECTION, SYLLABUS_SETTINGS_DOCUMENT)
}

export async function ensureSyllabusSettings() {
  const snapshot = await getDoc(syllabusSettingsRef())

  if (!snapshot.exists()) {
    await setDoc(syllabusSettingsRef(), {
      types: defaultSyllabusTypes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return defaultSyllabusTypes
  }

  return normalizeSyllabusTypes(snapshot.data()?.types)
}

export function subscribeToSyllabusSettings(onData, onError) {
  return onSnapshot(
    syllabusSettingsRef(),
    (snapshot) => {
      onData(snapshot.exists() ? normalizeSyllabusTypes(snapshot.data()?.types) : defaultSyllabusTypes)
    },
    onError,
  )
}

export async function saveSyllabusSettings(types) {
  await setDoc(
    syllabusSettingsRef(),
    {
      types: normalizeSyllabusTypes(types),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}
