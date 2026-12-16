import {
  CourseApprovalStatus,
  EnrollmentStatus,
  ProgrammeStatus,
  PublicationStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { readCache } from '../utils/ttlCache.js';
import { instructorCourseScopeWhere } from '../utils/trainerAuth.js';
import { aiService } from './aiService.js';
import { env } from '../config/env.js';
import { SearchEntityType } from '../validations/searchValidation.js';

export interface SearchResultItem {
  id: string;
  type: Exclude<SearchEntityType, 'ALL'>;
  title: string;
  description: string;
  category: string;
  url: string;
  badge?: string;
  subtitle?: string;
  matchedReason: string;
  score: number;
}

export interface SearchSuggestionItem {
  id: string;
  type: Exclude<SearchEntityType, 'ALL'>;
  title: string;
  category: string;
  url: string;
  subtitle?: string;
}

export interface SearchIntentAnalysis {
  originalQuery: string;
  cleanedQuery: string;
  keywords: string[];
  expandedTerms: string[];
  intentTypes: Array<Exclude<SearchEntityType, 'ALL'>>;
  aiEnhanced: boolean;
  aiSummaryHint?: string;
}

interface AuthActor {
  id: string;
  role: Role;
}

interface UserSearchScope {
  authorizedStudentCourseIds: string[];
  approvedProgrammeIds: string[];
  manageableInstructorCourseIds: string[];
}

const SEARCH_STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'on', 'with',
  'what', 'how', 'why', 'when', 'where', 'which', 'who', 'can', 'i', 'do', 'my',
  'me', 'find', 'show', 'search', 'look', 'looking', 'want', 'need', 'about',
  'get', 'open', 'view', 'see', 'go', 'all', 'please', 'help', 'this', 'that',
]);

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  copilot: ['ab-900', 'microsoft 365 copilot', 'agent'],
  azure: ['az-900', 'az-104', 'cloud'],
  cloud: ['azure', 'az-900', 'iaas', 'paas', 'saas'],
  security: ['sc-900', 'sc-200', 'defender', 'entra', 'governance'],
  defender: ['sc-200', 'security', 'threat'],
  power: ['pl-900', 'pl-300', 'power bi', 'power platform'],
  bi: ['pl-300', 'power bi', 'analytics', 'data'],
  data: ['dp-900', 'dp-100', 'analytics', 'sql'],
  ai: ['ai-900', 'ai-102', 'ab-900', 'artificial intelligence', 'tutor'],
  homework: ['assignment', 'submission'],
  submit: ['assignment', 'submission'],
  submission: ['assignment'],
  exam: ['quiz', 'assessment', 'certification'],
  test: ['quiz', 'assessment'],
  certificate: ['certificates', 'progress', 'verify'],
  diploma: ['certificate', 'progress'],
  grade: ['grades', 'progress', 'quiz'],
  grades: ['progress', 'quiz', 'gradebook'],
  score: ['quiz', 'progress', 'grades'],
  enroll: ['enrollment', 'programme'],
  enrol: ['enrollment', 'programme'],
  approval: ['enrollments', 'courses', 'pending'],
  approve: ['enrollments', 'courses', 'pending'],
  trainer: ['instructor', 'users'],
  student: ['users', 'students'],
  profile: ['settings', 'password', 'avatar'],
  notification: ['notifications', 'announcement', 'alerts'],
  syllabus: ['module', 'lesson', 'curriculum'],
};

const INTENT_PATTERNS: Array<{
  pattern: RegExp;
  types: Array<Exclude<SearchEntityType, 'ALL'>>;
}> = [
  { pattern: /\b(course|courses|syllabus|curriculum|catalog|catalogue)\b/i, types: ['COURSE'] },
  { pattern: /\b(programme|programmes|program|pathway|track|certification)\b/i, types: ['PROGRAMME', 'COURSE'] },
  { pattern: /\b(module|modules|chapter|unit)\b/i, types: ['MODULE'] },
  { pattern: /\b(lesson|lessons|topic|reading|video)\b/i, types: ['LESSON'] },
  { pattern: /\b(material|materials|pdf|slide|slides|worksheet|resource|file|download)\b/i, types: ['MATERIAL'] },
  { pattern: /\b(assignment|assignments|homework|submit|submission|rubric|project)\b/i, types: ['ASSIGNMENT'] },
  { pattern: /\b(quiz|quizzes|assessment|assessments|exam|test)\b/i, types: ['QUIZ'] },
  { pattern: /\b(announcement|announcements|notice|news|update)\b/i, types: ['ANNOUNCEMENT'] },
  { pattern: /\b(user|users|student|students|trainer|trainers|instructor|admin|people)\b/i, types: ['USER'] },
  {
    pattern: /\b(dashboard|progress|grade|grades|certificate|certificates|ai tutor|profile|settings|notification|notifications|report|reports|organization|system|health|enrollment|enrollments|gradebook)\b/i,
    types: ['FEATURE', 'QUIZ', 'ANNOUNCEMENT'],
  },
];

interface FeatureCatalogueEntry {
  id: string;
  roles: Role[];
  title: string;
  description: string;
  category: string;
  url: string;
  keywords: string[];
}

