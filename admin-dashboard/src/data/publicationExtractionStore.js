import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  where,
} from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'
import { createGeminiQueueId, publicationDocumentRef, PUBLICATION_GEMINI_MODEL } from './publicationsRepository'

const PUBLICATION_EXTRACTION_RUNS_COLLECTION = 'publicationExtractionRuns'
const PUBLICATION_EXTRACTED_CHAPTERS_COLLECTION = 'publicationExtractedChapters'

function emptyCache(publicationId) {
  return {
    publicationId,
    extractionRuns: [],
    extractedChapters: [],
    updatedAt: '',
  }
}

function runDocumentRef(runId) {
  return doc(firebaseDb, PUBLICATION_EXTRACTION_RUNS_COLLECTION, runId)
}

function chapterDocumentRef(chapterId) {
  return doc(firebaseDb, PUBLICATION_EXTRACTED_CHAPTERS_COLLECTION, chapterId)
}

function normalizeExtractionRun(documentSnapshot) {
  const data = documentSnapshot.data() || {}
  return {
    id: documentSnapshot.id,
    publicationId: data.publicationId || '',
    publicationTitle: data.publicationTitle || '',
    publisher: data.publisher || '',
    syllabus: data.syllabus || '',
    publicationType: data.publicationType || '',
    grade: data.grade || '',
    state: data.state || '',
    language: data.language || '',
    firstLanguage: data.firstLanguage || '',
    subjectId: data.subjectId || '',
    subjectName: data.subjectName || '',
    resourceId: data.resourceId || '',
    resourceName: data.resourceName || '',
    resourceUrl: data.resourceUrl || '',
    resourceStoragePath: data.resourceStoragePath || '',
    resourceContentType: data.resourceContentType || '',
    resourceKind: data.resourceKind || '',
    provider: data.provider || 'gemini',
    model: data.model || PUBLICATION_GEMINI_MODEL,
    extractionMode: data.extractionMode || 'academic-chapter-text-only',
    storageScope: data.storageScope || 'firestore',
    status: data.status || 'extracted-firestore',
    chapterCount: Number(data.chapterCount || 0),
    skippedFrontMatter: Array.isArray(data.skippedFrontMatter) ? data.skippedFrontMatter : [],
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
    symbolsFound: Array.isArray(data.symbolsFound) ? data.symbolsFound : [],
    rawResponseStored: Boolean(data.rawResponseStored),
    extractedAt: data.extractedAt || '',
    updatedAt: data.updatedAt || '',
  }
}

function normalizeExtractionChapter(documentSnapshot) {
  const data = documentSnapshot.data() || {}
  return {
    id: documentSnapshot.id,
    extractionRunId: data.extractionRunId || '',
    publicationId: data.publicationId || '',
    publicationTitle: data.publicationTitle || '',
    subjectId: data.subjectId || '',
    subjectName: data.subjectName || '',
    resourceId: data.resourceId || '',
    resourceName: data.resourceName || '',
    order: Number(data.order || 0),
    chapterNumber: data.chapterNumber || '',
    title: data.title || '',
    chapterType: data.chapterType || 'Lesson',
    startPage: data.startPage || null,
    endPage: data.endPage || null,
    pageRange: data.pageRange || '',
    sourceFile: data.sourceFile || '',
    rawText: data.rawText || '',
    poemText: data.poemText || '',
    requiresDiagram: Boolean(data.requiresDiagram),
    solvedExamples: Array.isArray(data.solvedExamples) ? data.solvedExamples : [],
    symbolsFound: Array.isArray(data.symbolsFound) ? data.symbolsFound : [],
    topics: Array.isArray(data.topics) ? data.topics : [],
    extractionMode: data.extractionMode || 'academic-chapter-text-only',
    storageScope: data.storageScope || 'firestore',
    createdAt: data.createdAt || '',
    updatedAt: data.updatedAt || '',
  }
}

