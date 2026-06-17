#!/usr/bin/env bash
set -u

APP_DIR="${APP_DIR:-/opt/b2c-store}"
APP_NAME="${PM2_APP_NAME:-b2c-store}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
DATA_DIR="${DATA_DIR:-/var/lib/b2c-store}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/b2c-store}"
LOCAL_URL="${LOCAL_URL:-http://127.0.0.1:3000}"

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

http_status() {
  local url="$1"
  curl -L -s -o /dev/null -w "%{http_code}" --max-time 15 "$url" 2>/dev/null || printf '000'
}

http_status_no_follow() {
  local url="$1"
  curl -s -o /dev/null -w "%{http_code}" --max-time 15 "$url" 2>/dev/null || printf '000'
}

status_in() {
  local status="$1"
  shift
  local allowed
  for allowed in "$@"; do
    [ "$status" = "$allowed" ] && return 0
  done
  return 1
}

detect_site_url() {
  if [ -n "${SITE_URL:-}" ]; then
    printf '%s' "${SITE_URL%/}"
    return
  fi

  local value
  value="$(env_value NEXT_PUBLIC_SITE_URL)"
  if [ -z "$value" ]; then value="$(env_value SITE_URL)"; fi
  if [ -z "$value" ]; then value="$(env_value APP_URL)"; fi

  if [ -n "$value" ]; then
    printf '%s' "${value%/}"
  fi
}

check_basic_environment() {
  line
  printf 'Basic environment\n'
  line

  if [ -d "$APP_DIR" ]; then
    pass "App directory exists: $APP_DIR"
  else
    warn "App directory not found: $APP_DIR (running locally may be OK)"
  fi

  if [ -f "$ENV_FILE" ]; then
    pass ".env exists"
    local mode
    mode="$(file_mode "$ENV_FILE")"
    case "$mode" in
      600|640) pass ".env permissions look restricted ($mode)" ;;
      644) warn ".env permissions are world-readable (644); prefer 600 or 640" ;;
      "") warn "Could not determine .env permissions" ;;
      *) warn ".env permissions are $mode; prefer 600 or 640" ;;
    esac
  else
    fail ".env missing: $ENV_FILE"
  fi

  if env_has_key "DATABASE_URL"; then pass "DATABASE_URL is configured"; else fail "DATABASE_URL is missing"; fi
  if env_has_key "APP_ENCRYPTION_KEY"; then pass "APP_ENCRYPTION_KEY is configured"; else fail "APP_ENCRYPTION_KEY is missing"; fi

  if have_cmd pnpm; then pass "pnpm is available"; else fail "pnpm command not found"; fi
  if have_cmd node; then pass "node is available ($(node -v 2>/dev/null || true))"; else fail "node command not found"; fi

  if have_cmd git && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    pass "Current git commit: $(git rev-parse --short HEAD 2>/dev/null)"
  else
    warn "Could not determine current git commit"
  fi
}

check_pm2_and_local_site() {
  line
  printf 'PM2 and local site\n'
  line

  if ! have_cmd pm2; then
    warn "pm2 command not found"
  elif pm2 jlist >/tmp/b2c-launch-pm2.json 2>/dev/null; then
    if grep -q "\"name\":\"$APP_NAME\"" /tmp/b2c-launch-pm2.json && grep -q '"status":"online"' /tmp/b2c-launch-pm2.json; then
      pass "PM2 app '$APP_NAME' is online"
    elif grep -q "\"name\":\"$APP_NAME\"" /tmp/b2c-launch-pm2.json; then
      fail "PM2 app '$APP_NAME' exists but is not online"
    else
      fail "PM2 app '$APP_NAME' was not found"
    fi
    rm -f /tmp/b2c-launch-pm2.json
  else
    warn "Could not query PM2 status"
  fi

  if have_cmd pm2 && pm2 conf pm2-logrotate >/tmp/b2c-launch-logrotate.txt 2>/dev/null; then
    if grep -qi "pm2-logrotate" /tmp/b2c-launch-logrotate.txt; then
      pass "pm2-logrotate appears installed"
    else
      warn "pm2-logrotate config did not show expected output"
    fi
    rm -f /tmp/b2c-launch-logrotate.txt
  else
    warn "pm2-logrotate is not installed or not readable"
  fi

  local status
  status="$(http_status_no_follow "$LOCAL_URL")"
  if status_in "$status" 200 307 308; then
    pass "Local site responds at $LOCAL_URL ($status)"
  else
    warn "Local site returned HTTP $status at $LOCAL_URL"
  fi
}

