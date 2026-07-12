import { collection, getDocs, getFirestore } from 'firebase/firestore'
import { firebaseApp } from '../lib/firebase.js'

const MANAGEMENT_SESSION_KEY = 'ansirk-management-session'
const firebaseDb = getFirestore(firebaseApp)

const MANAGEMENT_LOGIN_ROLES = [
  { key: 'admin', label: 'Admin', loginId: 'ADMIN' },
  { key: 'admin-2', label: 'Admin 2', loginId: 'ADMIN2' },
  { key: 'admin-3', label: 'Admin 3', loginId: 'ADMIN3' },
]

export function normalizeManagementLoginId(loginId = '') {
  return String(loginId).trim().replace(/\s+/g, '').toUpperCase()
}

function compactSchoolName(value = '') {
  const parts = String(value)
    .trim()
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (!parts.length) {
    return 'School'
  }

  return parts
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1).toLowerCase()}`)
    .join('')
}

function initialsFromName(value = 'M') {
  const words = String(value)
    .trim()
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (!words.length) {
    return 'M'
  }

  return words
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase())
    .join('')
}

function createSchoolPassword(name = '') {
  return `${compactSchoolName(name)}-management`
}

function createManagementAccounts(currentPassword, initialPassword) {
  return MANAGEMENT_LOGIN_ROLES.map((role) => ({
    id: role.key,
    roleKey: role.key,
    roleLabel: role.label,
    loginId: role.loginId,
    password: currentPassword,
    initialPassword,
  }))
}

function isManagementAccessEnabled(status) {
  return String(status || '').trim().toLowerCase() !== 'inactive'
}

function createSchoolGroup({ schoolId, school, user, password, initialPassword, source = 'firestore', status = 'Pending' }) {
  const currentPassword = String(password || '').trim() || createSchoolPassword(school?.name)
  const firstPassword = String(initialPassword || currentPassword).trim() || currentPassword

  return {
    id: schoolId,
    schoolId,
    school,
    user,
    source,
    status,
    password: currentPassword,
    initialPassword: firstPassword,
    accounts: createManagementAccounts(currentPassword, firstPassword),
    managementDashboardUrl: '/management/login',
  }
}

const staticSchoolGroup = createSchoolGroup({
  schoolId: 'static-demo-school',
  school: {
    name: 'Ansirk Demo School',
    logo: 'AD',
    logoPreview: '',
    code: 'ANS-DEM-001',
    location: 'Hyderabad, Telangana',
    board: 'CBSE',
    classes: 'LKG to Grade 10',
    language: 'English & Telugu',
    students: 520,
    teachers: 28,
    sections: 18,
    yearlyFeesTarget: '₹24.0L',
    feesCollected: '₹12.8L',
    pendingUpdates: 8,
    transportRoutes: 3,
    academicYear: '2026-27',
    attendanceToday: '93.1%',
  },
  user: {
    name: 'Demo Management',
    role: 'Static Demo Admin',
    initials: 'DM',
    phone: '+91 90000 00000',
    email: 'demo@ansirk.test',
  },
  status: 'Active',
  password: 'AnsirkDemoSchool-management',
  initialPassword: 'AnsirkDemoSchool-management',
  source: 'static',
})

export const managementUsers = [staticSchoolGroup]

function buildSchoolGroupFromDocument(documentSnapshot) {
  const data = documentSnapshot.data() || {}
  const schoolName = data.name || 'School'
  const schoolPassword = String(data.managementPassword || data.managementInitialPassword || createSchoolPassword(schoolName)).trim() || createSchoolPassword(schoolName)
  const initialPassword = String(data.managementInitialPassword || schoolPassword).trim() || schoolPassword
  const school = {
    name: schoolName,
    logo: initialsFromName(schoolName),
    logoPreview: data.logoPreview || '',
    code: data.managementLoginIdNormalized || documentSnapshot.id.slice(0, 12).toUpperCase(),
    status: data.status || 'Pending',
    location: [data.location, data.state].filter(Boolean).join(', '),
    board: data.syllabus || 'School Board',
    classes: [data.gradeFrom, data.gradeTo].filter(Boolean).join(' to ') || 'Management Access',
    language: data.language || 'English',
    students: Number(data.students || 0),
    teachers: Number(data.teachers || 0),
    sections: Number(data.sections || 0),
    yearlyFeesTarget: data.subscription || 'Annual fees',
    feesCollected: data.revenue?.paidAmount || 'View in Revenue',
    pendingUpdates: Number(data.pendingUpdates || 0),
    transportRoutes: Number(data.transportRoutes || 0),
    academicYear: data.academicYear || '2026-27',
    attendanceToday: data.attendanceToday || 'View in Attendance',
  }

  const user = {
    name: data.owner || schoolName,
    role: 'School Management',
    initials: initialsFromName(data.owner || schoolName),
    phone: data.contact || '',
    email: data.managementEmail || '',
  }

  return createSchoolGroup({
    schoolId: documentSnapshot.id,
    school,
    user,
    password: schoolPassword,
    initialPassword,
    status: school.status,
    source: 'firestore',
  })
}

function flattenAccounts(groups) {
  return groups.flatMap((group) =>
    group.accounts.map((account) => ({
      ...account,
      schoolId: group.schoolId,
      school: group.school,
      user: group.user,
      source: group.source,
      managementDashboardUrl: group.managementDashboardUrl,
    })),
  )
}

export async function loadManagementSchoolGroups() {
  try {
    const schoolsRef = collection(firebaseDb, 'schools')
    const snapshot = await getDocs(schoolsRef)
    const dynamicGroups = snapshot.docs
      .map(buildSchoolGroupFromDocument)
      .filter((group) => isManagementAccessEnabled(group.status))
      .sort((left, right) => left.school.name.localeCompare(right.school.name))

    return [staticSchoolGroup, ...dynamicGroups]
  } catch {
    return [staticSchoolGroup]
  }
}

export async function loadManagementLoginAccounts() {
  return flattenAccounts(await loadManagementSchoolGroups())
}

function sanitizeSession(session) {
  const { password, initialPassword, accounts, ...safeSession } = session
  return {
    ...safeSession,
    loginAt: new Date().toISOString(),
  }
}

export function getStoredManagementSession() {
  if (typeof window === 'undefined') return null

  try {
    const stored = window.localStorage.getItem(MANAGEMENT_SESSION_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

function storeSession(session) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MANAGEMENT_SESSION_KEY, JSON.stringify(session))
  }
}

export function persistManagementSession(session) {
  storeSession(session)
}

export async function signInManagement(loginId, password, schoolId = '') {
  const normalizedLogin = normalizeManagementLoginId(loginId)
  const trimmedPassword = String(password || '').trim()
  const groups = await loadManagementSchoolGroups()
  const scopedGroups = schoolId ? groups.filter((group) => group.schoolId === schoolId) : groups

  if (!scopedGroups.length) {
    throw new Error('Select a school before signing in.')
  }

  const match = scopedGroups
    .flatMap((group) =>
      group.accounts.map((account) => ({
        group,
        account,
      })),
    )
    .find(({ account }) => {
      const passwordMatches = [account.password, account.initialPassword].some(
        (candidate) => String(candidate || '').trim() === trimmedPassword,
      )

      return normalizeManagementLoginId(account.loginId) === normalizedLogin && passwordMatches
    })

  if (!match) {
    throw new Error('Invalid management login ID or password.')
  }

  if (!isManagementAccessEnabled(match.group.status)) {
    throw new Error('This school is inactive. Management login is disabled.')
  }

  const session = sanitizeSession({
    id: `${match.group.schoolId}-${match.account.roleKey}`,
    schoolId: match.group.schoolId,
    loginId: match.account.loginId,
    roleKey: match.account.roleKey,
    roleLabel: match.account.roleLabel,
    user: {
      name: match.group.user.name,
      role: match.account.roleLabel,
      initials: match.group.user.initials,
      phone: match.group.user.phone,
      email: match.group.user.email,
    },
    school: match.group.school,
    source: match.group.source,
    permissions: ['Students', 'Teachers', 'Fees', 'Timetable', 'Attendance', 'Notifications', 'Transport', 'Media', 'Results', 'Settings'],
    canAccessSettings: true,
    managementDashboardUrl: match.group.managementDashboardUrl,
    password: match.account.password,
    initialPassword: match.account.initialPassword,
  })

  storeSession(session)
  return session
}

export function signOutManagement() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(MANAGEMENT_SESSION_KEY)
  }
}
