import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { CalendarDays, Clock, Edit, Lock, Plus, School } from 'lucide-react'
import { doc, getDoc, getFirestore, setDoc } from 'firebase/firestore'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import SearchBar from '../../components/ui/SearchBar'
import StatCard from '../../components/ui/StatCard'
import { ensureFirebaseAuthReady, firebaseApp } from '../../lib/firebase'
import { getActiveGradesForSchool, getSectionsForClass } from '../../utils/sectionHelper'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const today = '2026-06-11'
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const defaultBellPlan = [
  { id: 'P1', label: 'Period 1', time: '09:00 - 09:40', type: 'Class' },
  { id: 'P2', label: 'Period 2', time: '09:40 - 10:20', type: 'Class' },
  { id: 'BR1', label: 'Short Break', time: '10:20 - 10:35', type: 'Break' },
  { id: 'P3', label: 'Period 3', time: '10:35 - 11:15', type: 'Class' },
  { id: 'P4', label: 'Period 4', time: '11:15 - 11:55', type: 'Class' },
  { id: 'LUNCH', label: 'Lunch Break', time: '11:55 - 12:35', type: 'Break' },
  { id: 'P5', label: 'Period 5', time: '12:35 - 01:15', type: 'Class' },
  { id: 'P6', label: 'Period 6', time: '01:15 - 01:55', type: 'Class' },
]

const db = getFirestore(firebaseApp)

function timetableDocId(className, section) {
  return `${String(className || '').trim()}_${String(section || '').trim()}`.replace(/[^A-Za-z0-9_-]+/g, '_')
}