const LMS_FEATURE_CATALOGUE: FeatureCatalogueEntry[] = [
  // Student Features
  {
    id: 'feat-student-dashboard',
    roles: [Role.STUDENT],
    title: 'Student Dashboard',
    description: 'View learning overview, Continue Learning shortcut, programme statuses, upcoming deadlines, and recent notifications.',
    category: 'Student Portal',
    url: '/student/dashboard',
    keywords: ['dashboard', 'home', 'overview', 'continue learning', 'deadlines', 'summary'],
  },
  {
    id: 'feat-student-programmes',
    roles: [Role.STUDENT],
    title: 'My Programmes & Enrollment Requests',
    description: 'Browse Microsoft Certification pathways and request administrator approval to enroll.',
    category: 'Student Portal',
    url: '/student/programmes',
    keywords: ['programme', 'programmes', 'enroll', 'enrollment', 'request', 'pathway', 'certification'],
  },
  {
    id: 'feat-student-my-courses',
    roles: [Role.STUDENT],
    title: 'My Enrolled Courses',
    description: 'Access approved-programme courses, filter In Progress or Completed, and track syllabus progress.',
    category: 'Student Portal',
    url: '/student/my-courses',
    keywords: ['my courses', 'enrolled', 'in progress', 'completed', 'syllabus'],
  },
  {
    id: 'feat-student-catalogue',
    roles: [Role.STUDENT],
    title: 'Course Catalogue',
    description: 'Discover published Microsoft certification courses across solution areas and difficulty levels.',
    category: 'Student Portal',
    url: '/student/courses',
    keywords: ['catalogue', 'catalog', 'discover', 'browse', 'courses'],
  },
  {
    id: 'feat-student-progress',
    roles: [Role.STUDENT],
    title: 'Grades, Competencies & Certificates',
    description: 'Review quiz scores, assignment grades, employability competency portfolio, learning goals, and earned certificates.',
    category: 'Student Portal',
    url: '/student/progress',
    keywords: ['grades', 'progress', 'scores', 'certificates', 'certificate', 'competencies', 'skills', 'goals', 'bookmarks'],
  },
  {
    id: 'feat-student-ai',
    roles: [Role.STUDENT],
    title: 'Academic AI Tutor Workspace',
    description: 'Ask local Qwen AI questions grounded in your courses, generate study plans, and practice quizzes.',
    category: 'AI Learning',
    url: '/student/ai',
    keywords: ['ai', 'tutor', 'assistant', 'study plan', 'practice quiz', 'explain', 'qwen'],
  },
  {
    id: 'feat-student-notifications',
    roles: [Role.STUDENT],
    title: 'Notifications & Alert Preferences',
    description: 'Read announcements, grade releases, and enrollment updates, or configure notification preferences.',
    category: 'Communication',
    url: '/student/notifications',
    keywords: ['notifications', 'alerts', 'announcements', 'preferences', 'unread'],
  },
  {
    id: 'feat-student-profile',
    roles: [Role.STUDENT],
    title: 'Profile & Account Settings',
    description: 'Update your profile bio, timezone, daily study goal, avatar photo, and password.',
    category: 'Account',
    url: '/student/profile',
    keywords: ['profile', 'settings', 'password', 'avatar', 'timezone', 'account'],
  },

  // Trainer (Instructor) Features
  {
    id: 'feat-trainer-dashboard',
    roles: [Role.INSTRUCTOR],
    title: 'Trainer Dashboard',
    description: 'Monitor teaching courses, student engagement analytics, and grading queues.',
    category: 'Trainer Portal',
    url: '/instructor/dashboard',
    keywords: ['dashboard', 'home', 'trainer', 'instructor', 'analytics'],
  },
  {
    id: 'feat-trainer-courses',
    roles: [Role.INSTRUCTOR],
    title: 'My Teaching Courses',
    description: 'Manage your courses, edit curricula, preview modules, or submit courses for admin approval.',
    category: 'Trainer Portal',
    url: '/instructor/courses',
    keywords: ['courses', 'teaching', 'manage', 'curriculum', 'draft', 'submit'],
  },
  {
    id: 'feat-trainer-create-course',
    roles: [Role.INSTRUCTOR],
    title: 'Create New Course',
    description: 'Author a new course aligned to a training programme and certification track.',
    category: 'Trainer Portal',
    url: '/instructor/courses/new',
    keywords: ['create course', 'new course', 'author', 'editor'],
  },
  {
    id: 'feat-trainer-gradebook',
    roles: [Role.INSTRUCTOR],
    title: 'Student Progress & Gradebook',
    description: 'Track student completion, evaluate competencies, and review portfolio evidence.',
    category: 'Trainer Portal',
    url: '/instructor/progress',
    keywords: ['gradebook', 'progress', 'grades', 'competency', 'evaluate', 'students'],
  },
  {
    id: 'feat-trainer-assessments',
    roles: [Role.INSTRUCTOR],
    title: 'Assessments & Grading Queue',
    description: 'Review quiz attempts, grade assignment submissions, and manage question banks.',
    category: 'Trainer Portal',
    url: '/instructor/assessments',
    keywords: ['assessments', 'grading', 'submissions', 'quizzes', 'assignments', 'review'],
  },
  {
    id: 'feat-trainer-notifications',
    roles: [Role.INSTRUCTOR],
    title: 'Trainer Notifications',
    description: 'View course approval decisions, student submissions, and platform alerts.',
    category: 'Communication',
    url: '/instructor/notifications',
    keywords: ['notifications', 'alerts', 'announcements', 'approval'],
  },
  {
    id: 'feat-trainer-profile',
    roles: [Role.INSTRUCTOR],
    title: 'Trainer Profile & Settings',
    description: 'Update instructor profile details, photo, and account password.',
    category: 'Account',
    url: '/instructor/profile',
    keywords: ['profile', 'settings', 'password', 'account'],
  },

  // Admin Features
  {
    id: 'feat-admin-dashboard',
    roles: [Role.ADMIN],
    title: 'Admin Governance Dashboard',
    description: 'View organization-wide enrollment metrics, course approvals, and platform health.',
    category: 'Admin Portal',
    url: '/admin/dashboard',
    keywords: ['dashboard', 'admin', 'governance', 'overview', 'metrics'],
  },
  {
    id: 'feat-admin-programmes',
    roles: [Role.ADMIN],
    title: 'Programme Management',
    description: 'Create, publish, reorder, and archive Microsoft Certification learning programmes.',
    category: 'Admin Portal',
    url: '/admin/programmes',
    keywords: ['programmes', 'programme', 'create', 'manage', 'pathways'],
  },
  {
    id: 'feat-admin-enrollments',
    roles: [Role.ADMIN],
    title: 'Programme Enrollment Approvals',
    description: 'Review pending student programme enrollment requests and approve or reject access.',
    category: 'Admin Portal',
    url: '/admin/enrollments',
    keywords: ['enrollments', 'approve', 'approval', 'pending', 'requests', 'students'],
  },
  {
    id: 'feat-admin-courses',
    roles: [Role.ADMIN],
    title: 'Course Oversight & Approvals',
    description: 'Inspect trainer-submitted courses, approve or request revisions, and publish to catalogue.',
    category: 'Admin Portal',
    url: '/admin/courses',
    keywords: ['courses', 'oversight', 'approval', 'publish', 'pending', 'review'],
  },
  {
    id: 'feat-admin-users',
    roles: [Role.ADMIN],
    title: 'User & Trainer Directory',
    description: 'Manage students, approve trainer accounts, assign roles, or reset account passwords.',
    category: 'Admin Portal',
    url: '/admin/users',
    keywords: ['users', 'directory', 'students', 'trainers', 'roles', 'accounts'],
  },
  {
    id: 'feat-admin-organization',
    roles: [Role.ADMIN],
    title: 'Organization, Departments & Cohorts',
    description: 'Configure organization profile, departments, cohorts, and competency frameworks.',
    category: 'Admin Portal',
    url: '/admin/organization',
    keywords: ['organization', 'departments', 'cohorts', 'competencies', 'framework'],
  },
  {
    id: 'feat-admin-reports',
    roles: [Role.ADMIN],
    title: 'Analytics & Audit Reports',
    description: 'Inspect enrollment trends, completion outcomes, assessment metrics, and audit logs.',
    category: 'Admin Portal',
    url: '/admin/reports',
    keywords: ['reports', 'analytics', 'audit', 'completions', 'enrollments', 'export'],
  },
  {
    id: 'feat-admin-system',
    roles: [Role.ADMIN],
    title: 'System Health & Diagnostics',
    description: 'Monitor database latency, local Ollama AI status, storage health, and backups.',
    category: 'Admin Portal',
    url: '/admin/system',
    keywords: ['system', 'health', 'diagnostics', 'ollama', 'database', 'backup'],
  },
  {
    id: 'feat-admin-notifications',
    roles: [Role.ADMIN],
    title: 'Admin Notifications',
    description: 'View pending trainer course submissions and enrollment request alerts.',
    category: 'Communication',
    url: '/admin/notifications',
    keywords: ['notifications', 'alerts', 'submissions'],
  },
];

