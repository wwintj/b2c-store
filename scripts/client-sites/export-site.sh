#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

SITE=""
OUTPUT_DIR="$HOME/b2c-migrations"
STOP_SITE=false
DRY_RUN=false
BACKUP="$SCRIPT_DIR/backup-client-site.sh"

usage() {
  cat <<'EOF'
在旧服务器上把一个站点导出为迁移包，供新服务器的 import-site.sh 导入。

Usage:
  export-site.sh --site SITE [--stop-site] [--output DIR] [--dry-run]

Options:
  --site SITE    站点代号，例如 ssrchina
  --stop-site    导出前停止该站点的 PM2 进程（正式切换前的最终导出用，
                 保证导出后不会再有新订单写入旧服务器）
  --output DIR   迁移包保存目录（默认 $HOME/b2c-migrations）
  --dry-run      只打印计划，不做任何改动
  -h, --help     显示帮助

迁移包包含数据库、uploads、private、站点 .env 和站点元数据（代号、域名、
端口、目录、代码 commit）。.env 含有密钥，迁移包权限为 600，传输后请妥善保管。
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{print $1}'; else shasum -a 256 "$1" | awk '{print $1}'; fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --output) OUTPUT_DIR="${2:-}"; shift 2 ;;
    --stop-site) STOP_SITE=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

validate_registry_site "$SITE" || fail "--site is required and must be a safe lowercase site slug."
load_site_registry "$SITE" || exit 1
ensure_pm2_on_path || true
[[ -d "$SITE_APP_DIR/.git" ]] || fail "App directory is not a git checkout: $SITE_APP_DIR"
[[ -n "$SITE_PORT" ]] || fail "Site port is unknown; register the site first."
[[ "$OUTPUT_DIR" == /* ]] || fail "--output must be an absolute path."

COMMIT="$(git -C "$SITE_APP_DIR" rev-parse HEAD)"
DIRTY="$(git -C "$SITE_APP_DIR" status --porcelain --untracked-files=no)"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
PACKAGE="$OUTPUT_DIR/${SITE}-migration-${TIMESTAMP}.tar"

cat <<EOF
Site export plan
  site:       $SITE ($SITE_ROLE)
  domain:     ${SITE_DOMAIN:--}
  app:        $SITE_APP_DIR
  data:       $SITE_DATA_DIR
  PM2:        $SITE_PM2_NAME (port $SITE_PORT)
  commit:     $COMMIT
  stop site:  $($STOP_SITE && echo "YES - $SITE_PM2_NAME stays stopped after export" || echo "no - site keeps running")
  package:    $PACKAGE
EOF
[[ -z "$DIRTY" ]] || echo "WARNING: $SITE_APP_DIR has uncommitted tracked changes; the new server will only get commit $COMMIT."

if $DRY_RUN; then
  "$BACKUP" --site "$SITE" --app-dir "$SITE_APP_DIR" --data-dir "$SITE_DATA_DIR" --dry-run
  echo "DRY RUN: nothing was stopped, exported, or written."
  exit 0
fi

if $STOP_SITE; then
  command -v pm2 >/dev/null 2>&1 || fail "pm2 is required for --stop-site."
  [[ -t 0 ]] || fail "--stop-site requires an interactive terminal for typed confirmation."
  read -r -p "Type 'STOP $SITE' to stop $SITE_PM2_NAME before the final export: " typed
  [[ "$typed" == "STOP $SITE" ]] || fail "Confirmation did not match."
  if pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
    pm2 stop "$SITE_PM2_NAME"
    pm2 save
  fi
  echo "$SITE_PM2_NAME is stopped. If the migration is abandoned, restart it with: pm2 start $SITE_PM2_NAME && pm2 save"
fi

backup_output="$("$BACKUP" --site "$SITE" --app-dir "$SITE_APP_DIR" --data-dir "$SITE_DATA_DIR" 2>&1)" || {
  printf '%s\n' "$backup_output" >&2
  fail "Backup failed; no migration package was created."
}
printf '%s\n' "$backup_output"
BACKUP_DIR="$(printf '%s\n' "$backup_output" | sed -n 's/^Backup completed: //p' | tail -n 1)"
[[ -n "$BACKUP_DIR" && -f "$BACKUP_DIR/database.sql.gz" ]] || fail "Could not locate the backup output."

# Metadata is non-secret and parsed key by key on import; it is never sourced.
{
  printf 'FORMAT=1\n'
  printf 'SITE=%s\n' "$SITE"
  printf 'ROLE=%s\n' "$SITE_ROLE"
  printf 'DOMAIN=%s\n' "$SITE_DOMAIN"
  printf 'APP_DIR=%s\n' "$SITE_APP_DIR"
  printf 'DATA_DIR=%s\n' "$SITE_DATA_DIR"
  printf 'PM2_NAME=%s\n' "$SITE_PM2_NAME"
  printf 'PORT=%s\n' "$SITE_PORT"
  printf 'COMMIT=%s\n' "$COMMIT"
  printf 'NODE_VERSION=%s\n' "$(node --version 2>/dev/null || echo unknown)"
  printf 'EXPORTED_AT=%s\n' "$TIMESTAMP"
  printf 'SITE_STOPPED=%s\n' "$STOP_SITE"
} > "$BACKUP_DIR/migration.env"
chmod 600 "$BACKUP_DIR/migration.env"

mkdir -p "$OUTPUT_DIR"
chmod 700 "$OUTPUT_DIR"
tar -C "$BACKUP_DIR" -cf "$PACKAGE" database.sql.gz uploads.tar.gz private.tar.gz site.env manifest.txt migration.env
chmod 600 "$PACKAGE"
printf '%s  %s\n' "$(sha256_of "$PACKAGE")" "$(basename "$PACKAGE")" > "$PACKAGE.sha256"
chmod 600 "$PACKAGE.sha256"

cat <<EOF

Migration package ready:
  $PACKAGE ($(du -h "$PACKAGE" | awk '{print $1}'))
  $PACKAGE.sha256

Copy both files to the new server, for example:
  scp $PACKAGE $PACKAGE.sha256 <user>@<new-server>:~/

Then on the new server, as the user that will run PM2:
  cd /opt/b2c-store && scripts/client-sites/sitectl.sh import --package ~/$(basename "$PACKAGE") --dry-run
EOF
