#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

SITE=""
FORBIDDEN_DOMAINS=()
STRICT_BRAND=false
PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0
TEMP_FILES=()

usage() {
  cat <<'EOF'
Audit one B2C site's public brand and domain isolation without printing secrets.

Usage:
  audit-site.sh --site SITE [--forbidden-domain DOMAIN ...] [--strict-brand]

Checks:
  registry, public env keys, runtime source, database text/JSON columns,
  robots.txt, sitemap.xml, homepage canonical/Open Graph/Twitter tags,
  PM2 status, and the registered localhost health endpoint.

Other registered/known site domains are forbidden automatically. Documentation is
not scanned, so references to test domains in operational docs are not fatal.
--strict-brand makes generic B2C Store branding fatal for production/client sites.
Any FAIL produces exit 1; WARN-only and all-PASS audits exit 0.
EOF
}

cleanup() {
  local file
  for file in "${TEMP_FILES[@]:-}"; do
    [[ -z "$file" || ! -f "$file" ]] || rm -f "$file"
  done
}
trap cleanup EXIT INT TERM

pass() { PASS_COUNT=$((PASS_COUNT + 1)); printf '[PASS] %s\n' "$*"; }
warn() { WARN_COUNT=$((WARN_COUNT + 1)); printf '[WARN] %s\n' "$*"; }
fail_check() { FAIL_COUNT=$((FAIL_COUNT + 1)); printf '[FAIL] %s\n' "$*"; }
fatal() { echo "ERROR: $*" >&2; exit 1; }

add_forbidden_domain() {
  local domain="${1#http://}"
  domain="${domain#https://}"
  domain="${domain%%/*}"
  domain="${domain%%:*}"
  domain="$(printf '%s' "$domain" | tr '[:upper:]' '[:lower:]')"
  [[ "$domain" =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$ ]] \
    || fatal "Invalid forbidden domain: $1"
  [[ "$domain" == "$SITE_DOMAIN" ]] && return 0
  local existing
  for existing in "${FORBIDDEN_DOMAINS[@]:-}"; do
    [[ "$existing" == "$domain" ]] && return 0
  done
  FORBIDDEN_DOMAINS+=("$domain")
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --forbidden-domain) FORBIDDEN_DOMAINS+=("${2:-}"); shift 2 ;;
    --strict-brand) STRICT_BRAND=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fatal "Unknown argument: $1" ;;
  esac
done

validate_registry_site "$SITE" || fatal "--site is required and must be a safe lowercase site slug."
RAW_FORBIDDEN_DOMAINS=("${FORBIDDEN_DOMAINS[@]:-}")
FORBIDDEN_DOMAINS=()
load_site_registry "$SITE" || exit 1
[[ -n "$SITE_DOMAIN" ]] || fatal "Site domain is missing from registry/default inference."
SITE_DOMAIN="$(printf '%s' "$SITE_DOMAIN" | tr '[:upper:]' '[:lower:]')"

for domain in "${RAW_FORBIDDEN_DOMAINS[@]:-}"; do
  [[ -z "$domain" ]] || add_forbidden_domain "$domain"
done
[[ "$SITE_DOMAIN" == "ssrchina.com" ]] || add_forbidden_domain "ssrchina.com"
[[ "$SITE_DOMAIN" == "coldshrink.xyz" ]] || add_forbidden_domain "coldshrink.xyz"

