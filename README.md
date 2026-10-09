# AI-Powered Learning Management System (LMS) for Employability Skills Development

**Client Organization**: Thakral Global Learning (TGL)  
**Academic Reference**: Final Year Project — BSc (Honours) in Computer Science  
**Author**: Wanniarachchillage Chathushi Dilhari Jayarathna (Supervisor: Mr. Suryanto)  

---

## 1. Project Overview

The TGL AI-Powered LMS is a modern, secure, and accessible web-based platform tailored for Employability Skills Development Programmes (ESDP), corporate training, and vocational education.

The system centralizes training programmes, course curricula, multimedia learning resources, assessments with automated grading, and a course-aware AI academic assistant.

### Key Capabilities
* **Three Primary Roles**: Student, Instructor (Trainer), Administrator.
* **12 Comprehensive Screens**: Role dashboards, course catalogue, lesson player, timed quiz engine, progress tracking, and management portals.
* **Four Core AI Features**:
  1. Context-grounded Academic Q&A
  2. Concept Explanations with workplace scenarios and key takeaways
  3. Course and Lesson Summaries
  4. Dynamic Practice Quiz Generation
* **Academic Integrity Guardrails**: Server-side validation preventing the AI assistant from solving live or graded assessments.

---

## 2. Technology Stack

* **Frontend**: React 19, TypeScript (strict mode), Vite, Tailwind CSS, Lucide Icons.
* **Backend**: Node.js 22+, Express 4.x, TypeScript (strict mode).
* **Database & ORM**: PostgreSQL with Prisma ORM and versioned migrations.
* **API Style**: RESTful JSON API with versioning (`/api/v1/*`).
* **AI Service**: OpenAI API (`gpt-4o-mini`) accessed exclusively from the backend.
* **Testing**: Vitest, Supertest, React Testing Library, Playwright.
* **Security**: Helmet, CORS whitelisting, Bcrypt password hashing, JWT stateless authentication, Zod input validation.

---

## 3. Monorepo Directory Organization

```
tgl-lms/
├── docs/                      # Architectural, requirements, decision, and plan documentation
│   ├── PROJECT_REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── DECISIONS.md
├── database/                  # Schema specifications and migration guidelines
│   ├── SCHEMA.md
│   └── MIGRATIONS.md
├── backend/                   # Node.js + Express REST API
│   ├── src/
│   │   ├── config/            # Startup environment validation (Zod)
│   │   ├── app.ts             # Express application & middleware pipeline
│   │   └── server.ts          # Server bootstrap entrypoint
│   ├── tests/                 # Supertest & Vitest backend test suites
│   ├── tsconfig.json          # Strict TypeScript configuration
│   ├── package.json
│   └── .env.example
├── frontend/                  # React 19 + Vite Single Page Application
│   ├── src/
│   │   ├── test/              # Vitest test setup
│   │   ├── App.tsx            # Health dashboard & diagnostic interface
│   │   ├── App.test.tsx       # Component tests
│   │   ├── main.tsx           # React DOM root entrypoint
│   │   └── index.css          # Tailwind CSS styles
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   ├── tsconfig.json          # Strict TypeScript configuration
│   ├── package.json
│   └── .env.example
├── tests/                     # End-to-end testing documentation and setup
│   └── README.md
├── package.json               # Monorepo workspaces orchestrator
├── .gitignore
└── README.md
```

---

## 4. Prerequisites

* **Node.js**: `v20.x` or `v22.x` (Tested on `v24.20.0`)
* **npm**: `v10.x` or `v11.x` (Tested on `11.19.0`)
* **Git**: `2.x+`

---

## 5. Quickstart & Setup Commands

### Step 1: Install All Dependencies
Run from the repository root to install workspace dependencies for both `frontend` and `backend`:
```bash
npm install
```

### Step 2: Configure Environment Variables
Copy the provided `.env.example` templates in both workspaces:
```bash
# Backend environment setup
copy backend\.env.example backend\.env

# Frontend environment setup
copy frontend\.env.example frontend\.env
```

Review `backend/.env` to customize the `PORT` (default: `5000`), `CORS_ORIGIN` (default: `http://localhost:5173`), and other placeholders.

### Step 3: Run Development Servers
Start both servers concurrently using separate terminal tabs or dedicated npm workspace commands:

* **Backend REST API**:
  ```bash
  npm run dev:backend
  ```
  *Accessible at `http://localhost:5000`*  
  *Health check endpoint: `http://localhost:5000/api/v1/health`*

* **Frontend SPA**:
  ```bash
  npm run dev:frontend
  ```
  *Accessible at `http://localhost:5173`*

---

## 6. Monorepo Quality & Verification Scripts

Execute from the workspace root:

| Command | Action |
| :--- | :--- |
| `npm run typecheck` | Validates TypeScript strict mode across backend and frontend |
| `npm run lint` | Runs ESLint across all TypeScript source files |
| `npm run test` | Executes Vitest test suites in backend and frontend |
| `npm run test:backend` | Executes backend API health and endpoint tests |
| `npm run test:frontend` | Executes frontend component and rendering tests |
| `npm run build` | Compiles backend TypeScript and builds frontend Vite production bundle |

---

## 7. Security & Guardrail Standards

1. **No Client-Side Secrets**: All third-party AI keys and database URLs remain on the server.
2. **Environment Validation**: Startup will cleanly fail if required configuration variables fail Zod validation.
3. **Assessment Integrity**: Correct answers are omitted from student payloads and verified exclusively server-side.
4. **Academic AI Guardrails**: Backend prompts enforce strict ethical and curriculum boundaries.
