import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Edit,
  Eye,
  Link,
  Plus,
  Trash2,
  Video,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import FilterBar from '../../components/ui/FilterBar'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'

const contentData = [
  { id: 1, title: 'Basic Survival Skills - Fire Safety', type: 'Survival Skills', targetGrades: ['6', '7', '8'], targetSchools: 'All Schools', youtubeLink: 'https://youtube.com/watch?v=dummy1', thumbnail: null, duration: '12:34', views: 1240, uploadedOn: '10 Mar 2026', status: 'Published' },
  { id: 2, title: 'Science Experiment - Baking Soda Volcano', type: 'Science Experiment', targetGrades: ['4', '5', '6'], targetSchools: 'All Schools', youtubeLink: 'https://youtube.com/watch?v=dummy2', thumbnail: null, duration: '08:22', views: 2180, uploadedOn: '15 Mar 2026', status: 'Published' },
  { id: 3, title: 'DIY Paper Craft - Origami Basics', type: 'Art & Craft', targetGrades: ['1', '2', '3', '4'], targetSchools: 'All Schools', youtubeLink: 'https://youtube.com/watch?v=dummy3', thumbnail: null, duration: '15:10', views: 980, uploadedOn: '20 Mar 2026', status: 'Published' },
  { id: 4, title: 'Understanding AI and Technology', type: 'Technology Update', targetGrades: ['8', '9', '10'], targetSchools: 'Sri Vidya School, New Era Academy', youtubeLink: 'https://youtube.com/watch?v=dummy4', thumbnail: null, duration: '20:05', views: 540, uploadedOn: '01 Apr 2026', status: 'Draft' },
  { id: 5, title: 'First Aid Basics for Kids', type: 'Survival Skills', targetGrades: ['5', '6', '7', '8', '9', '10'], targetSchools: 'All Schools', youtubeLink: 'https://youtube.com/watch?v=dummy5', thumbnail: null, duration: '18:45', views: 1870, uploadedOn: '05 Apr 2026', status: 'Published' },
]

const contentTypes = ['Survival Skills', 'Science Experiment', 'Art & Craft', 'Technology Update', 'General Knowledge', 'Life Skills']
const tabs = ['All Content', 'Survival Skills', 'Science Experiment', 'Art & Craft', 'Technology Update', 'General Knowledge']
const grades = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const schools = ['Sri Vidya School', 'Saraswathi High School', 'Little Flowers Academy', 'New Era Academy', 'Bright Future School', 'Gurukul Public School']

const emptyContent = {
  title: '',
  type: 'Survival Skills',
  targetGrades: [],
  targetSchools: 'All Schools',
  youtubeLink: '',
  thumbnail: null,
  duration: '00:00',
  views: 0,
  uploadedOn: '08 Jun 2026',
  status: 'Draft',
}

