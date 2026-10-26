#!/usr/bin/env bash
set -Eeuo pipefail

# Run from a private copy: the import may `git checkout` the very checkout this script lives in,
# and bash reads scripts incrementally while executing them.
if [[ -z "${B2C_IMPORT_STAGED:-}" ]]; then
  ORIGINAL_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  STAGE_DIR="$(mktemp -d)"
  cp -R "$ORIGINAL_SCRIPT_DIR" "$STAGE_DIR/client-sites"
  B2C_IMPORT_STAGED="$STAGE_DIR" exec bash "$STAGE_DIR/client-sites/import-site.sh" "$@"
fi
# Only ever delete a staging directory that this script created through mktemp.
[[ "$(basename "$B2C_IMPORT_STAGED")" == tmp.* && -f "$B2C_IMPORT_STAGED/client-sites/import-site.sh" ]] \
  || { echo "ERROR: invalid B2C_IMPORT_STAGED; do not set it manually." >&2; exit 1; }
SCRIPT_DIR="$B2C_IMPORT_STAGED/client-sites"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"
# shellcheck source=pm2-site-runtime.sh
source "$SCRIPT_DIR/pm2-site-runtime.sh"

PACKAGE=""
APP_DIR_OVERRIDE=""
DATA_DIR_OVERRIDE=""
PORT_OVERRIDE=""
REPO="github-b2c-store:wwintj/b2c-store.git"
DB_HOST=""
DB_PORT=""
DB_NAME=""
DB_USER=""
REPLACE=false
ALLOW_ROOT=false
DRY_RUN=false

usage() {
  cat <<'EOF'
在新服务器上导入 export-site.sh 生成的迁移包，并启动站点。

Usage:
  import-site.sh --package FILE [options]

Options:
  --package FILE    迁移包 .tar 文件（同目录下的 .sha256 会被自动校验）
  --db-host HOST    新数据库地址（默认沿用旧站，通常 127.0.0.1）
  --db-port PORT    新数据库端口（默认沿用旧站）
  --db-name NAME    新数据库名（默认沿用旧站）
  --db-user USER    新数据库用户（默认沿用旧站）
  --app-dir PATH    应用目录（默认与旧服务器相同）
  --data-dir PATH   数据目录（默认与旧服务器相同）
  --port PORT       本机端口（默认与旧服务器相同）
  --repo URL        Git 仓库（默认 github-b2c-store:wwintj/b2c-store.git）
  --replace         覆盖本机上之前导入过的同一站点（正式切换时的最终同步）。
                    覆盖前会把现有数据目录内容、.env 和数据库导出到
                    $HOME/b2c-replaced-sites/<site>-<时间>，不会直接丢弃。
  --allow-root      允许以 root 运行（不推荐：PM2 进程会属于 root）
  --dry-run         完成全部检查并打印计划，不做任何改动
  -h, --help        显示帮助

导入前请先在 aaPanel 或 MySQL 中创建空数据库和用户。数据库密码通过隐藏输入读取，
不会出现在命令行、进程列表或日志中。
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required on this server. Install it before importing."; }
sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{print $1}'; else shasum -a 256 "$1" | awk '{print $1}'; fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --package) PACKAGE="${2:-}"; shift 2 ;;
    --app-dir) APP_DIR_OVERRIDE="${2:-}"; shift 2 ;;
    --data-dir) DATA_DIR_OVERRIDE="${2:-}"; shift 2 ;;
    --port) PORT_OVERRIDE="${2:-}"; shift 2 ;;
    --repo) REPO="${2:-}"; shift 2 ;;
    --db-host) DB_HOST="${2:-}"; shift 2 ;;
    --db-port) DB_PORT="${2:-}"; shift 2 ;;
    --db-name) DB_NAME="${2:-}"; shift 2 ;;
    --db-user) DB_USER="${2:-}"; shift 2 ;;
    --replace) REPLACE=true; shift ;;
    --allow-root) ALLOW_ROOT=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

WORK_DIR=""
MYSQL_DEFAULTS_FILE=""
cleanup() {
  [[ -z "$MYSQL_DEFAULTS_FILE" ]] || rm -f "$MYSQL_DEFAULTS_FILE"
  [[ -z "$WORK_DIR" ]] || rm -rf "$WORK_DIR"
  rm -rf "$B2C_IMPORT_STAGED"
}
trap cleanup EXIT