export async function savePublicationExtractionResult({ publication, resource, extraction }) {
  const runId = resource.geminiQueueId || createGeminiQueueId(publication.id, resource.subjectId, resource.id)
  const extractedAt = new Date().toISOString()
  const chapters = Array.isArray(extraction.chapters) ? extraction.chapters : []
  const batch = writeBatch(firebaseDb)

  batch.set(
    runDocumentRef(runId),
    {
      id: runId,
      publicationId: publication.id,
      publicationTitle: publication.name,
      publisher: publication.publisher,
      syllabus: publication.syllabus,
      publicationType: publication.publicationType,
      grade: publication.targetClass,
      state: publication.state,
      language: publication.language,
      firstLanguage: publication.firstLanguage,
      subjectId: resource.subjectId,
      subjectName: resource.subjectName,
      resourceId: resource.id,
      resourceName: resource.name,
      resourceUrl: resource.url,
      resourceStoragePath: resource.storagePath,
      resourceContentType: resource.contentType,
      resourceKind: resource.kind,
      provider: 'gemini',
      model: extraction.model || PUBLICATION_GEMINI_MODEL,
      extractionMode: 'academic-chapter-text-only',
      storageScope: 'firestore',
      status: 'extracted-firestore',
      chapterCount: chapters.length,
      skippedFrontMatter: Array.isArray(extraction.skippedFrontMatter) ? extraction.skippedFrontMatter : [],
      warnings: Array.isArray(extraction.warnings) ? extraction.warnings : [],
      symbolsFound: Array.isArray(extraction.symbolsFound) ? extraction.symbolsFound : [],
      rawResponseStored: Boolean(extraction.rawResponse),
      extractedAt,
      updatedAt: extractedAt,
      createdAt: extractedAt,
    },
    { merge: true },
  )

  chapters.forEach((chapter, index) => {
    const chapterId = `${runId}_chapter_${String(index + 1).padStart(3, '0')}`
    batch.set(
      chapterDocumentRef(chapterId),
      {
        id: chapterId,
        extractionRunId: runId,
        publicationId: publication.id,
        publicationTitle: publication.name,
        subjectId: resource.subjectId,
        subjectName: resource.subjectName,
        resourceId: resource.id,
        resourceName: resource.name,
        order: index + 1,
        chapterNumber: chapter.chapterNumber || String(index + 1),
        title: chapter.title || `Chapter ${index + 1}`,
        chapterType: chapter.chapterType || 'Lesson',
        startPage: chapter.startPage || null,
        endPage: chapter.endPage || null,
        pageRange: chapter.pageRange || '',
        sourceFile: chapter.sourceFile || resource.name || '',
        rawText: chapter.rawText || '',
        poemText: chapter.poemText || '',
        requiresDiagram: Boolean(chapter.requiresDiagram),
        solvedExamples: Array.isArray(chapter.solvedExamples) ? chapter.solvedExamples : [],
        symbolsFound: Array.isArray(chapter.symbolsFound) ? chapter.symbolsFound : [],
        topics: Array.isArray(chapter.topics) ? chapter.topics : [],
        extractionMode: 'academic-chapter-text-only',
        storageScope: 'firestore',
        createdAt: extractedAt,
        updatedAt: extractedAt,
      },
      { merge: true },
    )
  })

  batch.set(
    publicationDocumentRef(publication.id),
    {
      extractionStatus: chapters.length ? 'processed' : 'processed-empty',
      lastExtractionRunId: runId,
      lastExtractedAt: extractedAt,
      extractedChapterCount: chapters.length,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  await batch.commit()
  return runId
}

export async function getPublicationExtractionResult(publicationId) {
  if (!publicationId) return emptyCache('')

  const [runSnapshot, chapterSnapshot] = await Promise.all([
    getDocs(query(collection(firebaseDb, PUBLICATION_EXTRACTION_RUNS_COLLECTION), where('publicationId', '==', publicationId))),
    getDocs(query(collection(firebaseDb, PUBLICATION_EXTRACTED_CHAPTERS_COLLECTION), where('publicationId', '==', publicationId))),
  ])

  const extractionRuns = runSnapshot.docs.map(normalizeExtractionRun).sort((left, right) => String(right.extractedAt || '').localeCompare(String(left.extractedAt || '')))
  const extractedChapters = chapterSnapshot.docs.map(normalizeExtractionChapter).sort((left, right) => (
    String(left.resourceName || '').localeCompare(String(right.resourceName || ''))
    || Number(left.order || 0) - Number(right.order || 0)
  ))

  return {
    publicationId,
    extractionRuns,
    extractedChapters,
    updatedAt: extractionRuns[0]?.updatedAt || extractedChapters[0]?.updatedAt || '',
  }
}

export async function clearPublicationExtractionResult(publicationId) {
  if (!publicationId) return

  const [runSnapshot, chapterSnapshot] = await Promise.all([
    getDocs(query(collection(firebaseDb, PUBLICATION_EXTRACTION_RUNS_COLLECTION), where('publicationId', '==', publicationId))),
    getDocs(query(collection(firebaseDb, PUBLICATION_EXTRACTED_CHAPTERS_COLLECTION), where('publicationId', '==', publicationId))),
  ])

  const batch = writeBatch(firebaseDb)
  runSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  chapterSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  await batch.commit()
}
