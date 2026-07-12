import { firebaseConfig } from '../lib/firebase'
import { PUBLICATION_GEMINI_MODEL } from './publicationsRepository'
import { getStoredGeminiApiKey } from './geminiExtractionService'

const CONFIGURED_GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || firebaseConfig.apiKey || ''

function trimJsonFence(value = '') {
  return String(value)
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()
}

function parseJsonResponse(text = '') {
  const cleaned = trimJsonFence(text)
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new Error('Gemini returned a non-JSON generation response.')
  }
}

export function getStoredPublicationGenerationGeminiApiKey() {
  return String(getStoredGeminiApiKey() || CONFIGURED_GEMINI_API_KEY || '').trim()
}

function toPlainText(value = '') {
  return String(value || '').trim()
}

function normalizeStringList(value = []) {
  return Array.isArray(value) ? value.map((item) => toPlainText(item)).filter(Boolean) : []
}

function normalizeObjectList(value = [], mapper) {
  return Array.isArray(value) ? value.map(mapper).filter((item) => Object.values(item || {}).some(Boolean)) : []
}

function getNestedQuestionList(source = {}, questionType = 'mcqs') {
  if (!source || typeof source !== 'object') return []

  const directList = Array.isArray(source?.[questionType]) ? source[questionType] : []
  if (directList.length) return directList

  const questionsContainer = source?.questions || source?.questionBank || {}
  if (questionType === 'mcqs') {
    return Array.isArray(questionsContainer?.mcqs)
      ? questionsContainer.mcqs
      : Array.isArray(questionsContainer?.mcq)
        ? questionsContainer.mcq
        : Array.isArray(source?.mcqQuestions)
          ? source.mcqQuestions
          : []
  }

  if (questionType === 'fillInTheBlanks') {
    return Array.isArray(questionsContainer?.fillInTheBlanks)
      ? questionsContainer.fillInTheBlanks
      : Array.isArray(questionsContainer?.fib)
        ? questionsContainer.fib
        : Array.isArray(source?.fibQuestions)
          ? source.fibQuestions
          : []
  }

  if (questionType === 'qna') {
    return Array.isArray(questionsContainer?.qna)
      ? questionsContainer.qna
      : Array.isArray(questionsContainer?.qa)
        ? questionsContainer.qa
        : Array.isArray(source?.qaQuestions)
          ? source.qaQuestions
          : []
  }

  return directList
}

function normalizePadarthaalu(items = []) {
  return normalizeObjectList(items, (item) => ({
    word: toPlainText(item?.word || item?.term || item?.text),
    meaning: toPlainText(item?.meaning || item?.definition),
  }))
}

function normalizeSolvedSteps(value = []) {
  return Array.isArray(value)
    ? value.map((step) => toPlainText(step)).filter(Boolean)
    : toPlainText(value)
}

function normalizeGeneratedQuestionList(items = [], type = 'ai_generated') {
  return Array.isArray(items)
    ? items.map((item) => ({
        ...item,
        source: toPlainText(item?.source) || type,
      })).filter((item) => Object.values(item || {}).some(Boolean))
    : []
}

