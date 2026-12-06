import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';

export interface BackupManifest {
  timestamp: string;
  version: string;
  schema: string;
  tableCounts: Record<string, number>;
  checksums: Record<string, string>;
  storageFiles: Array<{ filename: string; size: number; checksum: string }>;
  manifestChecksum?: string;
}

export function computeFileSha256(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

export function computeDataSha256(data: unknown): string {
  const jsonStr = JSON.stringify(data);
  return crypto.createHash('sha256').update(jsonStr, 'utf8').digest('hex');
}

/**
 * Creates a verified database and file storage backup snapshot.
 */
export async function createBackup(options?: {
  outputDir?: string;
  uploadDir?: string;
}): Promise<{ backupDir: string; manifest: BackupManifest }> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseBackupDir = options?.outputDir || path.resolve(process.cwd(), 'backups');
  const backupDir = path.join(baseBackupDir, `backup-${timestamp}`);
  const storageBackupDir = path.join(backupDir, 'storage');

  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(storageBackupDir, { recursive: true });

  const tableCounts: Record<string, number> = {};
  const checksums: Record<string, string> = {};

  // 1. Export tables in strict dependency order
  const tables = [
    { name: 'User', fetch: () => prisma.user.findMany() },
    { name: 'Programme', fetch: () => prisma.programme.findMany() },
    { name: 'Course', fetch: () => prisma.course.findMany() },
    { name: 'Module', fetch: () => prisma.module.findMany() },
    { name: 'Lesson', fetch: () => prisma.lesson.findMany() },
    { name: 'Enrollment', fetch: () => prisma.enrollment.findMany() },
    { name: 'LessonProgress', fetch: () => prisma.lessonProgress.findMany() },
    { name: 'Quiz', fetch: () => prisma.quiz.findMany() },
    { name: 'Question', fetch: () => prisma.question.findMany() },
    { name: 'QuizAttempt', fetch: () => prisma.quizAttempt.findMany() },
    { name: 'QuizAnswer', fetch: () => prisma.quizAnswer.findMany() },
    { name: 'AIConversation', fetch: () => ((prisma as any).aIConversation || (prisma as any).aiConversation).findMany() },
    { name: 'AIMessage', fetch: () => ((prisma as any).aIMessage || (prisma as any).aiMessage).findMany() },
    { name: 'Notification', fetch: () => prisma.notification.findMany() },
    { name: 'AuditLog', fetch: () => prisma.auditLog.findMany() },
    ...(typeof (prisma as any).storedFile?.findMany === 'function'
      ? [{ name: 'StoredFile', fetch: () => (prisma as any).storedFile.findMany() }]
      : []),
  ];

  for (const table of tables) {
    const records = await table.fetch();
    const filePath = path.join(backupDir, `${table.name}.json`);
    fs.writeFileSync(filePath, JSON.stringify(records, null, 2), 'utf8');

    tableCounts[table.name] = records.length;
    checksums[table.name] = computeFileSha256(filePath);
  }

  // 2. Backup file storage assets (binaries and .meta.json sidecars)
  const sourceUploadDir = options?.uploadDir || env.UPLOAD_DIR || path.resolve(process.cwd(), 'uploads');
  const storageFiles: Array<{ filename: string; size: number; checksum: string }> = [];

  if (fs.existsSync(sourceUploadDir)) {
    const files = fs.readdirSync(sourceUploadDir);
    for (const file of files) {
      const srcFile = path.join(sourceUploadDir, file);
      if (fs.statSync(srcFile).isFile()) {
        const destFile = path.join(storageBackupDir, file);
        fs.copyFileSync(srcFile, destFile);

        const checksum = computeFileSha256(destFile);
        const size = fs.statSync(destFile).size;
        storageFiles.push({ filename: file, size, checksum });
      }
    }
  }

  // 3. Formulate manifest with SHA-256 integrity hash
  const manifest: BackupManifest = {
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    schema: 'PostgreSQL Normalized 15 Tables',
    tableCounts,
    checksums,
    storageFiles,
  };

  const manifestStr = JSON.stringify(manifest, null, 2);
  const manifestChecksum = crypto.createHash('sha256').update(manifestStr, 'utf8').digest('hex');
  manifest.manifestChecksum = manifestChecksum;

  fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  return { backupDir, manifest };
}