shopt -s nullglob
for registry_file in "$REGISTRY_ROOT"/*.site.env; do
  registry_domain="$(awk -F= '$1 == "DOMAIN" {print $2; exit}' "$registry_file")"
  [[ -z "$registry_domain" ]] || add_forbidden_domain "$registry_domain"
done

EXPECTED_URL="https://$SITE_DOMAIN"
ENV_FILE="$SITE_APP_DIR/.env"

echo "Site audit: $SITE"
echo "Role: $SITE_ROLE"
echo "Domain: $SITE_DOMAIN"
echo "Expected URL: $EXPECTED_URL"
echo "App: $SITE_APP_DIR"
echo "Data: $SITE_DATA_DIR"
echo "PM2: $SITE_PM2_NAME"
echo "Port: ${SITE_PORT:-not recorded}"
echo "Forbidden domains: ${FORBIDDEN_DOMAINS[*]:-none}"
echo
pass "Registry/default metadata loaded from $SITE_REGISTRY_SOURCE"

brand_issue() {
  if $STRICT_BRAND && [[ "$SITE_ROLE" == "production" || "$SITE_ROLE" == "client" ]]; then
    fail_check "$*"
  else
    warn "$*"
  fi
}

contains_forbidden_file() {
  local file="$1" domain
  for domain in "${FORBIDDEN_DOMAINS[@]:-}"; do
    if grep -qiF "$domain" "$file"; then
      printf '%s' "$domain"
      return 0
    fi
  done
  return 1
}

if [[ ! -f "$ENV_FILE" ]]; then
  fail_check "Site env is missing: $ENV_FILE"
else
  forbidden_env="$(contains_forbidden_file "$ENV_FILE" || true)"
  if [[ -n "$forbidden_env" ]]; then
    fail_check ".env contains forbidden domain $forbidden_env (values are intentionally hidden)"
  else
    pass ".env contains no forbidden site domain"
  fi

  url_keys=(APP_URL NEXT_PUBLIC_SITE_URL NEXTAUTH_URL)
  for key in "${url_keys[@]}"; do
    value="$(read_site_env_value "$ENV_FILE" "$key" || true)"
    normalized="${value%/}"
    if [[ "$normalized" == "$EXPECTED_URL" ]]; then
      pass ".env $key matches the expected site URL"
    else
      fail_check ".env $key is missing or does not match $EXPECTED_URL (actual value hidden)"
    fi
  done

  path_checks=(
    "UPLOAD_BASE_DIR|$SITE_DATA_DIR"
    "PRODUCT_IMAGE_DIR|$SITE_DATA_DIR/uploads/products/images"
    "DIGITAL_FILE_DIR|$SITE_DATA_DIR/private/digital-files"
    "TEMP_UPLOAD_DIR|$SITE_DATA_DIR/temp/uploads"
  )
  for path_check in "${path_checks[@]}"; do
    key="${path_check%%|*}"
    expected_path="${path_check#*|}"
    value="$(read_site_env_value "$ENV_FILE" "$key" || true)"
    if [[ "$value" == "$expected_path" ]]; then
      pass ".env $key matches the registered data directory"
    else
      fail_check ".env $key is missing or does not match the registered data directory (actual value hidden)"
    fi
  done
fi

runtime_roots=()
if [[ -d "$SITE_APP_DIR/src" ]]; then
  runtime_roots+=("$SITE_APP_DIR/src")
else
  for candidate in app components lib; do
    [[ ! -d "$SITE_APP_DIR/$candidate" ]] || runtime_roots+=("$SITE_APP_DIR/$candidate")
  done
fi

if (( ${#runtime_roots[@]} == 0 )); then
  fail_check "No runtime source directory was found under $SITE_APP_DIR"
else
  runtime_failed=false
  for domain in "${FORBIDDEN_DOMAINS[@]:-}"; do
    matches="$(find "${runtime_roots[@]}" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.jsx' -o -name '*.mjs' -o -name '*.cjs' \) -exec grep -IlF "$domain" {} + 2>/dev/null || true)"
    if [[ -n "$matches" ]]; then
      runtime_failed=true
      fail_check "Runtime source contains forbidden domain $domain"
      printf '%s\n' "$matches" | sed "s#^$SITE_APP_DIR/##" | sed -n '1,10p' | sed 's/^/       - /'
    fi
  done
  $runtime_failed || pass "Runtime source contains no forbidden site domain"
fi

audit_database() {
  local mysql_file columns_file query_file db_matches domain table column escaped_table escaped_column
  command -v node >/dev/null 2>&1 || { warn "Database audit skipped because node is unavailable"; return; }
  command -v mysql >/dev/null 2>&1 || { warn "Database audit skipped because mysql client is unavailable"; return; }
  [[ -f "$ENV_FILE" ]] || { fail_check "Database audit cannot read the missing site env"; return; }

  mysql_file="$(mktemp "${TMPDIR:-/tmp}/b2c-audit-mysql.XXXXXX")"
  columns_file="$(mktemp "${TMPDIR:-/tmp}/b2c-audit-columns.XXXXXX")"
  query_file="$(mktemp "${TMPDIR:-/tmp}/b2c-audit-query.XXXXXX")"
  TEMP_FILES+=("$mysql_file" "$columns_file" "$query_file")
  chmod 600 "$mysql_file" "$columns_file" "$query_file"

  if ! node - "$ENV_FILE" "$mysql_file" <<'NODE'
const fs = require("fs");
const [envFile, outputFile] = process.argv.slice(2);
const line = fs.readFileSync(envFile, "utf8").split(/\r?\n/).find((item) => /^\s*DATABASE_URL\s*=/.test(item));
if (!line) throw new Error("DATABASE_URL is missing");
let value = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim();
if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
const url = new URL(value);
if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
const quote = (item) => `"${item.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
if (!database) throw new Error("DATABASE_URL database is missing");
fs.writeFileSync(outputFile, [
  "[client]",
  `host=${url.hostname}`,
  `port=${url.port || "3306"}`,
  `user=${decodeURIComponent(url.username)}`,
  `password=${quote(decodeURIComponent(url.password))}`,
  `database=${database}`,
  "default-character-set=utf8mb4",
  ""
].join("\n"), {mode: 0o600});
NODE
  then
    fail_check "Database audit could not parse the site's DATABASE_URL (value hidden)"
    return
  fi

  if ! mysql --defaults-extra-file="$mysql_file" --batch --skip-column-names -e \
    "SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND DATA_TYPE IN ('char','varchar','tinytext','text','mediumtext','longtext','json');" \
    > "$columns_file" 2>/dev/null; then
    fail_check "Database audit connection/query failed (credentials hidden)"
    return
  fi

  : > "$query_file"
  while IFS=$'\t' read -r table column; do
    [[ "$table" =~ ^[A-Za-z0-9_]+$ && "$column" =~ ^[A-Za-z0-9_]+$ ]] || continue
    escaped_table="${table//\`/\`\`}"
    escaped_column="${column//\`/\`\`}"
    for domain in "${FORBIDDEN_DOMAINS[@]:-}"; do
      printf "SELECT '%s.%s (%s)' FROM \`%s\` WHERE LOCATE('%s', LOWER(CAST(\`%s\` AS CHAR))) > 0 LIMIT 1;\n" \
        "$table" "$column" "$domain" "$escaped_table" "$domain" "$escaped_column" >> "$query_file"
    done
  done < "$columns_file"

  if ! db_matches="$(mysql --defaults-extra-file="$mysql_file" --batch --skip-column-names < "$query_file" 2>/dev/null)"; then
    fail_check "Database text audit query failed (credentials and field values hidden)"
    return
  fi
  if [[ -n "$db_matches" ]]; then
    fail_check "Database text/JSON columns contain forbidden site domains"
    printf '%s\n' "$db_matches" | sed -n '1,20p' | sed 's/^/       - /'
  else
    pass "Database text/JSON columns contain no forbidden site domain"
  fi
}

audit_database

fetch_public_file() {
  local label="$1" url="$2" output="$3"
  if curl --fail --silent --show-error --location --max-time 20 "$url" > "$output" 2>/dev/null; then
    pass "$label is reachable: $url"
    return 0
  fi
  fail_check "$label could not be fetched: $url"
  return 1
}

ROBOTS_FILE="$(mktemp "${TMPDIR:-/tmp}/b2c-audit-robots.XXXXXX")"
SITEMAP_FILE="$(mktemp "${TMPDIR:-/tmp}/b2c-audit-sitemap.XXXXXX")"
HOME_FILE="$(mktemp "${TMPDIR:-/tmp}/b2c-audit-home.XXXXXX")"
TEMP_FILES+=("$ROBOTS_FILE" "$SITEMAP_FILE" "$HOME_FILE")
chmod 600 "$ROBOTS_FILE" "$SITEMAP_FILE" "$HOME_FILE"

if fetch_public_file "robots.txt" "$EXPECTED_URL/robots.txt" "$ROBOTS_FILE"; then
  forbidden="$(contains_forbidden_file "$ROBOTS_FILE" || true)"
  [[ -z "$forbidden" ]] && pass "robots.txt contains no forbidden domain" || fail_check "robots.txt contains forbidden domain $forbidden"
  grep -qiF "$SITE_DOMAIN" "$ROBOTS_FILE" && pass "robots.txt references the expected domain" || warn "robots.txt does not reference the expected domain"
fi

if fetch_public_file "sitemap.xml" "$EXPECTED_URL/sitemap.xml" "$SITEMAP_FILE"; then
  forbidden="$(contains_forbidden_file "$SITEMAP_FILE" || true)"
  [[ -z "$forbidden" ]] && pass "sitemap.xml contains no forbidden domain" || fail_check "sitemap.xml contains forbidden domain $forbidden"
  grep -qiF "$SITE_DOMAIN" "$SITEMAP_FILE" && pass "sitemap.xml references the expected domain" || fail_check "sitemap.xml does not reference the expected domain"
fi

if fetch_public_file "Homepage" "$EXPECTED_URL" "$HOME_FILE"; then
  forbidden="$(contains_forbidden_file "$HOME_FILE" || true)"
  [[ -z "$forbidden" ]] && pass "Homepage HTML contains no forbidden domain" || fail_check "Homepage HTML contains forbidden domain $forbidden"

  canonical_tag="$(grep -Eio '<link[^>]+rel=["'\'' ]canonical["'\'' ][^>]*>|<link[^>]+href=["'\''][^"'\'']+["'\''][^>]+rel=["'\'' ]canonical["'\'' ][^>]*>' "$HOME_FILE" | head -n 1 || true)"
  if [[ -n "$canonical_tag" && "$(printf '%s' "$canonical_tag" | tr '[:upper:]' '[:lower:]')" == *"$SITE_DOMAIN"* ]]; then
    pass "Homepage canonical uses the expected domain"
  else
    fail_check "Homepage canonical is missing or does not use the expected domain"
  fi

  og_url_tag="$(grep -Eio '<meta[^>]+property=["'\'']og:url["'\''][^>]*>|<meta[^>]+content=["'\''][^"'\'']+["'\''][^>]+property=["'\'']og:url["'\''][^>]*>' "$HOME_FILE" | head -n 1 || true)"
  if [[ -n "$og_url_tag" && "$(printf '%s' "$og_url_tag" | tr '[:upper:]' '[:lower:]')" == *"$SITE_DOMAIN"* ]]; then
    pass "Homepage og:url uses the expected domain"
  else
    fail_check "Homepage og:url is missing or does not use the expected domain"
  fi

  if grep -Eqi 'property=["'\'']og:site_name["'\'']' "$HOME_FILE"; then
    pass "Homepage exposes og:site_name"
  else
    warn "Homepage does not expose og:site_name"
  fi
  if grep -Eqi '(name|property)=["'\'']twitter:url["'\'']' "$HOME_FILE"; then
    pass "Homepage exposes twitter:url"
  else
    warn "Homepage does not expose twitter:url (canonical and og:url were checked separately)"
  fi

  title_tag="$(grep -Eio '<title[^>]*>[^<]*</title>' "$HOME_FILE" | head -n 1 || true)"
  if [[ "$(printf '%s' "$title_tag" | tr '[:upper:]' '[:lower:]')" == *"b2c store"* ]]; then
    brand_issue "Homepage title still uses generic B2C Store branding"
  else
    pass "Homepage title does not use generic B2C Store branding"
  fi

  description_tag="$(grep -Eio '<meta[^>]+name=["'\'']description["'\''][^>]*>|<meta[^>]+content=["'\''][^"'\'']+["'\''][^>]+name=["'\'']description["'\''][^>]*>' "$HOME_FILE" | head -n 1 || true)"
  if [[ "$(printf '%s' "$description_tag" | tr '[:upper:]' '[:lower:]')" == *"online store for b2c store"* ]]; then
    brand_issue "Homepage meta description still uses generic B2C Store copy"
  else
    pass "Homepage meta description does not use generic B2C Store copy"
  fi

  og_site_name_tag="$(grep -Eio '<meta[^>]+property=["'\'']og:site_name["'\''][^>]*>|<meta[^>]+content=["'\''][^"'\'']+["'\''][^>]+property=["'\'']og:site_name["'\''][^>]*>' "$HOME_FILE" | head -n 1 || true)"
  if [[ "$(printf '%s' "$og_site_name_tag" | tr '[:upper:]' '[:lower:]')" == *"b2c store"* ]]; then
    brand_issue "Homepage og:site_name still uses generic B2C Store branding"
  else
    pass "Homepage og:site_name does not use generic B2C Store branding"
  fi

  html_section_contains_generic() {
    local tag="$1"
    node - "$HOME_FILE" "$tag" <<'NODE'
const fs = require("fs");
const [file, tag] = process.argv.slice(2);
const html = fs.readFileSync(file, "utf8");
const match = html.match(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, "i"));
process.exit(match && /B2C Store/i.test(match[0]) ? 0 : 1);
NODE
  }

  if command -v node >/dev/null 2>&1 && html_section_contains_generic "header"; then
    brand_issue "Header still displays generic B2C Store branding"
  else
    pass "Header does not display generic B2C Store branding"
  fi
  if command -v node >/dev/null 2>&1 && html_section_contains_generic "footer"; then
    brand_issue "Footer still displays generic B2C Store branding"
  else
    pass "Footer does not display generic B2C Store branding"
  fi

  if grep -Eqi '"@type"[[:space:]]*:[[:space:]]*"Organization"[^<]*"name"[[:space:]]*:[[:space:]]*"B2C Store"' "$HOME_FILE"; then
    brand_issue "Organization structured data still uses generic B2C Store branding"
  else
    pass "Organization structured data does not use generic B2C Store branding"
  fi

  if grep -Eqi 'tel:(%2B|\+)?86(["'\''?#/]|$)' "$HOME_FILE"; then
    fail_check "Homepage contains invalid default phone link tel:+86"
  else
    pass "Homepage contains no invalid tel:+86 link"
  fi
  if grep -Eqi 'wa\.me/86(["'\''?#/]|$)' "$HOME_FILE"; then
    fail_check "Homepage contains invalid default WhatsApp link wa.me/86"
  else
    pass "Homepage contains no invalid wa.me/86 link"
  fi
fi

if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1; then
    pm2_pid="$(pm2 pid "$SITE_PM2_NAME" 2>/dev/null | awk 'NR == 1 {print $1}')"
    if [[ "$pm2_pid" =~ ^[0-9]+$ ]] && (( pm2_pid > 0 )); then
      pass "PM2 process $SITE_PM2_NAME is online"
    else
      fail_check "PM2 process $SITE_PM2_NAME exists but is stopped"
    fi
  else
    fail_check "PM2 process is missing: $SITE_PM2_NAME"
  fi
else
  warn "PM2 status check skipped because pm2 is unavailable"
fi

if [[ -z "$SITE_PORT" ]]; then
  fail_check "Local health check cannot run because the site port is missing"
elif curl --fail --silent --head --max-time 10 "http://127.0.0.1:$SITE_PORT" >/dev/null 2>&1; then
  pass "Local health check passed: http://127.0.0.1:$SITE_PORT"
else
  fail_check "Local health check failed: http://127.0.0.1:$SITE_PORT"
fi

echo
echo "Summary: PASS=$PASS_COUNT WARN=$WARN_COUNT FAIL=$FAIL_COUNT"
if (( FAIL_COUNT > 0 )); then
  echo "Audit failed. Do not release this site until every FAIL is resolved."
  exit 1
fi
echo "Audit passed. Review WARN items before production release."
