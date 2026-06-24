#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
INSTALL_SCRIPT="$SCRIPT_DIR/install-client-site.sh"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

SITE=""
SITE_ROLE=""
DOMAIN=""
BRAND_SITE_NAME=""
BRAND_NAME=""
BRAND_SEO_TITLE=""
BRAND_SEO_DESCRIPTION=""
BRAND_HOME_TITLE=""
BRAND_HOME_DESCRIPTION=""
BRAND_FOOTER_COMPANY_NAME=""
BRAND_CONTACT_EMAIL=""
BRAND_CONTACT_PHONE=""
BRAND_CONTACT_WHATSAPP=""
BRAND_ENABLE_CART=false
BRAND_SHOW_PRICES=false
PORT=""
PORT_PROVIDED=false
REF="main"
REPO="github-b2c-store:wwintj/b2c-store"
APP_ROOT="/opt/b2c-sites"
DATA_ROOT="/var/lib/b2c-sites"
DB_MODE=""
DB_HOST=""
DB_PORT=""
DB_NAME=""
DB_USER=""
DATABASE_URL=""
DB_HOST_PROVIDED=false
DB_PORT_PROVIDED=false
DB_NAME_PROVIDED=false
DB_USER_PROVIDED=false
MYSQL_ADMIN_USER="root"
MYSQL_ADMIN_USER_PROVIDED=false
CREATE_ADMIN=""
ADMIN_EMAIL=""
ADMIN_NAME="Super Admin"
ADMIN_PASSWORD=""
ADMIN_PASSWORD_CONFIRM=""
ADMIN_EMAIL_PROVIDED=false
ADMIN_NAME_PROVIDED=false
SKIP_ADMIN=false
WWW_ENABLED=true
ASSUME_YES=false
DRY_RUN=false
CLI_MODE=false
TEMP_MYSQL_FILE=""
TEMP_ENV_FILE=""
TEMP_ADMIN_CREDENTIALS_FILE=""

usage() {
  cat <<'EOF'
B2C Store 客户独立站点安装向导

Usage:
  client-site-wizard.sh [options]

Site options:
  --site SITE              1-23 lowercase letters, numbers, and internal hyphens
  --role ROLE              test, production, or client (default: client)
  --domain DOMAIN          Customer domain without protocol or path
  --port PORT              Dedicated local port (default: first free port from 3001)
  --ref REF                Branch, tag, or commit (default: main)
  --repo URL               Git repository (default: github-b2c-store:wwintj/b2c-store)
  --app-root PATH          Application root (default: /opt/b2c-sites)
  --data-root PATH         Data root (default: /var/lib/b2c-sites)

Brand onboarding:
  --site-name NAME         Storefront display name (default: title-cased site slug)
  --brand-name NAME        Brand name (default: site name)
  --seo-title TEXT         Default SEO title
  --seo-description TEXT   Default SEO description
  --home-title TEXT        Homepage hero title
  --home-description TEXT  Homepage hero description
  --footer-company NAME    Footer company name
  --contact-email EMAIL    Optional public contact email
  --contact-phone PHONE    Optional public phone number
  --contact-whatsapp PHONE Optional WhatsApp number
  --enable-cart            Enable the existing cart/account/price feature switch
  --show-prices            Allow price display (commerce opens only when both flags are set)

Database modes (choose one):
  --manual-db              Use an aaPanel/MySQL database created separately (default)
  --auto-create-db         Create the isolated MySQL database and user
  --database-url URL       Use a complete MySQL DATABASE_URL
  --db-host HOST           Manual database host (default: 127.0.0.1)
  --db-port PORT           Manual database port (default: 3306)
  --db-name NAME           Manual database name
  --db-user USER           Manual database user
  --mysql-admin-user USER  Auto mode administrator user (default: root)

Initial administrator:
  --admin-email EMAIL      Initial super_admin login email
  --admin-name NAME        Initial super_admin display name (default: Super Admin)
  --skip-admin             Install without creating an initial administrator

Other options:
  --www                    Include the www hostname (default)
  --no-www                 Do not include the www hostname
  --yes                    Accept confirmations and defaults; secrets are still prompted
  --dry-run                Print the plan without database connections or server changes
  -h, --help               Show this help

Passwords are never accepted as command-line arguments. Passing --database-url can expose
credentials in shell history, so production use should prefer hidden interactive input.
There is intentionally no --admin-password option; administrator passwords are hidden input only.
EOF
}

