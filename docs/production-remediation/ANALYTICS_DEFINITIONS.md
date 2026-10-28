# Database-Backed Analytics & Reporting Metric Definitions

**Document:** System Analytics, Progress Tracking, and Reporting Specification  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Standard:** Production Grade & OWASP Secure Data Export  
**Last Updated:** October 2026  

---

## 1. Overview & Architectural Principles

All metrics, progress percentages, performance indicators, and administrative reports across the Thakral Global Learning (TGL) LMS are derived directly from transactional PostgreSQL database tables via Prisma ORM queries. 

### Core Integrity Guarantees
1. **Zero Fabricated or Hardcoded Data:** No dashboard or report uses mock data or fabricated time series. Every statistic maps directly to stored rows in `User`, `Course`, `Enrollment`, `LessonProgress`, `Quiz`, `QuizAttempt`, and `AuditLog`.
2. **Zero-Denominator Safeguards:** Every division operation is guarded against zero denominators (`total > 0 ? Math.round(...) : 0`), guaranteeing that `NaN` and `Infinity` are impossible in API responses or user interfaces.
3. **Strict Authorization Scoping:**
   - **Student Metrics:** Scoped strictly to the authenticated learner (`userId = req.user.id`).
   - **Instructor Metrics:** Scoped strictly to courses assigned to the authenticated instructor (`course.instructorId = req.user.id`).
   - **Administrator Metrics:** Platform-wide oversight with administrative role enforcement (`req.user.role === Role.ADMIN`).
4. **Active Curriculum Isolation:** Withdrawn enrollments (`status: DROPPED`) are excluded from active curriculum denominators, preventing penalization of students who dropped a course.
5. **Published Content Filter:** Only published lessons (`publicationStatus: PUBLISHED`) count towards syllabus progress and course completion totals. Draft, archived, or deleted lessons are excluded.
6. **Timezone & Date-Range Boundary Safety:** Dates provided in `YYYY-MM-DD` ISO format expand to the exact boundary of the day: `startDate` starts at `00:00:00.000Z` and `endDate` ends at `23:59:59.999Z` to ensure activities occurring throughout the final calendar day are not excluded.
7. **Spreadsheet Formula Injection Defense (CSV Injection):** All CSV export cells containing dynamic text starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are neutralized by prepending a single quote (`'`) and enclosing in standard double quotes, preventing code/formula execution in Microsoft Excel, LibreOffice Calc, or Google Sheets.

---

## 2. Student Learning & Progress Metrics

Endpoints:
- `GET /api/v1/student/progress` (and `/api/v1/student/progress/summary`)
- `GET /api/v1/student/dashboard`
- `GET /api/v1/student/courses/:courseId/progress`

### 2.1 Enrolled Courses Count
- **Business Definition:** The count of unique courses the student is actively enrolled in or has completed.
- **Source Table:** `Enrollment`
- **Inclusion / Exclusion Rules:**
  - **Included:** `status IN ('ACTIVE', 'COMPLETED')`
  - **Excluded:** `status = 'DROPPED'`
- **Formula:** `COUNT(DISTINCT courseId) WHERE userId = :currentStudent AND status != 'DROPPED'`
- **Permissions:** `STUDENT`, `INSTRUCTOR`, `ADMIN` (self-scoped).
- **Test Reference:** `backend/tests/analytics.test.ts` -> `GET /api/v1/student/progress`

### 2.2 Completed Courses Count
- **Business Definition:** Number of courses where the student has satisfied completion requirements.
- **Source Table:** `Enrollment`
- **Inclusion / Exclusion Rules:** `status = 'COMPLETED'`
- **Formula:** `COUNT(*) WHERE userId = :currentStudent AND status = 'COMPLETED'`
- **Permissions:** `STUDENT` (self-scoped).
- **Test Reference:** `backend/tests/analytics.test.ts`

### 2.3 In-Progress Courses Count
- **Business Definition:** Number of courses currently being studied where syllabus is partially completed.
- **Source Table:** `Enrollment`
- **Inclusion / Exclusion Rules:** `status = 'ACTIVE'`
- **Formula:** `COUNT(*) WHERE userId = :currentStudent AND status = 'ACTIVE'`
- **Permissions:** `STUDENT` (self-scoped).

### 2.4 Dropped Courses Count
- **Business Definition:** Count of courses the student withdrew from.
- **Source Table:** `Enrollment`
- **Inclusion / Exclusion Rules:** `status = 'DROPPED'`
- **Formula:** `COUNT(*) WHERE userId = :currentStudent AND status = 'DROPPED'`
- **Permissions:** `STUDENT` (self-scoped).

### 2.5 Total Lessons Available
- **Business Definition:** Total number of published syllabus lessons across all active and completed courses enrolled by the student.
- **Source Tables:** `Enrollment`, `Course`, `Module`, `Lesson`
- **Inclusion / Exclusion Rules:**
  - Courses must have `status IN ('ACTIVE', 'COMPLETED')`.
  - Lessons must have `publicationStatus = 'PUBLISHED'`.
  - Modules must belong to the enrolled courses.