check_security_script() {
  line
  printf 'Security check\n'
  line

  if [ ! -f "deploy/security-check.sh" ]; then
    warn "deploy/security-check.sh not found"
    return
  fi

  local output summary fail_count warn_count
  output="$(bash deploy/security-check.sh 2>&1)"
  printf '%s\n' "$output"
  summary="$(printf '%s\n' "$output" | grep -E 'Summary: PASS=[0-9]+ WARN=[0-9]+ FAIL=[0-9]+' | tail -n 1 || true)"
  fail_count="$(printf '%s' "$summary" | sed -nE 's/.*FAIL=([0-9]+).*/\1/p')"
  warn_count="$(printf '%s' "$summary" | sed -nE 's/.*WARN=([0-9]+).*/\1/p')"

  if [ -z "$summary" ]; then
    warn "security-check summary not found; please review output above"
  elif [ "${fail_count:-0}" -gt 0 ]; then
    fail "security-check reported FAIL=$fail_count"
  elif [ "${warn_count:-0}" -gt 0 ]; then
    warn "security-check reported WARN=$warn_count"
  else
    pass "security-check reported no FAIL/WARN"
  fi
}

check_url_expectation() {
  local base="$1"
  local path="$2"
  shift 2
  local url status
  url="${base}${path}"
  status="$(http_status_no_follow "$url")"
  if status_in "$status" "$@"; then
    pass "$path responds with HTTP $status"
  else
    fail "$path returned HTTP $status (expected: $*)"
  fi
}

check_public_pages() {
  local site_url="$1"
  line
  printf 'Public pages\n'
  line

  if [ -z "$site_url" ]; then
    warn "SITE_URL not configured; public URL checks skipped"
    return
  fi

  check_url_expectation "$site_url" "/" 200 301 302 307 308
  check_url_expectation "$site_url" "/en" 200
  check_url_expectation "$site_url" "/products" 200
  check_url_expectation "$site_url" "/en/products" 200
  check_url_expectation "$site_url" "/contact-us" 200
  check_url_expectation "$site_url" "/en/contact-us" 200
  check_url_expectation "$site_url" "/faq" 200
  check_url_expectation "$site_url" "/en/faq" 200
  check_url_expectation "$site_url" "/blog" 200
  check_url_expectation "$site_url" "/en/blog" 200
  check_url_expectation "$site_url" "/cart" 200
  check_url_expectation "$site_url" "/checkout" 200 302 307
  check_url_expectation "$site_url" "/sitemap.xml" 200
  check_url_expectation "$site_url" "/robots.txt" 200
}

check_scan_paths() {
  local site_url="$1"
  line
  printf 'Scan paths\n'
  line

  if [ -z "$site_url" ]; then
    warn "SITE_URL not configured; scan path checks skipped"
    return
  fi

  local path status
  for path in /adminer.php /xmlrpc.php /proxy /signin /404.html; do
    status="$(http_status_no_follow "${site_url}${path}")"
    if [ "$status" = "404" ]; then
      pass "$path returns 404"
    elif [ "$status" = "500" ]; then
      fail "$path returns 500"
    else
      warn "$path returns HTTP $status; expected 404"
    fi
  done
}

check_policy_pages() {
  local site_url="$1"
  line
  printf 'Policy pages\n'
  line

  if [ -z "$site_url" ]; then
    warn "SITE_URL not configured; policy page checks skipped"
    return
  fi

  local path status
  for path in /privacy-policy /terms-of-service /shipping-policy /refund-policy /payment-policy; do
    status="$(http_status_no_follow "${site_url}${path}")"
    if [ "$status" = "200" ]; then
      pass "$path exists"
    else
      fail "$path returned HTTP $status"
    fi
  done
}

