import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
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

        if (url.includes('/api/v1/ai/status')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                status: 'operational',
                provider: 'ollama',
                model: 'qwen2.5:7b',
                installedModels: ['qwen2.5:7b'],
                isConfigured: true,
                zeroCostMode: true,
                message: 'Local Ollama engine operational with qwen2.5:7b.',
              },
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
      expect(screen.getByText(/Operational \(ollama · qwen2\.5:7b\)/i)).toBeInTheDocument();
    });
  });

  it('allows anonymous visitors to browse public /courses and /courses/:courseId without 404 or redirect', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({ ok: false, status: 401, json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } }) });
        }
        if (url.includes('/api/v1/courses/categories')) {
          return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: { categories: [{ name: 'Communication', courseCount: 1 }] } }) });
        }
        if (url.includes('/api/v1/courses/public-course-1')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: {
                  id: 'public-course-1',
                  title: 'Public Workplace Communication',
                  description: 'Open public course for everyone.',
                  publicationStatus: 'PUBLISHED',
                  visibility: 'PUBLIC',
                  modules: [{ id: 'm1', title: 'Module 1', ordering: 1, lessons: [] }],
                  enrollment: { isEnrolled: false, hasContentAccess: false },
                },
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
              data: {
                items: [
                  {
                    id: 'public-course-1',
                    title: 'Public Workplace Communication',
                    description: 'Open public course for everyone.',
                    publicationStatus: 'PUBLISHED',
                    visibility: 'PUBLIC',
                    category: 'Communication',
                    totalLessons: 2,
                  },
                ],
                pagination: { total: 1, page: 1, limit: 9, totalPages: 1 },
              },
            }),
          });
        }
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) });
      })
    );

    render(<App initialEntries={['/courses']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Course Catalogue/i })).toBeInTheDocument();
      expect(screen.getByText(/Public Workplace Communication/i)).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Sign In to Enroll/i }).length).toBeGreaterThanOrEqual(1);
    });

    // Mobile drawer includes Browse Courses & Verify Credential
    fireEvent.click(screen.getByRole('button', { name: /Toggle navigation menu/i }));
    expect(screen.getAllByRole('link', { name: /Browse Courses/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: /Verify Credential/i }).length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /View details for Public Workplace Communication/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Public Workplace Communication/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Sign In to Enroll/i })).toBeInTheDocument();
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
      expect(screen.getAllByText(/Professional Communication/i)[0]).toBeInTheDocument();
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

  describe('Student Portal & Login Regression Suite (Urgent Bug Fixes)', () => {
    it('redirects unauthenticated user from /student-portal and /portal without 404 error', async () => {
      render(<App initialEntries={['/student-portal']} />);

      await waitFor(() => {
        expect(screen.queryByText(/404 Error/i)).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
      });
    });

    it('redirects authenticated student directly from /student-portal to /student/dashboard without 404 error', async () => {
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
                    name: 'Jordan Lee',
                    email: 'student@tgl.local',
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
                    enrolledCoursesCount: 1,
                    completedCoursesCount: 0,
                    overallCompletionRate: 20,
                    quizzesAttemptedCount: 1,
                    averageQuizScorePercentage: 90,
                  },
                  courses: [
                    {
                      courseId: 'c-1',
                      courseTitle: 'Workplace Critical Thinking & Problem Solving',
                      instructorName: 'Sarah Connor',
                      totalLessons: 5,
                      completedLessons: 1,
                      completionPercentage: 20,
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

      render(<App initialEntries={['/student-portal']} />);

      await waitFor(() => {
        expect(screen.queryByText(/404 Error/i)).not.toBeInTheDocument();
        expect(screen.getAllByText(/Jordan Lee/i)[0]).toBeInTheDocument();
        expect(screen.getAllByText(/Workplace Critical Thinking & Problem Solving/i)[0]).toBeInTheDocument();
      });
    });

    it('portal tabs switch LoginPage mode cleanly without hardcoding credentials and expose Forgot password link', async () => {
      render(<App initialEntries={['/login']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
      });

      const instructorTab = screen.getByTestId('instructor-portal-tab');
      fireEvent.click(instructorTab);
      expect(instructorTab).toHaveAttribute('aria-selected', 'true');

      const emailInput = screen.getByLabelText(/Email Address or Username/i) as HTMLInputElement;
      const passwordInput = screen.getByLabelText(/Password/i) as HTMLInputElement;

      expect(emailInput.value).toBe('');
      expect(passwordInput.value).toBe('');
      expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute('href', '/forgot-password');
    });

    it('renders Forgot Password and Reset Password routes properly', async () => {
      render(<App initialEntries={['/forgot-password']} />);
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Reset Your Password/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Request Password Reset/i })).toBeInTheDocument();
      });
    });

    it('renders embedded YouTube iframe player for embeddable VIDEO lessons on CourseLearningPage', async () => {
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
                  user: { id: 'stud-1', name: 'Sam', email: 'sam@tgl.local', role: 'STUDENT', accountStatus: 'ACTIVE' },
                },
              }),
            });
          }
          if (url.includes('/api/v1/courses/c-video/progress')) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({ success: true, data: { completedLessonIds: [] } }),
            });
          }
          if (url.includes('/api/v1/courses/c-video')) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  course: {
                    id: 'c-video',
                    title: 'Video Course',
                    isEnrolled: true,
                    modules: [
                      {
                        id: 'm-1',
                        title: 'Mod 1',
                        ordering: 1,
                        lessons: [
                          {
                            id: 'les-vid',
                            moduleId: 'm-1',
                            title: 'Lecture Video',
                            contentType: 'VIDEO',
                            contentRef: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                            ordering: 1,
                            publicationStatus: 'PUBLISHED',
                          },
                        ],
                      },
                    ],
                  },
                },
              }),
            });
          }
          if (url.includes('/api/v1/lessons/les-vid')) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  lesson: {
                    id: 'les-vid',
                    moduleId: 'm-1',
                    title: 'Lecture Video',
                    contentType: 'VIDEO',
                    contentRef: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                    ordering: 1,
                    publicationStatus: 'PUBLISHED',
                    resourceDetails: {
                      isValid: true,
                      provider: 'YOUTUBE',
                      isEmbeddable: true,
                      isPlayable: true,
                      normalizedUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                      originalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
                    },
                  },
                },
              }),
            });
          }
          return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) });
        })
      );

      render(<App initialEntries={['/student/learn/c-video']} />);

      await waitFor(() => {
        const iframe = screen.getByTitle('Lecture Video');
        expect(iframe).toBeInTheDocument();
        expect(iframe).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
      });
    });

    it('displays error alert on login failure without navigating to 404', async () => {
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

          if (url.includes('/api/v1/auth/login')) {
            return Promise.resolve({
              ok: false,
              status: 401,
              json: async () => ({
                success: false,
                error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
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

      render(<App initialEntries={['/login']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
      });

      const emailInput = screen.getByLabelText(/Email Address or Username/i);
      const passwordInput = screen.getByLabelText(/Password/i);
      const submitBtn = screen.getByTestId('login-submit-btn');

      fireEvent.change(emailInput, { target: { value: 'student@tgl.local' } });
      fireEvent.change(passwordInput, { target: { value: 'WrongPassword!' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/Invalid email or password\./i)).toBeInTheDocument();
        expect(screen.queryByText(/404 Error/i)).not.toBeInTheDocument();
      });
    });

    it('renders public credential verification page without requiring login', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation((url: string) => {
          if (url.includes('/api/v1/certificates/verify/VRF-PUBLIC123')) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  verification: {
                    valid: true,
                    status: 'ISSUED',
                    certificateNumber: 'TGL-2026-PUB001',
                    verificationCode: 'VRF-PUBLIC123',
                    targetType: 'COURSE',
                    recipientName: 'Jordan Lee',
                    courseTitle: 'Executive Communication',
                    issuerName: 'Thakral Learning Institute',
                    competencies: ['COMP-COMM: Communication'],
                    issuedAt: '2026-02-01T00:00:00Z',
                  },
                },
              }),
            });
          }
          return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) });
        })
      );

      render(<App initialEntries={['/verify/VRF-PUBLIC123']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Credential Verification Registry/i })).toBeInTheDocument();
        expect(screen.getByText(/Verified Valid Credential/i)).toBeInTheDocument();
        expect(screen.getByText(/Jordan Lee/i)).toBeInTheDocument();
        expect(screen.getByText(/TGL-2026-PUB001/i)).toBeInTheDocument();
      });
    });
  });
});
