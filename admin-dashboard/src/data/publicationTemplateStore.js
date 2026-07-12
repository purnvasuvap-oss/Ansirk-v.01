import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage'
import { firebaseDb, firebaseStorage } from '../lib/firebase'
import { publicationDocumentRef } from './publicationsRepository'

const TEMPLATE_CHAPTERS_COLLECTION = 'chapters'
const TEMPLATE_TOPICS_COLLECTION = 'topics'
const TEMPLATE_MCQ_COLLECTION = 'mcqQuestions'
const TEMPLATE_FIB_COLLECTION = 'fibQuestions'
const TEMPLATE_QA_COLLECTION = 'qaQuestions'

function templateChaptersCollectionRef(publicationId) {
  return collection(firebaseDb, 'publications', publicationId, TEMPLATE_CHAPTERS_COLLECTION)
}

function templateChapterTopicsCollectionRef(publicationId, chapterId) {
  return collection(firebaseDb, 'publications', publicationId, TEMPLATE_CHAPTERS_COLLECTION, chapterId, TEMPLATE_TOPICS_COLLECTION)
}

function templateQuestionCollectionRef(publicationId, chapterId, divisionId, questionType) {
  return collection(firebaseDb, 'publications', publicationId, TEMPLATE_CHAPTERS_COLLECTION, chapterId, TEMPLATE_TOPICS_COLLECTION, divisionId, questionType)
}

function templateChapterDocRef(publicationId, chapterId) {
  return doc(firebaseDb, 'publications', publicationId, TEMPLATE_CHAPTERS_COLLECTION, chapterId)
}

function templateDivisionDocRef(publicationId, chapterId, divisionId) {
  return doc(firebaseDb, 'publications', publicationId, TEMPLATE_CHAPTERS_COLLECTION, chapterId, TEMPLATE_TOPICS_COLLECTION, divisionId)
}

function templateSafeText(value = '') {
  return String(value || '').trim()
}

function templateSafeArray(value = []) {
  return Array.isArray(value) ? value : []
}

function templateNormalizeKeywordList(value = []) {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => String(item || '').split(/[,;|]/g))
      .map((item) => templateSafeText(item))
      .filter(Boolean)
  }

  return String(value || '')
    .split(/[,;|]/g)
    .map((item) => templateSafeText(item))
    .filter(Boolean)
}

function templateNormalizeQuestionSource(source = 'textbook_extracted') {
  return templateSafeText(source) || 'textbook_extracted'
}

