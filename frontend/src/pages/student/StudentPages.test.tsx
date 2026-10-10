import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from '../../App';

const mockStudentUser = {
  id: 'student-user-1',
  name: 'Sam Learner',
  email: 'sam@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
};

const mockCourses = [
  {
    id: 'course-101',
    title: 'Workplace Communication & Ethics',
    code: 'WCE-101',
    description: 'Learn foundational professional communication skills in a corporate workplace.',
    status: 'PUBLISHED',
    level: 'BEGINNER',
    durationHours: 12,
    programmeId: 'prog-1',
    programme: { id: 'prog-1', title: 'Professional Readiness', code: 'PR-2026' },
    instructor: { id: 'inst-1', name: 'Dr. Jane Smith', email: 'jane@tgl.local' },
    isEnrolled: false,
    enrollmentCount: 42,
    modulesCount: 2,
    quizzesCount: 1,
    createdAt: '2026-01-01T00:00:00Z',
    modules: [
      {
        id: 'mod-1',
        title: 'Module 1: Professional Email Protocols',
        orderIndex: 0,
        status: 'PUBLISHED',
        lessons: [
          {
            id: 'les-1',
            title: 'Lesson 1.1: Structuring Business Emails',
            contentType: 'ARTICLE',
            orderIndex: 0,
            status: 'PUBLISHED',
            textContent: 'Always use a concise subject line and professional greeting.',
            contentRef: 'Always use a concise subject line and professional greeting.',
            durationMinutes: 15,
            isCompleted: false,
          },
          {
            id: 'les-2',
            title: 'Lesson 1.2: Video Lecture on Tone',
            contentType: 'VIDEO',
            orderIndex: 1,
            status: 'PUBLISHED',
            externalUrl: 'https://video.example.com/lecture1',
            durationMinutes: 20,
            isCompleted: false,
          },
        ],
      },
    ],
    quizzes: [
      {
        id: 'quiz-1',
        title: 'Email Etiquette Knowledge Check',
        instructions: 'Test your understanding of workplace email communication.',
        timeLimitMinutes: 10,
        maxAttempts: 3,
        passingScorePercentage: 70,
        questionsCount: 1,
        questions: [
          {
            id: 'q-1',
            text: 'What should be prioritized in a professional email subject line?',
            questionText: 'What should be prioritized in a professional email subject line?',
            questionType: 'MULTIPLE_CHOICE',
            orderIndex: 0,
            marks: 5,
            options: [
              { id: 'opt-1', text: 'Clarity and conciseness', orderIndex: 0 },
              { id: 'opt-2', text: 'Humor and jokes', orderIndex: 1 },
            ],
          },
        ],
      },
    ],
  },
];

