import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  CheckCircle,
  Eye,
  Plus,
  Settings as SettingsIcon,
  Upload,
  Users,
  X,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'

const sections = [
  'Admin Profile',
  'Change Password',
  'Syllabus Management',
  'Language Management',
  'Subscription Pricing',
  'App Information',
]

const fixedSyllabus = ['CBSE', 'State Board']
const defaultLanguages = ['English', 'Hindi']

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

function Panel({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
      <h2 className="mb-5 text-lg font-bold text-slate-100">{title}</h2>
      {children}
    </section>
  )
}

export default function Settings() {
  const { showToast } = useOutletContext()
  const [activeSection, setActiveSection] = useState('Admin Profile')
  const [profile, setProfile] = useState({
    name: 'Super Admin',
    email: 'admin@ansirk.in',
    phone: '+91 90000 00000',
    photo: '',
  })
  const [passwords, setPasswords] = useState({
    current: '',
    next: '',
    confirm: '',
  })
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [syllabus, setSyllabus] = useState(['CBSE', 'State Board', 'ICSE', 'IB', 'Other'])
  const [newSyllabus, setNewSyllabus] = useState('')
  const [languages, setLanguages] = useState([
    { name: 'English', active: true },
    { name: 'Hindi', active: true },
    { name: 'Telugu', active: true },
    { name: 'Tamil', active: true },
    { name: 'Malayalam', active: true },
    { name: 'Kannada', active: true },
    { name: 'Marathi', active: true },
    { name: 'Bhojpuri', active: false },
    { name: 'Sanskrit', active: true },
  ])
  const [pricing, setPricing] = useState({
    ratePerStudent: 100,
    minimumSubscription: 10000,
  })
  const [notice, setNotice] = useState('')

  const updateProfile = (key, value) => setProfile((current) => ({ ...current, [key]: value }))
  const updatePassword = (key, value) => setPasswords((current) => ({ ...current, [key]: value }))

  const saveProfile = () => {
    setNotice('')
    showToast('Admin profile saved', 'success')
  }

  const savePassword = () => {
    if (!passwords.current || passwords.next.length < 8 || passwords.next !== passwords.confirm) {
      setNotice('New password must be 8+ characters and match the confirmation field.')
      return
    }
    setPasswords({ current: '', next: '', confirm: '' })
    setNotice('')
    showToast('Password validation passed for backend integration', 'success')
  }

  const addSyllabus = () => {
    const value = newSyllabus.trim()
    if (!value || syllabus.includes(value)) {
      return
    }
    setSyllabus((current) => [...current, value])
    setNewSyllabus('')
    showToast('Syllabus added', 'success')
  }

  const removeSyllabus = (value) => {
    if (fixedSyllabus.includes(value)) {
      showToast(`${value} cannot be deleted`, 'warning')
      return
    }
    setSyllabus((current) => current.filter((item) => item !== value))
    showToast('Syllabus removed', 'success')
  }

  const toggleLanguage = (languageName) => {
    if (defaultLanguages.includes(languageName)) {
      showToast(`${languageName} is a default language`, 'warning')
      return
    }
    setLanguages((current) => current.map((language) => (language.name === languageName ? { ...language, active: !language.active } : language)))
  }

  const savePricing = () => {
    showToast('Subscription pricing saved', 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Settings" subtitle="Manage admin profile, platform options, pricing, and app information" />

      {notice && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">{notice}</div>}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Profile" value="Super Admin" icon={Users} color="blue" />
        <StatCard title="Syllabus Types" value={syllabus.length} icon={SettingsIcon} color="emerald" />
        <StatCard title="Languages" value={languages.filter((language) => language.active).length} icon={CheckCircle} color="violet" />
        <StatCard title="Version" value="1.0.0" icon={SettingsIcon} color="amber" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_1fr]">
        <aside className="rounded-2xl border border-slate-700 bg-slate-800 p-2 shadow-lg">
          {sections.map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => setActiveSection(section)}
              className={`mb-1 flex h-11 w-full items-center rounded-xl px-3 text-left text-sm font-semibold transition last:mb-0 ${
                activeSection === section ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'
              }`}
            >
              {section}
            </button>
          ))}
        </aside>

        <div>
          {activeSection === 'Admin Profile' && (
            <Panel title="Admin Profile">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[180px_1fr]">
                <div>
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
                    {profile.photo ? <img src={profile.photo} alt="Profile preview" className="h-full w-full object-cover" /> : <Users size={42} className="text-slate-600" />}
                  </div>
                  <label className="mt-3 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-700 text-sm font-semibold text-slate-200 hover:bg-slate-600">
                    <Upload size={16} />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (file) updateProfile('photo', URL.createObjectURL(file))
                      }}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field label="Display Name">
                    <input className={inputClass(true)} value={profile.name} onChange={(event) => updateProfile('name', event.target.value)} />
                  </Field>
                  <Field label="Email">
                    <input className={inputClass(true)} value={profile.email} onChange={(event) => updateProfile('email', event.target.value)} />
                  </Field>
                  <Field label="Phone">
                    <input className={inputClass(true)} value={profile.phone} onChange={(event) => updateProfile('phone', event.target.value)} />
                  </Field>
                  <div className="flex items-end">
                    <button type="button" onClick={saveProfile} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                      Save Profile
                    </button>
                  </div>
                </div>
              </div>
            </Panel>
          )}

          {activeSection === 'Change Password' && (
            <Panel title="Change Password">
              <div className="max-w-2xl space-y-4">
                {[
                  ['Current Password', 'current'],
                  ['New Password', 'next'],
                  ['Confirm New Password', 'confirm'],
                ].map(([label, key]) => (
                  <Field key={key} label={label}>
                    <div className="relative">
                      <input
                        type={passwordVisible ? 'text' : 'password'}
                        className={`${inputClass(true)} pr-11`}
                        value={passwords[key]}
                        onChange={(event) => updatePassword(key, event.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setPasswordVisible((value) => !value)}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-600 hover:text-slate-100"
                        aria-label="Toggle password visibility"
                      >
                        <Eye size={15} />
                      </button>
                    </div>
                  </Field>
                ))}
                <button type="button" onClick={savePassword} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                  Save Password
                </button>
              </div>
            </Panel>
          )}

          {activeSection === 'Syllabus Management' && (
            <Panel title="Syllabus Management">
              <div className="mb-4 flex gap-2">
                <input className={inputClass(true)} value={newSyllabus} onChange={(event) => setNewSyllabus(event.target.value)} placeholder="Add New Syllabus" />
                <button type="button" onClick={addSyllabus} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white hover:bg-blue-600" aria-label="Add syllabus">
                  <Plus size={18} />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {syllabus.map((item) => (
                  <div key={item} className="flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-100">{item}</span>
                      {fixedSyllabus.includes(item) && <Badge label="Locked" type="neutral" />}
                    </div>
                    <button type="button" onClick={() => removeSyllabus(item)} className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-700 hover:text-slate-100" aria-label={`Remove ${item}`}>
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {activeSection === 'Language Management' && (
            <Panel title="Language Management">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {languages.map((language) => (
                  <button
                    key={language.name}
                    type="button"
                    onClick={() => toggleLanguage(language.name)}
                    className="flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-900/50 p-4 text-left"
                  >
                    <div>
                      <p className="font-semibold text-slate-100">{language.name}</p>
                      {defaultLanguages.includes(language.name) && <p className="mt-1 text-xs text-slate-500">Default language</p>}
                    </div>
                    <span className={`h-6 w-11 rounded-full p-1 transition ${language.active ? 'bg-blue-500' : 'bg-slate-700'}`}>
                      <span className={`block h-4 w-4 rounded-full bg-slate-100 transition ${language.active ? 'translate-x-5' : 'translate-x-0'}`} />
                    </span>
                  </button>
                ))}
              </div>
            </Panel>
          )}

          {activeSection === 'Subscription Pricing' && (
            <Panel title="Subscription Pricing">
              <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Rate per student per year">
                  <input type="number" className={inputClass(true)} value={pricing.ratePerStudent} onChange={(event) => setPricing((current) => ({ ...current, ratePerStudent: Number(event.target.value) }))} />
                </Field>
                <Field label="Minimum subscription">
                  <input type="number" className={inputClass(true)} value={pricing.minimumSubscription} onChange={(event) => setPricing((current) => ({ ...current, minimumSubscription: Number(event.target.value) }))} />
                </Field>
              </div>
              <button type="button" onClick={savePricing} className="mt-5 h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">
                Save Pricing
              </button>
            </Panel>
          )}

          {activeSection === 'App Information' && (
            <Panel title="App Information">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[
                  ['App Name', 'Ansirk'],
                  ['Version', '1.0.0'],
                  ['Build', 'Development'],
                  ['Backend', 'Firebase'],
                  ['AI', 'Gemini API'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <p className="text-xs font-semibold text-slate-500">{label}</p>
                    <p className="mt-1 font-semibold text-slate-100">{value}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  )
}