function badgeType(value = '') {
  if (['Published', 'Class', 'Active'].includes(value)) return 'success'
  if (['Exam', 'Draft', 'Substitute'].includes(value)) return 'warning'
  if (['Emergency Holiday', 'Locked'].includes(value)) return 'danger'
  if (['Event', 'Holiday', 'Break'].includes(value)) return 'violet'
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

export default function Timetable() {
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''
  const [activeTab, setActiveTab] = useState('Weekly Cycle')
  const [classFilter, setClassFilter] = useState('')
  const [sectionFilter, setSectionFilter] = useState('')
  const [dayFilter, setDayFilter] = useState('Monday')
  const [selectedDate, setSelectedDate] = useState(today)
  const [slots, setSlots] = useState([])
  const [events, setEvents] = useState([])
  const [bellPlan, setBellPlan] = useState(defaultBellPlan)
  const [schoolGrades, setSchoolGrades] = useState([])
  const [sectionOptions, setSectionOptions] = useState([])
  const [isLoadingTimetable, setIsLoadingTimetable] = useState(true)
  const [search, setSearch] = useState('')
  const [editingSlot, setEditingSlot] = useState(null)
  const [slotOpen, setSlotOpen] = useState(false)
  const [eventOpen, setEventOpen] = useState(false)
  const [slotDraft, setSlotDraft] = useState({ className: '', section: '', day: 'Monday', period: 'P1', subject: '', teacher: '', room: '', substituteTeacher: '', substituteReason: '' })
  const [eventDraft, setEventDraft] = useState({ title: '', date: today, type: 'Event', audience: 'Whole School', status: 'Draft', notes: '' })

  const isPastDate = selectedDate < today
  const activeClass = classFilter
  const activeSection = sectionFilter
  const classDaySlots = slots.filter((slot) => slot.className === activeClass && (slot.section || '') === activeSection && slot.day === dayFilter)
  const searchedEvents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return events.filter((event) => !query || `${event.title} ${event.type} ${event.audience}`.toLowerCase().includes(query))
  }, [events, search])

  useEffect(() => {
    let active = true

    const loadGrades = async () => {
      if (!schoolId) {
        if (active) {
          setSchoolGrades([])
        }
        return
      }

      try {
        const grades = await getActiveGradesForSchool(schoolId)
        if (active) {
          setSchoolGrades(grades)
        }
      } catch {
        if (active) {
          setSchoolGrades([])
        }
      }
    }

    loadGrades()
    return () => {
      active = false
    }
  }, [schoolId])

  useEffect(() => {
    if (!schoolGrades.length) {
      setClassFilter('')
      return
    }

    if (classFilter && !schoolGrades.includes(classFilter)) {
      setClassFilter('')
    }
  }, [classFilter, schoolGrades])

  useEffect(() => {
    let active = true

    const loadSections = async () => {
      if (!schoolId || !activeClass) {
        if (active) {
          setSectionOptions([])
          setSectionFilter('')
        }
        return
      }

      try {
        const sections = await getSectionsForClass(schoolId, activeClass)
        if (active) {
          setSectionOptions(sections)
          if (sections.length === 1) {
            setSectionFilter(sections[0])
          } else if (sectionFilter && !sections.includes(sectionFilter)) {
            setSectionFilter('')
          }
        }
      } catch {
        if (active) {
          setSectionOptions([])
          setSectionFilter('')
        }
      }
    }

    loadSections()
    return () => {
      active = false
    }
  }, [activeClass, schoolId, sectionFilter])

  useEffect(() => {
    if (!sectionOptions.length) {
      setSectionFilter('')
      return
    }

    if (sectionFilter && !sectionOptions.includes(sectionFilter)) {
      setSectionFilter('')
    }
  }, [sectionFilter, sectionOptions])

  useEffect(() => {
    let active = true

    const loadTimetable = async () => {
      if (!schoolId || !activeClass || !activeSection) {
        if (active) {
          setSlots([])
          setEvents([])
          setBellPlan(defaultBellPlan)
          setIsLoadingTimetable(false)
        }
        return
      }

      setIsLoadingTimetable(true)
      try {
        const snapshot = await getDoc(doc(db, 'schools', schoolId, 'timetable', timetableDocId(activeClass, activeSection)))
        if (!active) return

        if (snapshot.exists()) {
          const data = snapshot.data() || {}
          setSlots(Array.isArray(data.slots) ? data.slots : [])
          setEvents(Array.isArray(data.events) ? data.events : [])
          setBellPlan(Array.isArray(data.bellPlan) && data.bellPlan.length ? data.bellPlan : defaultBellPlan)
        } else {
          setSlots([])
          setEvents([])
          setBellPlan(defaultBellPlan)
        }
      } catch {
        if (active) {
          setSlots([])
          setEvents([])
          setBellPlan(defaultBellPlan)
        }
      } finally {
        if (active) {
          setIsLoadingTimetable(false)
        }
      }
    }

    loadTimetable()
    return () => {
      active = false
    }
  }, [activeClass, activeSection, schoolId])

  const openSlot = (period) => {
    if (period.type === 'Break') return
    const slot = slots.find((item) => item.className === activeClass && (item.section || '') === activeSection && item.day === dayFilter && item.period === period.id)
    setEditingSlot(slot || null)
    setSlotDraft(slot || { className: activeClass, section: activeSection, day: dayFilter, period: period.id, subject: '', teacher: '', room: '', substituteTeacher: '', substituteReason: '' })
    setSlotOpen(true)
  }

  const persistTimetable = async (nextSlots, nextEvents = events, nextBellPlan = bellPlan) => {
    if (!schoolId || !activeClass || !activeSection) return
    await ensureFirebaseAuthReady()

    await setDoc(
      doc(db, 'schools', schoolId, 'timetable', timetableDocId(activeClass, activeSection)),
      {
        schoolId,
        className: activeClass,
        section: activeSection,
        slots: nextSlots,
        events: nextEvents,
        bellPlan: nextBellPlan,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    )
  }

  const saveSlot = async () => {
    if (isPastDate) {
      showToast('Past dates are locked. Edit today or a future date.', 'warning')
      return
    }
    if (!slotDraft.subject.trim() || !slotDraft.teacher.trim()) {
      showToast('Subject and faculty are required.', 'warning')
      return
    }

    const nextSlots = editingSlot
      ? slots.map((slot) => (slot.id === editingSlot.id ? { ...slotDraft, id: editingSlot.id, className: activeClass, section: activeSection } : slot))
      : [...slots, { ...slotDraft, id: `TT${Date.now()}`, className: activeClass, section: activeSection }]

    if (editingSlot) {
      setSlots(nextSlots)
    } else {
      setSlots(nextSlots)
    }

    try {
      await persistTimetable(nextSlots)
    } catch {
      showToast('Saved locally, but Firestore update failed.', 'warning')
    }
    setEditingSlot(null)
    setSlotOpen(false)
    showToast('Timetable cycle slot saved.', 'success')
  }

  const saveEvent = async () => {
    if (!eventDraft.title.trim()) {
      showToast('Calendar entry title is required.', 'warning')
      return
    }
    const nextEvents = [{ ...eventDraft, id: `EV${Date.now()}` }, ...events]
    setEvents(nextEvents)
    setEventDraft({ title: '', date: today, type: 'Event', audience: 'Whole School', status: 'Draft', notes: '' })
    setEventOpen(false)
    try {
      await persistTimetable(slots, nextEvents)
    } catch {
      showToast('Saved locally, but Firestore update failed.', 'warning')
    }
    showToast('Calendar entry created.', 'success')
  }

  const affectedSubstitutions = slots.filter((slot) => slot.substituteTeacher)
  const availableClasses = schoolGrades
  const availableSections = sectionOptions
  const timetableEmpty = !isLoadingTimetable && slots.length === 0

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Timetable & Calendar" subtitle="Seven-day class cycles, bell timings, break timings, daily faculty assignment, and leave-based substitute coverage" action={{ label: 'Add Calendar Entry', icon: Plus, onClick: () => setEventOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Classes" value={availableClasses.length} icon={School} color="blue" />
        <StatCard title="Periods / Day" value={bellPlan.filter((period) => period.type === 'Class').length} icon={Clock} color="emerald" />
        <StatCard title="Break Slots" value={bellPlan.filter((period) => period.type === 'Break').length} icon={CalendarDays} color="violet" />
        <StatCard title="Substitutions" value={affectedSubstitutions.length} icon={Edit} color="amber" />
      </div>

      <div className="flex flex-wrap gap-2">
        {['Weekly Cycle', 'Substitution View', 'Academic Calendar'].map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`h-10 rounded-xl px-4 text-sm font-semibold ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Weekly Cycle' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <div className="mb-4 grid grid-cols-1 gap-3 xl:grid-cols-[180px_180px_180px_1fr] xl:items-end">
            <Field label="Class">
              <select
                className={inputClass(true)}
                value={classFilter}
                disabled={!availableClasses.length}
                onChange={(event) => {
                  setClassFilter(event.target.value)
                  setSectionFilter('')
                }}
              >
                {!availableClasses.length ? (
                  <option value="">No active grades found</option>
                ) : (
                  <>
                    <option value="" disabled>Select a grade</option>
                    {availableClasses.map((item) => <option key={item} value={item}>{item}</option>)}
                  </>
                )}
              </select>
            </Field>
            <Field label="Section">
              <select
                className={inputClass(true)}
                value={sectionFilter}
                onChange={(event) => setSectionFilter(event.target.value)}
                disabled={!activeClass}
              >
                {!activeClass ? (
                  <option value="">Select a grade first</option>
                ) : availableSections.length ? (
                  <>
                    <option value="" disabled>Select a section</option>
                    {availableSections.map((item) => <option key={item} value={item}>{item}</option>)}
                  </>
                ) : (
                  <option value="">No sections found for this grade</option>
                )}
              </select>
            </Field>
            <Field label="Date Context">
              <input className={inputClass(true)} type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
            </Field>
            <div className={`rounded-2xl border p-4 text-sm leading-6 ${isPastDate ? 'border-red-500/25 bg-red-500/10 text-red-100' : 'border-blue-500/25 bg-blue-500/10 text-blue-100'}`}>
              {isPastDate ? 'Past date selected. Timetable records are locked for editing.' : 'Today and future timetable cycles can be edited or substitute faculty can be assigned.'}
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {days.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setDayFilter(day)}
                className={`h-10 rounded-xl px-4 text-sm font-semibold ${dayFilter === day ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
              >
                {day}
              </button>
            ))}
          </div>

          {!activeClass ? (
            <EmptyState
              icon={School}
              title="Select a grade to view timetable"
              subtitle="Choose a class from the dropdown to load its sections and timetable."
            />
          ) : !activeSection ? (
            <EmptyState
              icon={School}
              title="Select a section to view timetable"
              subtitle="Choose one of the active sections for this class. If only one section exists, it will auto-select."
            />
          ) : isLoadingTimetable ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              Loading timetable for {activeClass}-{activeSection}...
            </div>
          ) : timetableEmpty ? (
            <div className="space-y-4">
              <EmptyState
                icon={School}
                title="No timetable saved yet"
                subtitle={`No period rows were found for ${activeClass}-${activeSection}. Add the first period to start this class timetable.`}
              />
              <div className="flex justify-center">
                <button type="button" onClick={() => openSlot(defaultBellPlan[0])} className="h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                  Create First Period
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[860px] rounded-2xl border border-slate-700">
                <div className="grid grid-cols-[180px_1fr_170px_170px_140px] border-b border-slate-700 p-3 text-sm font-semibold text-slate-400">
                  <div>Bell Timing</div>
                  <div>Class Plan</div>
                  <div>Faculty</div>
                  <div>Substitute</div>
                  <div>Status</div>
                </div>
                {bellPlan.map((period) => {
                  const slot = classDaySlots.find((item) => item.period === period.id)
                  const locked = isPastDate || period.type === 'Break'
                  return (
                    <button
                      key={period.id}
                      type="button"
                      disabled={period.type === 'Break'}
                      onClick={() => openSlot(period)}
                      className={`grid w-full grid-cols-[180px_1fr_170px_170px_140px] border-b border-slate-700 p-3 text-left last:border-b-0 ${period.type === 'Break' ? 'cursor-default bg-slate-900/50' : 'hover:bg-slate-700/60'}`}
                    >
                      <div>
                        <p className="font-semibold text-slate-100">{period.label}</p>
                        <p className="mt-1 text-xs text-slate-500">{period.time}</p>
                      </div>
                      <div className="text-sm text-slate-300">{period.type === 'Break' ? 'Break / interval timing' : slot?.subject || 'Add subject'}</div>
                      <div className="text-sm text-slate-300">{period.type === 'Break' ? '-' : slot?.teacher || '-'}</div>
                      <div className="text-sm text-slate-300">{period.type === 'Break' ? '-' : slot?.substituteTeacher || '-'}</div>
                      <div>{locked ? <Badge label={period.type === 'Break' ? 'Break' : 'Locked'} type={badgeType(period.type === 'Break' ? 'Break' : 'Locked')} /> : <Badge label={slot?.substituteTeacher ? 'Substitute' : 'Active'} type={badgeType(slot?.substituteTeacher ? 'Substitute' : 'Active')} />}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'Substitution View' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <DataTable columns={['Class', 'Day', 'Period', 'Subject', 'Original Faculty', 'Substitute Faculty', 'Reason']} minWidth="980px">
            {affectedSubstitutions.map((slot) => (
              <tr key={slot.id} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{slot.className}</td>
                <td className="py-3 pr-4 text-slate-300">{slot.day}</td>
                <td className="py-3 pr-4 text-slate-300">{slot.period}</td>
                <td className="py-3 pr-4 text-slate-300">{slot.subject}</td>
                <td className="py-3 pr-4 text-slate-300">{slot.teacher}</td>
                <td className="py-3 pr-4 text-slate-300">{slot.substituteTeacher}</td>
                <td className="py-3 pr-4 text-slate-400">{slot.substituteReason}</td>
              </tr>
            ))}
          </DataTable>
        </section>
      )}

      {activeTab === 'Academic Calendar' && (
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto] md:items-end">
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search Calendar</span>
              <SearchBar value={search} onChange={setSearch} placeholder="Search exam, holiday, event, or audience" />
            </label>
            <button type="button" onClick={() => setEventOpen(true)} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600"><Plus size={16} /> Add Entry</button>
          </div>
          <DataTable columns={['Title', 'Date', 'Type', 'Audience', 'Status']} minWidth="860px">
            {searchedEvents.map((event) => (
              <tr key={event.id} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{event.title}</td>
                <td className="py-3 pr-4 text-slate-300">{event.date}</td>
                <td className="py-3 pr-4"><Badge label={event.type} type={badgeType(event.type)} /></td>
                <td className="py-3 pr-4 text-slate-300">{event.audience}</td>
                <td className="py-3 pr-4"><Badge label={event.status} type={badgeType(event.status)} /></td>
              </tr>
            ))}
          </DataTable>
        </section>
      )}

      <Modal isOpen={slotOpen} onClose={() => { setEditingSlot(null); setSlotOpen(false) }} title={editingSlot ? 'Edit Timetable Slot' : 'Add Timetable Slot'} size="lg">
        <div className="space-y-4">
          {isPastDate && (
            <div className="flex items-center gap-2 rounded-2xl border border-red-500/25 bg-red-500/10 p-4 text-sm font-semibold text-red-100">
              <Lock size={16} />
              Past dates are locked from editing.
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Class"><input className={inputClass(true)} value={slotDraft.className} readOnly /></Field>
            <Field label="Section"><input className={inputClass(true)} value={slotDraft.section} readOnly /></Field>
            <Field label="Cycle Day"><input className={inputClass(true)} value={slotDraft.day} readOnly /></Field>
            <Field label="Period"><select className={inputClass(true)} value={slotDraft.period} onChange={(event) => setSlotDraft((current) => ({ ...current, period: event.target.value }))}>{bellPlan.filter((period) => period.type === 'Class').map((period) => <option key={period.id} value={period.id}>{period.label} - {period.time}</option>)}</select></Field>
            <Field label="Subject"><input className={inputClass(true)} value={slotDraft.subject} onChange={(event) => setSlotDraft((current) => ({ ...current, subject: event.target.value }))} /></Field>
            <Field label="Original Faculty"><input className={inputClass(true)} value={slotDraft.teacher} onChange={(event) => setSlotDraft((current) => ({ ...current, teacher: event.target.value }))} /></Field>
            <Field label="Room"><input className={inputClass(true)} value={slotDraft.room} onChange={(event) => setSlotDraft((current) => ({ ...current, room: event.target.value }))} /></Field>
            <Field label="Substitute Faculty"><input className={inputClass(true)} value={slotDraft.substituteTeacher} onChange={(event) => setSlotDraft((current) => ({ ...current, substituteTeacher: event.target.value }))} placeholder="Only if original faculty unavailable" /></Field>
            <Field label="Substitute Reason"><textarea className={textareaClass} value={slotDraft.substituteReason} onChange={(event) => setSlotDraft((current) => ({ ...current, substituteReason: event.target.value }))} /></Field>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => { setEditingSlot(null); setSlotOpen(false) }} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" disabled={isPastDate} onClick={saveSlot} className="flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:bg-slate-600"><Edit size={16} /> Save Slot</button>
        </div>
      </Modal>

      <Modal isOpen={eventOpen} onClose={() => setEventOpen(false)} title="Add Calendar Entry" size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Title"><input className={inputClass(true)} value={eventDraft.title} onChange={(event) => setEventDraft((current) => ({ ...current, title: event.target.value }))} /></Field>
          <Field label="Date"><input className={inputClass(true)} type="date" value={eventDraft.date} onChange={(event) => setEventDraft((current) => ({ ...current, date: event.target.value }))} /></Field>
          <Field label="Type"><select className={inputClass(true)} value={eventDraft.type} onChange={(event) => setEventDraft((current) => ({ ...current, type: event.target.value }))}>{['Exam', 'Event', 'Holiday', 'Emergency Holiday'].map((type) => <option key={type}>{type}</option>)}</select></Field>
          <Field label="Audience"><input className={inputClass(true)} value={eventDraft.audience} onChange={(event) => setEventDraft((current) => ({ ...current, audience: event.target.value }))} /></Field>
          <Field label="Status"><select className={inputClass(true)} value={eventDraft.status} onChange={(event) => setEventDraft((current) => ({ ...current, status: event.target.value }))}>{['Draft', 'Published'].map((status) => <option key={status}>{status}</option>)}</select></Field>
          <Field label="Notes"><textarea className={textareaClass} value={eventDraft.notes} onChange={(event) => setEventDraft((current) => ({ ...current, notes: event.target.value }))} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setEventOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveEvent} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save Entry</button>
        </div>
      </Modal>
    </div>
  )
}
