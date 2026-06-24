#!/usr/bin/env bash
set -euo pipefail

SITE=""
DOMAIN=""
PORT=""
REPO="https://github.com/wwintj/b2c-store.git"
REF="main"
APP_ROOT="/opt/b2c-sites"
DATA_ROOT="/var/lib/b2c-sites"
ENV_SOURCE=""
DATABASE_NAME=""
DRY_RUN=false

usage() {
  cat <<'EOF'
Initialize one isolated B2C client site.

Usage:
  install-client-site.sh --site SITE --domain DOMAIN --port PORT --env-file FILE [options]

Required for a real install:
  --site SITE          Lowercase site slug, for example client-a
  --domain DOMAIN      Customer domain without protocol or path
  --port PORT          Dedicated local port (1024-65535)
  --env-file FILE      Pre-created customer env file containing real secrets

Options:
  --repo URL           Git repository (default: wwintj/b2c-store)
  --ref REF            Branch, tag, or commit (default: main; stable tags recommended)
  --app-root PATH      Application root (default: /opt/b2c-sites)
  --data-root PATH     Data root (default: /var/lib/b2c-sites)
  --database-name NAME Expected isolated database name (default: derived from site)
  --dry-run            Validate and print the plan without changing the server
  -h, --help           Show this help

The script refuses existing site directories and never overwrites .env.
Initial administrator creation is handled by client-site-wizard.sh. For direct installs,
run pnpm exec tsx scripts/client-sites/create-admin-user.ts inside the client app after migrations.
The administrator password is accepted only through SEED_ADMIN_PASSWORD, never a CLI argument.
The wizard also verifies the password, clears email-specific login locks, and reports /admin.

Direct-install example (replace placeholders through secure hidden input):
  SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_NAME="Super Admin" \
  SEED_ADMIN_PASSWORD="..." SEED_ADMIN_ALLOW_EXISTING_UPDATE=true \
  pnpm exec tsx scripts/client-sites/create-admin-user.ts
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required. Install it before continuing."; }
run() { printf '+ '; printf '%q ' "$@"; printf '\n'; $DRY_RUN || "$@"; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; shift 2 ;;
    --domain) DOMAIN="${2:-}"; shift 2 ;;
    --port) PORT="${2:-}"; shift 2 ;;
    --repo) REPO="${2:-}"; shift 2 ;;
    --ref) REF="${2:-}"; shift 2 ;;
    --app-root) APP_ROOT="${2:-}"; shift 2 ;;
    --data-root) DATA_ROOT="${2:-}"; shift 2 ;;
    --database-name) DATABASE_NAME="${2:-}"; shift 2 ;;
    --env-file) ENV_SOURCE="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

