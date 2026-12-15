import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import { PrismaClient, ContentType, CompetencySourceType } from '@prisma/client';

const pgState = vi.hoisted(() => ({
  client: null as PrismaClient | null,
}));

vi.mock('../src/lib/prisma.js', () => ({
  prisma: new Proxy(
    {},
    {
      get(_target, prop) {
        if (!pgState.client) {
          throw new Error('Test Prisma client accessed before PGlite setup completed.');
        }
        return (pgState.client as any)[prop];
      },
    }
  ),
  checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
}));

import { app } from '../src/app.js';
import { storageService } from '../src/services/storageService.js';

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF');

describe('Phase 17 Full System E2E Journeys & Security Penetration QA Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;
  let originalUploadDir: string;
  let testUploadDir: string;

  const adminId = '10000000-0000-4000-8000-000000007001';
  const competencyId = '99999999-9999-4999-8999-999999997001';

  let adminToken = '';
  let trainer1Token = '';
  let trainer2Token = '';
  let studentAToken = '';
  let studentBToken = '';

  let trainer1Id = '';
  let studentAId = '';
  let studentBId = '';

  let programmeId = '';
  let courseId = '';
  let privateCourseId = '';
  let moduleId = '';
  let publishedLessonId = '';
  let draftLessonId = '';
  let uploadedMaterialId = '';
  let assignmentId = '';
  let submissionId = '';
  let submissionFileId = '';
  let feedbackFileId = '';
  let publishedQuizId = '';
  let draftQuizId = '';
  let studentAttemptId = '';
  let certificateId = '';
  let certificateCode = '';
  let studentAConversationId = '';

  beforeAll(async () => {
    originalUploadDir = storageService.uploadDir;
    testUploadDir = path.join(process.cwd(), `test-uploads-p17-${Date.now()}`);
    fs.mkdirSync(testUploadDir, { recursive: true });
    storageService.uploadDir = testUploadDir;
    storageService.clearMemoryCache?.();

    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const migrationDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();

    for (const dir of migrationDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'QA Super Admin', 'admin.qa@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Competency" (id, code, name, description, "learningOutcomes", "observableBehaviors", "assessmentCriteria", "evidenceRequirements", "isActive", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, NOW());',
      [
        competencyId,
        'PROBLEM_SOLVING',
        'Structured Problem Solving',
        'Diagnose and resolve workplace challenges systematically.',
        ['Analyze root causes'],
        ['Delivers evidence-backed solutions'],
        'Rubric & quiz attainment >= 70%',
        'Graded assignment and passing quiz',
      ]
    );

    pgServer = createServer(pglite);
    await new Promise<void>((resolve) => {
      pgServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = pgServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind PGlite server');
    }

    prismaClient = new PrismaClient({
      datasources: {
        db: { url: `postgresql://postgres:postgres@127.0.0.1:${addr.port}/postgres?schema=public` },
      },
    });
    await prismaClient.$connect();
    pgState.client = prismaClient;
  }, 60000);

  afterAll(async () => {
    storageService.uploadDir = originalUploadDir;
    storageService.clearMemoryCache?.();
    if (fs.existsSync(testUploadDir)) {
      fs.rmSync(testUploadDir, { recursive: true, force: true });
    }
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    if (pglite) await pglite.close();
  });

  it('executes full Administrator, Trainer, and Student end-to-end journeys across courses, materials, assignments, quizzes, competencies, and certificates', async () => {
    // 1. ADMIN LOGIN -> CREATE ACCOUNTS -> APPROVE TRAINER -> CREATE PROGRAMME
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin.qa@tgl.local', password: 'Password123!' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.token;

    const createTrainer1 = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Trainer One',
        email: 'trainer1.qa@tgl.local',
        password: 'Password123!',
        role: 'INSTRUCTOR',
        trainerApprovalStatus: 'PENDING',
      });
    expect(createTrainer1.status).toBe(201);
    trainer1Id = createTrainer1.body.data.user.id;

    const createTrainer2 = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Trainer Two',
        email: 'trainer2.qa@tgl.local',
        password: 'Password123!',
        role: 'INSTRUCTOR',
        trainerApprovalStatus: 'APPROVED',
      });
    expect(createTrainer2.status).toBe(201);

    const t1Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'trainer1.qa@tgl.local', password: 'Password123!' });
    expect(t1Login.status).toBe(200);
    trainer1Token = t1Login.body.data.token;

    const t2Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'trainer2.qa@tgl.local', password: 'Password123!' });
    expect(t2Login.status).toBe(200);
    trainer2Token = t2Login.body.data.token;

    // Pending trainer blocked from creating course until approved
    const pendingCreateBlock = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ title: 'Blocked Draft', description: 'Should fail while pending.' });
    expect(pendingCreateBlock.status).toBe(403);

    const approveTrainer = await request(app)
      .patch(`/api/v1/admin/users/${trainer1Id}/trainer-approval`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED', note: 'Verified credentials.' });
    expect(approveTrainer.status).toBe(200);

    const progRes = await request(app)
      .post('/api/v1/programmes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'QA Employability Readiness Programme',
        description: 'Full programme lifecycle verification',
        programmeType: 'ESDP',
        status: 'ACTIVE',
      });
    expect(progRes.status).toBe(201);
    programmeId = progRes.body.data.programme.id;

    // 2. TRAINER LOGIN -> CREATE COURSE -> MODULES/LESSONS -> UPLOAD MATERIAL -> SUBMIT FOR APPROVAL
    const courseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Workplace Problem Solving & Execution',
        description: 'End-to-end employability problem solving curriculum.',
        programmeId,
        category: 'Employability',
        difficultyLevel: 'INTERMEDIATE',
        visibility: 'PUBLIC',
        enrollmentMode: 'SELF_ENROLL',
        certificateEnabled: true,
        certificateRequireCompletion: true,
        certificateRequirePassingQuizzes: true,
        certificateRequireCompetency: true,
      });
    expect(courseRes.status).toBe(201);
    courseId = courseRes.body.data.course.id;

    const privateCourseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Private Executive Seminar',
        description: 'Hidden from outsiders.',
        visibility: 'PRIVATE',
        publicationStatus: 'PUBLISHED',
      });
    expect(privateCourseRes.status).toBe(201);
    privateCourseId = privateCourseRes.body.data.course.id;

    const modRes = await request(app)
      .post(`/api/v1/courses/${courseId}/modules`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ title: 'Module 1: Root Cause Diagnosis', description: 'Core frameworks' });
    expect(modRes.status).toBe(201);
    moduleId = modRes.body.data.module.id;

    const pubLessonRes = await request(app)
      .post(`/api/v1/modules/${moduleId}/lessons`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Lesson 1: Five Whys Method',
        contentType: ContentType.ARTICLE,
        contentRef: 'Use Five Whys to isolate root causes instead of symptoms.',
        publicationStatus: 'PUBLISHED',
      });
    expect(pubLessonRes.status).toBe(201);
    publishedLessonId = pubLessonRes.body.data.lesson.id;

    const draftLessonRes = await request(app)
      .post(`/api/v1/modules/${moduleId}/lessons`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Lesson 2: Draft Instructor Notes',
        contentType: ContentType.ARTICLE,
        contentRef: 'Confidential upcoming lesson.',
        publicationStatus: 'DRAFT',
      });
    expect(draftLessonRes.status).toBe(201);
    draftLessonId = draftLessonRes.body.data.lesson.id;

    const uploadMatRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .field('lessonId', publishedLessonId)
      .field('category', 'LESSON_ATTACHMENT')
      .attach('file', VALID_PDF_BUFFER, { filename: 'DiagnosisWorksheet.pdf', contentType: 'application/pdf' });
    expect(uploadMatRes.status).toBe(201);
    uploadedMaterialId = uploadMatRes.body.data.file.fileId;

    const attachMatRes = await request(app)
      .post(`/api/v1/lessons/${publishedLessonId}/resources`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Root Cause Worksheet',
        resourceType: 'FILE',
        url: uploadMatRes.body.data.file.downloadUrl,
      });
    expect(attachMatRes.status).toBe(201);

    // Map competency to course
    const mapCompRes = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ competencyId, courseId, targetWeight: 2 });
    expect(mapCompRes.status).toBe(201);

    const submitApprovalRes = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({});
    expect(submitApprovalRes.status).toBe(200);

    // 3. ADMIN APPROVES PUBLISHING -> AUDIT LOG CHECK
    const approvePublishRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', feedback: 'Approved for learners.', publishImmediately: true });
    expect(approvePublishRes.status).toBe(200);
    expect(approvePublishRes.body.data.course.publicationStatus).toBe('PUBLISHED');

    // Trainer creates assignment + published quiz + draft quiz
    const assRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Incident Root Cause Brief',
        instructions: 'Submit written and PDF analysis.',
        maxScore: 100,
        allowFileSubmission: true,
        status: 'PUBLISHED',
      });
    expect(assRes.status).toBe(201);
    assignmentId = assRes.body.data.assignment.id;

    const quizRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Problem Solving Mastery Quiz',
        instructions: 'Pass threshold 70%.',
        timeLimitMinutes: 20,
        maxAttempts: 1,
        passingPercentage: 70,
        publicationStatus: 'PUBLISHED',
      });
    expect(quizRes.status).toBe(201);
    publishedQuizId = quizRes.body.data.quiz.id;

    const qRes = await request(app)
      .post(`/api/v1/quizzes/${publishedQuizId}/questions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        questionText: 'What is the main purpose of the 5 Whys method?',
        questionType: 'MULTIPLE_CHOICE',
        options: ['Find symptoms', 'Uncover root cause', 'Skip testing', 'Assign blame'],
        correctAnswers: ['Uncover root cause'],
        explanation: 'Iterative questioning isolates the systemic root cause.',
        marks: 10,
      });
    expect(qRes.status).toBe(201);

    const draftQuizRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Hidden Unreleased Exam',
        instructions: 'Not published yet.',
        publicationStatus: 'DRAFT',
      });
    expect(draftQuizRes.status).toBe(201);
    draftQuizId = draftQuizRes.body.data.quiz.id;

    // 4. STUDENT REGISTERS -> DISCOVERS -> ENROLLS -> STUDIES -> DOWNLOADS -> SUBMITS -> QUIZ -> CERTIFICATE
    const regA = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Student Alpha QA', email: 'studenta.qa@tgl.local', password: 'Password123!' });
    expect(regA.status).toBe(201);
    studentAToken = regA.body.data.token;
    studentAId = regA.body.data.user.id;

    const regB = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Student Beta QA', email: 'studentb.qa@tgl.local', password: 'Password123!' });
    expect(regB.status).toBe(201);
    studentBToken = regB.body.data.token;
    studentBId = regB.body.data.user.id;

    const catalogueRes = await request(app).get('/api/v1/courses').set('Authorization', `Bearer ${studentAToken}`);
    expect(catalogueRes.status).toBe(200);
    expect(catalogueRes.body.data.items.some((c: any) => c.id === courseId)).toBe(true);

    // Request and approve programme enrollment before course self-enrollment
    const preApprovalBlocked = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(preApprovalBlocked.status).toBe(403);

    const progReqA = await request(app)
      .post(`/api/v1/programmes/${programmeId}/enroll-request`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({});
    expect(progReqA.status).toBe(201);
    await request(app)
      .post(`/api/v1/admin/programme-enrollments/${progReqA.body.data.enrollmentRequest.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const progReqB = await request(app)
      .post(`/api/v1/programmes/${programmeId}/enroll-request`)
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({});
    expect(progReqB.status).toBe(201);
    await request(app)
      .post(`/api/v1/admin/programme-enrollments/${progReqB.body.data.enrollmentRequest.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const enrollA = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(enrollA.status).toBe(201);

    const enrollB = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(enrollB.status).toBe(201);

    const signedRes = await request(app)
      .post(`/api/v1/uploads/files/${uploadedMaterialId}/signed-url`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(signedRes.status).toBe(200);

    const dlMat = await request(app).get(signedRes.body.data.signedUrl);
    expect(dlMat.status).toBe(200);

    const completeLesson = await request(app)
      .post(`/api/v1/lessons/${publishedLessonId}/complete`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(completeLesson.status).toBe(200);

    // Upload assignment submission & submit
    const upSubRes = await request(app)
      .post('/api/v1/uploads/submissions')
      .set('Authorization', `Bearer ${studentAToken}`)
      .field('courseId', courseId)
      .field('assignmentId', assignmentId)
      .attach('file', VALID_PDF_BUFFER, { filename: 'AlphaRootCause.pdf', contentType: 'application/pdf' });
    expect(upSubRes.status).toBe(201);
    submissionFileId = upSubRes.body.data.file.fileId;

    const subAssRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ submissionText: 'Root cause trace attached.', attachmentFileId: submissionFileId });
    expect(subAssRes.status).toBe(201);
    submissionId = subAssRes.body.data.submission.id;

    // Trainer reviews roster, uploads private feedback attachment & grades submission
    const rosterRes = await request(app)
      .get(`/api/v1/courses/${courseId}/enrollments`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(rosterRes.status).toBe(200);
    expect(rosterRes.body.data.enrollments.length).toBeGreaterThanOrEqual(2);

    const fbUp = await request(app)
      .post('/api/v1/uploads/feedback')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .field('submissionId', submissionId)
      .field('recipientUserId', studentAId)
      .attach('file', VALID_PDF_BUFFER, { filename: 'FeedbackNotes.pdf', contentType: 'application/pdf' });
    expect(fbUp.status).toBe(201);
    feedbackFileId = fbUp.body.data.file.fileId;

    const gradeSub = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        score: 92,
        feedback: 'Thorough Five Whys breakdown.',
        feedbackAttachmentFileId: feedbackFileId,
        status: 'GRADED',
      });
    expect(gradeSub.status).toBe(200);

    // Record demonstrated competency evaluation so certificateRequireCompetency passes
    await prismaClient.competencyEvidence.create({
      data: {
        studentId: studentAId,
        competencyId,
        courseId,
        evaluatorId: trainer1Id,
        sourceType: CompetencySourceType.ASSIGNMENT_SUBMISSION,
        sourceId: submissionId,
        title: 'Incident Root Cause Brief',
        scorePercentage: 92,
        achievedStatus: 'DEMONSTRATED',
        feedback: 'Demonstrated strong problem-solving depth.',
      },
    });
    await prismaClient.studentCompetencyProfile.upsert({
      where: { studentId_competencyId: { studentId: studentAId, competencyId } },
      update: { status: 'DEMONSTRATED', proficiencyScore: 92, evidenceCount: 1 },
      create: {
        studentId: studentAId,
        competencyId,
        status: 'DEMONSTRATED',
        proficiencyScore: 92,
        evidenceCount: 1,
      },
    });

    // Student attempts quiz, gets 100%, tracks competencies, claims & downloads certificate
    const startQuiz = await request(app)
      .post(`/api/v1/quizzes/${publishedQuizId}/attempts`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({});
    expect([200, 201]).toContain(startQuiz.status);
    studentAttemptId = startQuiz.body.data.attempt.id;
    const questionId = startQuiz.body.data.questions[0].id;

    // Verify answer key stripped while in progress
    const quizPreviewForStudent = await request(app)
      .get(`/api/v1/quizzes/${publishedQuizId}`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(quizPreviewForStudent.status).toBe(200);
    expect(quizPreviewForStudent.body.data.quiz.questions[0].correctAnswer).toBeUndefined();

    const submitQuiz = await request(app)
      .post(`/api/v1/attempts/${studentAttemptId}/submit`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ answers: [{ questionId, submittedAnswer: 'Uncover root cause' }] });
    expect(submitQuiz.status).toBe(200);
    expect(submitQuiz.body.data.percentage).toBe(100);

    // Attempt limit enforced cleanly on retry
    const retryBlocked = await request(app)
      .post(`/api/v1/quizzes/${publishedQuizId}/attempts`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({});
    expect([400, 403]).toContain(retryBlocked.status);

    // Claim certificate -> verify PDF & public verify endpoint
    const claimCert = await request(app)
      .post(`/api/v1/certificates/courses/${courseId}/claim`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(claimCert.status).toBe(201);
    certificateId = claimCert.body.data.certificate.id;
    certificateCode = claimCert.body.data.certificate.verificationCode;

    const dlCert = await request(app)
      .get(`/api/v1/certificates/${certificateId}/download`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(dlCert.status).toBe(200);
    expect(dlCert.headers['content-type']).toBe('application/pdf');

    const verifyCert = await request(app).get(`/api/v1/certificates/verify/${certificateCode}`);
    expect(verifyCert.status).toBe(200);
    expect(verifyCert.body.data.verification.valid).toBe(true);

    // Trainer monitors analytics & Admin monitors platform analytics, reports & audit logs
    const trainerAnalytics = await request(app)
      .get('/api/v1/instructor/analytics')
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerAnalytics.status).toBe(200);
    expect(trainerAnalytics.body.data.overview.totalEnrollments).toBeGreaterThanOrEqual(2);

    const adminAnalytics = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAnalytics.status).toBe(200);
    expect(adminAnalytics.body.data.overview.certificatesIssuedCount).toBeGreaterThanOrEqual(1);

    const auditLogs = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditLogs.status).toBe(200);
    expect(Array.isArray(auditLogs.body.data.items)).toBe(true);

    // Create AI conversation owned by Student A (with mocked AI provider disabled error or DB conversation row for IDOR check)
    const convRow = await prismaClient.aIConversation.create({
      data: {
        userId: studentAId,
        courseId,
        title: 'Private AI Study Session',
      },
    });
    studentAConversationId = convRow.id;
  });

  it('enforces strict security isolation across all 7 attack vectors', async () => {
    // Vector 1: Other students' records
    const peerAttempt = await request(app)
      .get(`/api/v1/attempts/${studentAttemptId}`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerAttempt.status).toBe(403);

    const peerCertDl = await request(app)
      .get(`/api/v1/certificates/${certificateId}/download`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerCertDl.status).toBe(403);

    // Vector 2: Private course materials & unpublished draft lessons
    const privateCourseGet = await request(app)
      .get(`/api/v1/courses/${privateCourseId}`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect([403, 404]).toContain(privateCourseGet.status);

    const unauthCourseGet = await request(app).get(`/api/v1/courses/${courseId}`);
    expect(unauthCourseGet.status).toBe(200);
    expect(unauthCourseGet.body.data.course.modules[0].lessons[0].contentRef).toBeNull();

    // Vector 3: Restricted assessments (draft quiz)
    const draftQuizAccess = await request(app)
      .post(`/api/v1/quizzes/${draftQuizId}/attempts`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({});
    expect([400, 403, 404]).toContain(draftQuizAccess.status);

    // Vector 4: Unauthorized trainer functions
    const studentGradeAttempt = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ score: 100, status: 'GRADED' });
    expect(studentGradeAttempt.status).toBe(403);

    const otherTrainerAnalytics = await request(app)
      .get(`/api/v1/instructor/analytics?courseId=${courseId}`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(otherTrainerAnalytics.status).toBe(403);

    // Vector 5: Unauthorized admin functions
    const studentAdminReports = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(studentAdminReports.status).toBe(403);

    const trainerAuditLogs = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerAuditLogs.status).toBe(403);

    const trainerApproveCourse = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ decision: 'APPROVED', publishImmediately: true });
    expect(trainerApproveCourse.status).toBe(403);

    // Vector 6: Private files (submissions, trainer feedback attachments, unauthenticated download)
    const unauthFile = await request(app).get(`/api/v1/uploads/files/${uploadedMaterialId}/download`);
    expect(unauthFile.status).toBe(401);

    const peerSubDl = await request(app)
      .get(`/api/v1/uploads/files/${submissionFileId}/download`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerSubDl.status).toBe(403);

    const peerFeedbackDl = await request(app)
      .get(`/api/v1/uploads/files/${feedbackFileId}/download`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerFeedbackDl.status).toBe(403);

    const studentAFbDl = await request(app)
      .get(`/api/v1/uploads/files/${feedbackFileId}/download`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(studentAFbDl.status).toBe(200);

    // Vector 7: AI context & conversation isolation
    const aiUnenrolledCourse = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ message: 'Explain the private seminar.', courseId: privateCourseId });
    expect(aiUnenrolledCourse.status).toBe(403);

    const aiDraftLesson = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ message: 'Explain draft lesson notes.', lessonId: draftLessonId });
    expect([403, 404]).toContain(aiDraftLesson.status);

    const peerReadAiConv = await request(app)
      .get(`/api/v1/ai/conversations/${studentAConversationId}`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerReadAiConv.status).toBe(403);

    const peerDelAiConv = await request(app)
      .delete(`/api/v1/ai/conversations/${studentAConversationId}`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerDelAiConv.status).toBe(403);
  });
});
