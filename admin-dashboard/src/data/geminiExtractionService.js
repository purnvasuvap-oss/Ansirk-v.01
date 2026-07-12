import JSZip from 'jszip'
import mammoth from 'mammoth/mammoth.browser'
import { firebaseConfig } from '../lib/firebase'
import { PUBLICATION_GEMINI_MODEL } from './publicationsRepository'
import { parseTemplateDocumentInChunks } from './publicationTemplateStore'

const GEMINI_API_KEY_STORAGE_KEY = 'ansirkGeminiApiKey'
const CONFIGURED_GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || firebaseConfig.apiKey || ''
const GEMINI_MODEL_FALLBACKS = Array.from(new Set([
  PUBLICATION_GEMINI_MODEL,
  'gemini-2.5-flash',
].filter(Boolean)))

export function getStoredGeminiApiKey() {
  if (typeof window === 'undefined') return CONFIGURED_GEMINI_API_KEY
  return CONFIGURED_GEMINI_API_KEY || window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || ''
}

export function getGeminiApiKeySource() {
  if (import.meta.env.VITE_GEMINI_API_KEY) return 'Configured by VITE_GEMINI_API_KEY'
  if (typeof window !== 'undefined' && window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)) return 'Saved in this browser'
  if (firebaseConfig.apiKey) return 'Using configured Firebase web API key'
  return 'Not configured'
}

export function saveStoredGeminiApiKey(apiKey) {
  if (typeof window === 'undefined') return

  const trimmed = apiKey.trim()
  if (trimmed) {
    window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed)
  } else {
    window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY)
  }
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }

  return window.btoa(binary)
}

function stripCodeFence(value) {
  return value
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()
}

function parseGeminiJson(text) {
  const cleaned = stripCodeFence(text)

  try {
    return JSON.parse(cleaned)
  } catch (firstError) {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')

    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1))
      } catch (secondError) {
        // fall through to the raw-text fallback below
      }
    }

    return {
      extractionType: 'chapter-structured-academic-extraction',
      skippedFrontMatter: [],
      warnings: ['Gemini returned non-JSON text. Stored the response as one extracted text block.'],
      symbolsFound: [],
      chapters: [
        {
          chapterNumber: '1',
          title: 'Extracted Text',
          chapterType: 'Lesson',
          startPage: null,
          endPage: null,
          pageRange: '',
          poemText: '',
          requiresDiagram: false,
          solvedExamples: [],
          topics: [],
          symbolsFound: [],
          rawText: cleaned,
        },
      ],
      rawResponse: cleaned,
    }
  }
}

