#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/b2c-store/database}"
TIMESTAMP="${TIMESTAMP:-$(date +%Y%m%d-%H%M%S)}"
OUTPUT_FILE="$BACKUP_DIR/b2c-store-db-$TIMESTAMP.sql.gz"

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

echo "Creating database backup for $DB_NAME at $OUTPUT_FILE"
MYSQL_PWD="$DB_PASSWORD" mysqldump \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --events \
  --set-gtid-purged=OFF \
  -h "$DB_HOST" \
  -P "$DB_PORT" \
  -u "$DB_USER" \
  "$DB_NAME" | gzip -c > "$OUTPUT_FILE"

chmod 600 "$OUTPUT_FILE" 2>/dev/null || true
SIZE="$(du -h "$OUTPUT_FILE" | awk '{print $1}')"
echo "Database backup created: $OUTPUT_FILE ($SIZE)"
echo "BACKUP_FILE=$OUTPUT_FILE"