function normalizeGeneratedTopic(topic = {}, index = 0) {
  const mcqItems = getNestedQuestionList(topic, 'mcqs')
  const fibItems = getNestedQuestionList(topic, 'fillInTheBlanks')
  const qnaItems = getNestedQuestionList(topic, 'qna')

  const mcqs = Array.isArray(mcqItems) ? mcqItems.map((item) => ({
    question: toPlainText(item?.question),
    options: Array.isArray(item?.options)
      ? item.options.map((option) => toPlainText(option)).filter(Boolean)
      : normalizeStringList([item?.option1, item?.option2, item?.option3, item?.option4, item?.option5]),
    answer: toPlainText(item?.answer || item?.correctAnswer),
    explanation: toPlainText(item?.explanation),
    marks: Number(item?.marks ?? 1),
    source: toPlainText(item?.source) || 'ai_generated',
    correctOption: (() => {
      const answer = toPlainText(item?.answer || item?.correctAnswer)
      const options = Array.isArray(item?.options)
        ? item.options.map((option) => toPlainText(option)).filter(Boolean)
        : normalizeStringList([item?.option1, item?.option2, item?.option3, item?.option4, item?.option5])
      const matchedIndex = answer ? options.findIndex((option) => option === answer) : -1
      if (matchedIndex >= 0) return matchedIndex
      const numericCorrectOption = Number(item?.correctOption)
      return Number.isInteger(numericCorrectOption) ? numericCorrectOption : 0
    })(),
  })).filter((item) => item.question || item.answer) : []

  const fillInTheBlanks = Array.isArray(fibItems) ? fibItems.map((item) => ({
    question: toPlainText(item?.question),
    answer: toPlainText(item?.answer),
    hint: toPlainText(item?.hint),
    keywords: Array.isArray(item?.keywords) ? item.keywords.map((keyword) => toPlainText(keyword)).filter(Boolean) : [],
    marks: Number(item?.marks ?? 1),
    source: toPlainText(item?.source) || 'ai_generated',
  })).filter((item) => item.question || item.answer) : []

  const qna = Array.isArray(qnaItems) ? qnaItems.map((item) => ({
    question: toPlainText(item?.question),
    modelAnswer: toPlainText(item?.modelAnswer || item?.answer),
    answer: toPlainText(item?.modelAnswer || item?.answer),
    keywords: Array.isArray(item?.keywords) ? item.keywords.map((keyword) => toPlainText(keyword)).filter(Boolean) : [],
    answerType: toPlainText(item?.answerType || 'short') || 'short',
    marks: Number(item?.marks ?? 2),
    source: toPlainText(item?.source) || 'ai_generated',
  })).filter((item) => item.question || item.answer) : []

  return {
    topicNumber: toPlainText(topic?.topicNumber) || `${index + 1}`,
    topicName: toPlainText(topic?.topicName || topic?.title) || `Topic ${index + 1}`,
    contentType: toPlainText(topic?.contentType) || 'Lesson',
    requiresDiagram: Boolean(topic?.requiresDiagram),
    originalContent: toPlainText(topic?.originalContent),
    summary: toPlainText(topic?.summary),
    poemText: toPlainText(topic?.poemText || topic?.poemOriginal),
    poemMeaning: toPlainText(topic?.poemMeaning || topic?.poemSummary),
    stanzaBreakdown: Array.isArray(topic?.stanzaBreakdown) ? topic.stanzaBreakdown.map((item) => ({
      text: toPlainText(item?.text),
      meaning: toPlainText(item?.meaning),
    })).filter((item) => item.text || item.meaning) : [],
    padarthaalu: Array.isArray(topic?.padarthaalu) ? topic.padarthaalu.map((item) => ({
      word: toPlainText(item?.word || item?.term || item?.text),
      meaning: toPlainText(item?.meaning || item?.definition),
    })).filter((item) => item.word || item.meaning) : [],
    glossary: Array.isArray(topic?.glossary) ? topic.glossary.map((item) => ({
      term: toPlainText(item?.term || item?.word),
      meaning: toPlainText(item?.meaning),
    })).filter((item) => item.term || item.meaning) : [],
    symbolsGlossary: Array.isArray(topic?.symbolsGlossary) ? topic.symbolsGlossary.map((item) => ({
      symbol: toPlainText(item?.symbol),
      name: toPlainText(item?.name),
      pronunciation: toPlainText(item?.pronunciation),
      meaning: toPlainText(item?.meaning),
    })).filter((item) => item.symbol || item.name || item.meaning) : [],
    keywords: normalizeStringList(topic?.keywords),
    mathSolutions: Array.isArray(topic?.mathSolutions) ? topic.mathSolutions.map((item) => ({
      question: toPlainText(item?.question),
      formula: toPlainText(item?.formula),
      steps: Array.isArray(item?.steps) ? item.steps.map((step) => toPlainText(step)).filter(Boolean) : normalizeSolvedSteps(item?.steps),
      finalAnswer: toPlainText(item?.finalAnswer),
      source: toPlainText(item?.source) || 'ai_generated',
    })).filter((item) => item.question || item.finalAnswer) : [],
    matchTheFollowing: Array.isArray(topic?.matchTheFollowing) ? topic.matchTheFollowing.map((item) => ({
      leftItems: normalizeStringList(item?.leftItems),
      rightItems: normalizeStringList(item?.rightItems),
      correctPairs: Array.isArray(item?.correctPairs) ? item.correctPairs : [],
      source: toPlainText(item?.source) || 'ai_generated',
    })).filter((item) => item.leftItems.length || item.rightItems.length) : [],
    questions: {
      mcq: mcqs,
      fib: fillInTheBlanks,
      qa: qna,
    },
    mcqs,
    fillInTheBlanks,
    qna,
    notes: normalizeStringList(topic?.notes),
  }
}

