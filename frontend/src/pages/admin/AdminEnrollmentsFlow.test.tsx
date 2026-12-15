import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProgrammeDetailPage } from '../student/ProgrammeDetailPage';
import { StudentDashboardPage } from '../student/StudentDashboardPage';
import { AdminEnrollmentsPage } from './AdminEnrollmentsPage';

let mockUserRole: 'ADMIN' | 'INSTRUCTOR' | 'STUDENT' = 'STUDENT';
let mockUserId = 'student-new-1';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: mockUserId,
      name: mockUserRole === 'ADMIN' ? 'Platform Admin' : 'Jamie Learner',
      email: mockUserRole === 'ADMIN' ? 'admin@tgl.local' : 'jamie@tgl.local',
      role: mockUserRole,
    },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
    register: vi.fn(),
  }),
}));

const progId = '44444444-4444-4444-8444-444444449001';
const reqId = '99999999-9999-4999-8999-999999990001';

describe('Programme Enrollment Workflow UI Flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUserRole = 'STUDENT';
    mockUserId = 'student-new-1';
  });

  it('ProgrammeDetailPage renders Not Enrolled, submits Request Enrollment, and updates to Pending Approval', async () => {
    let currentStatus: 'NOT_ENROLLED' | 'PENDING' | 'APPROVED' = 'NOT_ENROLLED';

    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes(`/api/v1/programmes/${progId}/enroll-request`) && method === 'POST') {
        currentStatus = 'PENDING';
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            message: 'Enrollment request submitted and awaiting administrator approval.',
            data: {
              enrollmentRequest: {
                id: reqId,
                status: 'PENDING',
                statusLabel: 'Pending Approval',
                requestedAt: '2026-12-15T10:00:00.000Z',
              },
            },
          }),
        } as Response);
      }

      if (url.includes(`/api/v1/programmes/${progId}`) && method === 'GET') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              programme: {
                id: progId,
                code: 'MS-AZ-FUND',
                title: 'Azure Cloud Fundamentals Pathway',
                description: 'Master core Azure cloud services.',
                programmeType: 'TECHNICAL',
                certificationCategory: 'Cloud & AI Platforms',
                certificationLevel: 'Fundamentals',
                status: 'ACTIVE',
                certifications: [],
                courses: [
                  {
                    id: 'course-1',
                    title: 'AZ-900 Foundations',
                    description: 'Cloud concepts and core Azure services.',
                    publicationStatus: 'PUBLISHED',
                    _count: { modules: 6 },
                  },
                ],
                isLockedByProgramme: currentStatus !== 'APPROVED',
                myEnrollment: {
                  id: currentStatus === 'PENDING' ? reqId : null,
                  status: currentStatus,
                  statusLabel: currentStatus === 'PENDING' ? 'Pending Approval' : 'Not Enrolled',
                  requestedAt: currentStatus === 'PENDING' ? '2026-12-15T10:00:00.000Z' : null,
                },
                createdAt: '2026-12-01T00:00:00.000Z',
                updatedAt: '2026-12-01T00:00:00.000Z',
              },
            },
          }),
        } as Response);
      }

      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response);
    });

    render(
      <MemoryRouter initialEntries={[`/student/programmes/${progId}`]}>
        <Routes>
          <Route path="/student/programmes/:programmeId" element={<ProgrammeDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Not Enrolled')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Request Enrollment/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Approval Required/i })).toBeDisabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Request Enrollment/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Pending Approval').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/awaiting Administrator review/i)).toBeInTheDocument();
    });
  });

  it('StudentDashboardPage guides unapproved learners to Select a Programme and displays real DB status', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/v1/student/dashboard')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              summary: {
                enrolledCoursesCount: 0,
                completedCoursesCount: 0,
                overallCompletionRate: 0,
                quizzesAttemptedCount: 0,
                averageQuizScorePercentage: 0,
              },
              courses: [],
              programmeEnrollments: [
                {
                  id: reqId,
                  programmeId: progId,
                  status: 'REJECTED',
                  statusLabel: 'Rejected',
                  requestedAt: '2026-12-15T09:00:00.000Z',
                  rejectionReason: 'Missing foundational prerequisites.',
                  programme: { id: progId, title: 'Azure Cloud Fundamentals Pathway' },
                },
              ],
              programmeEnrollmentSummary: {
                total: 1,
                approvedCount: 0,
                pendingCount: 0,
                rejectedCount: 1,
                hasApprovedProgramme: false,
              },
            },
          }),
        } as Response);
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response);
    });

    render(
      <MemoryRouter initialEntries={['/student/dashboard']}>
        <Routes>
          <Route path="/student/dashboard" element={<StudentDashboardPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('My Programme Enrollments & Approval Status')).toBeInTheDocument();
      expect(screen.getByText('Azure Cloud Fundamentals Pathway')).toBeInTheDocument();
      expect(screen.getByText('Rejected')).toBeInTheDocument();
      expect(screen.getByText(/Missing foundational prerequisites/i)).toBeInTheDocument();
    });
  });

  it('AdminEnrollmentsPage displays pending requests and approves a request via API', async () => {
    mockUserRole = 'ADMIN';
    mockUserId = 'admin-1';
    let requestStatus: 'PENDING' | 'APPROVED' = 'PENDING';

    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes(`/api/v1/admin/programme-enrollments/${reqId}/approve`) && method === 'POST') {
        requestStatus = 'APPROVED';
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            message: 'Programme enrollment approved for Jamie Learner.',
            data: { request: { id: reqId, status: 'APPROVED' } },
          }),
        } as Response);
      }

      if (url.includes('/api/v1/admin/programme-enrollments') && method === 'GET') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              requests: [
                {
                  id: reqId,
                  studentId: 'student-new-1',
                  programmeId: progId,
                  status: requestStatus,
                  statusLabel: requestStatus === 'APPROVED' ? 'Approved' : 'Pending Approval',
                  requestedAt: '2026-12-15T10:00:00.000Z',
                  student: { id: 'student-new-1', name: 'Jamie Learner', email: 'jamie@tgl.local' },
                  programme: { id: progId, code: 'MS-AZ-FUND', title: 'Azure Cloud Fundamentals Pathway' },
                  history: [],
                },
              ],
              summary: {
                total: 1,
                pending: requestStatus === 'PENDING' ? 1 : 0,
                approved: requestStatus === 'APPROVED' ? 1 : 0,
                rejected: 0,
              },
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          }),
        } as Response);
      }

      if (url.includes('/api/v1/programmes')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { programmes: [{ id: progId, code: 'MS-AZ-FUND', title: 'Azure Cloud Fundamentals Pathway' }] },
          }),
        } as Response);
      }

      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response);
    });

    render(
      <MemoryRouter initialEntries={['/admin/enrollments']}>
        <Routes>
          <Route path="/admin/enrollments" element={<AdminEnrollmentsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Jamie Learner')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Approve$/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Approved Jamie Learner for/i)).toBeInTheDocument();
    });
  });
});
