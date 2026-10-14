#!/usr/bin/env bash
# ==============================================================================
# Thakral Global Learning (TGL) LMS - PostgreSQL Database Restore Script
# Usage: ./restore.sh <path_to_backup_file.dump>
# ==============================================================================

set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path_to_backup_file.dump>"
  exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "[ERROR] Backup file '${BACKUP_FILE}' does not exist." >&2
  exit 1
fi

# Verify SHA256 checksum if present
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [ -f "${CHECKSUM_FILE}" ] && command -v sha256sum &> /dev/null; then
  echo "Verifying SHA256 checksum against ${CHECKSUM_FILE}..."
  sha256sum -c "${CHECKSUM_FILE}"
  echo "Checksum verified."
fi

echo "=============================================================================="
echo "  WARNING: RESTORING WILL OVERWRITE EXISTING DATA IN TARGET DATABASE"
echo "  Target File: ${BACKUP_FILE}"
echo "=============================================================================="

# Ensure pg_restore is available
if ! command -v pg_restore &> /dev/null; then
  echo "[ERROR] pg_restore utility not found. Please install postgresql-client." >&2
  exit 1
fi

if [ -z "${DATABASE_URL:-}" ]; then
  DB_HOST="${DB_HOST:-localhost}"
  DB_PORT="${DB_PORT:-5432}"
  DB_USER="${POSTGRES_USER:-lms_user}"
  DB_NAME="${POSTGRES_DB:-tgl_lms}"
  export PGPASSWORD="${POSTGRES_PASSWORD:-}"

  echo "Restoring into ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME}..."
  pg_restore -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists -v "${BACKUP_FILE}"
else
  echo "Restoring into database using DATABASE_URL..."
  pg_restore -d "${DATABASE_URL}" --clean --if-exists -v "${BACKUP_FILE}"
fi

echo "=============================================================================="
echo "  [SUCCESS] Database restore completed successfully."
echo "=============================================================================="
