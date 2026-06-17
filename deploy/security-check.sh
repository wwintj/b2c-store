#!/usr/bin/env bash
set -u

APP_DIR="${APP_DIR:-/opt/b2c-store}"
APP_NAME="${PM2_APP_NAME:-b2c-store}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
DATA_DIR="${DATA_DIR:-/var/lib/b2c-store}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/b2c-store}"

PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0

line() {
  printf '%s\n' '------------------------------------------------------------'
}

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  printf '[PASS] %s\n' "$1"
}

warn() {
  WARN_COUNT=$((WARN_COUNT + 1))
  printf '[WARN] %s\n' "$1"
}

fail() {
  FAIL_COUNT=$((FAIL_COUNT + 1))
  printf '[FAIL] %s\n' "$1"
}

have_cmd() {
  command -v "$1" >/dev/null 2>&1
}

env_has_key() {
  local key="$1"
  [ -f "$ENV_FILE" ] && grep -Eq "^[[:space:]]*${key}=" "$ENV_FILE"
}

env_value() {
  local key="$1"
  if [ ! -f "$ENV_FILE" ]; then
    return 0
  fi
  grep -E "^[[:space:]]*${key}=" "$ENV_FILE" | tail -n 1 | sed -E "s/^[[:space:]]*${key}=//; s/^['\"]//; s/['\"]$//"
}

file_mode() {
  if stat -c '%a' "$1" >/dev/null 2>&1; then
    stat -c '%a' "$1"
  else
    stat -f '%Lp' "$1" 2>/dev/null || true
  fi
}

run_sudo_readonly() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif sudo -n true >/dev/null 2>&1; then
    sudo "$@"
  else
    return 126
  fi
}

listening_lines() {
  if have_cmd ss; then
    ss -lntp 2>/dev/null || ss -lnt 2>/dev/null || true
  elif have_cmd netstat; then
    netstat -lnt 2>/dev/null || true
  else
    return 1
  fi
}

check_path_exists() {
  local path="$1"
  local label="$2"
  if [ -e "$path" ]; then
    pass "$label exists: $path"
  else
    fail "$label missing: $path"
  fi
}

check_env_permissions() {
  if [ ! -f "$ENV_FILE" ]; then
    fail ".env missing: $ENV_FILE"
    return
  fi

  pass ".env exists"
  local mode
  mode="$(file_mode "$ENV_FILE")"
  case "$mode" in
    600|640)
      pass ".env permissions look restricted ($mode)"
      ;;
    644)
      warn ".env permissions are readable by all users (644); prefer 600 or 640"
      ;;
    "")
      warn "Could not determine .env permissions"
      ;;
    *)
      warn ".env permissions are $mode; prefer 600 or 640"
      ;;
  esac
}

check_env_keys() {
  if env_has_key "APP_ENCRYPTION_KEY"; then
    pass "APP_ENCRYPTION_KEY is configured"
  else
    fail "APP_ENCRYPTION_KEY is missing; encrypted settings cannot be saved safely"
  fi

  if env_has_key "DATABASE_URL"; then
    pass "DATABASE_URL is configured"
  else
    fail "DATABASE_URL is missing"
  fi
}

check_pm2() {
  if ! have_cmd pm2; then
    warn "pm2 command not found"
    return
  fi

  if pm2 jlist >/tmp/b2c-store-pm2-jlist.json 2>/dev/null; then
    if grep -q "\"name\":\"$APP_NAME\"" /tmp/b2c-store-pm2-jlist.json && grep -q '"status":"online"' /tmp/b2c-store-pm2-jlist.json; then
      pass "PM2 app '$APP_NAME' is online"
    elif grep -q "\"name\":\"$APP_NAME\"" /tmp/b2c-store-pm2-jlist.json; then
      fail "PM2 app '$APP_NAME' exists but is not online"
    else
      fail "PM2 app '$APP_NAME' was not found"
    fi
    rm -f /tmp/b2c-store-pm2-jlist.json
  else
    warn "Could not query PM2 status"
  fi

  if pm2 conf pm2-logrotate >/tmp/b2c-store-pm2-logrotate.txt 2>/dev/null; then
    if grep -qi "pm2-logrotate" /tmp/b2c-store-pm2-logrotate.txt; then
      pass "PM2 logrotate appears installed"
      grep -E "max_size|retain|compress" /tmp/b2c-store-pm2-logrotate.txt | sed 's/^/[INFO] pm2-logrotate /' || true
    else
      warn "PM2 logrotate config did not show expected output"
    fi
    rm -f /tmp/b2c-store-pm2-logrotate.txt
  else
    warn "PM2 logrotate is not installed or not readable"
  fi
}

