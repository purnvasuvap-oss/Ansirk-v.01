import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Bell, MessageSquare, Send, Trash2, Users } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const initialNotifications = [
  { id: 'NOT001', subject: 'Rain holiday update', audience: 'Parents', target: 'Whole School', message: 'School will remain closed due to heavy rain.', sentOn: '2026-06-08', replies: 42, status: 'Published' },
  { id: 'NOT002', subject: 'Exam schedule confirmation', audience: 'Teachers', target: 'Grades 6 to 10', message: 'Review timetable and submit conflicts by Friday.', sentOn: '2026-06-07', replies: 9, status: 'Pending' },
  { id: 'NOT003', subject: 'Transport delay alert', audience: 'Parents', target: 'Bus 2', message: 'Bus 2 is delayed by 20 minutes today.', sentOn: '2026-06-11', replies: 18, status: 'Published' },
]

const initialReplies = [
  { id: 'REP001', notificationId: 'NOT001', from: 'Meena Sharma Parent', role: 'Parent', message: 'Acknowledged, thank you.', date: '2026-06-08 07:40 AM', status: 'Read' },
  { id: 'REP002', notificationId: 'NOT003', from: 'Kiran Kumar Parent', role: 'Parent', message: 'Please share revised pickup time.', date: '2026-06-11 08:15 AM', status: 'Unread' },
  { id: 'REP003', notificationId: 'NOT002', from: 'Naveen Kumar', role: 'Teacher', message: 'Grade 6B has a Science lab conflict.', date: '2026-06-07 04:20 PM', status: 'Unread' },
]

