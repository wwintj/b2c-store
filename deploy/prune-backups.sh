#!/usr/bin/env bash
set -Eeuo pipefail

BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/b2c-store}"
DB_KEEP="${DB_KEEP:-14}"
UPLOADS_KEEP="${UPLOADS_KEEP:-7}"
FULL_KEEP="${FULL_KEEP:-14}"

prune_files() {
  local directory="$1"
  local pattern="$2"
  local keep="$3"

  [[ -d "$directory" ]] || return 0
  mapfile -t files < <(find "$directory" -maxdepth 1 -type f -name "$pattern" -printf "%T@ %p\n" | sort -rn | awk '{print $2}')
  local count="${#files[@]}"
  if (( count <= keep )); then
    echo "Keeping all $count files in $directory for pattern $pattern"
    return 0
  fi

  for ((index=keep; index<count; index++)); do
    echo "Removing old backup: ${files[$index]}"
    rm -f -- "${files[$index]}"
  done
}

prune_files "$BACKUP_ROOT/database" "b2c-store-db-*.sql.gz" "$DB_KEEP"
prune_files "$BACKUP_ROOT/uploads" "b2c-store-uploads-*.tar.gz" "$UPLOADS_KEEP"
prune_files "$BACKUP_ROOT/full" "b2c-store-backup-*.manifest.txt" "$FULL_KEEP"
