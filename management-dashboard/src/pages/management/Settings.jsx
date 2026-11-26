import { useOutletContext } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Bell, KeyRound, Save, School } from 'lucide-react'
import DataTable from '../../components/ui/DataTable'
import PageHeader from '../../components/ui/PageHeader'
import SchoolLogo from '../../components/ui/SchoolLogo'
import {
  defaultSchoolSettings,
  fetchStudents,
  fetchTeachers,
  getSchoolSettings,
  saveSchoolSettings,
  schoolLoginPrefix,
} from '../../data/schoolManagementRepository'
import { defaultLoginCredential, fetchPasswordAuditLog, recordPasswordReset } from '../../data/passwordAuditRepository'
import { gradeOrder } from '../../utils/sectionHelper'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const indianStates = ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Tamil Nadu', 'Kerala', 'Maharashtra', 'Delhi', 'Uttar Pradesh', 'West Bengal', 'Other']

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Unable to read selected logo image.'))
    reader.readAsDataURL(file)
  })
}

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
  const { session, showToast } = useOutletContext()
  const schoolId = session?.schoolId || ''
  const [profile, setProfile] = useState(defaultSchoolSettings)
  const [savingLogo, setSavingLogo] = useState(false)
  const [students, setStudents] = useState([])
  const [teachers, setTeachers] = useState([])
  const [passwordAudit, setPasswordAudit] = useState([])
  const [hostelEnabled, setHostelEnabled] = useState(defaultSchoolSettings.hostelEnabled)
  const [passwordDraft, setPasswordDraft] = useState({ userType: 'Student', personId: '', reason: '' })
  const [personSearch, setPersonSearch] = useState('')
  const [savingReset, setSavingReset] = useState(false)

  const updateProfile = (key, value) => setProfile((current) => ({ ...current, [key]: value }))

  const personPool = passwordDraft.userType === 'Teacher' ? teachers : students
  const selectedPerson = personPool.find((person) => (person.rollNumber || person.employeeId || person.id) === passwordDraft.personId) || null
  const resolvedCredential = selectedPerson ? defaultLoginCredential(passwordDraft.userType, selectedPerson, schoolLoginPrefix(profile)) : null

  const recordReset = async () => {
    if (!selectedPerson) {
      showToast('Search and select the person whose login you need.', 'warning')
      return
    }
    if (!passwordDraft.reason.trim()) {
      showToast('A reason is required for the audit log.', 'warning')
      return
    }
    setSavingReset(true)
    try {
      await recordPasswordReset(schoolId, {
        userType: passwordDraft.userType,
        personId: passwordDraft.personId,
        name: selectedPerson.name,
        loginId: resolvedCredential.loginId,
        reason: passwordDraft.reason.trim(),
        resetBy: session?.user?.name || 'Management',
      })
      const refreshed = await fetchPasswordAuditLog(schoolId)
      setPasswordAudit(refreshed)
      setPasswordDraft({ userType: 'Student', personId: '', reason: '' })
      setPersonSearch('')
      showToast('Default login recorded in the audit log.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to record this lookup.', 'error')
    } finally {
      setSavingReset(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      if (!schoolId) return
      try {
        const [settings, studentRecords, teacherRecords, auditRecords] = await Promise.all([
          getSchoolSettings(schoolId),
          fetchStudents(schoolId),
          fetchTeachers(schoolId),
          fetchPasswordAuditLog(schoolId),
        ])
        if (!active) return
        setProfile(settings)
        setHostelEnabled(Boolean(settings.hostelEnabled))
        setStudents(studentRecords)
        setTeachers(teacherRecords)
        setPasswordAudit(auditRecords)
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
        ...profile,
        academicYear: profile.academicYear || defaultSchoolSettings.academicYear,
        hostelEnabled,
      })
      showToast('Settings saved -- school profile changes are also reflected in the admin dashboard.', 'success')
    } catch (error) {
      showToast(error.message || 'Unable to save settings.', 'error')
    }
  }

  const handleLogoChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setSavingLogo(true)
    try {
      const dataUrl = await readImageAsDataUrl(file)
      updateProfile('logoPreview', dataUrl)
      showToast('Logo updated -- click Save Settings to publish it.', 'info')
    } catch (error) {
      showToast(error.message || 'Unable to read that image.', 'error')
    } finally {
      setSavingLogo(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Settings"
        subtitle="School profile and notifications"
        action={{ label: 'Save Settings', icon: Save, onClick: persistSettings }}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section icon={School} title="School Profile">
          <p className="mb-4 -mt-1 text-xs text-slate-500">Shared with the admin dashboard's Schools page -- edits saved here show up there too, and vice versa.</p>

          <div className="mb-5 flex items-center gap-4 border-b border-slate-700 pb-5">
            <SchoolLogo name={profile.name} logoPreview={profile.logoPreview} className="h-16 w-24 rounded-xl" />
            <div>
              <label className="flex h-10 w-fit cursor-pointer items-center gap-2 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">
                {savingLogo ? 'Reading image...' : 'Change Logo'}
                <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} disabled={savingLogo} />
              </label>
              <p className="mt-2 text-xs text-slate-500">Also updates the logo shown in the admin dashboard's Schools list. Click Save Settings after choosing an image.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              ['name', 'School Name'],
              ['owner', 'Owner / Principal Contact'],
              ['contact', 'Contact Number'],
              ['syllabus', 'Syllabus'],
              ['location', 'Location'],
              ['pincode', 'Pincode'],
              ['language', 'Language'],
              ['academicYear', 'Academic Year'],
            ].map(([key, label]) => (
              <label key={key}>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
                <input className={inputClass(true)} value={profile[key] ?? ''} onChange={(event) => updateProfile(key, event.target.value)} />
              </label>
            ))}
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">State</span>
              <select className={inputClass(true)} value={profile.state} onChange={(event) => updateProfile('state', event.target.value)}>
                <option value="">Select state</option>
                {indianStates.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Grade From</span>
              <select className={inputClass(true)} value={profile.gradeFrom} onChange={(event) => updateProfile('gradeFrom', event.target.value)}>
                {gradeOrder.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Grade To</span>
              <select className={inputClass(true)} value={profile.gradeTo} onChange={(event) => updateProfile('gradeTo', event.target.value)}>
                {gradeOrder.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Sections per Class</span>
              <input className={inputClass(true)} type="number" min="1" value={profile.sections} onChange={(event) => updateProfile('sections', event.target.value)} />
            </label>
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

      <Section icon={KeyRound} title="Password Reset & Audit Log">
        <p className="mb-4 -mt-1 text-xs text-slate-500">
          For when a student, parent, or teacher's own "forgot password" doesn't work and they contact the school directly --
          look up their default login here to read out to them, and it's logged below for accountability.
        </p>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[420px_1fr]">
          <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
            <div className="space-y-4">
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">User Type</span>
                <select
                  className={inputClass(true)}
                  value={passwordDraft.userType}
                  onChange={(event) => { setPasswordDraft({ userType: event.target.value, personId: '', reason: passwordDraft.reason }); setPersonSearch('') }}
                >
                  {['Student', 'Parent', 'Teacher'].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Search {passwordDraft.userType === 'Teacher' ? 'Teacher' : 'Student'}</span>
                <input className={inputClass(true)} value={personSearch} onChange={(event) => setPersonSearch(event.target.value)} placeholder="Search by name or ID" />
              </label>
              <div className="max-h-40 space-y-1.5 overflow-auto rounded-xl border border-slate-700 bg-slate-800/60 p-2">
                {personPool
                  .filter((person) => `${person.name} ${person.rollNumber || person.employeeId || ''}`.toLowerCase().includes(personSearch.trim().toLowerCase()))
                  .slice(0, 30)
                  .map((person) => {
                    const id = person.rollNumber || person.employeeId || person.id
                    const selected = passwordDraft.personId === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPasswordDraft((current) => ({ ...current, personId: id }))}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${selected ? 'bg-blue-500/20 text-blue-100' : 'text-slate-300 hover:bg-slate-700'}`}
                      >
                        <span>{person.name}</span>
                        <span className="text-xs text-slate-500">{id}</span>
                      </button>
                    )
                  })}
                {!personPool.length && <p className="px-2 py-2 text-sm text-slate-500">No {passwordDraft.userType === 'Teacher' ? 'teachers' : 'students'} found.</p>}
              </div>
              {resolvedCredential && (
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-sm text-violet-100">
                  <p className="font-semibold">{selectedPerson.name}'s default login</p>
                  <p className="mt-1">Login ID: <span className="font-mono font-bold">{resolvedCredential.loginId}</span></p>
                  <p>Password: <span className="font-mono font-bold">{resolvedCredential.password}</span></p>
                </div>
              )}
              <label>
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Reason</span>
                <textarea className={textareaClass} value={passwordDraft.reason} onChange={(event) => setPasswordDraft((current) => ({ ...current, reason: event.target.value }))} placeholder="e.g. Forgot password, contacted school by phone" />
              </label>
            </div>
            <button type="button" onClick={recordReset} disabled={savingReset} className="mt-4 h-10 w-full rounded-xl bg-violet-500 text-sm font-semibold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-60">
              {savingReset ? 'Saving...' : 'Record Lookup'}
            </button>
          </div>
          <DataTable columns={['User', 'Type', 'Login ID', 'Handled By', 'Reason']} minWidth="760px">
            {passwordAudit.map((entry) => (
              <tr key={entry.id} className="border-t border-slate-700">
                <td className="py-3 pr-4">
                  <p className="font-semibold text-slate-100">{entry.name}</p>
                  <p className="text-xs text-slate-500">{entry.personId}</p>
                </td>
                <td className="py-3 pr-4 text-slate-300">{entry.userType}</td>
                <td className="py-3 pr-4 font-mono text-slate-300">{entry.loginId}</td>
                <td className="py-3 pr-4 text-slate-300">{entry.resetBy}</td>
                <td className="py-3 pr-4 text-slate-400">{entry.reason}</td>
              </tr>
            ))}
          </DataTable>
        </div>
      </Section>
    </div>
  )
}