function flattenTopicQuestions(topics = [], key = '') {
  return Array.isArray(topics)
    ? topics.flatMap((topic) => Array.isArray(topic?.[key]) ? topic[key] : [])
    : []
}

function dedupeBySerializedKey(items = [], keySelector = (item) => JSON.stringify(item)) {
  const seen = new Set()
  return Array.isArray(items)
    ? items.filter((item) => {
        const key = keySelector(item)
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })
    : []
}

function mergeTextPieces(...pieces) {
  const flattened = pieces.flatMap((piece) => (Array.isArray(piece) ? piece : [piece]))
  return Array.from(
    new Set(flattened.map((piece) => toPlainText(piece)).filter(Boolean)),
  ).join('\n\n').trim()
}

function mergeQuestionArrays(topics = [], key = '') {
  return Array.isArray(topics)
    ? topics.flatMap((topic) => Array.isArray(topic?.[key]) ? topic[key] : [])
    : []
}

function buildChapterSourceText(chapter = {}) {
  const parts = []
  const pushPart = (value) => {
    const text = toPlainText(value)
    if (text) parts.push(text)
  }

  pushPart(chapter.rawText)
  pushPart(chapter.title)
  pushPart(chapter.poemText)
  pushPart(chapter.poemMeaning)
  pushPart(chapter.summary)
  pushPart(Array.isArray(chapter.keywords) ? chapter.keywords.join(', ') : '')
  pushPart(Array.isArray(chapter.glossary) ? chapter.glossary.map((item) => `${item.term || item.word || ''}: ${item.meaning || ''}`).join('\n') : '')
  pushPart(Array.isArray(chapter.symbolsGlossary) ? chapter.symbolsGlossary.map((item) => `${item.symbol || ''} ${item.name || ''} ${item.meaning || ''}`).join('\n') : '')
  pushPart(Array.isArray(chapter.questions?.mcq) ? chapter.questions.mcq.map((item) => [
    item.question || '',
    Array.isArray(item.options) ? item.options.map((option, index) => `${String.fromCharCode(65 + index)}) ${option}`).join('\n') : '',
    item.answer || item.correctAnswer || '',
    item.explanation || '',
  ].join('\n')).join('\n\n') : '')
  pushPart(Array.isArray(chapter.questions?.fib) ? chapter.questions.fib.map((item) => [
    item.question || '',
    item.answer || '',
    item.hint || '',
  ].join('\n')).join('\n\n') : '')
  pushPart(Array.isArray(chapter.questions?.qa) ? chapter.questions.qa.map((item) => [
    item.question || '',
    item.answer || item.modelAnswer || '',
    Array.isArray(item.keywords) ? item.keywords.join(', ') : '',
  ].join('\n')).join('\n\n') : '')
  pushPart(Array.isArray(chapter.mcqs) ? chapter.mcqs.map((item) => [
    item.question || '',
    Array.isArray(item.options) ? item.options.map((option, index) => `${String.fromCharCode(65 + index)}) ${option}`).join('\n') : '',
    item.answer || item.correctAnswer || '',
    item.explanation || '',
  ].join('\n')).join('\n\n') : '')
  pushPart(Array.isArray(chapter.fillInTheBlanks) ? chapter.fillInTheBlanks.map((item) => [
    item.question || '',
    item.answer || '',
    item.hint || '',
  ].join('\n')).join('\n\n') : '')
  pushPart(Array.isArray(chapter.qna) ? chapter.qna.map((item) => [
    item.question || '',
    item.answer || item.modelAnswer || '',
    Array.isArray(item.keywords) ? item.keywords.join(', ') : '',
  ].join('\n')).join('\n\n') : '')
  pushPart(Array.isArray(chapter.solvedExamples) ? chapter.solvedExamples.map((item) => [
    item.problemStatement || item.question || '',
    item.formula || '',
    Array.isArray(item.steps) ? item.steps.join(' ') : item.steps || '',
    item.finalAnswer || '',
  ].join(' ')).join('\n') : '')

  return Array.from(new Set(parts)).join('\n\n').trim()
}