function mimeTypeFromFileName(fileName = '', fallback = 'application/octet-stream') {
  const lowerName = fileName.toLowerCase()
  if (lowerName.endsWith('.pdf')) return 'application/pdf'
  if (lowerName.endsWith('.txt')) return 'text/plain'
  if (lowerName.endsWith('.png')) return 'image/png'
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg'
  if (lowerName.endsWith('.webp')) return 'image/webp'
  if (lowerName.endsWith('.doc')) return 'application/msword'
  if (lowerName.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (lowerName.endsWith('.zip')) return 'application/zip'
  return fallback || 'application/octet-stream'
}

function isZipResource(resource = {}, contentType = '') {
  const lowerName = String(resource.name || '').toLowerCase()
  const lowerContentType = String(contentType || resource.contentType || '').toLowerCase()
  return lowerName.endsWith('.zip') || lowerContentType.includes('zip') || lowerContentType.includes('compressed')
}

function isExtractableZipEntry(fileName = '') {
  return /\.(pdf|png|jpe?g|webp|docx?|txt)$/i.test(fileName)
}

function looksLikeFrontMatterSourceFile(fileName = '') {
  const lower = String(fileName || '').toLowerCase()
  return [
    'index',
    'contents',
    'table-of-contents',
    'toc',
    'front matter',
    'frontmatter',
    'preface',
    'acknowledgement',
    'acknowledgements',
    'copyright',
    'about-the-author',
    'about author',
  ].some((term) => lower.includes(term))
}

function createSparseChapterFallback(sourceFile = '') {
  const cleanSourceFile = String(sourceFile || '').trim()
  const baseName = cleanSourceFile.replace(/\.[^.]+$/, '').trim()
  const numberMatch = baseName.match(/(\d+)(?!.*\d)/)
  const chapterNumber = numberMatch?.[1] || '1'
  const title = baseName
    ? (numberMatch ? `Chapter ${chapterNumber}` : baseName)
    : `Chapter ${chapterNumber}`

  return {
    chapterNumber,
    title,
    chapterType: 'Lesson',
    startPage: null,
    endPage: null,
    pageRange: '',
    sourceFile: cleanSourceFile,
    rawText: '',
    poemText: '',
    requiresDiagram: false,
    solvedExamples: [],
    topics: [],
    symbolsFound: [],
  }
}

function looksLikeTemplateDocumentText(text = '') {
  const normalized = String(text || '')
  return /===PUBLICATION INFO===/i.test(normalized)
    && /===PART 1: LESSON CONTENT===/i.test(normalized)
    && /---CHAPTER\s+\d+/i.test(normalized)
}

function normalizeLocalTemplateExtraction(documentText, model, sourceFile = '', warnings = []) {
  const parsed = { chapters: [] }
  return {
    ...normalizeExtractionPayload(parsed, model, sourceFile),
    warnings: [
      ...normalizeTextArray(warnings),
      'Parsed locally from the fixed publication template format.',
    ],
  }
}

async function parseTemplateExtractionWithGemini(documentText, apiKey, model, sourceFile = '', warnings = [], onProgress) {
  const parsed = await parseTemplateDocumentInChunks(documentText, apiKey, onProgress)
  const normalized = normalizeExtractionPayload(parsed, model, sourceFile)

  return {
    ...normalized,
    warnings: [
      ...normalizeTextArray(warnings),
      ...normalizeTextArray(normalized.warnings),
      'Parsed using Gemini first for the fixed publication template format.',
    ],
  }
}

function isDocxSource(fileName = '', contentType = '') {
  return fileName.toLowerCase().endsWith('.docx') || contentType.includes('officedocument.wordprocessingml.document')
}

function isTextSource(fileName = '', contentType = '') {
  return fileName.toLowerCase().endsWith('.txt') || contentType.startsWith('text/')
}

function shouldRetryWithNextModel(error) {
  const message = String(error?.message || '').toLowerCase()
  const billingTerms = [
    'prepayment credits are depleted',
    'billing',
    'quota',
    'rate limit',
    'resource exhausted',
    '429',
  ]

  if (billingTerms.some((term) => message.includes(term))) {
    return false
  }

  return message.includes('not found')
    || message.includes('is not supported')
    || message.includes('not supported')
    || message.includes('model')
    || message.includes('404')
}

function toTrimmedText(value = '') {
  return String(value || '').trim()
}

function normalizeTextArray(value = []) {
  return Array.isArray(value) ? value.map((item) => toTrimmedText(item)).filter(Boolean) : []
}

function normalizeSymbolEntry(item = {}) {
  if (typeof item === 'string') {
    return {
      symbol: toTrimmedText(item),
      name: '',
      pronunciation: '',
      meaning: '',
    }
  }

  return {
    symbol: toTrimmedText(item.symbol || item.value || item.char),
    name: toTrimmedText(item.name || item.label),
    pronunciation: toTrimmedText(item.pronunciation || item.sound),
    meaning: toTrimmedText(item.meaning || item.description),
  }
}

function normalizeSolvedExample(item = {}) {
  return {
    problemStatement: toTrimmedText(item.problemStatement || item.problem || item.question),
    formula: toTrimmedText(item.formula || item.rule || ''),
    steps: Array.isArray(item.steps)
      ? item.steps.map((step) => toTrimmedText(step)).filter(Boolean)
      : toTrimmedText(item.steps || item.solution || item.working),
    finalAnswer: toTrimmedText(item.finalAnswer || item.answer || ''),
    explanation: toTrimmedText(item.explanation || ''),
  }
}

function normalizePadarthaalu(items = []) {
  return Array.isArray(items)
    ? items.map((item) => {
        if (typeof item === 'string') {
          return {
            word: toTrimmedText(item),
            meaning: '',
          }
        }

        return {
          word: toTrimmedText(item.word || item.term || item.text),
          meaning: toTrimmedText(item.meaning || item.definition),
        }
      }).filter((item) => item.word || item.meaning)
    : []
}

function normalizeQuestionKeywords(value = []) {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => String(item || '').split(/[,;|]/g))
      .map((item) => toTrimmedText(item))
      .filter(Boolean)
  }

  return String(value || '')
    .split(/[,;|]/g)
    .map((item) => toTrimmedText(item))
    .filter(Boolean)
}

