import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'
import { PUBLICATION_GEMINI_MODEL } from './publicationsRepository'

const PUBLICATION_GENERATION_RUNS_COLLECTION = 'publicationGenerationRuns'
const PUBLICATION_GENERATED_CHAPTERS_COLLECTION = 'publicationGeneratedChapters'

function emptyCache(publicationId) {
  return {
    publicationId,
    generationRuns: [],
    generatedChapters: [],
    updatedAt: '',
  }
}

function runDocumentRef(runId) {
  return doc(firebaseDb, PUBLICATION_GENERATION_RUNS_COLLECTION, runId)
}

function chapterDocumentRef(chapterId) {
  return doc(firebaseDb, PUBLICATION_GENERATED_CHAPTERS_COLLECTION, chapterId)
}

function normalizeGenerationRun(documentSnapshot) {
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
    sourceExtractionRunIds: Array.isArray(data.sourceExtractionRunIds) ? data.sourceExtractionRunIds : [],
    model: data.model || PUBLICATION_GEMINI_MODEL,
    generationMode: data.generationMode || 'chapter-learning-pack',
    storageScope: data.storageScope || 'firestore',
    status: data.status || 'generated-firestore',
    chapterCount: Number(data.chapterCount || 0),
    summaryCount: Number(data.summaryCount || 0),
    poemCount: Number(data.poemCount || 0),
    mcqCount: Number(data.mcqCount || 0),
    fillBlankCount: Number(data.fillBlankCount || 0),
    qnaCount: Number(data.qnaCount || 0),
    glossaryCount: Number(data.glossaryCount || 0),
    symbolCount: Number(data.symbolCount || 0),
    mathSolutionCount: Number(data.mathSolutionCount || 0),
    matchCount: Number(data.matchCount || 0),
    createdAt: data.createdAt || '',
    updatedAt: data.updatedAt || '',
  }
}