check_database_readonly() {
  line
  printf 'Database readonly business checks\n'
  line

  if ! have_cmd node; then
    fail "node command not found; cannot run Prisma readonly checks"
    return
  fi

  node <<'NODE'
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

function out(level, message) {
  console.log(`DB_${level}: ${message}`);
}

function value(setting) {
  return setting && setting.value && typeof setting.value === "object" ? setting.value : {};
}

function hasText(v) {
  return typeof v === "string" && v.trim().length > 0;
}

(async () => {
  const [visibleProducts, settings] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      take: 20,
      select: {
        id: true,
        basePriceCents: true,
        images: { take: 1, select: { id: true } }
      }
    }),
    prisma.systemSetting.findMany({
      where: {
        key: {
          in: [
            "payment.settings",
            "notification_settings",
            "contact.settings",
            "footer_settings",
            "seo.settings",
            "frontend_site_name"
          ]
        }
      },
      select: { key: true, value: true }
    })
  ]);

  const byKey = Object.fromEntries(settings.map((item) => [item.key, item]));
  const payment = value(byKey["payment.settings"]);
  const notification = value(byKey["notification_settings"]);
  const contact = value(byKey["contact.settings"]);
  const footer = value(byKey["footer_settings"]);
  const seo = value(byKey["seo.settings"]);

  if (visibleProducts.length > 0) out("PASS", `Visible active products: ${visibleProducts.length}`);
  else out("FAIL", "No ACTIVE product found");

  if (visibleProducts.some((product) => Number(product.basePriceCents) > 0)) out("PASS", "At least one visible product has price");
  else out("FAIL", "No visible product has a positive price");

  if (visibleProducts.some((product) => product.images.length > 0)) out("PASS", "At least one visible product has image");
  else out("WARN", "No visible product image found");

  const stripe = payment.stripe || {};
  const paypal = payment.paypal || {};
  const alipay = payment.alipay || {};
  const wechatPay = payment.wechatPay || {};
  const enabledPayments = [
    stripe.enabled,
    paypal.enabled,
    alipay.enabled,
    wechatPay.enabled
  ].filter(Boolean).length;

  if (enabledPayments > 0) out("PASS", `Enabled payment methods: ${enabledPayments}`);
  else out("FAIL", "No enabled payment method found");

  if (stripe.enabled && (!hasText(stripe.publishableKey) || !hasText(stripe.secretKey))) {
    out("FAIL", "Stripe enabled but key configuration is incomplete");
  }
  if (paypal.enabled && (!hasText(paypal.clientId) || !hasText(paypal.clientSecret))) {
    out("FAIL", "PayPal enabled but client configuration is incomplete");
  }
  if (alipay.enabled && alipay.mode === "manual_qr" && !hasText(alipay.qrCodeUrl)) {
    out("FAIL", "Alipay manual QR enabled but QR code is missing");
  }
  if (wechatPay.enabled && wechatPay.mode === "manual_qr" && !hasText(wechatPay.qrCodeUrl)) {
    out("FAIL", "WeChat Pay manual QR enabled but QR code is missing");
  }

  const telegramReady = notification.telegramEnabled && hasText(notification.telegramBotToken) && hasText(notification.telegramChatId);
  const smtpReady = notification.emailEnabled && notification.emailProvider === "smtp" && hasText(notification.smtpHost) && hasText(notification.smtpUser) && hasText(notification.smtpPassword);
  const gmailReady = notification.emailEnabled && notification.emailProvider === "gmail_api" && hasText(notification.gmailClientId) && hasText(notification.gmailClientSecret) && hasText(notification.gmailRefreshToken) && hasText(notification.gmailSenderEmail);

  if (telegramReady || smtpReady || gmailReady) out("PASS", "At least one admin notification channel is configured");
  else out("FAIL", "No complete admin notification channel found");

  if (notification.telegramEnabled && !telegramReady) out("FAIL", "Telegram enabled but token/chat id is incomplete");
  if (notification.emailProvider === "smtp" && notification.emailEnabled && !smtpReady) out("FAIL", "SMTP enabled but configuration is incomplete");
  if (notification.emailProvider === "gmail_api" && notification.emailEnabled && !gmailReady) out("FAIL", "Gmail API enabled but configuration is incomplete");

  const contactEmail = contact.contactEmail || footer.contactEmail;
  const contactPhone = contact.phone || contact.phoneNumber || contact.whatsapp || contact.whatsappNumber || footer.phone;
  const companyName = contact.companyName || footer.companyName || byKey["frontend_site_name"]?.value;

  if (hasText(contactEmail)) out("PASS", "Contact email is configured");
  else out("WARN", "Contact email is missing");
  if (hasText(contactPhone)) out("PASS", "Contact phone or WhatsApp is configured");
  else out("WARN", "Contact phone/WhatsApp is missing");
  if (hasText(companyName)) out("PASS", "Company or brand name is configured");
  else out("WARN", "Company or brand name is missing");

  if (hasText(seo.siteUrl) || hasText(process.env.NEXT_PUBLIC_SITE_URL) || hasText(process.env.SITE_URL) || hasText(process.env.APP_URL)) {
    out("PASS", "Site URL is configured");
  } else {
    out("FAIL", "Site URL is missing");
  }

  if (seo.indexingEnabled === false) out("FAIL", "SEO indexing is disabled");
  else out("PASS", "SEO indexing is enabled or default-enabled");

  if (seo.sitemap && seo.sitemap.enabled === false) out("WARN", "Sitemap is disabled in SEO settings");
  else out("PASS", "Sitemap is enabled or default-enabled");
})()
  .catch((error) => {
    out("FAIL", `Prisma readonly checks failed: ${error && error.name ? error.name : "unknown_error"}`);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
NODE
}

collect_database_results() {
  local output line level message
  output="$(check_database_readonly 2>&1)"
  while IFS= read -r line; do
    case "$line" in
      DB_PASS:*) message="${line#DB_PASS: }"; pass "$message" ;;
      DB_WARN:*) message="${line#DB_WARN: }"; warn "$message" ;;
      DB_FAIL:*) message="${line#DB_FAIL: }"; fail "$message" ;;
      *) printf '%s\n' "$line" ;;
    esac
  done <<< "$output"
}

