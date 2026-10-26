#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

usage() {
  cat <<'EOF'
Operate registered B2C client sites through one lifecycle command.

Usage:
  sitectl.sh status
  sitectl.sh list
  sitectl.sh update SITE [update-site options] [--yes|--confirmed]
  sitectl.sh configure-google SITE
  sitectl.sh audit SITE [audit-site options]
  sitectl.sh init-brand SITE [--force] [--dry-run]
  sitectl.sh logs SITE [--lines NUMBER]
  sitectl.sh remove [--scan] [--dry-run]
  sitectl.sh export --site SITE [--stop-site] [--dry-run]
  sitectl.sh import --package FILE [import-site options]
  sitectl.sh --help

Defaults:
  update runs the safe backup/update flow plus strict brand audit.
  audit is strict for production/client roles and automatically checks other
  registered site domains. No command prints site env values or secrets.
  update --yes skips the typed production confirmation only when explicitly passed.
  configure-google reads the Client Secret through hidden terminal input, backs up
  the site env, and cleanly rebuilds only the target PM2 process.
  remove scans the sites that really exist on this server, lets you pick them
  by number, and hands each one to uninstall-client-site.sh.
  export packs one site (database, uploads, private, env, metadata) into a
  migration package; import restores it on a new server, builds, and starts it.
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }

collect_sites() {
  local registry_file app_dir site
  DISCOVERED_SITES=(ssrchina coldshrink)
  shopt -s nullglob
  for registry_file in "$REGISTRY_ROOT"/*.site.env; do
    site="$(basename "$registry_file" .site.env)"
    validate_registry_site "$site" && DISCOVERED_SITES+=("$site")
  done
  for app_dir in /opt/b2c-sites/*/app; do
    site="$(basename "$(dirname "$app_dir")")"
    validate_registry_site "$site" && DISCOVERED_SITES+=("$site")
  done
}

status_command() {
  local site seen=$'\n' commit pm2_status health
  collect_sites
  printf '%-16s %-11s %-24s %-9s %-20s %-7s %s\n' SITE ROLE DOMAIN COMMIT PM2 PORT HEALTH
  printf '%-16s %-11s %-24s %-9s %-20s %-7s %s\n' '----------------' '-----------' '------------------------' '---------' '--------------------' '-------' '--------'
  for site in "${DISCOVERED_SITES[@]}"; do
    [[ "$seen" == *$'\n'"$site"$'\n'* ]] && continue
    seen="${seen}${site}"$'\n'
    load_site_registry "$site" >/dev/null 2>&1 || continue
    commit="-"
    [[ -d "$SITE_APP_DIR/.git" ]] && commit="$(git -C "$SITE_APP_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
    if ! command -v pm2 >/dev/null 2>&1; then
      pm2_status="unavailable"
    elif pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
      pm2_status="online"
    else
      pm2_status="missing"
    fi
    if [[ -z "$SITE_PORT" ]] || ! command -v curl >/dev/null 2>&1; then
      health="unavailable"
    elif curl --fail --silent --head --max-time 3 "http://127.0.0.1:$SITE_PORT" >/dev/null 2>&1; then
      health="ok"
    else
      health="failed"
    fi
    printf '%-16s %-11s %-24s %-9s %-20s %-7s %s\n' \
      "$SITE_NAME" "$SITE_ROLE" "${SITE_DOMAIN:--}" "$commit" "$SITE_PM2_NAME" "${SITE_PORT:--}" "$health"
  done
}

list_command() {
  local site seen=$'\n'
  collect_sites
  for site in "${DISCOVERED_SITES[@]}"; do
    [[ "$seen" == *$'\n'"$site"$'\n'* ]] && continue
    seen="${seen}${site}"$'\n'
    load_site_registry "$site" >/dev/null 2>&1 || continue
    [[ "$SITE_ROLE" == "test" ]] && continue
    printf '%s\n' "$SITE_NAME"
  done
}