- **Formula:** `SUM(published_lessons_count) across non-dropped enrolled courses`
- **Zero Guard:** Evaluates to `0` if student has 0 enrollments or enrolled courses contain 0 published lessons.

### 2.6 Total Lessons Completed
- **Business Definition:** Count of unique published lessons completed by the student.
- **Source Table:** `LessonProgress` joined with `Lesson`
- **Inclusion / Exclusion Rules:**
  - `isCompleted = true`
  - `Lesson.publicationStatus = 'PUBLISHED'`
- **Formula:** `COUNT(*) WHERE userId = :currentStudent AND isCompleted = true AND lesson.publicationStatus = 'PUBLISHED'`

### 2.7 Overall Completion Rate
- **Business Definition:** Aggregate percentage of syllabus completed across active curriculum.
- **Formula:**
  $$\text{Overall Completion Rate} = \begin{cases} \min\left(100, \text{round}\left(\frac{\text{Total Lessons Completed}}{\text{Total Lessons Available}} \times 100\right)\right) & \text{if Total Lessons Available} > 0 \\ \text{round}\left(\frac{\sum \text{Course Progress \%}}{N}\right) & \text{if } N > 0 \text{ courses} \\ 0 & \text{otherwise} \end{cases}$$
- **Zero Guard:** Returns `0` if no published lessons exist.

### 2.8 Course-Level Progress Percentage
- **Business Definition:** Syllabus completion percentage within a specific enrolled course.
- **Source Tables:** `LessonProgress`, `Module`, `Lesson`
- **Formula:**
  $$\text{Progress \%} = \begin{cases} \min\left(100, \text{round}\left(\frac{\text{Completed Published Lessons}}{\text{Total Published Lessons in Course}} \times 100\right)\right) & \text{if Total Published Lessons} > 0 \\ 0 & \text{otherwise} \end{cases}$$

### 2.9 Quizzes Attempted Count & Average Quiz Score
- **Business Definition:** Total count and arithmetic mean percentage of evaluated quiz attempts completed by the student.
- **Source Table:** `QuizAttempt`
- **Inclusion / Exclusion Rules:**
  - `status = 'EVALUATED'`
  - Unsubmitted drafts (`IN_PROGRESS`) and unreleased submissions (`SUBMITTED`) are excluded.
- **Formula:**
  $$\text{Average Quiz Score} = \begin{cases} \text{round}\left(\frac{\sum \text{percentage}}{\text{Count of Evaluated Attempts}} \times 10\right) / 10 & \text{if Count} > 0 \\ 0 & \text{otherwise} \end{cases}$$

---

## 3. Instructor Teaching & Course Delivery Metrics

Endpoints:
- `GET /api/v1/instructor/dashboard`
- `GET /api/v1/instructor/courses/:courseId/progress`
- `GET /api/v1/instructor/quizzes/:quizId/results`

### 3.1 Assigned Courses Count
- **Business Definition:** Number of distinct courses where the instructor is assigned as the primary educator.
- **Source Table:** `Course`
- **Formula:** `COUNT(*) WHERE instructorId = :currentInstructor`
- **Permissions:** `INSTRUCTOR` (self-assigned), `ADMIN` (all courses).

### 3.2 Total Enrollments & Unique Students Count
- **Business Definition:**
  - `totalEnrollmentsCount`: Total number of student enrollment records across instructor courses.
  - `uniqueStudentsCount`: Count of unique individual learners taught by the instructor.
- **Source Table:** `Enrollment` joined with `Course`
- **Formula:**
  - `totalEnrollmentsCount = COUNT(*) WHERE course.instructorId = :currentInstructor`
  - `uniqueStudentsCount = COUNT(DISTINCT userId) WHERE course.instructorId = :currentInstructor`

### 3.3 Average Course Completion Percentage
- **Business Definition:** Mean syllabus completion rate across all courses taught by the instructor.
- **Formula:** Average of individual course mean completion percentages.
- **Zero Guard:** Returns `0` if 0 courses or 0 enrollments exist.

### 3.4 Learners Needing Support (Early Intervention Alerts)
- **Business Definition:** Learners identified as falling behind or struggling, prompting instructor outreach.
- **Transparent Criteria:**
  1. **Zero Progress:** Enrolled for $> 7$ days with $0$ completed lessons (`status = 'ACTIVE'`).
  2. **Low Progress:** Course progress $< 50\%$ with enrollment duration $> 3$ days (`status = 'ACTIVE'`).
  3. **Assessment Struggles:** Multiple evaluated assessment scores $< 70\%$.
- **Source Tables:** `Enrollment`, `LessonProgress`, `QuizAttempt`
- **Test Reference:** `backend/tests/instructor.test.ts` and `backend/tests/analytics.test.ts`

### 3.5 Pending Grading Count
- **Business Definition:** Submissions awaiting manual instructor evaluation and grading feedback.
- **Source Table:** `QuizAttempt`
- **Inclusion Rule:** `status = 'SUBMITTED'` and `quiz.course.instructorId = :currentInstructor`.

