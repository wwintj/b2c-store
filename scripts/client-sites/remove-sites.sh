#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=site-registry.sh
source "$SCRIPT_DIR/site-registry.sh"

SITES_ROOT="/opt/b2c-sites"
LEGACY_APP_DIR="/opt/b2c-store"
FINAL_BACKUP_ROOT="${B2C_REMOVED_BACKUP_ROOT:-$HOME/b2c-removed-site-backups}"
UNINSTALL="$SCRIPT_DIR/uninstall-client-site.sh"
BACKUP="$SCRIPT_DIR/backup-client-site.sh"
SCAN_ONLY=false
DRY_RUN=false

usage() {
  cat <<'EOF'
扫描本机所有 B2C 站点，按编号选择并删除。

Usage:
  remove-sites.sh [--scan] [--dry-run] [-h|--help]

Options:
  --scan      只扫描并列出站点，不进入删除流程
  --dry-run   完整走一遍选择流程，但只打印计划，不做任何改动

扫描来源（只列出本机真实存在的站点）：
  - Registry: $HOME/b2c-client-envs/sites/*.site.env
  - 应用目录: /opt/b2c-sites/*/app 和旧版 /opt/b2c-store
  - PM2 进程: 名称以 b2c- 开头的进程

删除级别：
  1  停用并归档（推荐，可恢复）：停止并删除 PM2，应用目录移入
     /opt/b2c-sites/.trash，保留数据目录、数据库和 env。
  2  彻底删除：在 1 的基础上删除数据目录（上传、备份、日志）和
     env/管理员凭据。可选先做最终备份，备份会移到
     $HOME/b2c-removed-site-backups，不随站点一起删除。

实际删除由 uninstall-client-site.sh 执行，每个站点仍需手动输入确认文字。
数据库永远不会被自动删除；脚本只打印数据库名和删除指南。
EOF
}

