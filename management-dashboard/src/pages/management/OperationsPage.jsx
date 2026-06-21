import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Edit, Eye, FileText, Lock, Plus, Trash2, Upload } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { addAchievement } from '../../data/achievementsStore'
import { managementModules, statusBadgeType } from '../../data/managementData'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const statColors = ['blue', 'emerald', 'amber', 'violet']

function buildEmptyDraft(fields) {
  return (fields || []).reduce((draft, field) => {
    draft[field.name] = field.type === 'select' ? field.options[0] : ''
    return draft
  }, {})
}

function buildEmptyFilters(filters) {
  return (filters || []).reduce((values, filter) => ({ ...values, [filter.field]: 'All' }), {})
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

function DetailCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-6 text-slate-100">{value || '-'}</p>
    </div>
  )
}

function StudentRecordSection({ title, subtitle, type, records, onUpload }) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-bold text-slate-100">{title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-400">{subtitle}</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-amber-300">Add-only: edit and delete are disabled</p>
        </div>
        <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
          <Upload size={16} />
          Upload
          <input
            type="file"
            className="hidden"
            onChange={(event) => onUpload(type, event.target.files?.[0])}
          />
        </label>
      </div>

      <div className="mt-4 space-y-3">
        {records.length ? records.map((record) => (
          <div key={record.id} className="flex flex-col gap-2 rounded-xl bg-slate-800 p-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-semibold text-slate-100">{record.title}</p>
              <p className="mt-1 text-sm text-slate-400">{record.type} - uploaded on {record.uploadedOn} by {record.uploadedBy}</p>
            </div>
            <Badge label="Locked" type="neutral" />
          </div>
        )) : (
          <p className="rounded-xl border border-dashed border-slate-700 bg-slate-800/60 p-4 text-sm text-slate-400">
            No uploads yet. Add a report or certificate when available.
          </p>
        )}
      </div>
    </section>
  )
}

function StudentDetails({ student, records, onUpload }) {
  const profile = [
    ['Student Name', student.name],
    ['Date of Birth', student.dateOfBirth],
    ['Age', student.age],
    ['Admission Number', student.admissionNumber],
    ['Admission Date', student.admissionDate],
    ['Class / Section', `${student.className}${student.section ? ` - ${student.section}` : ''}`],
    ['Roll Number', student.rollNumber],
    ['Status', student.status],
  ]

  const contacts = [
    ['Primary Parent / Guardian', student.parentName],
    ['Father Name', student.fatherName],
    ['Mother Name', student.motherName],
    ['Parent Phone', student.parentPhone],
    ['Parent Email ID', student.parentEmail],
    ['Student Phone', student.studentPhone || 'Not provided'],
    ['Emergency Contact', student.emergencyContact],
  ]

  const feeAndTransport = [
    ['Fee Plan / Fee Marked', student.feePlan],
    ['Fee Status', student.feeStatus],
    ['Pending Fee Amount', student.pendingFee],
    ['Assigned Bus', student.bus],
  ]

  const medical = [
    ['Blood Group', student.bloodGroup],
    ['Medical Alert', student.medicalAlert],
    ['Medical Records / History', student.medicalHistory],
    ['Allergies / Medication Notes', student.allergies],
  ]

  return (
    <div className="space-y-5">
      <section>
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Student Profile</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {profile.map(([label, value]) => <DetailCard key={label} label={label} value={value} />)}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Parents & Contact Details</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {contacts.map(([label, value]) => <DetailCard key={label} label={label} value={value} />)}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Fees & Transport</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {feeAndTransport.map(([label, value]) => <DetailCard key={label} label={label} value={value} />)}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Medical Records</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {medical.map(([label, value]) => <DetailCard key={label} label={label} value={value} />)}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <StudentRecordSection
          title="Results / Reports"
          subtitle="Upload result reports, progress reports, attendance reports, and result portal exports. Existing uploads are locked."
          type="reports"
          records={records.reports || []}
          onUpload={onUpload}
        />
        <StudentRecordSection
          title="Achievements / Certificates"
          subtitle="Upload certificates and achievement records for this student. Existing uploads are locked."
          type="achievements"
          records={records.achievements || []}
          onUpload={onUpload}
        />
      </div>
    </div>
  )
}

