#!/usr/bin/env bash

# Shared, non-secret site metadata helpers. This file is sourced by lifecycle scripts.

REGISTRY_ROOT="${B2C_SITE_REGISTRY_ROOT:-$HOME/b2c-client-envs/sites}"

registry_fail() {
  echo "ERROR: $*" >&2
  return 1
}

# PM2 is usually installed through NVM, which `su - user` and non-interactive shells do not load.
ensure_pm2_on_path() {
  local candidate
  command -v pm2 >/dev/null 2>&1 && return 0
  while IFS= read -r candidate; do
    if [[ -x "$candidate/pm2" ]]; then
      PATH="$candidate:$PATH"
      export PATH
      return 0
    fi
  done < <(ls -1d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | sort -V -r)
  return 1
}

validate_registry_site() {
  [[ "$1" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]]
}

validate_registry_role() {
  [[ "$1" == "test" || "$1" == "production" || "$1" == "client" ]]
}

site_registry_file() {
  printf '%s/%s.site.env' "$REGISTRY_ROOT" "$1"
}

set_known_site_defaults() {
  local site="$1"
  SITE_NAME="$site"
  SITE_ROLE="client"
  SITE_DOMAIN=""
  SITE_APP_DIR="/opt/b2c-sites/$site/app"
  SITE_DATA_DIR="/var/lib/b2c-sites/$site"
  SITE_PM2_NAME="b2c-$site"
  SITE_PORT=""
  SITE_REF="main"

  case "$site" in
    ssrchina)
      SITE_ROLE="test"
      SITE_DOMAIN="ssrchina.com"
      SITE_APP_DIR="/opt/b2c-store"
      SITE_DATA_DIR="/var/lib/b2c-store"
      SITE_PM2_NAME="b2c-store"
      SITE_PORT="3000"
      ;;
    coldshrink)
      SITE_ROLE="production"
      SITE_DOMAIN="coldshrink.xyz"
      SITE_APP_DIR="/opt/b2c-sites/coldshrink/app"
      SITE_DATA_DIR="/var/lib/b2c-sites/coldshrink"
      SITE_PM2_NAME="b2c-coldshrink"
      SITE_PORT="3001"
      ;;
  esac
}

