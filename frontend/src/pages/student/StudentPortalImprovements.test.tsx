import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { App } from '../../App';
import { getProgrammeTheme } from '../../utils/programmeTheme';

const studentUser = {
  id: 'stud-portal-1',
  name: 'Jordan Student',
  email: 'jordan.student@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
  bio: 'Pursuing Microsoft Cloud & AI certifications',
  timezone: 'Asia/Kolkata',
  dailyGoalMinutes: 45,
};

const adminUser = {
  id: 'admin-portal-1',
  name: 'Portal Admin',
  email: 'admin@tgl.local',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};

const trainerUser = {
  id: 'trainer-portal-1',
  name: 'Portal Trainer',
  email: 'trainer@tgl.local',
  role: 'INSTRUCTOR',
  accountStatus: 'ACTIVE',
};

function createSseResponse(chunks: Array<{ event: string; data: unknown }>) {
  const encoder = new TextEncoder();
  const payload = chunks
    .map((c) => `event: ${c.event}\ndata: ${JSON.stringify(c.data)}\n\n`)
    .join('');

  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'text/event-stream' }),
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(payload));
        controller.close();
      },
    }),
  } as unknown as Response;
}

describe('Student Portal Improvements: Dashboard, Floating AI Tutor & Programme Colour Coding', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('assigns deterministic high-contrast programme themes across IDs and fallbacks', () => {
    const first = getProgrammeTheme('prog-az-900', 'Cloud & AI Platforms');
    const repeated = getProgrammeTheme('prog-az-900', 'Cloud & AI Platforms');
    const byFallback = getProgrammeTheme(undefined, 'AI Business Solutions');

    expect(first).toEqual(repeated);
    expect(first.badgeClass).toBeTruthy();
    expect(first.borderAccentClass).toContain('border-l-4');
    expect(byFallback.dotClass).toMatch(/^bg-/);
  });

  it('renders Floating AI Tutor inside StudentLayout, hides it on /student/ai, and omits it from Admin/Trainer portals', async () => {
    localStorage.setItem('tgl_lms_token', 'student-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(studentUser));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: studentUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 0 } }) };
        }
        if (url.includes('/api/v1/student/dashboard')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  enrolledCoursesCount: 1,
                  completedCoursesCount: 0,
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 40,
                  approvedProgrammesCount: 1,
                  pendingAssignmentsCount: 1,
                  upcomingQuizzesCount: 1,
                  quizzesAttemptedCount: 1,
                  averageQuizScorePercentage: 85,
                },
                courses: [],
                upcomingAssignments: [],
                upcomingAssessments: [],
                recentNotifications: [],
                recentAnnouncements: [],
                bookmarks: [],
                studyHistory: [],
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
      })
    );

    const { unmount } = render(<App initialEntries={['/student/dashboard']} />);

    const fab = await screen.findByRole('button', { name: /Ask AI Tutor/i });
    expect(fab).toBeInTheDocument();
    unmount();

    // Hidden on /student/ai full workspace
    render(<App initialEntries={['/student/ai']} />);
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ask AI Tutor/i })).not.toBeInTheDocument());

    // Absent from Admin & Trainer portals
    localStorage.setItem('tgl_lms_user', JSON.stringify(adminUser));
    const adminRender = render(<App initialEntries={['/admin/dashboard']} />);
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ask AI Tutor/i })).not.toBeInTheDocument());
    adminRender.unmount();

    localStorage.setItem('tgl_lms_user', JSON.stringify(trainerUser));
    render(<App initialEntries={['/instructor/dashboard']} />);
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ask AI Tutor/i })).not.toBeInTheDocument());
  });

  it('opens Floating AI Tutor drawer, streams SSE reply with pageContext, preserves conversation across navigation, copies response, and handles retry on error', async () => {
    localStorage.setItem('tgl_lms_token', 'student-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(studentUser));

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    let streamCallCount = 0;
    let lastStreamBody: any = null;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: studentUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 1 } }) };
        }
        if (url.includes('/api/v1/ai/status')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                isHealthy: true,
                provider: 'ollama',
                model: 'qwen2.5:7b',
                recommendedFastModel: 'qwen2.5:3b',
                installedModels: ['qwen2.5:3b', 'qwen2.5:7b'],
                message: 'Connected',
              },
            }),
          };
        }
        if (url.includes('/api/v1/student/courses')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                enrollments: [
                  {
                    enrollmentId: 'enr-az900',
                    status: 'ACTIVE',
                    progressPercentage: 40,
                    completedLessonsCount: 4,
                    totalLessonsCount: 10,
                    modulesCount: 5,
                    programmeId: 'prog-cloud-1',
                    programmeTitle: 'Cloud & AI Platforms',
                    course: {
                      id: 'course-az900',
                      title: 'AZ-900: Cloud Concepts',
                      examCode: 'AZ-900',
                      certificationTitle: 'Azure Fundamentals',
                      programmeId: 'prog-cloud-1',
                      programme: { id: 'prog-cloud-1', title: 'Cloud & AI Platforms', code: 'CAP-100' },
                    },
                  },
                  {
                    enrollmentId: 'enr-sc900',
                    status: 'ACTIVE',
                    progressPercentage: 20,
                    completedLessonsCount: 2,
                    totalLessonsCount: 10,
                    modulesCount: 5,
                    programmeId: 'prog-sec-2',
                    programmeTitle: 'Security Fundamentals Track',
                    course: {
                      id: 'course-sc900',
                      title: 'SC-900: Security Fundamentals',
                      examCode: 'SC-900',
                      certificationTitle: 'Security Compliance & Identity',
                      programmeId: 'prog-sec-2',
                      programme: { id: 'prog-sec-2', title: 'Security Fundamentals Track', code: 'SEC-100' },
                    },
                  },
                ],
                total: 2,
              },
            }),
          };
        }
        if (url.includes('/api/v1/courses/course-az900')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: {
                  id: 'course-az900',
                  title: 'AZ-900: Cloud Concepts',
                  modules: [
                    {
                      id: 'mod-1',
                      title: 'Module 1',
                      lessons: [{ id: 'les-1', title: 'Shared Responsibility' }],
                    },
                  ],
                },
              },
            }),
          };
        }
        if (url.includes('/api/v1/ai/conversations')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [] } }) };
        }
        if (url.includes('/api/v1/ai/chat/stream')) {
          streamCallCount += 1;
          lastStreamBody = JSON.parse(String(init?.body || '{}'));
          if (streamCallCount === 2) {
            return createSseResponse([
              {
                event: 'error',
                data: { message: 'Ollama local service offline', code: 'AI_PROVIDER_UNREACHABLE' },
              },
            ]);
          }
          return createSseResponse([
            { event: 'status', data: { message: 'Thinking locally...' } },
            { event: 'delta', data: { token: 'Shared Responsibility splits cloud duties ' } },
            { event: 'delta', data: { token: 'between Microsoft and the customer.' } },
            {
              event: 'done',
              data: {
                conversationId: 'conv-floating-1',
                answer: 'Shared Responsibility splits cloud duties between Microsoft and the customer.',
                telemetry: {
                  provider: 'ollama',
                  model: 'qwen2.5:7b',
                  totalMs: 320,
                  ttftMs: 90,
                },
                sources: [{ title: 'Shared Responsibility', ref: 'Lesson' }],
                suggestedFollowUps: ['Explain IaaS vs SaaS'],
              },
            },
          ]);
        }
        if (url.includes('/api/v1/student/dashboard')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  enrolledCoursesCount: 1,
                  completedCoursesCount: 0,
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 40,
                  approvedProgrammesCount: 1,
                  pendingAssignmentsCount: 0,
                  upcomingQuizzesCount: 0,
                },
                courses: [],
                upcomingAssignments: [],
                upcomingAssessments: [],
                recentNotifications: [],
                recentAnnouncements: [],
                bookmarks: [],
                studyHistory: [],
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
      })
    );

    render(<App initialEntries={['/student/dashboard']} />);

    // 1. Click floating button
    const fab = await screen.findByRole('button', { name: /Ask AI Tutor/i });
    fireEvent.click(fab);

    const dialog = await screen.findByRole('dialog', { name: /TGL AI Tutor Assistant/i });
    expect(dialog).toBeInTheDocument();

    // Model selector defaults to fast local model qwen2.5:3b and supports switching
    const modelSelect = await screen.findByLabelText(/Select AI Tutor model/i);
    expect((modelSelect as HTMLSelectElement).value).toBe('qwen2.5:3b');
    fireEvent.change(modelSelect, { target: { value: 'qwen2.5:7b' } });

    // Conversation switcher remains accessible even when a course is selected
    const courseSelect = screen.getByLabelText(/Select course context for AI Tutor/i);
    fireEvent.change(courseSelect, { target: { value: 'course-az900' } });
    expect(screen.getByLabelText(/Recent AI Tutor conversations/i)).toBeInTheDocument();

    // 2. Ask a question with Shift+Enter newline then Enter submit
    const input = screen.getByLabelText(/Ask AI Tutor a question/i);
    fireEvent.change(input, { target: { value: 'Explain Shared Responsibility' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(streamCallCount).toBe(0);
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByText(/Shared Responsibility splits cloud duties between Microsoft and the customer\./i)).toBeInTheDocument();
    });
    expect(lastStreamBody.pageContext).toBe('Student Dashboard');
    expect(lastStreamBody.model).toBe('qwen2.5:7b');
    expect(screen.getByText('0.3s')).toBeInTheDocument();

    // 3. Copy assistant response
    const copyBtn = await screen.findByRole('button', { name: /Copy AI response/i });
    fireEvent.click(copyBtn);
    expect(writeText).toHaveBeenCalledWith(
      'Shared Responsibility splits cloud duties between Microsoft and the customer.'
    );

    // 4. Navigate to My Enrolled Courses via sidebar and ensure Floating AI Tutor drawer stays open with conversation preserved
    const myCoursesLinks = screen.getAllByRole('link', { name: /My Enrolled Courses/i });
    expect(myCoursesLinks[0]).toBeDefined();
    fireEvent.click(myCoursesLinks[0]!);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^My Enrolled Courses$/i })).toBeInTheDocument();
      expect(screen.getByText(/Programme Theme:/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Shared Responsibility splits cloud duties/i)).toBeInTheDocument();
    expect(screen.getAllByText(/AZ-900: Cloud Concepts/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/SC-900: Security Fundamentals/i).length).toBeGreaterThanOrEqual(1);

    // 5. Trigger an error on next prompt and verify Retry button recovers cleanly
    fireEvent.change(screen.getByLabelText(/Ask AI Tutor a question/i), {
      target: { value: 'Trigger offline check' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send message/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ollama local service offline/i)).toBeInTheDocument();
    });
    const retryBtn = screen.getByRole('button', { name: /Retry Last Question/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(streamCallCount).toBe(3);
    });
  });

  it('renders redesigned Student Dashboard sections and My Enrolled Courses colour-coded programme filters', async () => {
    localStorage.setItem('tgl_lms_token', 'student-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(studentUser));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: studentUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 1 } }) };
        }
        if (url.includes('/api/v1/programmes/my-enrollments')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                items: [
                  {
                    id: 'pe-1',
                    programmeId: 'prog-cloud',
                    status: 'APPROVED',
                    programme: { id: 'prog-cloud', title: 'Cloud & AI Platforms', certificationCategory: 'Cloud & AI Platforms' },
                  },
                ],
              },
            }),
          };
        }
        if (url.includes('/api/v1/student/dashboard')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  enrolledCoursesCount: 2,
                  completedCoursesCount: 1,
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 75,
                  approvedProgrammesCount: 2,
                  pendingAssignmentsCount: 1,
                  upcomingQuizzesCount: 1,
                  quizzesAttemptedCount: 2,
                  averageQuizScorePercentage: 88,
                },
                courses: [
                  {
                    courseId: 'c-az900',
                    courseTitle: 'AZ-900 Azure Fundamentals',
                    programmeId: 'prog-cloud',
                    programmeTitle: 'Cloud & AI Platforms',
                    examCode: 'AZ-900',
                    modulesCount: 6,
                    instructorName: 'Alex Trainer',
                    totalLessons: 12,
                    completedLessons: 9,
                    completionPercentage: 75,
                    isCompleted: false,
                  },
                  {
                    courseId: 'c-ai900',
                    courseTitle: 'AI-900 Azure AI Fundamentals',
                    programmeId: 'prog-ai',
                    programmeTitle: 'AI Business Solutions',
                    examCode: 'AI-900',
                    modulesCount: 5,
                    instructorName: 'Priya Trainer',
                    totalLessons: 8,
                    completedLessons: 8,
                    completionPercentage: 100,
                    isCompleted: true,
                  },
                ],
                lastStudied: {
                  courseId: 'c-az900',
                  courseTitle: 'AZ-900 Azure Fundamentals',
                  programmeId: 'prog-cloud',
                  programmeTitle: 'Cloud & AI Platforms',
                  lessonId: 'les-cloud-1',
                  lessonTitle: 'Cloud Elasticity & Scalability',
                  lastAccessedAt: '2026-12-14T10:00:00Z',
                },
                upcomingAssignments: [
                  {
                    id: 'asg-1',
                    title: 'Architecture Cost Worksheet',
                    courseId: 'c-az900',
                    courseTitle: 'AZ-900 Azure Fundamentals',
                    dueDate: '2026-12-20T18:00:00Z',
                  },
                ],
                upcomingAssessments: [
                  {
                    id: 'quiz-1',
                    title: 'Module 2 Governance Check',
                    courseId: 'c-az900',
                    courseTitle: 'AZ-900 Azure Fundamentals',
                    questionCount: 10,
                  },
                ],
                recentNotifications: [
                  {
                    id: 'notif-1',
                    type: 'PROGRAMME_ENROLLMENT',
                    title: 'Programme Approved',
                    content: 'Your enrollment in Cloud & AI Platforms is active.',
                    isRead: false,
                    actionUrl: '/student/my-courses',
                    createdAt: '2026-12-14T09:00:00Z',
                  },
                ],
                recentAnnouncements: [
                  {
                    id: 'ann-1',
                    title: 'Live AZ-900 Q&A Session',
                    content: 'Join Friday study workshop.',
                    courseId: 'c-az900',
                    courseTitle: 'AZ-900 Azure Fundamentals',
                    createdAt: '2026-12-13T12:00:00Z',
                  },
                ],
                bookmarks: [],
                studyHistory: [],
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
      })
    );

    render(<App initialEntries={['/student/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Jordan/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Cloud Elasticity & Scalability/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue Learning/i })).toBeInTheDocument();
    expect(screen.getByText(/Upcoming Activities & Deadlines/i)).toBeInTheDocument();
    expect(screen.getByText(/Architecture Cost Worksheet/i)).toBeInTheDocument();
    expect(screen.getByText(/Live AZ-900 Q&A Session/i)).toBeInTheDocument();
    expect(screen.getByText(/Programme Approved/i)).toBeInTheDocument();
    expect(screen.getByText(/Course Completion Progress/i)).toBeInTheDocument();
  });
});
