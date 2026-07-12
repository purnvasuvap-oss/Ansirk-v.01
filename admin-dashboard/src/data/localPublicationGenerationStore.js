import { PUBLICATION_GEMINI_MODEL } from './publicationsRepository'

const DB_NAME = 'ansirk-admin-local'
const DB_VERSION = 2
const STORE_NAME = 'publicationGenerationCache'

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
      reject(transaction.error || new Error('Browser local generation storage failed.'))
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
    generationRuns: [],
    generatedChapters: [],
    updatedAt: '',
  }
}

function aggregateCounts(chapters = []) {
  return chapters.reduce((summary, chapter) => ({
    chapterCount: summary.chapterCount + 1,
    summaryCount: summary.summaryCount + (chapter.summary ? 1 : 0),
    poemCount: summary.poemCount + (chapter.poemText ? 1 : 0),
    mcqCount: summary.mcqCount + (Array.isArray(chapter.mcqs) ? chapter.mcqs.length : 0),
    fillBlankCount: summary.fillBlankCount + (Array.isArray(chapter.fillInTheBlanks) ? chapter.fillInTheBlanks.length : 0),
    qnaCount: summary.qnaCount + (Array.isArray(chapter.qna) ? chapter.qna.length : 0),
    glossaryCount: summary.glossaryCount + (Array.isArray(chapter.glossary) ? chapter.glossary.length : 0),
    symbolCount: summary.symbolCount + (Array.isArray(chapter.symbolsGlossary) ? chapter.symbolsGlossary.length : 0),
    mathSolutionCount: summary.mathSolutionCount + (Array.isArray(chapter.mathSolutions) ? chapter.mathSolutions.length : 0),
    matchCount: summary.matchCount + (Array.isArray(chapter.matchTheFollowing) ? chapter.matchTheFollowing.length : 0),
  }), {
    chapterCount: 0,
    summaryCount: 0,
    poemCount: 0,
    mcqCount: 0,
    fillBlankCount: 0,
    qnaCount: 0,
    glossaryCount: 0,
    symbolCount: 0,
    mathSolutionCount: 0,
    matchCount: 0,
  })
}

export async function getLocalPublicationGeneration(publicationId) {
  if (!publicationId) return emptyCache('')

  const record = await withStore('readonly', (store) => requestToPromise(store.get(publicationId)))
  return {
    ...emptyCache(publicationId),
    ...(record || {}),
    generationRuns: Array.isArray(record?.generationRuns) ? record.generationRuns : [],
    generatedChapters: Array.isArray(record?.generatedChapters) ? record.generatedChapters : [],
  }
}

export async function saveLocalPublicationGenerationResult({ publication, extractionRuns = [], generatedChapters = [], generation }) {
  const generationRunId = generation?.runId || `generation-${publication.id}-${Date.now()}`
  const createdAt = new Date().toISOString()
  const current = await getLocalPublicationGeneration(publication.id)
  const chapterSummaries = Array.isArray(generatedChapters) ? generatedChapters : []
  const counts = aggregateCounts(chapterSummaries)

  const run = {
    id: generationRunId,
    publicationId: publication.id,
    publicationTitle: publication.name,
    publisher: publication.publisher,
    syllabus: publication.syllabus,
    publicationType: publication.publicationType,
    grade: publication.targetClass,
    state: publication.state,
    language: publication.language,
    firstLanguage: publication.firstLanguage,
    sourceExtractionRunIds: Array.from(new Set(extractionRuns.map((item) => item?.id || '').filter(Boolean))),
    model: generation?.model || PUBLICATION_GEMINI_MODEL,
    generationMode: generation?.generationMode || 'chapter-learning-pack',
    storageScope: 'browser-local-indexeddb',
    status: 'generated-local',
    ...counts,
    createdAt,
    updatedAt: createdAt,
  }

  const nextChapters = chapterSummaries.map((chapter, index) => ({
    id: chapter.id || `${generationRunId}_chapter_${String(index + 1).padStart(3, '0')}`,
    generationRunId,
    extractionRunId: chapter.extractionRunId || '',
    sourceChapterId: chapter.sourceChapterId || '',
    publicationId: publication.id,
    publicationTitle: publication.name,
    subjectId: chapter.subjectId || '',
    subjectName: chapter.subjectName || '',
    resourceId: chapter.resourceId || '',
    resourceName: chapter.resourceName || '',
    sourceFile: chapter.sourceFile || '',
    chapterNumber: chapter.chapterNumber || String(index + 1),
    title: chapter.title || `Chapter ${index + 1}`,
    chapterType: chapter.chapterType || 'Lesson',
    summary: chapter.summary || '',
    poemOriginal: chapter.poemOriginal || chapter.poemText || '',
    poemSummary: chapter.poemSummary || chapter.poemMeaning || '',
    poemText: chapter.poemText || '',
    poemMeaning: chapter.poemMeaning || '',
    stanzaBreakdown: Array.isArray(chapter.stanzaBreakdown) ? chapter.stanzaBreakdown : [],
    padarthaalu: Array.isArray(chapter.padarthaalu) ? chapter.padarthaalu : [],
    keywords: Array.isArray(chapter.keywords) ? chapter.keywords : [],
    glossary: Array.isArray(chapter.glossary) ? chapter.glossary : [],
    symbolsGlossary: Array.isArray(chapter.symbolsGlossary) ? chapter.symbolsGlossary : [],
    mcqs: Array.isArray(chapter.mcqs) ? chapter.mcqs : [],
    fillInTheBlanks: Array.isArray(chapter.fillInTheBlanks) ? chapter.fillInTheBlanks : [],
    qna: Array.isArray(chapter.qna) ? chapter.qna : [],
    mathSolutions: Array.isArray(chapter.mathSolutions) ? chapter.mathSolutions : [],
    matchTheFollowing: Array.isArray(chapter.matchTheFollowing) ? chapter.matchTheFollowing : [],
    notes: Array.isArray(chapter.notes) ? chapter.notes : [],
    editedManually: Boolean(chapter.editedManually),
    generatedAt: createdAt,
    updatedAt: createdAt,
  }))

  const nextRecord = {
    publicationId: publication.id,
    generationRuns: [
      run,
      ...current.generationRuns.filter((item) => item.id !== generationRunId),
    ],
    generatedChapters: [
      ...current.generatedChapters.filter((chapter) => chapter.generationRunId !== generationRunId),
      ...nextChapters,
    ],
    updatedAt: createdAt,
  }

  await withStore('readwrite', (store) => store.put(nextRecord))
  return generationRunId
}

export async function clearLocalPublicationGeneration(publicationId) {
  if (!publicationId) return
  await withStore('readwrite', (store) => store.delete(publicationId))
}
