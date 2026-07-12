import { createGeminiQueueId, PUBLICATION_GEMINI_MODEL } from './publicationsRepository'

const DB_NAME = 'ansirk-admin-local'
const DB_VERSION = 2
const STORE_NAME = 'publicationExtractionCache'

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Browser local database is not available.'))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'publicationId' })
      }
    }

    request.onerror = () => reject(request.error || new Error('Unable to open browser local database.'))
    request.onsuccess = () => resolve(request.result)
  })
}

function withStore(mode, callback) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode)
    const store = transaction.objectStore(STORE_NAME)
    const result = callback(store)

    transaction.oncomplete = () => {
      db.close()
      resolve(result)
    }
    transaction.onerror = () => {
      db.close()
      reject(transaction.error || new Error('Browser local extraction storage failed.'))
    }
  }))
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function emptyCache(publicationId) {
  return {
    publicationId,
    extractionRuns: [],
    extractedChapters: [],
    updatedAt: '',
  }
}

export async function getLocalPublicationExtraction(publicationId) {
  if (!publicationId) return emptyCache('')

  const record = await withStore('readonly', (store) => requestToPromise(store.get(publicationId)))
  return {
    ...emptyCache(publicationId),
    ...(record || {}),
    extractionRuns: Array.isArray(record?.extractionRuns) ? record.extractionRuns : [],
    extractedChapters: Array.isArray(record?.extractedChapters) ? record.extractedChapters : [],
  }
}

export async function saveLocalPublicationExtractionResult({ publication, resource, extraction }) {
  const runId = resource.geminiQueueId || createGeminiQueueId(publication.id, resource.subjectId, resource.id)
  const extractedAt = new Date().toISOString()
  const chapters = Array.isArray(extraction.chapters) ? extraction.chapters : []
  const current = await getLocalPublicationExtraction(publication.id)

  const run = {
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
    storageScope: 'browser-local-indexeddb',
    status: 'extracted-local',
    chapterCount: chapters.length,
    skippedFrontMatter: extraction.skippedFrontMatter || [],
    warnings: extraction.warnings || [],
    symbolsFound: Array.isArray(extraction.symbolsFound) ? extraction.symbolsFound : [],
    rawResponseStored: Boolean(extraction.rawResponse),
    extractedAt,
    updatedAt: extractedAt,
  }

  const nextChapters = chapters.map((chapter, index) => ({
    id: `${runId}_chapter_${String(index + 1).padStart(3, '0')}`,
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
    sourceFile: chapter.sourceFile || '',
    rawText: chapter.rawText || '',
    poemText: chapter.poemText || '',
    requiresDiagram: Boolean(chapter.requiresDiagram),
    solvedExamples: Array.isArray(chapter.solvedExamples) ? chapter.solvedExamples : [],
    symbolsFound: Array.isArray(chapter.symbolsFound) ? chapter.symbolsFound : [],
    topics: Array.isArray(chapter.topics) ? chapter.topics : [],
    extractionMode: 'academic-chapter-text-only',
    storageScope: 'browser-local-indexeddb',
    createdAt: extractedAt,
    updatedAt: extractedAt,
  }))

  const nextRecord = {
    publicationId: publication.id,
    extractionRuns: [
      run,
      ...current.extractionRuns.filter((item) => item.id !== runId),
    ],
    extractedChapters: [
      ...current.extractedChapters.filter((chapter) => chapter.extractionRunId !== runId),
      ...nextChapters,
    ],
    updatedAt: extractedAt,
  }

  await withStore('readwrite', (store) => store.put(nextRecord))
  return runId
}

export async function clearLocalPublicationExtraction(publicationId) {
  if (!publicationId) return
  await withStore('readwrite', (store) => store.delete(publicationId))
}
