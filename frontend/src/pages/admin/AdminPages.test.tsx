import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from '../../App';

const mockAdminUser = {
  id: 'admin-user-1',
  name: 'Eleanor Vance',
  email: 'admin.eleanor@tgl.local',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};

const mockStudentUser = {
  id: 'student-user-1',
  name: 'Liam Student',
  email: 'liam@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
};

const mockUsersList = [
  {
    id: 'admin-user-1',
    name: 'Eleanor Vance',
    email: 'admin.eleanor@tgl.local',
    role: 'ADMIN',
    accountStatus: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    _count: { enrollments: 0, authoredCourses: 0 },
  },
  {
    id: 'user-inst-1',
    name: 'Prof. Xavier Stone',
    email: 'xavier@tgl.local',
    role: 'INSTRUCTOR',
    accountStatus: 'ACTIVE',
    createdAt: '2026-01-05T00:00:00.000Z',
    _count: { enrollments: 0, authoredCourses: 3 },
  },
  {
    id: 'user-stud-1',
    name: 'Lucas Gray',
    email: 'lucas@tgl.local',
    role: 'STUDENT',
    accountStatus: 'ACTIVE',
    createdAt: '2026-02-01T00:00:00.000Z',
    _count: { enrollments: 2, authoredCourses: 0 },
  },
];

const mockProgrammes = [
  {
    id: 'prog-1',
    title: 'Executive Skills Development',
    description: 'Advanced corporate leadership and operational problem solving.',
    programmeType: 'ESDP',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    _count: { courses: 2 },
  },
  {
    id: 'prog-2',
    title: 'Digital Engineering Bootcamp',
    description: 'Full stack systems architecture and software automation.',
    programmeType: 'TECHNICAL',
    status: 'ACTIVE',
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    _count: { courses: 1 },
  },
];

const mockCourses = [
  {
    id: 'course-101',
    title: 'Strategic Leadership & Management',
    description: 'Industry leadership frameworks and ethics.',
    programmeId: 'prog-1',
    instructorId: 'user-inst-1',
    publicationStatus: 'PUBLISHED',
    programme: mockProgrammes[0],
    instructor: mockUsersList[1],
    createdAt: '2026-01-10T00:00:00.000Z',
    updatedAt: '2026-01-10T00:00:00.000Z',
    _count: { enrollments: 24, modules: 4 },
  },
  {
    id: 'course-102',
    title: 'Cloud Infrastructure Engineering',
    description: 'Modern distributed architectures and cloud security.',
    programmeId: 'prog-2',
    instructorId: 'user-inst-1',
    publicationStatus: 'DRAFT',
    programme: mockProgrammes[1],
    instructor: mockUsersList[1],
    createdAt: '2026-01-15T00:00:00.000Z',
    updatedAt: '2026-01-15T00:00:00.000Z',
    _count: { enrollments: 0, modules: 2 },
  },
];

const mockAuditLogs = [
  {
    id: 'log-1',
    actorId: 'admin-user-1',
    action: 'USER_ROLE_UPDATED',
    entityType: 'User',
    entityId: 'user-stud-1',
    metadata: JSON.stringify({ previousRole: 'STUDENT', newRole: 'INSTRUCTOR' }),
    createdAt: '2026-02-10T12:00:00.000Z',
    actor: {
      id: 'admin-user-1',
      name: 'Eleanor Vance',
      email: 'admin.eleanor@tgl.local',
      role: 'ADMIN',
    },
  },
  {
    id: 'log-2',
    actorId: 'admin-user-1',
    action: 'USER_CREATED_BY_ADMIN',
    entityType: 'User',
    entityId: 'user-inst-1',
    metadata: JSON.stringify({ role: 'INSTRUCTOR' }),
    createdAt: '2026-01-05T09:00:00.000Z',
    actor: {
      id: 'admin-user-1',
      name: 'Eleanor Vance',
      email: 'admin.eleanor@tgl.local',
      role: 'ADMIN',
    },
  },
];

