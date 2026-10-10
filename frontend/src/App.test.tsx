import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

describe('Frontend Application Foundation Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }

    // Default mock fetch for health and unauthenticated me
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: false,
            status: 401,
            json: async () => ({
              success: false,
              error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
            }),
          });
        }

        if (url.includes('/api/v1/health')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                status: 'healthy',
                service: 'tgl-lms-backend',
                environment: 'test',
                uptime: 120,
                timestamp: new Date().toISOString(),
                version: '1.0.0',
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: {} }),
        });
      })
    );
  });

  it('renders application brand header, hero headline, and diagnostics link', async () => {
    render(<App initialEntries={['/']} />);

    expect(screen.getAllByText(/Thakral Global Learning/i)[0]).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /AI-Powered Learning for Modern Workplace Success/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /System Diagnostics/i })).toBeInTheDocument();
  });

  it('renders login page with accessible form labels and controls', async () => {
    render(<App initialEntries={['/login']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /^Sign In$/i }).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('renders registration page with accessible form inputs', async () => {
    render(<App initialEntries={['/register']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Create Student Learning Account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Confirm Password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Create Account/i })).toBeInTheDocument();
    });
  });

  it('renders system diagnostics dashboard and live health status', async () => {
    render(<App initialEntries={['/diagnostics']} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /System Health & Diagnostics Dashboard/i })
      ).toBeInTheDocument();
      expect(screen.getAllByText(/Frontend SPA/i)[0]).toBeInTheDocument();
      expect(screen.getAllByText(/Backend API/i)[0]).toBeInTheDocument();
      expect(screen.getAllByText(/Healthy/i)[0]).toBeInTheDocument();
    });
  });

  it('renders 404 not found page for unrecognized routes with recovery buttons', async () => {
    render(<App initialEntries={['/non-existent-route-xyz']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Page Not Found/i })).toBeInTheDocument();
      expect(screen.getByText(/404 Error/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Return Home/i })).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users trying to access protected student dashboard to /login', async () => {
    render(<App initialEntries={['/student/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
    });
  });

  it('renders authenticated student layout and dashboard when session is restored', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                user: {
                  id: 'stud-123',
                  name: 'Alice Johnson',
                  email: 'alice@tgl.local',
                  role: 'STUDENT',
                  accountStatus: 'ACTIVE',
                },
              },
            }),
          });
        }

        if (url.includes('/api/v1/student/dashboard')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  enrolledCoursesCount: 2,
                  completedCoursesCount: 1,
                  overallCompletionRate: 50,
                  quizzesAttemptedCount: 3,
                  averageQuizScorePercentage: 85,
                },
                courses: [
                  {
                    courseId: 'c-1',
                    courseTitle: 'Professional Communication',
                    instructorName: 'Dr. Smith',
                    totalLessons: 10,
                    completedLessons: 5,
                    completionPercentage: 50,
                    isCompleted: false,
                  },
                ],
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: {} }),
        });
      })
    );

    render(<App initialEntries={['/student/dashboard']} />);

    await waitFor(() => {
      expect(screen.getAllByText(/Alice Johnson/i)[0]).toBeInTheDocument();
      expect(screen.getAllByText(/Student Learner/i)[0]).toBeInTheDocument();
      expect(screen.getByText(/Professional Communication/i)).toBeInTheDocument();
    });
  });

  it('redirects student attempting to access instructor route to /unauthorized page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                user: {
                  id: 'stud-123',
                  name: 'Alice Johnson',
                  email: 'alice@tgl.local',
                  role: 'STUDENT',
                  accountStatus: 'ACTIVE',
                },
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: {} }),
        });
      })
    );

    render(<App initialEntries={['/instructor/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Insufficient Permissions/i })).toBeInTheDocument();
      expect(screen.getByText(/403 Access Denied/i)).toBeInTheDocument();
    });
  });
});