function buildGenerationPrompt({ publication, chapter, sourceText }) {
  const grade = String(publication.targetClass || '7')
  const isLowerPrimary = ['LKG', 'UKG', 'Preschool', '1', '2', '3'].includes(grade)
  const isUpperPrimary = ['4', '5', '6'].includes(grade)
  const gradeGuidance = isLowerPrimary
    ? `Grade ${grade} — use extremely simple words, one line answers, and very easy MCQs.`
    : isUpperPrimary
      ? `Grade ${grade} — use clear primary-school language, short explanations, and moderate questions.`
      : `Grade ${grade} — use proper academic terminology, deeper questions, and fuller explanations.`

  return `
You are generating the ANSIRK chapter learning pack from one extracted chapter text.

CRITICAL RULES:
- Return JSON only.
- Do not stop early.
- Treat this as one chapter with multiple broad topics when needed.
- Do not split the chapter into 1.1 / 1.1.1 / 1.1.2 style micro-topics unless the content truly demands a second-level breakdown.
- Internal subheadings are for understanding; fold them into broad topic groups instead of creating one topic per subheading.
- Return 2-8 broad topic objects when the chapter naturally contains multiple major concepts. Return only 1 topic if the chapter is truly a single concept.
- Each topic should represent a meaningful concept cluster. Avoid tiny paragraph-level topic cards.
- Example: a chapter on living organisms may have broad topics like animals, plants, birds, fish, and fungi. Only break animals further into forest animals, domestic animals, desert animals, or similar groups when that classification is genuinely important for the chapter.
- Generate the minimum question counts for the chapter as a whole, but distribute them across the broad topics so each major topic gets its own set of questions.
- If extracted textbook questions already exist on the chapter or topic, preserve them and carry them through unchanged before adding any extra AI-generated questions.
- Keep the source language and poem language unchanged unless the chapter is English learning content.
- For poems, padhyams, slokas, dohas, ghazals, kavithas, or verse content: preserve exact line breaks and wording.
- For math/science content: include teacher-style explanation and worked examples.
- If the source text contains an exercise section, part two questions, question bank, review questions, or end-of-chapter questions, extract those questions first before creating any new questions.
- Keep question groups attached to the topic they belong to. Do not mix questions from different topic sections together.
- Preserve question wording exactly when the question exists in the source text.
- If an answer is present in the source text, mark that question as extracted_with_answer.
- If the question exists in the source text but the answer is missing, generate the answer and mark it extracted_generated_answer.
- Only after the textbook questions have been mapped should you add ai_generated practice questions.
- Do not collapse all questions into one chapter-wide bucket if topic-level grouping is possible.
- Put questions directly into each topic's mcqs, fillInTheBlanks, and qna arrays. Do not wrap them in a separate questions object.
- Use these three source labels exactly:
  - "extracted_with_answer"
  - "extracted_generated_answer"
  - "ai_generated"

Publication context:
- Title: ${publication.name}
- Publisher: ${publication.publisher}
- Syllabus: ${publication.syllabus}
- Grade/Class: ${grade}
- State: ${publication.state}
- First/local language: ${publication.firstLanguage}
- Display language: ${publication.language}
- Subject: ${chapter.subjectName || ''}
- Chapter: ${chapter.title || chapter.chapterNumber || ''}
- Chapter Type: ${chapter.chapterType || 'Lesson'}

GRADE GUIDANCE:
${gradeGuidance}

SOURCE CHAPTER TEXT:
${sourceText}

REQUIRED OUTPUT SHAPE:
{
  "chapterType": "Lesson",
  "keywords": ["keyword 1", "keyword 2"],
  "symbolsGlossary": [
    { "symbol": "∴", "name": "Therefore", "pronunciation": "therefore", "meaning": "used to show a conclusion" }
  ],
  "mathSolutions": [
    { "question": "problem text", "formula": "formula used", "steps": ["Step 1", "Step 2"], "finalAnswer": "answer with units", "source": "ai_generated" }
  ],
  "notes": ["short revision note 1", "short revision note 2"],
  "topics": [
    {
      "topicNumber": "1",
      "topicName": "Broad chapter-level topic name",
      "contentType": "Lesson|Poem|Prose|Exercise|Diagram Based|Math|Activity",
      "requiresDiagram": false,
      "originalContent": "exact extracted content or rewritten clean topic text",
      "summary": "teacher-style explanation for this topic",
      "poemText": "",
      "poemMeaning": "",
      "stanzaBreakdown": [{ "text": "line or stanza", "meaning": "simple meaning" }],
      "padarthaalu": [{ "word": "word", "meaning": "simple meaning" }],
      "glossary": [{ "term": "word", "meaning": "grade appropriate meaning" }],
      "symbolsGlossary": [{ "symbol": "∴", "name": "Therefore", "pronunciation": "therefore", "meaning": "used to show a conclusion" }],
      "mathSolutions": [{ "question": "math question", "formula": "formula", "steps": ["Step 1"], "finalAnswer": "answer", "source": "ai_generated" }],
      "mcqs": [
        { "question": "question", "options": ["A", "B", "C", "D"], "answer": "B", "correctOption": 0, "explanation": "why", "marks": 1, "source": "ai_generated" }
      ],
      "fillInTheBlanks": [
        { "question": "The sun is ___", "answer": "hot", "hint": "ho...", "marks": 1, "source": "ai_generated" }
      ],
      "qna": [
        { "question": "question text", "answer": "model answer", "modelAnswer": "model answer", "keywords": ["keyword"], "answerType": "short", "marks": 2, "source": "ai_generated" }
      ],
      "matchTheFollowing": [
        { "leftItems": ["A", "B"], "rightItems": ["1", "2"], "correctPairs": [[0,1],[1,0]], "source": "ai_generated" }
      ]
    }
  ]
}

QUESTION COUNT RULES:
- Generate 20 MCQ, 20 fill-in-the-blanks, and 10 Q&A per chapter minimum.
- Spread those questions across the broad topics. Do not put all questions into one topic unless the chapter truly has only one topic.
- If the chapter is long or complex, you may go higher.
- Use a mix of extracted_with_answer, extracted_generated_answer, and ai_generated items.
- Write plausible options.
- Keep MCQs topic-relevant.
- For MCQ, set correctOption to the zero-based index of the correct option.
- For low grades, use simple wording.
- For higher grades, test understanding and application.
- For each Q&A, include 5-8 scoring keywords.
- For Math/Science, make solved examples and formula notes explicit.
`.trim()
}

