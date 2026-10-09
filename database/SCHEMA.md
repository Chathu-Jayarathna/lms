# Database Schema Specification

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client**: Thakral Global Learning (TGL)  
**Database**: PostgreSQL (Prisma ORM)  
**Design Reference**: System Blueprint ERD  
**Last Updated**: October 9, 2026  

---

## 1. Overview of Entity Model

The TGL LMS data model comprises 11 core relational entities supporting user identity, role-based workflows, curriculum authoring, assessment evaluation, and course-aware AI interactions.

```mermaid
erDiagram
    Users ||--o{ Enrollments : "makes"
    Users ||--o{ Progress : "tracks"
    Users ||--o{ Assessments : "completes"
    Users ||--o{ AI_Chat_History : "participates"
    Users ||--o{ Courses : "instructs"

    Programmes ||--|{ Course_Programme : "contains"
    Courses ||--|{ Course_Programme : "categorized_in"

    Courses ||--|{ Course_Materials : "has"
    Courses ||--|{ Quizzes : "contains"
    Courses ||--o{ Enrollments : "enrolled_in"
    Courses ||--o{ Progress : "tracked_in"

    Quizzes ||--|{ Questions : "consists_of"
    Quizzes ||--o{ Assessments : "graded_in"
```

---

## 2. Table Definitions & Constraints

### 2.1 `Users`
Stores account identities, encrypted credentials, and system roles.
* `user_id` (`String`, Primary Key, CUID/UUID)
* `name` (`String`, NOT NULL)
* `email` (`String`, UNIQUE, NOT NULL, Index)
* `password` (`String`, NOT NULL - Bcrypt hash, never returned in API responses)
* `role` (`Enum`: `STUDENT` | `INSTRUCTOR` | `ADMIN`, NOT NULL, DEFAULT `STUDENT`, Index)
* `created_at` (`DateTime`, DEFAULT `now()`)
* `updated_at` (`DateTime`, Auto-updated)

### 2.2 `Programmes`
Represents institutional training initiatives offered by TGL.
* `programme_id` (`String`, Primary Key, CUID/UUID)
* `title` (`String`, NOT NULL)
* `description` (`Text`, NOT NULL)
* `type` (`Enum`: `ESDP` | `CORPORATE` | `GOVERNMENT` | `PROFESSIONAL`, NOT NULL)
* `created_at` (`DateTime`, DEFAULT `now()`)

### 2.3 `Course_Programme`
Associative join table mapping courses to one or more training programmes.
* `id` (`String`, Primary Key, CUID/UUID)
* `course_id` (`String`, Foreign Key -> `Courses.course_id`, ON DELETE CASCADE)
* `programme_id` (`String`, Foreign Key -> `Programmes.programme_id`, ON DELETE CASCADE)
* *Constraints*: Unique compound index on `(course_id, programme_id)`.

### 2.4 `Courses`
Represents an individual employability skills course.
* `course_id` (`String`, Primary Key, CUID/UUID)
* `title` (`String`, NOT NULL)
* `slug` (`String`, UNIQUE, NOT NULL, Index)
* `description` (`Text`, NOT NULL)
* `category` (`String`, NOT NULL, Index) - e.g. "Communication", "Problem Solving", "Digital Fluency"
* `level` (`Enum`: `BEGINNER` | `INTERMEDIATE` | `ADVANCED`, NOT NULL)
* `instructor_id` (`String`, Foreign Key -> `Users.user_id`, ON DELETE RESTRICT, Index)
* `created_at` (`DateTime`, DEFAULT `now()`)
* `updated_at` (`DateTime`, Auto-updated)

### 2.5 `Course_Materials`
Stores multimedia instructional assets attached to a course or lesson.
* `material_id` (`String`, Primary Key, CUID/UUID)
* `course_id` (`String`, Foreign Key -> `Courses.course_id`, ON DELETE CASCADE, Index)
* `title` (`String`, NOT NULL)
* `type` (`Enum`: `VIDEO` | `PDF` | `LINK`, NOT NULL)
* `file_url` (`String`, NOT NULL)
* `created_at` (`DateTime`, DEFAULT `now()`)