read_site_env_value() {
  local file="$1" key="$2" value=""
  [[ -f "$file" ]] || return 1
  value="$(awk -v wanted="$key" '
    $0 ~ "^[[:space:]]*" wanted "[[:space:]]*=" {
      sub("^[[:space:]]*" wanted "[[:space:]]*=[[:space:]]*", "")
      print
      exit
    }
  ' "$file")"
  value="${value%$'\r'}"
  if [[ "$value" == \"*\" && ${#value} -ge 2 ]] || [[ "$value" == \'*\' && ${#value} -ge 2 ]]; then
    value="${value:1:${#value}-2}"
  fi
  printf '%s' "$value"
}

infer_site_metadata() {
  local env_file="$SITE_APP_DIR/.env" public_url="" inferred_port=""
  [[ -f "$env_file" ]] || return 0

  public_url="$(read_site_env_value "$env_file" NEXT_PUBLIC_SITE_URL || true)"
  [[ -n "$public_url" ]] || public_url="$(read_site_env_value "$env_file" APP_URL || true)"
  if [[ "$public_url" =~ ^https?://([^/:]+) ]]; then
    SITE_DOMAIN="${BASH_REMATCH[1]}"
  fi

  inferred_port="$(read_site_env_value "$env_file" PORT || true)"
  if [[ "$inferred_port" =~ ^[0-9]+$ ]] && (( 10#$inferred_port >= 1024 && 10#$inferred_port <= 65535 )); then
    SITE_PORT="$inferred_port"
  fi
}

validate_loaded_site_metadata() {
  validate_registry_site "$SITE_NAME" || { registry_fail "Invalid site in registry: $SITE_NAME"; return 1; }
  validate_registry_role "$SITE_ROLE" || { registry_fail "Invalid role in registry for $SITE_NAME"; return 1; }
  [[ -z "$SITE_DOMAIN" || "$SITE_DOMAIN" =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$ ]] \
    || { registry_fail "Invalid domain in registry for $SITE_NAME"; return 1; }
  [[ "$SITE_APP_DIR" == /* && "$SITE_APP_DIR" != "/" ]] || { registry_fail "Invalid app directory for $SITE_NAME"; return 1; }
  [[ "$SITE_DATA_DIR" == /* && "$SITE_DATA_DIR" != "/" ]] || { registry_fail "Invalid data directory for $SITE_NAME"; return 1; }
  [[ "$SITE_PM2_NAME" =~ ^[A-Za-z0-9_-]+$ ]] || { registry_fail "Invalid PM2 name for $SITE_NAME"; return 1; }
  [[ -z "$SITE_PORT" || "$SITE_PORT" =~ ^[0-9]+$ ]] || { registry_fail "Invalid port in registry for $SITE_NAME"; return 1; }
  if [[ -n "$SITE_PORT" ]]; then
    (( 10#$SITE_PORT >= 1024 && 10#$SITE_PORT <= 65535 )) || { registry_fail "Port out of range for $SITE_NAME"; return 1; }
  fi
  [[ -n "$SITE_REF" && "$SITE_REF" != *$'\n'* && "$SITE_REF" != *$'\r'* ]] || { registry_fail "Invalid ref for $SITE_NAME"; return 1; }
}

load_site_registry() {
  local site="$1" file key value
  validate_registry_site "$site" || registry_fail "Invalid site: $site"
  set_known_site_defaults "$site"
  file="$(site_registry_file "$site")"

  if [[ -f "$file" ]]; then
    while IFS='=' read -r key value || [[ -n "$key" ]]; do
      [[ -z "$key" || "$key" == \#* ]] && continue
      [[ "$value" != *$'\n'* && "$value" != *$'\r'* ]] || registry_fail "Invalid newline in registry: $file"
      case "$key" in
        SITE) SITE_NAME="$value" ;;
        ROLE) SITE_ROLE="$value" ;;
        DOMAIN) SITE_DOMAIN="$value" ;;
        APP_DIR) SITE_APP_DIR="$value" ;;
        DATA_DIR) SITE_DATA_DIR="$value" ;;
        PM2_NAME) SITE_PM2_NAME="$value" ;;
        PORT) SITE_PORT="$value" ;;
        REF) SITE_REF="$value" ;;
        *) registry_fail "Unknown registry key '$key' in $file"; return 1 ;;
      esac
    done < "$file"
    SITE_REGISTRY_SOURCE="$file"
  else
    infer_site_metadata
    SITE_REGISTRY_SOURCE="inferred defaults"
  fi

  [[ "$SITE_NAME" == "$site" ]] || { registry_fail "Registry site mismatch: expected $site, found $SITE_NAME"; return 1; }
  validate_loaded_site_metadata
}

validate_registry_value() {
  local label="$1" value="$2"
  [[ "$value" != *$'\n'* && "$value" != *$'\r'* && "$value" != *'='* ]] \
    || registry_fail "$label contains unsupported characters"
}

write_site_registry() {
  local site="$1" role="$2" domain="$3" app_dir="$4" data_dir="$5" pm2_name="$6" port="$7" ref="$8"
  local file temp_file

  SITE_NAME="$site"
  SITE_ROLE="$role"
  SITE_DOMAIN="$domain"
  SITE_APP_DIR="$app_dir"
  SITE_DATA_DIR="$data_dir"
  SITE_PM2_NAME="$pm2_name"
  SITE_PORT="$port"
  SITE_REF="$ref"
  validate_loaded_site_metadata
  validate_registry_value "site" "$site"
  validate_registry_value "role" "$role"
  validate_registry_value "domain" "$domain"
  validate_registry_value "app directory" "$app_dir"
  validate_registry_value "data directory" "$data_dir"
  validate_registry_value "PM2 name" "$pm2_name"
  validate_registry_value "port" "$port"
  validate_registry_value "ref" "$ref"

  mkdir -p "$REGISTRY_ROOT"
  chmod 700 "$REGISTRY_ROOT"
  file="$(site_registry_file "$site")"
  temp_file="$(mktemp "$REGISTRY_ROOT/.${site}.site.env.XXXXXX")"
  chmod 600 "$temp_file"
  {
    printf 'SITE=%s\n' "$site"
    printf 'ROLE=%s\n' "$role"
    printf 'DOMAIN=%s\n' "$domain"
    printf 'APP_DIR=%s\n' "$app_dir"
    printf 'DATA_DIR=%s\n' "$data_dir"
    printf 'PM2_NAME=%s\n' "$pm2_name"
    printf 'PORT=%s\n' "$port"
    printf 'REF=%s\n' "$ref"
  } > "$temp_file"
  mv -f "$temp_file" "$file"
  chmod 600 "$file"
  printf '%s' "$file"
}

archive_site_registry() {
  local site="$1" file trash_dir destination
  file="$(site_registry_file "$site")"
  [[ -f "$file" ]] || return 0
  trash_dir="$REGISTRY_ROOT/.trash"
  mkdir -p "$trash_dir"
  chmod 700 "$trash_dir"
  destination="$trash_dir/${site}-$(date -u +%Y%m%d-%H%M%S).site.env"
  mv "$file" "$destination"
  chmod 600 "$destination"
  printf '%s' "$destination"
}