function normalizeMcqQuestion(item = {}) {
  const options = Array.isArray(item.options)
    ? item.options.map((option) => toTrimmedText(option)).filter(Boolean)
    : [
        toTrimmedText(item.option1),
        toTrimmedText(item.option2),
        toTrimmedText(item.option3),
        toTrimmedText(item.option4),
        toTrimmedText(item.option5),
      ].filter(Boolean)

  const answerText = toTrimmedText(item.answer || item.correctAnswer || '')
  const answerIndex = options.findIndex((option) => option.toLowerCase() === answerText.toLowerCase())
  const rawCorrectOption = Number(item.correctOption)

  return {
    question: toTrimmedText(item.question),
    options,
    option1: options[0] || '',
    option2: options[1] || '',
    option3: options[2] || '',
    option4: options[3] || '',
    option5: options[4] || '',
    answer: answerText || options[Math.max(0, rawCorrectOption)] || '',
    correctAnswer: answerText || options[Math.max(0, rawCorrectOption)] || '',
    correctOption: Number.isFinite(answerIndex) && answerIndex >= 0
      ? answerIndex
      : Number.isInteger(rawCorrectOption)
        ? rawCorrectOption
        : 0,
    explanation: toTrimmedText(item.explanation || ''),
    hint: toTrimmedText(item.hint || ''),
    keywords: normalizeQuestionKeywords(item.keywords || []),
    marks: Number(item.marks || 0) || 0,
    expectedLength: toTrimmedText(item.expectedLength || ''),
    source: toTrimmedText(item.source || 'extracted_with_answer') || 'extracted_with_answer',
  }
}

function normalizeFibQuestion(item = {}) {
  return {
    question: toTrimmedText(item.question),
    answer: toTrimmedText(item.answer || ''),
    hint: toTrimmedText(item.hint || ''),
    keywords: normalizeQuestionKeywords(item.keywords || []),
    marks: Number(item.marks || 0) || 0,
    source: toTrimmedText(item.source || 'extracted_with_answer') || 'extracted_with_answer',
  }
}

function normalizeQaQuestion(item = {}) {
  const answer = toTrimmedText(item.answer || item.modelAnswer || '')
  return {
    question: toTrimmedText(item.question),
    answer,
    modelAnswer: toTrimmedText(item.modelAnswer || item.answer || ''),
    keywords: normalizeQuestionKeywords(item.keywords || []),
    source: toTrimmedText(item.source || 'extracted_with_answer') || 'extracted_with_answer',
    marks: Number(item.marks || 0) || 0,
  }
}

