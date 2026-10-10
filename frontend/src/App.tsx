import React from 'react';
import { BrowserRouter, MemoryRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SessionExpiredModal } from './components/SessionExpiredModal';
import { ProtectedRoute } from './components/ProtectedRoute';

// Layouts
import { PublicLayout } from './components/layouts/PublicLayout';
import { StudentLayout } from './components/layouts/StudentLayout';
import { InstructorLayout } from './components/layouts/InstructorLayout';
import { AdminLayout } from './components/layouts/AdminLayout';

// Pages
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { InstructorDashboardPage } from './pages/InstructorDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

export interface AppProps {
  initialEntries?: string[];
}

export const AppContent: React.FC = () => {
  return (
    <AuthProvider>
      <SessionExpiredModal />
      <Routes>
        {/* Public Routes Shell */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="diagnostics" element={<DiagnosticsPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="unauthorized" element={<UnauthorizedPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Student Protected Portal */}
        <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']} />}>
          <Route path="/student" element={<StudentLayout />}>
            <Route index element={<Navigate to="/student/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboardPage />} />
            <Route path="courses" element={<StudentDashboardPage />} />
            <Route path="my-courses" element={<StudentDashboardPage />} />
            <Route path="ai" element={<StudentDashboardPage />} />
            <Route path="progress" element={<StudentDashboardPage />} />
          </Route>
        </Route>

        {/* Instructor / Trainer Protected Portal */}
        <Route element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']} />}>
          <Route path="/instructor" element={<InstructorLayout />}>
            <Route index element={<Navigate to="/instructor/dashboard" replace />} />
            <Route path="dashboard" element={<InstructorDashboardPage />} />
            <Route path="courses" element={<InstructorDashboardPage />} />
            <Route path="progress" element={<InstructorDashboardPage />} />
            <Route path="assessments" element={<InstructorDashboardPage />} />
          </Route>
        </Route>

        {/* Platform Administrator Protected Portal */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="programmes" element={<AdminDashboardPage />} />
            <Route path="courses" element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminDashboardPage />} />
            <Route path="reports" element={<AdminDashboardPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
};

export const App: React.FC<AppProps> = ({ initialEntries }) => {
  if (initialEntries) {
    return (
      <MemoryRouter initialEntries={initialEntries}>
        <AppContent />
      </MemoryRouter>
    );
  }

  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
};

export default App;
