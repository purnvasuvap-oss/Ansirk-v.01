import { useOutletContext } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Bell, Brush, ClipboardCheck, KeyRound, Languages, Save, School, ShieldCheck } from 'lucide-react'
import DataTable from '../../components/ui/DataTable'
import PageHeader from '../../components/ui/PageHeader'
import { schoolProfile } from '../../data/managementData'
import {
  defaultSchoolSettings,
  getSchoolSettings,
  saveSchoolSettings,
} from '../../data/schoolManagementRepository'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const featureToggles = [
  'Donation tracking',
  'Field trip tracking',
  'Parent reply threads',
  'Daily digest notifications',
  'Achievement approval workflow',
  'Multi-language UI labels',
]

const initialMonitors = [
  { id: 'MON001', student: 'Arjun Reddy', rollNumber: '2526001', className: '7', section: 'A', responsibilities: 'Attendance support, board cleaning, classroom line coordination' },
  { id: 'MON002', student: 'Priya Nair', rollNumber: '2526004', className: '10', section: 'A', responsibilities: 'Discipline support and teacher message coordination' },
]

const initialPasswordAudit = [
  { id: 'AUD001', userType: 'Student', userId: '2526001', name: 'Arjun Reddy', resetBy: 'Management Admin', date: '2026-06-09', reason: 'Forgot password' },
  { id: 'AUD002', userType: 'Teacher', userId: 'TCH003', name: 'Farah Khan', resetBy: 'Management Admin', date: '2026-06-10', reason: 'Account recovery' },
]

function Section({ icon: Icon, title, children }) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">
          <Icon size={19} />
        </div>
        <h2 className="text-lg font-bold text-slate-100">{title}</h2>
      </div>
      {children}
    </section>
  )
}

