import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'

export const SCHOOLS_COLLECTION = 'schools'
export const DEFAULT_COLLECTION_RATE_PER_STUDENT = 500
export const DEFAULT_MANAGEMENT_DASHBOARD_URL = 'https://ansirk-school.web.app/management/login'
const MANAGEMENT_LOGIN_ROLES = [
  { key: 'admin', label: 'Admin', loginId: 'ADMIN' },
  { key: 'admin-2', label: 'Admin 2', loginId: 'ADMIN2' },
  { key: 'admin-3', label: 'Admin 3', loginId: 'ADMIN3' },
]
const CLASS_ORDER = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

export const schoolsSeed = [
  { id: 1, name: 'Sri Vidya School', owner: 'Ramesh Kumar', contact: '+91 98765 43210', location: 'Hyderabad', pincode: '500034', state: 'Telangana', students: 820, collectionRatePerStudent: 500, syllabus: 'CBSE', gradeFrom: 'LKG', gradeTo: '10', sections: 3, status: 'Active', publication: 'NCERT', language: 'Telugu', subscription: '₹82,000/yr', joined: '12 May 2025', customSubjects: ['Computer Science', 'Moral Science'], logoPreview: '' },
  { id: 2, name: 'Saraswathi High School', owner: 'Priya Sharma', contact: '+91 91234 56789', location: 'Vijayawada', pincode: '520010', state: 'Andhra Pradesh', students: 650, collectionRatePerStudent: 450, syllabus: 'State Board', gradeFrom: '1', gradeTo: '10', sections: 2, status: 'Active', publication: 'Telugu Academy', language: 'Telugu', subscription: '₹65,000/yr', joined: '08 Jan 2025', customSubjects: ['French'], logoPreview: '' },
  { id: 3, name: 'Little Flowers Academy', owner: 'James Thomas', contact: '+91 99887 76655', location: 'Bengaluru', pincode: '560001', state: 'Karnataka', students: 430, collectionRatePerStudent: 520, syllabus: 'ICSE', gradeFrom: 'Preschool', gradeTo: '8', sections: 2, status: 'Pending', publication: 'Oxford', language: 'Kannada', subscription: '₹43,000/yr', joined: '01 Jun 2026', customSubjects: [], logoPreview: '' },
  { id: 4, name: 'New Era Academy', owner: 'Sunita Reddy', contact: '+91 88776 65544', location: 'Chennai', pincode: '600017', state: 'Tamil Nadu', students: 570, collectionRatePerStudent: 500, syllabus: 'CBSE', gradeFrom: '6', gradeTo: '10', sections: 4, status: 'Active', publication: 'NCERT', language: 'Tamil', subscription: '₹57,000/yr', joined: '22 Apr 2025', customSubjects: ['Computer Science'], logoPreview: '' },
  { id: 5, name: 'Bright Future School', owner: 'Anil Mehta', contact: '+91 77665 54433', location: 'Mumbai', pincode: '400001', state: 'Maharashtra', students: 390, collectionRatePerStudent: 400, syllabus: 'CBSE', gradeFrom: '1', gradeTo: '7', sections: 2, status: 'Inactive', publication: 'NCERT', language: 'Marathi', subscription: '₹39,000/yr', joined: '15 Mar 2025', customSubjects: ['Art & Craft'], logoPreview: '' },
  { id: 6, name: 'Gurukul Public School', owner: 'Deepak Nair', contact: '+91 70011 22334', location: 'Kochi', pincode: '682001', state: 'Kerala', students: 710, collectionRatePerStudent: 480, syllabus: 'CBSE', gradeFrom: 'UKG', gradeTo: '10', sections: 3, status: 'Active', publication: 'NCERT', language: 'Malayalam', subscription: '₹71,000/yr', joined: '03 Sep 2024', customSubjects: ['Yoga', 'Computer Science'], logoPreview: '' },
]

export const schoolPublicationSeed = {
  1: {
    LKG: ['Kindergarten Publication 3', 'Kindergarten Publication 1'],
    6: ['NCERT Grade 7 Telangana Set'],
    7: ['NCERT Grade 7 Telangana Set'],
    10: ['NCERT Grade 7 Telangana Set'],
  },
  2: {
    LKG: ['Kindergarten Publication 3', 'Kindergarten Publication 1'],
    1: ['Kindergarten Publication 3'],
    6: ['Telugu Academy State Board', 'NCERT Grade 7 Telangana Set'],
  },
  3: {
    5: ['Oxford ICSE Grade 5 Karnataka'],
  },
  6: {
    6: ['CBSE Grade 6 Kerala Set'],
    10: ['CBSE Grade 6 Kerala Set'],
  },
}

const SCHOOL_CODE_FILLER_WORDS = new Set(['the', 'a', 'an', 'and', 'of', 'school', 'academy', 'public', 'high', 'institute'])

