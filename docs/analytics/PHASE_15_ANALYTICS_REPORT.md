# Phase 15 — Real-Time LMS Analytics & Reporting Report

## 1. Executive Summary

Phase 15 upgraded the LMS analytics and reporting subsystem across the backend REST API, PostgreSQL/Prisma query layer, and Student, Trainer/Instructor, and Administrator React views. All KPIs, trend series, breakdowns, tables, and CSV exports are computed dynamically from live database records with role-based isolation, interactive date/course/programme filters, empty-dataset fallbacks, and batch/aggregation query optimizations—with zero static numbers or hardcoded placeholder charts.

---

## 2. Backend Real-Time Analytics Architecture & Endpoints

All analytics routes require JWT authentication via `requireAuth` and enforce role permissions via `requireRole`:

| Role Scope | Endpoint | Controller / Service | Auth & Ownership Guard | Export Support |
| --- | --- | --- | --- | --- |
| **Student** | `GET /api/v1/student/analytics` | `analyticsController.getStudentAnalytics` → `analyticsService.getStudentAnalytics` | `STUDENT` role (`req.user.id` isolation only) | `?format=csv` (`student-analytics.csv`) |
| **Trainer / Instructor** | `GET /api/v1/instructor/analytics` | `analyticsController.getTrainerAnalytics` → `analyticsService.getTrainerAnalytics` | `INSTRUCTOR` or `ADMIN`; non-admin trainers blocked (`403 FORBIDDEN_RESOURCE`) if filtering a `courseId` with `course.instructorId !== actor.id`, and unfiltered portfolios filter `course.instructorId === actor.id` | `?format=csv` (`trainer-analytics.csv`) |
| **Administrator** | `GET /api/v1/admin/analytics` & `GET /api/v1/admin/analytics/export` | `analyticsController.getAdminAnalytics` → `analyticsService.getAdminAnalytics` | `ADMIN` role only (`403` for `STUDENT` / `INSTRUCTOR`) | `?format=csv` or `/export` (`admin-analytics.csv`) |
| **Course Drilldown (Existing)** | `GET /api/v1/courses/:courseId/analytics` | `analyticsController.getCourseAnalytics` | `INSTRUCTOR` (course owner) or `ADMIN` | JSON |
| **Admin Operational Reports (Optimized)** | `GET /api/v1/admin/reports/enrollments`, `/completions`, `/assessments` | `reportController` | `ADMIN` role only | `?format=csv` (`sanitizeCsvField`) |

### Filter Parameters (`analyticsQueryFilterSchema` & `reportValidation.ts`)
- `startDate` & `endDate`: Accepts either ISO-8601 datetime strings or `YYYY-MM-DD` date strings (`parseDateRange` parses date-only `endDate` strings cleanly through `23:59:59.999Z` so full-day inclusive queries work from `<input type="date" />`).
- `courseId`: Optional UUID filter scoped to the caller's authorized courses.
- `programmeId`: Optional UUID filter for Trainer and Admin portfolio views.
- `format`: `'json'` (default) or `'csv'` (`Content-Type: text/csv; charset=utf-8` with `Content-Disposition: attachment` and formula-injection sanitization via `sanitizeCsvField`).

---

## 3. Documented Metric Definitions & Database Formulas

Every metric uses real records stored in PostgreSQL across existing Prisma models (no duplicate tables or schema migrations required).

### 3.1 Student Analytics (`/api/v1/student/analytics`)
- **Enrolled / Completed / In-Progress Courses (`enrolledCoursesCount`, `completedCoursesCount`, `inProgressCoursesCount`)**: Aggregated via `progressService.buildCourseSummary` and `progressService.computeAggregateMetrics` over `Enrollment` rows for `userId = studentId` (filtered optionally by `courseId`).
- **Overall Completion Rate (`overallCompletionRate`)**: Rounded percentage of completed `PUBLISHED` lessons across active/completed enrolled courses divided by total `PUBLISHED` lessons available in those courses (`0` if zero published lessons).
- **Lessons Completed (`lessonsCompletedInRange` vs `totalLessonsCompleted`)**:
  - `lessonsCompletedInRange`: Count of `LessonProgress` (`isCompleted = true`, published lesson) filtered by `completedAt` inside `[startDate, endDate]`.
  - `totalLessonsCompleted`: Cumulative completed published lessons across enrolled courses so true curriculum completion remains accurate regardless of date filter.