function normalizeTopicEntry(topic = {}, index = 0) {
  const questions = topic.questions || topic.questionBank || {}
  return {
    topicNumber: toTrimmedText(topic.topicNumber || topic.divisionNumber || `${index + 1}`),
    topicName: toTrimmedText(topic.topicName || topic.divisionName || topic.title || `Topic ${index + 1}`),
    contentType: toTrimmedText(topic.contentType || 'concept') || 'concept',
    originalContent: toTrimmedText(topic.originalContent || topic.rawText || topic.content || topic.summary || ''),
    summary: toTrimmedText(topic.summary || topic.content || ''),
    poemText: toTrimmedText(topic.poemText || topic.poemOriginal || ''),
    poemSummary: toTrimmedText(topic.poemSummary || topic.poemMeaning || ''),
    padarthaalu: normalizePadarthaalu(topic.padarthaalu || topic.wordMeanings || []),
    requiresDiagram: Boolean(topic.requiresDiagram),
    solvedExamples: Array.isArray(topic.solvedExamples)
      ? topic.solvedExamples.map(normalizeSolvedExample).filter((item) => item.problemStatement || item.finalAnswer || item.explanation)
      : Array.isArray(topic.mathSolutions)
        ? topic.mathSolutions.map(normalizeSolvedExample).filter((item) => item.problemStatement || item.finalAnswer || item.explanation)
        : [],
    symbolsFound: Array.isArray(topic.symbolsFound)
      ? topic.symbolsFound.map(normalizeSymbolEntry).filter((item) => item.symbol || item.name || item.meaning)
      : Array.isArray(topic.symbolsGlossary)
        ? topic.symbolsGlossary.map(normalizeSymbolEntry).filter((item) => item.symbol || item.name || item.meaning)
        : [],
    glossary: Array.isArray(topic.glossary) ? topic.glossary.map((item) => ({
      word: toTrimmedText(item?.word || item?.term),
      meaning: toTrimmedText(item?.meaning || item?.definition),
    })).filter((item) => item.word || item.meaning) : [],
    keywords: normalizeTextArray(topic.keywords || []),
    mcqs: Array.isArray(topic.mcqs) && topic.mcqs.length ? topic.mcqs.map(normalizeMcqQuestion).filter((item) => item.question) : Array.isArray(questions.mcqs) ? questions.mcqs.map(normalizeMcqQuestion).filter((item) => item.question) : Array.isArray(questions.mcq) ? questions.mcq.map(normalizeMcqQuestion).filter((item) => item.question) : [],
    fillInTheBlanks: Array.isArray(topic.fillInTheBlanks) && topic.fillInTheBlanks.length ? topic.fillInTheBlanks.map(normalizeFibQuestion).filter((item) => item.question) : Array.isArray(questions.fillInTheBlanks) ? questions.fillInTheBlanks.map(normalizeFibQuestion).filter((item) => item.question) : Array.isArray(questions.fib) ? questions.fib.map(normalizeFibQuestion).filter((item) => item.question) : [],
    qna: Array.isArray(topic.qna) && topic.qna.length ? topic.qna.map(normalizeQaQuestion).filter((item) => item.question) : Array.isArray(questions.qna) ? questions.qna.map(normalizeQaQuestion).filter((item) => item.question) : Array.isArray(questions.qa) ? questions.qa.map(normalizeQaQuestion).filter((item) => item.question) : [],
  }
}

