export type Role = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';

export type ProgrammeType = 'ESDP' | 'CORPORATE' | 'TECHNICAL' | 'BOOTCAMP';
export type ProgrammeStatus = 'ACTIVE' | 'ARCHIVED' | 'UPCOMING';

export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type EnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'DROPPED';

export type ContentType = 'ARTICLE' | 'VIDEO' | 'DOCUMENT' | 'AUDIO' | 'INTERACTIVE';
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'EVALUATED' | 'TIMED_OUT';

export type NotificationType = 'SYSTEM' | 'COURSE' | 'QUIZ' | 'ANNOUNCEMENT';
export type AIRole = 'USER' | 'ASSISTANT' | 'SYSTEM';

export interface Programme {
  id: string;
  title: string;
  description: string;
  programmeType: ProgrammeType;
  status: ProgrammeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  contentType: ContentType;
  contentRef: string;
  ordering: number;
  durationMinutes?: number;
  publicationStatus: PublicationStatus;
  createdAt?: string;
  updatedAt?: string;
  isCompleted?: boolean;
}

export interface Module {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  ordering: number;
  lessons: Lesson[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  programmeId: string;
  instructorId: string;
  publicationStatus: PublicationStatus;
  programme?: Programme;
  instructor?: {
    id: string;
    name: string;
    email: string;
  };
  modules?: Module[];
  quizzes?: Quiz[];
  _count?: {
    modules?: number;
    enrollments?: number;
    quizzes?: number;
  };
  totalLessons?: number;
  completedLessons?: number;
  completionPercentage?: number;
  isEnrolled?: boolean;
  enrollmentId?: string;
  enrollment?: {
    isEnrolled?: boolean;
    hasContentAccess?: boolean;
    status?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  course: Course;
  progress?: {
    totalLessons: number;
    completedLessons: number;
    completionPercentage: number;
    isCompleted: boolean;
  };
}

export interface LessonProgress {
  id: string;
  userId: string;
  lessonId: string;
  isCompleted: boolean;
  completedAt?: string;
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  quizId: string;
  questionType: QuestionType;
  questionText: string;
  marks: number;
  ordering: number;
  options: QuestionOption[]; // sanitized for student
  answerConfig?: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  timeLimitMinutes: number;
  maxAttempts: number;
  publicationStatus: PublicationStatus;
  course?: {
    id: string;
    title: string;
  };
  questions?: Question[];
  totalQuestions?: number;
  totalMarks?: number;
  attemptsCount?: number;
  bestScore?: number;
  bestPercentage?: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  attemptNumber: number;
  score: number;
  maxScore: number;
  percentage: number;
  status: AttemptStatus;
  answers?: Record<string, string>;
  results?: Array<{
    questionId: string;
    questionText: string;
    selectedOptionId: string;
    correctOptionId?: string;
    isCorrect?: boolean;
    marksAwarded: number;
    maxMarks: number;
    explanation?: string;
  }>;
  feedback?: string;
  startedAt: string;
  submittedAt?: string;
  quiz?: {
    id: string;
    title: string;
    timeLimitMinutes: number;
    courseId: string;
    course?: {
      id: string;
      title: string;
    };
  };
}

export interface StudentProgressSummary {
  enrolledCoursesCount: number;
  completedCoursesCount: number;
  overallCompletionRate: number;
  totalLessonsCompleted: number;
  totalLessonsAvailable: number;
  quizzesAttemptedCount: number;
  averageQuizScore: number;
  courseProgress: Array<{
    courseId: string;
    courseTitle: string;
    programmeTitle?: string;
    totalLessons: number;
    completedLessons: number;
    completionPercentage: number;
    isCompleted: boolean;
    quizzesAttempted: number;
    averageQuizScore?: number;
  }>;
}

export interface AIMessage {
  id: string;
  conversationId: string;
  role: AIRole;
  content: string;
  createdAt: string;
}

export interface AIConversation {
  id: string;
  userId: string;
  courseId?: string;
  lessonId?: string;
  title: string;
  messages: AIMessage[];
  course?: {
    id: string;
    title: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PracticeQuizQuestion {
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  isPractice: boolean;
}

export interface NotificationItem {
  id: string;
  recipientId?: string;
  type: NotificationType;
  title: string;
  content: string;
  message?: string;
  isRead: boolean;
  createdAt: string;
}
