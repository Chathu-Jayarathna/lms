# End-to-End (E2E) Test Suite

## TGL AI-Powered LMS
This directory contains end-to-end tests orchestrating full user flows across the React frontend and Express REST API backend using Playwright.

### Directory Structure
```
tests/
  ├── e2e/
  │   ├── smoke.spec.ts          # Core availability and health check smoke tests
  │   ├── auth.spec.ts           # Login, registration, role dashboard redirects
  │   ├── courses.spec.ts        # Course catalogue, enrollment, lesson navigation
  │   ├── quizzes.spec.ts        # Timed quiz taking, auto-grading results
  │   └── ai-assistant.spec.ts   # Academic Q&A drawer interaction & guardrails
  └── README.md
```

### Running E2E Tests
```bash
# Ensure both frontend and backend development servers are running:
npm run dev:backend
npm run dev:frontend

# Execute Playwright test suite
npx playwright test
```
