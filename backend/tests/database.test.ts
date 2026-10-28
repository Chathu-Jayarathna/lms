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
  }, 30000);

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

    it('should enforce unique ordering within a course for modules', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-mod', 'Trainer', 'trainer_mod@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-mod', 'Course Mod', 'Desc', 'inst-mod'
      ]);

      await db.query('INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'm-ord1', 'c-mod', 'Mod 1', 1
      ]);

      // Duplicate ordering 1 in same course must throw
      await expect(
        db.query('INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
          'm-ord2', 'c-mod', 'Mod 2', 1
        ])
      ).rejects.toThrow();
    });

    it('should enforce unique ordering within a quiz for questions', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-q', 'Trainer', 'trainer_q@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-q', 'Course Q', 'Desc', 'inst-q'
      ]);
      await db.query('INSERT INTO "Quiz" (id, "courseId", title, "updatedAt") VALUES ($1, $2, $3, NOW());', [
        'q-1', 'c-q', 'Quiz 1'
      ]);

      await db.query('INSERT INTO "Question" (id, "quizId", "questionText", "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'qn-1', 'q-1', 'Question 1', '{}', 1
      ]);

      // Duplicate ordering 1 in same quiz must throw
      await expect(
        db.query('INSERT INTO "Question" (id, "quizId", "questionText", "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
          'qn-2', 'q-1', 'Question 2', '{}', 1
        ])
      ).rejects.toThrow();
    });

    it('should enforce unique attemptNumber per student and quiz', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-att', 'Trainer', 'trainer_att@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'stud-att', 'Student', 'student_att@tgl.local', hash, 'STUDENT'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-att', 'Course Att', 'Desc', 'inst-att'
      ]);
      await db.query('INSERT INTO "Quiz" (id, "courseId", title, "updatedAt") VALUES ($1, $2, $3, NOW());', [
        'quiz-att', 'c-att', 'Quiz Att'
      ]);

      await db.query('INSERT INTO "QuizAttempt" (id, "quizId", "studentId", "attemptNumber") VALUES ($1, $2, $3, $4);', [
        'att-1', 'quiz-att', 'stud-att', 1
      ]);

      // Duplicate attempt 1 for same student and quiz must throw
      await expect(
        db.query('INSERT INTO "QuizAttempt" (id, "quizId", "studentId", "attemptNumber") VALUES ($1, $2, $3, $4);', [
          'att-2', 'quiz-att', 'stud-att', 1
        ])
      ).rejects.toThrow();
    });

    it('should enforce unique question response per attempt', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-ans', 'Trainer', 'trainer_ans@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'stud-ans', 'Student', 'student_ans@tgl.local', hash, 'STUDENT'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'c-ans', 'Course Ans', 'Desc', 'inst-ans'
      ]);
      await db.query('INSERT INTO "Quiz" (id, "courseId", title, "updatedAt") VALUES ($1, $2, $3, NOW());', [
        'quiz-ans', 'c-ans', 'Quiz Ans'
      ]);
      await db.query('INSERT INTO "Question" (id, "quizId", "questionText", "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'qn-ans1', 'quiz-ans', 'Question 1', '{}', 1
      ]);
      await db.query('INSERT INTO "QuizAttempt" (id, "quizId", "studentId", "attemptNumber") VALUES ($1, $2, $3, $4);', [
        'att-ans', 'quiz-ans', 'stud-ans', 1
      ]);

      await db.query('INSERT INTO "QuizAnswer" (id, "attemptId", "questionId", "submittedAnswer") VALUES ($1, $2, $3, $4);', [
        'ans-1', 'att-ans', 'qn-ans1', 'opt_1'
      ]);

      // Duplicate answer for same attempt and question must throw
      await expect(
        db.query('INSERT INTO "QuizAnswer" (id, "attemptId", "questionId", "submittedAnswer") VALUES ($1, $2, $3, $4);', [
          'ans-2', 'att-ans', 'qn-ans1', 'opt_2'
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

    it('should preserve AuditLog record and set actorId to NULL when actor is deleted', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'actor-del', 'Actor Admin', 'actor_del@tgl.local', hash, 'ADMIN'
      ]);
      await db.query('INSERT INTO "AuditLog" (id, "actorId", action, "entityType", "entityId") VALUES ($1, $2, $3, $4, $5);', [
        'audit-1', 'actor-del', 'ROLE_CHANGE', 'User', 'u-target'
      ]);

      // Delete the actor user
      await db.query('DELETE FROM "User" WHERE id = $1;', ['actor-del']);

      // AuditLog record must still exist with actorId set to NULL (onDelete: SetNull)
      const auditRes = await db.query('SELECT * FROM "AuditLog" WHERE id = $1;', ['audit-1']);
      expect(auditRes.rows.length).toBe(1);
      expect((auditRes.rows[0] as any).actorId).toBeNull();
      expect((auditRes.rows[0] as any).action).toBe('ROLE_CHANGE');
    });

    it('should preserve Course and set programmeId to NULL when Programme is deleted', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-prog', 'Trainer Prog', 'trainer_prog@tgl.local', hash, 'INSTRUCTOR'
      ]);
      await db.query('INSERT INTO "Programme" (id, title, description, "programmeType", "updatedAt") VALUES ($1, $2, $3, $4, NOW());', [
        'prog-del', 'Programme To Delete', 'Desc', 'ESDP'
      ]);
      await db.query('INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'c-prog', 'Course Prog', 'Desc', 'prog-del', 'inst-prog'
      ]);

      // Delete programme
      await db.query('DELETE FROM "Programme" WHERE id = $1;', ['prog-del']);

      // Course must still exist with programmeId set to NULL
      const courseRes = await db.query('SELECT * FROM "Course" WHERE id = $1;', ['c-prog']);
      expect(courseRes.rows.length).toBe(1);
      expect((courseRes.rows[0] as any).programmeId).toBeNull();
    });
  });

  describe('Transactions & Atomic Rollbacks', () => {
    it('should rollback completely when a multi-statement transaction encounters an error', async () => {
      const hash = bcrypt.hashSync('Pass123!', 10);
      await db.query('INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());', [
        'inst-tx', 'Trainer Tx', 'trainer_tx@tgl.local', hash, 'INSTRUCTOR'
      ]);

      // Attempt transaction: step 1 is valid, step 2 violates non-null constraint on title
      try {
        await db.exec(`
          BEGIN;
          INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ('c-tx-valid', 'Tx Course', 'Desc', 'inst-tx', NOW());
          INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ('c-tx-invalid', NULL, 'Desc', 'inst-tx', NOW());
          COMMIT;
        `);
      } catch {
        await db.exec('ROLLBACK;');
      }

      // Step 1 course should NOT exist because the transaction rolled back
      const checkRes = await db.query('SELECT * FROM "Course" WHERE id = $1;', ['c-tx-valid']);
      expect(checkRes.rows.length).toBe(0);
    });
  });

  describe('Seed Script Safety & Idempotency', () => {
    it('should throw an error when seeding is attempted in production environment', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const { seedDatabase } = await import('../prisma/seed.js');
        await expect(seedDatabase(null as any)).rejects.toThrow('strictly forbidden in production');
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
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
