import crypto from 'crypto';
import {
  AttemptStatus,
  AssignmentStatus,
  CertificateStatus,
  CertificateTargetType,
  CompetencyStatus,
  EnrollmentStatus,
  NotificationType,
  PublicationStatus,
  Role,
  SubmissionStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { notificationService } from './notificationService.js';
import { logger } from '../utils/logger.js';
import { canManageCourse } from '../utils/trainerAuth.js';

export interface CertificateEligibilityResult {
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

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

async function resolveDefaultIssuerName(): Promise<string> {
  try {
    if (typeof prisma.organization?.findFirst === 'function') {
      const org = await prisma.organization.findFirst({
        orderBy: { createdAt: 'asc' },
        select: { name: true },
      });
      if (org?.name) return org.name;
    }
  } catch {
    // Fallback if Organization table unavailable in legacy mock
  }
  return 'Thakral Learning Institute';
}

function generateCertificateNumber(): string {
  const year = new Date().getFullYear();
  const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TGL-${year}-${hex}`;
}

function generateVerificationCode(): string {
  return `VRF-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function sanitizeVerificationPublicPayload(cert: {
  certificateNumber: string;
  verificationCode: string;
  status: CertificateStatus;
  targetType: CertificateTargetType;
  recipientName: string;
  courseTitle: string;
  programmeTitle: string | null;
  issuerName: string;
  instructorName: string | null;
  competencySummary: string | null;
  issuedAt: Date;
  revokedAt: Date | null;
  revocationReason: string | null;
}) {
  let competencies: string[] = [];
  if (cert.competencySummary) {
    try {
      const parsed = JSON.parse(cert.competencySummary);
      if (Array.isArray(parsed)) {
        competencies = parsed.map((c) => String(c));
      }
    } catch {
      competencies = [cert.competencySummary];
    }
  }

  // Strictly exclude studentId, email, userId, numeric quiz scores, and internal IDs
  return {
    valid: cert.status === CertificateStatus.ISSUED,
    status: cert.status,
    certificateNumber: cert.certificateNumber,
    verificationCode: cert.verificationCode,
    targetType: cert.targetType,
    recipientName: cert.recipientName,
    courseTitle: cert.courseTitle,
    programmeTitle: cert.programmeTitle,
    issuerName: cert.issuerName,
    instructorName: cert.instructorName,
    competencies,
    issuedAt: cert.issuedAt,
    revokedAt: cert.revokedAt,
    revocationReason: cert.status === CertificateStatus.REVOKED ? cert.revocationReason : null,
  };
}

export const certificateService = {
  /**
   * Generates a standalone vector PDF (%PDF-1.4) certificate binary with zero paid dependencies.
   */
  generateCertificatePdfBuffer(cert: {
    certificateNumber: string;
    verificationCode: string;
    targetType: CertificateTargetType;
    status: CertificateStatus;
    recipientName: string;
    courseTitle: string;
    programmeTitle: string | null;
    issuerName: string;
    instructorName: string | null;
    completionPercentage: number;
    assessmentAverage: number | null;
    competencySummary: string | null;
    issuedAt: Date;
    revokedAt: Date | null;
  }): Buffer {
    const issueDate = new Date(cert.issuedAt).toISOString().slice(0, 10);
    const subtitle =
      cert.targetType === CertificateTargetType.PROGRAMME
        ? 'PROGRAMME COMPLETION CREDENTIAL'
        : 'COURSE ACHIEVEMENT CERTIFICATE';

    let competencyLine = '';
    if (cert.competencySummary) {
      try {
        const parsed = JSON.parse(cert.competencySummary);
        if (Array.isArray(parsed) && parsed.length > 0) {
          competencyLine = `Verified Competencies: ${parsed.slice(0, 4).join(', ')}`;
        }
      } catch {
        competencyLine = `Verified Competencies: ${cert.competencySummary}`;
      }
    }

    const lines: Array<{ text: string; size: number; x: number; y: number; bold?: boolean; color?: string }> = [
      { text: cert.issuerName.toUpperCase(), size: 14, x: 72, y: 505, bold: true, color: '0.05 0.32 0.56 rg' },
      { text: subtitle, size: 22, x: 72, y: 465, bold: true, color: '0.07 0.12 0.22 rg' },
      { text: 'This credential formally recognizes that', size: 12, x: 72, y: 415, color: '0.28 0.34 0.42 rg' },
      { text: cert.recipientName, size: 26, x: 72, y: 375, bold: true, color: '0.07 0.12 0.22 rg' },
      {
        text: 'has fulfilled all verified curriculum, assessment, and mastery criteria for',
        size: 12,
        x: 72,
        y: 335,
        color: '0.28 0.34 0.42 rg',
      },
      { text: cert.courseTitle, size: 18, x: 72, y: 298, bold: true, color: '0.05 0.32 0.56 rg' },
    ];

    if (cert.programmeTitle && cert.targetType === CertificateTargetType.COURSE) {
      lines.push({
        text: `Programme Track: ${cert.programmeTitle}`,
        size: 11,
        x: 72,
        y: 270,
        color: '0.28 0.34 0.42 rg',
      });
    }

    const metricParts = [`Verified Completion: ${Math.round(cert.completionPercentage)}%`];
    if (cert.assessmentAverage !== null && cert.assessmentAverage !== undefined) {
      metricParts.push(`Assessment Average: ${Math.round(cert.assessmentAverage * 10) / 10}%`);
    }
    if (cert.instructorName) {
      metricParts.push(`Lead Trainer: ${cert.instructorName}`);
    }
    lines.push({
      text: metricParts.join('  |  '),
      size: 10.5,
      x: 72,
      y: 230,
      color: '0.20 0.25 0.33 rg',
    });

    if (competencyLine) {
      lines.push({
        text: competencyLine.slice(0, 105),
        size: 10,
        x: 72,
        y: 205,
        color: '0.08 0.45 0.32 rg',
      });
    }

    lines.push(
      {
        text: `Certificate No: ${cert.certificateNumber}   |   Issue Date: ${issueDate}`,
        size: 10.5,
        x: 72,
        y: 120,
        bold: true,
        color: '0.07 0.12 0.22 rg',
      },
      {
        text: `Verification Code: ${cert.verificationCode}`,
        size: 10.5,
        x: 72,
        y: 98,
        color: '0.05 0.32 0.56 rg',
      }
    );

    if (cert.status === CertificateStatus.REVOKED) {
      lines.push({
        text: `STATUS: REVOKED (${cert.revokedAt ? new Date(cert.revokedAt).toISOString().slice(0, 10) : 'INVALID'})`,
        size: 16,
        x: 420,
        y: 505,
        bold: true,
        color: '0.78 0.12 0.18 rg',
      });
    }

    const contentParts = [
      // Landscape US Letter (792 x 612 pt) crisp border frame
      '0.05 0.32 0.56 RG 2 w 36 36 720 540 re S',
      '0.82 0.87 0.93 RG 0.8 w 46 46 700 520 re S',
    ];

    for (const item of lines) {
      const font = item.bold ? '/F2' : '/F1';
      const color = item.color || '0 0 0 rg';
      contentParts.push(
        `BT ${font} ${item.size} Tf ${color} 1 0 0 1 ${item.x} ${item.y} Tm (${escapePdfText(item.text)}) Tj ET`
      );
    }

    const stream = contentParts.join('\n');
    const objects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
      `6 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
    ];

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(Buffer.byteLength(pdf, 'utf8'));
      pdf += obj;
    }

    const xrefOffset = Buffer.byteLength(pdf, 'utf8');
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(pdf, 'utf8');
  },

  /**
   * Computes authentic server-side eligibility for a learner on a course.
   */
  async evaluateCourseEligibility(
    studentId: string,
    courseId: string
  ): Promise<CertificateEligibilityResult> {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        title: true,
        publicationStatus: true,
        programmeId: true,
        programme: { select: { id: true, title: true } },
        instructor: { select: { id: true, name: true } },
        certificateEnabled: true,
        certificateRequireCompletion: true,
        certificateRequirePassingQuizzes: true,
        certificateMinQuizScore: true,
        certificateRequireCompetency: true,
      },
    });

    if (!course) {
      throw ApiError.notFound(`Course with ID ${courseId} not found.`);
    }

    const reasons: string[] = [];
    if (course.certificateEnabled === false) {
      reasons.push('Certificates are disabled for this course.');
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId },
      },
    });

    if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
      reasons.push('Active course enrollment is required.');
    }

    const [totalPublishedLessons, completedLessons, publishedQuizzes, publishedAssignments] =
      await Promise.all([
        prisma.lesson.count({
          where: {
            module: { courseId },
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        }),
        prisma.lessonProgress.count({
          where: {
            userId: studentId,
            isCompleted: true,
            lesson: {
              module: { courseId },
              publicationStatus: PublicationStatus.PUBLISHED,
            },
          },
        }),
        prisma.quiz.findMany({
          where: {
            courseId,
            publicationStatus: PublicationStatus.PUBLISHED,
          },
          select: {
            id: true,
            title: true,
            passingPercentage: true,
          },
        }),
        prisma.assignment.findMany({
          where: {
            courseId,
            status: AssignmentStatus.PUBLISHED,
          },
          select: {
            id: true,
            title: true,
            maxScore: true,
          },
        }),
      ]);

    const completionPercentage =
      totalPublishedLessons > 0
        ? Math.min(100, Math.round((completedLessons / totalPublishedLessons) * 100))
        : 0;

    if (totalPublishedLessons === 0) {
      reasons.push('Course has no published curriculum lessons to verify.');
    } else if (
      course.certificateRequireCompletion !== false &&
      completedLessons < totalPublishedLessons
    ) {
      reasons.push(
        `Complete all ${totalPublishedLessons} published lessons (${completedLessons}/${totalPublishedLessons} completed).`
      );
    }

    const minQuizFloor = course.certificateMinQuizScore ?? 0;
    let passedQuizzes = 0;
    const scoreSamples: number[] = [];

    if (publishedQuizzes.length > 0) {
      const attempts = await prisma.quizAttempt.findMany({
        where: {
          studentId,
          quizId: { in: publishedQuizzes.map((q) => q.id) },
          status: { in: [AttemptStatus.EVALUATED, AttemptStatus.SUBMITTED] },
        },
        select: {
          quizId: true,
          percentage: true,
        },
      });

      const bestByQuiz = new Map<string, number>();
      for (const att of attempts) {
        if (typeof att.percentage === 'number') {
          const prev = bestByQuiz.get(att.quizId);
          if (prev === undefined || att.percentage > prev) {
            bestByQuiz.set(att.quizId, att.percentage);
          }
        }
      }

      for (const q of publishedQuizzes) {
        const best = bestByQuiz.get(q.id);
        const requiredScore = Math.max(q.passingPercentage, minQuizFloor);
        if (best !== undefined) {
          scoreSamples.push(best);
        }
        if (best !== undefined && best >= requiredScore) {
          passedQuizzes += 1;
        }
      }

      if (
        course.certificateRequirePassingQuizzes !== false &&
        passedQuizzes < publishedQuizzes.length
      ) {
        reasons.push(
          `Pass all course assessments (${passedQuizzes}/${publishedQuizzes.length} passed).`
        );
      }
    }

    let passedAssignments = 0;
    if (publishedAssignments.length > 0) {
      const submissions = await prisma.assignmentSubmission.findMany({
        where: {
          studentId,
          assignmentId: { in: publishedAssignments.map((a) => a.id) },
        },
        select: {
          assignmentId: true,
          status: true,
          score: true,
        },
      });

      const subByAss = new Map(submissions.map((s) => [s.assignmentId, s]));
      const requiredAssScore = course.certificateMinQuizScore ?? 60;

      for (const ass of publishedAssignments) {
        const sub = subByAss.get(ass.id);
        if (
          sub &&
          sub.status === SubmissionStatus.GRADED &&
          typeof sub.score === 'number' &&
          ass.maxScore > 0
        ) {
          const pct = Math.round((sub.score / ass.maxScore) * 100);
          scoreSamples.push(pct);
          if (pct >= requiredAssScore) {
            passedAssignments += 1;
          }
        }
      }

      if (
        course.certificateRequirePassingQuizzes !== false &&
        passedAssignments < publishedAssignments.length
      ) {
        reasons.push(
          `Complete and pass all graded course assignments (${passedAssignments}/${publishedAssignments.length} passed).`
        );
      }
    }

    const assessmentAverage =
      scoreSamples.length > 0
        ? Math.round((scoreSamples.reduce((sum, n) => sum + n, 0) / scoreSamples.length) * 10) / 10
        : null;

    // Competency verification across course/module/lesson/quiz/assignment mappings
    const mappings = await prisma.competencyMapping.findMany({
      where: {
        OR: [
          { courseId },
          { module: { courseId } },
          { lesson: { module: { courseId } } },
          { quiz: { courseId } },
          { assignment: { courseId } },
        ],
      },
      include: {
        competency: { select: { id: true, code: true, name: true, isActive: true } },
      },
    });

    const uniqueComps = new Map<string, { id: string; code: string; name: string }>();
    for (const m of mappings) {
      if (m.competency?.isActive) {
        uniqueComps.set(m.competency.id, {
          id: m.competency.id,
          code: m.competency.code,
          name: m.competency.name,
        });
      }
    }

    const demonstratedCompetencies: Array<{ id: string; code: string; name: string }> = [];
    const missingCompetencies: Array<{ id: string; code: string; name: string }> = [];

    if (uniqueComps.size > 0) {
      const profiles = await prisma.studentCompetencyProfile.findMany({
        where: {
          studentId,
          competencyId: { in: Array.from(uniqueComps.keys()) },
        },
        select: { competencyId: true, status: true },
      });
      const statusMap = new Map(profiles.map((p) => [p.competencyId, p.status]));
      for (const comp of uniqueComps.values()) {
        if (statusMap.get(comp.id) === CompetencyStatus.DEMONSTRATED) {
          demonstratedCompetencies.push(comp);
        } else {
          missingCompetencies.push(comp);
        }
      }

      if (course.certificateRequireCompetency && missingCompetencies.length > 0) {
        reasons.push(
          `Demonstrate required employability competencies: ${missingCompetencies.map((c) => c.code).join(', ')}.`
        );
      }
    }

    const latestCert = await prisma.certificate.findFirst({
      where: {
        studentId,
        courseId,
        targetType: CertificateTargetType.COURSE,
      },
      orderBy: { issuedAt: 'desc' },
      select: { id: true, status: true, certificateNumber: true },
    });

    // Synchronize Enrollment.status to COMPLETED if curriculum is 100% done and assessments pass
    if (
      reasons.length === 0 &&
      enrollment &&
      enrollment.status !== EnrollmentStatus.COMPLETED &&
      totalPublishedLessons > 0 &&
      completedLessons >= totalPublishedLessons
    ) {
      await prisma.enrollment.update({
        where: { id: enrollment.id },
        data: {
          status: EnrollmentStatus.COMPLETED,
          completedAt: enrollment.completedAt || new Date(),
        },
      });
    }

    return {
      targetType: CertificateTargetType.COURSE,
      targetId: course.id,
      targetTitle: course.title,
      isEligible: reasons.length === 0,
      certificateEnabled: course.certificateEnabled !== false,
      reasons,
      completionPercentage,
      completedLessons,
      totalLessons: totalPublishedLessons,
      passedQuizzes,
      totalQuizzes: publishedQuizzes.length,
      passedAssignments,
      totalAssignments: publishedAssignments.length,
      assessmentAverage,
      requireCompetency: Boolean(course.certificateRequireCompetency),
      demonstratedCompetencies,
      missingCompetencies,
      existingCertificateId: latestCert?.id ?? null,
      existingCertificateStatus: latestCert?.status ?? null,
      existingCertificateNumber: latestCert?.certificateNumber ?? null,
    };
  },

  /**
   * Computes authentic server-side eligibility for a Programme certificate.
   */
  async evaluateProgrammeEligibility(
    studentId: string,
    programmeId: string
  ): Promise<CertificateEligibilityResult> {
    const programme = await prisma.programme.findUnique({
      where: { id: programmeId },
      include: {
        courses: {
          where: { publicationStatus: PublicationStatus.PUBLISHED },
          select: { id: true, title: true },
        },
      },
    });

    if (!programme) {
      throw ApiError.notFound(`Programme with ID ${programmeId} not found.`);
    }

    const reasons: string[] = [];
    if (programme.courses.length === 0) {
      reasons.push('Programme has no published courses to verify.');
    }

    const courseEvals = await Promise.all(
      programme.courses.map((c) => this.evaluateCourseEligibility(studentId, c.id))
    );

    const incompleteCourses = courseEvals.filter((e) => !e.isEligible);
    for (const ic of incompleteCourses) {
      reasons.push(
        `Course "${ic.targetTitle}" pending: ${ic.reasons[0] || 'Requirements not completed.'}`
      );
    }

    const totalLessons = courseEvals.reduce((sum, e) => sum + e.totalLessons, 0);
    const completedLessons = courseEvals.reduce((sum, e) => sum + e.completedLessons, 0);
    const completionPercentage =
      totalLessons > 0
        ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
        : 0;

    const totalQuizzes = courseEvals.reduce((sum, e) => sum + e.totalQuizzes, 0);
    const passedQuizzes = courseEvals.reduce((sum, e) => sum + e.passedQuizzes, 0);
    const totalAssignments = courseEvals.reduce((sum, e) => sum + e.totalAssignments, 0);
    const passedAssignments = courseEvals.reduce((sum, e) => sum + e.passedAssignments, 0);

    const avgSamples = courseEvals
      .map((e) => e.assessmentAverage)
      .filter((v): v is number => typeof v === 'number');
    const assessmentAverage =
      avgSamples.length > 0
        ? Math.round((avgSamples.reduce((s, n) => s + n, 0) / avgSamples.length) * 10) / 10
        : null;

    const compMap = new Map<string, { id: string; code: string; name: string }>();
    const missingMap = new Map<string, { id: string; code: string; name: string }>();
    for (const e of courseEvals) {
      e.demonstratedCompetencies.forEach((c) => compMap.set(c.id, c));
      e.missingCompetencies.forEach((c) => missingMap.set(c.id, c));
    }

    const latestCert = await prisma.certificate.findFirst({
      where: {
        studentId,
        programmeId,
        targetType: CertificateTargetType.PROGRAMME,
      },
      orderBy: { issuedAt: 'desc' },
      select: { id: true, status: true, certificateNumber: true },
    });

    return {
      targetType: CertificateTargetType.PROGRAMME,
      targetId: programme.id,
      targetTitle: programme.title,
      isEligible: reasons.length === 0 && programme.courses.length > 0,
      certificateEnabled: true,
      reasons,
      completionPercentage,
      completedLessons,
      totalLessons,
      passedQuizzes,
      totalQuizzes,
      passedAssignments,
      totalAssignments,
      assessmentAverage,
      requireCompetency: courseEvals.some((e) => e.requireCompetency),
      demonstratedCompetencies: Array.from(compMap.values()),
      missingCompetencies: Array.from(missingMap.values()),
      existingCertificateId: latestCert?.id ?? null,
      existingCertificateStatus: latestCert?.status ?? null,
      existingCertificateNumber: latestCert?.certificateNumber ?? null,
    };
  },

  /**
   * Issues a Course Certificate after verifying server eligibility, preventing duplicates & revocation bypasses.
   */
  async issueCourseCertificate(params: {
    studentId: string;
    courseId: string;
    actorId: string;
    isAdminOrTrainer: boolean;
  }) {
    const { studentId, courseId, actorId, isAdminOrTrainer } = params;

    const [student, course, issuerName] = await Promise.all([
      prisma.user.findUnique({
        where: { id: studentId },
        select: { id: true, name: true, accountStatus: true },
      }),
      prisma.course.findUnique({
        where: { id: courseId },
        select: {
          id: true,
          title: true,
          instructorId: true,
          instructor: { select: { name: true } },
          programmeId: true,
          programme: { select: { id: true, title: true } },
        },
      }),
      resolveDefaultIssuerName(),
    ]);

    if (!student) {
      throw ApiError.notFound(`Student with ID ${studentId} not found.`);
    }
    if (!course) {
      throw ApiError.notFound(`Course with ID ${courseId} not found.`);
    }

    const eligibility = await this.evaluateCourseEligibility(studentId, courseId);
    if (!eligibility.isEligible) {
      throw ApiError.forbidden(
        eligibility.reasons[0] || 'Learner has not satisfied all certificate requirements.',
        'CERTIFICATE_NOT_ELIGIBLE'
      );
    }

    const existingIssued = await prisma.certificate.findFirst({
      where: {
        studentId,
        courseId,
        targetType: CertificateTargetType.COURSE,
        status: CertificateStatus.ISSUED,
      },
    });
    if (existingIssued) {
      throw ApiError.conflict(
        'An active certificate has already been issued for this course.',
        'DUPLICATE_CERTIFICATE'
      );
    }

    if (!isAdminOrTrainer) {
      const existingRevoked = await prisma.certificate.findFirst({
        where: {
          studentId,
          courseId,
          targetType: CertificateTargetType.COURSE,
          status: CertificateStatus.REVOKED,
        },
      });
      if (existingRevoked) {
        throw ApiError.forbidden(
          'Your previous certificate for this course was revoked and requires administrator review.',
          'CERTIFICATE_REVOKED'
        );
      }
    }

    const competencyLabels = eligibility.demonstratedCompetencies.map((c) => `${c.code}: ${c.name}`);

    let created;
    try {
      created = await prisma.$transaction(async (tx) => {
        const cert = await tx.certificate.create({
          data: {
            certificateNumber: generateCertificateNumber(),
            verificationCode: generateVerificationCode(),
            targetType: CertificateTargetType.COURSE,
            status: CertificateStatus.ISSUED,
            studentId,
            courseId,
            programmeId: course.programmeId || null,
            recipientName: student.name,
            courseTitle: course.title,
            programmeTitle: course.programme?.title || null,
            issuerName,
            instructorName: course.instructor?.name || null,
            completionPercentage: eligibility.completionPercentage,
            assessmentAverage: eligibility.assessmentAverage,
            competencySummary:
              competencyLabels.length > 0 ? JSON.stringify(competencyLabels) : null,
            issuedById: actorId,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'CERTIFICATE_ISSUED',
            entityType: 'Certificate',
            entityId: cert.id,
            metadata: JSON.stringify({
              certificateNumber: cert.certificateNumber,
              targetType: 'COURSE',
              courseId,
              studentId,
            }),
          },
        });

        return cert;
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw ApiError.conflict(
          'An active certificate has already been issued for this course.',
          'DUPLICATE_CERTIFICATE'
        );
      }
      throw err;
    }

    await notificationService.createNotification({
      recipientId: studentId,
      senderId: actorId,
      courseId,
      type: NotificationType.COURSE,
      preferenceCategory: 'COURSE',
      title: `Certificate Issued: ${course.title}`,
      content: `Your verified certificate (${created.certificateNumber}) for "${course.title}" is now ready for download and public verification.`,
    });

    logger.info('Course certificate issued', {
      certificateId: created.id,
      certificateNumber: created.certificateNumber,
      studentId,
      courseId,
    });

    return created;
  },

  /**
   * Issues a Programme Certificate after verifying all programme courses pass eligibility rules.
   */
  async issueProgrammeCertificate(params: {
    studentId: string;
    programmeId: string;
    actorId: string;
    isAdminOrTrainer: boolean;
  }) {
    const { studentId, programmeId, actorId, isAdminOrTrainer } = params;

    const [student, programme, issuerName] = await Promise.all([
      prisma.user.findUnique({
        where: { id: studentId },
        select: { id: true, name: true },
      }),
      prisma.programme.findUnique({
        where: { id: programmeId },
        select: { id: true, title: true },
      }),
      resolveDefaultIssuerName(),
    ]);

    if (!student) {
      throw ApiError.notFound(`Student with ID ${studentId} not found.`);
    }
    if (!programme) {
      throw ApiError.notFound(`Programme with ID ${programmeId} not found.`);
    }

    const eligibility = await this.evaluateProgrammeEligibility(studentId, programmeId);
    if (!eligibility.isEligible) {
      throw ApiError.forbidden(
        eligibility.reasons[0] || 'Learner has not satisfied all programme certificate requirements.',
        'CERTIFICATE_NOT_ELIGIBLE'
      );
    }

    const existingIssued = await prisma.certificate.findFirst({
      where: {
        studentId,
        programmeId,
        targetType: CertificateTargetType.PROGRAMME,
        status: CertificateStatus.ISSUED,
      },
    });
    if (existingIssued) {
      throw ApiError.conflict(
        'An active certificate has already been issued for this programme.',
        'DUPLICATE_CERTIFICATE'
      );
    }

    if (!isAdminOrTrainer) {
      const existingRevoked = await prisma.certificate.findFirst({
        where: {
          studentId,
          programmeId,
          targetType: CertificateTargetType.PROGRAMME,
          status: CertificateStatus.REVOKED,
        },
      });
      if (existingRevoked) {
        throw ApiError.forbidden(
          'Your previous programme certificate was revoked and requires administrator review.',
          'CERTIFICATE_REVOKED'
        );
      }
    }

    const competencyLabels = eligibility.demonstratedCompetencies.map((c) => `${c.code}: ${c.name}`);

    let created;
    try {
      created = await prisma.$transaction(async (tx) => {
        const cert = await tx.certificate.create({
          data: {
            certificateNumber: generateCertificateNumber(),
            verificationCode: generateVerificationCode(),
            targetType: CertificateTargetType.PROGRAMME,
            status: CertificateStatus.ISSUED,
            studentId,
            programmeId,
            recipientName: student.name,
            courseTitle: programme.title,
            programmeTitle: programme.title,
            issuerName,
            completionPercentage: eligibility.completionPercentage,
            assessmentAverage: eligibility.assessmentAverage,
            competencySummary:
              competencyLabels.length > 0 ? JSON.stringify(competencyLabels) : null,
            issuedById: actorId,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'CERTIFICATE_ISSUED',
            entityType: 'Certificate',
            entityId: cert.id,
            metadata: JSON.stringify({
              certificateNumber: cert.certificateNumber,
              targetType: 'PROGRAMME',
              programmeId,
              studentId,
            }),
          },
        });

        return cert;
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw ApiError.conflict(
          'An active certificate has already been issued for this programme.',
          'DUPLICATE_CERTIFICATE'
        );
      }
      throw err;
    }

    await notificationService.createNotification({
      recipientId: studentId,
      senderId: actorId,
      type: NotificationType.COURSE,
      preferenceCategory: 'COURSE',
      title: `Programme Certificate Issued: ${programme.title}`,
      content: `Congratulations! Your programme credential (${created.certificateNumber}) for "${programme.title}" has been issued.`,
    });

    return created;
  },

  /**
   * Revokes a certificate with mandatory reason & audit trail.
   */
  async revokeCertificate(params: {
    certificateId: string;
    actor: { id: string; role: Role };
    reason: string;
  }) {
    const { certificateId, actor, reason } = params;

    const cert = await prisma.certificate.findUnique({
      where: { id: certificateId },
      include: {
        course: { select: { id: true, instructorId: true, programmeId: true } },
      },
    });

    if (!cert) {
      throw ApiError.notFound('Certificate not found.');
    }

    const isAllowed =
      actor.role === Role.ADMIN ||
      (actor.role === Role.INSTRUCTOR && cert.course && (await canManageCourse(cert.course, actor)));

    if (!isAllowed) {
      throw ApiError.forbidden(
        'You do not have permission to revoke this certificate.',
        'FORBIDDEN_RESOURCE'
      );
    }

    if (cert.status === CertificateStatus.REVOKED) {
      throw ApiError.conflict('This certificate has already been revoked.', 'ALREADY_REVOKED');
    }

    const revoked = await prisma.$transaction(async (tx) => {
      const updated = await tx.certificate.update({
        where: { id: certificateId },
        data: {
          status: CertificateStatus.REVOKED,
          revokedAt: new Date(),
          revokedById: actor.id,
          revocationReason: reason.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'CERTIFICATE_REVOKED',
          entityType: 'Certificate',
          entityId: certificateId,
          metadata: JSON.stringify({
            certificateNumber: cert.certificateNumber,
            studentId: cert.studentId,
            courseId: cert.courseId,
            programmeId: cert.programmeId,
            reason: reason.trim(),
          }),
        },
      });

      return updated;
    });

    await notificationService.createNotification({
      recipientId: cert.studentId,
      senderId: actor.id,
      courseId: cert.courseId,
      type: NotificationType.COURSE,
      preferenceCategory: 'COURSE',
      title: `Certificate Revoked: ${cert.courseTitle}`,
      content: `Certificate ${cert.certificateNumber} for "${cert.courseTitle}" was revoked. Reason: ${reason.trim()}`,
    });

    logger.warn('Certificate revoked', {
      certificateId,
      certificateNumber: cert.certificateNumber,
      revokedBy: actor.id,
    });

    return revoked;
  },

  /**
   * Public verification lookup without exposing learner PII.
   */
  async verifyPublicByCode(code: string) {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      throw ApiError.badRequest('Verification code or certificate number is required.');
    }

    const cert = await prisma.certificate.findFirst({
      where: {
        OR: [
          { certificateNumber: trimmed },
          { verificationCode: trimmed },
        ],
      },
      select: {
        certificateNumber: true,
        verificationCode: true,
        status: true,
        targetType: true,
        recipientName: true,
        courseTitle: true,
        programmeTitle: true,
        issuerName: true,
        instructorName: true,
        competencySummary: true,
        issuedAt: true,
        revokedAt: true,
        revocationReason: true,
      },
    });

    if (!cert) {
      throw ApiError.notFound('No certificate matches that certificate number or verification code.');
    }

    return sanitizeVerificationPublicPayload(cert);
  },
};