check_ports() {
  local ports
  if ! ports="$(listening_lines)"; then
    warn "Neither ss nor netstat is available; skipping port checks"
    return
  fi

  if printf '%s\n' "$ports" | grep -Eq '(^|[[:space:]])127\.0\.0\.1:3000([[:space:]]|$)|(^|[[:space:]])\[::1\]:3000([[:space:]]|$)'; then
    pass "Next.js port 3000 listens on localhost"
  elif printf '%s\n' "$ports" | grep -Eq '(^|[[:space:]])0\.0\.0\.0:3000([[:space:]]|$)|(^|[[:space:]])\*:3000([[:space:]]|$)|(^|[[:space:]]):::3000([[:space:]]|$)'; then
    fail "Next.js port 3000 listens on all interfaces"
  elif printf '%s\n' "$ports" | grep -q ':3000'; then
    warn "Port 3000 is listening, but not clearly on 127.0.0.1"
  else
    warn "Port 3000 is not listening"
  fi

  if printf '%s\n' "$ports" | grep -Eq '(^|[[:space:]])127\.0\.0\.1:3306([[:space:]]|$)|(^|[[:space:]])\[::1\]:3306([[:space:]]|$)'; then
    pass "MySQL port 3306 listens on localhost"
  elif printf '%s\n' "$ports" | grep -Eq '(^|[[:space:]])0\.0\.0\.0:3306([[:space:]]|$)|(^|[[:space:]])\*:3306([[:space:]]|$)|(^|[[:space:]]):::3306([[:space:]]|$)'; then
    fail "MySQL port 3306 listens on all interfaces"
  elif printf '%s\n' "$ports" | grep -q ':3306'; then
    warn "Port 3306 is listening, but not clearly on 127.0.0.1"
  else
    warn "Port 3306 is not listening"
  fi

  if printf '%s\n' "$ports" | grep -q ':80'; then
    pass "HTTP port 80 is listening"
  else
    warn "HTTP port 80 is not listening"
  fi

  if printf '%s\n' "$ports" | grep -q ':443'; then
    pass "HTTPS port 443 is listening"
  else
    warn "HTTPS port 443 is not listening"
  fi
}

check_ufw() {
  if ! have_cmd ufw; then
    warn "ufw command not found"
    return
  fi

  local output
  if output="$(run_sudo_readonly ufw status 2>/dev/null)"; then
    if printf '%s\n' "$output" | grep -qi "Status: active"; then
      pass "UFW is active"
    elif printf '%s\n' "$output" | grep -qi "Status: inactive"; then
      warn "UFW is inactive"
    else
      warn "Could not determine UFW status"
    fi
  else
    warn "Could not read UFW status without sudo access"
  fi
}

check_nginx() {
  if ! have_cmd nginx; then
    warn "nginx command not found"
    return
  fi

  if run_sudo_readonly nginx -t >/tmp/b2c-store-nginx-test.txt 2>&1; then
    pass "nginx -t passed"
  else
    warn "nginx -t did not pass or requires sudo; inspect Nginx manually"
  fi
  rm -f /tmp/b2c-store-nginx-test.txt
}

check_backup_scripts() {
  local scripts=(
    "deploy/backup-database.sh"
    "deploy/backup-uploads.sh"
    "deploy/backup-all.sh"
    "deploy/prune-backups.sh"
  )

  local script
  for script in "${scripts[@]}"; do
    if [ ! -f "$script" ]; then
      fail "Backup script missing: $script"
      continue
    fi

    if [ -x "$script" ]; then
      pass "Backup script exists and is executable: $script"
    else
      warn "Backup script exists but is not executable: $script"
    fi

    if bash -n "$script"; then
      pass "Shell syntax OK: $script"
    else
      fail "Shell syntax failed: $script"
    fi
  done
}

check_recent_backup() {
  local db_backup_dir="$BACKUP_DIR/database"
  if [ ! -d "$db_backup_dir" ]; then
    warn "Database backup directory missing: $db_backup_dir"
    return
  fi

  local latest
  latest="$(find "$db_backup_dir" -type f -name '*.sql.gz' -print 2>/dev/null | sort | tail -n 1)"
  if [ -z "$latest" ]; then
    warn "No database .sql.gz backups found in $db_backup_dir"
    return
  fi

  if find "$db_backup_dir" -type f -name '*.sql.gz' -mtime -7 -print -quit 2>/dev/null | grep -q .; then
    pass "Recent database backup exists within 7 days"
  else
    warn "Database backups exist, but none are newer than 7 days"
  fi
}