fail() { echo "ERROR: $*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --scan) SCAN_ONLY=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown argument: $1" ;;
  esac
done

ensure_pm2_on_path || true

CANDIDATES=()
UNMANAGED_PM2=()

add_candidate() {
  local site="$1" existing
  validate_registry_site "$site" || return 0
  for existing in "${CANDIDATES[@]+"${CANDIDATES[@]}"}"; do
    [[ "$existing" == "$site" ]] && return 0
  done
  CANDIDATES+=("$site")
}

# Prints "name<TAB>cwd" for every PM2 process. Empty when PM2 or Node is unavailable.
pm2_processes() {
  command -v pm2 >/dev/null 2>&1 && command -v node >/dev/null 2>&1 || return 0
  pm2 jlist 2>/dev/null | node -e '
    let input = "";
    process.stdin.on("data", (chunk) => { input += chunk; });
    process.stdin.on("end", () => {
      const start = input.indexOf("[");
      if (start < 0) return;
      try {
        for (const item of JSON.parse(input.slice(start))) {
          console.log(`${item.name ?? ""}\t${item.pm2_env?.pm_cwd ?? ""}`);
        }
      } catch {}
    });
  ' || true
}

pm2_status_for() {
  local name="$1" pid=""
  command -v pm2 >/dev/null 2>&1 || { printf 'no-pm2'; return; }
  pm2 describe "$name" >/dev/null 2>&1 || { printf 'missing'; return; }
  pid="$(pm2 pid "$name" 2>/dev/null | awk 'NR == 1 {print $1}')"
  if [[ "$pid" =~ ^[0-9]+$ ]] && (( pid > 0 )); then printf 'online'; else printf 'stopped'; fi
}

# Prints only the database name from DATABASE_URL; credentials are never printed.
database_name_for() {
  local env_file url name
  for env_file in "$SITE_APP_DIR/.env" "$HOME/b2c-client-envs/$1.env"; do
    url="$(read_site_env_value "$env_file" DATABASE_URL 2>/dev/null || true)"
    [[ -n "$url" ]] || continue
    name="${url##*/}"
    name="${name%%\?*}"
    [[ "$name" =~ ^[A-Za-z0-9_$-]+$ ]] && { printf '%s' "$name"; return; }
  done
  printf -- '-'
}

site_exists() {
  local site="$1"
  [[ -f "$(site_registry_file "$site")" || -d "$SITE_APP_DIR" || -d "$SITE_DATA_DIR" ]] && return 0
  command -v pm2 >/dev/null 2>&1 && pm2 describe "$SITE_PM2_NAME" >/dev/null 2>&1
}

scan_sites() {
  local registry_file app_dir name cwd slug
  CANDIDATES=()
  UNMANAGED_PM2=()
  shopt -s nullglob
  for registry_file in "$REGISTRY_ROOT"/*.site.env; do
    add_candidate "$(basename "$registry_file" .site.env)"
  done
  for app_dir in "$SITES_ROOT"/*/app; do
    add_candidate "$(basename "$(dirname "$app_dir")")"
  done
  shopt -u nullglob
  [[ -d "$LEGACY_APP_DIR" ]] && add_candidate ssrchina

  while IFS=$'\t' read -r name cwd; do
    [[ -n "$name" ]] || continue
    if [[ "$name" == "b2c-store" ]]; then
      add_candidate ssrchina
    elif [[ "$name" == b2c-* ]] && validate_registry_site "${name#b2c-}"; then
      add_candidate "${name#b2c-}"
    elif [[ "$cwd" == *b2c* ]]; then
      UNMANAGED_PM2+=("$name ($cwd)")
    fi
  done < <(pm2_processes)

  SITES=()
  ROWS=()
  for slug in "${CANDIDATES[@]+"${CANDIDATES[@]}"}"; do
    load_site_registry "$slug" >/dev/null 2>&1 || continue
    site_exists "$slug" || continue
    SITES+=("$slug")
    ROWS+=("$(printf '%-16s %-11s %-24s %-6s %-9s %-9s %-20s %s' \
      "$SITE_NAME" "$SITE_ROLE" "${SITE_DOMAIN:--}" "${SITE_PORT:--}" \
      "$(pm2_status_for "$SITE_PM2_NAME")" \
      "$( [[ -d "$SITE_DATA_DIR" ]] && du -sh "$SITE_DATA_DIR" 2>/dev/null | awk '{print $1}' || echo '-')" \
      "$(database_name_for "$slug")" "$SITE_APP_DIR")")
  done
}

print_sites() {
  local index
  echo
  if [[ ${#SITES[@]} -eq 0 ]]; then
    echo "本机没有扫描到 B2C 站点。"
  else
    echo "扫描到 ${#SITES[@]} 个站点："
    echo
    printf '%-4s %-16s %-11s %-24s %-6s %-9s %-9s %-20s %s\n' NO SITE ROLE DOMAIN PORT PM2 DATA DATABASE APP_DIR
    printf '%-4s %-16s %-11s %-24s %-6s %-9s %-9s %-20s %s\n' '----' '----------------' '-----------' '------------------------' '------' '---------' '---------' '--------------------' '-------'
    for index in "${!SITES[@]}"; do
      printf '%-4s %s\n' "$((index + 1))" "${ROWS[$index]}"
    done
  fi
  if [[ ${#UNMANAGED_PM2[@]} -gt 0 ]]; then
    echo
    echo "以下 PM2 进程看起来与 B2C 有关，但不是标准站点，脚本不会处理，请人工确认："
    printf '  - %s\n' "${UNMANAGED_PM2[@]}"
  fi
  echo
}

final_backup() {
  local site="$1" output backup_dir destination
  echo "正在为 $site 做最终备份（数据库 + 上传文件 + env）..."
  if ! output="$("$BACKUP" --site "$site" --app-dir "$SITE_APP_DIR" --data-dir "$SITE_DATA_DIR" 2>&1)"; then
    printf '%s\n' "$output"
    return 1
  fi
  printf '%s\n' "$output"
  backup_dir="$(printf '%s\n' "$output" | sed -n 's/^Backup completed: //p' | tail -n 1)"
  [[ -n "$backup_dir" && -d "$backup_dir" ]] || return 1
  mkdir -p "$FINAL_BACKUP_ROOT"
  chmod 700 "$FINAL_BACKUP_ROOT"
  destination="$FINAL_BACKUP_ROOT/${site}-$(date -u +%Y%m%d-%H%M%S)"
  mv "$backup_dir" "$destination"
  echo "最终备份已移到：$destination"
}

remove_one() {
  local site="$1" level="$2" backup_first="$3" database
  local -a args=(--site "$site")

  load_site_registry "$site" >/dev/null || return 1
  database="$(database_name_for "$site")"
  echo
  echo "================ $site ================"

  if [[ "$site" == "ssrchina" ]]; then
    echo "ssrchina（/opt/b2c-store）是受保护的主站：只会停止 PM2，应用和数据不会被移动或删除。"
    level=1
  fi
  if [[ "$SITE_ROLE" == "production" ]]; then
    echo "注意：$site 是正式站（production）。"
    args+=(--allow-production)
  fi
  if [[ "$level" == "2" ]]; then
    args+=(--remove-data --remove-env --drop-database)
  fi

  if $DRY_RUN; then
    [[ "$level" == "2" && "$backup_first" == "y" ]] && echo "DRY RUN: 将先执行最终备份并移到 $FINAL_BACKUP_ROOT"
    "$UNINSTALL" "${args[@]}" --dry-run
    return 0
  fi

  if [[ "$level" == "2" && "$backup_first" == "y" ]]; then
    final_backup "$site" || { echo "最终备份失败，已跳过 $site，没有做任何删除。" >&2; return 1; }
  fi

  "$UNINSTALL" "${args[@]}" || { echo "$site 未删除（确认文字不匹配或执行失败）。" >&2; return 1; }

  if [[ "$database" != "-" ]]; then
    echo
    echo "数据库 $database 仍然保留。确认不再需要后，可在 aaPanel 或 MySQL 中手动删除："
    echo "  DROP DATABASE \`$database\`;"
    echo "  -- 以及对应的数据库用户（用户名见 aaPanel 数据库页面）"
  fi
}

scan_sites
print_sites
$SCAN_ONLY && exit 0
[[ ${#SITES[@]} -gt 0 ]] || exit 0
[[ -t 0 ]] || fail "删除流程需要在交互式终端中运行；只查看请加 --scan。"
[[ -x "$UNINSTALL" ]] || fail "找不到卸载脚本：$UNINSTALL"

read -r -p "输入要删除的站点编号（多个用空格分隔，a = 全部，q = 退出）：" selection
[[ -n "$selection" && "$selection" != "q" ]] || { echo "已取消。"; exit 0; }

SELECTED=()
if [[ "$selection" == "a" ]]; then
  SELECTED=("${SITES[@]}")
else
  for number in $selection; do
    [[ "$number" =~ ^[0-9]+$ ]] && (( number >= 1 && number <= ${#SITES[@]} )) \
      || fail "无效编号：$number"
    SELECTED+=("${SITES[$((number - 1))]}")
  done
fi

echo
echo "已选择：${SELECTED[*]}"
echo
echo "删除级别："
echo "  1) 停用并归档（推荐，可恢复）：停 PM2，应用移入回收目录，保留数据、数据库和 env"
echo "  2) 彻底删除：同时删除数据目录（上传、备份、日志）和 env/管理员凭据，不可恢复"
read -r -p "选择 1 或 2 [1]：" LEVEL
LEVEL="${LEVEL:-1}"
[[ "$LEVEL" == "1" || "$LEVEL" == "2" ]] || fail "无效级别：$LEVEL"

BACKUP_FIRST="n"
if [[ "$LEVEL" == "2" ]]; then
  read -r -p "删除前先做最终备份？备份会保存到 $FINAL_BACKUP_ROOT [Y/n]：" answer
  [[ "${answer:-y}" =~ ^[Nn]$ ]] || BACKUP_FIRST="y"
fi

FAILED=()
for site in "${SELECTED[@]}"; do
  remove_one "$site" "$LEVEL" "$BACKUP_FIRST" || FAILED+=("$site")
done

echo
if [[ ${#FAILED[@]} -gt 0 ]]; then
  echo "以下站点未完成：${FAILED[*]}"
fi
echo "请记得在 aaPanel/Nginx 中删除对应网站，并清理 Cloudflare DNS 和 SSL 证书。"
$DRY_RUN || { scan_sites; print_sites; }
[[ ${#FAILED[@]} -eq 0 ]]