function mergeGeneratedTopics(topics = [], chapter = {}, parsed = {}, sourceText = '') {
  const normalizedTopics = Array.isArray(topics) ? topics : []
  const fallbackSummary = toPlainText(parsed.summary || chapter.summary || '')
  const fallbackPoemText = toPlainText(parsed.poemText || parsed.poemOriginal || chapter.poemText || '')
  const fallbackPoemMeaning = toPlainText(parsed.poemMeaning || parsed.poemSummary || chapter.poemMeaning || '')
  const fallbackKeywords = normalizeStringList([
    ...(Array.isArray(parsed.keywords) ? parsed.keywords : []),
    ...(Array.isArray(chapter.keywords) ? chapter.keywords : []),
  ])

  if (!normalizedTopics.length) {
    const parsedQuestions = parsed && typeof parsed === 'object' ? (parsed.questions || parsed.questionBank || {}) : {}
    return [normalizeGeneratedTopic({
      topicNumber: '1',
      topicName: chapter.title || parsed.chapterName || 'Chapter Content',
      contentType: chapter.chapterType || parsed.chapterType || 'Lesson',
      requiresDiagram: Boolean(parsed.requiresDiagram || chapter.requiresDiagram),
      originalContent: sourceText || chapter.rawText || '',
      summary: fallbackSummary,
      poemText: fallbackPoemText,
      poemMeaning: fallbackPoemMeaning,
      stanzaBreakdown: Array.isArray(parsed.stanzaBreakdown) ? parsed.stanzaBreakdown : [],
      padarthaalu: Array.isArray(parsed.padarthaalu) ? parsed.padarthaalu : [],
      glossary: Array.isArray(parsed.glossary) ? parsed.glossary : [],
      symbolsGlossary: Array.isArray(parsed.symbolsGlossary) ? parsed.symbolsGlossary : [],
      keywords: fallbackKeywords,
      mathSolutions: Array.isArray(parsed.mathSolutions) ? parsed.mathSolutions : [],
      mcqs: getNestedQuestionList(parsed, 'mcqs').length ? getNestedQuestionList(parsed, 'mcqs') : getNestedQuestionList(parsedQuestions, 'mcqs'),
      fillInTheBlanks: getNestedQuestionList(parsed, 'fillInTheBlanks').length ? getNestedQuestionList(parsed, 'fillInTheBlanks') : getNestedQuestionList(parsedQuestions, 'fillInTheBlanks'),
      qna: getNestedQuestionList(parsed, 'qna').length ? getNestedQuestionList(parsed, 'qna') : getNestedQuestionList(parsedQuestions, 'qna'),
      matchTheFollowing: Array.isArray(parsed.matchTheFollowing) ? parsed.matchTheFollowing : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    }, 0)]
  }

  return normalizedTopics.map((topic, index) => {
    const topicNumber = toPlainText(topic.topicNumber || `${index + 1}`)
    const originalContent = toPlainText(topic.originalContent || topic.rawText || '')
    return {
      ...topic,
      topicNumber,
      topicName: toPlainText(topic.topicName || topic.title || `Topic ${index + 1}`),
      contentType: toPlainText(topic.contentType || chapter.chapterType || 'Lesson') || 'Lesson',
      requiresDiagram: Boolean(topic.requiresDiagram || parsed.requiresDiagram || chapter.requiresDiagram),
      originalContent: originalContent || (index === 0 ? toPlainText(chapter.rawText || sourceText) : ''),
      summary: toPlainText(topic.summary || fallbackSummary),
      poemText: toPlainText(topic.poemText || topic.poemOriginal || fallbackPoemText),
      poemMeaning: toPlainText(topic.poemMeaning || topic.poemSummary || fallbackPoemMeaning),
      stanzaBreakdown: Array.isArray(topic.stanzaBreakdown) ? topic.stanzaBreakdown : Array.isArray(parsed.stanzaBreakdown) ? parsed.stanzaBreakdown : [],
      padarthaalu: Array.isArray(topic.padarthaalu) ? topic.padarthaalu : Array.isArray(parsed.padarthaalu) ? parsed.padarthaalu : [],
      glossary: Array.isArray(topic.glossary) ? topic.glossary : Array.isArray(parsed.glossary) ? parsed.glossary : [],
      symbolsGlossary: Array.isArray(topic.symbolsGlossary) ? topic.symbolsGlossary : Array.isArray(parsed.symbolsGlossary) ? parsed.symbolsGlossary : [],
      keywords: normalizeStringList([
        ...(Array.isArray(topic.keywords) ? topic.keywords : []),
        ...fallbackKeywords,
      ]),
      mathSolutions: Array.isArray(topic.mathSolutions) ? topic.mathSolutions : Array.isArray(parsed.mathSolutions) ? parsed.mathSolutions : [],
      mcqs: getNestedQuestionList(topic, 'mcqs'),
      fillInTheBlanks: getNestedQuestionList(topic, 'fillInTheBlanks'),
      qna: getNestedQuestionList(topic, 'qna'),
      matchTheFollowing: Array.isArray(topic.matchTheFollowing) ? topic.matchTheFollowing : [],
      notes: normalizeStringList([...(Array.isArray(topic.notes) ? topic.notes : []), ...(Array.isArray(parsed.notes) ? parsed.notes : [])]),
    }
  })
}

