import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { getStoredManagementSession, loadManagementSchoolGroups, persistManagementSession, signOutManagement } from './auth/managementAuth.js'
import { ensureFirebaseAuthReady } from './lib/firebase.js'
import ManagementLayout from './components/layout/ManagementLayout.jsx'
import Attendance from './pages/management/Attendance.jsx'
import Dashboard from './pages/management/Dashboard.jsx'
import Fees from './pages/management/Fees.jsx'
import Media from './pages/management/Media.jsx'
import Notifications from './pages/management/Notifications.jsx'
import OperationsPage from './pages/management/OperationsPage.jsx'
import Results from './pages/management/Results.jsx'
import Settings from './pages/management/Settings.jsx'
import Students from './pages/management/Students.jsx'
import Teachers from './pages/management/Teachers.jsx'
import Timetable from './pages/management/Timetable.jsx'
import Transport from './pages/management/Transport.jsx'
import ManagementLogin from './pages/auth/ManagementLogin.jsx'

const moduleRoutes = [
  'liveclasses',
  'achievements',
]

export default function App() {
  const [session, setSession] = useState(() => getStoredManagementSession())

  useEffect(() => {
    ensureFirebaseAuthReady()
  }, [])

  useEffect(() => {
    if (!session?.schoolId) {
      return undefined
    }

    let cancelled = false

    const syncLatestSessionSchool = async () => {
      try {
        const groups = await loadManagementSchoolGroups()
        const latestGroup = groups.find((group) => group.schoolId === session.schoolId)

        if (!latestGroup || cancelled) {
          return
        }

        const nextSession = {
          ...session,
          school: {
            ...(session.school || {}),
            ...(latestGroup.school || {}),
          },
          user: {
            ...(session.user || {}),
            ...(latestGroup.user || {}),
          },
          source: latestGroup.source || session.source,
          status: latestGroup.status || session.status,
        }

        const hasChanged =
          nextSession.school?.logoPreview !== session.school?.logoPreview ||
          nextSession.school?.name !== session.school?.name ||
          nextSession.school?.code !== session.school?.code ||
          nextSession.school?.location !== session.school?.location ||
          nextSession.user?.name !== session.user?.name ||
          nextSession.user?.role !== session.user?.role ||
          nextSession.status !== session.status

        if (hasChanged) {
          persistManagementSession(nextSession)
          setSession(nextSession)
        }
      } catch {
        // Keep the current session if the refresh fails.
      }
    }

    syncLatestSessionSchool()

    return () => {
      cancelled = true
    }
  }, [session?.schoolId])

  const handleLogout = () => {
    signOutManagement()
    setSession(null)
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to={session ? '/management/dashboard' : '/management/login'} replace />} />
        <Route
          path="/management/login"
          element={session ? <Navigate to="/management/dashboard" replace /> : <ManagementLogin onLogin={setSession} />}
        />
        <Route path="/management" element={session ? <ManagementLayout session={session} onLogout={handleLogout} /> : <Navigate to="/management/login" replace />}>
          <Route index element={<Navigate to="/management/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="students" element={<Students />} />
          <Route path="teachers" element={<Teachers />} />
          <Route path="fees" element={<Fees />} />
          <Route path="timetable" element={<Timetable />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="transport" element={<Transport />} />
          <Route path="media" element={<Media />} />
          <Route path="results" element={<Results />} />
          {moduleRoutes.map((moduleKey) => (
            <Route key={moduleKey} path={moduleKey} element={<OperationsPage moduleKey={moduleKey} />} />
          ))}
          <Route path="settings" element={<Settings />} />
          <Route path="communication" element={<Navigate to="/management/notifications" replace />} />
          <Route path="live-classes" element={<Navigate to="/management/liveclasses" replace />} />
          <Route path="diary" element={<Navigate to="/management/notifications" replace />} />
        </Route>
        <Route path="*" element={<Navigate to={session ? '/management/dashboard' : '/management/login'} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