function normalizeChapterEntry(chapter = {}, index = 0, sourceFile = '') {
  const questions = chapter.questions || chapter.questionBank || {}
  const divisions = Array.isArray(chapter.topics) && chapter.topics.length
    ? chapter.topics
    : Array.isArray(chapter.divisions) && chapter.divisions.length
      ? chapter.divisions
      : []
  return {
    chapterNumber: toTrimmedText(chapter.chapterNumber || chapter.number || `${index + 1}`),
    title: toTrimmedText(chapter.title || chapter.chapterName || `Chapter ${index + 1}`),
    chapterType: toTrimmedText(chapter.chapterType || chapter.contentType || 'Lesson') || 'Lesson',
    startPage: chapter.startPage || null,
    endPage: chapter.endPage || null,
    pageRange: toTrimmedText(chapter.pageRange || ''),
    sourceFile: toTrimmedText(chapter.sourceFile || sourceFile || ''),
    rawText: toTrimmedText(chapter.rawText || chapter.originalContent || chapter.text || chapter.summary || ''),
    poemText: toTrimmedText(chapter.poemText || chapter.poemOriginal || ''),
    requiresDiagram: Boolean(chapter.requiresDiagram),
    solvedExamples: Array.isArray(chapter.solvedExamples) ? chapter.solvedExamples.map(normalizeSolvedExample).filter((item) => item.problemStatement || item.finalAnswer || item.explanation) : [],
    topics: divisions.map(normalizeTopicEntry).filter((item) => item.topicName || item.originalContent || item.summary || item.poemText),
    symbolsFound: Array.isArray(chapter.symbolsFound) ? chapter.symbolsFound.map(normalizeSymbolEntry).filter((item) => item.symbol || item.name || item.meaning) : [],
    mcqs: Array.isArray(chapter.mcqs) && chapter.mcqs.length ? chapter.mcqs.map(normalizeMcqQuestion).filter((item) => item.question) : Array.isArray(questions.mcqs) ? questions.mcqs.map(normalizeMcqQuestion).filter((item) => item.question) : Array.isArray(questions.mcq) ? questions.mcq.map(normalizeMcqQuestion).filter((item) => item.question) : [],
    fillInTheBlanks: Array.isArray(chapter.fillInTheBlanks) && chapter.fillInTheBlanks.length ? chapter.fillInTheBlanks.map(normalizeFibQuestion).filter((item) => item.question) : Array.isArray(questions.fillInTheBlanks) ? questions.fillInTheBlanks.map(normalizeFibQuestion).filter((item) => item.question) : Array.isArray(questions.fib) ? questions.fib.map(normalizeFibQuestion).filter((item) => item.question) : [],
    qna: Array.isArray(chapter.qna) && chapter.qna.length ? chapter.qna.map(normalizeQaQuestion).filter((item) => item.question) : Array.isArray(questions.qna) ? questions.qna.map(normalizeQaQuestion).filter((item) => item.question) : Array.isArray(questions.qa) ? questions.qa.map(normalizeQaQuestion).filter((item) => item.question) : [],
  }
}

function normalizeExtractionPayload(payload, model, sourceFile = '') {
  const chapters = Array.isArray(payload.chapters) ? payload.chapters : []
  const symbolsFound = Array.isArray(payload.symbolsFound)
    ? payload.symbolsFound
    : Array.isArray(payload.symbolsGlossary)
      ? payload.symbolsGlossary
      : []
  const keepSparseChapters = !looksLikeFrontMatterSourceFile(sourceFile)
  const normalizedChapters = chapters.map((chapter, index) => normalizeChapterEntry(chapter, index, sourceFile)).filter((chapter) => {
    if (
      chapter.rawText
      || chapter.poemText
      || chapter.topics.length
      || chapter.solvedExamples.length
      || chapter.symbolsFound.length
    ) {
      return true
    }

    return keepSparseChapters
  })

  if (!normalizedChapters.length && keepSparseChapters && String(sourceFile || '').trim()) {
    normalizedChapters.push(createSparseChapterFallback(sourceFile))
  }

  return {
    extractionType: String(payload.extractionType || 'chapter-structured-academic-extraction'),
    model,
    skippedFrontMatter: normalizeTextArray(payload.skippedFrontMatter || []),
    warnings: normalizeTextArray(payload.warnings || []),
    symbolsFound: symbolsFound.map(normalizeSymbolEntry).filter((item) => item.symbol || item.name || item.meaning),
    chapters: normalizedChapters,
    rawResponse: toTrimmedText(payload.rawResponse || ''),
  }
}

