import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, Eye, ImagePlus, Plus, Upload, UserCheck, UserRound, Users, X } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const roleOptions = ['All', 'Principal', 'Year In-charge', 'Class Teacher', 'Subject Teacher']
const statusOptions = ['All', 'Active', 'On Leave', 'Pending']

const initialTeachers = [
  { id: 'TCH001', name: 'Lakshmi Iyer', photoUrl: 'https://i.pravatar.cc/180?u=mgmt-tch001', role: 'Principal', subject: 'Administration', classes: 'All', phone: '+91 90000 44112', email: 'lakshmi.iyer@svs.edu', qualification: 'M.Ed', experience: '18 years', attendance: 'Present', status: 'Active', credentials: { loginId: 'TCH001', defaultPassword: 'TCH001' } },
  { id: 'TCH002', name: 'Naveen Kumar', photoUrl: 'https://i.pravatar.cc/180?u=mgmt-tch002', role: 'Class Teacher', subject: 'Mathematics', classes: '6A, 6B', phone: '+91 90000 44223', email: 'naveen.kumar@svs.edu', qualification: 'B.Ed Mathematics', experience: '9 years', attendance: 'Present', status: 'Active', credentials: { loginId: 'TCH002', defaultPassword: 'TCH002' } },
  { id: 'TCH003', name: 'Farah Khan', photoUrl: 'https://i.pravatar.cc/180?u=mgmt-tch003', role: 'Subject Teacher', subject: 'Science', classes: '7A, 8A, 8B', phone: '+91 90000 44334', email: 'farah.khan@svs.edu', qualification: 'M.Sc Physics', experience: '7 years', attendance: 'Leave', status: 'On Leave', credentials: { loginId: 'TCH003', defaultPassword: 'TCH003' } },
  { id: 'TCH004', name: 'Mary Joseph', photoUrl: 'https://i.pravatar.cc/180?u=mgmt-tch004', role: 'Year In-charge', subject: 'English', classes: '3 to 5', phone: '+91 90000 44445', email: 'mary.joseph@svs.edu', qualification: 'M.A English', experience: '11 years', attendance: 'Present', status: 'Active', credentials: { loginId: 'TCH004', defaultPassword: 'TCH004' } },
]

const initialLeaves = [
  { id: 'LEV001', teacherId: 'TCH003', teacher: 'Farah Khan', date: '2026-06-11', reason: 'Medical appointment', substitute: 'Rohit Menon', status: 'Pending' },
  { id: 'LEV002', teacherId: 'TCH005', teacher: 'Rohit Menon', date: '2026-06-12', reason: 'Family event', substitute: 'Naveen Kumar', status: 'Pending' },
]

function badgeType(value = '') {
  if (['Active', 'Present', 'Approved'].includes(value)) return 'success'
  if (['Pending', 'On Leave', 'Leave'].includes(value)) return 'warning'
  if (['Rejected', 'Absent'].includes(value)) return 'danger'
  return 'neutral'
}

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function InfoCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-6 text-slate-100">{value || '-'}</p>
    </div>
  )
}

function initialsFor(name = 'F') {
  return name.trim().slice(0, 1).toUpperCase() || 'F'
}