function normalizeGeneratedChapter(documentSnapshot) {
  const data = documentSnapshot.data() || {}
  const normalizeQuestionList = (source = {}, questionType = 'mcqs') => {
    if (!source || typeof source !== 'object') return []

    const direct = Array.isArray(source?.[questionType]) ? source[questionType] : []
    if (direct.length) return direct

    const questionContainer = source?.questions || source?.questionBank || {}
    if (questionType === 'mcqs') {
      return (Array.isArray(questionContainer?.mcqs) ? questionContainer.mcqs : Array.isArray(questionContainer?.mcq) ? questionContainer.mcq : []).map((item) => {
        const options = Array.isArray(item?.options) ? item.options : [item?.option1, item?.option2, item?.option3, item?.option4, item?.option5].filter(Boolean)
        const answer = item?.answer || item?.correctAnswer || ''
        const matchedIndex = answer ? options.findIndex((option) => String(option).trim() === String(answer).trim()) : -1
        return {
          ...item,
          question: item?.question || item?.questionText || '',
          options,
          answer,
          correctOption: matchedIndex >= 0 ? matchedIndex : Number.isInteger(Number(item?.correctOption)) ? Number(item.correctOption) : 0,
          explanation: item?.explanation || '',
          source: item?.source || 'ai_generated',
        }
      })
    }

    if (questionType === 'fillInTheBlanks') {
      return (Array.isArray(questionContainer?.fillInTheBlanks)
        ? questionContainer.fillInTheBlanks
        : Array.isArray(questionContainer?.fib)
          ? questionContainer.fib
          : []).map((item) => ({
        ...item,
        question: item?.question || '',
        answer: item?.answer || '',
        hint: item?.hint || '',
        source: item?.source || 'ai_generated',
      }))
    }

    if (questionType === 'qna') {
      return (Array.isArray(questionContainer?.qna)
        ? questionContainer.qna
        : Array.isArray(questionContainer?.qa)
          ? questionContainer.qa
          : []).map((item) => ({
        ...item,
        question: item?.question || '',
        answer: item?.answer || item?.modelAnswer || '',
        modelAnswer: item?.modelAnswer || item?.answer || '',
        keywords: Array.isArray(item?.keywords) ? item.keywords : [],
        answerType: item?.answerType || 'short',
        marks: Number(item?.marks || 2),
        source: item?.source || 'ai_generated',
      }))
    }

    return direct
  }

  const normalizedTopics = Array.isArray(data.topics)
    ? data.topics.map((topic) => {
        const mcqs = normalizeQuestionList(topic, 'mcqs')
        const fillInTheBlanks = normalizeQuestionList(topic, 'fillInTheBlanks')
        const qna = normalizeQuestionList(topic, 'qna')

        return {
          ...topic,
          mcqs,
          fillInTheBlanks,
          qna,
          questions: {
            mcq: mcqs,
            fib: fillInTheBlanks,
            qa: qna,
          },
        }
      })
    : []

  return {
    id: documentSnapshot.id,
    generationRunId: data.generationRunId || '',
    extractionRunId: data.extractionRunId || '',
    sourceChapterId: data.sourceChapterId || '',
    publicationId: data.publicationId || '',
    publicationTitle: data.publicationTitle || '',
    subjectId: data.subjectId || '',
    subjectName: data.subjectName || '',
    resourceId: data.resourceId || '',
    resourceName: data.resourceName || '',
    sourceFile: data.sourceFile || '',
    chapterNumber: data.chapterNumber || '',
    title: data.title || '',
    chapterType: data.chapterType || 'Lesson',
    summary: data.summary || '',
    poemOriginal: data.poemOriginal || data.poemText || '',
    poemSummary: data.poemSummary || data.poemMeaning || '',
    poemText: data.poemText || '',
    poemMeaning: data.poemMeaning || '',
    stanzaBreakdown: Array.isArray(data.stanzaBreakdown) ? data.stanzaBreakdown : [],
    padarthaalu: Array.isArray(data.padarthaalu) ? data.padarthaalu : [],
    keywords: Array.isArray(data.keywords) ? data.keywords : [],
    glossary: Array.isArray(data.glossary) ? data.glossary : [],
    symbolsGlossary: Array.isArray(data.symbolsGlossary) ? data.symbolsGlossary : [],
    topics: normalizedTopics,
    mcqs: Array.isArray(data.mcqs) && data.mcqs.length
      ? data.mcqs
      : normalizedTopics.flatMap((topic) => Array.isArray(topic?.mcqs) ? topic.mcqs : []),
    fillInTheBlanks: Array.isArray(data.fillInTheBlanks) && data.fillInTheBlanks.length
      ? data.fillInTheBlanks
      : normalizedTopics.flatMap((topic) => Array.isArray(topic?.fillInTheBlanks) ? topic.fillInTheBlanks : []),
    qna: Array.isArray(data.qna) && data.qna.length
      ? data.qna
      : normalizedTopics.flatMap((topic) => Array.isArray(topic?.qna) ? topic.qna : []),
    mathSolutions: Array.isArray(data.mathSolutions) && data.mathSolutions.length
      ? data.mathSolutions
      : normalizedTopics.flatMap((topic) => Array.isArray(topic?.mathSolutions) ? topic.mathSolutions : []),
    matchTheFollowing: Array.isArray(data.matchTheFollowing) && data.matchTheFollowing.length
      ? data.matchTheFollowing
      : normalizedTopics.flatMap((topic) => Array.isArray(topic?.matchTheFollowing) ? topic.matchTheFollowing : []),
    notes: Array.isArray(data.notes) ? data.notes : [],
    generatedAt: data.generatedAt || '',
    updatedAt: data.updatedAt || '',
  }
}

function flattenChapterQuestions(chapter = {}, key = '') {
  if (Array.isArray(chapter.topics) && chapter.topics.length) {
    return chapter.topics.flatMap((topic) => {
      if (Array.isArray(topic?.[key]) && topic[key].length) return topic[key]
      const questionContainer = topic?.questions || topic?.questionBank || {}
      if (key === 'mcqs') return Array.isArray(questionContainer?.mcqs) ? questionContainer.mcqs : Array.isArray(questionContainer?.mcq) ? questionContainer.mcq : []
      if (key === 'fillInTheBlanks') return Array.isArray(questionContainer?.fillInTheBlanks) ? questionContainer.fillInTheBlanks : Array.isArray(questionContainer?.fib) ? questionContainer.fib : []
      if (key === 'qna') return Array.isArray(questionContainer?.qna) ? questionContainer.qna : Array.isArray(questionContainer?.qa) ? questionContainer.qa : []
      return []
    })
  }

  return Array.isArray(chapter[key]) ? chapter[key] : []
}