function normalizeChapterQuestionBank(items = [], questionType = 'mcqs') {
  if (!Array.isArray(items)) return []

  if (questionType === 'fillInTheBlanks') {
    return items
      .map((item) => ({
        question: toPlainText(item?.question),
        answer: toPlainText(item?.answer),
        hint: toPlainText(item?.hint),
        keywords: Array.isArray(item?.keywords) ? item.keywords.map((keyword) => toPlainText(keyword)).filter(Boolean) : [],
        marks: Number(item?.marks ?? 1),
        source: toPlainText(item?.source) || 'ai_generated',
      }))
      .filter((item) => item.question || item.answer)
  }

  if (questionType === 'qna') {
    return items
      .map((item) => ({
        question: toPlainText(item?.question),
        modelAnswer: toPlainText(item?.modelAnswer || item?.answer),
        answer: toPlainText(item?.modelAnswer || item?.answer),
        keywords: Array.isArray(item?.keywords) ? item.keywords.map((keyword) => toPlainText(keyword)).filter(Boolean) : [],
        answerType: toPlainText(item?.answerType || 'short') || 'short',
        marks: Number(item?.marks ?? 5),
        expectedLength: toPlainText(item?.expectedLength || 'medium') || 'medium',
        source: toPlainText(item?.source) || 'ai_generated',
      }))
      .filter((item) => item.question || item.answer)
  }

  return items
    .map((item) => ({
      question: toPlainText(item?.question),
      options: Array.isArray(item?.options)
        ? item.options.map((option) => toPlainText(option)).filter(Boolean)
        : normalizeStringList([item?.option1, item?.option2, item?.option3, item?.option4, item?.option5]),
      answer: toPlainText(item?.answer || item?.correctAnswer),
      explanation: toPlainText(item?.explanation),
      marks: Number(item?.marks ?? 1),
      source: toPlainText(item?.source) || 'ai_generated',
      correctOption: (() => {
        const answer = toPlainText(item?.answer || item?.correctAnswer)
        const options = Array.isArray(item?.options)
          ? item.options.map((option) => toPlainText(option)).filter(Boolean)
          : normalizeStringList([item?.option1, item?.option2, item?.option3, item?.option4, item?.option5])
        const matchedIndex = answer ? options.findIndex((option) => option === answer) : -1
        if (matchedIndex >= 0) return matchedIndex
        const numericCorrectOption = Number(item?.correctOption)
        return Number.isInteger(numericCorrectOption) ? numericCorrectOption : 0
      })(),
    }))
    .filter((item) => item.question || item.answer)
}

