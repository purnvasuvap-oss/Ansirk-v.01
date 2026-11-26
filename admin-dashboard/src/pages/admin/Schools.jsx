import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import {
  BookMarked,
  Building2,
  Edit,
  Eye,
  Copy,
  Image,
  KeyRound,
  Plus,
  ExternalLink,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import SchoolLogo from '../../components/ui/SchoolLogo'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import {
  createSchoolManagementCredentials,
  createSchoolDocumentId,
  DEFAULT_COLLECTION_RATE_PER_STUDENT,
  DEFAULT_MANAGEMENT_DASHBOARD_URL,
  getNextSchoolSequence,
  schoolLoginPrefix,
  schoolsSeed,
  suggestSchoolCode,
  seedMissingSchools as seedMissingSchoolDocuments,
} from '../../data/schoolsRepository'
import { subscribeToPublications } from '../../data/publicationsRepository'
import { firebaseDb } from '../../lib/firebase'
import { inputClass } from '../../utils/uiClasses'

const SCHOOLS_COLLECTION = 'schools'

const schoolsData = schoolsSeed.map((school) => ({
  ...school,
  ...createSchoolManagementCredentials(school, schoolsSeed),
}))

const indianStates = [
  'Andhra Pradesh',
  'Karnataka',
  'Kerala',
  'Maharashtra',
  'Tamil Nadu',
  'Telangana',
]

const syllabusTypes = ['CBSE', 'State Board', 'ICSE', 'IB', 'Other']
const gradesFrom = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const gradesTo = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const languages = ['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada', 'Marathi', 'Bhojpuri', 'Sanskrit']

const defaultManagementLogins = [
  { id: 'admin', loginId: 'ADMIN' },
  { id: 'admin-2', loginId: 'ADMIN2' },
  { id: 'admin-3', loginId: 'ADMIN3' },
]

const schoolPublicationSeed = {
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

const emptySchool = {
  name: '',
  owner: '',
  contact: '',
  location: '',
  pincode: '',
  state: 'Telangana',
  students: 0,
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

function classIndex(grade) {
  const order = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  return order.indexOf(String(grade))
}

function getClassesForSchool(school) {
  const order = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  const fromIndex = Math.max(0, classIndex(school.gradeFrom))
  const toIndex = Math.max(fromIndex, classIndex(school.gradeTo))
  return order.slice(fromIndex, toIndex + 1)
}

function getClassPublications(school) {
  const classPublications = school.classPublications || schoolPublicationSeed[school.legacyId] || schoolPublicationSeed[school.id] || {}
  return getClassesForSchool(school).reduce((accumulator, className) => {
    const value = classPublications[className]
    if (Array.isArray(value)) {
      accumulator[className] = value.map((entry) => String(entry || '').trim()).filter(Boolean)
    } else if (value && typeof value === 'object') {
      const label = String(value.name || value.title || value.label || '').trim()
      accumulator[className] = label ? [label] : []
    } else if (value) {
      accumulator[className] = [String(value).trim()].filter(Boolean)
    } else {
      accumulator[className] = []
    }
    return accumulator
  }, {})
}

function getClassSections(school) {
  const fallbackCount = Number(school.sections || 1) || 1
  const classSections = school.classSections || {}
  return getClassesForSchool(school).reduce((accumulator, className) => {
    const count = Number(classSections[className] ?? fallbackCount)
    accumulator[className] = Number.isFinite(count) && count > 0 ? count : fallbackCount
    return accumulator
  }, {})
}

function countPublicationLinks(classPublications) {
  return Object.values(classPublications || {}).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : value ? 1 : 0), 0)
}

function updateClassPublicationsMap(currentMap, className, publicationList) {
  return {
    ...(currentMap || {}),
    [className]: publicationList.map((entry) => String(entry || '').trim()).filter(Boolean),
  }
}

function updateClassSectionsMap(currentMap, className, count) {
  return {
    ...(currentMap || {}),
    [className]: Number(count) > 0 ? Number(count) : 1,
  }
}

// Publications are fetched live from the real Publications page (admin-dashboard's
// Gemini extraction pipeline) rather than a fixed list, and narrowed to the exact class
// being configured -- a Class 5 row should only ever offer Class 5 publications, a
// Class 10 row only Class 10, etc. Publications don't carry a state field, so syllabus
// is the only secondary narrowing signal; if that empties the list, fall back to every
// publication for the class rather than showing nothing.
function matchingPublicationOptions(publications, school, className) {
  const forClass = publications.filter((publication) => publication.grade === className)
  const matches = forClass.filter((publication) => !publication.syllabus || publication.syllabus === school.syllabus)
  return matches.length ? matches : forClass
}

function badgeType(status) {
  if (status === 'Active') return 'success'
  if (status === 'Pending') return 'warning'
  if (status === 'Inactive') return 'danger'
  return 'neutral'
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Unable to read selected logo image.'))
    reader.readAsDataURL(file)
  })
}

