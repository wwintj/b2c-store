#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"
# shellcheck source=pm2-site-runtime.sh
source "$SCRIPT_DIR/pm2-site-runtime.sh"

SITE=""
ENV_FILE=""
BACKUP_DIR=""
BACKUP_ENV=""
LOG_FILE=""

usage() {
  cat <<'EOF'
Safely configure Google OAuth for one registered B2C site.

Usage:
  configure-google.sh --site SITE

The Google Client Secret is read through hidden terminal input. It is never accepted
as a command-line argument and is never printed to the configuration log.
EOF
}

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

need_command() {
  command -v "$1" >/dev/null 2>&1 || fail "$1 is required."
}

is_placeholder_value() {
  local normalized
  normalized="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
  [[ "$normalized" == replace_* || "$normalized" == changeme* || "$normalized" == your_* ]]
}

validate_google_client_id() {
  local value="$1"
  [[ -n "$value" ]] || { echo "Google Client ID cannot be empty." >&2; return 1; }
  is_placeholder_value "$value" && { echo "Google Client ID is still a placeholder." >&2; return 1; }
  [[ "$value" == *.apps.googleusercontent.com ]] || {
    echo "Google Client ID must end with .apps.googleusercontent.com." >&2
    return 1
  }
  [[ "$value" =~ ^[A-Za-z0-9._-]+$ ]] || {
    echo "Google Client ID contains unsupported characters." >&2
    return 1
  }
}

