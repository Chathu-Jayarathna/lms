# Thakral Global Learning (TGL) LMS - REST API Specification

**API Version:** `v1`  
**Base URLs:** `/api/v1` and `/api` (backwards-compatible alias)  
**Protocol:** HTTPS / HTTP (RESTful JSON)  
**Authentication:** Dual-mode Bearer JWT token (`Authorization: Bearer <token>`) and `HttpOnly; SameSite=Lax` cookie (`access_token`).

---

## 1. Global Architecture & Response Envelope

All API endpoints return standard, structured JSON envelopes.

### 1.1 Success Response Envelope
```json
{
  "success": true,
  "data": { ... }
}
```

### 1.2 Paginated Success Response Envelope
```json
{
  "success": true,
  "data": {
    "items": [ ... ],
    "pagination": {
      "total": 42,
      "page": 1,
      "limit": 10,
      "totalPages": 5,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

### 1.3 Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input validation failed.",
    "details": [
      { "field": "email", "issue": "Invalid email format" }
    ]
  }
}
```

### 1.4 Common Error Codes
* `UNAUTHORIZED` (401): Missing, malformed, expired, or revoked token.
* `FORBIDDEN` (403): User authenticated but lacks required role or ownership.
* `NOT_FOUND` (404): Resource does not exist.
* `VALIDATION_ERROR` (422): Request payload violates Zod schema.
* `CONFLICT` (409): Unique constraint violation (e.g. duplicate enrollment).
* `RATE_LIMIT_EXCEEDED` (429): Endpoint request rate limit reached.
* `INTERNAL_SERVER_ERROR` (500): Unhandled exception.

---

## 2. Authentication & Session Endpoints (`/api/v1/auth`)

### 2.1 Register Student Account
* **Route:** `POST /api/v1/auth/register`
* **Access:** Public (All registrations are hardcoded to `Role.STUDENT`)
* **Request Body:**
  ```json
  {
    "name": "Jane Doe",
    "email": "jane@example.com",
    "password": "StrongPassword123!"
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "uuid",
        "name": "Jane Doe",
        "email": "jane@example.com",
        "role": "STUDENT",
        "accountStatus": "ACTIVE"
      },
      "token": "jwt.access.token"
    }
  }
  ```

### 2.2 User Login
* **Route:** `POST /api/v1/auth/login`
* **Access:** Public (Rate limit: 10 req/15 min)
* **Request Body:**
  ```json
  {
    "email": "jane@example.com",
    "password": "StrongPassword123!"
  }
  ```
* **Response (200 OK):**
  Sets `HttpOnly; SameSite=Lax` cookie `access_token` and returns:
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "uuid",
        "name": "Jane Doe",
        "email": "jane@example.com",
        "role": "STUDENT",
        "accountStatus": "ACTIVE"
      },
      "token": "jwt.access.token"
    }
  }
  ```

### 2.3 Verify Current Session
* **Route:** `GET /api/v1/auth/me`
* **Access:** Authenticated (`STUDENT`, `INSTRUCTOR`, `ADMIN`)
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "uuid",
        "name": "Jane Doe",
        "email": "jane@example.com",
        "role": "STUDENT",
        "accountStatus": "ACTIVE"
      }
    }
  }
  ```

