import {
  collection,
  getDoc,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { deleteObject, ref } from 'firebase/storage'
import { firebaseDb, firebaseStorage } from '../lib/firebase'

const SUBJECTS_COLLECTION = 'subjects'
const CHAPTERS_COLLECTION = 'chapters'
const TOPICS_COLLECTION = 'topics'
const MCQ_COLLECTION = 'mcqQuestions'
const FIB_COLLECTION = 'fibQuestions'
const QA_COLLECTION = 'qaQuestions'

function safeText(value = '') {
  return String(value || '').trim()
}

function safeOrder(value, fallback = 0) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function sortByOrder(left = {}, right = {}) {
  return safeOrder(left.order, 0) - safeOrder(right.order, 0)
    || String(left.createdAt || '').localeCompare(String(right.createdAt || ''))
    || String(left.title || left.name || '').localeCompare(String(right.title || right.name || ''))
}

function mapTimestamp(value) {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value?.toDate === 'function') return value.toDate().toISOString()
  if (typeof value?.seconds === 'number') {
    return new Date(value.seconds * 1000).toISOString()
  }
  return ''
}

function subjectCollectionRef(publicationId) {
  return collection(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION)
}

function subjectDocRef(publicationId, subjectId) {
  return doc(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId)
}

function chapterCollectionRef(publicationId, subjectId) {
  return collection(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION)
}

function chapterDocRef(publicationId, subjectId, chapterId) {
  return doc(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION, chapterId)
}

function topicCollectionRef(publicationId, subjectId, chapterId) {
  return collection(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION, chapterId, TOPICS_COLLECTION)
}

function topicDocRef(publicationId, subjectId, chapterId, topicId) {
  return doc(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION, chapterId, TOPICS_COLLECTION, topicId)
}

function questionCollectionRef(publicationId, subjectId, chapterId, topicId, questionType) {
  return collection(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION, chapterId, TOPICS_COLLECTION, topicId, questionType)
}

function questionDocRef(publicationId, subjectId, chapterId, topicId, questionType, questionId) {
  return doc(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION, chapterId, TOPICS_COLLECTION, topicId, questionType, questionId)
}

function normalizeImages(images = []) {
  return Array.isArray(images)
    ? images.map((image) => ({
        url: safeText(image?.url),
        caption: safeText(image?.caption || image?.name),
        storagePath: safeText(image?.storagePath),
        fileName: safeText(image?.fileName),
        contentType: safeText(image?.contentType),
        uploadedAt: mapTimestamp(image?.uploadedAt) || safeText(image?.uploadedAt),
      })).filter((image) => image.url || image.storagePath)
    : []
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('Unable to read image file.'))
    reader.readAsDataURL(file)
  })
}

function normalizeQuestionSnapshot(documentSnapshot, questionType = 'mcq') {
  const data = documentSnapshot.data() || {}

  if (questionType === 'fibQuestions') {
    return {
      id: documentSnapshot.id,
      questionId: data.questionId || documentSnapshot.id,
      question: safeText(data.question),
      answer: safeText(data.answer),
      hint: safeText(data.hint),
      source: safeText(data.source || 'admin_manual'),
      createdAt: mapTimestamp(data.createdAt) || '',
      updatedAt: mapTimestamp(data.updatedAt) || '',
    }
  }

  if (questionType === 'qaQuestions') {
    return {
      id: documentSnapshot.id,
      questionId: data.questionId || documentSnapshot.id,
      question: safeText(data.question),
      answer: safeText(data.answer || data.modelAnswer),
      modelAnswer: safeText(data.modelAnswer || data.answer),
      keywords: Array.isArray(data.keywords) ? data.keywords.map((item) => safeText(item)).filter(Boolean) : [],
      answerType: safeText(data.answerType || 'short') || 'short',
      marks: safeOrder(data.marks, 0),
      source: safeText(data.source || 'admin_manual'),
      createdAt: mapTimestamp(data.createdAt) || '',
      updatedAt: mapTimestamp(data.updatedAt) || '',
    }
  }

  const options = [
    safeText(data.option1),
    safeText(data.option2),
    safeText(data.option3),
    safeText(data.option4),
    safeText(data.option5),
  ].filter(Boolean)
  const correctOption = safeOrder(data.correctOption, 1)

  return {
    id: documentSnapshot.id,
    questionId: data.questionId || documentSnapshot.id,
    question: safeText(data.question),
    option1: safeText(data.option1),
    option2: safeText(data.option2),
    option3: safeText(data.option3),
    option4: safeText(data.option4),
    option5: safeText(data.option5),
    options,
    correctOption: correctOption >= 1 ? correctOption : 1,
    correctAnswer: safeText(data.correctAnswer || options[correctOption - 1] || ''),
    source: safeText(data.source || 'admin_manual'),
    createdAt: mapTimestamp(data.createdAt) || '',
    updatedAt: mapTimestamp(data.updatedAt) || '',
  }
}

