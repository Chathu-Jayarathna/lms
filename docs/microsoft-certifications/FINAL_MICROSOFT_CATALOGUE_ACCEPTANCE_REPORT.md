# Final Microsoft Certification Catalogue Acceptance Report (Phase 8)

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 8 — Full Microsoft Certification Catalogue Integration, Regression and Acceptance Testing  
**Date:** 2026-12-15  

---

## 1. Executive Classification Matrix

Using strict Phase 8 acceptance criteria (`VERIFIED COMPLETE`, `IMPLEMENTED BUT NOT FULLY VERIFIED`, `PARTIALLY IMPLEMENTED`, `BLOCKED`, `NOT IMPLEMENTED`):

| Capability Area | Classification | Live Evidence Summary |
|---|---|---|
| **Microsoft Certification Programmes Listing & Detail Pages** | **VERIFIED COMPLETE** | Live Chromium & API checks on `http://127.0.0.1:5000/programmes` & `/student/programmes`: `9` active programmes matching `Certification-Poster_en-us.pdf` + `2` archived legacy programmes; Admin-only mutations enforced (`403` for Trainers/Students). |
| **Legacy Course Retirement & History Preservation** | **VERIFIED COMPLETE** | Live `dev-db` audit: `18` legacy courses `ARCHIVED`, `0` legacy courses in student discovery (`GET /api/v1/courses?approvedOnly=true`), while `19` enrollments, `11` quiz attempts, `5` submissions, and `1` certificate remain intact. |
| **Microsoft Certification Course Catalogue (16 Published Flagships + 37 Draft Gate)** | **VERIFIED COMPLETE** | `16` Flagship courses (`6` modules / `12` lessons / `2` quizzes / `1` capstone assignment each) published & approved across `9/9` active programmes; `37` un-expanded specialized tracks cleanly held in `DRAFT` (hidden from students). |
| **Trainer & Admin Course Lifecycle & Approval Workflow** | **VERIFIED COMPLETE** | Verified in live portals (`instructor@tgl.local`, `admin@tgl.local`) & [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts): `DRAFT -> PENDING_REVIEW -> APPROVED -> PUBLISHED` plus `REJECTED`, `REVISION_REQUIRED`, `UNPUBLISHED`, `ARCHIVED` & persistent `CourseReviewHistory`. |
| **Admin Notifications on Course Submissions & Decision Feedback** | **VERIFIED COMPLETE** | Verified on live Admin Dashboard & Notification Centre plus [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts): deduplicated multi-admin delivery, deep links to `/admin/courses/:courseId`, zero premature/duplicate alerts, and Trainer decision notifications with Admin feedback. |
| **Zero-Cost Student AI Tutor (Streaming, RAG, Integrity)** | **VERIFIED COMPLETE** | Live Chromium SSE stream on `http://127.0.0.1:5000/student/ai` (`qwen2.5:3b` **4.0s TTFT / 18.0s total**), live 10-scenario Ollama eval (`qwen2.5:7b` **3.5s warm TTFT** / `qwen2.5:3b`), `403`/`404` & integrity guards verified. |
| **Host Database & Migration Parity (`dev-db` + Single-Origin Boot)** | **VERIFIED COMPLETE** | Fixed compiled ESM auto-seed registration (`tsx/esm/api`) in [server.ts](file:///d:/Final%20LMS/backend/src/server.ts); `18/18` migrations applied on `backend/dev-db`, `0` orphan rows across all foreign-key integrity checks. |
| **37 Remaining Specialized Poster Courses Full Lesson Expansion** | **PARTIALLY IMPLEMENTED (Intentionally Gated)** | All `37` specialized tracks exist in `Course` mapped to their exact Programmes with Phase 3 starter modules/lessons, held intentionally as `DRAFT` by Phase 4's quality gate so students only see completed multi-lesson flagship offerings until authored by trainers. |

---

## 2. Database Integrity & Migration Evidence (Live `backend/dev-db` Snapshot)

Inspected directly from persistent `backend/dev-db` after running `scripts/start-local.ps1`:

- **Applied SQL Migrations:** `18` (`20261009183000_init` through `20261215140000_phase6_notification_review_links`)
- **Core Record Counts:** `17` users, `11` programmes (`9` `ACTIVE`, `2` `ARCHIVED`), `71` courses (`16` Microsoft `PUBLISHED` + `APPROVED`, `37` Microsoft `DRAFT`, `18` Legacy `ARCHIVED`, `0` Legacy `PUBLISHED`), `331` modules, `434` lessons, `77` lesson resources, `43` quizzes (`157` questions), `22` assignments, `59` competency mappings, `19` enrollments, `19` lesson progress records, `11` quiz attempts, `5` assignment submissions, `1` certificate, `78` notifications, `41` AI conversations (`94` messages).
- **Foreign Key & Structural Integrity (`0` violations across all checks):**
  - `modulesWithoutCourse = 0`, `lessonsWithoutModule = 0`, `enrollmentsWithoutCourse = 0`, `enrollmentsWithoutUser = 0`, `notificationsWithoutRecipient = 0`, `quizzesWithoutCourse = 0`
  - `publishedMsUnder5Modules = 0`, `publishedMsWithEmptyModule = 0`

---

## 3. Live Chromium Acceptance Verification (`http://127.0.0.1:5000`)

Executed end-to-end across all four portal roles with zero JavaScript/console errors:

1. **Public (`/programmes`):** Listed `9` Microsoft programmes across 2 pages (`Cloud & AI Platforms (3)`, `AI Business Solutions (3)`, `Security (3)`), filtered cleanly, and opened `Cloud & AI Platforms — Fundamentals` displaying `AZ-900`, `AI-901`, and `DP-900`.
2. **Student (`student@tgl.local`):** Confirmed `16 Approved Courses Available` on `/student/courses` (no legacy catalogue entries), enrolled in `AZ-900: Azure Fundamentals Preparation`, opened `Lesson 1.1: Shared Responsibility & Cloud Service Models` + `Microsoft Learn — Azure Architecture Center`, clicked `Ask AI Tutor`, and streamed a grounded response in **4.0s TTFT / 18.0s total** via local `qwen2.5:3b`.
3. **Trainer (`instructor@tgl.local`):** Confirmed `/instructor/dashboard`, `/instructor/courses` (`0` Publish controls), `/instructor/courses/new` showing all `9` active programmes, and Curriculum Manager **Submission Readiness Checklist**.
4. **Admin (`admin@tgl.local`):** Confirmed `/admin/dashboard` KPIs (`17` accounts, `9` active programmes, `16` published / `37` draft / `18` archived courses), `Pending Course Approval Queue`, `Admin Notification Feed`, `/admin/notifications` tabs, `/admin/courses` lifecycle filter bar, and `/admin/programmes`.

---

## 4. Known Operational Notes & Limitations

- **37 Draft Specialized Tracks:** Intentionally remain in `DRAFT` (`CourseApprovalStatus.NONE`) awaiting Trainer content authoring + Admin approval.
- **Student Pre-Existing Historical Learning Path:** `Jordan Lee (student@tgl.local)` retains a pre-existing enrolled legacy Learning Path reference (`Demonstration Pathway: Workplace Communication & Analytical Reasoning`) for historical continuity while the student course catalogue strictly shows the `16` published Microsoft courses.
- **CPU Inference Latency:** On this 8-core CPU-only Windows PC (`16 GB` RAM), `qwen2.5:7b` full completions take ~46–100s total (~3.5s warm streaming TTFT) while `qwen2.5:3b` streams noticeably faster (**4.0s TTFT / 18.0s** live browser reply).
