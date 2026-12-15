import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  PrismaClient,
  Role,
  AccountStatus,
  TrainerApprovalStatus,
  CohortType,
  CohortStatus,
  CohortMemberStatus,
  TrainerAssignmentRole,
  ProgrammeType,
  ProgrammeStatus,
  PublicationStatus,
  EnrollmentStatus,
  ContentType,
  QuestionType,
  AIRole,
  NotificationType,
  DifficultyLevel,
  CourseVisibility,
  EnrollmentMode,
  CourseApprovalStatus,
  LessonActivityType,
  ModuleCompletionRequirement,
  LessonCompletionRequirement,
  ResourceType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { seedMicrosoftCertificationProgrammes } from './microsoftProgrammesSeed.js';
import { seedMicrosoftCourseCatalogue } from './microsoftCoursesSeed.js';
import { seedMicrosoftPhase4Curriculum } from './microsoftPhase4Seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

export async function seedDatabase(client = prisma) {
  console.log('[Seed] Starting database seeding process...');

  if (process.env.NODE_ENV === 'production') {
    throw new Error('[CRITICAL] Database seeding is strictly forbidden in production environments.');
  }

  // Pre-hash password for development accounts (10 salt rounds)
  // Password: "DevDemoPassword123!" (clearly documented for local development only)
  const defaultPasswordHash = bcrypt.hashSync('DevDemoPassword123!', 10);

  // 1. Seed Users (Development-only fictional personas)
  console.log('[Seed] Upserting development-only users...');

  const admin = await client.user.upsert({
    where: { email: 'dev.admin@test.tgl.local' },
    update: {},
    create: {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Development Administrator (DEV ONLY)',
      email: 'dev.admin@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.ADMIN,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  const trainerMarcus = await client.user.upsert({
    where: { email: 'dev.trainer.marcus@test.tgl.local' },
    update: {},
    create: {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Dr. Marcus Vance (Instructor)',
      email: 'dev.trainer.marcus@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.INSTRUCTOR,
      accountStatus: AccountStatus.ACTIVE,
      trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
    },
  });

  const trainerElena = await client.user.upsert({
    where: { email: 'dev.trainer.elena@test.tgl.local' },
    update: {},
    create: {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Elena Rostova (Instructor)',
      email: 'dev.trainer.elena@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.INSTRUCTOR,
      accountStatus: AccountStatus.ACTIVE,
      trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
    },
  });

  const studentAlex = await client.user.upsert({
    where: { email: 'dev.student.alex@test.tgl.local' },
    update: {},
    create: {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'Alex Mercer (Student)',
      email: 'dev.student.alex@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.STUDENT,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  await client.user.upsert({
    where: { email: 'dev.student.sam@test.tgl.local' },
    update: {},
    create: {
      id: '55555555-5555-4555-8555-555555555555',
      name: 'Samira Chen (Student)',
      email: 'dev.student.sam@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.STUDENT,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  const studentAarav = await client.user.upsert({
    where: { email: 'dev.student.aarav@test.tgl.local' },
    update: {},
    create: {
      id: '55555555-5555-4555-8555-555555555556',
      name: 'Aarav Patel (Student)',
      email: 'dev.student.aarav@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.STUDENT,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  const studentPriya = await client.user.upsert({
    where: { email: 'dev.student.priya@test.tgl.local' },
    update: {},
    create: {
      id: '55555555-5555-4555-8555-555555555557',
      name: 'Priya Sharma (Student)',
      email: 'dev.student.priya@test.tgl.local',
      passwordHash: defaultPasswordHash,
      role: Role.STUDENT,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  const uiPasswordHash = bcrypt.hashSync('Password123!', 10);

  await client.user.upsert({
    where: { email: 'admin@tgl.local' },
    update: { passwordHash: uiPasswordHash },
    create: {
      id: '12121212-1212-4212-8212-121212121212',
      name: 'Platform Administrator',
      email: 'admin@tgl.local',
      passwordHash: uiPasswordHash,
      role: Role.ADMIN,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  const uiInstructor = await client.user.upsert({
    where: { email: 'instructor@tgl.local' },
    update: { passwordHash: uiPasswordHash, trainerApprovalStatus: TrainerApprovalStatus.APPROVED },
    create: {
      id: '13131313-1313-4313-8313-131313131313',
      name: 'Sarah Connor (Lead Instructor)',
      email: 'instructor@tgl.local',
      passwordHash: uiPasswordHash,
      role: Role.INSTRUCTOR,
      accountStatus: AccountStatus.ACTIVE,
      trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
    },
  });

  await client.user.upsert({
    where: { email: 'student@tgl.local' },
    update: { passwordHash: uiPasswordHash },
    create: {
      id: '14141414-1414-4414-8414-141414141414',
      name: 'Jordan Lee (Student Learner)',
      email: 'student@tgl.local',
      passwordHash: uiPasswordHash,
      role: Role.STUDENT,
      accountStatus: AccountStatus.ACTIVE,
    },
  });

  // 2. Seed Programmes (TGL Training Streams)
  console.log('[Seed] Upserting training programmes...');
  const esdpProgramme = await client.programme.upsert({
    where: { id: '66666666-6666-4666-8666-666666666661' },
    update: {},
    create: {
      id: '66666666-6666-4666-8666-666666666661',
      title: 'Employability Skills Acceleration Programme (ESDP)',
      description: 'Foundational employability, workplace readiness, problem solving, and professional behaviors.',
      programmeType: ProgrammeType.ESDP,
      status: ProgrammeStatus.ACTIVE,
    },
  });

  const corporateProgramme = await client.programme.upsert({
    where: { id: '66666666-6666-4666-8666-666666666662' },
    update: {},
    create: {
      id: '66666666-6666-4666-8666-666666666662',
      title: 'Corporate Leadership & Professional Communication',
      description: 'Advanced executive communication, conflict management, and strategic team alignment.',
      programmeType: ProgrammeType.CORPORATE,
      status: ProgrammeStatus.ACTIVE,
    },
  });

  // 3. Seed Courses
  console.log('[Seed] Upserting courses...');
  const problemSolvingCourse = await client.course.upsert({
    where: { id: '77777777-7777-4777-8777-777777777771' },
    update: {},
    create: {
      id: '77777777-7777-4777-8777-777777777771',
      title: 'Workplace Critical Thinking & Problem Solving',
      description: 'Master analytical reasoning, hypothesis testing, root cause identification, and pragmatic workplace solutions.',
      category: 'Employability & Problem Solving',
      learningObjectives: [
        'Apply 5 Whys and structured root cause analysis to operational bottlenecks',
        'Identify and mitigate common cognitive biases in team decision making',
        'Formulate measurable remediation plans for project delays',
      ],
      prerequisites: 'Basic workplace digital literacy and team collaboration experience.',
      difficultyLevel: DifficultyLevel.BEGINNER,
      estimatedDurationMinutes: 120,
      visibility: CourseVisibility.PUBLIC,
      enrollmentMode: EnrollmentMode.SELF_ENROLL,
      approvalStatus: CourseApprovalStatus.APPROVED,
      isDemo: true,
      programmeId: esdpProgramme.id,
      instructorId: trainerMarcus.id,
      publicationStatus: PublicationStatus.PUBLISHED,
    },
  });

  const conflictCourse = await client.course.upsert({
    where: { id: '77777777-7777-4777-8777-777777777772' },
    update: {},
    create: {
      id: '77777777-7777-4777-8777-777777777772',
      title: 'Professional Team Dynamics & Conflict Resolution',
      description: 'Navigate complex stakeholder relationships, assert professional boundaries, and drive collaborative consensus.',
      category: 'Leadership & Communication',
      learningObjectives: [
        'Communicate constructive feedback using non-violent workplace frameworks',
        'Facilitate cross-functional alignment during competing project priorities',
      ],
      difficultyLevel: DifficultyLevel.INTERMEDIATE,
      estimatedDurationMinutes: 90,
      visibility: CourseVisibility.PUBLIC,
      enrollmentMode: EnrollmentMode.SELF_ENROLL,
      approvalStatus: CourseApprovalStatus.APPROVED,
      isDemo: true,
      programmeId: corporateProgramme.id,
      instructorId: trainerElena.id,
      publicationStatus: PublicationStatus.PUBLISHED,
    },
  });

  // 4. Seed Modules & Lessons
  console.log('[Seed] Upserting modules and lessons...');
  const module1 = await client.module.upsert({
    where: {
      courseId_ordering: {
        courseId: problemSolvingCourse.id,
        ordering: 1,
      },
    },
    update: {},
    create: {
      id: '88888888-8888-4888-8888-888888888881',
      courseId: problemSolvingCourse.id,
      title: 'Module 1: Analytical Thinking & Cognitive Biases',
      description: 'Understanding systematic cognitive shortcuts and objective assessment techniques.',
      learningObjectives: ['Distinguish confirmation bias from evidence-based evaluation'],
      estimatedDurationMinutes: 45,
      completionRequirement: ModuleCompletionRequirement.ALL_LESSONS,
      ordering: 1,
    },
  });

  const lesson1 = await client.lesson.upsert({
    where: {
      moduleId_ordering: {
        moduleId: module1.id,
        ordering: 1,
      },
    },
    update: {},
    create: {
      id: '99999999-9999-4999-8999-999999999991',
      moduleId: module1.id,
      title: 'Lesson 1.1: Cognitive Biases in Decision Making',
      description: 'An introduction to cognitive traps in fast-moving delivery teams.',
      learningObjectives: ['Recognize confirmation bias and sunk cost fallacy in project reviews'],
      activityType: LessonActivityType.READING,
      completionRequirement: LessonCompletionRequirement.VIEW_OR_MARK,
      contentType: ContentType.ARTICLE,
      contentRef: 'Cognitive biases are systematic patterns of deviation from norm or rationality in judgment. When addressing operational challenges, professionals frequently succumb to confirmation bias and the sunk cost fallacy.',
      ordering: 1,
      publicationStatus: PublicationStatus.PUBLISHED,
    },
  });

  await client.lesson.upsert({
    where: {
      moduleId_ordering: {
        moduleId: module1.id,
        ordering: 2,
      },
    },
    update: {},
    create: {
      id: '99999999-9999-4999-8999-999999999992',
      moduleId: module1.id,
      title: 'Lesson 1.2: The 5 Whys Root Cause Analysis',
      contentType: ContentType.VIDEO,
      contentRef: 'https://cdn.tgl.local/videos/esdp-5-whys-framework.mp4',
      ordering: 2,
      publicationStatus: PublicationStatus.PUBLISHED,
    },
  });

  // 5. Seed Quizzes & Questions
  console.log('[Seed] Upserting assessment quizzes...');
  const quiz1 = await client.quiz.upsert({
    where: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1' },
    update: {},
    create: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      courseId: problemSolvingCourse.id,
      title: 'Critical Thinking Fundamentals Assessment',
      instructions: 'Answer all multiple-choice questions within the allotted time limit.',
      timeLimitMinutes: 20,
      maxAttempts: 3,
      publicationStatus: PublicationStatus.PUBLISHED,
    },
  });

  await client.question.upsert({
    where: {
      quizId_ordering: {
        quizId: quiz1.id,
        ordering: 1,
      },
    },
    update: {},
    create: {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
      quizId: quiz1.id,
      questionType: QuestionType.MULTIPLE_CHOICE,
      questionText: "What is the primary objective of applying the '5 Whys' root cause analysis technique?",
      marks: 10,
      ordering: 1,
      answerConfig: JSON.stringify({
        options: [
          { id: 'opt_1', text: 'Identify immediate surface symptoms' },
          { id: 'opt_2', text: 'Drill down past symptoms to uncover underlying root causes' },
          { id: 'opt_3', text: 'Assign personal blame across stakeholders' },
          { id: 'opt_4', text: 'Bypass systematic post-mortem review' },
        ],
        correctOptionId: 'opt_2',
        explanation: 'The 5 Whys is an iterative interrogative technique used to explore the cause-and-effect relationships underlying a particular defect or failure.',
      }),
    },
  });

  await client.question.upsert({
    where: {
      quizId_ordering: {
        quizId: quiz1.id,
        ordering: 2,
      },
    },
    update: {},
    create: {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      quizId: quiz1.id,
      questionType: QuestionType.MULTIPLE_CHOICE,
      questionText: 'Which cognitive bias describes the tendency to seek out and favor evidence that confirms preexisting beliefs?',
      marks: 10,
      ordering: 2,
      answerConfig: JSON.stringify({
        options: [
          { id: 'opt_1', text: 'Confirmation bias' },
          { id: 'opt_2', text: 'Availability heuristic' },
          { id: 'opt_3', text: 'Anchoring effect' },
          { id: 'opt_4', text: 'Dunning-Kruger effect' },
        ],
        correctOptionId: 'opt_1',
        explanation: 'Confirmation bias causes decision-makers to prioritize validating signals while dismissing disconfirming data.',
      }),
    },
  });

  // 6. Seed Enrollment & Progress
  console.log('[Seed] Upserting student enrollment and progress records...');
  await client.enrollment.upsert({
    where: {
      userId_courseId: {
        userId: studentAlex.id,
        courseId: problemSolvingCourse.id,
      },
    },
    update: {},
    create: {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      userId: studentAlex.id,
      courseId: problemSolvingCourse.id,
      status: EnrollmentStatus.ACTIVE,
    },
  });

  await client.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: studentAlex.id,
        lessonId: lesson1.id,
      },
    },
    update: {},
    create: {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
      userId: studentAlex.id,
      lessonId: lesson1.id,
      isCompleted: true,
      completedAt: new Date(),
    },
  });

  // Seed Enrollment & Progress for student@tgl.local (Jordan Lee)
  await client.enrollment.upsert({
    where: {
      userId_courseId: {
        userId: '14141414-1414-4414-8414-141414141414',
        courseId: problemSolvingCourse.id,
      },
    },
    update: {},
    create: {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      userId: '14141414-1414-4414-8414-141414141414',
      courseId: problemSolvingCourse.id,
      status: EnrollmentStatus.ACTIVE,
    },
  });

  await client.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: '14141414-1414-4414-8414-141414141414',
        lessonId: lesson1.id,
      },
    },
    update: {},
    create: {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
      userId: '14141414-1414-4414-8414-141414141414',
      lessonId: lesson1.id,
      isCompleted: true,
      completedAt: new Date(),
    },
  });

  // Ensure historical seeded learners retain APPROVED ProgrammeEnrollment access for their seeded courses
  if (typeof (client as any).programmeEnrollment?.upsert === 'function') {
    for (const stuId of [studentAlex.id, '14141414-1414-4414-8414-141414141414']) {
      await (client as any).programmeEnrollment.upsert({
        where: {
          studentId_programmeId: {
            studentId: stuId,
            programmeId: esdpProgramme.id,
          },
        },
        update: {},
        create: {
          studentId: stuId,
          programmeId: esdpProgramme.id,
          status: 'APPROVED',
          requestedAt: new Date(),
          reviewedAt: new Date(),
          approvedAt: new Date(),
        },
      });
    }
  }

  // 7. Seed Sample AI Academic Support Conversation
  console.log('[Seed] Upserting sample AI conversation...');
  const conversation = await client.aIConversation.upsert({
    where: { id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1' },
    update: {},
    create: {
      id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
      userId: studentAlex.id,
      courseId: problemSolvingCourse.id,
      title: 'Academic Q&A: Root Cause Analysis',
    },
  });

  // Clean existing seed messages if any to keep idempotent
  await client.aIMessage.deleteMany({
    where: { conversationId: conversation.id },
  });

  await client.aIMessage.createMany({
    data: [
      {
        id: 'ffffffff-ffff-4fff-8fff-fffffffffff1',
        conversationId: conversation.id,
        role: AIRole.USER,
        content: 'How can I apply the 5 Whys framework to diagnose a missed software project milestone?',
      },
      {
        id: 'ffffffff-ffff-4fff-8fff-fffffffffff2',
        conversationId: conversation.id,
        role: AIRole.ASSISTANT,
        content: 'To apply the 5 Whys effectively:\n1. State the problem clearly: "The release milestone was missed by 4 days."\n2. Ask Why #1: "Why? Key integration tests failed on staging."\n3. Ask Why #2: "Why? Staging environment dependencies were out of sync."\n4. Ask Why #3: "Why? There was no automated parity check between dev and staging."\n5. Ask Why #4: "Why? CI/CD configuration management was maintained manually."\n6. Ask Why #5 (Root Cause): "Why? The team lacked an Infrastructure-as-Code pipeline."\n\nTakeaway: The true remediation is implementing automated environment provisioning rather than blaming the engineer who deployed the build.',
      },
    ],
  });

  // 8. Seed Notification
  console.log('[Seed] Upserting notification...');
  await client.notification.upsert({
    where: { id: '10101010-1010-4010-8010-101010101010' },
    update: {},
    create: {
      id: '10101010-1010-4010-8010-101010101010',
      recipientId: studentAlex.id,
      type: NotificationType.COURSE,
      title: 'Welcome to Workplace Critical Thinking',
      content: 'You have been enrolled in "Workplace Critical Thinking & Problem Solving". Begin Lesson 1.1 to start your learning path!',
      isRead: false,
    },
  });

  // 9. Seed Audit Log
  console.log('[Seed] Recording audit log entry...');
  await client.auditLog.upsert({
    where: { id: '20202020-2020-4020-8020-202020202020' },
    update: {},
    create: {
      id: '20202020-2020-4020-8020-202020202020',
      actorId: admin.id,
      action: 'SYSTEM_DEV_SEED_EXECUTED',
      entityType: 'System',
      entityId: '00000000-0000-0000-0000-000000000000',
      metadata: JSON.stringify({ environment: 'development', recordsCreated: 15 }),
    },
  });

  // 10. Seed Organization, Departments, Cohorts & Trainer Assignments (Phase 5)
  console.log('[Seed] Upserting organization profile, departments, cohorts & trainer assignments...');
  const organization = await client.organization.upsert({
    where: { slug: 'tgl-institute' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Thakral Global Learning Institute',
      slug: 'tgl-institute',
      code: 'TGL',
      description: 'Primary employability and workforce development training institute.',
      contactEmail: 'admin@tgl.local',
      timezone: 'Asia/Kolkata',
      isDefault: true,
    },
  });

  const deptEmployability = await client.department.upsert({
    where: {
      organizationId_name: {
        organizationId: organization.id,
        name: 'Employability & Workplace Skills',
      },
    },
    update: {},
    create: {
      id: '30303030-3030-4030-8030-303030303001',
      organizationId: organization.id,
      name: 'Employability & Workplace Skills',
      code: 'DEPT-EMP',
      description: 'Core communication, problem solving, and workplace readiness training.',
      headTrainerId: trainerMarcus.id,
      isActive: true,
    },
  });

  const deptTech = await client.department.upsert({
    where: {
      organizationId_name: {
        organizationId: organization.id,
        name: 'Enterprise Technology & Cloud',
      },
    },
    update: {},
    create: {
      id: '30303030-3030-4030-8030-303030303002',
      organizationId: organization.id,
      name: 'Enterprise Technology & Cloud',
      code: 'DEPT-TECH',
      description: 'Applied software engineering, analytics, and digital workplace systems.',
      headTrainerId: uiInstructor.id,
      isActive: true,
    },
  });

  // Link core seeded records gently only where unassigned
  await client.programme.updateMany({
    where: { id: esdpProgramme.id, organizationId: null },
    data: { organizationId: organization.id, departmentId: deptEmployability.id },
  });
  await client.programme.updateMany({
    where: { id: corporateProgramme.id, organizationId: null },
    data: { organizationId: organization.id, departmentId: deptTech.id },
  });
  await client.user.updateMany({
    where: {
      id: { in: [admin.id, trainerMarcus.id, studentAlex.id, studentAarav.id] },
      organizationId: null,
    },
    data: { organizationId: organization.id, departmentId: deptEmployability.id },
  });
  await client.user.updateMany({
    where: {
      id: { in: [trainerElena.id, uiInstructor.id, studentPriya.id, '14141414-1414-4414-8414-141414141414'] },
      organizationId: null,
    },
    data: { organizationId: organization.id, departmentId: deptTech.id },
  });

  await client.programmeTrainer.upsert({
    where: {
      programmeId_trainerId: {
        programmeId: esdpProgramme.id,
        trainerId: trainerMarcus.id,
      },
    },
    update: {},
    create: {
      programmeId: esdpProgramme.id,
      trainerId: trainerMarcus.id,
      assignmentRole: TrainerAssignmentRole.LEAD_TRAINER,
      assignedById: admin.id,
    },
  });

  await client.programmeTrainer.upsert({
    where: {
      programmeId_trainerId: {
        programmeId: corporateProgramme.id,
        trainerId: uiInstructor.id,
      },
    },
    update: {},
    create: {
      programmeId: corporateProgramme.id,
      trainerId: uiInstructor.id,
      assignmentRole: TrainerAssignmentRole.LEAD_TRAINER,
      assignedById: admin.id,
    },
  });

  const esdpCohort = await client.cohort.upsert({
    where: { id: '40404040-4040-4040-8040-404040404001' },
    update: {},
    create: {
      id: '40404040-4040-4040-8040-404040404001',
      organizationId: organization.id,
      departmentId: deptEmployability.id,
      programmeId: esdpProgramme.id,
      leadTrainerId: trainerMarcus.id,
      name: 'ESDP Batch 2026-A',
      code: 'ESDP-2026-A',
      cohortType: CohortType.BATCH,
      status: CohortStatus.ACTIVE,
      description: 'Primary Q4-2026 Employability Skills cohort.',
      maxCapacity: 40,
    },
  });

  for (const sid of [studentAlex.id, studentAarav.id, '14141414-1414-4414-8414-141414141414']) {
    await client.cohortMember.upsert({
      where: {
        cohortId_userId: {
          cohortId: esdpCohort.id,
          userId: sid,
        },
      },
      update: {},
      create: {
        cohortId: esdpCohort.id,
        userId: sid,
        status: CohortMemberStatus.ACTIVE,
      },
    });
  }

  // 11. Seed Demonstration Learning Path & Supplementary Lesson Resource (Phase 6, clearly marked isDemo: true)
  console.log('[Seed] Upserting demonstration learning path and lesson resource...');
  const existingResCount = await client.lessonResource.count({ where: { lessonId: lesson1.id } });
  if (existingResCount === 0) {
    await client.lessonResource.create({
      data: {
        id: '50505050-5050-4050-8050-505050505001',
        lessonId: lesson1.id,
        title: 'Demo Worksheet: 5 Whys Root Cause Template',
        resourceType: ResourceType.LINK,
        url: 'https://en.wikipedia.org/wiki/Five_whys',
        ordering: 1,
      },
    });
  }

  const demoPath = await client.learningPath.upsert({
    where: { id: '51515151-5151-4151-8151-515151515001' },
    update: {},
    create: {
      id: '51515151-5151-4151-8151-515151515001',
      programmeId: esdpProgramme.id,
      title: 'Demonstration Pathway: Workplace Communication & Analytical Reasoning',
      description: 'Structured demonstration pathway pairing analytical problem solving with team collaboration skills.',
      difficultyLevel: DifficultyLevel.BEGINNER,
      estimatedHours: 4,
      status: PublicationStatus.PUBLISHED,
      isDemo: true,
    },
  });

  await client.learningPathCourse.upsert({
    where: {
      learningPathId_courseId: {
        learningPathId: demoPath.id,
        courseId: problemSolvingCourse.id,
      },
    },
    update: {},
    create: {
      learningPathId: demoPath.id,
      courseId: problemSolvingCourse.id,
      stepOrder: 1,
      isRequired: true,
    },
  });

  await client.learningPathCourse.upsert({
    where: {
      learningPathId_courseId: {
        learningPathId: demoPath.id,
        courseId: conflictCourse.id,
      },
    },
    update: {},
    create: {
      learningPathId: demoPath.id,
      courseId: conflictCourse.id,
      stepOrder: 2,
      isRequired: true,
    },
  });

  // 2b. Seed Microsoft Certification Poster Programmes & Credentials (Phase 2)
  console.log('[Seed] Upserting Microsoft Certification Programmes...');
  await seedMicrosoftCertificationProgrammes(client, admin.id);

  // 2c. Retire Legacy Courses & Seed Microsoft Certification Course Catalogue (Phase 3)
  console.log('[Seed] Retiring legacy discovery courses and seeding Microsoft Certification courses...');
  await seedMicrosoftCourseCatalogue(client, {
    adminId: admin.id,
    cloudTrainerId: trainerMarcus.id,
    businessSecurityTrainerId: uiInstructor.id,
  });

  // 2d. Upgrade Flagship Microsoft Courses to Full Phase 4 Curriculum & Enforce Quality Gate
  console.log('[Seed] Applying Phase 4 Microsoft curriculum authoring and quality gate...');
  const phase4Summary = await seedMicrosoftPhase4Curriculum(client, {
    adminId: admin.id,
  });
  console.log(
    `[Seed] Phase 4 complete: upgraded ${phase4Summary.upgradedFlagshipCount} flagship course(s), gated ${phase4Summary.gatedStarterDraftCount} starter draft(s).`
  );

  console.log('[Seed] Database seeding completed successfully! All development accounts provisioned.');
}

// Execute standalone if invoked directly from CLI
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedDatabase()
    .catch((e) => {
      console.error('[Seed Error]:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