fail() { echo "错误：$*" >&2; exit 1; }
trim() { printf '%s' "$1" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//'; }

cleanup() {
  [[ -z "$TEMP_MYSQL_FILE" || ! -e "$TEMP_MYSQL_FILE" ]] || rm -f "$TEMP_MYSQL_FILE"
  [[ -z "$TEMP_ENV_FILE" || ! -e "$TEMP_ENV_FILE" ]] || rm -f "$TEMP_ENV_FILE"
  [[ -z "$TEMP_ADMIN_CREDENTIALS_FILE" || ! -e "$TEMP_ADMIN_CREDENTIALS_FILE" ]] || rm -f "$TEMP_ADMIN_CREDENTIALS_FILE"
}
trap cleanup EXIT INT TERM

step() { printf '\n========== %s ==========' "$1"; printf '\n'; }

prompt_value() {
  local prompt="$1" default_value="${2:-}" answer=""
  [[ -t 0 ]] || fail "$prompt 缺少参数，且当前不是交互式终端。"
  if [[ -n "$default_value" ]]; then
    read -r -p "$prompt [$default_value]: " answer
    printf '%s' "${answer:-$default_value}"
  else
    read -r -p "$prompt: " answer
    printf '%s' "$answer"
  fi
}

read_secret() {
  local prompt="$1" value=""
  [[ -t 0 ]] || fail "$prompt 必须通过交互式隐藏输入。"
  read -r -s -p "$prompt: " value
  printf '\n' >&2
  printf '%s' "$value"
}

confirm() {
  local prompt="$1" default_yes="${2:-true}" answer=""
  if $ASSUME_YES; then return 0; fi
  [[ -t 0 ]] || return 1
  if $default_yes; then
    read -r -p "$prompt [Y/n]: " answer
    [[ -z "$answer" || "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]
  else
    read -r -p "$prompt [y/N]: " answer
    [[ "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]
  fi
}

validate_site() { [[ "$1" =~ ^[a-z0-9]([a-z0-9-]{0,21}[a-z0-9])?$ ]]; }
validate_domain() { [[ "$1" =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$ ]]; }
validate_port() { [[ "$1" =~ ^[0-9]+$ ]] && (( 10#$1 >= 1024 && 10#$1 <= 65535 )); }
validate_db_port() { [[ "$1" =~ ^[0-9]+$ ]] && (( 10#$1 >= 1 && 10#$1 <= 65535 )); }
validate_db_identifier() { [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] && (( ${#1} <= 64 )); }
validate_db_user() { [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] && (( ${#1} <= 32 )); }
validate_db_host() { [[ "$1" =~ ^[A-Za-z0-9.-]+$ ]] && [[ "$1" != -* && "$1" != *- ]]; }
validate_email() { [[ "$1" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]]; }
validate_public_contact() { [[ -z "$1" || "$1" =~ ^[+()0-9[:space:].-]+$ ]]; }
default_display_name() {
  printf '%s' "$1" | awk -F- '{ for (i = 1; i <= NF; i++) { $i = toupper(substr($i, 1, 1)) substr($i, 2) } print }' OFS=' '
}

port_in_use() {
  local port="$1"
  ss -lntH | awk '{print $4}' | grep -Eq "(^|:)$port$"
}

find_available_port() {
  local candidate first_occupied=""
  command -v ss >/dev/null 2>&1 || fail "缺少 ss，无法检测空闲端口。请先安装 iproute2。"
  for ((candidate=3001; candidate<=65535; candidate++)); do
    if port_in_use "$candidate"; then
      [[ -n "$first_occupied" ]] || first_occupied="$candidate"
      continue
    fi
    if [[ -n "$first_occupied" ]]; then
      echo "检测到 $first_occupied 已占用，自动选择可用端口 ${candidate}。" >&2
    fi
    printf '%s' "$candidate"
    return 0
  done
  fail "从 3001 到 65535 未找到空闲 TCP 端口。"
}

print_environment_check() {
  local command_name missing=""
  step "1/9 环境检查"
  for command_name in git node pnpm pm2 mysql openssl ss; do
    if command -v "$command_name" >/dev/null 2>&1; then
      printf '  [OK] %s\n' "$command_name"
    else
      printf '  [缺失] %s\n' "$command_name"
      missing="$missing $command_name"
    fi
  done

  if [[ -d /www/server/panel || -d /www/server/nginx || -d /www/server/mysql ]]; then
    echo "检测到疑似 aaPanel 环境，推荐选择「aaPanel / 手动数据库模式」。"
  else
    echo "未检测到 aaPanel；如果 MySQL 已安装，可以使用自动创建数据库模式。"
  fi

  if [[ "$REPO_ROOT" == "/opt/b2c-store" ]]; then
    echo "当前正在 /opt/b2c-store 仓库中运行。"
  elif [[ -d /opt/b2c-store ]]; then
    echo "提示：检测到 /opt/b2c-store，生产环境建议从该目录运行本向导。"
  else
    echo "提示：未检测到 /opt/b2c-store。全新 VPS 请先 clone 仓库并准备运行环境；本向导不是 server bootstrap。"
  fi

  if [[ -n "$missing" ]]; then
    echo "缺失命令：$missing"
    echo "请先安装缺失环境（Git、Node.js、pnpm、PM2、MySQL Client、OpenSSL、iproute2/ss），或后续使用服务器初始化脚本。"
    $DRY_RUN || fail "运行环境不完整，已在执行任何服务器变更前停止。"
  else
    echo "环境检查通过。"
  fi
}

write_mysql_defaults() {
  local host="$1" port="$2" database="$3" user="$4" password="$5"
  local escaped_password="${password//\\/\\\\}"
  escaped_password="${escaped_password//\"/\\\"}"
  TEMP_MYSQL_FILE="$(mktemp "${TMPDIR:-/tmp}/b2c-mysql.XXXXXX")"
  chmod 600 "$TEMP_MYSQL_FILE"
  {
    printf '[client]\n'
    printf 'host=%s\n' "$host"
    printf 'port=%s\n' "$port"
    printf 'database=%s\n' "$database"
    printf 'user=%s\n' "$user"
    printf 'password="%s"\n' "$escaped_password"
  } > "$TEMP_MYSQL_FILE"
}

test_database_connection() {
  if mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names -e 'SELECT DATABASE();' >/dev/null 2>&1; then
    echo "数据库连接测试通过。"
    return 0
  fi
  cat >&2 <<'EOF'
数据库连接失败。请检查：
  - 数据库名和用户名是否正确
  - 密码是否正确
  - 主机和端口是否可访问
  - aaPanel/MySQL 是否已创建数据库并给该用户授权
EOF
  return 1
}

parse_database_url() {
  local defaults_file="$1" parsed
  parsed="$(printf '%s' "$DATABASE_URL" | node -e '
const fs = require("fs");
const target = process.argv[1];
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { raw += chunk; });
process.stdin.on("end", () => {
  raw = raw.trim();
  if (/[\r\n]/.test(raw)) throw new Error("DATABASE_URL contains a newline");
  const value = new URL(raw);
  if (value.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
  const host = value.hostname;
  const port = value.port || "3306";
  const user = decodeURIComponent(value.username);
  const password = decodeURIComponent(value.password);
  const database = decodeURIComponent(value.pathname.replace(/^\/+/, ""));
  if (!host || !user || !database || !/^\d+$/.test(port)) throw new Error("DATABASE_URL is incomplete");
  if (!/^[A-Za-z0-9.-]+$/.test(host) || !/^[A-Za-z0-9_]+$/.test(user) || !/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error("DATABASE_URL host, user, or database contains unsupported characters");
  }
  if (user.length > 32 || database.length > 64 || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("DATABASE_URL user, database, or port is out of range");
  }
  if (/[\r\n]/.test(password)) throw new Error("DATABASE_URL password contains a newline");
  const quote = (item) => `"${item.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
  if (target) {
    fs.writeFileSync(target, [
      "[client]",
      `host=${host}`,
      `port=${port}`,
      `database=${database}`,
      `user=${user}`,
      `password=${quote(password)}`,
      ""
    ].join("\n"), {mode: 0o600});
  }
  process.stdout.write([host, port, database, user].join("\t"));
});
' "$defaults_file" 2>/dev/null)" || return 1
  IFS=$'\t' read -r DB_HOST DB_PORT DB_NAME DB_USER <<< "$parsed"
}

collect_database_url() {
  while :; do
    if [[ -z "$DATABASE_URL" ]]; then
      DATABASE_URL="$(read_secret "请输入完整 DATABASE_URL（输入内容将隐藏）")"
    fi
    if parse_database_url ""; then return 0; fi
    echo "DATABASE_URL 格式无效，请输入完整 mysql://user:password@host:port/database。" >&2
    DATABASE_URL=""
    [[ -t 0 ]] || return 1
  done
}

url_encode() { node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"; }
generate_hex_secret() { openssl rand -hex "$1"; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --site) SITE="${2:-}"; CLI_MODE=true; shift 2 ;;
    --role) SITE_ROLE="${2:-}"; CLI_MODE=true; shift 2 ;;
    --domain) DOMAIN="${2:-}"; CLI_MODE=true; shift 2 ;;
    --port) PORT="${2:-}"; PORT_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --ref) REF="${2:-}"; CLI_MODE=true; shift 2 ;;
    --repo) REPO="${2:-}"; CLI_MODE=true; shift 2 ;;
    --app-root) APP_ROOT="${2:-}"; CLI_MODE=true; shift 2 ;;
    --data-root) DATA_ROOT="${2:-}"; CLI_MODE=true; shift 2 ;;
    --site-name) BRAND_SITE_NAME="${2:-}"; CLI_MODE=true; shift 2 ;;
    --brand-name) BRAND_NAME="${2:-}"; CLI_MODE=true; shift 2 ;;
    --seo-title) BRAND_SEO_TITLE="${2:-}"; CLI_MODE=true; shift 2 ;;
    --seo-description) BRAND_SEO_DESCRIPTION="${2:-}"; CLI_MODE=true; shift 2 ;;
    --home-title) BRAND_HOME_TITLE="${2:-}"; CLI_MODE=true; shift 2 ;;
    --home-description) BRAND_HOME_DESCRIPTION="${2:-}"; CLI_MODE=true; shift 2 ;;
    --footer-company) BRAND_FOOTER_COMPANY_NAME="${2:-}"; CLI_MODE=true; shift 2 ;;
    --contact-email) BRAND_CONTACT_EMAIL="${2:-}"; CLI_MODE=true; shift 2 ;;
    --contact-phone) BRAND_CONTACT_PHONE="${2:-}"; CLI_MODE=true; shift 2 ;;
    --contact-whatsapp) BRAND_CONTACT_WHATSAPP="${2:-}"; CLI_MODE=true; shift 2 ;;
    --enable-cart) BRAND_ENABLE_CART=true; CLI_MODE=true; shift ;;
    --show-prices) BRAND_SHOW_PRICES=true; CLI_MODE=true; shift ;;
    --manual-db) [[ -z "$DB_MODE" || "$DB_MODE" == "manual" ]] || fail "只能选择一种数据库模式。"; DB_MODE="manual"; CLI_MODE=true; shift ;;
    --auto-create-db) [[ -z "$DB_MODE" || "$DB_MODE" == "auto" ]] || fail "只能选择一种数据库模式。"; DB_MODE="auto"; CLI_MODE=true; shift ;;
    --database-url) [[ -z "$DB_MODE" || "$DB_MODE" == "url" ]] || fail "只能选择一种数据库模式。"; DB_MODE="url"; DATABASE_URL="${2:-}"; CLI_MODE=true; shift 2 ;;
    --db-host) DB_HOST="${2:-}"; DB_HOST_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --db-port) DB_PORT="${2:-}"; DB_PORT_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --db-name) DB_NAME="${2:-}"; DB_NAME_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --db-user) DB_USER="${2:-}"; DB_USER_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --mysql-admin-user) MYSQL_ADMIN_USER="${2:-}"; MYSQL_ADMIN_USER_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --admin-email) ADMIN_EMAIL="${2:-}"; ADMIN_EMAIL_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --admin-name) ADMIN_NAME="${2:-}"; ADMIN_NAME_PROVIDED=true; CLI_MODE=true; shift 2 ;;
    --skip-admin) SKIP_ADMIN=true; CREATE_ADMIN=false; CLI_MODE=true; shift ;;
    --admin-password) fail "不支持 --admin-password；管理员密码必须交互式隐藏输入，避免进入 shell history。" ;;
    --www) WWW_ENABLED=true; CLI_MODE=true; shift ;;
    --no-www) WWW_ENABLED=false; CLI_MODE=true; shift ;;
    --yes) ASSUME_YES=true; CLI_MODE=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "未知参数：$1" ;;
  esac
done

if $SKIP_ADMIN && { $ADMIN_EMAIL_PROVIDED || $ADMIN_NAME_PROVIDED; }; then
  fail "--skip-admin 不能与 --admin-email 或 --admin-name 同时使用。"
fi

[[ -x "$INSTALL_SCRIPT" ]] || fail "底层安装脚本不存在或不可执行：$INSTALL_SCRIPT"
print_environment_check

step "2/9 站点信息"
while ! validate_site "$SITE"; do
  [[ -z "$SITE" || -t 0 ]] || fail "--site 无效；仅允许 1-23 位小写字母、数字和内部横线。"
  SITE="$(trim "$(prompt_value "请输入客户站点代号，例如 abcshop")")"
  validate_site "$SITE" || echo "站点代号格式无效，请重新输入。" >&2
done
if [[ -z "$SITE_ROLE" ]]; then
  case "$SITE" in
    ssrchina) SITE_ROLE="test" ;;
    coldshrink) SITE_ROLE="production" ;;
    *) SITE_ROLE="client" ;;
  esac
fi
validate_registry_role "$SITE_ROLE" || fail "--role 仅支持 test、production 或 client。"
while ! validate_domain "$DOMAIN"; do
  [[ -z "$DOMAIN" || -t 0 ]] || fail "--domain 无效；不要包含协议、端口或路径。"
  DOMAIN="$(trim "$(prompt_value "请输入客户主域名，例如 example.com")")"
  validate_domain "$DOMAIN" || echo "域名格式无效，请重新输入。" >&2
done
DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]')"
if ! $CLI_MODE; then
  if confirm "是否同时配置 www 域名？" true; then WWW_ENABLED=true; else WWW_ENABLED=false; fi
fi

DEFAULT_BRAND_NAME="$(default_display_name "$SITE")"
BRAND_SITE_NAME="$(trim "${BRAND_SITE_NAME:-$DEFAULT_BRAND_NAME}")"
BRAND_NAME="$(trim "${BRAND_NAME:-$BRAND_SITE_NAME}")"
BRAND_SEO_TITLE="$(trim "${BRAND_SEO_TITLE:-$BRAND_NAME | Official Store}")"
BRAND_SEO_DESCRIPTION="$(trim "${BRAND_SEO_DESCRIPTION:-Official online store for $BRAND_NAME.}")"
BRAND_HOME_TITLE="$(trim "${BRAND_HOME_TITLE:-$BRAND_NAME}")"
BRAND_HOME_DESCRIPTION="$(trim "${BRAND_HOME_DESCRIPTION:-Official online store for $BRAND_NAME.}")"
BRAND_FOOTER_COMPANY_NAME="$(trim "${BRAND_FOOTER_COMPANY_NAME:-$BRAND_NAME}")"
BRAND_CONTACT_EMAIL="$(trim "$BRAND_CONTACT_EMAIL")"
BRAND_CONTACT_PHONE="$(trim "$BRAND_CONTACT_PHONE")"
BRAND_CONTACT_WHATSAPP="$(trim "$BRAND_CONTACT_WHATSAPP")"

if ! $CLI_MODE; then
  echo
  echo "站点品牌初始化（联系方式可直接回车跳过）："
  BRAND_SITE_NAME="$(trim "$(prompt_value "站点显示名称" "$BRAND_SITE_NAME")")"
  BRAND_NAME="$(trim "$(prompt_value "品牌名称" "$BRAND_NAME")")"
  BRAND_SEO_TITLE="$(trim "$(prompt_value "SEO 默认标题" "$BRAND_SEO_TITLE")")"
  BRAND_SEO_DESCRIPTION="$(trim "$(prompt_value "SEO 默认描述" "$BRAND_SEO_DESCRIPTION")")"
  BRAND_HOME_TITLE="$(trim "$(prompt_value "首页标题" "$BRAND_HOME_TITLE")")"
  BRAND_HOME_DESCRIPTION="$(trim "$(prompt_value "首页副标题" "$BRAND_HOME_DESCRIPTION")")"
  BRAND_FOOTER_COMPANY_NAME="$(trim "$(prompt_value "Footer 公司名" "$BRAND_FOOTER_COMPANY_NAME")")"
  BRAND_CONTACT_EMAIL="$(trim "$(prompt_value "联系邮箱（可留空）")")"
  BRAND_CONTACT_PHONE="$(trim "$(prompt_value "联系电话（可留空）")")"
  BRAND_CONTACT_WHATSAPP="$(trim "$(prompt_value "WhatsApp（可留空）")")"
  if confirm "是否启用购物车与会员功能？" false; then BRAND_ENABLE_CART=true; else BRAND_ENABLE_CART=false; fi
  if confirm "是否显示商品价格？" false; then BRAND_SHOW_PRICES=true; else BRAND_SHOW_PRICES=false; fi
fi

for brand_value in "$BRAND_SITE_NAME" "$BRAND_NAME" "$BRAND_SEO_TITLE" "$BRAND_SEO_DESCRIPTION" "$BRAND_HOME_TITLE" "$BRAND_HOME_DESCRIPTION" "$BRAND_FOOTER_COMPANY_NAME"; do
  [[ -n "$brand_value" && "$brand_value" != *$'\n'* && "$brand_value" != *$'\r'* ]] || fail "品牌初始化文本不能为空或包含换行。"
  (( ${#brand_value} <= 1000 )) || fail "品牌初始化文本不能超过 1000 个字符。"
done
[[ -z "$BRAND_CONTACT_EMAIL" ]] || validate_email "$BRAND_CONTACT_EMAIL" || fail "联系邮箱格式无效。"
validate_public_contact "$BRAND_CONTACT_PHONE" || fail "联系电话包含不支持的字符。"
validate_public_contact "$BRAND_CONTACT_WHATSAPP" || fail "WhatsApp 包含不支持的字符。"

step "3/9 端口检测"
command -v ss >/dev/null 2>&1 || fail "缺少 ss，无法验证端口是否可用。请先安装 iproute2。"
if [[ -z "$PORT" ]]; then
  DETECTED_PORT="$(find_available_port)"
  if $CLI_MODE || confirm "检测到可用端口 $DETECTED_PORT，是否使用？" true; then PORT="$DETECTED_PORT"; fi
fi
if $PORT_PROVIDED; then
  validate_port "$PORT" || fail "--port 必须为 1024-65535 范围内的整数。"
  if port_in_use "$PORT"; then
    fail "端口 $PORT 已被占用，请改用其它端口，或省略 --port 让向导自动选择。"
  fi
fi
while ! validate_port "$PORT" || { command -v ss >/dev/null 2>&1 && port_in_use "$PORT"; }; do
  [[ -z "$PORT" || -t 0 ]] || fail "--port 无效或已占用。"
  PORT="$(trim "$(prompt_value "请输入 1024-65535 范围内的空闲端口")")"
done
if [[ "$PORT" == "3000" ]] && ! confirm "3000 通常由主站使用，确定仍要使用？" false; then
  fail "请选择独立客户端口，通常从 3001 开始。"
fi

step "4/9 代码版本"
if ! $CLI_MODE; then
  REF="$(trim "$(prompt_value "请输入部署版本 branch/tag/commit" "$REF")")"
  REPO="$(trim "$(prompt_value "请输入 Git 仓库地址" "$REPO")")"
  APP_ROOT="$(trim "$(prompt_value "应用根目录" "$APP_ROOT")")"
  DATA_ROOT="$(trim "$(prompt_value "数据根目录" "$DATA_ROOT")")"
fi
[[ -n "$REF" && -n "$REPO" && "$APP_ROOT" == /* && "$DATA_ROOT" == /* ]] \
  || fail "版本和仓库不能为空，应用/数据根目录必须为绝对路径。"

step "5/9 数据库配置"
SITE_DB_PART="${SITE//-/_}"
DEFAULT_DB_NAME="b2c_$SITE_DB_PART"
DEFAULT_DB_USER="b2c_${SITE_DB_PART}_user"
if [[ -z "$DB_MODE" ]]; then
  if $CLI_MODE; then
    DB_MODE="manual"
  else
    cat <<'EOF'
请选择数据库配置方式：
  1) aaPanel / 手动数据库（推荐）：数据库、用户和密码已经创建
  2) 自动创建数据库：服务器已有 MySQL，由向导创建数据库和用户
  3) 直接输入 DATABASE_URL：适合高级用户或迁移场景
EOF
    while :; do
      DB_CHOICE="$(trim "$(prompt_value "请选择" "1")")"
      case "$DB_CHOICE" in
        1) DB_MODE="manual"; break ;;
        2) DB_MODE="auto"; break ;;
        3) DB_MODE="url"; break ;;
        *) echo "请输入 1、2 或 3。" >&2 ;;
      esac
    done
  fi
fi

DB_PASSWORD=""
case "$DB_MODE" in
  manual)
    DB_HOST="${DB_HOST:-127.0.0.1}"
    DB_PORT="${DB_PORT:-3306}"
    DB_NAME="${DB_NAME:-$DEFAULT_DB_NAME}"
    DB_USER="${DB_USER:-$DEFAULT_DB_USER}"
    if ! $CLI_MODE || ! $DB_HOST_PROVIDED || ! $DB_PORT_PROVIDED || ! $DB_NAME_PROVIDED || ! $DB_USER_PROVIDED; then
      [[ -t 0 ]] || fail "--manual-db 非交互模式需要同时提供 --db-host、--db-port、--db-name 和 --db-user。"
      DB_HOST="$(trim "$(prompt_value "数据库主机" "$DB_HOST")")"
      DB_PORT="$(trim "$(prompt_value "数据库端口" "$DB_PORT")")"
      DB_NAME="$(trim "$(prompt_value "数据库名" "$DB_NAME")")"
      DB_USER="$(trim "$(prompt_value "数据库用户名" "$DB_USER")")"
    fi
    ;;
  auto)
    DB_HOST="127.0.0.1"
    DB_PORT="3306"
    DB_NAME="${DB_NAME:-$DEFAULT_DB_NAME}"
    DB_USER="${DB_USER:-$DEFAULT_DB_USER}"
    if ! $CLI_MODE || { ! $DRY_RUN && [[ -t 0 ]] && ! $MYSQL_ADMIN_USER_PROVIDED; }; then
      MYSQL_ADMIN_USER="$(trim "$(prompt_value "MySQL 管理员用户名" "$MYSQL_ADMIN_USER")")"
    fi
    ;;
  url)
    collect_database_url || fail "DATABASE_URL 格式无效，且当前无法交互式重新输入。"
    ;;
  *) fail "未知数据库模式。" ;;
esac

validate_db_host "$DB_HOST" || fail "数据库主机格式无效。"
validate_db_port "$DB_PORT" || fail "数据库端口必须为 1-65535 范围内的整数。"
validate_db_identifier "$DB_NAME" || fail "数据库名仅允许 64 位以内字母、数字和下划线。"
validate_db_user "$DB_USER" || fail "数据库用户名仅允许 32 位以内字母、数字和下划线。"
validate_db_user "$MYSQL_ADMIN_USER" || fail "MySQL 管理员用户名格式无效。"

step "6/9 初始管理员账户"
if $SKIP_ADMIN; then
  CREATE_ADMIN=false
elif $ADMIN_EMAIL_PROVIDED || $ADMIN_NAME_PROVIDED; then
  CREATE_ADMIN=true
elif [[ -t 0 ]]; then
  if confirm "是否创建初始后台管理员账号？" true; then CREATE_ADMIN=true; else CREATE_ADMIN=false; fi
else
  CREATE_ADMIN=false
  echo "当前非交互模式且未提供 --admin-email，将跳过初始管理员创建。" >&2
fi

if $CREATE_ADMIN; then
  while ! validate_email "$ADMIN_EMAIL"; do
    [[ -z "$ADMIN_EMAIL" || -t 0 ]] || fail "--admin-email 格式无效。"
    ADMIN_EMAIL="$(trim "$(prompt_value "管理员邮箱")")"
    validate_email "$ADMIN_EMAIL" || echo "管理员邮箱格式无效，请重新输入。" >&2
  done
  ADMIN_EMAIL="$(printf '%s' "$ADMIN_EMAIL" | tr '[:upper:]' '[:lower:]')"
  if ! $ADMIN_NAME_PROVIDED && [[ -t 0 ]]; then
    ADMIN_NAME="$(trim "$(prompt_value "管理员姓名" "$ADMIN_NAME")")"
  else
    ADMIN_NAME="$(trim "$ADMIN_NAME")"
  fi
  ADMIN_NAME="${ADMIN_NAME:-Super Admin}"
  [[ "$ADMIN_NAME" != *$'\n'* && "$ADMIN_NAME" != *$'\r'* ]] || fail "管理员姓名不能包含换行。"
  (( ${#ADMIN_NAME} <= 100 )) || fail "管理员姓名不能超过 100 个字符。"
fi

APP_DIR="$APP_ROOT/$SITE/app"
DATA_DIR="$DATA_ROOT/$SITE"
PM2_NAME="b2c-$SITE"
ENV_DIR="$HOME/b2c-client-envs"
ENV_FILE="$ENV_DIR/$SITE.env"
ADMIN_CREDENTIALS_FILE="$ENV_DIR/$SITE-admin-credentials.txt"
WWW_LABEL="未启用"
$WWW_ENABLED && WWW_LABEL="已启用"
case "$DB_MODE" in
  manual) DB_MODE_LABEL="aaPanel / 手动数据库" ;;
  auto) DB_MODE_LABEL="自动创建数据库" ;;
  url) DB_MODE_LABEL="直接输入 DATABASE_URL" ;;
esac

step "7/9 安装计划"
cat <<EOF
即将安装客户站点：
  站点代号：  $SITE
  站点角色：  $SITE_ROLE
  域名：      $DOMAIN
  www：       $WWW_LABEL
  端口：      $PORT
  应用目录：  $APP_DIR
  数据目录：  $DATA_DIR
  数据库模式：$DB_MODE_LABEL
  数据库主机：$DB_HOST:$DB_PORT
  数据库名：  $DB_NAME
  数据库用户：$DB_USER
  PM2：       $PM2_NAME
  部署版本：  $REF
  Git：       $REPO
  env 路径：  $ENV_FILE
  站点名称：  $BRAND_SITE_NAME
  品牌名称：  $BRAND_NAME
  SEO 标题：  $BRAND_SEO_TITLE
  首页标题：  $BRAND_HOME_TITLE
  Footer：    $BRAND_FOOTER_COMPANY_NAME
  联系邮箱：  ${BRAND_CONTACT_EMAIL:-未设置}
  联系电话：  ${BRAND_CONTACT_PHONE:-未设置}
  WhatsApp：  ${BRAND_CONTACT_WHATSAPP:-未设置}
  购物车：    $([[ "$BRAND_ENABLE_CART" == true ]] && echo 启用 || echo 关闭)
  价格显示：  $([[ "$BRAND_SHOW_PRICES" == true ]] && echo 启用 || echo 关闭)
EOF
if $CREATE_ADMIN; then
  echo "  初始管理员：将创建 ${ADMIN_EMAIL}（${ADMIN_NAME}）"
else
  echo "  初始管理员：跳过"
fi
if $DRY_RUN; then
  echo "DRY RUN：不会连接或创建数据库、管理员，不会写 env、创建目录、安装依赖、构建或启动 PM2。"
else
  [[ ! -e "$APP_ROOT/$SITE" ]] || fail "应用目录已存在：$APP_ROOT/$SITE"
  [[ ! -e "$DATA_DIR" ]] || fail "数据目录已存在：$DATA_DIR"
  if [[ -e "$ENV_FILE" ]]; then
    confirm "env 已存在，明确覆盖 $ENV_FILE？" false || fail "拒绝覆盖现有客户 env。"
  fi
  if $CREATE_ADMIN && [[ -e "$ADMIN_CREDENTIALS_FILE" ]]; then
    confirm "管理员凭据文件已存在，明确覆盖 $ADMIN_CREDENTIALS_FILE？" false || fail "拒绝覆盖现有管理员凭据文件。"
  fi
  confirm "是否继续安装？" false || fail "安装已取消。"
fi

if $DRY_RUN; then
  "$INSTALL_SCRIPT" --site "$SITE" --domain "$DOMAIN" --port "$PORT" \
    --repo "$REPO" --ref "$REF" --app-root "$APP_ROOT" --data-root "$DATA_ROOT" \
    --database-name "$DB_NAME" --dry-run
  echo "DRY RUN 完成：服务器未发生任何修改，也不会写入站点注册表。"
  exit 0
fi

if $CREATE_ADMIN; then
  while :; do
    ADMIN_PASSWORD="$(read_secret "请输入管理员密码（至少 12 位）")"
    ADMIN_PASSWORD_CONFIRM="$(read_secret "请再次输入管理员密码")"
    if (( ${#ADMIN_PASSWORD} < 12 )); then
      echo "管理员密码至少需要 12 位，请重新输入。" >&2
      ADMIN_PASSWORD=""; ADMIN_PASSWORD_CONFIRM=""
      continue
    fi
    if [[ "$ADMIN_PASSWORD" != "$ADMIN_PASSWORD_CONFIRM" ]]; then
      echo "两次管理员密码不一致，请重新输入。" >&2
      ADMIN_PASSWORD=""; ADMIN_PASSWORD_CONFIRM=""
      continue
    fi
    ADMIN_PASSWORD_CONFIRM=""
    break
  done
fi

step "8/9 数据库验证与安装"
for required_command in git node pnpm pm2 mysql openssl ss; do
  command -v "$required_command" >/dev/null 2>&1 || fail "缺少 ${required_command}，请先完成运行环境安装。"
done
AUTH_SECRET="$(generate_hex_secret 32)"
APP_ENCRYPTION_KEY="$(openssl rand -base64 32 | tr -d '\n')"

case "$DB_MODE" in
  manual)
    while :; do
      DB_PASSWORD="$(read_secret "请输入数据库用户密码")"
      [[ -n "$DB_PASSWORD" ]] || { echo "数据库密码不能为空。" >&2; continue; }
      write_mysql_defaults "$DB_HOST" "$DB_PORT" "$DB_NAME" "$DB_USER" "$DB_PASSWORD"
      if test_database_connection; then break; fi
      rm -f "$TEMP_MYSQL_FILE"; TEMP_MYSQL_FILE=""
      confirm "是否重新输入数据库信息？" true || fail "数据库连接未通过，安装停止。"
      DB_HOST="$(trim "$(prompt_value "数据库主机" "$DB_HOST")")"
      DB_PORT="$(trim "$(prompt_value "数据库端口" "$DB_PORT")")"
      DB_NAME="$(trim "$(prompt_value "数据库名" "$DB_NAME")")"
      DB_USER="$(trim "$(prompt_value "数据库用户名" "$DB_USER")")"
      if ! validate_db_host "$DB_HOST" || ! validate_db_port "$DB_PORT" || ! validate_db_identifier "$DB_NAME" || ! validate_db_user "$DB_USER"; then
        echo "数据库连接信息格式无效，请再次输入。" >&2
        continue
      fi
    done
    ENCODED_DB_USER="$(url_encode "$DB_USER")"
    ENCODED_DB_PASSWORD="$(url_encode "$DB_PASSWORD")"
    DATABASE_URL="mysql://$ENCODED_DB_USER:$ENCODED_DB_PASSWORD@$DB_HOST:$DB_PORT/$DB_NAME"
    ;;
  auto)
    MYSQL_ADMIN_PASSWORD="$(read_secret "请输入 MySQL 管理员密码")"
    [[ -n "$MYSQL_ADMIN_PASSWORD" ]] || fail "MySQL 管理员密码不能为空。"
    write_mysql_defaults "127.0.0.1" "3306" "mysql" "$MYSQL_ADMIN_USER" "$MYSQL_ADMIN_PASSWORD"
    mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names -e 'SELECT 1' >/dev/null 2>&1 \
      || fail "MySQL 管理员连接失败，请检查用户名、密码和 MySQL 服务。"
    DB_EXISTS="$(mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names -e "SELECT COUNT(*) FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = '$DB_NAME';")"
    USER_EXISTS="$(mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names -e "SELECT COUNT(*) FROM mysql.user WHERE User = '$DB_USER' AND Host = 'localhost';")"
    if [[ "$DB_EXISTS" != "0" || "$USER_EXISTS" != "0" ]]; then
      echo "检测到已有数据库或用户：database=$DB_EXISTS, user=${USER_EXISTS}。" >&2
      confirm "继续会保留数据库内容，并重置该独立用户密码，是否继续？" false || fail "数据库创建已取消。"
    fi
    DB_PASSWORD="$(generate_hex_secret 24)"
    COLLATION="utf8mb4_unicode_ci"
    if [[ "$(mysql --defaults-extra-file="$TEMP_MYSQL_FILE" --batch --skip-column-names -e "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLLATIONS WHERE COLLATION_NAME = 'utf8mb4_0900_ai_ci';")" != "0" ]]; then
      COLLATION="utf8mb4_0900_ai_ci"
    else
      echo "当前 MySQL 不支持 utf8mb4_0900_ai_ci，已使用 utf8mb4_unicode_ci。"
    fi
    mysql --defaults-extra-file="$TEMP_MYSQL_FILE" <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE $COLLATION;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL
    rm -f "$TEMP_MYSQL_FILE"; TEMP_MYSQL_FILE=""
    write_mysql_defaults "$DB_HOST" "$DB_PORT" "$DB_NAME" "$DB_USER" "$DB_PASSWORD"
    test_database_connection || fail "新建数据库用户连接测试失败，未生成 env。"
    ENCODED_DB_USER="$(url_encode "$DB_USER")"
    ENCODED_DB_PASSWORD="$(url_encode "$DB_PASSWORD")"
    DATABASE_URL="mysql://$ENCODED_DB_USER:$ENCODED_DB_PASSWORD@$DB_HOST:$DB_PORT/$DB_NAME"
    ;;
  url)
    while :; do
      TEMP_MYSQL_FILE="$(mktemp "${TMPDIR:-/tmp}/b2c-mysql.XXXXXX")"
      chmod 600 "$TEMP_MYSQL_FILE"
      parse_database_url "$TEMP_MYSQL_FILE" || fail "DATABASE_URL 格式无效。"
      if test_database_connection; then break; fi
      rm -f "$TEMP_MYSQL_FILE"; TEMP_MYSQL_FILE=""
      confirm "是否重新输入 DATABASE_URL？" true || fail "DATABASE_URL 连接测试未通过，安装停止。"
      DATABASE_URL=""
      collect_database_url || fail "DATABASE_URL 格式无效。"
      echo "已读取新的 DATABASE_URL：数据库主机 $DB_HOST:$DB_PORT，数据库 $DB_NAME，用户 ${DB_USER}。"
    done
    ;;
esac

mkdir -p "$ENV_DIR"
chmod 700 "$ENV_DIR"
TEMP_ENV_FILE="$(mktemp "$ENV_DIR/.${SITE}.env.tmp.XXXXXX")"
chmod 600 "$TEMP_ENV_FILE"
cat > "$TEMP_ENV_FILE" <<EOF
NODE_ENV=production
APP_URL=https://$DOMAIN
NEXT_PUBLIC_SITE_URL=https://$DOMAIN
NEXTAUTH_URL=https://$DOMAIN
SITE_NAME=$BRAND_SITE_NAME
NEXT_PUBLIC_SITE_NAME=$BRAND_SITE_NAME
AUTH_SECRET=$AUTH_SECRET
NEXTAUTH_SECRET=$AUTH_SECRET
APP_ENCRYPTION_KEY=$APP_ENCRYPTION_KEY
DATABASE_URL="$DATABASE_URL"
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

"$INSTALL_SCRIPT" --site "$SITE" --domain "$DOMAIN" --port "$PORT" \
  --repo "$REPO" --ref "$REF" --app-root "$APP_ROOT" --data-root "$DATA_ROOT" \
  --database-name "$DB_NAME" --env-file "$ENV_FILE"

SITE_SETTINGS_SCRIPT="$APP_DIR/scripts/client-sites/initialize-site-settings.ts"
[[ -f "$SITE_SETTINGS_SCRIPT" ]] || fail "客户代码版本缺少站点品牌初始化脚本：$SITE_SETTINGS_SCRIPT"
echo "正在初始化站点品牌与 SEO 默认设置：$SITE"
(
  cd "$APP_DIR"
  DATABASE_URL="$DATABASE_URL" \
  APP_URL="https://$DOMAIN" \
  NEXT_PUBLIC_SITE_URL="https://$DOMAIN" \
  NEXTAUTH_URL="https://$DOMAIN" \
  SITE_NAME="$BRAND_SITE_NAME" \
  NEXT_PUBLIC_SITE_NAME="$BRAND_SITE_NAME" \
  CLIENT_SITE_SLUG="$SITE" \
  CLIENT_SITE_DOMAIN="$DOMAIN" \
  CLIENT_SITE_URL="https://$DOMAIN" \
  CLIENT_SITE_NAME="$BRAND_SITE_NAME" \
  CLIENT_BRAND_NAME="$BRAND_NAME" \
  CLIENT_SEO_TITLE="$BRAND_SEO_TITLE" \
  CLIENT_SEO_DESCRIPTION="$BRAND_SEO_DESCRIPTION" \
  CLIENT_HOME_TITLE="$BRAND_HOME_TITLE" \
  CLIENT_HOME_DESCRIPTION="$BRAND_HOME_DESCRIPTION" \
  CLIENT_FOOTER_COMPANY_NAME="$BRAND_FOOTER_COMPANY_NAME" \
  CLIENT_CONTACT_EMAIL="$BRAND_CONTACT_EMAIL" \
  CLIENT_CONTACT_PHONE="$BRAND_CONTACT_PHONE" \
  CLIENT_CONTACT_WHATSAPP="$BRAND_CONTACT_WHATSAPP" \
  CLIENT_ENABLE_CART="$BRAND_ENABLE_CART" \
  CLIENT_SHOW_PRICES="$BRAND_SHOW_PRICES" \
    pnpm exec tsx scripts/client-sites/initialize-site-settings.ts
) || fail "站点品牌与 SEO 默认设置初始化失败；不会覆盖已有设置，请修复后重试初始化脚本。"

if $CREATE_ADMIN; then
  ADMIN_SCRIPT="$APP_DIR/scripts/client-sites/create-admin-user.ts"
  [[ -f "$ADMIN_SCRIPT" ]] || fail "客户代码版本缺少管理员创建脚本：$ADMIN_SCRIPT"
  echo "正在创建初始 super_admin：$ADMIN_EMAIL"
  (
    cd "$APP_DIR"
    DATABASE_URL="$DATABASE_URL" \
    SEED_ADMIN_EMAIL="$ADMIN_EMAIL" \
    SEED_ADMIN_NAME="$ADMIN_NAME" \
    SEED_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    SEED_ADMIN_ALLOW_EXISTING_UPDATE=true \
      pnpm exec tsx scripts/client-sites/create-admin-user.ts
  ) || fail "初始管理员创建失败；站点文件已安装，请修复后单独重试管理员创建脚本。"

  TEMP_ADMIN_CREDENTIALS_FILE="$(mktemp "$ENV_DIR/.${SITE}-admin-credentials.tmp.XXXXXX")"
  chmod 600 "$TEMP_ADMIN_CREDENTIALS_FILE"
  cat > "$TEMP_ADMIN_CREDENTIALS_FILE" <<EOF
Client Site Admin Login
Site: $SITE
URL: https://$DOMAIN/admin
Email: $ADMIN_EMAIL
Name: $ADMIN_NAME
Password: $ADMIN_PASSWORD
Created at: $(date -u +%Y-%m-%dT%H:%M:%SZ)
EOF
  mv -f "$TEMP_ADMIN_CREDENTIALS_FILE" "$ADMIN_CREDENTIALS_FILE"
  TEMP_ADMIN_CREDENTIALS_FILE=""
  chmod 600 "$ADMIN_CREDENTIALS_FILE"
  ADMIN_PASSWORD=""
  ADMIN_PASSWORD_CONFIRM=""
  unset ADMIN_PASSWORD ADMIN_PASSWORD_CONFIRM
  ADMIN_REPORT="已创建 $ADMIN_EMAIL"
  ADMIN_CREDENTIALS_REPORT="$ADMIN_CREDENTIALS_FILE"
  ADMIN_EMAIL_REPORT="$ADMIN_EMAIL"
  ADMIN_NAME_REPORT="$ADMIN_NAME"
else
  ADMIN_REPORT="尚未创建管理员账号"
  ADMIN_CREDENTIALS_REPORT="未创建"
  ADMIN_EMAIL_REPORT="未创建"
  ADMIN_NAME_REPORT="未创建"
fi

REGISTRY_FILE="$(write_site_registry "$SITE" "$SITE_ROLE" "$DOMAIN" "$APP_DIR" "$DATA_DIR" "$PM2_NAME" "$PORT" "$REF")"

step "9/9 安装完成"
SITE_HOSTS="$DOMAIN"
DNS_WWW_STEP=""
if $WWW_ENABLED; then SITE_HOSTS="${DOMAIN}、www.$DOMAIN"; DNS_WWW_STEP="；A www -> 当前服务器公网 IP"; fi
cat <<EOF
客户站点安装完成

站点代号：$SITE
站点角色：$SITE_ROLE
域名：$DOMAIN
www：$WWW_LABEL
应用目录：$APP_DIR
数据目录：$DATA_DIR
数据库：$DB_NAME
数据库用户：$DB_USER
PM2：$PM2_NAME
端口：$PORT
本地访问：http://127.0.0.1:$PORT
env 文件：$ENV_FILE
初始管理员：$ADMIN_REPORT
管理员凭据文件：$ADMIN_CREDENTIALS_REPORT
站点注册表：$REGISTRY_FILE
品牌初始化：$BRAND_NAME（SEO：$BRAND_SEO_TITLE）

下一步：
1. 到 aaPanel 新建网站：$SITE_HOSTS
2. 配置反向代理：http://127.0.0.1:$PORT
3. 为启用的域名申请 SSL 证书
4. 确认 DNS：A @ -> 当前服务器公网 IP$DNS_WWW_STEP
5. 本机检查：curl -I http://127.0.0.1:$PORT
6. 公网检查：curl -I https://$DOMAIN
7. 查看日志：pm2 logs $PM2_NAME --lines 100
8. 备份：scripts/client-sites/backup-client-site.sh --site $SITE --database $DB_NAME
9. 推荐更新：scripts/client-sites/sitectl.sh update $SITE --ref $REF
10. 后台地址：https://$DOMAIN/admin
11. 管理员邮箱：$ADMIN_EMAIL_REPORT
12. 管理员姓名：$ADMIN_NAME_REPORT
13. 管理员密码：不会显示，请查看管理员凭据文件或使用安装时安全记录
14. 首次登录后请立即修改管理员密码
15. 安全卸载预览：scripts/client-sites/uninstall-client-site.sh --site $SITE --dry-run
16. 品牌隔离审计：scripts/client-sites/sitectl.sh audit $SITE
17. 生命周期状态：scripts/client-sites/sitectl.sh status
18. 更新/审计日志：scripts/client-sites/sitectl.sh logs $SITE

端口提示：同一 VPS 若 3000、3001 已占用，下一个客户站应使用 3002，或省略 --port 让向导自动选择。

安全提示：报告未显示数据库密码、DATABASE_URL、AUTH_SECRET 或 APP_ENCRYPTION_KEY。
EOF