function extractBaseKeywords(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !SEARCH_STOP_WORDS.has(t));
  return Array.from(new Set(tokens)).slice(0, 10);
}

function expandTermsFromKeywords(keywords: string[], rawQuery: string): string[] {
  const expanded = new Set<string>(keywords);
  const lowerQuery = rawQuery.trim().toLowerCase();
  if (lowerQuery.length >= 2 && lowerQuery.length <= 60) {
    expanded.add(lowerQuery);
  }
  for (const kw of keywords) {
    const syns = DOMAIN_SYNONYMS[kw];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded).slice(0, 14);
}

function detectIntentTypes(rawQuery: string): Array<Exclude<SearchEntityType, 'ALL'>> {
  const detected = new Set<Exclude<SearchEntityType, 'ALL'>>();
  for (const rule of INTENT_PATTERNS) {
    if (rule.pattern.test(rawQuery)) {
      for (const t of rule.types) detected.add(t);
    }
  }
  return Array.from(detected);
}

function scoreFieldMatch(
  text: string | null | undefined,
  cleanedLower: string,
  keywords: string[],
  expandedTerms: string[],
  weight: number
): number {
  if (!text) return 0;
  const hay = text.toLowerCase();
  let score = 0;
  if (cleanedLower && hay === cleanedLower) score += weight * 3.0;
  else if (cleanedLower && hay.startsWith(cleanedLower)) score += weight * 2.0;
  else if (cleanedLower && hay.includes(cleanedLower)) score += weight * 1.4;

  for (const kw of keywords) {
    if (hay.includes(kw)) score += weight * 0.65;
  }
  for (const term of expandedTerms) {
    if (!keywords.includes(term) && hay.includes(term)) {
      score += weight * 0.35;
    }
  }
  return score;
}

function buildContainsOrFilters(
  fields: string[],
  terms: string[]
): Array<Record<string, unknown>> {
  const clauses: Array<Record<string, unknown>> = [];
  for (const term of terms.slice(0, 6)) {
    for (const field of fields) {
      clauses.push({
        [field]: { contains: term, mode: 'insensitive' },
      });
    }
  }
  return clauses;
}

