import React, { Suspense, lazy } from 'react';
import { BrowserRouter, MemoryRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SessionExpiredModal } from './components/SessionExpiredModal';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoadingSpinner } from './components/ui/LoadingSpinner';

// Layouts (kept eager for instantaneous shell frame)
import { PublicLayout } from './components/layouts/PublicLayout';
import { StudentLayout } from './components/layouts/StudentLayout';
import { InstructorLayout } from './components/layouts/InstructorLayout';
import { AdminLayout } from './components/layouts/AdminLayout';

// Public Entry Pages (kept eager for fast initial paint & auth)
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { CertificateVerifyPage } from './pages/CertificateVerifyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

// Lazy-loaded Portal Pages (split by portal route chunk to keep initial bundle lean)
const StudentDashboardPage = lazy(() => import('./pages/student/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage })));
const CourseCataloguePage = lazy(() => import('./pages/student/CourseCataloguePage').then((m) => ({ default: m.CourseCataloguePage })));
const ProgrammesPage = lazy(() => import('./pages/student/ProgrammesPage').then((m) => ({ default: m.ProgrammesPage })));
const ProgrammeDetailPage = lazy(() => import('./pages/student/ProgrammeDetailPage').then((m) => ({ default: m.ProgrammeDetailPage })));
const CourseDetailPage = lazy(() => import('./pages/student/CourseDetailPage').then((m) => ({ default: m.CourseDetailPage })));
const MyCoursesPage = lazy(() => import('./pages/student/MyCoursesPage').then((m) => ({ default: m.MyCoursesPage })));
const CourseLearningPage = lazy(() => import('./pages/student/CourseLearningPage').then((m) => ({ default: m.CourseLearningPage })));
const QuizPlayerPage = lazy(() => import('./pages/student/QuizPlayerPage').then((m) => ({ default: m.QuizPlayerPage })));
const QuizResultPage = lazy(() => import('./pages/student/QuizResultPage').then((m) => ({ default: m.QuizResultPage })));
const StudentProgressPage = lazy(() => import('./pages/student/StudentProgressPage').then((m) => ({ default: m.StudentProgressPage })));
const AiAssistantPage = lazy(() => import('./pages/student/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage })));
const ProfilePage = lazy(() => import('./pages/student/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const NotificationsPage = lazy(() => import('./pages/student/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));

const InstructorDashboardPage = lazy(() => import('./pages/instructor/InstructorDashboardPage').then((m) => ({ default: m.InstructorDashboardPage })));
const InstructorCoursesPage = lazy(() => import('./pages/instructor/InstructorCoursesPage').then((m) => ({ default: m.InstructorCoursesPage })));
const CourseEditorPage = lazy(() => import('./pages/instructor/CourseEditorPage').then((m) => ({ default: m.CourseEditorPage })));
const CourseCurriculumPage = lazy(() => import('./pages/instructor/CourseCurriculumPage').then((m) => ({ default: m.CourseCurriculumPage })));
const CourseStudentsPage = lazy(() => import('./pages/instructor/CourseStudentsPage').then((m) => ({ default: m.CourseStudentsPage })));
const CourseProgressPage = lazy(() => import('./pages/instructor/CourseProgressPage').then((m) => ({ default: m.CourseProgressPage })));
const CourseQuizzesPage = lazy(() => import('./pages/instructor/CourseQuizzesPage').then((m) => ({ default: m.CourseQuizzesPage })));
const QuizEditorPage = lazy(() => import('./pages/instructor/QuizEditorPage').then((m) => ({ default: m.QuizEditorPage })));
const QuizQuestionsPage = lazy(() => import('./pages/instructor/QuizQuestionsPage').then((m) => ({ default: m.QuizQuestionsPage })));
const QuizResultsPage = lazy(() => import('./pages/instructor/QuizResultsPage').then((m) => ({ default: m.QuizResultsPage })));
const InstructorGradebookPage = lazy(() => import('./pages/instructor/InstructorGradebookPage').then((m) => ({ default: m.InstructorGradebookPage })));
const InstructorAssessmentsPage = lazy(() => import('./pages/instructor/InstructorAssessmentsPage').then((m) => ({ default: m.InstructorAssessmentsPage })));
const CourseTeachingHubPage = lazy(() => import('./pages/instructor/CourseTeachingHubPage').then((m) => ({ default: m.CourseTeachingHubPage })));

const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const UserDirectoryPage = lazy(() => import('./pages/admin/UserDirectoryPage').then((m) => ({ default: m.UserDirectoryPage })));
const UserDetailPage = lazy(() => import('./pages/admin/UserDetailPage').then((m) => ({ default: m.UserDetailPage })));
const OrganizationAdminPage = lazy(() => import('./pages/admin/OrganizationAdminPage').then((m) => ({ default: m.OrganizationAdminPage })));
const ProgrammeManagementPage = lazy(() => import('./pages/admin/ProgrammeManagementPage').then((m) => ({ default: m.ProgrammeManagementPage })));
const AdminEnrollmentsPage = lazy(() => import('./pages/admin/AdminEnrollmentsPage').then((m) => ({ default: m.AdminEnrollmentsPage })));
const CourseOversightPage = lazy(() => import('./pages/admin/CourseOversightPage').then((m) => ({ default: m.CourseOversightPage })));
const SearchResultsPage = lazy(() => import('./pages/common/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })));
const SystemHealthPage = lazy(() => import('./pages/admin/SystemHealthPage').then((m) => ({ default: m.SystemHealthPage })));

export interface AppProps {
  initialEntries?: string[];
}

export const AppContent: React.FC = () => {
  return (
    <AuthProvider>
      <SessionExpiredModal />
      <Suspense fallback={<LoadingSpinner fullPage message="Loading learning workspace..." />}>
        <Routes>
          {/* Public Routes Shell */}
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="programmes" element={<ProgrammesPage />} />
            <Route path="programmes/:programmeId" element={<ProgrammeDetailPage />} />
            <Route path="courses" element={<CourseCataloguePage />} />
            <Route path="courses/:courseId" element={<CourseDetailPage />} />
            <Route path="diagnostics" element={<DiagnosticsPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path="verify" element={<CertificateVerifyPage />} />
            <Route path="verify/:code" element={<CertificateVerifyPage />} />
            <Route path="unauthorized" element={<UnauthorizedPage />} />
            {/* Portal Aliases & Direct Redirects */}
            <Route path="student-portal" element={<Navigate to="/student/dashboard" replace />} />
            <Route path="portal" element={<Navigate to="/student/dashboard" replace />} />
            <Route path="portal/student" element={<Navigate to="/student/dashboard" replace />} />
            <Route path="student-dashboard" element={<Navigate to="/student/dashboard" replace />} />
            <Route path="student/login" element={<Navigate to="/login" replace />} />
            <Route path="login/student" element={<Navigate to="/login" replace />} />
          </Route>

          {/* Student Protected Portal */}
          <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']} />}>
            <Route path="/student" element={<StudentLayout />}>
              <Route index element={<Navigate to="/student/dashboard" replace />} />
              <Route path="portal" element={<Navigate to="/student/dashboard" replace />} />
              <Route path="dashboard" element={<StudentDashboardPage />} />
              <Route path="programmes" element={<ProgrammesPage />} />
              <Route path="programmes/:programmeId" element={<ProgrammeDetailPage />} />
              <Route path="courses" element={<CourseCataloguePage />} />
              <Route path="courses/:courseId" element={<CourseDetailPage />} />
              <Route path="courses/:courseId/preview" element={<CourseDetailPage />} />
              <Route path="my-courses" element={<MyCoursesPage />} />
              <Route path="learn/:courseId" element={<CourseLearningPage />} />
              <Route path="learn/:courseId/lessons/:lessonId" element={<CourseLearningPage />} />
              <Route path="quizzes/:quizId" element={<QuizPlayerPage />} />
              <Route path="quizzes/:quizId/results/:attemptId" element={<QuizResultPage />} />
              <Route path="quizzes/:quizId/results/history" element={<QuizResultPage />} />
              <Route path="progress" element={<StudentProgressPage />} />
              <Route path="ai" element={<AiAssistantPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="search" element={<SearchResultsPage />} />
            </Route>
          </Route>

          {/* Instructor / Trainer Protected Portal */}
          <Route element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']} />}>
            <Route path="/instructor" element={<InstructorLayout />}>
              <Route index element={<Navigate to="/instructor/dashboard" replace />} />
              <Route path="dashboard" element={<InstructorDashboardPage />} />
              <Route path="courses" element={<InstructorCoursesPage />} />
              <Route path="courses/new" element={<CourseEditorPage />} />
              <Route path="courses/:courseId/edit" element={<CourseEditorPage />} />
              <Route path="courses/:courseId/preview" element={<CourseDetailPage />} />
              <Route path="courses/:courseId/curriculum" element={<CourseCurriculumPage />} />
              <Route path="courses/:courseId/students" element={<CourseStudentsPage />} />
              <Route path="courses/:courseId/progress" element={<CourseProgressPage />} />
              <Route path="courses/:courseId/hub" element={<CourseTeachingHubPage />} />
              <Route path="courses/:courseId/quizzes" element={<CourseQuizzesPage />} />
              <Route path="courses/:courseId/quizzes/new" element={<QuizEditorPage />} />
              <Route path="quizzes/new" element={<QuizEditorPage />} />
              <Route path="quizzes/:quizId/edit" element={<QuizEditorPage />} />
              <Route path="quizzes/:quizId/questions" element={<QuizQuestionsPage />} />
              <Route path="quizzes/:quizId/results" element={<QuizResultsPage />} />
              <Route path="progress" element={<InstructorGradebookPage />} />
              <Route path="assessments" element={<InstructorAssessmentsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="search" element={<SearchResultsPage />} />
            </Route>
          </Route>

          {/* Platform Administrator Protected Portal */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="programmes" element={<ProgrammeManagementPage />} />
              <Route path="programmes/:programmeId" element={<ProgrammeDetailPage />} />
              <Route path="enrollments" element={<AdminEnrollmentsPage />} />
              <Route path="courses" element={<CourseOversightPage />} />
              <Route path="courses/:courseId" element={<CourseDetailPage />} />
              <Route path="users" element={<UserDirectoryPage />} />
              <Route path="users/:userId" element={<UserDetailPage />} />
              <Route path="organization" element={<OrganizationAdminPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="reports/enrollments" element={<AdminReportsPage />} />
              <Route path="reports/completions" element={<AdminReportsPage />} />
              <Route path="reports/assessments" element={<AdminReportsPage />} />
              <Route path="system" element={<SystemHealthPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="search" element={<SearchResultsPage />} />
            </Route>
          </Route>

          {/* Global Fallback Route (404 Not Found) */}
          <Route element={<PublicLayout />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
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
