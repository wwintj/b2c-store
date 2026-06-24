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
RUN_AUDIT=false
STRICT_BRAND=false
INIT_BRAND=false
FORCE_INIT_BRAND=false
FORBIDDEN_DOMAINS=()
LOCK_DIR=""
LOG_FILE=""
RECORD_FILE=""
PREVIOUS_COMMIT="unknown"
TARGET_COMMIT="unknown"
FINAL_COMMIT="unknown"
CURRENT_STEP="preflight"
CURRENT_COMMAND=""
STEP_NUMBER=0
MIGRATIONS_STARTED=false
PM2_RESTARTED=false
UPDATE_ACTIVE=false
FAILURE_REPORTED=false

usage() {
  cat <<'EOF'
Safely update one registered B2C site with step-level logs and optional audit.

Usage:
  update-site.sh --site SITE [options]

Options:
  --ref REF                    Branch, tag, or commit (default: origin/main)
  --app-root PATH              Compatibility override: PATH/SITE/app
  --data-root PATH             Compatibility override: PATH/SITE
  --skip-backup                Skip the pre-migration backup (not recommended)
  --audit                      Run audit-site.sh after a healthy restart
  --strict-brand               Enable strict brand audit (implies --audit)
  --forbidden-domain DOMAIN    Add an audit forbidden domain; repeatable (implies --audit)
  --init-brand                 Idempotently create missing brand settings after update
  --force-init-brand           Replace listed brand settings after update (explicit only)
  --yes                        Accept the normal confirmation non-interactively
  --dry-run                    Print the resolved site and update plan without changes
  -h, --help                   Show this help

Production/client sites require typing UPDATE SITE unless --yes is explicitly used.
Database rollback is never automatic. PM2 restarts only after install, Prisma, and build
steps succeed. Brand initialization never overwrites settings unless --force-init-brand
is explicitly supplied.
EOF
}

fail() {
  echo "ERROR: $*" >&2
  if $UPDATE_ACTIVE && ! $FAILURE_REPORTED; then
    CURRENT_COMMAND="${CURRENT_COMMAND:-validation}"
    report_failure 1
  fi
  exit 1
}

need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required."; }

cleanup() {
  [[ -n "$LOCK_DIR" && -d "$LOCK_DIR" ]] && rmdir "$LOCK_DIR" 2>/dev/null || true
}

append_record() {
  [[ -n "$RECORD_FILE" ]] || return 0
  printf '%s\n' "$*" >> "$RECORD_FILE"
}

report_failure() {
  local exit_code="${1:-1}"
  $FAILURE_REPORTED && return 0
  FAILURE_REPORTED=true
  append_record "failed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  append_record "failed_step=$CURRENT_STEP"
  append_record "failed_command=$CURRENT_COMMAND"
  append_record "exit_code=$exit_code"
  append_record "migrations_started=$MIGRATIONS_STARTED"
  append_record "pm2_restarted=$PM2_RESTARTED"
  append_record "log_file=$LOG_FILE"

  echo >&2
  echo "UPDATE FAILED for $SITE" >&2
  echo "Failed step: $CURRENT_STEP" >&2
  echo "Failed command: $CURRENT_COMMAND" >&2
  echo "Exit code: $exit_code" >&2
  echo "Previous code commit: $PREVIOUS_COMMIT" >&2
  echo "Log: $LOG_FILE" >&2
  echo "PM2 restarted: $PM2_RESTARTED" >&2
  echo "Migrations started: $MIGRATIONS_STARTED" >&2
  if $MIGRATIONS_STARTED; then
    echo "Migrations may already be applied. Do not roll back the database automatically; inspect the backup and log first." >&2
  fi
}

on_error() {
  local exit_code=$?
  report_failure "$exit_code"
  exit "$exit_code"
}

trap cleanup EXIT
trap on_error ERR

quote_command() {
  local item output=""
  for item in "$@"; do
    printf -v output '%s%q ' "$output" "$item"
  done
  printf '%s' "${output% }"
}

