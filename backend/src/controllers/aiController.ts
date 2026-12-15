import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { aiService, GroundingContext } from '../services/aiService.js';
import { recommendationService } from '../services/recommendationService.js';
import { competencyService } from '../services/competencyService.js';
import {
  assertStudentProgrammeApprovalForCourse,
  isAssignedProgrammeTrainer,
} from '../services/courseAccessService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AIRole, Role, PublicationStatus, EnrollmentStatus, ContentType } from '@prisma/client';
import { logger } from '../utils/logger.js';
import { readCache } from '../utils/ttlCache.js';

const activeUserStreams = new Set<string>();

const QUERY_STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'on', 'with',
  'what', 'how', 'why', 'when', 'which', 'can', 'you', 'explain', 'help', 'me',
  'about', 'this', 'that', 'course', 'lesson', 'module', 'does', 'my', 'please',
]);

function extractQueryKeywords(query?: string): string[] {
  if (!query) return [];
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !QUERY_STOP_WORDS.has(w))
    )
  ).slice(0, 12);
}

function shouldIncludeLmsGuide(promptText: string, hasCourseOrLesson: boolean): boolean {
  if (!hasCourseOrLesson) return true;
  return /\b(lms|portal|dashboard|submit|submission|upload|download|assign|assignment|progress|grade|grades|score|cert|certificate|enroll|enrol|enrollment|programme|program|catalogue|catalog|bookmark|notification|alert|profile|password|setting|settings|navigate|navigation|where do i|where can i|how do i find|how to access)\b/i.test(
    promptText
  );
}

const COMPACT_LMS_STUDENT_GUIDE =
  'TGL Student Portal Guide:\n' +
  '- Dashboard (/student/dashboard): View programme approval status, Continue Learning shortcut, My Enrolled Courses, upcoming assignments/assessments, unread notifications, and progress charts.\n' +
  '- My Programmes (/student/programmes): Browse pathways, open a programme to view status (Not Enrolled, Pending Approval, Approved, Rejected), and click Request Enrollment.\n' +
  '- My Enrolled Courses (/student/my-courses) & Catalogue (/student/courses): Open approved-programme courses and filter In Progress vs Completed.\n' +
  '- Learning Hub (/student/learn/:courseId): Study lessons, download materials, bookmark lessons, submit assignments (attach file or response text -> Submit Assignment), post in discussions, and take quizzes.\n' +
  '- Grades & Progress (/student/progress): View course completion breakdown, quiz scores, trainer feedback, employability competencies, bookmarks, and earned certificates.\n' +
  '- Notifications (/student/notifications): Review updates and click Configure Preferences.';

