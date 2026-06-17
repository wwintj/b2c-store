#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/b2c-store}"
FULL_DIR="$BACKUP_ROOT/full"
LOG_DIR="$BACKUP_ROOT/logs"
TIMESTAMP="${TIMESTAMP:-$(date +%Y%m%d-%H%M%S)}"
MANIFEST="$FULL_DIR/b2c-store-backup-$TIMESTAMP.manifest.txt"
PM2_APP="${PM2_APP:-b2c-store}"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

capture_backup_file() {
  awk -F= '/^BACKUP_FILE=/{value=$2} END{print value}'
}

mkdir -p "$FULL_DIR" "$LOG_DIR"
chmod 700 "$BACKUP_ROOT" "$FULL_DIR" "$LOG_DIR" 2>/dev/null || true

cd "$APP_DIR"

echo "Running database backup..."
DB_LOG="$LOG_DIR/database-backup-$TIMESTAMP.log"
bash deploy/backup-database.sh | tee "$DB_LOG"
DB_BACKUP_FILE="$(capture_backup_file < "$DB_LOG")"
[[ -n "$DB_BACKUP_FILE" ]] || fail "Database backup did not produce a backup file"

echo "Running uploads backup..."
UPLOADS_LOG="$LOG_DIR/uploads-backup-$TIMESTAMP.log"
bash deploy/backup-uploads.sh | tee "$UPLOADS_LOG"
UPLOADS_BACKUP_FILE="$(capture_backup_file < "$UPLOADS_LOG")"

GIT_COMMIT="$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")"
NODE_VERSION="$(node --version 2>/dev/null || echo "not available")"
PNPM_VERSION="$(pnpm --version 2>/dev/null || echo "not available")"
PM2_STATUS="$(pm2 describe "$PM2_APP" 2>/dev/null | sed -n '1,80p' || echo "pm2 app not found")"

cat > "$MANIFEST" <<EOF
Backup time: $(date -u +"%Y-%m-%dT%H:%M:%SZ")
Git commit: $GIT_COMMIT
Database backup file: $DB_BACKUP_FILE
Uploads backup file: ${UPLOADS_BACKUP_FILE:-not created}
App directory: $APP_DIR
PM2 app: $PM2_APP
Node version: $NODE_VERSION
pnpm version: $PNPM_VERSION

PM2 status:
$PM2_STATUS
EOF

chmod 600 "$MANIFEST" 2>/dev/null || true
echo "Full backup manifest created: $MANIFEST"
echo "BACKUP_MANIFEST=$MANIFEST"