check_backups() {
  line
  printf 'Backups\n'
  line

  if [ -f "deploy/backup-database.sh" ]; then pass "deploy/backup-database.sh exists"; else fail "deploy/backup-database.sh missing"; fi

  local db_backup_dir="$BACKUP_DIR/database"
  if [ -d "$db_backup_dir" ]; then
    pass "Database backup directory exists: $db_backup_dir"
    local recent
    recent="$(find "$db_backup_dir" -type f -mtime -7 \( -name '*.sql.gz' -o -name '*.sql' \) 2>/dev/null | head -n 1 || true)"
    if [ -n "$recent" ]; then pass "Recent database backup found within 7 days"; else fail "No database backup found within 7 days"; fi
  else
    fail "Database backup directory missing: $db_backup_dir"
  fi

  case "$BACKUP_DIR" in
    "$APP_DIR"/*|"$APP_DIR/public"/*) fail "Backup directory appears to be inside app/web directory: $BACKUP_DIR" ;;
    *) pass "Backup directory is outside app directory" ;;
  esac
}

check_upload_dirs() {
  line
  printf 'Upload directories\n'
  line

  local upload_dir="$DATA_DIR/uploads"
  local private_dir="$DATA_DIR/private"

  if [ -d "$upload_dir" ]; then
    pass "Uploads directory exists: $upload_dir"
    local mode
    mode="$(file_mode "$upload_dir")"
    case "$mode" in
      777) fail "Uploads directory permissions are too broad (777)" ;;
      775|755|750|770|700) pass "Uploads directory permissions look acceptable ($mode)" ;;
      "") warn "Could not determine uploads directory permissions" ;;
      *) warn "Uploads directory permissions are $mode; please review" ;;
    esac
  else
    fail "Uploads directory missing: $upload_dir"
  fi

  if [ -d "$private_dir" ]; then pass "Private storage directory exists: $private_dir"; else warn "Private storage directory missing: $private_dir"; fi

  case "$upload_dir" in
    "$APP_DIR/public"/*) fail "Uploads directory is under public web directory" ;;
    *) pass "Uploads directory is not under app public directory" ;;
  esac
}

check_logs() {
  line
  printf 'Recent PM2 logs\n'
  line

  if ! have_cmd pm2; then
    warn "pm2 command not found; skipping log scan"
    return
  fi

  local output
  output="$(pm2 logs "$APP_NAME" --lines 100 --nostream 2>/dev/null || true)"
  if [ -z "$output" ]; then
    warn "Could not read PM2 logs for $APP_NAME"
    return
  fi

  local patterns
  patterns="$(printf '%s\n' "$output" | grep -E 'MODULE_NOT_FOUND|PrismaClientKnownRequestError|Unhandled|ECONNREFUSED' || true)"
  if [ -n "$patterns" ]; then
    warn "Recent PM2 logs contain notable errors:"
    printf '%s\n' "$patterns" | tail -n 10 | sed 's/^/[INFO] /'
  else
    pass "Recent PM2 logs do not contain known blocking patterns"
  fi
}

main() {
  local site_url
  site_url="$(detect_site_url)"

  line
  printf 'B2C Store Launch Readiness Check\n'
  line
  if [ -n "$site_url" ]; then
    printf '[INFO] SITE_URL=%s\n' "$site_url"
  else
    printf '[INFO] SITE_URL not configured; using local checks where possible\n'
  fi

  check_basic_environment
  check_pm2_and_local_site
  check_security_script
  check_public_pages "$site_url"
  check_scan_paths "$site_url"
  collect_database_results
  check_policy_pages "$site_url"
  check_backups
  check_upload_dirs
  check_logs

  line
  printf 'Summary: PASS=%s WARN=%s FAIL=%s\n' "$PASS_COUNT" "$WARN_COUNT" "$FAIL_COUNT"
  line

  if [ "$FAIL_COUNT" -gt 0 ]; then
    exit 1
  fi

  exit 0
}

main "$@"
