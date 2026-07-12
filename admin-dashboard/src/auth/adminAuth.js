import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { getAdminProfile, mergeAdminProfile } from '../data/adminProfilesRepository.js'
import { firebaseAuth, firebaseDb } from '../lib/firebase.js'

const ADMIN_SESSION_KEY = 'ansirk-admin-session'
const FIREBASE_PASSWORD_SUFFIX = '#AnsirkAdminAuth2026'
const MIN_ADMIN_PASSWORD_LENGTH = 5

export const adminUsers = [
  {
    id: 'ADM001',
    loginId: 'ADMIN',
    password: 'ADMIN',
    authEmail: 'anirudh@purnvasu.in',
    name: 'Super Admin',
    role: 'Ansirk Owner',
    initials: 'A',
    scope: 'All schools and platform modules',
    permissions: ['Schools', 'Publications', 'Revenue', 'AI Content', 'Analytics', 'Settings'],
    canAccessSettings: true,
  },
  {
    id: 'ADM002',
    loginId: 'VAP',
    password: '3nov2004',
    authEmail: 'purnvasu.vap@gmail.com',
    name: 'Company Admin',
    role: 'Company ID',
    initials: 'V',
    scope: 'Company level admin access',
    permissions: ['Schools', 'Publications', 'Content', 'Analytics', 'Revenue', 'Settings'],
    canAccessSettings: true,
  },
  {
    id: 'ADM003',
    loginId: 'EMP01',
    password: 'EMP01',
    authEmail: 'naruffy116@gmail.com',
    name: 'Employee Admin',
    role: 'Employee ID',
    initials: 'E',
    scope: 'Employee admin workspace',
    permissions: ['Schools', 'Publications', 'Content', 'Analytics'],
    canAccessSettings: false,
  },
]

export function canAccessAdminSettings(session) {
  return Boolean(session?.id)
}

export function canManagePlatformSettings(session) {
  return Boolean(session?.canAccessSettings || session?.permissions?.includes('Settings'))
}

export function normalizeAdminLoginId(loginId = '') {
  return loginId.trim().replace(/\s+/g, '').toUpperCase()
}

function firebasePasswordFromPlainText(password) {
  return `${String(password || '').trim()}${FIREBASE_PASSWORD_SUFFIX}`
}

function sanitizeUser(user, firebaseUser) {
  const { password, authEmail, ...sessionUser } = user
  return {
    ...sessionUser,
    firebaseUid: firebaseUser?.uid || null,
    authEmail,
    loginAt: new Date().toISOString(),
  }
}

export function storeAdminSession(session) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session))
  }
}

function browserMetadata() {
  if (typeof window === 'undefined') {
    return {}
  }

  return {
    page: window.location.href,
    userAgent: window.navigator.userAgent,
  }
}

function maskPassword(password = '') {
  const value = String(password)

  if (!value) return ''
  if (value.length <= 2) return '*'.repeat(value.length)

  return `${value.slice(0, 1)}${'*'.repeat(Math.max(value.length - 2, 2))}${value.slice(-1)}`
}

async function recordAudit(event) {
  try {
    await addDoc(collection(firebaseDb, 'adminLoginAudit'), {
      ...event,
      createdAt: serverTimestamp(),
      ...browserMetadata(),
    })
  } catch {
    // Firestore rules may be tightened before backend functions are added.
  }
}

function adminAuthErrorMessage(error) {
  if (error.code === 'auth/configuration-not-found') {
    return 'Firebase Authentication is not configured for this project. Enable Authentication and Email/Password sign-in in Firebase Console.'
  }
  if (error.code === 'auth/operation-not-allowed') {
    return 'Firebase Email/Password Authentication is not enabled for this project.'
  }
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(error.code)) {
    return 'Invalid admin login ID or password.'
  }
  if (error.code === 'auth/weak-password') {
    return 'New password is too weak. Use at least 8 characters.'
  }
  if (error.code === 'auth/requires-recent-login') {
    return 'Please log out, sign in again, and retry the password change.'
  }
  return error.message || 'Authentication action failed.'
}

async function recordLoginWarning({ loginId, password, reason }) {
  const warning = {
    attemptedLoginId: loginId.trim(),
    normalizedLoginId: normalizeAdminLoginId(loginId),
    attemptedPasswordMasked: maskPassword(password),
    attemptedPasswordLength: String(password || '').length,
    reason,
    status: 'warning',
    severity: 'high',
    attemptedAt: new Date().toISOString(),
    createdAt: serverTimestamp(),
    ...browserMetadata(),
  }

  try {
    await addDoc(collection(firebaseDb, 'adminLoginWarnings'), warning)
  } catch {
    // The login page should still fail cleanly even if warning storage is unavailable.
  }
}

