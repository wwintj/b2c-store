#!/usr/bin/env bash

# Shared PM2 lifecycle helpers. Callers must load validated site registry data first.

site_pm2_next_bin() {
  printf '%s/node_modules/next/dist/bin/next' "$1"
}

validate_site_pm2_runtime() {
  local app_dir="$1" pm2_name="$2" port="$3" next_bin
  next_bin="$(site_pm2_next_bin "$app_dir")"

  [[ "$app_dir" == /* && "$app_dir" != "/" ]] || {
    echo "Invalid site app directory: $app_dir" >&2
    return 1
  }
  [[ "$pm2_name" =~ ^[A-Za-z0-9_-]+$ ]] || {
    echo "Invalid PM2 process name: $pm2_name" >&2
    return 1
  }
  [[ "$port" =~ ^[0-9]+$ ]] && (( 10#$port >= 1024 && 10#$port <= 65535 )) || {
    echo "Invalid site port: $port" >&2
    return 1
  }
  [[ -f "$next_bin" ]] || {
    echo "Next.js executable not found: $next_bin" >&2
    return 1
  }
}

start_site_pm2_clean() {
  local app_dir="$1" pm2_name="$2" port="$3"
  local next_bin pm2_bin pm2_home user_name log_name shell_path
  local -a runtime_environment

  validate_site_pm2_runtime "$app_dir" "$pm2_name" "$port" || return 1
  next_bin="$(site_pm2_next_bin "$app_dir")"
  pm2_bin="$(command -v pm2)" || {
    echo "PM2 is required to start $pm2_name." >&2
    return 1
  }
  pm2_home="${PM2_HOME:-$HOME/.pm2}"
  user_name="${USER:-$(id -un)}"
  log_name="${LOGNAME:-$user_name}"
  shell_path="${SHELL:-/bin/sh}"
  runtime_environment=(
    "HOME=$HOME"
    "PATH=$PATH"
    "USER=$user_name"
    "LOGNAME=$log_name"
    "SHELL=$shell_path"
    "PM2_HOME=$pm2_home"
    "NODE_ENV=production"
  )

  env -i "${runtime_environment[@]}" \
    "$pm2_bin" start "$next_bin" \
      --name "$pm2_name" \
      --cwd "$app_dir" \
      -- start -H 127.0.0.1 -p "$port"
}

rebuild_site_pm2_clean() {
  local app_dir="$1" pm2_name="$2" port="$3"

  # Validate the replacement command before removing the currently running process.
  validate_site_pm2_runtime "$app_dir" "$pm2_name" "$port" || return 1

  if pm2 describe "$pm2_name" >/dev/null 2>&1; then
    echo "Removing only the target PM2 process before clean recreation: $pm2_name"
    pm2 delete "$pm2_name" || return 1
  fi

  echo "Creating a clean PM2 process: $pm2_name -> 127.0.0.1:$port"
  if ! start_site_pm2_clean "$app_dir" "$pm2_name" "$port"; then
    echo "Failed to create PM2 process $pm2_name. No database rollback was attempted." >&2
    echo "Verify the current site .env and build output, then rerun the protected site update or configuration command." >&2
    echo "Do not recover with pm2 restart --update-env, because that can restore stale business variables." >&2
    return 1
  fi
}
