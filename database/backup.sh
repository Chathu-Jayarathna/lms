#!/usr/bin/env bash
# ==============================================================================
# Thakral Global Learning (TGL) LMS - Automated PostgreSQL Backup Script
# Usage: ./backup.sh [destination_directory]
# ==============================================================================

set -euo pipefail

DEST_DIR="${1:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${DEST_DIR}/tgl_lms_backup_${TIMESTAMP}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

mkdir -p "${DEST_DIR}"

echo "=============================================================================="
echo "  Starting PostgreSQL Logical Database Backup"
echo "  Timestamp: ${TIMESTAMP}"
echo "  Destination: ${BACKUP_FILE}"
echo "=============================================================================="

# Ensure pg_dump is available
if ! command -v pg_dump &> /dev/null; then
  echo "[ERROR] pg_dump utility not found. Please install postgresql-client." >&2
  exit 1
fi

# DATABASE_URL parsing or fallback to environment variables
if [ -z "${DATABASE_URL:-}" ]; then
  DB_HOST="${DB_HOST:-localhost}"
  DB_PORT="${DB_PORT:-5432}"
  DB_USER="${POSTGRES_USER:-lms_user}"
  DB_NAME="${POSTGRES_DB:-tgl_lms}"
  export PGPASSWORD="${POSTGRES_PASSWORD:-}"
  
  echo "Connecting to ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME}..."
  pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -F c -b -v -f "${BACKUP_FILE}"
else
  echo "Using DATABASE_URL connection string..."
  pg_dump "${DATABASE_URL}" -F c -b -v -f "${BACKUP_FILE}"
fi

# Generate SHA256 integrity checksum
if command -v sha256sum &> /dev/null; then
  sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
  echo "Integrity SHA256 checksum saved to ${CHECKSUM_FILE}"
fi

FILE_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "=============================================================================="
echo "  [SUCCESS] Backup completed successfully."
echo "  File: ${BACKUP_FILE} (${FILE_SIZE})"
echo "=============================================================================="
