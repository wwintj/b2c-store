#!/usr/bin/env bash
set -euo pipefail

SITE=""
REF=""
APP_ROOT="/opt/b2c-sites"
DATA_ROOT="/var/lib/b2c-sites"
SKIP_BACKUP=false
ASSUME_YES=false
DRY_RUN=false
PREVIOUS_COMMIT="unknown"
LOCK_DIR=""

usage() {
  cat <<'EOF'
Deploy one existing client site to an explicit branch, tag, or commit.

Usage:
  deploy-client-site.sh --site SITE --ref REF [options]

Options:
  --app-root PATH      Application root (default: /opt/b2c-sites)
  --data-root PATH     Data root (default: /var/lib/b2c-sites)
  --skip-backup        Skip the automatic pre-migration backup (not recommended)
  --yes                Confirm deployment non-interactively
  --dry-run            Print the deployment plan without changing anything
  -h, --help           Show this help

Stable version tags are recommended for client sites. Database rollback is never automatic.
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required. Install it before continuing."; }
run() { printf '+ '; printf '%q ' "$@"; printf '\n'; $DRY_RUN || "$@"; }
cleanup() { [[ -n "$LOCK_DIR" && -d "$LOCK_DIR" ]] && rmdir "$LOCK_DIR" 2>/dev/null || true; }
on_error() { echo "DEPLOYMENT FAILED. Previous commit: $PREVIOUS_COMMIT" >&2; echo "Do not roll back the database automatically. Review logs and, if compatible, restore code with: git checkout $PREVIOUS_COMMIT" >&2; }
trap cleanup EXIT
trap on_error ERR

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --ref) REF="${2:-}"; shift 2 ;;
    --app-root) APP_ROOT="${2:-}"; shift 2 ;;
    --data-root) DATA_ROOT="${2:-}"; shift 2 ;;
    --skip-backup) SKIP_BACKUP=true; shift ;;
    --yes) ASSUME_YES=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

[[ "$SITE" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || fail "Invalid --site."
[[ -n "$REF" ]] || fail "--ref is required. Pin client deployments to an explicit stable tag whenever possible."
APP_DIR="$APP_ROOT/$SITE/app"
DATA_DIR="$DATA_ROOT/$SITE"
PM2_NAME="b2c-$SITE"
BACKUP_SCRIPT="$APP_DIR/scripts/client-sites/backup-client-site.sh"
[[ -d "$APP_DIR/.git" ]] || fail "Client app repository not found: $APP_DIR"
[[ -f "$APP_DIR/.env" ]] || fail "Client env file not found: $APP_DIR/.env"
[[ -d "$DATA_DIR" ]] || fail "Client data directory not found: $DATA_DIR"

need_command git
[[ -z "$(git -C "$APP_DIR" status --porcelain)" ]] || fail "Working tree is not clean. Commit or remove local changes before deployment."
PREVIOUS_COMMIT="$(git -C "$APP_DIR" rev-parse HEAD)"

echo "Deploy $SITE from $PREVIOUS_COMMIT to ref $REF"
echo "Only one site is deployed. On small/shared servers, never run multiple Next.js builds concurrently."
if $SKIP_BACKUP; then echo "WARNING: automatic backup is disabled." >&2; else echo "A validated backup will run before migrations."; fi

if $DRY_RUN; then echo "DRY RUN: no fetch, checkout, install, migration, build, or restart will run."; exit 0; fi
for command in pnpm pm2; do need_command "$command"; done
if ! $ASSUME_YES; then
  read -r -p "Continue with this single-site deployment? [y/N] " answer
  [[ "$answer" =~ ^[Yy]$ ]] || fail "Deployment cancelled."
fi

LOCK_DIR="$DATA_DIR/.deploy.lock"
mkdir "$LOCK_DIR" 2>/dev/null || fail "Another deployment appears active for $SITE: $LOCK_DIR"
LOG_FILE="$DATA_DIR/logs/deploy-$(date +%Y%m%d-%H%M%S).log"
mkdir -p "$DATA_DIR/logs"
exec > >(tee -a "$LOG_FILE") 2>&1
printf 'started_at=%s\nsite=%s\nprevious_commit=%s\ntarget_ref=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$SITE" "$PREVIOUS_COMMIT" "$REF" > "$DATA_DIR/logs/deploy-current.record"

if ! $SKIP_BACKUP; then
  [[ -x "$BACKUP_SCRIPT" ]] || fail "Backup script missing or not executable: $BACKUP_SCRIPT"
  run "$BACKUP_SCRIPT" --site "$SITE" --app-root "$APP_ROOT" --data-root "$DATA_ROOT"
fi

run git -C "$APP_DIR" fetch --all --tags --prune
TARGET_COMMIT="$(git -C "$APP_DIR" rev-parse --verify "$REF^{commit}")" || fail "Target ref does not exist after fetch: $REF"
run git -C "$APP_DIR" checkout --detach "$TARGET_COMMIT"
echo "+ (cd $APP_DIR && pnpm install --frozen-lockfile)"
(
  cd "$APP_DIR"
  pnpm install --frozen-lockfile
)
echo "+ (cd $APP_DIR && pnpm exec prisma generate)"
(
  cd "$APP_DIR"
  pnpm exec prisma generate
)
echo "Backup complete. Applying migrations; database rollback remains a manual restore operation."
echo "+ (cd $APP_DIR && pnpm exec prisma migrate deploy)"
(
  cd "$APP_DIR"
  pnpm exec prisma migrate deploy
)
echo "+ (cd $APP_DIR && pnpm build)"
(
  cd "$APP_DIR"
  NODE_OPTIONS="${NODE_BUILD_OPTIONS:---max-old-space-size=4096}" pnpm build
)
run pm2 restart "$PM2_NAME" --update-env
run pm2 status "$PM2_NAME"

CURRENT_COMMIT="$(git -C "$APP_DIR" rev-parse HEAD)"
printf 'completed_at=%s\ncurrent_commit=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$CURRENT_COMMIT" >> "$DATA_DIR/logs/deploy-current.record"
echo "Deployment completed: $SITE -> $CURRENT_COMMIT"
echo "Log: $LOG_FILE"
