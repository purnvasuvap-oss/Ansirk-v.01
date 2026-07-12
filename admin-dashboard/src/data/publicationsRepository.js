import {
  addDoc,
  writeBatch,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage'
import { firebaseDb, firebaseStorage } from '../lib/firebase'

export const PUBLICATIONS_COLLECTION = 'publications'
export const PUBLICATION_GEMINI_QUEUE_COLLECTION = 'publicationGeminiQueue'
export const PUBLICATION_STORAGE_PROVIDER = 'firebase-storage'
export const PUBLICATION_GEMINI_MODEL = 'gemini-1.5-flash'

const PUBLICATION_EXTRACTION_RUNS_COLLECTION = 'publicationExtractionRuns'
const PUBLICATION_EXTRACTED_CHAPTERS_COLLECTION = 'publicationExtractedChapters'

function safeFileName(fileName = 'file') {
  return fileName
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    || 'file'
}

export function publicationCollectionRef() {
  return collection(firebaseDb, PUBLICATIONS_COLLECTION)
}

export function publicationDocumentRef(publicationId) {
  return doc(firebaseDb, PUBLICATIONS_COLLECTION, publicationId)
}

export function publicationGeminiQueueDocumentRef(queueId) {
  return doc(firebaseDb, PUBLICATION_GEMINI_QUEUE_COLLECTION, queueId)
}

export function createPublicationId() {
  return doc(publicationCollectionRef()).id
}

export function createGeminiQueueId(publicationId, subjectId, resourceId) {
  return `${publicationId}_${subjectId}_${resourceId}`
}

export function subscribeToPublications(onData, onError) {
  return onSnapshot(
    query(publicationCollectionRef(), orderBy('createdAt', 'desc')),
    (snapshot) => onData(snapshot.docs),
    onError,
  )
}

export async function createPublicationDocument(payload, publicationId = null) {
  const basePayload = {
    ...payload,
    updatedAt: serverTimestamp(),
  }

  if (publicationId) {
    await setDoc(
      publicationDocumentRef(publicationId),
      {
        createdAt: serverTimestamp(),
        ...basePayload,
      },
      { merge: true },
    )
    return publicationId
  }

  const documentRef = await addDoc(publicationCollectionRef(), {
    ...basePayload,
    createdAt: serverTimestamp(),
  })

  return documentRef.id
}

export async function stagePublicationGeminiMediation({ publicationId, publicationPayload, subjects }) {
  const batch = writeBatch(firebaseDb)
  const createdAt = serverTimestamp()
  const stagedAtIso = new Date().toISOString()

  subjects.forEach((subject) => {
    subject.resources.forEach((resource) => {
      const queueId = resource.geminiQueueId || createGeminiQueueId(publicationId, subject.id, resource.id)

      batch.set(
        publicationGeminiQueueDocumentRef(queueId),
        {
          id: queueId,
          publicationId,
          publicationTitle: publicationPayload.name,
          publisher: publicationPayload.publisher,
          syllabus: publicationPayload.syllabus,
          publicationType: publicationPayload.publicationType,
          grade: publicationPayload.targetClass,
          state: publicationPayload.state,
          language: publicationPayload.language,
          firstLanguage: publicationPayload.firstLanguage,
          subjectId: subject.id,
          subjectName: subject.name,
          resourceId: resource.id,
          resourceName: resource.name,
          resourceUrl: resource.url,
          resourceStoragePath: resource.storagePath,
          resourceContentType: resource.contentType,
          resourceKind: resource.kind,
          resourceSize: resource.size,
          provider: 'gemini',
          model: PUBLICATION_GEMINI_MODEL,
          status: 'staged-not-processed',
          processingEnabled: false,
          task: 'chapter-text-extraction-only',
          nextStep: 'Task 3 extracts only academic chapter text. Summaries and questions stay disabled.',
          stagedAt: stagedAtIso,
          createdAt,
          updatedAt: createdAt,
        },
        { merge: true },
      )
    })
  })

  await batch.commit()
}

export async function deletePublicationDocument(publicationId) {
  await deleteDoc(publicationDocumentRef(publicationId))
}

export async function deletePublicationGeminiMediation(publicationId) {
  const queueSnapshot = await getDocs(query(collection(firebaseDb, PUBLICATION_GEMINI_QUEUE_COLLECTION), where('publicationId', '==', publicationId)))
  const runSnapshot = await getDocs(query(collection(firebaseDb, PUBLICATION_EXTRACTION_RUNS_COLLECTION), where('publicationId', '==', publicationId)))
  const chapterSnapshot = await getDocs(query(collection(firebaseDb, PUBLICATION_EXTRACTED_CHAPTERS_COLLECTION), where('publicationId', '==', publicationId)))

  const batch = writeBatch(firebaseDb)
  queueSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  runSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  chapterSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  await batch.commit()
}

export function uploadPublicationResource({ file, publicationId, subjectId, resourceId, onProgress }) {
  const storagePath = `publications/${publicationId}/${subjectId}/${Date.now()}-${resourceId}-${safeFileName(file.name)}`
  const storageRef = ref(firebaseStorage, storagePath)

  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
    customMetadata: {
      publicationId,
      subjectId,
      resourceId,
      originalName: file.name,
    },
  })

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const progress = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0

        onProgress?.({
          progress,
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: snapshot.totalBytes,
          state: snapshot.state,
        })
      },
      reject,
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref)

          resolve({
            id: resourceId,
            name: file.name,
            url: downloadUrl,
            storagePath,
            storageProvider: PUBLICATION_STORAGE_PROVIDER,
            contentType: file.type || 'application/octet-stream',
            size: file.size,
            uploadStatus: 'uploaded',
            uploadedAt: new Date().toISOString(),
          })
        } catch (error) {
          reject(error)
        }
      },
    )
  })
}

export async function deletePublicationResource(storagePath) {
  if (!storagePath) return
  await deleteObject(ref(firebaseStorage, storagePath))
}