function badgeType(value) {
  if (value === 'Published') return 'success'
  if (value === 'Draft') return 'warning'
  if (value === 'Survival Skills') return 'info'
  if (value === 'Science Experiment') return 'success'
  if (value === 'Art & Craft') return 'warning'
  if (value === 'Technology Update') return 'neutral'
  return 'info'
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

export default function Content() {
  const { showToast } = useOutletContext()
  const [items, setItems] = useState(contentData)
  const [activeTab, setActiveTab] = useState('All Content')
  const [search, setSearch] = useState('')
  const [gradeFilter, setGradeFilter] = useState('All')
  const [schoolFilter, setSchoolFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingContent, setEditingContent] = useState(null)
  const [deleteContent, setDeleteContent] = useState(null)
  const [form, setForm] = useState(emptyContent)
  const [targetMode, setTargetMode] = useState('All Schools')
  const [specificSchools, setSpecificSchools] = useState([])
  const [notice, setNotice] = useState('')

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesTab = activeTab === 'All Content' || item.type === activeTab
      const matchesSearch = item.title.toLowerCase().includes(search.trim().toLowerCase())
      const matchesGrade = gradeFilter === 'All' || item.targetGrades.includes(gradeFilter)
      const matchesSchool = schoolFilter === 'All' || item.targetSchools === 'All Schools' || item.targetSchools.includes(schoolFilter)
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter
      return matchesTab && matchesSearch && matchesGrade && matchesSchool && matchesStatus
    })
  }, [items, activeTab, search, gradeFilter, schoolFilter, statusFilter])

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const openAddModal = () => {
    setEditingContent(null)
    setForm(emptyContent)
    setTargetMode('All Schools')
    setSpecificSchools([])
    setNotice('')
    setModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditingContent(item)
    setForm(item)
    setTargetMode(item.targetSchools === 'All Schools' ? 'All Schools' : 'Specific Schools')
    setSpecificSchools(item.targetSchools === 'All Schools' ? [] : item.targetSchools.split(', '))
    setNotice('')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditingContent(null)
    setForm(emptyContent)
    setNotice('')
  }

  const toggleGrade = (grade) => {
    updateForm('targetGrades', form.targetGrades.includes(grade) ? form.targetGrades.filter((item) => item !== grade) : [...form.targetGrades, grade])
  }

  const toggleSpecificSchool = (school) => {
    setSpecificSchools((current) => (current.includes(school) ? current.filter((item) => item !== school) : [...current, school]))
  }

  const saveContent = () => {
    if (!form.title.trim() || !form.youtubeLink.trim().startsWith('http') || !form.targetGrades.length) {
      setNotice('Title, valid YouTube link, and at least one grade are required.')
      return
    }

    const payload = {
      ...form,
      targetSchools: targetMode === 'All Schools' ? 'All Schools' : specificSchools.join(', '),
    }

    if (targetMode === 'Specific Schools' && !specificSchools.length) {
      setNotice('Select at least one school or choose All Schools.')
      return
    }

    if (editingContent) {
      setItems((current) => current.map((item) => (item.id === editingContent.id ? { ...payload, id: editingContent.id } : item)))
      showToast('Content updated successfully', 'success')
      closeModal()
      return
    }

    setItems((current) => [...current, { ...payload, id: current.length ? Math.max(...current.map((item) => item.id)) + 1 : 1 }])
    showToast('Content added successfully', 'success')
    closeModal()
  }

  const copyLink = async (linkValue) => {
    try {
      await navigator.clipboard.writeText(linkValue)
      showToast('Copied YouTube link', 'success')
    } catch {
      showToast('Copy failed in this browser context', 'error')
    }
  }

  const confirmDelete = () => {
    setItems((current) => current.filter((item) => item.id !== deleteContent.id))
    setDeleteContent(null)
    showToast('Content deleted successfully', 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Content"
        subtitle="Manage enrichment videos for students"
        action={{ label: 'Add Content', icon: Plus, onClick: openAddModal }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Content" value={items.length} icon={Video} color="blue" />
        <StatCard title="Published" value={items.filter((item) => item.status === 'Published').length} icon={Video} color="emerald" />
        <StatCard title="Drafts" value={items.filter((item) => item.status === 'Draft').length} icon={Video} color="amber" />
        <StatCard title="Views" value={items.reduce((sum, item) => sum + item.views, 0).toLocaleString('en-IN')} icon={Eye} color="violet" />
      </div>

      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-700 bg-slate-800 p-2 shadow-lg">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`h-10 shrink-0 rounded-xl px-4 text-sm font-semibold transition ${activeTab === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <FilterBar>
        <SearchBar value={search} onChange={setSearch} placeholder="Search by title" />
        <select className={inputClass(true)} value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)}>
          <option>All</option>
          {grades.map((grade) => (
            <option key={grade}>{grade}</option>
          ))}
        </select>
        <select className={inputClass(true)} value={schoolFilter} onChange={(event) => setSchoolFilter(event.target.value)}>
          <option>All</option>
          {schools.map((school) => (
            <option key={school}>{school}</option>
          ))}
        </select>
        <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>All</option>
          <option>Published</option>
          <option>Draft</option>
        </select>
      </FilterBar>

      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {filtered.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-lg">
              <div className="relative flex aspect-video items-center justify-center bg-slate-900">
                {item.thumbnail ? <img src={item.thumbnail} alt="" className="h-full w-full object-cover" /> : <Video size={44} className="text-slate-600" />}
                <div className="absolute left-3 top-3">
                  <Badge label={item.type} type={badgeType(item.type)} />
                </div>
                <span className="absolute bottom-3 right-3 rounded-lg bg-slate-950/80 px-2 py-1 text-xs font-semibold text-slate-100">
                  {item.duration}
                </span>
              </div>
              <div className="p-5">
                <h2 className="min-h-14 text-lg font-bold text-slate-100">{item.title}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.targetGrades.map((grade) => (
                    <span key={grade} className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-300">
                      Gr {grade}
                    </span>
                  ))}
                </div>
                <p className="mt-3 truncate text-sm text-slate-400">{item.targetSchools}</p>
                <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
                  <span className="flex items-center gap-1">
                    <Eye size={15} />
                    {item.views.toLocaleString('en-IN')}
                  </span>
                  <span>{item.uploadedOn}</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <Badge label={item.status} type={badgeType(item.status)} />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openEditModal(item)} className="flex h-9 w-9 items-center justify-center rounded-xl text-amber-400 hover:bg-amber-500/10" aria-label={`Edit ${item.title}`}>
                      <Edit size={16} />
                    </button>
                    <button type="button" onClick={() => setDeleteContent(item)} className="flex h-9 w-9 items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10" aria-label={`Delete ${item.title}`}>
                      <Trash2 size={16} />
                    </button>
                    <button type="button" onClick={() => copyLink(item.youtubeLink)} className="flex h-9 w-9 items-center justify-center rounded-xl text-blue-400 hover:bg-blue-500/10" aria-label={`Copy link for ${item.title}`}>
                      <Link size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={Video} title="No content found" subtitle="Try another tab, search query, or filter combination." />
      )}

      <Modal isOpen={modalOpen} onClose={closeModal} title={editingContent ? 'Edit Content' : 'Add Content'} size="lg">
        {notice && <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">{notice}</div>}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Field label="Title">
            <input className={inputClass(true)} value={form.title} onChange={(event) => updateForm('title', event.target.value)} />
          </Field>
          <Field label="Content Type">
            <select className={inputClass(true)} value={form.type} onChange={(event) => updateForm('type', event.target.value)}>
              {contentTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </Field>
          <div className="lg:col-span-2">
            <Field label="YouTube Unlisted Link">
              <input className={inputClass(true)} value={form.youtubeLink} onChange={(event) => updateForm('youtubeLink', event.target.value)} placeholder="https://youtube.com/watch?v=..." />
            </Field>
          </div>
          <Field label="Duration">
            <input className={inputClass(true)} value={form.duration} onChange={(event) => updateForm('duration', event.target.value)} />
          </Field>
          <Field label="Status">
            <select className={inputClass(true)} value={form.status} onChange={(event) => updateForm('status', event.target.value)}>
              <option>Published</option>
              <option>Draft</option>
            </select>
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Target Grades">
            <div className="grid grid-cols-3 gap-2 md:grid-cols-5">
              {grades.map((grade) => (
                <button
                  key={grade}
                  type="button"
                  onClick={() => toggleGrade(grade)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                    form.targetGrades.includes(grade) ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {grade}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Target Schools">
            <div className="mb-3 flex gap-2">
              {['All Schools', 'Specific Schools'].map((mode) => (
                <button key={mode} type="button" onClick={() => setTargetMode(mode)} className={`h-10 rounded-xl px-4 text-sm font-semibold ${targetMode === mode ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                  {mode}
                </button>
              ))}
            </div>
            {targetMode === 'Specific Schools' && (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {schools.map((school) => (
                  <button key={school} type="button" onClick={() => toggleSpecificSchool(school)} className={`rounded-xl border px-3 py-2 text-left text-sm font-semibold ${specificSchools.includes(school) ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                    {school}
                  </button>
                ))}
              </div>
            )}
          </Field>
        </div>

        <div className="mt-5 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-sm text-blue-100">
          Upload your video to YouTube as Unlisted first, then paste the link here.
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeModal} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveContent} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">{editingContent ? 'Update Content' : 'Save Content'}</button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteContent)} onClose={() => setDeleteContent(null)} title="Remove Content" size="sm">
        {deleteContent && (
          <>
            <p className="text-sm leading-6 text-slate-300">Are you sure you want to remove {deleteContent.title}? This cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteContent(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmDelete} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600">Delete</button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
