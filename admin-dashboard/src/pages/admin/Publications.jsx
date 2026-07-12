import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  BookMarked,
  BookOpen,
  Edit,
  Eye,
  FileText,
  GripVertical,
  Layers,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { firebaseDb } from '../../lib/firebase'
import {
  createPublicationDocument,
  createPublicationId,
  deletePublicationDocument,
  subscribeToPublications,
  uploadPublicationResource,
} from '../../data/publicationsRepository'
import {
  createCmsChapterId,
  createCmsTopicId,
  deletePublicationChapter,
  deletePublicationQuestion,
  deletePublicationSubject,
  deletePublicationTopic,
  getPublicationCmsTree,
  removePublicationTopicImage,
  reorderPublicationChapters,
  reorderPublicationTopics,
  upsertPublicationChapter,
  upsertPublicationQuestion,
  upsertPublicationSubject,
  upsertPublicationTopic,
  uploadPublicationTopicImages,
} from '../../data/publicationCmsRepository'
import { firebaseErrorMessage } from '../../data/schoolsRepository'
import { inputClass } from '../../utils/uiClasses'

// 'gemini-1.5-flash' (the model named in the original spec) has been retired by
// Google and 404s on this API key's v1beta endpoint. 'gemini-2.5-flash' is the
// current stable flash-tier equivalent, confirmed available via ListModels.
const GEMINI_MODEL = 'gemini-2.5-flash'
const BOARD_OPTIONS = ['CBSE', 'State Board', 'ICSE', 'IB', 'Other']
const GRADE_OPTIONS = ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const LANGUAGE_OPTIONS = [
  'English', 'Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Marathi', 'Gujarati',
  'Bengali', 'Punjabi', 'Odia', 'Sanskrit', 'Urdu', 'Assamese', 'German', 'French',
  'Spanish', 'Japanese', 'Mandarin', 'Other',
]
const QUESTION_TABS = [
  { key: 'mcqQuestions', label: 'MCQ' },
  { key: 'fibQuestions', label: 'Fill in Blanks' },
  { key: 'qaQuestions', label: 'Q&A' },
]
const unicodeFont = "'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Telugu', 'Noto Sans Tamil', system-ui, sans-serif"

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function makeLocalId(prefix = 'item') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function moveItem(list = [], fromIndex = 0, toIndex = 0) {
  const next = [...list]
  const [item] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, item)
  return next
}

function emptyPubInfoForm() {
  return { name: '', publisher: '', syllabus: '', grade: '', language: '' }
}

function makeEmptySubjectEntry() {
  return { id: makeLocalId('subject'), name: '', contentLanguage: '', file: null }
}

function normalizePublication(documentSnapshot) {
  const data = documentSnapshot.data() || {}
  return {
    id: documentSnapshot.id,
    name: data.name || '',
    publisher: data.publisher || '',
    syllabus: data.syllabus || '',
    grade: data.grade || '',
    language: data.language || '',
    status: data.status || 'Processing',
  }
}

function statusBadgeType(status) {
  if (status === 'Processed') return 'success'
  if (status === 'Processing') return 'warning'
  if (status === 'Error') return 'danger'
  return 'neutral'
}

function summarizeCmsTree(tree) {
  const subjects = Array.isArray(tree?.subjects) ? tree.subjects : []
  const chapters = subjects.flatMap((subject) => subject.chapters || [])
  const topics = chapters.flatMap((chapter) => chapter.topics || [])
  const questionCount = topics.reduce((sum, topic) => (
    sum + (topic.mcqQuestions?.length || 0) + (topic.fibQuestions?.length || 0) + (topic.qaQuestions?.length || 0)
  ), 0)
  return {
    subjectCount: subjects.length,
    chapterCount: chapters.length,
    topicCount: topics.length,
    questionCount,
  }
}

function splitKeywords(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

// ---- document reading -------------------------------------------------

async function readTextFile(file) {
  return file.text()
}

async function readDocxFile(file) {
  const arrayBuffer = await file.arrayBuffer()
  const mammoth = await import('mammoth/mammoth.browser')
  const result = await mammoth.extractRawText({ arrayBuffer })
  return result.value || ''
}

let pdfWorkerConfigured = false

async function ensurePdfWorker(pdfjsLib) {
  if (pdfWorkerConfigured) return
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl
  pdfWorkerConfigured = true
}

async function readPdfFile(file) {
  const pdfjsLib = await import('pdfjs-dist')
  await ensurePdfWorker(pdfjsLib)
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const pageTexts = []
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const textContent = await page.getTextContent()
    pageTexts.push(textContent.items.map((item) => item.str || '').join(' '))
  }
  return pageTexts.join('\n\n')
}

async function readZipFile(file) {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(file)
  const entries = Object.values(zip.files)
    .filter((entry) => !entry.dir)
    .sort((a, b) => a.name.localeCompare(b.name))

  const parts = []
  for (const entry of entries) {
    const lowerName = entry.name.toLowerCase()
    if (!lowerName.endsWith('.txt') && !lowerName.endsWith('.docx') && !lowerName.endsWith('.pdf')) continue

    const blob = await entry.async('blob')
    const innerFile = new File([blob], entry.name, { type: blob.type })

    let text = ''
    if (lowerName.endsWith('.txt')) text = await readTextFile(innerFile)
    else if (lowerName.endsWith('.docx')) text = await readDocxFile(innerFile)
    else if (lowerName.endsWith('.pdf')) text = await readPdfFile(innerFile)

    if (text.trim()) {
      parts.push(`\n\n===FILE: ${entry.name}===\n\n${text}`)
    }
  }
  return parts.join('')
}

async function readFileByType(file) {
  const lowerName = file.name.toLowerCase()
  if (lowerName.endsWith('.txt')) return readTextFile(file)
  if (lowerName.endsWith('.docx')) return readDocxFile(file)
  if (lowerName.endsWith('.pdf')) return readPdfFile(file)
  if (lowerName.endsWith('.zip')) return readZipFile(file)
  throw new Error(`Unsupported file type: ${file.name}`)
}

// ---- image compression --------------------------------------------------

async function compressImageFile(file, maxWidth = 800, quality = 0.7) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error || new Error('Unable to read image file.'))
    reader.readAsDataURL(file)
  })

  const image = await new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Unable to decode image file.'))
    img.src = dataUrl
  })

  const scale = image.width > maxWidth ? maxWidth / image.width : 1
  const targetWidth = Math.max(1, Math.round(image.width * scale))
  const targetHeight = Math.max(1, Math.round(image.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetWidth
  canvas.height = targetHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0, targetWidth, targetHeight)

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) return file
  return new File([blob], `${file.name.replace(/\.[^./\\]+$/, '')}.jpg`, { type: 'image/jpeg' })
}

// ---- Gemini extraction ----------------------------------------------------

function buildExtractionPrompt(documentText, meta) {
  return `You are a document parser for the ANSIRK school learning platform.
The document below follows a fixed template format for Subject: ${meta.subjectName}, Grade: ${meta.grade}, Language: ${meta.language}.

Your job is ONLY to parse the document into structured JSON. Do NOT generate new
content, do NOT summarize, do NOT translate, do NOT transform the text in any way.
Extract exactly what is written, preserving the original Unicode language exactly
(Telugu stays Telugu, Hindi stays Hindi, English stays English, and so on).

TEMPLATE MARKERS TO RECOGNIZE:
===PUBLICATION INFO=== - publication metadata block (ignore, already captured separately)
---CHAPTER X--- - marks the start of a chapter, X is the chapter number
---TOPIC X.Y--- - marks the start of a topic within a chapter
MCQ QUESTIONS: - section start for multiple choice questions
FILL IN THE BLANKS: - section start for fill-in-the-blank questions
QUESTION AND ANSWERS: - section start for question-and-answer items
ANSWER: - the correct answer for any question type
KEYWORDS: - comma-separated keywords for a Q&A item (optional)
PADARTHAALU: or GLOSSARY: - a list of difficult words with their meanings for a topic (optional)

CRITICAL -- CHAPTERS ARE LISTED TWICE, DO NOT DUPLICATE THEM:
This template lists every chapter TWICE: once under ===PART 1: LESSON CONTENT===
(with the topic's prose/poem content) and again, later in the document, under
===PART 2: PRACTICE QUESTIONS=== (with the SAME chapter number and the SAME topic
numbers, but this time containing MCQ/FIB/Q&A questions instead of content). These
two occurrences are NOT two different chapters -- they are the SAME chapter split
across two passes. You MUST merge them: output exactly ONE chapter object per
chapter number, and within it exactly ONE topic object per topic number, combining
that topic's PART 1 content with its matching PART 2 questions (matched by the
identical topic number, e.g. Topic 1.1 in PART 1 pairs with Topic 1.1 in PART 2).
Never output the same chapter number twice, and never output an empty duplicate
chapter or topic.

If a topic has a PADARTHAALU or GLOSSARY block (word-by-word meanings, common for
poems and difficult vocabulary), extract each entry as a separate {word, meaning}
pair into that topic's "glossary" array. Do NOT also leave those word/meaning pairs
duplicated inside "content" -- move them into "glossary" only. If a topic has no
such block, return an empty "glossary" array for it.

If the document does not follow this exact template, do your best to infer
chapter and topic boundaries from headings, and extract whatever questions
genuinely appear in the text. Never invent questions that are not present in
the source document.

Document text:
${documentText}

Return ONLY valid JSON. No markdown code fences, no explanation text before or
after -- just the raw JSON object, matching exactly this shape:

{
  "chapters": [
    {
      "chapterName": "exact chapter name as written",
      "order": 1,
      "topics": [
        {
          "title": "exact topic name as written",
          "order": 1,
          "content": "exact topic content text, preserved exactly, no changes",
          "glossary": [
            { "word": "difficult word exactly as written", "meaning": "its meaning exactly as written" }
          ],
          "mcqs": [
            {
              "question": "question text",
              "option1": "option A text",
              "option2": "option B text",
              "option3": "option C text",
              "option4": "option D text",
              "option5": "",
              "correctOption": 1,
              "correctAnswer": "exact text of the correct option"
            }
          ],
          "fillInTheBlanks": [
            { "question": "sentence with ___ blank", "answer": "exact answer", "hint": "short hint or empty string" }
          ],
          "qna": [
            {
              "question": "question text",
              "answer": "full answer text",
              "keywords": "keyword1, keyword2, keyword3",
              "answerType": "short",
              "marks": 2
            }
          ]
        }
      ]
    }
  ]
}

Rules:
1. correctOption is an integer from 1 to 5, matching which option (option1..option5) is correct.
2. option5 is optional -- use an empty string "" if there are only 4 options.
3. answerType must be one of: "one_word", "short", "long".
4. keywords is a single comma-separated string (it will be split into an array afterward) -- return an empty string if none are present, never invent keywords.
5. If a section is missing or empty, return an empty array for it -- never invent content.
6. Preserve every chapter and every topic found in the document, in the order they appear.
7. Each chapter number and each topic number must appear exactly once in the output -- merge PART 1 and PART 2 occurrences as instructed above, never duplicate.
8. glossary/padarthaalu word-meaning pairs belong only in the "glossary" array, never repeated inside "content".`
}