function normalizeCollectionRate(school = {}) {
  const rate = Number(school.collectionRatePerStudent ?? school.revenue?.collectionRatePerStudent ?? DEFAULT_COLLECTION_RATE_PER_STUDENT)
  return Number.isFinite(rate) ? rate : DEFAULT_COLLECTION_RATE_PER_STUDENT
}

function normalizeSchoolDocument(documentSnapshot) {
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
    pincode: String(data.pincode || ''),
    students: Number(data.students || 0),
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
  }
}

function buildSchoolPayload(school, extra = {}) {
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
    managementAccounts: school.managementAccounts || [],
    managementPasswordUpdatedAt: school.managementPasswordUpdatedAt || null,
    managementDashboardUrl: school.managementDashboardUrl || DEFAULT_MANAGEMENT_DASHBOARD_URL,
    updatedAt: serverTimestamp(),
    ...extra,
  }
}

function firebaseErrorMessage(error) {
  if (error?.code === 'permission-denied') {
    return 'Firebase denied this school database action. Check Firestore rules for authenticated admin access.'
  }

  if (error?.code === 'unavailable') {
    return 'Firebase is currently unavailable. Try again after the connection is restored.'
  }

  return error?.message || 'School database action failed.'
}

function formatSyncTime(value) {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })
}

