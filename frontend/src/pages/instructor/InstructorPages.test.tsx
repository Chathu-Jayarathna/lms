import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from '../../App';

const mockInstructorUser = {
  id: 'inst-user-1',
  name: 'Marcus Vance',
  email: 'marcus.instructor@tgl.local',
  role: 'INSTRUCTOR',
  accountStatus: 'ACTIVE',
};

const mockProgrammes = [
  { id: 'prog-1', title: 'Vocational Engineering', programmeType: 'TECHNICAL', status: 'ACTIVE' },
  { id: 'prog-2', title: 'Workplace Employability', programmeType: 'ESDP', status: 'ACTIVE' },
];

const mockAssignedCourses = [
  {
    id: 'course-101',
    title: 'Workplace Ethics & Communication',
    description: 'Practical training on professional standards, ethics, and communication in industry.',
    programmeId: 'prog-2',
    instructorId: 'inst-user-1',
    publicationStatus: 'PUBLISHED',
    programme: mockProgrammes[1],
    instructor: mockInstructorUser,
    _count: { modules: 2, enrollments: 12, quizzes: 1 },
    modules: [
      {
        id: 'mod-1',
        courseId: 'course-101',
        title: 'Module 1: Professional Communication Protocols',
        description: 'Foundations of workplace communications',
        ordering: 1,
        lessons: [
          {
            id: 'les-1',
            moduleId: 'mod-1',
            title: 'Lesson 1.1: Business Writing',
            contentType: 'ARTICLE',
            contentRef: 'Draft concise emails with clear greetings and objectives.',
            durationMinutes: 20,
            publicationStatus: 'PUBLISHED',
            ordering: 1,
          },
        ],
      },
      {
        id: 'mod-2',
        courseId: 'course-101',
        title: 'Module 2: Ethics in Decision Making',
        ordering: 2,
        lessons: [],
      },
    ],
    quizzes: [
      {
        id: 'quiz-1',
        courseId: 'course-101',
        title: 'Business Writing Assessment',
        instructions: 'Test your understanding of executive email standards.',
        timeLimitMinutes: 15,
        maxAttempts: 3,
        publicationStatus: 'PUBLISHED',
        totalQuestions: 1,
        questions: [
          {
            id: 'q-1',
            quizId: 'quiz-1',
            questionText: 'What is the most effective subject line style?',
            questionType: 'MULTIPLE_CHOICE',
            marks: 5,
            ordering: 1,
            options: ['Concise and descriptive', 'Vague and informal'],
            answerConfig: JSON.stringify({
              options: ['Concise and descriptive', 'Vague and informal'],
              correctAnswers: ['Concise and descriptive'],
              explanation: 'Concise subject lines help recipients prioritize emails quickly.',
            }),
          },
        ],
      },
    ],
  },
];