[[ -n "$PACKAGE" && -f "$PACKAGE" ]] || fail "--package must point to an existing migration .tar file."
if [[ "$(id -u)" -eq 0 ]] && ! $ALLOW_ROOT; then
  fail "Run the import as the user that will own PM2 (for example ubuntu), not root. Use --allow-root only if this server runs PM2 as root."
fi
ensure_pm2_on_path || true
for command in git node pnpm pm2 mysql mysqldump gzip tar curl ss; do need_command "$command"; done

# ---------- Package ----------
if [[ -f "$PACKAGE.sha256" ]]; then
  expected="$(awk '{print $1}' "$PACKAGE.sha256")"
  [[ "$(sha256_of "$PACKAGE")" == "$expected" ]] || fail "Checksum mismatch: the package is incomplete or damaged. Copy it again."
  echo "Checksum OK: $(basename "$PACKAGE")"
else
  echo "WARNING: $PACKAGE.sha256 not found; the package integrity cannot be verified."
fi

# Large uploads can exceed a tmpfs /tmp, so unpack under the home directory.
WORK_DIR="$(mktemp -d "$HOME/.b2c-import.XXXXXX")"
chmod 700 "$WORK_DIR"
tar -C "$WORK_DIR" -xf "$PACKAGE"
for file in database.sql.gz uploads.tar.gz private.tar.gz site.env migration.env; do
  [[ -f "$WORK_DIR/$file" ]] || fail "Package is missing $file; it was not created by export-site.sh."
done

PKG_FORMAT="" PKG_SITE="" PKG_ROLE="" PKG_DOMAIN="" PKG_APP_DIR="" PKG_DATA_DIR="" PKG_PM2_NAME=""
PKG_PORT="" PKG_COMMIT="" PKG_NODE_VERSION="" PKG_EXPORTED_AT="" PKG_SITE_STOPPED=""
while IFS='=' read -r key value || [[ -n "$key" ]]; do
  case "$key" in
    FORMAT) PKG_FORMAT="$value" ;;
    SITE) PKG_SITE="$value" ;;
    ROLE) PKG_ROLE="$value" ;;
    DOMAIN) PKG_DOMAIN="$value" ;;
    APP_DIR) PKG_APP_DIR="$value" ;;
    DATA_DIR) PKG_DATA_DIR="$value" ;;
    PM2_NAME) PKG_PM2_NAME="$value" ;;
    PORT) PKG_PORT="$value" ;;
    COMMIT) PKG_COMMIT="$value" ;;
    NODE_VERSION) PKG_NODE_VERSION="$value" ;;
    EXPORTED_AT) PKG_EXPORTED_AT="$value" ;;
    SITE_STOPPED) PKG_SITE_STOPPED="$value" ;;
    "") ;;
    *) fail "Unknown key in migration.env: $key" ;;
  esac
done < "$WORK_DIR/migration.env"
[[ "$PKG_FORMAT" == "1" ]] || fail "Unsupported migration package format: ${PKG_FORMAT:-missing}"
[[ "$PKG_COMMIT" =~ ^[0-9a-f]{40}$ ]] || fail "Invalid commit in migration package."

SITE="$PKG_SITE"
APP_DIR="${APP_DIR_OVERRIDE:-$PKG_APP_DIR}"
DATA_DIR="${DATA_DIR_OVERRIDE:-$PKG_DATA_DIR}"
PORT="${PORT_OVERRIDE:-$PKG_PORT}"
# Reuse the registry validator for every path, name, and port that came from the package.
validate_package_metadata() {
  SITE_NAME="$SITE" SITE_ROLE="$PKG_ROLE" SITE_DOMAIN="$PKG_DOMAIN" SITE_APP_DIR="$APP_DIR" SITE_DATA_DIR="$DATA_DIR"
  SITE_PM2_NAME="$PKG_PM2_NAME" SITE_PORT="$PORT" SITE_REF="$PKG_COMMIT"
  validate_loaded_site_metadata
}
validate_package_metadata || fail "Migration package metadata is invalid."
[[ -n "$PORT" ]] || fail "Migration package has no port; pass --port."
for dir in "$APP_DIR" "$DATA_DIR"; do
  case "$dir" in /|/opt|/var|/var/lib|/home|"$HOME") fail "Refusing unsafe directory: $dir" ;; esac