export default function Schools() {
  const { showToast } = useOutletContext()
  const [schools, setSchools] = useState([])
  const [schoolsLoading, setSchoolsLoading] = useState(true)
  const [databaseReady, setDatabaseReady] = useState(false)
  const [databaseError, setDatabaseError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [syllabusFilter, setSyllabusFilter] = useState('All')
  const [stateFilter, setStateFilter] = useState('All')
  const [schoolModalOpen, setSchoolModalOpen] = useState(false)
  const [viewSchool, setViewSchool] = useState(null)
  const [deleteSchool, setDeleteSchool] = useState(null)
  const [editingSchool, setEditingSchool] = useState(null)
  const [form, setForm] = useState(emptySchool)
  const [subjectInput, setSubjectInput] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [syncingSchoolId, setSyncingSchoolId] = useState(null)
  const [publications, setPublications] = useState([])

  useEffect(() => {
    const unsubscribe = subscribeToPublications(
      (docs) => setPublications(docs.map((documentSnapshot) => ({ id: documentSnapshot.id, ...documentSnapshot.data() }))),
      () => setPublications([]),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    let unsubscribe = () => {}
    let cancelled = false

    const connectSchools = async () => {
      const schoolsRef = collection(firebaseDb, SCHOOLS_COLLECTION)

      try {
        await seedMissingSchoolDocuments()

        unsubscribe = onSnapshot(
          query(schoolsRef, orderBy('name')),
          (snapshot) => {
            if (cancelled) return
            setSchools(snapshot.docs.map(normalizeSchoolDocument))
            setSchoolsLoading(false)
            setDatabaseReady(true)
            setDatabaseError('')
          },
          (error) => {
            if (cancelled) return
            setSchools(schoolsData)
            setSchoolsLoading(false)
            setDatabaseReady(false)
            setDatabaseError(firebaseErrorMessage(error))
          },
        )
      } catch (error) {
        if (cancelled) return
        setSchools(schoolsData)
        setSchoolsLoading(false)
        setDatabaseReady(false)
        setDatabaseError(firebaseErrorMessage(error))
      }
    }

    connectSchools()

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const filteredSchools = useMemo(() => {
    return schools.filter((school) => {
      const query = `${school.name} ${school.owner} ${school.location} ${school.pincode}`.toLowerCase()
      const matchesSearch = query.includes(search.trim().toLowerCase())
      const matchesStatus = statusFilter === 'All' || school.status === statusFilter
      const matchesSyllabus = syllabusFilter === 'All' || school.syllabus === syllabusFilter
      const matchesState = stateFilter === 'All' || school.state === stateFilter
      return matchesSearch && matchesStatus && matchesSyllabus && matchesState
    })
  }, [schools, search, statusFilter, syllabusFilter, stateFilter])

  const openAddModal = () => {
    setForm({
      ...emptySchool,
      schoolSequence: getNextSchoolSequence(schools),
      classSections: getClassSections(emptySchool),
      classPublications: getClassPublications(emptySchool),
    })
    setEditingSchool(null)
    setNotice('')
    setSubjectInput('')
    setSchoolModalOpen(true)
  }

  const openEditModal = (school) => {
    setForm({
      ...school,
      classSections: getClassSections(school),
      classPublications: getClassPublications(school),
    })
    setEditingSchool(school)
    setNotice('')
    setSubjectInput('')
    setSchoolModalOpen(true)
  }

  const closeSchoolModal = () => {
    setSchoolModalOpen(false)
    setEditingSchool(null)
    setForm({
      ...emptySchool,
      classSections: getClassSections(emptySchool),
      classPublications: getClassPublications(emptySchool),
    })
    setSubjectInput('')
    setNotice('')
  }

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const updateClassSection = (className, count) => {
    setForm((current) => ({
      ...current,
      classSections: updateClassSectionsMap(current.classSections, className, count),
    }))
  }

  const updateClassPublication = (className, publicationIndex, publicationName) => {
    setForm((current) => {
      const publications = [...(current.classPublications?.[className] || [])]
      publications[publicationIndex] = publicationName
      return {
        ...current,
        classPublications: updateClassPublicationsMap(current.classPublications, className, publications),
      }
    })
  }

  const addClassPublication = (className) => {
    setForm((current) => ({
      ...current,
      classPublications: {
        ...(current.classPublications || {}),
        [className]: [...(current.classPublications?.[className] || []), ''],
      },
    }))
  }

  const removeClassPublication = (className, publicationIndex) => {
    setForm((current) => {
      const publications = [...(current.classPublications?.[className] || [])]
      publications.splice(publicationIndex, 1)
      return {
        ...current,
        classPublications: updateClassPublicationsMap(current.classPublications, className, publications),
      }
    })
  }

  const addSubject = () => {
    const subject = subjectInput.trim()
    if (!subject || form.customSubjects.includes(subject)) {
      return
    }
    updateForm('customSubjects', [...form.customSubjects, subject])
    setSubjectInput('')
  }

  const removeSubject = (subject) => {
    updateForm('customSubjects', form.customSubjects.filter((item) => item !== subject))
  }

  const credentialContextSchools = useMemo(
    () => schools.filter((school) => school.id !== editingSchool?.id),
    [editingSchool?.id, schools],
  )

  const credentialPreview = useMemo(
    () => createSchoolManagementCredentials({ ...editingSchool, ...form }, credentialContextSchools),
    [credentialContextSchools, editingSchool, form],
  )

  const copyText = async (value, label) => {
    if (!value) return

    try {
      await navigator.clipboard.writeText(value)
      showToast(`${label} copied to clipboard.`, 'success')
    } catch {
      showToast(`Unable to copy ${label.toLowerCase()}.`, 'error')
    }
  }

  // Normally kept in sync automatically whenever management-dashboard adds a student
  // (see syncStudentCountToAdmin there). This is the manual fallback for the edge case
  // where the stored count and the real roster have drifted -- recounts the actual
  // students subcollection rather than trusting whatever number is currently stored.
  const manualSyncStudentCount = async (school) => {
    setSyncingSchoolId(school.id)
    try {
      const studentsSnapshot = await getDocs(collection(firebaseDb, 'schools', school.id, 'students'))
      const count = studentsSnapshot.size
      await updateDoc(doc(firebaseDb, SCHOOLS_COLLECTION, school.id), {
        students: count,
        lastStudentCountUpdate: serverTimestamp(),
      })
      showToast(`${school.name}: student count synced to ${count.toLocaleString('en-IN')}.`, 'success')
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setSyncingSchoolId(null)
    }
  }

  const saveSchool = async () => {
    if (!databaseReady) {
      setNotice(databaseError || 'Firebase school database is not ready yet.')
      return
    }

    if (!form.name.trim() || !form.owner.trim() || !form.contact.trim() || !form.location.trim() || !form.pincode.trim()) {
      setNotice('School name, owner, contact, city, and pincode are required.')
      return
    }

    if (Number(form.students) < 0) {
      setNotice('Number of students cannot be negative.')
      return
    }

    if (Number(form.collectionRatePerStudent) < 0) {
      setNotice('Yearly collection per student cannot be negative.')
      return
    }

    setSaving(true)
    setNotice('')

    try {
      const documentId = createSchoolDocumentId(form)
      const schoolRef = doc(firebaseDb, SCHOOLS_COLLECTION, documentId)
      const payload = buildSchoolPayload(
        {
        ...form,
          managementLoginId: credentialPreview.managementLoginId,
          managementLoginIdNormalized: credentialPreview.managementLoginIdNormalized,
          managementInitialPassword: credentialPreview.managementInitialPassword,
          managementPassword: form.managementPassword?.trim() || credentialPreview.managementPassword,
          managementAccounts: credentialPreview.managementAccounts,
          managementDashboardUrl: credentialPreview.managementDashboardUrl,
          managementPasswordUpdatedAt: serverTimestamp(),
        },
        { documentId },
      )

      if (editingSchool) {
        const batch = writeBatch(firebaseDb)
        batch.set(schoolRef, payload, { merge: true })
        if (editingSchool.id !== documentId) {
          batch.delete(doc(firebaseDb, SCHOOLS_COLLECTION, editingSchool.id))
        }
        await batch.commit()
        showToast('School updated in Firebase successfully', 'success')
        closeSchoolModal()
        return
      }

      const batch = writeBatch(firebaseDb)
      batch.set(schoolRef, buildSchoolPayload(form, { documentId, createdAt: serverTimestamp() }))
      await batch.commit()
      showToast('School added to Firebase successfully', 'success')
      closeSchoolModal()
    } catch (error) {
      const message = firebaseErrorMessage(error)
      setNotice(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteSchool) return

    if (!databaseReady) {
      showToast(databaseError || 'Firebase school database is not ready yet.', 'error')
      return
    }

    setDeleting(true)
    try {
      await deleteDoc(doc(firebaseDb, SCHOOLS_COLLECTION, deleteSchool.id))
      showToast('School deleted from Firebase successfully', 'success')
      setDeleteSchool(null)
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setDeleting(false)
    }
  }

  const total = schools.length
  const active = schools.filter((school) => school.status === 'Active').length
  const pending = schools.filter((school) => school.status === 'Pending').length
  const inactive = schools.filter((school) => school.status === 'Inactive').length

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Schools"
        subtitle="Manage all onboarded schools"
        action={{ label: 'Add School', icon: Plus, onClick: openAddModal }}
      />

      <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
        databaseReady
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
      }`}>
        {databaseReady
          ? 'Firebase linked: schools are loading and saving from the Firestore schools collection.'
          : databaseError || 'Connecting to Firebase schools collection...'}
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(520px,780px)_max-content] xl:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search school, owner, or location"
            className="w-full"
          />
          <div className="inline-flex w-fit max-w-full flex-nowrap gap-1 overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900/40 p-1">
            {['All', 'Active', 'Pending', 'Inactive'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`h-11 min-w-24 shrink-0 rounded-xl px-4 text-sm font-semibold transition ${
                  statusFilter === status ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,260px)_minmax(0,260px)_1fr] md:items-center">
          <select className={inputClass(true)} value={syllabusFilter} onChange={(event) => setSyllabusFilter(event.target.value)}>
            <option value="All">All syllabuses</option>
            {syllabusTypes.map((syllabus) => (
              <option key={syllabus}>{syllabus}</option>
            ))}
          </select>
          <select className={inputClass(true)} value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
            <option value="All">All states</option>
            {indianStates.map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
          <p className="text-sm text-slate-400 md:text-right">Showing {filteredSchools.length} of {schools.length} schools</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Schools" value={total} icon={Building2} color="blue" />
        <StatCard title="Active" value={active} icon={Building2} color="emerald" />
        <StatCard title="Pending" value={pending} icon={Building2} color="amber" />
        <StatCard title="Inactive" value={inactive} icon={Building2} color="red" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {schoolsLoading ? (
          <EmptyState icon={Building2} title="Loading schools from Firebase" subtitle="Connecting to the Firestore schools collection." />
        ) : filteredSchools.length ? (
          <DataTable
            columns={['School', 'Owner', 'Management IDs', 'Location', 'Students', 'Syllabus', 'Grades', 'Class Publications', 'Status', 'Actions']}
            minWidth="1280px"
          >
            {filteredSchools.map((school) => (
              <tr key={school.id} className="border-t border-slate-700">
                <td className="py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <SchoolLogo
                      name={school.name}
                      logoPreview={school.logoPreview}
                      className="h-11 w-16 rounded-xl bg-slate-900 border-slate-700"
                      imageClassName="object-contain p-1.5"
                      fallbackClassName="text-sm"
                    />
                    <div className="min-w-0">
                      <p className="break-words font-semibold leading-tight text-slate-100">{school.name}</p>
                      <p className="text-xs text-slate-400">{school.language}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3">
                  <p className="text-slate-300">{school.owner}</p>
                  <p className="text-xs text-slate-500">{school.contact}</p>
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(school.managementAccounts?.length ? school.managementAccounts : defaultManagementLogins).map((account) => (
                      <span
                        key={`${school.id}-${account.id}`}
                        className="inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-200"
                      >
                        {account.loginId}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{school.managementAccounts?.length || 3} management logins ready</p>
                </td>
                <td className="py-3 text-slate-300">
                  {school.location}, {school.state}
                  <p className="text-xs text-slate-500">{school.pincode || 'No pincode'}</p>
                </td>
                <td className="py-3 text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <span>{school.students.toLocaleString('en-IN')}</span>
                    <button
                      type="button"
                      onClick={() => manualSyncStudentCount(school)}
                      disabled={syncingSchoolId === school.id}
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-700 hover:text-blue-300 disabled:opacity-50"
                      aria-label={`Sync student count for ${school.name}`}
                      title="Sync Now"
                    >
                      <RefreshCw size={13} className={syncingSchoolId === school.id ? 'animate-spin' : ''} />
                    </button>
                  </div>
                  {school.lastStudentCountUpdate && (
                    <p className="mt-0.5 text-[11px] text-slate-500">Synced {formatSyncTime(school.lastStudentCountUpdate)}</p>
                  )}
                </td>
                <td className="py-3 text-slate-300">{school.syllabus}</td>
                <td className="py-3 text-slate-300">
                  {school.gradeFrom} - {school.gradeTo}
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    <BookMarked size={15} className="text-blue-300" />
                    <span className="font-semibold text-slate-100">
                      {countPublicationLinks(getClassPublications(school))}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">publication books across {getClassesForSchool(school).length} classes</p>
                </td>
                <td className="py-3">
                  <Badge label={school.status} type={badgeType(school.status)} />
                </td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setViewSchool(school)} className="flex h-9 w-9 items-center justify-center rounded-xl text-blue-400 hover:bg-blue-500/10" aria-label={`View ${school.name}`}>
                      <Eye size={16} />
                    </button>
                    <button type="button" onClick={() => openEditModal(school)} className="flex h-9 w-9 items-center justify-center rounded-xl text-amber-400 hover:bg-amber-500/10" aria-label={`Edit ${school.name}`}>
                      <Edit size={16} />
                    </button>
                    <button type="button" onClick={() => setDeleteSchool(school)} className="flex h-9 w-9 items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10" aria-label={`Delete ${school.name}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState icon={Building2} title="No schools found" subtitle="Try changing your search or filters." />
        )}
      </section>

      <Modal isOpen={schoolModalOpen} onClose={closeSchoolModal} title={editingSchool ? 'Edit School' : 'Add School'} size="xl">
        {notice && <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">{notice}</div>}

        <div className="space-y-6">
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Basic Information</h3>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="School Name">
                <input
                  className={inputClass(true)}
                  value={form.name}
                  onChange={(event) => {
                    const name = event.target.value
                    setForm((current) => ({
                      ...current,
                      name,
                      // Auto-suggest a code while typing, only for a brand-new school
                      // and only until the admin has typed their own code -- once
                      // schoolCode has any value, this stops overriding it.
                      schoolCode: !editingSchool && !current.schoolCode ? suggestSchoolCode(name) : current.schoolCode,
                    }))
                  }}
                />
              </Field>
              <Field label="School Code (login prefix)">
                <input
                  className={inputClass(true)}
                  value={form.schoolCode}
                  onChange={(event) => updateForm('schoolCode', event.target.value.toUpperCase())}
                  placeholder="e.g. LF"
                  maxLength={6}
                />
              </Field>
              <Field label="Sequence # (auto-assigned, permanent)">
                <input className={inputClass(true)} value={form.schoolSequence || ''} readOnly />
              </Field>
              <div className="lg:col-span-2 rounded-xl border border-blue-500/25 bg-blue-500/10 px-3 py-2 text-sm text-blue-200">
                Login prefix: <span className="font-mono font-bold">{schoolLoginPrefix(form) || '—'}</span> -- student/teacher/parent logins created for this school will look like <span className="font-mono">{schoolLoginPrefix(form) || '(prefix)'}2526001</span>.
              </div>
              <Field label="Owner Name">
                <input className={inputClass(true)} value={form.owner} onChange={(event) => updateForm('owner', event.target.value)} />
              </Field>
              <Field label="Owner Contact">
                <input className={inputClass(true)} value={form.contact} onChange={(event) => updateForm('contact', event.target.value)} placeholder="+91 XXXXX XXXXX" />
              </Field>
              <Field label="Location / City">
                <input className={inputClass(true)} value={form.location} onChange={(event) => updateForm('location', event.target.value)} />
              </Field>
              <Field label="Pincode">
                <input
                  className={inputClass(true)}
                  value={form.pincode}
                  onChange={(event) => updateForm('pincode', event.target.value)}
                  placeholder="500034"
                />
              </Field>
              <Field label="State">
                <select className={inputClass(true)} value={form.state} onChange={(event) => updateForm('state', event.target.value)}>
                  {indianStates.map((state) => (
                    <option key={state}>{state}</option>
                  ))}
                </select>
              </Field>
              <Field label="Number of Students">
                <input
                  type="number"
                  min="0"
                  className={inputClass(true)}
                  value={form.students}
                  onChange={(event) => updateForm('students', Number(event.target.value))}
                />
              </Field>
              <Field label="Yearly Collection per Student">
                <input
                  type="number"
                  min="0"
                  className={inputClass(true)}
                  value={form.collectionRatePerStudent}
                  onChange={(event) => updateForm('collectionRatePerStudent', Number(event.target.value))}
                />
              </Field>
              <Field label="Status">
                <select className={inputClass(true)} value={form.status} onChange={(event) => updateForm('status', event.target.value)}>
                  <option>Active</option>
                  <option>Pending</option>
                  <option>Inactive</option>
                </select>
              </Field>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2">
              <KeyRound size={16} className="text-blue-300" />
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Management Login</h3>
            </div>
            <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
              Each school gets three management logins. The password is shared across all three and the first password remains valid if management changes it later.
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {credentialPreview.managementAccounts.map((account) => (
                <div key={account.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{account.roleLabel}</p>
                  <p className="mt-2 text-sm font-bold text-slate-100">{account.loginId}</p>
                  <p className="mt-1 text-xs text-slate-400">Shared with this school</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(account.loginId, `${account.roleLabel} login`)}
                      className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      <Copy size={14} />
                      ID
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(form.managementPassword || credentialPreview.managementPassword, `${account.roleLabel} password`)}
                      className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      <Copy size={14} />
                      PW
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="Dashboard Link">
                <div className="flex gap-2">
                  <input className={inputClass(true)} value={credentialPreview.managementDashboardUrl} readOnly />
                  <button
                    type="button"
                    onClick={() => window.open(credentialPreview.managementDashboardUrl, '_blank', 'noopener,noreferrer')}
                    className="flex h-11 items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-200 hover:bg-blue-500/10"
                  >
                    <ExternalLink size={16} />
                    Open
                  </button>
                </div>
              </Field>
              <Field label="School Password">
                <div className="flex gap-2">
                  <input
                    className={inputClass(true)}
                    value={form.managementPassword || credentialPreview.managementPassword}
                    onChange={(event) => updateForm('managementPassword', event.target.value)}
                    placeholder="Auto-generated password"
                  />
                  <button type="button" onClick={() => copyText(form.managementPassword || credentialPreview.managementPassword, 'Password')} className="flex h-11 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                    <Copy size={16} />
                    Copy
                  </button>
                </div>
              </Field>
              <Field label="First Password">
                <div className="flex gap-2">
                  <input className={inputClass(true)} value={credentialPreview.managementInitialPassword} readOnly />
                  <button type="button" onClick={() => copyText(credentialPreview.managementInitialPassword, 'First password')} className="flex h-11 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                    <Copy size={16} />
                    Copy
                  </button>
                </div>
              </Field>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Academic Structure</h3>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="Syllabus Type">
                <select className={inputClass(true)} value={form.syllabus} onChange={(event) => updateForm('syllabus', event.target.value)}>
                  {syllabusTypes.map((syllabus) => (
                    <option key={syllabus}>{syllabus}</option>
                  ))}
                </select>
              </Field>
              <Field label="Primary Language">
                <select className={inputClass(true)} value={form.language} onChange={(event) => updateForm('language', event.target.value)}>
                  {languages.map((language) => (
                    <option key={language}>{language}</option>
                  ))}
                </select>
              </Field>
              <Field label="Grade From">
                <select className={inputClass(true)} value={form.gradeFrom} onChange={(event) => updateForm('gradeFrom', event.target.value)}>
                  {gradesFrom.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              </Field>
              <Field label="Grade To">
                <select className={inputClass(true)} value={form.gradeTo} onChange={(event) => updateForm('gradeTo', event.target.value)}>
                  {gradesTo.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              </Field>
              <Field label="Number of Sections per Grade">
                <input type="number" min="1" className={inputClass(true)} value={form.sections} onChange={(event) => updateForm('sections', Number(event.target.value))} />
              </Field>
              <Field label="Custom Subjects">
                <div className="flex gap-2">
                  <input
                    className={inputClass(true)}
                    value={subjectInput}
                    onChange={(event) => setSubjectInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addSubject()
                      }
                    }}
                    placeholder="Type and press Enter"
                  />
                  <button type="button" onClick={addSubject} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                    Add
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.customSubjects.map((subject) => (
                    <span key={subject} className="inline-flex items-center gap-2 rounded-full bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200">
                      {subject}
                      <button type="button" onClick={() => removeSubject(subject)} className="text-slate-400 hover:text-slate-100" aria-label={`Remove ${subject}`}>
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              </Field>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Class-wise Sections & Publication Linking</h3>
            <div className="mb-4 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
              Set a separate section count for each class and attach one or more publication books to the same class. If a class uses two books, add two rows.
            </div>
            <div className="space-y-4">
              {getClassesForSchool(form).map((className) => {
                const options = matchingPublicationOptions(publications, form, className)
                const selectedPublications = form.classPublications?.[className] || ['']
                const sectionCount = form.classSections?.[className] ?? form.sections

                return (
                  <div key={className} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-100">Class {className}</p>
                        <p className="mt-1 text-xs text-slate-400">Adjust the number of sections and link one or more publication books for this class.</p>
                      </div>
                      <div className="w-full lg:w-40">
                        <Field label="Sections">
                          <input
                            type="number"
                            min="1"
                            className={inputClass(true)}
                            value={sectionCount}
                            onChange={(event) => updateClassSection(className, Number(event.target.value))}
                          />
                        </Field>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Publication Books</p>
                        <button
                          type="button"
                          onClick={() => addClassPublication(className)}
                          className="flex h-9 items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-xs font-semibold text-blue-200 hover:bg-blue-500/10"
                        >
                          <Plus size={14} />
                          Add Book
                        </button>
                      </div>

                      <div className="space-y-3">
                        {selectedPublications.map((publicationName, publicationIndex) => (
                          <div key={`${className}-${publicationIndex}`} className="flex gap-2">
                            <select
                              className={inputClass(true)}
                              value={publicationName}
                              onChange={(event) => updateClassPublication(className, publicationIndex, event.target.value)}
                            >
                              <option value="">Select publication</option>
                              {options.map((publication) => (
                                <option key={publication.id} value={publication.name}>
                                  {publication.name} - {publication.publisher}
                                </option>
                              ))}
                            </select>
                            {selectedPublications.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => removeClassPublication(className, publicationIndex)}
                                className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-slate-600 px-3 text-slate-300 hover:bg-slate-700"
                                aria-label={`Remove publication from class ${className}`}
                              >
                                <X size={16} />
                              </button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Media</h3>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[160px_1fr]">
                <SchoolLogo
                  name={form.name}
                  logoPreview={form.logoPreview}
                  className="aspect-square w-full rounded-2xl bg-slate-900 border-slate-700"
                  imageClassName="object-contain p-3"
                  fallbackClassName="text-4xl"
                />
                <div>
                <label className="flex h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-600 bg-slate-700 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-600">
                  <Upload size={17} />
                  Select School Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (event) => {
                      const file = event.target.files?.[0]
                      if (!file) return

                      if (file.size > 650 * 1024) {
                        setNotice('School logo must be under 650 KB because it is stored directly in Firestore.')
                        event.target.value = ''
                        return
                      }

                      try {
                        const dataUrl = await readImageAsDataUrl(file)
                        updateForm('logoPreview', dataUrl)
                        setNotice('')
                      } catch (error) {
                        setNotice(error.message)
                      }
                    }}
                  />
                </label>
                <p className="mt-2 text-sm text-slate-400">Logo image is stored directly in the school Firestore document.</p>
              </div>
            </div>
          </section>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-700 pt-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={closeSchoolModal} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
            Cancel
          </button>
          <button
            type="button"
            onClick={saveSchool}
            disabled={saving}
            className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
          >
            {saving ? 'Saving...' : editingSchool ? 'Update School' : 'Save School'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(viewSchool)} onClose={() => setViewSchool(null)} title="School Details" size="xl">
        {viewSchool && (
          <>
            <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound size={16} className="text-blue-300" />
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-100/70">Management Access</p>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dashboard Link</p>
                  <p className="mt-2 break-all text-sm font-semibold text-slate-100">
                    {viewSchool.managementDashboardUrl || DEFAULT_MANAGEMENT_DASHBOARD_URL}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(viewSchool.managementDashboardUrl || DEFAULT_MANAGEMENT_DASHBOARD_URL, 'Dashboard link')}
                      className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      <Copy size={16} />
                      Copy Link
                    </button>
                    <button
                      type="button"
                      onClick={() => window.open(viewSchool.managementDashboardUrl || DEFAULT_MANAGEMENT_DASHBOARD_URL, '_blank', 'noopener,noreferrer')}
                      className="flex h-10 items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-200 hover:bg-blue-500/10"
                    >
                      <ExternalLink size={16} />
                      Open
                    </button>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Login IDs</p>
                  <p className="mt-2 break-all text-sm font-semibold text-slate-100">
                    {(viewSchool.managementAccounts || credentialPreview.managementAccounts).map((account) => account.loginId).join(' / ')}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">ADMIN / ADMIN2 / ADMIN3</p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        (viewSchool.managementAccounts || credentialPreview.managementAccounts)
                          .map((account) => account.loginId)
                          .join(' / '),
                        'Login IDs',
                      )
                    }
                    className="mt-3 flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    <Copy size={16} />
                    Copy IDs
                  </button>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Shared Password</p>
                  <p className="mt-2 break-all text-sm font-semibold text-slate-100">{viewSchool.managementPassword || credentialPreview.managementPassword}</p>
                  <p className="mt-1 text-xs text-slate-400">First password: {credentialPreview.managementInitialPassword}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(viewSchool.managementPassword || credentialPreview.managementPassword, 'Password')}
                      className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      <Copy size={16} />
                      Copy Password
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(credentialPreview.managementInitialPassword, 'First password')}
                      className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      <Copy size={16} />
                      Copy First
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[
                ['School', viewSchool.name],
                ['Owner', viewSchool.owner],
                ['Contact', viewSchool.contact],
                ['Location', `${viewSchool.location}, ${viewSchool.state}`],
                ['Pincode', viewSchool.pincode || '-'],
                ['Students', `${viewSchool.students.toLocaleString('en-IN')}${viewSchool.lastStudentCountUpdate ? ` (synced ${formatSyncTime(viewSchool.lastStudentCountUpdate)})` : ''}`],
                ['Management Logins', (viewSchool.managementAccounts || credentialPreview.managementAccounts).map((account) => account.loginId).join(' / ')],
                ['Syllabus', viewSchool.syllabus],
                ['Grades', `${viewSchool.gradeFrom} - ${viewSchool.gradeTo}`],
                ['Default Sections', viewSchool.sections],
                ['Primary Language', viewSchool.language],
                ['Joined', viewSchool.joined],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-100">{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="text-xs font-semibold text-slate-500">Custom Subjects</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {viewSchool.customSubjects.length ? viewSchool.customSubjects.map((subject) => <Badge key={subject} label={subject} type="neutral" />) : <span className="text-sm text-slate-400">None</span>}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="text-xs font-semibold text-slate-500">Class-wise Sections</p>
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                {getClassesForSchool(viewSchool).map((className) => {
                  const sectionCount = getClassSections(viewSchool)[className]
                  return (
                    <div key={className} className="rounded-xl bg-slate-800 p-3">
                      <p className="text-xs font-semibold text-slate-500">Class {className}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-100">
                        {sectionCount} section{sectionCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="text-xs font-semibold text-slate-500">Class-wise Publication Books</p>
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                {getClassesForSchool(viewSchool).map((className) => (
                  <div key={className} className="rounded-xl bg-slate-800 p-3">
                    <p className="text-xs font-semibold text-slate-500">Class {className}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {getClassPublications(viewSchool)[className]?.length ? (
                        getClassPublications(viewSchool)[className].map((publication) => (
                          <span
                            key={`${className}-${publication}`}
                            className="inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-100"
                          >
                            {publication}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm font-semibold text-slate-100">Not linked yet</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setViewSchool(null)
                  openEditModal(viewSchool)
                }}
                className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
              >
                <Edit size={17} />
                Edit School
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(deleteSchool)} onClose={() => setDeleteSchool(null)} title="Remove School" size="sm">
        {deleteSchool && (
          <>
            <p className="text-sm leading-6 text-slate-300">
              Are you sure you want to remove {deleteSchool.name}? This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteSchool(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
