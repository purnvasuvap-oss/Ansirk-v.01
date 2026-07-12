import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import {
  Eye,
  Plus,
  Settings as SettingsIcon,
  Users,
  X,
} from 'lucide-react'
import { adminUsers, canManagePlatformSettings, changeCurrentAdminPassword } from '../../auth/adminAuth'
import Badge from '../../components/ui/Badge'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import {
  defaultRevenueSettings,
  ensureRevenueSettings,
  saveRevenueSettings,
  subscribeToRevenueSettings,
} from '../../data/revenueSettingsRepository'
import { saveAdminProfile } from '../../data/adminProfilesRepository'
import {
  defaultSyllabusTypes,
  ensureSyllabusSettings,
  fixedSyllabusTypes,
  saveSyllabusSettings,
  subscribeToSyllabusSettings,
} from '../../data/syllabusSettingsRepository'
import { firebaseErrorMessage } from '../../data/schoolsRepository'
import { inputClass } from '../../utils/uiClasses'

const platformSections = [
  'Admin Profile',
  'Change Password',
  'Syllabus Management',
  'Subscription Pricing',
  'Product Details',
]

const standardSections = [
  'Admin Profile',
  'Change Password',
  'Product Details',
]

const minimumAdminPasswordLength = 5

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
  const { showToast, session, onLogout } = useOutletContext()
  const navigate = useNavigate()
  const canManagePlatform = canManagePlatformSettings(session)
  const sections = canManagePlatform ? platformSections : standardSections
  const [activeSection, setActiveSection] = useState('Admin Profile')
  const signedInAdmin = adminUsers.find((user) => user.id === session?.id) || adminUsers[0]
  const [profileForm, setProfileForm] = useState({
    displayName: session?.name || signedInAdmin.name,
    displayRole: session?.role || signedInAdmin.role,
    displayEmail: session?.displayEmail || signedInAdmin.authEmail,
  })
  const [profileSaving, setProfileSaving] = useState(false)
  const [passwords, setPasswords] = useState({
    loginId: signedInAdmin.loginId,
    current: '',
    next: '',
    confirm: '',
  })
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [syllabus, setSyllabus] = useState(defaultSyllabusTypes)
  const [newSyllabus, setNewSyllabus] = useState('')
  const [syllabusReady, setSyllabusReady] = useState(false)
  const [syllabusSaving, setSyllabusSaving] = useState(false)
  const [pricing, setPricing] = useState(defaultRevenueSettings)
  const [pricingReady, setPricingReady] = useState(false)
  const [pricingSaving, setPricingSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setProfileForm({
      displayName: session?.name || signedInAdmin.name,
      displayRole: session?.role || signedInAdmin.role,
      displayEmail: session?.displayEmail || signedInAdmin.authEmail,
    })
  }, [session?.displayEmail, session?.id, session?.name, session?.role, signedInAdmin.authEmail, signedInAdmin.name, signedInAdmin.role])

  useEffect(() => {
    let unsubscribe = () => {}
    let unsubscribeSyllabus = () => {}
    let cancelled = false

    const connectPricing = async () => {
      try {
        await ensureRevenueSettings()
        unsubscribe = subscribeToRevenueSettings(
          (settings) => {
            if (cancelled) return
            setPricing(settings)
            setPricingReady(true)
          },
          (error) => {
            if (cancelled) return
            setNotice(firebaseErrorMessage(error))
            setPricingReady(false)
          },
        )
      } catch (error) {
        if (cancelled) return
        setNotice(firebaseErrorMessage(error))
        setPricingReady(false)
      }
    }

    const connectSyllabus = async () => {
      try {
        await ensureSyllabusSettings()
        unsubscribeSyllabus = subscribeToSyllabusSettings(
          (types) => {
            if (cancelled) return
            setSyllabus(types)
            setSyllabusReady(true)
          },
          (error) => {
            if (cancelled) return
            setNotice(firebaseErrorMessage(error))
            setSyllabusReady(false)
          },
        )
      } catch (error) {
        if (cancelled) return
        setNotice(firebaseErrorMessage(error))
        setSyllabusReady(false)
      }
    }

    connectPricing()
    connectSyllabus()

    return () => {
      cancelled = true
      unsubscribe()
      unsubscribeSyllabus()
    }
  }, [])

  const updateProfile = (key, value) => setProfileForm((current) => ({ ...current, [key]: value }))
  const updatePassword = (key, value) => setPasswords((current) => ({ ...current, [key]: value }))

  const saveProfile = async () => {
    const displayName = profileForm.displayName.trim()
    const displayRole = profileForm.displayRole.trim()
    const displayEmail = profileForm.displayEmail.trim()

    if (!displayName || !displayRole || !displayEmail.includes('@')) {
      setNotice('Display name, role, and a valid visible mail ID are required.')
      return
    }

    setProfileSaving(true)
    setNotice('')

    try {
      await saveAdminProfile(signedInAdmin, { displayName, displayRole, displayEmail })
      showToast('Admin profile saved across the admin dashboard', 'success')
    } catch (error) {
      const message = firebaseErrorMessage(error)
      setNotice(message)
      showToast(message, 'error')
    } finally {
      setProfileSaving(false)
    }
  }

  const savePassword = async () => {
    if (!passwords.current || passwords.next.length < minimumAdminPasswordLength || passwords.next !== passwords.confirm) {
      setNotice(`New password must be ${minimumAdminPasswordLength}+ characters and match the confirmation field.`)
      return
    }

    let redirectingToLogin = false
    setPasswordSaving(true)
    setNotice('')

    try {
      await changeCurrentAdminPassword({
        session,
        loginId: passwords.loginId,
        currentPassword: passwords.current,
        nextPassword: passwords.next,
      })
      setPasswords((current) => ({ ...current, current: '', next: '', confirm: '' }))
      setNotice('Password changed successfully. You are being signed out so you can log in with the new password.')
      showToast('Password changed. Please sign in again.', 'success')
      redirectingToLogin = true
      window.setTimeout(() => {
        onLogout?.()
        navigate('/admin/login', { replace: true })
      }, 900)
    } catch (error) {
      setNotice(error.message)
      showToast(error.message, 'error')
    } finally {
      if (!redirectingToLogin) {
        setPasswordSaving(false)
      }
    }
  }

  const saveSyllabus = async (nextTypes, successMessage = 'Syllabus types saved') => {
    setSyllabusSaving(true)
    setNotice('')

    try {
      await saveSyllabusSettings(nextTypes)
      showToast(successMessage, 'success')
    } catch (error) {
      const message = firebaseErrorMessage(error)
      setNotice(message)
      showToast(message, 'error')
    } finally {
      setSyllabusSaving(false)
    }
  }

  const addSyllabus = async () => {
    const value = newSyllabus.trim()
    const alreadyExists = syllabus.some((item) => item.toLowerCase() === value.toLowerCase())
    if (!value || alreadyExists) {
      return
    }
    await saveSyllabus([...syllabus, value], 'Syllabus type added')
    setNewSyllabus('')
  }

  const removeSyllabus = async (value) => {
    if (fixedSyllabusTypes.includes(value)) {
      showToast(`${value} cannot be deleted`, 'warning')
      return
    }
    await saveSyllabus(syllabus.filter((item) => item !== value), 'Syllabus type removed')
  }

  const savePricing = async () => {
    if (Number(pricing.collectionRatePerStudent) < Number(pricing.ansirkSharePerStudent)) {
      setNotice('Fallback collection per student cannot be lower than Ansirk share per student.')
      return
    }

    setPricingSaving(true)
    setNotice('')

    try {
      await saveRevenueSettings(pricing)
      showToast('Revenue pricing saved to Firebase', 'success')
    } catch (error) {
      const message = firebaseErrorMessage(error)
      setNotice(message)
      showToast(message, 'error')
    } finally {
      setPricingSaving(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Settings" subtitle="Manage admin profile, platform options, pricing, and app information" />

      {notice && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">{notice}</div>}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Signed In" value={session?.name || signedInAdmin.name} icon={Users} color="blue" />
        <StatCard title="Syllabus Types" value={syllabus.length} icon={SettingsIcon} color="emerald" />
        <StatCard title="Pricing" value={pricingReady ? 'Linked' : 'Pending'} icon={SettingsIcon} color="violet" />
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
              <div className="grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Display Name">
                  <input className={inputClass(true)} value={profileForm.displayName} onChange={(event) => updateProfile('displayName', event.target.value)} />
                </Field>
                <Field label="Display Role">
                  <input className={inputClass(true)} value={profileForm.displayRole} onChange={(event) => updateProfile('displayRole', event.target.value)} />
                </Field>
                <Field label="Visible Mail ID">
                  <input type="email" className={inputClass(true)} value={profileForm.displayEmail} onChange={(event) => updateProfile('displayEmail', event.target.value)} />
                </Field>
                <Field label="Login ID">
                  <input className={inputClass(true)} value={session?.loginId || signedInAdmin.loginId} disabled />
                </Field>
              </div>
              <div className="mt-4 grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-[1fr_auto] md:items-end">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 text-sm leading-6 text-slate-400">
                  Internal Firebase Auth email remains <span className="font-semibold text-slate-200">{session?.authEmail || signedInAdmin.authEmail}</span>. The visible mail ID above is what appears in the admin UI and login display.
                </div>
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={profileSaving}
                  className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
                >
                  {profileSaving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </Panel>
          )}

          {activeSection === 'Change Password' && (
            <Panel title="Change Password">
              <div className="max-w-2xl space-y-4">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current Admin Account</p>
                  <p className="mt-2 text-base font-bold text-slate-100">{session?.name || signedInAdmin.name}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-400">{session?.role || signedInAdmin.role}</p>
                  <p className="mt-1 break-all text-xs font-semibold text-slate-500">{session?.displayEmail || signedInAdmin.authEmail}</p>
                </div>
                {[
                  ['Admin Login ID', 'loginId', 'text'],
                  ['Current Password', 'current'],
                  ['New Password', 'next'],
                  ['Confirm New Password', 'confirm'],
                ].map(([label, key, explicitType]) => (
                  <Field key={key} label={label}>
                    <div className="relative">
                      <input
                        type={explicitType || (passwordVisible ? 'text' : 'password')}
                        className={`${inputClass(true)} pr-11`}
                        value={passwords[key]}
                        onChange={(event) => updatePassword(key, event.target.value)}
                        autoComplete={key === 'loginId' ? 'username' : key === 'current' ? 'current-password' : 'new-password'}
                      />
                      {key !== 'loginId' && (
                        <button
                          type="button"
                          onClick={() => setPasswordVisible((value) => !value)}
                          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-600 hover:text-slate-100"
                          aria-label="Toggle password visibility"
                        >
                          <Eye size={15} />
                        </button>
                      )}
                    </div>
                  </Field>
                ))}
                <p className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100/80">
                  Use the old password for {session?.name || signedInAdmin.name} and set a new password. After the password is changed, this session will close and the login page will require the new password.
                </p>
                <button type="button" onClick={savePassword} disabled={passwordSaving} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60">
                  {passwordSaving ? 'Changing...' : 'Change Password'}
                </button>
              </div>
            </Panel>
          )}

          {activeSection === 'Syllabus Management' && (
            <Panel title="Syllabus Management">
              <div className={`mb-4 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                syllabusReady
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              }`}>
                {syllabusReady ? 'Firebase linked: Publications will use only these syllabus types.' : 'Connecting syllabus settings to Firebase...'}
              </div>
              <div className="mb-4 flex gap-2">
                <input className={inputClass(true)} value={newSyllabus} onChange={(event) => setNewSyllabus(event.target.value)} placeholder="Add New Syllabus" />
                <button type="button" onClick={addSyllabus} disabled={syllabusSaving} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-60" aria-label="Add syllabus">
                  <Plus size={18} />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {syllabus.map((item) => (
                  <div key={item} className="flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-100">{item}</span>
                      {fixedSyllabusTypes.includes(item) && <Badge label="Locked" type="neutral" />}
                    </div>
                    <button type="button" onClick={() => removeSyllabus(item)} disabled={syllabusSaving} className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-700 hover:text-slate-100 disabled:opacity-50" aria-label={`Remove ${item}`}>
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
                Keep broad syllabus types here, such as CBSE or State Board. State-specific boards are selected in Publications using the separate State field, for example State Board + Andhra Pradesh.
              </p>
            </Panel>
          )}

          {activeSection === 'Subscription Pricing' && (
            <Panel title="Subscription Pricing">
              <div className={`mb-4 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                pricingReady
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              }`}>
                {pricingReady ? 'Firebase linked: Revenue uses the fixed Ansirk share from here and each school keeps its own collection rate.' : 'Connecting pricing settings to Firebase...'}
              </div>

              <div className="grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Academic Year">
                  <input className={inputClass(true)} value={pricing.academicYear} onChange={(event) => setPricing((current) => ({ ...current, academicYear: event.target.value }))} />
                </Field>
                <Field label="Fallback collection per student">
                  <input type="number" min="0" className={inputClass(true)} value={pricing.collectionRatePerStudent} onChange={(event) => setPricing((current) => ({ ...current, collectionRatePerStudent: Number(event.target.value) }))} />
                </Field>
                <Field label="Ansirk share per student per year">
                  <input type="number" min="0" className={inputClass(true)} value={pricing.ansirkSharePerStudent} onChange={(event) => setPricing((current) => ({ ...current, ansirkSharePerStudent: Number(event.target.value) }))} />
                </Field>
                <Field label="Minimum subscription">
                  <input type="number" min="0" className={inputClass(true)} value={pricing.minimumSubscription} onChange={(event) => setPricing((current) => ({ ...current, minimumSubscription: Number(event.target.value) }))} />
                </Field>
              </div>
              <div className="mt-4 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm leading-6 text-blue-100/80">
                Individual school collection rates are set while adding or editing schools and can be adjusted from Revenue. This fallback is used only when a school does not yet have its own collection rate.
              </div>
              <button type="button" onClick={savePricing} disabled={pricingSaving} className="mt-5 h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60">
                {pricingSaving ? 'Saving...' : 'Save Pricing'}
              </button>
            </Panel>
          )}

          {activeSection === 'Product Details' && (
            <Panel title="Product Details">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[
                  ['App Name', 'Ansirk'],
                  ['Version', '1.0.0'],
                  ['Build', 'Development'],
                  ['Backend', 'Firebase'],
                  ['AI', 'Gemini API'],
                  ['Panel', 'Admin Dashboard'],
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