function normalizeTopicSnapshot(documentSnapshot, subjectId, chapterId) {
  const data = documentSnapshot.data() || {}
  return {
    id: documentSnapshot.id,
    topicId: data.topicId || documentSnapshot.id,
    subjectId,
    chapterId,
    title: safeText(data.title),
    order: safeOrder(data.order, 0),
    content: safeText(data.content),
    images: normalizeImages(data.images),
    createdAt: mapTimestamp(data.createdAt) || '',
    updatedAt: mapTimestamp(data.updatedAt) || '',
    editedManually: Boolean(data.editedManually),
  }
}

function normalizeChapterSnapshot(documentSnapshot, subjectId) {
  const data = documentSnapshot.data() || {}
  return {
    id: documentSnapshot.id,
    chapterId: data.chapterId || documentSnapshot.id,
    subjectId,
    title: safeText(data.title),
    order: safeOrder(data.order, 0),
    createdAt: mapTimestamp(data.createdAt) || '',
    updatedAt: mapTimestamp(data.updatedAt) || '',
    topics: Array.isArray(data.topics) ? data.topics : [],
  }
}

function normalizeSubjectSnapshot(documentSnapshot) {
  const data = documentSnapshot.data() || {}
  return {
    id: documentSnapshot.id,
    subjectId: data.subjectId || documentSnapshot.id,
    name: safeText(data.name),
    order: safeOrder(data.order, 0),
    createdAt: mapTimestamp(data.createdAt) || '',
    updatedAt: mapTimestamp(data.updatedAt) || '',
    chapters: [],
  }
}

async function loadQuestionSubcollection(publicationId, subjectId, chapterId, topicId, questionType) {
  const snapshot = await getDocs(questionCollectionRef(publicationId, subjectId, chapterId, topicId, questionType))
  return snapshot.docs.map((documentSnapshot) => normalizeQuestionSnapshot(documentSnapshot, questionType)).sort(sortByOrder)
}

async function loadTopicSubcollection(publicationId, subjectId, chapterId) {
  const snapshot = await getDocs(topicCollectionRef(publicationId, subjectId, chapterId))
  const topics = await Promise.all(snapshot.docs.map(async (documentSnapshot) => {
    const baseTopic = normalizeTopicSnapshot(documentSnapshot, subjectId, chapterId)
    const [mcqQuestions, fibQuestions, qaQuestions] = await Promise.all([
      loadQuestionSubcollection(publicationId, subjectId, chapterId, documentSnapshot.id, MCQ_COLLECTION),
      loadQuestionSubcollection(publicationId, subjectId, chapterId, documentSnapshot.id, FIB_COLLECTION),
      loadQuestionSubcollection(publicationId, subjectId, chapterId, documentSnapshot.id, QA_COLLECTION),
    ])

    return {
      ...baseTopic,
      mcqQuestions,
      fibQuestions,
      qaQuestions,
    }
  }))

  return topics.sort(sortByOrder)
}

async function loadChapterSubcollection(publicationId, subjectId) {
  const snapshot = await getDocs(chapterCollectionRef(publicationId, subjectId))
  const chapters = await Promise.all(snapshot.docs.map(async (documentSnapshot) => {
    const baseChapter = normalizeChapterSnapshot(documentSnapshot, subjectId)
    const topics = await loadTopicSubcollection(publicationId, subjectId, documentSnapshot.id)
    return {
      ...baseChapter,
      topics,
    }
  }))

  return chapters.sort(sortByOrder)
}

export async function getPublicationCmsTree(publicationId) {
  if (!publicationId) {
    return { publicationId: '', subjects: [] }
  }

  const snapshot = await getDocs(subjectCollectionRef(publicationId))
  const subjects = await Promise.all(snapshot.docs.map(async (documentSnapshot) => {
    const baseSubject = normalizeSubjectSnapshot(documentSnapshot)
    const chapters = await loadChapterSubcollection(publicationId, documentSnapshot.id)
    return {
      ...baseSubject,
      chapters,
    }
  }))

  return {
    publicationId,
    subjects: subjects.sort(sortByOrder),
  }
}

export function createCmsSubjectId() {
  return doc(collection(firebaseDb, 'publications')).id
}

export function createCmsChapterId() {
  return doc(collection(firebaseDb, 'publications')).id
}

export function createCmsTopicId() {
  return doc(collection(firebaseDb, 'publications')).id
}

