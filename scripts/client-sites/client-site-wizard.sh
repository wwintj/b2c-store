#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_SCRIPT="$SCRIPT_DIR/install-client-site.sh"

SITE=""
DOMAIN=""
PORT=""
REF="main"
REPO="github-b2c-store:wwintj/b2c-store"
APP_ROOT="/opt/b2c-sites"
DATA_ROOT="/var/lib/b2c-sites"
MYSQL_ADMIN_USER="root"
DB_MODE=""
WWW_ENABLED=true
ASSUME_YES=false
DRY_RUN=false
CLI_MODE=false
TEMP_MYSQL_FILE=""
TEMP_ENV_FILE=""

usage() {
  cat <<'EOF'
Create one isolated B2C customer site through an interactive wizard.

Usage:
  client-site-wizard.sh [options]

Options:
  --site SITE              1-23 lowercase letters, numbers, and internal hyphens
  --domain DOMAIN          Customer domain without protocol or path
  --port PORT              Dedicated local port (default: first free port from 3001)
  --ref REF                Branch, tag, or commit (default: main)
  --repo URL               Git repository (default: github-b2c-store:wwintj/b2c-store)
  --app-root PATH          Application root (default: /opt/b2c-sites)
  --data-root PATH         Data root (default: /var/lib/b2c-sites)
  --auto-create-db         Create the isolated MySQL database and user
  --manual-db              Use database credentials created separately
  --mysql-admin-user USER  MySQL administrator user (default: root)
  --www                    Include the www hostname (default)
  --no-www                 Do not include the www hostname
  --yes                    Accept confirmations and defaults
  --dry-run                Print the complete plan without changing the server
  -h, --help               Show this help

MySQL administrator passwords are never accepted as command-line arguments.
Without site/domain arguments the wizard asks every question interactively.
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }
need_command() { command -v "$1" >/dev/null 2>&1 || fail "$1 is required. Install it before continuing."; }
trim() { printf '%s' "$1" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//'; }

cleanup() {
  [[ -z "$TEMP_MYSQL_FILE" || ! -e "$TEMP_MYSQL_FILE" ]] || rm -f "$TEMP_MYSQL_FILE"
  [[ -z "$TEMP_ENV_FILE" || ! -e "$TEMP_ENV_FILE" ]] || rm -f "$TEMP_ENV_FILE"
}
trap cleanup EXIT INT TERM

prompt_value() {
  local prompt="$1" default_value="${2:-}" answer=""
  if [[ -n "$default_value" ]]; then
    read -r -p "$prompt [$default_value]: " answer
    printf '%s' "${answer:-$default_value}"
  else
    read -r -p "$prompt: " answer
    printf '%s' "$answer"
  fi
}

confirm() {
  local prompt="$1" default_yes="${2:-true}" answer=""
  if $ASSUME_YES; then return 0; fi
  if $default_yes; then
    read -r -p "$prompt [Y/n]: " answer
    [[ -z "$answer" || "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]
  else
    read -r -p "$prompt [y/N]: " answer
    [[ "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]
  fi
}

validate_site() {
  [[ "$1" =~ ^[a-z0-9]([a-z0-9-]{0,21}[a-z0-9])?$ ]]
}

validate_domain() {
  [[ "$1" =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$ ]]
}

validate_port() {
  [[ "$1" =~ ^[0-9]+$ ]] && (( 10#$1 >= 1024 && 10#$1 <= 65535 ))
}

validate_db_identifier() {
  [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] && (( ${#1} <= 64 ))
}

validate_db_user() {
  [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] && (( ${#1} <= 32 ))
}

port_in_use() {
  local port="$1"
  ss -lntH | awk '{print $4}' | grep -Eq "(^|:)$port$"
}

find_available_port() {
  local candidate
  need_command ss
  for ((candidate=3001; candidate<=65535; candidate++)); do
    if ! port_in_use "$candidate"; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  fail "No available TCP port was found from 3001 through 65535."
}

generate_hex_secret() {
  openssl rand -hex "$1"
}

url_encode() {
  node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"
}

read_secret() {
  local prompt="$1" value=""
  [[ -t 0 ]] || fail "$prompt requires an interactive terminal."
  read -r -s -p "$prompt: " value
  printf '\n' >&2
  printf '%s' "$value"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; CLI_MODE=true; shift 2 ;;
    --domain) DOMAIN="${2:-}"; CLI_MODE=true; shift 2 ;;
    --port) PORT="${2:-}"; CLI_MODE=true; shift 2 ;;
    --ref) REF="${2:-}"; CLI_MODE=true; shift 2 ;;
    --repo) REPO="${2:-}"; CLI_MODE=true; shift 2 ;;
    --app-root) APP_ROOT="${2:-}"; CLI_MODE=true; shift 2 ;;
    --data-root) DATA_ROOT="${2:-}"; CLI_MODE=true; shift 2 ;;
    --auto-create-db) [[ "$DB_MODE" != "manual" ]] || fail "Choose only one database mode."; DB_MODE="auto"; CLI_MODE=true; shift ;;
    --manual-db) [[ "$DB_MODE" != "auto" ]] || fail "Choose only one database mode."; DB_MODE="manual"; CLI_MODE=true; shift ;;
    --mysql-admin-user) MYSQL_ADMIN_USER="${2:-}"; CLI_MODE=true; shift 2 ;;
    --www) WWW_ENABLED=true; CLI_MODE=true; shift ;;
    --no-www) WWW_ENABLED=false; CLI_MODE=true; shift ;;
    --yes) ASSUME_YES=true; CLI_MODE=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

[[ -x "$INSTALL_SCRIPT" ]] || fail "Installer is missing or not executable: $INSTALL_SCRIPT"

while ! validate_site "$SITE"; do
  $CLI_MODE && [[ ! -t 0 ]] && fail "Invalid --site. Use 1-23 lowercase letters, numbers, and internal hyphens only."
  SITE="$(trim "$(prompt_value "请输入客户站点代号，例如 abcshop")")"
  validate_site "$SITE" || echo "站点代号须为 1-23 位，只能包含小写字母、数字和内部横线。" >&2
done

while ! validate_domain "$DOMAIN"; do
  $CLI_MODE && [[ ! -t 0 ]] && fail "Invalid --domain. Do not include protocol, port, or path."
  DOMAIN="$(trim "$(prompt_value "请输入客户主域名，例如 example.com")")"
  validate_domain "$DOMAIN" || echo "域名格式无效，请不要包含协议、端口或路径。" >&2
done
DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]')"

if ! $CLI_MODE; then
  if confirm "是否同时配置 www 域名？" true; then WWW_ENABLED=true; else WWW_ENABLED=false; fi
fi

if [[ -z "$PORT" ]]; then
  DETECTED_PORT="$(find_available_port)"
  if $CLI_MODE || confirm "检测到可用端口 $DETECTED_PORT，是否使用？" true; then
    PORT="$DETECTED_PORT"
  fi
fi
while ! validate_port "$PORT" || { command -v ss >/dev/null 2>&1 && port_in_use "$PORT"; }; do
  [[ -n "$PORT" ]] && echo "端口无效或已被占用，请输入 1024-65535 范围内的空闲端口。" >&2
  [[ -t 0 ]] || fail "A valid unused --port is required."
  PORT="$(trim "$(prompt_value "请输入客户站点端口")")"
done
if ! $DRY_RUN; then
  need_command ss
  port_in_use "$PORT" && fail "Port $PORT is already in use."
fi
if [[ "$PORT" == "3000" ]] && ! confirm "3000 通常由主站使用，确定仍要使用？" false; then
  fail "Choose a dedicated client port, normally 3001 or higher."
fi

if ! $CLI_MODE; then
  REF="$(trim "$(prompt_value "请输入部署版本 branch/tag/commit" "$REF")")"
  REPO="$(trim "$(prompt_value "请输入 Git 仓库地址" "$REPO")")"
  APP_ROOT="$(trim "$(prompt_value "应用根目录" "$APP_ROOT")")"
  DATA_ROOT="$(trim "$(prompt_value "数据根目录" "$DATA_ROOT")")"
fi
[[ -n "$REF" && -n "$REPO" && "$APP_ROOT" == /* && "$DATA_ROOT" == /* ]] || fail "Ref/repo cannot be empty and app/data roots must be absolute paths."

if [[ -z "$DB_MODE" ]]; then
  if $CLI_MODE; then
    DB_MODE="auto"
  elif confirm "是否自动创建 MySQL 数据库和用户？" true; then
    DB_MODE="auto"
  else
    DB_MODE="manual"
  fi
fi

SITE_DB_PART="${SITE//-/_}"
DEFAULT_DB_NAME="b2c_$SITE_DB_PART"
DEFAULT_DB_USER="b2c_${SITE_DB_PART}_user"
DB_NAME="$DEFAULT_DB_NAME"
DB_USER="$DEFAULT_DB_USER"
DB_PASSWORD=""
MYSQL_ADMIN_PASSWORD=""

if [[ "$DB_MODE" == "manual" && ( ! $CLI_MODE || ( ! $DRY_RUN && -t 0 ) ) ]]; then
  DB_NAME="$(trim "$(prompt_value "数据库名" "$DEFAULT_DB_NAME")")"
  DB_USER="$(trim "$(prompt_value "数据库用户名" "$DEFAULT_DB_USER")")"
fi
validate_db_identifier "$DB_NAME" || fail "Database name may contain only letters, numbers, and underscores (maximum 64 characters)."
validate_db_user "$DB_USER" || fail "Database user may contain only letters, numbers, and underscores (maximum 32 characters)."
validate_db_identifier "$MYSQL_ADMIN_USER" || fail "MySQL administrator user contains unsupported characters."

APP_DIR="$APP_ROOT/$SITE/app"
DATA_DIR="$DATA_ROOT/$SITE"
PM2_NAME="b2c-$SITE"
ENV_DIR="$HOME/b2c-client-envs"
ENV_FILE="$ENV_DIR/$SITE.env"
WWW_LABEL="未启用"
$WWW_ENABLED && WWW_LABEL="已启用"

if ! $DRY_RUN; then
  [[ ! -e "$APP_ROOT/$SITE" ]] || fail "Application site directory already exists: $APP_ROOT/$SITE"
  [[ ! -e "$DATA_DIR" ]] || fail "Data site directory already exists: $DATA_DIR"
  if [[ -e "$ENV_FILE" ]]; then
    confirm "env 文件已存在，明确覆盖 $ENV_FILE？" false || fail "Refusing to overwrite the existing customer env."
  fi
fi

if ! $DRY_RUN; then
  for command in openssl node; do need_command "$command"; done
  DB_PASSWORD="$(generate_hex_secret 24)"
  AUTH_SECRET="$(generate_hex_secret 32)"
  APP_ENCRYPTION_KEY="$(openssl rand -base64 32 | tr -d '\n')"

  if [[ "$DB_MODE" == "manual" ]]; then
    DB_PASSWORD="$(read_secret "请输入数据库用户密码")"
    [[ -n "$DB_PASSWORD" ]] || fail "Database password cannot be empty."
    echo "请确认数据库和独立用户已在 aaPanel/MySQL 中创建，并仅授权数据库 $DB_NAME。"
  else
    need_command mysql
    MYSQL_ADMIN_PASSWORD="$(read_secret "请输入 MySQL 管理员密码")"
    TEMP_MYSQL_FILE="$(mktemp "${TMPDIR:-/tmp}/b2c-mysql.XXXXXX")"
    chmod 600 "$TEMP_MYSQL_FILE"
    MYSQL_ADMIN_PASSWORD_ESCAPED="${MYSQL_ADMIN_PASSWORD//\\/\\\\}"
    MYSQL_ADMIN_PASSWORD_ESCAPED="${MYSQL_ADMIN_PASSWORD_ESCAPED//\"/\\\"}"
    {
      printf '[client]\n'
      printf 'user=%s\n' "$MYSQL_ADMIN_USER"
      printf 'password="%s"\n' "$MYSQL_ADMIN_PASSWORD_ESCAPED"
      printf 'host=127.0.0.1\n'
    } > "$TEMP_MYSQL_FILE"
    MYSQL_ADMIN_PASSWORD=""
    MYSQL_ADMIN_PASSWORD_ESCAPED=""

    mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names -e 'SELECT 1' >/dev/null \
      || fail "Unable to authenticate to MySQL with the supplied administrator credentials."

    DB_EXISTS="$(mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names \
      -e "SELECT COUNT(*) FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = '$DB_NAME';")"
    USER_EXISTS="$(mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names \
      -e "SELECT COUNT(*) FROM mysql.user WHERE User = '$DB_USER' AND Host = 'localhost';")"
    if [[ "$DB_EXISTS" != "0" || "$USER_EXISTS" != "0" ]]; then
      echo "检测到已有数据库或用户：database=$DB_EXISTS, user=$USER_EXISTS。" >&2
      confirm "继续会保留数据库内容，并为该独立用户设置新的生成密码，是否继续？" false \
        || fail "Database creation cancelled."
    fi

    mysql --defaults-extra-file="$TEMP_MYSQL_FILE" <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL
    echo "MySQL 独立数据库和用户已准备完成。"
  fi
fi

print_plan() {
  cat <<EOF

客户站点安装计划
  站点代号：$SITE
  主域名：  $DOMAIN
  www：     $WWW_LABEL
  应用目录：$APP_DIR
  数据目录：$DATA_DIR
  数据库：  $DB_NAME
  数据库用户：$DB_USER
  数据库模式：$DB_MODE
  PM2：     $PM2_NAME
  端口：    $PORT
  Git：     $REPO
  版本：    $REF
  env 路径：$ENV_FILE
  反向代理：http://127.0.0.1:$PORT
EOF
}

print_plan

if $DRY_RUN; then
  "$INSTALL_SCRIPT" \
    --site "$SITE" --domain "$DOMAIN" --port "$PORT" \
    --repo "$REPO" --ref "$REF" --app-root "$APP_ROOT" --data-root "$DATA_ROOT" \
    --dry-run
  cat <<'EOF'

DRY RUN 完成：未创建数据库、目录或 env，未 clone、install、migrate、build，也未启动 PM2。
EOF
  exit 0
fi

mkdir -p "$ENV_DIR"
chmod 700 "$ENV_DIR"
TEMP_ENV_FILE="$(mktemp "$ENV_DIR/.${SITE}.env.tmp.XXXXXX")"
chmod 600 "$TEMP_ENV_FILE"
ENCODED_DB_USER="$(url_encode "$DB_USER")"
ENCODED_DB_PASSWORD="$(url_encode "$DB_PASSWORD")"
cat > "$TEMP_ENV_FILE" <<EOF
NODE_ENV=production
APP_URL=https://$DOMAIN
NEXT_PUBLIC_SITE_URL=https://$DOMAIN
NEXTAUTH_URL=https://$DOMAIN
AUTH_SECRET=$AUTH_SECRET
NEXTAUTH_SECRET=$AUTH_SECRET
APP_ENCRYPTION_KEY=$APP_ENCRYPTION_KEY
DATABASE_URL="mysql://$ENCODED_DB_USER:$ENCODED_DB_PASSWORD@127.0.0.1:3306/$DB_NAME"
PORT=$PORT
UPLOAD_BASE_DIR=$DATA_DIR
PRODUCT_IMAGE_DIR=$DATA_DIR/uploads/products/images
DIGITAL_FILE_DIR=$DATA_DIR/private/digital-files
TEMP_UPLOAD_DIR=$DATA_DIR/temp/uploads
ENABLE_STRIPE=false
ENABLE_PAYPAL=false
ENABLE_ALIPAY=false
ENABLE_WECHAT_PAY=false
EOF
mv -f "$TEMP_ENV_FILE" "$ENV_FILE"
TEMP_ENV_FILE=""
chmod 600 "$ENV_FILE"

"$INSTALL_SCRIPT" \
  --site "$SITE" --domain "$DOMAIN" --port "$PORT" \
  --repo "$REPO" --ref "$REF" --app-root "$APP_ROOT" --data-root "$DATA_ROOT" \
  --env-file "$ENV_FILE"

SITE_HOSTS="$DOMAIN"
DNS_WWW_STEP=""
if $WWW_ENABLED; then
  SITE_HOSTS="$DOMAIN、www.$DOMAIN"
  DNS_WWW_STEP="；A www -> 当前服务器公网 IP"
fi

cat <<EOF

客户站点安装完成

站点代号：$SITE
域名：$DOMAIN
www：$WWW_LABEL
应用目录：$APP_DIR
数据目录：$DATA_DIR
数据库：$DB_NAME
数据库用户：$DB_USER
PM2：$PM2_NAME
端口：$PORT
env 文件：$ENV_FILE

下一步：
1. 到 aaPanel 新建网站：$SITE_HOSTS
2. 配置反向代理：http://127.0.0.1:$PORT
3. 为启用的域名申请 SSL 证书
4. 确认 DNS：A @ -> 当前服务器公网 IP$DNS_WWW_STEP
5. 本机检查：curl -I http://127.0.0.1:$PORT
6. 公网检查：curl -I https://$DOMAIN
7. 查看日志：pm2 logs $PM2_NAME --lines 100
8. 备份：scripts/client-sites/backup-client-site.sh --site $SITE --database $DB_NAME
9. 更新：scripts/client-sites/deploy-client-site.sh --site $SITE --ref $REF --yes

安全提示：报告未显示数据库密码、AUTH_SECRET 或 APP_ENCRYPTION_KEY。
EOF
