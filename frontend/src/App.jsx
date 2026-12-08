import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import DashboardLayout from './components/DashboardLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import AIAssistantPage from './pages/AIAssistantPage';
import BlocksPage from './pages/BlocksPage';
import FlatsPage from './pages/FlatsPage';
import ResidentsPage from './pages/ResidentsPage';
import MaintenancePage from './pages/MaintenancePage';
import ElectricityPage from './pages/ElectricityPage';
import ComplaintsPage from './pages/ComplaintsPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import ReportsPage from './pages/ReportsPage';
import ActivityLogsPage from './pages/ActivityLogsPage';
import ProfilePage from './pages/ProfilePage';

function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading...</div>;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/ai-assistant" element={<AIAssistantPage />} />
              <Route
                path="/blocks"
                element={
                  <ProtectedRoute roles={['admin', 'secretary']}>
                    <BlocksPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/flats" element={<FlatsPage />} />
              <Route
                path="/residents"
                element={
                  <ProtectedRoute roles={['admin', 'secretary']}>
                    <ResidentsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/maintenance" element={<MaintenancePage />} />
              <Route path="/electricity" element={<ElectricityPage />} />
              <Route path="/complaints" element={<ComplaintsPage />} />
              <Route path="/announcements" element={<AnnouncementsPage />} />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute roles={['admin', 'secretary']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/activity-logs"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <ActivityLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
