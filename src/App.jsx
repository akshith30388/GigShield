import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import AnimatedBackground from './components/ui/AnimatedBackground'
import LoadingSpinner from './components/ui/LoadingSpinner'
const Landing = lazy(() => import('./pages/Landing'))
const WorkerLogin = lazy(() => import('./pages/auth/WorkerLogin'))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))
const Register = lazy(() => import('./pages/auth/Register'))
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'))
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
const Overview = lazy(() => import('./pages/worker/Overview'))
const Policy = lazy(() => import('./pages/worker/Policy'))
const WorkTracker = lazy(() => import('./pages/worker/WorkTracker'))
const GigScorePage = lazy(() => import('./pages/worker/GigScorePage'))
const Claims = lazy(() => import('./pages/worker/Claims'))
const Alerts = lazy(() => import('./pages/worker/Alerts'))
const Profile = lazy(() => import('./pages/worker/Profile'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'))
const Disruptions = lazy(() => import('./pages/admin/Disruptions'))
const AdminClaims = lazy(() => import('./pages/admin/AdminClaims'))
const FraudDetection = lazy(() => import('./pages/admin/FraudDetection'))
const WorkerRegistry = lazy(() => import('./pages/admin/WorkerRegistry'))
const NotFound = lazy(() => import('./pages/NotFound'))

const readCurrentUser = () => {
  try {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'))
    if (!currentUser || typeof currentUser !== 'object') {
      return null
    }

    const id = String(currentUser?.id || '').trim()
    const name = String(currentUser?.name || '').trim()
    const role = String(currentUser?.role || '').trim().toLowerCase()

    if (!id || !name || (role !== 'worker' && role !== 'admin')) {
      localStorage.removeItem('currentUser')
      return null
    }

    return { id, name, role }
  } catch {
    localStorage.removeItem('currentUser')
    return null
  }
}

function WorkerRoute({ children }) {
  const currentUser = readCurrentUser()
  if (!currentUser) {
    return <Navigate to="/login" replace />
  }

  if (currentUser.role !== 'worker') {
    return <Navigate to="/admin-dashboard" replace />
  }

  return children
}

function AdminRoute({ children }) {
  const currentUser = readCurrentUser()
  if (!currentUser) {
    return <Navigate to="/login" replace />
  }

  if (currentUser.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

function App() {
  const location = useLocation()

  const routeFallback = (
    <div className="flex min-h-[40vh] items-center justify-center px-6">
      <LoadingSpinner label="Loading page" />
    </div>
  )

  return (
    <div className="relative min-h-screen bg-gs-bg text-gs-text">
      <AnimatedBackground />
      <Suspense fallback={routeFallback}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<WorkerLogin />} />
            <Route path="/admin-login" element={<AdminLogin />} />
            <Route path="/admin/login" element={<Navigate to="/admin-login" replace />} />
            <Route path="/register" element={<Register />} />

            <Route
              path="/dashboard"
              element={
                <WorkerRoute>
                  <DashboardLayout />
                </WorkerRoute>
              }
            >
              <Route index element={<Overview />} />
              <Route path="profile" element={<Profile />} />
              <Route path="policy" element={<Policy />} />
              <Route path="work" element={<WorkTracker />} />
              <Route path="gigscore" element={<GigScorePage />} />
              <Route path="claims" element={<Claims />} />
              <Route path="alerts" element={<Alerts />} />
            </Route>

            <Route
              path="/admin-dashboard"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />

            <Route
              path="/admin-dashboard/:section"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />

            <Route path="/admin/dashboard" element={<Navigate to="/admin-dashboard/overview" replace />} />

            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminLayout />
                </AdminRoute>
              }
            >
              <Route index element={<AdminOverview />} />
              <Route path="disruptions" element={<Disruptions />} />
              <Route path="claims" element={<AdminClaims />} />
              <Route path="fraud" element={<FraudDetection />} />
              <Route path="workers" element={<WorkerRegistry />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
    </div>
  )
}

export default App
