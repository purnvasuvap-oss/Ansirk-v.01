import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  BookMarked,
  BookOpen,
  Edit,
  Eye,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'

const schools = [
  { name: 'Sri Vidya School', students: 820 },
  { name: 'Saraswathi High School', students: 650 },
  { name: 'Little Flowers Academy', students: 430 },
  { name: 'New Era Academy', students: 570 },
  { name: 'Bright Future School', students: 390 },
  { name: 'Gurukul Public School', students: 710 },
]

const publicationsData = [
  { id: 1, name: 'Kindergarten Publication 3', publisher: 'EduStart India', publicationType: 'Private', syllabus: 'State Board', targetClass: 'LKG', state: 'Andhra Pradesh', language: 'English & Telugu', firstLanguage: 'Telugu', totalBooks: 6, status: 'Processed', linkedSchools: ['Saraswathi High School'], uploadedOn: '10 Jan 2026', subjects: ['Alphabet', 'Numbers', 'Rhymes', 'EVS', 'Telugu'], files: ['kg3-rhymes.pdf', 'kg3-evs.pdf'] },
  { id: 2, name: 'CBSE Grade 6 Kerala Set', publisher: 'NCERT + Kerala Language Board', publicationType: 'Board + NCERT', syllabus: 'CBSE', targetClass: '6', state: 'Kerala', language: 'English & Malayalam', firstLanguage: 'Malayalam', totalBooks: 8, status: 'Processed', linkedSchools: ['Gurukul Public School'], uploadedOn: '15 Jan 2026', subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Malayalam', 'Social Studies'], files: ['cbse-g6-science.pdf', 'kerala-g6-malayalam.pdf'] },
  { id: 3, name: 'NCERT Grade 7 Telangana Set', publisher: 'NCERT', publicationType: 'Central Board', syllabus: 'CBSE', targetClass: '7', state: 'Telangana', language: 'English & Telugu', firstLanguage: 'Telugu', totalBooks: 7, status: 'Processing', linkedSchools: ['Sri Vidya School'], uploadedOn: '01 Jun 2026', subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Telugu'], files: ['ncert-g7-maths.pdf', 'ncert-g7-science.pdf'] },
  { id: 4, name: 'Oxford ICSE Grade 5 Karnataka', publisher: 'Oxford University Press', publicationType: 'Private', syllabus: 'ICSE', targetClass: '5', state: 'Karnataka', language: 'English & Kannada', firstLanguage: 'Kannada', totalBooks: 6, status: 'Pending AI', linkedSchools: ['Little Flowers Academy'], uploadedOn: '05 Jun 2026', subjects: ['Mathematics', 'Science', 'English', 'History', 'Kannada'], files: [] },
]

const emptyPublication = {
  name: '',
  publisher: '',
  publicationType: 'Private',
  syllabus: 'CBSE',
  targetClass: '1',
  state: 'Andhra Pradesh',
  language: 'English',
  firstLanguage: 'English',
  totalBooks: 0,
  status: 'Pending AI',
  linkedSchools: [],
  uploadedOn: '08 Jun 2026',
  subjects: [],
  files: [],
}

const syllabusTypes = ['CBSE', 'State Board', 'ICSE', 'IB', 'General', 'Other']
const statusTypes = ['Processed', 'Processing', 'Pending AI', 'Error']
const grades = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const indianStates = ['Andhra Pradesh', 'Karnataka', 'Kerala', 'Maharashtra', 'Tamil Nadu', 'Telangana']
const publicationTypes = ['Private', 'Board', 'Central Board', 'Board + NCERT', 'School Custom']
const languageOptions = ['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada', 'Marathi', 'Bhojpuri', 'Sanskrit']

const manualContentTypes = [
  'MCQ',
  'Fill in the Blanks',
  'Question & Answer',
  'Math Solution',
  'Proof / Derivation',
  'Lesson Summary',
  'Poem / Verse Text',
  'Glossary',
  'Keywords / Analysis Tags',
  'Paragraph',
  'Line',
  'Word Note',
  'Information Note',
]

const sourceTypes = ['AI Generated Draft', 'Manual Addition', 'Textbook Exercise', 'Publisher Manual', 'Preparation Manual', 'Admin Correction']
const difficultyTypes = ['Easy', 'Medium', 'Hard', 'Conceptual', 'Formula Based', 'Proof Based']
const chapterTypeOptions = ['Lesson', 'Poem', 'Prose', 'Math', 'Activity', 'Padhya / Sloka']

const manualContentSeed = [
  {
    id: 1,
    publicationId: 4,
    type: 'MCQ',
    book: 'Grade 5 English Reader',
    chapter: 'The Clever Farmer',
    chapterType: 'Lesson',
    sourceType: 'Manual Addition',
    difficulty: 'Easy',
    reviewStatus: 'Reviewed',
    title: 'Main idea question',
    prompt: 'What helped the farmer solve the problem?',
    answer: 'Careful thinking and patience',
    options: 'Strength, Careful thinking and patience, Money, Luck',
    keywords: 'main idea, character thinking, moral',
    solutionSteps: '',
    preservedText: '',
    note: 'Added manually after AI generation review.',
  },
  {
    id: 2,
    publicationId: 3,
    type: 'Lesson Summary',
    book: 'Grade 7 Science',
    chapter: 'Electric Current and Circuits',
    chapterType: 'Lesson',
    sourceType: 'AI Generated Draft',
    difficulty: 'Conceptual',
    reviewStatus: 'Needs Edit',
    title: 'Teacher-style revision summary',
    prompt: 'Explain current flow in simple classroom language.',
    answer: 'Electric current is the movement of charge through a closed path. A bulb glows only when the circuit is complete.',
    options: '',
    keywords: 'electric current, closed circuit, bulb, switch, conductor',
    solutionSteps: '',
    preservedText: '',
    note: 'Use as student revision explanation, not textbook-style reading.',
  },
  {
    id: 3,
    publicationId: 4,
    type: 'Glossary',
    book: 'Grade 5 English Reader',
    chapter: 'Rain on the Roof',
    chapterType: 'Poem',
    sourceType: 'Manual Addition',
    difficulty: 'Easy',
    reviewStatus: 'Reviewed',
    title: 'Patter',
    prompt: 'Word meaning',
    answer: 'A repeated light tapping sound, like rain drops falling.',
    options: '',
    keywords: 'sound word, poem vocabulary, imagery',
    solutionSteps: '',
    preservedText: '',
    note: 'Poem remains poem; glossary explains words separately.',
  },
  {
    id: 4,
    publicationId: 2,
    type: 'Lesson Summary',
    book: 'Grade 6 Science',
    chapter: 'Food: Where Does It Come From?',
    chapterType: 'Lesson',
    sourceType: 'AI Generated Draft',
    difficulty: 'Conceptual',
    reviewStatus: 'Reviewed',
    title: 'Chapter summary for revision',
    prompt: 'Create a simple teacher-style explanation for the whole chapter.',
    answer: 'This chapter helps students understand that food comes from plant and animal sources. A meal is made from ingredients, and each ingredient can be traced to where it comes from. Grains, fruits, vegetables, pulses, and oils mostly come from plants, while milk, eggs, meat, and honey come from animals. The chapter should be revised by asking students to identify ingredients in daily food and classify their sources.',
    options: '',
    keywords: 'ingredients, plant source, animal source, edible parts, food classification',
    solutionSteps: '',
    preservedText: '',
    note: 'Dummy AI lesson summary seeded for review and manual editing.',
  },
  {
    id: 5,
    publicationId: 2,
    type: 'MCQ',
    book: 'Grade 6 Science',
    chapter: 'Food: Where Does It Come From?',
    chapterType: 'Lesson',
    sourceType: 'Textbook Exercise',
    difficulty: 'Easy',
    reviewStatus: 'AI Draft',
    title: 'Plant source MCQ',
    prompt: 'Which of the following food items comes mainly from a plant source?',
    answer: 'Rice',
    options: 'Milk, Rice, Egg, Honey',
    keywords: 'plant source, food classification, ingredients',
    solutionSteps: '',
    preservedText: '',
    note: 'Generated from textbook exercise pattern; admin can edit options or answer.',
  },
  {
    id: 6,
    publicationId: 2,
    type: 'Fill in the Blanks',
    book: 'Grade 6 Science',
    chapter: 'Food: Where Does It Come From?',
    chapterType: 'Lesson',
    sourceType: 'AI Generated Draft',
    difficulty: 'Easy',
    reviewStatus: 'AI Draft',
    title: 'Ingredient definition',
    prompt: 'The materials needed to prepare a food item are called ________.',
    answer: 'ingredients',
    options: 'ingredients, sources',
    keywords: 'ingredients, definition, food preparation',
    solutionSteps: '',
    preservedText: '',
    note: 'Can be kept as AI generated or replaced with publisher manual wording.',
  },
  {
    id: 7,
    publicationId: 2,
    type: 'Question & Answer',
    book: 'Grade 6 Science',
    chapter: 'Food: Where Does It Come From?',
    chapterType: 'Lesson',
    sourceType: 'Preparation Manual',
    difficulty: 'Medium',
    reviewStatus: 'Reviewed',
    title: 'Short answer on ingredients',
    prompt: 'Why should we identify the ingredients of a dish?',
    answer: 'Identifying ingredients helps us understand what the dish is made of and whether the sources are plants, animals, or both.',
    options: '',
    keywords: 'ingredients, food source, classification, short answer',
    solutionSteps: '',
    preservedText: '',
    note: 'Prepared answer from a practice manual can be typed manually here.',
  },
  {
    id: 8,
    publicationId: 2,
    type: 'Math Solution',
    book: 'Grade 6 Mathematics',
    chapter: 'Fractions',
    chapterType: 'Math',
    sourceType: 'AI Generated Draft',
    difficulty: 'Formula Based',
    reviewStatus: 'Needs Edit',
    title: 'Adding unlike fractions',
    prompt: 'Solve: 1/2 + 1/3',
    answer: '5/6',
    options: '',
    keywords: 'fractions, LCM, unlike denominators, addition',
    solutionSteps: 'Given: 1/2 + 1/3\nLCM of 2 and 3 is 6.\nConvert both fractions: 1/2 = 3/6 and 1/3 = 2/6.\nAdd: 3/6 + 2/6 = 5/6.\nFinal answer: 5/6.',
    preservedText: '',
    note: 'Math content stores working steps separately so the solution is not treated like a simple prose answer.',
  },
  {
    id: 9,
    publicationId: 2,
    type: 'Poem / Verse Text',
    book: 'Grade 6 Malayalam Reader',
    chapter: 'Morning Prayer Verse',
    chapterType: 'Padhya / Sloka',
    sourceType: 'Publisher Manual',
    difficulty: 'Conceptual',
    reviewStatus: 'Needs Edit',
    title: 'Original verse preservation',
    prompt: 'Preserve the poem, padhya, or sloka exactly as it appears in the uploaded book.',
    answer: 'Meaning and explanation can be added separately without rewriting the original verse as prose.',
    options: '',
    keywords: 'poem, padhya, sloka, original text, meaning',
    solutionSteps: '',
    preservedText: '[Original poem/padhya/sloka text is stored here exactly as uploaded, including line breaks and structure.]',
    note: 'The original verse is displayed as verse. Summary, meaning, glossary, and questions are separate.',
  },
  {
    id: 10,
    publicationId: 2,
    type: 'Keywords / Analysis Tags',
    book: 'Grade 6 Science',
    chapter: 'Food: Where Does It Come From?',
    chapterType: 'Lesson',
    sourceType: 'AI Generated Draft',
    difficulty: 'Conceptual',
    reviewStatus: 'Reviewed',
    title: 'AI analysis keywords',
    prompt: 'Keywords used for chapter analysis, search, practice generation, and revision grouping.',
    answer: 'ingredients, edible parts, plant products, animal products, food source, classification, examples from daily meals',
    options: '',
    keywords: 'analysis keywords, concept tags, revision grouping',
    solutionSteps: '',
    preservedText: '',
    note: 'Admins can add or remove keywords to guide later AI content generation.',
  },
]

const emptyManualContent = {
  publicationId: null,
  type: 'MCQ',
  book: 'Grade 5 English Reader',
  chapter: 'The Clever Farmer',
  chapterType: 'Lesson',
  sourceType: 'Manual Addition',
  difficulty: 'Easy',
  reviewStatus: 'Draft',
  title: '',
  prompt: '',
  answer: '',
  options: '',
  keywords: '',
  solutionSteps: '',
  preservedText: '',
  note: '',
}

const bookContentRows = [
  {
    book: 'Grade 5 English Reader',
    subject: 'English',
    chapter: 'The Clever Farmer',
    chapterType: 'Lesson',
    treatment: 'Teacher-style explanatory summary',
    contentStatus: 'Ready to Add',
    generated: { mcqs: 24, fib: 12, qa: 10, summaries: 1, glossary: 18 },
  },
  {
    book: 'Grade 5 English Reader',
    subject: 'English',
    chapter: 'Rain on the Roof',
    chapterType: 'Poem',
    treatment: 'Poem text preserved as poem',
    contentStatus: 'Needs Original Poem',
    generated: { mcqs: 14, fib: 6, qa: 8, summaries: 0, glossary: 12 },
  },
  {
    book: 'Grade 7 Science',
    subject: 'Science',
    chapter: 'Electric Current and Circuits',
    chapterType: 'Lesson',
    treatment: 'Concept explanation with revision summary',
    contentStatus: 'AI Draft Ready',
    generated: { mcqs: 32, fib: 16, qa: 14, summaries: 1, glossary: 24 },
  },
]

const chapterDraftSeed = [
  {
    id: 1,
    publicationId: 2,
    book: 'Grade 6 Science',
    subject: 'Science',
    chapter: 'Food: Where Does It Come From?',
    chapterType: 'Lesson',
    status: 'AI Draft Ready',
    summary: 'This lesson can be taught by starting from the food students eat every day. The chapter explains that every dish has ingredients and each ingredient comes from either plants, animals, or both. Students should learn to identify examples, classify sources, and connect the lesson to daily meals.',
    keywords: ['ingredients', 'plant source', 'animal source', 'edible parts', 'classification'],
    handling: 'Teacher-style summary, glossary, MCQs, fill blanks, and short answers are generated chapter-wise.',
    generated: { mcqs: 8, fib: 5, qa: 4, summaries: 1, glossary: 9 },
  },
  {
    id: 2,
    publicationId: 2,
    book: 'Grade 6 Mathematics',
    subject: 'Mathematics',
    chapter: 'Fractions',
    chapterType: 'Math',
    status: 'Solution Review',
    summary: 'Math answers are not stored as plain paragraph answers. Each solution keeps the given values, formula or rule used, step-by-step working, final answer, and optional proof notes.',
    keywords: ['fractions', 'LCM', 'unlike denominators', 'solution steps', 'formula'],
    handling: 'MCQs and fill blanks can be normal, but Q&A uses structured working and proof-style solution fields.',
    generated: { mcqs: 10, fib: 6, qa: 5, summaries: 1, glossary: 6 },
  },
  {
    id: 3,
    publicationId: 2,
    book: 'Grade 6 Malayalam Reader',
    subject: 'Malayalam',
    chapter: 'Morning Prayer Verse',
    chapterType: 'Padhya / Sloka',
    status: 'Original Text Preserved',
    summary: 'Verse chapters keep the original poem, padhya, or sloka exactly as uploaded. Meaning, glossary, explanation, and practice questions are added separately.',
    keywords: ['poem', 'padhya', 'sloka', 'original structure', 'meaning'],
    handling: 'Do not rewrite the poem into prose. Preserve line breaks and structure, then attach explanation separately.',
    generated: { mcqs: 6, fib: 4, qa: 4, summaries: 0, glossary: 12 },
  },
]

const aiContentRules = [
  {
    title: 'Manual publication information',
    detail: 'Admin can add or refine publication metadata, subjects, linked schools, and book lists later for each publication.',
    icon: BookMarked,
  },
  {
    title: 'Book content entry',
    detail: 'Each submitted book can later receive chapter content, questions, summaries, glossary, and teacher-facing review notes.',
    icon: BookOpen,
  },
  {
    title: 'Poem chapters',
    detail: 'Poems stay as poems. The original poem text is preserved and not rewritten as prose; explanations can be added separately.',
    icon: FileText,
  },
  {
    title: 'Lesson and prose chapters',
    detail: 'AI creates simple, teacher-style explanatory summaries so students can revise and understand the lesson, not just reread textbook text.',
    icon: Layers,
  },
  {
    title: 'Question and answer review',
    detail: 'Admins can view AI-created MCQs, fill blanks, Q&A, and publisher manual questions, then edit or add missing content.',
    icon: Edit,
  },
  {
    title: 'Math solution method',
    detail: 'Math answers can store formula, steps, final answer, and proof notes separately from normal prose answers.',
    icon: FileText,
  },
  {
    title: 'Keyword analysis',
    detail: 'Admins can add chapter keywords so later AI generation, search, practice, and analytics can use the right concept tags.',
    icon: Tag,
  },
]

function badgeType(status) {
  if (status === 'Processed') return 'success'
  if (status === 'Processing') return 'info'
  if (status === 'Pending AI') return 'warning'
  if (status === 'Error') return 'danger'
  return 'neutral'
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

export default function Publications() {
  const { showToast } = useOutletContext()
  const [publications, setPublications] = useState(publicationsData)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [syllabusFilter, setSyllabusFilter] = useState('All')
  const [stateFilter, setStateFilter] = useState('All')
  const [classFilter, setClassFilter] = useState('All')
  const [typeFilter, setTypeFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedPublication, setSelectedPublication] = useState(null)
  const [deletePublication, setDeletePublication] = useState(null)
  const [activeTab, setActiveTab] = useState('Overview')
  const [form, setForm] = useState(emptyPublication)
  const [subjectInput, setSubjectInput] = useState('')
  const [notice, setNotice] = useState('')
  const [manualEntries, setManualEntries] = useState(manualContentSeed)
  const [manualEditorOpen, setManualEditorOpen] = useState(false)
  const [manualDraft, setManualDraft] = useState(emptyManualContent)
  const [editingManualEntry, setEditingManualEntry] = useState(null)
  const [deleteManualEntry, setDeleteManualEntry] = useState(null)

  const filtered = useMemo(() => {
    return publications.filter((publication) => {
      const matchesSearch = `${publication.name} ${publication.publisher} ${publication.state} ${publication.targetClass} ${publication.firstLanguage}`.toLowerCase().includes(search.trim().toLowerCase())
      const matchesStatus = statusFilter === 'All' || publication.status === statusFilter
      const matchesSyllabus = syllabusFilter === 'All' || publication.syllabus === syllabusFilter
      const matchesState = stateFilter === 'All' || publication.state === stateFilter
      const matchesClass = classFilter === 'All' || publication.targetClass === classFilter
      const matchesType = typeFilter === 'All' || publication.publicationType === typeFilter
      return matchesSearch && matchesStatus && matchesSyllabus && matchesState && matchesClass && matchesType
    })
  }, [publications, search, statusFilter, syllabusFilter, stateFilter, classFilter, typeFilter])

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const addSubject = () => {
    const subject = subjectInput.trim()
    if (!subject || form.subjects.includes(subject)) return
    updateForm('subjects', [...form.subjects, subject])
    setSubjectInput('')
  }

  const removeSubject = (subject) => {
    updateForm('subjects', form.subjects.filter((item) => item !== subject))
  }

  const savePublication = () => {
    if (!form.name.trim() || !form.publisher.trim()) {
      setNotice('Publication name and publisher are required.')
      return
    }

    setPublications((current) => [
      ...current,
      {
        ...form,
        id: current.length ? Math.max(...current.map((publication) => publication.id)) + 1 : 1,
        totalBooks: form.files.length || Number(form.totalBooks) || 0,
      },
    ])
    setModalOpen(false)
    setForm(emptyPublication)
    setNotice('')
    showToast('Publication added successfully', 'success')
  }

  const confirmDelete = () => {
    setPublications((current) => current.filter((publication) => publication.id !== deletePublication.id))
    setDeletePublication(null)
    showToast('Publication deleted successfully', 'success')
  }

  const openManualEditor = (entry = null, overrides = {}) => {
    setEditingManualEntry(entry)
    setManualDraft(entry ? { ...emptyManualContent, ...entry } : { ...emptyManualContent, publicationId: selectedPublication?.id || null, ...overrides })
    setManualEditorOpen(true)
  }

  const closeManualEditor = () => {
    setManualEditorOpen(false)
    setEditingManualEntry(null)
    setManualDraft(emptyManualContent)
  }

  const updateManualDraft = (key, value) => {
    setManualDraft((current) => ({ ...current, [key]: value }))
  }

  const saveManualContent = () => {
    if (!manualDraft.title.trim() || !manualDraft.prompt.trim()) {
      showToast('Add a title and prompt/content before saving.', 'warning')
      return
    }

    const entryToSave = {
      ...manualDraft,
      publicationId: manualDraft.publicationId || selectedPublication?.id || null,
    }

    if (editingManualEntry) {
      setManualEntries((current) =>
        current.map((entry) => (entry.id === editingManualEntry.id ? { ...entryToSave, id: editingManualEntry.id } : entry)),
      )
      showToast('Manual content updated', 'success')
      closeManualEditor()
      return
    }

    setManualEntries((current) => [
      ...current,
      {
        ...entryToSave,
        id: current.length ? Math.max(...current.map((entry) => entry.id)) + 1 : 1,
      },
    ])
    showToast('Manual content added', 'success')
    closeManualEditor()
  }

  const confirmManualDelete = () => {
    setManualEntries((current) => current.filter((entry) => entry.id !== deleteManualEntry.id))
    setDeleteManualEntry(null)
    showToast('Manual content deleted', 'success')
  }

  const generatedRows = ['1', '2', '3', '4', '5'].map((grade, index) => ({
    grade,
    mcqs: 120 + index * 18,
    fib: 60 + index * 12,
    qa: 42 + index * 9,
    summary: 8 + index,
    glossary: 95 + index * 16,
  }))

  const selectedChapterDrafts = selectedPublication ? chapterDraftSeed.filter((draft) => draft.publicationId === selectedPublication.id) : []
  const selectedManualEntries = selectedPublication ? manualEntries.filter((entry) => entry.publicationId === selectedPublication.id) : []

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Publications"
        subtitle="Manage textbooks and curriculum content"
        action={{ label: 'Add Publication', icon: Plus, onClick: () => setModalOpen(true) }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Publications" value={publications.length} icon={BookMarked} color="blue" />
        <StatCard title="Processed" value={publications.filter((item) => item.status === 'Processed').length} icon={BookOpen} color="emerald" />
        <StatCard title="Processing" value={publications.filter((item) => item.status === 'Processing').length} icon={RefreshCw} color="violet" />
        <StatCard title="Pending AI" value={publications.filter((item) => item.status === 'Pending AI').length} icon={BookMarked} color="amber" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Status</span>
            <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All statuses</option>
              {statusTypes.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Syllabus</span>
            <select className={inputClass(true)} value={syllabusFilter} onChange={(event) => setSyllabusFilter(event.target.value)}>
              <option value="All">All syllabuses</option>
              {syllabusTypes.map((syllabus) => (
                <option key={syllabus}>{syllabus}</option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Class</span>
            <select className={inputClass(true)} value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
              <option value="All">All classes</option>
              {grades.map((grade) => (
                <option key={grade}>{grade}</option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Location</span>
            <select className={inputClass(true)} value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
              <option value="All">All states</option>
              {indianStates.map((state) => (
                <option key={state}>{state}</option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Publication Type</span>
            <select className={inputClass(true)} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="All">All types</option>
              {publicationTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <span className="text-sm text-slate-400">Showing {filtered.length} of {publications.length} publications</span>
          </div>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search publication, publisher, state, class, or language"
            className="w-full"
          />
        </div>
      </section>

      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filtered.map((publication) => (
            <article key={publication.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-100">{publication.name}</h2>
                  <p className="mt-1 text-sm text-slate-400">{publication.publisher}</p>
                </div>
                <Badge label={publication.syllabus} type="info" />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-900/50 p-3">
                  <p className="text-slate-500">Class / Grade</p>
                  <p className="font-semibold text-slate-100">{publication.targetClass}</p>
                </div>
                <div className="rounded-xl bg-slate-900/50 p-3">
                  <p className="text-slate-500">State / Language</p>
                  <p className="font-semibold text-slate-100">{publication.state} - {publication.firstLanguage}</p>
                </div>
                <div className="rounded-xl bg-slate-900/50 p-3">
                  <p className="text-slate-500">Publication Type</p>
                  <p className="font-semibold text-slate-100">{publication.publicationType}</p>
                </div>
                <div className="rounded-xl bg-slate-900/50 p-3">
                  <p className="text-slate-500">Books / Uploaded</p>
                  <p className="font-semibold text-slate-100">{publication.totalBooks} books - {publication.uploadedOn}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge label={publication.status} type={badgeType(publication.status)} />
                {publication.status === 'Processing' && <RefreshCw size={15} className="animate-spin text-blue-400" />}
                <span className="rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold text-slate-300">
                  {publication.linkedSchools.length} school-class links
                </span>
                <span className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
                  Manual enrichment ready
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {publication.linkedSchools.slice(0, 3).map((school) => (
                  <span key={school} className="rounded-full bg-slate-900 px-3 py-1 text-xs text-slate-300">
                    {school}
                  </span>
                ))}
                {publication.linkedSchools.length > 3 && <span className="text-xs text-slate-400">+{publication.linkedSchools.length - 3} more</span>}
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-700 pt-4">
                <button type="button" onClick={() => { setSelectedPublication(publication); setActiveTab('Overview') }} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">
                  <Eye size={16} />
                  View Details
                </button>
                <button type="button" onClick={() => { setSelectedPublication(publication); setActiveTab('Books') }} className="flex h-10 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                  <BookOpen size={16} />
                  Manage Books
                </button>
                <button type="button" onClick={() => { setSelectedPublication(publication); setActiveTab('AI Content') }} className="flex h-10 items-center gap-2 rounded-xl border border-violet-500/40 px-3 text-sm font-semibold text-violet-300 hover:bg-violet-500/10">
                  <FileText size={16} />
                  AI Content
                </button>
                <button type="button" onClick={() => setDeletePublication(publication)} className="flex h-10 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={BookMarked} title="No publications found" subtitle="Try changing the search, status, or syllabus filter." />
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Publication" size="xl">
        {notice && <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">{notice}</div>}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Field label="Publication Name">
            <input className={inputClass(true)} value={form.name} onChange={(event) => updateForm('name', event.target.value)} />
          </Field>
          <Field label="Publisher Name">
            <input className={inputClass(true)} value={form.publisher} onChange={(event) => updateForm('publisher', event.target.value)} />
          </Field>
          <Field label="Publication Type">
            <select className={inputClass(true)} value={form.publicationType} onChange={(event) => updateForm('publicationType', event.target.value)}>
              {publicationTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </Field>
          <Field label="Syllabus Type">
            <select className={inputClass(true)} value={form.syllabus} onChange={(event) => updateForm('syllabus', event.target.value)}>
              {syllabusTypes.map((syllabus) => (
                <option key={syllabus}>{syllabus}</option>
              ))}
            </select>
          </Field>
          <Field label="Class / Grade">
            <select className={inputClass(true)} value={form.targetClass} onChange={(event) => updateForm('targetClass', event.target.value)}>
              {grades.map((grade) => (
                <option key={grade}>{grade}</option>
              ))}
            </select>
          </Field>
          <Field label="State / Location Context">
            <select className={inputClass(true)} value={form.state} onChange={(event) => updateForm('state', event.target.value)}>
              {indianStates.map((state) => (
                <option key={state}>{state}</option>
              ))}
            </select>
          </Field>
          <Field label="First / Local Language Subject">
            <select className={inputClass(true)} value={form.firstLanguage} onChange={(event) => updateForm('firstLanguage', event.target.value)}>
              {languageOptions.map((language) => (
                <option key={language}>{language}</option>
              ))}
            </select>
          </Field>
          <Field label="Display Language Set">
            <input className={inputClass(true)} value={form.language} onChange={(event) => updateForm('language', event.target.value)} placeholder="English & Telugu" />
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Subjects Covered">
            <div className="flex gap-2">
              <input className={inputClass(true)} value={subjectInput} onChange={(event) => setSubjectInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSubject() } }} placeholder="Type and press Enter" />
              <button type="button" onClick={addSubject} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Add</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {form.subjects.map((subject) => (
                <span key={subject} className="inline-flex items-center gap-2 rounded-full bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200">
                  {subject}
                  <button type="button" onClick={() => removeSubject(subject)} className="text-slate-400 hover:text-slate-100" aria-label={`Remove ${subject}`}>
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Upload Books">
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-600 bg-slate-700 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-600">
              <Upload size={17} />
              Select PDF files
              <input
                type="file"
                accept="application/pdf"
                multiple
                className="hidden"
                onChange={(event) => updateForm('files', Array.from(event.target.files || []).map((file) => file.name))}
              />
            </label>
            <div className="mt-2 space-y-2">
              {form.files.map((file) => (
                <div key={file} className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2 text-sm text-slate-300">
                  <span>{file}</span>
                  <button type="button" onClick={() => updateForm('files', form.files.filter((item) => item !== file))} className="text-slate-500 hover:text-slate-100" aria-label={`Remove ${file}`}>
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          </Field>
        </div>

        <div className="mt-5 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100">
          After upload, publication information and book content can be manually refined later. Gemini AI will process each chapter to generate MCQs, Fill in the Blanks, Q&A, glossary, keywords, and lesson summaries. Math chapters can keep formula, proof, and step-by-step solution working separately. Poem, padhya, and sloka chapters remain in their original structure, with meaning and explanation added separately. Linking this publication to a school is done class-wise from the Schools page.
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setModalOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={savePublication} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Publication</button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(selectedPublication)} onClose={() => setSelectedPublication(null)} title="Publication Details" size="xl">
        {selectedPublication && (
          <>
            <div className="mb-5 flex flex-wrap gap-2">
              {['Overview', 'Books', 'AI Content', 'Linked Schools'].map((tab) => (
                <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`h-10 rounded-xl px-4 text-sm font-semibold ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                  {tab}
                </button>
              ))}
            </div>

            {activeTab === 'Overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {[
                    ['Name', selectedPublication.name],
                    ['Publisher', selectedPublication.publisher],
                    ['Publication Type', selectedPublication.publicationType],
                    ['Syllabus', selectedPublication.syllabus],
                    ['Class / Grade', selectedPublication.targetClass],
                    ['State / Location', selectedPublication.state],
                    ['First Language Subject', selectedPublication.firstLanguage],
                    ['Display Language Set', selectedPublication.language],
                    ['Total Books', selectedPublication.totalBooks],
                    ['Status', selectedPublication.status],
                    ['Uploaded On', selectedPublication.uploadedOn],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <p className="text-xs font-semibold text-slate-500">{label}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-100">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4">
                  <p className="font-bold text-blue-100">Manual enrichment workflow</p>
                  <p className="mt-2 text-sm leading-6 text-blue-100/80">
                    This publication can be created first with basic metadata for one class, syllabus, state, and language context. Later, admins can add publication notes, attach or split books, define chapters, mark chapter type, and review AI-created questions and summaries before using them in student practice. School linking happens class-by-class in the Schools page.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'Books' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {(selectedPublication.files.length ? selectedPublication.files : ['Book files can be added later']).map((book, index) => (
                    <div key={book} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-100">{book}</p>
                          <p className="mt-1 text-sm text-slate-400">
                            {selectedPublication.files.length ? 'Submitted book file' : 'Manual book entry placeholder'}
                          </p>
                        </div>
                        <Badge label={`${8 + index} chapters`} type="neutral" />
                      </div>
                      <button
                        type="button"
                        onClick={() => showToast(`Book content entry ready for ${selectedPublication.name}`, 'info')}
                        className="mt-4 h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        Add book content later
                      </button>
                    </div>
                  ))}
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Chapter Content Plan</h3>
                  <div className="space-y-3">
                    {bookContentRows.map((row) => (
                      <div key={`${row.book}-${row.chapter}`} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <p className="font-bold text-slate-100">{row.chapter}</p>
                            <p className="mt-1 text-sm text-slate-400">{row.book} - {row.subject}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Badge label={row.chapterType} type={row.chapterType === 'Poem' ? 'warning' : 'info'} />
                            <Badge label={row.contentStatus} type="neutral" />
                          </div>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-300">{row.treatment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'AI Content' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="font-bold text-slate-100">Chapter-wise AI Draft Workspace</p>
                      <p className="mt-1 text-sm leading-6 text-slate-400">
                        View chapter summaries, generated question counts, source keywords, math solution rules, and poem or verse preservation for this publication.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openManualEditor(null, { publicationId: selectedPublication.id, book: selectedPublication.files[0] || `${selectedPublication.name} Book`, chapter: 'New chapter content' })}
                      className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
                    >
                      <Plus size={16} />
                      Add Content
                    </button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {selectedChapterDrafts.length ? selectedChapterDrafts.map((draft) => {
                      const summaryEntry = selectedManualEntries.find((entry) => entry.book === draft.book && entry.chapter === draft.chapter && entry.type === 'Lesson Summary')
                      const addPrefill = (type) => ({
                        publicationId: selectedPublication.id,
                        type,
                        book: draft.book,
                        chapter: draft.chapter,
                        chapterType: draft.chapterType,
                        sourceType: 'Manual Addition',
                        difficulty: type === 'Math Solution' ? 'Formula Based' : 'Easy',
                        title: `${draft.chapter} ${type}`,
                        prompt: '',
                        answer: type === 'Lesson Summary' ? draft.summary : '',
                        keywords: draft.keywords.join(', '),
                      })

                      return (
                        <div key={draft.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-4">
                          <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge label={draft.chapterType} type={draft.chapterType === 'Math' ? 'warning' : 'info'} />
                                <Badge label={draft.status} type="neutral" />
                              </div>
                              <p className="mt-3 font-bold text-slate-100">{draft.chapter}</p>
                              <p className="mt-1 text-sm text-slate-400">{draft.book} - {draft.subject}</p>
                            </div>
                            <div className="grid grid-cols-5 gap-2 text-center text-xs text-slate-400">
                              {[
                                ['MCQ', draft.generated.mcqs],
                                ['FIB', draft.generated.fib],
                                ['Q&A', draft.generated.qa],
                                ['Summary', draft.generated.summaries],
                                ['Glossary', draft.generated.glossary],
                              ].map(([label, value]) => (
                                <div key={label} className="rounded-xl bg-slate-900/70 px-2 py-2">
                                  <p className="font-bold text-slate-100">{value}</p>
                                  <p>{label}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                            <div className="rounded-xl bg-slate-900/70 p-3">
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">AI Chapter Summary</p>
                              <p className="mt-2 text-sm leading-6 text-slate-300">{draft.summary}</p>
                            </div>
                            <div className="rounded-xl bg-slate-900/70 p-3">
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Handling Rule</p>
                              <p className="mt-2 text-sm leading-6 text-slate-300">{draft.handling}</p>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            {draft.keywords.map((keyword) => (
                              <span key={keyword} className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
                                {keyword}
                              </span>
                            ))}
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-700 pt-4">
                            <button
                              type="button"
                              onClick={() => openManualEditor(summaryEntry, addPrefill('Lesson Summary'))}
                              className="h-9 rounded-xl border border-amber-500/40 px-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"
                            >
                              Edit Summary
                            </button>
                            <button type="button" onClick={() => openManualEditor(null, addPrefill('MCQ'))} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                              Add MCQ
                            </button>
                            <button type="button" onClick={() => openManualEditor(null, addPrefill('Fill in the Blanks'))} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                              Add Fill Blank
                            </button>
                            <button type="button" onClick={() => openManualEditor(null, addPrefill(draft.chapterType === 'Math' ? 'Math Solution' : 'Question & Answer'))} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                              Add Q&A / Solution
                            </button>
                            {(draft.chapterType === 'Padhya / Sloka' || draft.chapterType === 'Poem') && (
                              <button type="button" onClick={() => openManualEditor(null, addPrefill('Poem / Verse Text'))} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                                Add Preserved Text
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    }) : (
                      <EmptyState icon={BookOpen} title="No chapter AI drafts yet" subtitle="When books are uploaded and processed, chapter-wise summaries, questions, keywords, and review controls will appear here." />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {aiContentRules.map(({ title, detail, icon: Icon }) => (
                    <div key={title} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">
                          <Icon size={19} />
                        </div>
                        <div>
                          <p className="font-bold text-slate-100">{title}</p>
                          <p className="mt-1 text-sm leading-6 text-slate-400">{detail}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {generatedRows.map((row) => (
                    <div key={row.grade} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <p className="font-bold text-slate-100">Grade {row.grade}</p>
                      <p className="mt-2 text-sm text-slate-400">MCQs: {row.mcqs}</p>
                      <p className="text-sm text-slate-400">Fill blanks: {row.fib}</p>
                      <p className="text-sm text-slate-400">Q&A: {row.qa}</p>
                      <p className="text-sm text-slate-400">Lesson summaries: {row.summary}</p>
                      <p className="text-sm text-slate-400">Glossary: {row.glossary}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-violet-500/25 bg-violet-500/10 p-4">
                  <div className="flex items-start gap-3">
                    <Tag size={20} className="mt-0.5 shrink-0 text-violet-300" />
                    <div>
                      <p className="font-bold text-violet-100">AI summary behavior</p>
                      <p className="mt-2 text-sm leading-6 text-violet-100/80">
                        Lesson and prose chapters are converted into simple explanatory teaching notes suitable for revision. The output should feel like a teacher helping the student understand the lesson. Poem chapters are not converted into prose; the poem remains directly available as poem content, with separate meaning, glossary, and practice questions where needed.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="font-bold text-slate-100">Generated + Manual Content Bank</p>
                      <p className="mt-1 text-sm leading-6 text-slate-400">
                        View AI-created questions, publisher manual questions, preparation manual entries, summaries, keywords, math solutions, and poem text. Edit any entry or add missing content manually.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openManualEditor(null, { publicationId: selectedPublication.id, book: selectedPublication.files[0] || `${selectedPublication.name} Book` })}
                      className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
                    >
                      <Plus size={16} />
                      Add Content
                    </button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {selectedManualEntries.length ? selectedManualEntries.map((entry) => (
                      <div key={entry.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-4">
                        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge label={entry.type} type={entry.type === 'Glossary' || entry.type === 'Word Note' || entry.type === 'Math Solution' ? 'warning' : 'info'} />
                              <Badge label={entry.chapterType} type={entry.chapterType === 'Poem' || entry.chapterType === 'Padhya / Sloka' ? 'warning' : 'neutral'} />
                              <Badge label={entry.sourceType || 'Manual Addition'} type="neutral" />
                              <Badge label={entry.difficulty || 'Easy'} type="neutral" />
                              <Badge label={entry.reviewStatus || 'Draft'} type={entry.reviewStatus === 'Reviewed' ? 'success' : 'warning'} />
                            </div>
                            <p className="mt-3 font-bold text-slate-100">{entry.title}</p>
                            <p className="mt-1 text-sm text-slate-400">{entry.book} - {entry.chapter}</p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => openManualEditor(entry)}
                              className="flex h-9 items-center gap-2 rounded-xl border border-amber-500/40 px-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"
                            >
                              <Edit size={15} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteManualEntry(entry)}
                              className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"
                            >
                              <Trash2 size={15} />
                              Delete
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                          <div className="rounded-xl bg-slate-900/60 p-3">
                            <p className="text-xs font-semibold text-slate-500">Prompt / Content</p>
                            <p className="mt-1 text-sm leading-6 text-slate-300">{entry.prompt}</p>
                          </div>
                          <div className="rounded-xl bg-slate-900/60 p-3">
                            <p className="text-xs font-semibold text-slate-500">Answer / Meaning / Summary</p>
                            <p className="mt-1 text-sm leading-6 text-slate-300">{entry.answer || 'Not added yet'}</p>
                          </div>
                        </div>
                        {entry.options && (
                          <p className="mt-3 text-sm text-slate-400">
                            <span className="font-semibold text-slate-300">Options:</span> {entry.options}
                          </p>
                        )}
                        {entry.keywords && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {entry.keywords.split(',').map((keyword) => keyword.trim()).filter(Boolean).map((keyword) => (
                              <span key={keyword} className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
                                {keyword}
                              </span>
                            ))}
                          </div>
                        )}
                        {entry.solutionSteps && (
                          <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
                            <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">Solution Steps / Proof Working</p>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-amber-50/90">{entry.solutionSteps}</p>
                          </div>
                        )}
                        {entry.preservedText && (
                          <div className="mt-3 rounded-xl border border-blue-500/20 bg-blue-500/10 p-3">
                            <p className="text-xs font-semibold uppercase tracking-wide text-blue-300">Preserved Poem / Padhya / Sloka Text</p>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-blue-50/90">{entry.preservedText}</p>
                          </div>
                        )}
                        {entry.note && <p className="mt-2 text-sm text-slate-500">{entry.note}</p>}
                      </div>
                    )) : (
                      <EmptyState icon={FileText} title="No content entries yet" subtitle="Add MCQs, fill blanks, Q&A, summaries, keywords, math solutions, or poem text for this publication." />
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'Linked Schools' && (
              <div className="space-y-2">
                <p className="text-sm leading-6 text-slate-400">
                  These entries represent school-class usage. Final linking is managed from each school&apos;s class-wise publication selectors.
                </p>
                {selectedPublication.linkedSchools.length ? selectedPublication.linkedSchools.map((schoolName) => {
                  const school = schools.find((item) => item.name === schoolName)
                  return (
                    <div key={schoolName} className="flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                      <span className="font-semibold text-slate-100">{schoolName}</span>
                      <span className="text-sm text-slate-400">{school?.students.toLocaleString('en-IN') || 0} students</span>
                    </div>
                  )
                }) : <EmptyState icon={BookMarked} title="No linked schools" subtitle="No schools are using this publication yet." />}
              </div>
            )}
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(deletePublication)} onClose={() => setDeletePublication(null)} title="Remove Publication" size="sm">
        {deletePublication && (
          <>
            <p className="text-sm leading-6 text-slate-300">Are you sure you want to remove {deletePublication.name}? This cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeletePublication(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmDelete} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600">Delete</button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={manualEditorOpen} onClose={closeManualEditor} title={editingManualEntry ? 'Edit Manual Content' : 'Add Manual Content'} size="lg">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Field label="Content Type">
            <select className={inputClass(true)} value={manualDraft.type} onChange={(event) => updateManualDraft('type', event.target.value)}>
              {manualContentTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </Field>
          <Field label="Chapter Type">
            <select className={inputClass(true)} value={manualDraft.chapterType} onChange={(event) => updateManualDraft('chapterType', event.target.value)}>
              {chapterTypeOptions.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </Field>
          <Field label="Source">
            <select className={inputClass(true)} value={manualDraft.sourceType} onChange={(event) => updateManualDraft('sourceType', event.target.value)}>
              {sourceTypes.map((source) => (
                <option key={source}>{source}</option>
              ))}
            </select>
          </Field>
          <Field label="Difficulty / Handling">
            <select className={inputClass(true)} value={manualDraft.difficulty} onChange={(event) => updateManualDraft('difficulty', event.target.value)}>
              {difficultyTypes.map((difficulty) => (
                <option key={difficulty}>{difficulty}</option>
              ))}
            </select>
          </Field>
          <Field label="Review Status">
            <select className={inputClass(true)} value={manualDraft.reviewStatus} onChange={(event) => updateManualDraft('reviewStatus', event.target.value)}>
              <option>Draft</option>
              <option>AI Draft</option>
              <option>Needs Edit</option>
              <option>Reviewed</option>
              <option>Approved</option>
            </select>
          </Field>
          <Field label="Book">
            <input className={inputClass(true)} value={manualDraft.book} onChange={(event) => updateManualDraft('book', event.target.value)} />
          </Field>
          <Field label="Chapter / Lesson">
            <input className={inputClass(true)} value={manualDraft.chapter} onChange={(event) => updateManualDraft('chapter', event.target.value)} />
          </Field>
          <div className="lg:col-span-2">
            <Field label="Title / Word / Line Label">
              <input className={inputClass(true)} value={manualDraft.title} onChange={(event) => updateManualDraft('title', event.target.value)} placeholder="Example: Main idea MCQ, Word meaning, Lesson summary" />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="Question / Paragraph / Line / Prompt / Information">
              <textarea
                className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={manualDraft.prompt}
                onChange={(event) => updateManualDraft('prompt', event.target.value)}
                placeholder="Type the MCQ question, fill blank sentence, Q&A question, paragraph, line, word, or extra content here."
              />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="Answer / Meaning / Summary / Explanation">
              <textarea
                className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={manualDraft.answer}
                onChange={(event) => updateManualDraft('answer', event.target.value)}
                placeholder="Type the answer, glossary meaning, summary, explanation, or teacher-style note here."
              />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="MCQ Options / Accepted Answers">
              <input
                className={inputClass(true)}
                value={manualDraft.options}
                onChange={(event) => updateManualDraft('options', event.target.value)}
                placeholder="Comma-separated options or accepted answers"
              />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="Keywords / AI Analysis Tags">
              <input
                className={inputClass(true)}
                value={manualDraft.keywords}
                onChange={(event) => updateManualDraft('keywords', event.target.value)}
                placeholder="Comma-separated keywords for search, revision, analytics, or future AI generation"
              />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="Math Solution Steps / Proof / Formula Working">
              <textarea
                className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={manualDraft.solutionSteps}
                onChange={(event) => updateManualDraft('solutionSteps', event.target.value)}
                placeholder="For math: add given values, formula, step-by-step working, proof notes, and final answer."
              />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="Preserved Poem / Padhya / Sloka Text">
              <textarea
                className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={manualDraft.preservedText}
                onChange={(event) => updateManualDraft('preservedText', event.target.value)}
                placeholder="Paste original poem, Telugu/Tamil/Kannada/Malayalam padhya, or Sanskrit sloka exactly as uploaded, preserving line breaks."
              />
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="Admin Note">
              <textarea
                className="min-h-20 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={manualDraft.note}
                onChange={(event) => updateManualDraft('note', event.target.value)}
                placeholder="Optional note for review, teacher usage, or backend mapping."
              />
            </Field>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
          This entry can represent AI-generated content, textbook exercises, publisher manuals, preparation manuals, or admin corrections. Later it can be saved under the selected publication, book, chapter, source type, and content type in the backend.
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeManualEditor} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveManualContent} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            {editingManualEntry ? 'Update Content' : 'Add Content'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteManualEntry)} onClose={() => setDeleteManualEntry(null)} title="Remove Manual Content" size="sm">
        {deleteManualEntry && (
          <>
            <p className="text-sm leading-6 text-slate-300">Are you sure you want to remove {deleteManualEntry.title}? This cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteManualEntry(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmManualDelete} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600">Delete</button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
