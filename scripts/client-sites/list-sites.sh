#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

usage() {
  cat <<'EOF'
List registered and discoverable B2C sites.

Usage:
  list-sites.sh [--register-known] [--help]

The list includes known ssrchina/coldshrink defaults, registry files under
$HOME/b2c-client-envs/sites, and fallback /opt/b2c-sites/*/app directories.
No secrets or env values are printed.

--register-known writes mode-600 registry files for the built-in ssrchina and
coldshrink defaults, then prints the list.
EOF
}

REGISTER_KNOWN=false
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  --register-known) REGISTER_KNOWN=true ;;
  "") ;;
  *) echo "ERROR: Unknown argument: $1" >&2; exit 1 ;;
esac

if $REGISTER_KNOWN; then
  set_known_site_defaults ssrchina
  write_site_registry "$SITE_NAME" "$SITE_ROLE" "$SITE_DOMAIN" "$SITE_APP_DIR" "$SITE_DATA_DIR" "$SITE_PM2_NAME" "$SITE_PORT" "$SITE_REF" >/dev/null
  set_known_site_defaults coldshrink
  write_site_registry "$SITE_NAME" "$SITE_ROLE" "$SITE_DOMAIN" "$SITE_APP_DIR" "$SITE_DATA_DIR" "$SITE_PM2_NAME" "$SITE_PORT" "$SITE_REF" >/dev/null
  echo "Registered known site defaults under $REGISTRY_ROOT" >&2
fi

SEEN_SITES=$'\n'
site_seen() { [[ "$SEEN_SITES" == *$'\n'"$1"$'\n'* ]]; }
remember_site() { SEEN_SITES="${SEEN_SITES}${1}"$'\n'; }

pm2_status_for() {
  local name="$1" pid=""
  if ! command -v pm2 >/dev/null 2>&1; then
    printf 'unavailable'
    return
  fi
  if ! pm2 describe "$name" >/dev/null 2>&1; then
    printf 'missing'
    return
  fi
  pid="$(pm2 pid "$name" 2>/dev/null | awk 'NR == 1 {print $1}')"
  if [[ "$pid" =~ ^[0-9]+$ ]] && (( pid > 0 )); then printf 'online'; else printf 'stopped'; fi
}

print_site() {
  local site="$1" status
  site_seen "$site" && return
  load_site_registry "$site" || return 1
  status="$(pm2_status_for "$SITE_PM2_NAME")"
  printf '%-16s %-11s %-24s %-6s %-20s %-10s %s\n' \
    "$SITE_NAME" "$SITE_ROLE" "${SITE_DOMAIN:--}" "${SITE_PORT:--}" "$SITE_PM2_NAME" "$status" "$SITE_APP_DIR"
  remember_site "$site"
}

printf '%-16s %-11s %-24s %-6s %-20s %-10s %s\n' SITE ROLE DOMAIN PORT PM2 STATUS APP_DIR
printf '%-16s %-11s %-24s %-6s %-20s %-10s %s\n' '----------------' '-----------' '------------------------' '------' '--------------------' '----------' '-------'
print_site ssrchina
print_site coldshrink

shopt -s nullglob
for registry_file in "$REGISTRY_ROOT"/*.site.env; do
  registry_site="$(basename "$registry_file" .site.env)"
  validate_registry_site "$registry_site" && print_site "$registry_site"
done
for app_dir in /opt/b2c-sites/*/app; do
  discovered_site="$(basename "$(dirname "$app_dir")")"
  validate_registry_site "$discovered_site" && print_site "$discovered_site"
done
