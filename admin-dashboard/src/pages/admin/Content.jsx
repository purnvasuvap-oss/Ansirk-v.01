import { useEffect, useMemo, useState } from 'react'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import { useOutletContext } from 'react-router-dom'
import {
  Edit,
  Eye,
  FileText,
  Plus,
  Trash2,
  Upload,
  Video,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import FilterBar from '../../components/ui/FilterBar'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import {
  deleteContentFile,
  deleteContentVideo,
  uploadContentPdf,
  uploadContentVideo,
} from '../../data/contentStorageRepository'
import {
  firebaseErrorMessage,
  normalizeSchoolDocument,
  SCHOOLS_COLLECTION,
  schoolsSeed,
} from '../../data/schoolsRepository'
import { firebaseDb } from '../../lib/firebase'
import { inputClass } from '../../utils/uiClasses'

const ENRICHMENT_CONTENT_COLLECTION = 'enrichmentContent'
const FIREBASE_STORAGE_PROVIDER = 'firebase-storage'
const ALL_SCHOOLS = 'All Schools'
const FILTERED_SCHOOLS = 'Filtered Schools'
const ALL_STATES = 'All States'
const ALL_LANGUAGES = 'All Languages'
const ALL_MATCHING_SCHOOLS = 'All Matching Schools'
const SELECTED_SCHOOLS = 'Selected Schools'

const grades = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

const stateLanguageDefaults = {
  'Andhra Pradesh': ['English', 'Telugu'],
  Telangana: ['English', 'Telugu'],
  Karnataka: ['English', 'Kannada'],
  Kerala: ['English', 'Malayalam'],
  Maharashtra: ['English', 'Marathi'],
  'Tamil Nadu': ['English', 'Tamil'],
  'Uttar Pradesh': ['English', 'Hindi'],
  Bihar: ['English', 'Hindi'],
  Delhi: ['English', 'Hindi'],
}

const emptyContent = {
  title: '',
  type: '',
  targetGrades: [],
  targetSchools: ALL_SCHOOLS,
  targetScope: ALL_SCHOOLS,
  targetState: ALL_STATES,
  targetLanguage: ALL_LANGUAGES,
  schoolSelectionMode: ALL_MATCHING_SCHOOLS,
  targetSchoolIds: [],
  targetSchoolNames: [],
  videoId: '',
  videoUrl: '',
  downloadUrl: '',
  embedUrl: '',
  youtubeLink: '',
  videoFileName: '',
  videoContentType: '',
  videoSize: 0,
  storagePath: '',
  storageProvider: FIREBASE_STORAGE_PROVIDER,
  uploadStatus: 'pending-firebase-upload',
  supportDriveLink: '',
  supportPdfName: '',
  supportPdfUrl: '',
  supportPdfStoragePath: '',
  supportPdfStorageProvider: FIREBASE_STORAGE_PROVIDER,
  supportPdfContentType: '',
  supportPdfSize: 0,
  supportPdfStatus: '',
  thumbnail: null,
  duration: 'Auto',
  views: 0,
  uploadedOn: '08 Jun 2026',
  status: 'Draft',
  studentVisible: false,
}

function youtubeVideoIdFromUrl(value = '') {
  const trimmed = value.trim()
  if (!trimmed) return ''

  try {
    const url = new URL(trimmed)
    if (url.hostname.includes('youtu.be')) return url.pathname.split('/').filter(Boolean)[0] || ''
    if (url.searchParams.get('v')) return url.searchParams.get('v')

    const parts = url.pathname.split('/').filter(Boolean)
    const embedIndex = parts.indexOf('embed')
    if (embedIndex >= 0) return parts[embedIndex + 1] || ''
    const shortsIndex = parts.indexOf('shorts')
    if (shortsIndex >= 0) return parts[shortsIndex + 1] || ''
  } catch {
    return trimmed
  }

  return ''
}

function youtubeVideoUrl(videoId) {
  return videoId ? `https://www.youtube.com/watch?v=${videoId}` : ''
}

function youtubeEmbedUrl(videoId) {
  return videoId ? `https://www.youtube.com/embed/${videoId}` : ''
}

function youtubeThumbnailUrl(videoId) {
  return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null
}

function formatVideoDuration(durationInSeconds) {
  if (!Number.isFinite(durationInSeconds)) return 'Auto'

  const totalSeconds = Math.max(0, Math.round(durationInSeconds))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function formatFileSize(bytes = 0) {
  if (!bytes) return '0 MB'
  const mb = bytes / (1024 * 1024)
  if (mb < 1024) return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`
  return `${(mb / 1024).toFixed(2)} GB`
}

function readVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    const objectUrl = URL.createObjectURL(file)

    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(formatVideoDuration(video.duration))
    }
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Unable to read duration from the selected video.'))
    }
    video.src = objectUrl
  })
}

function schoolKey(school) {
  return school.id || `${school.name}_${school.location}_${school.pincode}`
}

function schoolLabel(school) {
  return `${school.name} - ${school.location}, ${school.state}`
}

function uniqueSorted(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b))
}

function languagesForState(state, schoolOptions) {
  const matchingSchools = state === ALL_STATES ? schoolOptions : schoolOptions.filter((school) => school.state === state)
  const schoolLanguages = matchingSchools.map((school) => school.language)
  const defaults = stateLanguageDefaults[state] || ['English']
  return uniqueSorted([...defaults, ...schoolLanguages])
}

function schoolMatchesTarget(school, state, language) {
  const stateMatches = state === ALL_STATES || school.state === state
  const languageMatches = language === ALL_LANGUAGES || language === 'English' || school.language === language
  return stateMatches && languageMatches
}

function targetLabel({ scope, state, language, mode, selectedSchools }) {
  if (scope === ALL_SCHOOLS) return ALL_SCHOOLS

  if (mode === ALL_MATCHING_SCHOOLS) {
    const stateLabel = state === ALL_STATES ? 'all states' : state
    const languageLabel = language === ALL_LANGUAGES ? 'all languages' : language
    return `All matching schools - ${stateLabel}, ${languageLabel}`
  }

  return selectedSchools.length ? selectedSchools.map((school) => school.name).join(', ') : 'No schools selected'
}

function buildSupportResources(form, pdfUploadResult = null) {
  const resources = []
  const driveLink = form.supportDriveLink?.trim()
  const pdfName = pdfUploadResult?.supportPdfName || form.supportPdfName?.trim()
  const pdfUrl = pdfUploadResult?.supportPdfUrl || form.supportPdfUrl || ''

  if (driveLink) {
    resources.push({
      type: 'drive',
      url: driveLink,
      storage: 'firestore-link',
    })
  }

  if (pdfName) {
    resources.push({
      type: 'pdf',
      fileName: pdfName,
      url: pdfUrl,
      storagePath: pdfUploadResult?.supportPdfStoragePath || form.supportPdfStoragePath || '',
      storage: pdfUrl ? FIREBASE_STORAGE_PROVIDER : 'pending',
      status: pdfUrl ? 'uploaded' : form.supportPdfStatus || 'pending-firebase-upload',
    })
  }

  return resources
}

function buildContentPayload(form, { target, uploadedBy, uploadResult, pdfUploadResult }) {
  const legacyVideoId = form.videoId || youtubeVideoIdFromUrl(form.youtubeLink || '')
  const videoUrl = uploadResult?.videoUrl || uploadResult?.downloadUrl || form.videoUrl || youtubeVideoUrl(legacyVideoId)
  const embedUrl = uploadResult?.embedUrl || form.embedUrl || youtubeEmbedUrl(legacyVideoId)
  const thumbnail = uploadResult?.thumbnail || form.thumbnail || youtubeThumbnailUrl(legacyVideoId)
  const supportDriveLink = form.supportDriveLink?.trim() || ''
  const supportPdfName = pdfUploadResult?.supportPdfName || form.supportPdfName?.trim() || ''
  const supportPdfUrl = pdfUploadResult?.supportPdfUrl || form.supportPdfUrl || ''
  const storageProvider = uploadResult?.storageProvider || form.storageProvider || (legacyVideoId ? 'youtube' : FIREBASE_STORAGE_PROVIDER)
  const uploadStatus = videoUrl ? 'uploaded' : 'pending-firebase-upload'
  const studentVisible = form.status === 'Published' && uploadStatus === 'uploaded'

  return {
    title: form.title.trim(),
    type: form.type.trim(),
    targetGrades: form.targetGrades,
    targetSchools: target.label,
    targetScope: form.targetScope,
    targetState: form.targetState,
    targetLanguage: form.targetLanguage,
    schoolSelectionMode: form.schoolSelectionMode,
    targetSchoolIds: target.schoolIds,
    targetSchoolNames: target.schoolNames,
    youtubeLink: videoUrl,
    videoId: legacyVideoId,
    videoUrl,
    downloadUrl: uploadResult?.downloadUrl || form.downloadUrl || videoUrl,
    embedUrl,
    thumbnail,
    videoFileName: uploadResult?.videoFileName || form.videoFileName || '',
    videoContentType: uploadResult?.videoContentType || form.videoContentType || '',
    videoSize: Number(uploadResult?.videoSize || form.videoSize || 0),
    storagePath: uploadResult?.storagePath || form.storagePath || '',
    storageProvider,
    duration: form.duration || 'Auto',
    views: Number(form.views || 0),
    uploadedOn: form.uploadedOn || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    status: form.status,
    deliveryStatus: studentVisible ? 'published-to-students' : 'draft-only',
    studentVisible,
    uploadedBy,
    uploadedAt: serverTimestamp(),
    privacy: storageProvider === 'youtube' ? 'unlisted' : 'authenticated',
    uploadStatus,
    schoolId: form.targetScope === ALL_SCHOOLS ? 'all' : null,
    class: null,
    section: null,
    supportDriveLink,
    supportPdfName,
    supportPdfUrl,
    supportPdfStoragePath: pdfUploadResult?.supportPdfStoragePath || form.supportPdfStoragePath || '',
    supportPdfStorageProvider: pdfUploadResult?.supportPdfStorageProvider || form.supportPdfStorageProvider || FIREBASE_STORAGE_PROVIDER,
    supportPdfContentType: pdfUploadResult?.supportPdfContentType || form.supportPdfContentType || '',
    supportPdfSize: Number(pdfUploadResult?.supportPdfSize || form.supportPdfSize || 0),
    supportPdfStatus: supportPdfName ? (pdfUploadResult?.supportPdfStatus || form.supportPdfStatus || 'uploaded') : '',
    supportResources: buildSupportResources(form, pdfUploadResult),
  }
}

function normalizeContentDocument(documentSnapshot) {
  const data = documentSnapshot.data()
  const videoId = data.videoId || youtubeVideoIdFromUrl(data.videoUrl || data.youtubeLink || '')

  return {
    ...emptyContent,
    ...data,
    id: documentSnapshot.id,
    type: data.type || '',
    targetScope: data.targetScope || (data.targetSchools === ALL_SCHOOLS ? ALL_SCHOOLS : FILTERED_SCHOOLS),
    targetState: data.targetState || ALL_STATES,
    targetLanguage: data.targetLanguage || ALL_LANGUAGES,
    schoolSelectionMode: data.schoolSelectionMode || ALL_MATCHING_SCHOOLS,
    targetSchoolIds: Array.isArray(data.targetSchoolIds) ? data.targetSchoolIds : [],
    targetSchoolNames: Array.isArray(data.targetSchoolNames) ? data.targetSchoolNames : [],
    videoId,
    youtubeLink: data.videoUrl || data.youtubeLink || youtubeVideoUrl(videoId),
    videoUrl: data.videoUrl || youtubeVideoUrl(videoId),
    downloadUrl: data.downloadUrl || data.videoUrl || youtubeVideoUrl(videoId),
    embedUrl: data.embedUrl || youtubeEmbedUrl(videoId),
    thumbnail: data.thumbnail || youtubeThumbnailUrl(videoId),
    targetGrades: Array.isArray(data.targetGrades) ? data.targetGrades : [],
    views: Number(data.views || 0),
    privacy: data.privacy || (data.storageProvider === 'youtube' ? 'unlisted' : 'authenticated'),
    storageProvider: data.storageProvider || (videoId ? 'youtube' : FIREBASE_STORAGE_PROVIDER),
    storagePath: data.storagePath || '',
    videoContentType: data.videoContentType || '',
    videoSize: Number(data.videoSize || 0),
    uploadStatus: data.uploadStatus || (data.videoUrl || videoId ? 'uploaded' : 'pending-firebase-upload'),
    studentVisible: Boolean(data.studentVisible),
    supportDriveLink: data.supportDriveLink || '',
    supportPdfName: data.supportPdfName || '',
    supportPdfUrl: data.supportPdfUrl || '',
    supportPdfStoragePath: data.supportPdfStoragePath || '',
    supportPdfStorageProvider: data.supportPdfStorageProvider || FIREBASE_STORAGE_PROVIDER,
    supportPdfContentType: data.supportPdfContentType || '',
    supportPdfSize: Number(data.supportPdfSize || 0),
    supportPdfStatus: data.supportPdfStatus || (data.supportPdfUrl ? 'uploaded' : ''),
    supportResources: Array.isArray(data.supportResources) ? data.supportResources : [],
  }
}

function isLegacySeedDocument(documentSnapshot) {
  return documentSnapshot.id.startsWith('seed-')
}

function badgeType(value) {
  if (value === 'Published') return 'success'
  if (value === 'Draft') return 'warning'
  return 'info'
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

export default function Content() {
  const { session, showToast } = useOutletContext()
  const [items, setItems] = useState([])
  const [schoolOptions, setSchoolOptions] = useState(schoolsSeed)
  const [selectedVideoFile, setSelectedVideoFile] = useState(null)
  const [selectedPdfFile, setSelectedPdfFile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [databaseReady, setDatabaseReady] = useState(false)
  const [databaseError, setDatabaseError] = useState('')
  const [activeTab, setActiveTab] = useState('All Content')
  const [search, setSearch] = useState('')
  const [gradeFilter, setGradeFilter] = useState('All')
  const [schoolFilter, setSchoolFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingContent, setEditingContent] = useState(null)
  const [deleteContent, setDeleteContent] = useState(null)
  const [previewContent, setPreviewContent] = useState(null)
  const [previewPdfContent, setPreviewPdfContent] = useState(null)
  const [form, setForm] = useState(emptyContent)
  const [specificSchools, setSpecificSchools] = useState([])
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStage, setUploadStage] = useState('')

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(firebaseDb, ENRICHMENT_CONTENT_COLLECTION), orderBy('title')),
      (snapshot) => {
        setItems(snapshot.docs.filter((item) => !isLegacySeedDocument(item)).map(normalizeContentDocument))
        setLoading(false)
        setDatabaseReady(true)
        setDatabaseError('')
      },
      (error) => {
        setItems([])
        setLoading(false)
        setDatabaseReady(false)
        setDatabaseError(firebaseErrorMessage(error))
      },
    )

    return unsubscribe
  }, [])

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(firebaseDb, SCHOOLS_COLLECTION), orderBy('name')),
      (snapshot) => {
        setSchoolOptions(snapshot.docs.map(normalizeSchoolDocument))
      },
      () => {
        setSchoolOptions(schoolsSeed)
      },
    )

    return unsubscribe
  }, [])

  const categories = useMemo(() => {
    return uniqueSorted(items.map((item) => item.type))
  }, [items])

  const tabs = useMemo(() => ['All Content', ...categories], [categories])

  const states = useMemo(() => {
    return uniqueSorted(schoolOptions.map((school) => school.state))
  }, [schoolOptions])

  const availableLanguages = useMemo(() => {
    return languagesForState(form.targetState, schoolOptions)
  }, [form.targetState, schoolOptions])

  const matchingSchools = useMemo(() => {
    return schoolOptions.filter((school) => schoolMatchesTarget(school, form.targetState, form.targetLanguage))
  }, [schoolOptions, form.targetLanguage, form.targetState])

  const selectedSchoolRecords = useMemo(() => {
    if (form.targetScope === ALL_SCHOOLS) return schoolOptions
    if (form.schoolSelectionMode === ALL_MATCHING_SCHOOLS) return matchingSchools
    return matchingSchools.filter((school) => specificSchools.includes(schoolKey(school)))
  }, [form.schoolSelectionMode, form.targetScope, matchingSchools, schoolOptions, specificSchools])

  const target = useMemo(() => {
    return {
      label: targetLabel({
        scope: form.targetScope,
        state: form.targetState,
        language: form.targetLanguage,
        mode: form.schoolSelectionMode,
        selectedSchools: selectedSchoolRecords,
      }),
      schoolIds: selectedSchoolRecords.map(schoolKey),
      schoolNames: selectedSchoolRecords.map((school) => school.name),
    }
  }, [form.schoolSelectionMode, form.targetLanguage, form.targetScope, form.targetState, selectedSchoolRecords])

  useEffect(() => {
    if (activeTab !== 'All Content' && !categories.includes(activeTab)) {
      setActiveTab('All Content')
    }
  }, [activeTab, categories])

  useEffect(() => {
    if (!modalOpen || form.schoolSelectionMode !== SELECTED_SCHOOLS) return
    const matchingIds = new Set(matchingSchools.map(schoolKey))
    setSpecificSchools((current) => current.filter((schoolId) => matchingIds.has(schoolId)))
  }, [form.schoolSelectionMode, matchingSchools, modalOpen])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const title = item.title || ''
      const itemGrades = Array.isArray(item.targetGrades) ? item.targetGrades : []
      const targetNames = Array.isArray(item.targetSchoolNames) ? item.targetSchoolNames : []
      const matchesTab = activeTab === 'All Content' || item.type === activeTab
      const matchesSearch = title.toLowerCase().includes(search.trim().toLowerCase())
      const matchesGrade = gradeFilter === 'All' || itemGrades.includes(gradeFilter)
      const matchesSchool = schoolFilter === 'All' || item.targetSchools === ALL_SCHOOLS || targetNames.includes(schoolFilter) || (item.targetSchools || '').includes(schoolFilter)
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter
      return matchesTab && matchesSearch && matchesGrade && matchesSchool && matchesStatus
    })
  }, [items, activeTab, search, gradeFilter, schoolFilter, statusFilter])

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const openAddModal = () => {
    setEditingContent(null)
    setSelectedVideoFile(null)
    setSelectedPdfFile(null)
    setForm(emptyContent)
    setSpecificSchools([])
    setNotice('')
    setUploadProgress(0)
    setUploadStage('')
    setModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditingContent(item)
    setSelectedVideoFile(null)
    setSelectedPdfFile(null)
    setForm({ ...emptyContent, ...item })
    setSpecificSchools(Array.isArray(item.targetSchoolIds) ? item.targetSchoolIds : [])
    setNotice('')
    setUploadProgress(0)
    setUploadStage('')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditingContent(null)
    setSelectedVideoFile(null)
    setSelectedPdfFile(null)
    setForm(emptyContent)
    setNotice('')
    setUploadProgress(0)
    setUploadStage('')
  }

  const toggleGrade = (grade) => {
    updateForm('targetGrades', form.targetGrades.includes(grade) ? form.targetGrades.filter((item) => item !== grade) : [...form.targetGrades, grade])
  }

  const toggleSpecificSchool = (school) => {
    const id = schoolKey(school)
    setSpecificSchools((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  const handleVideoFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    setSelectedVideoFile(file)
    updateForm('videoFileName', file.name)
    updateForm('videoId', '')
    updateForm('videoUrl', '')
    updateForm('embedUrl', '')
    updateForm('thumbnail', null)
    updateForm('downloadUrl', '')
    updateForm('storagePath', '')
    updateForm('storageProvider', FIREBASE_STORAGE_PROVIDER)
    updateForm('uploadStatus', 'pending-firebase-upload')

    try {
      const duration = await readVideoDuration(file)
      updateForm('duration', duration)
      setNotice('')
    } catch (error) {
      updateForm('duration', 'Auto')
      setNotice(error.message)
    }
  }

  const handlePdfFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.type && file.type !== 'application/pdf') {
      setNotice('Select a valid PDF file.')
      return
    }
    setSelectedPdfFile(file)
    updateForm('supportPdfName', file.name)
    updateForm('supportPdfUrl', '')
    updateForm('supportPdfStoragePath', '')
    updateForm('supportPdfContentType', file.type || 'application/pdf')
    updateForm('supportPdfSize', file.size)
    updateForm('supportPdfStatus', 'pending-firebase-upload')
  }

  const saveContent = async () => {
    if (!databaseReady) {
      setNotice(databaseError || 'Firebase enrichment content database is not ready yet.')
      return
    }

    if (!form.title.trim() || !form.type.trim() || !form.targetGrades.length) {
      setNotice('Title, category, and at least one grade are required.')
      return
    }

    if (!selectedVideoFile && !form.videoUrl && !form.storagePath && !form.videoId) {
      setNotice('Select a video file before saving this content set.')
      return
    }

    if (form.supportDriveLink.trim() && !form.supportDriveLink.trim().startsWith('http')) {
      setNotice('Drive resource link must be a valid URL.')
      return
    }

    if (form.targetScope === FILTERED_SCHOOLS && !selectedSchoolRecords.length) {
      setNotice('No schools match the selected state, language, and school selection.')
      return
    }

    if (form.targetScope === FILTERED_SCHOOLS && form.schoolSelectionMode === SELECTED_SCHOOLS && !specificSchools.length) {
      setNotice('Select at least one school or use all matching schools.')
      return
    }

    setSaving(true)
    setNotice('')
    setUploadProgress(0)
    setUploadStage(selectedVideoFile ? 'Preparing video upload...' : selectedPdfFile ? 'Preparing PDF upload...' : 'Saving content details...')

    let uploadResult = null
    let pdfUploadResult = null
    let uploadedStoragePath = ''
    let uploadedPdfStoragePath = ''
    let oldStoragePathToDelete = ''
    let oldPdfStoragePathToDelete = ''

    try {
      const contentRef = editingContent
        ? doc(firebaseDb, ENRICHMENT_CONTENT_COLLECTION, editingContent.id)
        : doc(collection(firebaseDb, ENRICHMENT_CONTENT_COLLECTION))

      if (selectedVideoFile) {
        uploadResult = await uploadContentVideo({
          file: selectedVideoFile,
          contentId: contentRef.id,
          onProgress: ({ progress, bytesTransferred, totalBytes, state }) => {
            setUploadProgress(progress)
            setUploadStage(`Uploading video ${progress}% (${formatFileSize(bytesTransferred)} of ${formatFileSize(totalBytes)})${state === 'paused' ? ' - paused' : ''}`)
          },
        })
        setUploadProgress(100)
        setUploadStage('Saving content details...')
        uploadedStoragePath = uploadResult.storagePath

        if (editingContent?.storageProvider === FIREBASE_STORAGE_PROVIDER && editingContent.storagePath && editingContent.storagePath !== uploadedStoragePath) {
          oldStoragePathToDelete = editingContent.storagePath
        }
      }

      if (selectedPdfFile) {
        setUploadProgress(0)
        setUploadStage('Preparing PDF upload...')
        pdfUploadResult = await uploadContentPdf({
          file: selectedPdfFile,
          contentId: contentRef.id,
          onProgress: ({ progress, bytesTransferred, totalBytes, state }) => {
            setUploadProgress(progress)
            setUploadStage(`Uploading PDF ${progress}% (${formatFileSize(bytesTransferred)} of ${formatFileSize(totalBytes)})${state === 'paused' ? ' - paused' : ''}`)
          },
        })
        setUploadProgress(100)
        setUploadStage('Saving content details...')
        uploadedPdfStoragePath = pdfUploadResult.supportPdfStoragePath

        if (editingContent?.supportPdfStorageProvider === FIREBASE_STORAGE_PROVIDER && editingContent.supportPdfStoragePath && editingContent.supportPdfStoragePath !== uploadedPdfStoragePath) {
          oldPdfStoragePathToDelete = editingContent.supportPdfStoragePath
        }
      }

      const payload = {
        ...buildContentPayload(form, {
          target,
          uploadedBy: session?.name || session?.loginId || 'Ansirk Admin',
          uploadResult,
          pdfUploadResult,
        }),
        updatedAt: serverTimestamp(),
      }

      if (payload.status === 'Published' && !payload.videoUrl) {
        setNotice('Video must be uploaded to Firebase Storage before it can be published to student dashboards.')
        return
      }

      if (editingContent) {
        const updatePayload = { ...payload }
        delete updatePayload.uploadedAt
        await writeBatch(firebaseDb)
          .set(contentRef, updatePayload, { merge: true })
          .commit()
        if (oldStoragePathToDelete) {
          await deleteContentVideo(oldStoragePathToDelete).catch(() => {})
        }
        if (oldPdfStoragePathToDelete) {
          await deleteContentFile(oldPdfStoragePathToDelete).catch(() => {})
        }
        showToast('Content updated successfully', 'success')
        closeModal()
        return
      }

      await writeBatch(firebaseDb)
        .set(contentRef, {
          ...payload,
          createdAt: serverTimestamp(),
        })
        .commit()
      showToast('Content added successfully', 'success')
      closeModal()
    } catch (error) {
      const message = firebaseErrorMessage(error)
      setNotice(message)
      showToast(message, 'error')
      if (uploadedStoragePath) {
        await deleteContentVideo(uploadedStoragePath).catch(() => {})
      }
      if (uploadedPdfStoragePath) {
        await deleteContentFile(uploadedPdfStoragePath).catch(() => {})
      }
    } finally {
      setSaving(false)
      setUploadProgress(0)
      setUploadStage('')
    }
  }

  const openVideo = (item) => {
    if (!item?.videoUrl) return
    setPreviewContent(item)
  }

  const openPdf = (item) => {
    if (!item?.supportPdfUrl) return
    setPreviewPdfContent(item)
  }

  const confirmDelete = async () => {
    if (!deleteContent) return
    if (!databaseReady) {
      showToast(databaseError || 'Firebase enrichment content database is not ready yet.', 'error')
      return
    }

    setDeleting(true)
    try {
      await deleteDoc(doc(firebaseDb, ENRICHMENT_CONTENT_COLLECTION, deleteContent.id))
      if (deleteContent.storageProvider === FIREBASE_STORAGE_PROVIDER && deleteContent.storagePath) {
        await deleteContentVideo(deleteContent.storagePath).catch(() => {})
      }
      if (deleteContent.supportPdfStorageProvider === FIREBASE_STORAGE_PROVIDER && deleteContent.supportPdfStoragePath) {
        await deleteContentFile(deleteContent.supportPdfStoragePath).catch(() => {})
      }
      setDeleteContent(null)
      showToast('Content deleted successfully', 'success')
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Content"
        subtitle="Manage enrichment video sets for students"
        action={{ label: 'Add Content', icon: Plus, onClick: openAddModal }}
      />

      <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
        databaseReady
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
      }`}>
        {databaseReady
          ? 'Firebase linked: content sets are stored in enrichmentContent with targeting, visibility, and Firebase Storage upload status.'
          : databaseError || 'Connecting enrichment content to Firebase...'}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Content" value={items.length} icon={Video} color="blue" />
        <StatCard title="Published" value={items.filter((item) => item.status === 'Published').length} icon={Video} color="emerald" />
        <StatCard title="Categories" value={categories.length} icon={FileText} color="amber" />
        <StatCard title="Views" value={items.reduce((sum, item) => sum + item.views, 0).toLocaleString('en-IN')} icon={Eye} color="violet" />
      </div>

      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-700 bg-slate-800 p-2 shadow-lg">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`h-10 shrink-0 rounded-xl px-4 text-sm font-semibold transition ${activeTab === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <FilterBar>
        <SearchBar value={search} onChange={setSearch} placeholder="Search by title" />
        <select className={inputClass(true)} value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)}>
          <option>All</option>
          {grades.map((grade) => (
            <option key={grade}>{grade}</option>
          ))}
        </select>
        <select className={inputClass(true)} value={schoolFilter} onChange={(event) => setSchoolFilter(event.target.value)}>
          <option>All</option>
          {schoolOptions.map((school) => (
            <option key={schoolKey(school)}>{school.name}</option>
          ))}
        </select>
        <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>All</option>
          <option>Published</option>
          <option>Draft</option>
        </select>
      </FilterBar>

      {loading ? (
        <EmptyState icon={Video} title="Loading content from Firebase" subtitle="Connecting to the enrichmentContent collection." />
      ) : filtered.length ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {filtered.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-lg">
              <button type="button" onClick={() => openVideo(item)} disabled={!item.videoUrl} className="relative flex aspect-video w-full items-center justify-center bg-slate-900 text-left disabled:cursor-default">
                {item.thumbnail ? <img src={item.thumbnail} alt="" className="h-full w-full object-cover" /> : <Video size={44} className="text-slate-600" />}
                {item.videoUrl && (
                  <span className="absolute inset-0 flex items-center justify-center bg-slate-950/0 transition hover:bg-slate-950/30">
                    <span className="rounded-full bg-slate-950/80 px-4 py-2 text-sm font-bold text-white">View Video</span>
                  </span>
                )}
                <div className="absolute left-3 top-3">
                  <Badge label={item.type || 'Uncategorized'} type={badgeType(item.status)} />
                </div>
                <span className="absolute bottom-3 right-3 rounded-lg bg-slate-950/80 px-2 py-1 text-xs font-semibold text-slate-100">
                  {item.duration}
                </span>
              </button>
              <div className="p-5">
                <h2 className="min-h-14 text-lg font-bold text-slate-100">{item.title}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.targetGrades.map((grade) => (
                    <span key={grade} className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-300">
                      Gr {grade}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-sm text-slate-400">{item.targetSchools}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.targetLanguage || ALL_LANGUAGES} · {item.studentVisible ? 'Visible to students' : 'Draft only'} · {item.uploadStatus}
                </p>
                {(item.supportDriveLink || item.supportPdfName) && (
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                    {item.supportDriveLink && (
                      <a href={item.supportDriveLink} target="_blank" rel="noreferrer" className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-blue-200 hover:bg-blue-500/20">
                        Drive resource
                      </a>
                    )}
                    {item.supportPdfName && (
                      item.supportPdfUrl ? (
                        <button
                          type="button"
                          onClick={() => openPdf(item)}
                          className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/20"
                        >
                          View PDF
                        </button>
                      ) : (
                        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                          PDF pending
                        </span>
                      )
                    )}
                  </div>
                )}
                <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
                  <span className="flex items-center gap-1">
                    <Eye size={15} />
                    {item.views.toLocaleString('en-IN')}
                  </span>
                  <span>{item.uploadedOn}</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <Badge label={item.status} type={badgeType(item.status)} />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openEditModal(item)} className="flex h-9 w-9 items-center justify-center rounded-xl text-amber-400 hover:bg-amber-500/10" aria-label={`Edit ${item.title}`}>
                      <Edit size={16} />
                    </button>
                    <button type="button" onClick={() => setDeleteContent(item)} className="flex h-9 w-9 items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10" aria-label={`Delete ${item.title}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={Video} title="No content uploaded yet" subtitle="Add a category, video file, grades, and target schools to create the first content set." />
      )}

      <Modal isOpen={modalOpen} onClose={saving ? () => {} : closeModal} title={editingContent ? 'Edit Content' : 'Add Content'} size="lg">
        {notice && <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">{notice}</div>}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Field label="Video Title">
            <input className={inputClass(true)} value={form.title} onChange={(event) => updateForm('title', event.target.value)} />
          </Field>
          <Field label="Category">
            <input className={inputClass(true)} value={form.type} onChange={(event) => updateForm('type', event.target.value)} placeholder="Science Experiments" />
          </Field>
          <div className="lg:col-span-2">
            <Field label="Video File">
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-600 bg-slate-700 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-600">
                <Upload size={17} />
                <span className="truncate">{form.videoFileName || 'Select video file'}</span>
                <input type="file" accept="video/*" className="hidden" onChange={handleVideoFile} />
              </label>
            </Field>
          </div>
          <Field label="Duration">
            <div className="flex h-12 items-center rounded-xl border border-slate-600 bg-slate-800 px-4 text-sm font-semibold text-slate-200">
              {form.duration}
            </div>
          </Field>
          <Field label="Status">
            <select className={inputClass(true)} value={form.status} onChange={(event) => updateForm('status', event.target.value)}>
              <option>Published</option>
              <option>Draft</option>
            </select>
          </Field>
          <div className="lg:col-span-2">
            <Field label="Drive Link Resource (Optional)">
              <input className={inputClass(true)} value={form.supportDriveLink} onChange={(event) => updateForm('supportDriveLink', event.target.value)} placeholder="https://drive.google.com/..." />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="PDF Resource (Optional)">
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-600 bg-slate-700 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-600">
                <FileText size={17} />
                <span className="truncate">{form.supportPdfName || 'Select PDF file'}</span>
                <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfFile} />
              </label>
              {form.supportPdfUrl && (
                <button type="button" onClick={() => setPreviewPdfContent(form)} className="mt-2 text-xs font-bold text-emerald-300 hover:text-emerald-200">
                  View uploaded PDF
                </button>
              )}
            </Field>
          </div>
        </div>

        <div className="mt-4">
          <Field label="Target Grades">
            <div className="grid grid-cols-3 gap-2 md:grid-cols-5">
              {grades.map((grade) => (
                <button
                  key={grade}
                  type="button"
                  onClick={() => toggleGrade(grade)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                    form.targetGrades.includes(grade) ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {grade}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Target Schools">
            <div className="mb-3 flex flex-wrap gap-2">
              {[ALL_SCHOOLS, FILTERED_SCHOOLS].map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => {
                    updateForm('targetScope', scope)
                    if (scope === ALL_SCHOOLS) setSpecificSchools([])
                  }}
                  className={`h-10 rounded-xl px-4 text-sm font-semibold ${form.targetScope === scope ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                >
                  {scope}
                </button>
              ))}
            </div>

            {form.targetScope === FILTERED_SCHOOLS && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <select
                    className={inputClass(true)}
                    value={form.targetState}
                    onChange={(event) => {
                      updateForm('targetState', event.target.value)
                      updateForm('targetLanguage', ALL_LANGUAGES)
                      setSpecificSchools([])
                    }}
                  >
                    <option>{ALL_STATES}</option>
                    {states.map((state) => (
                      <option key={state}>{state}</option>
                    ))}
                  </select>
                  <select
                    className={inputClass(true)}
                    value={form.targetLanguage}
                    onChange={(event) => {
                      updateForm('targetLanguage', event.target.value)
                      setSpecificSchools([])
                    }}
                  >
                    <option>{ALL_LANGUAGES}</option>
                    {availableLanguages.map((language) => (
                      <option key={language}>{language}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[ALL_MATCHING_SCHOOLS, SELECTED_SCHOOLS].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        updateForm('schoolSelectionMode', mode)
                        if (mode === ALL_MATCHING_SCHOOLS) setSpecificSchools([])
                      }}
                      className={`h-10 rounded-xl px-4 text-sm font-semibold ${form.schoolSelectionMode === mode ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Matching Schools: {matchingSchools.length}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {matchingSchools.map((school) => (
                      <button
                        key={schoolKey(school)}
                        type="button"
                        disabled={form.schoolSelectionMode !== SELECTED_SCHOOLS}
                        onClick={() => toggleSpecificSchool(school)}
                        className={`rounded-xl border px-3 py-2 text-left text-sm font-semibold ${
                          specificSchools.includes(schoolKey(school))
                            ? 'border-blue-500 bg-blue-500 text-white'
                            : 'border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600 disabled:cursor-default disabled:hover:bg-slate-700'
                        }`}
                      >
                        {schoolLabel(school)}
                        <span className="block text-xs font-medium opacity-70">{school.language}</span>
                      </button>
                    ))}
                    {!matchingSchools.length && (
                      <div className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-400">
                        No schools match this state and language.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Field>
        </div>

        <div className="mt-5 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-sm text-blue-100">
          Published content is visible to student dashboards after the video is uploaded to Firebase Storage. Draft content stays inside admin.
        </div>

        {saving && uploadStage && (
          <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-200">
              <span>{uploadStage}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-700">
              <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeModal} disabled={saving} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-60">Cancel</button>
          <button type="button" onClick={saveContent} disabled={saving} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60">
            {saving ? ((selectedVideoFile || selectedPdfFile) && uploadProgress < 100 ? `Uploading ${uploadProgress}%` : 'Saving...') : editingContent ? 'Update Content' : 'Save Content'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteContent)} onClose={() => setDeleteContent(null)} title="Remove Content" size="sm">
        {deleteContent && (
          <>
            <p className="text-sm leading-6 text-slate-300">Are you sure you want to remove {deleteContent.title}? This cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteContent(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmDelete} disabled={deleting} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60">{deleting ? 'Deleting...' : 'Delete'}</button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(previewContent)} onClose={() => setPreviewContent(null)} title={previewContent?.title || 'Video Preview'} size="xl">
        {previewContent && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-black">
              <video
                src={previewContent.videoUrl}
                controls
                controlsList="nodownload noremoteplayback"
                disablePictureInPicture
                className="aspect-video w-full bg-black"
                onContextMenu={(event) => event.preventDefault()}
              >
                <track kind="captions" />
              </video>
            </div>
            <div className="grid grid-cols-1 gap-3 text-sm text-slate-300 md:grid-cols-3">
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Duration</p>
                <p className="mt-1 font-bold text-slate-100">{previewContent.duration}</p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
                <p className="mt-1 font-bold text-slate-100">{previewContent.status}</p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Storage</p>
                <p className="mt-1 font-bold text-slate-100">{previewContent.storageProvider}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(previewPdfContent)} onClose={() => setPreviewPdfContent(null)} title={previewPdfContent?.supportPdfName || 'PDF Preview'} size="xl">
        {previewPdfContent && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
              <iframe
                src={previewPdfContent.supportPdfUrl}
                title={previewPdfContent.supportPdfName || 'PDF resource'}
                className="h-[72vh] w-full bg-white"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 text-sm text-slate-300 md:grid-cols-3">
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">File</p>
                <p className="mt-1 break-all font-bold text-slate-100">{previewPdfContent.supportPdfName}</p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Size</p>
                <p className="mt-1 font-bold text-slate-100">{formatFileSize(previewPdfContent.supportPdfSize)}</p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Storage</p>
                <p className="mt-1 font-bold text-slate-100">{previewPdfContent.supportPdfStorageProvider || FIREBASE_STORAGE_PROVIDER}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