async function callGeminiForSubject(documentText, meta, apiKey) {
  const prompt = buildExtractionPrompt(documentText, meta)

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        // thinkingBudget: 0 is required -- gemini-2.5-flash reasons by default, and
        // its thinking tokens count against maxOutputTokens, which previously
        // starved the actual JSON output and caused truncated/invalid responses.
        generationConfig: { temperature: 0.1, maxOutputTokens: 65536, thinkingConfig: { thinkingBudget: 0 } },
      }),
    },
  )

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    throw new Error(`Gemini API error (${response.status}): ${errorBody.slice(0, 200) || 'request failed'}`)
  }

  const data = await response.json()
  const finishReason = data?.candidates?.[0]?.finishReason || ''
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim() || ''
  if (!text) {
    throw new Error(`Gemini returned an empty response${finishReason ? ` (finishReason: ${finishReason})` : ''}.`)
  }

  const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  const jsonText = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned

  let parsed
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    if (finishReason === 'MAX_TOKENS') {
      throw new Error('Gemini response was cut off (document is too large for one extraction pass). Try splitting it into a smaller document.')
    }
    throw new Error('Gemini response was not valid JSON.')
  }

  return Array.isArray(parsed?.chapters) ? parsed.chapters : []
}

// ---- Firestore writes not covered by publicationCmsRepository.js --------

function subjectMetaDocRef(pubId, subjectId) {
  return doc(firebaseDb, 'publications', pubId, 'subjects', subjectId)
}

