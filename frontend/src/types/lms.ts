export type Role = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';

export type ProgrammeType = 'ESDP' | 'CORPORATE' | 'GOVERNMENT' | 'PROFESSIONAL';
export type ProgrammeStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type ProgrammeEnrollmentStatus = 'NOT_ENROLLED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ProgrammeEnrollmentHistoryItem {
  id: string;
  programmeEnrollmentId: string;
  action: string;
  fromStatus?: string | null;
  toStatus: ProgrammeEnrollmentStatus;
  actorId?: string | null;
  actor?: { id: string; name: string; email?: string; role?: Role } | null;
  reason?: string | null;
  createdAt: string;
}

export interface ProgrammeEnrollmentItem {
  id: string | null;
  studentId?: string;
  programmeId?: string;
  status: ProgrammeEnrollmentStatus;
  statusLabel: string;
  requestNotes?: string | null;
  requestedAt?: string | null;
  reviewedById?: string | null;
  reviewedBy?: { id: string; name: string; email?: string } | null;
  reviewedAt?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  submissionCount?: number;
  student?: {
    id: string;
    name: string;
    email: string;
    accountStatus?: AccountStatus;
    createdAt?: string;
  };
  programme?: Partial<Programme>;
  history?: ProgrammeEnrollmentHistoryItem[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type EnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'DROPPED';

export type ContentType = 'ARTICLE' | 'VIDEO' | 'DOCUMENT' | 'LINK';
export type QuestionType =
  | 'MULTIPLE_CHOICE'
  | 'MULTIPLE_SELECT'
  | 'SINGLE_CHOICE'
  | 'TRUE_FALSE'
  | 'SHORT_ANSWER'
  | 'LONG_ANSWER';
export type AssessmentType = 'TIMED_QUIZ' | 'EXAMINATION' | 'PRACTICE';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'EVALUATED' | 'TIMED_OUT';

export type NotificationType = 'SYSTEM' | 'COURSE' | 'QUIZ' | 'ANNOUNCEMENT';
export type AIRole = 'USER' | 'ASSISTANT' | 'SYSTEM';
export type TrainerApprovalStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type CohortType = 'COHORT' | 'BATCH' | 'TRAINING_GROUP';
export type CohortStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type CohortMemberStatus = 'ACTIVE' | 'COMPLETED' | 'WITHDRAWN';
export type TrainerAssignmentRole = 'LEAD_TRAINER' | 'CO_TRAINER' | 'MENTOR';
export type DifficultyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type CourseVisibility = 'PUBLIC' | 'ENROLLED_ONLY' | 'COHORT_ONLY' | 'PRIVATE';
export type EnrollmentMode = 'SELF_ENROLL' | 'ADMIN_ONLY' | 'COHORT_RESTRICTED' | 'CLOSED';
export type CourseApprovalStatus = 'NONE' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED';

export type CourseLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'REVISION_REQUIRED'
  | 'UNPUBLISHED'
  | 'ARCHIVED';

export interface CourseReviewHistoryEntry {
  id: string;
  courseId: string;
  actorId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  fromApprovalStatus: CourseApprovalStatus;
  toApprovalStatus: CourseApprovalStatus;
  fromPublicationStatus: PublicationStatus;
  toPublicationStatus: PublicationStatus;
  comments?: string | null;
  createdAt: string;
}

export interface CourseReadinessSummary {
  titleOk: boolean;
  descriptionOk: boolean;
  hasProgramme: boolean;
  hasCertificationAlignment: boolean;
  hasLearningObjectives: boolean;
  modulesCount: number;
  lessonsCount: number;
  emptyModulesCount: number;
  assessmentsCount: number;
  resourcesCount: number;
  recommendedModuleRangeMet: boolean;
  isSubmittable: boolean;
  errors: string[];
  warnings: string[];
}
export type LessonActivityType =
  | 'READING'
  | 'VIDEO_LECTURE'
  | 'EXERCISE'
  | 'LAB'
  | 'DISCUSSION'
  | 'QUIZ_PREP'
  | 'DOWNLOADABLE';
export type ModuleCompletionRequirement = 'ALL_LESSONS' | 'LESSONS_AND_QUIZ' | 'MINIMUM_PERCENT';
export type LessonCompletionRequirement = 'VIEW_OR_MARK' | 'RESOURCE_DOWNLOAD' | 'PASS_QUIZ';
export type ResourceType = 'FILE' | 'LINK' | 'VIDEO' | 'DOCUMENT';

export interface LessonResourceItem {
  id: string;
  lessonId: string;
  title: string;
  resourceType: ResourceType;
  url: string;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  storedFileId?: string | null;
  ordering: number;
  createdAt?: string;
}

export interface CourseVersionItem {
  id: string;
  courseId: string;
  versionNumber: number;
  title: string;
  summaryNote?: string | null;
  snapshotJson: string;
  createdById?: string | null;
  createdAt: string;
}

export interface LearningPathItem {
  id: string;
  programmeId?: string | null;
  title: string;
  description: string;
  difficultyLevel: DifficultyLevel;
  estimatedHours?: number | null;
  status: PublicationStatus;
  isDemo?: boolean;
  programme?: { id: string; title: string; programmeType: ProgrammeType } | null;
  courses?: Array<{
    id: string;
    stepOrder: number;
    isRequired: boolean;
    course: {
      id: string;
      title: string;
      category?: string | null;
      difficultyLevel?: DifficultyLevel;
      estimatedDurationMinutes?: number | null;
      publicationStatus: PublicationStatus;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationProfile {
  id: string;
  name: string;
  slug: string;
  code?: string | null;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  address?: string | null;
  timezone: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentItem {
  id: string;
  organizationId: string;
  name: string;
  code?: string | null;
  description?: string | null;
  headTrainerId?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users?: number;
    programmes?: number;
    cohorts?: number;
  };
}

export interface ProgrammeTrainerItem {
  id: string;
  programmeId: string;
  trainerId: string;
  assignmentRole: TrainerAssignmentRole;
  assignedAt: string;
  trainer: {
    id: string;
    name: string;
    email: string;
    role: Role;
    trainerApprovalStatus?: TrainerApprovalStatus;
    department?: { id: string; name: string } | null;
  };
}

export interface CohortMemberItem {
  id: string;
  cohortId: string;
  userId: string;
  status: CohortMemberStatus;
  notes?: string | null;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    accountStatus: AccountStatus;
    department?: { id: string; name: string } | null;
  };
}

export interface CohortItem {
  id: string;
  organizationId?: string | null;
  departmentId?: string | null;
  programmeId?: string | null;
  leadTrainerId?: string | null;
  name: string;
  code?: string | null;
  cohortType: CohortType;
  status: CohortStatus;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  maxCapacity?: number | null;
  department?: { id: string; name: string; code?: string | null } | null;
  programme?: { id: string; title: string; programmeType: ProgrammeType } | null;
  leadTrainer?: { id: string; name: string; email: string } | null;
  members?: CohortMemberItem[];
  _count?: {
    members?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProgrammeCertificationItem {
  id: string;
  programmeId: string;
  examCode: string;
  title: string;
  certificationType: 'Microsoft technical' | 'Microsoft business' | 'GitHub' | string;
  level: 'Fundamentals' | 'Role-based' | 'Specialty' | 'Business' | string;
  isExpert: boolean;
  hasPrerequisites: boolean;
  isNew: boolean;
  displayOrder: number;
}

export interface ProgrammePrerequisiteItem {
  id: string;
  programmeId: string;
  prerequisiteProgrammeId: string;
  relationType: string;
  notes?: string | null;
  prerequisiteProgramme?: {
    id: string;
    code?: string | null;
    title: string;
    shortDescription?: string | null;
    certificationCategory?: string | null;
    certificationLevel?: string | null;
    estimatedDurationHours?: number | null;
    status: ProgrammeStatus;
  };
  programme?: {
    id: string;
    code?: string | null;
    title: string;
    shortDescription?: string | null;
    certificationCategory?: string | null;
    certificationLevel?: string | null;
    estimatedDurationHours?: number | null;
    status: ProgrammeStatus;
  };
}

export interface Programme {
  id: string;
  code?: string | null;
  title: string;
  shortDescription?: string | null;
  description: string;
  programmeType: ProgrammeType;
  certificationCategory?: string | null;
  certificationLevel?: string | null;
  targetRole?: string | null;
  learningObjectives?: string[];
  skillsCovered?: string[];
  prerequisitesSummary?: string | null;
  estimatedDurationHours?: number | null;
  iconName?: string | null;
  imageUrl?: string | null;
  displayOrder?: number;
  status: ProgrammeStatus;
  publishedAt?: string | null;
  archivedAt?: string | null;
  organizationId?: string | null;
  departmentId?: string | null;
  department?: { id: string; name: string; code?: string | null } | null;
  createdBy?: { id: string; name: string } | null;
  updatedBy?: { id: string; name: string } | null;
  trainerAssignments?: ProgrammeTrainerItem[];
  certifications?: ProgrammeCertificationItem[];
  requiredPrerequisites?: ProgrammePrerequisiteItem[];
  prerequisiteFor?: ProgrammePrerequisiteItem[];
  learningPaths?: LearningPathItem[];
  competencyMappings?: Array<{
    id: string;
    competency: {
      id: string;
      code: string;
      name: string;
      category?: string | null;
      description?: string | null;
    };
  }>;
  courses?: Course[];
  visibleCourseCount?: number;
  publishedCourseCount?: number;
  myEnrollment?: ProgrammeEnrollmentItem | null;
  myEnrollmentStatus?: ProgrammeEnrollmentStatus;
  myEnrollmentStatusLabel?: string;
  isLockedByProgramme?: boolean;
  _count?: {
    courses?: number;
    cohorts?: number;
    trainerAssignments?: number;
    certifications?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LessonResourceDetails {
  isValid: boolean;
  provider: 'INTERNAL_STORAGE' | 'YOUTUBE' | 'VIMEO' | 'HTML5_VIDEO' | 'EXTERNAL_WEB';
  isEmbeddable: boolean;
  isPlayable: boolean;
  normalizedUrl: string;
  originalUrl: string;
  embedUrl?: string;
  videoId?: string;
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  description?: string | null;
  learningObjectives?: string[];
  activityType?: LessonActivityType;
  completionRequirement?: LessonCompletionRequirement;
  contentType: ContentType;
  contentRef: string;
  ordering: number;
  durationMinutes?: number | null;
  publicationStatus: PublicationStatus;
  createdAt?: string;
  updatedAt?: string;
  isCompleted?: boolean;
  isBookmarked?: boolean;
  bookmarkNote?: string | null;
  lastViewedAt?: string | null;
  viewCount?: number;
  resources?: LessonResourceItem[];
  resourceDetails?: LessonResourceDetails;
}

export interface LessonBookmarkItem {
  id: string;
  lessonId: string;
  courseId: string;
  note?: string | null;
  createdAt: string;
  lesson?: {
    id: string;
    title: string;
    contentType: ContentType;
    durationMinutes?: number | null;
  };
  course?: {
    id: string;
    title: string;
    category?: string | null;
  };
}

export interface LearningActivityItem {
  id: string;
  userId: string;
  courseId?: string | null;
  lessonId?: string | null;
  activityType:
    | 'COURSE_ENROLLED'
    | 'LESSON_VIEWED'
    | 'LESSON_COMPLETED'
    | 'RESOURCE_DOWNLOADED'
    | 'BOOKMARK_ADDED'
    | 'QUIZ_SUBMITTED';
  title: string;
  metadata?: string | null;
  createdAt: string;
  course?: { id: string; title: string } | null;
  lesson?: { id: string; title: string } | null;
}

export interface Module {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  learningObjectives?: string[];
  estimatedDurationMinutes?: number | null;
  completionRequirement?: ModuleCompletionRequirement;
  ordering: number;
  lessons: Lesson[];
  quizzes?: Array<{
    id: string;
    title: string;
    publicationStatus: PublicationStatus;
    timeLimitMinutes?: number;
    passingPercentage?: number;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Course {
  id: string;
  code?: string | null;
  examCode?: string | null;
  certificationTitle?: string | null;
  certificationType?: string | null;
  certificationLevel?: string | null;
  isMicrosoftAligned?: boolean;
  skillsCovered?: string[];
  title: string;
  description: string;
  archivedAt?: string | null;
  retiredReason?: string | null;
  category?: string | null;
  learningObjectives?: string[];
  prerequisites?: string | null;
  difficultyLevel?: DifficultyLevel;
  estimatedDurationMinutes?: number | null;
  visibility?: CourseVisibility;
  enrollmentMode?: EnrollmentMode;
  maxEnrollments?: number | null;
  enrollmentDeadline?: string | null;
  approvalStatus?: CourseApprovalStatus;
  lifecycleStatus?: CourseLifecycleStatus;
  lastPublishedAt?: string | null;
  submittedForApprovalAt?: string | null;
  reviewedAt?: string | null;
  reviewedById?: string | null;
  reviewFeedback?: string | null;
  reviewHistory?: CourseReviewHistoryEntry[];
  readinessSummary?: CourseReadinessSummary;
  version?: number;
  isDemo?: boolean;
  certificateEnabled?: boolean;
  certificateRequireCompletion?: boolean;
  certificateRequirePassingQuizzes?: boolean;
  certificateMinQuizScore?: number | null;
  certificateRequireCompetency?: boolean;
  programmeId: string;
  instructorId: string;
  publicationStatus: PublicationStatus;
  programmeApprovalRequired?: boolean;
  programmeEnrollmentStatus?: ProgrammeEnrollmentStatus | null;
  programme?: Programme;
  instructor?: {
    id: string;
    name: string;
    email: string;
  };
  modules?: Module[];
  quizzes?: Quiz[];
  assignments?: Array<{
    id: string;
    moduleId?: string | null;
    title: string;
    instructions?: string;
    maxScore?: number;
    assignmentCategory?: string;
    status?: string;
  }>;
  competencyMappings?: Array<{
    id: string;
    competency: {
      id: string;
      code: string;
      name: string;
      description?: string | null;
    };
  }>;
  _count?: {
    modules?: number;
    enrollments?: number;
    quizzes?: number;
  };
  totalLessons?: number;
  completedLessons?: number;
  completionPercentage?: number;
  isEnrolled?: boolean;
  isArchived?: boolean;
  isReadOnlyArchive?: boolean;
  permissions?: {
    canManage?: boolean;
    canPublish?: boolean;
  };
  enrollmentId?: string;
  enrollment?: {
    isEnrolled?: boolean;
    hasContentAccess?: boolean;
    isReadOnlyArchive?: boolean;
    progressPercentage?: number;
    completedLessonsCount?: number;
    totalLessonsCount?: number;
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
  user?: {
    id: string;
    name: string;
    email: string;
  };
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
  category?: string | null;
  difficulty?: DifficultyLevel;
  isReusable?: boolean;
  options: QuestionOption[]; // sanitized for student
  answerConfig?: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  assessmentType?: AssessmentType;
  availableFrom?: string | null;
  availableUntil?: string | null;
  randomizeQuestions?: boolean;
  questionDrawCount?: number | null;
  resultsReleased?: boolean;
  allowResubmission?: boolean;
  passingPercentage?: number;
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
  score: number | null;
  maxScore: number;
  percentage: number | null;
  resultsReleased?: boolean;
  overallFeedback?: string | null;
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

export interface NotificationMeta {
  event?: string;
  isResubmission?: boolean;
  courseId?: string;
  courseTitle?: string;
  trainerId?: string;
  trainerName?: string;
  programmeId?: string | null;
  programmeTitle?: string;
  certificationAlignment?: string;
  examCode?: string | null;
  certificationTitle?: string | null;
  submittedAt?: string;
  reviewedAt?: string;
  publishedAt?: string;
  courseStatus?: string;
  approvalStatus?: string;
  decision?: string;
  reviewerName?: string;
  feedback?: string | null;
  reviewUrl?: string;
  oversightQueueUrl?: string;
  actionUrl?: string;
}

export interface NotificationItem {
  id: string;
  recipientId?: string;
  senderId?: string | null;
  courseId?: string | null;
  type: NotificationType;
  title: string;
  content: string;
  message?: string;
  actionUrl?: string | null;
  metadata?: string | null;
  meta?: NotificationMeta | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  emailNotifications: boolean;
  studyReminders: boolean;
  inAppCourseNotifications: boolean;
  inAppAssessmentNotifications: boolean;
  inAppDeadlineReminders: boolean;
  inAppAnnouncementNotifications: boolean;
  inAppDiscussionNotifications: boolean;
}

export interface InstructorDashboardOverview {
  assignedCoursesCount: number;
  totalEnrollmentsCount: number;
  uniqueStudentsCount: number;
  activeEnrollmentsCount: number;
  completedEnrollmentsCount: number;
  averageCourseCompletion: number;
  totalQuizzesCount: number;
  totalEvaluatedSubmissions: number;
  classAverageQuizScore: number;
  pendingGradingCount?: number;
  pendingAssignmentReviewsCount?: number;
  upcomingSessionsCount?: number;
}

export interface LearnerNeedingSupport {
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  progressPercentage: number;
  reason: string;
}

export interface InstructorCourseSummary {
  courseId: string;
  title: string;
  publicationStatus: PublicationStatus;
  totalStudents: number;
  activeStudents: number;
  completedStudents: number;
  totalLessons: number;
  averageCompletionPercentage: number;
}

export interface InstructorDashboardData {
  overview: InstructorDashboardOverview;
  courses: InstructorCourseSummary[];
  learnersNeedingSupport: LearnerNeedingSupport[];
  recentActivity?: {
    recentEnrollments: Array<{
      id: string;
      studentName: string;
      studentEmail: string;
      courseTitle: string;
      enrolledAt: string;
      status: EnrollmentStatus;
    }>;
    recentSubmissions: Array<{
      attemptId: string;
      studentName: string;
      studentEmail: string;
      quizTitle: string;
      courseTitle: string;
      percentage: number;
      score: number;
      maxScore: number;
      status: AttemptStatus;
      submittedAt: string;
    }>;
  };
}

export interface InstructorStudentProgressItem {
  studentId: string;
  name: string;
  email: string;
  enrollmentStatus: EnrollmentStatus;
  enrolledAt: string;
  completedAt?: string | null;
  completedLessonsCount: number;
  totalLessonsCount: number;
  progressPercentage: number;
  quizzesEvaluatedCount: number;
  needsSupport: boolean;
  supportReason?: string | null;
}

export interface InstructorQuizAnalytics {
  totalAttempts: number;
  evaluatedCount: number;
  averageScore: number;
  passedCount: number;
  passRate: number;
}

export interface InstructorQuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  attemptNumber: number;
  score: number;
  maxScore: number;
  percentage: number;
  status: AttemptStatus;
  startedAt: string;
  submittedAt?: string | null;
  student: {
    id: string;
    name: string;
    email: string;
  };
  answers?: Array<{
    questionId: string;
    awardedMarks: number;
    feedback?: string;
  }>;
}

export interface QuestionAuthoringPayload {
  id?: string;
  quizId?: string;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  ordering?: number;
  options: string[];
  correctAnswers: string[];
  explanation?: string;
  allowPartial?: boolean;
}

// -------------------------------------------------------------
// Administrator Interfaces
// -------------------------------------------------------------

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  trainerApprovalStatus?: TrainerApprovalStatus;
  trainerApprovedAt?: string | null;
  organizationId?: string | null;
  departmentId?: string | null;
  department?: { id: string; name: string; code?: string | null } | null;
  cohortMemberships?: Array<{
    id: string;
    status: CohortMemberStatus;
    cohort: { id: string; name: string; code?: string | null; cohortType: CohortType };
  }>;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    enrollments?: number;
    authoredCourses?: number;
    quizAttempts?: number;
    cohortMemberships?: number;
    programmeAssignments?: number;
  };
}

export interface AdminUserSummary {
  totalCount: number;
  studentsCount: number;
  instructorsCount: number;
  adminsCount: number;
  activeCount: number;
  suspendedCount: number;
  inactiveCount: number;
  pendingTrainersCount?: number;
}

export interface AdminUsersResponse {
  summary: AdminUserSummary;
  pagination: PaginationMeta;
  items: AdminUserItem[];
}

export interface AdminUserDetail extends AdminUserItem {
  trainerApprovedById?: string | null;
  trainerApprovalNote?: string | null;
  organization?: { id: string; name: string; slug: string; code?: string | null } | null;
  cohortMemberships?: Array<{
    id: string;
    status: CohortMemberStatus;
    joinedAt: string;
    notes?: string | null;
    cohort: {
      id: string;
      name: string;
      code?: string | null;
      cohortType: CohortType;
      status: CohortStatus;
      programme?: { id: string; title: string } | null;
    };
  }>;
  programmeAssignments?: Array<{
    id: string;
    assignmentRole: TrainerAssignmentRole;
    assignedAt: string;
    programme: {
      id: string;
      title: string;
      programmeType: ProgrammeType;
      status: ProgrammeStatus;
    };
  }>;
  enrollments?: Array<{
    id: string;
    status: EnrollmentStatus;
    enrolledAt: string;
    completedAt?: string | null;
    course: { id: string; title: string; publicationStatus: PublicationStatus };
  }>;
  authoredCourses?: Array<{
    id: string;
    title: string;
    publicationStatus: PublicationStatus;
    createdAt: string;
    _count?: { enrollments: number; modules: number };
  }>;
  auditLogs?: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: string | null;
    createdAt: string;
  }>;
  activityHistory?: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: string | null;
    createdAt: string;
    actor?: { id: string; name: string; email: string; role: Role } | null;
  }>;
}

export interface AdminDashboardOverview {
  users: {
    totalUsers: number;
    studentsCount: number;
    instructorsCount: number;
    adminsCount: number;
  };
  programmes: {
    totalProgrammes: number;
    activeProgrammes: number;
  };
  courses: {
    totalCourses: number;
    publishedCourses: number;
    draftCourses: number;
    archivedCourses: number;
    pendingApprovalCoursesCount?: number;
  };
  pendingApprovalCourses?: Array<{
    id: string;
    title: string;
    examCode?: string | null;
    certificationTitle?: string | null;
    approvalStatus: string;
    publicationStatus: string;
    submittedForApprovalAt?: string | null;
    updatedAt: string;
    instructor?: { id: string; name: string; email: string } | null;
    programme?: { id: string; title: string } | null;
  }>;
  unreadNotificationsCount?: number;
  recentNotifications?: NotificationItem[];
  enrollments: {
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    droppedEnrollments: number;
    globalCompletionRate: number;
  };
  assessments: {
    totalQuizzes: number;
    totalAttempts: number;
    evaluatedCount: number;
    averageAssessmentScore: number;
    passRate: number;
  };
  recentActivity: {
    enrollments: Array<{ id: string; studentName: string; courseTitle: string; enrolledAt: string }>;
    completions: Array<{ id: string; studentName: string; courseTitle: string; completedAt: string }>;
    assessments: Array<{ id: string; studentName: string; quizTitle: string; percentage: number; submittedAt: string }>;
  };
}

export interface EnrollmentReportItem {
  id: string;
  enrolledAt: string;
  status: EnrollmentStatus;
  completedAt?: string | null;
  student: {
    id: string;
    name: string;
    email: string;
  };
  course: {
    id: string;
    title: string;
    programmeId?: string | null;
    programmeTitle?: string | null;
  };
}

export interface EnrollmentReportResponse {
  summary: {
    totalCount: number;
    statusBreakdown: {
      ACTIVE: number;
      COMPLETED: number;
      DROPPED: number;
    };
  };
  pagination: PaginationMeta;
  items: EnrollmentReportItem[];
}

export interface CompletionReportItem {
  id?: string;
  enrollmentId?: string;
  enrolledAt: string;
  completedAt: string;
  daysToComplete?: number | null;
  durationDays?: number | null;
  student: {
    id: string;
    name: string;
    email: string;
  };
  course: {
    id: string;
    title: string;
    programmeId?: string | null;
    programmeTitle?: string | null;
  };
}

export interface CompletionReportResponse {
  summary: {
    totalCompletions: number;
    totalEnrollments?: number;
    globalCompletionRate?: number;
    averageDaysToComplete: number;
  };
  pagination: PaginationMeta;
  items: CompletionReportItem[];
}

export interface AssessmentReportItem {
  id?: string;
  attemptId?: string;
  attemptNumber: number;
  score: number;
  maxScore: number;
  percentage: number;
  status: AttemptStatus;
  isPassed?: boolean;
  startedAt: string;
  submittedAt?: string | null;
  student: {
    id: string;
    name: string;
    email: string;
  };
  quizId?: string;
  quizTitle?: string;
  courseId?: string;
  courseTitle?: string | null;
  quiz?: {
    id: string;
    title: string;
    courseId: string;
    courseTitle?: string | null;
  };
}

export interface AssessmentReportResponse {
  summary: {
    totalAttempts: number;
    evaluatedCount: number;
    averageScore: number;
    passedCount: number;
    passRate: number;
  };
  pagination: PaginationMeta;
  items: AssessmentReportItem[];
}

export interface SystemHealthData {
  server: {
    status: string;
    environment: string;
    service: string;
    version: string;
    uptimeSeconds: number;
    nodeVersion: string;
    platform: string;
    memory: {
      rssMb: number;
      heapUsedMb: number;
      heapTotalMb: number;
    };
  };
  database: {
    status: string;
    latencyMs?: number | null;
  };
  aiService: {
    status: string;
    provider?: string;
    model: string;
    isConfigured?: boolean;
    isApiKeyConfigured?: boolean;
  };
  security: {
    sessionStrategy: string;
    tokenLifetimeHours: number;
    corsEnforced: boolean;
    rateLimitingActive: boolean;
  };
}

export interface AuditLogItem {
  id: string;
  actorId?: string | null;
  actor?: {
    id: string;
    name: string;
    email: string;
    role: Role;
  } | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: string | null;
  createdAt: string;
}

export interface AuditLogsResponse {
  pagination: PaginationMeta;
  items: AuditLogItem[];
}

export type AssignmentStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type SubmissionStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'GRADED' | 'RETURNED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface RubricCriterionItem {
  id: string;
  rubricId: string;
  title: string;
  description?: string | null;
  maxPoints: number;
  ordering: number;
}

export interface RubricItem {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  maxScore: number;
  criteria: RubricCriterionItem[];
  _count?: { assignments: number };
}

export interface RubricScoreEntry {
  criterionId: string;
  title?: string;
  pointsAwarded: number;
  comment?: string;
}

export interface AssignmentSubmissionItem {
  id: string;
  assignmentId: string;
  studentId: string;
  submissionText?: string | null;
  attachmentFileId?: string | null;
  attachmentUrl?: string | null;
  status: SubmissionStatus;
  score?: number | null;
  rubricScores?: RubricScoreEntry[];
  feedback?: string | null;
  feedbackAttachmentFileId?: string | null;
  feedbackAttachmentUrl?: string | null;
  submittedAt: string;
  gradedAt?: string | null;
  student?: { id: string; name: string; email: string };
  gradedBy?: { id: string; name: string } | null;
}

export interface AssignmentItem {
  id: string;
  courseId: string;
  moduleId?: string | null;
  rubricId?: string | null;
  title: string;
  instructions: string;
  maxScore: number;
  dueDate?: string | null;
  allowFileSubmission: boolean;
  attachmentFileId?: string | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  status: AssignmentStatus;
  createdAt: string;
  course?: { id: string; title: string };
  module?: { id: string; title: string } | null;
  rubric?: RubricItem | null;
  pendingReviewCount?: number;
  totalSubmissions?: number;
  gradedCount?: number;
  mySubmission?: AssignmentSubmissionItem | null;
}

export interface CourseDiscussionItem {
  id: string;
  courseId: string;
  lessonId?: string | null;
  parentId?: string | null;
  title?: string | null;
  content: string;
  isPinned: boolean;
  isResolved: boolean;
  isLocked: boolean;
  createdAt: string;
  author: { id: string; name: string; role: Role };
  lesson?: { id: string; title: string } | null;
  replies?: CourseDiscussionItem[];
}

export interface SessionAttendanceItem {
  id: string;
  sessionId: string;
  studentId: string;
  status: AttendanceStatus;
  notes?: string | null;
  markedAt: string;
  student?: { id: string; name: string; email: string };
}

export interface TrainingSessionItem {
  id: string;
  courseId: string;
  cohortId?: string | null;
  title: string;
  description?: string | null;
  scheduledStart: string;
  scheduledEnd: string;
  meetingLink?: string | null;
  location?: string | null;
  cohort?: { id: string; name: string; code?: string | null } | null;
  instructor?: { id: string; name: string };
  attendanceRecords?: SessionAttendanceItem[];
}

export interface IndividualStudentReport {
  course: { id: string; title: string };
  student: { id: string; name: string; email: string; accountStatus: string };
  enrollment: {
    status: string;
    enrolledAt: string;
    completedAt?: string | null;
    lastAccessedAt?: string | null;
  };
  summary: {
    totalPublishedLessons: number;
    completedLessonsCount: number;
    progressPercentage: number;
    quizAttemptsCount: number;
    assignmentsSubmittedCount: number;
    attendanceCount: number;
    presentCount: number;
  };
  lessons: Array<{
    lessonId: string;
    title: string;
    moduleTitle: string;
    isCompleted: boolean;
    completedAt?: string | null;
    viewCount: number;
  }>;
  quizAttempts: Array<{
    id: string;
    attemptNumber: number;
    score: number;
    maxScore: number;
    percentage: number;
    status: string;
    quiz: { id: string; title: string; passingPercentage?: number };
  }>;
  assignmentSubmissions: Array<{
    id: string;
    status: SubmissionStatus;
    score?: number | null;
    feedback?: string | null;
    submittedAt: string;
    assignment: { id: string; title: string; maxScore: number };
  }>;
  attendance: Array<{
    id: string;
    status: AttendanceStatus;
    notes?: string | null;
    session: { id: string; title: string; scheduledStart: string };
  }>;
}

export type CompetencyStatus = 'NOT_YET_DEMONSTRATED' | 'DEVELOPING' | 'DEMONSTRATED';

export type CompetencySourceType =
  | 'QUIZ_ATTEMPT'
  | 'ASSIGNMENT_SUBMISSION'
  | 'RUBRIC_CRITERION'
  | 'TRAINER_EVALUATION'
  | 'STUDENT_EVIDENCE'
  | 'LEARNING_ACTIVITY';

export interface CompetencyItem {
  id: string;
  code: string;
  name: string;
  description: string;
  learningOutcomes: string[];
  observableBehaviors: string[];
  assessmentCriteria: string;
  performanceLevels?: Record<string, string> | null;
  evidenceRequirements: string;
  isActive: boolean;
  createdAt?: string;
  _count?: {
    mappings: number;
    evidences: number;
  };
}

export interface CompetencyMappingItem {
  id: string;
  competencyId: string;
  programmeId?: string | null;
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
  assignmentId?: string | null;
  quizId?: string | null;
  rubricId?: string | null;
  rubricCriterionId?: string | null;
  targetWeight: number;
  notes?: string | null;
  competency?: {
    id: string;
    code: string;
    name: string;
    description?: string;
  };
}

export interface CompetencyEvidenceItem {
  id: string;
  studentId: string;
  competencyId: string;
  courseId?: string | null;
  evaluatorId?: string | null;
  sourceType: CompetencySourceType;
  sourceId?: string | null;
  title: string;
  scorePercentage?: number | null;
  rubricLevel?: string | null;
  achievedStatus: CompetencyStatus;
  feedback?: string | null;
  artifactUrl?: string | null;
  evaluatedAt: string;
  competency?: { id: string; code: string; name: string };
  course?: { id: string; title: string } | null;
  evaluator?: { id: string; name: string; role: string } | null;
}

export interface StudentCompetencyProfileEntry {
  competency: CompetencyItem;
  status: CompetencyStatus;
  proficiencyScore: number;
  evidenceCount: number;
  lastEvaluatedAt?: string | null;
  latestFeedback?: string | null;
  recentEvidence: CompetencyEvidenceItem[];
}

export interface CompetencyRecommendation {
  competencyId: string;
  competencyName: string;
  status: CompetencyStatus;
  actionTitle: string;
  actionDescription: string;
  courseId?: string | null;
  courseTitle?: string | null;
  assignmentId?: string | null;
  quizId?: string | null;
}

export interface StudentCompetencyDashboard {
  summary: {
    totalCompetencies: number;
    demonstratedCount: number;
    developingCount: number;
    notYetDemonstratedCount: number;
    overallDemonstratedPct: number;
    totalEvidenceCount: number;
  };
  profiles: StudentCompetencyProfileEntry[];
  strengths: StudentCompetencyProfileEntry[];
  developmentAreas: StudentCompetencyProfileEntry[];
  notYetDemonstrated: StudentCompetencyProfileEntry[];
  evidences: CompetencyEvidenceItem[];
  recommendations: CompetencyRecommendation[];
}

export interface OrganizationCompetencyReportRow {
  competencyId: string;
  code: string;
  name: string;
  totalStudents: number;
  demonstratedCount: number;
  developingCount: number;
  notYetDemonstratedCount: number;
  attainmentRate: number;
  avgProficiency: number;
  evidenceCount: number;
}

export interface OrganizationCompetencyReport {
  summary: {
    totalActiveCompetencies: number;
    evaluatedStudentsCount: number;
    totalDemonstratedAssertions: number;
    totalDevelopingAssertions: number;
    totalEvidenceRecords: number;
  };
  competencyBreakdown: OrganizationCompetencyReportRow[];
}

export type LearningGoalType =
  | 'COURSE_COMPLETION'
  | 'COMPETENCY_TARGET'
  | 'ASSESSMENT_SCORE'
  | 'LESSONS_COMPLETED'
  | 'CUSTOM';

export type LearningGoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface LearningGoalItem {
  id: string;
  studentId: string;
  title: string;
  description?: string | null;
  goalType: LearningGoalType;
  targetCourseId?: string | null;
  targetCourseTitle?: string | null;
  targetCompetencyId?: string | null;
  targetCompetencyName?: string | null;
  targetValue: number;
  currentValue: number;
  progressPercentage: number;
  isAchieved: boolean;
  targetDate?: string | null;
  status: LearningGoalStatus;
  createdAt: string;
}

export interface RecommendedLessonItem {
  key: string;
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  moduleTitle: string;
  contentType: string;
  durationMinutes?: number | null;
  priorityScore: number;
  why: string;
  actionUrl: string;
  isDismissed: boolean;
}

export interface RecommendedCourseItem {
  key: string;
  courseId: string;
  title: string;
  category?: string | null;
  difficultyLevel: DifficultyLevel;
  estimatedDurationMinutes?: number | null;
  programmeTitle?: string | null;
  instructorName: string;
  relevanceScore: number;
  matchedCompetencies: string[];
  why: string;
  actionUrl: string;
  isDismissed: boolean;
}

export interface PersonalizedLearningPathStep {
  stepOrder: number;
  isRequired: boolean;
  courseId: string;
  courseTitle: string;
  difficultyLevel: DifficultyLevel;
  estimatedDurationMinutes?: number | null;
  stepState: 'COMPLETED' | 'IN_PROGRESS' | 'READY_TO_START' | 'LOCKED_PREREQUISITE' | 'UNAVAILABLE';
  statusReason: string;
  unmetPrerequisites: Array<{ courseId: string; title: string }>;
}

export interface PersonalizedLearningPath {
  id: string;
  title: string;
  description: string;
  programmeTitle?: string | null;
  difficultyLevel: DifficultyLevel;
  estimatedHours?: number | null;
  completedCount: number;
  totalCount: number;
  progressPercentage: number;
  nextRecommendedCourseId?: string | null;
  why: string;
  steps: PersonalizedLearningPathStep[];
}

export interface KnowledgeGapItem {
  key: string;
  severity: 'HIGH' | 'MEDIUM';
  sourceType: 'ASSESSMENT' | 'ASSIGNMENT' | 'COMPETENCY';
  title: string;
  courseId?: string | null;
  courseTitle?: string | null;
  metricLabel: string;
  why: string;
  actionUrl: string;
  isDismissed: boolean;
}

export interface SkillPriorityItem {
  key: string;
  competencyId: string;
  code: string;
  name: string;
  status: CompetencyStatus;
  proficiencyScore: number;
  priorityLevel: 'HIGH' | 'MEDIUM';
  why: string;
  actionUrl: string;
  isDismissed: boolean;
}

export interface RevisionRecommendationItem {
  key: string;
  sourceType: 'QUIZ_RETAKE' | 'ASSIGNMENT_FEEDBACK' | 'BOOKMARKED_LESSON';
  title: string;
  courseId: string;
  courseTitle: string;
  why: string;
  actionUrl: string;
  isDismissed: boolean;
}

export interface StudentPersonalizationDashboard {
  summary: {
    activeEnrollmentsCount: number;
    completedCoursesCount: number;
    nextLessonsCount: number;
    recommendedCoursesCount: number;
    knowledgeGapsCount: number;
    revisionItemsCount: number;
    activeGoalsCount: number;
    achievedGoalsCount: number;
    dismissedCount: number;
    recentActivitiesCount: number;
  };
  recommendedNextLessons: RecommendedLessonItem[];
  recommendedCourses: RecommendedCourseItem[];
  personalizedLearningPaths: PersonalizedLearningPath[];
  knowledgeGaps: KnowledgeGapItem[];
  skillPriorities: SkillPriorityItem[];
  revisionRecommendations: RevisionRecommendationItem[];
  learningGoals: LearningGoalItem[];
  dismissals: Array<{
    id: string;
    recommendationKey: string;
    recommendationType: string;
    dismissedAt: string;
  }>;
}

export interface CoursePrerequisiteItem {
  id: string;
  courseId: string;
  prerequisiteCourseId: string;
  isMandatory: boolean;
  prerequisiteCourse: {
    id: string;
    title: string;
    difficultyLevel: DifficultyLevel;
    publicationStatus: PublicationStatus;
  };
}

export type CertificateTargetType = 'COURSE' | 'PROGRAMME';
export type CertificateStatus = 'ISSUED' | 'REVOKED';

export interface CertificateItem {
  id: string;
  certificateNumber: string;
  verificationCode: string;
  targetType: CertificateTargetType;
  status: CertificateStatus;
  studentId?: string;
  courseId?: string | null;
  programmeId?: string | null;
  recipientName: string;
  courseTitle: string;
  programmeTitle?: string | null;
  issuerName: string;
  instructorName?: string | null;
  completionPercentage: number;
  assessmentAverage?: number | null;
  competencySummary?: string | null;
  issuedAt: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
  student?: { id: string; name: string; email?: string };
}

export interface CertificateEligibilitySummary {
  targetType: CertificateTargetType;
  targetId: string;
  targetTitle: string;
  isEligible: boolean;
  certificateEnabled: boolean;
  reasons: string[];
  completionPercentage: number;
  completedLessons: number;
  totalLessons: number;
  passedQuizzes: number;
  totalQuizzes: number;
  passedAssignments: number;
  totalAssignments: number;
  assessmentAverage: number | null;
  requireCompetency: boolean;
  demonstratedCompetencies: Array<{ id: string; code: string; name: string }>;
  missingCompetencies: Array<{ id: string; code: string; name: string }>;
  existingCertificateId: string | null;
  existingCertificateStatus: CertificateStatus | null;
  existingCertificateNumber: string | null;
}

export interface PublicCertificateVerification {
  valid: boolean;
  status: CertificateStatus;
  certificateNumber: string;
  verificationCode: string;
  targetType: CertificateTargetType;
  recipientName: string;
  courseTitle: string;
  programmeTitle?: string | null;
  issuerName: string;
  instructorName?: string | null;
  competencies: string[];
  issuedAt: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
}

export interface CertificateAuditRecord {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: string | null;
  createdAt: string;
  actor?: { id: string; name: string; role: Role } | null;
}

export interface StudentAnalyticsData {
  filters: { startDate: string | null; endDate: string | null; courseId: string | null };
  summary: {
    enrolledCoursesCount: number;
    completedCoursesCount: number;
    inProgressCoursesCount: number;
    overallCompletionRate: number;
    lessonsCompletedInRange: number;
    totalLessonsAvailable: number;
    totalLessonsCompleted: number;
    evaluatedQuizzesCount: number;
    quizPassRate: number;
    averageQuizScore: number;
    assignmentSubmissionsCount: number;
    gradedAssignmentsCount: number;
    averageAssignmentScore: number;
    learningActivitiesCount: number;
    competenciesDemonstrated: number;
    competenciesDeveloping: number;
    competenciesNotYet: number;
    certificatesIssued: number;
    certificatesTotal: number;
    activeLearningGoals: number;
    achievedLearningGoals: number;
  };
  activityBreakdown: Array<{ eventType: string; count: number }>;
  activityTrend: Array<{ bucket: string; lessonsCompleted: number; activitiesCount: number }>;
}

export interface TrainerAnalyticsData {
  filters: {
    startDate: string | null;
    endDate: string | null;
    courseId: string | null;
    programmeId: string | null;
  };
  overview: {
    coursesCount: number;
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    droppedEnrollments: number;
    uniqueStudents: number;
    averageCourseCompletion: number;
    totalPublishedLessons: number;
    lessonsCompletedInRange: number;
    participationEvents: number;
    activeParticipatingStudents: number;
    discussionPostsCount: number;
    attendancePresentCount: number;
    attendanceTotalRecords: number;
    assignmentTotalCount: number;
    assignmentSubmissionsCount: number;
    gradedAssignmentsCount: number;
    pendingAssignmentGradingCount: number;
    pendingQuizGradingCount: number;
    totalPendingGradingWorkload: number;
    evaluatedQuizAttemptsCount: number;
    averageQuizScore: number;
    quizPassRate: number;
    averageAssignmentScore: number;
    competencyDemonstratedCount: number;
    competencyDevelopingCount: number;
    competencyNotYetCount: number;
    certificatesIssuedCount: number;
  };
  attendanceBreakdown: Array<{ status: AttendanceStatus; count: number }>;
  enrollmentTrend: Array<{ bucket: string; enrollments: number; completions: number }>;
  courseBreakdown: Array<{
    courseId: string;
    title: string;
    programmeTitle: string | null;
    publicationStatus: PublicationStatus;
    totalLessons: number;
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    averageCompletionPercentage: number;
    averageQuizScore: number;
    assignmentSubmissionsCount: number;
    pendingGradingCount: number;
    participationEvents: number;
    certificatesIssued: number;
  }>;
}

export interface AdminAnalyticsData {
  filters: {
    startDate: string | null;
    endDate: string | null;
    courseId: string | null;
    programmeId: string | null;
  };
  overview: {
    totalUsers: number;
    totalStudents: number;
    activeStudents: number;
    totalInstructors: number;
    activeTrainers: number;
    instructorsTeachingPublishedCourses: number;
    adminsCount: number;
    totalProgrammes: number;
    activeProgrammes: number;
    totalCourses: number;
    publishedCourses: number;
    draftCourses: number;
    archivedCourses: number;
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    droppedEnrollments: number;
    completionRate: number;
    evaluatedAttemptsCount: number;
    averageAssessmentScore: number;
    assessmentPassRate: number;
    certificatesIssuedCount: number;
    certificatesRevokedCount: number;
    engagementEventsTotal: number;
    lessonsCompletedInPeriod: number;
    discussionPostsInPeriod: number;
    attendanceCountInPeriod: number;
  };
  enrollmentTrends: Array<{ bucket: string; enrollments: number; completions: number }>;
  assessmentScoreBands: Array<{ band: string; count: number }>;
  engagementByType: Array<{ eventType: string; count: number }>;
  competencyDistribution: Array<{
    competencyId: string;
    code: string;
    name: string;
    demonstrated: number;
    developing: number;
    notYetDemonstrated: number;
    attainmentRate: number;
  }>;
  programmePerformance: Array<{
    programmeId: string;
    title: string;
    programmeType: string;
    status: string;
    coursesCount: number;
    enrollmentsCount: number;
    completedCount: number;
    completionRate: number;
    certificatesIssued: number;
    averageAssessmentScore: number;
  }>;
}


