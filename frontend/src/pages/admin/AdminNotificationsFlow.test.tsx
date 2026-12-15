import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { NotificationsPage } from '../student/NotificationsPage';
import { AdminDashboardPage } from './AdminDashboardPage';

let mockUserRole: 'ADMIN' | 'INSTRUCTOR' | 'STUDENT' = 'ADMIN';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'admin-1',
      name: 'Platform Admin',
      email: 'admin@tgl.local',
      role: mockUserRole,
    },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

const sampleCourseId = 'c0000000-0000-4000-8000-000000000099';
const sampleNotifId = 'n0000000-0000-4000-8000-000000000001';

describe('Phase 6 Admin Notifications & Dashboard Submission Queue UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUserRole = 'ADMIN';
  });

  it('displays submission notification details in Admin Notification Centre, marks as read on open, and navigates to the course review page', async () => {
    let readMarked = false;

    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.endsWith(`/api/v1/notifications/${sampleNotifId}/read`) && method === 'PATCH') {
        readMarked = true;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              notification: {
                id: sampleNotifId,
                type: 'COURSE',
                courseId: sampleCourseId,
                title: 'Course Submitted for Approval: AZ-104 Administrator Prep',
                content:
                  'Trainer: Dr. Marcus Vance | Course: "AZ-104 Administrator Prep" | Programme: Cloud & AI Platforms — Role-based | Certification: AZ-104 | Status: PENDING_APPROVAL',
                actionUrl: `/admin/courses/${sampleCourseId}`,
                isRead: true,
                createdAt: '2026-12-15T04:00:00.000Z',
              },
            },
          }),
        } as Response);
      }

      if (url.includes('/api/v1/notifications') && method === 'GET') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              unreadCount: readMarked ? 0 : 1,
              notifications: [
                {
                  id: sampleNotifId,
                  recipientId: 'admin-1',
                  senderId: 'trainer-1',
                  courseId: sampleCourseId,
                  type: 'COURSE',
                  title: 'Course Submitted for Approval: AZ-104 Administrator Prep',
                  content:
                    'Trainer: Dr. Marcus Vance | Course: "AZ-104 Administrator Prep" | Programme: Cloud & AI Platforms — Role-based | Certification: AZ-104 | Status: PENDING_APPROVAL',
                  actionUrl: `/admin/courses/${sampleCourseId}`,
                  isRead: readMarked,
                  createdAt: '2026-12-15T04:00:00.000Z',
                  meta: {
                    courseId: sampleCourseId,
                    courseTitle: 'AZ-104 Administrator Prep',
                    trainerName: 'Dr. Marcus Vance',
                    programmeTitle: 'Cloud & AI Platforms — Role-based',
                    certificationAlignment: 'AZ-104 — Microsoft Azure Administrator',
                    courseStatus: 'PENDING_APPROVAL',
                    submittedAt: '2026-12-15T04:00:00.000Z',
                    reviewUrl: `/admin/courses/${sampleCourseId}`,
                    oversightQueueUrl: `/admin/courses?reviewCourseId=${sampleCourseId}`,
                  },
                },
              ],
            },
          }),
        } as Response);
      }

      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response);
    });

    render(
      <MemoryRouter initialEntries={['/admin/notifications']}>
        <Routes>
          <Route path="/admin/notifications" element={<NotificationsPage />} />
          <Route path="/admin/courses/:courseId" element={<div>Admin Review Course Target Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Admin Notification Centre')).toBeInTheDocument();
      expect(screen.getByText('Course Submitted for Approval: AZ-104 Administrator Prep')).toBeInTheDocument();
      expect(screen.getAllByText(/Trainer: Dr\. Marcus Vance/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/AZ-104 — Microsoft Azure Administrator/)).toBeInTheDocument();
    });

    // Open notification -> marks read automatically and opens detail modal
    fireEvent.click(screen.getByRole('button', { name: 'Open Notification' }));

    await waitFor(() => {
      expect(readMarked).toBe(true);
      expect(screen.getByRole('button', { name: /Go to Course Review Page/i })).toBeInTheDocument();
    });

    // Navigate directly from notification detail modal to Admin review page
    fireEvent.click(screen.getByRole('button', { name: /Go to Course Review Page/i }));

    await waitFor(() => {
      expect(screen.getByText('Admin Review Course Target Page')).toBeInTheDocument();
    });
  });

  it('displays pending course submissions and unread notifications on AdminDashboardPage with working navigation', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/v1/admin/dashboard')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              users: { totalUsers: 12, studentsCount: 8, instructorsCount: 2, adminsCount: 2 },
              programmes: { totalProgrammes: 5, activeProgrammes: 5 },
              courses: { totalCourses: 10, publishedCourses: 7, draftCourses: 3, archivedCourses: 0, pendingApprovalCoursesCount: 1 },
              enrollments: { totalEnrollments: 20, activeEnrollments: 15, completedEnrollments: 5, droppedEnrollments: 0, globalCompletionRate: 25 },
              assessments: { totalQuizzes: 5, totalAttempts: 12, evaluatedCount: 12, averageAssessmentScore: 82, passRate: 90 },
              pendingApprovalCourses: [
                {
                  id: sampleCourseId,
                  title: 'AZ-104 Administrator Prep',
                  examCode: 'AZ-104',
                  approvalStatus: 'PENDING_REVIEW',
                  publicationStatus: 'DRAFT',
                  submittedForApprovalAt: '2026-12-15T04:00:00.000Z',
                  updatedAt: '2026-12-15T04:00:00.000Z',
                  instructor: { id: 'trainer-1', name: 'Dr. Marcus Vance', email: 'marcus@tgl.local' },
                  programme: { id: 'prog-1', title: 'Cloud & AI Platforms — Role-based' },
                },
              ],
              unreadNotificationsCount: 1,
              recentNotifications: [
                {
                  id: sampleNotifId,
                  type: 'COURSE',
                  courseId: sampleCourseId,
                  title: 'Course Submitted for Approval: AZ-104 Administrator Prep',
                  content: 'Trainer: Dr. Marcus Vance submitted AZ-104 Administrator Prep.',
                  actionUrl: `/admin/courses/${sampleCourseId}`,
                  isRead: false,
                  createdAt: '2026-12-15T04:00:00.000Z',
                },
              ],
              recentActivity: { enrollments: [], completions: [], assessments: [] },
            },
          }),
        } as Response);
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response);
    });

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <Routes>
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/courses/:courseId" element={<div>Admin Review Course Target Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Pending Course Approval Queue')).toBeInTheDocument();
      expect(screen.getByText('AZ-104 Administrator Prep')).toBeInTheDocument();
      expect(screen.getByText('Admin Notification Feed')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Review$/i }));

    await waitFor(() => {
      expect(screen.getByText('Admin Review Course Target Page')).toBeInTheDocument();
    });
  });
});
