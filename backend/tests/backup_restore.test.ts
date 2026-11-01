import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_must_be_at_least_32_characters_long';

import { createBackup, restoreBackup, computeFileSha256 } from '../src/scripts/backupRestore.js';

// Mock prisma for deterministic backup & restore testing
vi.mock('../src/lib/prisma.js', () => {
  const store: Record<string, any[]> = {
    user: [
      {
        id: 'usr-1',
        name: 'Alice Student',
        email: 'alice@tgl.local',
        passwordHash: '$2a$10$hashedpw',
        role: 'STUDENT',
        accountStatus: 'ACTIVE',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    programme: [
      {
        id: 'prog-1',
        title: 'Executive Skills Development',
        description: 'Comprehensive leadership programme',
        programmeType: 'ESDP',
        status: 'ACTIVE',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    course: [
      {
        id: 'crs-1',
        title: 'Professional Communication',
        description: 'Workplace speaking and writing',
        programmeId: 'prog-1',
        instructorId: 'usr-1',
        publicationStatus: 'PUBLISHED',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    module: [
      {
        id: 'mod-1',
        courseId: 'crs-1',
        title: 'Module 1: Clear Writing',
        ordering: 1,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    lesson: [
      {
        id: 'les-1',
        moduleId: 'mod-1',
        title: 'Lesson 1.1: Active Voice',
        contentType: 'ARTICLE',
        contentRef: 'Use active voice for direct clarity.',
        ordering: 1,
        publicationStatus: 'PUBLISHED',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    lessonProgress: [],
    quiz: [],
    question: [],
    quizAttempt: [],
    quizAnswer: [],
    aiConversation: [],
    aIMessage: [],
    notification: [],
    auditLog: [],
  };

  return {
    prisma: {
      user: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve(store.user)),
        upsert: vi.fn().mockImplementation(({ create }) => {
          store.user = [create];
          return Promise.resolve(create);
        }),
      },
      programme: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve(store.programme)),
        upsert: vi.fn().mockImplementation(({ create }) => {
          store.programme = [create];
          return Promise.resolve(create);
        }),
      },
      course: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve(store.course)),
        upsert: vi.fn().mockImplementation(({ create }) => {
          store.course = [create];
          return Promise.resolve(create);
        }),
      },
      module: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve(store.module)),
        upsert: vi.fn().mockImplementation(({ create }) => {
          store.module = [create];
          return Promise.resolve(create);
        }),
      },
      lesson: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve(store.lesson)),
        upsert: vi.fn().mockImplementation(({ create }) => {
          store.lesson = [create];
          return Promise.resolve(create);
        }),
      },
      enrollment: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      quiz: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      question: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      quizAttempt: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      quizAnswer: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      lessonProgress: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      aiConversation: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      aIConversation: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      aIMessage: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      aiMessage: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      notification: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
      auditLog: {
        findMany: vi.fn().mockImplementation(() => Promise.resolve([])),
        upsert: vi.fn().mockResolvedValue({}),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Database & Storage Backup and Restoration Procedures', () => {
  let tempBaseDir: string;
  let tempUploadDir: string;
  let tempBackupOutDir: string;

  beforeEach(() => {
    tempBaseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tgl-backup-test-'));
    tempUploadDir = path.join(tempBaseDir, 'uploads');
    tempBackupOutDir = path.join(tempBaseDir, 'backups');

    fs.mkdirSync(tempUploadDir, { recursive: true });
    fs.mkdirSync(tempBackupOutDir, { recursive: true });

    // Create dummy uploaded file and metadata sidecar
    fs.writeFileSync(path.join(tempUploadDir, 'doc-123.pdf'), '%PDF-1.4 Mock PDF Content', 'utf8');
    fs.writeFileSync(
      path.join(tempUploadDir, 'doc-123.meta.json'),
      JSON.stringify({ fileId: 'doc-123', originalName: 'Curriculum.pdf', mimeType: 'application/pdf' }),
      'utf8'
    );
  });

  afterEach(() => {
    if (fs.existsSync(tempBaseDir)) {
      fs.rmSync(tempBaseDir, { recursive: true, force: true });
    }
  });

  it('should successfully create a backup with valid manifest and SHA-256 hashes', async () => {
    const { backupDir, manifest } = await createBackup({
      outputDir: tempBackupOutDir,
      uploadDir: tempUploadDir,
    });

    expect(fs.existsSync(backupDir)).toBe(true);
    expect(fs.existsSync(path.join(backupDir, 'manifest.json'))).toBe(true);
    expect(fs.existsSync(path.join(backupDir, 'User.json'))).toBe(true);
    expect(fs.existsSync(path.join(backupDir, 'Course.json'))).toBe(true);

    expect(manifest.version).toBe('1.0.0');
    expect(manifest.tableCounts.User).toBe(1);
    expect(manifest.tableCounts.Course).toBe(1);
    expect(manifest.checksums.User).toBeDefined();
    expect(manifest.checksums.User.length).toBe(64); // SHA-256 hex length
    expect(manifest.storageFiles.length).toBe(2); // doc-123.pdf and doc-123.meta.json
  });

  it('should restore tables and storage files when backup is authentic', async () => {
    const { backupDir } = await createBackup({
      outputDir: tempBackupOutDir,
      uploadDir: tempUploadDir,
    });

    // Create a new target upload dir for restoration
    const restoredUploadDir = path.join(tempBaseDir, 'restored-uploads');

    const result = await restoreBackup({
      backupDir,
      uploadDir: restoredUploadDir,
      verifyChecksums: true,
    });

    expect(result.success).toBe(true);
    expect(result.restoredTables.User).toBe(1);
    expect(result.restoredTables.Course).toBe(1);
    expect(result.restoredFilesCount).toBe(2);

    expect(fs.existsSync(path.join(restoredUploadDir, 'doc-123.pdf'))).toBe(true);
    expect(fs.existsSync(path.join(restoredUploadDir, 'doc-123.meta.json'))).toBe(true);
  });

  it('should reject restoration and abort if any snapshot file was corrupted or tampered with', async () => {
    const { backupDir } = await createBackup({
      outputDir: tempBackupOutDir,
      uploadDir: tempUploadDir,
    });

    // Tamper with User.json
    const userJsonPath = path.join(backupDir, 'User.json');
    fs.appendFileSync(userJsonPath, '/* MALICIOUS INJECTION */');

    await expect(
      restoreBackup({
        backupDir,
        uploadDir: path.join(tempBaseDir, 'restored-uploads'),
        verifyChecksums: true,
      })
    ).rejects.toThrow(/Integrity checksum verification failed for User/i);
  });

  it('should reject restoration if storage file checksum does not match manifest', async () => {
    const { backupDir } = await createBackup({
      outputDir: tempBackupOutDir,
      uploadDir: tempUploadDir,
    });

    // Tamper with storage binary
    const storageFilePath = path.join(backupDir, 'storage', 'doc-123.pdf');
    fs.appendFileSync(storageFilePath, 'CORRUPTED_BYTES');

    await expect(
      restoreBackup({
        backupDir,
        uploadDir: path.join(tempBaseDir, 'restored-uploads'),
        verifyChecksums: true,
      })
    ).rejects.toThrow(/Integrity checksum verification failed for storage file/i);
  });
});
