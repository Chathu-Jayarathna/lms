import {
  AssignmentStatus,
  ContentType,
  CourseApprovalStatus,
  LessonCompletionRequirement,
  ModuleCompletionRequirement,
  PrismaClient,
  PublicationStatus,
  ResourceType,
} from '@prisma/client';
import { PACK1_CLOUD_AI_FUND } from './curriculum/pack1_cloud_ai_fund.js';
import { PACK2_CLOUD_DATA_GITHUB } from './curriculum/pack2_cloud_data_github.js';
import { PACK3_AI_BIZ_SOLUTIONS } from './curriculum/pack3_ai_biz_solutions.js';
import { PACK4_SECURITY } from './curriculum/pack4_security.js';
import { CompleteCourseCurriculumSpec } from './curriculum/types.js';

export const PHASE4_CURRICULUM_SPECS: CompleteCourseCurriculumSpec[] = [
  ...PACK1_CLOUD_AI_FUND,
  ...PACK2_CLOUD_DATA_GITHUB,
  ...PACK3_AI_BIZ_SOLUTIONS,
  ...PACK4_SECURITY,
];

export const PHASE4_FLAGSHIP_EXAM_CODES = PHASE4_CURRICULUM_SPECS.map((s) => s.examCode);

export async function seedMicrosoftPhase4Curriculum(
  client: PrismaClient,
  options: { adminId: string }
): Promise<{
  upgradedFlagshipCount: number;
  gatedStarterDraftCount: number;
}> {
  let upgradedFlagshipCount = 0;

  // Load competency lookup map once
  const allCompetencies = await client.competency.findMany({
    where: { isActive: true },
    select: { id: true, code: true },
  });
  const compByCode = new Map<string, string>();
  for (const c of allCompetencies) {
    compByCode.set(c.code, c.id);
  }

  for (const spec of PHASE4_CURRICULUM_SPECS) {
    const course = await client.course.findUnique({
      where: { code: spec.examCode },
      select: {
        id: true,
        code: true,
        title: true,
        description: true,
        difficultyLevel: true,
        instructorId: true,
        programmeId: true,
        publicationStatus: true,
        approvalStatus: true,
        _count: {
          select: {
            quizzes: true,
            assignments: true,
          },
        },
      },
    });

    if (!course) continue;

    // Count total lessons on this course cleanly for idempotency check
    const lessonCount = await client.lesson.count({
      where: { module: { courseId: course.id } },
    });

    // Skip if already upgraded to Phase 4 depth (preserves runtime trainer/admin edits)
    if (
      course._count.quizzes >= spec.quizzes.length &&
      course._count.assignments >= 1 &&
      lessonCount >= spec.modules.length * 2
    ) {
      continue;
    }

    // 1. Update course description & ensure APPROVED + PUBLISHED status for verified Flagship course
    const approachSuffix = `Assessment approach: ${spec.assessmentApproach}`;
    const updatedDescription = course.description.includes('Assessment approach:')
      ? course.description
      : `${course.description} ${approachSuffix}`;

    const totalCourseDurationMinutes = spec.modules.reduce(
      (sum, m) => sum + m.estimatedDurationMinutes,
      0
    );

    await client.course.update({
      where: { id: course.id },
      data: {
        description: updatedDescription,
        estimatedDurationMinutes: totalCourseDurationMinutes,
        publicationStatus: PublicationStatus.PUBLISHED,
        approvalStatus: CourseApprovalStatus.APPROVED,
        reviewedById: options.adminId,
        reviewedAt: new Date(),
        retiredReason: null,
      },
    });

    // 2. Upsert all 6 modules + 2 deep subtopic lessons per module + lesson resources
    const moduleIdByOrdering = new Map<number, string>();

    for (const modSpec of spec.modules) {
      let modRecord = await client.module.findUnique({
        where: {
          courseId_ordering: {
            courseId: course.id,
            ordering: modSpec.ordering,
          },
        },
        select: { id: true },
      });

      if (modRecord) {
        await client.module.update({
          where: { id: modRecord.id },
          data: {
            title: modSpec.title,
            description: modSpec.description,
            learningObjectives: modSpec.learningObjectives,
            estimatedDurationMinutes: modSpec.estimatedDurationMinutes,
            completionRequirement: ModuleCompletionRequirement.ALL_LESSONS,
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        });
      } else {
        modRecord = await client.module.create({
          data: {
            courseId: course.id,
            ordering: modSpec.ordering,
            title: modSpec.title,
            description: modSpec.description,
            learningObjectives: modSpec.learningObjectives,
            estimatedDurationMinutes: modSpec.estimatedDurationMinutes,
            completionRequirement: ModuleCompletionRequirement.ALL_LESSONS,
            publicationStatus: PublicationStatus.PUBLISHED,
          },
          select: { id: true },
        });
      }

      moduleIdByOrdering.set(modSpec.ordering, modRecord.id);

      for (let lessonIdx = 0; lessonIdx < modSpec.lessons.length; lessonIdx++) {
        const lessonSpec = modSpec.lessons[lessonIdx];
        const lessonOrdering = lessonIdx + 1;

        let lessonRecord = await client.lesson.findUnique({
          where: {
            moduleId_ordering: {
              moduleId: modRecord.id,
              ordering: lessonOrdering,
            },
          },
          select: { id: true },
        });

        if (lessonRecord) {
          await client.lesson.update({
            where: { id: lessonRecord.id },
            data: {
              title: lessonSpec.title,
              description: lessonSpec.description,
              learningObjectives: lessonSpec.learningObjectives,
              activityType: lessonSpec.activityType,
              completionRequirement: LessonCompletionRequirement.VIEW_OR_MARK,
              contentType: ContentType.ARTICLE,
              contentRef: lessonSpec.content,
              durationMinutes: lessonSpec.durationMinutes,
              publicationStatus: PublicationStatus.PUBLISHED,
            },
          });
        } else {
          lessonRecord = await client.lesson.create({
            data: {
              moduleId: modRecord.id,
              ordering: lessonOrdering,
              title: lessonSpec.title,
              description: lessonSpec.description,
              learningObjectives: lessonSpec.learningObjectives,
              activityType: lessonSpec.activityType,
              completionRequirement: LessonCompletionRequirement.VIEW_OR_MARK,
              contentType: ContentType.ARTICLE,
              contentRef: lessonSpec.content,
              durationMinutes: lessonSpec.durationMinutes,
              publicationStatus: PublicationStatus.PUBLISHED,
            },
            select: { id: true },
          });
        }

        if (lessonSpec.resource) {
          const existingResCount = await client.lessonResource.count({
            where: { lessonId: lessonRecord.id },
          });
          if (existingResCount === 0) {
            await client.lessonResource.create({
              data: {
                lessonId: lessonRecord.id,
                title: lessonSpec.resource.title,
                resourceType: ResourceType.LINK,
                url: lessonSpec.resource.url,
                ordering: 1,
              },
            });
          }
        }
      }
    }

    // 3. Seed Quizzes & Questions (only missing quizzes by exact title)
    const existingQuizzes = await client.quiz.findMany({
      where: { courseId: course.id },
      select: { title: true },
    });
    const existingQuizTitles = new Set(existingQuizzes.map((q) => q.title));

    for (const quizSpec of spec.quizzes) {
      if (existingQuizTitles.has(quizSpec.title)) continue;

      const linkedModuleId = quizSpec.moduleOrdering
        ? moduleIdByOrdering.get(quizSpec.moduleOrdering) ?? null
        : null;

      await client.quiz.create({
        data: {
          courseId: course.id,
          moduleId: linkedModuleId,
          title: quizSpec.title,
          instructions: quizSpec.instructions,
          timeLimitMinutes: quizSpec.timeLimitMinutes,
          maxAttempts: quizSpec.maxAttempts,
          passingPercentage: quizSpec.passingPercentage,
          assessmentType: quizSpec.assessmentType,
          resultsReleased: true,
          allowResubmission: true,
          publicationStatus: PublicationStatus.PUBLISHED,
          questions: {
            create: quizSpec.questions.map((q, qIdx) => ({
              questionType: q.questionType,
              questionText: q.questionText,
              marks: q.marks,
              ordering: qIdx + 1,
              category: spec.examCode,
              difficulty: course.difficultyLevel,
              isReusable: true,
              answerConfig: JSON.stringify({
                options: q.options,
                correctAnswers: q.correctAnswers,
                explanation: q.explanation,
                allowPartial: false,
              }),
            })),
          },
        },
      });
    }

    // 4. Seed Practical Capstone Assignment (only if missing)
    const existingAssignments = await client.assignment.findMany({
      where: { courseId: course.id },
      select: { title: true },
    });
    const existingAssignmentTitles = new Set(existingAssignments.map((a) => a.title));

    if (!existingAssignmentTitles.has(spec.assignment.title)) {
      const linkedModuleId = spec.assignment.moduleOrdering
        ? moduleIdByOrdering.get(spec.assignment.moduleOrdering) ?? null
        : moduleIdByOrdering.get(6) ?? null;

      await client.assignment.create({
        data: {
          courseId: course.id,
          moduleId: linkedModuleId,
          createdById: course.instructorId,
          title: spec.assignment.title,
          instructions: spec.assignment.instructions,
          maxScore: spec.assignment.maxScore,
          assignmentCategory: 'PRACTICAL',
          allowFileSubmission: true,
          allowResubmission: true,
          status: AssignmentStatus.PUBLISHED,
        },
      });
    }

    // 5. Link Employability Competencies cleanly without duplicates
    for (const compCode of spec.competencyCodes) {
      const competencyId = compByCode.get(compCode);
      if (!competencyId) continue;

      const existingMapping = await client.competencyMapping.findFirst({
        where: {
          competencyId,
          courseId: course.id,
          moduleId: null,
          lessonId: null,
          assignmentId: null,
          quizId: null,
        },
        select: { id: true },
      });

      if (!existingMapping) {
        await client.competencyMapping.create({
          data: {
            competencyId,
            courseId: course.id,
            programmeId: course.programmeId,
            targetWeight: 2,
            notes: `Developed through ${spec.examCode} practical exercises and capstone assessment.`,
          },
        });
      }
    }

    upgradedFlagshipCount += 1;
  }

  // 6. Phase 4 Quality Gate: Keep only complete courses PUBLISHED; move un-expanded starter outlines safely to DRAFT
  const nonFlagshipPublished = await client.course.findMany({
    where: {
      isMicrosoftAligned: true,
      publicationStatus: PublicationStatus.PUBLISHED,
      code: { notIn: PHASE4_FLAGSHIP_EXAM_CODES },
    },
    select: {
      id: true,
      _count: {
        select: {
          quizzes: true,
          assignments: true,
        },
      },
    },
  });

  let gatedStarterDraftCount = 0;
  for (const candidate of nonFlagshipPublished) {
    const lessonTotal = await client.lesson.count({
      where: { module: { courseId: candidate.id } },
    });

    // Gate only genuinely un-expanded starter outlines (<=6 lessons, 0 quizzes, 0 assignments)
    if (
      candidate._count.quizzes === 0 &&
      candidate._count.assignments === 0 &&
      lessonTotal <= 6
    ) {
      await client.course.update({
        where: { id: candidate.id },
        data: {
          publicationStatus: PublicationStatus.DRAFT,
          approvalStatus: CourseApprovalStatus.NONE,
          retiredReason:
            'Phase 4 quality gate: awaiting full multi-lesson module and assessment authoring before publication.',
        },
      });
      gatedStarterDraftCount += 1;
    }
  }

  return {
    upgradedFlagshipCount,
    gatedStarterDraftCount,
  };
}
