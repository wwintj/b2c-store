#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/b2c-store/uploads}"
TIMESTAMP="${TIMESTAMP:-$(date +%Y%m%d-%H%M%S)}"
OUTPUT_FILE="$BACKUP_DIR/b2c-store-uploads-$TIMESTAMP.tar.gz"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

warn() {
  echo "WARNING: $*" >&2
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
need_command tar
need_command gzip
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

UPLOAD_BASE_DIR_VALUE=""
if [[ -f "$ENV_FILE" ]]; then
  UPLOAD_BASE_DIR_VALUE="$(read_env_value UPLOAD_BASE_DIR || true)"
fi

CANDIDATES=()
[[ -n "${UPLOAD_DIR:-}" ]] && CANDIDATES+=("$UPLOAD_DIR")
[[ -n "$UPLOAD_BASE_DIR_VALUE" ]] && CANDIDATES+=("$UPLOAD_BASE_DIR_VALUE/uploads" "$UPLOAD_BASE_DIR_VALUE")
CANDIDATES+=("/var/lib/b2c-store/uploads" "/var/lib/b2c-store")

SOURCE_DIR=""
for candidate in "${CANDIDATES[@]}"; do
  if [[ -d "$candidate" ]]; then
    SOURCE_DIR="$candidate"
    break
  fi
done

if [[ -z "$SOURCE_DIR" ]]; then
  warn "No uploads directory found. Checked: ${CANDIDATES[*]}"
  echo "BACKUP_FILE="
  exit 0
fi

RELATIVE_SOURCE="${SOURCE_DIR#/}"
echo "Creating uploads backup from $SOURCE_DIR at $OUTPUT_FILE"
tar \
  --exclude="node_modules" \
  --exclude=".next" \
  --exclude=".git" \
  -C / \
  -czf "$OUTPUT_FILE" \
  "$RELATIVE_SOURCE"

chmod 600 "$OUTPUT_FILE" 2>/dev/null || true
SIZE="$(du -h "$OUTPUT_FILE" | awk '{print $1}')"
echo "Uploads backup created: $OUTPUT_FILE ($SIZE)"
echo "BACKUP_FILE=$OUTPUT_FILE"