validate_google_client_secret() {
  local value="$1"
  [[ -n "$value" ]] || { echo "Google Client Secret cannot be empty." >&2; return 1; }
  is_placeholder_value "$value" && { echo "Google Client Secret is still a placeholder." >&2; return 1; }
  (( ${#value} >= 16 && ${#value} <= 512 )) || {
    echo "Google Client Secret length is not valid." >&2
    return 1
  }
  [[ "$value" != *$'\n'* && "$value" != *$'\r'* ]] || {
    echo "Google Client Secret must be a single line." >&2
    return 1
  }
  if [[ "$value" == *"'"* && "$value" == *'`'* ]] \
    && { [[ "$value" == *'"'* ]] || [[ "$value" == *'\n'* ]] || [[ "$value" == *'\r'* ]]; }; then
    echo "Google Client Secret cannot be represented safely in a single-line dotenv value." >&2
    return 1
  fi
}

mask_google_client_id() {
  local value="$1" suffix=".apps.googleusercontent.com" prefix
  prefix="${value%"$suffix"}"
  if (( ${#prefix} <= 8 )); then
    printf '%s…%s%s' "${prefix:0:3}" "${prefix: -2}" "$suffix"
  else
    printf '%s…%s%s' "${prefix:0:6}" "${prefix: -4}" "$suffix"
  fi
}

read_site_env_raw_value() {
  local file="$1" key="$2"
  awk -v wanted="$key" '
    $0 ~ "^[[:space:]]*" wanted "[[:space:]]*=" {
      sub("^[[:space:]]*" wanted "[[:space:]]*=[[:space:]]*", "")
      print
      exit
    }
  ' "$file"
}

dotenv_quote_value() {
  local value="$1"
  value="${value//\$/\\\$}"
  if [[ "$value" != *"'"* ]]; then
    printf "'%s'" "$value"
  elif [[ "$value" != *'`'* ]]; then
    printf '`%s`' "$value"
  else
    printf '"%s"' "$value"
  fi
}

preserve_file_owner() {
  local source_file="$1" target_file="$2" owner group
  if owner="$(stat -c '%u' "$source_file" 2>/dev/null)" \
    && group="$(stat -c '%g' "$source_file" 2>/dev/null)"; then
    chown "$owner:$group" "$target_file"
    return
  fi
  owner="$(stat -f '%u' "$source_file")"
  group="$(stat -f '%g' "$source_file")"
  chown "$owner:$group" "$target_file"
}

write_google_env() {
  local enabled="$1" client_id="${2:-}" client_secret="${3:-}"
  local temp_file
  temp_file="$(mktemp "$SITE_APP_DIR/.env.google.XXXXXX")"
  chmod 600 "$temp_file"

  if ! awk '
    !/^[[:space:]]*(ENABLE_GOOGLE_LOGIN|GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET)[[:space:]]*=/
  ' "$ENV_FILE" > "$temp_file"; then
    rm -f "$temp_file"
    return 1
  fi

  printf '\nENABLE_GOOGLE_LOGIN=%s\n' "$enabled" >> "$temp_file"
  if [[ "$enabled" == "true" ]]; then
    printf 'GOOGLE_CLIENT_ID=%s\n' "$client_id" >> "$temp_file"
    printf 'GOOGLE_CLIENT_SECRET=%s\n' "$(dotenv_quote_value "$client_secret")" >> "$temp_file"
  else
    client_id="$(read_site_env_raw_value "$ENV_FILE" GOOGLE_CLIENT_ID || true)"
    client_secret="$(read_site_env_raw_value "$ENV_FILE" GOOGLE_CLIENT_SECRET || true)"
    [[ -z "$client_id" ]] || printf 'GOOGLE_CLIENT_ID=%s\n' "$client_id" >> "$temp_file"
    [[ -z "$client_secret" ]] || printf 'GOOGLE_CLIENT_SECRET=%s\n' "$client_secret" >> "$temp_file"
  fi

  preserve_file_owner "$ENV_FILE" "$temp_file"
  chmod 600 "$temp_file"
  mv -f "$temp_file" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
}

restore_google_env() {
  local temp_file
  [[ -f "$BACKUP_ENV" ]] || {
    echo "Rollback backup is missing: $BACKUP_ENV" >&2
    return 1
  }
  temp_file="$(mktemp "$SITE_APP_DIR/.env.google.rollback.XXXXXX")"
  chmod 600 "$temp_file"
  cp "$BACKUP_ENV" "$temp_file"
  preserve_file_owner "$ENV_FILE" "$temp_file"
  chmod 600 "$temp_file"
  mv -f "$temp_file" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
}

health_check() {
  local url="http://127.0.0.1:$SITE_PORT"
  local max_attempts="${B2C_GOOGLE_HEALTH_ATTEMPTS:-30}"
  local delay_seconds="${B2C_GOOGLE_HEALTH_DELAY:-2}"
  local attempt=1

  while (( attempt <= max_attempts )); do
    if curl --fail --silent --show-error --head --max-time 5 "$url" >/dev/null; then
      echo "Local health check passed: $url"
      return 0
    fi
    (( attempt == max_attempts )) || sleep "$delay_seconds"
    attempt=$((attempt + 1))
  done
  echo "Local health check failed: $url" >&2
  pm2 logs "$SITE_PM2_NAME" --lines 80 --nostream >&2 || true
  return 1
}

public_health_check() {
  local url="https://$SITE_DOMAIN"
  curl --fail --silent --show-error --head --max-time 10 "$url" >/dev/null || {
    echo "Public homepage check failed: $url" >&2
    return 1
  }
  echo "Public homepage check passed: $url"
}

apply_runtime_and_local_health() {
  rebuild_site_pm2_clean "$SITE_APP_DIR" "$SITE_PM2_NAME" "$SITE_PORT" || return 1
  pm2 save || return 1
  health_check || return 1
}

run_site_audit() {
  local -a audit_args=(--site "$SITE")
  if [[ "$SITE_ROLE" == "production" || "$SITE_ROLE" == "client" ]]; then
    audit_args+=(--strict-brand)
  fi
  "$SCRIPT_DIR/audit-site.sh" "${audit_args[@]}"
}

verify_external_site() {
  local public_failed=false audit_failed=false
  public_health_check || public_failed=true
  run_site_audit || audit_failed=true
  if $public_failed || $audit_failed; then
    return 1
  fi
  return 0
}

rollback_configuration() {
  echo "Configuration verification failed. Restoring the previous .env backup."
  if ! restore_google_env; then
    echo "ROLLBACK FAILED: could not restore $BACKUP_ENV" >&2
    return 1
  fi
  if ! rebuild_site_pm2_clean "$SITE_APP_DIR" "$SITE_PM2_NAME" "$SITE_PORT"; then
    echo "ROLLBACK FAILED: previous configuration was restored, but PM2 could not be recreated." >&2
    return 1
  fi
  pm2 save || return 1
  health_check || return 1
  echo "Rollback completed. The previous environment and healthy PM2 process were restored."
}

run_logged() {
  local temp_output exit_code
  temp_output="$(mktemp "$SITE_DATA_DIR/logs/.google-oauth-runtime.XXXXXX")"
  chmod 600 "$temp_output"
  set +e
  "$@" > "$temp_output" 2>&1
  exit_code=$?
  set -e
  tee -a "$LOG_FILE" < "$temp_output"
  rm -f "$temp_output"
  return "$exit_code"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

validate_registry_site "$SITE" || fail "--site is required and must be a safe lowercase site slug."
load_site_registry "$SITE" || exit 1
ENV_FILE="$SITE_APP_DIR/.env"
[[ -f "$ENV_FILE" ]] || fail "Site env file not found: $ENV_FILE"
[[ -d "$SITE_DATA_DIR" ]] || fail "Site data directory not found: $SITE_DATA_DIR"
[[ -n "$SITE_DOMAIN" ]] || fail "Site domain is missing from the registry."
[[ -n "$SITE_PORT" ]] || fail "Site port is missing from the registry."
for command_name in awk chown cp curl env mktemp mv pm2 stat tee tr; do
  need_command "$command_name"
done
validate_site_pm2_runtime "$SITE_APP_DIR" "$SITE_PM2_NAME" "$SITE_PORT" || exit 1

cat <<EOF
Google OAuth configuration

Site: $SITE
Role: $SITE_ROLE
Domain: $SITE_DOMAIN
Environment file: $ENV_FILE
Authorized JavaScript origin: https://$SITE_DOMAIN
Authorized redirect URI: https://$SITE_DOMAIN/api/auth/callback/google
EOF

if [[ "$SITE_ROLE" == "production" || "$SITE_ROLE" == "client" ]]; then
  [[ -t 0 ]] || fail "Production/client configuration requires an interactive terminal."
  read -r -p "Type 'CONFIGURE $SITE' to continue: " confirmation
  [[ "$confirmation" == "CONFIGURE $SITE" ]] || fail "Configuration confirmation did not match."
else
  read -r -p "Configure only $SITE? [y/N] " confirmation
  [[ "$confirmation" =~ ^[Yy]([Ee][Ss])?$ ]] || fail "Configuration cancelled."
fi

read -r -p "Enable Google login? [y/N] " enable_answer
if [[ "$enable_answer" =~ ^[Yy]([Ee][Ss])?$ ]]; then
  ENABLE_VALUE=true
  read -r -p "Google Client ID: " CLIENT_ID
  IFS= read -r -s -p "Google Client Secret: " CLIENT_SECRET
  printf '\n'
  validate_google_client_id "$CLIENT_ID" || exit 1
  validate_google_client_secret "$CLIENT_SECRET" || exit 1
else
  ENABLE_VALUE=false
  CLIENT_ID=""
  CLIENT_SECRET=""
fi

mkdir -p "$SITE_DATA_DIR/backups" "$SITE_DATA_DIR/logs"
chmod 700 "$SITE_DATA_DIR/backups" "$SITE_DATA_DIR/logs"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP_DIR="$(mktemp -d "$SITE_DATA_DIR/backups/${TIMESTAMP}-google-oauth.XXXXXX")"
chmod 700 "$BACKUP_DIR"
BACKUP_ENV="$BACKUP_DIR/site.env"
cp "$ENV_FILE" "$BACKUP_ENV"
chmod 600 "$BACKUP_ENV"
LOG_FILE="$SITE_DATA_DIR/logs/google-oauth-config-${TIMESTAMP}-$$.log"
touch "$LOG_FILE"
chmod 600 "$LOG_FILE"

printf 'Environment backup: %s\n' "$BACKUP_ENV" | tee -a "$LOG_FILE"
if ! write_google_env "$ENABLE_VALUE" "$CLIENT_ID" "$CLIENT_SECRET"; then
  fail "Could not write the site environment atomically."
fi

if [[ "$ENABLE_VALUE" == "true" ]]; then
  {
    echo "ENABLE_GOOGLE_LOGIN=true"
    echo "GOOGLE_CLIENT_ID=$(mask_google_client_id "$CLIENT_ID")"
    echo "GOOGLE_CLIENT_SECRET=<configured>"
  } | tee -a "$LOG_FILE"
else
  {
    echo "ENABLE_GOOGLE_LOGIN=false"
    echo "Google login disabled. Existing credentials were retained."
  } | tee -a "$LOG_FILE"
fi

if ! run_logged apply_runtime_and_local_health; then
  if ! run_logged rollback_configuration; then
    echo "Configuration failed and rollback was incomplete. Inspect PM2 and: $LOG_FILE" >&2
    exit 1
  fi
  echo "Configuration was not applied. Previous settings are active. Log: $LOG_FILE" >&2
  exit 1
fi

if ! run_logged verify_external_site; then
  echo "Google configuration is active and local health passed, but public verification or Audit failed." >&2
  echo "The .env was not rolled back because the failure may be unrelated to OAuth configuration." >&2
  echo "Inspect and resolve the reported public/Audit failure: $LOG_FILE" >&2
  exit 1
fi

echo "Google OAuth configuration applied successfully for $SITE."
echo "Log: $LOG_FILE"
echo "Backup retained: $BACKUP_ENV"