function buildExtractionPrompt({ publication, resource, sourceFile = '' }) {
  return `
You are the extraction layer for ANSIRK, an India-first school ERP and learning platform.

Goal:
- Extract only academic source content from the uploaded file.
- Treat the uploaded PDF/DOC/image as one chapter unit unless the file clearly contains multiple full chapters.
- Do not split a single chapter into textbook micro-topics like 1.1, 1.1.1, 1.1.2.
- Prefer one consolidated chapter object per uploaded file. If the file clearly contains multiple full chapters, only then create multiple chapter objects.
- Preserve original wording, order, and verse structure as much as possible.
- Keep internal subheadings inside the chapter text instead of turning them into many separate topic cards.
- For each normal chapter, keep the topics array broad and chapter-level. Do not create tiny textbook subtopics unless the file truly contains separate standalone chapters.
- Do not skip a short or compact chapter just because it has fewer pages.
- Skip non-academic front matter such as covers, ads, acknowledgements, indexes, repeated title pages, blank pages, and decorative pages.
- If this source came from a ZIP bundle, process only the current file named below and record that file name in the returned chapter data.

Do NOT:
- Do not summarize the chapter.
- Do not generate new questions or practice material.
- If the document contains a Part 2 practice section, extract the MCQ, FILL IN THE BLANKS, and QUESTION AND ANSWERS blocks exactly as written.
- Preserve the question text, answer text, and keyword text from the document.
- If an answer is missing from the source, leave it blank instead of inventing one.
- Do not rewrite poems, padhyas, slokas, verses, or prose.
- Do not solve textbook exercises.

Return JSON only with this exact top-level shape:
{
  "extractionType": "chapter-structured-academic-extraction",
  "skippedFrontMatter": ["short labels of skipped sections"],
  "warnings": ["any limitations or uncertainties"],
  "symbolsFound": [
    { "symbol": "∴", "name": "Therefore", "pronunciation": "therefore", "meaning": "used to show a conclusion" }
  ],
  "chapters": [
    {
      "chapterNumber": "1",
      "title": "chapter title exactly as detected",
      "chapterType": "Lesson|Poem|Prose|Math|Activity|Exercise",
      "startPage": 1,
      "endPage": 12,
      "pageRange": "1-12",
      "sourceFile": "source file name",
      "rawText": "full extracted chapter text",
      "poemText": "original poem or verse text if present, otherwise empty string",
      "requiresDiagram": false,
      "solvedExamples": [
        {
          "problemStatement": "problem text",
          "formula": "formula or rule if present",
          "steps": ["step 1", "step 2"],
          "finalAnswer": "final answer"
        }
      ],
      "symbolsFound": [
        { "symbol": "∴", "name": "Therefore", "pronunciation": "therefore", "meaning": "used to show a conclusion" }
      ],
      "topics": [
        {
          "topicNumber": "1",
          "topicName": "broad chapter-level topic",
          "contentType": "concept|poem|prose|exercise|diagram_based|example|activity",
          "originalContent": "exact extracted text for the topic",
          "poemText": "exact poem text if the topic is a poem, otherwise empty string",
          "requiresDiagram": false,
          "solvedExamples": [],
          "symbolsFound": [],
          "keywords": ["keyword 1", "keyword 2"],
          "glossary": [
            { "word": "word", "meaning": "simple meaning" }
          ],
          "summary": "",
          "mcqs": [
            {
              "question": "question text",
              "options": ["option A", "option B", "option C", "option D"],
              "answer": "option B",
              "correctAnswer": "option B",
              "correctOption": 1,
              "explanation": "",
              "keywords": [],
              "source": "extracted_with_answer"
            }
          ],
          "fillInTheBlanks": [
            {
              "question": "question with ___ blank",
              "answer": "exact answer",
              "hint": "",
              "keywords": [],
              "source": "extracted_with_answer"
            }
          ],
          "qna": [
            {
              "question": "question text",
              "answer": "model answer",
              "modelAnswer": "model answer",
              "keywords": ["keyword 1", "keyword 2"],
              "marks": 0,
              "source": "extracted_with_answer"
            }
          ]
        }
      ]
    }
  ]
}
`.trim()
}