function badgeType(value = '') {
  if (['Published', 'Read'].includes(value)) return 'success'
  if (['Pending', 'Draft', 'Unread'].includes(value)) return 'warning'
  if (['Deleted'].includes(value)) return 'danger'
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

export default function Notifications() {
  const { showToast } = useOutletContext()
  const [notifications, setNotifications] = useState(initialNotifications)
  const [replies, setReplies] = useState(initialReplies)
  const [search, setSearch] = useState('')
  const [audienceFilter, setAudienceFilter] = useState('All')
  const [composerOpen, setComposerOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [replyTarget, setReplyTarget] = useState(null)
  const [draft, setDraft] = useState({ subject: '', audience: 'Parents', target: 'Whole School', message: '', status: 'Published' })

  const filteredNotifications = useMemo(() => {
    const query = search.trim().toLowerCase()
    return notifications.filter((notification) => {
      const matchesSearch = !query || `${notification.subject} ${notification.audience} ${notification.target} ${notification.message}`.toLowerCase().includes(query)
      const matchesAudience = audienceFilter === 'All' || notification.audience === audienceFilter
      return matchesSearch && matchesAudience
    })
  }, [audienceFilter, notifications, search])

  const sendNotification = () => {
    if (!draft.subject.trim() || !draft.message.trim()) {
      showToast('Subject and message are required.', 'warning')
      return
    }

    setNotifications((current) => [{
      ...draft,
      id: `NOT${Date.now()}`,
      sentOn: '2026-06-11',
      replies: 0,
    }, ...current])
    setDraft({ subject: '', audience: 'Parents', target: 'Whole School', message: '', status: 'Published' })
    setComposerOpen(false)
    showToast('Notification sent.', 'success')
  }

  const confirmDelete = () => {
    setNotifications((current) => current.filter((notification) => notification.id !== deleteTarget.id))
    setDeleteTarget(null)
    showToast('Notification removed from the management view.', 'warning')
  }

  const markReplyRead = (replyId) => {
    setReplies((current) => current.map((reply) => (reply.id === replyId ? { ...reply, status: 'Read' } : reply)))
    showToast('Reply marked as read.', 'success')
  }

  const visibleReplies = replyTarget ? replies.filter((reply) => reply.notificationId === replyTarget.id) : replies

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Notifications" subtitle="Send targeted notifications to parents, teachers, students, groups, classes, and individuals" action={{ label: 'Compose Notice', icon: Send, onClick: () => setComposerOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Sent Notices" value={notifications.length} icon={Bell} color="blue" />
        <StatCard title="Parent Notices" value={notifications.filter((item) => item.audience === 'Parents').length} icon={Users} color="emerald" />
        <StatCard title="Replies" value={replies.length} icon={MessageSquare} color="violet" />
        <StatCard title="Unread Replies" value={replies.filter((reply) => reply.status === 'Unread').length} icon={MessageSquare} color="amber" />
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_200px_auto] lg:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search</span>
            <SearchBar value={search} onChange={setSearch} placeholder="Search subject, message, audience, or target" />
          </label>
          <Field label="Audience">
            <select className={inputClass(true)} value={audienceFilter} onChange={(event) => setAudienceFilter(event.target.value)}>
              {['All', 'Parents', 'Teachers', 'Students', 'Individual'].map((audience) => <option key={audience}>{audience}</option>)}
            </select>
          </Field>
          <button type="button" onClick={() => setComposerOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"><Send size={16} /> Send</button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <DataTable columns={['Subject', 'Audience', 'Target', 'Sent On', 'Replies', 'Status', 'Actions']} minWidth="1080px">
          {filteredNotifications.map((notification) => (
            <tr key={notification.id} className="border-t border-slate-700">
              <td className="py-3 pr-4">
                <p className="font-semibold text-slate-100">{notification.subject}</p>
                <p className="mt-1 line-clamp-1 text-xs text-slate-500">{notification.message}</p>
              </td>
              <td className="py-3 pr-4 text-slate-300">{notification.audience}</td>
              <td className="py-3 pr-4 text-slate-300">{notification.target}</td>
              <td className="py-3 pr-4 text-slate-300">{notification.sentOn}</td>
              <td className="py-3 pr-4 text-slate-300">{notification.replies}</td>
              <td className="py-3 pr-4"><Badge label={notification.status} type={badgeType(notification.status)} /></td>
              <td className="py-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setReplyTarget(notification)} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Replies</button>
                  <button type="button" onClick={() => setDeleteTarget(notification)} className="flex h-9 items-center gap-2 rounded-xl border border-red-400/50 px-3 text-sm font-semibold text-red-200 hover:bg-red-500/10"><Trash2 size={15} /> Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-100">Reply Threads</h2>
            <p className="mt-1 text-sm text-slate-400">{replyTarget ? `Showing replies for ${replyTarget.subject}` : 'Recent parent and teacher replies.'}</p>
          </div>
          {replyTarget && <button type="button" onClick={() => setReplyTarget(null)} className="h-9 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700">Show All</button>}
        </div>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {visibleReplies.map((reply) => (
            <div key={reply.id} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-100">{reply.from}</p>
                  <p className="mt-1 text-xs text-slate-500">{reply.role} | {reply.date}</p>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{reply.message}</p>
                </div>
                <Badge label={reply.status} type={badgeType(reply.status)} />
              </div>
              {reply.status === 'Unread' && <button type="button" onClick={() => markReplyRead(reply.id)} className="mt-4 h-9 rounded-xl bg-blue-500 px-3 text-sm font-semibold text-white hover:bg-blue-600">Mark Read</button>}
            </div>
          ))}
        </div>
      </section>

      <Modal isOpen={composerOpen} onClose={() => setComposerOpen(false)} title="Compose Notification" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Subject"><input className={inputClass(true)} value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} /></Field>
          <Field label="Audience"><select className={inputClass(true)} value={draft.audience} onChange={(event) => setDraft((current) => ({ ...current, audience: event.target.value }))}>{['Parents', 'Teachers', 'Students', 'Individual'].map((audience) => <option key={audience}>{audience}</option>)}</select></Field>
          <Field label="Target"><input className={inputClass(true)} value={draft.target} onChange={(event) => setDraft((current) => ({ ...current, target: event.target.value }))} placeholder="Whole School, Class 7A, Bus 2, or name" /></Field>
          <Field label="Status"><select className={inputClass(true)} value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>{['Published', 'Pending', 'Draft'].map((status) => <option key={status}>{status}</option>)}</select></Field>
          <Field label="Message"><textarea className={textareaClass} value={draft.message} onChange={(event) => setDraft((current) => ({ ...current, message: event.target.value }))} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setComposerOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={sendNotification} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Send Notification</button>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete Notification" size="sm">
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-slate-300">Remove "{deleteTarget.subject}" from the management notification list?</p>
            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
              <button type="button" onClick={confirmDelete} className="h-10 rounded-xl bg-red-500 px-4 text-sm font-semibold text-white hover:bg-red-600">Delete</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