export default function Settings() {
  const { session, showToast, language, setLanguage } = useOutletContext()
  const schoolId = session?.schoolId || ''
  const [profile, setProfile] = useState({ ...schoolProfile, academicYear: defaultSchoolSettings.academicYear })
  const [enabled, setEnabled] = useState(featureToggles.slice(1, 5))
  const [monitors, setMonitors] = useState(initialMonitors)
  const [passwordAudit, setPasswordAudit] = useState(initialPasswordAudit)
  const [hostelEnabled, setHostelEnabled] = useState(defaultSchoolSettings.hostelEnabled)
  const [monitorDraft, setMonitorDraft] = useState({ student: '', rollNumber: '', className: '7', section: 'A', responsibilities: '' })
  const [passwordDraft, setPasswordDraft] = useState({ userType: 'Student', userId: '', name: '', reason: '', temporaryPassword: '' })

  const updateProfile = (key, value) => setProfile((current) => ({ ...current, [key]: value }))
  const toggleFeature = (feature) => {
    setEnabled((current) => (current.includes(feature) ? current.filter((item) => item !== feature) : [...current, feature]))
  }
  const addMonitor = () => {
    if (!monitorDraft.student.trim() || !monitorDraft.rollNumber.trim()) {
      showToast('Student name and roll number are required for class monitor assignment.', 'warning')
      return
    }
    setMonitors((current) => [{ ...monitorDraft, id: `MON${Date.now()}` }, ...current])
    setMonitorDraft({ student: '', rollNumber: '', className: '7', section: 'A', responsibilities: '' })
    showToast('Class monitor assigned.', 'success')
  }
  const resetPassword = () => {
    if (!passwordDraft.userId.trim() || !passwordDraft.name.trim() || !passwordDraft.reason.trim()) {
      showToast('User ID, name, and reset reason are required.', 'warning')
      return
    }
    setPasswordAudit((current) => [{
      id: `AUD${Date.now()}`,
      userType: passwordDraft.userType,
      userId: passwordDraft.userId,
      name: passwordDraft.name,
      resetBy: 'Management Admin',
      date: '2026-06-11',
      reason: passwordDraft.reason,
    }, ...current])
    setPasswordDraft({ userType: 'Student', userId: '', name: '', reason: '', temporaryPassword: '' })
    showToast('Password reset recorded in audit log.', 'success')
  }

  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      if (!schoolId) return
      try {
        const settings = await getSchoolSettings(schoolId)
        if (!active) return
        setProfile((current) => ({
          ...current,
          academicYear: settings.academicYear || defaultSchoolSettings.academicYear,
        }))
        setHostelEnabled(Boolean(settings.hostelEnabled))
      } catch {
        if (active) {
          setHostelEnabled(defaultSchoolSettings.hostelEnabled)
        }
      }
    }

    loadSettings()
    return () => {
      active = false
    }
  }, [schoolId])

  const persistSettings = async () => {
    if (!schoolId) {
      showToast('School ID is required to save settings.', 'warning')
      return
    }

    try {
      await saveSchoolSettings(schoolId, {
        academicYear: profile.academicYear || defaultSchoolSettings.academicYear,
        hostelEnabled,
      })
      showToast('Settings saved to Firestore.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to save settings.', 'error')
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Settings"
        subtitle="School profile, branding, languages, notifications, and feature controls"
        action={{ label: 'Save Settings', icon: Save, onClick: persistSettings }}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section icon={School} title="School Profile">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              ['name', 'School Name'],
              ['code', 'School Code'],
              ['syllabus', 'Syllabus'],
              ['location', 'Location'],
              ['classes', 'Class Range'],
              ['language', 'Language Set'],
              ['academicYear', 'Academic Year'],
            ].map(([key, label]) => (
              <label key={key}>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
                <input className={inputClass(true)} value={profile[key]} onChange={(event) => updateProfile(key, event.target.value)} />
              </label>
            ))}
          </div>
        </Section>

        <Section icon={Brush} title="Branding">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Primary Color</span>
              <input className={inputClass(true)} value="#2563EB" readOnly />
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Logo Storage</span>
              <input className={inputClass(true)} value="Google Drive link placeholder" readOnly />
            </label>
            <label className="md:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">School Images Folder</span>
              <input className={inputClass(true)} value="Drive folder can be linked here later" readOnly />
            </label>
          </div>
        </Section>

        <Section icon={Languages} title="Language">
          <div className="space-y-3">
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Management UI Language</span>
              <select className={inputClass(true)} value={language} onChange={(event) => setLanguage(event.target.value)}>
                {['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada', 'Marathi', 'Bhojpuri', 'Sanskrit'].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
              Regional languages can later display English plus local-language labels together for management, teachers, parents, and students.
            </div>
          </div>
        </Section>

        <Section icon={Bell} title="Notification Rules">
          <div className="grid grid-cols-1 gap-3">
            {['Fee reminders: 7 days before due date', 'Fee reminders: 3 days before due date', 'Fee reminders: 1 day before due date', 'Daily digest every morning'].map((rule) => (
              <label key={rule} className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/60 p-3">
                <span className="text-sm font-semibold text-slate-200">{rule}</span>
                <input type="checkbox" defaultChecked className="h-5 w-5 accent-blue-500" />
              </label>
            ))}
          </div>
        </Section>
      </div>

      <Section icon={ShieldCheck} title="Feature Controls">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {featureToggles.map((feature) => (
            <button
              key={feature}
              type="button"
              onClick={() => toggleFeature(feature)}
              className={`rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                enabled.includes(feature)
                  ? 'border-blue-500/40 bg-blue-500/10 text-blue-100'
                  : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {feature}
            </button>
          ))}
        </div>
      </Section>

      <Section icon={School} title="Hostel Facility">
        <label className="flex items-center justify-between gap-4 rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
          <div>
            <p className="text-sm font-semibold text-slate-100">Enable hostel support</p>
            <p className="mt-1 text-sm text-slate-400">When enabled, hostel fields and hostel fee options appear across student and fee forms.</p>
          </div>
          <input
            type="checkbox"
            checked={hostelEnabled}
            onChange={(event) => setHostelEnabled(event.target.checked)}
            className="h-5 w-5 accent-blue-500"
          />
        </label>
      </Section>

      <Section icon={ClipboardCheck} title="Class Monitor System">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[420px_1fr]">
          <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Student Name</span>
                <input className={inputClass(true)} value={monitorDraft.student} onChange={(event) => setMonitorDraft((current) => ({ ...current, student: event.target.value }))} />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Roll Number</span>
                <input className={inputClass(true)} value={monitorDraft.rollNumber} onChange={(event) => setMonitorDraft((current) => ({ ...current, rollNumber: event.target.value }))} />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Class</span>
                <select className={inputClass(true)} value={monitorDraft.className} onChange={(event) => setMonitorDraft((current) => ({ ...current, className: event.target.value }))}>
                  {['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Section</span>
                <select className={inputClass(true)} value={monitorDraft.section} onChange={(event) => setMonitorDraft((current) => ({ ...current, section: event.target.value }))}>
                  {['A', 'B', 'C', 'D'].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Responsibilities</span>
                <textarea className={textareaClass} value={monitorDraft.responsibilities} onChange={(event) => setMonitorDraft((current) => ({ ...current, responsibilities: event.target.value }))} />
              </label>
            </div>
            <button type="button" onClick={addMonitor} className="mt-4 h-10 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Assign Monitor</button>
          </div>
          <DataTable columns={['Student', 'Class', 'Roll No', 'Responsibilities']} minWidth="760px">
            {monitors.map((monitor) => (
              <tr key={monitor.id} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{monitor.student}</td>
                <td className="py-3 pr-4 text-slate-300">{monitor.className}-{monitor.section}</td>
                <td className="py-3 pr-4 text-slate-300">{monitor.rollNumber}</td>
                <td className="py-3 pr-4 text-slate-400">{monitor.responsibilities}</td>
              </tr>
            ))}
          </DataTable>
        </div>
      </Section>

      <Section icon={KeyRound} title="Password Reset & Audit Log">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[420px_1fr]">
          <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">User Type</span>
                <select className={inputClass(true)} value={passwordDraft.userType} onChange={(event) => setPasswordDraft((current) => ({ ...current, userType: event.target.value }))}>
                  {['Student', 'Parent', 'Teacher', 'Management'].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">User ID</span>
                <input className={inputClass(true)} value={passwordDraft.userId} onChange={(event) => setPasswordDraft((current) => ({ ...current, userId: event.target.value }))} />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Name</span>
                <input className={inputClass(true)} value={passwordDraft.name} onChange={(event) => setPasswordDraft((current) => ({ ...current, name: event.target.value }))} />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Temporary Password</span>
                <input className={inputClass(true)} value={passwordDraft.temporaryPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, temporaryPassword: event.target.value }))} placeholder="Optional manual password" />
              </label>
              <label className="md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Reset Reason</span>
                <textarea className={textareaClass} value={passwordDraft.reason} onChange={(event) => setPasswordDraft((current) => ({ ...current, reason: event.target.value }))} />
              </label>
            </div>
            <button type="button" onClick={resetPassword} className="mt-4 h-10 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white hover:bg-violet-600">Record Reset</button>
          </div>
          <DataTable columns={['User', 'Type', 'Reset By', 'Date', 'Reason']} minWidth="760px">
            {passwordAudit.map((entry) => (
              <tr key={entry.id} className="border-t border-slate-700">
                <td className="py-3 pr-4">
                  <p className="font-semibold text-slate-100">{entry.name}</p>
                  <p className="text-xs text-slate-500">{entry.userId}</p>
                </td>
                <td className="py-3 pr-4 text-slate-300">{entry.userType}</td>
                <td className="py-3 pr-4 text-slate-300">{entry.resetBy}</td>
                <td className="py-3 pr-4 text-slate-300">{entry.date}</td>
                <td className="py-3 pr-4 text-slate-400">{entry.reason}</td>
              </tr>
            ))}
          </DataTable>
        </div>
      </Section>
    </div>
  )
}