function templateParseNumericSort(value = '') {
  const numeric = Number.parseFloat(String(value || '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(numeric) ? numeric : Number.MAX_SAFE_INTEGER
}

function templateNormalizeQuestion(question = {}, source = 'textbook_extracted') {
  const options = Array.isArray(question.options)
    ? question.options.map((item) => templateSafeText(item)).filter(Boolean)
    : [
        templateSafeText(question.option1),
        templateSafeText(question.option2),
        templateSafeText(question.option3),
        templateSafeText(question.option4),
        templateSafeText(question.option5),
      ].filter(Boolean)

  const correctAnswer = templateSafeText(question.correctAnswer || question.answer || (options[Number(question.correctOption)] || ''))
  const matchIndex = options.findIndex((option) => option.toLowerCase() === correctAnswer.toLowerCase())
  const rawCorrectOption = Number(question.correctOption)
  const correctOption = Number.isFinite(matchIndex) && matchIndex >= 0
    ? matchIndex
    : Number.isFinite(rawCorrectOption)
      ? (rawCorrectOption >= 1 && rawCorrectOption <= options.length ? rawCorrectOption - 1 : rawCorrectOption)
      : 0

  return {
    question: templateSafeText(question.question),
    options,
    option1: options[0] || '',
    option2: options[1] || '',
    option3: options[2] || '',
    option4: options[3] || '',
    option5: options[4] || '',
    answer: correctAnswer,
    correctAnswer,
    correctOption,
    explanation: templateSafeText(question.explanation || ''),
    hint: templateSafeText(question.hint || ''),
    keywords: templateNormalizeKeywordList(question.keywords || []),
    marks: Number(question.marks || 0) || 0,
    expectedLength: templateSafeText(question.expectedLength || ''),
    source: templateNormalizeQuestionSource(question.source || source),
  }
}

function templateNormalizeSolvedExample(example = {}) {
  return {
    problemStatement: templateSafeText(example.problemStatement || example.problem || example.question),
    formula: templateSafeText(example.formula || ''),
    steps: Array.isArray(example.steps)
      ? example.steps.map((step) => templateSafeText(step)).filter(Boolean)
      : templateSafeText(example.steps || example.solution || example.working)
        ? [templateSafeText(example.steps || example.solution || example.working)]
        : [],
    finalAnswer: templateSafeText(example.finalAnswer || example.answer || ''),
    source: templateNormalizeQuestionSource(example.source || 'ai_generated'),
  }
}

function templateNormalizeDivision(division = {}, chapter = {}, index = 0) {
  const divisionNumber = templateSafeText(division.divisionNumber || division.topicNumber || `${chapter.chapterNumber || index + 1}.${index + 1}`)
  const divisionName = templateSafeText(division.divisionName || division.topicName || division.title || `Division ${index + 1}`)
  const divisionType = templateSafeText(division.divisionType || 'topic') || 'topic'
  const contentType = templateSafeText(division.contentType || 'concept') || 'concept'
  const language = templateSafeText(division.language || chapter.language || '')
  const subjectName = templateSafeText(division.subjectName || chapter.subjectName || chapter.subject || '')

  const mcqs = templateSafeArray(division.mcqs).map((item) => templateNormalizeQuestion(item, 'textbook_extracted')).filter((item) => item.question)
  const fillInTheBlanks = templateSafeArray(division.fillInTheBlanks).map((item) => ({
    question: templateSafeText(item.question),
    answer: templateSafeText(item.answer),
    hint: templateSafeText(item.hint || (templateSafeText(item.answer) ? `${templateSafeText(item.answer).slice(0, 3)}...` : '')),
    source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
  })).filter((item) => item.question)
  const qna = templateSafeArray(division.qna).map((item) => ({
    question: templateSafeText(item.question),
    answer: templateSafeText(item.answer || item.modelAnswer),
    modelAnswer: templateSafeText(item.modelAnswer || item.answer),
    keywords: templateNormalizeKeywordList(item.keywords || []),
    source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
    marks: Number(item.marks || 0) || 0,
  })).filter((item) => item.question)
  const solvedExamples = templateSafeArray(division.solvedExamples).map(templateNormalizeSolvedExample).filter((item) => item.problemStatement || item.finalAnswer)
  const images = templateSafeArray(division.images).map((image) => ({
    url: templateSafeText(image.url),
    storagePath: templateSafeText(image.storagePath),
    name: templateSafeText(image.name || image.caption),
    caption: templateSafeText(image.caption || image.name),
    uploadedAt: templateSafeText(image.uploadedAt || ''),
  })).filter((item) => item.url || item.storagePath)

  return {
    id: templateSafeText(division.id || division.divisionId || `${divisionType}-${divisionNumber}`),
    divisionType,
    divisionNumber,
    divisionName,
    contentType,
    language,
    subjectName,
    summary: templateSafeText(division.summary || ''),
    originalContent: templateSafeText(division.originalContent || ''),
    poemText: templateSafeText(division.poemText || ''),
    poemMeaning: templateSafeText(division.poemMeaning || ''),
    stanzaBreakdown: templateSafeArray(division.stanzaBreakdown).map((item) => ({
      text: templateSafeText(item.text || item.line || ''),
      meaning: templateSafeText(item.meaning || ''),
    })).filter((item) => item.text || item.meaning),
    padarthaalu: templateSafeArray(division.padarthaalu).map((item) => ({
      word: templateSafeText(item.word || item.term || ''),
      meaning: templateSafeText(item.meaning || ''),
    })).filter((item) => item.word || item.meaning),
    glossary: templateSafeArray(division.glossary).map((item) => ({
      term: templateSafeText(item.term || item.word || ''),
      meaning: templateSafeText(item.meaning || ''),
    })).filter((item) => item.term || item.meaning),
    keywords: templateSafeArray(division.keywords).map((item) => templateSafeText(item)).filter(Boolean),
    solvedExamples,
    images,
    mcqs,
    fillInTheBlanks,
    qna,
    questions: {
      mcq: mcqs,
      fib: fillInTheBlanks,
      qa: qna,
    },
    notes: templateSafeArray(division.notes).map((item) => templateSafeText(item)).filter(Boolean),
  }
}

function templateNormalizeChapter(chapter = {}, index = 0, publicationInfo = {}) {
  const chapterNumber = templateSafeText(chapter.chapterNumber || `${index + 1}`)
  const chapterName = templateSafeText(chapter.chapterName || chapter.title || `Chapter ${index + 1}`)
  const chapterTypeTag = templateSafeText(chapter.chapterTypeTag || chapter.chapterType || 'Lesson') || 'Lesson'
  const subjectName = templateSafeText(chapter.subjectName || publicationInfo.subject || chapter.subject || '')
  const subjectId = templateSafeText(
    chapter.subjectId
    || publicationInfo.subjectId
    || subjectName.replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase(),
  )
  const divisions = templateSafeArray(chapter.divisions).map((division, divisionIndex) => templateNormalizeDivision(division, {
    chapterNumber,
    language: chapter.language || publicationInfo.language || '',
    subjectName,
    subject: publicationInfo.subject || '',
  }, divisionIndex))

  return {
    id: templateSafeText(chapter.id || `chapter-${chapterNumber.replace(/[^A-Za-z0-9_-]/g, '-')}`),
    chapterNumber,
    chapterName,
    chapterTypeTag,
    language: templateSafeText(chapter.language || publicationInfo.language || ''),
    subjectId,
    subjectName,
    divisions,
  }
}

function emptyTemplateContent(publicationId) {
  return {
    publicationId,
    publicationInfo: {},
    chapters: [],
    updatedAt: '',
  }
}

function safeChapterDocId(chapterNumber = '', index = 0) {
  const slug = templateSafeText(chapterNumber || `${index + 1}`).replace(/[^A-Za-z0-9_-]+/g, '_')
  return `chapter_${slug || index + 1}`
}

function safeDivisionDocId(divisionType = 'topic', divisionNumber = '', index = 0) {
  const slug = templateSafeText(divisionNumber || `${index + 1}`).replace(/[^A-Za-z0-9_-]+/g, '_')
  const prefix = templateSafeText(divisionType || 'topic')
  return `${prefix}_${slug || index + 1}`
}

export function extractTextFromDocx(file) {
  return file.arrayBuffer().then((arrayBuffer) => import('mammoth/mammoth.browser').then((mammoth) => mammoth.extractRawText({ arrayBuffer }))).then((result) => result.value || '')
}

export async function extractTextFromTxt(file) {
  return file.text()
}

export function buildTemplateParsingPrompt({ documentText }) {
  return `
You are a document parser for ANSIRK school learning platform.
The document below is ALREADY organized in a fixed template format.
Your job is ONLY to parse it into structured JSON — do NOT generate
new content, do NOT summarize, do NOT create additional questions.
Just extract exactly what is written in the document.
Important: the document may repeat PART 1 and PART 2 blocks for each chapter.
Parse every chapter section in the file, not just the first one.

TEMPLATE MARKERS TO RECOGNIZE:
===PUBLICATION INFO=== — contains CLASS, SUBJECT, PUBLICATION, MEDIUM, LANGUAGE
===PART 1: LESSON CONTENT=== — contains chapters and topics with content
===PART 2: PRACTICE QUESTIONS=== — contains MCQ, FIB, Q&A per topic
---CHAPTER X--- or ---CHAPTER X (Poem)--- or ---CHAPTER X (Prose)--- — marks start of a chapter
---TOPIC X.Y--- or ---PARA X.Y--- or ---POINT DIVISION X.Y--- — marks start of a content division
CHAPTER NAME: — chapter title (may be in a regional language, label stays English)
TOPIC NAME: / PARA NAME: / POINT DIVISION NAME: — division title
LANGUAGE: — declares the language of this chapter's content
CONTENT TYPE: — one of concept/poem/prose/math/activity
POEM TEXT: — exact poem content (poem type only)
POEM MEANING: — poem explanation (poem type only)
SOLVED EXAMPLE: — worked example (math type only)
MCQ QUESTIONS: — section start for MCQs
FILL IN THE BLANKS: — section start for FIBs
QUESTION AND ANSWERS: — section start for Q&A
ANSWER: — the correct answer for any question type
KEYWORDS: — optional comma-separated keywords for Q&A
QUESTION FORMAT:
- MCQ: Q1. question text, then A) B) C) D), then ANSWER: B) exact answer text
- FIB: Q1. sentence with ___ blank, then ANSWER: exact answer
- Q&A: Q1. question text, then ANSWER: model answer, then KEYWORDS: comma-separated terms

PARSING RULES:
1. Extract CLASS, SUBJECT, PUBLICATION, MEDIUM, LANGUAGE from the info block
2. Recognize chapter type tags in parenthesis: (Poem), (Prose). If no
   parenthesis tag is present, default chapterTypeTag to "Lesson"
3. For each chapter, extract CHAPTER NAME and LANGUAGE exactly as written
4. Division markers depend on chapter type — recognize all three:
   "---TOPIC X.Y---" (Lesson chapters), "---PARA X.Y---" (Prose chapters),
   "---POINT DIVISION X.Y---" (Poem chapters). Store which type was used
   as "divisionType": "topic" | "para" | "point_division"
5. For each division, extract its name and CONTENT TYPE exactly as written
6. For concept/prose/activity divisions: extract the paragraph text as
   "summary" — copy it EXACTLY as already written, do not rewrite it
7. For poem divisions: extract POEM TEXT exactly preserving every line
   break, extract POEM MEANING exactly as written
8. For math divisions: extract the explanation text as "summary", and
   extract the SOLVED EXAMPLE section into structured step-by-step fields
9. For each MCQ: extract question, all 4 options (A,B,C,D), and the
   answer letter + answer text from the ANSWER line
10. For each FIB: extract the question with its blank, and the answer
11. For each Q&A: extract question, answer, and keywords if present
    (keywords are optional — if missing, return an empty array, do not invent them)
    Split keywords into individual array items by comma, semicolon, or pipe.
12. Match questions in PART 2 to their correct division based on which
   chapter/division marker they appear under
13. Do NOT generate any new content. Do NOT add questions beyond what
   is written. Do NOT summarize further. Just parse exactly what exists.
14. If a section is missing or empty, return an empty array or empty
   string for it — never invent content to fill a gap
15. Always extract the LANGUAGE tag for each chapter. Content must be
   preserved EXACTLY in that declared language — never translate,
   never transliterate, never summarize across languages
16. Extract MEDIUM from the publication info block if present (e.g.
   "Telugu Medium", "English Medium"). Store it as metadata only —
   the per-chapter LANGUAGE tag is what governs content handling
17. Structural field labels (CHAPTER NAME, TOPIC NAME, PARA NAME, POINT
   DIVISION NAME, LANGUAGE, CONTENT TYPE) are always written in English.
   Only their VALUES may be in a regional language — do not get confused
   if the text after a colon is in Telugu/Hindi/Kannada/etc. while the
   label itself reads in English

Document to parse:
${documentText}

Return ONLY valid JSON in this exact structure. No explanation text,
no markdown code fences, just the raw JSON object.

{
  "publicationInfo": {
    "class": "7",
    "subject": "Telugu",
    "publication": "Telugu Academy",
    "medium": "Telugu Medium",
    "language": "Telugu"
  },
  "chapters": [
    {
      "chapterNumber": "2",
      "chapterName": "అమ్మ ఒడి",
      "chapterTypeTag": "Poem",
      "language": "Telugu",
      "divisions": [
        {
          "divisionType": "point_division",
          "divisionNumber": "2.1",
          "divisionName": "అమ్మ ప్రేమ గురించి",
          "contentType": "poem",
          "language": "Telugu",
          "summary": "",
          "poemText": "exact poem text preserved with line breaks",
          "poemMeaning": "meaning written in the same language",
          "solvedExamples": [],
          "mcqs": [
            {
              "question": "question text",
              "option1": "option A text",
              "option2": "option B text",
              "option3": "option C text",
              "option4": "option D text",
              "correctOption": 2,
              "correctAnswer": "exact correct answer text"
            }
          ],
          "fillInTheBlanks": [
            { "question": "sentence with ___ blank", "answer": "exact answer" }
          ],
          "qna": [
            {
              "question": "question text",
              "answer": "exact answer text",
              "keywords": ["keyword1", "keyword2"]
            }
          ]
        }
      ]
    }
  ]
}
`.trim()
}

function parseTemplateGeminiJson(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()

  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  const jsonText = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned
  return JSON.parse(jsonText)
}

function extractTemplateDivisionBlocks(documentText = '') {
  const blocks = []
  const blockRegex = /---(TOPIC|PARA|POINT DIVISION)\s+([^\n-]+?)---([\s\S]*?)(?=---(?:TOPIC|PARA|POINT DIVISION)\s+[^\n-]+?---|---CHAPTER\s+\d+(?:\s*\([^)]*\))?---|===PART 2|===END OF DOCUMENT===|$)/gi

  let match = blockRegex.exec(documentText)
  while (match) {
    blocks.push({
      divisionType: templateSafeText(String(match[1] || '').toLowerCase().replace(/\s+/g, '_')) || 'topic',
      divisionNumber: templateSafeText(match[2]),
      body: match[3] || '',
    })
    match = blockRegex.exec(documentText)
  }

  return blocks
}

function extractTemplatePracticeBlocks(documentText = '') {
  const part2Match = String(documentText || '').match(/===PART 2: PRACTICE QUESTIONS===([\s\S]*?)(?===END OF DOCUMENT===|$)/i)
  const sectionText = part2Match?.[1] || ''
  if (!sectionText.trim()) return []

  const blocks = []
  const blockRegex = /---TOPIC\s+([^\n-]+?)---([\s\S]*?)(?=---TOPIC\s+[^\n-]+?---|---CHAPTER\s+\d+(?:\s*\([^)]*\))?---|===END OF DOCUMENT===|$)/gi

  let match = blockRegex.exec(sectionText)
  while (match) {
    blocks.push({
      divisionNumber: templateSafeText(match[1]),
      body: match[2] || '',
    })
    match = blockRegex.exec(sectionText)
  }

  return blocks
}

