import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, ChevronRight, Eye, EyeOff, GraduationCap, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react'
import { adminUsers, normalizeAdminLoginId, signInAdmin } from '../../auth/adminAuth'
import { mergeAdminProfile, subscribeAdminProfiles } from '../../data/adminProfilesRepository'

export default function AdminLogin({ onLogin }) {
  const navigate = useNavigate()
  const [loginId, setLoginId] = useState('ADMIN')
  const [password, setPassword] = useState('ADMIN')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [adminProfiles, setAdminProfiles] = useState({})

  useEffect(() => {
    return subscribeAdminProfiles(
      (profiles) => setAdminProfiles(profiles),
      () => setAdminProfiles({}),
    )
  }, [])

  const displayedAdmins = useMemo(() => {
    return adminUsers.map((user) => mergeAdminProfile(user, adminProfiles[user.id]))
  }, [adminProfiles])

  const selectedAdmin = useMemo(() => {
    const normalizedLogin = normalizeAdminLoginId(loginId)
    return displayedAdmins.find((user) => normalizeAdminLoginId(user.loginId) === normalizedLogin) || displayedAdmins[0]
  }, [displayedAdmins, loginId])

  const submitLogin = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const session = await signInAdmin(loginId, password)
      onLogin(session)
      navigate('/admin/dashboard', { replace: true })
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (user) => {
    setLoginId(user.loginId)
    setPassword('')
    setError('')
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 gap-8 px-4 py-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl shadow-slate-950/40 lg:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <GraduationCap size={30} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">Ansirk</p>
              <p className="text-sm font-semibold text-slate-400">Admin Control</p>
            </div>
          </div>

          <div className="mt-10">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-200">
              <ShieldCheck size={14} />
              Platform Login
            </p>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">Admin Dashboard</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">
              Control schools, publications, AI content, revenue, analytics, and global Ansirk platform settings from one protected workspace.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {selectedAdmin.permissions.map((permission) => (
              <div key={permission} className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <BadgeCheck size={18} className="text-blue-300" />
                <p className="mt-3 text-sm font-semibold text-slate-200">{permission}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-xl">
          <form onSubmit={submitLogin} className="rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl shadow-slate-950/50 sm:p-7">
            <div>
              <h2 className="text-3xl font-bold text-white">Admin Login</h2>
              <p className="mt-2 text-sm font-medium text-slate-400">Use your Ansirk admin credentials.</p>
            </div>

            <div className="mt-7 space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">Login ID</span>
                <div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-700 bg-slate-950 px-4 focus-within:border-blue-500">
                  <Mail size={18} className="text-slate-500" />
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
              disabled={loading}
              className="mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500 disabled:opacity-60"
            >
              <LogIn size={18} />
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <section className="mt-5 rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-xl shadow-slate-950/30">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Demo Admins</h3>
            <div className="mt-4 space-y-3">
              {displayedAdmins.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => fillDemo(user)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-left transition hover:border-blue-500/60 hover:bg-blue-500/10"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-sm font-bold text-white">
                    {user.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-100">{user.name}</p>
                    <p className="mt-1 truncate text-xs font-semibold text-slate-500">{user.loginId} - {user.role}</p>
                    <p className="mt-0.5 truncate text-xs font-semibold text-slate-600">{user.displayEmail || user.authEmail}</p>
                  </div>
                  <ChevronRight size={18} className="text-slate-500" />
                </button>
              ))}
            </div>
          </section>
        </section>
      </div>
    </main>
  )
}