async function requestGeminiContent({ publication, resource, apiKey, model, parts, sourceFile = '' }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
  const geminiResponse = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts,
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 20000,
        responseMimeType: 'application/json',
      },
    }),
  })

  const result = await geminiResponse.json().catch(() => null)

  if (!geminiResponse.ok) {
    const message = result?.error?.message || `Gemini extraction failed with status ${geminiResponse.status}.`
    throw new Error(sourceFile ? `${sourceFile}: ${message}` : message)
  }

  const text = result?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim()

  if (!text) {
    throw new Error(sourceFile ? `${sourceFile}: Gemini returned no extractable text.` : 'Gemini returned no extractable text.')
  }

  return normalizeExtractionPayload(parseGeminiJson(text), model, sourceFile)
}

async function requestGeminiExtraction({ publication, resource, apiKey, model, parts, sourceFile = '' }) {
  const models = Array.from(new Set([model, ...GEMINI_MODEL_FALLBACKS].filter(Boolean)))
  let lastError = null

  for (const candidateModel of models) {
    try {
      return await requestGeminiContent({
        publication,
        resource,
        apiKey,
        model: candidateModel,
        parts,
        sourceFile,
      })
    } catch (error) {
      lastError = error
      if (!shouldRetryWithNextModel(error)) break
    }
  }

  throw lastError || new Error('Gemini extraction failed.')
}

function inlineSourceParts({ contentType, base64Data, publication, resource, sourceFile }) {
  return [
    {
      inlineData: {
        mimeType: contentType,
        data: base64Data,
      },
    },
    {
      text: buildExtractionPrompt({ publication, resource, sourceFile }),
    },
  ]
}

function textSourceParts({ sourceText, publication, resource, sourceFile }) {
  return [
    {
      text: `${buildExtractionPrompt({ publication, resource, sourceFile })}

SOURCE TEXT EXTRACTED FROM THE UPLOADED DOCUMENT:
${sourceText}`,
    },
  ]
}

async function extractTextFromDocx(arrayBuffer) {
  const result = await mammoth.extractRawText({ arrayBuffer })
  return {
    text: result.value || '',
    warnings: (result.messages || []).map((message) => message.message || String(message)).filter(Boolean),
  }
}

async function extractSourceArrayBuffer({ publication, resource, apiKey, model, arrayBuffer, contentType, sourceFile = '' }) {
  const fileName = sourceFile || resource.name || ''

  if (isDocxSource(fileName, contentType)) {
    const { text, warnings } = await extractTextFromDocx(arrayBuffer)

    if (!text.trim()) {
      throw new Error(sourceFile ? `${sourceFile}: DOCX did not contain extractable text.` : 'DOCX did not contain extractable text.')
    }

    if (looksLikeTemplateDocumentText(text)) {
      return parseTemplateExtractionWithGemini(text, apiKey, model, sourceFile, warnings, (message) => {
        if (message) console.info(message)
      }).then((extraction) => ({
        ...extraction,
        warnings: [
          ...warnings.map((warning) => sourceFile ? `${sourceFile}: ${warning}` : warning),
          ...extraction.warnings,
        ],
      }))
    }

    const extraction = await requestGeminiExtraction({
      publication,
      resource,
      apiKey,
      model,
      sourceFile,
      parts: textSourceParts({
        sourceText: text,
        publication,
        resource,
        sourceFile,
      }),
    })

    return {
      ...extraction,
      warnings: [
        ...warnings.map((warning) => sourceFile ? `${sourceFile}: ${warning}` : warning),
        ...extraction.warnings,
      ],
    }
  }

  if (isTextSource(fileName, contentType)) {
    const text = new TextDecoder('utf-8').decode(arrayBuffer)

    if (!text.trim()) {
      throw new Error(sourceFile ? `${sourceFile}: text file is empty.` : 'Text file is empty.')
    }

    if (looksLikeTemplateDocumentText(text)) {
      return parseTemplateExtractionWithGemini(text, apiKey, model, sourceFile)
    }

    return requestGeminiExtraction({
      publication,
      resource,
      apiKey,
      model,
      sourceFile,
      parts: textSourceParts({
        sourceText: text,
        publication,
        resource,
        sourceFile,
      }),
    })
  }

  return requestGeminiExtraction({
    publication,
    resource,
    apiKey,
    model,
    sourceFile,
    parts: inlineSourceParts({
      contentType,
      base64Data: arrayBufferToBase64(arrayBuffer),
      publication,
      resource,
      sourceFile,
    }),
  })
}