- **Assessment Performance**:
  - `evaluatedQuizzesCount`: `QuizAttempt` rows where `status = 'EVALUATED'` and `submittedAt` within date range.
  - `quizPassRate`: $\lfloor \text{round}(\frac{\text{passed attempts}}{\text{evaluated attempts}} \times 100) \rfloor$ where pass means `attempt.percentage >= (quiz.passingPercentage ?? 70)`.
  - `averageQuizScore`: Mean `percentage` across evaluated `QuizAttempt` records rounded to 1 decimal place (`0` when empty).
  - `assignmentSubmissionsCount`, `gradedAssignmentsCount`, `averageAssignmentScore`: Mean $\frac{\text{score}}{\text{maxScore}} \times 100$ (1 decimal place) across `AssignmentSubmission` rows with `status = 'GRADED'` and `maxScore > 0`.
- **Learning History & Activity Trend (`activityBreakdown`, `activityTrend`)**:
  - Grouped counts of `LearningActivity` (`userId = studentId`, up to latest 100 records in range) by `activityType` and bucketed alongside `LessonProgress.completedAt` (`YYYY-MM-DD` daily granularity when `endDate - startDate <= 62` days, otherwise `YYYY-MM` monthly).
- **Competency Development (`competenciesDemonstrated`, `competenciesDeveloping`, `competenciesNotYet`, `competencies[]`)**: Counts and ordered profiles from `StudentCompetencyProfile` joined with active `Competency` records (`isActive = true`).
- **Certificates (`certificatesIssued`, `certificatesTotal`, `certificates[]`)**: `Certificate` records owned by `studentId` filtered optionally by `courseId` and `issuedAt` range.
- **Learning Goals (`activeLearningGoals`, `achievedLearningGoals`, `learningGoals[]`)**: `LearningGoal` records owned by `studentId` (`status = 'ACTIVE'` or `'COMPLETED'`).

### 3.2 Trainer / Instructor Analytics (`/api/v1/instructor/analytics`)
All queries are strictly scoped to courses where `instructorId = actor.id` (unless caller is `ADMIN`).
- **Course Enrollment (`coursesCount`, `totalEnrollments`, `activeEnrollments`, `completedEnrollments`, `droppedEnrollments`, `uniqueStudents`)**: `Enrollment` records for the trainer's courses filtered optionally by `enrolledAt` date range; `uniqueStudents` is the deduplicated set of `userId` values.
- **Lesson Progress (`totalPublishedLessons`, `averageCourseCompletion`, `lessonsCompletedInRange`)**:
  - Per-course average completion percentage = mean across non-dropped enrollments of $\text{round}(\frac{\text{completed published lessons}}{\text{total published lessons in course}} \times 100)$.
  - Portfolio `averageCourseCompletion` = unweighted rounded mean of `averageCompletionPercentage` across matched courses (`0` if empty).
  - `lessonsCompletedInRange` = count of `LessonProgress` (`isCompleted = true`, published lessons) completed within date range.
- **Student Participation & Attendance (`participationEvents`, `activeParticipatingStudents`, `discussionPostsCount`, `attendanceBreakdown`, `attendancePresentCount`, `attendanceTotalRecords`)**:
  - `LearningActivity` count and distinct active `userId` count across trainer courses in range.
  - `CourseDiscussion` post count across trainer courses in range.
  - `SessionAttendance` grouped by `AttendanceStatus` (`PRESENT`, `LATE`, `EXCUSED`, `ABSENT`) via `prisma.sessionAttendance.groupBy` over sessions in trainer courses.
- **Assignment Submissions & Assessment Performance (`assignmentTotalCount`, `assignmentSubmissionsCount`, `gradedAssignmentsCount`, `evaluatedQuizAttemptsCount`, `averageQuizScore`, `quizPassRate`, `averageAssignmentScore`)**: Calculated from published `Assignment` rows, `AssignmentSubmission` rows (`submittedAt` filter), and `QuizAttempt` rows (`submittedAt` filter).
- **Grading Workload (`pendingQuizGradingCount`, `pendingAssignmentGradingCount`, `totalPendingGradingWorkload`)**:
  - Sum of `QuizAttempt` rows in `SUBMITTED` state plus `AssignmentSubmission` rows in `SUBMITTED` or `UNDER_REVIEW` states across trainer courses.
