import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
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

const moduleRoutes = [
  'liveclasses',
  'achievements',
]

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/management/dashboard" replace />} />
        <Route path="/management" element={<ManagementLayout />}>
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
        <Route path="*" element={<Navigate to="/management/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
