import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart2,
  Bell,
  BookMarked,
  Building2,
  DollarSign,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react'
import { canAccessAdminSettings, storeAdminSession } from '../../auth/adminAuth'
import {
  clearAdminLoginWarning,
  markAdminLoginWarningAsRead,
  subscribeToAdminLoginWarnings,
} from '../../data/adminNotificationsRepository'
import { mergeAdminProfile, subscribeAdminProfile } from '../../data/adminProfilesRepository'

const navItems = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/schools', label: 'Schools', icon: Building2 },
  { to: '/admin/publications', label: 'Publications', icon: BookMarked },
  { to: '/admin/content', label: 'Content', icon: FileText },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart2 },
  { to: '/admin/revenue', label: 'Revenue', icon: DollarSign },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

const toastStyles = {
  success: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-100',
  error: 'border-red-500/40 bg-red-500/15 text-red-100',
  info: 'border-blue-500/40 bg-blue-500/15 text-blue-100',
  warning: 'border-amber-500/40 bg-amber-500/15 text-amber-100',
}

function formatWarningTime(warning) {
  const value = warning.createdAt?.toDate ? warning.createdAt.toDate() : warning.attemptedAt ? new Date(warning.attemptedAt) : null

  if (!value || Number.isNaN(value.getTime())) {
    return 'Just now'
  }

  return value.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminLayout({ session, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [darkMode, setDarkMode] = useState(true)
  const [toast, setToast] = useState(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [loginWarnings, setLoginWarnings] = useState([])
  const [notificationActionId, setNotificationActionId] = useState('')
  const [notificationError, setNotificationError] = useState('')
  const [adminProfile, setAdminProfile] = useState(null)
  const notificationsRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const admin = useMemo(
    () =>
      session
        ? mergeAdminProfile(session, adminProfile)
        : {
            name: 'Super Admin',
            role: 'Ansirk Owner',
            initials: 'A',
            scope: 'Super Admin Control Panel',
          },
    [adminProfile, session],
  )

  const currentPage = useMemo(() => {
    return navItems.find((item) => location.pathname.startsWith(item.to))?.label || 'Dashboard'
  }, [location.pathname])

  const visibleNavItems = useMemo(() => {
    return navItems.filter((item) => item.to !== '/admin/settings' || canAccessAdminSettings(admin))
  }, [admin])

  const canViewCredentialCentre = admin.id === 'ADM001'
  const unreadLoginWarningCount = useMemo(() => {
    return loginWarnings.filter((warning) => warning.status !== 'read' && !warning.readAt).length
  }, [loginWarnings])

  const showToast = (message, type = 'info') => {
    setToast({ id: Date.now(), message, type })
  }

  useEffect(() => {
    if (!session?.id) {
      setAdminProfile(null)
      return undefined
    }

    return subscribeAdminProfile(
      session.id,
      (profile) => setAdminProfile(profile),
      () => setAdminProfile(null),
    )
  }, [session?.id])

  useEffect(() => {
    if (session?.id && admin?.firebaseUid) {
      storeAdminSession(admin)
    }
  }, [admin, session?.id])

  useEffect(() => {
    if (!toast) {
      return undefined
    }

    const timeout = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    if (!canViewCredentialCentre) {
      setLoginWarnings([])
      setNotificationError('')
      return undefined
    }

    return subscribeToAdminLoginWarnings(
      (warnings) => {
        setLoginWarnings(warnings)
        setNotificationError('')
      },
      (error) => {
        setNotificationError(error?.message || 'Unable to load credential warnings.')
      },
    )
  }, [canViewCredentialCentre])

  useEffect(() => {
    if (!notificationsOpen) {
      return undefined
    }

    const closeOnOutsideClick = (event) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target)) {
        setNotificationsOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [notificationsOpen])

  const handleMarkWarningAsRead = async (warningId) => {
    setNotificationActionId(`read:${warningId}`)
    try {
      await markAdminLoginWarningAsRead(warningId)
      showToast('Notification marked as read.', 'success')
    } catch (error) {
      showToast(error?.message || 'Unable to mark notification as read.', 'error')
    } finally {
      setNotificationActionId('')
    }
  }

  const handleClearWarning = async (warningId) => {
    setNotificationActionId(`clear:${warningId}`)
    try {
      await clearAdminLoginWarning(warningId)
      showToast('Notification cleared.', 'success')
    } catch (error) {
      showToast(error?.message || 'Unable to clear notification.', 'error')
    } finally {
      setNotificationActionId('')
    }
  }

  const sidebarWidth = sidebarOpen ? 'lg:pl-[260px]' : 'lg:pl-[72px]'
  const ThemeIcon = darkMode ? Sun : Moon

  return (
    <div className={`min-h-screen bg-slate-900 text-slate-100 ${darkMode ? 'theme-dark' : 'theme-light'}`}>
      <aside
        className={`fixed left-0 top-0 z-40 hidden h-screen border-r border-slate-700 bg-slate-800 shadow-2xl transition-all duration-300 lg:flex lg:flex-col ${
          sidebarOpen ? 'w-[260px]' : 'w-[72px]'
        }`}
      >
        <div className="flex h-20 items-center gap-3 border-b border-slate-700 px-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-500 text-white">
            <GraduationCap size={24} />
          </div>
          {sidebarOpen && (
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-100">Ansirk</p>
              <p className="text-xs text-slate-400">Admin Panel</p>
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

        <nav className="flex-1 space-y-1 px-3 py-5">
          {visibleNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={!sidebarOpen ? label : undefined}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'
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
              navigate('/admin/login', { replace: true })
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
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100 lg:hidden"
              aria-label="Toggle sidebar"
            >
              <Menu size={20} />
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 text-white lg:hidden">
              <GraduationCap size={21} />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-100">{currentPage}</p>
              <p className="text-xs text-slate-400">{admin.scope}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDarkMode((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <ThemeIcon size={19} />
            </button>
            <div ref={notificationsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  if (!canViewCredentialCentre) {
                    showToast('Credential Centre notifications are available for Super Admin only.', 'warning')
                    return
                  }
                  setNotificationsOpen((value) => !value)
                }}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-700 hover:text-slate-100"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell size={19} />
                {canViewCredentialCentre && unreadLoginWarningCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-slate-800">
                    {unreadLoginWarningCount > 9 ? '9+' : unreadLoginWarningCount}
                  </span>
                )}
              </button>

              {canViewCredentialCentre && notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(92vw,430px)] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl shadow-slate-950/60">
                  <div className="border-b border-slate-700 bg-slate-800 px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-100">Credential Centre</p>
                        <p className="mt-0.5 text-xs text-slate-400">Failed admin login attempts</p>
                      </div>
                      <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-bold text-red-200">
                        {unreadLoginWarningCount} unread
                      </span>
                    </div>
                  </div>

                  <div className="max-h-[420px] overflow-y-auto p-3">
                    {notificationError ? (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm font-semibold text-amber-200">
                        {notificationError}
                      </div>
                    ) : loginWarnings.length ? (
                      <div className="space-y-3">
                        {loginWarnings.map((warning) => {
                          const isRead = warning.status === 'read' || Boolean(warning.readAt)
                          const readActionActive = notificationActionId === `read:${warning.id}`
                          const clearActionActive = notificationActionId === `clear:${warning.id}`

                          return (
                          <article key={warning.id} className={`rounded-2xl border p-3 transition ${isRead ? 'border-slate-800 bg-slate-900/70' : 'border-slate-700 bg-slate-800/70'}`}>
                            <div className="flex items-start gap-3">
                              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${isRead ? 'bg-slate-800 text-slate-500' : 'bg-red-500/10 text-red-300'}`}>
                                <AlertTriangle size={17} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className={`text-sm font-bold ${isRead ? 'text-slate-400' : 'text-slate-100'}`}>Trespass attempt</p>
                                    {isRead && <p className="mt-0.5 text-[11px] font-semibold text-slate-600">Read</p>}
                                  </div>
                                  <p className="shrink-0 text-[11px] font-semibold text-slate-500">{formatWarningTime(warning)}</p>
                                </div>
                                <p className="mt-1 text-xs text-slate-400">{warning.reason}</p>
                                <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                                  <div className="rounded-xl bg-slate-950/60 p-2">
                                    <p className="font-semibold text-slate-500">Login ID Used</p>
                                    <p className="mt-1 break-all font-bold text-slate-100">{warning.attemptedLoginId}</p>
                                  </div>
                                  <div className="rounded-xl bg-slate-950/60 p-2">
                                    <p className="font-semibold text-slate-500">Password Attempt</p>
                                    <p className="mt-1 break-all font-bold text-slate-100">
                                      {warning.attemptedPasswordMasked}
                                      <span className="ml-1 text-slate-500">({warning.attemptedPasswordLength} chars)</span>
                                    </p>
                                  </div>
                                </div>
                                {warning.page && <p className="mt-2 truncate text-[11px] text-slate-500">{warning.page}</p>}
                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                  {!isRead && (
                                    <button
                                      type="button"
                                      onClick={() => handleMarkWarningAsRead(warning.id)}
                                      disabled={Boolean(notificationActionId)}
                                      className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-blue-200 transition hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {readActionActive ? 'Marking...' : 'Mark as read'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleClearWarning(warning.id)}
                                    disabled={Boolean(notificationActionId)}
                                    className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-200 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    {clearActionActive ? 'Clearing...' : 'Clear'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </article>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4 text-sm font-semibold text-slate-400">
                        No failed login attempts recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-slate-100">{admin.name}</p>
                <p className="text-xs text-slate-400">{admin.role}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                {admin.initials}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className={`min-h-screen pt-20 transition-all duration-300 ${sidebarWidth}`}>
        <div className="px-4 py-6 lg:px-6">
          <Outlet context={{ darkMode, session: admin, showToast, onLogout }} />
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 flex gap-2 overflow-x-auto border-t border-slate-700 bg-slate-800 p-2 lg:hidden">
        {visibleNavItems.map(({ to, label, icon: Icon }) => (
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