describe('Instructor Workspace & Authorization Boundaries Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, options?: any) => {
        const method = options?.method || 'GET';

        // 1. Authenticated session
        if (url.includes('/api/v1/auth/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { user: mockInstructorUser } }),
          });
        }

        // 2. Instructor Dashboard
        if (url.includes('/api/v1/instructor/dashboard')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                overview: {
                  assignedCoursesCount: 1,
                  totalEnrollmentsCount: 12,
                  uniqueStudentsCount: 12,
                  activeEnrollmentsCount: 10,
                  completedEnrollmentsCount: 2,
                  averageCourseCompletion: 68,
                  totalQuizzesCount: 1,
                  totalEvaluatedSubmissions: 15,
                  classAverageQuizScore: 85,
                },
                courses: [
                  {
                    courseId: 'course-101',
                    title: 'Workplace Ethics & Communication',
                    publicationStatus: 'PUBLISHED',
                    totalStudents: 12,
                    activeStudents: 10,
                    completedStudents: 2,
                    totalLessons: 2,
                    averageCompletionPercentage: 68,
                  },
                ],
                learnersNeedingSupport: [
                  {
                    studentId: 'stud-1',
                    studentName: 'Alex Mercer',
                    studentEmail: 'alex@tgl.local',
                    courseId: 'course-101',
                    courseTitle: 'Workplace Ethics & Communication',
                    progressPercentage: 25,
                    reason: 'LOW_PROGRESS: Course progress is currently at 25% (below 50% threshold).',
                  },
                ],
              },
            }),
          });
        }

        // 3. Instructor Assigned Courses list
        if (url.includes('/api/v1/instructor/courses') && !url.includes('/progress') && !url.includes('/report') && !url.includes('/competencies')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                courses: mockAssignedCourses,
                totalCount: 1,
              },
            }),
          });
        }

        // 3b. Individual Student Report (Phase 8)
        if (url.includes('/api/v1/instructor/courses/course-101/students/') && url.includes('/report')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                report: {
                  course: { id: 'course-101', title: 'Workplace Ethics & Communication' },
                  student: { id: 'stud-1', name: 'Alex Mercer', email: 'alex@tgl.local', accountStatus: 'ACTIVE' },
                  enrollment: { status: 'ACTIVE', enrolledAt: '2026-01-01T00:00:00Z' },
                  summary: {
                    totalPublishedLessons: 2,
                    completedLessonsCount: 1,
                    progressPercentage: 50,
                    quizAttemptsCount: 1,
                    assignmentsSubmittedCount: 1,
                    attendanceCount: 1,
                    presentCount: 1,
                  },
                  lessons: [
                    { lessonId: 'les-1', title: 'Lesson 1.1: Business Writing', moduleTitle: 'Module 1', isCompleted: true, viewCount: 2 },
                  ],
                  quizAttempts: [],
                  assignmentSubmissions: [
                    {
                      id: 'sub-1',
                      status: 'GRADED',
                      score: 92,
                      feedback: 'Clear executive tone.',
                      submittedAt: '2026-01-02T00:00:00Z',
                      assignment: { id: 'ass-1', title: 'Business Email Portfolio Task', maxScore: 100 },
                    },
                  ],
                  attendance: [],
                },
              },
            }),
          });
        }

        // 4. Unauthorized Course Access Guard (403 Forbidden check)
        if (url.includes('/api/v1/courses/unauthorized-course-999')) {
          return Promise.resolve({
            ok: false,
            status: 403,
            json: async () => ({
              success: false,
              message: 'You do not have permission to manage this course.',
              code: 'FORBIDDEN_RESOURCE',
            }),
          });
        }

        // 5. Authorized Course detail
        if (url.includes('/api/v1/courses/course-101/enrollments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                enrollments: [
                  {
                    id: 'enr-1',
                    userId: 'stud-1',
                    courseId: 'course-101',
                    status: 'ACTIVE',
                    enrolledAt: '2026-01-01T00:00:00Z',
                    user: { id: 'stud-1', name: 'Alex Mercer', email: 'alex@tgl.local' },
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/quizzes') && method === 'GET') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                quizzes: mockAssignedCourses[0]!.quizzes!,
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/modules') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                module: {
                  id: 'mod-3',
                  courseId: 'course-101',
                  title: 'Module 3: Conflict Resolution',
                  ordering: 3,
                },
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/assignments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                assignments: [
                  {
                    id: 'ass-1',
                    courseId: 'course-101',
                    title: 'Business Email Portfolio Task',
                    instructions: 'Draft a professional escalation email.',
                    maxScore: 100,
                    allowFileSubmission: true,
                    status: 'PUBLISHED',
                    pendingReviewCount: 1,
                    createdAt: '2026-01-02T00:00:00Z',
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/rubrics')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                rubrics: [
                  {
                    id: 'rub-1',
                    courseId: 'course-101',
                    title: 'Communication Clarity Rubric',
                    maxScore: 100,
                    criteria: [
                      { id: 'crit-1', rubricId: 'rub-1', title: 'Tone & Etiquette', maxPoints: 50, ordering: 0 },
                      { id: 'crit-2', rubricId: 'rub-1', title: 'Conciseness', maxPoints: 50, ordering: 1 },
                    ],
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/discussions')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                discussions: [
                  {
                    id: 'disc-1',
                    courseId: 'course-101',
                    title: 'Email Greeting Best Practices',
                    content: 'Should we always use Dear when addressing senior leadership?',
                    isPinned: true,
                    isResolved: false,
                    isLocked: false,
                    createdAt: '2026-01-02T00:00:00Z',
                    author: { id: 'student-1', name: 'Alex Mercer', role: 'STUDENT' },
                    replies: [],
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101/sessions')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                sessions: [
                  {
                    id: 'sess-1',
                    courseId: 'course-101',
                    title: 'Live Communication Lab',
                    scheduledStart: '2026-12-12T10:00:00Z',
                    scheduledEnd: '2026-12-12T11:30:00Z',
                    location: 'Room B',
                    meetingLink: 'https://meet.example.com/lab-1',
                    attendanceRecords: [],
                  },
                ],
              },
            }),
          });
        }

    if (url.includes('/api/v1/courses/course-101/versions')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                courseId: 'course-101',
                currentVersion: 1,
                versions: [
                  {
                    id: 'ver-1',
                    courseId: 'course-101',
                    versionNumber: 1,
                    title: 'Workplace Ethics & Communication',
                    summaryNote: 'Initial approved baseline',
                    snapshotJson: JSON.stringify({ publicationStatus: 'PUBLISHED', modulesCount: 2 }),
                    createdAt: '2026-12-01T10:00:00Z',
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/course-101')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: mockAssignedCourses[0],
              },
            }),
          });
        }

        // 6. Programmes list
        if (url.includes('/api/v1/programmes')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                programmes: mockProgrammes,
              },
            }),
          });
        }

        // 7. Course Progress for instructor
        if (url.includes('/api/v1/instructor/courses/course-101/progress')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: {
                  id: 'course-101',
                  title: 'Workplace Ethics & Communication',
                  totalPublishedLessons: 2,
                },
                overview: {
                  totalStudents: 12,
                  activeStudents: 10,
                  completedStudents: 2,
                  averageCompletionPercentage: 68,
                },
                pagination: { page: 1, limit: 20, totalCount: 1, totalPages: 1 },
                students: [
                  {
                    studentId: 'stud-1',
                    name: 'Alex Mercer',
                    email: 'alex@tgl.local',
                    enrollmentStatus: 'ACTIVE',
                    enrolledAt: '2026-01-01T00:00:00Z',
                    completedLessonsCount: 1,
                    totalLessonsCount: 2,
                    progressPercentage: 50,
                    quizzesEvaluatedCount: 1,
                    needsSupport: true,
                    supportReason: 'Low course completion (50%).',
                  },
                ],
              },
            }),
          });
        }

        // 8. Single Quiz detail
        if (url.includes('/api/v1/quizzes/quiz-1') && !url.includes('/results')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                quiz: mockAssignedCourses[0]!.quizzes![0],
              },
            }),
          });
        }

        // 9. AI Generate Quiz Questions
        if (url.includes('/api/v1/ai/generate-quiz')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                questions: [
                  {
                    questionText: 'When responding to client grievances, what should be the primary objective?',
                    options: [
                      'Acknowledge concern and outline resolution steps',
                      'Defend organizational policy aggressively',
                    ],
                    correctAnswer: 'Acknowledge concern and outline resolution steps',
                    explanation: 'Active de-escalation prioritizes empathy and actionable recovery.',
                    isPractice: true,
                  },
                ],
              },
            }),
          });
        }

        // 10. Instructor Quiz Results
        if (url.includes('/api/v1/instructor/quizzes/quiz-1/results')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                quiz: {
                  id: 'quiz-1',
                  title: 'Business Writing Assessment',
                  courseId: 'course-101',
                  courseTitle: 'Workplace Ethics & Communication',
                  timeLimitMinutes: 15,
                  maxAttempts: 3,
                },
                analytics: {
                  totalAttempts: 15,
                  evaluatedCount: 15,
                  averageScore: 85,
                  passedCount: 14,
                  passRate: 93,
                },
                attempts: [
                  {
                    id: 'att-100',
                    quizId: 'quiz-1',
                    studentId: 'stud-1',
                    attemptNumber: 1,
                    score: 5,
                    maxScore: 5,
                    percentage: 100,
                    status: 'EVALUATED',
                    startedAt: '2026-01-02T10:00:00Z',
                    submittedAt: '2026-01-02T10:10:00Z',
                    student: { id: 'stud-1', name: 'Alex Mercer', email: 'alex@tgl.local' },
                  },
                ],
              },
            }),
          });
        }

        // Trainer student course competencies
        if (url.includes('/api/v1/instructor/courses/course-101/students/stud-1/competencies')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                courseProfiles: [
                  {
                    competency: {
                      id: 'comp-comm',
                      code: 'COMP-COMM',
                      name: 'Communication',
                      description: 'Professional communication.',
                      learningOutcomes: [],
                      observableBehaviors: [],
                      assessmentCriteria: '',
                      evidenceRequirements: '',
                      isActive: true,
                    },
                    status: 'DEMONSTRATED',
                    proficiencyScore: 88,
                    evidenceCount: 1,
                    recentEvidence: [],
                  },
                ],
              },
            }),
          });
        }

        // 11. Add question to quiz
        if (url.includes('/api/v1/quizzes/quiz-1/questions') && method === 'POST') {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                question: {
                  id: 'q-new-1',
                  quizId: 'quiz-1',
                  questionText: 'What is tone of voice in customer emails?',
                  marks: 5,
                },
              },
            }),
          });
        }

        if (url.includes('/api/v1/instructor/analytics')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                filters: { startDate: null, endDate: null, courseId: null, programmeId: null },
                overview: {
                  coursesCount: 1,
                  totalEnrollments: 18,
                  activeEnrollments: 12,
                  completedEnrollments: 6,
                  droppedEnrollments: 0,
                  uniqueStudents: 18,
                  averageCourseCompletion: 68,
                  totalPublishedLessons: 8,
                  lessonsCompletedInRange: 64,
                  participationEvents: 112,
                  activeParticipatingStudents: 15,
                  discussionPostsCount: 9,
                  attendancePresentCount: 14,
                  attendanceTotalRecords: 16,
                  assignmentTotalCount: 2,
                  assignmentSubmissionsCount: 14,
                  gradedAssignmentsCount: 11,
                  pendingAssignmentGradingCount: 3,
                  pendingQuizGradingCount: 2,
                  totalPendingGradingWorkload: 5,
                  evaluatedQuizAttemptsCount: 16,
                  averageQuizScore: 81.5,
                  quizPassRate: 88,
                  averageAssignmentScore: 84,
                  competencyDemonstratedCount: 10,
                  competencyDevelopingCount: 6,
                  competencyNotYetCount: 2,
                  certificatesIssuedCount: 5,
                },
                attendanceBreakdown: [{ status: 'PRESENT', count: 14 }],
                enrollmentTrend: [{ bucket: '2026-11', enrollments: 10, completions: 4 }],
                courseBreakdown: [
                  {
                    courseId: 'course-101',
                    title: 'Workplace Ethics & Communication',
                    programmeTitle: 'Professional Readiness',
                    publicationStatus: 'PUBLISHED',
                    totalLessons: 8,
                    totalEnrollments: 18,
                    activeEnrollments: 12,
                    completedEnrollments: 6,
                    averageCompletionPercentage: 68,
                    averageQuizScore: 81.5,
                    assignmentSubmissionsCount: 14,
                    pendingGradingCount: 5,
                    participationEvents: 112,
                    certificatesIssued: 5,
                  },
                ],
              },
            }),
          });
        }

        // Default OK response
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: {} }),
        });
      })
    );
  });

  it('renders instructor dashboard with real metrics, assigned courses, and academic support alerts', async () => {
    render(<App initialEntries={['/instructor/dashboard']} />);
    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Marcus Vance!/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Alex Mercer/i)).toBeInTheDocument();
    expect(screen.getByText(/LOW_PROGRESS: Course progress is currently at 25%/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Workplace Ethics & Communication/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/68%/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders assigned courses portfolio with status filters and action triggers', async () => {
    render(<App initialEntries={['/instructor/courses']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Assigned Courses$/i })).toBeInTheDocument();
      expect(screen.getByText(/Workplace Ethics & Communication/i)).toBeInTheDocument();
      expect(screen.getByText(/Manage Curriculum/i)).toBeInTheDocument();
      expect(screen.getByText(/Enrolled Learners/i)).toBeInTheDocument();
    });
  });

  it('renders course creation editor and validates required fields', async () => {
    render(<App initialEntries={['/instructor/courses/new']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Create New Vocational Course/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Course Title/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Training Programme Classification/i)).toBeInTheDocument();
    });

    // Submit empty to verify frontend validation
    fireEvent.click(screen.getByRole('button', { name: /Save as Draft/i }));

    await waitFor(() => {
      expect(screen.getByText(/Course title is required/i)).toBeInTheDocument();
    });
  });

  it('strictly enforces authorization guard preventing instructors from editing unassigned courses', async () => {
    render(<App initialEntries={['/instructor/courses/unauthorized-course-999/edit']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Access Denied: Course Authorization Guard/i })).toBeInTheDocument();
      expect(
        screen.getByText(/You do not have permission to view or modify this course/i)
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Return to Assigned Courses/i })).toBeInTheDocument();
    });
  });

  it('renders curriculum management environment with module and lesson listings', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/curriculum']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Curriculum Manager$/i })).toBeInTheDocument();
      expect(screen.getByText(/Module 1: Professional Communication Protocols/i)).toBeInTheDocument();
      expect(screen.getByText(/Lesson 1.1: Business Writing/i)).toBeInTheDocument();
      expect(screen.getByText(/20 mins/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Add Module/i })).toBeInTheDocument();
    });
  });

  it('renders enrolled students roster for assigned course', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/students']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Enrolled Learners Roster/i })).toBeInTheDocument();
      expect(screen.getByText(/Alex Mercer/i)).toBeInTheDocument();
      expect(screen.getByText(/alex@tgl.local/i)).toBeInTheDocument();
      expect(screen.getAllByText(/ACTIVE/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('renders student progress overview with milestone completion analytics', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/progress']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Student Progress & Completion/i })).toBeInTheDocument();
      expect(screen.getByText(/Alex Mercer/i)).toBeInTheDocument();
      expect(screen.getByText(/1 \/ 2/i)).toBeInTheDocument();
      expect(screen.getAllByText(/50%/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Low course completion \(50%\)\./i)).toBeInTheDocument();
    });
  });

  it('renders course quizzes and assessment settings', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/quizzes']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Course Assessments & Quizzes/i })).toBeInTheDocument();
      expect(screen.getByText(/Business Writing Assessment/i)).toBeInTheDocument();
      expect(screen.getByText(/15 Minutes/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Manage Questions/i })).toBeInTheDocument();
    });
  });

  it('renders question bank and supports AI practice question generation review workflow', async () => {
    render(<App initialEntries={['/instructor/quizzes/quiz-1/questions']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Question Bank & Ordering/i })).toBeInTheDocument();
      expect(screen.getByText(/What is the most effective subject line style\?/i)).toBeInTheDocument();
      expect(screen.getByText(/Concise and descriptive/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Generate with AI/i })).toBeInTheDocument();
    });

    // Open AI Generation modal
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /AI Assessment Question Generator/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Generate \(3\)/i })).toBeInTheDocument();
    });

    // Click Generate
    fireEvent.click(screen.getByRole('button', { name: /Generate \(3\)/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/When responding to client grievances, what should be the primary objective\?/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/Acknowledge concern and outline resolution steps/i)).toBeInTheDocument();
      expect(screen.getByText(/Add Selected \(1\) to Quiz/i)).toBeInTheDocument();
    });
  });

  it('renders quiz results and student attempt submission review', async () => {
    render(<App initialEntries={['/instructor/quizzes/quiz-1/results']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Assessment Results & Attempts/i })).toBeInTheDocument();
      expect(screen.getAllByText(/85%/i)[0]).toBeInTheDocument();
      expect(screen.getByText(/Alex Mercer/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Passed/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('button', { name: /Inspect/i })).toBeInTheDocument();
    });
  });

  it('renders instructor portfolio gradebook and live trainer analytics views', async () => {
    render(<App initialEntries={['/instructor/progress']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Student Gradebook & Trainer Analytics/i })).toBeInTheDocument();
      expect(screen.getAllByText(/Workplace Ethics & Communication/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('button', { name: /Inspect Progress/i })).toBeInTheDocument();
      expect(screen.getByText(/^Grading Workload$/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Competency Outcomes/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Export Analytics CSV/i })).toBeInTheDocument();
    });
  });

  it('renders rich course metadata controls on course editor page', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/edit']} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Course Category/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Difficulty Level/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Course Visibility/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Enrollment Settings/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Submit for Approval/i })).toBeInTheDocument();
    });
  });

  it('renders Course Teaching Hub with assignments, rubrics, discussions, and training sessions tabs', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/hub']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Teaching Hub/i })).toBeInTheDocument();
      expect(screen.getByText(/Business Email Portfolio Task/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Rubrics \(1\)/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Discussions \(1\)/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Schedules & Attendance \(1\)/i })).toBeInTheDocument();
    });
  });

  it('opens Individual Student Report modal from enrolled learners roster', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/students']} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Report$/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Report$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Individual Student Report — Alex Mercer/i)).toBeInTheDocument();
      expect(screen.getByText(/Clear executive tone\./i)).toBeInTheDocument();
      expect(screen.getByText(/Employability Competency Assessment/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Save Evaluation/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
    });
  });

  it('navigates from Instructor Courses Preview button to /instructor/courses/:courseId/preview', async () => {
    render(<App initialEntries={['/instructor/courses']} />);

    const previewBtn = await screen.findByRole('button', { name: /Preview/i });
    fireEvent.click(previewBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Back to Assigned Courses/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Workplace Ethics & Communication/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Manage Curriculum/i })).toBeInTheDocument();
    });
  });

  it('renders meeting link in CourseTeachingHubPage, Version History in CourseEditorPage, and permits saving LONG_ANSWER in QuizQuestionsPage', async () => {
    render(<App initialEntries={['/instructor/courses/course-101/hub']} />);

    const sessionsTab = await screen.findByRole('button', { name: /Schedules & Attendance \(1\)/i });
    fireEvent.click(sessionsTab);

    await waitFor(() => {
      const link = screen.getByRole('link', { name: /Join Online Session/i });
      expect(link).toHaveAttribute('href', 'https://meet.example.com/lab-1');
    });

    render(<App initialEntries={['/instructor/courses/course-101/edit']} />);
    const versionsBtn = await screen.findByRole('button', { name: /Versions \(v1\)/i });
    fireEvent.click(versionsBtn);

    await waitFor(() => {
      expect(screen.getByText(/Version History: Workplace Ethics & Communication/i)).toBeInTheDocument();
      expect(screen.getByText(/Initial approved baseline/i)).toBeInTheDocument();
    });

    render(<App initialEntries={['/instructor/quizzes/quiz-1/questions']} />);
    const addBtn = await screen.findByRole('button', { name: /Add Question/i });
    fireEvent.click(addBtn);

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0]!, { target: { value: 'LONG_ANSWER' } });
    fireEvent.change(screen.getByPlaceholderText(/Write the assessment question prompt clearly/i), {
      target: { value: 'Reflect on a workplace conflict you resolved.' },
    });

    const saveBtns = screen.getAllByRole('button', { name: /Add Question/i });
    expect(saveBtns[saveBtns.length - 1]).not.toBeDisabled();
  });
});
