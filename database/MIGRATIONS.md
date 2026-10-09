# Database Migration & Seeding Guide

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client**: Thakral Global Learning (TGL)  
**ORM Tool**: Prisma  

---

## 1. Migration Strategy & Principles

1. **Versioned Migrations Only**:
   * All structural database modifications must be recorded as version-controlled migration files in `backend/prisma/migrations`.
   * Manual or ad-hoc SQL changes in production are strictly forbidden.
2. **Deterministic Seed Data**:
   * The database must be seedable via `npx prisma db seed` to establish standard roles (Student, Instructor, Admin), standard training programmes, sample courses, and realistic quiz questions.
3. **Data Loss Prevention**:
   * Destructive migrations (e.g. dropping columns or tables) require explicit review and migration step scripting to avoid data loss.

---

## 2. Standard Prisma CLI Commands

### 2.1 Generating Prisma Client
Regenerates the TypeScript Prisma client whenever the schema file changes:
```bash
cd backend
npx prisma generate
```

### 2.2 Creating and Applying Migrations (Development)
Creates a new migration file and applies it to the active development database:
```bash
cd backend
npx prisma migrate dev --name <descriptive_migration_name>
```

### 2.3 Applying Migrations in Production / CI
Applies pending migrations without generating new ones:
```bash
cd backend
npx prisma migrate deploy
```

### 2.4 Seeding the Database
Populates initial test accounts and course curriculum data:
```bash
cd backend
npx prisma db seed
```

### 2.5 Inspecting Data (Prisma Studio)
Opens an interactive visual database browser:
```bash
cd backend
npx prisma studio
```

---

## 3. Standard Seed Accounts
When seeded, the following initial accounts are provisioned with secure bcrypt-hashed passwords:

| Role | Email | Default Password | Purpose |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@tgl.edu` | `AdminPass123!` | System configuration, user management |
| **Instructor** | `trainer@tgl.edu` | `TrainerPass123!` | Course management, quiz authoring |
| **Student** | `student@tgl.edu` | `StudentPass123!` | Course enrollment, quizzes, AI assistant |