### 2.4 User Logout
* **Route:** `POST /api/v1/auth/logout`
* **Access:** Authenticated
* **Behavior:** Revokes token in revocation cache, clears cookie.
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": { "message": "Logged out successfully" }
  }
  ```

### 2.5 Request Password Reset Token
* **Route:** `POST /api/v1/auth/forgot-password`
* **Access:** Public
* **Request Body:** `{ "email": "jane@example.com" }`
* **Response (200 OK):** `{ "success": true, "data": { "message": "If an account exists, a reset link has been dispatched." } }`

### 2.6 Execute Password Reset
* **Route:** `POST /api/v1/auth/reset-password`
* **Access:** Public
* **Request Body:**
  ```json
  {
    "token": "raw-hex-reset-token",
    "newPassword": "NewStrongPassword123!"
  }
  ```
* **Response (200 OK):** `{ "success": true, "data": { "message": "Password successfully reset." } }`

---

## 3. Training Programmes (`/api/v1/programmes`)

### 3.1 List Programmes
* **Route:** `GET /api/v1/programmes`
* **Access:** Public / Authenticated
* **Response (200 OK):** List of active programmes with course counts.

### 3.2 Create Programme
* **Route:** `POST /api/v1/programmes`
* **Access:** `ADMIN` only
* **Request Body:**
  ```json
  {
    "title": "Employability Core Skills",
    "description": "Essential interpersonal communication and workplace problem-solving.",
    "programmeType": "EMPLOYABILITY",
    "status": "ACTIVE"
  }
  ```

---

## 4. Courses & Curriculum (`/api/v1/courses`, `/modules`, `/lessons`)

### 4.1 Search & Discover Courses
* **Route:** `GET /api/v1/courses?page=1&limit=10&search=Negotiation&programmeId=uuid`
* **Access:** Public / Authenticated (Clamped limit: max 100)
* **Response (200 OK):** Paginated course list with instructor and module counts.

### 4.2 Get Course Details
* **Route:** `GET /api/v1/courses/:id`
* **Access:** Public / Authenticated (Shows full published syllabus; draft content visible only to assigned instructor or admin).

### 4.3 Create Course
* **Route:** `POST /api/v1/courses`
* **Access:** `INSTRUCTOR`, `ADMIN`
* **Request Body:**
  ```json
  {
    "title": "Workplace Communication",
    "description": "Mastering active listening and feedback delivery.",
    "programmeId": "uuid-optional"
  }
  ```

### 4.4 Publish / Archive Course
* **Route:** `POST /api/v1/courses/:id/publish`, `POST /api/v1/courses/:id/archive`
* **Access:** Assigned Instructor or Admin

### 4.5 Course Enrollment
* **Route:** `POST /api/v1/courses/:id/enroll`
* **Access:** `STUDENT`
* **Response (201 Created):** Creates active enrollment. Returns `409 Conflict` if already enrolled.

### 4.6 Module Management
* **Route:** `POST /api/v1/courses/:courseId/modules` (Create Module)
* **Route:** `PUT /api/v1/courses/:courseId/modules/reorder` (Reorder Modules - IDOR guarded)
* **Access:** Assigned Instructor or Admin

### 4.7 Lesson Management
* **Route:** `POST /api/v1/modules/:moduleId/lessons` (Create Lesson)
* **Route:** `PUT /api/v1/modules/:moduleId/lessons/reorder` (Reorder Lessons - IDOR guarded)
* **Route:** `GET /api/v1/student/lessons/:lessonId` (Access Lesson - Enforces active course enrollment)
* **Route:** `POST /api/v1/courses/:courseId/lessons/:lessonId/complete` (Mark Complete & Recalculate Progress)

---

## 5. Assessments & Quizzes (`/api/v1/quizzes`, `/api/v1/attempts`)

### 5.1 Create Quiz
* **Route:** `POST /api/v1/courses/:courseId/quizzes`
* **Access:** Assigned Instructor or Admin
* **Request Body:**
  ```json
  {
    "title": "Sprint Planning Fundamentals Quiz",
    "instructions": "Answer all 10 questions. 20-minute time limit.",
    "timeLimitMinutes": 20,
    "maxAttempts": 3
  }
  ```

### 5.2 Get Quiz for Taking (Student Safe)
* **Route:** `GET /api/v1/quizzes/:id`
* **Access:** Enrolled Student
* **Security:** `correctAnswers` and `explanation` are strictly stripped from student payloads.

### 5.3 Start Quiz Attempt
* **Route:** `POST /api/v1/quizzes/:quizId/attempts`
* **Access:** Enrolled Student (Enforces remaining attempts and starts attempt timer).

### 5.4 Autosave Draft Answers
* **Route:** `PUT /api/v1/attempts/:attemptId/answers`
* **Access:** Attempt Owner (Student)
* **Request Body:**
  ```json
  {
    "answers": [
      { "questionId": "uuid", "submittedAnswer": "Option A" }
    ]
  }
  ```

### 5.5 Submit Quiz Attempt
* **Route:** `POST /api/v1/attempts/:attemptId/submit`
* **Access:** Attempt Owner
* **Behavior:** Validates submission within time limits, auto-grades against server answer keys, records score and percentage, updates attempt status to `EVALUATED`.

### 5.6 View Past Attempts & Results
* **Route:** `GET /api/v1/quizzes/:quizId/attempts`
* **Access:** Attempt Owner (Student) or Assigned Instructor

---

## 6. AI Academic Tutor (`/api/v1/ai`)

*Rate limit: 30 requests/minute per user. Server-side OpenAI provider integration with resilient offline pedagogical fallback.*

### 6.1 Multi-turn Academic Chat & Q&A
* **Route:** `POST /api/v1/ai/chat` (and `/api/v1/ai/qa`)
* **Access:** Authenticated
* **Request Body:**
  ```json
  {
    "message": "Explain the difference between assertive and aggressive communication.",
    "courseId": "optional-uuid",
    "lessonId": "optional-uuid",
    "conversationId": "optional-uuid"
  }
  ```
* **Academic Integrity Guardrail:** Direct attempts to request quiz/exam answers trigger an academic integrity notice redirecting the user to conceptual mastery.

### 6.2 Concept Explanation
* **Route:** `POST /api/v1/ai/explain`
* **Request Body:** `{ "concept": "BATNA in negotiation" }`
* **Response:** Structured JSON with `definition`, `workplaceExample`, and `keyTakeaways`.

### 6.3 Content Summarization
* **Route:** `POST /api/v1/ai/summarize`
* **Request Body:** `{ "lessonId": "uuid" }` or `{ "content": "..." }`
* **Response:** Structured summary with core principles and recommended practice.

### 6.4 Practice Quiz Question Generation
* **Route:** `POST /api/v1/ai/generate-quiz`
* **Request Body:** `{ "topic": "Active Listening", "count": 3 }`
* **Response:** Formative practice questions flagged with `isPractice: true` (not recorded in official graded gradebooks).

### 6.5 Conversation History
* **Route:** `GET /api/v1/ai/conversations` (List user conversations)
* **Route:** `GET /api/v1/ai/conversations/:id` (Retrieve full message transcript)
* **Route:** `DELETE /api/v1/ai/conversations/:id` (Delete conversation)

---

## 7. Dashboards & Progress Analytics

### 7.1 Student Dashboard & Progress Summary
* **Route:** `GET /api/v1/student/dashboard`
* **Route:** `GET /api/v1/student/progress`
* **Access:** `STUDENT`
* **Metrics:** Active enrollments, completed courses, total lessons completed, average quiz scores, and course-by-course breakdown.

### 7.2 Instructor Dashboard & Learner Oversight
* **Route:** `GET /api/v1/instructor/dashboard`
* **Route:** `GET /api/v1/instructor/courses/:courseId/students`
* **Access:** `INSTRUCTOR`
* **Metrics:** Assigned courses, enrolled students count, completion rates, quiz score averages, and identification of at-risk learners.

### 7.3 Administrator Oversight & Reporting
* **Route:** `GET /api/v1/admin/dashboard`
* **Route:** `GET /api/v1/admin/reports/enrollments`
* **Route:** `GET /api/v1/admin/reports/completions`
* **Route:** `GET /api/v1/admin/reports/assessments`
* **Access:** `ADMIN`

---

## 8. Administrative User Directory & Governance (`/api/v1/admin`)

### 8.1 List Users
* **Route:** `GET /api/v1/admin/users?page=1&limit=10&role=STUDENT&status=ACTIVE&search=Smith`
* **Access:** `ADMIN` (Clamped pagination: max 100)

### 8.2 Update User Role
* **Route:** `PATCH /api/v1/admin/users/:id/role`
* **Access:** `ADMIN`
* **Request Body:** `{ "role": "INSTRUCTOR" }`
* **Security Guard:** Self-demotion is strictly blocked.

### 8.3 Update Account Status
* **Route:** `PATCH /api/v1/admin/users/:id/status`
* **Access:** `ADMIN`
* **Request Body:** `{ "status": "SUSPENDED", "reason": "Terms violation" }`
* **Security Guard:** Self-suspension is strictly blocked.

### 8.4 Audit Logs
* **Route:** `GET /api/v1/admin/audit-logs?page=1&limit=20`
* **Access:** `ADMIN`

---

## 9. Universal Notifications (`/api/v1/notifications`)

* **Route:** `GET /api/v1/notifications` (List user notifications)
* **Route:** `PATCH /api/v1/notifications/:id/read` (Mark single notification as read)
* **Route:** `POST /api/v1/notifications/read-all` (Mark all notifications as read)

---

## 10. Health & Diagnostics (`/health`, `/api/health`, `/api/v1/health`)

* **Route:** `GET /health`, `GET /api/health`, `GET /api/v1/health`
* **Access:** Public (Used by Docker, Kubernetes, AWS ALB, Nginx)
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "status": "healthy",
      "service": "tgl-lms-backend",
      "environment": "production",
      "uptime": 1284.5,
      "timestamp": "2026-10-14T19:40:00.000Z",
      "version": "1.0.0",
      "database": {
        "connected": true,
        "latencyMs": 4
      }
    }
  }
  ```
