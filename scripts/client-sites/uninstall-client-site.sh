#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

SITE=""
ALLOW_PRODUCTION=false
REMOVE_DATA=false
REMOVE_ENV=false
DROP_DATABASE=false
ASSUME_YES=false
DRY_RUN=false

usage() {
  cat <<'EOF'
Safely deactivate and archive one independent client site.

Usage:
  uninstall-client-site.sh --site SITE [options]

Safe default behavior:
  - stop/delete only the site's PM2 process
  - move its app directory to /opt/b2c-sites/.trash/SITE-TIMESTAMP
  - preserve data, database, external env, and administrator credentials

Options:
  --allow-production   Permit a production-site uninstall confirmation
  --remove-data        Also remove the registered data directory (dangerous)
  --remove-env         Also remove external env/admin credential files (dangerous)
  --drop-database      Print a manual database removal guide; never drops automatically
  --yes                Skip the normal prompt (typed deletion confirmation still applies)
  --dry-run            Print the complete plan without changes or confirmations
  -h, --help           Show this help

ssrchina is specially protected: /opt/b2c-store is never moved or deleted.
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
safe_removal_path() {
  local path="$1"
  [[ "$path" == /* && "$path" != "/" && "$path" != "/opt" && "$path" != "/var" && "$path" != "/var/lib" && "$path" != "$HOME" ]]
}
safe_site_app_path() {
  safe_removal_path "$1" && [[ "$1" == */"$SITE"/app && "$1" != "/opt/b2c-store" ]]
}
safe_site_data_path() {
  safe_removal_path "$1" && [[ "$1" == */"$SITE" ]]
}
run() {
  printf '+ '; printf '%q ' "$@"; printf '\n'
  $DRY_RUN || "$@"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --allow-production) ALLOW_PRODUCTION=true; shift ;;
    --remove-data) REMOVE_DATA=true; shift ;;
    --remove-env) REMOVE_ENV=true; shift ;;
    --drop-database) DROP_DATABASE=true; shift ;;
    --yes) ASSUME_YES=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

validate_registry_site "$SITE" || fail "--site is required and must be a safe lowercase site slug."
load_site_registry "$SITE" || exit 1

TRASH_ROOT="/opt/b2c-sites/.trash"
TRASH_TARGET="$TRASH_ROOT/${SITE}-$(date -u +%Y%m%d-%H%M%S)"
EXTERNAL_ENV="$HOME/b2c-client-envs/$SITE.env"
ADMIN_CREDENTIALS="$HOME/b2c-client-envs/$SITE-admin-credentials.txt"
DANGEROUS=false
$REMOVE_DATA && DANGEROUS=true
$REMOVE_ENV && DANGEROUS=true
$DROP_DATABASE && DANGEROUS=true

cat <<EOF
Site uninstall plan
  site:         $SITE
  role:         $SITE_ROLE
  app:          $SITE_APP_DIR
  data:         $SITE_DATA_DIR ($([[ "$REMOVE_DATA" == true ]] && echo REMOVE || echo preserve))
  PM2:          $SITE_PM2_NAME (stop and delete)
  app archive:  $([[ "$SITE" == ssrchina ]] && echo "PROTECTED - no app move" || echo "$TRASH_TARGET")
  external env: $([[ "$REMOVE_ENV" == true ]] && echo REMOVE || echo preserve)
  database:     preserve; automatic DROP is not implemented
  registry:     archive after successful deactivation
EOF

if $DROP_DATABASE; then
  cat <<EOF

Database removal is intentionally manual:
  1. Verify a current backup under $SITE_DATA_DIR/backups.
  2. Read the database name from $SITE_APP_DIR/.env without copying credentials into shell history.
  3. Drop only that database/user in aaPanel or MySQL after an independent review.
This script will not execute DROP DATABASE or DROP USER.
EOF
fi

if $DRY_RUN; then
  echo "DRY RUN: no PM2 process, app, data, env, credentials, registry, or database will be changed."
  exit 0
fi

if [[ "$SITE_ROLE" == "production" ]] && ! $ALLOW_PRODUCTION; then
  fail "Production sites require --allow-production and typed confirmation."
fi
[[ -t 0 ]] || fail "Uninstall requires an interactive terminal for typed confirmation."
command -v pm2 >/dev/null 2>&1 || fail "pm2 is required before changing site files."

if $DANGEROUS; then
  read -r -p "Dangerous cleanup requested. Type 'I UNDERSTAND DELETE $SITE': " typed_confirmation
  [[ "$typed_confirmation" == "I UNDERSTAND DELETE $SITE" ]] || fail "Dangerous confirmation did not match."
else
  read -r -p "Type 'DELETE $SITE' to deactivate and archive this site: " typed_confirmation
  [[ "$typed_confirmation" == "DELETE $SITE" ]] || fail "Confirmation did not match."
fi

if pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
  run pm2 stop "$SITE_PM2_NAME"
  run pm2 delete "$SITE_PM2_NAME"
  run pm2 save
else
  echo "PM2 process is already absent: $SITE_PM2_NAME"
fi

if [[ "$SITE" == "ssrchina" ]]; then
  echo "Protected test site: /opt/b2c-store was not moved or deleted."
else
  safe_site_app_path "$SITE_APP_DIR" || fail "Unsafe app directory; expected a path ending in /$SITE/app: $SITE_APP_DIR"
  if [[ -e "$SITE_APP_DIR" ]]; then
    run mkdir -p "$TRASH_ROOT"
    run mv "$SITE_APP_DIR" "$TRASH_TARGET"
  else
    echo "App directory is already absent: $SITE_APP_DIR"
  fi
fi

if $REMOVE_DATA; then
  [[ "$SITE" != "ssrchina" ]] || fail "Refusing to remove ssrchina data."
  safe_site_data_path "$SITE_DATA_DIR" || fail "Unsafe data directory; expected a path ending in /$SITE: $SITE_DATA_DIR"
  [[ ! -e "$SITE_DATA_DIR" ]] || run rm -rf "$SITE_DATA_DIR"
fi

if $REMOVE_ENV; then
  [[ "$SITE" != "ssrchina" ]] || fail "Refusing to remove ssrchina env or credentials."
  [[ ! -e "$EXTERNAL_ENV" ]] || run rm -f "$EXTERNAL_ENV"
  [[ ! -e "$ADMIN_CREDENTIALS" ]] || run rm -f "$ADMIN_CREDENTIALS"
fi

ARCHIVED_REGISTRY="$(archive_site_registry "$SITE")"
[[ -z "$ARCHIVED_REGISTRY" ]] || echo "Registry archived: $ARCHIVED_REGISTRY"
echo "Site deactivation completed. Data and database remain unless explicitly handled above."
echo "Review aaPanel/Nginx and Cloudflare DNS manually before releasing the domain."