execute_step() {
  local name="$1" display_command="$2" exit_code
  shift 2
  STEP_NUMBER=$((STEP_NUMBER + 1))
  CURRENT_STEP="$name"
  CURRENT_COMMAND="$display_command"
  printf '\n[step %02d] %s\n' "$STEP_NUMBER" "$CURRENT_STEP"
  printf '+ %s\n' "$CURRENT_COMMAND"
  trap - ERR
  set +e
  "$@"
  exit_code=$?
  set -e
  trap on_error ERR
  if (( exit_code != 0 )); then
    report_failure "$exit_code"
    exit "$exit_code"
  fi
}

run_step() {
  local name="$1"
  shift
  execute_step "$name" "$(quote_command "$@")" "$@"
}

run_step_display() {
  local name="$1" display_command="$2"
  shift 2
  execute_step "$name" "$display_command" "$@"
}

run_in_app() {
  (cd "$SITE_APP_DIR" && "$@")
}

resolve_target_ref() {
  local resolved_ref="$TARGET_REF"
  if [[ "$TARGET_REF" != */* ]] && git -C "$SITE_APP_DIR" rev-parse --verify "origin/$TARGET_REF^{commit}" >/dev/null 2>&1; then
    resolved_ref="origin/$TARGET_REF"
  fi
  TARGET_COMMIT="$(git -C "$SITE_APP_DIR" rev-parse --verify "$resolved_ref^{commit}")" \
    || return 1
  append_record "target_commit=$TARGET_COMMIT"
  echo "Resolved $TARGET_REF -> $TARGET_COMMIT"
}

deploy_migrations() {
  MIGRATIONS_STARTED=true
  append_record "migrations_started=true"
  run_in_app pnpm exec prisma migrate deploy
}

build_site() {
  (cd "$SITE_APP_DIR" && NODE_OPTIONS="${NODE_BUILD_OPTIONS:---max-old-space-size=4096}" pnpm build)
}

restart_site() {
  local next_bin="$SITE_APP_DIR/node_modules/next/dist/bin/next"
  [[ -f "$next_bin" ]] || { echo "Next.js executable not found after build: $next_bin" >&2; return 1; }
  if pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
    pm2 restart "$SITE_PM2_NAME" --update-env || return $?
  else
    pm2 start "$next_bin" --name "$SITE_PM2_NAME" --cwd "$SITE_APP_DIR" -- start -H 127.0.0.1 -p "$SITE_PORT" || return $?
  fi
  PM2_RESTARTED=true
  append_record "pm2_restarted=true"
}

health_check() {
  local url="http://127.0.0.1:$SITE_PORT"
  local max_attempts="${B2C_UPDATE_HEALTH_ATTEMPTS:-30}"
  local delay_seconds="${B2C_UPDATE_HEALTH_DELAY:-2}"
  local attempt=1

  echo "Waiting for local health check: $url"
  while (( attempt <= max_attempts )); do
    if curl --fail --silent --show-error --head --max-time 5 "$url" >/dev/null; then
      echo "Health check passed on attempt $attempt/$max_attempts: $url"
      return 0
    fi
    if (( attempt < max_attempts )); then
      echo "Health check not ready yet (attempt $attempt/$max_attempts). Retrying in ${delay_seconds}s..."
      sleep "$delay_seconds"
    fi
    attempt=$((attempt + 1))
  done

  echo "Health check failed after $max_attempts attempts: $url" >&2
  echo "Recent PM2 logs for $SITE_PM2_NAME:" >&2
  pm2 logs "$SITE_PM2_NAME" --lines 80 --nostream >&2 || true
  return 1
}

write_updated_registry() {
  FINAL_COMMIT="$(git -C "$SITE_APP_DIR" rev-parse HEAD)" || return 1
  write_site_registry "$SITE" "$SITE_ROLE" "$SITE_DOMAIN" "$SITE_APP_DIR" "$SITE_DATA_DIR" "$SITE_PM2_NAME" "$SITE_PORT" "$TARGET_REF" >/dev/null
  append_record "final_commit=$FINAL_COMMIT"
}

run_brand_initializer() {
  local env_file="$SITE_APP_DIR/.env" site_url site_name brand_name
  site_url="${CLIENT_SITE_URL:-$(read_site_env_value "$env_file" NEXT_PUBLIC_SITE_URL || true)}"
  [[ -n "$site_url" ]] || site_url="$(read_site_env_value "$env_file" APP_URL || true)"
  site_name="${CLIENT_SITE_NAME:-$(read_site_env_value "$env_file" NEXT_PUBLIC_SITE_NAME || true)}"
  [[ -n "$site_name" ]] || site_name="$(read_site_env_value "$env_file" SITE_NAME || true)"
  brand_name="${CLIENT_BRAND_NAME:-$site_name}"

  [[ -n "$SITE_DOMAIN" && -n "$site_url" && -n "$site_name" && -n "$brand_name" ]] || {
    echo "Brand initialization requires registry domain plus CLIENT_SITE_NAME/CLIENT_BRAND_NAME or SITE_NAME in the site env." >&2
    return 1
  }
  [[ "${site_url%/}" == "https://$SITE_DOMAIN" || "${site_url%/}" == "http://$SITE_DOMAIN" ]] || {
    echo "Brand initialization URL does not match the registered domain." >&2
    return 1
  }

  if $FORCE_INIT_BRAND; then
    (
      cd "$SITE_APP_DIR"
      CLIENT_SITE_SLUG="$SITE" CLIENT_SITE_DOMAIN="$SITE_DOMAIN" CLIENT_SITE_URL="${site_url%/}" \
      CLIENT_SITE_NAME="$site_name" CLIENT_BRAND_NAME="$brand_name" \
        pnpm exec tsx scripts/client-sites/initialize-site-settings.ts --force
    )
  else
    (
      cd "$SITE_APP_DIR"
      CLIENT_SITE_SLUG="$SITE" CLIENT_SITE_DOMAIN="$SITE_DOMAIN" CLIENT_SITE_URL="${site_url%/}" \
      CLIENT_SITE_NAME="$site_name" CLIENT_BRAND_NAME="$brand_name" \
        pnpm exec tsx scripts/client-sites/initialize-site-settings.ts
    )
  fi
}

run_site_audit() {
  local audit_args=(--site "$SITE") domain
  $STRICT_BRAND && audit_args+=(--strict-brand)
  for domain in "${FORBIDDEN_DOMAINS[@]:-}"; do
    [[ -z "$domain" ]] || audit_args+=(--forbidden-domain "$domain")
  done
  "$SCRIPT_DIR/audit-site.sh" "${audit_args[@]}"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --ref) REF="${2:-}"; shift 2 ;;
    --app-root) APP_ROOT_OVERRIDE="${2:-}"; shift 2 ;;
    --data-root) DATA_ROOT_OVERRIDE="${2:-}"; shift 2 ;;
    --skip-backup) SKIP_BACKUP=true; shift ;;
    --audit) RUN_AUDIT=true; shift ;;
    --strict-brand) RUN_AUDIT=true; STRICT_BRAND=true; shift ;;
    --forbidden-domain) RUN_AUDIT=true; FORBIDDEN_DOMAINS+=("${2:-}"); shift 2 ;;
    --init-brand) INIT_BRAND=true; shift ;;
    --force-init-brand) INIT_BRAND=true; FORCE_INIT_BRAND=true; shift ;;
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
  init brand: $([[ "$INIT_BRAND" == true ]] && { [[ "$FORCE_INIT_BRAND" == true ]] && echo force || echo idempotent; } || echo no)
  audit:      $([[ "$RUN_AUDIT" == true ]] && { [[ "$STRICT_BRAND" == true ]] && echo strict || echo standard; } || echo no)
EOF

if $DRY_RUN; then
  [[ -d "$SITE_APP_DIR/.git" ]] || echo "  note:       app repository is not present on this host; dry-run uses registered/default paths"
  echo "DRY RUN: no backup, fetch, checkout, install, migration, build, restart, initialization, audit, or registry write will occur."
  exit 0
fi

[[ -d "$SITE_APP_DIR/.git" ]] || fail "Site repository not found: $SITE_APP_DIR"
[[ -f "$SITE_APP_DIR/.env" ]] || fail "Site env file not found: $SITE_APP_DIR/.env"
[[ -d "$SITE_DATA_DIR" ]] || fail "Site data directory not found: $SITE_DATA_DIR"
[[ -n "$SITE_PORT" ]] || fail "Site port is missing from the registry and could not be inferred."
for command_name in git pnpm pm2 curl ss tee; do need_command "$command_name"; done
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
RECORD_FILE="$SITE_DATA_DIR/logs/update-current.record"
cat > "$RECORD_FILE" <<EOF
started_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
site=$SITE
previous_commit=$PREVIOUS_COMMIT
target_ref=$TARGET_REF
target_commit=unknown
final_commit=unknown
log_file=$LOG_FILE
migrations_started=false
pm2_restarted=false
EOF
CURRENT_STEP="log setup"
CURRENT_COMMAND="tee -a $LOG_FILE"
UPDATE_ACTIVE=true
if [[ "${B2C_UPDATE_TEE_LOG:-true}" == "true" ]]; then
  exec > >(tee -a "$LOG_FILE") 2>&1
else
  exec >> "$LOG_FILE" 2>&1
fi

if ! $SKIP_BACKUP; then
  BACKUP_SCRIPT="$SCRIPT_DIR/backup-client-site.sh"
  [[ -x "$BACKUP_SCRIPT" ]] || BACKUP_SCRIPT="$SITE_APP_DIR/scripts/client-sites/backup-client-site.sh"
  [[ -x "$BACKUP_SCRIPT" ]] || fail "Backup script not found."
  run_step "backup" "$BACKUP_SCRIPT" --site "$SITE" --app-dir "$SITE_APP_DIR" --data-dir "$SITE_DATA_DIR"
else
  echo "WARNING: pre-migration backup was explicitly skipped." >&2
fi

run_step "git fetch" git -C "$SITE_APP_DIR" fetch origin --tags --prune
run_step_display "resolve target ref" "git -C $SITE_APP_DIR rev-parse --verify $TARGET_REF" resolve_target_ref
run_step "checkout target commit" git -C "$SITE_APP_DIR" checkout --detach "$TARGET_COMMIT"
run_step_display "pnpm install" "cd $SITE_APP_DIR && pnpm install --frozen-lockfile" run_in_app pnpm install --frozen-lockfile
run_step_display "prisma generate" "cd $SITE_APP_DIR && pnpm exec prisma generate" run_in_app pnpm exec prisma generate
run_step_display "prisma migrate deploy" "cd $SITE_APP_DIR && pnpm exec prisma migrate deploy" deploy_migrations
run_step_display "build" "cd $SITE_APP_DIR && pnpm build" build_site
run_step_display "pm2 restart" "restart or start PM2 process $SITE_PM2_NAME on 127.0.0.1:$SITE_PORT" restart_site
run_step "pm2 save" pm2 save
run_step_display "health check" "wait for http://127.0.0.1:$SITE_PORT" health_check
run_step_display "write registry" "write registry metadata for $SITE" write_updated_registry

if $INIT_BRAND; then
  run_step_display "$([[ "$FORCE_INIT_BRAND" == true ]] && echo 'force brand initialization' || echo 'brand initialization')" \
    "pnpm exec tsx scripts/client-sites/initialize-site-settings.ts$([[ "$FORCE_INIT_BRAND" == true ]] && echo ' --force')" run_brand_initializer
fi
if $RUN_AUDIT; then
  run_step_display "site audit" "audit-site.sh --site $SITE$([[ "$STRICT_BRAND" == true ]] && echo ' --strict-brand')" run_site_audit
fi

append_record "completed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
append_record "final_commit=$FINAL_COMMIT"
append_record "failed_step="
UPDATE_ACTIVE=false

echo
echo "Update completed: $SITE -> $FINAL_COMMIT"
echo "Health check passed: http://127.0.0.1:$SITE_PORT"
$RUN_AUDIT && echo "Audit completed successfully."
echo "Log: $LOG_FILE"
echo "Record: $RECORD_FILE"