export const searchService = {
  async analyzeSearchIntent(rawQuery: string, useAi: boolean): Promise<SearchIntentAnalysis> {
    const trimmed = rawQuery.trim();
    const keywords = extractBaseKeywords(trimmed);
    const cleanedQuery = keywords.join(' ') || trimmed.toLowerCase();
    let expandedTerms = expandTermsFromKeywords(keywords, cleanedQuery);
    let intentTypes = detectIntentTypes(trimmed);
    let aiEnhanced = false;
    let aiSummaryHint: string | undefined;

    if (useAi && env.AI_PROVIDER === 'ollama' && trimmed.length >= 4) {
      const cacheKey = `search:ai-intent:${trimmed.toLowerCase()}`;
      const cached = readCache.get<{
        intentTypes?: Array<Exclude<SearchEntityType, 'ALL'>>;
        expandedKeywords?: string[];
        summaryHint?: string;
      }>(cacheKey);

      if (cached) {
        aiEnhanced = true;
        if (Array.isArray(cached.expandedKeywords)) {
          expandedTerms = Array.from(new Set([...expandedTerms, ...cached.expandedKeywords])).slice(0, 16);
        }
        if (Array.isArray(cached.intentTypes) && cached.intentTypes.length > 0) {
          intentTypes = Array.from(new Set([...intentTypes, ...cached.intentTypes]));
        }
        aiSummaryHint = cached.summaryHint;
      } else {
        try {
          const validCats = [
            'COURSE',
            'PROGRAMME',
            'MODULE',
            'LESSON',
            'MATERIAL',
            'ASSIGNMENT',
            'QUIZ',
            'ANNOUNCEMENT',
            'USER',
            'FEATURE',
          ];
          const rawJson = await aiService.callOllama(
            [
              {
                role: 'system',
                content:
                  'You classify LMS search queries. Return ONLY valid JSON: ' +
                  '{"intentTypes":["COURSE"],"expandedKeywords":["keyword1","keyword2"],"summaryHint":"brief 6-word intent"}',
              },
              {
                role: 'user',
                content: `Query: "${aiService.sanitizeInput(trimmed)}"\nValid intentTypes: ${validCats.join(', ')}`,
              },
            ],
            {
              jsonMode: true,
              max_tokens: 90,
              temperature: 0.1,
              signal: globalThis.AbortSignal.timeout(6000),
            }
          );
          const parsed = JSON.parse(rawJson);
          const safeTypes = Array.isArray(parsed?.intentTypes)
            ? parsed.intentTypes.filter((t: unknown): t is Exclude<SearchEntityType, 'ALL'> =>
                typeof t === 'string' && validCats.includes(t)
              )
            : [];
          const safeKws = Array.isArray(parsed?.expandedKeywords)
            ? parsed.expandedKeywords
                .filter((k: unknown): k is string => typeof k === 'string')
                .map((k: string) => k.trim().toLowerCase())
                .filter((k: string) => k.length >= 2 && k.length <= 40)
                .slice(0, 5)
            : [];
          const safeHint =
            typeof parsed?.summaryHint === 'string' ? parsed.summaryHint.trim().slice(0, 100) : undefined;

          readCache.set(
            cacheKey,
            { intentTypes: safeTypes, expandedKeywords: safeKws, summaryHint: safeHint },
            900_000
          );

          aiEnhanced = true;
          expandedTerms = Array.from(new Set([...expandedTerms, ...safeKws])).slice(0, 16);
          if (safeTypes.length > 0) {
            intentTypes = Array.from(new Set([...intentTypes, ...safeTypes]));
          }
          aiSummaryHint = safeHint;
        } catch {
          // Graceful non-blocking fallback to deterministic NLP expansion
        }
      }
    }

    return {
      originalQuery: trimmed,
      cleanedQuery,
      keywords: keywords.length > 0 ? keywords : [trimmed.toLowerCase()],
      expandedTerms: expandedTerms.length > 0 ? expandedTerms : [trimmed.toLowerCase()],
      intentTypes,
      aiEnhanced,
      aiSummaryHint,
    };
  },

  async resolveUserSearchScope(user: AuthActor): Promise<UserSearchScope> {
    const cacheKey = `search:scope:${user.id}:${user.role}`;
    const cached = readCache.get<UserSearchScope>(cacheKey);
    if (cached) return cached;

    const scope: UserSearchScope = {
      authorizedStudentCourseIds: [],
      approvedProgrammeIds: [],
      manageableInstructorCourseIds: [],
    };

    if (user.role === Role.STUDENT) {
      const [progRows, enrollmentRows] = await Promise.all([
        typeof (prisma as any).programmeEnrollment?.findMany === 'function'
          ? (prisma as any).programmeEnrollment.findMany({
              where: { studentId: user.id, status: 'APPROVED' },
              select: { programmeId: true },
            })
          : Promise.resolve([]),
        prisma.enrollment.findMany({
          where: { userId: user.id, status: { not: EnrollmentStatus.DROPPED } },
          include: {
            course: {
              select: { id: true, programmeId: true, publicationStatus: true },
            },
          },
        }),
      ]);

      const approvedSet = new Set<string>(
        Array.isArray(progRows) ? progRows.map((p: any) => p.programmeId) : []
      );
      scope.approvedProgrammeIds = Array.from(approvedSet);

      scope.authorizedStudentCourseIds = enrollmentRows
        .filter(
          (e) =>
            e.course.publicationStatus !== PublicationStatus.DRAFT &&
            (e.status === EnrollmentStatus.COMPLETED ||
              e.course.publicationStatus === PublicationStatus.ARCHIVED ||
              !e.course.programmeId ||
              approvedSet.has(e.course.programmeId))
        )
        .map((e) => e.course.id);
    } else if (user.role === Role.INSTRUCTOR) {
      const whereScope = await instructorCourseScopeWhere(user);
      const ownedCourses = await prisma.course.findMany({
        where: whereScope as any,
        select: { id: true },
      });
      scope.manageableInstructorCourseIds = ownedCourses.map((c) => c.id);
    }

    readCache.set(cacheKey, scope, 30_000);
    return scope;
  },

  async executeSearch(
    user: AuthActor,
    params: {
      q: string;
      type: SearchEntityType;
      limit: number;
      ai: boolean;
    }
  ): Promise<{
    query: string;
    intent: SearchIntentAnalysis;
    results: SearchResultItem[];
    total: number;
    countsByType: Record<string, number>;
    tookMs: number;
    cached: boolean;
  }> {
    const startedAt = Date.now();
    const normKey = `search:res:${user.id}:${user.role}:${params.q.toLowerCase()}:${params.type}:${params.limit}:${params.ai ? '1' : '0'}`;
    const cachedResult = readCache.get<any>(normKey);
    if (cachedResult) {
      return {
        ...cachedResult,
        tookMs: Date.now() - startedAt,
        cached: true,
      };
    }

    const [intent, scope] = await Promise.all([
      this.analyzeSearchIntent(params.q, params.ai),
      this.resolveUserSearchScope(user),
    ]);

    const want = (t: Exclude<SearchEntityType, 'ALL'>) =>
      params.type === 'ALL' || params.type === t;

    const queryTerms = intent.expandedTerms;
    const cleanedLower = intent.cleanedQuery;
    const studentAuthorizedSet = new Set(scope.authorizedStudentCourseIds);
    const instructorManageSet = new Set(scope.manageableInstructorCourseIds);

    const isAdmin = user.role === Role.ADMIN;
    const isInstructor = user.role === Role.INSTRUCTOR;
    const isStudent = user.role === Role.STUDENT;

    const [
      programmes,
      courses,
      modules,
      lessons,
      materials,
      assignments,
      quizzes,
      announcements,
      users,
    ] = await Promise.all([
      // 1. Programmes
      want('PROGRAMME')
        ? prisma.programme.findMany({
            where: {
              ...(isAdmin ? {} : { status: ProgrammeStatus.ACTIVE }),
              OR: buildContainsOrFilters(['title', 'code', 'shortDescription', 'certificationCategory'], queryTerms),
            },
            select: {
              id: true,
              code: true,
              title: true,
              shortDescription: true,
              certificationCategory: true,
              certificationLevel: true,
              status: true,
            },
            take: 10,
          })
        : Promise.resolve([]),

      // 2. Courses
      want('COURSE')
        ? prisma.course.findMany({
            where: {
              ...(isAdmin
                ? {}
                : isInstructor
                ? {
                    OR: [
                      { id: { in: scope.manageableInstructorCourseIds } },
                      {
                        publicationStatus: PublicationStatus.PUBLISHED,
                        approvalStatus: CourseApprovalStatus.APPROVED,
                      },
                    ],
                  }
                : {
                    OR: [
                      {
                        publicationStatus: PublicationStatus.PUBLISHED,
                        approvalStatus: CourseApprovalStatus.APPROVED,
                      },
                      ...(scope.authorizedStudentCourseIds.length > 0
                        ? [{ id: { in: scope.authorizedStudentCourseIds } }]
                        : []),
                    ],
                  }),
              AND: [
                {
                  OR: buildContainsOrFilters(
                    ['title', 'code', 'examCode', 'certificationTitle', 'category', 'description'],
                    queryTerms
                  ),
                },
              ],
            },
            select: {
              id: true,
              code: true,
              examCode: true,
              title: true,
              description: true,
              category: true,
              certificationTitle: true,
              difficultyLevel: true,
              publicationStatus: true,
              approvalStatus: true,
              programme: { select: { title: true } },
            },
            take: 14,
          })
        : Promise.resolve([]),

      // 3. Modules
      want('MODULE') &&
      (!isStudent || scope.authorizedStudentCourseIds.length > 0) &&
      (!isInstructor || scope.manageableInstructorCourseIds.length > 0)
        ? prisma.module.findMany({
            where: {
              ...(isAdmin
                ? {}
                : isInstructor
                ? { courseId: { in: scope.manageableInstructorCourseIds } }
                : {
                    courseId: { in: scope.authorizedStudentCourseIds },
                    publicationStatus: PublicationStatus.PUBLISHED,
                  }),
              OR: buildContainsOrFilters(['title', 'description'], queryTerms),
            },
            select: {
              id: true,
              title: true,
              description: true,
              courseId: true,
              course: { select: { id: true, title: true } },
            },
            take: 10,
          })
        : Promise.resolve([]),

      // 4. Lessons
      want('LESSON') &&
      (!isStudent || scope.authorizedStudentCourseIds.length > 0) &&
      (!isInstructor || scope.manageableInstructorCourseIds.length > 0)
        ? prisma.lesson.findMany({
            where: {
              ...(isAdmin
                ? {}
                : isInstructor
                ? { module: { courseId: { in: scope.manageableInstructorCourseIds } } }
                : {
                    publicationStatus: PublicationStatus.PUBLISHED,
                    module: {
                      publicationStatus: PublicationStatus.PUBLISHED,
                      courseId: { in: scope.authorizedStudentCourseIds },
                    },
                  }),
              OR: buildContainsOrFilters(['title', 'description'], queryTerms),
            },
            select: {
              id: true,
              title: true,
              description: true,
              contentType: true,
              module: {
                select: {
                  title: true,
                  courseId: true,
                  course: { select: { id: true, title: true } },
                },
              },
            },
            take: 12,
          })
        : Promise.resolve([]),

      // 5. Learning Materials (LessonResource)
      want('MATERIAL') &&
      (!isStudent || scope.authorizedStudentCourseIds.length > 0) &&
      (!isInstructor || scope.manageableInstructorCourseIds.length > 0)
        ? prisma.lessonResource.findMany({
            where: {
              ...(isAdmin
                ? {}
                : isInstructor
                ? { lesson: { module: { courseId: { in: scope.manageableInstructorCourseIds } } } }
                : {
                    lesson: {
                      publicationStatus: PublicationStatus.PUBLISHED,
                      module: {
                        publicationStatus: PublicationStatus.PUBLISHED,
                        courseId: { in: scope.authorizedStudentCourseIds },
                      },
                    },
                  }),
              OR: buildContainsOrFilters(['title'], queryTerms),
            },
            select: {
              id: true,
              title: true,
              resourceType: true,
              lessonId: true,
              lesson: {
                select: {
                  id: true,
                  title: true,
                  module: { select: { courseId: true, course: { select: { title: true } } } },
                },
              },
            },
            take: 10,
          })
        : Promise.resolve([]),

      // 6. Assignments
      want('ASSIGNMENT') &&
      (!isStudent || scope.authorizedStudentCourseIds.length > 0) &&
      (!isInstructor || scope.manageableInstructorCourseIds.length > 0)
        ? prisma.assignment.findMany({
            where: {
              ...(isAdmin
                ? {}
                : isInstructor
                ? { courseId: { in: scope.manageableInstructorCourseIds } }
                : {
                    courseId: { in: scope.authorizedStudentCourseIds },
                    status: 'PUBLISHED',
                  }),
              OR: buildContainsOrFilters(['title', 'instructions'], queryTerms),
            },
            select: {
              id: true,
              title: true,
              instructions: true,
              courseId: true,
              dueDate: true,
              course: { select: { title: true } },
            },
            take: 10,
          })
        : Promise.resolve([]),

      // 7. Assessments / Quizzes
      want('QUIZ') &&
      (!isStudent || scope.authorizedStudentCourseIds.length > 0) &&
      (!isInstructor || scope.manageableInstructorCourseIds.length > 0)
        ? prisma.quiz.findMany({
            where: {
              ...(isAdmin
                ? {}
                : isInstructor
                ? { courseId: { in: scope.manageableInstructorCourseIds } }
                : {
                    courseId: { in: scope.authorizedStudentCourseIds },
                    publicationStatus: PublicationStatus.PUBLISHED,
                  }),
              OR: buildContainsOrFilters(['title', 'instructions'], queryTerms),
            },
            select: {
              id: true,
              title: true,
              instructions: true,
              courseId: true,
              timeLimitMinutes: true,
              course: { select: { title: true } },
            },
            take: 10,
          })
        : Promise.resolve([]),

      // 8. Announcements (strictly recipientId = user.id)
      want('ANNOUNCEMENT')
        ? prisma.notification.findMany({
            where: {
              recipientId: user.id,
              type: 'ANNOUNCEMENT',
              OR: buildContainsOrFilters(['title', 'content'], queryTerms),
            },
            select: {
              id: true,
              title: true,
              content: true,
              actionUrl: true,
              courseId: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 8,
          })
        : Promise.resolve([]),

      // 9. Users (NEVER returned to Students; Trainers see ONLY students in their courses; Admins see all)
      want('USER') && !isStudent
        ? isAdmin
          ? prisma.user.findMany({
              where: {
                OR: buildContainsOrFilters(['name', 'email'], queryTerms),
              },
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                accountStatus: true,
              },
              take: 10,
            })
          : scope.manageableInstructorCourseIds.length > 0
          ? prisma.enrollment.findMany({
              where: {
                courseId: { in: scope.manageableInstructorCourseIds },
                status: { not: EnrollmentStatus.DROPPED },
                user: {
                  role: Role.STUDENT,
                  OR: buildContainsOrFilters(['name', 'email'], queryTerms),
                },
              },
              select: {
                courseId: true,
                course: { select: { title: true } },
                user: { select: { id: true, name: true, email: true, role: true } },
              },
              take: 10,
            })
          : Promise.resolve([])
        : Promise.resolve([]),
    ]);

    const items: SearchResultItem[] = [];
    const rolePrefix = isAdmin ? '/admin' : isInstructor ? '/instructor' : '/student';
    const intentBoost = (t: Exclude<SearchEntityType, 'ALL'>) =>
      intent.intentTypes.includes(t) ? 14 : 0;

    for (const p of programmes) {
      const score =
        scoreFieldMatch(p.title, cleanedLower, intent.keywords, queryTerms, 18) +
        scoreFieldMatch(p.code, cleanedLower, intent.keywords, queryTerms, 16) +
        scoreFieldMatch(p.certificationCategory, cleanedLower, intent.keywords, queryTerms, 12) +
        scoreFieldMatch(p.shortDescription, cleanedLower, intent.keywords, queryTerms, 8) +
        intentBoost('PROGRAMME');
      items.push({
        id: p.id,
        type: 'PROGRAMME',
        title: p.title,
        description: p.shortDescription || 'Structured Microsoft Certification pathway.',
        category: p.certificationCategory || 'Learning Programme',
        badge: p.certificationLevel || p.code || undefined,
        url: `${rolePrefix}/programmes/${p.id}`,
        matchedReason: 'Matches programme title or certification category',
        score,
      });
    }

    for (const c of courses) {
      const score =
        scoreFieldMatch(c.title, cleanedLower, intent.keywords, queryTerms, 20) +
        scoreFieldMatch(c.examCode, cleanedLower, intent.keywords, queryTerms, 22) +
        scoreFieldMatch(c.code, cleanedLower, intent.keywords, queryTerms, 18) +
        scoreFieldMatch(c.certificationTitle, cleanedLower, intent.keywords, queryTerms, 12) +
        scoreFieldMatch(c.category, cleanedLower, intent.keywords, queryTerms, 10) +
        scoreFieldMatch(c.description, cleanedLower, intent.keywords, queryTerms, 6) +
        intentBoost('COURSE');

      const courseUrl = isAdmin
        ? `/admin/courses/${c.id}`
        : isInstructor
        ? instructorManageSet.has(c.id)
          ? `/instructor/courses/${c.id}/hub`
          : `/instructor/courses/${c.id}/preview`
        : studentAuthorizedSet.has(c.id)
        ? `/student/learn/${c.id}`
        : `/student/courses/${c.id}`;

      items.push({
        id: c.id,
        type: 'COURSE',
        title: c.title,
        description: (c.description || '').slice(0, 160),
        category: c.category || 'Course',
        badge: c.examCode || c.difficultyLevel,
        subtitle: c.programme?.title || c.certificationTitle || undefined,
        url: courseUrl,
        matchedReason: c.examCode ? `Aligned to ${c.examCode}` : 'Matches course title or syllabus',
        score,
      });
    }

    for (const m of modules) {
      const score =
        scoreFieldMatch(m.title, cleanedLower, intent.keywords, queryTerms, 17) +
        scoreFieldMatch(m.description, cleanedLower, intent.keywords, queryTerms, 8) +
        intentBoost('MODULE');
      items.push({
        id: m.id,
        type: 'MODULE',
        title: m.title,
        description: (m.description || `Module in ${m.course.title}`).slice(0, 150),
        category: 'Course Module',
        subtitle: m.course.title,
        url: isAdmin
          ? `/admin/courses/${m.courseId}`
          : isInstructor
          ? `/instructor/courses/${m.courseId}/curriculum`
          : `/student/learn/${m.courseId}`,
        matchedReason: `Module inside ${m.course.title}`,
        score,
      });
    }

    for (const l of lessons) {
      const score =
        scoreFieldMatch(l.title, cleanedLower, intent.keywords, queryTerms, 18) +
        scoreFieldMatch(l.description, cleanedLower, intent.keywords, queryTerms, 9) +
        intentBoost('LESSON');
      const courseId = l.module.courseId;
      items.push({
        id: l.id,
        type: 'LESSON',
        title: l.title,
        description: (l.description || `${l.contentType} lesson in ${l.module.title}`).slice(0, 150),
        category: 'Lesson',
        badge: l.contentType,
        subtitle: `${l.module.course.title} · ${l.module.title}`,
        url: isAdmin
          ? `/admin/courses/${courseId}`
          : isInstructor
          ? `/instructor/courses/${courseId}/curriculum`
          : `/student/learn/${courseId}/lessons/${l.id}`,
        matchedReason: `Lesson in ${l.module.title}`,
        score,
      });
    }

    for (const mat of materials) {
      const score =
        scoreFieldMatch(mat.title, cleanedLower, intent.keywords, queryTerms, 16) +
        intentBoost('MATERIAL');
      const courseId = mat.lesson.module.courseId;
      items.push({
        id: mat.id,
        type: 'MATERIAL',
        title: mat.title,
        description: `${mat.resourceType} attached to ${mat.lesson.title}`,
        category: 'Learning Material',
        badge: mat.resourceType,
        subtitle: mat.lesson.module.course.title,
        url: isAdmin
          ? `/admin/courses/${courseId}`
          : isInstructor
          ? `/instructor/courses/${courseId}/curriculum`
          : `/student/learn/${courseId}/lessons/${mat.lessonId}`,
        matchedReason: `Resource for ${mat.lesson.title}`,
        score,
      });
    }

    for (const a of assignments) {
      const score =
        scoreFieldMatch(a.title, cleanedLower, intent.keywords, queryTerms, 17) +
        scoreFieldMatch(a.instructions, cleanedLower, intent.keywords, queryTerms, 7) +
        intentBoost('ASSIGNMENT');
      items.push({
        id: a.id,
        type: 'ASSIGNMENT',
        title: a.title,
        description: (a.instructions || '').slice(0, 150),
        category: 'Assignment',
        subtitle: a.course.title,
        url: isAdmin
          ? `/admin/courses/${a.courseId}`
          : isInstructor
          ? `/instructor/courses/${a.courseId}/hub`
          : `/student/learn/${a.courseId}`,
        matchedReason: `Coursework in ${a.course.title}`,
        score,
      });
    }

    for (const q of quizzes) {
      const score =
        scoreFieldMatch(q.title, cleanedLower, intent.keywords, queryTerms, 17) +
        scoreFieldMatch(q.instructions, cleanedLower, intent.keywords, queryTerms, 7) +
        intentBoost('QUIZ');
      items.push({
        id: q.id,
        type: 'QUIZ',
        title: q.title,
        description: (q.instructions || `${q.timeLimitMinutes} min assessment in ${q.course.title}`).slice(0, 150),
        category: 'Assessment / Quiz',
        badge: `${q.timeLimitMinutes}m`,
        subtitle: q.course.title,
        url: isAdmin
          ? `/admin/courses/${q.courseId}`
          : isInstructor
          ? `/instructor/quizzes/${q.id}/results`
          : `/student/quizzes/${q.id}`,
        matchedReason: `Assessment in ${q.course.title}`,
        score,
      });
    }

    for (const ann of announcements) {
      const score =
        scoreFieldMatch(ann.title, cleanedLower, intent.keywords, queryTerms, 16) +
        scoreFieldMatch(ann.content, cleanedLower, intent.keywords, queryTerms, 8) +
        intentBoost('ANNOUNCEMENT');
      items.push({
        id: ann.id,
        type: 'ANNOUNCEMENT',
        title: ann.title,
        description: (ann.content || '').slice(0, 150),
        category: 'Announcement',
        url: ann.actionUrl || `${rolePrefix}/notifications`,
        matchedReason: 'Authorized portal announcement',
        score,
      });
    }

    if (want('USER') && !isStudent) {
      if (isAdmin) {
        for (const u of users as Array<any>) {
          const score =
            scoreFieldMatch(u.name, cleanedLower, intent.keywords, queryTerms, 19) +
            scoreFieldMatch(u.email, cleanedLower, intent.keywords, queryTerms, 16) +
            intentBoost('USER');
          items.push({
            id: u.id,
            type: 'USER',
            title: u.name,
            description: `${u.email} · ${u.accountStatus}`,
            category: 'User Account',
            badge: u.role,
            url: `/admin/users/${u.id}`,
            matchedReason: 'Matches user name or email',
            score,
          });
        }
      } else {
        const seenStudentIds = new Set<string>();
        for (const enr of users as Array<any>) {
          if (!enr.user || seenStudentIds.has(enr.user.id)) continue;
          seenStudentIds.add(enr.user.id);
          const score =
            scoreFieldMatch(enr.user.name, cleanedLower, intent.keywords, queryTerms, 18) +
            scoreFieldMatch(enr.user.email, cleanedLower, intent.keywords, queryTerms, 14) +
            intentBoost('USER');
          items.push({
            id: enr.user.id,
            type: 'USER',
            title: enr.user.name,
            description: `${enr.user.email} · Enrolled in ${enr.course?.title || 'your course'}`,
            category: 'Enrolled Student',
            badge: 'STUDENT',
            url: `/instructor/courses/${enr.courseId}/students`,
            matchedReason: 'Enrolled student in your course',
            score,
          });
        }
      }
    }

    if (want('FEATURE')) {
      for (const feat of LMS_FEATURE_CATALOGUE) {
        if (!feat.roles.includes(user.role)) continue;
        const kwText = feat.keywords.join(' ');
        const score =
          scoreFieldMatch(feat.title, cleanedLower, intent.keywords, queryTerms, 17) +
          scoreFieldMatch(kwText, cleanedLower, intent.keywords, queryTerms, 14) +
          scoreFieldMatch(feat.description, cleanedLower, intent.keywords, queryTerms, 7) +
          intentBoost('FEATURE');

        if (score >= 7) {
          items.push({
            id: feat.id,
            type: 'FEATURE',
            title: feat.title,
            description: feat.description,
            category: feat.category,
            badge: 'LMS Shortcut',
            url: feat.url,
            matchedReason: 'Portal feature shortcut',
            score,
          });
        }
      }
    }

    // Deduplicate and rank strictly descending by score
    const dedup = new Map<string, SearchResultItem>();
    for (const item of items) {
      const key = `${item.type}:${item.id}`;
      const existing = dedup.get(key);
      if (!existing || item.score > existing.score) {
        dedup.set(key, item);
      }
    }

    const sortedAll = Array.from(dedup.values()).sort((a, b) => b.score - a.score);
    const countsByType: Record<string, number> = {};
    for (const r of sortedAll) {
      countsByType[r.type] = (countsByType[r.type] || 0) + 1;
    }

    const finalResults = sortedAll.slice(0, params.limit);
    const payload = {
      query: params.q,
      intent,
      results: finalResults,
      total: sortedAll.length,
      countsByType,
      tookMs: Date.now() - startedAt,
      cached: false,
    };

    readCache.set(normKey, payload, 15_000);
    return payload;
  },

  async suggest(
    user: AuthActor,
    params: { q: string; limit: number }
  ): Promise<{
    suggestions: SearchSuggestionItem[];
    intentHint: string;
    tookMs: number;
  }> {
    const res = await this.executeSearch(user, {
      q: params.q,
      type: 'ALL',
      limit: params.limit,
      ai: false,
    });

    const suggestions: SearchSuggestionItem[] = res.results.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      category: r.category,
      url: r.url,
      subtitle: r.subtitle || r.badge,
    }));

    const intentHint =
      res.intent.intentTypes.length > 0
        ? `Intent: ${res.intent.intentTypes.slice(0, 3).join(', ')}`
        : 'Semantic + keyword match';

    return {
      suggestions,
      intentHint,
      tookMs: res.tookMs,
    };
  },
};