function distributeChapterQuestionBankAcrossTopics(topics = [], chapterQuestions = {}) {
  const topicList = Array.isArray(topics) ? topics.map((topic) => ({ ...topic })) : []
  if (!topicList.length) return topicList

  const assignments = [
    ['mcqs', normalizeChapterQuestionBank(chapterQuestions.mcqs, 'mcqs')],
    ['fillInTheBlanks', normalizeChapterQuestionBank(chapterQuestions.fillInTheBlanks, 'fillInTheBlanks')],
    ['qna', normalizeChapterQuestionBank(chapterQuestions.qna, 'qna')],
  ]

  return topicList.map((topic, index) => {
    const nextTopic = { ...topic }

    assignments.forEach(([key, list]) => {
      const existingList = Array.isArray(nextTopic[key]) ? nextTopic[key] : []
      if (existingList.length || !list.length) return
      if (topicList.some((candidate) => Array.isArray(candidate[key]) && candidate[key].length)) return

      nextTopic[key] = list.filter((_, itemIndex) => itemIndex % topicList.length === index)
    })

    return nextTopic
  })
}

async function requestGeminiGeneration({ publication, chapter, apiKey, model, sourceText }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: buildGenerationPrompt({ publication, chapter, sourceText }),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  })

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Gemini generation failed with status ${response.status}.`)
  }

  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim()
  if (!text) {
    throw new Error('Gemini returned no generation response.')
  }

  const parsed = parseJsonResponse(text)
  const parsedTopics = Array.isArray(parsed.topics) && parsed.topics.length
    ? parsed.topics.map((topic, index) => normalizeGeneratedTopic(topic, index))
    : []
  const parsedQuestionContainer = parsed && typeof parsed === 'object' ? (parsed.questions || parsed.questionBank || {}) : {}
  const chapterLevelQuestions = {
    mcqs: normalizeChapterQuestionBank(
      getNestedQuestionList(parsed, 'mcqs').length ? getNestedQuestionList(parsed, 'mcqs') : getNestedQuestionList(parsedQuestionContainer, 'mcqs'),
      'mcqs',
    ),
    fillInTheBlanks: normalizeChapterQuestionBank(
      getNestedQuestionList(parsed, 'fillInTheBlanks').length ? getNestedQuestionList(parsed, 'fillInTheBlanks') : getNestedQuestionList(parsedQuestionContainer, 'fillInTheBlanks'),
      'fillInTheBlanks',
    ),
    qna: normalizeChapterQuestionBank(
      getNestedQuestionList(parsed, 'qna').length ? getNestedQuestionList(parsed, 'qna') : getNestedQuestionList(parsedQuestionContainer, 'qna'),
      'qna',
    ),
  }

  let topics = parsedTopics.length
    ? mergeGeneratedTopics(parsedTopics, chapter, parsed, sourceText)
    : [normalizeGeneratedTopic({
        topicNumber: '1',
        topicName: chapter.title || parsed.chapterName || 'Chapter Content',
        contentType: chapter.chapterType || parsed.chapterType || 'Lesson',
        requiresDiagram: Boolean(parsed.requiresDiagram || chapter.requiresDiagram),
        originalContent: sourceText,
        summary: parsed.summary || '',
        poemText: parsed.poemOriginal || parsed.poemText || '',
        poemMeaning: parsed.poemSummary || parsed.poemMeaning || '',
        stanzaBreakdown: Array.isArray(parsed.stanzaBreakdown) ? parsed.stanzaBreakdown : [],
        padarthaalu: Array.isArray(parsed.padarthaalu) ? parsed.padarthaalu : [],
        glossary: Array.isArray(parsed.glossary) ? parsed.glossary : [],
        symbolsGlossary: Array.isArray(parsed.symbolsGlossary) ? parsed.symbolsGlossary : [],
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
        mathSolutions: Array.isArray(parsed.mathSolutions) ? parsed.mathSolutions : [],
        mcqs: getNestedQuestionList(parsed, 'mcqs').length ? getNestedQuestionList(parsed, 'mcqs') : getNestedQuestionList(parsedQuestionContainer, 'mcqs'),
        fillInTheBlanks: getNestedQuestionList(parsed, 'fillInTheBlanks').length ? getNestedQuestionList(parsed, 'fillInTheBlanks') : getNestedQuestionList(parsedQuestionContainer, 'fillInTheBlanks'),
        qna: getNestedQuestionList(parsed, 'qna').length ? getNestedQuestionList(parsed, 'qna') : getNestedQuestionList(parsedQuestionContainer, 'qna'),
        matchTheFollowing: Array.isArray(parsed.matchTheFollowing) ? parsed.matchTheFollowing : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      }, 0)]

  topics = distributeChapterQuestionBankAcrossTopics(topics, chapterLevelQuestions)

  return {
    chapterType: String(parsed.chapterType || 'Lesson'),
    summary: toPlainText(parsed.summary),
    poemOriginal: toPlainText(parsed.poemOriginal || parsed.poemText),
    poemSummary: toPlainText(parsed.poemSummary || parsed.poemMeaning),
    poemText: toPlainText(parsed.poemOriginal || parsed.poemText),
    poemMeaning: toPlainText(parsed.poemSummary || parsed.poemMeaning),
    stanzaBreakdown: Array.isArray(parsed.stanzaBreakdown) ? parsed.stanzaBreakdown.map((item) => ({
      text: toPlainText(item?.text),
      meaning: toPlainText(item?.meaning),
    })).filter((item) => item.text || item.meaning) : [],
    padarthaalu: normalizePadarthaalu(parsed.padarthaalu || []),
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map((item) => toPlainText(item)).filter(Boolean) : [],
    glossary: Array.isArray(parsed.glossary) ? parsed.glossary.map((item) => ({
      term: toPlainText(item?.term),
      meaning: toPlainText(item?.meaning),
    })).filter((item) => item.term || item.meaning) : [],
    symbolsGlossary: Array.isArray(parsed.symbolsGlossary) ? parsed.symbolsGlossary.map((item) => ({
      symbol: toPlainText(item?.symbol),
      name: toPlainText(item?.name),
      pronunciation: toPlainText(item?.pronunciation),
      meaning: toPlainText(item?.meaning),
    })).filter((item) => item.symbol || item.name || item.meaning) : [],
    topics,
    mcqs: flattenTopicQuestions(topics, 'mcqs').length ? flattenTopicQuestions(topics, 'mcqs') : chapterLevelQuestions.mcqs,
    fillInTheBlanks: flattenTopicQuestions(topics, 'fillInTheBlanks').length ? flattenTopicQuestions(topics, 'fillInTheBlanks') : chapterLevelQuestions.fillInTheBlanks,
    qna: flattenTopicQuestions(topics, 'qna').length ? flattenTopicQuestions(topics, 'qna') : chapterLevelQuestions.qna,
    mathSolutions: Array.isArray(parsed.mathSolutions) ? parsed.mathSolutions.map((item) => ({
      question: toPlainText(item?.question),
      formula: toPlainText(item?.formula),
      steps: Array.isArray(item?.steps) ? item.steps.map((step) => toPlainText(step)).filter(Boolean) : normalizeSolvedSteps(item?.steps),
      finalAnswer: toPlainText(item?.finalAnswer),
      source: toPlainText(item?.source) || 'ai_generated',
    })).filter((item) => item.question || item.finalAnswer) : [],
    matchTheFollowing: Array.isArray(parsed.matchTheFollowing) ? parsed.matchTheFollowing.map((item) => ({
      leftItems: normalizeStringList(item?.leftItems),
      rightItems: normalizeStringList(item?.rightItems),
      correctPairs: Array.isArray(item?.correctPairs) ? item.correctPairs : [],
      source: toPlainText(item?.source) || 'ai_generated',
    })).filter((item) => item.leftItems.length || item.rightItems.length) : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes.map((item) => toPlainText(item)).filter(Boolean) : [],
  }
}

export async function generatePublicationChapterContent({ publication, chapter, apiKey = '', model = PUBLICATION_GEMINI_MODEL }) {
  const trimmedApiKey = String(apiKey || getStoredPublicationGenerationGeminiApiKey()).trim()
  if (!trimmedApiKey) {
    throw new Error('Gemini API key is missing. Add it in the Publications Extraction panel before generating content.')
  }

  const sourceText = buildChapterSourceText(chapter)
  if (!sourceText) {
    throw new Error('This chapter does not have extracted text to generate from.')
  }

  return requestGeminiGeneration({
    publication,
    chapter,
    apiKey: trimmedApiKey,
    model,
    sourceText: sourceText.slice(0, 30000),
  })
}