audit_command() {
  local site="$1"; shift
  local audit_args=(--site "$site") audit_log exit_code
  validate_registry_site "$site" || fail "Invalid site: $site"
  load_site_registry "$site" || exit 1
  if [[ "$SITE_ROLE" == "production" || "$SITE_ROLE" == "client" ]]; then
    audit_args+=(--strict-brand)
  fi
  audit_args+=("$@")
  mkdir -p "$SITE_DATA_DIR/logs"
  chmod 700 "$SITE_DATA_DIR/logs"
  audit_log="$SITE_DATA_DIR/logs/audit-$(date -u +%Y%m%d-%H%M%S).log"
  set +e
  "$SCRIPT_DIR/audit-site.sh" "${audit_args[@]}" 2>&1 | tee "$audit_log"
  exit_code=${PIPESTATUS[0]}
  set -e
  chmod 600 "$audit_log"
  printf '%s\n' "$audit_log" > "$SITE_DATA_DIR/logs/audit-current.record"
  chmod 600 "$SITE_DATA_DIR/logs/audit-current.record"
  echo "Audit log: $audit_log"
  return "$exit_code"
}

init_brand_command() {
  local site="$1"; shift
  local force=false dry_run=false env_file site_url display_name brand_name
  local -a initializer_args=()
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --force) force=true; shift ;;
      --dry-run) dry_run=true; shift ;;
      *) fail "Unknown init-brand option: $1" ;;
    esac
  done
  validate_registry_site "$site" || fail "Invalid site: $site"
  load_site_registry "$site" || exit 1
  env_file="$SITE_APP_DIR/.env"
  [[ -f "$env_file" ]] || fail "Site env file not found: $env_file"
  [[ -f "$SITE_APP_DIR/scripts/client-sites/initialize-site-settings.ts" ]] || fail "Brand initializer is missing from $SITE_APP_DIR"

  site_url="${CLIENT_SITE_URL:-$(read_site_env_value "$env_file" NEXT_PUBLIC_SITE_URL || true)}"
  [[ -n "$site_url" ]] || site_url="$(read_site_env_value "$env_file" APP_URL || true)"
  display_name="${CLIENT_SITE_NAME:-$(read_site_env_value "$env_file" NEXT_PUBLIC_SITE_NAME || true)}"
  [[ -n "$display_name" ]] || display_name="$(read_site_env_value "$env_file" SITE_NAME || true)"
  brand_name="${CLIENT_BRAND_NAME:-$display_name}"
  [[ -n "$SITE_DOMAIN" && -n "$site_url" && -n "$display_name" && -n "$brand_name" ]] \
    || fail "Brand initialization needs a registered domain and SITE_NAME/NEXT_PUBLIC_SITE_NAME in the site env."
  [[ "${site_url%/}" == "https://$SITE_DOMAIN" || "${site_url%/}" == "http://$SITE_DOMAIN" ]] \
    || fail "Site URL does not match the registered domain."

  $force && initializer_args+=(--force)
  $dry_run && initializer_args+=(--dry-run)
  echo "Initializing brand settings for $site ($SITE_DOMAIN); force=$force dry-run=$dry_run"
  (
    cd "$SITE_APP_DIR"
    CLIENT_SITE_SLUG="$site" CLIENT_SITE_DOMAIN="$SITE_DOMAIN" CLIENT_SITE_URL="${site_url%/}" \
    CLIENT_SITE_NAME="$display_name" CLIENT_BRAND_NAME="$brand_name" \
      pnpm exec tsx scripts/client-sites/initialize-site-settings.ts "${initializer_args[@]}"
  )
}