done

# ---------- Database ----------
OLD_DB_FIELDS="$(node - "$WORK_DIR/site.env" <<'NODE'
const fs = require("fs");
const line = fs.readFileSync(process.argv[2], "utf8").split(/\r?\n/).find((item) => /^\s*DATABASE_URL\s*=/.test(item));
if (!line) throw new Error("DATABASE_URL is missing");
let value = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim();
if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
const url = new URL(value);
process.stdout.write([url.hostname, url.port || "3306", decodeURIComponent(url.username), decodeURIComponent(url.password), decodeURIComponent(url.pathname.replace(/^\/+/, ""))].join("\t"));
NODE
)" || fail "Could not read DATABASE_URL from the packaged site.env."
IFS=$'\t' read -r OLD_DB_HOST OLD_DB_PORT OLD_DB_USER OLD_DB_PASSWORD OLD_DB_NAME <<< "$OLD_DB_FIELDS"
DB_HOST="${DB_HOST:-$OLD_DB_HOST}"
DB_PORT="${DB_PORT:-$OLD_DB_PORT}"
DB_NAME="${DB_NAME:-$OLD_DB_NAME}"
DB_USER="${DB_USER:-$OLD_DB_USER}"
[[ "$DB_NAME" =~ ^[A-Za-z0-9_]{1,64}$ ]] || fail "Invalid database name: $DB_NAME"
[[ "$DB_USER" =~ ^[A-Za-z0-9_.-]{1,80}$ ]] || fail "Invalid database user: $DB_USER"
[[ "$DB_PORT" =~ ^[0-9]+$ ]] || fail "Invalid database port: $DB_PORT"

DB_PASSWORD=""
DB_CHECKED=false
EXISTING_TABLES=""
if [[ -t 0 ]]; then
  read -r -s -p "Password for database user $DB_USER on this server (press Enter to reuse the old server's password): " DB_PASSWORD
  echo
  DB_PASSWORD="${DB_PASSWORD:-$OLD_DB_PASSWORD}"
elif ! $DRY_RUN; then
  fail "The import needs an interactive terminal for the database password and confirmation."
fi

mysql_cli() { mysql --defaults-extra-file="$MYSQL_DEFAULTS_FILE" "$@"; }
if [[ -t 0 ]]; then
  # Quote the password: an unquoted "#" starts a comment in MySQL option files.
  ESCAPED_DB_PASSWORD="${DB_PASSWORD//\\/\\\\}"
  ESCAPED_DB_PASSWORD="${ESCAPED_DB_PASSWORD//\"/\\\"}"
  MYSQL_DEFAULTS_FILE="$(mktemp)"
  chmod 600 "$MYSQL_DEFAULTS_FILE"
  cat > "$MYSQL_DEFAULTS_FILE" <<EOF
[client]
user=$DB_USER
password="$ESCAPED_DB_PASSWORD"
host=$DB_HOST
port=$DB_PORT
default-character-set=utf8mb4
EOF
  mysql_cli -N -e "SELECT 1" "$DB_NAME" >/dev/null 2>&1 \
    || fail "Cannot connect to database $DB_NAME as $DB_USER@$DB_HOST:$DB_PORT. Create the empty database and user first (aaPanel > Databases)."
  EXISTING_TABLES="$(mysql_cli -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()" "$DB_NAME")"
  DB_CHECKED=true
fi

# ---------- Preflight ----------
writable_ancestor() {
  local dir="$1"
  while [[ ! -e "$dir" ]]; do dir="$(dirname "$dir")"; done
  [[ -w "$dir" ]]
}
port_in_use() { ss -lntH | awk '{print $4}' | grep -Eq "(^|:)$1$"; }
PROBLEMS=()
problem() { PROBLEMS+=("$1"); }

if [[ -e "$APP_DIR" ]]; then
  if [[ ! -d "$APP_DIR/.git" ]]; then
    problem "App directory exists but is not a git checkout: $APP_DIR"
  else
    [[ -z "$(git -C "$APP_DIR" status --porcelain --untracked-files=no)" ]] || problem "App directory has uncommitted changes: $APP_DIR"
    [[ ! -e "$APP_DIR/.env" ]] || $REPLACE || problem "App directory already has a .env ($APP_DIR/.env). Use --replace to overwrite a previous import."
  fi
