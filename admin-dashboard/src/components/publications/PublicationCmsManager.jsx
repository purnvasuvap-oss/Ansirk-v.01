import { useEffect, useMemo, useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Edit,
  Eye,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  MoveDown,
  MoveUp,
} from 'lucide-react'
import Badge from '../ui/Badge'
import EmptyState from '../ui/EmptyState'
import Modal from '../ui/Modal'
import { inputClass } from '../../utils/uiClasses'
import {
  createCmsChapterId,
  createCmsSubjectId,
  createCmsTopicId,
  deletePublicationChapter,
  deletePublicationQuestion,
  deletePublicationSubject,
  deletePublicationTopic,
  getPublicationCmsTree,
  reorderPublicationChapters,
  reorderPublicationSubjects,
  reorderPublicationTopics,
  removePublicationTopicImage,
  upsertPublicationChapter,
  upsertPublicationQuestion,
  upsertPublicationSubject,
  upsertPublicationTopic,
  uploadPublicationTopicImages,
} from '../../data/publicationCmsRepository'

const QUESTION_TABS = [
  { key: 'mcqQuestions', label: 'MCQ' },
  { key: 'fibQuestions', label: 'Fill in Blanks' },
  { key: 'qaQuestions', label: 'Q&A' },
]

const unicodeFont = 'Noto Sans, Noto Sans Devanagari, Noto Sans Telugu, Noto Sans Tamil, Noto Sans Kannada, Noto Sans Malayalam, system-ui, sans-serif'

const emptySubjectDraft = {
  name: '',
  order: 1,
}

const emptyChapterDraft = {
  title: '',
  order: 1,
}

const emptyTopicDraft = {
  title: '',
  order: 1,
  content: '',
  images: [],
}

const emptyMcqDraft = {
  question: '',
  option1: '',
  option2: '',
  option3: '',
  option4: '',
  option5: '',
  correctOption: 1,
  correctAnswer: '',
}

const emptyFibDraft = {
  question: '',
  answer: '',
  hint: '',
}

const emptyQaDraft = {
  question: '',
  answer: '',
  keywords: '',
  answerType: 'short',
  marks: 2,
}

function Field({ label, children, hint }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

function sortByOrder(left = {}, right = {}) {
  const leftOrder = Number(left.order || 0)
  const rightOrder = Number(right.order || 0)
  return leftOrder - rightOrder
    || String(left.createdAt || '').localeCompare(String(right.createdAt || ''))
    || String(left.title || left.name || '').localeCompare(String(right.title || right.name || ''))
}

function moveItem(list = [], fromIndex = 0, toIndex = 0) {
  const next = [...list]
  const [item] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, item)
  return next
}

function countQuestions(topic = {}) {
  return {
    mcq: Array.isArray(topic.mcqQuestions) ? topic.mcqQuestions.length : 0,
    fib: Array.isArray(topic.fibQuestions) ? topic.fibQuestions.length : 0,
    qa: Array.isArray(topic.qaQuestions) ? topic.qaQuestions.length : 0,
  }
}