### 2.6 `Enrollments`
Represents a student's active registration in a course.
* `enrollment_id` (`String`, Primary Key, CUID/UUID)
* `user_id` (`String`, Foreign Key -> `Users.user_id`, ON DELETE CASCADE, Index)
* `course_id` (`String`, Foreign Key -> `Courses.course_id`, ON DELETE CASCADE, Index)
* `enrolled_at` (`DateTime`, DEFAULT `now()`)
* `status` (`Enum`: `ACTIVE` | `COMPLETED` | `DROPPED`, DEFAULT `ACTIVE`)
* `progress` (`Float`, DEFAULT `0.0` - percentage 0-100)
* *Constraints*: Unique compound index on `(user_id, course_id)`.

### 2.7 `Progress`
Granular milestone and activity tracking per user per course.
* `progress_id` (`String`, Primary Key, CUID/UUID)
* `user_id` (`String`, Foreign Key -> `Users.user_id`, ON DELETE CASCADE, Index)
* `course_id` (`String`, Foreign Key -> `Courses.course_id`, ON DELETE CASCADE, Index)
* `completion_percentage` (`Float`, DEFAULT `0.0`)
* `last_accessed` (`DateTime`, DEFAULT `now()`)
* `updated_at` (`DateTime`, Auto-updated)
* *Constraints*: Unique compound index on `(user_id, course_id)`.

### 2.8 `Quizzes`
Graded assessments created by instructors.
* `quiz_id` (`String`, Primary Key, CUID/UUID)
* `course_id` (`String`, Foreign Key -> `Courses.course_id`, ON DELETE CASCADE, Index)
* `title` (`String`, NOT NULL)
* `description` (`Text`, NULLABLE)
* `time_limit` (`Int`, NOT NULL, DEFAULT `30` - minutes)
* `passing_score` (`Float`, NOT NULL, DEFAULT `70.0` - percentage)
* `created_at` (`DateTime`, DEFAULT `now()`)

### 2.9 `Questions`
Individual questions belonging to a quiz.
* `question_id` (`String`, Primary Key, CUID/UUID)
* `quiz_id` (`String`, Foreign Key -> `Quizzes.quiz_id`, ON DELETE CASCADE, Index)
* `question_text` (`Text`, NOT NULL)
* `question_type` (`Enum`: `MCQ` | `SHORT` | `ESSAY`, DEFAULT `MCQ`)
* `options` (`JSONB` / Array of options `{ id, text }`, NOT NULL for MCQ)
* `correct_answer` (`String`, NOT NULL - never exposed to students before submission)
* `points` (`Int`, DEFAULT `10`)
* `created_at` (`DateTime`, DEFAULT `now()`)

### 2.10 `Assessments` (Quiz Attempts)
Historical record of student quiz attempts and auto-graded results.
* `assessment_id` (`String`, Primary Key, CUID/UUID)
* `quiz_id` (`String`, Foreign Key -> `Quizzes.quiz_id`, ON DELETE CASCADE, Index)
* `user_id` (`String`, Foreign Key -> `Users.user_id`, ON DELETE CASCADE, Index)
* `score` (`Float`, NOT NULL)
* `max_score` (`Float`, NOT NULL)
* `percentage` (`Float`, NOT NULL)
* `is_passed` (`Boolean`, NOT NULL)
* `answers_payload` (`JSONB`, NOT NULL - submitted answer snapshot)
* `completed_at` (`DateTime`, DEFAULT `now()`)

### 2.11 `AI_Chat_History`
Persistent audit trail of student-assistant conversational exchanges.
* `chat_id` (`String`, Primary Key, CUID/UUID)
* `user_id` (`String`, Foreign Key -> `Users.user_id`, ON DELETE CASCADE, Index)
* `course_id` (`String`, Foreign Key -> `Courses.course_id`, ON DELETE SET NULL, NULLABLE, Index)
* `capability` (`Enum`: `ACADEMIC_QA` | `CONCEPT_EXPLANATION` | `SUMMARIZATION` | `PRACTICE_QUIZ`)
* `message` (`Text`, NOT NULL - user prompt)
* `response` (`Text`, NOT NULL - AI assistant response)
* `timestamp` (`DateTime`, DEFAULT `now()`, Index)

---

## 3. Data Integrity & Constraints Strategy

1. **Foreign Key Deletion Rules**:
   * User deletion uses `CASCADE` for personal data (Enrollments, Progress, Assessments, AI Chat History) but `RESTRICT` on authored courses to preserve curriculum integrity.
   * Course deletion `CASCADE`s to materials, quizzes, and enrollments.
2. **Transaction Isolation**:
   * Assessment submission creates the `Assessments` record and recalculates course `Progress` inside a single atomic transaction.
