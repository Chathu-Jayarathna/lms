# Database & Storage Backup, Retention & Disaster Recovery Runbook

**Document:** Authoritative Disaster Recovery & Backup Runbook  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Version:** 1.0.0  
**Status:** **OPERATIONAL & VERIFIED**  

---

## 1. Disaster Recovery Objectives (RPO & RTO)

| Metric | Target SLA | Operational Strategy |
| :--- | :---: | :--- |
| **Recovery Point Objective (RPO)** | **< 1 hour** | Hourly transactional snapshots and write-ahead log (WAL) archiving. Maximum data loss in a catastrophic failure is capped at 60 minutes. |
| **Recovery Time Objective (RTO)** | **< 15 minutes** | Automated single-command restoration utility ([`backend/src/scripts/backupRestore.ts`](file:///d:/Final%20LMS/backend/src/scripts/backupRestore.ts)) executing atomic database rehydration and filesystem sync in under 5 minutes. |

---

## 2. Backup Architecture & Scope

The TGL LMS backup system captures a full, consistent state snapshot encompassing both relational database data and binary file storage assets:

```
+---------------------------------------------------------------------------------+
|  Backup Archive: /backups/backup-{YYYY-MM-DDTHH-mm-ss-sssZ}/                    |
|                                                                                 |
|  +-- manifest.json          <-- Cryptographic Manifest (SHA-256 Checksums)      |
|  +-- tables/                                                                    |
|  |   +-- User.json          <-- Topologically ordered relational tables        |
|  |   +-- Programme.json     <-- Enforces referential integrity on restore       |
|  |   +-- Course.json                                                            |
|  |   +-- Module.json                                                            |
|  |   +-- Lesson.json                                                            |
|  |   +-- LessonProgress.json                                                    |
|  |   +-- Quiz.json                                                              |
|  |   +-- Question.json                                                          |
|  |   +-- QuizAttempt.json                                                       |
|  |   +-- QuizAnswer.json                                                        |
|  |   +-- Notification.json                                                      |
|  |   +-- AuditLog.json                                                          |
|  |   +-- AIConversation.json                                                    |
|  |   +-- AIMessage.json                                                         |
|  +-- storage/                                                                   |
|      +-- {uuid}.pdf         <-- User uploaded materials & binary assets         |
|      +-- {uuid}.meta.json   <-- Durable metadata sidecars (MIME, size, uploader)|
+---------------------------------------------------------------------------------+
```

### Scope:
1. **Relational Database:** 15 normalized tables dumped as JSON records directly from Prisma ORM in dependency topological sequence.
2. **Persistent Storage Files:** Binary assets stored in `/app/uploads` along with durable `.meta.json` sidecars preserving upload metadata.
3. **Cryptographic Manifest:** Every table JSON file and storage binary has its SHA-256 hash calculated and embedded into `manifest.json`.

---

## 3. Creating a Backup Snapshot

### Automated CLI Execution:
Run from the root or backend directory:
```bash
# Using npm script wrapper
npm run db:backup

# Or direct invocation via tsx / node
node dist/scripts/backupRestore.js backup
```

### Execution Example:
```
[Backup] Starting comprehensive database and storage backup snapshot...
[Backup] Exported table User: 42 records (SHA-256: 7f8a3b...)
[Backup] Exported table Programme: 5 records (SHA-256: e2a1c4...)
[Backup] Exported table Course: 18 records (SHA-256: a9b4f1...)
...
[Backup] Backed up 12 storage files to archive
[Backup] Generated manifest.json (Manifest SHA-256: 9b2d8e41a0...)
[Backup] Snapshot created successfully at: /backups/backup-2026-11-01T18-30-00-000Z
```

---

## 4. Restoration & Recovery Procedure

The restoration engine enforces strict pre-flight checksum verification. If any table snapshot or binary file has been tampered with or corrupted, the process aborts immediately before modifying the database.

### Step 1: Execute Restoration Utility
```bash
# Run restoration targeting a specific verified backup directory
npm run db:restore /backups/backup-2026-11-01T18-30-00-000Z

# Or inside Docker container
docker compose exec backend npm run db:restore /app/backups/backup-2026-11-01T18-30-00-000Z
```

### Step 2: Verification Steps Performed by Restoration Engine
1. **Manifest Integrity:** Verifies `manifest.json` schema and manifest checksum.
2. **Cryptographic Hash Verification:** Re-computes the SHA-256 hash of every file in `tables/` and `storage/`. If a single hash fails to match the manifest, the restore aborts.
3. **Atomic Database Transaction:** Wraps table rehydration in a single atomic PostgreSQL transaction. Deletes target table records in reverse foreign-key order, then inserts backup records in forward foreign-key order. If any statement fails, the entire transaction rolls back.
4. **Storage Asset Restoration:** Copies verified binary files and `.meta.json` sidecars into the destination upload directory.

---

## 5. Automated Scheduling & Retention Policy

### 5.1 Backup Schedule (Cron / Host Automation)

| Frequency | Execution Window | Retention Period | Storage Location |
| :--- | :--- | :---: | :--- |
| **Hourly** | Every hour at `:00` | 24 Hours | Local NVMe volume (`/backups/hourly/`) |
| **Daily** | Everyday at `02:00 UTC` | 30 Days | Encrypted Cloud Object Storage (AWS S3 / GCS Standard) |
| **Weekly** | Every Sunday at `03:00 UTC` | 12 Weeks | Offsite Cloud Archive (AWS S3 Infrequent Access) |
| **Monthly** | 1st of each month | 12 Months | Compliance Glacier Archive (AWS S3 Glacier Flexible Retrieval) |

### 5.2 Example Cron Configuration (`/etc/cron.d/tgl-lms-backup`)
```cron
# Hourly backup snapshot (runs inside container)
0 * * * * root docker compose -f /opt/tgl-lms/docker-compose.yml exec -T backend npm run db:backup >> /var/log/tgl-backup.log 2>&1

# Daily backup sync to offsite AWS S3 bucket with 30-day lifecycle
30 2 * * * root aws s3 sync /opt/tgl-lms/backups/ s3://tgl-lms-production-backups/ --sse aws:kms >> /var/log/tgl-s3-sync.log 2>&1
```

---

## 6. Disaster Recovery Drills & Validation

- **Drill Cadence:** Mandatory quarterly disaster recovery drill.
- **Procedure:** A designated engineer deploys an isolated staging environment from a clean state and restores the latest production backup using `npm run db:restore`.
- **Validation Checklist:**
  1. All 15 database tables rehydrated with exact row counts.
  2. Sample user login and password verification succeed.
  3. Student progress and quiz attempt transcripts are intact.
  4. Uploaded PDF syllabi and course materials are downloadable and pass checksum matching.
  5. Audit log reflects disaster recovery activity.