function flattenChapterTopicValues(chapter = {}, key = '') {
  if (Array.isArray(chapter.topics) && chapter.topics.length) {
    return chapter.topics.flatMap((topic) => (Array.isArray(topic?.[key]) ? topic[key] : []))
  }

  return Array.isArray(chapter[key]) ? chapter[key] : []
}

function aggregateCounts(chapters = []) {
  return chapters.reduce((summary, chapter) => ({
    chapterCount: summary.chapterCount + 1,
    summaryCount: summary.summaryCount + ((chapter.summary || (Array.isArray(chapter.topics) && chapter.topics.some((topic) => topic?.summary))) ? 1 : 0),
    poemCount: summary.poemCount + ((chapter.poemText || (Array.isArray(chapter.topics) && chapter.topics.some((topic) => topic?.poemText))) ? 1 : 0),
    mcqCount: summary.mcqCount + flattenChapterQuestions(chapter, 'mcqs').length,
    fillBlankCount: summary.fillBlankCount + flattenChapterQuestions(chapter, 'fillInTheBlanks').length,
    qnaCount: summary.qnaCount + flattenChapterQuestions(chapter, 'qna').length,
    glossaryCount: summary.glossaryCount + ((Array.isArray(chapter.topics) && chapter.topics.length)
      ? chapter.topics.reduce((count, topic) => count + (Array.isArray(topic?.glossary) ? topic.glossary.length : 0), 0)
      : (Array.isArray(chapter.glossary) ? chapter.glossary.length : 0)),
    symbolCount: summary.symbolCount + ((Array.isArray(chapter.topics) && chapter.topics.length)
      ? chapter.topics.reduce((count, topic) => count + (Array.isArray(topic?.symbolsGlossary) ? topic.symbolsGlossary.length : 0), 0)
      : (Array.isArray(chapter.symbolsGlossary) ? chapter.symbolsGlossary.length : 0)),
    mathSolutionCount: summary.mathSolutionCount + ((Array.isArray(chapter.topics) && chapter.topics.length)
      ? chapter.topics.reduce((count, topic) => count + (Array.isArray(topic?.mathSolutions) ? topic.mathSolutions.length : 0), 0)
      : (Array.isArray(chapter.mathSolutions) ? chapter.mathSolutions.length : 0)),
    matchCount: summary.matchCount + ((Array.isArray(chapter.topics) && chapter.topics.length)
      ? chapter.topics.reduce((count, topic) => count + (Array.isArray(topic?.matchTheFollowing) ? topic.matchTheFollowing.length : 0), 0)
      : (Array.isArray(chapter.matchTheFollowing) ? chapter.matchTheFollowing.length : 0)),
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

export async function savePublicationGeneratedContentResult({ publication, generatedChapters = [], generation = {} }) {
  const runId = generation.runId || `generation-${publication.id}-${Date.now()}`
  const generatedAt = new Date().toISOString()
  const chapters = Array.isArray(generatedChapters) ? generatedChapters : []
  const counts = aggregateCounts(chapters)
  const batch = writeBatch(firebaseDb)
  const existingChapterSnapshot = await getDocs(
    query(
      collection(firebaseDb, PUBLICATION_GENERATED_CHAPTERS_COLLECTION),
      where('generationRunId', '==', runId),
    ),
  )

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
      sourceExtractionRunIds: Array.isArray(generation.sourceExtractionRunIds) ? generation.sourceExtractionRunIds : [],
      model: generation.model || PUBLICATION_GEMINI_MODEL,
      generationMode: generation.generationMode || 'chapter-learning-pack',
      storageScope: 'firestore',
      status: 'generated-firestore',
      ...counts,
      createdAt: generatedAt,
      updatedAt: generatedAt,
    },
    { merge: true },
  )

  existingChapterSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))

  chapters.forEach((chapter, index) => {
    const chapterId = chapter.id || `${runId}_chapter_${String(index + 1).padStart(3, '0')}`
    const topics = Array.isArray(chapter.topics) ? chapter.topics : []
    batch.set(
      chapterDocumentRef(chapterId),
      {
        id: chapterId,
        generationRunId: runId,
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
        topics,
        mcqs: Array.isArray(chapter.mcqs) && chapter.mcqs.length ? chapter.mcqs : flattenChapterQuestions(chapter, 'mcqs'),
        fillInTheBlanks: Array.isArray(chapter.fillInTheBlanks) && chapter.fillInTheBlanks.length ? chapter.fillInTheBlanks : flattenChapterQuestions(chapter, 'fillInTheBlanks'),
        qna: Array.isArray(chapter.qna) && chapter.qna.length ? chapter.qna : flattenChapterQuestions(chapter, 'qna'),
        mathSolutions: Array.isArray(chapter.mathSolutions) && chapter.mathSolutions.length ? chapter.mathSolutions : flattenChapterTopicValues(chapter, 'mathSolutions'),
        matchTheFollowing: Array.isArray(chapter.matchTheFollowing) && chapter.matchTheFollowing.length ? chapter.matchTheFollowing : flattenChapterTopicValues(chapter, 'matchTheFollowing'),
        notes: Array.isArray(chapter.notes) ? chapter.notes : [],
        editedManually: Boolean(chapter.editedManually),
        generatedAt,
        updatedAt: generatedAt,
      },
      { merge: true },
    )
  })

  batch.set(
    doc(firebaseDb, 'publications', publication.id),
    {
      generationStatus: chapters.length ? 'generated' : 'generated-empty',
      lastGenerationRunId: runId,
      lastGeneratedAt: generatedAt,
      generatedChapterCount: chapters.length,
      generatedContentCount: counts.summaryCount + counts.poemCount + counts.mcqCount + counts.fillBlankCount + counts.qnaCount + counts.glossaryCount + counts.symbolCount + counts.mathSolutionCount + counts.matchCount,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  await batch.commit()
  return runId
}

export async function getPublicationGeneratedContentResult(publicationId) {
  if (!publicationId) return emptyCache('')

  const [runSnapshot, chapterSnapshot] = await Promise.all([
    getDocs(query(collection(firebaseDb, PUBLICATION_GENERATION_RUNS_COLLECTION), where('publicationId', '==', publicationId))),
    getDocs(query(collection(firebaseDb, PUBLICATION_GENERATED_CHAPTERS_COLLECTION), where('publicationId', '==', publicationId))),
  ])

  const generationRuns = runSnapshot.docs.map(normalizeGenerationRun).sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')))
  const generatedChapters = chapterSnapshot.docs.map(normalizeGeneratedChapter).sort((left, right) => (
    String(left.sourceFile || '').localeCompare(String(right.sourceFile || ''))
    || Number(left.chapterNumber || 0) - Number(right.chapterNumber || 0)
  ))

  return {
    publicationId,
    generationRuns,
    generatedChapters,
    updatedAt: generationRuns[0]?.updatedAt || generatedChapters[0]?.updatedAt || '',
  }
}

export async function clearPublicationGeneratedContentResult(publicationId) {
  if (!publicationId) return

  const [runSnapshot, chapterSnapshot] = await Promise.all([
    getDocs(query(collection(firebaseDb, PUBLICATION_GENERATION_RUNS_COLLECTION), where('publicationId', '==', publicationId))),
    getDocs(query(collection(firebaseDb, PUBLICATION_GENERATED_CHAPTERS_COLLECTION), where('publicationId', '==', publicationId))),
  ])

  const batch = writeBatch(firebaseDb)
  runSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  chapterSnapshot.docs.forEach((documentSnapshot) => batch.delete(documentSnapshot.ref))
  await batch.commit()
}
