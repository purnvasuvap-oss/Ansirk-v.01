import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  BookMarked,
  Building2,
  Edit,
  Eye,
  Image,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'

const schoolsData = [
  { id: 1, name: 'Sri Vidya School', owner: 'Ramesh Kumar', contact: '+91 98765 43210', location: 'Hyderabad', state: 'Telangana', students: 820, syllabus: 'CBSE', gradeFrom: 'LKG', gradeTo: '10', sections: 3, status: 'Active', publication: 'NCERT', language: 'Telugu', subscription: '₹82,000/yr', joined: '12 May 2025', customSubjects: ['Computer Science', 'Moral Science'], logoPreview: '' },
  { id: 2, name: 'Saraswathi High School', owner: 'Priya Sharma', contact: '+91 91234 56789', location: 'Vijayawada', state: 'Andhra Pradesh', students: 650, syllabus: 'State Board', gradeFrom: '1', gradeTo: '10', sections: 2, status: 'Active', publication: 'Telugu Academy', language: 'Telugu', subscription: '₹65,000/yr', joined: '08 Jan 2025', customSubjects: ['French'], logoPreview: '' },
  { id: 3, name: 'Little Flowers Academy', owner: 'James Thomas', contact: '+91 99887 76655', location: 'Bengaluru', state: 'Karnataka', students: 430, syllabus: 'ICSE', gradeFrom: 'Preschool', gradeTo: '8', sections: 2, status: 'Pending', publication: 'Oxford', language: 'Kannada', subscription: '₹43,000/yr', joined: '01 Jun 2026', customSubjects: [], logoPreview: '' },
  { id: 4, name: 'New Era Academy', owner: 'Sunita Reddy', contact: '+91 88776 65544', location: 'Chennai', state: 'Tamil Nadu', students: 570, syllabus: 'CBSE', gradeFrom: '6', gradeTo: '10', sections: 4, status: 'Active', publication: 'NCERT', language: 'Tamil', subscription: '₹57,000/yr', joined: '22 Apr 2025', customSubjects: ['Computer Science'], logoPreview: '' },
  { id: 5, name: 'Bright Future School', owner: 'Anil Mehta', contact: '+91 77665 54433', location: 'Mumbai', state: 'Maharashtra', students: 390, syllabus: 'CBSE', gradeFrom: '1', gradeTo: '7', sections: 2, status: 'Inactive', publication: 'NCERT', language: 'Marathi', subscription: '₹39,000/yr', joined: '15 Mar 2025', customSubjects: ['Art & Craft'], logoPreview: '' },
  { id: 6, name: 'Gurukul Public School', owner: 'Deepak Nair', contact: '+91 70011 22334', location: 'Kochi', state: 'Kerala', students: 710, syllabus: 'CBSE', gradeFrom: 'UKG', gradeTo: '10', sections: 3, status: 'Active', publication: 'NCERT', language: 'Malayalam', subscription: '₹71,000/yr', joined: '03 Sep 2024', customSubjects: ['Yoga', 'Computer Science'], logoPreview: '' },
]

const indianStates = [
  'Andhra Pradesh',
  'Karnataka',
  'Kerala',
  'Maharashtra',
  'Tamil Nadu',
  'Telangana',
]

const syllabusTypes = ['CBSE', 'State Board', 'ICSE', 'IB', 'Other']
const gradesFrom = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const gradesTo = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
const languages = ['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada', 'Marathi', 'Bhojpuri', 'Sanskrit']

