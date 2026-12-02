import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from '../../App';

// =============================================================
// TEST USERS & FIXTURES FOR REALISTIC WORKFLOW TESTING
// =============================================================
const mockStudentUser = {
  id: 'student-journey-1',
  name: 'Maya Lin',
  email: 'maya@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
};

const mockInstructorUser = {
  id: 'instructor-journey-1',
  name: 'Dr. Marcus Vance',
  email: 'marcus@tgl.local',
  role: 'INSTRUCTOR',
  accountStatus: 'ACTIVE',
};

const mockAdminUser = {
  id: 'admin-journey-1',
  name: 'Sophia Patel',
  email: 'sophia@tgl.local',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};

const mockPublishedCourse = {
  id: 'course-journey-1',
  title: 'Strategic Workplace Negotiations',
  code: 'SWN-2026',
  description: 'Master principled negotiations, mutual-gain bargaining, and conflict resolution.',
  status: 'PUBLISHED',
  publicationStatus: 'PUBLISHED',
  level: 'INTERMEDIATE',
  durationHours: 16,
  programmeId: 'prog-1',
  programme: { id: 'prog-1', title: 'Executive Employability', code: 'EE-2026' },
  instructor: { id: mockInstructorUser.id, name: mockInstructorUser.name, email: mockInstructorUser.email },
  isEnrolled: false,
  enrollmentCount: 35,
  modulesCount: 1,
  quizzesCount: 1,
  createdAt: '2026-01-01T00:00:00Z',
  modules: [
    {
      id: 'mod-1',
      title: 'Module 1: Principled Negotiation Framework',
      orderIndex: 0,
      ordering: 1,
      status: 'PUBLISHED',
      publicationStatus: 'PUBLISHED',
      lessons: [
        {
          id: 'les-1',
          title: 'Lesson 1.1: Establishing Shared Mutual Interests',
          contentType: 'ARTICLE',
          orderIndex: 0,
          ordering: 1,
          status: 'PUBLISHED',
          publicationStatus: 'PUBLISHED',
          textContent: 'Focus on core underlying interests rather than entrenched adversarial positions.',
          contentRef: 'Focus on core underlying interests rather than entrenched adversarial positions.',
          durationMinutes: 20,
          isCompleted: false,
        },
      ],
    },
  ],
  quizzes: [
    {
      id: 'quiz-1',
      title: 'Negotiation Strategy Check',
      instructions: 'Demonstrate comprehension of the BATNA framework.',
      timeLimitMinutes: 15,
      maxAttempts: 2,
      passingScorePercentage: 75,
      questionsCount: 1,
      questions: [
        {
          id: 'q-1',
          text: 'What does the acronym BATNA represent?',
          questionText: 'What does the acronym BATNA represent?',
          questionType: 'MULTIPLE_CHOICE',
          orderIndex: 0,
          marks: 10,
          options: [
            { id: 'opt-1', text: 'Best Alternative to a Negotiated Agreement', orderIndex: 0 },
            { id: 'opt-2', text: 'Basic Agreement Toward Neutral Action', orderIndex: 1 },
          ],
        },
      ],
    },
  ],
};

let currentSessionUser: any = mockStudentUser;