const mockSystemStatus = {
  server: {
    status: 'online',
    environment: 'production',
    service: 'tgl-lms-backend',
    version: '1.0.0',
    uptimeSeconds: 86400,
    nodeVersion: 'v20.10.0',
    platform: 'win32',
    memory: {
      rssMb: 112.5,
      heapUsedMb: 64.2,
      heapTotalMb: 98.4,
    },
  },
  database: {
    status: 'healthy',
    latencyMs: 3,
  },
  aiService: {
    status: 'operational',
    model: 'gpt-4o-mini',
    isApiKeyConfigured: true,
  },
  security: {
    sessionStrategy: 'HttpOnly Cookie & Bearer JWT',
    tokenLifetimeHours: 24,
    corsEnforced: true,
    rateLimitingActive: true,
  },
};

const mockEnrollmentReport = {
  summary: {
    totalCount: 35,
    statusBreakdown: {
      ACTIVE: 28,
      COMPLETED: 5,
      DROPPED: 2,
    },
  },
  pagination: { page: 1, limit: 15, total: 35, totalPages: 3 },
  items: [
    {
      id: 'enr-1',
      enrolledAt: '2026-02-01T10:00:00.000Z',
      status: 'ACTIVE',
      completedAt: null,
      student: { id: 'user-stud-1', name: 'Lucas Gray', email: 'lucas@tgl.local' },
      course: { id: 'course-101', title: 'Strategic Leadership & Management', programmeTitle: 'Executive Skills Development' },
    },
  ],
};

const mockCompletionReport = {
  summary: {
    totalCompletions: 12,
    totalEnrollments: 35,
    globalCompletionRate: 34,
    averageDaysToComplete: 14,
  },
  pagination: { page: 1, limit: 15, total: 12, totalPages: 1 },
  items: [
    {
      id: 'comp-1',
      enrollmentId: 'comp-1',
      enrolledAt: '2026-01-01T10:00:00.000Z',
      completedAt: '2026-01-15T15:00:00.000Z',
      daysToComplete: 14,
      durationDays: 14,
      student: { id: 'user-stud-1', name: 'Lucas Gray', email: 'lucas@tgl.local' },
      course: { id: 'course-101', title: 'Strategic Leadership & Management', programmeTitle: 'Executive Skills Development' },
    },
  ],
};

const mockAssessmentReport = {
  summary: {
    totalAttempts: 45,
    evaluatedCount: 42,
    averageScore: 82.5,
    passedCount: 38,
    passRate: 90,
  },
  pagination: { page: 1, limit: 15, total: 45, totalPages: 3 },
  items: [
    {
      id: 'att-1',
      attemptId: 'att-1',
      attemptNumber: 1,
      score: 18,
      maxScore: 20,
      percentage: 90,
      status: 'EVALUATED',
      isPassed: true,
      startedAt: '2026-02-05T10:00:00.000Z',
      submittedAt: '2026-02-05T10:25:00.000Z',
      student: { id: 'user-stud-1', name: 'Lucas Gray', email: 'lucas@tgl.local' },
      quizTitle: 'Leadership Core Assessment',
      courseTitle: 'Strategic Leadership & Management',
    },
  ],
};

