import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { canAccessAdminSettings, getStoredAdminSession, signOutAdmin } from './auth/adminAuth.js'
import AdminLayout from './components/layout/AdminLayout.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import Schools from './pages/admin/Schools.jsx'
import Publications from './pages/admin/Publications.jsx'
import Content from './pages/admin/Content.jsx'
import Analytics from './pages/admin/Analytics.jsx'
import Revenue from './pages/admin/Revenue.jsx'
import Settings from './pages/admin/Settings.jsx'
import AdminLogin from './pages/auth/AdminLogin.jsx'

export default function App() {
  const [session, setSession] = useState(() => getStoredAdminSession())

  const handleLogout = () => {
    signOutAdmin()
    setSession(null)
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to={session ? '/admin/dashboard' : '/admin/login'} replace />} />
        <Route
          path="/admin/login"
          element={session ? <Navigate to="/admin/dashboard" replace /> : <AdminLogin onLogin={setSession} />}
        />
        <Route path="/admin" element={session ? <AdminLayout session={session} onLogout={handleLogout} /> : <Navigate to="/admin/login" replace />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="schools" element={<Schools />} />
          <Route path="publications" element={<Publications />} />
          <Route path="content" element={<Content />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="revenue" element={<Revenue />} />
          <Route path="settings" element={canAccessAdminSettings(session) ? <Settings /> : <Navigate to="/admin/dashboard" replace />} />
        </Route>
        <Route path="*" element={<Navigate to={session ? '/admin/dashboard' : '/admin/login'} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