const publicationOptions = [
  { id: 'pub-kg-ap-03', name: 'Kindergarten Publication 3', className: 'LKG', syllabus: 'State Board', state: 'Andhra Pradesh', language: 'Telugu', publisher: 'EduStart India' },
  { id: 'pub-kg-ap-01', name: 'Kindergarten Publication 1', className: 'LKG', syllabus: 'State Board', state: 'Andhra Pradesh', language: 'Telugu', publisher: 'Little Learners' },
  { id: 'pub-cbse-g6-kerala', name: 'CBSE Grade 6 Kerala Set', className: '6', syllabus: 'CBSE', state: 'Kerala', language: 'Malayalam', publisher: 'NCERT + Kerala Language Board' },
  { id: 'pub-cbse-g7-telangana', name: 'NCERT Grade 7 Telangana Set', className: '7', syllabus: 'CBSE', state: 'Telangana', language: 'Telugu', publisher: 'NCERT' },
  { id: 'pub-icse-g5-karnataka', name: 'Oxford ICSE Grade 5 Karnataka', className: '5', syllabus: 'ICSE', state: 'Karnataka', language: 'Kannada', publisher: 'Oxford University Press' },
  { id: 'pub-cbse-g10-tamil', name: 'CBSE Grade 10 Tamil Nadu Set', className: '10', syllabus: 'CBSE', state: 'Tamil Nadu', language: 'Tamil', publisher: 'NCERT + Tamil Language Board' },
]

const schoolPublicationSeed = {
  1: {
    LKG: 'Kindergarten Publication 3',
    6: 'NCERT Grade 7 Telangana Set',
    7: 'NCERT Grade 7 Telangana Set',
    10: 'NCERT Grade 7 Telangana Set',
  },
  2: {
    LKG: 'Kindergarten Publication 3',
    1: 'Kindergarten Publication 3',
    6: 'Telugu Academy State Board',
  },
  3: {
    5: 'Oxford ICSE Grade 5 Karnataka',
  },
  6: {
    6: 'CBSE Grade 6 Kerala Set',
    10: 'CBSE Grade 6 Kerala Set',
  },
}

const emptySchool = {
  name: '',
  owner: '',
  contact: '',
  location: '',
  state: 'Telangana',
  students: 0,
  syllabus: 'CBSE',
  gradeFrom: 'LKG',
  gradeTo: '10',
  sections: 2,
  status: 'Pending',
  publication: '',
  language: 'English',
  subscription: '₹10,000/yr',
  joined: '08 Jun 2026',
  customSubjects: [],
  classPublications: {},
  logoPreview: '',
}

function classIndex(grade) {
  const order = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  return order.indexOf(String(grade))
}