function extractTemplateChapterSections(documentText = '') {
  const text = String(documentText || '').replace(/\r/g, '\n')
  const endRegex = /===END OF CHAPTER\s+(\d+)===/gi
  const endMatches = [...text.matchAll(endRegex)]

  if (endMatches.length) {
    const sections = []
    let previousEndIndex = 0

    for (const endMatch of endMatches) {
      const chapterNumber = templateSafeText(endMatch[1])
      const chunk = text.slice(previousEndIndex, endMatch.index || text.length)
      const chapterMarkerRegex = new RegExp(`---CHAPTER\\s+${chapterNumber}(?:\\s*\\([^)]*\\))?---`, 'i')
      const chapterMarkerMatch = chunk.match(chapterMarkerRegex)

      if (chapterMarkerMatch) {
        const chapterStartIndex = chunk.indexOf(chapterMarkerMatch[0]) + chapterMarkerMatch[0].length
        sections.push({
          chapterNumber,
          body: chunk.slice(chapterStartIndex),
        })
      }

      previousEndIndex = (endMatch.index || 0) + endMatch[0].length
    }

    if (sections.length) return sections
  }

  const chapterRegex = /---CHAPTER\s+(\d+)(?:\s*\([^)]*\))?---/gi
  const matches = [...text.matchAll(chapterRegex)]
  if (!matches.length) return []

  return matches.map((match, index) => {
    const start = (match.index || 0) + match[0].length
    const end = index + 1 < matches.length ? (matches[index + 1].index || text.length) : text.length
    return {
      chapterNumber: templateSafeText(match[1]),
      body: text.slice(start, end),
    }
  })
}

function splitTemplateQuestionBlocks(sectionText = '') {
  const normalized = String(sectionText || '').replace(/\r/g, '\n')
  return normalized.match(/Q\d+\.[\s\S]*?(?=\nQ\d+\.|\n(?:MCQ QUESTIONS:|FILL IN THE BLANKS:|QUESTION AND ANSWERS:)|$)/gi) || []
}

function parseTemplateMcqBlock(block = '') {
  const lines = String(block || '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (!lines.length) return null

  const questionParts = []
  const options = []
  let answerText = ''
  let correctOption = 0
  let answerSeen = false

  for (const line of lines) {
    const questionMatch = line.match(/^Q\d+\.\s*(.*)$/i)
    if (questionMatch) {
      questionParts.push(questionMatch[1] || '')
      continue
    }

    const optionMatch = line.match(/^([A-D])[\)\.]\s*(.*)$/i)
    if (optionMatch) {
      options.push(optionMatch[2] || '')
      continue
    }

    const answerMatch = line.match(/^ANSWER:\s*([A-D])(?:[\)\.\:]?\s*(.*))?$/i)
    if (answerMatch) {
      answerSeen = true
      const optionLetter = answerMatch[1].toUpperCase()
      correctOption = optionLetter.charCodeAt(0) - 65
      answerText = answerMatch[2] || options[correctOption] || ''
      continue
    }

    if (!answerSeen && !options.length) {
      questionParts.push(line)
    }
  }

  const question = questionParts.join(' ').replace(/\s+/g, ' ').trim()
  if (!question) return null

  const resolvedOptions = options.slice(0, 4)
  while (resolvedOptions.length < 4) resolvedOptions.push('')

  if (!answerText) {
    answerText = resolvedOptions[correctOption] || ''
  }

  return {
    question,
    option1: resolvedOptions[0] || '',
    option2: resolvedOptions[1] || '',
    option3: resolvedOptions[2] || '',
    option4: resolvedOptions[3] || '',
    correctOption,
    correctAnswer: answerText,
    answer: answerText,
  }
}