else
  writable_ancestor "$APP_DIR" || problem "Cannot create $APP_DIR as $(id -un). Run: sudo mkdir -p $APP_DIR && sudo chown $(id -un): $APP_DIR"
fi

if $REPLACE; then
  [[ -f "$(site_registry_file "$SITE")" ]] || problem "--replace only overwrites a site registered on this server; no registry for $SITE."
else
  if [[ -d "$DATA_DIR" && -n "$(ls -A "$DATA_DIR" 2>/dev/null)" ]]; then
    problem "Data directory is not empty: $DATA_DIR. Use --replace to overwrite a previous import."
  fi
  [[ ! -f "$(site_registry_file "$SITE")" ]] || problem "Site $SITE is already registered on this server. Use --replace to overwrite it."
  pm2 describe "$PKG_PM2_NAME" >/dev/null 2>&1 && problem "PM2 process $PKG_PM2_NAME already exists. Use --replace to overwrite it."
  if port_in_use "$PORT"; then
    problem "Port $PORT is already in use on this server. Pass --port with a free port."
  fi
fi
[[ -d "$DATA_DIR" ]] || writable_ancestor "$DATA_DIR" \
  || problem "Cannot create $DATA_DIR as $(id -un). Run: sudo mkdir -p $DATA_DIR && sudo chown $(id -un): $DATA_DIR"
if $DB_CHECKED && ! $REPLACE && [[ "$EXISTING_TABLES" != "0" ]]; then
  problem "Database $DB_NAME already has $EXISTING_TABLES tables. Import into an empty database, or use --replace."
fi

LOCAL_NODE="$(node --version)"
[[ "${PKG_NODE_VERSION%%.*}" == "${LOCAL_NODE%%.*}" ]] \
  || echo "WARNING: Node $LOCAL_NODE here vs $PKG_NODE_VERSION on the old server; matching the major version is recommended."

cat <<EOF

Site import plan
  site:        $SITE ($PKG_ROLE), domain ${PKG_DOMAIN:--}
  exported:    $PKG_EXPORTED_AT UTC$([[ "$PKG_SITE_STOPPED" == true ]] && echo ", old site was stopped (final export)" || echo ", old site was still running")
  commit:      $PKG_COMMIT
  app:         $APP_DIR $([[ -e "$APP_DIR" ]] && echo "(existing checkout)" || echo "(clone from $REPO)")
  data:        $DATA_DIR
  database:    $DB_NAME as $DB_USER@$DB_HOST:$DB_PORT $($DB_CHECKED && echo "(connected, $EXISTING_TABLES tables)" || echo "(not checked: no terminal)")
  PM2:         $PKG_PM2_NAME on 127.0.0.1:$PORT
  mode:        $($REPLACE && echo "REPLACE - current data, .env and database are saved to $HOME/b2c-replaced-sites/$SITE-<time> first" || echo "new import")
EOF