- **Competency Outcomes (`competencyDemonstratedCount`, `competencyDevelopingCount`, `competencyNotYetCount`)**: `prisma.studentCompetencyProfile.groupBy(['status'])` across distinct `enrolledStudentIds` for active competencies.
- **Certificates Issued (`certificatesIssuedCount`, `courseBreakdown[].certificatesIssued`)**: `prisma.certificate.groupBy(['courseId'])` where `status = 'ISSUED'`.

### 3.3 Administrator Platform Analytics (`/api/v1/admin/analytics`)
- **Total Students & Active Trainers (`totalUsers`, `totalStudents`, `activeStudents`, `totalInstructors`, `activeTrainers`, `instructorsTeachingPublishedCourses`, `adminsCount`)**:
  - User counts computed in one `prisma.user.groupBy({ by: ['role', 'accountStatus'] })`.
  - `activeTrainers`: `User` count where `role = 'INSTRUCTOR'`, `accountStatus = 'ACTIVE'`, and `trainerApprovalStatus = 'APPROVED'`.
  - `instructorsTeachingPublishedCourses`: distinct `instructorId` count across `PUBLISHED` courses.
- **Course Catalogue (`totalCourses`, `publishedCourses`, `draftCourses`, `archivedCourses`)**: One `prisma.course.groupBy({ by: ['publicationStatus'] })` filtered by `courseId` / `programmeId`.
- **Enrollment Trends & Completion (`totalEnrollments`, `activeEnrollments`, `completedEnrollments`, `droppedEnrollments`, `completionRate`, `enrollmentTrends`)**: Bucketed enrollment (`enrolledAt`) vs completion (`completedAt`) counts (`day` granularity if `<= 62` days, else `month`), plus percentage completed.
- **Programme Performance (`totalProgrammes`, `activeProgrammes`, `programmePerformance[]`)**: Per-programme rollup combining course count, enrollments, completed count, completion rate, issued certificates, and mean evaluated quiz score.
- **Assessment Outcomes (`evaluatedAttemptsCount`, `averageAssessmentScore`, `assessmentPassRate`, `assessmentScoreBands`)**: Evaluated `QuizAttempt` average, pass rate, and 4 performance bands (`85-100%`, `70-84%`, `50-69%`, `<50%`).
- **Competency Distribution (`competencyDistribution[]`)**: Per active `Competency`, counts of `DEMONSTRATED`, `DEVELOPING`, `NOT_YET_DEMONSTRATED`, and `attainmentRate = round((demonstrated / evaluatedTotal) * 100)` (filtered to `enrolledStudentIds` when `courseId` or `programmeId` filter is active).
- **Training Engagement (`engagementEventsTotal`, `engagementByType`, `lessonsCompletedInPeriod`, `discussionPostsInPeriod`, `attendanceCountInPeriod`)**: Grouped `LearningActivity` events by `activityType`, completed lessons count, discussion posts count, and attendance records count within `[startDate, endDate]`.

---

## 4. Query Performance Optimizations & Resilience

1. **Database Aggregation (`groupBy` / `count`)**:
   - Replaced full-table `.findMany` JS loops in `reportController.ts` (`getEnrollmentReport`, `getAssessmentReport`) and `dashboardController.ts` (`getAdminDashboard`) with Prisma `groupBy`, `aggregate`, and `count` queries.
   - Added runtime `typeof prisma.<model>.groupBy === 'function'` guards so existing Vitest unit suites that mock `.count` / `.findMany` continue to work safely.
2. **Parallel Execution**: `analyticsService` executes independent queries concurrently via `Promise.all(...)` (`student`, `trainer`, and `admin` analytics).
3. **Zero Empty-Dataset Errors**: When a student has 0 enrollments, a trainer has 0 assigned courses, or filters match 0 rows, every endpoint returns HTTP `200` with `0` metrics, empty arrays (`[]`), zero score bands (`0`), and valid CSV headers without division-by-zero (`NaN`) or runtime errors.

---

## 5. Frontend Analytics Visualizations, Filters & Exports

