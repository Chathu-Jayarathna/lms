# Student Dashboard & Portal UX Improvement Report

**Date:** December 15, 2026  
**Scope:** Redesigned Student Dashboard (`StudentDashboardPage.tsx`), Backend Enrichments (`dashboardController.ts`), and Navigation Hierarchy (`StudentLayout.tsx`, `DashboardLayout.tsx`)  
**Status:** Implemented & Verified (Live Chromium + Automated Vitest)

---

## 1. Objective & Design Principles

The existing Student Dashboard was reorganized into a structured, hierarchical, scannable learning hub backed exclusively by live database records—eliminating visual clutter, duplicate labels, and disconnected controls while preserving all TGL LMS branding, design tokens, and role boundaries.

---

## 2. Dashboard Architecture & Implemented Sections

### A. Welcome Banner & Latest Announcement
- Displays personalized student greeting (`Welcome back, <name> (Student Learner)!`), real-time count of approved programmes and active enrolled courses, interactive programme pills, and primary actions (`My Enrolled Courses`, `Course Catalogue`, `Grades & Progress`).
- Surfaces the most recent announcement from `recentAnnouncements` when available with direct navigation to `/student/notifications`.

### B. Learning Overview KPI Cards
All four cards bind strictly to `GET /api/v1/student/dashboard` database aggregations:
1. **Approved Programmes** (active approved learning tracks).
2. **Enrolled Courses** (total enrolled with `active · completed` breakdown).
3. **Overall Completion** (`overallCompletionRate%` paired with `Avg quiz: <avg>%`).
4. **Upcoming Work** (`pendingAssignmentsCount + upcomingQuizzesCount` with individual counts).

### C. Resume Study Session / Continue Learning Card
- Highlights `lastStudied` course and lesson with a matching left-border colour accent and programme badge from `getProgrammeTheme(...)`.
- Shows completed/total published lessons and percentage bar.
- Single unambiguous **Continue Learning** CTA button opening `/student/learn/<courseId>/lessons/<lessonId>` (or `/student/learn/<courseId>` if no lesson pointer yet).

### D. Programme Enrollment Statuses & My Enrolled Courses Grid
- Displays Student Programme Enrollment request statuses (`APPROVED`, `PENDING`, `REJECTED`) with direct link to `/student/programmes`.
- Displays enrolled courses (filtered to approved programmes plus historical `COMPLETED`/`ARCHIVED` courses) in responsive cards featuring:
  - Deterministic colour-coded programme top bar and pill badge.
  - Exam code badge (e.g., `AZ-900`, `AB-900`) and instructor attribution.
  - Published lesson completion bar, **Course Details** button, and **Open Course** / **Review Materials** action button.

### E. Upcoming Activities & Deadlines + Recent Notifications
- **Upcoming Activities & Deadlines (`upcomingAssignments` + `upcomingAssessments`):** Lists real unsubmitted/returned published assignments (with due dates) and open quizzes across active approved-programme courses, colour-coded by programme.
- **Recent Notifications (`recentNotifications` + `unreadNotificationsCount`):** Displays unread count badge (`danger` variant) and clickable notification items routing directly to the target action URL or course.

### F. Course Completion Progress & Mastery Snapshot
- Uses existing `<HorizontalBarChart>` populated dynamically with each course's real `completionPercentage` and matching programme chart tone.
- Uses `<RadialProgress>` widgets for overall course completion and evaluated quiz score average (`quizzesAttemptedCount`).

### G. Personalized Next Steps, Bookmarks & Study History
- Preserves and organizes existing Phase 11 **Personalized Next Steps & Recommendations** (`Recommended Next Lessons`, `Knowledge Gaps & Revision Priorities`, `Recommended Eligible Courses`, AI-assisted `Generate Study Brief`, Dismiss/Restore actions), plus **Saved Lesson Bookmarks** and **Recent Study History**.

---

## 3. Navigation & Layout Enhancements

- **`frontend/src/components/layouts/DashboardLayout.tsx`:** Added optional `navGroups?: DashboardNavGroup[]` grouped sidebar section headers and `overflow-x-hidden` root shell safeguard without modifying Admin or Trainer navigation structure.
- **`frontend/src/components/layouts/StudentLayout.tsx`:** Grouped real implemented Student Portal routes cleanly under:
  - **Learning & Courses:** `Dashboard` (`/student/dashboard`), `My Programmes` (`/student/programmes`), `My Enrolled Courses` (`/student/my-courses`), `Course Catalogue` (`/student/courses`).
  - **Progress & Support:** `Grades & Progress` (`/student/progress`), `AI Tutor` (`/student/ai`), `Notifications` (`/student/notifications`), `Profile & Settings` (`/student/profile`).

---

## 4. Backend Data Alignment (`backend/src/controllers/dashboardController.ts`)

-Consolidated `programmeEnrollment.findMany` to run once early in `getStudentDashboard` and filter `rawEnrollments` so active courses belong strictly to the student's `APPROVED` programmes (while preserving historical `COMPLETED` and `ARCHIVED` courses).
- Added real database queries for `upcomingAssignments`, `upcomingAssessments`, `recentNotifications`, `recentAnnouncements`, and `lastStudied.lessonTitle` + `programmeTitle`/`examCode`/`modulesCount` course metadata.

---

## 5. Verification Evidence

- **Vitest (`StudentPages.test.tsx`, `StudentPortalImprovements.test.tsx`):** Verified rendering of Welcome header, Resume Study Session `Continue Learning` navigation, colour-coded enrolled courses, Upcoming Activities & Deadlines, Recent Notifications, Course Completion Progress chart, Recommended Next Lessons, and Recommended Eligible Courses (`Executive Briefing Practicum`).
- **Live Chromium Verification (`http://localhost:5000/student/dashboard`, `student@tgl.local`):** Confirmed zero console errors and zero failed requests (`12` initial requests, HTTP 200), live metrics (`4` Approved Programmes, `13` Enrolled Courses `5 active · 8 completed`, `36%` Overall Completion, `41%` Avg Quiz, `7` Upcoming Work, `26 Unread` notifications), and working navigation from `Continue Learning` into `/student/learn/5cfe841e-96d2-47ee-a878-1fba241d85cc/lessons/e98399fe-29aa-4881-804b-41c29418afb7`.