function createQuestionId() {
  return doc(collection(firebaseDb, 'publications')).id
}

export async function upsertPublicationSubject(publicationId, payload = {}, subjectId = null) {
  if (!publicationId) throw new Error('Missing publicationId.')

  const id = subjectId || payload.subjectId || createCmsSubjectId()
  await setDoc(
    subjectDocRef(publicationId, id),
    {
      subjectId: id,
      name: safeText(payload.name),
      order: safeOrder(payload.order, 0),
      createdAt: payload.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
  return id
}

export async function upsertPublicationChapter(publicationId, subjectId, payload = {}, chapterId = null) {
  if (!publicationId || !subjectId) throw new Error('Missing publication or subject id.')

  const id = chapterId || payload.chapterId || createCmsChapterId()
  await setDoc(
    chapterDocRef(publicationId, subjectId, id),
    {
      chapterId: id,
      subjectId,
      title: safeText(payload.title),
      order: safeOrder(payload.order, 0),
      createdAt: payload.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
  return id
}

export async function upsertPublicationTopic(publicationId, subjectId, chapterId, payload = {}, topicId = null) {
  if (!publicationId || !subjectId || !chapterId) throw new Error('Missing publication, subject, or chapter id.')

  const id = topicId || payload.topicId || createCmsTopicId()
  await setDoc(
    topicDocRef(publicationId, subjectId, chapterId, id),
    {
      topicId: id,
      subjectId,
      chapterId,
      title: safeText(payload.title),
      order: safeOrder(payload.order, 0),
      content: safeText(payload.content),
      images: normalizeImages(payload.images || []),
      editedManually: true,
      createdAt: payload.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
  return id
}

export async function upsertPublicationQuestion(publicationId, subjectId, chapterId, topicId, questionType, payload = {}, questionId = null) {
  if (!publicationId || !subjectId || !chapterId || !topicId) throw new Error('Missing publication path.')

  const id = questionId || payload.questionId || createQuestionId()
  const refDoc = questionDocRef(publicationId, subjectId, chapterId, topicId, questionType, id)

  const basePayload = {
    questionId: id,
    question: safeText(payload.question),
    source: safeText(payload.source || 'admin_manual'),
    createdAt: payload.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  }

  if (questionType === MCQ_COLLECTION) {
    const options = [
      safeText(payload.option1),
      safeText(payload.option2),
      safeText(payload.option3),
      safeText(payload.option4),
      safeText(payload.option5),
    ].filter(Boolean)
    const selectedIndex = Math.max(1, Math.min(5, safeOrder(payload.correctOption, 1))) - 1
    await setDoc(
      refDoc,
      {
        ...basePayload,
        option1: safeText(payload.option1),
        option2: safeText(payload.option2),
        option3: safeText(payload.option3),
        option4: safeText(payload.option4),
        option5: safeText(payload.option5),
        correctOption: selectedIndex + 1,
        correctAnswer: safeText(payload.correctAnswer || payload.answer || options[selectedIndex] || ''),
      },
      { merge: true },
    )
    return id
  }

  if (questionType === FIB_COLLECTION) {
    await setDoc(
      refDoc,
      {
        ...basePayload,
        answer: safeText(payload.answer),
        hint: safeText(payload.hint),
      },
      { merge: true },
    )
    return id
  }

  await setDoc(
    refDoc,
    {
      ...basePayload,
      answer: safeText(payload.answer || payload.modelAnswer),
      modelAnswer: safeText(payload.modelAnswer || payload.answer),
      keywords: Array.isArray(payload.keywords) ? payload.keywords.map((item) => safeText(item)).filter(Boolean) : [],
      answerType: safeText(payload.answerType || 'short') || 'short',
      marks: safeOrder(payload.marks, 0),
    },
    { merge: true },
  )
  return id
}

async function deleteQuestionCollection(publicationId, subjectId, chapterId, topicId, questionType) {
  const snapshot = await getDocs(questionCollectionRef(publicationId, subjectId, chapterId, topicId, questionType))
  const batch = writeBatch(firebaseDb)
  snapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  if (snapshot.docs.length) {
    await batch.commit()
  }
}

export async function deletePublicationQuestion(publicationId, subjectId, chapterId, topicId, questionType, questionId) {
  if (!publicationId || !subjectId || !chapterId || !topicId || !questionType || !questionId) return
  await deleteDoc(questionDocRef(publicationId, subjectId, chapterId, topicId, questionType, questionId))
}

export async function deletePublicationTopic(publicationId, subjectId, chapterId, topicId) {
  if (!publicationId || !subjectId || !chapterId || !topicId) return
  await deleteQuestionCollection(publicationId, subjectId, chapterId, topicId, MCQ_COLLECTION)
  await deleteQuestionCollection(publicationId, subjectId, chapterId, topicId, FIB_COLLECTION)
  await deleteQuestionCollection(publicationId, subjectId, chapterId, topicId, QA_COLLECTION)
  await deleteDoc(topicDocRef(publicationId, subjectId, chapterId, topicId))
}

export async function deletePublicationChapter(publicationId, subjectId, chapterId) {
  if (!publicationId || !subjectId || !chapterId) return

  const topicSnapshot = await getDocs(topicCollectionRef(publicationId, subjectId, chapterId))
  for (const documentSnapshot of topicSnapshot.docs) {
    await deletePublicationTopic(publicationId, subjectId, chapterId, documentSnapshot.id)
  }

  await deleteDoc(chapterDocRef(publicationId, subjectId, chapterId))
}

export async function deletePublicationSubject(publicationId, subjectId) {
  if (!publicationId || !subjectId) return

  const chapterSnapshot = await getDocs(chapterCollectionRef(publicationId, subjectId))
  for (const documentSnapshot of chapterSnapshot.docs) {
    await deletePublicationChapter(publicationId, subjectId, documentSnapshot.id)
  }

  await deleteDoc(subjectDocRef(publicationId, subjectId))
}

async function reorderCollection(publicationId, parentPath, collectionName, orderedIds = []) {
  if (!publicationId || !orderedIds.length) return

  const batch = writeBatch(firebaseDb)
  orderedIds.forEach((id, index) => {
    const targetRef = doc(firebaseDb, 'publications', publicationId, ...parentPath, collectionName, id)
    batch.set(targetRef, { order: index + 1, updatedAt: serverTimestamp() }, { merge: true })
  })
  await batch.commit()
}

export async function reorderPublicationSubjects(publicationId, orderedSubjectIds = []) {
  await reorderCollection(publicationId, [], SUBJECTS_COLLECTION, orderedSubjectIds)
}

export async function reorderPublicationChapters(publicationId, subjectId, orderedChapterIds = []) {
  await reorderCollection(publicationId, [SUBJECTS_COLLECTION, subjectId], CHAPTERS_COLLECTION, orderedChapterIds)
}

export async function reorderPublicationTopics(publicationId, subjectId, chapterId, orderedTopicIds = []) {
  if (!publicationId || !subjectId || !chapterId || !orderedTopicIds.length) return

  const batch = writeBatch(firebaseDb)
  orderedTopicIds.forEach((id, index) => {
    const targetRef = doc(firebaseDb, 'publications', publicationId, SUBJECTS_COLLECTION, subjectId, CHAPTERS_COLLECTION, chapterId, TOPICS_COLLECTION, id)
    batch.set(targetRef, { order: index + 1, updatedAt: serverTimestamp() }, { merge: true })
  })
  await batch.commit()
}

export async function uploadPublicationTopicImages(publicationId, subjectId, chapterId, topicId, files = []) {
  if (!publicationId || !subjectId || !chapterId || !topicId || !Array.isArray(files) || !files.length) {
    return []
  }

  const topicRef = topicDocRef(publicationId, subjectId, chapterId, topicId)
  const snapshot = await getDoc(topicRef)
  const currentImages = Array.isArray(snapshot.data()?.images) ? snapshot.data().images : []
  const nextImages = Array.isArray(currentImages) ? [...currentImages] : []

  for (const file of files) {
    const url = await readFileAsDataUrl(file)
    nextImages.push({
      url,
      caption: file.name,
      uploadedAt: new Date().toISOString(),
      fileName: file.name,
      contentType: file.type || 'image/*',
    })
  }

  await setDoc(topicRef, { images: nextImages, updatedAt: serverTimestamp() }, { merge: true })
  return nextImages
}

export async function removePublicationTopicImage(publicationId, subjectId, chapterId, topicId, imageIndex = -1) {
  if (!publicationId || !subjectId || !chapterId || !topicId || !Number.isFinite(Number(imageIndex))) {
    return []
  }

  const topicRef = topicDocRef(publicationId, subjectId, chapterId, topicId)
  const snapshot = await getDoc(topicRef)
  const currentImages = Array.isArray(snapshot.data()?.images) ? snapshot.data().images : []
  const targetImage = currentImages[Number(imageIndex)]

  if (targetImage?.storagePath) {
    await deleteObject(ref(firebaseStorage, targetImage.storagePath)).catch(() => {})
  }

  const nextImages = currentImages.filter((_, index) => index !== Number(imageIndex))
  await setDoc(topicRef, { images: nextImages, updatedAt: serverTimestamp() }, { merge: true })
  return nextImages
}