function getClassesForSchool(school) {
  const order = ['Preschool', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  const fromIndex = Math.max(0, classIndex(school.gradeFrom))
  const toIndex = Math.max(fromIndex, classIndex(school.gradeTo))
  return order.slice(fromIndex, toIndex + 1)
}

function getClassPublications(school) {
  return school.classPublications || schoolPublicationSeed[school.id] || {}
}

function matchingPublicationOptions(school, className) {
  const matches = publicationOptions.filter((publication) => {
    const classMatches = publication.className === className
    const syllabusMatches = publication.syllabus === school.syllabus || publication.syllabus === 'General'
    const stateMatches = publication.state === school.state
    return classMatches && syllabusMatches && stateMatches
  })

  return matches.length ? matches : publicationOptions.filter((publication) => publication.className === className)
}

function badgeType(status) {
  if (status === 'Active') return 'success'
  if (status === 'Pending') return 'warning'
  if (status === 'Inactive') return 'danger'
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

export default function Schools() {
  const { showToast } = useOutletContext()
  const [schools, setSchools] = useState(schoolsData)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [syllabusFilter, setSyllabusFilter] = useState('All')
  const [stateFilter, setStateFilter] = useState('All')
  const [schoolModalOpen, setSchoolModalOpen] = useState(false)
  const [viewSchool, setViewSchool] = useState(null)
  const [deleteSchool, setDeleteSchool] = useState(null)
  const [editingSchool, setEditingSchool] = useState(null)
  const [form, setForm] = useState(emptySchool)
  const [subjectInput, setSubjectInput] = useState('')
  const [notice, setNotice] = useState('')

  const filteredSchools = useMemo(() => {
    return schools.filter((school) => {
      const query = `${school.name} ${school.owner} ${school.location}`.toLowerCase()
      const matchesSearch = query.includes(search.trim().toLowerCase())
      const matchesStatus = statusFilter === 'All' || school.status === statusFilter
      const matchesSyllabus = syllabusFilter === 'All' || school.syllabus === syllabusFilter
      const matchesState = stateFilter === 'All' || school.state === stateFilter
      return matchesSearch && matchesStatus && matchesSyllabus && matchesState
    })
  }, [schools, search, statusFilter, syllabusFilter, stateFilter])

  const openAddModal = () => {
    setForm({ ...emptySchool, classPublications: {} })
    setEditingSchool(null)
    setNotice('')
    setSubjectInput('')
    setSchoolModalOpen(true)
  }

  const openEditModal = (school) => {
    setForm({ ...school, classPublications: getClassPublications(school) })
    setEditingSchool(school)
    setNotice('')
    setSubjectInput('')
    setSchoolModalOpen(true)
  }

  const closeSchoolModal = () => {
    setSchoolModalOpen(false)
    setEditingSchool(null)
    setForm({ ...emptySchool, classPublications: {} })
    setSubjectInput('')
    setNotice('')
  }

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const updateClassPublication = (className, publicationName) => {
    setForm((current) => ({
      ...current,
      classPublications: {
        ...(current.classPublications || {}),
        [className]: publicationName,
      },
    }))
  }

  const addSubject = () => {
    const subject = subjectInput.trim()
    if (!subject || form.customSubjects.includes(subject)) {
      return
    }
    updateForm('customSubjects', [...form.customSubjects, subject])
    setSubjectInput('')
  }

  const removeSubject = (subject) => {
    updateForm('customSubjects', form.customSubjects.filter((item) => item !== subject))
  }

  const saveSchool = () => {
    if (!form.name.trim() || !form.owner.trim() || !form.contact.trim() || !form.location.trim()) {
      setNotice('School name, owner, contact, and city are required.')
      return
    }

    if (editingSchool) {
      setSchools((current) => current.map((school) => (school.id === editingSchool.id ? { ...form, id: editingSchool.id } : school)))
      showToast('School updated successfully', 'success')
      closeSchoolModal()
      return
    }

    setSchools((current) => [...current, { ...form, id: current.length ? Math.max(...current.map((school) => school.id)) + 1 : 1 }])
    showToast('School added successfully', 'success')
    closeSchoolModal()
  }

  const confirmDelete = () => {
    setSchools((current) => current.filter((school) => school.id !== deleteSchool.id))
    showToast('School deleted successfully', 'success')
    setDeleteSchool(null)
  }

  const total = schools.length
  const active = schools.filter((school) => school.status === 'Active').length
  const pending = schools.filter((school) => school.status === 'Pending').length
  const inactive = schools.filter((school) => school.status === 'Inactive').length

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Schools"
        subtitle="Manage all onboarded schools"
        action={{ label: 'Add School', icon: Plus, onClick: openAddModal }}
      />

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(520px,780px)_max-content] xl:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search school, owner, or location"
            className="w-full"
          />
          <div className="inline-flex w-fit max-w-full flex-nowrap gap-1 overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900/40 p-1">
            {['All', 'Active', 'Pending', 'Inactive'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`h-11 min-w-24 shrink-0 rounded-xl px-4 text-sm font-semibold transition ${
                  statusFilter === status ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,260px)_minmax(0,260px)_1fr] md:items-center">
          <select className={inputClass(true)} value={syllabusFilter} onChange={(event) => setSyllabusFilter(event.target.value)}>
            <option value="All">All syllabuses</option>
            {syllabusTypes.map((syllabus) => (
              <option key={syllabus}>{syllabus}</option>
            ))}
          </select>
          <select className={inputClass(true)} value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
            <option value="All">All states</option>
            {indianStates.map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
          <p className="text-sm text-slate-400 md:text-right">Showing {filteredSchools.length} of {schools.length} schools</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Schools" value={total} icon={Building2} color="blue" />
        <StatCard title="Active" value={active} icon={Building2} color="emerald" />
        <StatCard title="Pending" value={pending} icon={Building2} color="amber" />
        <StatCard title="Inactive" value={inactive} icon={Building2} color="red" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {filteredSchools.length ? (
          <DataTable
            columns={['School', 'Owner', 'Location', 'Students', 'Syllabus', 'Grades', 'Class Publications', 'Status', 'Actions']}
            minWidth="1120px"
          >
            {filteredSchools.map((school) => (
              <tr key={school.id} className="border-t border-slate-700">
                <td className="py-3">
                  <p className="font-semibold text-slate-100">{school.name}</p>
                  <p className="text-xs text-slate-400">{school.language}</p>
                </td>
                <td className="py-3">
                  <p className="text-slate-300">{school.owner}</p>
                  <p className="text-xs text-slate-500">{school.contact}</p>
                </td>
                <td className="py-3 text-slate-300">
                  {school.location}, {school.state}
                </td>
                <td className="py-3 text-slate-300">{school.students.toLocaleString('en-IN')}</td>
                <td className="py-3 text-slate-300">{school.syllabus}</td>
                <td className="py-3 text-slate-300">
                  {school.gradeFrom} - {school.gradeTo}
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    <BookMarked size={15} className="text-blue-300" />
                    <span className="font-semibold text-slate-100">
                      {Object.keys(getClassPublications(school)).length}/{getClassesForSchool(school).length}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">linked class-wise</p>
                </td>
                <td className="py-3">
                  <Badge label={school.status} type={badgeType(school.status)} />
                </td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setViewSchool(school)} className="flex h-9 w-9 items-center justify-center rounded-xl text-blue-400 hover:bg-blue-500/10" aria-label={`View ${school.name}`}>
                      <Eye size={16} />
                    </button>
                    <button type="button" onClick={() => openEditModal(school)} className="flex h-9 w-9 items-center justify-center rounded-xl text-amber-400 hover:bg-amber-500/10" aria-label={`Edit ${school.name}`}>
                      <Edit size={16} />
                    </button>
                    <button type="button" onClick={() => setDeleteSchool(school)} className="flex h-9 w-9 items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10" aria-label={`Delete ${school.name}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState icon={Building2} title="No schools found" subtitle="Try changing your search or filters." />
        )}
      </section>

      <Modal isOpen={schoolModalOpen} onClose={closeSchoolModal} title={editingSchool ? 'Edit School' : 'Add School'} size="xl">
        {notice && <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">{notice}</div>}

        <div className="space-y-6">
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Basic Information</h3>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="School Name">
                <input className={inputClass(true)} value={form.name} onChange={(event) => updateForm('name', event.target.value)} />
              </Field>
              <Field label="Owner Name">
                <input className={inputClass(true)} value={form.owner} onChange={(event) => updateForm('owner', event.target.value)} />
              </Field>
              <Field label="Owner Contact">
                <input className={inputClass(true)} value={form.contact} onChange={(event) => updateForm('contact', event.target.value)} placeholder="+91 XXXXX XXXXX" />
              </Field>
              <Field label="Location / City">
                <input className={inputClass(true)} value={form.location} onChange={(event) => updateForm('location', event.target.value)} />
              </Field>
              <Field label="State">
                <select className={inputClass(true)} value={form.state} onChange={(event) => updateForm('state', event.target.value)}>
                  {indianStates.map((state) => (
                    <option key={state}>{state}</option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select className={inputClass(true)} value={form.status} onChange={(event) => updateForm('status', event.target.value)}>
                  <option>Active</option>
                  <option>Pending</option>
                  <option>Inactive</option>
                </select>
              </Field>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Academic Structure</h3>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="Syllabus Type">
                <select className={inputClass(true)} value={form.syllabus} onChange={(event) => updateForm('syllabus', event.target.value)}>
                  {syllabusTypes.map((syllabus) => (
                    <option key={syllabus}>{syllabus}</option>
                  ))}
                </select>
              </Field>
              <Field label="Primary Language">
                <select className={inputClass(true)} value={form.language} onChange={(event) => updateForm('language', event.target.value)}>
                  {languages.map((language) => (
                    <option key={language}>{language}</option>
                  ))}
                </select>
              </Field>
              <Field label="Grade From">
                <select className={inputClass(true)} value={form.gradeFrom} onChange={(event) => updateForm('gradeFrom', event.target.value)}>
                  {gradesFrom.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              </Field>
              <Field label="Grade To">
                <select className={inputClass(true)} value={form.gradeTo} onChange={(event) => updateForm('gradeTo', event.target.value)}>
                  {gradesTo.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
              </Field>
              <Field label="Number of Sections per Grade">
                <input type="number" min="1" className={inputClass(true)} value={form.sections} onChange={(event) => updateForm('sections', Number(event.target.value))} />
              </Field>
              <Field label="Custom Subjects">
                <div className="flex gap-2">
                  <input
                    className={inputClass(true)}
                    value={subjectInput}
                    onChange={(event) => setSubjectInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addSubject()
                      }
                    }}
                    placeholder="Type and press Enter"
                  />
                  <button type="button" onClick={addSubject} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                    Add
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.customSubjects.map((subject) => (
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
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Class-wise Publication Linking</h3>
            <div className="mb-4 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
              Select one generated publication set for each class in this school. Publications are class, syllabus, state, and language specific, so Saraswathi School can use Kindergarten Publication 3 for LKG while another school uses a different kindergarten set.
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {getClassesForSchool(form).map((className) => {
                const options = matchingPublicationOptions(form, className)

                return (
                  <Field key={className} label={`Class ${className}`}>
                    <select
                      className={inputClass(true)}
                      value={form.classPublications?.[className] || ''}
                      onChange={(event) => updateClassPublication(className, event.target.value)}
                    >
                      <option value="">Select publication</option>
                      {options.map((publication) => (
                        <option key={publication.id} value={publication.name}>
                          {publication.name} - {publication.publisher}
                        </option>
                      ))}
                    </select>
                  </Field>
                )
              })}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Media</h3>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[160px_1fr]">
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
                {form.logoPreview ? (
                  <img src={form.logoPreview} alt="School logo preview" className="h-full w-full object-cover" />
                ) : (
                  <Image size={36} className="text-slate-500" />
                )}
              </div>
              <div>
                <label className="flex h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-600 bg-slate-700 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-600">
                  <Upload size={17} />
                  Select School Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) {
                        updateForm('logoPreview', URL.createObjectURL(file))
                      }
                    }}
                  />
                </label>
                <p className="mt-2 text-sm text-slate-400">Logo will be stored to Google Drive. Link saved to database.</p>
              </div>
            </div>
          </section>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-700 pt-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={closeSchoolModal} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
            Cancel
          </button>
          <button type="button" onClick={saveSchool} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            {editingSchool ? 'Update School' : 'Save School'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(viewSchool)} onClose={() => setViewSchool(null)} title="School Details" size="lg">
        {viewSchool && (
          <>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[
                ['School', viewSchool.name],
                ['Owner', viewSchool.owner],
                ['Contact', viewSchool.contact],
                ['Location', `${viewSchool.location}, ${viewSchool.state}`],
                ['Students', viewSchool.students.toLocaleString('en-IN')],
                ['Syllabus', viewSchool.syllabus],
                ['Grades', `${viewSchool.gradeFrom} - ${viewSchool.gradeTo}`],
                ['Sections', viewSchool.sections],
                ['Primary Language', viewSchool.language],
                ['Joined', viewSchool.joined],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-100">{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="text-xs font-semibold text-slate-500">Custom Subjects</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {viewSchool.customSubjects.length ? viewSchool.customSubjects.map((subject) => <Badge key={subject} label={subject} type="neutral" />) : <span className="text-sm text-slate-400">None</span>}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <p className="text-xs font-semibold text-slate-500">Class-wise Publication Links</p>
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                {getClassesForSchool(viewSchool).map((className) => (
                  <div key={className} className="rounded-xl bg-slate-800 p-3">
                    <p className="text-xs font-semibold text-slate-500">Class {className}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-100">
                      {getClassPublications(viewSchool)[className] || 'Not linked yet'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setViewSchool(null)
                  openEditModal(viewSchool)
                }}
                className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"
              >
                <Edit size={17} />
                Edit School
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal isOpen={Boolean(deleteSchool)} onClose={() => setDeleteSchool(null)} title="Remove School" size="sm">
        {deleteSchool && (
          <>
            <p className="text-sm leading-6 text-slate-300">
              Are you sure you want to remove {deleteSchool.name}? This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteSchool(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">
                Cancel
              </button>
              <button type="button" onClick={confirmDelete} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600">
                Delete
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
