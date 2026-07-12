import { doc, collection, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'

const ADMIN_PROFILES_COLLECTION = 'adminProfiles'
const OLD_INTERNAL_EMAILS = ['admin@ansirk.in', 'vap@ansirk.in', 'emp01@ansirk.in']

function initialsFromName(name = '') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (!parts.length) return 'A'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()

  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
}

export function adminProfileRef(adminId) {
  return doc(firebaseDb, ADMIN_PROFILES_COLLECTION, adminId)
}

export function defaultAdminProfile(user) {
  return {
    adminId: user.id,
    loginId: user.loginId,
    displayName: user.name,
    displayRole: user.role,
    displayEmail: user.displayEmail || user.authEmail,
    initials: user.initials || initialsFromName(user.name),
  }
}

export function mergeAdminProfile(user, profile = null) {
  const displayName = profile?.displayName || user.name
  const displayRole = profile?.displayRole || user.role
  const displayEmail = OLD_INTERNAL_EMAILS.includes(profile?.displayEmail) ? user.authEmail : profile?.displayEmail

  return {
    ...user,
    name: displayName,
    role: displayRole,
    displayEmail: displayEmail || user.displayEmail || user.authEmail,
    initials: profile?.initials || initialsFromName(displayName) || user.initials,
  }
}

function normalizeProfile(documentSnapshot) {
  const data = documentSnapshot.data() || {}

  return {
    id: documentSnapshot.id,
    adminId: data.adminId || documentSnapshot.id,
    loginId: data.loginId || '',
    displayName: data.displayName || '',
    displayRole: data.displayRole || '',
    displayEmail: data.displayEmail || '',
    initials: data.initials || initialsFromName(data.displayName),
    updatedAt: data.updatedAt || null,
  }
}

export async function getAdminProfile(adminId) {
  const snapshot = await getDoc(adminProfileRef(adminId))
  return snapshot.exists() ? normalizeProfile(snapshot) : null
}

export function subscribeAdminProfile(adminId, onData, onError) {
  return onSnapshot(
    adminProfileRef(adminId),
    (snapshot) => onData(snapshot.exists() ? normalizeProfile(snapshot) : null),
    onError,
  )
}

export function subscribeAdminProfiles(onData, onError) {
  return onSnapshot(
    collection(firebaseDb, ADMIN_PROFILES_COLLECTION),
    (snapshot) => {
      const profiles = {}
      snapshot.docs.forEach((profileSnapshot) => {
        const profile = normalizeProfile(profileSnapshot)
        profiles[profile.adminId] = profile
      })
      onData(profiles)
    },
    onError,
  )
}

export async function saveAdminProfile(user, profile) {
  const displayName = String(profile.displayName || '').trim()
  const displayRole = String(profile.displayRole || '').trim()
  const displayEmail = String(profile.displayEmail || '').trim()

  await setDoc(
    adminProfileRef(user.id),
    {
      adminId: user.id,
      loginId: user.loginId,
      displayName,
      displayRole,
      displayEmail,
      initials: initialsFromName(displayName),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}
