# Database Architecture & Design Specification

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client Organization**: Thakral Global Learning (TGL)  
**Database Engine**: PostgreSQL  
**ORM & Migration Tool**: Prisma  
**Document Status**: Approved  

---

## 1. Architectural Principles & Normalization

The TGL LMS relational schema is designed in Third Normal Form (3NF) to guarantee transactional consistency, referential integrity, and complete isolation of learner records.

### Key Tenets
1. **Consistent Identifier Strategy**: Every entity uses universally unique identifiers (UUIDv4 strings) to eliminate integer enumeration vulnerabilities and support distributed scaling.
2. **Strict Foreign Key Deletion Semantics**:
   * User account deletions cascade to personal learning artifacts (`Enrollment`, `LessonProgress`, `QuizAttempt`, `QuizAnswer`, `AIConversation`, `Notification`).
   * Instructor accounts cannot be deleted if assigned to existing courses (`onDelete: Restrict`) to preserve institutional course catalogs.
   * `AuditLog` records maintain referential integrity with `onDelete: Restrict` or `SetNull` to ensure audit trails cannot be silently erased.
3. **Multi-Tenant / Learner Isolation**:
   * Every progress record, assessment submission, and conversation turn is strictly partitioned by `userId` and verified against token identity.
   * Compound unique constraints (`[userId, courseId]`, `[userId, lessonId]`, `[quizId, studentId, attemptNumber]`) enforce data consistency at the database engine level.
4. **Credential Security**:
   * Passwords are stored exclusively as salted cryptographic hashes (`passwordHash`) and are permanently omitted from default serialization and API responses.
