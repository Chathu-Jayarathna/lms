import { describe, it, expect, beforeEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

describe('PostgreSQL Database Schema & Constraints Test Suite', () => {
  let db: PGlite;
  const migrationPath = path.join(__dirname, '..', 'prisma', 'migrations', '20261009183000_init', 'migration.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  beforeEach(async () => {
    // Create a fresh isolated in-memory PostgreSQL instance for each test
    db = new PGlite();
    await db.exec(sql);
  });

  it('should create all 15 normalized tables with exact schema names', async () => {
    const res = await db.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;"
    );

    const tableNames = res.rows.map((r: any) => r.table_name);
    const expectedTables = [
      'AIConversation',
      'AIMessage',
      'AuditLog',
      'Course',
      'Enrollment',
      'Lesson',
      'LessonProgress',
      'Module',
      'Notification',
      'Programme',
      'Question',
      'Quiz',
      'QuizAnswer',
      'QuizAttempt',
      'User',
    ];

    expect(tableNames.sort()).toEqual(expectedTables.sort());
  });

  describe('Uniqueness Constraints', () => {
    it('should enforce unique email constraint on User table', async () => {
      const passwordHash = bcrypt.hashSync('Password123!', 10);

      // First insertion succeeds
      await db.query(
        'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
        ['u1', 'User One', 'unique@tgl.local', passwordHash, 'STUDENT', 'ACTIVE']
      );

      // Duplicate email must throw unique constraint violation
      await expect(
        db.query(
          'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
          ['u2', 'User Two', 'unique@tgl.local', passwordHash, 'STUDENT', 'ACTIVE']
        )
      ).rejects.toThrow();
    });

    it('should prevent duplicate enrollments for the same user and course', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-1', 'Trainer', 'trainer@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'stud-1', 'Student', 'student@tgl.local', hash, 'STUDENT'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-1', 'Course 1', 'Desc', 'inst-1'
      ]);

      // First enrollment succeeds
      await db.query('INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);', [
        'e-1', 'stud-1', 'c-1', 'ACTIVE'
      ]);

      // Duplicate enrollment must fail
      await expect(
        db.query('INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);', [
          'e-2', 'stud-1', 'c-1', 'ACTIVE'
        ])
      ).rejects.toThrow();
    });

    it('should enforce exactly one LessonProgress record per user and lesson', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-1', 'Trainer', 'trainer2@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'stud-1', 'Student', 'student2@tgl.local', hash, 'STUDENT'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-1', 'Course 1', 'Desc', 'inst-1'
      ]);
      await db.query('INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'm-1', 'c-1', 'Mod 1', 1
      ]);
      await db.query('INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());', [
        'l-1', 'm-1', 'Lesson 1', 'ARTICLE', 'Content', 1
      ]);

      // First progress succeeds
      await db.query('INSERT INTO "LessonProgress" (id, "userId", "lessonId", "isCompleted", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'lp-1', 'stud-1', 'l-1', true
      ]);

      // Duplicate lesson progress for same user and lesson must fail
      await expect(
        db.query('INSERT INTO "LessonProgress" (id, "userId", "lessonId", "isCompleted", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
          'lp-2', 'stud-1', 'l-1', false
        ])
      ).rejects.toThrow();
    });

    it('should enforce unique ordering within a module for lessons', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-1', 'Trainer', 'trainer3@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-1', 'Course 1', 'Desc', 'inst-1'
      ]);
      await db.query('INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'm-1', 'c-1', 'Mod 1', 1
      ]);

      // First lesson at ordering 1 succeeds
      await db.query('INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());', [
        'l-1', 'm-1', 'Lesson 1', 'ARTICLE', 'Content', 1
      ]);

      // Second lesson with duplicate ordering 1 in the same module must fail
      await expect(
        db.query('INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());', [
          'l-2', 'm-1', 'Lesson 2', 'VIDEO', 'Url', 1
        ])
      ).rejects.toThrow();
    });
  });

  describe('Foreign Key Relationships & Cascade Rules', () => {
    it('should reject course insertion with nonexistent instructorId', async () => {
      await expect(
        db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
          'c-orphan', 'Orphan Course', 'Desc', 'non-existent-user'
        ])
      ).rejects.toThrow();
    });

    it('should cascade delete module and lessons when course is deleted', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-cascade', 'Trainer', 'trainer_cascade@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-cascade', 'Course Cascade', 'Desc', 'inst-cascade'
      ]);
      await db.query('INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'm-cascade', 'c-cascade', 'Mod Cascade', 1
      ]);
      await db.query('INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());', [
        'l-cascade', 'm-cascade', 'Lesson Cascade', 'ARTICLE', 'Content', 1
      ]);

      // Delete course
      await db.query('DELETE FROM "Course" WHERE id = $1;', ['c-cascade']);

      // Modules and Lessons should have been cascaded
      const moduleCheck = await db.query('SELECT * FROM "Module" WHERE id = $1;', ['m-cascade']);
      expect(moduleCheck.rows.length).toBe(0);

      const lessonCheck = await db.query('SELECT * FROM "Lesson" WHERE id = $1;', ['l-cascade']);
      expect(lessonCheck.rows.length).toBe(0);
    });

    it('should restrict deletion of an instructor with assigned courses', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-restrict', 'Trainer Restrict', 'trainer_restrict@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-restrict', 'Course Restrict', 'Desc', 'inst-restrict'
      ]);

      // Deleting instructor must be blocked by RESTRICT constraint
      await expect(
        db.query('DELETE FROM "User" WHERE id = $1;', ['inst-restrict'])
      ).rejects.toThrow();
    });
  });

  describe('Security & Isolation', () => {
    it('should verify password hashing with bcrypt and reject plain text match', async () => {
      const plainPassword = 'DevDemoPassword123!';
      const hash = bcrypt.hashSync(plainPassword, 10);

      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'u-sec', 'Secure User', 'sec@tgl.local', hash, 'STUDENT'
      ]);

      const res = await db.query('SELECT "passwordHash" FROM "User" WHERE id = $1;', ['u-sec']);
      const storedHash = (res.rows[0] as any).passwordHash;

      // Must be a bcrypt hash (starts with $2)
      expect(storedHash.startsWith('$2')).toBe(true);
      expect(storedHash).not.toEqual(plainPassword);
      expect(bcrypt.compareSync(plainPassword, storedHash)).toBe(true);
      expect(bcrypt.compareSync('WrongPassword', storedHash)).toBe(false);
    });
  });
});