[[ "$SITE" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || fail "Invalid --site. Use lowercase letters, numbers, and internal hyphens only."
[[ "$DOMAIN" =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$ ]] || fail "Invalid --domain. Do not include protocol, port, or path."
[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT >= 1024 && PORT <= 65535 )) || fail "Invalid --port. Use an integer from 1024 to 65535."
[[ -n "$REPO" && -n "$REF" ]] || fail "--repo and --ref cannot be empty."
need_command ss

if ss -lntH | awk '{print $4}' | grep -Eq "(^|:)$PORT$"; then
  fail "Port $PORT is already in use. Choose another port or omit --port when using the wizard."
fi

SITE_ROOT="$APP_ROOT/$SITE"
APP_DIR="$SITE_ROOT/app"
DATA_DIR="$DATA_ROOT/$SITE"
ENV_TARGET="$APP_DIR/.env"
PM2_NAME="b2c-$SITE"
PM2_CONFIG="$DATA_DIR/pm2.config.cjs"
DATABASE_NAME="${DATABASE_NAME:-b2c_${SITE//-/_}}"
[[ "$DATABASE_NAME" =~ ^[A-Za-z0-9_]+$ ]] && (( ${#DATABASE_NAME} <= 64 )) \
  || fail "Invalid --database-name. Use at most 64 letters, numbers, and underscores."

[[ ! -e "$SITE_ROOT" ]] || fail "Application site directory already exists: $SITE_ROOT"
[[ ! -e "$DATA_DIR" ]] || fail "Data site directory already exists: $DATA_DIR"
if ! $DRY_RUN; then
  [[ -n "$ENV_SOURCE" ]] || fail "--env-file is required for a real install. Create the customer-specific env first; use --dry-run to inspect the plan."
  [[ -f "$ENV_SOURCE" ]] || fail "Env source does not exist: $ENV_SOURCE"
fi

echo "Independent client install plan"
echo "  site:      $SITE"
echo "  domain:    $DOMAIN"
echo "  app:       $APP_DIR"
echo "  data:      $DATA_DIR"
echo "  database:  $DATABASE_NAME (create separately before install)"
echo "  PM2:       $PM2_NAME"
echo "  port:      $PORT"
echo "  ref:       $REF"

if $DRY_RUN; then
  echo "DRY RUN: no directories, files, packages, migrations, builds, or PM2 processes will be changed."
  exit 0
fi

for command in git pnpm pm2 node; do need_command "$command"; done
if pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
  fail "PM2 process already exists: $PM2_NAME. Refusing to replace an existing client site."
fi

run mkdir -p "$APP_ROOT" "$DATA_ROOT"
run mkdir -p "$DATA_DIR/uploads" "$DATA_DIR/private" "$DATA_DIR/backups" "$DATA_DIR/logs" "$DATA_DIR/temp/uploads"
run chmod 700 "$DATA_DIR" "$DATA_DIR/private" "$DATA_DIR/backups" "$DATA_DIR/logs"
LOG_FILE="$DATA_DIR/logs/install-$(date +%Y%m%d-%H%M%S).log"
exec > >(tee -a "$LOG_FILE") 2>&1

run git clone "$REPO" "$APP_DIR"
run git -C "$APP_DIR" fetch --all --tags --prune
run git -C "$APP_DIR" checkout --detach "$REF"
[[ ! -e "$ENV_TARGET" ]] || fail "Refusing to overwrite existing env: $ENV_TARGET"
run install -m 600 "$ENV_SOURCE" "$ENV_TARGET"

node - "$ENV_TARGET" "$DATABASE_NAME" "$DOMAIN" "$DATA_DIR" <<'NODE' || fail "Customer env isolation validation failed. No migration was run."
const fs = require("fs");
const [file, expectedDatabase, expectedDomain, expectedDataDir] = process.argv.slice(2);
const values = {};
for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (!match) continue;
  let value = match[2].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  values[match[1]] = value;
}
if (!values.DATABASE_URL) throw new Error("DATABASE_URL is required");
const databaseUrl = new URL(values.DATABASE_URL);
const database = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, ""));
if (databaseUrl.protocol !== "mysql:" || database !== expectedDatabase) throw new Error(`DATABASE_URL must use database ${expectedDatabase}`);
const publicUrl = new URL(values.NEXT_PUBLIC_SITE_URL || values.APP_URL || values.NEXTAUTH_URL || "");
if (publicUrl.hostname !== expectedDomain) throw new Error(`Public site URL must use ${expectedDomain}`);
if (values.UPLOAD_BASE_DIR !== expectedDataDir) throw new Error(`UPLOAD_BASE_DIR must be ${expectedDataDir}`);
if (!values.DIGITAL_FILE_DIR?.startsWith(`${expectedDataDir}/private/`)) throw new Error(`DIGITAL_FILE_DIR must be inside ${expectedDataDir}/private`);
console.log("Customer env isolation validation passed.");
NODE

cat > "$APP_DIR/.env.client.generated" <<EOF
# Copy values into a secure, untracked .env. Never commit real secrets.
NODE_ENV=production
APP_URL=https://$DOMAIN
NEXT_PUBLIC_SITE_URL=https://$DOMAIN
NEXTAUTH_URL=https://$DOMAIN
SITE_NAME=$SITE
NEXT_PUBLIC_SITE_NAME=$SITE
AUTH_SECRET=replace_with_unique_customer_secret
NEXTAUTH_SECRET=replace_with_unique_customer_secret
APP_ENCRYPTION_KEY=replace_with_unique_32_byte_base64_key
DATABASE_URL=mysql://b2c_${SITE//-/_}_user:replace_password@127.0.0.1:3306/$DATABASE_NAME
UPLOAD_BASE_DIR=$DATA_DIR
PRODUCT_IMAGE_DIR=$DATA_DIR/uploads/products/images
DIGITAL_FILE_DIR=$DATA_DIR/private/digital-files
TEMP_UPLOAD_DIR=$DATA_DIR/temp/uploads
ENABLE_STRIPE=false
ENABLE_PAYPAL=false
ENABLE_ALIPAY=false
ENABLE_WECHAT_PAY=false
EOF
chmod 600 "$APP_DIR/.env.client.generated"

cat > "$PM2_CONFIG" <<EOF
module.exports = {
  apps: [{
    name: "$PM2_NAME",
    cwd: "$APP_DIR",
    script: "$APP_DIR/node_modules/next/dist/bin/next",
    args: "start -H 127.0.0.1 -p $PORT",
    env: { NODE_ENV: "production" }
  }]
};
EOF
chmod 600 "$PM2_CONFIG"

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
echo "Applying migrations to the customer database. Confirm that $DATABASE_NAME exists and DATABASE_URL belongs only to $SITE."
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
NEXT_BIN="$APP_DIR/node_modules/next/dist/bin/next"
[[ -f "$NEXT_BIN" ]] || fail "Next.js executable was not found after install: $NEXT_BIN"
run pm2 start "$NEXT_BIN" --name "$PM2_NAME" --cwd "$APP_DIR" -- start -H 127.0.0.1 -p "$PORT"
run pm2 save
run pm2 status "$PM2_NAME"

cat <<EOF

Install completed. Log: $LOG_FILE

Site:
  Site slug:     $SITE
  Domain:        $DOMAIN
  PM2:           $PM2_NAME
  Port:          $PORT
  Local URL:     http://127.0.0.1:$PORT
  App directory: $APP_DIR
  Data directory: $DATA_DIR
  Database:      $DATABASE_NAME

aaPanel / Nginx:
  Domain:        $DOMAIN (optionally www.$DOMAIN)
  Reverse proxy: http://127.0.0.1:$PORT
  SSL:           issue a separate certificate for this customer domain

Verify:
  curl -I http://127.0.0.1:$PORT
  curl -I https://$DOMAIN
  pm2 logs $PM2_NAME --lines 100

Keep $ENV_TARGET, $DATA_DIR/uploads, and $DATA_DIR/private isolated from every other site.
Initial admin: handled separately by the wizard after this installer returns. Direct-install
users should run scripts/client-sites/create-admin-user.ts with hidden environment input.
EOF