5. **Auditability**:
   * Critical administrative and pedagogical actions emit immutable records into `AuditLog`.

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o{ Course : "instructs"
    User ||--o{ Enrollment : "enrolls"
    User ||--o{ LessonProgress : "tracks"
    User ||--o{ QuizAttempt : "attempts"
    User ||--o{ AIConversation : "participates"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "initiates"

    Programme ||--o{ Course : "contains"

    Course ||--|{ Module : "structures"
    Course ||--o{ Enrollment : "has_students"
    Course ||--o{ Quiz : "evaluates_via"
    Course ||--o{ AIConversation : "provides_context_for"

    Module ||--|{ Lesson : "contains"

    Lesson ||--o{ LessonProgress : "recorded_for"

    Quiz ||--|{ Question : "contains"
    Quiz ||--o{ QuizAttempt : "evaluated_by"

    Question ||--o{ QuizAnswer : "answered_in"

    QuizAttempt ||--|{ QuizAnswer : "submits"

    AIConversation ||--|{ AIMessage : "consists_of"
```

---

## 3. Database Enums

```prisma
enum Role {
  STUDENT
  INSTRUCTOR
  ADMIN
}

enum AccountStatus {
  ACTIVE
  SUSPENDED
  INACTIVE
}

enum ProgrammeType {
  ESDP
  CORPORATE
  GOVERNMENT
  PROFESSIONAL
}

enum ProgrammeStatus {
  DRAFT
  ACTIVE
  ARCHIVED
}

enum PublicationStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum EnrollmentStatus {
  ACTIVE
  COMPLETED
  DROPPED
}

enum ContentType {
  VIDEO
  DOCUMENT
  ARTICLE
  LINK
}

enum QuestionType {
  MULTIPLE_CHOICE
  SINGLE_CHOICE
  SHORT_ANSWER
  TRUE_FALSE
}

enum AttemptStatus {
  IN_PROGRESS
  SUBMITTED
  EVALUATED
  TIMED_OUT
}

enum AIRole {
  USER
  ASSISTANT
  SYSTEM
}

enum NotificationType {
  SYSTEM
  COURSE
  QUIZ
  ANNOUNCEMENT
}
```

---

## 4. Normalized Data Models Specification

### 4.1 User
Identity, credentials, role, and lifecycle status.
* `id`: `String` (UUIDv4, Primary Key)
* `name`: `String` (Full legal or display name)
* `email`: `String` (Unique, indexed, sanitized lowercase)
* `passwordHash`: `String` (Bcrypt salted hash; excluded from queries)
* `role`: `Role` (Default `STUDENT`, indexed)
* `accountStatus`: `AccountStatus` (Default `ACTIVE`)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Relations**: `authoredCourses` (Course[]), `enrollments` (Enrollment[]), `lessonProgress` (LessonProgress[]), `quizAttempts` (QuizAttempt[]), `aiConversations` (AIConversation[]), `notifications` (Notification[]), `auditLogs` (AuditLog[]).

### 4.2 Programme
Top-level educational curricula (ESDP, Corporate, Gov-funded, Professional).
* `id`: `String` (UUIDv4, Primary Key)
* `title`: `String` (Programme title)
* `description`: `String` (Overview and target competencies)
* `programmeType`: `ProgrammeType` (Training stream)
* `status`: `ProgrammeStatus` (Default `ACTIVE`, indexed)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Relations**: `courses` (Course[]).

### 4.3 Course
Individual instructional course within a programme or standalone.
* `id`: `String` (UUIDv4, Primary Key)
* `title`: `String` (Course name)
* `description`: `String` (Syllabus and learning outcomes)
* `programmeId`: `String?` (Foreign Key -> `Programme.id`, `onDelete: SetNull`)
* `instructorId`: `String` (Foreign Key -> `User.id`, `onDelete: Restrict`)
* `publicationStatus`: `PublicationStatus` (Default `DRAFT`, indexed)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Relations**: `programme` (Programme?), `instructor` (User), `modules` (Module[]), `enrollments` (Enrollment[]), `quizzes` (Quiz[]), `aiConversations` (AIConversation[]).

### 4.4 Enrollment
Enrollment binding between a student and a course.
* `id`: `String` (UUIDv4, Primary Key)
* `userId`: `String` (Foreign Key -> `User.id`, `onDelete: Cascade`)
* `courseId`: `String` (Foreign Key -> `Course.id`, `onDelete: Cascade`)
* `status`: `EnrollmentStatus` (Default `ACTIVE`, indexed)
* `enrolledAt`: `DateTime` (Default `now()`)
* `completedAt`: `DateTime?`
* **Constraints**: Compound unique `@@unique([userId, courseId])`.

### 4.5 Module
Hierarchical structural container inside a course.
* `id`: `String` (UUIDv4, Primary Key)
* `courseId`: `String` (Foreign Key -> `Course.id`, `onDelete: Cascade`)
* `title`: `String`
* `description`: `String?`
* `ordering`: `Int` (Sequential order 1, 2, 3...)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Constraints**: Compound unique `@@unique([courseId, ordering])`.
* **Relations**: `course` (Course), `lessons` (Lesson[]).

### 4.6 Lesson
Unit of educational content within a module.
* `id`: `String` (UUIDv4, Primary Key)
* `moduleId`: `String` (Foreign Key -> `Module.id`, `onDelete: Cascade`)
* `title`: `String`
* `contentType`: `ContentType` (`VIDEO`, `DOCUMENT`, `ARTICLE`, `LINK`)
* `contentRef`: `String` (Media URL, article markdown, or cloud storage reference)
* `ordering`: `Int` (Sequential order 1, 2, 3...)
* `publicationStatus`: `PublicationStatus` (Default `PUBLISHED`)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Constraints**: Compound unique `@@unique([moduleId, ordering])`.
* **Relations**: `module` (Module), `progressRecords` (LessonProgress[]).

### 4.7 LessonProgress
Tracks student mastery and completion per lesson.
* `id`: `String` (UUIDv4, Primary Key)
* `userId`: `String` (Foreign Key -> `User.id`, `onDelete: Cascade`)
* `lessonId`: `String` (Foreign Key -> `Lesson.id`, `onDelete: Cascade`)
* `isCompleted`: `Boolean` (Default `false`)
* `completedAt`: `DateTime?`
* `updatedAt`: `DateTime` (Auto-updated)
* **Constraints**: Compound unique `@@unique([userId, lessonId])`. Exactly one record per student per lesson.

### 4.8 Quiz
Assessment linked to a course.
* `id`: `String` (UUIDv4, Primary Key)
* `courseId`: `String` (Foreign Key -> `Course.id`, `onDelete: Cascade`)
* `title`: `String`
* `instructions`: `String?`
* `timeLimitMinutes`: `Int` (Default `30`)
* `maxAttempts`: `Int` (Default `3`)
* `publicationStatus`: `PublicationStatus` (Default `DRAFT`)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Relations**: `course` (Course), `questions` (Question[]), `attempts` (QuizAttempt[]).

### 4.9 Question
Assessment question with structured answer configuration.
* `id`: `String` (UUIDv4, Primary Key)
* `quizId`: `String` (Foreign Key -> `Quiz.id`, `onDelete: Cascade`)
* `questionType`: `QuestionType` (`MULTIPLE_CHOICE`, `SINGLE_CHOICE`, `SHORT_ANSWER`, `TRUE_FALSE`)
* `questionText`: `String`
* `marks`: `Int` (Default `10`)
* `ordering`: `Int`
* `answerConfig`: `String` / `Json` (Stores options array, correct choice, and remedial explanation)
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Constraints**: Compound unique `@@unique([quizId, ordering])`.

### 4.10 QuizAttempt
Record of a student attempting a quiz.
* `id`: `String` (UUIDv4, Primary Key)
* `quizId`: `String` (Foreign Key -> `Quiz.id`, `onDelete: Cascade`)
* `studentId`: `String` (Foreign Key -> `User.id`, `onDelete: Cascade`)
* `attemptNumber`: `Int` (1, 2, 3...)
* `status`: `AttemptStatus` (Default `IN_PROGRESS`)
* `score`: `Float` (Default `0.0`)
* `maxScore`: `Float` (Default `0.0`)
* `percentage`: `Float` (Default `0.0`)
* `startedAt`: `DateTime` (Default `now()`)
* `submittedAt`: `DateTime?`
* **Constraints**: Compound unique `@@unique([quizId, studentId, attemptNumber])`.
* **Relations**: `quiz` (Quiz), `student` (User), `answers` (QuizAnswer[]).

### 4.11 QuizAnswer
Submitted response to an individual question in an attempt.
* `id`: `String` (UUIDv4, Primary Key)
* `attemptId`: `String` (Foreign Key -> `QuizAttempt.id`, `onDelete: Cascade`)
* `questionId`: `String` (Foreign Key -> `Question.id`, `onDelete: Cascade`)
* `submittedAnswer`: `String` / `Json`
* `awardedMarks`: `Float` (Default `0.0`)
* `feedback`: `String?`
* `createdAt`: `DateTime` (Default `now()`)
* **Constraints**: Compound unique `@@unique([attemptId, questionId])`.

### 4.12 AIConversation
Thread container for course-aware AI interactions.
* `id`: `String` (UUIDv4, Primary Key)
* `userId`: `String` (Foreign Key -> `User.id`, `onDelete: Cascade`)
* `courseId`: `String?` (Foreign Key -> `Course.id`, `onDelete: SetNull`)
* `title`: `String` (Default "Academic Consultation")
* `createdAt`: `DateTime` (Default `now()`)
* `updatedAt`: `DateTime` (Auto-updated)
* **Relations**: `user` (User), `course` (Course?), `messages` (AIMessage[]).

### 4.13 AIMessage
Individual prompt or assistant response turn.
* `id`: `String` (UUIDv4, Primary Key)
* `conversationId`: `String` (Foreign Key -> `AIConversation.id`, `onDelete: Cascade`)
* `role`: `AIRole` (`USER`, `ASSISTANT`, `SYSTEM`)
* `content`: `String`
* `createdAt`: `DateTime` (Default `now()`)

### 4.14 Notification
In-app communication directed to users.
* `id`: `String` (UUIDv4, Primary Key)
* `recipientId`: `String` (Foreign Key -> `User.id`, `onDelete: Cascade`)
* `type`: `NotificationType` (Default `SYSTEM`)
* `title`: `String`
* `content`: `String`
* `isRead`: `Boolean` (Default `false`)
* `createdAt`: `DateTime` (Default `now()`)

### 4.15 AuditLog
Immutable security and governance audit trail.
* `id`: `String` (UUIDv4, Primary Key)
* `actorId`: `String?` (Foreign Key -> `User.id`, `onDelete: SetNull`)
* `action`: `String` (e.g. `USER_ROLE_UPDATED`, `COURSE_PUBLISHED`, `QUIZ_EVALUATED`)
* `entityType`: `String` (e.g. `User`, `Course`, `QuizAttempt`)
* `entityId`: `String`
* `metadata`: `String?` / `Json?` (Safe metadata, never passwords or tokens)
* `createdAt`: `DateTime` (Default `now()`)

---

## 5. Security & Isolation Strategy

1. **Learner Account Isolation**:
   * No query for `QuizAttempt`, `LessonProgress`, or `AIConversation` may be executed without binding to the authenticated `req.user.id`.
   * Instructors querying submissions must be verified against course ownership (`course.instructorId === req.user.id`) or hold the `ADMIN` role.
2. **Credential Sanitization**:
   * Password hashes are filtered out of all default Prisma select models.
3. **Safe Seed Configuration**:
   * The database seed script provides clearly marked development-only dummy data (`@test.tgl.edu` or fictional domains).
   * Seed passwords are cryptographically pre-hashed with `bcryptjs`.
   * Seeding is strictly forbidden in production environments via runtime checks.

---

## 6. Backup, Recovery & Disaster Recovery Procedures

### 6.1 Logical Backups (`pg_dump`)
* **Frequency:** Automated daily full backups during low-traffic windows (02:00 UTC).
* **Format:** Compressed custom binary archive (`-F c`) with blob support and metadata.
* **Execution Script:** `database/backup.sh`
  ```bash
  # Execute backup to local or mounted storage
  ./database/backup.sh /var/backups/tgl_lms
  ```
* **Integrity Verification:** Every backup archive generates a companion `.sha256` checksum file to guarantee data integrity prior to archival or transfer to offsite object storage (AWS S3 / Cloud Storage).

### 6.2 Restoration Procedure (`pg_restore`)
* **Tool:** `pg_restore` with `--clean --if-exists` to drop existing objects before reconstruction.
* **Execution Script:** `database/restore.sh`
  ```bash
  # Execute verified restore
  ./database/restore.sh /var/backups/tgl_lms/tgl_lms_backup_20261014_020000.dump
  ```

### 6.3 Point-In-Time Recovery (PITR)
For enterprise high-availability installations:
1. Enable PostgreSQL Write-Ahead Logging (WAL) archiving:
   ```ini
   wal_level = replica
   archive_mode = on
   archive_command = 'test ! -f /mnt/wal_archive/%f && cp %p /mnt/wal_archive/%f'
   ```
2. Continuous WAL streaming to encrypted cloud bucket allows restoration to any arbitrary second within the retention window (typically 14-30 days).

### 6.4 Retention Policy
* **Daily Backups:** Retained for 14 days.
* **Weekly Backups:** Retained for 8 weeks.
* **Monthly Archives:** Retained for 12 months for compliance and accreditation audits.