function parseTemplateFibBlock(block = '') {
  const lines = String(block || '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (!lines.length) return null

  const questionParts = []
  let answer = ''

  for (const line of lines) {
    const questionMatch = line.match(/^Q\d+\.\s*(.*)$/i)
    if (questionMatch) {
      questionParts.push(questionMatch[1] || '')
      continue
    }

    const answerMatch = line.match(/^ANSWER:\s*(.*)$/i)
    if (answerMatch) {
      answer = answerMatch[1] || ''
      continue
    }

    if (!answer) {
      questionParts.push(line)
    }
  }

  const question = questionParts.join(' ').replace(/\s+/g, ' ').trim()
  if (!question) return null

  return {
    question,
    answer,
    hint: answer ? `${answer.slice(0, 3)}...` : '',
  }
}

function parseTemplateQaBlock(block = '') {
  const lines = String(block || '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (!lines.length) return null

  const questionParts = []
  const answerParts = []
  const keywords = []
  let answerSeen = false
  let keywordsSeen = false

  for (const line of lines) {
    const questionMatch = line.match(/^Q\d+\.\s*(.*)$/i)
    if (questionMatch) {
      questionParts.push(questionMatch[1] || '')
      continue
    }

    const answerMatch = line.match(/^ANSWER:\s*(.*)$/i)
    if (answerMatch) {
      answerSeen = true
      if (answerMatch[1]) answerParts.push(answerMatch[1])
      continue
    }

    const keywordMatch = line.match(/^KEYWORDS:\s*(.*)$/i)
    if (keywordMatch) {
      keywordsSeen = true
      keywords.push(...templateNormalizeKeywordList(keywordMatch[1] || ''))
      continue
    }

    if (keywordsSeen) {
      keywords.push(...templateNormalizeKeywordList(line))
    } else if (answerSeen) {
      answerParts.push(line)
    } else {
      questionParts.push(line)
    }
  }

  const question = questionParts.join(' ').replace(/\s+/g, ' ').trim()
  const answer = answerParts.join(' ').replace(/\s+/g, ' ').trim()
  if (!question) return null

  return {
    question,
    answer,
    modelAnswer: answer,
    keywords,
  }
}

function parseTemplatePracticeBuckets(sectionText = '') {
  const normalized = String(sectionText || '')
  const mcqSection = normalized.match(/MCQ QUESTIONS:\s*([\s\S]*?)(?=FILL IN THE BLANKS:|QUESTION AND ANSWERS:|$)/i)?.[1] || ''
  const fibSection = normalized.match(/FILL IN THE BLANKS:\s*([\s\S]*?)(?=QUESTION AND ANSWERS:|$)/i)?.[1] || ''
  const qaSection = normalized.match(/QUESTION AND ANSWERS:\s*([\s\S]*?)$/i)?.[1] || ''

  return {
    mcqs: splitTemplateQuestionBlocks(mcqSection)
      .map(parseTemplateMcqBlock)
      .filter(Boolean)
      .map((item) => ({ ...item, source: 'textbook_extracted' })),
    fillInTheBlanks: splitTemplateQuestionBlocks(fibSection)
      .map(parseTemplateFibBlock)
      .filter(Boolean)
      .map((item) => ({ ...item, source: 'textbook_extracted' })),
    qna: splitTemplateQuestionBlocks(qaSection)
      .map(parseTemplateQaBlock)
      .filter(Boolean)
      .map((item) => ({ ...item, source: 'textbook_extracted' })),
  }
}

export function parseTemplateDocumentLocally(documentText = '') {
  const infoMatch = String(documentText || '').match(/===PUBLICATION INFO===([\s\S]*?)===PART 1/i)
  const publicationInfo = parsePublicationInfoBlock(infoMatch?.[1] || '')
  const chapterSections = extractTemplateChapterSections(documentText)
  if (!chapterSections.length) return { publicationInfo, chapters: [] }

  const chapters = chapterSections.map((chapterSection, index) => {
    const chapterBody = String(chapterSection.body || '')
    const chapterNumber = templateSafeText(chapterSection.chapterNumber || `${index + 1}`)
    const chapterParts = chapterBody.split(/===PART 2: PRACTICE QUESTIONS===/i)
    const chapterContentText = chapterParts[0] || chapterBody
    const chapterPracticeText = chapterParts.slice(1).join('===PART 2: PRACTICE QUESTIONS===') || ''

    const chapterName = extractTemplateFieldValue(chapterContentText, 'CHAPTER NAME')
      || extractTemplateFieldValue(chapterBody, 'CHAPTER NAME')
      || `Chapter ${chapterNumber}`
    const language = extractTemplateFieldValue(chapterContentText, 'LANGUAGE')
      || extractTemplateFieldValue(chapterBody, 'LANGUAGE')
      || publicationInfo.language
      || ''
    const chapterTypeTagRaw = extractTemplateFieldValue(chapterContentText, 'CHAPTER TYPE TAG')
      || extractTemplateFieldValue(chapterBody, 'CHAPTER TYPE TAG')
    const chapterTypeTag = templateSafeText(
      chapterTypeTagRaw.replace(/[()]/g, '') || (chapterBody.match(/\((Poem|Prose|Lesson|Activity|Exercise|Math)\)/i)?.[1] || 'Lesson'),
    ) || 'Lesson'

    const contentDivisionBlocks = extractTemplateDivisionBlocks(chapterContentText)
    const practiceDivisionBlocks = extractTemplateDivisionBlocks(chapterPracticeText)
    const practiceDivisionMap = new Map(
      practiceDivisionBlocks.map((block, blockIndex) => [
        templateSafeText(block.divisionNumber || `${chapterNumber}.${blockIndex + 1}`).toLowerCase(),
        block,
      ]),
    )

    const divisions = contentDivisionBlocks.map((divisionBlock, divisionIndex) => {
      const divisionNumber = templateSafeText(divisionBlock.divisionNumber || `${chapterNumber}.${divisionIndex + 1}`)
      const divisionBody = String(divisionBlock.body || '')
      const practiceBlock = practiceDivisionMap.get(divisionNumber.toLowerCase()) || practiceDivisionBlocks[divisionIndex] || null
      const practiceBuckets = parseTemplatePracticeBuckets(practiceBlock?.body || '')

      const divisionName = extractTemplateFieldValue(divisionBody, 'TOPIC NAME')
        || extractTemplateFieldValue(divisionBody, 'PARA NAME')
        || extractTemplateFieldValue(divisionBody, 'POINT DIVISION NAME')
        || `Topic ${divisionIndex + 1}`
      const contentType = extractTemplateFieldValue(divisionBody, 'CONTENT TYPE') || 'concept'
      const topicLanguage = extractTemplateFieldValue(divisionBody, 'LANGUAGE') || language
      const poemText = extractTemplateFieldValue(divisionBody, 'POEM TEXT')
      const poemMeaning = extractTemplateFieldValue(divisionBody, 'POEM MEANING')
      const solvedExampleText = divisionBody.match(/SOLVED EXAMPLE:\s*([\s\S]*?)(?=(?:\n---TOPIC|\n---PARA|\n---POINT DIVISION|\n===PART 2|===END OF CHAPTER|===END OF DOCUMENT===|$))/i)?.[1] || ''
      const solvedExample = solvedExampleText ? parseTemplateSolvedExampleText(solvedExampleText) : null
      const contentText = cleanTemplateContentText(divisionBody.split(/SOLVED EXAMPLE:/i)[0] || divisionBody)

      return {
        id: `${chapterNumber}-${divisionNumber}`.replace(/[^\w-]+/g, '_'),
        divisionType: templateSafeText(divisionBlock.divisionType || 'topic') || 'topic',
        divisionNumber,
        divisionName,
        contentType,
        language: topicLanguage,
        summary: contentText,
        originalContent: contentText,
        poemText: poemText || (chapterTypeTag.toLowerCase() === 'poem' ? contentText : ''),
        poemMeaning,
        stanzaBreakdown: [],
        padarthaalu: [],
        glossary: [],
        keywords: [],
        requiresDiagram: false,
        solvedExamples: solvedExample ? [solvedExample] : [],
        images: [],
        mcqs: practiceBuckets.mcqs,
        fillInTheBlanks: practiceBuckets.fillInTheBlanks,
        qna: practiceBuckets.qna,
        matchTheFollowing: [],
        notes: [],
      }
    })

    const chapterQuestions = divisions.reduce((acc, division) => {
      acc.mcqs.push(...(Array.isArray(division.mcqs) ? division.mcqs : []))
      acc.fillInTheBlanks.push(...(Array.isArray(division.fillInTheBlanks) ? division.fillInTheBlanks : []))
      acc.qna.push(...(Array.isArray(division.qna) ? division.qna : []))
      acc.mathSolutions.push(...(Array.isArray(division.solvedExamples) ? division.solvedExamples : []))
      return acc
    }, {
      mcqs: [],
      fillInTheBlanks: [],
      qna: [],
      mathSolutions: [],
    })

    return {
      chapterNumber,
      title: chapterName,
      chapterType: chapterTypeTag || 'Lesson',
      chapterTypeTag: chapterTypeTag || 'Lesson',
      language,
      subjectName: publicationInfo.subject || '',
      sourceFile: '',
      rawText: cleanTemplateContentText(chapterBody),
      poemText: chapterTypeTag.toLowerCase() === 'poem' ? cleanTemplateContentText(chapterBody) : '',
      requiresDiagram: false,
      solvedExamples: chapterQuestions.mathSolutions,
      symbolsFound: [],
      topics: divisions,
      mcqs: chapterQuestions.mcqs,
      fillInTheBlanks: chapterQuestions.fillInTheBlanks,
      qna: chapterQuestions.qna,
      mathSolutions: chapterQuestions.mathSolutions,
      matchTheFollowing: [],
      glossary: [],
      symbolsGlossary: [],
      padarthaalu: [],
      stanzaBreakdown: [],
      notes: [],
    }
  })

  return {
    publicationInfo,
    chapters,
  }
}

function mergeFallbackQuestionsIntoParsedTemplate(parsed = {}, combinedChunk = '') {
  const chapters = Array.isArray(parsed.chapters) ? parsed.chapters : []
  if (!chapters.length) return parsed

  const practiceBlocks = extractTemplatePracticeBlocks(combinedChunk)
  if (!practiceBlocks.length) return parsed

  const divisionBlockMap = new Map(
    practiceBlocks.map((block) => [String(block.divisionNumber || '').trim().toLowerCase(), block]),
  )

  const mergedChapters = chapters.map((chapter) => {
    const divisions = Array.isArray(chapter.divisions) ? chapter.divisions : []
    if (!divisions.length) return chapter

    return {
      ...chapter,
      divisions: divisions.map((division, index) => {
        const block = divisionBlockMap.get(String(division.divisionNumber || '').trim().toLowerCase()) || practiceBlocks[index] || null
        if (!block) return division

        const sectionText = String(block.body || '')
        const mcqSection = sectionText.match(/MCQ QUESTIONS:\s*([\s\S]*?)(?=FILL IN THE BLANKS:|QUESTION AND ANSWERS:|$)/i)?.[1] || ''
        const fibSection = sectionText.match(/FILL IN THE BLANKS:\s*([\s\S]*?)(?=QUESTION AND ANSWERS:|$)/i)?.[1] || ''
        const qaSection = sectionText.match(/QUESTION AND ANSWERS:\s*([\s\S]*?)$/i)?.[1] || ''

        const fallbackMcqs = splitTemplateQuestionBlocks(mcqSection)
          .map(parseTemplateMcqBlock)
          .filter(Boolean)
          .map((item) => ({
            ...item,
            source: 'textbook_extracted',
          }))

        const fallbackFibs = splitTemplateQuestionBlocks(fibSection)
          .map(parseTemplateFibBlock)
          .filter(Boolean)
          .map((item) => ({
            ...item,
            source: 'textbook_extracted',
          }))

        const fallbackQna = splitTemplateQuestionBlocks(qaSection)
          .map(parseTemplateQaBlock)
          .filter(Boolean)
          .map((item) => ({
            ...item,
            source: 'textbook_extracted',
          }))

        return {
          ...division,
          mcqs: Array.isArray(division.mcqs) && division.mcqs.length ? division.mcqs : fallbackMcqs,
          fillInTheBlanks: Array.isArray(division.fillInTheBlanks) && division.fillInTheBlanks.length ? division.fillInTheBlanks : fallbackFibs,
          qna: Array.isArray(division.qna) && division.qna.length ? division.qna : fallbackQna,
        }
      }),
    }
  })

  return {
    ...parsed,
    chapters: mergedChapters,
  }
}

export async function requestTemplateParsing({ documentText, apiKey }) {
  const prompt = buildTemplateParsingPrompt({ documentText })

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 12000,
          responseMimeType: 'application/json',
        },
      }),
    },
  )

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`)
  }

  const data = await response.json()
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim() || ''

  if (!text) {
    throw new Error('Gemini returned no template parsing output.')
  }

  return parseTemplateGeminiJson(text)
}

function parsePublicationInfoBlock(text) {
  const getField = (label) => {
    const match = text.match(new RegExp(`${label}:\\s*(.+)`, 'i'))
    return match ? match[1].trim() : ''
  }

  return {
    class: getField('CLASS'),
    subject: getField('SUBJECT'),
    publication: getField('PUBLICATION'),
    medium: getField('MEDIUM'),
    language: getField('LANGUAGE'),
  }
}

export async function parseTemplateDocumentInChunks(documentText, apiKey, onProgress) {
  const localParsed = parseTemplateDocumentLocally(documentText)
  const localChapterMap = new Map(
    Array.isArray(localParsed.chapters)
      ? localParsed.chapters.map((chapter) => [String(chapter.chapterNumber || '').trim().toLowerCase(), chapter])
      : [],
  )

  const infoMatch = documentText.match(/===PUBLICATION INFO===([\s\S]*?)===PART 1/i)
  const publicationInfo = parsePublicationInfoBlock(infoMatch?.[1] || '')

  const part1Match = documentText.match(/===PART 1[\s\S]*?(?===PART 2|===END OF DOCUMENT===|$)/i)
  const part2Match = documentText.match(/===PART 2[\s\S]*?(?===END OF DOCUMENT===|$)/i)
  const part1Text = part1Match?.[0] || ''
  const part2Text = part2Match?.[0] || ''

  const chapterNumbers = [...documentText.matchAll(/---CHAPTER (\d+)(?:\s*\([^)]*\))?---/g)].map((match) => match[1])
  const uniqueChapters = chapterNumbers.length ? [...new Set(chapterNumbers)] : (Array.isArray(localParsed.chapters) && localParsed.chapters.length ? localParsed.chapters.map((chapter) => String(chapter.chapterNumber || '1')) : ['1'])
  const allChapters = []

  if (!apiKey) {
    localParsed.chapters.forEach((chapter) => {
      const divisionCount = Array.isArray(chapter.topics) ? chapter.topics.length : 0
      const mcqCount = Array.isArray(chapter.mcqs) ? chapter.mcqs.length : 0
      const fibCount = Array.isArray(chapter.fillInTheBlanks) ? chapter.fillInTheBlanks.length : 0
      const qnaCount = Array.isArray(chapter.qna) ? chapter.qna.length : 0
      onProgress?.(`✅ Chapter ${chapter.chapterNumber || chapter.title || ''} parsed locally — ${divisionCount} topics, ${mcqCount + fibCount + qnaCount} practice items`)
    })
    return localParsed
  }

  for (const chNum of uniqueChapters) {
    onProgress?.(`Parsing Chapter ${chNum}...`)

    const lessonRegex = new RegExp(
      `---CHAPTER ${chNum}(?:\\s*\\([^)]*\\))?---[\\s\\S]*?(?=---CHAPTER \\d+(?:\\s*\\([^)]*\\))?---|===PART 2|===END OF DOCUMENT===|$)`,
      'i',
    )
    const questionsRegex = new RegExp(
      `---CHAPTER ${chNum}(?:\\s*\\([^)]*\\))?---[\\s\\S]*?(?=---CHAPTER \\d+(?:\\s*\\([^)]*\\))?---|===END OF DOCUMENT===|$)`,
      'i',
    )

    const lessonChunk = part1Text.match(lessonRegex)?.[0] || part1Text || documentText
    const questionsChunk = part2Text.match(questionsRegex)?.[0] || part2Text || ''

    const combinedChunk = `