function buildRankedCourseContextSummary(
  course: any,
  query?: string,
  focusLessonId?: string
): {
  courseContentSummary: string;
  materialsSummary: string;
  sources: Array<{ title: string; ref: string }>;
} {
  const keywords = extractQueryKeywords(query);
  const modules = Array.isArray(course.modules) ? (course.modules as Array<any>) : [];
  const moduleTitles = modules.map((m, idx) => `M${idx + 1}: ${m.title}`).join(' | ');

  interface ScoredLesson {
    score: number;
    modTitle: string;
    les: any;
    line: string;
    resources: string[];
  }

  const scoredLessons: ScoredLesson[] = [];

  for (const mod of modules) {
    const modTitle = String(mod.title || 'Module');
    const modHaystack = `${modTitle} ${mod.description || ''}`.toLowerCase();
    for (const les of mod.lessons || []) {
      const lesTitle = String(les.title || 'Lesson');
      const objHint =
        Array.isArray(les.learningObjectives) && les.learningObjectives.length > 0
          ? ` [Outcomes: ${les.learningObjectives.join('; ')}]`
          : '';
      const rawBody =
        les.contentType === ContentType.ARTICLE && les.contentRef && !String(les.contentRef).startsWith('http')
          ? String(les.contentRef).slice(0, 320)
          : `${les.description || ''}`.slice(0, 260);

      const haystack = `${modHaystack} ${lesTitle} ${les.description || ''} ${objHint} ${rawBody}`.toLowerCase();
      let score = focusLessonId && les.id === focusLessonId ? 1000 : 0;
      for (const kw of keywords) {
        if (haystack.includes(kw)) {
          if (lesTitle.toLowerCase().includes(kw)) score += 10;
          else if (modTitle.toLowerCase().includes(kw)) score += 7;
          else score += 4;
        }
      }

      const line =
        les.contentType === ContentType.ARTICLE && les.contentRef && !String(les.contentRef).startsWith('http')
          ? `[${modTitle}] Lesson "${lesTitle}"${objHint}: ${String(les.contentRef).slice(0, 280)}`
          : `[${modTitle}] Lesson "${lesTitle}" (${les.contentType})${les.description ? `: ${les.description}` : ''}${objHint}`;

      const resources = (les.resources || []).map(
        (resItem: any) => `- [${resItem.resourceType}] ${resItem.title} (Lesson: ${lesTitle})`
      );

      scoredLessons.push({ score, modTitle, les, line, resources });
    }
  }

  // Sort strictly by relevance score, keeping curriculum order for ties
  const ranked = [...scoredLessons]
    .sort((a, b) => b.score - a.score)
    .slice(0, keywords.length > 0 || focusLessonId ? 3 : 5);

  const sources: Array<{ title: string; ref: string }> = ranked.map((item) => ({
    title: item.les.title,
    ref: `Module: ${item.modTitle}`,
  }));

  const resourceLines = ranked.flatMap((item) => item.resources).slice(0, 8);
  const lessonsBlock = ranked.map((item) => `  - ${item.line}`).join('\n') || '  (No published lessons yet)';

  const courseContentSummary = [
    moduleTitles ? `Modules Outline: ${moduleTitles}` : '',
    `Relevant Curriculum Materials:\n${lessonsBlock}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    courseContentSummary,
    materialsSummary: resourceLines.join('\n'),
    sources,
  };
}

export function clearAiCourseCache(): void {
  readCache.invalidatePrefix('courses:ai-index:');
  readCache.invalidatePrefix('lessons:ai-index:');
}

export const aiController = {
  /**
   * Health and configuration status of the AI Learning Assistant
   */
  async getStatus(_req: Request, res: Response): Promise<void> {
    const isConfigured = aiService.isConfigured();
    const provider = aiService.getProvider();
    const model = aiService.getModel();

    if (!isConfigured) {
      ApiResponse.success(res, {
        status: 'unconfigured',
        provider,
        model,
        isConfigured: false,
        message:
          provider === 'ollama'
            ? 'Local Ollama AI Assistant is not configured.'
            : 'AI provider credentials (OPENAI_API_KEY) are not configured. The service is currently in unconfigured standby mode.',
      });
      return;
    }

    const health = await aiService.checkProviderHealth();
    ApiResponse.success(res, {
      status: health.isHealthy ? 'operational' : 'unconfigured',
      provider: health.provider,
      model: health.model,
      recommendedFastModel: health.recommendedFastModel || health.model,
      installedModels: health.installedModels || [],
      isConfigured: health.isHealthy,
      zeroCostMode: health.provider === 'ollama',
      message: health.message,
    });
  },

  async warmup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const requestedModel = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const result = await aiService.warmLocalModel(requestedModel);
      ApiResponse.success(res, result, result.warmed ? 'Local AI model pre-warmed.' : 'Warmup skipped or model offline.');
    } catch (err) {
      next(err);
    }
  },

  /**
   * Retrieves authorized progress summary strictly for the signed-in student (`req.user.id`).
   */
  async getStudentCourseProgressSummary(
    user: { id: string; role: Role },
    courseId: string
  ): Promise<string | undefined> {
    if (user.role !== Role.STUDENT) return undefined;
    try {
      const [totalPublishedLessons, completedLessons, latestAttempts] = await Promise.all([
        typeof prisma.lesson?.count === 'function'
          ? prisma.lesson.count({
              where: {
                module: { courseId },
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            })
          : Promise.resolve(0),
        typeof prisma.lessonProgress?.count === 'function'
          ? prisma.lessonProgress.count({
              where: {
                userId: user.id,
                isCompleted: true,
                lesson: { module: { courseId }, publicationStatus: PublicationStatus.PUBLISHED },
              },
            })
          : Promise.resolve(0),
        typeof prisma.quizAttempt?.findMany === 'function'
          ? prisma.quizAttempt.findMany({
              where: {
                studentId: user.id,
                status: 'EVALUATED',
                quiz: { courseId },
              },
              select: {
                percentage: true,
                quiz: { select: { title: true, passingPercentage: true } },
              },
              orderBy: { submittedAt: 'desc' },
              take: 2,
            })
          : Promise.resolve([] as Array<any>),
      ]);

      const parts: string[] = [];
      if (typeof totalPublishedLessons === 'number' && totalPublishedLessons > 0) {
        const pct = Math.round(((completedLessons || 0) / totalPublishedLessons) * 100);
        parts.push(`Course progress: ${completedLessons || 0}/${totalPublishedLessons} published lessons completed (${pct}%).`);
      }
      if (Array.isArray(latestAttempts) && latestAttempts.length > 0) {
        const scoreStr = latestAttempts
          .map((a) => `${a.quiz?.title || 'Quiz'}: ${a.percentage}% (pass ${a.quiz?.passingPercentage ?? 70}%)`)
          .join('; ');
        parts.push(`Recent evaluated assessments: ${scoreStr}`);
      }
      return parts.length > 0 ? parts.join(' ') : undefined;
    } catch {
      return undefined;
    }
  },

  /**
   * Validates course context, extracts rich syllabus, learning outcomes, materials,
   * certification alignment, assessment guidance (without answer keys), and mapped competencies.
   */
  async validateCourseContext(
    user: { id: string; role: Role },
    courseId: string,
    queryHint?: string,
    focusLessonId?: string
  ): Promise<{
    courseTitle: string;
    courseDescription: string;
    certificationAlignment?: string;
    difficultyLevel?: string;
    studentProgressSummary?: string;
    learningObjectives: string[];
    courseContentSummary: string;
    materialsSummary: string;
    assessmentGuidance: string;
    competencySummary: string;
    sources: Array<{ title: string; ref: string }>;
    cacheHit?: boolean;
  }> {
    const isMockedCourseRepo = Boolean((prisma.course.findUnique as any)?.mock);
    const cacheKey = `courses:ai-index:${courseId}:${user.role === Role.STUDENT ? 'pub' : 'all'}`;
    let course = !isMockedCourseRepo ? readCache.get<any>(cacheKey) : undefined;
    const cacheHit = Boolean(course);

    if (!course) {
      course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          programme: {
            select: { id: true, title: true },
          },
          modules: {
            orderBy: { ordering: 'asc' },
            include: {
              lessons: {
                where: user.role === Role.STUDENT ? { publicationStatus: PublicationStatus.PUBLISHED } : undefined,
                orderBy: { ordering: 'asc' },
                select: {
                  id: true,
                  title: true,
                  description: true,
                  learningObjectives: true,
                  contentRef: true,
                  contentType: true,
                  resources: {
                    select: { title: true, resourceType: true },
                  },
                },
              },
            },
          },
          quizzes: {
            where: user.role === Role.STUDENT ? { publicationStatus: PublicationStatus.PUBLISHED } : undefined,
            select: { title: true, instructions: true, passingPercentage: true },
          },
          assignments: {
            where: user.role === Role.STUDENT ? { status: 'PUBLISHED' } : undefined,
            select: { title: true, instructions: true, maxScore: true },
          },
          competencyMappings: {
            include: {
              competency: {
                select: { code: true, name: true, description: true, evidenceRequirements: true },
              },
            },
          },
        },
      });
      if (course && !isMockedCourseRepo) {
        readCache.set(cacheKey, course, 300_000);
      }
    }

    if (!course) {
      throw ApiError.notFound(`Course with ID ${courseId} not found.`);
    }

    if (user.role === Role.STUDENT) {
      if (course.publicationStatus === PublicationStatus.DRAFT) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }
      await assertStudentProgrammeApprovalForCourse(user, course.programmeId);
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId: course.id,
          },
        },
      });
      if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
        throw ApiError.forbidden('Active enrollment required to access course learning materials context (enrolled or completed).');
      }
    } else if (user.role === Role.INSTRUCTOR) {
      const isAssigned =
        course.instructorId !== user.id &&
        (await isAssignedProgrammeTrainer(user.id, course.programmeId));
      if (course.instructorId !== user.id && !isAssigned) {
        throw ApiError.forbidden('You can only consult on courses assigned to you.');
      }
    }

    const { courseContentSummary, materialsSummary, sources } = buildRankedCourseContextSummary(
      course,
      queryHint,
      focusLessonId
    );

    const assessmentLines: string[] = [];
    for (const q of ((course as any).quizzes || []) as Array<any>) {
      assessmentLines.push(
        `- Assessment "${q.title}" (Pass threshold: ${q.passingPercentage ?? 70}%)${q.instructions ? `: ${q.instructions.substring(0, 180)}` : ''}`
      );
    }
    for (const a of ((course as any).assignments || []) as Array<any>) {
      assessmentLines.push(
        `- Assignment "${a.title}" (Max ${a.maxScore} pts)${a.instructions ? `: ${a.instructions.substring(0, 180)}` : ''}`
      );
    }

    const competencyLines: string[] = [];
    for (const cm of ((course as any).competencyMappings || []) as Array<any>) {
      if (cm.competency) {
        competencyLines.push(
          `- ${cm.competency.code} ${cm.competency.name}: ${cm.competency.description}`
        );
      }
    }

    const certParts = [
      (course as any).examCode ? `Exam ${(course as any).examCode}` : '',
      (course as any).certificationTitle || '',
      (course as any).certificationLevel ? `Level: ${(course as any).certificationLevel}` : '',
      (course as any).programme?.title ? `Programme: ${(course as any).programme.title}` : '',
    ].filter(Boolean);

    const learningObjectives = Array.isArray((course as any).learningObjectives)
      ? ((course as any).learningObjectives as string[])
      : [];
    const studentProgressSummary = await this.getStudentCourseProgressSummary(user, course.id);

    return {
      courseTitle: course.title,
      courseDescription: course.description,
      certificationAlignment: certParts.length > 0 ? certParts.join(' | ') : undefined,
      difficultyLevel: (course as any).difficultyLevel || undefined,
      studentProgressSummary,
      learningObjectives,
      courseContentSummary,
      materialsSummary,
      assessmentGuidance: assessmentLines.join('\n'),
      competencySummary: competencyLines.slice(0, 5).join('\n'),
      sources,
      cacheHit,
    };
  },

  /**
   * Validates lesson context, verifies permissions, and extracts grounding content + materials
   */
  async validateLessonContext(
    user: { id: string; role: Role },
    lessonId: string
  ): Promise<{
    lessonTitle: string;
    lessonContent: string;
    courseContentSummary?: string;
    learningObjectives: string[];
    materialsSummary: string;
    competencySummary: string;
    courseTitle: string;
    courseId: string;
    certificationAlignment?: string;
    difficultyLevel?: string;
    studentProgressSummary?: string;
    sources: Array<{ title: string; ref: string }>;
  }> {
    const isMockedLessonRepo = Boolean((prisma.lesson.findUnique as any)?.mock);
    const lessonCacheKey = `lessons:ai-index:${lessonId}:${user.role === Role.STUDENT ? 'pub' : 'all'}`;
    let lesson = !isMockedLessonRepo ? readCache.get<any>(lessonCacheKey) : undefined;

    if (!lesson) {
      lesson = await prisma.lesson.findUnique({
        where: { id: lessonId },
        include: {
          resources: {
            select: { title: true, resourceType: true },
          },
          competencyMappings: {
            include: {
              competency: {
                select: { code: true, name: true, description: true },
              },
            },
          },
          module: {
            include: {
              course: true,
              lessons: {
                where: user.role === Role.STUDENT ? { publicationStatus: PublicationStatus.PUBLISHED } : undefined,
                orderBy: { ordering: 'asc' },
                select: { id: true, title: true, ordering: true },
              },
            },
          },
        },
      });
      if (lesson && !isMockedLessonRepo) {
        readCache.set(lessonCacheKey, lesson, 300_000);
      }
    }

    if (!lesson) {
      throw ApiError.notFound(`Lesson with ID ${lessonId} not found.`);
    }

    const course = lesson.module.course;

    if (user.role === Role.STUDENT) {
      if (
        course.publicationStatus === PublicationStatus.DRAFT ||
        lesson.publicationStatus !== PublicationStatus.PUBLISHED
      ) {
        throw ApiError.notFound(`Lesson with ID ${lessonId} not found.`);
      }
      await assertStudentProgrammeApprovalForCourse(user, course.programmeId);
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId: course.id,
          },
        },
      });
      if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
        throw ApiError.forbidden('Active enrollment required to access lesson learning materials context (enrolled or completed).');
      }
    } else if (user.role === Role.INSTRUCTOR) {
      const isAssigned =
        course.instructorId !== user.id &&
        (await isAssignedProgrammeTrainer(user.id, course.programmeId));
      if (course.instructorId !== user.id && !isAssigned) {
        throw ApiError.forbidden('You can only access learning materials for courses assigned to you.');
      }
    }

    const resources = ((lesson as any).resources || []) as Array<{ title: string; resourceType: string }>;
    const mappings = ((lesson as any).competencyMappings || []) as Array<any>;
    const learningObjectives = Array.isArray((lesson as any).learningObjectives)
      ? ((lesson as any).learningObjectives as string[])
      : [];

    const rawRef = lesson.contentRef ? String(lesson.contentRef) : '';
    const boundedRef = rawRef.length > 950 ? `${rawRef.slice(0, 950)}...` : rawRef;
    const lessonBody = [
      `${lesson.title}: ${boundedRef}`,
      (lesson as any).description ? `Description: ${String((lesson as any).description).slice(0, 200)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const siblingLessons = Array.isArray((lesson.module as any)?.lessons)
      ? ((lesson.module as any).lessons as Array<{ id: string; title: string }>)
      : [];
    const courseContentSummary =
      siblingLessons.length > 0
        ? `Current Module "${lesson.module.title}": ${siblingLessons
            .slice(0, 6)
            .map((l, idx) => `${idx + 1}. ${l.title}${l.id === lesson.id ? ' [Active]' : ''}`)
            .join(' | ')}`
        : `Current Module: "${lesson.module.title}"`;

    const certParts = [
      (course as any).examCode ? `Exam ${(course as any).examCode}` : '',
      (course as any).certificationTitle || '',
      (course as any).certificationLevel ? `Level: ${(course as any).certificationLevel}` : '',
    ].filter(Boolean);
    const studentProgressSummary = await this.getStudentCourseProgressSummary(user, course.id);

    return {
      lessonTitle: lesson.title,
      lessonContent: lessonBody,
      courseContentSummary,
      learningObjectives: learningObjectives.slice(0, 3),
      materialsSummary: resources.slice(0, 4).map((r) => `- [${r.resourceType}] ${r.title}`).join('\n'),
      competencySummary: mappings
        .filter((m) => m.competency)
        .slice(0, 3)
        .map((m) => `- ${m.competency.code} ${m.competency.name}`)
        .join('\n'),
      courseTitle: course.title,
      courseId: course.id,
      certificationAlignment: certParts.length > 0 ? certParts.join(' | ') : undefined,
      difficultyLevel: (course as any).difficultyLevel || undefined,
      studentProgressSummary,
      sources: [
        {
          title: lesson.title,
          ref: `Course: ${course.title}, Module: ${lesson.module.title}`,
        },
        ...resources.map((r) => ({
          title: r.title,
          ref: `Material (${r.resourceType}) — ${lesson.title}`,
        })),
      ],
    };
  },

  /**
   * Helper: record conversation turn in database with provider/model evaluation provenance
   */
  async recordTurn(
    userId: string,
    userPrompt: string,
    assistantReply: string,
    courseId?: string,
    conversationId?: string,
    titleDefault = 'Academic Consultation',
    meta?: {
      mode?: string;
      latencyMs?: number;
      isGrounded?: boolean;
      model?: string;
    }
  ): Promise<string> {
    let targetConvId = conversationId;

    if (targetConvId) {
      const existing = await prisma.aIConversation.findUnique({
        where: { id: targetConvId },
      });
      if (!existing) {
        throw ApiError.notFound(`Conversation with ID ${targetConvId} not found.`);
      }
      if (existing.userId !== userId) {
        throw ApiError.forbidden('You do not have permission to append to this conversation.');
      }
    } else {
      const newConv = await prisma.aIConversation.create({
        data: {
          userId,
          courseId: courseId || null,
          title: userPrompt.length > 50 ? `${userPrompt.substring(0, 47)}...` : userPrompt || titleDefault,
        },
      });
      targetConvId = newConv.id;
    }

    const provider = aiService.getProvider();
    const model = aiService.getModel(meta?.model);
    const turnNow = Date.now();

    // Persist USER and ASSISTANT with +2ms gap so descending window queries never invert turn order
    await prisma.aIMessage.createMany({
      data: [
        {
          conversationId: targetConvId,
          role: AIRole.USER,
          content: aiService.sanitizeInput(userPrompt),
          mode: meta?.mode ?? null,
          createdAt: new Date(turnNow),
        },
        {
          conversationId: targetConvId,
          role: AIRole.ASSISTANT,
          content: assistantReply,
          provider,
          model,
          mode: meta?.mode ?? null,
          latencyMs: meta?.latencyMs ?? null,
          isGrounded: meta?.isGrounded ?? null,
          createdAt: new Date(turnNow + 2),
        },
      ],
    });

    return targetConvId;
  },

  /**
   * Shared helper to authorize and retrieve multi-turn conversation + targeted course/lesson grounding.
   */
  async resolveChatContextAndHistory(
    user: { id: string; role: Role },
    params: {
      promptText: string;
      courseId?: string;
      lessonId?: string;
      conversationId?: string;
      pageContext?: string;
    }
  ): Promise<{
    groundingContext?: GroundingContext;
    sources: Array<{ title: string; ref: string }>;
    effectiveCourseId?: string;
    conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
    retrievalMs: number;
    cacheHit: boolean;
  }> {
    const retrievalStart = Date.now();
    let groundingContext: GroundingContext | undefined;
    let sources: Array<{ title: string; ref: string }> = [];
    let effectiveCourseId = params.courseId;
    let conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    let cacheHit = false;

    const hasExplicitTarget = Boolean(params.lessonId || params.courseId);
    const includeLmsGuide = shouldIncludeLmsGuide(params.promptText, hasExplicitTarget);

    let studentPortalSnapshot: { summaryText: string; cacheHit: boolean } | null = null;
    if (
      user.role === Role.STUDENT &&
      (!hasExplicitTarget || includeLmsGuide) &&
      typeof prisma.enrollment?.findMany === 'function'
    ) {
      const portalCacheKey = `ai-student-portal-ctx:${user.id}`;
      const cachedPortal = readCache.get<string>(portalCacheKey);
      if (cachedPortal) {
        studentPortalSnapshot = { summaryText: cachedPortal, cacheHit: true };
      } else {
        try {
          const [progRows, courseEnrollRows] = await Promise.all([
            typeof (prisma as any).programmeEnrollment?.findMany === 'function'
              ? (prisma as any).programmeEnrollment.findMany({
                  where: { studentId: user.id },
                  include: { programme: { select: { title: true, code: true } } },
                  orderBy: { updatedAt: 'desc' },
                  take: 6,
                })
              : Promise.resolve([]),
            prisma.enrollment.findMany({
              where: { userId: user.id, status: { not: EnrollmentStatus.DROPPED } },
              include: { course: { select: { title: true, code: true } } },
              orderBy: { enrolledAt: 'desc' },
              take: 6,
            }),
          ]);
          const progList = Array.isArray(progRows)
            ? progRows
                .map((p: any) => `${p.programme?.title || 'Programme'} [${p.status}]`)
                .join(', ')
            : '';
          const courseList = Array.isArray(courseEnrollRows)
            ? courseEnrollRows
                .map((e: any) => `${e.course?.title || 'Course'} (${e.status})`)
                .join(', ')
            : '';
          const built = [
            progList ? `Programme Enrollments: ${progList}.` : 'Programme Enrollments: None requested yet.',
            courseList ? `Enrolled Courses: ${courseList}.` : 'Enrolled Courses: None yet.',
          ].join(' ');
          readCache.set(portalCacheKey, built, 60_000);
          studentPortalSnapshot = { summaryText: built, cacheHit: false };
        } catch {
          studentPortalSnapshot = null;
        }
      }
    }

    if (params.conversationId) {
      const existingConv = await prisma.aIConversation.findUnique({
        where: { id: params.conversationId },
        include: {
          messages: {
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 8,
          },
        },
      });

      if (!existingConv) {
        throw ApiError.notFound(`Conversation with ID ${params.conversationId} not found.`);
      }
      if (existingConv.userId !== user.id && user.role !== Role.ADMIN) {
        throw ApiError.forbidden('You do not have permission to access this conversation.');
      }

      if (!effectiveCourseId && existingConv.courseId) {
        effectiveCourseId = existingConv.courseId;
      }

      conversationHistory = [...existingConv.messages].reverse().map((m) => ({
        role: m.role === AIRole.USER ? 'user' : 'assistant',
        content: m.content,
      }));
    }

    const useLmsGuideForResolved = shouldIncludeLmsGuide(
      params.promptText,
      Boolean(params.lessonId || effectiveCourseId)
    );

    if (params.lessonId) {
      const validatedLesson = await this.validateLessonContext(user, params.lessonId);
      effectiveCourseId = validatedLesson.courseId;
      sources = validatedLesson.sources;
      groundingContext = {
        courseTitle: validatedLesson.courseTitle,
        certificationAlignment: (validatedLesson as any).certificationAlignment,
        difficultyLevel: (validatedLesson as any).difficultyLevel,
        studentProgressSummary:
          (validatedLesson as any).studentProgressSummary || studentPortalSnapshot?.summaryText,
        courseContentSummary: validatedLesson.courseContentSummary,
        lessonTitle: validatedLesson.lessonTitle,
        lessonContent: validatedLesson.lessonContent,
        learningObjectives: validatedLesson.learningObjectives,
        materialsSummary: validatedLesson.materialsSummary,
        competencySummary: validatedLesson.competencySummary,
        lmsPlatformContext: useLmsGuideForResolved ? COMPACT_LMS_STUDENT_GUIDE : undefined,
        pageContext: params.pageContext,
        sources: validatedLesson.sources,
      };
    } else if (effectiveCourseId) {
      const validatedCourse = await this.validateCourseContext(user, effectiveCourseId, params.promptText);
      cacheHit = Boolean(validatedCourse.cacheHit);
      sources = validatedCourse.sources.slice(0, 5);
      groundingContext = {
        courseTitle: validatedCourse.courseTitle,
        courseDescription: validatedCourse.courseDescription,
        certificationAlignment: validatedCourse.certificationAlignment,
        difficultyLevel: validatedCourse.difficultyLevel,
        studentProgressSummary:
          validatedCourse.studentProgressSummary || studentPortalSnapshot?.summaryText,
        learningObjectives: validatedCourse.learningObjectives,
        courseContentSummary: validatedCourse.courseContentSummary,
        materialsSummary: validatedCourse.materialsSummary,
        assessmentGuidance: validatedCourse.assessmentGuidance,
        competencySummary: validatedCourse.competencySummary,
        lmsPlatformContext: useLmsGuideForResolved ? COMPACT_LMS_STUDENT_GUIDE : undefined,
        pageContext: params.pageContext,
        sources: validatedCourse.sources,
      };
    } else if (user.role === Role.STUDENT || params.pageContext) {
      cacheHit = Boolean(studentPortalSnapshot?.cacheHit);
      groundingContext = {
        studentProgressSummary: studentPortalSnapshot?.summaryText,
        lmsPlatformContext: COMPACT_LMS_STUDENT_GUIDE,
        pageContext: params.pageContext,
      };
    }

    return {
      groundingContext,
      sources,
      effectiveCourseId,
      conversationHistory,
      retrievalMs: Date.now() - retrievalStart,
      cacheHit,
    };
  },

  /**
   * 1. Multi-turn Academic Chat & Q&A (POST /api/v1/ai/chat & POST /api/v1/ai/qa)
   * Supports genuine follow-up turns by loading previous messages from the conversation.
   */
  async chat(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const promptText = ((req.body.message || req.body.question || req.body.prompt || req.body.text || '') as string).trim();
      const courseId = req.body.courseId || undefined;
      const lessonId = req.body.lessonId || undefined;
      const conversationId = req.body.conversationId || undefined;
      const requestedModel = typeof req.body.model === 'string' ? req.body.model : undefined;
      const pageContext = typeof req.body.pageContext === 'string' ? req.body.pageContext : undefined;

      const totalStart = Date.now();
      const {
        groundingContext,
        sources,
        effectiveCourseId,
        conversationHistory,
        retrievalMs,
        cacheHit,
      } = await this.resolveChatContextAndHistory(user, {
        promptText,
        courseId,
        lessonId,
        conversationId,
        pageContext,
      });

      const inferenceStart = Date.now();
      const rawAnswer = await aiService.answerAcademicQuestion(
        promptText,
        groundingContext,
        conversationHistory,
        { model: requestedModel }
      );
      const inferenceMs = Date.now() - inferenceStart;
      const latencyMs = Date.now() - totalStart;
      const { cleanText, followUps } = aiService.extractFollowUpQuestions(rawAnswer);

      const isGrounded = Boolean(groundingContext?.lessonContent || (groundingContext?.sources && groundingContext.sources.length > 0));

      const convId = await this.recordTurn(
        user.id,
        promptText,
        rawAnswer,
        effectiveCourseId,
        conversationId,
        'Academic Conversation',
        { mode: 'CHAT', latencyMs, isGrounded, model: requestedModel }
      );

      const provider = aiService.getProvider();
      const model = aiService.getModel(requestedModel);

      logger.info('AI Chat response completed', {
        userId: user.id,
        conversationId: convId,
        provider,
        model,
        retrievalMs,
        inferenceMs,
        latencyMs,
        cacheHit,
        hasContext: Boolean(groundingContext),
        followUpsCount: followUps.length,
      });

      ApiResponse.success(res, {
        answer: cleanText,
        fullAnswer: rawAnswer,
        suggestedFollowUps: followUps,
        conversationId: convId,
        courseContext: groundingContext?.courseTitle || null,
        isGroundedInCourseMaterial: isGrounded,
        provider,
        model,
        latencyMs,
        metrics: {
          retrievalMs,
          inferenceMs,
          totalMs: latencyMs,
          cacheHit,
        },
        sources,
        disclaimer: isGrounded
          ? 'Answer referenced against authorized course curriculum materials.'
          : effectiveCourseId
          ? 'The selected course currently has no published lesson materials yet, so this answer is derived from general vocational knowledge rather than verified lesson materials.'
          : 'This answer is derived from general vocational knowledge rather than verified course materials.',
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 1c. Streaming Multi-turn Academic Chat (POST /api/v1/ai/chat/stream) via SSE
   * Provides immediate processing ack, real-time token deltas, cancellation propagation,
   * and safe partial-response handling on disconnect.
   */
  async streamChat(req: Request, res: Response, next: NextFunction): Promise<void> {
    const user = req.user!;
    if (activeUserStreams.has(user.id)) {
      next(
        ApiError.conflict(
          'An AI Tutor response is already streaming for your session. Stop or wait for it to finish before sending another.',
          'AI_DUPLICATE_REQUEST'
        )
      );
      return;
    }

    const promptText = ((req.body.message || req.body.question || req.body.prompt || req.body.text || '') as string).trim();
    const courseId = req.body.courseId || undefined;
    const lessonId = req.body.lessonId || undefined;
    const conversationId = req.body.conversationId || undefined;
    const requestedModel = typeof req.body.model === 'string' ? req.body.model : undefined;
    const pageContext = typeof req.body.pageContext === 'string' ? req.body.pageContext : undefined;

    const totalStart = Date.now();
    let sseStarted = false;
    const abortController = new AbortController();

    const writeSse = (event: string, payload: unknown) => {
      if (res.writableEnded || res.destroyed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    activeUserStreams.add(user.id);
    const onClientClose = () => {
      abortController.abort();
    };
    req.on('close', onClientClose);

    try {
      // Authorize & retrieve context BEFORE starting SSE stream so 403/404 return clean HTTP errors
      const {
        groundingContext,
        sources,
        effectiveCourseId,
        conversationHistory,
        retrievalMs,
        cacheHit,
      } = await this.resolveChatContextAndHistory(user, {
        promptText,
        courseId,
        lessonId,
        conversationId,
        pageContext,
      });

      const provider = aiService.getProvider();
      const model = aiService.getModel(requestedModel);

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof (res as any).flushHeaders === 'function') {
        (res as any).flushHeaders();
      }
      sseStarted = true;

      writeSse('status', {
        stage: 'generating',
        message: `Retrieved authorized context in ${retrievalMs}ms. Generating response with ${model}...`,
        provider,
        model,
        retrievalMs,
        cacheHit,
        courseContext: groundingContext?.courseTitle || null,
        sources,
      });

      const { text: rawAnswer, metrics } = await aiService.streamAcademicQuestion(
        promptText,
        groundingContext,
        conversationHistory,
        {
          model: requestedModel,
          signal: abortController.signal,
          onToken: (token) => writeSse('delta', { token }),
        }
      );

      if (metrics.aborted || abortController.signal.aborted) {
        if (!res.writableEnded) {
          res.end();
        }
        return;
      }

      const totalMs = Date.now() - totalStart;
      const { cleanText, followUps } = aiService.extractFollowUpQuestions(rawAnswer);
      const isGrounded = Boolean(groundingContext?.lessonContent || (groundingContext?.sources && groundingContext.sources.length > 0));

      const convId = await this.recordTurn(
        user.id,
        promptText,
        rawAnswer,
        effectiveCourseId,
        conversationId,
        'Academic Conversation',
        { mode: 'CHAT', latencyMs: totalMs, isGrounded, model }
      );

      writeSse('done', {
        answer: cleanText,
        fullAnswer: rawAnswer,
        suggestedFollowUps: followUps,
        conversationId: convId,
        courseContext: groundingContext?.courseTitle || null,
        isGroundedInCourseMaterial: isGrounded,
        provider: metrics.provider,
        model: metrics.model,
        latencyMs: totalMs,
        metrics: {
          ...metrics,
          retrievalMs,
          totalMs,
          cacheHit,
        },
        sources,
        disclaimer: isGrounded
          ? 'Answer referenced against authorized course curriculum materials.'
          : effectiveCourseId
          ? 'The selected course currently has no published lesson materials yet, so this answer is derived from general vocational knowledge rather than verified lesson materials.'
          : 'This answer is derived from general vocational knowledge rather than verified course materials.',
      });
      res.end();
    } catch (err: unknown) {
      if (!sseStarted) {
        next(err);
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Streaming interrupted while contacting the local AI service.';
      const code = (err as any)?.errorCode || (err as any)?.code || 'AI_STREAM_ERROR';
      writeSse('error', { message, code });
      res.end();
    } finally {
      req.off('close', onClientClose);
      activeUserStreams.delete(user.id);
    }
  },

  async answerAcademicQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.chat(req, res, next);
  },

  /**
   * 2. Concept Explanation (POST /api/v1/ai/explain)
   */
  async explainConcept(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const concept = ((req.body.concept || req.body.topic || req.body.message || '') as string).trim();
      const courseId = req.body.courseId || undefined;
      const lessonId = req.body.lessonId || undefined;
      const conversationId = req.body.conversationId || undefined;
      const requestedModel = typeof req.body.model === 'string' ? req.body.model : undefined;

      let groundingContext: GroundingContext = {};
      let sources: Array<{ title: string; ref: string }> = [];

      if (lessonId) {
        const validatedLesson = await this.validateLessonContext(user, lessonId);
        groundingContext = {
          courseTitle: validatedLesson.courseTitle,
          certificationAlignment: (validatedLesson as any).certificationAlignment,
          difficultyLevel: (validatedLesson as any).difficultyLevel,
          studentProgressSummary: (validatedLesson as any).studentProgressSummary,
          lessonTitle: validatedLesson.lessonTitle,
          lessonContent: validatedLesson.lessonContent,
          learningObjectives: validatedLesson.learningObjectives,
          materialsSummary: validatedLesson.materialsSummary,
          competencySummary: validatedLesson.competencySummary,
        };
        sources = validatedLesson.sources.slice(0, 4);
      } else if (courseId) {
        const validatedCourse = await this.validateCourseContext(user, courseId, concept);
        groundingContext = {
          courseTitle: validatedCourse.courseTitle,
          certificationAlignment: validatedCourse.certificationAlignment,
          difficultyLevel: validatedCourse.difficultyLevel,
          studentProgressSummary: validatedCourse.studentProgressSummary,
          courseContentSummary: validatedCourse.courseContentSummary,
          learningObjectives: validatedCourse.learningObjectives,
          competencySummary: validatedCourse.competencySummary,
        };
        sources = validatedCourse.sources.slice(0, 3);
      }

      const startedAt = Date.now();
      const explanation = await aiService.explainConcept(concept, groundingContext, { model: requestedModel });
      const latencyMs = Date.now() - startedAt;

      const convId = await this.recordTurn(
        user.id,
        `Explain concept: ${concept}`,
        JSON.stringify(explanation),
        courseId,
        conversationId,
        `Concept: ${concept}`,
        { mode: 'EXPLAIN', latencyMs, isGrounded: sources.length > 0, model: requestedModel }
      );

      const provider = aiService.getProvider();
      const model = aiService.getModel(requestedModel);

      logger.info('AI Concept Explanation generated', { userId: user.id, concept, provider, model, latencyMs });

      ApiResponse.success(res, {
        explanation,
        conversationId: convId,
        courseContext: groundingContext.courseTitle || null,
        provider,
        model,
        latencyMs,
        sources,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 3. Content Summarization (POST /api/v1/ai/summarize)
   */
  async summarizeContent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const lessonId = req.body.lessonId || undefined;
      const courseId = req.body.courseId || undefined;
      const conversationId = req.body.conversationId || undefined;
      const requestedModel = typeof req.body.model === 'string' ? req.body.model : undefined;
      let content = (req.body.content as string | undefined)?.trim();
      let contextTitle: string | undefined;
      let sources: Array<{ title: string; ref: string }> = [];

      if (lessonId) {
        const validatedLesson = await this.validateLessonContext(user, lessonId);
        contextTitle = validatedLesson.lessonTitle;
        sources = validatedLesson.sources;
        if (!content) {
          content = validatedLesson.lessonContent;
        }
      } else if (courseId) {
        const validatedCourse = await this.validateCourseContext(user, courseId, content);
        contextTitle = validatedCourse.courseTitle;
        sources = validatedCourse.sources;
        if (!content) {
          content = `${validatedCourse.courseContentSummary}`;
        }
      }

      if (!content) {
        throw ApiError.badRequest('Please provide content, a valid courseId, or a valid lessonId to summarize.');
      }

      const startedAt = Date.now();
      const summary = await aiService.summarizeContent(content, { lessonTitle: contextTitle }, { model: requestedModel });
      const latencyMs = Date.now() - startedAt;

      const convId = await this.recordTurn(
        user.id,
        `Summarize ${contextTitle ? `"${contextTitle}"` : 'content'}`,
        JSON.stringify(summary),
        courseId,
        conversationId,
        `Summary: ${contextTitle || 'Curriculum Content'}`,
        { mode: 'SUMMARIZE', latencyMs, isGrounded: sources.length > 0, model: requestedModel }
      );

      const provider = aiService.getProvider();
      const model = aiService.getModel(requestedModel);

      logger.info('AI Content Summarization completed', { userId: user.id, lessonId, courseId, provider, model, latencyMs });

      ApiResponse.success(res, {
        summary,
        conversationId: convId,
        lessonTitle: contextTitle || null,
        courseContext: courseId ? contextTitle : null,
        provider,
        model,
        latencyMs,
        sources,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 4. Practice Quiz Generation (POST /api/v1/ai/generate-quiz)
   */
  async generatePracticeQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const topic = ((req.body.topic || req.body.concept || req.body.prompt || '') as string).trim();
      const count = req.body.count || 3;
      const courseId = req.body.courseId || undefined;
      const lessonId = req.body.lessonId || undefined;
      const requestedModel = typeof req.body.model === 'string' ? req.body.model : undefined;

      let groundingContext: GroundingContext | undefined;
      let sources: Array<{ title: string; ref: string }> = [];

      if (lessonId) {
        const validatedLesson = await this.validateLessonContext(user, lessonId);
        groundingContext = {
          courseTitle: validatedLesson.courseTitle,
          certificationAlignment: (validatedLesson as any).certificationAlignment,
          lessonTitle: validatedLesson.lessonTitle,
          lessonContent: validatedLesson.lessonContent,
          learningObjectives: validatedLesson.learningObjectives,
        };
        sources = validatedLesson.sources.slice(0, 3);
      } else if (courseId) {
        const validatedCourse = await this.validateCourseContext(user, courseId, topic);
        groundingContext = {
          courseTitle: validatedCourse.courseTitle,
          certificationAlignment: validatedCourse.certificationAlignment,
          courseContentSummary: validatedCourse.courseContentSummary,
          learningObjectives: validatedCourse.learningObjectives,
          competencySummary: validatedCourse.competencySummary,
        };
        sources = validatedCourse.sources.slice(0, 4);
      }

      const startedAt = Date.now();
      const practiceQuestions = await aiService.generatePracticeQuiz(topic, count, groundingContext, {
        model: requestedModel,
      });
      const latencyMs = Date.now() - startedAt;

      const provider = aiService.getProvider();
      const model = aiService.getModel(requestedModel);

      logger.info('AI Practice Quiz generated', { userId: user.id, topic, count, provider, model, latencyMs });

      ApiResponse.success(res, {
        topic,
        totalQuestions: practiceQuestions.length,
        isPractice: true,
        isGroundedInCourseMaterial: sources.length > 0,
        provider,
        model,
        latencyMs,
        sources,
        disclaimer:
          'Practice questions are generated for formative self-study and are strictly excluded from official graded assessments.',
        questions: practiceQuestions,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 4b. Guided Local AI Learning Intelligence Coach (POST /api/v1/ai/coach)
   * Supports STUDY_PLAN, REVISION_QUESTIONS, RECOMMENDATIONS, GAP_ANALYSIS,
   * PERFORMANCE_EXPLANATION, and COMPETENCY_GUIDANCE grounded strictly in req.user.id's own data.
   */
  async coach(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const mode = req.body.mode as
        | 'STUDY_PLAN'
        | 'REVISION_QUESTIONS'
        | 'RECOMMENDATIONS'
        | 'GAP_ANALYSIS'
        | 'PERFORMANCE_EXPLANATION'
        | 'COMPETENCY_GUIDANCE';
      const prompt = (req.body.prompt as string | undefined)?.trim();
      const courseId = req.body.courseId || undefined;
      const lessonId = req.body.lessonId || undefined;
      const conversationId = req.body.conversationId || undefined;
      const count = req.body.count || 3;
      const requestedModel = typeof req.body.model === 'string' ? req.body.model : undefined;

      let groundingContext: GroundingContext | undefined;
      let effectiveCourseId = courseId;
      let sources: Array<{ title: string; ref: string }> = [];

      if (lessonId) {
        const validatedLesson = await this.validateLessonContext(user, lessonId);
        effectiveCourseId = validatedLesson.courseId;
        sources = validatedLesson.sources.slice(0, 4);
        groundingContext = {
          courseTitle: validatedLesson.courseTitle,
          lessonTitle: validatedLesson.lessonTitle,
          lessonContent: validatedLesson.lessonContent,
          learningObjectives: validatedLesson.learningObjectives,
          materialsSummary: validatedLesson.materialsSummary,
          competencySummary: validatedLesson.competencySummary,
        };
      } else if (effectiveCourseId) {
        const validatedCourse = await this.validateCourseContext(user, effectiveCourseId);
        sources = validatedCourse.sources.slice(0, 4);
        groundingContext = {
          courseTitle: validatedCourse.courseTitle,
          courseDescription: validatedCourse.courseDescription,
          learningObjectives: validatedCourse.learningObjectives,
          courseContentSummary: validatedCourse.courseContentSummary,
          materialsSummary: validatedCourse.materialsSummary,
          assessmentGuidance: validatedCourse.assessmentGuidance,
          competencySummary: validatedCourse.competencySummary,
        };
      }

      // Retrieve strictly authorized personal learner telemetry (never other users' records)
      const [personalization, competencyDashboard, recentGrades] = await Promise.all([
        recommendationService.getStudentPersonalizationDashboard(user.id).catch(() => null),
        competencyService.getStudentCompetencyDashboardData(user.id).catch(() => null),
        prisma.quizAttempt
          .findMany({
            where: { studentId: user.id, status: 'EVALUATED' },
            include: { quiz: { select: { title: true, passingPercentage: true, course: { select: { title: true } } } } },
            orderBy: { submittedAt: 'desc' },
            take: 5,
          })
          .catch(() => []),
      ]);

      const factLines: string[] = [];
      if (personalization) {
        factLines.push(
          `Active Enrollments: ${personalization.summary.activeEnrollmentsCount}, Completed Courses: ${personalization.summary.completedCoursesCount}`
        );
        if (personalization.recommendedNextLessons.length > 0) {
          factLines.push(
            `Next Recommended Lessons:\n${personalization.recommendedNextLessons
              .slice(0, 4)
              .map((l) => `- ${l.lessonTitle} (${l.courseTitle}): ${l.why}`)
              .join('\n')}`
          );
        }
        if (personalization.knowledgeGaps.length > 0) {
          factLines.push(
            `Verified Knowledge Gaps:\n${personalization.knowledgeGaps
              .slice(0, 4)
              .map((g) => `- ${g.title} [${g.metricLabel}]: ${g.why}`)
              .join('\n')}`
          );
        }
        if (personalization.revisionRecommendations.length > 0) {
          factLines.push(
            `Revision Priorities:\n${personalization.revisionRecommendations
              .slice(0, 4)
              .map((r) => `- ${r.title} (${r.courseTitle}): ${r.why}`)
              .join('\n')}`
          );
        }
        if (personalization.recommendedCourses.length > 0) {
          factLines.push(
            `Eligible Next Courses:\n${personalization.recommendedCourses
              .slice(0, 3)
              .map((c) => `- ${c.title}: ${c.why}`)
              .join('\n')}`
          );
        }
        if (personalization.learningGoals.length > 0) {
          factLines.push(
            `Active Learning Goals:\n${personalization.learningGoals
              .slice(0, 4)
              .map((g) => `- ${g.title}: ${g.currentValue}/${g.targetValue} (${g.progressPercentage}%)`)
              .join('\n')}`
          );
        }
      }

      if (recentGrades.length > 0) {
        factLines.push(
          `Recent Evaluated Quiz Scores:\n${recentGrades
            .map(
              (a) =>
                `- "${a.quiz.title}" (${a.quiz.course.title}): ${a.percentage}% (${a.score}/${a.maxScore}, pass threshold ${a.quiz.passingPercentage ?? 70}%)`
            )
            .join('\n')}`
        );
      }

      if (competencyDashboard) {
        factLines.push(
          `Employability Competencies (${competencyDashboard.summary.demonstratedCount} Demonstrated, ${competencyDashboard.summary.developingCount} Developing):`
        );
        for (const prof of [...competencyDashboard.developmentAreas, ...competencyDashboard.strengths].slice(0, 6)) {
          factLines.push(
            `- ${prof.competency.code} ${prof.competency.name}: ${prof.status} (${prof.proficiencyScore}%)${prof.latestFeedback ? ` | Feedback: ${prof.latestFeedback}` : ''}`
          );
        }
      }

      const learnerFactsBlock =
        factLines.join('\n\n') ||
        'Learner has no quiz attempts or enrollments yet. Focus on foundational study readiness.';

      const startedAt = Date.now();
      let questions: any[] | undefined;
      let rawAnswer: string;

      if (mode === 'REVISION_QUESTIONS') {
        const focusTopic =
          prompt ||
          personalization?.revisionRecommendations[0]?.title ||
          personalization?.knowledgeGaps[0]?.title ||
          groundingContext?.lessonTitle ||
          groundingContext?.courseTitle ||
          'Core Employability Skills Revision';

        questions = await aiService.generatePracticeQuiz(focusTopic, count, groundingContext, {
          model: requestedModel,
        });
        rawAnswer = `Formative Revision Practice (${questions.length} questions focused on: ${focusTopic}). Use these self-study questions to reinforce weak areas before attempting graded evaluations.`;
      } else {
        rawAnswer = await aiService.generateGuidedCoaching({
          mode,
          userPrompt: prompt,
          learnerFactsBlock,
          groundingContext,
          model: requestedModel,
        });
      }

      const latencyMs = Date.now() - startedAt;
      const { cleanText, followUps } = aiService.extractFollowUpQuestions(rawAnswer);
      const isGrounded = Boolean(groundingContext || factLines.length > 0);
      const userTurnLabel = prompt ? `[${mode}] ${prompt}` : `[${mode}] Request personalized guidance`;

      const convId = await this.recordTurn(
        user.id,
        userTurnLabel,
        questions ? JSON.stringify({ intro: cleanText, questions }) : rawAnswer,
        effectiveCourseId,
        conversationId,
        `${mode.replace(/_/g, ' ')} Session`,
        { mode, latencyMs, isGrounded, model: requestedModel }
      );

      const provider = aiService.getProvider();
      const model = aiService.getModel(requestedModel);

      ApiResponse.success(res, {
        mode,
        answer: cleanText,
        suggestedFollowUps: followUps,
        questions,
        isPractice: Boolean(questions),
        conversationId: convId,
        isGroundedInCourseMaterial: isGrounded,
        provider,
        model,
        latencyMs,
        sources,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 5. Interaction History (GET & DELETE /api/v1/ai/conversations)
   */
  async getConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));

      const [total, conversations] = await Promise.all([
        prisma.aIConversation.count({ where: { userId } }),
        prisma.aIConversation.findMany({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            course: { select: { id: true, title: true } },
            _count: { select: { messages: true } },
          },
        }),
      ]);

      ApiResponse.success(res, {
        conversations,
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
      });
    } catch (err) {
      next(err);
    }
  },

  async getConversationById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const conversation = await prisma.aIConversation.findUnique({
        where: { id },
        include: {
          course: { select: { id: true, title: true } },
          messages: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!conversation) {
        throw ApiError.notFound(`Conversation with ID ${id} not found.`);
      }

      if (conversation.userId !== user.id && user.role !== Role.ADMIN) {
        throw ApiError.forbidden('You do not have permission to view this conversation.');
      }

      ApiResponse.success(res, { conversation });
    } catch (err) {
      next(err);
    }
  },

  async deleteConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const conversation = await prisma.aIConversation.findUnique({ where: { id } });
      if (!conversation) {
        throw ApiError.notFound(`Conversation with ID ${id} not found.`);
      }

      if (conversation.userId !== user.id && user.role !== Role.ADMIN) {
        throw ApiError.forbidden('You do not have permission to delete this conversation.');
      }

      await prisma.aIConversation.delete({ where: { id } });

      ApiResponse.success(res, { id }, 'Conversation deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};
