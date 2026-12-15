# My Enrolled Courses & Programme Colour Coding Report

**Date:** December 15, 2026  
**Scope:** My Enrolled Courses (`MyCoursesPage.tsx`), Programme Filter Enforcement (`enrollmentController.ts`), and Portal-Wide Programme Colour System (`programmeTheme.ts`)  
**Status:** Implemented & Verified (Live Chromium + Automated Vitest)

---

## 1. Objective

Improve the **My Enrolled Courses** student experience so learners see only approved-programme courses (plus retained historical completed/archived courses), inspect certification alignment and progress clearly, filter by completion status or programme, and identify programmes immediately through a consistent, accessible colour palette across the entire Student Portal.

---

## 2. Backend & API Enforcement (`backend/src/controllers/enrollmentController.ts`)

- Updated `getMyEnrolledCourses` (`GET /api/v1/student/courses`) to check the student's `APPROVED` rows in `programmeEnrollment`:
  - Active courses belonging to unapproved programmes are excluded on the server.
  - Historical `COMPLETED` enrollments and `ARCHIVED` courses remain accessible so prior academic records, certificates, and grades stay intact (`phase3_catalogue_retirement.test.ts` verified).
- Batch-resolved `lastLessonTitle` from `prisma.lesson` without introducing N+1 queries.
- Enriched each returned enrollment with `programmeId`, `programmeTitle`, `programmeCode`, `modulesCount`, `examCode`, `certificationTitle`, `category`, and `difficultyLevel`.

---

## 3. Programme-Based Colour Coding (`frontend/src/utils/programmeTheme.ts`)

- Implemented `getProgrammeTheme(programmeId, fallbackIdentifier)` using a deterministic FNV-1a hash over stable programme identifiers (`programmeId`, falling back to `programmeCode` or title) mapped onto 6 high-contrast Tailwind colour themes:
  - `blue` (`Cloud Blue`)
  - `purple` (`AI Purple`)
  - `teal` (`Security Teal`)
  - `orange` (`Solutions Orange`)
  - `emerald` (`Applied Emerald`)
  - `indigo` (`Enterprise Indigo`)
- Each theme returns paired classes (`badgeClass`, `solidBadgeClass`, `borderAccentClass`, `topBarClass`, `softBgClass`, `iconContainerClass`, `progressFillClass`, `dotClass`, `hoverBorderClass`, `chartTone`).
- Applied consistently across:
  - `frontend/src/pages/student/StudentDashboardPage.tsx` (Continue Learning card, Enrolled Courses grid, Upcoming Activities badges, Completion Progress bar chart)
  - `frontend/src/pages/student/MyCoursesPage.tsx` (Card top bars, programme badges, progress fills, and Programme Theme filter pills)
  - `frontend/src/pages/student/ProgrammesPage.tsx` (Programme cards)
  - `frontend/src/pages/student/ProgrammeDetailPage.tsx` (Programme overview banner/pills and related course cards)
  - `frontend/src/pages/student/CourseCataloguePage.tsx` (Discovery course cards)
  - `frontend/src/pages/student/CourseDetailPage.tsx` (Course header programme badge & accent)
  - `frontend/src/pages/student/CourseLearningPage.tsx` (Learning Hub header programme badge)

---

## 4. My Enrolled Courses UI (`frontend/src/pages/student/MyCoursesPage.tsx`)

- **Clean Card Structure:** Each card includes a colour-coded top bar, programme badge with status indicator dot, exam code / certification label, completion badge (`Completed` / `In Progress` / `Archived`), module and lesson counts, last-accessed lesson preview, **Syllabus Progress** bar with exact lesson counts (`completed/total`), **Open Course** / **Review Materials**, **Details**, and confirmation-guarded **Withdraw** button.
- **Interactive Filtering:**
  - Status tabs: **All Courses**, **In Progress**, **Completed** with live counts.
  - **Programme Theme** filter pills displayed automatically whenever enrolled courses span 2 or more programmes, reusing exact `solidBadgeClass` / `badgeClass` tokens.

---

## 5. Verification Evidence

- **Backend Vitest:** `tests/phase3_catalogue_retirement.test.ts` (4/4 passed) confirmed historical archived enrollments remain visible while `tests/phase7_ai_tutor_streaming_and_quality.test.ts` verified that unapproved active programme courses are filtered from `GET /api/v1/student/courses` and `GET /api/v1/student/dashboard`.
- **Frontend Vitest:** `StudentPages.test.tsx` and `StudentPortalImprovements.test.tsx` verified deterministic `getProgrammeTheme()` hashing, `Syllabus Progress` rendering, and `Programme Theme:` multi-programme filter pills.
- **Live Chromium (`http://localhost:5000/student/my-courses`, `student@tgl.local`):**
  - Displayed 13 courses (`All Courses (13)`, `In Progress (5)`, `Completed (8)`) and Programme Theme pills (`All Programmes (13)`, `AI Business Solutions (1)`, `Cloud & AI Platforms (1)`, `ESDP (4)`).
  - Confirmed `AI Business Solutions — Fundamentals` rendered consistently in Purple and `Cloud & AI Platforms — Fundamentals` in Green across Dashboard, My Enrolled Courses, Course Detail (`AB-900`), and Learning Hub.