describe('Student LMS Pages & Learning Workflows Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, options?: any) => {
        const method = options?.method || 'GET';

        // Auth session
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { user: mockStudentUser } }),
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
                  overallCompletionRate: 50,
                  quizzesAttemptedCount: 1,
                  averageQuizScorePercentage: 80,
                },
                courses: [
                  {
                    courseId: 'course-101',
                    courseTitle: 'Workplace Communication & Ethics',
                    instructorName: 'Dr. Jane Smith',
                    totalLessons: 2,
                    completedLessons: 1,
                    completionPercentage: 50,
                    isCompleted: false,
                  },
                ],
              },
            }),
          });
        }

        // Course Catalogue / Courses listing
        if (url.includes('/api/v1/courses') && !url.includes('/course-101') && !url.includes('/enroll')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: mockCourses,
              pagination: { total: 1, page: 1, limit: 12, totalPages: 1 },
            }),
          });
        }

        // Single Course detail
        if (url.includes('/api/v1/courses/course-101') && !url.includes('/progress') && !url.includes('/enroll')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: {
                  ...mockCourses[0],
                  isEnrolled: true,
                  enrollment: { isEnrolled: true, status: 'ACTIVE', progressPercentage: 50 },
                },
                ...mockCourses[0],
                isEnrolled: true,
                enrollment: { isEnrolled: true, status: 'ACTIVE', progressPercentage: 50 },
              },
            }),
          });
        }

        // Enrolled courses list
        if (url.includes('/api/v1/student/courses')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'enr-1',
                  courseId: 'course-101',
                  status: 'ACTIVE',
                  enrolledAt: '2026-01-01T00:00:00Z',
                  completedLessonsCount: 1,
                  totalLessonsCount: 2,
                  progressPercentage: 50,
                  course: mockCourses[0],
                },
              ],
            }),
          });
        }

        // Course Progress
        if (url.includes('/api/v1/courses/course-101/progress')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                courseId: 'course-101',
                totalLessons: 2,
                completedLessons: 0,
                completionPercentage: 0,
                completedLessonIds: [],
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
              data: mockCourses[0]!.modules![0]!.lessons![0],
            }),
          });
        }

        // Mark Lesson Complete
        if (url.includes('/api/v1/lessons/les-1/complete') || url.includes('/complete')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { completed: true, lessonId: 'les-1' },
            }),
          });
        }

        // Single Quiz details
        if (url.includes('/api/v1/quizzes/quiz-1') && !url.includes('/attempts')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: mockCourses[0]!.quizzes![0],
              quiz: mockCourses[0]!.quizzes![0],
            }),
          });
        }

        // Start Quiz attempt
        if (url.includes('/api/v1/quizzes/quiz-1/attempts') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                attempt: {
                  id: 'att-100',
                  attemptNumber: 1,
                  remainingAttempts: 2,
                },
                quiz: mockCourses[0]!.quizzes![0],
                questions: mockCourses[0]!.quizzes![0]!.questions,
              },
            }),
          });
        }

        // Quiz attempts list
        if (url.includes('/api/v1/quizzes/quiz-1/attempts')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'att-100',
                  quizId: 'quiz-1',
                  userId: 'student-user-1',
                  attemptNumber: 1,
                  score: 5,
                  maxScore: 5,
                  percentage: 100,
                  passed: true,
                  submittedAt: '2026-01-02T10:00:00Z',
                  status: 'SUBMITTED',
                  results: [
                    {
                      questionId: 'q-1',
                      questionText: 'What should be prioritized in a professional email subject line?',
                      selectedOptionId: 'opt-1',
                      selectedOptionText: 'Clarity and conciseness',
                      correctOptionId: 'opt-1',
                      correctOptionText: 'Clarity and conciseness',
                      isCorrect: true,
                      marksAwarded: 5,
                      explanation: 'A clear subject line ensures recipients understand urgency and content.',
                    },
                  ],
                },
              ],
            }),
          });
        }

        // Save answer draft
        if (url.includes('/api/v1/attempts/att-100/answers')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { saved: true } }),
          });
        }

        // Submit quiz attempt
        if (url.includes('/api/v1/attempts/att-100/submit')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                attempt: {
                  id: 'att-100',
                  quizId: 'quiz-1',
                  userId: 'student-user-1',
                  attemptNumber: 1,
                  score: 5,
                  maxScore: 5,
                  percentage: 100,
                  passed: true,
                  submittedAt: '2026-01-02T10:00:00Z',
                  status: 'SUBMITTED',
                  results: [
                    {
                      questionId: 'q-1',
                      questionText: 'What should be prioritized in a professional email subject line?',
                      selectedOptionId: 'opt-1',
                      selectedOptionText: 'Clarity and conciseness',
                      correctOptionId: 'opt-1',
                      correctOptionText: 'Clarity and conciseness',
                      isCorrect: true,
                      marksAwarded: 5,
                      explanation: 'A clear subject line ensures recipients understand urgency and content.',
                    },
                  ],
                },
              },
            }),
          });
        }

        // Student Progress
        if (url.includes('/api/v1/student/progress')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                totalEnrolledCourses: 1,
                completedCourses: 0,
                inProgressCourses: 1,
                overallCompletionPercentage: 50,
                totalLessonsCompleted: 1,
                totalQuizzesPassed: 1,
                averageQuizScore: 100,
                courseProgress: [
                  {
                    courseId: 'course-101',
                    courseTitle: 'Workplace Communication & Ethics',
                    completedLessons: 1,
                    totalLessons: 2,
                    completionPercentage: 50,
                    status: 'IN_PROGRESS',
                  },
                ],
              },
            }),
          });
        }

        // AI Conversations list
        if (url.includes('/api/v1/ai/conversations')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'conv-1',
                  title: 'Email etiquette guidelines',
                  mode: 'CHAT',
                  createdAt: '2026-01-02T12:00:00Z',
                },
              ],
            }),
          });
        }

        // AI chat query
        if (url.includes('/api/v1/ai/chat')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                reply: 'In professional emails, maintain a respectful tone and state your purpose clearly.',
                conversationId: 'conv-1',
              },
            }),
          });
        }

        // Notifications
        if (url.includes('/api/v1/student/notifications')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'notif-1',
                  title: 'Quiz Passed with 100%!',
                  content: 'Congratulations on completing Email Etiquette Knowledge Check.',
                  message: 'Congratulations on completing Email Etiquette Knowledge Check.',
                  type: 'QUIZ',
                  isRead: false,
                  createdAt: '2026-01-02T10:05:00Z',
                },
              ],
            }),
          });
        }

        // Programmes list
        if (url.includes('/api/v1/programmes')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [{ id: 'prog-1', title: 'Professional Readiness', code: 'PR-2026' }],
            }),
          });
        }

        // Default ok
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: {} }),
        });
      })
    );
  });

  it('renders student dashboard with enrolled courses and action links', async () => {
    render(<App initialEntries={['/student/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Sam Learner!/i)).toBeInTheDocument();
      expect(screen.getByText(/Workplace Communication & Ethics/i)).toBeInTheDocument();
      expect(screen.getByText(/Continue Learning/i)).toBeInTheDocument();
    });
  });

  it('renders course catalogue and allows searching published courses', async () => {
    render(<App initialEntries={['/student/courses']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Course Catalogue$/i })).toBeInTheDocument();
      expect(screen.getByText(/Workplace Communication & Ethics/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Search courses by title, keyword, or topic/i)).toBeInTheDocument();
    });
  });

  it('renders course detail page with curriculum breakdown', async () => {
    render(<App initialEntries={['/student/courses/course-101']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Workplace Communication & Ethics/i })).toBeInTheDocument();
      expect(screen.getByText(/Module 1: Professional Email Protocols/i)).toBeInTheDocument();
      expect(screen.getByText(/Lesson 1.1: Structuring Business Emails/i)).toBeInTheDocument();
    });
  });

  it('renders my enrolled courses page with progress indicators', async () => {
    render(<App initialEntries={['/student/my-courses']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^My Enrolled Courses$/i })).toBeInTheDocument();
      expect(screen.getByText(/Workplace Communication & Ethics/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Syllabus Progress/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/50%/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('renders course learning environment and lesson content', async () => {
    render(<App initialEntries={['/student/learn/course-101']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Lesson 1.1: Structuring Business Emails/i })).toBeInTheDocument();
      expect(screen.getByText(/Always use a concise subject line and professional greeting./i)).toBeInTheDocument();
      expect(screen.getByText(/Mark as Complete/i)).toBeInTheDocument();
    });
  });

  it('renders quiz instructions and allows starting the quiz attempt', async () => {
    render(<App initialEntries={['/student/quizzes/quiz-1']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Email Etiquette Knowledge Check/i })).toBeInTheDocument();
      expect(screen.getByText(/10 Minutes/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Start Assessment Now/i })).toBeInTheDocument();
    });

    // Click Start Assessment
    fireEvent.click(screen.getByRole('button', { name: /Start Assessment Now/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Question 1/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/What should be prioritized in a professional email subject line\?/i)).toBeInTheDocument();
      expect(screen.getByText(/Clarity and conciseness/i)).toBeInTheDocument();
    });
  });

  it('renders quiz result breakdown after assessment submission', async () => {
    render(<App initialEntries={['/student/quizzes/quiz-1/results/att-100']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Question Feedback & Answers Breakdown/i })).toBeInTheDocument();
      expect(screen.getAllByText(/Passed/i)[0]).toBeInTheDocument();
      expect(screen.getAllByText(/100%/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/What should be prioritized in a professional email subject line\?/i)).toBeInTheDocument();
      expect(screen.getByText(/A clear subject line ensures recipients understand urgency and content./i)).toBeInTheDocument();
    });
  });

  it('renders student progress page with milestone metrics', async () => {
    render(<App initialEntries={['/student/progress']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Learning Progress & Performance/i })).toBeInTheDocument();
      expect(screen.getByText(/Workplace Communication & Ethics/i)).toBeInTheDocument();
      expect(screen.getByText(/Course-by-Course Milestone Breakdown/i)).toBeInTheDocument();
    });
  });

  it('renders AI assistant with prompt tools and history', async () => {
    render(<App initialEntries={['/student/ai']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Academic AI Tutor/i })).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Ask an academic question or request guidance/i)).toBeInTheDocument();
      expect(screen.getByText(/Email etiquette guidelines/i)).toBeInTheDocument();
    });
  });

  it('renders student notifications page and lists notifications', async () => {
    render(<App initialEntries={['/student/notifications']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Notifications & Announcements/i })).toBeInTheDocument();
      expect(screen.getByText(/Quiz Passed with 100%!/i)).toBeInTheDocument();
      expect(screen.getByText(/Congratulations on completing Email Etiquette Knowledge Check./i)).toBeInTheDocument();
    });
  });

  it('renders student profile and settings page with update forms', async () => {
    render(<App initialEntries={['/student/profile']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Personal Profile/i })).toBeInTheDocument();
      expect(screen.getByDisplayValue(/Sam Learner/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Current Password/i)).toBeInTheDocument();
    });
  });
});