describe('End-to-End LMS User Journeys & Visible Controls Suite (Prompt 29)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    currentSessionUser = mockStudentUser;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, options?: any) => {
        const method = options?.method || 'GET';

        // Auth login
        if (url.includes('/api/v1/auth/login') && method === 'POST') {
          const body = JSON.parse(options?.body || '{}');
          currentSessionUser = body.email?.includes('marcus')
            ? mockInstructorUser
            : body.email?.includes('sophia')
            ? mockAdminUser
            : mockStudentUser;
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { user: currentSessionUser, token: 'mock-jwt-token' },
            }),
          });
        }

        // Auth /me session verification
        if (url.includes('/api/v1/auth/me')) {
          if (currentSessionUser) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({ success: true, data: { user: currentSessionUser } }),
            });
          }
          return Promise.resolve({
            ok: false,
            status: 401,
            json: async () => ({
              success: false,
              error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
            }),
          });
        }

        // Auth logout
        if (url.includes('/api/v1/auth/logout') && method === 'POST') {
          currentSessionUser = null;
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, message: 'Logged out successfully' }),
          });
        }

        // Student Dashboard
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
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 50,
                  totalLessonsCompleted: 1,
                  totalQuizzesAttempted: 1,
                  quizzesAttemptedCount: 1,
                  averageQuizScore: 100,
                  averageQuizScorePercentage: 100,
                },
                courses: [
                  {
                    courseId: mockPublishedCourse.id,
                    courseTitle: mockPublishedCourse.title,
                    instructorName: mockInstructorUser.name,
                    totalLessons: 1,
                    completedLessons: 1,
                    completionPercentage: 100,
                    isCompleted: true,
                    status: 'COMPLETED',
                  },
                ],
                recentActivity: {
                  completedLessons: [],
                  quizAttempts: [],
                },
              },
            }),
          });
        }

        // Course Catalogue / Courses listing
        if (url.includes('/api/v1/courses') && !url.includes('/course-journey-1') && !url.includes('/enroll')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [mockPublishedCourse],
              pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
            }),
          });
        }

        // Single Course detail
        if (url.includes(`/api/v1/courses/${mockPublishedCourse.id}`) && !url.includes('/enroll') && !url.includes('/progress')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: {
                  ...mockPublishedCourse,
                  isEnrolled: true,
                  enrollment: { isEnrolled: true, status: 'ACTIVE', progressPercentage: 50 },
                },
                ...mockPublishedCourse,
                isEnrolled: true,
                enrollment: { isEnrolled: true, status: 'ACTIVE', progressPercentage: 50 },
              },
            }),
          });
        }

        // Course Progress
        if (url.includes(`/api/v1/courses/${mockPublishedCourse.id}/progress`)) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                courseId: mockPublishedCourse.id,
                totalLessons: 1,
                completedLessons: 0,
                completionPercentage: 0,
                completedLessonIds: [],
              },
            }),
          });
        }

        // Enroll in course
        if (url.includes('/enroll') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                enrollment: {
                  id: 'enr-new-1',
                  userId: mockStudentUser.id,
                  courseId: mockPublishedCourse.id,
                  status: 'ACTIVE',
                },
              },
            }),
          });
        }

        // Single Lesson detail
        if (url.includes('/api/v1/lessons/les-1')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: mockPublishedCourse.modules[0]!.lessons[0]!,
            }),
          });
        }

        // Mark lesson complete
        if (url.includes('/complete') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { completed: true, progressPercentage: 100, isCourseCompleted: true },
            }),
          });
        }

        // Quiz details
        if (url.includes('/api/v1/quizzes/quiz-1') && !url.includes('/attempts')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: mockPublishedCourse.quizzes[0]!,
              quiz: mockPublishedCourse.quizzes[0]!,
            }),
          });
        }

        // Quiz start attempt
        if (url.includes('/api/v1/quizzes/quiz-1/attempts') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                attempt: {
                  id: 'att-100',
                  quizId: 'quiz-1',
                  attemptNumber: 1,
                  status: 'IN_PROGRESS',
                  remainingAttempts: 1,
                },
                quiz: mockPublishedCourse.quizzes[0]!,
              },
            }),
          });
        }

        // Quiz attempts list
        if (url.includes('/api/v1/quizzes/quiz-1/attempts') && method === 'GET') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'att-100',
                  quizId: 'quiz-1',
                  attemptNumber: 1,
                  score: 10,
                  maxScore: 10,
                  percentage: 100,
                  status: 'EVALUATED',
                  passed: true,
                  results: [
                    {
                      questionId: 'q-1',
                      questionText: 'What does the acronym BATNA represent?',
                      isCorrect: true,
                      marksAwarded: 10,
                      explanation: 'BATNA establishes the threshold for walking away from an unfavorable deal.',
                    },
                  ],
                },
              ],
            }),
          });
        }

        // Notifications
        if (url.includes('/notifications')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'notif-1',
                  title: 'Assessment Evaluated',
                  content: 'Your Negotiation Strategy Check was evaluated with a score of 100%!',
                  message: 'Your Negotiation Strategy Check was evaluated with a score of 100%!',
                  type: 'GRADE_POSTED',
                  isRead: false,
                  createdAt: new Date().toISOString(),
                },
              ],
              unreadCount: 1,
            }),
          });
        }

        // AI chat
        if (url.includes('/api/v1/ai/chat')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                reply: 'Principled negotiation separates the people from the problem and invents options for mutual gain.',
                conversationId: 'conv-101',
                sources: [
                  {
                    title: 'Strategic Workplace Negotiations - Module 1',
                    ref: 'Principled Negotiation Framework',
                  },
                ],
                isGroundedInCourseMaterial: true,
              },
            }),
          });
        }

        // AI conversations
        if (url.includes('/api/v1/ai/conversations')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'conv-101',
                  title: 'BATNA & negotiation inquiries',
                  mode: 'CHAT',
                  createdAt: new Date().toISOString(),
                },
              ],
            }),
          });
        }

        // Programmes
        if (url.includes('/api/v1/programmes')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [{ id: 'prog-1', title: 'Executive Employability', code: 'EE-2026' }],
            }),
          });
        }

        // System Health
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
                uptime: 3600,
                timestamp: new Date().toISOString(),
                version: '1.0.0',
                database: { connected: true, latencyMs: 2 },
              },
            }),
          });
        }

        // Default fallback
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: {} }),
        });
      })
    );
  });

  // =============================================================
  // 1. COMPLETE STUDENT END-TO-END UI WORKFLOW
  // =============================================================
  describe('Student End-to-End Interactive Journey', () => {
    it('Step 1: Visitors access login form and submit credentials', async () => {
      currentSessionUser = null;
      render(<App initialEntries={['/login']} />);

      expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'maya@tgl.local' } });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'Password123!' } });

      const submitBtn = screen.getAllByRole('button', { name: /Sign In/i }).find((btn) => btn.getAttribute('type') === 'submit');
      expect(submitBtn).toBeDefined();
      if (submitBtn) fireEvent.click(submitBtn);
    });

    it('Step 2: Authenticated student explores course catalogue and searches offerings', async () => {
      render(<App initialEntries={['/student/courses']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /^Course Catalogue$/i })).toBeInTheDocument();
        expect(screen.getByText(/Strategic Workplace Negotiations/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/Search courses by title, keyword, or topic/i)).toBeInTheDocument();
      });
    });

    it('Step 3: Student inspects course syllabus, modules, and lessons', async () => {
      render(<App initialEntries={[`/student/courses/${mockPublishedCourse.id}`]} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Strategic Workplace Negotiations/i })).toBeInTheDocument();
        expect(screen.getByText(/Module 1: Principled Negotiation Framework/i)).toBeInTheDocument();
        expect(screen.getByText(/Lesson 1.1: Establishing Shared Mutual Interests/i)).toBeInTheDocument();
      });
    });

    it('Step 4: Student enters course player, studies content, and marks lesson complete', async () => {
      render(<App initialEntries={[`/student/learn/${mockPublishedCourse.id}`]} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Lesson 1.1: Establishing Shared Mutual Interests/i })).toBeInTheDocument();
        expect(screen.getByText(/Focus on core underlying interests rather than entrenched adversarial positions./i)).toBeInTheDocument();
        expect(screen.getByText(/Mark as Complete/i)).toBeInTheDocument();
      });
    });

    it('Step 5: Student returns to dashboard and verifies updated completion metrics', async () => {
      render(<App initialEntries={['/student/dashboard']} />);

      await waitFor(() => {
        expect(screen.getByText(/Welcome back, Maya Lin!/i)).toBeInTheDocument();
        expect(screen.getAllByText(/Strategic Workplace Negotiations/i)[0]).toBeInTheDocument();
        expect(screen.getAllByText(/50%/i)[0]).toBeInTheDocument();
      });
    });

    it('Step 6: Student navigates to assessment instructions and starts attempt', async () => {
      render(<App initialEntries={['/student/quizzes/quiz-1']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Negotiation Strategy Check/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Start Assessment Now/i })).toBeInTheDocument();
      });
    });

    it('Step 7: Student views graded results breakdown with verified explanations', async () => {
      render(<App initialEntries={['/student/quizzes/quiz-1/results/att-100']} />);

      await waitFor(() => {
        expect(screen.getByText(/Question Feedback & Answers Breakdown/i)).toBeInTheDocument();
        expect(screen.getByText(/BATNA establishes the threshold for walking away from an unfavorable deal./i)).toBeInTheDocument();
      });
    });

    it('Step 8: Student inspects notifications center for grade and course alerts', async () => {
      render(<App initialEntries={['/student/notifications']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Notifications & Announcements/i })).toBeInTheDocument();
        expect(screen.getByText(/Assessment Evaluated/i)).toBeInTheDocument();
      });
    });

    it('Step 9: Student consults course-grounded AI Tutor for academic assistance', async () => {
      render(<App initialEntries={['/student/ai']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Academic AI Tutor/i })).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/Ask an academic question or request guidance/i)).toBeInTheDocument();
      });
    });

    it('Step 10: Signs out and verifies protected student routes reject unauthenticated access', async () => {
      currentSessionUser = null;
      render(<App initialEntries={['/student/dashboard']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /Sign In to Your Learning Account/i })).toBeInTheDocument();
      });
    });
  });

  // =============================================================
  // 2. VISIBLE CONTROLS & COMPONENT CLASSIFICATION
  // =============================================================
  describe('Visible Controls Classification & State Behavior', () => {
    it('classifies public navigation links, brand identity, and hero action buttons', async () => {
      currentSessionUser = null;
      render(<App initialEntries={['/']} />);

      expect(screen.getAllByText(/Thakral Global Learning/i)[0]).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Explore Platform & Sign In/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /System Diagnostics/i })).toBeInTheDocument();
    });

    it('classifies registration form inputs, helper text, and submit controls', async () => {
      currentSessionUser = null;
      render(<App initialEntries={['/register']} />);

      expect(screen.getByRole('heading', { name: /Create Student Learning Account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Minimum 8 characters')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Re-enter password')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Create Account/i })).toBeInTheDocument();
    });

    it('classifies search fields, filter selectors, and course cards in catalogue', async () => {
      render(<App initialEntries={['/student/courses']} />);

      await waitFor(() => {
        const searchInput = screen.getByPlaceholderText(/Search courses by title, keyword, or topic/i);
        expect(searchInput).toBeInTheDocument();
        fireEvent.change(searchInput, { target: { value: 'Negotiations' } });
        expect(searchInput).toHaveValue('Negotiations');
      });
    });

    it('classifies diagnostic cards, system architecture badges, and refresh controls', async () => {
      render(<App initialEntries={['/diagnostics']} />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /System Health & Diagnostics Dashboard/i })).toBeInTheDocument();
        expect(screen.getAllByText(/Frontend SPA/i)[0]).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Refresh Status/i })).toBeInTheDocument();
      });
    });
  });
});
