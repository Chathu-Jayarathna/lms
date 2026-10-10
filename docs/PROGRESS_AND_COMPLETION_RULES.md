# Progress Tracking & Completion Calculation Rules

## 1. Executive Summary

This specification documents the authoritative rules for progress tracking, course completion calculation, assessment scoring, and dashboard reporting across the TGL AI-Powered Learning Management System (LMS). All calculations are computed directly from normalized PostgreSQL database records.

---

## 2. Course Completion Calculation Rules

### 2.1 Published Content Scope
* Only lessons associated with a **published status** (`publicationStatus = 'PUBLISHED'`) within modules of a course are counted towards curriculum progress.
* Lessons in `DRAFT` or `ARCHIVED` status are strictly **excluded** from the denominator to ensure students are never penalized for unreleased or retired instructional content.

### 2.2 Lesson Completion Definition
* A lesson is considered completed if and only if there exists a unique `LessonProgress` record where:
  * `userId` matches the authenticated learner.
  * `lessonId` belongs to a published lesson in the course.
  * `isCompleted = true`.
  * `completedAt` contains a valid completion timestamp.

### 2.3 Mathematical Formula
For any given course $C$ with $N_{\text{published}}$ published lessons, and $N_{\text{completed}}$ completed lessons by student $S$:

$$\text{Progress Percentage} = \begin{cases} 
0\% & \text{if } N_{\text{published}} = 0 \\
\operatorname{round}\left(\dfrac{N_{\text{completed}}}{N_{\text{published}}} \times 100\right) & \text{if } N_{\text{published}} > 0 
\end{cases}$$

### 2.4 Empty Course Rule
* If a course contains **0 published lessons**, the system reports `totalLessons: 0`, `completedLessons: 0`, and `progressPercentage: 0`.
* The course remains in `ACTIVE` state until published content is completed. It will never fabricate a 100% completion rate for empty courses.

### 2.5 Course Completion Status Transition
* When $N_{\text{completed}} = N_{\text{published}}$ (where $N_{\text{published}} > 0$), the course enrollment is atomically marked as:
  * `status = 'COMPLETED'`
  * `completedAt = CURRENT_TIMESTAMP`
* Dropped enrollments (`status = 'DROPPED'`) are excluded from active progress dashboards.

---

## 3. Assessment & Quiz Scoring Rules

### 3.1 Scored Attempts Scope
* Only attempts with a status of `EVALUATED` (or `TIMED_OUT`) are factored into assessment statistics.
* In-progress attempts (`status = 'IN_PROGRESS'`) are omitted from score averages until submitted.

### 3.2 Duplicate Attempt Handling
* Students are allowed up to `maxAttempts` per quiz.
* **Student Average Quiz Score**: Calculated across all evaluated quiz submissions.
* **Class Pass Rate**: Calculated using each student's **highest achieved score** on the quiz to prevent repeated attempts from distorting class pass/fail metrics.

### 3.3 Passing Benchmark
* The employability benchmark for assessment mastery is **70%** (`percentage >= 70.0%`).
* Scores below 70% indicate a learner requiring academic revision or instructor support.

---

## 4. Transparent Criteria for Learners Needing Support

Instructors can identify students who require instructional intervention using clear, objective criteria:

| Category | Trigger Condition | Transparent Indicator |
|---|---|---|
| **Zero Progress** | Enrolled for $> 7$ days with 0 completed lessons | `ZERO_PROGRESS` |
| **Low Progress** | Course completion $< 50\%$ with active enrollment | `LOW_PROGRESS` |
| **Failed Assessment** | Scored $< 70\%$ on one or more course quizzes | `FAILED_ASSESSMENT` |
| **Assessment Timed Out** | Attempt expired past server-side deadline | `TIMED_OUT` |

---

## 5. Role-Specific Access & Reporting Boundaries

1. **Student**:
   * Has access exclusively to their own enrollments, completed lessons, quiz scores, and course progress (`req.user.id`).
   * Ground truth answers are withheld prior to submission.
2. **Instructor**:
   * Has access only to courses explicitly assigned to them (`course.instructorId === req.user.id`).
   * Cross-instructor data access is rejected with `403 FORBIDDEN_RESOURCE`.
   * Can view student rosters, completion percentages, quiz scores, and support alerts for their assigned classes.
3. **Administrator**:
   * Has system-wide access to aggregate enrollment, completion, and assessment reports.
   * Can filter reports by course, programme, status, and date range.
   * All reports support cursor or offset pagination (`page`, `limit`) with total counts.