/**
 * Restores a database and storage snapshot with SHA-256 integrity verification.
 */
export async function restoreBackup(options: {
  backupDir: string;
  uploadDir?: string;
  verifyChecksums?: boolean;
}): Promise<{
  success: boolean;
  restoredTables: Record<string, number>;
  restoredFilesCount: number;
}> {
  const manifestPath = path.join(options.backupDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Backup manifest not found at ${manifestPath}`);
  }

  const manifest: BackupManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  // 1. Verify SHA-256 checksums before touching database or filesystem
  if (options.verifyChecksums !== false) {
    for (const [tableName, expectedChecksum] of Object.entries(manifest.checksums)) {
      if (!expectedChecksum) continue;
      const tableFile = path.join(options.backupDir, `${tableName}.json`);
      if (!fs.existsSync(tableFile)) {
        throw new Error(`Missing table snapshot file for ${tableName}`);
      }
      const actualChecksum = computeFileSha256(tableFile);
      if (actualChecksum !== expectedChecksum) {
        throw new Error(
          `Integrity checksum verification failed for ${tableName}. Expected: ${expectedChecksum}, Found: ${actualChecksum}`
        );
      }
    }

    // Verify storage file checksums
    const storageBackupDir = path.join(options.backupDir, 'storage');
    for (const fileInfo of manifest.storageFiles) {
      const filePath = path.join(storageBackupDir, fileInfo.filename);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing storage file in backup: ${fileInfo.filename}`);
      }
      const actualChecksum = computeFileSha256(filePath);
      if (actualChecksum !== fileInfo.checksum) {
        throw new Error(
          `Integrity checksum verification failed for storage file ${fileInfo.filename}. Backup may be corrupted.`
        );
      }
    }
  }

  const restoredTables: Record<string, number> = {};

  // 2. Helper to load snapshot records
  const loadRecords = (tableName: string): any[] => {
    const tableFile = path.join(options.backupDir, `${tableName}.json`);
    if (!fs.existsSync(tableFile)) return [];
    return JSON.parse(fs.readFileSync(tableFile, 'utf8'));
  };

  // 3. Restore in dependency order using upsert / idempotent insert
  // Users
  const users = loadRecords('User');
  for (const u of users) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: { ...u, createdAt: new Date(u.createdAt), updatedAt: new Date(u.updatedAt) },
      create: { ...u, createdAt: new Date(u.createdAt), updatedAt: new Date(u.updatedAt) },
    });
  }
  restoredTables.User = users.length;

  // Programmes
  const programmes = loadRecords('Programme');
  for (const p of programmes) {
    await prisma.programme.upsert({
      where: { id: p.id },
      update: { ...p, createdAt: new Date(p.createdAt), updatedAt: new Date(p.updatedAt) },
      create: { ...p, createdAt: new Date(p.createdAt), updatedAt: new Date(p.updatedAt) },
    });
  }
  restoredTables.Programme = programmes.length;

  // Courses
  const courses = loadRecords('Course');
  for (const c of courses) {
    await prisma.course.upsert({
      where: { id: c.id },
      update: { ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) },
      create: { ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) },
    });
  }
  restoredTables.Course = courses.length;

  // Modules
  const modules = loadRecords('Module');
  for (const m of modules) {
    await prisma.module.upsert({
      where: { id: m.id },
      update: { ...m, createdAt: new Date(m.createdAt), updatedAt: new Date(m.updatedAt) },
      create: { ...m, createdAt: new Date(m.createdAt), updatedAt: new Date(m.updatedAt) },
    });
  }
  restoredTables.Module = modules.length;

  // Lessons
  const lessons = loadRecords('Lesson');
  for (const l of lessons) {
    await prisma.lesson.upsert({
      where: { id: l.id },
      update: { ...l, createdAt: new Date(l.createdAt), updatedAt: new Date(l.updatedAt) },
      create: { ...l, createdAt: new Date(l.createdAt), updatedAt: new Date(l.updatedAt) },
    });
  }
  restoredTables.Lesson = lessons.length;

  // Enrollments
  const enrollments = loadRecords('Enrollment');
  for (const e of enrollments) {
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: e.userId, courseId: e.courseId } },
      update: {
        ...e,
        enrolledAt: new Date(e.enrolledAt),
        completedAt: e.completedAt ? new Date(e.completedAt) : null,
      },
      create: {
        ...e,
        enrolledAt: new Date(e.enrolledAt),
        completedAt: e.completedAt ? new Date(e.completedAt) : null,
      },
    });
  }
  restoredTables.Enrollment = enrollments.length;

  // Quizzes
  const quizzes = loadRecords('Quiz');
  for (const q of quizzes) {
    await prisma.quiz.upsert({
      where: { id: q.id },
      update: { ...q, createdAt: new Date(q.createdAt), updatedAt: new Date(q.updatedAt) },
      create: { ...q, createdAt: new Date(q.createdAt), updatedAt: new Date(q.updatedAt) },
    });
  }
  restoredTables.Quiz = quizzes.length;

  // Questions
  const questions = loadRecords('Question');
  for (const qn of questions) {
    await prisma.question.upsert({
      where: { id: qn.id },
      update: { ...qn, createdAt: new Date(qn.createdAt), updatedAt: new Date(qn.updatedAt) },
      create: { ...qn, createdAt: new Date(qn.createdAt), updatedAt: new Date(qn.updatedAt) },
    });
  }
  restoredTables.Question = questions.length;

  // QuizAttempts
  const attempts = loadRecords('QuizAttempt');
  for (const a of attempts) {
    await prisma.quizAttempt.upsert({
      where: {
        quizId_studentId_attemptNumber: {
          quizId: a.quizId,
          studentId: a.studentId,
          attemptNumber: a.attemptNumber,
        },
      },
      update: {
        ...a,
        startedAt: new Date(a.startedAt),
        submittedAt: a.submittedAt ? new Date(a.submittedAt) : null,
      },
      create: {
        ...a,
        startedAt: new Date(a.startedAt),
        submittedAt: a.submittedAt ? new Date(a.submittedAt) : null,
      },
    });
  }
  restoredTables.QuizAttempt = attempts.length;

  // LessonProgress
  const lessonProgress = loadRecords('LessonProgress');
  for (const lp of lessonProgress) {
    await prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId: lp.userId, lessonId: lp.lessonId } },
      update: { ...lp, completedAt: lp.completedAt ? new Date(lp.completedAt) : null },
      create: { ...lp, completedAt: lp.completedAt ? new Date(lp.completedAt) : null },
    });
  }
  restoredTables.LessonProgress = lessonProgress.length;

  // QuizAnswers
  const quizAnswers = loadRecords('QuizAnswer');
  for (const qa of quizAnswers) {
    await prisma.quizAnswer.upsert({
      where: { attemptId_questionId: { attemptId: qa.attemptId, questionId: qa.questionId } },
      update: { ...qa },
      create: { ...qa },
    });
  }
  restoredTables.QuizAnswer = quizAnswers.length;

  // AIConversations & AIMessages
  const convModel = (prisma as any).aIConversation || (prisma as any).aiConversation;
  const aiConvs = loadRecords('AIConversation');
  for (const c of aiConvs) {
    await convModel.upsert({
      where: { id: c.id },
      update: { ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) },
      create: { ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) },
    });
  }
  restoredTables.AIConversation = aiConvs.length;

  const msgModel = (prisma as any).aIMessage || (prisma as any).aiMessage;
  const aiMsgs = loadRecords('AIMessage');
  for (const m of aiMsgs) {
    await msgModel.upsert({
      where: { id: m.id },
      update: { ...m, createdAt: new Date(m.createdAt) },
      create: { ...m, createdAt: new Date(m.createdAt) },
    });
  }
  restoredTables.AIMessage = aiMsgs.length;

  // Notifications
  const notifications = loadRecords('Notification');
  for (const n of notifications) {
    await prisma.notification.upsert({
      where: { id: n.id },
      update: { ...n, createdAt: new Date(n.createdAt) },
      create: { ...n, createdAt: new Date(n.createdAt) },
    });
  }
  restoredTables.Notification = notifications.length;

  // AuditLogs
  const auditLogs = loadRecords('AuditLog');
  for (const al of auditLogs) {
    await prisma.auditLog.upsert({
      where: { id: al.id },
      update: { ...al, createdAt: new Date(al.createdAt) },
      create: { ...al, createdAt: new Date(al.createdAt) },
    });
  }
  restoredTables.AuditLog = auditLogs.length;

  // StoredFile Metadata Records (when present in backup)
  if (typeof (prisma as any).storedFile?.upsert === 'function' && manifest.tableCounts.StoredFile !== undefined) {
    const storedFiles = loadRecords('StoredFile');
    for (const sf of storedFiles) {
      await (prisma as any).storedFile.upsert({
        where: { id: sf.id },
        update: {
          ...sf,
          ...(sf.expiresAt ? { expiresAt: new Date(sf.expiresAt) } : {}),
          ...(sf.deletedAt ? { deletedAt: new Date(sf.deletedAt) } : {}),
          createdAt: new Date(sf.createdAt),
          updatedAt: new Date(sf.updatedAt),
        },
        create: {
          ...sf,
          ...(sf.expiresAt ? { expiresAt: new Date(sf.expiresAt) } : {}),
          ...(sf.deletedAt ? { deletedAt: new Date(sf.deletedAt) } : {}),
          createdAt: new Date(sf.createdAt),
          updatedAt: new Date(sf.updatedAt),
        },
      });
    }
    restoredTables.StoredFile = storedFiles.length;
  }

  // 4. Restore file storage assets
  const targetUploadDir = options.uploadDir || env.UPLOAD_DIR || path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(targetUploadDir, { recursive: true });

  const storageBackupDir = path.join(options.backupDir, 'storage');
  let restoredFilesCount = 0;

  if (fs.existsSync(storageBackupDir)) {
    for (const fileInfo of manifest.storageFiles) {
      const srcFile = path.join(storageBackupDir, fileInfo.filename);
      const destFile = path.join(targetUploadDir, fileInfo.filename);
      fs.copyFileSync(srcFile, destFile);
      restoredFilesCount++;
    }
  }

  return {
    success: true,
    restoredTables,
    restoredFilesCount,
  };
}