logs_command() {
  local site="$1"; shift
  local lines=120 latest_update="" latest_audit="" record_file
  if [[ "${1:-}" == "--lines" ]]; then
    lines="${2:-}"
    shift 2
  fi
  [[ $# -eq 0 ]] || fail "Unknown logs option: $1"
  [[ "$lines" =~ ^[1-9][0-9]{0,4}$ ]] || fail "--lines must be between 1 and 99999."
  validate_registry_site "$site" || fail "Invalid site: $site"
  load_site_registry "$site" || exit 1
  [[ -d "$SITE_DATA_DIR/logs" ]] || fail "Site log directory not found: $SITE_DATA_DIR/logs"
  record_file="$SITE_DATA_DIR/logs/update-current.record"
  latest_update="$(find "$SITE_DATA_DIR/logs" -maxdepth 1 -type f -name 'update-*.log' -print 2>/dev/null | sort | tail -n 1)"
  latest_audit="$(find "$SITE_DATA_DIR/logs" -maxdepth 1 -type f -name 'audit-*.log' -print 2>/dev/null | sort | tail -n 1)"

  echo "Site logs: $site"
  echo "Latest update log: ${latest_update:-none}"
  echo "Update record: $([[ -f "$record_file" ]] && echo "$record_file" || echo none)"
  echo "Latest audit log: ${latest_audit:-none}"
  if [[ -f "$record_file" ]]; then
    echo
    echo "--- update-current.record ---"
    cat "$record_file"
  fi
  if [[ -n "$latest_update" ]]; then
    echo
    echo "--- latest update log (last $lines lines) ---"
    tail -n "$lines" "$latest_update"
  fi
  if [[ -n "$latest_audit" ]]; then
    echo
    echo "--- latest audit result (last 40 lines) ---"
    tail -n 40 "$latest_audit"
  fi
}

COMMAND="${1:-}"
case "$COMMAND" in
  -h|--help|help) usage ;;
  status)
    [[ $# -eq 1 ]] || fail "status does not accept additional arguments."
    status_command
    ;;
  list)
    [[ $# -eq 1 ]] || fail "list does not accept additional arguments."
    list_command
    ;;
  update)
    SITE_ARG="${2:-}"
    validate_registry_site "$SITE_ARG" || fail "Usage: sitectl.sh update SITE [options]"
    shift 2
    UPDATE_ARGS=(--site "$SITE_ARG" --audit --strict-brand)
    while [[ $# -gt 0 ]]; do
      case "$1" in
        --confirmed)
          UPDATE_ARGS+=(--yes)
          shift
          ;;
        *)
          UPDATE_ARGS+=("$1")
          shift
          ;;
      esac
    done
    exec "$SCRIPT_DIR/update-site.sh" "${UPDATE_ARGS[@]}"
    ;;
  configure-google)
    SITE_ARG="${2:-}"
    validate_registry_site "$SITE_ARG" || fail "Usage: sitectl.sh configure-google SITE"
    [[ $# -eq 2 ]] || fail "configure-google does not accept credentials or additional arguments."
    exec "$SCRIPT_DIR/configure-google.sh" --site "$SITE_ARG"
    ;;
  audit)
    SITE_ARG="${2:-}"
    validate_registry_site "$SITE_ARG" || fail "Usage: sitectl.sh audit SITE [options]"
    shift 2
    audit_command "$SITE_ARG" "$@"
    ;;
  init-brand)
    SITE_ARG="${2:-}"
    validate_registry_site "$SITE_ARG" || fail "Usage: sitectl.sh init-brand SITE [--force] [--dry-run]"
    shift 2
    init_brand_command "$SITE_ARG" "$@"
    ;;
  logs)
    SITE_ARG="${2:-}"
    validate_registry_site "$SITE_ARG" || fail "Usage: sitectl.sh logs SITE [--lines NUMBER]"
    shift 2
    logs_command "$SITE_ARG" "$@"
    ;;
  remove)
    shift
    exec "$SCRIPT_DIR/remove-sites.sh" "$@"
    ;;
  export)
    shift
    exec "$SCRIPT_DIR/export-site.sh" "$@"
    ;;
  import)
    shift
    exec "$SCRIPT_DIR/import-site.sh" "$@"
    ;;
  *) usage; [[ -z "$COMMAND" ]] || echo "ERROR: Unknown command: $COMMAND" >&2; exit 1 ;;
esac