1. **Reusable Chart Library ([Charts.tsx](file:///d:/Final%20LMS/frontend/src/components/ui/Charts.tsx))**:
   - Added `VerticalTrendChart` (side-by-side interactive date-bucket bars with accessible legends and explicit empty-state messaging when `data` is empty or all zero), alongside `HorizontalBarChart`, `DonutChart`, and `RadialProgress`.
2. **Student Progress & Analytics ([StudentProgressPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx))**:
   - Wired live `GET /api/v1/student/analytics` with `Course`, `Start Date`, `End Date` filters and `Export CSV` button.
   - Displays real KPI cards (completion, assessment average/pass rate, competency outcomes, certificates, active/achieved goals), `Lesson Completion & Study Activity Trend` (`VerticalTrendChart`), `Learning Engagement Breakdown` (`HorizontalBarChart`), recent assessments table, competency profile rows, certificates, and goals.
3. **Trainer Gradebook & Analytics ([InstructorGradebookPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorGradebookPage.tsx))**:
   - Wired live `GET /api/v1/instructor/analytics` with `Course`, `Programme`, `Start Date`, `End Date` filters and `Export Analytics CSV` button.
   - Displays `Enrollments`, `Avg Progress`, `Participation`, `Assessment Avg`, `Grading Workload` KPI cards, `Enrollment & Completion Trends` (`VerticalTrendChart`), `Competency Outcomes` (`DonutChart`), and a `Course-by-Course Grading & Participation Matrix`.
4. **Admin Platform Analytics & Reports ([AdminReportsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminReportsPage.tsx))**:
   - Added the `ANALYTICS` (`Platform Analytics`) tab backed by `GET /api/v1/admin/analytics` and `GET /api/v1/admin/analytics/export`.
   - Includes `Course`, `Programme`, `Start Date`, `End Date` filters, KPI tiles (`Total Students`, `Active Trainers`, `Course Catalogue`, `Training Engagement`), `Enrollment & Completion Trends` (`VerticalTrendChart`), `Assessment Score Distribution` (`HorizontalBarChart`), `Competency Distribution` chart/table, and `Programme Performance` rollup table with CSV export.

---

## 6. Verification & Observed Results

All checks below ran cleanly after the final code edit (`InstructorPages.test.tsx` assertion fix):

| Verification Check | Command | Observed Result | Scope / Notes |
| --- | --- | --- | --- |
| **Backend Unit & E2E Tests** | `npm run test:backend` | **31 test files passed (31); 459 passed \| 1 skipped (460)** | Includes `tests/phase15_analytics_reporting.test.ts` (4/4 E2E PGlite tests covering empty datasets, filters, instructor `403`, CSV exports, optimized reports); 1 pre-existing skip in `tests/ai.test.ts`. |
| **Frontend Component & E2E Tests** | `npm run test:frontend` | **7 test files passed (7); 79 passed (79)** | `apiParsers.test.ts` (4), `DesignSystem.test.tsx` (6), `EndToEndUserJourneys.test.tsx` (14), `App.test.tsx` (15), `InstructorPages.test.tsx` (14), `AdminPages.test.tsx` (14), `StudentPages.test.tsx` (12). |
| **TypeScript Typecheck** | `npm run typecheck` | **Exit code 0** | `backend` + `frontend` (`tsc --noEmit`). |
| **ESLint** | `npm run lint` | **Exit code 0** | `backend` + `frontend` (`eslint src`). |
| **Production Build** | `npm run build` | **Exit code 0** | `backend` (`tsc`) + `frontend` (`tsc && vite build`, 1680 modules built cleanly). |
| **Live Persistent `dev-db` HTTP Smoke Test** | `node scratch/phase15_live_smoke.mjs` | **Exit code 0** | Booted compiled `node dist/server.js` against `backend/dev-db`, verified `GET /api/v1/health` (`connected: true`), logged in as seeded Student/Instructor/Admin accounts, verified `200` JSON + `text/csv` exports across `/student/analytics`, `/instructor/analytics`, `/admin/analytics`, `/admin/analytics/export` (`adminStudents: 12`, `adminActiveTrainers: 3`, `adminPublishedCourses: 5`), and verified `403` when Student requested Instructor or Admin analytics. |
