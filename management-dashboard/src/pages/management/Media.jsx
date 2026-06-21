import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Folder, Image, Link, Plus, Upload, Video } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const initialFolders = [
  { id: 'MED001', name: 'Annual Day 2026', event: 'Cultural', visibility: 'Common', source: 'Google Drive', photos: 286, videos: 18, uploadedOn: '2026-03-15', uploadedAt: '10:20 AM', uploadedBy: 'Admin Desk', status: 'Published', driveLink: 'https://drive.google.com/folder/annual-day' },
  { id: 'MED002', name: 'Grade 6 Science Lab', event: 'Science Experiment', visibility: 'Class Specific', source: 'Manual Upload', photos: 74, videos: 3, uploadedOn: '2026-04-10', uploadedAt: '02:15 PM', uploadedBy: 'Kavitha Sharma', status: 'Published', driveLink: '' },
  { id: 'MED003', name: 'Sports Certificates', event: 'Sports Day', visibility: 'Student Specific', source: 'Google Drive', photos: 42, videos: 0, uploadedOn: '2026-05-08', uploadedAt: '09:45 AM', uploadedBy: 'Admin Desk', status: 'Pending', driveLink: 'https://drive.google.com/folder/sports-certificates' },
]

const initialItems = {
  MED001: [
    { id: 'IMG001', title: 'Opening dance', type: 'Photo', tag: 'Cultural', visibility: 'Common', uploadedAt: '10:22 AM' },
    { id: 'VID001', title: 'Principal speech', type: 'Video', tag: 'Annual Day', visibility: 'Common', uploadedAt: '10:48 AM' },
  ],
  MED002: [
    { id: 'IMG002', title: 'Microscope activity', type: 'Photo', tag: 'Grade 6A', visibility: 'Class Specific', uploadedAt: '02:16 PM' },
    { id: 'IMG003', title: 'Lab group photo', type: 'Photo', tag: 'Grade 6A', visibility: 'Class Specific', uploadedAt: '02:20 PM' },
  ],
  MED003: [
    { id: 'IMG004', title: 'Certificate Arjun', type: 'Photo', tag: '2526001', visibility: 'Student Specific', uploadedAt: '09:50 AM' },
  ],
}