---

## 4. Administrative Oversight & Reporting Metrics

Endpoints:
- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/reports/enrollments` & `/export`
- `GET /api/v1/admin/reports/completions` & `/export`
- `GET /api/v1/admin/reports/assessments` & `/export`

### 4.1 Platform Overview Aggregates
- **Total Users:** `COUNT(*) FROM User`
- **Active Students:** `COUNT(*) FROM User WHERE role = 'STUDENT' AND accountStatus = 'ACTIVE'`
- **Instructors:** `COUNT(*) FROM User WHERE role = 'INSTRUCTOR'`
- **Published Courses:** `COUNT(*) FROM Course WHERE publicationStatus = 'PUBLISHED'`
- **Total Enrolments:** `COUNT(*) FROM Enrollment`
- **Completed Enrolments:** `COUNT(*) FROM Enrollment WHERE status = 'COMPLETED'`
- **Evaluated Quizzes:** `COUNT(*) FROM QuizAttempt WHERE status = 'EVALUATED'`
- **Permissions:** Strictly restricted to `Role.ADMIN` (`403 Forbidden` for other roles).

### 4.2 Enrollment Report
- **Filters Supported:**
  - `courseId` (exact match)
  - `programmeId` (nested course relation)
  - `status` (`ACTIVE`, `COMPLETED`, `DROPPED`)
  - `startDate` (gte, normalized)
  - `endDate` (lte, expanded to `23:59:59.999Z`)
- **Metrics Included:**
  - Total matching enrollments
  - Status breakdown (`ACTIVE`, `COMPLETED`, `DROPPED`)
  - Student identity (`name`, `email`)
  - Course and Programme metadata
  - Timestamps (`enrolledAt`, `completedAt`)

### 4.3 Course Completion Report
- **Filters Supported:** `courseId`, `programmeId`, `startDate`, `endDate`
- **Calculated Metric:** `averageDaysToComplete`
  $$\text{Average Days} = \text{round}\left(\frac{\sum (\text{completedAt} - \text{enrolledAt})_{\text{days}}}{\text{Total Completions}}\right)$$
- **Zero Guard:** Evaluates to `0` if completions count is `0`.

### 4.4 Assessment Performance Report
- **Filters Supported:** `courseId`, `quizId`, `status`, `startDate`, `endDate`
- **Calculated Metrics:**
  - `totalAttempts`: Total matching quiz attempts.
  - `passedCount`: Attempts where `percentage >= quiz.passingScore`.
  - `passRate`: `Math.round((passedCount / totalAttempts) * 100)` (0% if totalAttempts = 0).
  - `averageScore`: `Math.round((sum(percentage) / totalAttempts) * 10) / 10`.

---

## 5. CSV Export Security & Formula Injection Defense

### Threat Model
Spreadsheet applications (Microsoft Excel, LibreOffice Calc, Apple Numbers, Google Sheets) treat cell values beginning with dynamic calculation symbols as executable commands or formulas:
- `=` initiates standard functions or macro execution (e.g. `=CMD|' /C calc'!A0`).
- `+` and `-` initiate arithmetic formulas or DDE execution.
- `@` initiates legacy functions (e.g. `@SUM`).
- `\t` and `\r` can exploit parser delimiters.

### Sanitization Implementation (`reportController.ts`)
```ts
export function sanitizeCsvField(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val).trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
```
- Prepending a single apostrophe (`'`) instructs spreadsheet engines to interpret the subsequent characters as raw literal text without executing formulas.
- Wrapping cells in double quotes with internal double-quote escaping (`""`) ensures RFC 4180 CSV compliance.

---

## 6. Verification and Regression Coverage Matrix

| Test File | Metric / Component Tested | Verification Command | Status |
| :--- | :--- | :--- | :---: |
| `backend/tests/analytics.test.ts` | CSV Formula Injection Defense (`=`, `+`, `-`, `@`, `  =`) | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/analytics.test.ts` | Date Range End-of-Day Boundary (`23:59:59.999Z`) | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/analytics.test.ts` | Dropped Course Excluded from Completion Rate Denominator | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/analytics.test.ts` | Zero-Division Safeguards (0 lessons, 0 quizzes) | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/analytics.test.ts` | Instructor Course Scoping & `403 Forbidden` IDOR Guard | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/analytics.test.ts` | Admin Reports RBAC (Rejecting Student & Instructor with 403) | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/analytics.test.ts` | CSV Export Headers & Content-Disposition | `npx vitest run tests/analytics.test.ts` | **PASS** |
| `backend/tests/progress.test.ts` | Student Progress Milestones & Lesson Completion Tracking | `npx vitest run tests/progress.test.ts` | **PASS** |
| `backend/tests/instructor.test.ts` | Instructor Dashboard & Learners Needing Support Logic | `npx vitest run tests/instructor.test.ts` | **PASS** |
| `backend/tests/admin.test.ts` | Admin Global Platform Aggregates & System Health | `npx vitest run tests/admin.test.ts` | **PASS** |
