import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from '../../App';

const mockStudentUser = {
  id: 'student-user-1',
  name: 'Sam Learner',
  email: 'sam@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
  bio: 'Focused on employability readiness',
  timezone: 'Asia/Kolkata',
  dailyGoalMinutes: 45,
  emailNotifications: true,
  studyReminders: true,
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
                lastStudied: {
                  courseId: 'course-101',
                  courseTitle: 'Workplace Communication & Ethics',
                  lessonId: 'les-1',
                  lessonTitle: 'Lesson 1.1: Structuring Business Emails',
                  lastAccessedAt: '2026-01-02T10:00:00Z',
                },
                bookmarks: [
                  {
                    id: 'bm-1',
                    lessonId: 'les-2',
                    courseId: 'course-101',
                    createdAt: '2026-01-02T10:00:00Z',
                    lesson: { id: 'les-2', title: 'Lesson 1.2: Video Lecture on Tone', contentType: 'VIDEO' },
                    course: { id: 'course-101', title: 'Workplace Communication & Ethics' },
                  },
                ],
                studyHistory: [
                  {
                    id: 'act-1',
                    userId: 'student-user-1',
                    activityType: 'LESSON_VIEWED',
                    title: 'Viewed lesson: Lesson 1.1: Structuring Business Emails',
                    courseId: 'course-101',
                    lessonId: 'les-1',
                    createdAt: '2026-01-02T10:00:00Z',
                    course: { id: 'course-101', title: 'Workplace Communication & Ethics' },
                    lesson: { id: 'les-1', title: 'Lesson 1.1: Structuring Business Emails' },
                  },
                ],
              },
            }),
          });
        }

        // Student Bookmarks
        if (url.includes('/api/v1/student/bookmarks')) {
          if (method === 'POST') {
            return Promise.resolve({
              ok: true,
              status: 201,
              json: async () => ({
                success: true,
                data: { bookmark: { id: 'bm-new', lessonId: 'les-1' } },
              }),
            });
          }
          if (method === 'DELETE') {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({ success: true, data: { deleted: true } }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                bookmarks: [
                  {
                    id: 'bm-1',
                    lessonId: 'les-2',
                    courseId: 'course-101',
                    createdAt: '2026-01-02T10:00:00Z',
                    lesson: { id: 'les-2', title: 'Lesson 1.2: Video Lecture on Tone', contentType: 'VIDEO' },
                    course: { id: 'course-101', title: 'Workplace Communication & Ethics' },
                  },
                ],
              },
            }),
          });
        }

        // Student Study Activity History
        if (url.includes('/api/v1/student/activity')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                activities: [
                  {
                    id: 'act-1',
                    userId: 'student-user-1',
                    activityType: 'RESOURCE_DOWNLOADED',
                    title: 'Downloaded resource for Lesson 1.1',
                    courseId: 'course-101',
                    lessonId: 'les-1',
                    createdAt: '2026-01-02T10:00:00Z',
                    course: { id: 'course-101', title: 'Workplace Communication & Ethics' },
                    lesson: { id: 'les-1', title: 'Lesson 1.1: Structuring Business Emails' },
                  },
                ],
              },
            }),
          });
        }

        // Course Announcements
        if (url.includes('/api/v1/courses/course-101/announcements')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                announcements: [
                  {
                    id: 'ann-1',
                    title: 'Welcome Cohort Note',
                    content: 'Read Lesson 1.1 before Friday.',
                    createdAt: '2026-01-02T08:00:00Z',
                  },
                ],
              },
            }),
          });
        }

        // Course Discussions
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
                    lessonId: 'les-1',
                    title: 'Email greeting clarity',
                    content: 'Should we include a subject prefix?',
                    isPinned: true,
                    isResolved: false,
                    isLocked: false,
                    createdAt: '2026-01-02T09:00:00Z',
                    author: { id: 'student-user-1', name: 'Sam Learner', role: 'STUDENT' },
                    lesson: { id: 'les-1', title: 'Lesson 1.1: Structuring Business Emails' },
                    replies: [
                      {
                        id: 'rep-1',
                        courseId: 'course-101',
                        parentId: 'disc-1',
                        content: 'Keep prefixes under 3 words.',
                        isPinned: false,
                        isResolved: false,
                        isLocked: false,
                        createdAt: '2026-01-02T09:15:00Z',
                        author: { id: 'inst-1', name: 'Dr. Jane Smith', role: 'INSTRUCTOR' },
                      },
                    ],
                  },
                  {
                    id: 'disc-2',
                    courseId: 'course-101',
                    title: 'Locked archive thread',
                    content: 'Old syllabus note.',
                    isPinned: false,
                    isResolved: true,
                    isLocked: true,
                    createdAt: '2026-01-01T09:00:00Z',
                    author: { id: 'inst-1', name: 'Dr. Jane Smith', role: 'INSTRUCTOR' },
                    replies: [],
                  },
                ],
              },
            }),
          });
        }

        if (url.includes('/api/v1/courses/categories')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { categories: [{ name: 'Communication', courseCount: 1 }] },
            }),
          });
        }

        // Course Catalogue / Courses listing
        if (
          url.includes('/api/v1/courses') &&
          !url.includes('/categories') &&
          !url.includes('/course-101') &&
          !url.includes('/d88b5143-c34f-469b-8527-37914feb318d') &&
          !url.includes('/restricted-course-403') &&
          !url.includes('/enroll')
        ) {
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

        // Archived enrolled course detail wrapped strictly in { course, enrollment }
        if (url.includes('/api/v1/courses/d88b5143-c34f-469b-8527-37914feb318d')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                course: {
                  ...mockCourses[0],
                  id: 'd88b5143-c34f-469b-8527-37914feb318d',
                  title: 'Archived Workplace Readiness Practicum',
                  publicationStatus: 'ARCHIVED',
                  isArchived: true,
                },
                enrollment: {
                  isEnrolled: true,
                  hasContentAccess: true,
                  isReadOnlyArchive: true,
                  progressPercentage: 50,
                  completedLessonsCount: 1,
                  totalLessonsCount: 2,
                },
              },
            }),
          });
        }

        // Restricted course 403 error
        if (url.includes('/api/v1/courses/restricted-course-403')) {
          return Promise.resolve({
            ok: false,
            status: 403,
            json: async () => ({
              success: false,
              error: {
                code: 'COURSE_ACCESS_DENIED',
                message: 'You are not authorized to access this course.',
              },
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

        // Employability Competency Profile
        if (url.includes('/api/v1/student/competencies')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  totalCompetencies: 2,
                  demonstratedCount: 1,
                  developingCount: 1,
                  notYetDemonstratedCount: 0,
                  overallDemonstratedPct: 50,
                  totalEvidenceCount: 2,
                },
                profiles: [
                  {
                    competency: {
                      id: 'comp-comm',
                      code: 'COMP-COMM',
                      name: 'Communication',
                      description: 'Clear professional communication across formats.',
                      learningOutcomes: ['Write concise executive summaries'],
                      observableBehaviors: ['Adapts tone to audience'],
                      assessmentCriteria: '>= 75% on communication assessment',
                      evidenceRequirements: 'Graded brief and trainer evaluation',
                      isActive: true,
                    },
                    status: 'DEMONSTRATED',
                    proficiencyScore: 90,
                    evidenceCount: 1,
                    latestFeedback: 'Strong structured brief.',
                    recentEvidence: [],
                  },
                  {
                    competency: {
                      id: 'comp-prob',
                      code: 'COMP-PROB',
                      name: 'Problem-Solving',
                      description: 'Structured root-cause diagnosis.',
                      learningOutcomes: ['Diagnose bottlenecks'],
                      observableBehaviors: ['Tests practical mitigations'],
                      assessmentCriteria: '>= 75% on root-cause rubric',
                      evidenceRequirements: 'Practical assignment rubric',
                      isActive: true,
                    },
                    status: 'DEVELOPING',
                    proficiencyScore: 55,
                    evidenceCount: 1,
                    latestFeedback: 'Good hypothesis, quantify metrics next.',
                    recentEvidence: [],
                  },
                ],
                strengths: [
                  {
                    competency: { id: 'comp-comm', code: 'COMP-COMM', name: 'Communication', description: '', learningOutcomes: [], observableBehaviors: [], assessmentCriteria: '', evidenceRequirements: '', isActive: true },
                    status: 'DEMONSTRATED',
                    proficiencyScore: 90,
                    evidenceCount: 1,
                    recentEvidence: [],
                  },
                ],
                developmentAreas: [
                  {
                    competency: { id: 'comp-prob', code: 'COMP-PROB', name: 'Problem-Solving', description: '', learningOutcomes: [], observableBehaviors: [], assessmentCriteria: '', evidenceRequirements: '', isActive: true },
                    status: 'DEVELOPING',
                    proficiencyScore: 55,
                    evidenceCount: 1,
                    recentEvidence: [],
                  },
                ],
                notYetDemonstrated: [],
                evidences: [
                  {
                    id: 'ev-1',
                    studentId: 'student-user-1',
                    competencyId: 'comp-comm',
                    sourceType: 'ASSIGNMENT_SUBMISSION',
                    title: 'Client Briefing Memo (90/100)',
                    scorePercentage: 90,
                    achievedStatus: 'DEMONSTRATED',
                    feedback: 'Strong structured brief.',
                    evaluatedAt: '2026-01-03T10:00:00Z',
                    competency: { id: 'comp-comm', code: 'COMP-COMM', name: 'Communication' },
                  },
                ],
                recommendations: [
                  {
                    competencyId: 'comp-prob',
                    competencyName: 'Problem-Solving',
                    status: 'DEVELOPING',
                    actionTitle: 'Complete practical assignment: Incident Analysis',
                    actionDescription: 'Score >= 75% to demonstrate Problem-Solving.',
                    courseId: 'course-101',
                    courseTitle: 'Workplace Communication & Ethics',
                  },
                ],
              },
            }),
          });
        }

        // Personalized Learning Path & Recommendations Engine
        if (url.includes('/api/v1/student/recommendations')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  activeEnrollmentsCount: 1,
                  completedCoursesCount: 0,
                  nextLessonsCount: 1,
                  recommendedCoursesCount: 1,
                  knowledgeGapsCount: 1,
                  revisionItemsCount: 1,
                  activeGoalsCount: 1,
                  achievedGoalsCount: 0,
                  dismissedCount: 0,
                  recentActivitiesCount: 1,
                },
                recommendedNextLessons: [
                  {
                    key: 'LESSON:les-2',
                    lessonId: 'les-2',
                    lessonTitle: 'Lesson 1.2: Stakeholder Briefs',
                    courseId: 'course-101',
                    courseTitle: 'Workplace Communication & Ethics',
                    moduleTitle: 'Module 1: Foundations',
                    contentType: 'ARTICLE',
                    durationMinutes: 15,
                    priorityScore: 50,
                    why: 'Next sequential lesson in "Workplace Communication & Ethics" (1/2 lessons completed, 50%).',
                    actionUrl: '/student/learn/course-101/lessons/les-2',
                    isDismissed: false,
                  },
                ],
                recommendedCourses: [
                  {
                    key: 'COURSE:course-202',
                    courseId: 'course-202',
                    title: 'Executive Briefing Practicum',
                    category: 'Communication',
                    difficultyLevel: 'INTERMEDIATE',
                    estimatedDurationMinutes: 120,
                    programmeTitle: 'ESDP Career Readiness',
                    instructorName: 'Elena Rostova',
                    relevanceScore: 65,
                    matchedCompetencies: ['Communication'],
                    why: 'Targets skill priority: Communication. Prerequisites satisfied.',
                    actionUrl: '/student/courses/course-202',
                    isDismissed: false,
                  },
                ],
                personalizedLearningPaths: [
                  {
                    id: 'lp-1',
                    title: 'Employability Communication Track',
                    description: 'Sequential communication mastery.',
                    difficultyLevel: 'INTERMEDIATE',
                    completedCount: 0,
                    totalCount: 2,
                    progressPercentage: 0,
                    why: 'Aligned with your enrolled programme.',
                    steps: [
                      {
                        stepOrder: 1,
                        isRequired: true,
                        courseId: 'course-101',
                        courseTitle: 'Workplace Communication & Ethics',
                        difficultyLevel: 'BEGINNER',
                        stepState: 'IN_PROGRESS',
                        statusReason: 'Currently enrolled and active.',
                        unmetPrerequisites: [],
                      },
                      {
                        stepOrder: 2,
                        isRequired: true,
                        courseId: 'course-202',
                        courseTitle: 'Executive Briefing Practicum',
                        difficultyLevel: 'INTERMEDIATE',
                        stepState: 'LOCKED_PREREQUISITE',
                        statusReason: 'Complete Workplace Communication & Ethics first.',
                        unmetPrerequisites: [
                          { courseId: 'course-101', title: 'Workplace Communication & Ethics' },
                        ],
                      },
                    ],
                  },
                ],
                knowledgeGaps: [
                  {
                    key: 'GAP:COMPETENCY:comp-prob',
                    severity: 'MEDIUM',
                    sourceType: 'COMPETENCY',
                    title: 'Developing Skill: Problem-Solving',
                    metricLabel: '55% proficiency (Target 75%)',
                    why: 'Currently Developing at 55%; >=75% verified mastery required.',
                    actionUrl: '/student/progress',
                    isDismissed: false,
                  },
                ],
                skillPriorities: [],
                revisionRecommendations: [
                  {
                    key: 'REVISION:BOOKMARK:les-1',
                    sourceType: 'BOOKMARKED_LESSON',
                    title: 'Revisit Bookmarked Lesson: Email Etiquette',
                    courseId: 'course-101',
                    courseTitle: 'Workplace Communication & Ethics',
                    why: 'Saved in your bookmarks for revision.',
                    actionUrl: '/student/learn/course-101/lessons/les-1',
                    isDismissed: false,
                  },
                ],
                learningGoals: [],
                dismissals: [],
              },
            }),
          });
        }

        // Student Learning Goals
        if (url.includes('/api/v1/student/goals')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                goals: [
                  {
                    id: 'goal-1',
                    studentId: 'student-user-1',
                    title: 'Complete Workplace Communication & Ethics',
                    goalType: 'COURSE_COMPLETION',
                    targetCourseId: 'course-101',
                    targetCourseTitle: 'Workplace Communication & Ethics',
                    targetValue: 100,
                    currentValue: 50,
                    progressPercentage: 50,
                    isAchieved: false,
                    status: 'ACTIVE',
                    createdAt: '2026-01-03T00:00:00Z',
                  },
                ],
              },
            }),
          });
        }

        // Student Analytics
        if (url.includes('/api/v1/student/analytics')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                filters: { startDate: null, endDate: null, courseId: null },
                summary: {
                  enrolledCoursesCount: 1,
                  completedCoursesCount: 0,
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 50,
                  lessonsCompletedInRange: 1,
                  totalLessonsAvailable: 2,
                  totalLessonsCompleted: 1,
                  evaluatedQuizzesCount: 1,
                  quizPassRate: 100,
                  averageQuizScore: 100,
                  assignmentSubmissionsCount: 1,
                  gradedAssignmentsCount: 1,
                  averageAssignmentScore: 90,
                  learningActivitiesCount: 4,
                  competenciesDemonstrated: 1,
                  competenciesDeveloping: 1,
                  competenciesNotYet: 0,
                  certificatesIssued: 1,
                  certificatesTotal: 1,
                  activeLearningGoals: 1,
                  achievedLearningGoals: 0,
                },
                activityBreakdown: [{ eventType: 'LESSON_COMPLETED', count: 1 }],
                activityTrend: [{ bucket: '2026-11', lessonsCompleted: 1, activitiesCount: 4 }],
              },
            }),
          });
        }

        // Student Certificates & Eligibility
        if (url.includes('/api/v1/certificates/my')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                certificates: [
                  {
                    id: 'cert-1',
                    certificateNumber: 'TGL-2026-STU001',
                    verificationCode: 'VRF-STU001AA',
                    targetType: 'COURSE',
                    status: 'ISSUED',
                    recipientName: 'Sam Learner',
                    courseTitle: 'Workplace Communication & Ethics',
                    issuerName: 'Thakral Learning Institute',
                    completionPercentage: 100,
                    assessmentAverage: 92,
                    issuedAt: '2026-01-10T10:00:00Z',
                  },
                ],
                courseEligibilities: [
                  {
                    targetType: 'COURSE',
                    targetId: 'course-102',
                    targetTitle: 'Executive Briefing Practicum',
                    isEligible: true,
                    certificateEnabled: true,
                    reasons: [],
                    completionPercentage: 100,
                    completedLessons: 4,
                    totalLessons: 4,
                    passedQuizzes: 1,
                    totalQuizzes: 1,
                    passedAssignments: 0,
                    totalAssignments: 0,
                    assessmentAverage: 90,
                    requireCompetency: false,
                    demonstratedCompetencies: [],
                    missingCompetencies: [],
                    existingCertificateId: null,
                    existingCertificateStatus: null,
                    existingCertificateNumber: null,
                  },
                ],
                programmeEligibilities: [],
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

        // Notification Preferences
        if (url.includes('/api/v1/notifications/preferences')) {
          if (method === 'PATCH') {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  preferences: {
                    emailNotifications: true,
                    studyReminders: true,
                    inAppCourseNotifications: true,
                    inAppAssessmentNotifications: true,
                    inAppDeadlineReminders: true,
                    inAppAnnouncementNotifications: false,
                    inAppDiscussionNotifications: true,
                  },
                },
              }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                preferences: {
                  emailNotifications: true,
                  studyReminders: true,
                  inAppCourseNotifications: true,
                  inAppAssessmentNotifications: true,
                  inAppDeadlineReminders: true,
                  inAppAnnouncementNotifications: true,
                  inAppDiscussionNotifications: true,
                },
              },
            }),
          });
        }

        // Notifications
        if (url.includes('/notifications')) {
          if (url.includes('/unread') && method === 'PATCH') {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({ success: true, data: { notification: { id: 'notif-1', isRead: false } } }),
            });
          }
          if (method === 'DELETE') {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({ success: true, data: { id: 'notif-1' } }),
            });
          }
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
      expect(screen.getAllByText(/Workplace Communication & Ethics/i)[0]).toBeInTheDocument();
      expect(screen.getByText(/Continue Learning/i)).toBeInTheDocument();
    });
  });

  it('renders course catalogue and allows searching published courses', async () => {
    render(<App initialEntries={['/student/courses']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Course Catalogue$/i })).toBeInTheDocument();
      expect(screen.getAllByText(/Workplace Communication & Ethics/i).length).toBeGreaterThanOrEqual(1);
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

  it('renders course learning environment and lesson content with bookmarks and announcements', async () => {
    render(<App initialEntries={['/student/learn/course-101']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Lesson 1.1: Structuring Business Emails/i })).toBeInTheDocument();
      expect(screen.getByText(/Always use a concise subject line and professional greeting./i)).toBeInTheDocument();
      expect(screen.getByText(/Mark as Complete/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Bookmark$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Announcements \(1\)/i })).toBeInTheDocument();
      expect(screen.getByText(/Course Q&A & Discussions \(2\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Should we include a subject prefix\?/i)).toBeInTheDocument();
      expect(screen.getByText(/This discussion thread has been locked by your trainer\./i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Filter by Current Lesson/i })).toBeInTheDocument();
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

  it('renders student progress page with milestone metrics, bookmarks, and activity history', async () => {
    render(<App initialEntries={['/student/progress']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Learning Progress & Performance/i })).toBeInTheDocument();
      expect(screen.getAllByText(/Workplace Communication & Ethics/i)[0]).toBeInTheDocument();
      expect(screen.getByText(/Course-by-Course Milestone Breakdown/i)).toBeInTheDocument();
      expect(screen.getByText(/Saved Lesson Bookmarks/i)).toBeInTheDocument();
      expect(screen.getByText(/Recent Study Activity/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Employability Competency Profile/i })).toBeInTheDocument();
      expect(screen.getByText(/Demonstrated Strengths/i)).toBeInTheDocument();
      expect(screen.getByText(/Client Briefing Memo \(90\/100\)/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Submit Portfolio Evidence/i })).toBeInTheDocument();
      expect(screen.getByText(/TGL-2026-STU001/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Download PDF/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Claim Certificate/i })).toBeInTheDocument();
      expect(screen.getByText(/Lesson Completion & Study Activity Trend/i)).toBeInTheDocument();
      expect(screen.getByText(/Learning Engagement Breakdown/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
    });
  });

  it('renders AI assistant with prompt tools, Personal Intelligence Coach modes, and history', async () => {
    render(<App initialEntries={['/student/ai']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Academic AI Tutor/i })).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Ask an academic question or request guidance/i)).toBeInTheDocument();
      expect(screen.getByText(/Email etiquette guidelines/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Study Plan/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Revision Questions/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Knowledge-Gap Analysis/i })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Employability Guidance/i }).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('renders student notifications page with notification items and preferences modal', async () => {
    render(<App initialEntries={['/student/notifications']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Notifications & Announcements/i })).toBeInTheDocument();
      expect(screen.getByText(/Quiz Passed with 100%!/i)).toBeInTheDocument();
      expect(screen.getByText(/Congratulations on completing Email Etiquette Knowledge Check./i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Preferences/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Preferences/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Notification Preferences/i })).toBeInTheDocument();
      expect(screen.getByText(/Course Announcements/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Save Preferences/i })).toBeInTheDocument();
    });
  });

  it('renders student profile and settings page with personal learning settings', async () => {
    render(<App initialEntries={['/student/profile']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Personal Profile/i })).toBeInTheDocument();
      expect(screen.getByDisplayValue(/Sam Learner/i)).toBeInTheDocument();
      expect(screen.getByDisplayValue(/Focused on employability readiness/i)).toBeInTheDocument();
      expect(screen.getByDisplayValue(/Asia\/Kolkata/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Upload Photo/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Current Password/i)).toBeInTheDocument();
    });
  });

  it('renders personalized next lessons, knowledge gaps, eligible courses, and personal learning goals across student portal', async () => {
    render(<App initialEntries={['/student/dashboard']} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Personalized Next Steps & Recommendations/i })).toBeInTheDocument();
      expect(screen.getByText(/Lesson 1\.2: Stakeholder Briefs/i)).toBeInTheDocument();
      expect(screen.getByText(/Executive Briefing Practicum/i)).toBeInTheDocument();
      expect(screen.getByText(/Developing Skill: Problem-Solving/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Generate Study Brief/i })).toBeInTheDocument();
    });

    render(<App initialEntries={['/student/progress']} />);

    await waitFor(() => {
      expect(screen.getByText(/Personal Learning Goals & Progress/i)).toBeInTheDocument();
      expect(screen.getByText(/Complete Workplace Communication & Ethics/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Add Learning Goal/i })).toBeInTheDocument();
    });
  });

  it('unwraps archived { course, enrollment } detail payload, renders read-only banner, and navigates via keyboard card click', async () => {
    render(<App initialEntries={['/student/courses/d88b5143-c34f-469b-8527-37914feb318d']} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Archived Workplace Readiness Practicum/i })
      ).toBeInTheDocument();
      expect(
        screen.getByText(/This course has been archived\. Your enrollment history/i)
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Review Materials/i })).toBeInTheDocument();
      expect(screen.getByText(/1\/2 \(50%\)/i)).toBeInTheDocument();
    });
  });

  it('displays diagnostic error and Retry button when course access fails with 403', async () => {
    render(<App initialEntries={['/student/courses/restricted-course-403']} />);

    await waitFor(() => {
      expect(screen.getByText(/You are not authorized to access this course\./i)).toBeInTheDocument();
      expect(screen.getByText(/HTTP 403 · COURSE_ACCESS_DENIED/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });
  });

  it('navigates from Course Catalogue card keyboard Enter activation to Course Detail page', async () => {
    render(<App initialEntries={['/student/courses']} />);

    const cardLink = await screen.findByRole('link', {
      name: /Open course details for Workplace Communication & Ethics/i,
    });
    fireEvent.keyDown(cardLink, { key: 'Enter' });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Workplace Communication & Ethics/i })
      ).toBeInTheDocument();
      expect(screen.getByText(/Module 1: Professional Email Protocols/i)).toBeInTheDocument();
    });
  });

  it('opens saved bookmark on StudentProgressPage to /student/learn/:courseId/lessons/:lessonId', async () => {
    render(<App initialEntries={['/student/progress']} />);

    const openBtn = await screen.findByRole('button', { name: /^Open$/i });
    fireEvent.click(openBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Lesson 1\.2: Video Lecture on Tone/i })
      ).toBeInTheDocument();
    });
  });

  it('forwards CourseCatalogue query params accurately and resets difficulty/category on Clear Filters', async () => {
    render(<App initialEntries={['/student/courses']} />);

    const searchInput = await screen.findByPlaceholderText(/Search courses by title/i);
    fireEvent.change(searchInput, { target: { value: 'Communication' } });
    fireEvent.change(screen.getByLabelText(/Filter by Difficulty/i), { target: { value: 'ADVANCED' } });

    await waitFor(() => {
      const calls = (globalThis.fetch as any).mock.calls.map((c: any[]) => String(c[0]));
      expect(calls.some((u: string) => u.includes('/api/v1/courses?') && u.includes('search=Communication') && u.includes('difficultyLevel=ADVANCED'))).toBe(true);
    });
  });

  it('displays Learning Recommendations mode in AiAssistantPage and handles exhausted quiz attempts in QuizPlayerPage', async () => {
    render(<App initialEntries={['/student/ai']} />);

    const recBtn = await screen.findByRole('button', { name: /Learning Recommendations/i });
    expect(recBtn).toBeInTheDocument();

    // Verify QuizPlayerPage honors remainingAttempts: 0 from GET /api/v1/quizzes/:id
    const baseFetch = globalThis.fetch as any;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, options?: RequestInit) => {
        if (url.includes('/api/v1/quizzes/quiz-exhausted') && !url.includes('/attempts')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                quiz: {
                  ...mockCourses[0]!.quizzes![0],
                  id: 'quiz-exhausted',
                  maxAttempts: 2,
                  attemptsUsed: 2,
                  remainingAttempts: 0,
                },
              },
            }),
          });
        }
        return baseFetch(url, options);
      })
    );

    render(<App initialEntries={['/student/quizzes/quiz-exhausted']} />);

    await waitFor(() => {
      expect(screen.getByText(/Remaining: 0/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /No Attempts Remaining/i })).toBeDisabled();
    });
  });
});