// Every school gets a permanent numeric sequence + a short editable code, combined
// into a login-ID prefix (e.g. "3LF") baked into every teacher/student/parent login
// ID going forward. This is what makes login IDs globally unique across schools --
// two schools can both have employee "EMP001", but "3LFEMP001" and "7NEAEMP001"
// never collide. The sequence is assigned once and never recomputed, so deleting a
// school never frees up (and risks reassigning) its number.
export function suggestSchoolCode(name = '') {
  const words = String(name)
    .trim()
    .split(/\s+/)
    .filter((word) => word && !SCHOOL_CODE_FILLER_WORDS.has(word.toLowerCase()))

  const source = words[0] || name.trim() || 'SCH'
  return source.slice(0, 3).toUpperCase()
}

export function getNextSchoolSequence(schools = []) {
  const highest = schools.reduce((max, school) => {
    const value = Number(school.schoolSequence || school.legacyId || 0)
    return Number.isFinite(value) && value > max ? value : max
  }, 0)
  return highest + 1
}

export function schoolLoginPrefix(school = {}) {
  const sequence = school.schoolSequence || school.legacyId || ''
  const code = school.schoolCode || ''
  return `${sequence}${code}`
}

export const emptySchool = {
  name: '',
  owner: '',
  contact: '',
  location: '',
  pincode: '',
  state: 'Telangana',
  students: 0,
  schoolCode: '',
  schoolSequence: 0,
  collectionRatePerStudent: DEFAULT_COLLECTION_RATE_PER_STUDENT,
  syllabus: 'CBSE',
  gradeFrom: 'LKG',
  gradeTo: '10',
  sections: 2,
  status: 'Pending',
  publication: '',
  language: 'English',
  subscription: '₹10,000/yr',
  joined: '08 Jun 2026',
  customSubjects: [],
  classSections: {},
  classPublications: {},
  logoPreview: '',
  managementLoginId: '',
  managementLoginIdNormalized: '',
  managementInitialPassword: '',
  managementPassword: '',
  managementAccounts: [],
  managementPasswordUpdatedAt: null,
  managementDashboardUrl: DEFAULT_MANAGEMENT_DASHBOARD_URL,
}

export function getClassesForSchool(school = {}) {
  const fromIndex = Math.max(0, CLASS_ORDER.indexOf(String(school.gradeFrom)))
  const toIndex = Math.max(fromIndex, CLASS_ORDER.indexOf(String(school.gradeTo)))
  return CLASS_ORDER.slice(fromIndex, toIndex + 1)
}

function normalizePublicationLinks(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry || '').trim()).filter(Boolean)
  }

  if (value && typeof value === 'object') {
    const label = String(value.name || value.title || value.label || '').trim()
    return label ? [label] : []
  }

  const label = String(value || '').trim()
  return label ? [label] : []
}

export function getClassPublications(school) {
  const publicationSeed = schoolPublicationSeed[school.legacyId] || schoolPublicationSeed[school.id] || {}
  const rawPublications = school.classPublications || publicationSeed
  const classNames = getClassesForSchool(school)
  return classNames.reduce((accumulator, className) => {
    accumulator[className] = normalizePublicationLinks(rawPublications[className])
    return accumulator
  }, {})
}

export function getClassSections(school) {
  const classNames = getClassesForSchool(school)
  const fallbackCount = Number(school.sections || 1) || 1
  const rawSections = school.classSections || {}

  return classNames.reduce((accumulator, className) => {
    const count = Number(rawSections[className] ?? fallbackCount)
    accumulator[className] = Number.isFinite(count) && count > 0 ? count : fallbackCount
    return accumulator
  }, {})
}