function parseCsvList(value = '') {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function createEditorDraft(kind, current = null, context = {}) {
  if (kind === 'subject') {
    return { ...emptySubjectDraft, ...(current || {}), ...context }
  }

  if (kind === 'chapter') {
    return { ...emptyChapterDraft, ...(current || {}), ...context }
  }

  if (kind === 'topic') {
    return {
      ...emptyTopicDraft,
      ...(current || {}),
      images: Array.isArray(current?.images) ? current.images : [],
      ...context,
    }
  }

  if (kind === 'mcq') {
    return { ...emptyMcqDraft, ...(current || {}), ...context }
  }

  if (kind === 'fib') {
    return { ...emptyFibDraft, ...(current || {}), ...context }
  }

  if (kind === 'qa') {
    return {
      ...emptyQaDraft,
      ...(current || {}),
      keywords: Array.isArray(current?.keywords) ? current.keywords.join(', ') : String(current?.keywords || ''),
      ...context,
    }
  }

  return {}
}

function editorTitle(kind, isEditing) {
  const label = kind === 'mcq' ? 'MCQ' : kind === 'fib' ? 'FIB' : kind === 'qa' ? 'Q&A' : kind === 'topic' ? 'Topic' : kind === 'chapter' ? 'Chapter' : 'Subject'
  return `${isEditing ? 'Edit' : 'Add'} ${label}`
}

function SortableShell({ id, label, className = '', handleClassName = '', children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={`flex items-start gap-2 ${isDragging ? 'opacity-90' : ''}`}
    >
      <button
        type="button"
        aria-label={label}
        className={`mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/80 text-slate-400 hover:bg-slate-800 ${handleClassName}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={16} />
      </button>
      <div className={`min-w-0 flex-1 ${className}`}>{children}</div>
    </div>
  )
}

export default function PublicationCmsManager({ publication, mode, showToast }) {
  const publicationId = publication?.id || ''
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [tree, setTree] = useState({ subjects: [] })
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [selectedChapterId, setSelectedChapterId] = useState('')
  const [selectedTopicId, setSelectedTopicId] = useState('')
  const [openSubjectId, setOpenSubjectId] = useState('')
  const [questionTab, setQuestionTab] = useState('mcqQuestions')
  const [editor, setEditor] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [pendingTopicImages, setPendingTopicImages] = useState([])

  const loadTree = async () => {
    if (!publicationId) return
    setLoading(true)
    try {
      const result = await getPublicationCmsTree(publicationId)
      setTree(result)
    } catch (error) {
      showToast?.(error.message || 'Unable to load publication CMS tree', 'error')
      setTree({ subjects: [] })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!publicationId) return
    loadTree()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicationId])

  const subjects = tree.subjects || []

  const selectedSubject = useMemo(() => {
    if (!subjects.length) return null
    return subjects.find((item) => item.id === selectedSubjectId) || subjects[0] || null
  }, [subjects, selectedSubjectId])

  const selectedChapter = useMemo(() => {
    if (!selectedSubject?.chapters?.length) return null
    return selectedSubject.chapters.find((item) => item.id === selectedChapterId) || selectedSubject.chapters[0] || null
  }, [selectedSubject, selectedChapterId])

  const selectedTopic = useMemo(() => {
    if (!selectedChapter?.topics?.length) return null
    return selectedChapter.topics.find((item) => item.id === selectedTopicId) || selectedChapter.topics[0] || null
  }, [selectedChapter, selectedTopicId])

  useEffect(() => {
    if (!subjects.length) {
      setSelectedSubjectId('')
      setSelectedChapterId('')
      setSelectedTopicId('')
      setOpenSubjectId('')
      return
    }

    setOpenSubjectId((current) => (subjects.some((subject) => subject.id === current) ? current : subjects[0].id))
    setSelectedSubjectId((current) => (subjects.some((subject) => subject.id === current) ? current : subjects[0].id))
  }, [subjects])

  useEffect(() => {
    if (!selectedSubject?.chapters?.length) {
      setSelectedChapterId('')
      setSelectedTopicId('')
      return
    }

    setSelectedChapterId((current) => (selectedSubject.chapters.some((chapter) => chapter.id === current) ? current : selectedSubject.chapters[0].id))
  }, [selectedSubject])

  useEffect(() => {
    if (!selectedChapter?.topics?.length) {
      setSelectedTopicId('')
      return
    }

    setSelectedTopicId((current) => (selectedChapter.topics.some((topic) => topic.id === current) ? current : selectedChapter.topics[0].id))
  }, [selectedChapter])

  const selectedQuestionList = useMemo(() => {
    if (!selectedTopic) return []
    return Array.isArray(selectedTopic[questionTab]) ? selectedTopic[questionTab] : []
  }, [selectedTopic, questionTab])

  const dragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const openEditor = (kind, current = null, context = {}) => {
    setEditor({
      kind,
      mode: current ? 'edit' : 'add',
      draft: createEditorDraft(kind, current, context),
      context,
    })
  }

  const closeEditor = () => {
    if (saving) return
    setEditor(null)
    setPendingTopicImages([])
  }

  const updateDraft = (key, value) => {
    setEditor((current) => (current ? {
      ...current,
      draft: {
        ...current.draft,
        [key]: value,
      },
    } : current))
  }

  const handleQuestionOptionChange = (key, value) => {
    updateDraft(key, value)
  }

  const saveEditor = async () => {
    if (!editor?.kind || !publicationId) return

    const { kind, draft, context } = editor
    setSaving(true)
    try {
      if (kind === 'subject') {
        const subjectId = context.subjectId || draft.subjectId || createCmsSubjectId()
        await upsertPublicationSubject(publicationId, {
          ...draft,
          subjectId,
          order: Number(draft.order || 0),
        }, subjectId)
        showToast?.(editor.mode === 'edit' ? 'Subject updated' : 'Subject added', 'success')
      }

      if (kind === 'chapter') {
        const chapterId = context.chapterId || draft.chapterId || createCmsChapterId()
        await upsertPublicationChapter(publicationId, context.subjectId, {
          ...draft,
          chapterId,
          order: Number(draft.order || 0),
        }, chapterId)
        showToast?.(editor.mode === 'edit' ? 'Chapter updated' : 'Chapter added', 'success')
      }

      if (kind === 'topic') {
        const topicId = context.topicId || draft.topicId || createCmsTopicId()
        const savedTopicId = await upsertPublicationTopic(publicationId, context.subjectId, context.chapterId, {
          ...draft,
          topicId,
          order: Number(draft.order || 0),
          images: draft.images || [],
        }, topicId)

        if (pendingTopicImages.length) {
          await uploadPublicationTopicImages(publicationId, context.subjectId, context.chapterId, savedTopicId, pendingTopicImages)
        }

        showToast?.(editor.mode === 'edit' ? 'Topic updated' : 'Topic added', 'success')
      }

      if (kind === 'mcq') {
        await upsertPublicationQuestion(publicationId, context.subjectId, context.chapterId, context.topicId, 'mcqQuestions', {
          ...draft,
          correctOption: Number(draft.correctOption || 1),
        }, context.questionId)
        showToast?.(editor.mode === 'edit' ? 'MCQ updated' : 'MCQ added', 'success')
      }

      if (kind === 'fib') {
        await upsertPublicationQuestion(publicationId, context.subjectId, context.chapterId, context.topicId, 'fibQuestions', draft, context.questionId)
        showToast?.(editor.mode === 'edit' ? 'Fill in the blank updated' : 'Fill in the blank added', 'success')
      }

      if (kind === 'qa') {
        await upsertPublicationQuestion(publicationId, context.subjectId, context.chapterId, context.topicId, 'qaQuestions', {
          ...draft,
          keywords: parseCsvList(draft.keywords),
          marks: Number(draft.marks || 0),
        }, context.questionId)
        showToast?.(editor.mode === 'edit' ? 'Q&A updated' : 'Q&A added', 'success')
      }

      await loadTree()
      closeEditor()
    } catch (error) {
      showToast?.(error.message || 'Unable to save publication CMS item', 'error')
    } finally {
      setSaving(false)
    }
  }

  const requestDelete = (kind, context = {}) => {
    setDeleteTarget({ kind, context })
  }

  const confirmDelete = async () => {
    if (!deleteTarget || !publicationId) return
    setSaving(true)
    try {
      const { kind, context } = deleteTarget

      if (kind === 'subject') {
        await deletePublicationSubject(publicationId, context.subjectId)
      }

      if (kind === 'chapter') {
        await deletePublicationChapter(publicationId, context.subjectId, context.chapterId)
      }

      if (kind === 'topic') {
        await deletePublicationTopic(publicationId, context.subjectId, context.chapterId, context.topicId)
      }

      if (kind === 'mcq' || kind === 'fib' || kind === 'qa') {
        await deletePublicationQuestion(publicationId, context.subjectId, context.chapterId, context.topicId, kind === 'mcq' ? 'mcqQuestions' : kind === 'fib' ? 'fibQuestions' : 'qaQuestions', context.questionId)
      }

      showToast?.(`${kind} deleted`, 'success')
      await loadTree()
      setDeleteTarget(null)
    } catch (error) {
      showToast?.(error.message || 'Unable to delete item', 'error')
    } finally {
      setSaving(false)
    }
  }

  const moveSubject = async (index, direction) => {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= subjects.length) return
    const nextSubjects = moveItem(subjects, index, nextIndex)
    setTree((current) => ({ ...current, subjects: nextSubjects }))
    await reorderPublicationSubjects(publicationId, nextSubjects.map((item) => item.id))
    await loadTree()
  }

  const moveChapter = async (subject, index, direction) => {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= subject.chapters.length) return
    const nextChapters = moveItem(subject.chapters, index, nextIndex)
    setTree((current) => ({
      ...current,
      subjects: current.subjects.map((item) => (item.id === subject.id ? { ...item, chapters: nextChapters } : item)),
    }))
    await reorderPublicationChapters(publicationId, subject.id, nextChapters.map((item) => item.id))
    await loadTree()
  }

  const moveTopic = async (subject, chapter, index, direction) => {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= chapter.topics.length) return
    const nextTopics = moveItem(chapter.topics, index, nextIndex)
    setTree((current) => ({
      ...current,
      subjects: current.subjects.map((item) => {
        if (item.id !== subject.id) return item
        return {
          ...item,
          chapters: item.chapters.map((entry) => (entry.id === chapter.id ? { ...entry, topics: nextTopics } : entry)),
        }
      }),
    }))
    await reorderPublicationTopics(publicationId, subject.id, chapter.id, nextTopics.map((item) => item.id))
    await loadTree()
  }

  const handleSubjectDragEnd = async ({ active, over }) => {
    if (!over || active.id === over.id) return
    const oldIndex = subjects.findIndex((item) => item.id === active.id)
    const newIndex = subjects.findIndex((item) => item.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const nextSubjects = moveItem(subjects, oldIndex, newIndex)
    setTree((current) => ({ ...current, subjects: nextSubjects }))
    setSaving(true)
    try {
      await reorderPublicationSubjects(publicationId, nextSubjects.map((item) => item.id))
      await loadTree()
    } finally {
      setSaving(false)
    }
  }

  const handleChapterDragEnd = async (subject, { active, over }) => {
    if (!over || active.id === over.id) return
    const oldIndex = subject.chapters.findIndex((item) => item.id === active.id)
    const newIndex = subject.chapters.findIndex((item) => item.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const nextChapters = moveItem(subject.chapters, oldIndex, newIndex)
    setTree((current) => ({
      ...current,
      subjects: current.subjects.map((item) => (item.id === subject.id ? { ...item, chapters: nextChapters } : item)),
    }))
    setSaving(true)
    try {
      await reorderPublicationChapters(publicationId, subject.id, nextChapters.map((item) => item.id))
      await loadTree()
    } finally {
      setSaving(false)
    }
  }

  const handleTopicDragEnd = async (subject, chapter, { active, over }) => {
    if (!over || active.id === over.id) return
    const oldIndex = chapter.topics.findIndex((item) => item.id === active.id)
    const newIndex = chapter.topics.findIndex((item) => item.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const nextTopics = moveItem(chapter.topics, oldIndex, newIndex)
    setTree((current) => ({
      ...current,
      subjects: current.subjects.map((item) => {
        if (item.id !== subject.id) return item
        return {
          ...item,
          chapters: item.chapters.map((entry) => (entry.id === chapter.id ? { ...entry, topics: nextTopics } : entry)),
        }
      }),
    }))
    setSaving(true)
    try {
      await reorderPublicationTopics(publicationId, subject.id, chapter.id, nextTopics.map((item) => item.id))
      await loadTree()
    } finally {
      setSaving(false)
    }
  }

  const renderQuestionCard = (question, index) => {
    if (questionTab === 'mcqQuestions') {
      const options = [question.option1, question.option2, question.option3, question.option4, question.option5].filter(Boolean)
      return (
        <div key={question.id || `${question.question}-${index}`} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge label="MCQ" type="info" />
                <Badge label={question.source || 'admin_manual'} type="neutral" />
              </div>
              <p className="text-lg font-bold text-slate-100">{index + 1}. {question.question}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => openEditor('mcq', question, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id, questionId: question.id })} className="flex h-9 items-center gap-2 rounded-xl border border-amber-500/40 px-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"><Edit size={15} />Edit</button>
              <button type="button" onClick={() => requestDelete('mcq', { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id, questionId: question.id })} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={15} />Delete</button>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
            {options.map((option, optionIndex) => (
              <div key={`${question.id || index}-option-${optionIndex}`} className={`rounded-xl border p-3 text-sm ${Number(question.correctOption) === optionIndex + 1 ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100' : 'border-slate-700 bg-slate-950/70 text-slate-300'}`}>
                {optionIndex + 1}. {option}
              </div>
            ))}
          </div>
          {question.correctAnswer && <p className="mt-3 text-sm font-semibold text-emerald-300">Correct answer: {question.correctAnswer}</p>}
        </div>
      )
    }

    if (questionTab === 'fibQuestions') {
      return (
        <div key={question.id || `${question.question}-${index}`} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge label="Fill in the Blanks" type="warning" />
                <Badge label={question.source || 'admin_manual'} type="neutral" />
              </div>
              <p className="text-lg font-bold text-slate-100">{index + 1}. {question.question}</p>
              <p className="text-sm font-semibold text-amber-300">Answer: {question.answer}</p>
              {question.hint && <p className="text-xs text-slate-500">Hint: {question.hint}</p>}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => openEditor('fib', question, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id, questionId: question.id })} className="flex h-9 items-center gap-2 rounded-xl border border-amber-500/40 px-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"><Edit size={15} />Edit</button>
              <button type="button" onClick={() => requestDelete('fib', { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id, questionId: question.id })} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={15} />Delete</button>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div key={question.id || `${question.question}-${index}`} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge label="Q&A" type="success" />
              <Badge label={question.answerType || 'short'} type="info" />
              <Badge label={`${question.marks || 0} marks`} type="neutral" />
              <Badge label={question.source || 'admin_manual'} type="neutral" />
            </div>
            <p className="text-lg font-bold text-slate-100">{index + 1}. {question.question}</p>
            <p className="text-sm leading-6 text-slate-300">{question.answer || question.modelAnswer}</p>
            {Array.isArray(question.keywords) && question.keywords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {question.keywords.map((keyword) => (
                  <span key={`${question.id || index}-${keyword}`} className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
                    {keyword}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => openEditor('qa', question, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id, questionId: question.id })} className="flex h-9 items-center gap-2 rounded-xl border border-amber-500/40 px-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"><Edit size={15} />Edit</button>
            <button type="button" onClick={() => requestDelete('qa', { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id, questionId: question.id })} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={15} />Delete</button>
          </div>
        </div>
      </div>
    )
  }

  if (!publicationId) {
    return <EmptyState icon={BookOpen} title="No publication selected" subtitle="Open a publication to manage subjects, chapters, topics, and questions." />
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Manual CMS</p>
            <h3 className="mt-1 text-xl font-bold text-slate-100">{publication?.name || 'Publication'}</h3>
            <p className="mt-1 text-sm text-slate-400">Subjects, chapters, topics, and questions are stored manually under nested Firestore collections. Unicode text is preserved exactly as typed.</p>
          </div>
          <button type="button" onClick={() => openEditor('subject', null, { order: (subjects.length || 0) + 1 })} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            <Plus size={16} />
            Add Subject
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-4">
          {loading ? <EmptyState icon={BookOpen} title="Loading CMS tree..." subtitle="Reading nested subjects, chapters, topics, and questions." /> : null}

          {!loading && !subjects.length && (
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              subtitle="Add the first subject to start building the publication tree."
            />
          )}

          <DndContext sensors={dragSensors} collisionDetection={closestCenter} onDragEnd={handleSubjectDragEnd}>
            <SortableContext items={subjects.map((item) => item.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-3">
                {subjects.map((subject, subjectIndex) => {
                  const isOpen = openSubjectId === subject.id
                  const subjectQuestions = subject.chapters.reduce((summary, chapter) => summary + chapter.topics.reduce((topicSum, topic) => {
                    const counts = countQuestions(topic)
                    return topicSum + counts.mcq + counts.fib + counts.qa
                  }, 0), 0)

                  return (
                    <SortableShell key={subject.id} id={subject.id} label={`Drag subject ${subject.name || 'subject'}`} className="w-full">
                      <section className={`rounded-2xl border p-3 ${isOpen ? 'border-blue-500/50 bg-blue-500/10' : 'border-slate-700 bg-slate-950/70'}`}>
                        <button
                          type="button"
                          onClick={() => setOpenSubjectId((current) => (current === subject.id ? '' : subject.id))}
                          className="flex w-full items-start justify-between gap-3 text-left"
                        >
                          <div>
                            <p className="text-base font-bold text-slate-100">{subject.name || 'Untitled Subject'}</p>
                            <p className="mt-1 text-xs text-slate-500">{subject.chapters.length} chapters · {subjectQuestions} questions</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={(event) => { event.stopPropagation(); moveSubject(subjectIndex, -1) }} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800" aria-label="Move subject up"><MoveUp size={14} /></button>
                            <button type="button" onClick={(event) => { event.stopPropagation(); moveSubject(subjectIndex, 1) }} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800" aria-label="Move subject down"><MoveDown size={14} /></button>
                            <Badge label={isOpen ? 'Open' : 'Closed'} type={isOpen ? 'success' : 'neutral'} />
                          </div>
                        </button>

                        {isOpen && (
                          <div className="mt-3 space-y-3 border-t border-slate-700 pt-3">
                            <div className="flex flex-wrap gap-2">
                              <button type="button" onClick={() => openEditor('subject', subject, { subjectId: subject.id })} className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"><Edit size={15} />Edit</button>
                              <button type="button" onClick={() => requestDelete('subject', { subjectId: subject.id })} className="flex h-9 items-center gap-2 rounded-xl border border-red-500/40 px-3 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={15} />Delete</button>
                              <button type="button" onClick={() => openEditor('chapter', null, { subjectId: subject.id, order: subject.chapters.length + 1 })} className="flex h-9 items-center gap-2 rounded-xl border border-blue-500/40 px-3 text-sm font-semibold text-blue-200 hover:bg-blue-500/10"><Plus size={15} />Add Chapter</button>
                            </div>

                            <DndContext
                              sensors={dragSensors}
                              collisionDetection={closestCenter}
                              onDragEnd={(event) => handleChapterDragEnd(subject, event)}
                            >
                              <SortableContext items={subject.chapters.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                                <div className="space-y-3">
                                  {subject.chapters.map((chapter, chapterIndex) => (
                                    <SortableShell key={chapter.id} id={chapter.id} label={`Drag chapter ${chapter.title || `chapter ${chapterIndex + 1}`}`} className="w-full">
                                      <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-3">
                                        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSelectedSubjectId(subject.id)
                                              setSelectedChapterId(chapter.id)
                                              setSelectedTopicId(chapter.topics[0]?.id || '')
                                            }}
                                            className="text-left"
                                          >
                                            <p className="font-semibold text-slate-100">{chapter.title || 'Untitled Chapter'}</p>
                                            <p className="mt-1 text-xs text-slate-500">{chapter.topics.length} topics</p>
                                          </button>
                                          <div className="flex flex-wrap gap-2">
                                            <button type="button" onClick={() => moveChapter(subject, chapterIndex, -1)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800" aria-label="Move chapter up"><MoveUp size={14} /></button>
                                            <button type="button" onClick={() => moveChapter(subject, chapterIndex, 1)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800" aria-label="Move chapter down"><MoveDown size={14} /></button>
                                            <button type="button" onClick={() => openEditor('chapter', chapter, { subjectId: subject.id, chapterId: chapter.id })} className="rounded-lg border border-slate-600 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"><Edit size={14} className="inline-block" /> Edit</button>
                                            <button type="button" onClick={() => requestDelete('chapter', { subjectId: subject.id, chapterId: chapter.id })} className="rounded-lg border border-red-500/40 px-2 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={14} className="inline-block" /> Delete</button>
                                            <button type="button" onClick={() => openEditor('topic', null, { subjectId: subject.id, chapterId: chapter.id, order: chapter.topics.length + 1 })} className="rounded-lg border border-blue-500/40 px-2 py-1 text-xs font-semibold text-blue-200 hover:bg-blue-500/10"><Plus size={14} className="inline-block" /> Topic</button>
                                          </div>
                                        </div>

                                        <div className="mt-3 space-y-2">
                                          {chapter.topics.length ? (
                                            <DndContext
                                              sensors={dragSensors}
                                              collisionDetection={closestCenter}
                                              onDragEnd={(event) => handleTopicDragEnd(subject, chapter, event)}
                                            >
                                              <SortableContext items={chapter.topics.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                                                <div className="space-y-2">
                                                  {chapter.topics.map((topic, topicIndex) => {
                                                    const counts = countQuestions(topic)
                                                    const isSelected = selectedTopic?.id === topic.id

                                                    return (
                                                      <SortableShell key={topic.id} id={topic.id} label={`Drag topic ${topic.title || `topic ${topicIndex + 1}`}`} className="w-full">
                                                        <div className={`rounded-xl border p-3 ${isSelected ? 'border-blue-500/50 bg-blue-500/10' : 'border-slate-700 bg-slate-950/70'}`}>
                                                          <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                                                            <button
                                                              type="button"
                                                              onClick={() => {
                                                                setSelectedSubjectId(subject.id)
                                                                setSelectedChapterId(chapter.id)
                                                                setSelectedTopicId(topic.id)
                                                              }}
                                                              className="text-left"
                                                            >
                                                              <p className="font-semibold text-slate-100">{topic.title || `Topic ${topic.order || topicIndex + 1}`}</p>
                                                              <p className="mt-1 text-xs text-slate-500">{topic.content ? `${topic.content.slice(0, 90)}${topic.content.length > 90 ? '…' : ''}` : 'Empty topic container'}</p>
                                                              <div className="mt-2 flex flex-wrap gap-2">
                                                                <Badge label={`${counts.mcq} MCQ`} type="info" />
                                                                <Badge label={`${counts.fib} FIB`} type="warning" />
                                                                <Badge label={`${counts.qa} Q&A`} type="success" />
                                                                <Badge label={`${Array.isArray(topic.images) ? topic.images.length : 0} images`} type="neutral" />
                                                              </div>
                                                            </button>
                                                            <div className="flex flex-wrap gap-2">
                                                              <button type="button" onClick={() => moveTopic(subject, chapter, topicIndex, -1)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800" aria-label="Move topic up"><MoveUp size={14} /></button>
                                                              <button type="button" onClick={() => moveTopic(subject, chapter, topicIndex, 1)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800" aria-label="Move topic down"><MoveDown size={14} /></button>
                                                              <button type="button" onClick={() => openEditor('topic', topic, { subjectId: subject.id, chapterId: chapter.id, topicId: topic.id })} className="rounded-lg border border-slate-600 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"><Edit size={14} className="inline-block" /> Edit</button>
                                                              <button type="button" onClick={() => requestDelete('topic', { subjectId: subject.id, chapterId: chapter.id, topicId: topic.id })} className="rounded-lg border border-red-500/40 px-2 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={14} className="inline-block" /> Delete</button>
                                                            </div>
                                                          </div>
                                                        </div>
                                                      </SortableShell>
                                                    )
                                                  })}
                                                </div>
                                              </SortableContext>
                                            </DndContext>
                                          ) : (
                                            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-500">
                                              No topics yet. Add a manual topic container for this chapter.
                                            </div>
                                          )}
                                        </div>
                                      </section>
                                    </SortableShell>
                                  ))}
                                </div>
                              </SortableContext>
                            </DndContext>
                          </div>
                        )}
                      </section>
                    </SortableShell>
                  )
                })}
              </div>
            </SortableContext>
          </DndContext>
        </aside>

        <section className="space-y-4">
          {!selectedSubject || !selectedChapter || !selectedTopic ? (
            <EmptyState icon={FileText} title="Select a topic" subtitle="Choose a subject, chapter, and topic from the left tree to edit content and practice questions." />
          ) : (
            <>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge label={selectedSubject.name || 'Subject'} type="info" />
                      <Badge label={selectedChapter.title || 'Chapter'} type="neutral" />
                      <Badge label={selectedTopic.title || 'Untitled Topic'} type="success" />
                    </div>
                    <p className="mt-3 text-2xl font-black text-slate-100">
                      {mode === 'CONTENT' ? 'Topic Content' : 'Topic Practice'}
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Manual entries are stored under the selected subject, chapter, and topic. Content is preserved in Unicode exactly as typed.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mode === 'CONTENT' && (
                      <>
                        <button type="button" onClick={() => openEditor('topic', selectedTopic, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id })} className="flex h-10 items-center gap-2 rounded-xl border border-blue-500/40 px-4 text-sm font-semibold text-blue-200 hover:bg-blue-500/10"><Edit size={16} />Edit Topic</button>
                        <button type="button" onClick={() => requestDelete('topic', { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id })} className="flex h-10 items-center gap-2 rounded-xl border border-red-500/40 px-4 text-sm font-semibold text-red-300 hover:bg-red-500/10"><Trash2 size={16} />Delete Topic</button>
                      </>
                    )}
                    {mode === 'PRACTICE' && (
                      <>
                        {QUESTION_TABS.map((tab) => (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setQuestionTab(tab.key)}
                            className={`h-10 rounded-xl px-4 text-sm font-semibold ${
                              questionTab === tab.key ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {mode === 'CONTENT' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Topic Title</p>
                        <p className="mt-1 text-xl font-bold text-slate-100">{selectedTopic.title || 'Untitled Topic'}</p>
                      </div>
                      <button type="button" onClick={() => openEditor('topic', selectedTopic, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id })} className="h-10 rounded-xl border border-blue-500/40 px-4 text-sm font-semibold text-blue-200 hover:bg-blue-500/10">
                        <Edit size={16} className="mr-2 inline-block" />
                        Edit
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Content</p>
                    <div
                      className="mt-3 whitespace-pre-wrap rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-sm leading-7 text-slate-300"
                      dir="auto"
                      style={{ fontFamily: unicodeFont }}
                    >
                      {selectedTopic.content || 'No topic content yet.'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Images</p>
                          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">
                        <Upload size={16} />
                        Upload Images
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(event) => {
                            setPendingTopicImages(Array.from(event.target.files || []))
                            openEditor('topic', selectedTopic, {
                              subjectId: selectedSubject.id,
                              chapterId: selectedChapter.id,
                              topicId: selectedTopic.id,
                            })
                          }}
                        />
                      </label>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-3">
                      {Array.isArray(selectedTopic.images) && selectedTopic.images.length > 0 ? selectedTopic.images.map((image, index) => (
                        <div key={`${selectedTopic.id}-image-${index}`} className="relative overflow-hidden rounded-xl border border-slate-700 bg-slate-950/80">
                          <img src={image.url} alt={image.caption || `Topic image ${index + 1}`} className="h-28 w-28 object-cover" />
                          <button
                            type="button"
                            onClick={async () => {
                              setSaving(true)
                              try {
                                await removePublicationTopicImage(publicationId, selectedSubject.id, selectedChapter.id, selectedTopic.id, index)
                                showToast?.('Image removed', 'success')
                                await loadTree()
                              } catch (error) {
                                showToast?.(error.message || 'Unable to remove image', 'error')
                              } finally {
                                setSaving(false)
                              }
                            }}
                            className="absolute right-1 top-1 rounded-full bg-slate-950/80 p-1 text-white hover:bg-red-500"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )) : <p className="text-sm text-slate-500">No topic images yet.</p>}
                    </div>
                  </div>
                </div>
              )}

              {mode === 'PRACTICE' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge label={`${selectedQuestionList.length} questions`} type="info" />
                      <Badge label={questionTab === 'mcqQuestions' ? 'MCQ' : questionTab === 'fibQuestions' ? 'Fill in Blanks' : 'Q&A'} type="neutral" />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" onClick={() => openEditor(questionTab === 'mcqQuestions' ? 'mcq' : questionTab === 'fibQuestions' ? 'fib' : 'qa', null, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id })} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                        <Plus size={16} />
                        Add Question
                      </button>
                      <button type="button" onClick={() => openEditor('topic', selectedTopic, { subjectId: selectedSubject.id, chapterId: selectedChapter.id, topicId: selectedTopic.id })} className="flex h-10 items-center gap-2 rounded-xl border border-blue-500/40 px-4 text-sm font-semibold text-blue-200 hover:bg-blue-500/10">
                        <Edit size={16} />
                        Edit Topic
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {selectedQuestionList.length ? selectedQuestionList.map(renderQuestionCard) : (
                      <EmptyState
                        icon={BookOpen}
                        title="No questions yet"
                        subtitle="Add MCQ, fill-in-the-blanks, or Q&A questions for this topic."
                      />
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <Modal
        isOpen={Boolean(editor)}
        onClose={closeEditor}
        title={editor ? editorTitle(editor.kind, editor.mode === 'edit') : ''}
        size="xl"
      >
        {editor && (
          <div className="space-y-4">
            {(editor.kind === 'subject' || editor.kind === 'chapter' || editor.kind === 'topic') && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Field label={editor.kind === 'subject' ? 'Subject Name' : editor.kind === 'chapter' ? 'Chapter Title' : 'Topic Title (optional)'}>
                  <input
                    className={inputClass(true)}
                    value={editor.draft.name || editor.draft.title || ''}
                    onChange={(event) => updateDraft(editor.kind === 'subject' ? 'name' : 'title', event.target.value)}
                    placeholder={editor.kind === 'subject' ? 'Physics' : editor.kind === 'chapter' ? 'Electricity' : 'Optional topic title'}
                  />
                </Field>
                <Field label="Order">
                  <input
                    className={inputClass(true)}
                    type="number"
                    min="1"
                    value={editor.draft.order || 1}
                    onChange={(event) => updateDraft('order', event.target.value)}
                  />
                </Field>
                {editor.kind === 'topic' && (
                  <div className="lg:col-span-2">
                    <Field label="Topic Content" hint="Unicode text is preserved exactly as typed.">
                      <textarea
                        className="min-h-40 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        dir="auto"
                        style={{ fontFamily: unicodeFont }}
                        value={editor.draft.content || ''}
                        onChange={(event) => updateDraft('content', event.target.value)}
                        placeholder="Paste multilingual content exactly as typed."
                      />
                    </Field>
                  </div>
                )}
                {editor.kind === 'topic' && (
                  <div className="lg:col-span-2">
                    <Field label="Upload Images">
                      <input
                        className={inputClass(true)}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(event) => setPendingTopicImages(Array.from(event.target.files || []))}
                      />
                      <p className="mt-1 text-xs text-slate-500">Images are stored in Firebase Storage and linked into the topic document.</p>
                    </Field>
                  </div>
                )}
              </div>
            )}

            {editor.kind === 'mcq' && (
              <div className="grid grid-cols-1 gap-4">
                <Field label="Question">
                  <textarea
                    className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    dir="auto"
                    style={{ fontFamily: unicodeFont }}
                    value={editor.draft.question}
                    onChange={(event) => updateDraft('question', event.target.value)}
                  />
                </Field>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {['option1', 'option2', 'option3', 'option4', 'option5'].map((optionKey, index) => (
                    <Field key={optionKey} label={`Option ${index + 1}`}>
                      <input
                        className={inputClass(true)}
                        value={editor.draft[optionKey] || ''}
                        onChange={(event) => handleQuestionOptionChange(optionKey, event.target.value)}
                        placeholder={`Option ${index + 1}`}
                      />
                    </Field>
                  ))}
                </div>
                <Field label="Correct Option">
                  <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5].map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => updateDraft('correctOption', option)}
                        className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                          Number(editor.draft.correctOption || 1) === option ? 'border-blue-500 bg-blue-500/10 text-blue-200' : 'border-slate-600 bg-slate-700 text-slate-300'
                        }`}
                      >
                        Option {option}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
            )}

            {editor.kind === 'fib' && (
              <div className="grid grid-cols-1 gap-4">
                <Field label="Question">
                  <textarea
                    className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    dir="auto"
                    style={{ fontFamily: unicodeFont }}
                    value={editor.draft.question}
                    onChange={(event) => updateDraft('question', event.target.value)}
                    placeholder="Use ___ for the blank"
                  />
                </Field>
                <Field label="Answer">
                  <input className={inputClass(true)} value={editor.draft.answer} onChange={(event) => updateDraft('answer', event.target.value)} />
                </Field>
                <Field label="Hint">
                  <input className={inputClass(true)} value={editor.draft.hint} onChange={(event) => updateDraft('hint', event.target.value)} />
                </Field>
              </div>
            )}

            {editor.kind === 'qa' && (
              <div className="grid grid-cols-1 gap-4">
                <Field label="Question">
                  <textarea
                    className="min-h-28 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    dir="auto"
                    style={{ fontFamily: unicodeFont }}
                    value={editor.draft.question}
                    onChange={(event) => updateDraft('question', event.target.value)}
                  />
                </Field>
                <Field label="Model Answer">
                  <textarea
                    className="min-h-32 w-full rounded-xl border border-slate-600 bg-slate-700 p-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    dir="auto"
                    style={{ fontFamily: unicodeFont }}
                    value={editor.draft.answer}
                    onChange={(event) => updateDraft('answer', event.target.value)}
                  />
                </Field>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Field label="Keywords">
                    <input
                      className={inputClass(true)}
                      value={editor.draft.keywords}
                      onChange={(event) => updateDraft('keywords', event.target.value)}
                      placeholder="Comma separated keywords"
                    />
                  </Field>
                  <Field label="Answer Type">
                    <select className={inputClass(true)} value={editor.draft.answerType} onChange={(event) => updateDraft('answerType', event.target.value)}>
                      <option value="one_word">One Word</option>
                      <option value="short">Short Answer</option>
                      <option value="long">Long Answer</option>
                    </select>
                  </Field>
                  <Field label="Marks">
                    <input className={inputClass(true)} type="number" min="0" value={editor.draft.marks} onChange={(event) => updateDraft('marks', event.target.value)} />
                  </Field>
                </div>
              </div>
            )}

            {editor.kind === 'topic' && Array.isArray(editor.draft.images) && editor.draft.images.length > 0 && (
              <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Existing Images</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {editor.draft.images.map((image, index) => (
                    <div key={`${image.url || index}`} className="relative overflow-hidden rounded-xl border border-slate-700 bg-slate-950/80">
                      <img src={image.url} alt={image.caption || `Image ${index + 1}`} className="h-28 w-28 object-cover" />
                      <button
                        type="button"
                        onClick={() => updateDraft('images', editor.draft.images.filter((_, imageIndex) => imageIndex !== index))}
                        className="absolute right-1 top-1 rounded-full bg-slate-950/80 p-1 text-white hover:bg-red-500"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-slate-700 pt-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(editor.mode === 'edit' ? {
                  kind: editor.kind,
                  context: editor.context,
                } : null)}
                disabled={editor.mode !== 'edit'}
                className="h-10 rounded-xl border border-red-500/40 px-4 text-sm font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              >
                Delete
              </button>
              <div className="flex gap-3">
                <button type="button" onClick={closeEditor} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                  Cancel
                </button>
                <button type="button" onClick={saveEditor} disabled={saving} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60">
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
        {deleteTarget && (
          <>
            <p className="text-sm leading-6 text-slate-300">
              Are you sure you want to delete this {deleteTarget.kind}? This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                Cancel
              </button>
              <button type="button" onClick={confirmDelete} disabled={saving} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60">
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