describe('Administrator Workspace & Governance Portal Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, options?: any) => {
        const method = options?.method || 'GET';

        // 1. Session endpoint
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { user: mockAdminUser } }),
          });
        }

        // 2. Admin Dashboard Overview
        if (url.includes('/api/v1/admin/dashboard')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                users: { totalUsers: 3, studentsCount: 1, instructorsCount: 1, adminsCount: 1 },
                programmes: { totalProgrammes: 2, activeProgrammes: 2 },
                courses: { totalCourses: 2, publishedCourses: 1, draftCourses: 1, archivedCourses: 0 },
                enrollments: { totalEnrollments: 35, activeEnrollments: 28, completedEnrollments: 5 },
                system: { databaseLatencyMs: 3, uptimeSeconds: 86400, memoryUsageMb: 112.5 },
                recentActivity: { enrollments: [], completions: [], assessments: [] },
              },
            }),
          });
        }

        // 3b. Organization, Departments & Cohorts
        if (url.includes('/api/v1/admin/organization')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                organization: {
                  id: 'org-1',
                  name: 'Thakral Global Learning Institute',
                  slug: 'tgl-institute',
                  code: 'TGL',
                  timezone: 'Asia/Kolkata',
                  isDefault: true,
                },
                departments: [
                  {
                    id: 'dept-1',
                    organizationId: 'org-1',
                    name: 'Employability & Workplace Skills',
                    code: 'DEPT-EMP',
                    isActive: true,
                    _count: { users: 5, programmes: 1, cohorts: 1 },
                  },
                ],
                cohorts: [
                  {
                    id: 'coh-1',
                    name: 'ESDP Batch 2026-A',
                    code: 'ESDP-26-A',
                    cohortType: 'BATCH',
                    status: 'ACTIVE',
                    _count: { members: 3 },
                  },
                ],
                trainersSummary: { approved: 2, pending: 1, rejected: 0 },
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/departments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                departments: [
                  {
                    id: 'dept-1',
                    organizationId: 'org-1',
                    name: 'Employability & Workplace Skills',
                    code: 'DEPT-EMP',
                    isActive: true,
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/cohorts')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                cohorts: [
                  {
                    id: 'coh-1',
                    name: 'ESDP Batch 2026-A',
                    code: 'ESDP-26-A',
                    cohortType: 'BATCH',
                    status: 'ACTIVE',
                    _count: { members: 3 },
                  },
                ],
              },
            }),
          });
        }

        // 3. User Directory & User Detail
        if (url.includes('/reset-password') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                userId: 'user-stud-1',
                email: 'lucas@tgl.local',
                temporaryPassword: 'Temp#Reset2026!',
                wasGenerated: true,
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/users/user-stud-1')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                user: {
                  ...mockUsersList[2],
                  enrollments: [
                    {
                      id: 'enr-1',
                      enrolledAt: '2026-02-01T10:00:00.000Z',
                      status: 'ACTIVE',
                      course: { id: 'course-101', title: 'Strategic Leadership & Management' },
                    },
                  ],
                  auditLogs: mockAuditLogs.slice(0, 1),
                },
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/users') && method === 'GET') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                items: mockUsersList,
                users: mockUsersList,
                summary: { total: 3, active: 3, suspended: 0, inactive: 0 },
                pagination: { page: 1, limit: 15, total: 3, totalPages: 1 },
              },
            }),
          });
        }

        // User status update
        if (url.includes('/status') && method === 'PATCH') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { user: { ...mockUsersList[2], accountStatus: 'SUSPENDED' } },
              message: 'Status updated successfully.',
            }),
          });
        }

        // User role update
        if (url.includes('/role') && method === 'PATCH') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { user: { ...mockUsersList[2], role: 'INSTRUCTOR' } },
              message: 'Role updated successfully.',
            }),
          });
        }

        // 4. Programmes
        if (url.includes('/api/v1/programmes')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              programmes: mockProgrammes,
              data: { programmes: mockProgrammes },
            }),
          });
        }

        if (url.includes('/api/v1/courses/categories')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { categories: [{ name: 'Leadership', courseCount: 1 }] },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/versions')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { courseId: 'course-101', currentVersion: 1, versions: [] },
            }),
          });
        }

        // 5. Courses (single course detail check before list)
        if (url.includes('/api/v1/courses/course-101')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: mockCourses[0],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              courses: mockCourses,
              data: { courses: mockCourses },
            }),
          });
        }

        // 6. Reports
        if (url.includes('/api/v1/admin/reports/enrollments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: mockEnrollmentReport }),
          });
        }
        if (url.includes('/api/v1/admin/reports/completions')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: mockCompletionReport }),
          });
        }
        if (url.includes('/api/v1/admin/reports/assessments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: mockAssessmentReport }),
          });
        }

        // 7. System status & telemetry
        if (url.includes('/api/v1/admin/system/status')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: mockSystemStatus }),
          });
        }

        // 8. Audit logs
        if (url.includes('/api/v1/admin/audit-logs')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                pagination: { page: 1, limit: 15, total: 2, totalPages: 1 },
                items: mockAuditLogs,
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/competencies/report')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  totalActiveCompetencies: 10,
                  evaluatedStudentsCount: 25,
                  totalDemonstratedAssertions: 42,
                  totalDevelopingAssertions: 18,
                  totalEvidenceRecords: 76,
                },
                competencyBreakdown: [
                  {
                    competencyId: 'comp-comm',
                    code: 'COMP-COMM',
                    name: 'Communication',
                    totalStudents: 25,
                    demonstratedCount: 18,
                    developingCount: 5,
                    notYetDemonstratedCount: 2,
                    attainmentRate: 72,
                    avgProficiency: 81.5,
                    evidenceCount: 28,
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/competencies')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                competencies: [
                  {
                    id: 'comp-comm',
                    code: 'COMP-COMM',
                    name: 'Communication',
                    description: 'Structured workplace communication.',
                    learningOutcomes: ['Write concise reports'],
                    observableBehaviors: ['Adapts tone'],
                    assessmentCriteria: '>=75%',
                    evidenceRequirements: 'Graded brief',
                    isActive: true,
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/certificates')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                certificates: [
                  {
                    id: 'cert-admin-1',
                    certificateNumber: 'TGL-2026-AA11BB22',
                    verificationCode: 'VRF-99887766AA',
                    targetType: 'COURSE',
                    status: 'ISSUED',
                    recipientName: 'Sam Learner',
                    courseTitle: 'Strategic Leadership & Management',
                    issuerName: 'Thakral Learning Institute',
                    completionPercentage: 100,
                    issuedAt: '2026-02-01T10:00:00Z',
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/analytics')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                filters: { startDate: null, endDate: null, courseId: null, programmeId: null },
                overview: {
                  totalUsers: 45,
                  totalStudents: 38,
                  activeStudents: 36,
                  totalInstructors: 5,
                  activeTrainers: 4,
                  instructorsTeachingPublishedCourses: 4,
                  adminsCount: 2,
                  totalProgrammes: 3,
                  activeProgrammes: 3,
                  totalCourses: 8,
                  publishedCourses: 6,
                  draftCourses: 2,
                  archivedCourses: 0,
                  totalEnrollments: 120,
                  activeEnrollments: 75,
                  completedEnrollments: 40,
                  droppedEnrollments: 5,
                  completionRate: 33,
                  evaluatedAttemptsCount: 95,
                  averageAssessmentScore: 82.4,
                  assessmentPassRate: 88,
                  certificatesIssuedCount: 32,
                  certificatesRevokedCount: 1,
                  engagementEventsTotal: 420,
                  lessonsCompletedInPeriod: 280,
                  discussionPostsInPeriod: 34,
                  attendanceCountInPeriod: 90,
                },
                enrollmentTrends: [{ bucket: '2026-11', enrollments: 24, completions: 14 }],
                assessmentScoreBands: [{ band: '85-100%', count: 48 }],
                engagementByType: [{ eventType: 'LESSON_COMPLETED', count: 280 }],
                competencyDistribution: [
                  {
                    competencyId: 'comp-comm',
                    code: 'COMP-COMM',
                    name: 'Communication',
                    demonstrated: 18,
                    developing: 5,
                    notYetDemonstrated: 2,
                    attainmentRate: 72,
                  },
                ],
                programmePerformance: [
                  {
                    programmeId: 'prog-1',
                    title: 'Employability Core Track',
                    programmeType: 'ESDP',
                    status: 'ACTIVE',
                    coursesCount: 4,
                    enrollmentsCount: 80,
                    completedCount: 32,
                    completionRate: 40,
                    certificatesIssued: 25,
                    averageAssessmentScore: 84,
                  },
                ],
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true }),
        });
      })
    );
  });

  it('renders administrator dashboard with verified platform metrics', async () => {
    render(<App initialEntries={['/admin/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByText(/Platform Administrator Portal/i)).toBeInTheDocument();
    });

    expect(screen.getAllByText(/Training Programmes/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/User & Role Access/i).length).toBeGreaterThan(0);
  });

  it('renders user directory with role badges and filters', async () => {
    render(<App initialEntries={['/admin/users']} />);

    await waitFor(() => {
      expect(screen.getByText(/Platform User Directory/i)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Prof. Xavier Stone')).toBeInTheDocument();
      expect(screen.getByText('Lucas Gray')).toBeInTheDocument();
    });
  });

  it('renders user detail view with account timeline and enrollment records', async () => {
    render(<App initialEntries={['/admin/users/user-stud-1']} />);

    await waitFor(() => {
      expect(screen.getByText(/Account identity oversight and security timeline/i)).toBeInTheDocument();
    });

    expect(screen.getAllByText('Lucas Gray').length).toBeGreaterThan(0);
    expect(screen.getByText('lucas@tgl.local')).toBeInTheDocument();
    expect(screen.getByText('Strategic Leadership & Management')).toBeInTheDocument();
  });

  it('renders programme management page with list of programmes', async () => {
    render(<App initialEntries={['/admin/programmes']} />);

    await waitFor(() => {
      expect(screen.getAllByText(/Training Programmes/i).length).toBeGreaterThan(0);
    });

    await waitFor(() => {
      expect(screen.getByText('Executive Skills Development')).toBeInTheDocument();
      expect(screen.getByText('Digital Engineering Bootcamp')).toBeInTheDocument();
    });
  });

  it('renders course oversight page with publication controls', async () => {
    render(<App initialEntries={['/admin/courses']} />);

    await waitFor(() => {
      expect(screen.getByText(/Curriculum & Course Oversight/i)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Strategic Leadership & Management')).toBeInTheDocument();
      expect(screen.getByText('Cloud Infrastructure Engineering')).toBeInTheDocument();
    });
  });

  it('renders institutional reports page and switches between report tabs', async () => {
    render(<App initialEntries={['/admin/reports']} />);

    await waitFor(() => {
      expect(screen.getByText(/Institutional Analytics & Reports/i)).toBeInTheDocument();
    });

    // Default tab is Enrollment Trends
    expect(screen.getByText(/Enrollment Trends/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Lucas Gray')).toBeInTheDocument();
    });

    // Switch to Course Completions tab
    const completionsTab = screen.getByText(/Course Completions/i);
    fireEvent.click(completionsTab);

    await waitFor(() => {
      expect(screen.getByText(/Total Graduations/i)).toBeInTheDocument();
    });

    // Switch to Assessment Outcomes tab
    const assessmentsTab = screen.getByText(/Assessment Outcomes/i);
    fireEvent.click(assessmentsTab);

    await waitFor(() => {
      expect(screen.getByText(/Total Submissions/i)).toBeInTheDocument();
      expect(screen.getByText('Leadership Core Assessment')).toBeInTheDocument();
    });
  });

  it('renders system health telemetry with security audit logs and masked secrets', async () => {
    render(<App initialEntries={['/admin/system']} />);

    await waitFor(() => {
      expect(screen.getByText(/System Health & Security Audit/i)).toBeInTheDocument();
    });

    // Server and DB telemetry
    await waitFor(() => {
      expect(screen.getByText(/Application Server/i)).toBeInTheDocument();
      expect(screen.getByText(/Database Cluster/i)).toBeInTheDocument();
      expect(screen.getByText('gpt-4o-mini')).toBeInTheDocument();
      expect(screen.getByText(/Secured \(Hidden\)/i)).toBeInTheDocument();
    });

    // Security audit logs table
    await waitFor(() => {
      expect(screen.getByText(/Security & Administrative Audit Trail/i)).toBeInTheDocument();
      expect(screen.getAllByText('USER_ROLE_UPDATED').length).toBeGreaterThan(0);
      expect(screen.getAllByText('USER_CREATED_BY_ADMIN').length).toBeGreaterThan(0);
    });
  });

  it('denies access to non-admin users attempting to view administrator portal', async () => {
    // Override auth/me to return a regular student
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { user: mockStudentUser } }),
          });
        }
        if (url.includes('/api/v1/certificates')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                certificates: [
                  {
                    id: 'cert-admin-1',
                    certificateNumber: 'TGL-2026-AA11BB22',
                    verificationCode: 'VRF-99887766AA',
                    targetType: 'COURSE',
                    status: 'ISSUED',
                    recipientName: 'Sam Learner',
                    courseTitle: 'Strategic Leadership & Management',
                    issuerName: 'Thakral Learning Institute',
                    completionPercentage: 100,
                    issuedAt: '2026-02-01T10:00:00Z',
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/admin/analytics')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                filters: { startDate: null, endDate: null, courseId: null, programmeId: null },
                overview: {
                  totalUsers: 45,
                  totalStudents: 38,
                  activeStudents: 36,
                  totalInstructors: 5,
                  activeTrainers: 4,
                  instructorsTeachingPublishedCourses: 4,
                  adminsCount: 2,
                  totalProgrammes: 3,
                  activeProgrammes: 3,
                  totalCourses: 8,
                  publishedCourses: 6,
                  draftCourses: 2,
                  archivedCourses: 0,
                  totalEnrollments: 120,
                  activeEnrollments: 75,
                  completedEnrollments: 40,
                  droppedEnrollments: 5,
                  completionRate: 33,
                  evaluatedAttemptsCount: 95,
                  averageAssessmentScore: 82.4,
                  assessmentPassRate: 88,
                  certificatesIssuedCount: 32,
                  certificatesRevokedCount: 1,
                  engagementEventsTotal: 420,
                  lessonsCompletedInPeriod: 280,
                  discussionPostsInPeriod: 34,
                  attendanceCountInPeriod: 90,
                },
                enrollmentTrends: [{ bucket: '2026-11', enrollments: 24, completions: 14 }],
                assessmentScoreBands: [{ band: '85-100%', count: 48 }],
                engagementByType: [{ eventType: 'LESSON_COMPLETED', count: 280 }],
                competencyDistribution: [
                  {
                    competencyId: 'comp-comm',
                    code: 'COMP-COMM',
                    name: 'Communication',
                    demonstrated: 18,
                    developing: 5,
                    notYetDemonstrated: 2,
                    attainmentRate: 72,
                  },
                ],
                programmePerformance: [
                  {
                    programmeId: 'prog-1',
                    title: 'Employability Core Track',
                    programmeType: 'ESDP',
                    status: 'ACTIVE',
                    coursesCount: 4,
                    enrollmentsCount: 80,
                    completedCount: 32,
                    completionRate: 40,
                    certificatesIssued: 25,
                    averageAssessmentScore: 84,
                  },
                ],
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true }),
        });
      })
    );

    render(<App initialEntries={['/admin/dashboard']} />);

    await waitFor(() => {
      // ProtectedRoute redirects unauthorized users to /unauthorized
      expect(screen.getByText(/Insufficient Permissions/i)).toBeInTheDocument();
    });
  });

  it('renders organization profile, departments, and cohorts management page cleanly', async () => {
    render(<App initialEntries={['/admin/organization']} />);

    await waitFor(() => {
      expect(screen.getByText(/Organization, Departments & Cohorts/i)).toBeInTheDocument();
      expect(screen.getByText('ESDP Batch 2026-A')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Departments/i }));
    await waitFor(() => {
      expect(screen.getByText('Employability & Workplace Skills')).toBeInTheDocument();
    });
  });

  it('supports bulk user selection bar and trainer approval modal in User Directory', async () => {
    render(<App initialEntries={['/admin/users']} />);

    await waitFor(() => {
      expect(screen.getByText('Lucas Gray')).toBeInTheDocument();
    });

    const checkbox = screen.getByLabelText('Select Lucas Gray');
    fireEvent.click(checkbox);

    await waitFor(() => {
      expect(screen.getByText(/1 user\(s\) selected for bulk action/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Apply Bulk Action/i })).toBeInTheDocument();
    });
  });

  it('supports course approval review modal and structured learning paths tab in Course Oversight', async () => {
    render(<App initialEntries={['/admin/courses']} />);

    await waitFor(() => {
      expect(screen.getByText('Strategic Leadership & Management')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /New Learning Path/i })).toBeInTheDocument();
    });

    const reviewButtons = screen.getAllByRole('button', { name: /^Review$/i });
    expect(reviewButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(reviewButtons[0]!);

    await waitFor(() => {
      expect(screen.getByLabelText(/Review Decision/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Submit Review Decision/i })).toBeInTheDocument();
    });
  });

  it('renders Admin Employability Competencies report tab and framework management modal', async () => {
    render(<App initialEntries={['/admin/reports']} />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Employability Competencies/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Employability Competencies/i }));

    await waitFor(() => {
      expect(screen.getByText(/Organization Competency Attainment & Framework/i)).toBeInTheDocument();
      expect(screen.getByText(/Communication/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Manage Competency Framework/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Manage Competency Framework/i }));

    await waitFor(() => {
      expect(screen.getByText(/Employability Competency Framework Manager/i)).toBeInTheDocument();
      expect(screen.getByText(/Add New Organization Competency/i)).toBeInTheDocument();
    });
  });

  it('renders Admin Certificates & Credentials report tab with issued records and revoke control', async () => {
    render(<App initialEntries={['/admin/reports']} />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Certificates & Credentials/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Certificates & Credentials/i }));

    await waitFor(() => {
      expect(screen.getByText(/TGL-2026-AA11BB22/i)).toBeInTheDocument();
      expect(screen.getByText(/Sam Learner/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Revoke/i })).toBeInTheDocument();
    });
  });

  it('renders Admin Platform Analytics tab with live trends, competency distribution, and programme performance', async () => {
    render(<App initialEntries={['/admin/reports']} />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Platform Analytics/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Platform Analytics/i }));

    await waitFor(() => {
      expect(screen.getByText(/Total Students/i)).toBeInTheDocument();
      expect(screen.getByText(/Active Trainers/i)).toBeInTheDocument();
      expect(screen.getByText(/Enrollment & Completion Trends/i)).toBeInTheDocument();
      expect(screen.getByText(/Assessment Score Distribution/i)).toBeInTheDocument();
      expect(screen.getByText(/Employability Core Track/i)).toBeInTheDocument();
    });
  });

  it('navigates from Admin Course Oversight Details button to /admin/courses/:courseId', async () => {
    render(<App initialEntries={['/admin/courses']} />);

    const detailsButtons = await screen.findAllByRole('button', { name: /Details/i });
    fireEvent.click(detailsButtons[0]!);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Back to Course Oversight/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Strategic Leadership & Management/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Manage Curriculum/i })).toBeInTheDocument();
    });
  });

  it('opens Admin Password Reset modal from UserDirectoryPage and issues temporary password', async () => {
    render(<App initialEntries={['/admin/users']} />);

    const resetBtns = await screen.findAllByRole('button', { name: /Reset PW/i });
    fireEvent.click(resetBtns[0]!);

    const submitResetBtn = await screen.findByRole('button', { name: /^Reset Password$/i });
    fireEvent.click(submitResetBtn);

    await waitFor(() => {
      expect(screen.getByText(/Temporary Password Issued/i)).toBeInTheDocument();
      expect(screen.getByText(/Temp#Reset2026!/i)).toBeInTheDocument();
    });
  });

  it('syncs /admin/reports/completions deep link and supports Manage Categories on CourseOversightPage', async () => {
    render(<App initialEntries={['/admin/reports/completions']} />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Course Completions/i })).toHaveAttribute('aria-selected', 'true');
    });

    render(<App initialEntries={['/admin/courses']} />);
    const catBtn = await screen.findByRole('button', { name: /Categories \(1\)/i });
    fireEvent.click(catBtn);

    await waitFor(() => {
      expect(screen.getByText(/Manage Course Categories/i)).toBeInTheDocument();
      expect(screen.getByText(/^Leadership$/i)).toBeInTheDocument();
    });
  });
});
