#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

SITE=""
REF=""
APP_ROOT_OVERRIDE=""
DATA_ROOT_OVERRIDE=""
SKIP_BACKUP=false
ASSUME_YES=false
DRY_RUN=false
LOCK_DIR=""
PREVIOUS_COMMIT="unknown"
MIGRATIONS_STARTED=false
PM2_RESTARTED=false

usage() {
  cat <<'EOF'
Safely update one registered B2C site.

Usage:
  update-site.sh --site SITE [options]

Options:
  --ref REF            Branch, tag, or commit (default: origin/main)
  --app-root PATH      Compatibility override: PATH/SITE/app
  --data-root PATH     Compatibility override: PATH/SITE
  --skip-backup        Skip the pre-migration backup (not recommended)
  --yes                Accept the normal confirmation non-interactively
  --dry-run            Print the resolved site and update plan without changes
  -h, --help           Show this help

Production/client sites require typing UPDATE SITE unless --yes is explicitly used.
Database rollback is never automatic. PM2 restarts only after a successful build.
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required."; }
cleanup() { [[ -n "$LOCK_DIR" && -d "$LOCK_DIR" ]] && rmdir "$LOCK_DIR" 2>/dev/null || true; }
on_error() {
  local exit_code=$?
  if $PM2_RESTARTED; then
    echo "UPDATE FAILED for $SITE after PM2 restart. Inspect PM2 logs and the health endpoint immediately." >&2
  else
    echo "UPDATE FAILED for $SITE. The PM2 process was not restarted by the failed step." >&2
  fi
  echo "Previous code commit: $PREVIOUS_COMMIT" >&2
  if $MIGRATIONS_STARTED; then
    echo "Migrations may already be applied. Do not roll back the database automatically; inspect the backup and log first." >&2
  fi
  exit "$exit_code"
}
trap cleanup EXIT
trap on_error ERR

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --ref) REF="${2:-}"; shift 2 ;;
    --app-root) APP_ROOT_OVERRIDE="${2:-}"; shift 2 ;;
    --data-root) DATA_ROOT_OVERRIDE="${2:-}"; shift 2 ;;
    --skip-backup) SKIP_BACKUP=true; shift ;;
    --yes) ASSUME_YES=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

validate_registry_site "$SITE" || fail "--site is required and must be a safe lowercase site slug."
load_site_registry "$SITE" || exit 1
if [[ -n "$APP_ROOT_OVERRIDE" ]]; then
  [[ "$APP_ROOT_OVERRIDE" == /* ]] || fail "--app-root must be absolute."
  SITE_APP_DIR="$APP_ROOT_OVERRIDE/$SITE/app"
fi
if [[ -n "$DATA_ROOT_OVERRIDE" ]]; then
  [[ "$DATA_ROOT_OVERRIDE" == /* ]] || fail "--data-root must be absolute."
  SITE_DATA_DIR="$DATA_ROOT_OVERRIDE/$SITE"
fi
TARGET_REF="${REF:-origin/main}"
[[ -n "$TARGET_REF" && "$TARGET_REF" != -* && "$TARGET_REF" != *$'\n'* ]] || fail "Invalid --ref."

if [[ -d "$SITE_APP_DIR/.git" ]]; then
  PREVIOUS_COMMIT="$(git -C "$SITE_APP_DIR" rev-parse HEAD 2>/dev/null || echo unknown)"
fi

cat <<EOF
Site update plan
  site:       $SITE
  role:       $SITE_ROLE
  domain:     ${SITE_DOMAIN:-not recorded}
  app:        $SITE_APP_DIR
  data:       $SITE_DATA_DIR
  PM2:        $SITE_PM2_NAME
  port:       ${SITE_PORT:-not recorded}
  current:    $PREVIOUS_COMMIT
  target:     $TARGET_REF
  registry:   $SITE_REGISTRY_SOURCE
  backup:     $([[ "$SKIP_BACKUP" == true ]] && echo skipped || echo required)
EOF

if $DRY_RUN; then
  [[ -d "$SITE_APP_DIR/.git" ]] || echo "  note:       app repository is not present on this host; dry-run uses registered/default paths"
  echo "DRY RUN: no backup, fetch, checkout, install, migration, build, PM2 restart, or registry write will occur."
  exit 0
fi

[[ -d "$SITE_APP_DIR/.git" ]] || fail "Site repository not found: $SITE_APP_DIR"
[[ -f "$SITE_APP_DIR/.env" ]] || fail "Site env file not found: $SITE_APP_DIR/.env"
[[ -d "$SITE_DATA_DIR" ]] || fail "Site data directory not found: $SITE_DATA_DIR"
[[ -n "$SITE_PORT" ]] || fail "Site port is missing from the registry and could not be inferred."
for command_name in git pnpm pm2 curl ss; do need_command "$command_name"; done
[[ -z "$(git -C "$SITE_APP_DIR" status --porcelain)" ]] || fail "Working tree is not clean: $SITE_APP_DIR"

if pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
  if curl --fail --silent --head --max-time 5 "http://127.0.0.1:$SITE_PORT" >/dev/null; then
    echo "PM2 process and registered local port are reachable: $SITE_PM2_NAME -> 127.0.0.1:$SITE_PORT"
  else
    echo "WARNING: PM2 process exists but the registered port is not currently healthy; update will restart it after a successful build." >&2
  fi
elif ss -lntH | awk '{print $4}' | grep -Eq "(^|:)$SITE_PORT$"; then
  fail "PM2 process $SITE_PM2_NAME is missing, but port $SITE_PORT is already occupied."
else
  echo "PM2 process is missing and will be created on registered port $SITE_PORT after a successful build."
fi

if [[ "$SITE_ROLE" == "production" || "$SITE_ROLE" == "client" ]] && ! $ASSUME_YES; then
  [[ -t 0 ]] || fail "Production update requires a terminal to type the site name."
  read -r -p "Production site. Type 'UPDATE $SITE' to continue: " typed_site
  [[ "$typed_site" == "UPDATE $SITE" ]] || fail "Production confirmation did not match."
elif [[ "$SITE_ROLE" == "production" || "$SITE_ROLE" == "client" ]]; then
  echo "WARNING: --yes bypassed the typed production confirmation for $SITE." >&2
elif ! $ASSUME_YES; then
  [[ -t 0 ]] || fail "Use --yes for a non-interactive update."
  read -r -p "Update only $SITE? [y/N] " answer
  [[ "$answer" =~ ^[Yy]([Ee][Ss])?$ ]] || fail "Update cancelled."
fi

mkdir -p "$SITE_DATA_DIR/logs"
chmod 700 "$SITE_DATA_DIR/logs"
LOCK_DIR="$SITE_DATA_DIR/.update.lock"
mkdir "$LOCK_DIR" 2>/dev/null || fail "Another update appears active: $LOCK_DIR"
LOG_FILE="$SITE_DATA_DIR/logs/update-$(date -u +%Y%m%d-%H%M%S).log"
exec > >(tee -a "$LOG_FILE") 2>&1
printf 'started_at=%s\nsite=%s\nprevious_commit=%s\ntarget_ref=%s\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$SITE" "$PREVIOUS_COMMIT" "$TARGET_REF" \
  > "$SITE_DATA_DIR/logs/update-current.record"

if ! $SKIP_BACKUP; then
  BACKUP_SCRIPT="$SCRIPT_DIR/backup-client-site.sh"
  [[ -x "$BACKUP_SCRIPT" ]] || BACKUP_SCRIPT="$SITE_APP_DIR/scripts/client-sites/backup-client-site.sh"
  [[ -x "$BACKUP_SCRIPT" ]] || fail "Backup script not found."
  "$BACKUP_SCRIPT" --site "$SITE" --app-dir "$SITE_APP_DIR" --data-dir "$SITE_DATA_DIR"
else
  echo "WARNING: pre-migration backup was explicitly skipped." >&2
fi

git -C "$SITE_APP_DIR" fetch origin --tags --prune
RESOLVED_REF="$TARGET_REF"
if [[ "$TARGET_REF" != */* ]] && git -C "$SITE_APP_DIR" rev-parse --verify "origin/$TARGET_REF^{commit}" >/dev/null 2>&1; then
  RESOLVED_REF="origin/$TARGET_REF"