async function saveSubjectMeta(pubId, subjectId, meta) {
  await setDoc(
    subjectMetaDocRef(pubId, subjectId),
    {
      contentLanguage: meta.contentLanguage || '',
      documentName: meta.documentName || '',
      documentUrl: meta.documentUrl || '',
      status: meta.status || 'Processed',
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

async function loadSubjectMetaMap(pubId) {
  const snapshot = await getDocs(collection(firebaseDb, 'publications', pubId, 'subjects'))
  const map = {}
  snapshot.docs.forEach((documentSnapshot) => {
    const data = documentSnapshot.data() || {}
    map[documentSnapshot.id] = {
      contentLanguage: data.contentLanguage || '',
      documentName: data.documentName || '',
      documentUrl: data.documentUrl || '',
      status: data.status || '',
    }
  })
  return map
}

async function markPublicationStatus(pubId, status) {
  await setDoc(doc(firebaseDb, 'publications', pubId), { status, updatedAt: serverTimestamp() }, { merge: true })
}

async function clearSubjectChapters(pubId, subjectId) {
  const snapshot = await getDocs(collection(firebaseDb, 'publications', pubId, 'subjects', subjectId, 'chapters'))
  for (const chapterDoc of snapshot.docs) {
    await deletePublicationChapter(pubId, subjectId, chapterDoc.id)
  }
}

// ---- Topic glossary (supplementary field -- upsertPublicationTopic does not carry it) --

function topicDocRef(pubId, subjectId, chapterId, topicId) {
  return doc(firebaseDb, 'publications', pubId, 'subjects', subjectId, 'chapters', chapterId, 'topics', topicId)
}

async function saveTopicGlossary(pubId, subjectId, chapterId, topicId, glossary) {
  await setDoc(
    topicDocRef(pubId, subjectId, chapterId, topicId),
    { glossary: Array.isArray(glossary) ? glossary : [], updatedAt: serverTimestamp() },
    { merge: true },
  )
}

async function upsertTopicWithGlossary(pubId, subjectId, chapterId, payload, topicId) {
  const id = await upsertPublicationTopic(pubId, subjectId, chapterId, payload, topicId)
  await saveTopicGlossary(pubId, subjectId, chapterId, id, payload.glossary)
  return id
}

async function attachTopicGlossaries(pubId, tree) {
  const refs = []
  tree.subjects.forEach((subject) => {
    subject.chapters.forEach((chapter) => {
      chapter.topics.forEach((topic) => {
        refs.push({ subjectId: subject.id, chapterId: chapter.id, topicId: topic.id })
      })
    })
  })

  const glossaries = await Promise.all(
    refs.map(({ subjectId, chapterId, topicId }) => (
      getDoc(topicDocRef(pubId, subjectId, chapterId, topicId)).then((snapshot) => snapshot.data()?.glossary || [])
    )),
  )

  let index = 0
  return {
    ...tree,
    subjects: tree.subjects.map((subject) => ({
      ...subject,
      chapters: subject.chapters.map((chapter) => ({
        ...chapter,
        topics: chapter.topics.map((topic) => ({ ...topic, glossary: glossaries[index++] })),
      })),
    })),
  }
}

// ---- CMS writes -----------------------------------------------------------

async function writeChaptersToCms(pubId, subjectId, chapters) {
  let chapterCount = 0
  let topicCount = 0
  let questionCount = 0

  for (const [chapterIndex, chapter] of chapters.entries()) {
    const chapterId = createCmsChapterId()
    await upsertPublicationChapter(pubId, subjectId, {
      title: chapter.chapterName || chapter.title || `Chapter ${chapterIndex + 1}`,
      order: Number(chapter.order) || chapterIndex + 1,
    }, chapterId)
    chapterCount += 1

    const topics = Array.isArray(chapter.topics) ? chapter.topics : []
    for (const [topicIndex, topic] of topics.entries()) {
      const topicId = createCmsTopicId()
      await upsertTopicWithGlossary(pubId, subjectId, chapterId, {
        title: topic.title || '',
        order: Number(topic.order) || topicIndex + 1,
        content: topic.content || '',
        images: [],
        glossary: Array.isArray(topic.glossary) ? topic.glossary.filter((entry) => entry?.word) : [],
      }, topicId)
      topicCount += 1

      for (const mcq of Array.isArray(topic.mcqs) ? topic.mcqs : []) {
        if (!mcq?.question) continue
        await upsertPublicationQuestion(pubId, subjectId, chapterId, topicId, 'mcqQuestions', {
          question: mcq.question,
          option1: mcq.option1 || '',
          option2: mcq.option2 || '',
          option3: mcq.option3 || '',
          option4: mcq.option4 || '',
          option5: mcq.option5 || '',
          correctOption: Number(mcq.correctOption) || 1,
          correctAnswer: mcq.correctAnswer || '',
          source: 'template_extracted',
        })
        questionCount += 1
      }

      for (const fib of Array.isArray(topic.fillInTheBlanks) ? topic.fillInTheBlanks : []) {
        if (!fib?.question) continue
        await upsertPublicationQuestion(pubId, subjectId, chapterId, topicId, 'fibQuestions', {
          question: fib.question,
          answer: fib.answer || '',
          hint: fib.hint || '',
          source: 'template_extracted',
        })
        questionCount += 1
      }

      for (const qa of Array.isArray(topic.qna) ? topic.qna : []) {
        if (!qa?.question) continue
        await upsertPublicationQuestion(pubId, subjectId, chapterId, topicId, 'qaQuestions', {
          question: qa.question,
          answer: qa.answer || '',
          modelAnswer: qa.answer || '',
          keywords: splitKeywords(qa.keywords),
          answerType: qa.answerType || 'short',
          marks: Number(qa.marks) || 0,
          source: 'template_extracted',
        })
        questionCount += 1
      }
    }
  }

  return { chapterCount, topicCount, questionCount }
}

async function processSubjectEntry({ pubId, entry, pubInfo, apiKey, onLog }) {
  onLog(`Reading document for ${entry.name}...`)
  const documentText = await readFileByType(entry.file)

  onLog(`Sending ${entry.name} to Gemini for content extraction...`)
  const chapters = await callGeminiForSubject(documentText, {
    subjectName: entry.name,
    grade: pubInfo.grade,
    language: entry.contentLanguage,
  }, apiKey)
  onLog('Gemini response received. Parsing...')

  onLog(`Saving ${entry.name} to Firestore...`)
  // entry.id (stable for the lifetime of this subject entry, including retries) is
  // reused as the subject id so a retry overwrites the same subject instead of
  // creating a second, partial copy alongside a failed first attempt.
  const subjectId = entry.id
  await upsertPublicationSubject(pubId, { name: entry.name, order: entry.order || 1 }, subjectId)
  await clearSubjectChapters(pubId, subjectId)

  let documentUrl = ''
  try {
    const uploaded = await uploadPublicationResource({
      file: entry.file,
      publicationId: pubId,
      subjectId,
      resourceId: makeLocalId('doc'),
    })
    documentUrl = uploaded.url
  } catch {
    // Source document download is a convenience feature only -- do not fail the subject for it.
  }

  const counts = await writeChaptersToCms(pubId, subjectId, chapters)

  await saveSubjectMeta(pubId, subjectId, {
    contentLanguage: entry.contentLanguage,
    documentName: entry.file.name,
    documentUrl,
    status: 'Processed',
  })

  onLog(`✅ ${entry.name} saved — ${counts.chapterCount} chapters, ${counts.topicCount} topics, ${counts.questionCount} questions`)
  return { subjectId, ...counts }
}

// ---- question draft helpers ------------------------------------------------

function emptyQuestionDraft(questionType) {
  if (questionType === 'mcqQuestions') {
    return { question: '', option1: '', option2: '', option3: '', option4: '', option5: '', correctOption: 1 }
  }
  if (questionType === 'fibQuestions') {
    return { question: '', answer: '', hint: '' }
  }
  return { question: '', answer: '', keywords: '', answerType: 'short', marks: 2 }
}

function draftFromQuestion(questionType, question) {
  if (questionType === 'mcqQuestions') {
    return {
      question: question.question,
      option1: question.option1 || '',
      option2: question.option2 || '',
      option3: question.option3 || '',
      option4: question.option4 || '',
      option5: question.option5 || '',
      correctOption: question.correctOption || 1,
      source: question.source,
    }
  }
  if (questionType === 'fibQuestions') {
    return { question: question.question, answer: question.answer || '', hint: question.hint || '', source: question.source }
  }
  return {
    question: question.question,
    answer: question.answer || question.modelAnswer || '',
    keywords: (question.keywords || []).join(', '),
    answerType: question.answerType || 'short',
    marks: question.marks || 0,
    source: question.source,
  }
}

function buildQuestionPayload(questionType, draft, source) {
  if (questionType === 'mcqQuestions') {
    const correctOption = Number(draft.correctOption) || 1
    return {
      question: draft.question,
      option1: draft.option1 || '',
      option2: draft.option2 || '',
      option3: draft.option3 || '',
      option4: draft.option4 || '',
      option5: draft.option5 || '',
      correctOption,
      correctAnswer: draft[`option${correctOption}`] || '',
      source: source || 'admin_manual',
    }
  }
  if (questionType === 'fibQuestions') {
    return { question: draft.question, answer: draft.answer || '', hint: draft.hint || '', source: source || 'admin_manual' }
  }
  return {
    question: draft.question,
    answer: draft.answer || '',
    modelAnswer: draft.answer || '',
    keywords: splitKeywords(draft.keywords),
    answerType: draft.answerType || 'short',
    marks: Number(draft.marks) || 0,
    source: source || 'admin_manual',
  }
}

// ---------------------------------------------------------------------------
// Small subcomponents
// ---------------------------------------------------------------------------

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

function SortableRow({ id, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 ${isDragging ? 'opacity-80' : ''}`}
    >
      <button
        type="button"
        aria-label="Drag to reorder"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/80 text-slate-400 hover:bg-slate-800"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </button>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function PublicationCard({ publication, stats, onView, onDelete }) {
  return (
    <article className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-slate-100">{publication.name || 'Untitled publication'}</h3>
          <p className="mt-1 truncate text-sm text-slate-400">{publication.publisher}</p>
        </div>
        <Badge label={publication.status} type={statusBadgeType(publication.status)} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {publication.syllabus && <Badge label={publication.syllabus} type="info" />}
        {publication.grade && <Badge label={`Grade ${publication.grade}`} type="neutral" />}
        {publication.language && <Badge label={publication.language} type="neutral" />}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-700 pt-4 text-sm">
        <div>
          <p className="text-slate-500">Subjects</p>
          <p className="font-bold text-slate-100">{stats ? stats.subjectCount : '—'}</p>
        </div>
        <div>
          <p className="text-slate-500">Questions</p>
          <p className="font-bold text-slate-100">{stats ? stats.questionCount : '—'}</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onView} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-500 text-sm font-semibold text-white hover:bg-blue-600">
          <Eye size={16} />View
        </button>
        <button type="button" onClick={onDelete} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  )
}

function ProcessingOverlay({ processing, onRetry, onViewPublication, onClose }) {
  const logRef = useRef(null)

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [processing.log])

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Publication</p>
        <p className="text-xl font-bold text-slate-100">{processing.pubName || processing.pubId}</p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-700">
        <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${processing.progress}%` }} />
      </div>
      <div ref={logRef} className="max-h-56 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-emerald-300">
        {processing.log.map((line, index) => (
          <p key={index} className="whitespace-pre-wrap">{line}</p>
        ))}
      </div>
      <div className="space-y-2">
        {processing.subjects.map((subject) => (
          <div key={subject.id} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/50 px-3 py-2 text-sm">
            <span className="text-slate-200">{subject.name}</span>
            <div className="flex items-center gap-2">
              <Badge
                label={subject.status}
                type={subject.status === 'done' ? 'success' : subject.status === 'failed' ? 'danger' : subject.status === 'processing' ? 'warning' : 'neutral'}
              />
              {subject.status === 'failed' && (
                <button type="button" onClick={() => onRetry(subject.id)} className="rounded-lg border border-amber-500/40 px-2 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/10">
                  Retry
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {processing.complete && (
        <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={onClose} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
            Close
          </button>
          {onViewPublication && (
            <button type="button" onClick={onViewPublication} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
              View Publication
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function QuestionCard({ questionType, question, onEdit, onDelete }) {
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-100" style={{ direction: 'auto', fontFamily: unicodeFont }}>{question.question}</p>
        <Badge label={question.source || 'admin_manual'} type={question.source === 'template_extracted' ? 'info' : question.source === 'admin_manual' ? 'neutral' : 'success'} />
      </div>

      {questionType === 'mcqQuestions' && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[1, 2, 3, 4, 5].map((optionNumber) => {
            const optionText = question[`option${optionNumber}`]
            if (!optionText) return null
            const isCorrect = Number(question.correctOption) === optionNumber
            return (
              <div
                key={optionNumber}
                className={`rounded-lg border px-3 py-2 text-sm ${isCorrect ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100' : 'border-slate-700 bg-slate-950/70 text-slate-300'}`}
                style={{ direction: 'auto', fontFamily: unicodeFont }}
              >
                {optionText}
              </div>
            )
          })}
        </div>
      )}

      {questionType === 'fibQuestions' && (
        <div className="mt-3 space-y-1 text-sm" style={{ direction: 'auto', fontFamily: unicodeFont }}>
          <p className="text-slate-400">Answer: <span className="text-slate-100">{question.answer}</span></p>
          {question.hint && <p className="text-slate-500">Hint: {question.hint}</p>}
        </div>
      )}

      {questionType === 'qaQuestions' && (
        <div className="mt-3 space-y-2 text-sm">
          <p className="text-slate-300" style={{ direction: 'auto', fontFamily: unicodeFont }}>{question.answer || question.modelAnswer}</p>
          {Array.isArray(question.keywords) && question.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {question.keywords.map((keyword, index) => (
                <span key={index} className="rounded-full bg-violet-500/10 px-2.5 py-1 text-xs font-semibold text-violet-300">{keyword}</span>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Badge label={question.answerType || 'short'} type="neutral" />
            <Badge label={`${question.marks || 0} marks`} type="neutral" />
          </div>
        </div>
      )}

      <div className="mt-3 flex justify-end gap-2 border-t border-slate-700 pt-3">
        <button type="button" onClick={onEdit} className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700">Edit</button>
        <button type="button" onClick={onDelete} className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10">Delete</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function Publications() {
  const { showToast } = useOutletContext()

  const [publications, setPublications] = useState([])
  const [publicationsLoading, setPublicationsLoading] = useState(true)
  const [pubStatsById, setPubStatsById] = useState({})
  const [cmsRefreshToken, setCmsRefreshToken] = useState(0)

  const [searchTerm, setSearchTerm] = useState('')
  const [boardFilter, setBoardFilter] = useState('All')
  const [gradeFilter, setGradeFilter] = useState('All')

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [addStep, setAddStep] = useState(1)
  const [pubInfoForm, setPubInfoForm] = useState(emptyPubInfoForm)
  const [subjectEntries, setSubjectEntries] = useState([])

  const [processing, setProcessing] = useState(null)

  const [selectedPublication, setSelectedPublication] = useState(null)
  const [activeTab, setActiveTab] = useState('CONTENT')
  const [cmsTree, setCmsTree] = useState({ subjects: [] })
  const [cmsTreeLoading, setCmsTreeLoading] = useState(false)
  const [subjectMetaMap, setSubjectMetaMap] = useState({})

  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [selectedChapterId, setSelectedChapterId] = useState('')
  const [selectedTopicId, setSelectedTopicId] = useState('')

  const [openSubjectMenuId, setOpenSubjectMenuId] = useState('')
  const [openChapterMenuId, setOpenChapterMenuId] = useState('')
  const [reorderingChaptersFor, setReorderingChaptersFor] = useState('')
  const [reorderingTopicsFor, setReorderingTopicsFor] = useState('')

  const [addChapterFor, setAddChapterFor] = useState('')
  const [addChapterTitle, setAddChapterTitle] = useState('')
  const [addTopicFor, setAddTopicFor] = useState(null)
  const [addTopicTitle, setAddTopicTitle] = useState('')

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletingTarget, setDeletingTarget] = useState(false)
  const [deletePublicationTarget, setDeletePublicationTarget] = useState(null)
  const [deletingPublication, setDeletingPublication] = useState(false)

  const [editingTopic, setEditingTopic] = useState(null)
  const [topicSaving, setTopicSaving] = useState(false)

  const [practiceSubTab, setPracticeSubTab] = useState('mcqQuestions')
  const [questionEditor, setQuestionEditor] = useState(null)

  const [addSubjectModalOpen, setAddSubjectModalOpen] = useState(false)
  const [addSubjectEntry, setAddSubjectEntry] = useState(makeEmptySubjectEntry)

  const dragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const refreshCms = () => setCmsRefreshToken((version) => version + 1)

  useEffect(() => {
    const unsubscribe = subscribeToPublications(
      (docs) => {
        setPublications(docs.map(normalizePublication))
        setPublicationsLoading(false)
      },
      () => setPublicationsLoading(false),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!publications.length) {
      setPubStatsById({})
      return undefined
    }
    Promise.all(
      publications.map((pub) => getPublicationCmsTree(pub.id).then((tree) => [pub.id, summarizeCmsTree(tree)])),
    ).then((entries) => {
      if (!cancelled) setPubStatsById(Object.fromEntries(entries))
    })
    return () => { cancelled = true }
  }, [publications, cmsRefreshToken])

  useEffect(() => {
    if (!selectedPublication?.id) {
      setCmsTree({ subjects: [] })
      setSubjectMetaMap({})
      return undefined
    }
    let cancelled = false
    setCmsTreeLoading(true)
    Promise.all([
      getPublicationCmsTree(selectedPublication.id).then((tree) => attachTopicGlossaries(selectedPublication.id, tree)),
      loadSubjectMetaMap(selectedPublication.id),
    ]).then(([tree, metaMap]) => {
      if (cancelled) return
      setCmsTree(tree)
      setSubjectMetaMap(metaMap)
      setCmsTreeLoading(false)
    }).catch(() => {
      if (!cancelled) setCmsTreeLoading(false)
    })
    return () => { cancelled = true }
  }, [selectedPublication?.id, cmsRefreshToken])

  const filteredPublications = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return publications.filter((pub) => {
      const matchesSearch = !term || pub.name.toLowerCase().includes(term)
      const matchesBoard = boardFilter === 'All' || pub.syllabus === boardFilter
      const matchesGrade = gradeFilter === 'All' || pub.grade === gradeFilter
      return matchesSearch && matchesBoard && matchesGrade
    })
  }, [publications, searchTerm, boardFilter, gradeFilter])

  const totalSubjects = useMemo(() => Object.values(pubStatsById).reduce((sum, stat) => sum + (stat?.subjectCount || 0), 0), [pubStatsById])
  const totalQuestions = useMemo(() => Object.values(pubStatsById).reduce((sum, stat) => sum + (stat?.questionCount || 0), 0), [pubStatsById])
  const gradesCovered = useMemo(() => new Set(publications.map((pub) => pub.grade).filter(Boolean)).size, [publications])

  const selectedSubject = useMemo(() => cmsTree.subjects.find((subject) => subject.id === selectedSubjectId) || null, [cmsTree, selectedSubjectId])
  const selectedChapter = useMemo(() => selectedSubject?.chapters.find((chapter) => chapter.id === selectedChapterId) || null, [selectedSubject, selectedChapterId])
  const selectedTopic = useMemo(() => selectedChapter?.topics.find((topic) => topic.id === selectedTopicId) || null, [selectedChapter, selectedTopicId])

  // ---- Add Publication wizard --------------------------------------------

  const openAddModal = () => {
    setPubInfoForm(emptyPubInfoForm())
    setSubjectEntries([makeEmptySubjectEntry()])
    setAddStep(1)
    setProcessing(null)
    setAddModalOpen(true)
  }

  const closeAddModal = () => {
    if (processing && !processing.complete) return
    setAddModalOpen(false)
    setProcessing(null)
  }

  const updatePubInfo = (key, value) => setPubInfoForm((current) => ({ ...current, [key]: value }))

  const canGoToStep2 = Boolean(pubInfoForm.name.trim() && pubInfoForm.publisher.trim() && pubInfoForm.syllabus && pubInfoForm.grade && pubInfoForm.language)

  const addSubjectRow = () => setSubjectEntries((current) => [...current, makeEmptySubjectEntry()])
  const removeSubjectRow = (id) => setSubjectEntries((current) => current.filter((entry) => entry.id !== id))
  const updateSubjectRow = (id, key, value) => setSubjectEntries((current) => current.map((entry) => (entry.id === id ? { ...entry, [key]: value } : entry)))

  const canProcess = subjectEntries.some((entry) => entry.name.trim() && entry.file)

  const appendProcessingLog = (message) => {
    setProcessing((current) => (current ? { ...current, log: [...current.log, message] } : current))
  }

  const setSubjectStatus = (id, status, error = '') => {
    setProcessing((current) => (current ? {
      ...current,
      subjects: current.subjects.map((subject) => (subject.id === id ? { ...subject, status, error } : subject)),
    } : current))
  }

  const runSubjectQueue = async (pubId, pubInfo, entries, apiKey) => {
    let completedCount = 0
    for (const entry of entries) {
      setSubjectStatus(entry.id, 'processing')
      try {
        await processSubjectEntry({ pubId, entry, pubInfo, apiKey, onLog: appendProcessingLog })
        setSubjectStatus(entry.id, 'done')
      } catch (error) {
        const message = error?.message || 'Unknown error'
        appendProcessingLog(`❌ ${entry.name} failed: ${message}`)
        setSubjectStatus(entry.id, 'failed', message)
      }
      completedCount += 1
      const progressValue = Math.round((completedCount / entries.length) * 100)
      setProcessing((current) => (current ? { ...current, progress: progressValue } : current))
    }

    appendProcessingLog('✅ All done. Publication saved successfully.')
    await markPublicationStatus(pubId, 'Processed').catch(() => {})
    setProcessing((current) => (current ? { ...current, complete: true } : current))
    refreshCms()
  }

  const startProcessing = async () => {
    const validEntries = subjectEntries.filter((entry) => entry.name.trim() && entry.file)
    if (!validEntries.length) {
      showToast('Add at least one subject with a document before processing.', 'warning')
      return
    }

    const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim()
    if (!apiKey) {
      showToast('Missing VITE_GEMINI_API_KEY. Add it to .env.local before processing.', 'error')
      return
    }

    const pubId = createPublicationId()
    const pubInfo = { ...pubInfoForm }

    setProcessing({
      pubId,
      pubName: pubInfo.name,
      pubInfo,
      entriesById: Object.fromEntries(validEntries.map((entry) => [entry.id, entry])),
      log: [`Creating publication "${pubInfo.name}"...`],
      progress: 0,
      subjects: validEntries.map((entry) => ({ id: entry.id, name: entry.name, status: 'pending', error: '' })),
      complete: false,
      isAddSubjectFlow: false,
    })

    try {
      await createPublicationDocument({
        name: pubInfo.name,
        publisher: pubInfo.publisher,
        syllabus: pubInfo.syllabus,
        grade: pubInfo.grade,
        language: pubInfo.language,
        status: 'Processing',
      }, pubId)
    } catch (error) {
      appendProcessingLog(`❌ Failed to create publication: ${firebaseErrorMessage(error)}`)
      return
    }

    await runSubjectQueue(pubId, pubInfo, validEntries, apiKey)
  }

  const retrySubject = async (subjectLocalId) => {
    if (!processing) return
    const entry = processing.entriesById[subjectLocalId]
    if (!entry) return
    const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim()
    setSubjectStatus(subjectLocalId, 'processing')
    try {
      await processSubjectEntry({ pubId: processing.pubId, entry, pubInfo: processing.pubInfo, apiKey, onLog: appendProcessingLog })
      setSubjectStatus(subjectLocalId, 'done')
      refreshCms()
    } catch (error) {
      const message = error?.message || 'Unknown error'
      appendProcessingLog(`❌ ${entry.name} failed: ${message}`)
      setSubjectStatus(subjectLocalId, 'failed', message)
    }
  }

  const viewProcessedPublication = () => {
    if (!processing) return
    const pub = publications.find((item) => item.id === processing.pubId) || {
      id: processing.pubId,
      name: processing.pubName,
      publisher: processing.pubInfo?.publisher || '',
      syllabus: processing.pubInfo?.syllabus || '',
      grade: processing.pubInfo?.grade || '',
      language: processing.pubInfo?.language || '',
      status: 'Processed',
    }
    setSelectedPublication(pub)
    setActiveTab('CONTENT')
    setAddModalOpen(false)
    setProcessing(null)
  }

  // ---- Delete publication -------------------------------------------------

  const confirmDeletePublication = async () => {
    if (!deletePublicationTarget || deletingPublication) return
    const pubId = deletePublicationTarget.id
    setDeletingPublication(true)
    try {
      const tree = await getPublicationCmsTree(pubId)
      for (const subject of tree.subjects) {
        await deletePublicationSubject(pubId, subject.id)
      }
      await deletePublicationDocument(pubId)
      showToast('Publication deleted', 'success')
      if (selectedPublication?.id === pubId) setSelectedPublication(null)
      refreshCms()
      setDeletePublicationTarget(null)
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setDeletingPublication(false)
    }
  }

  // ---- Add Subject to existing publication --------------------------------

  const openAddSubjectModal = () => {
    setAddSubjectEntry(makeEmptySubjectEntry())
    setProcessing(null)
    setAddSubjectModalOpen(true)
  }

  const closeAddSubjectModal = () => {
    if (processing && !processing.complete) return
    setAddSubjectModalOpen(false)
    setProcessing(null)
  }

  const startAddSubjectProcessing = async () => {
    if (!addSubjectEntry.name.trim() || !addSubjectEntry.file || !selectedPublication) {
      showToast('Add a subject name and document before processing.', 'warning')
      return
    }
    const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim()
    if (!apiKey) {
      showToast('Missing VITE_GEMINI_API_KEY. Add it to .env.local before processing.', 'error')
      return
    }

    const entry = addSubjectEntry
    const pubInfo = { grade: selectedPublication.grade }

    setProcessing({
      pubId: selectedPublication.id,
      pubName: selectedPublication.name,
      pubInfo,
      entriesById: { [entry.id]: entry },
      log: [],
      progress: 0,
      subjects: [{ id: entry.id, name: entry.name, status: 'pending', error: '' }],
      complete: false,
      isAddSubjectFlow: true,
    })

    await runSubjectQueue(selectedPublication.id, pubInfo, [entry], apiKey)
  }

  // ---- Content tab: chapters / topics --------------------------------------

  const handleAddChapterSubmit = async () => {
    if (!addChapterFor || !addChapterTitle.trim() || !selectedPublication) return
    try {
      const chapterId = createCmsChapterId()
      const subject = cmsTree.subjects.find((item) => item.id === addChapterFor)
      const nextOrder = (subject?.chapters.length || 0) + 1
      await upsertPublicationChapter(selectedPublication.id, addChapterFor, { title: addChapterTitle.trim(), order: nextOrder }, chapterId)
      showToast('Chapter added', 'success')
      setAddChapterFor('')
      setAddChapterTitle('')
      refreshCms()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
  }

  const handleAddTopicSubmit = async () => {
    if (!addTopicFor || !addTopicTitle.trim() || !selectedPublication) return
    try {
      const { subjectId, chapterId } = addTopicFor
      const topicId = createCmsTopicId()
      const chapter = cmsTree.subjects.find((item) => item.id === subjectId)?.chapters.find((item) => item.id === chapterId)
      const nextOrder = (chapter?.topics.length || 0) + 1
      await upsertTopicWithGlossary(selectedPublication.id, subjectId, chapterId, { title: addTopicTitle.trim(), order: nextOrder, content: '', images: [], glossary: [] }, topicId)
      showToast('Topic added', 'success')
      setAddTopicFor(null)
      setAddTopicTitle('')
      refreshCms()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || !selectedPublication || deletingTarget) return
    const pubId = selectedPublication.id
    setDeletingTarget(true)
    try {
      if (deleteTarget.type === 'subject') {
        await deletePublicationSubject(pubId, deleteTarget.subjectId)
        if (selectedSubjectId === deleteTarget.subjectId) setSelectedSubjectId('')
      } else if (deleteTarget.type === 'chapter') {
        await deletePublicationChapter(pubId, deleteTarget.subjectId, deleteTarget.chapterId)
        if (selectedChapterId === deleteTarget.chapterId) setSelectedChapterId('')
      } else if (deleteTarget.type === 'topic') {
        await deletePublicationTopic(pubId, deleteTarget.subjectId, deleteTarget.chapterId, deleteTarget.topicId)
        if (selectedTopicId === deleteTarget.topicId) setSelectedTopicId('')
      } else if (deleteTarget.type === 'question') {
        await deletePublicationQuestion(pubId, deleteTarget.subjectId, deleteTarget.chapterId, deleteTarget.topicId, deleteTarget.questionType, deleteTarget.questionId)
      }
      showToast('Deleted', 'success')
      refreshCms()
      setDeleteTarget(null)
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setDeletingTarget(false)
    }
  }

  const handleChapterDragEnd = async (subject, { active, over }) => {
    if (!over || active.id === over.id || !selectedPublication) return
    const oldIndex = subject.chapters.findIndex((chapter) => chapter.id === active.id)
    const newIndex = subject.chapters.findIndex((chapter) => chapter.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const nextChapters = moveItem(subject.chapters, oldIndex, newIndex)
    setCmsTree((current) => ({
      ...current,
      subjects: current.subjects.map((item) => (item.id === subject.id ? { ...item, chapters: nextChapters } : item)),
    }))
    try {
      await reorderPublicationChapters(selectedPublication.id, subject.id, nextChapters.map((chapter) => chapter.id))
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
    refreshCms()
  }

  const handleTopicDragEnd = async (subject, chapter, { active, over }) => {
    if (!over || active.id === over.id || !selectedPublication) return
    const oldIndex = chapter.topics.findIndex((topic) => topic.id === active.id)
    const newIndex = chapter.topics.findIndex((topic) => topic.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const nextTopics = moveItem(chapter.topics, oldIndex, newIndex)
    setCmsTree((current) => ({
      ...current,
      subjects: current.subjects.map((item) => (item.id !== subject.id ? item : {
        ...item,
        chapters: item.chapters.map((entry) => (entry.id === chapter.id ? { ...entry, topics: nextTopics } : entry)),
      })),
    }))
    try {
      await reorderPublicationTopics(selectedPublication.id, subject.id, chapter.id, nextTopics.map((topic) => topic.id))
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
    refreshCms()
  }

  const openEditTopic = (subjectId, chapterId, topic) => {
    setEditingTopic({
      subjectId,
      chapterId,
      topicId: topic.id,
      title: topic.title || '',
      content: topic.content || '',
      images: topic.images || [],
      glossary: topic.glossary || [],
      order: topic.order,
    })
  }

  const closeEditTopic = () => { if (!topicSaving) setEditingTopic(null) }

  const addGlossaryEntry = () => setEditingTopic((current) => (current ? { ...current, glossary: [...(current.glossary || []), { word: '', meaning: '' }] } : current))
  const updateGlossaryEntry = (index, key, value) => setEditingTopic((current) => (current ? {
    ...current,
    glossary: current.glossary.map((entry, entryIndex) => (entryIndex === index ? { ...entry, [key]: value } : entry)),
  } : current))
  const removeGlossaryEntry = (index) => setEditingTopic((current) => (current ? {
    ...current,
    glossary: current.glossary.filter((_, entryIndex) => entryIndex !== index),
  } : current))

  const saveEditTopic = async () => {
    if (!editingTopic || !selectedPublication) return
    setTopicSaving(true)
    try {
      await upsertTopicWithGlossary(selectedPublication.id, editingTopic.subjectId, editingTopic.chapterId, {
        title: editingTopic.title,
        order: editingTopic.order,
        content: editingTopic.content,
        images: editingTopic.images,
        glossary: (editingTopic.glossary || []).filter((entry) => entry.word?.trim()),
      }, editingTopic.topicId)
      showToast('Topic saved', 'success')
      setEditingTopic(null)
      refreshCms()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    } finally {
      setTopicSaving(false)
    }
  }

  const deleteTopicFromEditor = () => {
    if (!editingTopic) return
    setDeleteTarget({
      type: 'topic',
      subjectId: editingTopic.subjectId,
      chapterId: editingTopic.chapterId,
      topicId: editingTopic.topicId,
      label: editingTopic.title || 'this topic',
    })
    setEditingTopic(null)
  }

  const handleTopicImageUpload = async (fileList) => {
    if (!editingTopic || !selectedPublication) return
    const files = Array.from(fileList || [])
    if (!files.length) return
    try {
      const compressed = await Promise.all(files.map((file) => compressImageFile(file)))
      const nextImages = await uploadPublicationTopicImages(selectedPublication.id, editingTopic.subjectId, editingTopic.chapterId, editingTopic.topicId, compressed)
      setEditingTopic((current) => (current ? { ...current, images: nextImages } : current))
      showToast('Image added', 'success')
      refreshCms()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
  }

  const handleTopicImageRemove = async (imageIndex) => {
    if (!editingTopic || !selectedPublication) return
    try {
      const nextImages = await removePublicationTopicImage(selectedPublication.id, editingTopic.subjectId, editingTopic.chapterId, editingTopic.topicId, imageIndex)
      setEditingTopic((current) => (current ? { ...current, images: nextImages } : current))
      showToast('Image removed', 'success')
      refreshCms()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
  }

  // ---- Practice tab: questions --------------------------------------------

  const openAddQuestion = (questionType, subjectId, chapterId, topicId) => {
    setQuestionEditor({
      mode: 'add',
      questionType,
      subjectId,
      chapterId,
      topicId,
      questionId: null,
      draft: emptyQuestionDraft(questionType),
    })
  }

  const openEditQuestion = (questionType, subjectId, chapterId, topicId, question) => {
    setQuestionEditor({
      mode: 'edit',
      questionType,
      subjectId,
      chapterId,
      topicId,
      questionId: question.id,
      draft: draftFromQuestion(questionType, question),
    })
  }

  const closeQuestionEditor = () => setQuestionEditor(null)

  const updateQuestionDraft = (key, value) => setQuestionEditor((current) => (current ? { ...current, draft: { ...current.draft, [key]: value } } : current))

  const saveQuestionEditor = async () => {
    if (!questionEditor || !selectedPublication) return
    const { questionType, subjectId, chapterId, topicId, questionId, draft, mode } = questionEditor
    if (!draft.question?.trim()) {
      showToast('Question text is required.', 'warning')
      return
    }
    try {
      const payload = buildQuestionPayload(questionType, draft, mode === 'edit' ? draft.source : 'admin_manual')
      await upsertPublicationQuestion(selectedPublication.id, subjectId, chapterId, topicId, questionType, payload, questionId || undefined)
      showToast(mode === 'edit' ? 'Question updated' : 'Question added', 'success')
      setQuestionEditor(null)
      refreshCms()
    } catch (error) {
      showToast(firebaseErrorMessage(error), 'error')
    }
  }

  // ---- Shared sidebar tree --------------------------------------------------

  const renderSidebarTree = () => (
    <div className="space-y-3">
      {cmsTree.subjects.map((subject) => (
        <div key={subject.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedSubjectId((current) => (current === subject.id ? '' : subject.id))}
              className="flex-1 truncate text-left font-bold text-slate-100"
            >
              {subject.name}
            </button>
            <button
              type="button"
              onClick={() => setOpenSubjectMenuId((current) => (current === subject.id ? '' : subject.id))}
              className="rounded-lg border border-slate-600 p-1.5 text-slate-300 hover:bg-slate-700"
              aria-label="Subject options"
            >
              <Edit size={14} />
            </button>
          </div>

          {openSubjectMenuId === subject.id && (
            <div className="mt-2 space-y-1 rounded-xl border border-slate-700 bg-slate-950 p-2 text-sm">
              <button type="button" className="block w-full rounded-lg px-2 py-1.5 text-left text-slate-200 hover:bg-slate-800" onClick={() => { setAddChapterFor(subject.id); setAddChapterTitle(''); setOpenSubjectMenuId('') }}>Add Chapter</button>
              <button type="button" className="block w-full rounded-lg px-2 py-1.5 text-left text-red-300 hover:bg-red-500/10" onClick={() => { setDeleteTarget({ type: 'subject', subjectId: subject.id, label: subject.name }); setOpenSubjectMenuId('') }}>Delete Subject</button>
              <button type="button" className="block w-full rounded-lg px-2 py-1.5 text-left text-slate-200 hover:bg-slate-800" onClick={() => { setReorderingChaptersFor(subject.id); setSelectedSubjectId(subject.id); setOpenSubjectMenuId('') }}>Reorder Chapters</button>
              <button type="button" className="block w-full rounded-lg px-2 py-1.5 text-left text-slate-400 hover:bg-slate-800" onClick={() => setOpenSubjectMenuId('')}>Cancel</button>
            </div>
          )}

          {selectedSubjectId === subject.id && (
            <div className="mt-3 space-y-2 border-t border-slate-700 pt-3">
              {reorderingChaptersFor === subject.id ? (
                <>
                  <DndContext sensors={dragSensors} collisionDetection={closestCenter} onDragEnd={(event) => handleChapterDragEnd(subject, event)}>
                    <SortableContext items={subject.chapters.map((chapter) => chapter.id)} strategy={verticalListSortingStrategy}>
                      <div className="space-y-2">
                        {subject.chapters.map((chapter) => (
                          <SortableRow key={chapter.id} id={chapter.id}>
                            <div className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200">{chapter.title}</div>
                          </SortableRow>
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                  <button type="button" onClick={() => setReorderingChaptersFor('')} className="w-full rounded-lg border border-blue-500/40 px-2 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/10">Done Reordering</button>
                </>
              ) : (
                subject.chapters.map((chapter) => (
                  <div key={chapter.id} className="rounded-xl border border-slate-700 bg-slate-800 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedChapterId((current) => (current === chapter.id ? '' : chapter.id))}
                        className="flex-1 truncate text-left text-sm font-semibold text-slate-100"
                      >
                        {chapter.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenChapterMenuId((current) => (current === chapter.id ? '' : chapter.id))}
                        className="rounded-lg border border-slate-600 p-1 text-slate-300 hover:bg-slate-700"
                        aria-label="Chapter options"
                      >
                        <Edit size={12} />
                      </button>
                    </div>

                    {openChapterMenuId === chapter.id && (
                      <div className="mt-2 space-y-1 rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs">
                        <button type="button" className="block w-full rounded-lg px-2 py-1 text-left text-slate-200 hover:bg-slate-800" onClick={() => { setAddTopicFor({ subjectId: subject.id, chapterId: chapter.id }); setAddTopicTitle(''); setOpenChapterMenuId('') }}>Add Topic</button>
                        <button type="button" className="block w-full rounded-lg px-2 py-1 text-left text-red-300 hover:bg-red-500/10" onClick={() => { setDeleteTarget({ type: 'chapter', subjectId: subject.id, chapterId: chapter.id, label: chapter.title }); setOpenChapterMenuId('') }}>Delete Chapter</button>
                        <button type="button" className="block w-full rounded-lg px-2 py-1 text-left text-slate-200 hover:bg-slate-800" onClick={() => { setReorderingTopicsFor(chapter.id); setSelectedChapterId(chapter.id); setOpenChapterMenuId('') }}>Reorder Topics</button>
                        <button type="button" className="block w-full rounded-lg px-2 py-1 text-left text-slate-400 hover:bg-slate-800" onClick={() => setOpenChapterMenuId('')}>Cancel</button>
                      </div>
                    )}

                    {selectedChapterId === chapter.id && (
                      <div className="mt-2 space-y-1 border-t border-slate-700 pt-2">
                        {reorderingTopicsFor === chapter.id ? (
                          <>
                            <DndContext sensors={dragSensors} collisionDetection={closestCenter} onDragEnd={(event) => handleTopicDragEnd(subject, chapter, event)}>
                              <SortableContext items={chapter.topics.map((topic) => topic.id)} strategy={verticalListSortingStrategy}>
                                <div className="space-y-1">
                                  {chapter.topics.map((topic) => (
                                    <SortableRow key={topic.id} id={topic.id}>
                                      <div className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-300">{topic.title || 'Untitled topic'}</div>
                                    </SortableRow>
                                  ))}
                                </div>
                              </SortableContext>
                            </DndContext>
                            <button type="button" onClick={() => setReorderingTopicsFor('')} className="w-full rounded-lg border border-blue-500/40 px-2 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-500/10">Done Reordering</button>
                          </>
                        ) : (
                          chapter.topics.map((topic) => (
                            <button
                              key={topic.id}
                              type="button"
                              onClick={() => setSelectedTopicId(topic.id)}
                              className={`block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs ${selectedTopicId === topic.id ? 'bg-blue-500/20 text-blue-200' : 'text-slate-300 hover:bg-slate-900'}`}
                            >
                              {topic.title || 'Untitled topic'}
                            </button>
                          ))
                        )}
                        {!chapter.topics.length && <p className="px-2 py-1.5 text-xs text-slate-500">No topics yet.</p>}
                      </div>
                    )}
                  </div>
                ))
              )}
              {!subject.chapters.length && <p className="text-xs text-slate-500">No chapters yet.</p>}
            </div>
          )}
        </div>
      ))}
      {!cmsTree.subjects.length && <EmptyState icon={Layers} title="No subjects yet" subtitle="Use Add Subject to upload the first document." />}
    </div>
  )

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Publications"
        subtitle="Manage textbooks and curriculum content"
        action={{ label: '+ Add Publication', icon: Plus, onClick: openAddModal }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Publications" value={publications.length} icon={BookMarked} color="blue" />
        <StatCard title="Total Subjects" value={totalSubjects} icon={Layers} color="violet" />
        <StatCard title="Grades Covered" value={gradesCovered} icon={Tag} color="emerald" />
        <StatCard title="Total Questions" value={totalQuestions} icon={FileText} color="amber" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search publications..." />
        <select className={`${inputClass(true)} lg:w-56`} value={boardFilter} onChange={(event) => setBoardFilter(event.target.value)}>
          <option value="All">All Boards</option>
          {BOARD_OPTIONS.map((board) => <option key={board}>{board}</option>)}
        </select>
        <select className={`${inputClass(true)} lg:w-40`} value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)}>
          <option value="All">All Grades</option>
          {GRADE_OPTIONS.map((grade) => <option key={grade}>{grade}</option>)}
        </select>
      </div>

      {publicationsLoading ? (
        <div className="flex justify-center py-20"><RefreshCw className="animate-spin text-slate-500" size={28} /></div>
      ) : filteredPublications.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPublications.map((pub) => (
            <PublicationCard
              key={pub.id}
              publication={pub}
              stats={pubStatsById[pub.id]}
              onView={() => { setSelectedPublication(pub); setActiveTab('CONTENT') }}
              onDelete={() => setDeletePublicationTarget(pub)}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={BookMarked} title="No publications found" subtitle="Try changing the search, board, or grade filter." />
      )}

      {/* -------------------- Add Publication modal -------------------- */}
      <Modal isOpen={addModalOpen} onClose={closeAddModal} title={processing ? 'Processing Publication' : 'Add Publication'} size="lg">
        {processing ? (
          <ProcessingOverlay processing={processing} onRetry={retrySubject} onViewPublication={viewProcessedPublication} onClose={closeAddModal} />
        ) : addStep === 1 ? (
          <div className="space-y-4">
            <Field label="Publication Name">
              <input className={inputClass(true)} value={pubInfoForm.name} onChange={(event) => updatePubInfo('name', event.target.value)} placeholder="Our Wondrous World" />
            </Field>
            <Field label="Publisher Name">
              <input className={inputClass(true)} value={pubInfoForm.publisher} onChange={(event) => updatePubInfo('publisher', event.target.value)} placeholder="NCERT" />
            </Field>
            <Field label="Board / Syllabus Type">
              <select className={inputClass(true)} value={pubInfoForm.syllabus} onChange={(event) => updatePubInfo('syllabus', event.target.value)}>
                <option value="">Select board</option>
                {BOARD_OPTIONS.map((board) => <option key={board}>{board}</option>)}
              </select>
            </Field>
            <Field label="Grade">
              <select className={inputClass(true)} value={pubInfoForm.grade} onChange={(event) => updatePubInfo('grade', event.target.value)}>
                <option value="">Select grade</option>
                {GRADE_OPTIONS.map((grade) => <option key={grade}>{grade}</option>)}
              </select>
            </Field>
            <Field label="Primary Language">
              <select className={inputClass(true)} value={pubInfoForm.language} onChange={(event) => updatePubInfo('language', event.target.value)}>
                <option value="">Select language</option>
                {LANGUAGE_OPTIONS.map((language) => <option key={language}>{language}</option>)}
              </select>
            </Field>
            <div className="flex justify-end pt-2">
              <button type="button" disabled={!canGoToStep2} onClick={() => setAddStep(2)} className="h-11 rounded-xl bg-blue-500 px-6 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">Next</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {subjectEntries.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Subject Name">
                      <input className={inputClass(true)} value={entry.name} onChange={(event) => updateSubjectRow(entry.id, 'name', event.target.value)} placeholder="Mathematics" />
                    </Field>
                    <Field label="Content Language">
                      <select className={inputClass(true)} value={entry.contentLanguage} onChange={(event) => updateSubjectRow(entry.id, 'contentLanguage', event.target.value)}>
                        <option value="">Select language</option>
                        {LANGUAGE_OPTIONS.map((language) => <option key={language}>{language}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-300 hover:bg-blue-500/10">
                      <Upload size={16} />
                      {entry.file ? entry.file.name : 'Upload Document'}
                      <input type="file" accept=".txt,.docx,.pdf,.zip" className="hidden" onChange={(event) => updateSubjectRow(entry.id, 'file', event.target.files?.[0] || null)} />
                    </label>
                    {subjectEntries.length > 1 && (
                      <button type="button" onClick={() => removeSubjectRow(entry.id)} className="flex h-10 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
                        <X size={14} />Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={addSubjectRow} className="w-full rounded-xl border border-dashed border-slate-600 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800">+ Add Another Subject</button>
            <div className="flex justify-between border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setAddStep(1)} className="h-11 rounded-xl border border-slate-600 px-6 text-sm font-semibold text-slate-300 hover:bg-slate-700">Back</button>
              <button type="button" disabled={!canProcess} onClick={startProcessing} className="h-11 rounded-xl bg-blue-500 px-6 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">Process Publication</button>
            </div>
          </div>
        )}
      </Modal>

      {/* -------------------- Delete Publication confirm -------------------- */}
      <Modal isOpen={Boolean(deletePublicationTarget)} onClose={() => { if (!deletingPublication) setDeletePublicationTarget(null) }} title="Delete Publication" size="sm">
        {deletePublicationTarget && (
          <>
            <p className="text-sm leading-6 text-slate-300">Are you sure you want to delete "{deletePublicationTarget.name}"? This removes all its subjects, chapters, topics, and questions. This cannot be undone.</p>
            {deletingPublication && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                <RefreshCw size={14} className="animate-spin" />
                Deleting — this can take a while for publications with a lot of content, please wait...
              </div>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeletePublicationTarget(null)} disabled={deletingPublication} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={confirmDeletePublication} disabled={deletingPublication} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60">
                {deletingPublication && <RefreshCw size={14} className="animate-spin" />}
                {deletingPublication ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* -------------------- Publication Detail modal -------------------- */}
      <Modal isOpen={Boolean(selectedPublication)} onClose={() => setSelectedPublication(null)} title={selectedPublication?.name || 'Publication'} size="xl">
        {selectedPublication && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <div>
                <p className="text-lg font-bold text-slate-100">{selectedPublication.name}</p>
                <p className="mt-1 text-sm text-slate-400">{selectedPublication.publisher} · Grade {selectedPublication.grade} · {selectedPublication.syllabus} · {selectedPublication.language}</p>
              </div>
              <button type="button" onClick={openAddSubjectModal} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">
                <Plus size={16} />Add Subject
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { key: 'EXTRACTED', label: '📄 EXTRACTED' },
                { key: 'CONTENT', label: '📚 CONTENT' },
                { key: 'PRACTICE', label: '🎯 PRACTICE' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`h-10 rounded-xl px-4 text-sm font-semibold ${activeTab === tab.key ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {cmsTreeLoading ? (
              <div className="flex justify-center py-16"><RefreshCw className="animate-spin text-slate-500" size={28} /></div>
            ) : (
              <>
                {activeTab === 'EXTRACTED' && (
                  <div className="space-y-3">
                    {cmsTree.subjects.map((subject) => {
                      const meta = subjectMetaMap[subject.id] || {}
                      return (
                        <div key={subject.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-100">{subject.name}</p>
                              {meta.contentLanguage && <Badge label={meta.contentLanguage} type="info" />}
                            </div>
                            <Badge label={meta.status || 'Unknown'} type={meta.status === 'Processed' ? 'success' : 'warning'} />
                          </div>
                          <p className="mt-2 truncate text-sm text-slate-400">{meta.documentName || 'No document on file'}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <Badge label={`${subject.chapters.length} chapters`} type="neutral" />
                            {meta.documentUrl && (
                              <a href={meta.documentUrl} target="_blank" rel="noreferrer" download className="flex h-9 items-center gap-2 rounded-xl border border-emerald-500/40 px-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/10">
                                <Upload size={14} className="rotate-180" />Download
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {!cmsTree.subjects.length && <EmptyState icon={FileText} title="No subjects yet" subtitle="Use Add Subject to upload the first document." />}
                  </div>
                )}

                {activeTab === 'CONTENT' && (
                  <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
                    <aside>{renderSidebarTree()}</aside>
                    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-5">
                      {selectedTopic ? (
                        <>
                          <div className="flex items-start justify-between gap-3">
                            {selectedTopic.title && <h3 className="text-xl font-bold text-slate-100">{selectedTopic.title}</h3>}
                            <button
                              type="button"
                              onClick={() => openEditTopic(selectedSubjectId, selectedChapterId, selectedTopic)}
                              className="ml-auto flex h-9 items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-300 hover:bg-blue-500/10"
                            >
                              <Edit size={14} />Edit
                            </button>
                          </div>
                          <div className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-200" style={{ direction: 'auto', fontFamily: unicodeFont }}>
                            {selectedTopic.content || 'No content yet.'}
                          </div>
                          {Array.isArray(selectedTopic.glossary) && selectedTopic.glossary.length > 0 && (
                            <div className="mt-5 rounded-xl border border-slate-700 bg-slate-950/50 p-4">
                              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Glossary</p>
                              <div className="space-y-2">
                                {selectedTopic.glossary.map((entry, index) => (
                                  <div
                                    key={index}
                                    className="flex flex-col gap-0.5 border-b border-slate-800 pb-2 last:border-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-3"
                                    style={{ direction: 'auto', fontFamily: unicodeFont }}
                                  >
                                    <span className="font-semibold text-slate-100">{entry.word}</span>
                                    <span className="text-sm text-slate-400">{entry.meaning}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {Array.isArray(selectedTopic.images) && selectedTopic.images.length > 0 && (
                            <div className="mt-5 grid grid-cols-3 gap-3">
                              {selectedTopic.images.map((image, index) => (
                                <img key={index} src={image.url} alt={image.caption || ''} className="h-24 w-full rounded-lg object-cover" />
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <EmptyState icon={BookOpen} title="Select a topic" subtitle="Choose a subject, chapter, and topic from the sidebar." />
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'PRACTICE' && (
                  <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
                    <aside>{renderSidebarTree()}</aside>
                    <div className="space-y-4">
                      {selectedTopic ? (
                        <>
                          <div className="flex flex-wrap gap-2">
                            {QUESTION_TABS.map((tab) => (
                              <button
                                key={tab.key}
                                type="button"
                                onClick={() => setPracticeSubTab(tab.key)}
                                className={`h-9 rounded-xl px-3 text-sm font-semibold ${practiceSubTab === tab.key ? 'bg-violet-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                              >
                                {tab.label}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => openAddQuestion(practiceSubTab, selectedSubjectId, selectedChapterId, selectedTopicId)}
                              className="ml-auto flex h-9 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600"
                            >
                              <Plus size={14} />Add Question
                            </button>
                          </div>

                          <div className="space-y-3">
                            {(selectedTopic[practiceSubTab] || []).map((question) => (
                              <QuestionCard
                                key={question.id}
                                questionType={practiceSubTab}
                                question={question}
                                onEdit={() => openEditQuestion(practiceSubTab, selectedSubjectId, selectedChapterId, selectedTopicId, question)}
                                onDelete={() => setDeleteTarget({ type: 'question', subjectId: selectedSubjectId, chapterId: selectedChapterId, topicId: selectedTopicId, questionType: practiceSubTab, questionId: question.id, label: question.question })}
                              />
                            ))}
                            {!(selectedTopic[practiceSubTab] || []).length && <EmptyState icon={FileText} title="No questions yet" subtitle="Use Add Question to create the first one." />}
                          </div>
                        </>
                      ) : (
                        <EmptyState icon={FileText} title="Select a topic" subtitle="Choose a subject, chapter, and topic from the sidebar." />
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Modal>

      {/* -------------------- Add Subject modal -------------------- */}
      <Modal isOpen={addSubjectModalOpen} onClose={closeAddSubjectModal} title={processing ? 'Processing Subject' : 'Add Subject'} size="md">
        {processing ? (
          <ProcessingOverlay processing={processing} onRetry={retrySubject} onViewPublication={null} onClose={closeAddSubjectModal} />
        ) : (
          <div className="space-y-4">
            <Field label="Subject Name">
              <input className={inputClass(true)} value={addSubjectEntry.name} onChange={(event) => setAddSubjectEntry((current) => ({ ...current, name: event.target.value }))} placeholder="Mathematics" />
            </Field>
            <Field label="Content Language">
              <select className={inputClass(true)} value={addSubjectEntry.contentLanguage} onChange={(event) => setAddSubjectEntry((current) => ({ ...current, contentLanguage: event.target.value }))}>
                <option value="">Select language</option>
                {LANGUAGE_OPTIONS.map((language) => <option key={language}>{language}</option>)}
              </select>
            </Field>
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-300 hover:bg-blue-500/10">
              <Upload size={16} />
              {addSubjectEntry.file ? addSubjectEntry.file.name : 'Upload Document'}
              <input type="file" accept=".txt,.docx,.pdf,.zip" className="hidden" onChange={(event) => setAddSubjectEntry((current) => ({ ...current, file: event.target.files?.[0] || null }))} />
            </label>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={closeAddSubjectModal} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={startAddSubjectProcessing} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Process</button>
            </div>
          </div>
        )}
      </Modal>

      {/* -------------------- Add Chapter modal -------------------- */}
      <Modal isOpen={Boolean(addChapterFor)} onClose={() => setAddChapterFor('')} title="Add Chapter" size="sm">
        <Field label="Chapter Title">
          <input className={inputClass(true)} value={addChapterTitle} onChange={(event) => setAddChapterTitle(event.target.value)} />
        </Field>
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" onClick={() => setAddChapterFor('')} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" disabled={!addChapterTitle.trim()} onClick={handleAddChapterSubmit} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">Save</button>
        </div>
      </Modal>

      {/* -------------------- Add Topic modal -------------------- */}
      <Modal isOpen={Boolean(addTopicFor)} onClose={() => setAddTopicFor(null)} title="Add Topic" size="sm">
        <Field label="Topic Title">
          <input className={inputClass(true)} value={addTopicTitle} onChange={(event) => setAddTopicTitle(event.target.value)} />
        </Field>
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" onClick={() => setAddTopicFor(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" disabled={!addTopicTitle.trim()} onClick={handleAddTopicSubmit} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">Save</button>
        </div>
      </Modal>

      {/* -------------------- Generic delete confirm -------------------- */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => { if (!deletingTarget) setDeleteTarget(null) }} title={`Delete ${deleteTarget?.type || ''}`} size="sm">
        {deleteTarget && (
          <>
            <p className="text-sm leading-6 text-slate-300">Are you sure you want to delete "{deleteTarget.label}"? This cannot be undone.</p>
            {deletingTarget && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                <RefreshCw size={14} className="animate-spin" />
                Deleting, please wait...
              </div>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deletingTarget} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={confirmDelete} disabled={deletingTarget} className="flex h-10 items-center gap-2 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60">
                {deletingTarget && <RefreshCw size={14} className="animate-spin" />}
                {deletingTarget ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* -------------------- Edit Topic modal -------------------- */}
      <Modal isOpen={Boolean(editingTopic)} onClose={closeEditTopic} title="Edit Topic" size="lg">
        {editingTopic && (
          <div className="space-y-4">
            <Field label="Topic Title (optional)">
              <input className={inputClass(true)} value={editingTopic.title} onChange={(event) => setEditingTopic((current) => ({ ...current, title: event.target.value }))} />
            </Field>
            <Field label="Content">
              <textarea
                className="min-h-64 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                style={{ direction: 'auto', fontFamily: unicodeFont, whiteSpace: 'pre-wrap' }}
                value={editingTopic.content}
                onChange={(event) => setEditingTopic((current) => ({ ...current, content: event.target.value }))}
              />
            </Field>
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-400">Images</p>
              <div className="flex flex-wrap gap-3">
                {(editingTopic.images || []).map((image, index) => (
                  <div key={index} className="relative">
                    <img src={image.url} alt={image.caption || ''} className="h-20 w-20 rounded-lg object-cover" />
                    <button type="button" onClick={() => handleTopicImageRemove(index)} className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white" aria-label="Remove image">
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-600 text-slate-400 hover:bg-slate-800">
                  <Upload size={16} />
                  <span className="text-[10px]">Upload</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(event) => handleTopicImageUpload(event.target.files)} />
                </label>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-400">Glossary (word meanings)</p>
              <div className="space-y-2">
                {(editingTopic.glossary || []).map((entry, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      className={inputClass(true)}
                      placeholder="Word"
                      style={{ direction: 'auto', fontFamily: unicodeFont }}
                      value={entry.word}
                      onChange={(event) => updateGlossaryEntry(index, 'word', event.target.value)}
                    />
                    <input
                      className={inputClass(true)}
                      placeholder="Meaning"
                      style={{ direction: 'auto', fontFamily: unicodeFont }}
                      value={entry.meaning}
                      onChange={(event) => updateGlossaryEntry(index, 'meaning', event.target.value)}
                    />
                    <button type="button" onClick={() => removeGlossaryEntry(index)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/40 text-red-300 hover:bg-red-500/10" aria-label="Remove glossary entry">
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <button type="button" onClick={addGlossaryEntry} className="w-full rounded-xl border border-dashed border-slate-600 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800">+ Add Word</button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={deleteTopicFromEditor} disabled={topicSaving} className="h-10 rounded-xl border border-red-500/40 px-4 text-sm font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-50">Delete Topic</button>
              <div className="flex gap-3">
                <button type="button" onClick={closeEditTopic} disabled={topicSaving} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50">Cancel</button>
                <button type="button" onClick={saveEditTopic} disabled={topicSaving} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">{topicSaving ? 'Saving...' : 'Save'}</button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* -------------------- Question editor modal -------------------- */}
      <Modal isOpen={Boolean(questionEditor)} onClose={closeQuestionEditor} title={questionEditor ? `${questionEditor.mode === 'edit' ? 'Edit' : 'Add'} Question` : ''} size="md">
        {questionEditor && (
          <div className="space-y-4">
            <Field label="Question">
              <textarea
                className="min-h-20 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                style={{ direction: 'auto', fontFamily: unicodeFont }}
                value={questionEditor.draft.question}
                onChange={(event) => updateQuestionDraft('question', event.target.value)}
              />
            </Field>

            {questionEditor.questionType === 'mcqQuestions' && (
              <>
                {[1, 2, 3, 4, 5].map((optionNumber) => (
                  <Field key={optionNumber} label={`Option ${optionNumber}${optionNumber === 5 ? ' (optional)' : ''}`}>
                    <input className={inputClass(true)} value={questionEditor.draft[`option${optionNumber}`] || ''} onChange={(event) => updateQuestionDraft(`option${optionNumber}`, event.target.value)} />
                  </Field>
                ))}
                <Field label="Correct Option">
                  <select className={inputClass(true)} value={questionEditor.draft.correctOption} onChange={(event) => updateQuestionDraft('correctOption', Number(event.target.value))}>
                    {[1, 2, 3, 4, 5].map((optionNumber) => <option key={optionNumber} value={optionNumber}>Option {optionNumber}</option>)}
                  </select>
                </Field>
              </>
            )}

            {questionEditor.questionType === 'fibQuestions' && (
              <>
                <Field label="Answer">
                  <input className={inputClass(true)} value={questionEditor.draft.answer} onChange={(event) => updateQuestionDraft('answer', event.target.value)} />
                </Field>
                <Field label="Hint">
                  <input className={inputClass(true)} value={questionEditor.draft.hint} onChange={(event) => updateQuestionDraft('hint', event.target.value)} />
                </Field>
              </>
            )}

            {questionEditor.questionType === 'qaQuestions' && (
              <>
                <Field label="Model Answer">
                  <textarea
                    className="min-h-24 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    style={{ direction: 'auto', fontFamily: unicodeFont }}
                    value={questionEditor.draft.answer}
                    onChange={(event) => updateQuestionDraft('answer', event.target.value)}
                  />
                </Field>
                <Field label="Keywords (comma-separated)">
                  <input className={inputClass(true)} value={questionEditor.draft.keywords} onChange={(event) => updateQuestionDraft('keywords', event.target.value)} />
                </Field>
                <Field label="Answer Type">
                  <select className={inputClass(true)} value={questionEditor.draft.answerType} onChange={(event) => updateQuestionDraft('answerType', event.target.value)}>
                    <option value="one_word">One Word</option>
                    <option value="short">Short</option>
                    <option value="long">Long</option>
                  </select>
                </Field>
                <Field label="Marks">
                  <input type="number" className={inputClass(true)} value={questionEditor.draft.marks} onChange={(event) => updateQuestionDraft('marks', event.target.value)} />
                </Field>
              </>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={closeQuestionEditor} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={saveQuestionEditor} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