// CLI entrypoint execution
const isCli = process.argv[1] && (
  process.argv[1].endsWith('backupRestore.ts') ||
  process.argv[1].endsWith('backupRestore.js') ||
  process.argv[1].includes('backupRestore')
);

if (isCli) {
  const action = process.argv[2] || 'backup';
  const targetPath = process.argv[3];

  const runCli = async () => {
    if (env.NODE_ENV !== 'production') {
      const { ensureDatabaseServerRunning } = await import('../devDb.js');
      await ensureDatabaseServerRunning();
    }

    if (action === 'backup') {
      const res = await createBackup({ outputDir: targetPath });
      console.log(`[Backup] Snapshot created successfully at: ${res.backupDir}`);
      console.log(`[Backup] Tables exported:`, res.manifest.tableCounts);
      console.log(`[Backup] Storage files backed up: ${res.manifest.storageFiles.length}`);
      console.log(`[Backup] Manifest checksum: ${res.manifest.manifestChecksum}`);
    } else if (action === 'restore') {
      if (!targetPath) {
        throw new Error('[Restore] Please provide the path to the backup folder.');
      }
      const res = await restoreBackup({ backupDir: targetPath });
      console.log('[Restore] Restore completed successfully:', res);
    } else {
      throw new Error(`Unknown action "${action}". Expected "backup" or "restore".`);
    }
  };

  runCli()
    .then(async () => {
      await prisma.$disconnect().catch(() => {});
      process.exit(0);
    })
    .catch(async (err) => {
      console.error(`[${action}] Failed:`, err);
      await prisma.$disconnect().catch(() => {});
      process.exit(1);
    });
}
