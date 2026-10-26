#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/b2c-store/database}"
TIMESTAMP="${TIMESTAMP:-$(date +%Y%m%d-%H%M%S)}"
OUTPUT_FILE="$BACKUP_DIR/b2c-store-db-$TIMESTAMP.sql.gz"
TEMP_BACKUP_FILE=""
MYSQL_DEFAULTS_FILE=""
DUMP_STDERR_FILE=""

cleanup() {
  [[ -n "$TEMP_BACKUP_FILE" && -f "$TEMP_BACKUP_FILE" ]] && rm -f -- "$TEMP_BACKUP_FILE"
  [[ -n "$MYSQL_DEFAULTS_FILE" && -f "$MYSQL_DEFAULTS_FILE" ]] && rm -f -- "$MYSQL_DEFAULTS_FILE"
  [[ -n "$DUMP_STDERR_FILE" && -f "$DUMP_STDERR_FILE" ]] && rm -f -- "$DUMP_STDERR_FILE"
}

trap cleanup EXIT

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

need_command() {
  command -v "$1" >/dev/null 2>&1 || fail "$1 is required. Please install it first."
}

read_env_value() {
  node -e '
const fs = require("fs");
const file = process.argv[1];
const key = process.argv[2];
if (!fs.existsSync(file)) process.exit(2);
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const match = trimmed.match(new RegExp("^" + key + "\\s*=\\s*(.*)$"));
  if (!match) continue;
  let value = match[1].trim();
  if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'"'"'") && value.endsWith("'"'"'"))) {
    value = value.slice(1, -1);
  }
  process.stdout.write(value);
  process.exit(0);
}
process.exit(1);
' "$ENV_FILE" "$1"
}

need_command node
need_command mysqldump
need_command gzip
need_command grep
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

[[ -f "$ENV_FILE" ]] || fail "Missing env file: $ENV_FILE"
DATABASE_URL="$(read_env_value DATABASE_URL || true)"
[[ -n "$DATABASE_URL" ]] || fail "DATABASE_URL is missing in $ENV_FILE"

DB_FIELDS="$(
  node -e '
const url = new URL(process.argv[1]);
if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
if (!database) throw new Error("DATABASE_URL must include a database name");
const values = [
  url.hostname,
  url.port || "3306",
  decodeURIComponent(url.username),
  decodeURIComponent(url.password),
  database
];
process.stdout.write(values.join("\t"));
' "$DATABASE_URL"
)" || fail "Could not parse DATABASE_URL"

IFS=$'\t' read -r DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME <<< "$DB_FIELDS"
[[ -n "$DB_HOST" && -n "$DB_USER" && -n "$DB_NAME" ]] || fail "DATABASE_URL is missing host, user, or database"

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

TEMP_BACKUP_FILE="$(mktemp "$BACKUP_DIR/.b2c-store-db-$TIMESTAMP.XXXXXX.sql.gz")"
DUMP_STDERR_FILE="$(mktemp "$BACKUP_DIR/.b2c-store-db-$TIMESTAMP.XXXXXX.stderr.log")"
chmod 600 "$TEMP_BACKUP_FILE" "$DUMP_STDERR_FILE" 2>/dev/null || true

echo "Creating database backup for $DB_NAME at $OUTPUT_FILE"
if ! mysqldump \
  --defaults-extra-file="$MYSQL_DEFAULTS_FILE" \
  --no-tablespaces \
  --single-transaction \
  --quick \
  --default-character-set=utf8mb4 \
  --routines \
  --triggers \
  --events \
  "$DB_NAME" 2>"$DUMP_STDERR_FILE" | gzip -c > "$TEMP_BACKUP_FILE"; then
  if [[ -s "$DUMP_STDERR_FILE" ]]; then
    sed -E 's/(password=)[^[:space:]]+/\1********/Ig' "$DUMP_STDERR_FILE" >&2 || true
  fi
  fail "mysqldump or gzip failed. Unreliable backup was removed."
fi

if grep -Eiq "Error:|ERROR|Access denied|Unknown option|Got error" "$DUMP_STDERR_FILE"; then
  sed -E 's/(password=)[^[:space:]]+/\1********/Ig' "$DUMP_STDERR_FILE" >&2 || true
  fail "mysqldump reported an error. Unreliable backup was removed."
fi

if ! gzip -t "$TEMP_BACKUP_FILE"; then
  fail "gzip validation failed. Unreliable backup was removed."
fi

DUMP_TABLE_COUNT="$(gzip -cd "$TEMP_BACKUP_FILE" | grep -Ec '^CREATE TABLE `' || true)"
if [[ "$DUMP_TABLE_COUNT" -eq 0 ]]; then
  fail "Dump validation failed: no CREATE TABLE statements found."
fi

DB_TABLE_COUNT=""
if command -v mysql >/dev/null 2>&1; then
  DB_TABLE_COUNT="$(
    mysql \
      --defaults-extra-file="$MYSQL_DEFAULTS_FILE" \
      --batch \
      --skip-column-names \
      "$DB_NAME" \
      -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE';" \
      2>/dev/null || true
  )"
else
  echo "WARNING: mysql client is not available; skipping database table count comparison." >&2
fi

if [[ "$DB_TABLE_COUNT" =~ ^[0-9]+$ ]]; then
  if [[ "$DB_TABLE_COUNT" -gt 0 && "$DUMP_TABLE_COUNT" -eq 0 ]]; then
    fail "Dump validation failed: database has $DB_TABLE_COUNT tables but dump has none."
  fi
  if [[ "$DUMP_TABLE_COUNT" -lt "$DB_TABLE_COUNT" ]]; then
    fail "Dump validation failed: only $DUMP_TABLE_COUNT / $DB_TABLE_COUNT tables found."
  fi
  echo "Dump validation OK: $DUMP_TABLE_COUNT / $DB_TABLE_COUNT tables found"
elif [[ -n "$DB_TABLE_COUNT" ]]; then
  echo "WARNING: could not parse database table count; CREATE TABLE validation found $DUMP_TABLE_COUNT tables." >&2
else
  echo "WARNING: could not query information_schema; CREATE TABLE validation found $DUMP_TABLE_COUNT tables." >&2
fi

mv "$TEMP_BACKUP_FILE" "$OUTPUT_FILE"
TEMP_BACKUP_FILE=""

chmod 600 "$OUTPUT_FILE" 2>/dev/null || true
SIZE="$(du -h "$OUTPUT_FILE" | awk '{print $1}')"
echo "Database backup created: $OUTPUT_FILE ($SIZE)"
echo "BACKUP_FILE=$OUTPUT_FILE"