async function signInOrCreateFirebaseUser(user, password) {
  await setPersistence(firebaseAuth, browserLocalPersistence)

  try {
    const credential = await signInWithEmailAndPassword(firebaseAuth, user.authEmail, firebasePasswordFromPlainText(password))
    return credential.user
  } catch (signInError) {
    if (!['auth/user-not-found', 'auth/invalid-credential'].includes(signInError.code)) {
      throw signInError
    }

    if (String(password || '').trim() !== user.password) {
      throw signInError
    }

    try {
      const credential = await createUserWithEmailAndPassword(firebaseAuth, user.authEmail, firebasePasswordFromPlainText(password))
      await updateProfile(credential.user, { displayName: user.name }).catch(() => {})
      return credential.user
    } catch (createError) {
      if (createError.code === 'auth/email-already-in-use') {
        throw signInError
      }

      throw createError
    }
  }
}

export function getStoredAdminSession() {
  if (typeof window === 'undefined') return null

  try {
    const stored = window.localStorage.getItem(ADMIN_SESSION_KEY)
    const session = stored ? JSON.parse(stored) : null
    const knownUser = adminUsers.find((user) => user.id === session?.id)

    if (!session?.firebaseUid || !knownUser) {
      window.localStorage.removeItem(ADMIN_SESSION_KEY)
      return null
    }

    if (session.authEmail !== knownUser.authEmail) {
      window.localStorage.removeItem(ADMIN_SESSION_KEY)
      return null
    }

    return {
      ...session,
      loginId: knownUser.loginId,
      authEmail: knownUser.authEmail,
      permissions: knownUser.permissions,
      canAccessSettings: knownUser.canAccessSettings,
    }
  } catch {
    return null
  }
}

export async function signInAdmin(loginId, password) {
  const normalizedLogin = normalizeAdminLoginId(loginId)
  const user = adminUsers.find((item) => normalizeAdminLoginId(item.loginId) === normalizedLogin)

  if (!user) {
    await recordLoginWarning({
      loginId,
      password,
      reason: 'Unknown admin login ID',
    })
    throw new Error('Invalid admin login ID or password. Login warning has been recorded.')
  }

  let firebaseUser
  try {
    firebaseUser = await signInOrCreateFirebaseUser(user, password)
  } catch (error) {
    await recordLoginWarning({
      loginId,
      password,
      reason: 'Invalid password for known admin login ID',
    })
    throw new Error(`${adminAuthErrorMessage(error)} Login warning has been recorded.`)
  }
  const profile = await getAdminProfile(user.id).catch(() => null)
  const session = sanitizeUser(mergeAdminProfile(user, profile), firebaseUser)
  storeAdminSession(session)
  await recordAudit({
    adminId: user.id,
    loginId: user.loginId,
    firebaseUid: firebaseUser.uid,
    status: 'success',
  })

  return session
}

export async function changeCurrentAdminPassword({ session, loginId, currentPassword, nextPassword }) {
  const normalizedLogin = normalizeAdminLoginId(loginId)
  const user = adminUsers.find((item) => normalizeAdminLoginId(item.loginId) === normalizedLogin)
  const cleanNextPassword = String(nextPassword || '').trim()

  if (!user) {
    throw new Error('Enter a valid admin login ID.')
  }

  if (session?.id !== user.id) {
    throw new Error('Password changes are allowed only for the currently signed-in admin account.')
  }

  if (!currentPassword || cleanNextPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(`Enter the old password and a new password with at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`)
  }

  await setPersistence(firebaseAuth, browserLocalPersistence)

  try {
    let currentUser = firebaseAuth.currentUser

    if (!currentUser || currentUser.email !== user.authEmail) {
      const credential = await signInWithEmailAndPassword(firebaseAuth, user.authEmail, firebasePasswordFromPlainText(currentPassword))
      currentUser = credential.user
    } else {
      const credential = EmailAuthProvider.credential(user.authEmail, firebasePasswordFromPlainText(currentPassword))
      await reauthenticateWithCredential(currentUser, credential)
    }

    await updatePassword(currentUser, firebasePasswordFromPlainText(cleanNextPassword))
    await recordAudit({
      adminId: user.id,
      loginId: user.loginId,
      firebaseUid: currentUser.uid,
      status: 'password_changed',
    })
  } catch (error) {
    throw new Error(adminAuthErrorMessage(error))
  }
}

export async function signOutAdmin() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(ADMIN_SESSION_KEY)
  }

  await signOut(firebaseAuth).catch(() => {})
}