function AvatarPreview({ name, photoUrl, size = 'h-10 w-10', textSize = 'text-sm' }) {
  return (
    <div className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-500 ${textSize} font-bold text-white`}>
      {photoUrl ? (
        <img src={photoUrl} alt={`${name || 'Faculty'} profile`} className="h-full w-full object-cover" />
      ) : (
        initialsFor(name)
      )}
    </div>
  )
}

function PhotoField({ value, name, onChange }) {
  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    onChange(URL.createObjectURL(file))
  }

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 md:col-span-2">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <AvatarPreview name={name} photoUrl={value} size="h-20 w-20" textSize="text-xl" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-sm font-bold text-slate-100">Faculty ID-card Photo</p>
            <p className="mt-1 text-xs text-slate-500">Frontend preview only. Later this can sync to teacher profile and FRS matching.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[auto_1fr]">
            <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-500/40 px-4 text-sm font-semibold text-blue-200 hover:bg-blue-500/10">
              <ImagePlus size={16} />
              Upload Photo
              <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </label>
            <input className={inputClass(true)} value={value || ''} onChange={(event) => onChange(event.target.value)} placeholder="Or paste photo URL" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Teachers() {
  const { showToast } = useOutletContext()
  const [teachers, setTeachers] = useState(initialTeachers)
  const [leaves, setLeaves] = useState(initialLeaves)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedTeacher, setSelectedTeacher] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [draft, setDraft] = useState({ name: '', photoUrl: '', role: 'Subject Teacher', subject: '', classes: '', phone: '', email: '', qualification: '', experience: '', status: 'Active' })
  const [importDraft, setImportDraft] = useState({ source: 'CSV File', googleSheetUrl: '', importedBy: 'Management Admin' })

  const filteredTeachers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return teachers.filter((teacher) => {
      const matchesSearch = !query || `${teacher.name} ${teacher.role} ${teacher.subject} ${teacher.classes} ${teacher.phone}`.toLowerCase().includes(query)
      const matchesRole = roleFilter === 'All' || teacher.role === roleFilter
      const matchesStatus = statusFilter === 'All' || teacher.status === statusFilter
      return matchesSearch && matchesRole && matchesStatus
    })
  }, [roleFilter, search, statusFilter, teachers])

  const saveTeacher = () => {
    if (!draft.name.trim() || !draft.phone.trim()) {
      showToast('Teacher name and phone are required.', 'warning')
      return
    }

    const id = `TCH${String(teachers.length + 1).padStart(3, '0')}`
    setTeachers((current) => [...current, { ...draft, id, attendance: 'Present', credentials: { loginId: id, defaultPassword: id } }])
    setDraft({ name: '', photoUrl: '', role: 'Subject Teacher', subject: '', classes: '', phone: '', email: '', qualification: '', experience: '', status: 'Active' })
    setAddOpen(false)
    showToast('Teacher added with default credentials.', 'success')
  }

  const updateLeave = (leaveId, status) => {
    setLeaves((current) => current.map((leave) => (leave.id === leaveId ? { ...leave, status } : leave)))
    showToast(`Leave request ${status.toLowerCase()}.`, status === 'Approved' ? 'success' : 'warning')
  }

  const importTeachers = () => {
    const timestamp = Date.now()
    const imported = [
      { id: `TCH${timestamp}1`, name: 'Imported Teacher A', photoUrl: 'https://i.pravatar.cc/180?u=imported-a', role: 'Subject Teacher', subject: 'Social Studies', classes: '7A, 8B', phone: '+91 90000 55661', email: 'imported.a@svs.edu', qualification: 'M.A History, B.Ed', experience: '6 years', attendance: 'Present', status: 'Active', credentials: { loginId: `TCH${timestamp}1`, defaultPassword: `TCH${timestamp}1` } },
      { id: `TCH${timestamp}2`, name: 'Imported Teacher B', photoUrl: 'https://i.pravatar.cc/180?u=imported-b', role: 'Class Teacher', subject: 'Telugu', classes: '5A', phone: '+91 90000 55662', email: 'imported.b@svs.edu', qualification: 'M.A Telugu, B.Ed', experience: '8 years', attendance: 'Present', status: 'Active', credentials: { loginId: `TCH${timestamp}2`, defaultPassword: `TCH${timestamp}2` } },
      { id: `TCH${timestamp}3`, name: 'Imported Teacher C', photoUrl: 'https://i.pravatar.cc/180?u=imported-c', role: 'Subject Teacher', subject: 'Computer Science', classes: '6A, 7A', phone: '+91 90000 55663', email: 'imported.c@svs.edu', qualification: 'B.Tech, B.Ed', experience: '4 years', attendance: 'Present', status: 'Pending', credentials: { loginId: `TCH${timestamp}3`, defaultPassword: `TCH${timestamp}3` } },
    ]
    setTeachers((current) => [...current, ...imported])
    setImportOpen(false)
    showToast(`${importDraft.source} imported ${imported.length} teacher records.`, 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Teachers" subtitle="Manage teachers, roles, subject assignments, attendance, leave approvals, and credentials" action={{ label: 'Add Teacher', icon: Plus, onClick: () => setAddOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Total Teachers" value={teachers.length} icon={Users} color="blue" />
        <StatCard title="Class Teachers" value={teachers.filter((teacher) => teacher.role === 'Class Teacher').length} icon={UserCheck} color="emerald" />
        <StatCard title="On Leave" value={teachers.filter((teacher) => teacher.status === 'On Leave').length} icon={UserRound} color="amber" />
        <StatCard title="Pending Leaves" value={leaves.filter((leave) => leave.status === 'Pending').length} icon={Check} color="violet" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_180px_180px_auto] xl:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search teacher, role, subject, class, or phone" />
          </label>
          <Field label="Role">
            <select className={inputClass(true)} value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>{roleOptions.map((role) => <option key={role}>{role}</option>)}</select>
          </Field>
          <Field label="Status">
            <select className={inputClass(true)} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select>
          </Field>
          <button type="button" onClick={() => setImportOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            <Upload size={16} />
            Import Teachers
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {filteredTeachers.length ? (
          <DataTable columns={['Photo', 'Teacher', 'Role', 'Subject', 'Classes', 'Contact', 'Attendance', 'Status', 'Actions']} minWidth="1120px">
            {filteredTeachers.map((teacher) => (
              <tr key={teacher.id} className="border-t border-slate-700">
                <td className="py-3 pr-4">
                  <AvatarPreview name={teacher.name} photoUrl={teacher.photoUrl} />
                </td>
                <td className="py-3 pr-4 font-semibold text-slate-100">{teacher.name}</td>
                <td className="py-3 pr-4"><Badge label={teacher.role} type="neutral" /></td>
                <td className="py-3 pr-4 text-slate-300">{teacher.subject}</td>
                <td className="py-3 pr-4 text-slate-300">{teacher.classes}</td>
                <td className="py-3 pr-4 text-slate-300">{teacher.phone}</td>
                <td className="py-3 pr-4"><Badge label={teacher.attendance} type={badgeType(teacher.attendance)} /></td>
                <td className="py-3 pr-4"><Badge label={teacher.status} type={badgeType(teacher.status)} /></td>
                <td className="py-3">
                  <button type="button" onClick={() => setSelectedTeacher(teacher)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700" aria-label="View teacher">
                    <Eye size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState icon={Users} title="No teachers found" subtitle="Change filters or add a new teacher." />
        )}
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-100">Leave Approvals</h2>
            <p className="mt-1 text-sm text-slate-400">Approve, reject, and track substitute teacher coverage.</p>
          </div>
          <Badge label={`${leaves.filter((leave) => leave.status === 'Pending').length} pending`} type="warning" />
        </div>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {leaves.map((leave) => (
            <div key={leave.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-100">{leave.teacher}</p>
                  <p className="mt-1 text-sm text-slate-400">{leave.date} | Substitute: {leave.substitute}</p>
                  <p className="mt-2 text-sm text-slate-300">{leave.reason}</p>
                </div>
                <Badge label={leave.status} type={badgeType(leave.status)} />
              </div>
              {leave.status === 'Pending' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => updateLeave(leave.id, 'Approved')} className="flex h-9 items-center gap-2 rounded-xl bg-emerald-500 px-3 text-sm font-semibold text-white hover:bg-emerald-600"><Check size={15} /> Approve</button>
                  <button type="button" onClick={() => updateLeave(leave.id, 'Rejected')} className="flex h-9 items-center gap-2 rounded-xl border border-red-400/50 px-3 text-sm font-semibold text-red-200 hover:bg-red-500/10"><X size={15} /> Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <Modal isOpen={Boolean(selectedTeacher)} onClose={() => setSelectedTeacher(null)} title={selectedTeacher ? `${selectedTeacher.name} - Teacher Profile` : 'Teacher Profile'} size="lg">
        {selectedTeacher && (
          <div className="space-y-4">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4 md:flex-row md:items-center">
              <AvatarPreview name={selectedTeacher.name} photoUrl={selectedTeacher.photoUrl} size="h-24 w-24" textSize="text-2xl" />
              <div>
                <p className="text-lg font-bold text-slate-100">{selectedTeacher.name}</p>
                <p className="mt-1 text-sm text-slate-400">ID-card photo prepared for teacher profile display and FRS attendance matching.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[
                ['Teacher ID', selectedTeacher.id],
                ['Role', selectedTeacher.role],
                ['Subject', selectedTeacher.subject],
                ['Assigned Classes', selectedTeacher.classes],
                ['Phone', selectedTeacher.phone],
                ['Email', selectedTeacher.email],
                ['Qualification', selectedTeacher.qualification],
                ['Experience', selectedTeacher.experience],
                ['Login ID', selectedTeacher.credentials.loginId],
                ['Default Password', selectedTeacher.credentials.defaultPassword],
              ].map(([label, value]) => <InfoCard key={label} label={label} value={value} />)}
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Teacher" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PhotoField
            name={draft.name}
            value={draft.photoUrl}
            onChange={(value) => setDraft((current) => ({ ...current, photoUrl: value }))}
          />
          {[
            ['name', 'Teacher Name'],
            ['subject', 'Subject'],
            ['classes', 'Assigned Classes'],
            ['phone', 'Phone'],
            ['email', 'Email'],
            ['qualification', 'Qualification'],
            ['experience', 'Experience'],
          ].map(([key, label]) => (
            <Field key={key} label={label}>
              <input className={inputClass(true)} value={draft[key]} onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))} />
            </Field>
          ))}
          <Field label="Role">
            <select className={inputClass(true)} value={draft.role} onChange={(event) => setDraft((current) => ({ ...current, role: event.target.value }))}>{roleOptions.slice(1).map((role) => <option key={role}>{role}</option>)}</select>
          </Field>
          <Field label="Status">
            <select className={inputClass(true)} value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>{statusOptions.slice(1).map((status) => <option key={status}>{status}</option>)}</select>
          </Field>
          <Field label="Notes">
            <textarea className={textareaClass} placeholder="Optional onboarding notes" />
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setAddOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveTeacher} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Add Teacher</button>
        </div>
      </Modal>

      <Modal isOpen={importOpen} onClose={() => setImportOpen(false)} title="Import Teacher Records" size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Import Source">
              <select className={inputClass(true)} value={importDraft.source} onChange={(event) => setImportDraft((current) => ({ ...current, source: event.target.value }))}>
                {['CSV File', 'Excel Sheet', 'Google Sheet'].map((source) => <option key={source}>{source}</option>)}
              </select>
            </Field>
            <Field label="Imported By">
              <input className={inputClass(true)} value={importDraft.importedBy} onChange={(event) => setImportDraft((current) => ({ ...current, importedBy: event.target.value }))} />
            </Field>
            {importDraft.source === 'Google Sheet' ? (
              <Field label="Google Sheet Link">
                <input className={inputClass(true)} value={importDraft.googleSheetUrl} onChange={(event) => setImportDraft((current) => ({ ...current, googleSheetUrl: event.target.value }))} placeholder="Paste sheet URL" />
              </Field>
            ) : (
              <Field label="Upload File">
                <input className={inputClass(true)} type="file" accept=".csv,.xlsx,.xls" />
              </Field>
            )}
          </div>
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100">
            Expected columns: teacher name, photoUrl/photo file reference, role, subject, assigned classes, phone, email, qualification, experience, and status. Imported rows generate login IDs and default passwords.
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setImportOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={importTeachers} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Import Teacher Data</button>
        </div>
      </Modal>
    </div>
  )
}