if [[ ${#PROBLEMS[@]} -gt 0 ]]; then
  echo
  echo "Preflight failed; nothing was changed:"
  printf '  - %s\n' "${PROBLEMS[@]}"
  exit 1
fi
echo
echo "Preflight passed."

if $DRY_RUN; then
  echo "DRY RUN: no directories, files, database, packages, builds, PM2 processes, or registry were changed."
  exit 0
fi

CONFIRM_WORD="$($REPLACE && echo REPLACE || echo IMPORT)"
read -r -p "Type '$CONFIRM_WORD $SITE' to start: " typed
[[ "$typed" == "$CONFIRM_WORD $SITE" ]] || fail "Confirmation did not match."

# ---------- Execute ----------
CURRENT_STEP=""
DONE_STEPS=()
on_error() {
  echo >&2
  echo "IMPORT FAILED during: $CURRENT_STEP" >&2
  if [[ ${#DONE_STEPS[@]} -gt 0 ]]; then
    echo "Already completed on this server:" >&2
    printf '  - %s\n' "${DONE_STEPS[@]}" >&2
  fi
  echo "Fix the cause, then rerun the same command with --replace; it saves whatever was imported and starts over." >&2
}
trap on_error ERR
fail() { echo "ERROR: $*" >&2; trap - ERR; on_error; exit 1; }
step() { CURRENT_STEP="$1"; echo; echo "==> $1"; }
done_step() { DONE_STEPS+=("$1"); }
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"

# Register first so a failed import can always be retried with --replace.
step "Register $SITE on this server"
write_site_registry "$SITE" "$PKG_ROLE" "$PKG_DOMAIN" "$APP_DIR" "$DATA_DIR" "$PKG_PM2_NAME" "$PORT" "$PKG_COMMIT" >/dev/null
done_step "registered $SITE in $(site_registry_file "$SITE")"

if $REPLACE; then
  # Move the contents, not the directory: its parent (for example /var/lib) is usually root-owned.
  REPLACED_DIR="$HOME/b2c-replaced-sites/$SITE-$TIMESTAMP"
  step "Save the current import to $REPLACED_DIR"
  if pm2 describe "$PKG_PM2_NAME" >/dev/null 2>&1; then
    pm2 delete "$PKG_PM2_NAME"
    pm2 save
  fi
  mkdir -p "$REPLACED_DIR/data"
  chmod 700 "$HOME/b2c-replaced-sites" "$REPLACED_DIR"
  if [[ -d "$DATA_DIR" ]]; then
    shopt -s nullglob dotglob
    for entry in "$DATA_DIR"/*; do mv "$entry" "$REPLACED_DIR/data/"; done
    shopt -u nullglob dotglob
  fi
  [[ ! -f "$APP_DIR/.env" ]] || mv "$APP_DIR/.env" "$REPLACED_DIR/site.env.before-replace"
  mysqldump --defaults-extra-file="$MYSQL_DEFAULTS_FILE" --no-tablespaces --single-transaction --quick \
    --default-character-set=utf8mb4 "$DB_NAME" | gzip -c > "$REPLACED_DIR/database-before-replace.sql.gz"
  drop_sql="$(mysql_cli -N -e "SELECT CONCAT('DROP TABLE IF EXISTS \`', table_name, '\`;') FROM information_schema.tables WHERE table_schema = DATABASE()" "$DB_NAME")"
  [[ -z "$drop_sql" ]] || mysql_cli -e "SET FOREIGN_KEY_CHECKS=0; $drop_sql SET FOREIGN_KEY_CHECKS=1;" "$DB_NAME"
  done_step "previous import saved to $REPLACED_DIR and its database tables dropped"
fi

step "Check out commit $PKG_COMMIT"
if [[ ! -e "$APP_DIR" ]]; then
  git clone "$REPO" "$APP_DIR"
  done_step "cloned $APP_DIR"
fi
git -C "$APP_DIR" fetch --tags --prune origin
git -C "$APP_DIR" cat-file -e "$PKG_COMMIT^{commit}" 2>/dev/null \
  || fail "Commit $PKG_COMMIT is not available from $REPO. Push it to GitHub first."
git -C "$APP_DIR" checkout --detach "$PKG_COMMIT"
done_step "$APP_DIR checked out at $PKG_COMMIT"

step "Restore uploads and private files into $DATA_DIR"
mkdir -p "$DATA_DIR"
tar -C "$DATA_DIR" -xzf "$WORK_DIR/uploads.tar.gz"
tar -C "$DATA_DIR" -xzf "$WORK_DIR/private.tar.gz"
mkdir -p "$DATA_DIR/backups" "$DATA_DIR/logs" "$DATA_DIR/temp/uploads"
chmod 700 "$DATA_DIR" "$DATA_DIR/private" "$DATA_DIR/backups" "$DATA_DIR/logs"
done_step "restored $DATA_DIR"

step "Write $APP_DIR/.env"
# Secrets travel through the environment, never argv, so they stay out of the process list.
B2C_NEW_DB_URL_PARTS="$(printf '%s\t%s\t%s\t%s' "$DB_HOST" "$DB_PORT" "$DB_USER" "$DB_NAME")" \
B2C_NEW_DB_PASSWORD="$DB_PASSWORD" \
node - "$WORK_DIR/site.env" "$WORK_DIR/site.env.new" "$PKG_DATA_DIR" "$DATA_DIR" "$PORT" <<'NODE'
const fs = require("fs");
const [source, target, oldDataDir, newDataDir, port] = process.argv.slice(2);
const [host, dbPort, user, database] = process.env.B2C_NEW_DB_URL_PARTS.split("\t");
const pathKeys = new Set(["UPLOAD_BASE_DIR", "PRODUCT_IMAGE_DIR", "DIGITAL_FILE_DIR", "TEMP_UPLOAD_DIR"]);
const lines = fs.readFileSync(source, "utf8").split(/\r?\n/).map((line) => {
  const match = line.match(/^(\s*)([A-Z0-9_]+)(\s*=\s*)(.*)$/);
  if (!match) return line;
  const [, lead, key, eq, raw] = match;
  const quote = /^["']/.test(raw) && raw.endsWith(raw[0]) ? raw[0] : "";
  let value = quote ? raw.slice(1, -1) : raw;
  if (key === "DATABASE_URL") {
    const url = new URL(value);
    url.hostname = host;
    url.port = dbPort;
    url.username = encodeURIComponent(user);
    url.password = encodeURIComponent(process.env.B2C_NEW_DB_PASSWORD);
    url.pathname = `/${encodeURIComponent(database)}`;
    value = url.toString();
  } else if (pathKeys.has(key) && oldDataDir !== newDataDir && (value === oldDataDir || value.startsWith(`${oldDataDir}/`))) {
    value = newDataDir + value.slice(oldDataDir.length);
  } else if (key === "PORT") {
    value = port;
  } else {
    return line;
  }
  return `${lead}${key}${eq}${quote}${value}${quote}`;
});
fs.writeFileSync(target, lines.join("\n"), { mode: 0o600 });
NODE
install -m 600 "$WORK_DIR/site.env.new" "$APP_DIR/.env"
done_step "wrote $APP_DIR/.env"

step "Import database $DB_NAME"
gzip -cd "$WORK_DIR/database.sql.gz" | mysql_cli "$DB_NAME"
IMPORTED_TABLES="$(mysql_cli -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()" "$DB_NAME")"
(( IMPORTED_TABLES > 0 )) || fail "Database import produced no tables."
done_step "imported $IMPORTED_TABLES tables into $DB_NAME"

step "Install dependencies, apply migrations, and build"
(
  cd "$APP_DIR"
  pnpm install --frozen-lockfile
  pnpm exec prisma generate
  pnpm exec prisma migrate deploy
  NODE_OPTIONS="${NODE_BUILD_OPTIONS:---max-old-space-size=4096}" pnpm build
)
done_step "built $APP_DIR"

step "Start PM2 process $PKG_PM2_NAME"
# The health check must reach the new process, not something still holding the port
# (for example the process deleted by --replace that has not exited yet).
for attempt in $(seq 1 15); do port_in_use "$PORT" || break; sleep 1; done
port_in_use "$PORT" && fail "Port $PORT is still in use by another process; stop it and rerun with --replace."
start_site_pm2_clean "$APP_DIR" "$PKG_PM2_NAME" "$PORT"
pm2 save
done_step "started PM2 process $PKG_PM2_NAME"

step "Local health check on http://127.0.0.1:$PORT"
healthy=false
for attempt in $(seq 1 30); do
  if curl --fail --silent --head --max-time 5 "http://127.0.0.1:$PORT" >/dev/null; then
    healthy=true
    echo "Health check passed on attempt $attempt/30."
    break
  fi
  sleep 2
done
if ! $healthy; then
  pm2 logs "$PKG_PM2_NAME" --lines 80 --nostream >&2 || true
  fail "The site did not answer on 127.0.0.1:$PORT."
fi

trap - ERR

cat <<EOF

Import completed: $SITE is running on 127.0.0.1:$PORT (PM2 $PKG_PM2_NAME).

Next steps:
  1. Nginx/aaPanel: reverse proxy ${PKG_DOMAIN:-<domain>} to http://127.0.0.1:$PORT and install SSL.
     Behind Cloudflare, enable real_ip (see deploy/nginx/b2c-store.example.conf).
  2. Test before switching DNS: point ${PKG_DOMAIN:-<domain>} to this server in your computer's hosts
     file, then check the homepage, admin login, images, checkout and emails.
  3. Final cutover: on the old server run
       scripts/client-sites/sitectl.sh export --site $SITE --stop-site
     copy the new package here and run this import again with --replace.
  4. Switch the DNS / Cloudflare origin to this server, then keep the old server stopped
     until you are confident, and remove it with sitectl.sh remove.
EOF
$REPLACE && echo "Previous import saved at: $REPLACED_DIR (delete it once the site is confirmed)."
exit 0