fi
TARGET_COMMIT="$(git -C "$SITE_APP_DIR" rev-parse --verify "$RESOLVED_REF^{commit}")" \
  || fail "Target ref does not exist after fetch: $TARGET_REF"
git -C "$SITE_APP_DIR" checkout --detach "$TARGET_COMMIT"

(
  cd "$SITE_APP_DIR"
  pnpm install --frozen-lockfile
  pnpm exec prisma generate
)
MIGRATIONS_STARTED=true
(
  cd "$SITE_APP_DIR"
  pnpm exec prisma migrate deploy
  NODE_OPTIONS="${NODE_BUILD_OPTIONS:---max-old-space-size=4096}" pnpm build
)

NEXT_BIN="$SITE_APP_DIR/node_modules/next/dist/bin/next"
[[ -f "$NEXT_BIN" ]] || fail "Next.js executable not found after build: $NEXT_BIN"
if pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
  pm2 restart "$SITE_PM2_NAME" --update-env
else
  pm2 start "$NEXT_BIN" --name "$SITE_PM2_NAME" --cwd "$SITE_APP_DIR" -- start -H 127.0.0.1 -p "$SITE_PORT"
fi
PM2_RESTARTED=true
pm2 save

HEALTH_URL="http://127.0.0.1:$SITE_PORT"
curl --fail --silent --show-error --head --retry 5 --retry-delay 2 "$HEALTH_URL" >/dev/null \
  || fail "PM2 restarted, but local health check failed: $HEALTH_URL"

CURRENT_COMMIT="$(git -C "$SITE_APP_DIR" rev-parse HEAD)"
write_site_registry "$SITE" "$SITE_ROLE" "$SITE_DOMAIN" "$SITE_APP_DIR" "$SITE_DATA_DIR" "$SITE_PM2_NAME" "$SITE_PORT" "$TARGET_REF" >/dev/null
printf 'completed_at=%s\ncurrent_commit=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$CURRENT_COMMIT" \
  >> "$SITE_DATA_DIR/logs/update-current.record"

echo "Update completed: $SITE -> $CURRENT_COMMIT"
echo "Health check passed: $HEALTH_URL"
echo "Log: $LOG_FILE"
echo "Brand/domain audit: $SCRIPT_DIR/audit-site.sh --site $SITE"