function documentToken(value = '') {
  return String(value)
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function compactCredentialName(value = '') {
  const segments = String(value)
    .trim()
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (!segments.length) {
    return 'School'
  }

  return segments
    .map((segment) => `${segment.slice(0, 1).toUpperCase()}${segment.slice(1).toLowerCase()}`)
    .join('')
}

function normalizeManagementLoginId(loginId = '') {
  return String(loginId)
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase()
}

export function createSchoolDocumentId(school) {
  const schoolName = documentToken(school.name)
  const city = documentToken(school.location)
  const pincode = documentToken(school.pincode)
  return `${schoolName || 'School'}_${city || 'City'}_${pincode || '000000'}`
}

export function createSchoolManagementLoginId(school, existingSchools = []) {
  void school
  void existingSchools
  return 'ADMIN'
}

export function createSchoolManagementPassword(school) {
  return `${compactCredentialName(school.name)}-management`
}

function buildManagementAccounts(currentPassword, initialPassword) {
  return MANAGEMENT_LOGIN_ROLES.map((role) => ({
    id: role.key,
    roleKey: role.key,
    roleLabel: role.label,
    loginId: role.loginId,
    password: currentPassword,
    initialPassword,
  }))
}

export function createSchoolManagementCredentials(school, existingSchools = []) {
  void existingSchools
  const managementLoginId = school.managementLoginId || createSchoolManagementLoginId(school)
  const managementInitialPassword = school.managementInitialPassword || createSchoolManagementPassword(school)
  const managementPassword = school.managementPassword || managementInitialPassword
  const managementAccounts = Array.isArray(school.managementAccounts) && school.managementAccounts.length
    ? school.managementAccounts.map((account, index) => ({
        id: account.id || MANAGEMENT_LOGIN_ROLES[index]?.key || `role-${index + 1}`,
        roleKey: account.roleKey || MANAGEMENT_LOGIN_ROLES[index]?.key || `role-${index + 1}`,
        roleLabel: account.roleLabel || MANAGEMENT_LOGIN_ROLES[index]?.label || `Role ${index + 1}`,
        loginId: account.loginId || MANAGEMENT_LOGIN_ROLES[index]?.loginId || 'ADMIN',
        password: account.password || managementPassword,
        initialPassword: account.initialPassword || managementInitialPassword,
      }))
    : buildManagementAccounts(managementPassword, managementInitialPassword)

  return {
    managementLoginId,
    managementLoginIdNormalized: normalizeManagementLoginId(managementLoginId),
    managementInitialPassword,
    managementPassword,
    managementAccounts,
    managementPasswordUpdatedAt: school.managementPasswordUpdatedAt || null,
    managementDashboardUrl: school.managementDashboardUrl || DEFAULT_MANAGEMENT_DASHBOARD_URL,
  }
}

function normalizeCollectionRate(school = {}) {
  const rate = Number(school.collectionRatePerStudent ?? school.revenue?.collectionRatePerStudent ?? DEFAULT_COLLECTION_RATE_PER_STUDENT)
  return Number.isFinite(rate) ? rate : DEFAULT_COLLECTION_RATE_PER_STUDENT
}

export function normalizeSchoolDocument(documentSnapshot) {
  const data = documentSnapshot.data()
  const managementCredentials = createSchoolManagementCredentials(data, [])
  const schoolLike = {
    ...data,
    gradeFrom: data.gradeFrom || 'LKG',
    gradeTo: data.gradeTo || '10',
    sections: Number(data.sections || 1),
    legacyId: data.legacyId,
  }

  return {
    ...emptySchool,
    ...data,
    ...managementCredentials,
    id: documentSnapshot.id,
    students: Number(data.students || 0),
    schoolCode: data.schoolCode || '',
    schoolSequence: Number(data.schoolSequence || data.legacyId || 0),
    collectionRatePerStudent: normalizeCollectionRate(data),
    sections: Number(data.sections || 0),
    customSubjects: Array.isArray(data.customSubjects) ? data.customSubjects : [],
    classSections: getClassSections({
      ...schoolLike,
      classSections: data.classSections || {},
    }),
    classPublications: getClassPublications({
      ...schoolLike,
      classPublications: data.classPublications || {},
    }),
    logoPreview: data.logoPreview || '',
    managementAccounts: Array.isArray(data.managementAccounts) && data.managementAccounts.length ? data.managementAccounts : managementCredentials.managementAccounts,
  }
}

export function buildSchoolPayload(school, extra = {}) {
  const schoolLike = {
    ...school,
    gradeFrom: school.gradeFrom || 'LKG',
    gradeTo: school.gradeTo || '10',
    sections: Number(school.sections || 1),
  }

  return {
    name: school.name.trim(),
    owner: school.owner.trim(),
    contact: school.contact.trim(),
    location: school.location.trim(),
    pincode: String(school.pincode || '').trim(),
    state: school.state,
    students: Number(school.students || 0),
    schoolCode: String(school.schoolCode || '').trim().toUpperCase(),
    schoolSequence: Number(school.schoolSequence || school.legacyId || 0),
    collectionRatePerStudent: normalizeCollectionRate(school),
    syllabus: school.syllabus,
    gradeFrom: school.gradeFrom,
    gradeTo: school.gradeTo,
    sections: Number(school.sections || 1),
    status: school.status,
    publication: school.publication || '',
    language: school.language,
    subscription: school.subscription || '',
    joined: school.joined || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    customSubjects: school.customSubjects || [],
    classSections: getClassSections({
      ...schoolLike,
      classSections: school.classSections || {},
    }),
    classPublications: getClassPublications({
      ...schoolLike,
      classPublications: school.classPublications || {},
    }),
    logoPreview: school.logoPreview || '',
    managementLoginId: school.managementLoginId || '',
    managementLoginIdNormalized: school.managementLoginIdNormalized || '',
    managementInitialPassword: school.managementInitialPassword || '',
    managementPassword: school.managementPassword || school.managementInitialPassword || '',
    managementAccounts: school.managementAccounts || buildManagementAccounts(
      school.managementPassword || school.managementInitialPassword || createSchoolManagementPassword(school),
      school.managementInitialPassword || createSchoolManagementPassword(school),
    ),
    managementPasswordUpdatedAt: school.managementPasswordUpdatedAt || null,
    managementDashboardUrl: school.managementDashboardUrl || DEFAULT_MANAGEMENT_DASHBOARD_URL,
    updatedAt: serverTimestamp(),
    ...extra,
  }
}

export function firebaseErrorMessage(error) {
  if (error?.code === 'permission-denied') {
    return 'Firebase denied this school database action. Check Firestore rules for authenticated admin access.'
  }

  if (error?.code === 'unavailable') {
    return 'Firebase is currently unavailable. Try again after the connection is restored.'
  }

  return error?.message || 'School database action failed.'
}

export async function seedMissingSchools() {
  const schoolsRef = collection(firebaseDb, SCHOOLS_COLLECTION)
  const existing = await getDocs(schoolsRef)
  const existingIds = new Set(existing.docs.map((documentSnapshot) => documentSnapshot.id))
  const existingById = existing.docs.reduce((documents, documentSnapshot) => {
    documents[documentSnapshot.id] = documentSnapshot
    return documents
  }, {})
  const existingSchools = existing.docs.map((documentSnapshot) => ({
    id: documentSnapshot.id,
    ...documentSnapshot.data(),
  }))
  const batch = writeBatch(firebaseDb)
  let missingCount = 0

  schoolsSeed.forEach((school) => {
    const documentId = createSchoolDocumentId(school)
    const legacyDocumentId = `school-${String(school.id).padStart(3, '0')}`
    const legacyDocument = existingById[legacyDocumentId]

    if (existingIds.has(documentId)) {
        const currentDocument = existingById[documentId]
        const currentData = currentDocument?.data() || {}
        const managementCredentials = createSchoolManagementCredentials({
          ...school,
          ...currentData,
      }, existingSchools)

      if (
        currentData.collectionRatePerStudent === undefined ||
        !currentData.managementLoginId ||
        !currentData.managementLoginIdNormalized ||
        !currentData.managementInitialPassword ||
        !currentData.managementPassword ||
        !Array.isArray(currentData.managementAccounts) ||
        !currentData.managementAccounts.length ||
        !currentData.managementDashboardUrl
      ) {
        batch.set(
          doc(schoolsRef, documentId),
          {
            ...(currentData.collectionRatePerStudent === undefined
              ? {
                  collectionRatePerStudent: normalizeCollectionRate({
                    ...school,
                    ...currentData,
                    collectionRatePerStudent: currentData.revenue?.collectionRatePerStudent ?? school.collectionRatePerStudent,
                  }),
                }
              : {}),
            ...managementCredentials,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        )
        missingCount += 1
        existingSchools.push({
          id: documentId,
          ...school,
          ...currentData,
          ...managementCredentials,
        })
      }

      if (legacyDocument) {
        batch.delete(doc(schoolsRef, legacyDocumentId))
        missingCount += 1
      }
      return
    }

    missingCount += 1
    const seedSchool = legacyDocument
      ? {
          ...school,
          ...legacyDocument.data(),
          pincode: legacyDocument.data().pincode || school.pincode,
          classSections: legacyDocument.data().classSections || getClassSections(school),
          classPublications: legacyDocument.data().classPublications || getClassPublications(school),
        }
      : {
          ...school,
          classSections: getClassSections(school),
          classPublications: getClassPublications(school),
        }
    const managementCredentials = createSchoolManagementCredentials(seedSchool, existingSchools)

    batch.set(
      doc(schoolsRef, documentId),
      buildSchoolPayload(
        {
          ...seedSchool,
          ...managementCredentials,
        },
        {
          legacyId: school.id,
          createdAt: serverTimestamp(),
        },
      ),
    )
    existingSchools.push({
      id: documentId,
      ...seedSchool,
      ...managementCredentials,
    })

    if (legacyDocument) {
      batch.delete(doc(schoolsRef, legacyDocumentId))
    }
  })

  if (missingCount > 0) {
    await batch.commit()
  }

  return missingCount
}

export function subscribeToSchools(onData, onError) {
  const schoolsRef = collection(firebaseDb, SCHOOLS_COLLECTION)
  return onSnapshot(
    query(schoolsRef, orderBy('name')),
    (snapshot) => onData(snapshot.docs.map(normalizeSchoolDocument)),
    onError,
  )
}
