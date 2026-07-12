import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Award,
  BarChart2,
  Bell,
  Bus,
  Calendar,
  CheckCircle,
  GraduationCap,
  Image,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react'
import SchoolLogo from '../ui/SchoolLogo'

const navItems = [
  { to: '/management/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/management/students', label: 'Students', icon: Users },
  { to: '/management/teachers', label: 'Teachers', icon: GraduationCap },
  { to: '/management/fees', label: 'Fees', icon: Wallet },
  { to: '/management/timetable', label: 'Timetable', icon: Calendar },
  { to: '/management/notifications', label: 'Notifications', icon: Bell },
  { to: '/management/media', label: 'Media', icon: Image },
  { to: '/management/transport', label: 'Transport', icon: Bus },
  { to: '/management/results', label: 'Results', icon: BarChart2 },
  { to: '/management/attendance', label: 'Leave', icon: CheckCircle },
  { to: '/management/liveclasses', label: 'Live Classes', icon: Video },
  { to: '/management/achievements', label: 'Achievements', icon: Award },
  { to: '/management/settings', label: 'Settings', icon: Settings },
]

const toastStyles = {
  success: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-100',
  error: 'border-red-500/40 bg-red-500/15 text-red-100',
  info: 'border-blue-500/40 bg-blue-500/15 text-blue-100',
  warning: 'border-amber-500/40 bg-amber-500/15 text-amber-100',
}

const languageOptions = ['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada', 'Marathi', 'Bhojpuri', 'Sanskrit']

export default function ManagementLayout({ session, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [darkMode, setDarkMode] = useState(true)
  const [toast, setToast] = useState(null)
  const [language, setLanguage] = useState('English')
  const location = useLocation()
  const navigate = useNavigate()
  const school = session?.school || {
    name: 'Sri Vidya School',
    logo: 'SV',
    logoPreview: '',
    location: 'Hyderabad, Telangana',
    board: 'CBSE',
    academicYear: '2026-27',
  }
  const user = session?.user || {
    name: 'Principal Office',
    role: 'Management Admin',
    initials: 'M',
  }

  const currentPage = useMemo(() => {
    return navItems.find((item) => location.pathname.startsWith(item.to))?.label || 'Dashboard'
  }, [location.pathname])

  const showToast = (message, type = 'info') => {
    setToast({ id: Date.now(), message, type })
  }

  useEffect(() => {
    if (!toast) {
      return undefined
    }

    const timeout = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const sidebarWidth = sidebarOpen ? 'lg:pl-[272px]' : 'lg:pl-[72px]'
  const ThemeIcon = darkMode ? Sun : Moon

  return (
    <div className={`min-h-screen bg-slate-900 text-slate-100 ${darkMode ? 'theme-dark' : 'theme-light'}`}>
      <aside
        className={`fixed left-0 top-0 z-40 hidden h-screen border-r border-slate-700 bg-slate-800 shadow-2xl transition-all duration-300 lg:flex lg:flex-col ${
          sidebarOpen ? 'w-[272px]' : 'w-[72px]'
        }`}
      >
        <div className="flex h-20 items-center gap-3 border-b border-slate-700 px-4">
          <SchoolLogo
            name={school.name}
            logoPreview={school.logoPreview}
            mode="fit"
            className="rounded-2xl bg-blue-500 border-blue-400/30"
            imageClassName="max-h-[3rem] max-w-[10rem]"
            fallbackClassName="text-sm"
          />
          {sidebarOpen && (
            <div className="min-w-0">
              <p className="break-words text-lg font-bold leading-tight text-slate-100">{school.name}</p>
              <p className="text-xs text-slate-400">Management Console</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen((value) => !value)}
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
            aria-label="Toggle sidebar"
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={!sidebarOpen ? label : undefined}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${
                  isActive ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'
                }`
              }
            >
              <Icon size={20} className="shrink-0" />
              {sidebarOpen && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-slate-700 p-3">
          <button
            type="button"
            onClick={() => setDarkMode((value) => !value)}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
          >
            <ThemeIcon size={20} />
            {sidebarOpen && <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>
          <button
            type="button"
            onClick={() => {
              onLogout?.()
              navigate('/management/login', { replace: true })
            }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
          >
            <LogOut size={20} />
            {sidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </aside>

      <header className={`fixed left-0 right-0 top-0 z-30 h-20 border-b border-slate-700 bg-slate-800/95 shadow-xl backdrop-blur transition-all duration-300 ${sidebarWidth}`}>
        <div className="flex h-full items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100 lg:hidden"
              aria-label="Toggle sidebar"
            >
              <Menu size={20} />
            </button>
            <SchoolLogo
              name={school.name}
              logoPreview={school.logoPreview}
              mode="fit"
              className="rounded-xl bg-blue-500 border-blue-400/30 lg:hidden"
              imageClassName="max-h-[2.5rem] max-w-[8rem]"
              fallbackClassName="text-xs"
            />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-100">{currentPage}</p>
              <p className="truncate text-xs text-slate-400">
                {school.location} | {school.board} | {school.academicYear}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <label className="hidden h-10 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-3 text-sm text-slate-300 md:flex">
              <Languages size={16} className="text-slate-400" />
              <select
                className="bg-transparent text-sm font-semibold text-slate-200 outline-none"
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
              >
                {languageOptions.map((option) => (
                  <option key={option} className="bg-slate-800">
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setDarkMode((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <ThemeIcon size={19} />
            </button>
            <button
              type="button"
              onClick={() => showToast('Notification center is ready for Firebase messaging.', 'info')}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
              aria-label="Notifications"
            >
              <Bell size={19} />
              <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-slate-800" />
            </button>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-slate-100">{user.name}</p>
                <p className="text-xs text-slate-400">{user.role}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                {user.initials}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className={`min-h-screen pt-20 transition-all duration-300 ${sidebarWidth}`}>
        <div className="px-4 py-6 lg:px-6">
          <Outlet context={{ darkMode, language, setLanguage, session, school, user, showToast }} />
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 flex gap-2 overflow-x-auto border-t border-slate-700 bg-slate-800 p-2 lg:hidden">
        {navItems.slice(0, 8).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-w-24 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition ${
                isActive ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'
              }`
            }
          >
            <Icon size={17} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[60] max-w-sm rounded-2xl border px-4 py-3 text-sm font-semibold shadow-2xl ${toastStyles[toast.type] || toastStyles.info}`}>
          {toast.message}
        </div>
      )}
    </div>
  )
}