export default function OperationsPage({ moduleKey }) {
  const { showToast } = useOutletContext()
  const module = managementModules[moduleKey]
  const prevModuleKey = useRef(moduleKey)
  const isStudentsModule = moduleKey === 'students'
  const isUploadOnlyModule = moduleKey === 'results' || moduleKey === 'achievements'
  const [rows, setRows] = useState(() => module.rows || [])
  const [studentRecords, setStudentRecords] = useState(() =>
    moduleKey === 'students'
      ? module.rows.reduce((records, row) => {
          records[row.id] = {
            reports: row.reports || [],
            achievements: row.achievements || [],
          }
          return records
        }, {})
      : {},
  )
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(() => buildEmptyFilters(module.filters))
  const [draft, setDraft] = useState(() => buildEmptyDraft(module.formFields))
  const [editingRow, setEditingRow] = useState(null)
  const [viewRow, setViewRow] = useState(null)
  const [deleteRow, setDeleteRow] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)

  useEffect(() => {
    if (prevModuleKey.current === moduleKey) return

    prevModuleKey.current = moduleKey
    setRows(module.rows || [])
    setSearch('')
    setFilters(buildEmptyFilters(module.filters))
    setDraft(buildEmptyDraft(module.formFields))
    setEditingRow(null)
    setViewRow(null)
    setDeleteRow(null)
    setEditorOpen(false)
  }, [moduleKey, module])

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return rows.filter((row) => {
      const matchesSearch = !query || Object.values(row).join(' ').toLowerCase().includes(query)
      const matchesFilters = module.filters.every((filter) => {
        const value = filters[filter.field]
        return value === 'All' || row[filter.field] === value
      })
      return matchesSearch && matchesFilters
    })
  }, [filters, module.filters, rows, search])

  const openAdd = () => {
    setEditingRow(null)
    setDraft(buildEmptyDraft(module.formFields))
    setEditorOpen(true)
  }

  const openEdit = (row) => {
    setEditingRow(row)
    setDraft({ ...buildEmptyDraft(module.formFields), ...row })
    setEditorOpen(true)
  }

  const closeEditor = () => {
    setEditorOpen(false)
    setEditingRow(null)
    setDraft(buildEmptyDraft(module.formFields))
  }

  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const saveRow = () => {
    const firstField = module.formFields[0]?.name
    if (firstField && !String(draft[firstField] || '').trim()) {
      showToast(`Add ${module.formFields[0].label.toLowerCase()} before saving.`, 'warning')
      return
    }

    let entryToSave = isStudentsModule
      ? { ...draft, reports: draft.reports || [], achievements: draft.achievements || [] }
      : draft

    if (moduleKey === 'media') {
      const now = new Date()
      entryToSave = {
        ...entryToSave,
        uploadedOn: now.toISOString().split('T')[0],
        uploadedAt: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        uploadedBy: entryToSave.uploadedBy || 'Admin Desk',
      }
    }

    if (editingRow) {
      setRows((current) => current.map((row) => (row.id === editingRow.id ? { ...entryToSave, id: editingRow.id } : row)))
      showToast(`${module.title} entry updated`, 'success')
      closeEditor()
      return
    }

    const newId = rows.length ? Math.max(...rows.map((row) => Number(row.id))) + 1 : 1
    setRows((current) => [
      ...current,
      {
        ...entryToSave,
        id: newId,
      },
    ])
    if (moduleKey === 'achievements') {
      addAchievement({
        studentId: entryToSave.studentId || '',
        studentName: entryToSave.student || entryToSave.studentName || 'Student',
        studentRollNumber: entryToSave.studentRollNumber || '',
        class: entryToSave.className || '',
        section: entryToSave.section || '',
        title: entryToSave.achievement || entryToSave.title || 'Achievement',
        category: entryToSave.category || 'Other',
        date: entryToSave.date || new Date().toISOString().split('T')[0],
        description: entryToSave.description || '',
        uploadedBy: entryToSave.uploadedBy || 'Admin Desk',
        uploadDate: new Date().toISOString().split('T')[0],
        source: 'achievements_page',
      })
      showToast('Achievement auto-linked to student profile.', 'success')
    }
    if (isStudentsModule) {
      setStudentRecords((current) => ({ ...current, [newId]: { reports: [], achievements: [] } }))
    }
    showToast(`${module.title} entry added`, 'success')
    closeEditor()
  }

  const handleStudentUpload = (type, file) => {
    if (!viewRow || !file) return

    const record = {
      id: Date.now(),
      title: file.name,
      uploadedOn: '2026-06-10',
      uploadedBy: 'Management Admin',
      type: type === 'reports' ? 'Uploaded Report' : 'Achievement Upload',
    }
    const existingRecords = studentRecords[viewRow.id] || {
      reports: viewRow.reports || [],
      achievements: viewRow.achievements || [],
    }
    const updatedList = [...(existingRecords[type] || []), record]

    setStudentRecords((current) => {
      const currentRecords = current[viewRow.id] || existingRecords
      return {
        ...current,
        [viewRow.id]: {
          ...currentRecords,
          [type]: [...(currentRecords[type] || []), record],
        },
      }
    })
    setRows((current) => current.map((row) => (row.id === viewRow.id ? { ...row, [type]: updatedList } : row)))
    setViewRow((current) => (current ? { ...current, [type]: updatedList } : current))
    showToast(`${type === 'reports' ? 'Report' : 'Achievement'} uploaded as add-only record`, 'success')
  }

  const confirmDelete = () => {
    setRows((current) => current.filter((row) => row.id !== deleteRow.id))
    setDeleteRow(null)
    showToast(`${module.title} entry deleted`, 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title={module.title}
        subtitle={module.subtitle}
        action={{ label: module.actionLabel, icon: Plus, onClick: openAdd }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {module.stats.map((stat, index) => (
          <StatCard key={stat.title} title={stat.title} value={stat.value} icon={FileText} color={stat.color || statColors[index % statColors.length]} />
        ))}
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(420px,1fr)_minmax(180px,240px)_minmax(180px,240px)_auto] xl:items-end">
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder={module.searchPlaceholder} />
          </div>
          {module.filters.map((filter) => (
            <label key={filter.field} className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{filter.label}</span>
              <select
                className={inputClass(true)}
                value={filters[filter.field]}
                onChange={(event) => setFilters((current) => ({ ...current, [filter.field]: event.target.value }))}
              >
                {filter.options.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
          ))}
          <p className="pb-3 text-sm text-slate-400 xl:text-right">
            Showing {filteredRows.length} of {rows.length}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        {module.workflows.map((workflow) => (
          <div key={workflow.title} className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
            <p className="font-bold text-slate-100">{workflow.title}</p>
            <p className="mt-2 text-sm leading-6 text-slate-400">{workflow.detail}</p>
            <button
              type="button"
              onClick={() => showToast(`${workflow.title} flow is ready for backend integration.`, 'info')}
              className="mt-4 h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Open Flow
            </button>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        {filteredRows.length ? (
          <DataTable columns={[...module.columns.map((column) => column.label), 'Actions']} minWidth="1040px">
            {filteredRows.map((row) => (
              <tr key={row.id} className="border-t border-slate-700">
                {module.columns.map((column) => (
                  <td key={`${row.id}-${column.field}`} className="py-3 pr-4 text-slate-300">
                    {column.badge ? <Badge label={row[column.field]} type={statusBadgeType(row[column.field])} /> : row[column.field] || '-'}
                  </td>
                ))}
                <td className="py-3">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setViewRow(row)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700" aria-label="View">
                      <Eye size={15} />
                    </button>
                    {isUploadOnlyModule ? (
                      <span className="flex h-9 items-center gap-2 rounded-xl border border-slate-600 px-3 text-xs font-semibold text-slate-400">
                        <Lock size={14} />
                        Locked
                      </span>
                    ) : (
                      <>
                        <button type="button" onClick={() => openEdit(row)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-500/10" aria-label="Edit">
                          <Edit size={15} />
                        </button>
                        <button type="button" onClick={() => setDeleteRow(row)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/40 text-red-300 hover:bg-red-500/10" aria-label="Delete">
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState icon={FileText} title={`No ${module.title.toLowerCase()} found`} subtitle="Change filters or add a new entry to this module." />
        )}
      </section>

      <Modal isOpen={editorOpen} onClose={closeEditor} title={editingRow ? `Edit ${module.title}` : module.actionLabel} size="lg">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {module.formFields.map((field) => (
            <div key={field.name} className={field.type === 'textarea' ? 'lg:col-span-2' : ''}>
              <Field label={field.label}>
                {field.type === 'textarea' ? (
                  <textarea
                    className={textareaClass}
                    value={draft[field.name] || ''}
                    onChange={(event) => updateDraft(field.name, event.target.value)}
                  />
                ) : field.type === 'select' ? (
                  <select
                    className={inputClass(true)}
                    value={draft[field.name] || field.options[0]}
                    onChange={(event) => updateDraft(field.name, event.target.value)}
                  >
                    {field.options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type || 'text'}
                    className={inputClass(true)}
                    value={draft[field.name] || ''}
                    onChange={(event) => updateDraft(field.name, event.target.value)}
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
          {isUploadOnlyModule
            ? 'This upload is add-only in the management dashboard. After saving, it is shown as locked with no edit or delete actions.'
            : 'This entry is stored in local React state now and is structured so it can later map to Firestore collections for this school.'}
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={closeEditor} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveRow} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
            {editingRow ? 'Update Entry' : 'Save Entry'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(viewRow)} onClose={() => setViewRow(null)} title={isStudentsModule && viewRow ? `${viewRow.name} Profile` : `${module.title} Details`} size={isStudentsModule ? 'xl' : 'lg'}>
        {viewRow && (
          isStudentsModule ? (
            <StudentDetails
              student={viewRow}
              records={studentRecords[viewRow.id] || { reports: viewRow.reports || [], achievements: viewRow.achievements || [] }}
              onUpload={handleStudentUpload}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Object.entries(viewRow).filter(([key]) => key !== 'id').map(([key, value]) => (
                <div key={key} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-100">{value || '-'}</p>
                </div>
              ))}
            </div>
          )
        )}
      </Modal>

      <Modal isOpen={Boolean(deleteRow)} onClose={() => setDeleteRow(null)} title={`Delete ${module.title} Entry`} size="sm">
        {deleteRow && (
          <>
            <p className="text-sm leading-6 text-slate-300">This will remove the selected local dummy entry from the current view.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteRow(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmDelete} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600">Delete</button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
