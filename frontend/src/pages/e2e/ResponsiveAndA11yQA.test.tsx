import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { App } from '../../App';

const studentUser = {
  id: 'stud-qa-1',
  name: 'QA Student',
  email: 'student.qa@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
  bio: 'Preparing for graduation',
  timezone: 'Asia/Kolkata',
  dailyGoalMinutes: 30,
};

const adminUser = {
  id: 'admin-qa-1',
  name: 'QA Admin',
  email: 'admin.qa@tgl.local',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};

describe('Phase 17 Responsive Layout & Accessibility QA Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('verifies public portal landmark structure, skip link, mobile menu drawer toggle, and form accessibility', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    window.dispatchEvent(new Event('resize'));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { items: [], user: null } }),
      })
    );

    render(<App initialEntries={['/login']} />);

    // Skip link and main landmark exist for keyboard users
    const skipLink = screen.getByRole('link', { name: /Skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');

    const mainNav = screen.getByRole('navigation', { name: /Main Navigation/i });
    expect(mainNav).toBeInTheDocument();

    // Mobile responsive navigation drawer toggle works cleanly with aria-expanded
    const mobileToggle = screen.getByRole('button', { name: /Toggle navigation menu/i });
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(mobileToggle);
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'true');

    // Login form inputs are properly label-associated and accessible
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Student Portal/i })).toBeInTheDocument();
  });

  it('verifies student portal responsive sidebar drawer, main landmark, Escape close, and notification bell ARIA labels', async () => {
    localStorage.setItem('tgl_lms_token', 'qa-student-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(studentUser));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: studentUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 2 } }) };
        }
        if (url.includes('/api/v1/student/dashboard')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                metrics: {
                  enrolledCoursesCount: 1,
                  completedCoursesCount: 0,
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 50,
                  totalLessonsCompleted: 2,
                  totalLessonsAvailable: 4,
                  averageQuizScore: 85,
                  unreadNotificationsCount: 2,
                },
                enrolledCourses: [],
                recentActivity: [],
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [] } }) };
      })
    );

    const { container } = render(<App initialEntries={['/student/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
      expect(screen.getByRole('complementary', { name: /Sidebar Navigation/i })).toBeInTheDocument();
      expect(screen.getByRole('navigation', { name: /Portal Navigation/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /View notifications/i })).toBeInTheDocument();
    });

    const sidebar = screen.getByRole('complementary', { name: /Sidebar Navigation/i });
    expect(sidebar.className).toContain('-translate-x-full');
    expect(sidebar.className).toContain('md:translate-x-0');

    const openDrawerBtn = screen.getByRole('button', { name: /Open sidebar/i });
    fireEvent.click(openDrawerBtn);
    expect(sidebar.className).toContain('translate-x-0');

    // Escape closes mobile drawer cleanly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(sidebar.className).toContain('-translate-x-full');

    // Verify no empty anchor/button controls without text or aria-label
    const buttons = Array.from(container.querySelectorAll('button'));
    for (const btn of buttons) {
      const hasAccessibleText = Boolean((btn.textContent || '').trim() || btn.getAttribute('aria-label'));
      expect(hasAccessibleText).toBe(true);
    }
  });

  it('verifies admin responsive tables use horizontal scroll containers and accessible labels', async () => {
    localStorage.setItem('tgl_lms_token', 'qa-admin-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(adminUser));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: adminUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 0 } }) };
        }
        if (url.includes('/api/v1/admin/analytics')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                overview: {
                  totalUsers: 10,
                  totalStudents: 7,
                  activeStudents: 7,
                  totalInstructors: 2,
                  activeTrainers: 2,
                  instructorsTeachingPublishedCourses: 2,
                  adminsCount: 1,
                  totalProgrammes: 1,
                  activeProgrammes: 1,
                  totalCourses: 2,
                  publishedCourses: 2,
                  draftCourses: 0,
                  archivedCourses: 0,
                  totalEnrollments: 5,
                  activeEnrollments: 4,
                  completedEnrollments: 1,
                  droppedEnrollments: 0,
                  completionRate: 20,
                  evaluatedAttemptsCount: 3,
                  averageAssessmentScore: 84,
                  assessmentPassRate: 100,
                  certificatesIssuedCount: 1,
                  certificatesRevokedCount: 0,
                  engagementEventsTotal: 15,
                  lessonsCompletedInPeriod: 8,
                  discussionPostsInPeriod: 3,
                  attendanceCountInPeriod: 4,
                },
                enrollmentTrends: [{ bucket: '2026-12', enrollments: 5, completions: 1 }],
                assessmentScoreBands: [{ band: '85-100%', count: 2 }],
                engagementByType: [],
                competencyDistribution: [],
                programmePerformance: [
                  {
                    programmeId: 'p1',
                    title: 'QA Programme',
                    programmeType: 'ESDP',
                    status: 'ACTIVE',
                    coursesCount: 2,
                    enrollmentsCount: 5,
                    completedCount: 1,
                    completionRate: 20,
                    certificatesIssued: 1,
                    averageAssessmentScore: 84,
                  },
                ],
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], courses: [], programmes: [] } }) };
      })
    );

    const { container } = render(<App initialEntries={['/admin/reports']} />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Platform Analytics/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Platform Analytics/i }));

    await waitFor(() => {
      expect(screen.getByText('QA Programme')).toBeInTheDocument();
    });

    const tableWrappers = container.querySelectorAll('.overflow-x-auto');
    expect(tableWrappers.length).toBeGreaterThanOrEqual(1);
  });
});