function badgeType(value = '') {
  if (['Published', 'Common'].includes(value)) return 'success'
  if (['Pending', 'Class Specific'].includes(value)) return 'warning'
  if (['Draft', 'Student Specific'].includes(value)) return 'violet'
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

export default function Media() {
  const { showToast } = useOutletContext()
  const [folders, setFolders] = useState(initialFolders)
  const [items, setItems] = useState(initialItems)
  const [search, setSearch] = useState('')
  const [visibilityFilter, setVisibilityFilter] = useState('All')
  const [selectedFolder, setSelectedFolder] = useState(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [folderOpen, setFolderOpen] = useState(false)
  const [uploadDraft, setUploadDraft] = useState({ title: '', type: 'Photo', tag: '', visibility: 'Common' })
  const [folderDraft, setFolderDraft] = useState({ name: '', event: '', visibility: 'Common', source: 'Google Drive', driveLink: '', uploadedBy: 'Admin Desk', status: 'Pending' })

  const filteredFolders = useMemo(() => {
    const query = search.trim().toLowerCase()
    return folders.filter((folderItem) => {
      const matchesSearch = !query || `${folderItem.name} ${folderItem.event} ${folderItem.visibility} ${folderItem.source} ${folderItem.uploadedBy}`.toLowerCase().includes(query)
      const matchesVisibility = visibilityFilter === 'All' || folderItem.visibility === visibilityFilter
      return matchesSearch && matchesVisibility
    })
  }, [folders, search, visibilityFilter])

  const totals = folders.reduce((summary, folderItem) => ({
    photos: summary.photos + folderItem.photos,
    videos: summary.videos + folderItem.videos,
    folders: summary.folders + 1,
    pending: summary.pending + (folderItem.status === 'Pending' ? 1 : 0),
  }), { photos: 0, videos: 0, folders: 0, pending: 0 })

  const saveFolder = () => {
    if (!folderDraft.name.trim()) {
      showToast('Folder name is required.', 'warning')
      return
    }
    const now = new Date()
    setFolders((current) => [{
      ...folderDraft,
      id: `MED${Date.now()}`,
      photos: 0,
      videos: 0,
      uploadedOn: now.toISOString().split('T')[0],
      uploadedAt: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    }, ...current])
    setFolderDraft({ name: '', event: '', visibility: 'Common', source: 'Google Drive', driveLink: '', uploadedBy: 'Admin Desk', status: 'Pending' })
    setFolderOpen(false)
    showToast('Media folder created.', 'success')
  }

  const uploadItem = () => {
    if (!selectedFolder || !uploadDraft.title.trim()) {
      showToast('Add media title before upload.', 'warning')
      return
    }
    const record = { ...uploadDraft, id: `MEDIA-ITEM-${Date.now()}`, uploadedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) }
    setItems((current) => ({ ...current, [selectedFolder.id]: [record, ...(current[selectedFolder.id] || [])] }))
    setFolders((current) => current.map((folderItem) => {
      if (folderItem.id !== selectedFolder.id) return folderItem
      return {
        ...folderItem,
        photos: folderItem.photos + (uploadDraft.type === 'Photo' ? 1 : 0),
        videos: folderItem.videos + (uploadDraft.type === 'Video' ? 1 : 0),
      }
    }))
    setUploadDraft({ title: '', type: 'Photo', tag: '', visibility: 'Common' })
    setUploadOpen(false)
    showToast('Media item added to folder.', 'success')
  }

  const importDrive = (folderItem) => {
    showToast(`${folderItem.name} Drive import simulated. Backend can sync file metadata later.`, 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Media" subtitle="Upload images, videos, Google Drive folders, and class/event/student visibility tags" action={{ label: 'Add Folder', icon: Plus, onClick: () => setFolderOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Folders" value={totals.folders} icon={Folder} color="blue" />
        <StatCard title="Photos" value={totals.photos} icon={Image} color="emerald" />
        <StatCard title="Videos" value={totals.videos} icon={Video} color="violet" />
        <StatCard title="Pending Tags" value={totals.pending} icon={Upload} color="amber" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_220px_auto] lg:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search folder, event, source, tag, or uploader" />
          </label>
          <Field label="Visibility">
            <select className={inputClass(true)} value={visibilityFilter} onChange={(event) => setVisibilityFilter(event.target.value)}>
              {['All', 'Common', 'Class Specific', 'Student Specific'].map((visibility) => <option key={visibility}>{visibility}</option>)}
            </select>
          </Field>
          <button type="button" onClick={() => setFolderOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"><Plus size={16} /> Folder</button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {filteredFolders.map((folderItem) => (
          <div key={folderItem.id} className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-bold text-slate-100">{folderItem.name}</p>
                <p className="mt-1 text-sm text-slate-400">{folderItem.event} | {folderItem.source}</p>
              </div>
              <Badge label={folderItem.status} type={badgeType(folderItem.status)} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-900/60 p-3">
                <p className="text-xs text-slate-500">Photos</p>
                <p className="mt-1 text-xl font-bold text-slate-100">{folderItem.photos}</p>
              </div>
              <div className="rounded-xl bg-slate-900/60 p-3">
                <p className="text-xs text-slate-500">Videos</p>
                <p className="mt-1 text-xl font-bold text-slate-100">{folderItem.videos}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge label={folderItem.visibility} type={badgeType(folderItem.visibility)} />
              <Badge label={`${folderItem.uploadedOn} ${folderItem.uploadedAt}`} type="neutral" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => setSelectedFolder(folderItem)} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Open</button>
              <button type="button" onClick={() => { setSelectedFolder(folderItem); setUploadOpen(true) }} className="flex h-9 items-center gap-2 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600"><Upload size={15} /> Upload</button>
              {folderItem.driveLink && <button type="button" onClick={() => importDrive(folderItem)} className="flex h-9 items-center gap-2 rounded-xl border border-blue-400/40 px-3 text-sm font-semibold text-blue-100 hover:bg-blue-500/10"><Link size={15} /> Sync</button>}
            </div>
          </div>
        ))}
      </section>

      <Modal isOpen={Boolean(selectedFolder) && !uploadOpen} onClose={() => setSelectedFolder(null)} title={selectedFolder ? selectedFolder.name : 'Media Folder'} size="xl">
        {selectedFolder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Badge label={selectedFolder.visibility} type={badgeType(selectedFolder.visibility)} />
                <Badge label={selectedFolder.source} type="neutral" />
                <Badge label={`By ${selectedFolder.uploadedBy}`} type="neutral" />
              </div>
              <button type="button" onClick={() => setUploadOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"><Upload size={16} /> Upload Item</button>
            </div>
            <DataTable columns={['Title', 'Type', 'Tag', 'Visibility', 'Uploaded At']} minWidth="860px">
              {(items[selectedFolder.id] || []).map((item) => (
                <tr key={item.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4 font-semibold text-slate-100">{item.title}</td>
                  <td className="py-3 pr-4 text-slate-300">{item.type}</td>
                  <td className="py-3 pr-4 text-slate-300">{item.tag}</td>
                  <td className="py-3 pr-4"><Badge label={item.visibility} type={badgeType(item.visibility)} /></td>
                  <td className="py-3 pr-4 text-slate-300">{item.uploadedAt}</td>
                </tr>
              ))}
            </DataTable>
          </div>
        )}
      </Modal>

      <Modal isOpen={folderOpen} onClose={() => setFolderOpen(false)} title="Add Media Folder" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Folder Name"><input className={inputClass(true)} value={folderDraft.name} onChange={(event) => setFolderDraft((current) => ({ ...current, name: event.target.value }))} /></Field>
          <Field label="Event / Tag"><input className={inputClass(true)} value={folderDraft.event} onChange={(event) => setFolderDraft((current) => ({ ...current, event: event.target.value }))} /></Field>
          <Field label="Visibility"><select className={inputClass(true)} value={folderDraft.visibility} onChange={(event) => setFolderDraft((current) => ({ ...current, visibility: event.target.value }))}>{['Common', 'Class Specific', 'Student Specific'].map((visibility) => <option key={visibility}>{visibility}</option>)}</select></Field>
          <Field label="Source"><select className={inputClass(true)} value={folderDraft.source} onChange={(event) => setFolderDraft((current) => ({ ...current, source: event.target.value }))}>{['Google Drive', 'Manual Upload', 'YouTube'].map((source) => <option key={source}>{source}</option>)}</select></Field>
          <Field label="Drive Link"><input className={inputClass(true)} value={folderDraft.driveLink} onChange={(event) => setFolderDraft((current) => ({ ...current, driveLink: event.target.value }))} /></Field>
          <Field label="Uploaded By"><input className={inputClass(true)} value={folderDraft.uploadedBy} onChange={(event) => setFolderDraft((current) => ({ ...current, uploadedBy: event.target.value }))} /></Field>
          <Field label="Status"><select className={inputClass(true)} value={folderDraft.status} onChange={(event) => setFolderDraft((current) => ({ ...current, status: event.target.value }))}>{['Published', 'Pending', 'Draft'].map((status) => <option key={status}>{status}</option>)}</select></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setFolderOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveFolder} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Create Folder</button>
        </div>
      </Modal>

      <Modal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} title={selectedFolder ? `Upload to ${selectedFolder.name}` : 'Upload Media'} size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Title"><input className={inputClass(true)} value={uploadDraft.title} onChange={(event) => setUploadDraft((current) => ({ ...current, title: event.target.value }))} /></Field>
          <Field label="Type"><select className={inputClass(true)} value={uploadDraft.type} onChange={(event) => setUploadDraft((current) => ({ ...current, type: event.target.value }))}>{['Photo', 'Video'].map((type) => <option key={type}>{type}</option>)}</select></Field>
          <Field label="Tag"><input className={inputClass(true)} value={uploadDraft.tag} onChange={(event) => setUploadDraft((current) => ({ ...current, tag: event.target.value }))} placeholder="Class, event, student roll number, or group" /></Field>
          <Field label="Visibility"><select className={inputClass(true)} value={uploadDraft.visibility} onChange={(event) => setUploadDraft((current) => ({ ...current, visibility: event.target.value }))}>{['Common', 'Class Specific', 'Student Specific'].map((visibility) => <option key={visibility}>{visibility}</option>)}</select></Field>
          <Field label="Upload File"><input className={inputClass(true)} type="file" /></Field>
          <Field label="Notes"><textarea className={textareaClass} placeholder="Optional folder or tagging notes" /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setUploadOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={uploadItem} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Add Media Item</button>
        </div>
      </Modal>
    </div>
  )
}