===PART 1: LESSON CONTENT===
${lessonChunk}

===PART 2: PRACTICE QUESTIONS===
${questionsChunk}
    `.trim()

    let result = null

    try {
      const parsedResult = await requestTemplateParsing({ documentText: combinedChunk, apiKey })
      result = mergeFallbackQuestionsIntoParsedTemplate(parsedResult, combinedChunk)
      onProgress?.(`✅ Chapter ${chNum} extracted with Gemini`)
    } catch (error) {
      const localFallback = localChapterMap.get(String(chNum).trim().toLowerCase())
      if (localFallback) {
        onProgress?.(`⚠️ Chapter ${chNum} Gemini parse failed, using local fallback`)
        result = {
          publicationInfo,
          chapters: [localFallback],
        }
      } else {
        throw error
      }
    }

    if (Array.isArray(result.chapters)) {
      allChapters.push(...result.chapters)
    }

    const divisionCount = result.chapters?.[0]?.divisions?.length || 0
    const mcqCount = result.chapters?.[0]?.divisions?.reduce((sum, division) => sum + (Array.isArray(division.mcqs) ? division.mcqs.length : 0), 0) || 0
    onProgress?.(`✅ Chapter ${chNum} done — ${divisionCount} divisions, ${mcqCount} MCQs`)
  }

  return {
    publicationInfo,
    chapters: allChapters.length ? allChapters : localParsed.chapters,
  }
}

function normalizeImages(images = []) {
  return templateSafeArray(images).map((item) => ({
    url: templateSafeText(item.url),
    storagePath: templateSafeText(item.storagePath),
    name: templateSafeText(item.name || item.caption),
    caption: templateSafeText(item.caption || item.name),
    uploadedAt: templateSafeText(item.uploadedAt || ''),
  })).filter((item) => item.url || item.storagePath)
}

async function commitBatchWithLimit(commitState) {
  if (commitState.opCount >= 450) {
    await commitState.batch.commit()
    commitState.batch = writeBatch(firebaseDb)
    commitState.opCount = 0
  }
}

async function queueSet(commitState, documentRef, data, options = {}) {
  commitState.batch.set(documentRef, data, options)
  commitState.opCount += 1
  await commitBatchWithLimit(commitState)
}

export async function saveTemplateParsedContentSafe({
  publicationId,
  publicationPayload = {},
  parsedData = {},
  sourceFileName = '',
  onProgress,
}) {
  if (!publicationId) throw new Error('Missing publicationId for template save.')

  const publicationInfo = parsedData.publicationInfo || {}
  const chapters = templateSafeArray(parsedData.chapters).map((chapter, index) => templateNormalizeChapter(chapter, index, publicationInfo))
  const counts = chapters.reduce((summary, chapter) => ({
    chapterCount: summary.chapterCount + 1,
    divisionCount: summary.divisionCount + chapter.divisions.length,
    questionCount: summary.questionCount + chapter.divisions.reduce((count, division) => (
      count
      + (Array.isArray(division.mcqs) ? division.mcqs.length : 0)
      + (Array.isArray(division.fillInTheBlanks) ? division.fillInTheBlanks.length : 0)
      + (Array.isArray(division.qna) ? division.qna.length : 0)
    ), 0),
  }), {
    chapterCount: 0,
    divisionCount: 0,
    questionCount: 0,
  })

  const commitState = {
    batch: writeBatch(firebaseDb),
    opCount: 0,
  }

  const now = new Date().toISOString()
  const publicationTitle = templateSafeText(publicationPayload.name || publicationPayload.title || `${publicationInfo.publication || 'Publication'} ${publicationInfo.subject || ''}`.trim())
  const fallbackSubjectName = templateSafeText(publicationInfo.subject || '')
  const fallbackSubjectId = templateSafeText(publicationInfo.subjectId || fallbackSubjectName.replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase())

  await setDoc(
    publicationDocumentRef(publicationId),
    {
      ...publicationPayload,
      id: publicationId,
      name: publicationTitle || publicationPayload.name || publicationPayload.title || `Template Publication ${publicationId}`,
      title: publicationTitle || publicationPayload.name || publicationPayload.title || `Template Publication ${publicationId}`,
      publisher: publicationPayload.publisher || publicationInfo.publication || '',
      syllabus: publicationPayload.syllabus || publicationInfo.publication || '',
      targetClass: publicationPayload.targetClass || publicationInfo.class || '',
      state: publicationPayload.state || '',
      language: publicationPayload.language || publicationInfo.medium || publicationInfo.language || '',
      firstLanguage: publicationPayload.firstLanguage || publicationInfo.language || '',
      totalBooks: 1,
      files: Array.isArray(publicationPayload.files) && publicationPayload.files.length ? publicationPayload.files : [sourceFileName].filter(Boolean),
      subjects: Array.isArray(publicationPayload.subjects) && publicationPayload.subjects.length
        ? publicationPayload.subjects
        : fallbackSubjectName
          ? [{
              id: fallbackSubjectId || `subject-${publicationId}`,
              name: fallbackSubjectName,
              resources: [],
            }]
          : [],
      status: 'Processed',
      templateMode: 'pre-formatted-document',
      templateStatus: 'complete',
      templatePublicationInfo: publicationInfo,
      templateSourceFile: sourceFileName,
      templateChapterCount: counts.chapterCount,
      templateDivisionCount: counts.divisionCount,
      templateQuestionCount: counts.questionCount,
      processingStage: 'template-parsed',
      extractionStatus: 'template-parsed',
      geminiMediation: {
        provider: 'template-parser',
        model: 'gemini-1.5-flash',
        status: 'template-parsed',
        processingEnabled: false,
      },
      updatedAt: serverTimestamp(),
      createdAt: publicationPayload.createdAt || serverTimestamp(),
      templateUpdatedAt: now,
    },
    { merge: true },
  )

  for (const [chapterIndex, chapter] of chapters.entries()) {
    onProgress?.(`Saving Chapter ${chapter.chapterNumber || chapterIndex + 1}...`)

    const chapterId = safeChapterDocId(chapter.chapterNumber, chapterIndex)
    const chapterRef = templateChapterDocRef(publicationId, chapterId)

    await queueSet(commitState, chapterRef, {
      id: chapterId,
      chapterNumber: chapter.chapterNumber || String(chapterIndex + 1),
      chapterName: chapter.chapterName || `Chapter ${chapterIndex + 1}`,
      chapterTypeTag: chapter.chapterTypeTag || 'Lesson',
      language: chapter.language || publicationInfo.language || '',
      subjectId: chapter.subjectId || templateSafeText(publicationInfo.subject || '').replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase(),
      subjectName: chapter.subjectName || publicationInfo.subject || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true })

    for (const [divisionIndex, division] of templateSafeArray(chapter.divisions).entries()) {
      const divisionId = safeDivisionDocId(division.divisionType, division.divisionNumber, divisionIndex)
      const divisionRef = templateDivisionDocRef(publicationId, chapterId, divisionId)
      const normalizedDivision = templateNormalizeDivision(division, chapter, divisionIndex)

      await queueSet(commitState, divisionRef, {
        ...normalizedDivision,
        questions: {
          mcq: normalizedDivision.mcqs,
          fib: normalizedDivision.fillInTheBlanks,
          qa: normalizedDivision.qna,
        },
        id: divisionId,
        chapterId,
        chapterNumber: chapter.chapterNumber || String(chapterIndex + 1),
        chapterName: chapter.chapterName || `Chapter ${chapterIndex + 1}`,
        chapterTypeTag: chapter.chapterTypeTag || 'Lesson',
        language: normalizedDivision.language || chapter.language || publicationInfo.language || '',
        subjectId: chapter.subjectId || templateSafeText(publicationInfo.subject || '').replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase(),
        subjectName: normalizedDivision.subjectName || chapter.subjectName || publicationInfo.subject || '',
        images: normalizeImages(normalizedDivision.images),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true })

      for (const [questionIndex, question] of normalizedDivision.mcqs.entries()) {
        const questionId = `mcq_${chapter.chapterNumber || chapterIndex + 1}_${normalizedDivision.divisionNumber || divisionIndex + 1}_${questionIndex + 1}`
        await queueSet(commitState, doc(templateQuestionCollectionRef(publicationId, chapterId, divisionId, TEMPLATE_MCQ_COLLECTION), questionId), {
          id: questionId,
          ...question,
          source: templateNormalizeQuestionSource(question.source || 'textbook_extracted'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }, { merge: true })
      }

      for (const [questionIndex, question] of normalizedDivision.fillInTheBlanks.entries()) {
        const questionId = `fib_${chapter.chapterNumber || chapterIndex + 1}_${normalizedDivision.divisionNumber || divisionIndex + 1}_${questionIndex + 1}`
        await queueSet(commitState, doc(templateQuestionCollectionRef(publicationId, chapterId, divisionId, TEMPLATE_FIB_COLLECTION), questionId), {
          id: questionId,
          ...question,
          source: templateNormalizeQuestionSource(question.source || 'textbook_extracted'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }, { merge: true })
      }

      for (const [questionIndex, question] of normalizedDivision.qna.entries()) {
        const questionId = `qa_${chapter.chapterNumber || chapterIndex + 1}_${normalizedDivision.divisionNumber || divisionIndex + 1}_${questionIndex + 1}`
        await queueSet(commitState, doc(templateQuestionCollectionRef(publicationId, chapterId, divisionId, TEMPLATE_QA_COLLECTION), questionId), {
          id: questionId,
          ...question,
          source: templateNormalizeQuestionSource(question.source || 'textbook_extracted'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }, { merge: true })
      }

      onProgress?.(`Saved: ${normalizedDivision.divisionName}`)
    }
  }

  if (commitState.opCount > 0) {
    await commitState.batch.commit()
  }

  await setDoc(
    publicationDocumentRef(publicationId),
    {
      templateStatus: 'complete',
      templateMode: 'pre-formatted-document',
      templatePublicationInfo: publicationInfo,
      templateSourceFile: sourceFileName,
      templateChapterCount: counts.chapterCount,
      templateDivisionCount: counts.divisionCount,
      templateQuestionCount: counts.questionCount,
      templateUpdatedAt: now,
      updatedAt: serverTimestamp(),
      status: 'Processed',
      processingStage: 'template-parsed',
      extractionStatus: 'template-parsed',
    },
    { merge: true },
  )

  return {
    publicationInfo,
    chapters,
    counts,
    updatedAt: now,
  }
}

export async function getPublicationTemplateContent(publicationId) {
  if (!publicationId) return emptyTemplateContent('')

  const publicationSnapshot = await getDoc(publicationDocumentRef(publicationId))
  const publicationData = publicationSnapshot.data() || {}
  const chapterSnapshot = await getDocs(query(templateChaptersCollectionRef(publicationId)))

  const chapters = await Promise.all(
    chapterSnapshot.docs.map(async (chapterDoc) => {
      const chapterData = chapterDoc.data() || {}
      const topicSnapshot = await getDocs(query(templateChapterTopicsCollectionRef(publicationId, chapterDoc.id)))
      const divisions = await Promise.all(topicSnapshot.docs.map(async (topicDoc) => {
        const topicData = topicDoc.data() || {}
        const images = normalizeImages(topicData.images || [])
        const [mcqSnapshot, fibSnapshot, qaSnapshot] = await Promise.all([
          getDocs(query(templateQuestionCollectionRef(publicationId, chapterDoc.id, topicDoc.id, TEMPLATE_MCQ_COLLECTION))),
          getDocs(query(templateQuestionCollectionRef(publicationId, chapterDoc.id, topicDoc.id, TEMPLATE_FIB_COLLECTION))),
          getDocs(query(templateQuestionCollectionRef(publicationId, chapterDoc.id, topicDoc.id, TEMPLATE_QA_COLLECTION))),
        ])

        const questionMcqs = mcqSnapshot.docs.map((questionDoc) => {
          const item = questionDoc.data() || {}
          return templateNormalizeQuestion(item, item.source || 'textbook_extracted')
        }).filter((item) => item.question)
        const questionFibs = fibSnapshot.docs.map((questionDoc) => {
          const item = questionDoc.data() || {}
          return {
            question: templateSafeText(item.question || ''),
            answer: templateSafeText(item.answer || ''),
            hint: templateSafeText(item.hint || ''),
            source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
          }
        }).filter((item) => item.question)
        const questionQna = qaSnapshot.docs.map((questionDoc) => {
          const item = questionDoc.data() || {}
          return {
            question: templateSafeText(item.question || ''),
            answer: templateSafeText(item.answer || item.modelAnswer || ''),
            modelAnswer: templateSafeText(item.modelAnswer || item.answer || ''),
            keywords: templateNormalizeKeywordList(item.keywords || []),
            source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
            marks: Number(item.marks || 0) || 0,
          }
        }).filter((item) => item.question)

        const questionQuestionBank = topicData.questions || topicData.questionBank || {}
        const directMcqs = templateSafeArray(topicData.mcqs).length
          ? templateSafeArray(topicData.mcqs).map((item) => templateNormalizeQuestion(item, item.source || 'textbook_extracted')).filter((item) => item.question)
          : templateSafeArray(questionQuestionBank.mcq || questionQuestionBank.mcqs).map((item) => templateNormalizeQuestion(item, item.source || 'textbook_extracted')).filter((item) => item.question)
        const directFibs = templateSafeArray(topicData.fillInTheBlanks).length
          ? templateSafeArray(topicData.fillInTheBlanks).map((item) => ({
              question: templateSafeText(item.question || ''),
              answer: templateSafeText(item.answer || ''),
              hint: templateSafeText(item.hint || ''),
              source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
            })).filter((item) => item.question)
          : templateSafeArray(questionQuestionBank.fib || questionQuestionBank.fillInTheBlanks).map((item) => ({
              question: templateSafeText(item.question || ''),
              answer: templateSafeText(item.answer || ''),
              hint: templateSafeText(item.hint || ''),
              source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
            })).filter((item) => item.question)
        const directQna = templateSafeArray(topicData.qna).length
          ? templateSafeArray(topicData.qna).map((item) => ({
              question: templateSafeText(item.question || ''),
              answer: templateSafeText(item.answer || item.modelAnswer || ''),
              modelAnswer: templateSafeText(item.modelAnswer || item.answer || ''),
              keywords: templateNormalizeKeywordList(item.keywords || []),
              source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
              marks: Number(item.marks || 0) || 0,
            })).filter((item) => item.question)
          : templateSafeArray(questionQuestionBank.qa || questionQuestionBank.qna).map((item) => ({
              question: templateSafeText(item.question || ''),
              answer: templateSafeText(item.answer || item.modelAnswer || ''),
              modelAnswer: templateSafeText(item.modelAnswer || item.answer || ''),
              keywords: templateNormalizeKeywordList(item.keywords || []),
              source: templateNormalizeQuestionSource(item.source || 'textbook_extracted'),
              marks: Number(item.marks || 0) || 0,
            })).filter((item) => item.question)

        const mcqs = questionMcqs.length ? questionMcqs : directMcqs
        const fillInTheBlanks = questionFibs.length ? questionFibs : directFibs
        const qna = questionQna.length ? questionQna : directQna

        return {
          id: topicDoc.id,
          divisionType: templateSafeText(topicData.divisionType || 'topic') || 'topic',
          divisionNumber: templateSafeText(topicData.divisionNumber || ''),
          divisionName: templateSafeText(topicData.divisionName || topicData.topicName || ''),
          contentType: templateSafeText(topicData.contentType || 'concept') || 'concept',
          language: templateSafeText(topicData.language || chapterData.language || publicationData.templatePublicationInfo?.language || ''),
          summary: templateSafeText(topicData.summary || ''),
          originalContent: templateSafeText(topicData.originalContent || ''),
          poemText: templateSafeText(topicData.poemText || ''),
          poemMeaning: templateSafeText(topicData.poemMeaning || ''),
          stanzaBreakdown: templateSafeArray(topicData.stanzaBreakdown).map((item) => ({
            text: templateSafeText(item.text || ''),
            meaning: templateSafeText(item.meaning || ''),
          })).filter((item) => item.text || item.meaning),
          padarthaalu: templateSafeArray(topicData.padarthaalu).map((item) => ({
            word: templateSafeText(item.word || ''),
            meaning: templateSafeText(item.meaning || ''),
          })).filter((item) => item.word || item.meaning),
          glossary: templateSafeArray(topicData.glossary).map((item) => ({
            term: templateSafeText(item.term || item.word || ''),
            meaning: templateSafeText(item.meaning || ''),
          })).filter((item) => item.term || item.meaning),
          keywords: templateNormalizeKeywordList(topicData.keywords || []),
          solvedExamples: templateSafeArray(topicData.solvedExamples).map(templateNormalizeSolvedExample).filter((item) => item.problemStatement || item.finalAnswer),
          images,
          mcqs,
          fillInTheBlanks,
          qna,
          notes: templateSafeArray(topicData.notes).map((item) => templateSafeText(item)).filter(Boolean),
        }
      }))

      divisions.sort((left, right) => (
        templateParseNumericSort(left.divisionNumber) - templateParseNumericSort(right.divisionNumber)
        || left.divisionType.localeCompare(right.divisionType)
        || left.divisionName.localeCompare(right.divisionName)
      ))

      return {
        id: chapterDoc.id,
        chapterNumber: templateSafeText(chapterData.chapterNumber || ''),
        title: templateSafeText(chapterData.chapterName || chapterData.title || ''),
        chapterType: templateSafeText(chapterData.chapterTypeTag || chapterData.chapterType || 'Lesson') || 'Lesson',
        chapterTypeTag: templateSafeText(chapterData.chapterTypeTag || chapterData.chapterType || 'Lesson') || 'Lesson',
        language: templateSafeText(chapterData.language || publicationData.templatePublicationInfo?.language || ''),
        subjectId: templateSafeText(chapterData.subjectId || ''),
        subjectName: templateSafeText(chapterData.subjectName || publicationData.templatePublicationInfo?.subject || ''),
        sourceFile: publicationData.templateSourceFile || 'Pre-formatted document',
        rawText: '',
        poemText: '',
        requiresDiagram: false,
        solvedExamples: [],
        symbolsFound: [],
        topics: divisions.map((division) => ({
          id: division.id,
          topicNumber: division.divisionNumber,
          topicName: division.divisionName,
          subjectId: chapterData.subjectId || '',
          subjectName: chapterData.subjectName || publicationData.templatePublicationInfo?.subject || '',
          divisionType: division.divisionType,
          contentType: division.contentType,
          originalContent: division.originalContent,
          summary: division.summary,
          poemText: division.poemText,
          poemMeaning: division.poemMeaning,
          stanzaBreakdown: division.stanzaBreakdown,
          padarthaalu: division.padarthaalu,
          requiresDiagram: Boolean(division.requiresDiagram),
          solvedExamples: division.solvedExamples,
          symbolsFound: [],
          glossary: division.glossary,
          keywords: division.keywords,
          images: division.images,
          mcqs: division.mcqs,
          fillInTheBlanks: division.fillInTheBlanks,
          qna: division.qna,
          matchTheFollowing: [],
          notes: division.notes,
        })),
        mcqs: divisions.flatMap((division) => division.mcqs),
        fillInTheBlanks: divisions.flatMap((division) => division.fillInTheBlanks),
        qna: divisions.flatMap((division) => division.qna),
        mathSolutions: divisions.flatMap((division) => division.solvedExamples),
        matchTheFollowing: [],
        glossary: divisions.flatMap((division) => division.glossary),
        symbolsGlossary: [],
        padarthaalu: divisions.flatMap((division) => division.padarthaalu),
        stanzaBreakdown: [],
        notes: divisions.flatMap((division) => division.notes),
      }
    }),
  )

  chapters.sort((left, right) => (
    templateParseNumericSort(left.chapterNumber) - templateParseNumericSort(right.chapterNumber)
    || left.title.localeCompare(right.title)
  ))

  return {
    publicationId,
    publicationInfo: publicationData.templatePublicationInfo || {},
    chapters,
    updatedAt: publicationData.templateUpdatedAt || publicationData.updatedAt || '',
  }
}

export async function uploadTemplateDivisionImages({
  publicationId,
  chapterId,
  divisionId,
  files = [],
}) {
  if (!publicationId || !chapterId || !divisionId || !files.length) {
    return []
  }

  const topicRef = templateDivisionDocRef(publicationId, chapterId, divisionId)
  const snapshot = await getDoc(topicRef)
  const currentImages = Array.isArray(snapshot.data()?.images) ? snapshot.data().images : []
  const nextImages = [...currentImages]

  for (const file of files) {
    const storagePath = `publications/${publicationId}/template-images/${chapterId}/${divisionId}/${Date.now()}-${file.name}`.replace(/[^A-Za-z0-9._/-]+/g, '_')
    const storageRef = ref(firebaseStorage, storagePath)
    await uploadBytes(storageRef, file, {
      contentType: file.type || 'application/octet-stream',
      customMetadata: {
        publicationId,
        chapterId,
        divisionId,
        originalName: file.name,
      },
    })

    const url = await getDownloadURL(storageRef)
    nextImages.push({
      url,
      storagePath,
      name: file.name,
      caption: file.name,
      uploadedAt: new Date().toISOString(),
    })
  }

  await setDoc(
    topicRef,
    {
      images: nextImages,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  await setDoc(
    publicationDocumentRef(publicationId),
    {
      templateUpdatedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  return nextImages
}

export async function removeTemplateDivisionImage({
  publicationId,
  chapterId,
  divisionId,
  imageIndex,
}) {
  if (!publicationId || !chapterId || !divisionId || !Number.isFinite(Number(imageIndex))) {
    return []
  }

  const topicRef = templateDivisionDocRef(publicationId, chapterId, divisionId)
  const snapshot = await getDoc(topicRef)
  const currentImages = Array.isArray(snapshot.data()?.images) ? snapshot.data().images : []
  const targetImage = currentImages[Number(imageIndex)]

  if (targetImage?.storagePath) {
    await deleteObject(ref(firebaseStorage, targetImage.storagePath)).catch(() => {})
  }

  const nextImages = currentImages.filter((_, index) => index !== Number(imageIndex))

  await setDoc(
    topicRef,
    {
      images: nextImages,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  await setDoc(
    publicationDocumentRef(publicationId),
    {
      templateUpdatedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  return nextImages
}

export async function clearPublicationTemplateContent(publicationId) {
  if (!publicationId) return

  const chapterSnapshot = await getDocs(query(templateChaptersCollectionRef(publicationId)))
  const batchState = { batch: writeBatch(firebaseDb), opCount: 0 }

  for (const chapterDoc of chapterSnapshot.docs) {
    const topicSnapshot = await getDocs(query(templateChapterTopicsCollectionRef(publicationId, chapterDoc.id)))

    for (const topicDoc of topicSnapshot.docs) {
      const mcqSnapshot = await getDocs(query(templateQuestionCollectionRef(publicationId, chapterDoc.id, topicDoc.id, TEMPLATE_MCQ_COLLECTION)))
      const fibSnapshot = await getDocs(query(templateQuestionCollectionRef(publicationId, chapterDoc.id, topicDoc.id, TEMPLATE_FIB_COLLECTION)))
      const qaSnapshot = await getDocs(query(templateQuestionCollectionRef(publicationId, chapterDoc.id, topicDoc.id, TEMPLATE_QA_COLLECTION)))

      for (const docSnapshot of mcqSnapshot.docs) {
        batchState.batch.delete(docSnapshot.ref)
        batchState.opCount += 1
        if (batchState.opCount >= 450) {
          await batchState.batch.commit()
          batchState.batch = writeBatch(firebaseDb)
          batchState.opCount = 0
        }
      }

      for (const docSnapshot of fibSnapshot.docs) {
        batchState.batch.delete(docSnapshot.ref)
        batchState.opCount += 1
        if (batchState.opCount >= 450) {
          await batchState.batch.commit()
          batchState.batch = writeBatch(firebaseDb)
          batchState.opCount = 0
        }
      }

      for (const docSnapshot of qaSnapshot.docs) {
        batchState.batch.delete(docSnapshot.ref)
        batchState.opCount += 1
        if (batchState.opCount >= 450) {
          await batchState.batch.commit()
          batchState.batch = writeBatch(firebaseDb)
          batchState.opCount = 0
        }
      }

      batchState.batch.delete(topicDoc.ref)
      batchState.opCount += 1
      if (batchState.opCount >= 450) {
        await batchState.batch.commit()
        batchState.batch = writeBatch(firebaseDb)
        batchState.opCount = 0
      }
    }

    batchState.batch.delete(chapterDoc.ref)
    batchState.opCount += 1
    if (batchState.opCount >= 450) {
      await batchState.batch.commit()
      batchState.batch = writeBatch(firebaseDb)
      batchState.opCount = 0
    }
  }

  if (batchState.opCount > 0) {
    await batchState.batch.commit()
  }

  await setDoc(
    publicationDocumentRef(publicationId),
    {
      templateMode: '',
      templateStatus: 'cleared',
      templatePublicationInfo: {},
      templateSourceFile: '',
      templateChapterCount: 0,
      templateDivisionCount: 0,
      templateQuestionCount: 0,
      templateUpdatedAt: '',
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {})
}