async function extractZipResourceContent({ publication, resource, apiKey, model, arrayBuffer }) {
  const zip = await JSZip.loadAsync(arrayBuffer)
  const entries = Object.values(zip.files)
    .filter((entry) => !entry.dir)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))

  const extractableEntries = entries.filter((entry) => isExtractableZipEntry(entry.name))
  const skippedEntries = entries.filter((entry) => !isExtractableZipEntry(entry.name)).map((entry) => entry.name)

  if (!extractableEntries.length) {
    throw new Error('ZIP file does not contain any extractable PDF, image, or document files.')
  }

  const combined = {
    extractionType: 'chapter-structured-academic-extraction',
    model,
    skippedFrontMatter: [],
    warnings: [
      `ZIP bundle extracted locally before Gemini processing: ${resource.name}`,
      ...(skippedEntries.length ? [`Skipped unsupported ZIP entries: ${skippedEntries.join(', ')}`] : []),
    ],
    symbolsFound: [],
    chapters: [],
    rawResponse: '',
  }

  for (const entry of extractableEntries) {
    const entryBuffer = await entry.async('arraybuffer')
    const entryExtraction = await extractSourceArrayBuffer({
      publication,
      resource,
      apiKey,
      model,
      contentType: mimeTypeFromFileName(entry.name),
      arrayBuffer: entryBuffer,
      sourceFile: entry.name,
    })

    combined.skippedFrontMatter.push(
      ...entryExtraction.skippedFrontMatter.map((item) => `${entry.name}: ${item}`),
    )
    combined.warnings.push(...entryExtraction.warnings)
    combined.symbolsFound.push(...entryExtraction.symbolsFound)
    combined.chapters.push(
      ...entryExtraction.chapters.map((chapter, index) => ({
        ...chapter,
        chapterNumber: chapter.chapterNumber || String(combined.chapters.length + index + 1),
        sourceFile: chapter.sourceFile || entry.name,
      })),
    )
  }

  return combined
}

export async function extractPublicationResourceContent({ publication, resource, apiKey, model = PUBLICATION_GEMINI_MODEL }) {
  const trimmedApiKey = apiKey.trim()

  if (!trimmedApiKey) {
    throw new Error('Gemini API key is missing. Add it in the extraction panel before running task 3.')
  }

  if (!resource.url) {
    throw new Error('This resource does not have a Firebase Storage URL to extract from.')
  }

  const response = await fetch(resource.url)
  if (!response.ok) {
    throw new Error(`Could not read uploaded source file. Firebase Storage returned ${response.status}.`)
  }

  const contentType = resource.contentType || response.headers.get('content-type') || 'application/pdf'
  const arrayBuffer = await response.arrayBuffer()

  if (isZipResource(resource, contentType)) {
    return extractZipResourceContent({
      publication,
      resource,
      apiKey: trimmedApiKey,
      model,
      arrayBuffer,
    })
  }

  return extractSourceArrayBuffer({
    publication,
    resource,
    apiKey: trimmedApiKey,
    model,
    contentType: mimeTypeFromFileName(resource.name, contentType),
    arrayBuffer,
  })
}
