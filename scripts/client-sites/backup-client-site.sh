#!/usr/bin/env bash
set -euo pipefail

SITE=""
DATABASE=""
APP_ROOT="/opt/b2c-sites"
DATA_ROOT="/var/lib/b2c-sites"
APP_DIR_OVERRIDE=""
DATA_DIR_OVERRIDE=""
DRY_RUN=false
MYSQL_DEFAULTS_FILE=""
TEMP_DUMP=""

usage() {
  cat <<'EOF'
Create a portable backup of one independent client site.

Usage:
  backup-client-site.sh --site SITE [options]

Options:
  --database NAME     Expected database name (validated against DATABASE_URL)
  --app-root PATH     Application root (default: /opt/b2c-sites)
  --data-root PATH    Data root (default: /var/lib/b2c-sites)
  --app-dir PATH      Explicit app directory (overrides --app-root)
  --data-dir PATH     Explicit data directory (overrides --data-root)
  --dry-run           Validate paths and print the planned backup
  -h, --help          Show this help

Database credentials are read from the site's untracked .env and passed through a
temporary mode-600 MySQL defaults file. Secrets are never printed or stored in the manifest.
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required. Install it before continuing."; }
cleanup() {
  if [[ -n "${MYSQL_DEFAULTS_FILE:-}" && -f "$MYSQL_DEFAULTS_FILE" ]]; then
    rm -f "$MYSQL_DEFAULTS_FILE" || true
  fi
  if [[ -n "${TEMP_DUMP:-}" && -f "$TEMP_DUMP" ]]; then
    rm -f "$TEMP_DUMP" || true
  fi
  return 0
}
trap cleanup EXIT

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --database) DATABASE="${2:-}"; shift 2 ;;
    --app-root) APP_ROOT="${2:-}"; shift 2 ;;
    --data-root) DATA_ROOT="${2:-}"; shift 2 ;;
    --app-dir) APP_DIR_OVERRIDE="${2:-}"; shift 2 ;;
    --data-dir) DATA_DIR_OVERRIDE="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

[[ "$SITE" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || fail "Invalid --site."
APP_DIR="${APP_DIR_OVERRIDE:-$APP_ROOT/$SITE/app}"
DATA_DIR="${DATA_DIR_OVERRIDE:-$DATA_ROOT/$SITE}"
[[ "$APP_DIR" == /* && "$APP_DIR" != "/" ]] || fail "App directory must be an absolute, non-root path."
[[ "$DATA_DIR" == /* && "$DATA_DIR" != "/" ]] || fail "Data directory must be an absolute, non-root path."
ENV_FILE="$APP_DIR/.env"
[[ -f "$ENV_FILE" ]] || fail "Missing client env file: $ENV_FILE"
[[ -d "$DATA_DIR/uploads" ]] || fail "Missing uploads directory: $DATA_DIR/uploads"
[[ -d "$DATA_DIR/private" ]] || fail "Missing private directory: $DATA_DIR/private"
need_command node

DB_FIELDS="$(node - "$ENV_FILE" <<'NODE'
const fs = require("fs");
const file = process.argv[2];
const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((item) => /^\s*DATABASE_URL\s*=/.test(item));
if (!line) throw new Error("DATABASE_URL is missing");
let value = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim();
if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
const url = new URL(value);
if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
if (!database) throw new Error("DATABASE_URL must include a database");
process.stdout.write([url.hostname, url.port || "3306", decodeURIComponent(url.username), decodeURIComponent(url.password), database].join("\t"));
NODE
)" || fail "Could not parse DATABASE_URL from $ENV_FILE"
IFS=$'\t' read -r DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME <<< "$DB_FIELDS"
[[ -n "$DB_HOST" && -n "$DB_USER" && -n "$DB_NAME" ]] || fail "DATABASE_URL is missing host, user, or database."
[[ -z "$DATABASE" || "$DATABASE" == "$DB_NAME" ]] || fail "--database ($DATABASE) does not match the site's DATABASE_URL ($DB_NAME)."

TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP_DIR="$DATA_DIR/backups/$TIMESTAMP"
APP_COMMIT="$(git -C "$APP_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
echo "Backup plan: site=$SITE database=$DB_NAME destination=$BACKUP_DIR commit=$APP_COMMIT"
if $DRY_RUN; then echo "DRY RUN: no database dump, archive, env copy, or manifest will be created."; exit 0; fi
for command in mysqldump gzip tar git; do need_command "$command"; done

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
# Quote the password: an unquoted "#" starts a comment in MySQL option files.
ESCAPED_DB_PASSWORD="${DB_PASSWORD//\\/\\\\}"
ESCAPED_DB_PASSWORD="${ESCAPED_DB_PASSWORD//\"/\\\"}"
MYSQL_DEFAULTS_FILE="$(mktemp)"
chmod 600 "$MYSQL_DEFAULTS_FILE"
cat > "$MYSQL_DEFAULTS_FILE" <<EOF
[client]
user=$DB_USER
password="$ESCAPED_DB_PASSWORD"
host=$DB_HOST
port=$DB_PORT
default-character-set=utf8mb4
EOF

TEMP_DUMP="$BACKUP_DIR/.database.sql.gz.tmp"
echo "Exporting MySQL database..."
mysqldump --defaults-extra-file="$MYSQL_DEFAULTS_FILE" --no-tablespaces --single-transaction --quick --default-character-set=utf8mb4 --routines --triggers --events "$DB_NAME" | gzip -c > "$TEMP_DUMP"
gzip -t "$TEMP_DUMP" || fail "Database gzip validation failed."
TABLE_COUNT="$(gzip -cd "$TEMP_DUMP" | grep -Ec '^CREATE TABLE `' || true)"
(( TABLE_COUNT > 0 )) || fail "Database dump validation failed: no tables found."
mv "$TEMP_DUMP" "$BACKUP_DIR/database.sql.gz"
TEMP_DUMP=""

echo "Archiving uploads and private files..."
tar -C "$DATA_DIR" -czf "$BACKUP_DIR/uploads.tar.gz" uploads
tar -C "$DATA_DIR" -czf "$BACKUP_DIR/private.tar.gz" private
install -m 600 "$ENV_FILE" "$BACKUP_DIR/site.env"

cat > "$BACKUP_DIR/manifest.txt" <<EOF
site=$SITE
database=$DB_NAME
timestamp_utc=$TIMESTAMP
app_commit=$APP_COMMIT
database_tables=$TABLE_COUNT
files=database.sql.gz,uploads.tar.gz,private.tar.gz,site.env
EOF
chmod 600 "$BACKUP_DIR"/*
echo "Backup completed: $BACKUP_DIR"
