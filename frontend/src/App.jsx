import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import StudentsPage from './pages/StudentsPage'
import FacultyPage from './pages/FacultyPage'
import AttendancePage from './pages/AttendancePage'
import AcademicsPage from './pages/AcademicsPage'
import ExamsPage from './pages/ExamsPage'
import FeesPage from './pages/FeesPage'
import AssignmentsPage from './pages/AssignmentsPage'
import LibraryPage from './pages/LibraryPage'
import ParentPortalPage from './pages/ParentPortalPage'
import AnalyticsPage from './pages/AnalyticsPage'
import NotificationsPage from './pages/NotificationsPage'
import ProfilePage from './pages/ProfilePage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="students" element={<ProtectedRoute allowedRoles={['admin', 'faculty']}><StudentsPage /></ProtectedRoute>} />
        <Route path="faculty" element={<ProtectedRoute allowedRoles={['admin', 'faculty']}><FacultyPage /></ProtectedRoute>} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="academics" element={<AcademicsPage />} />
        <Route path="exams" element={<ExamsPage />} />
        <Route path="fees" element={<FeesPage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="library" element={<LibraryPage />} />
        <Route path="parent-portal" element={<ProtectedRoute allowedRoles={['parent', 'admin']}><ParentPortalPage /></ProtectedRoute>} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
