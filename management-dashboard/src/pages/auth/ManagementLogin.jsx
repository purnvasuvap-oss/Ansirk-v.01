import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogIn,
  MapPin,
  School,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { loadManagementSchoolGroups, managementUsers, normalizeManagementLoginId, signInManagement } from '../../auth/managementAuth'
import SchoolLogo from '../../components/ui/SchoolLogo'

export default function ManagementLogin({ onLogin }) {
  const navigate = useNavigate()
  const [loginId, setLoginId] = useState(managementUsers[0]?.accounts?.[0]?.loginId || 'ADMIN')
  const [password, setPassword] = useState(managementUsers[0]?.password || '')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [schoolGroups, setSchoolGroups] = useState(managementUsers)
  const [selectedSchoolId, setSelectedSchoolId] = useState('')
  const [loadingAccounts, setLoadingAccounts] = useState(true)

  useEffect(() => {
    let cancelled = false

    const loadAccounts = async () => {
      try {
        const combined = await loadManagementSchoolGroups()
        if (!cancelled && combined.length) {
          setSchoolGroups(combined)
          const firstRealGroup = combined.find((group) => group.source !== 'static') || combined[0]
          setSelectedSchoolId((current) => {
            const currentExists = combined.some((group) => group.schoolId === current)
            return currentExists ? current : firstRealGroup?.schoolId || ''
          })
          if (firstRealGroup) {
            setLoginId(firstRealGroup.accounts[0]?.loginId || 'ADMIN')
            setPassword(firstRealGroup.password || '')
          }
        }
      } catch {
        if (!cancelled) {
          setSchoolGroups(managementUsers)
          setSelectedSchoolId(managementUsers[0]?.schoolId || '')
          setLoginId(managementUsers[0]?.accounts?.[0]?.loginId || 'ADMIN')
          setPassword(managementUsers[0]?.password || '')
        }
      } finally {
        if (!cancelled) {
          setLoadingAccounts(false)
        }
      }
    }

    loadAccounts()

    return () => {
      cancelled = true
    }
  }, [])

  const selectedSchool = useMemo(() => {
    return schoolGroups.find((group) => group.schoolId === selectedSchoolId) || schoolGroups[0] || managementUsers[0]
  }, [schoolGroups, selectedSchoolId])

  const demoSchool = useMemo(() => schoolGroups.find((group) => group.source === 'static') || managementUsers[0], [schoolGroups])
  const managedSchoolGroups = useMemo(() => schoolGroups.filter((group) => group.source !== 'static'), [schoolGroups])
  const shouldShowDemoSchool = managedSchoolGroups.length === 0 && Boolean(demoSchool)

  const selectedAccount = useMemo(() => {
    const normalizedLogin = normalizeManagementLoginId(loginId)
    return selectedSchool?.accounts.find((account) => normalizeManagementLoginId(account.loginId) === normalizedLogin) || selectedSchool?.accounts[0] || null
  }, [loginId, selectedSchool])

  const school = selectedSchool?.school || managementUsers[0]?.school || { name: 'Ansirk Demo School', logo: 'AD', logoPreview: '', location: 'Hyderabad, Telangana', board: 'CBSE', academicYear: '2026-27' }
  const user = selectedSchool?.user || managementUsers[0]?.user || { name: 'Demo Management', role: 'School Management' }

  const submitLogin = async (event) => {
    event.preventDefault()
    setError('')

    try {
      const session = await signInManagement(loginId, password, selectedSchool?.schoolId)
      onLogin(session)
      navigate('/management/dashboard', { replace: true })
    } catch (loginError) {
      setError(loginError.message)
    }
  }

  const fillDemo = (group, account) => {
    setSelectedSchoolId(group.schoolId)
    setLoginId(account.loginId)
    setPassword(account.password)
    setError('')
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 gap-8 px-4 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl shadow-slate-950/40 lg:p-8">
          <div className="flex items-center gap-3">
            <SchoolLogo
              name={school.name}
              logoPreview={school.logoPreview}
              className="h-14 w-20 rounded-2xl bg-blue-600 border-blue-500/30"
              imageClassName="object-contain p-2"
              fallbackClassName="text-xl"
            />
            <div>
              <p className="text-2xl font-bold text-white">Ansirk</p>
              <p className="text-sm font-semibold text-slate-400">School Management</p>
            </div>
          </div>

          <div className="mt-9">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-200">
              <ShieldCheck size={14} />
              School Login
            </p>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">Management Dashboard</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">
              The selected management credential controls the active school profile, school logo, dashboard counts, and staff identity shown inside the console.
            </p>
          </div>

          <div className="mt-8 rounded-3xl border border-slate-800 bg-slate-950/70 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <SchoolLogo
                name={school.name}
                logoPreview={school.logoPreview}
                className="h-16 w-24 rounded-3xl bg-blue-600 border-blue-500/30"
                imageClassName="object-contain p-2"
                fallbackClassName="text-2xl"
              />
              <div className="min-w-0 flex-1">
                <p className="break-words text-2xl font-bold leading-tight text-white">{school.name}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
                    <MapPin size={13} />
                    {school.location}
                  </span>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">{school.board}</span>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">{school.academicYear}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ['Students', school.students, Users],
                ['Teachers', school.teachers, GraduationCap],
                ['Updates', school.pendingUpdates, Building2],
                ['Routes', school.transportRoutes, School],
              ].map(([label, value, Icon]) => (
                <div key={label} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <Icon size={18} className="text-blue-300" />
                  <p className="mt-3 text-xl font-bold text-white">{value}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-xl">
          <form onSubmit={submitLogin} className="rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl shadow-slate-950/50 sm:p-7">
            <div>
              <h2 className="text-3xl font-bold text-white">Management Login</h2>
              <p className="mt-2 text-sm font-medium text-slate-400">
                {user.name} - {selectedAccount?.roleLabel || user.role}
              </p>
            </div>

            <div className="mt-7 space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">Login ID</span>
                <div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-700 bg-slate-950 px-4 focus-within:border-blue-500">
                  <Building2 size={18} className="text-slate-500" />
                  <input
                    value={loginId}
                    onChange={(event) => setLoginId(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm font-semibold uppercase text-slate-100 outline-none placeholder:text-slate-600"
                    placeholder="ADMIN"
                    autoComplete="username"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">Password</span>
                <div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-700 bg-slate-950 px-4 focus-within:border-blue-500">
                  <Lock size={18} className="text-slate-500" />
                  <input
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-100 outline-none placeholder:text-slate-600"
                    placeholder="Enter password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-800 hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
            </div>

            {error && (
              <div className="mt-5 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-100">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500"
            >
              <LogIn size={18} />
              Sign In
            </button>
          </form>

          <section className="mt-5 rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-xl shadow-slate-950/30">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">School Login Sets</h3>
              {loadingAccounts && <span className="text-xs font-semibold text-slate-500">Loading school logins...</span>}
            </div>

            {shouldShowDemoSchool && demoSchool && (
              <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-100">{demoSchool.school.name}</p>
                    <p className="mt-1 text-xs text-slate-500">Demo login only</p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">{demoSchool.accounts.length} logins</span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {demoSchool.accounts.map((account) => (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => fillDemo(demoSchool, account)}
                      className={`rounded-xl border px-3 py-3 text-left transition ${
                        normalizeManagementLoginId(loginId) === normalizeManagementLoginId(account.loginId)
                          ? 'border-blue-500/60 bg-blue-500/15 text-blue-100'
                          : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{account.roleLabel}</p>
                      <p className="mt-1 text-sm font-bold">{account.loginId}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active and Pending Schools</p>
              <div className="mt-3 space-y-3">
                {managedSchoolGroups.map((group) => (
                  <button
                    key={group.schoolId}
                    type="button"
                    onClick={() => fillDemo(group, group.accounts[0])}
                    className="flex w-full items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-left transition hover:border-blue-500/60 hover:bg-blue-500/10"
                  >
                    <SchoolLogo
                      name={group.school.name}
                      logoPreview={group.school.logoPreview}
                      className="h-11 w-16 rounded-2xl bg-blue-600 border-blue-500/30"
                      imageClassName="object-contain p-1.5"
                      fallbackClassName="text-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-bold leading-tight text-slate-100">{group.school.name}</p>
                      <p className="mt-1 break-words text-xs font-semibold text-slate-500">{group.school.location}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500">{group.status}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500">{group.accounts.length} management logins</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {group.accounts.map((account) => (
                          <span key={`${group.schoolId}-${account.id}`} className="inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
                            {account.loginId}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-slate-500" />
                  </button>
                ))}
              </div>
            </div>
            {selectedSchool && (
              <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-100">{selectedSchool.school.name}</p>
                    <p className="mt-1 text-xs text-slate-500">Choose one of the three logins for this school.</p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">{selectedSchool.accounts.length} logins</span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {selectedSchool.accounts.map((account) => (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => fillDemo(selectedSchool, account)}
                      className={`rounded-xl border px-3 py-3 text-left transition ${
                        normalizeManagementLoginId(loginId) === normalizeManagementLoginId(account.loginId)
                          ? 'border-blue-500/60 bg-blue-500/15 text-blue-100'
                          : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{account.roleLabel}</p>
                      <p className="mt-1 text-sm font-bold">{account.loginId}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </section>
      </div>
    </main>
  )
}