check_disk() {
  local used
  used="$(df -P / 2>/dev/null | awk 'NR==2 {gsub(/%/, "", $5); print $5}')"
  if [ -z "$used" ]; then
    warn "Could not read disk usage for /"
    return
  fi

  if [ "$used" -lt 80 ]; then
    pass "Disk usage is ${used}%"
  elif [ "$used" -le 90 ]; then
    warn "Disk usage is ${used}%"
  else
    fail "Disk usage is ${used}%"
  fi
}

check_memory() {
  if ! have_cmd free; then
    warn "free command not found; skipping memory/swap check"
    return
  fi

  local mem_mb swap_mb
  mem_mb="$(free -m | awk '/^Mem:/ {print $2}')"
  swap_mb="$(free -m | awk '/^Swap:/ {print $2}')"

  if [ -n "$mem_mb" ] && [ "$mem_mb" -ge 4096 ]; then
    pass "Memory is ${mem_mb}MB"
  else
    warn "Memory is ${mem_mb:-unknown}MB; production build is safer with 4GB+"
  fi

  if [ -n "$swap_mb" ] && [ "$swap_mb" -gt 0 ]; then
    pass "Swap is configured (${swap_mb}MB)"
  else
    warn "Swap is not configured"
  fi
}

check_local_site() {
  if ! have_cmd curl; then
    warn "curl command not found; skipping site checks"
    return
  fi

  local status
  status="$(curl -sS -o /dev/null -w '%{http_code}' -I --max-time 5 http://127.0.0.1:3000 2>/dev/null || true)"
  case "$status" in
    200|301|302|307|308)
      pass "Local site responds on http://127.0.0.1:3000 ($status)"
      ;;
    "")
      warn "Local site check failed"
      ;;
    *)
      warn "Local site returned HTTP $status"
      ;;
  esac

  local site_url
  site_url="$(env_value "NEXT_PUBLIC_SITE_URL")"
  if [ -z "$site_url" ]; then
    site_url="$(env_value "APP_URL")"
  fi
  if [ -z "$site_url" ]; then
    site_url="$(env_value "NEXTAUTH_URL")"
  fi

  if [ -z "$site_url" ]; then
    warn "No site URL found in .env; skipping sitemap/robots checks"
    return
  fi

  local sitemap_status robots_status
  sitemap_status="$(curl -sS -o /dev/null -w '%{http_code}' -I --max-time 8 "${site_url%/}/sitemap.xml" 2>/dev/null || true)"
  robots_status="$(curl -sS -o /dev/null -w '%{http_code}' -I --max-time 8 "${site_url%/}/robots.txt" 2>/dev/null || true)"

  case "$sitemap_status" in
    200|301|302|307|308) pass "sitemap.xml responds ($sitemap_status)" ;;
    *) warn "sitemap.xml check returned ${sitemap_status:-no response}" ;;
  esac

  case "$robots_status" in
    200|301|302|307|308) pass "robots.txt responds ($robots_status)" ;;
    *) warn "robots.txt check returned ${robots_status:-no response}" ;;
  esac
}

main() {
  line
  printf 'B2C Store Security Check\n'
  line
  printf '[INFO] App directory: %s\n' "$APP_DIR"
  printf '[INFO] Data directory: %s\n' "$DATA_DIR"
  printf '[INFO] Backup directory: %s\n' "$BACKUP_DIR"
  line

  check_path_exists "$APP_DIR" "App directory"
  check_path_exists "$DATA_DIR" "Data directory"
  check_path_exists "$BACKUP_DIR" "Backup directory"
  check_env_permissions
  check_env_keys
  check_pm2
  check_ports
  check_ufw
  check_nginx
  check_backup_scripts
  check_recent_backup
  check_disk
  check_memory
  check_local_site

  line
  printf 'Summary: PASS=%s WARN=%s FAIL=%s\n' "$PASS_COUNT" "$WARN_COUNT" "$FAIL_COUNT"
  line

  if [ "$FAIL_COUNT" -gt 0 ]; then
    exit 1
  fi
}

main "$@"
