#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE_DIR="$REPO_ROOT/scripts/client-sites"
TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT

fail() {
  echo "TEST FAILED: $*" >&2
  exit 1
}

assert_contains() {
  local file="$1" expected="$2"
  grep -Fq -- "$expected" "$file" || fail "$file does not contain: $expected"
}

assert_not_contains() {
  local file="$1" unexpected="$2"
  ! grep -Fq -- "$unexpected" "$file" || fail "$file unexpectedly contains: $unexpected"
}

assert_mode_600() {
  local file="$1" mode
  mode="$(stat -c '%a' "$file" 2>/dev/null || stat -f '%Lp' "$file")"
  [[ "$mode" == "600" ]] || fail "$file mode is $mode, expected 600"
}

assert_next_env_secret() {
  local env_dir="$1" expected_secret="$2" next_env_module expected_file
  next_env_module="$(find "$REPO_ROOT/node_modules/.pnpm" -path '*/node_modules/@next/env/dist/index.js' -print -quit)"
  [[ -n "$next_env_module" ]] || fail "@next/env is unavailable"
  expected_file="$TEST_ROOT/expected-secret"
  printf '%s' "$expected_secret" > "$expected_file"
  chmod 600 "$expected_file"
  env -i HOME="$HOME" PATH="$PATH" node - "$next_env_module" "$env_dir" "$expected_file" <<'NODE'
const assert = require("node:assert/strict");
const fs = require("node:fs");
const [modulePath, envDir, expectedFile] = process.argv.slice(2);
const { loadEnvConfig } = require(modulePath);
const result = loadEnvConfig(envDir, false, console, true);
assert.equal(result.combinedEnv.GOOGLE_CLIENT_SECRET, fs.readFileSync(expectedFile, "utf8"));
NODE
  rm -f "$expected_file"
}

MOCK_BIN="$TEST_ROOT/bin"
MOCK_PM2_HOME="$TEST_ROOT/pm2"
mkdir -p "$MOCK_BIN" "$MOCK_PM2_HOME"

cat > "$MOCK_BIN/pm2" <<'EOF'
#!/usr/bin/env bash
set -u
log="$PM2_HOME/commands.log"
state="$PM2_HOME/state"
printf 'pm2 %s | HOME=%s | PATH=%s | USER=%s | LOGNAME=%s | SHELL=%s | PM2_HOME=%s | NODE_ENV=%s | GOOGLE_CLIENT_ID=%s | GOOGLE_CLIENT_SECRET=%s\n' \
  "$*" "${HOME-unset}" "${PATH-unset}" "${USER-unset}" "${LOGNAME-unset}" "${SHELL-unset}" "${PM2_HOME-unset}" "${NODE_ENV-unset}" \
  "${GOOGLE_CLIENT_ID-unset}" "${GOOGLE_CLIENT_SECRET-unset}" >> "$log"
case "${1:-}" in
  describe) [[ -f "$state" ]] ;;
  delete) rm -f "$state" ;;
  start)
    if [[ -f "$PM2_HOME/fail-next-start" ]]; then
      rm -f "$PM2_HOME/fail-next-start"
      exit 1
    fi
    touch "$state"
    ;;
  save|logs) exit 0 ;;
  *) exit 0 ;;
esac
EOF
chmod +x "$MOCK_BIN/pm2"

cat > "$MOCK_BIN/curl" <<'EOF'
#!/usr/bin/env bash
if [[ "$*" == *"127.0.0.1"* && -f "$PM2_HOME/fail-local-health" ]]; then
  rm -f "$PM2_HOME/fail-local-health"
  exit 1
fi
exit 0
EOF
chmod +x "$MOCK_BIN/curl"

APP_DIR="$TEST_ROOT/app"
mkdir -p "$APP_DIR/node_modules/next/dist/bin"
touch "$APP_DIR/node_modules/next/dist/bin/next"

export PATH="$MOCK_BIN:$PATH"
export PM2_HOME="$MOCK_PM2_HOME"
export GOOGLE_CLIENT_ID="stale-client.apps.googleusercontent.com"
export GOOGLE_CLIENT_SECRET="stale-secret-must-not-survive"

# shellcheck source=client-sites/pm2-site-runtime.sh
source "$SOURCE_DIR/pm2-site-runtime.sh"
touch "$MOCK_PM2_HOME/state"
rebuild_site_pm2_clean "$APP_DIR" "b2c-target" "3410"
assert_contains "$MOCK_PM2_HOME/commands.log" "pm2 delete b2c-target"
assert_contains "$MOCK_PM2_HOME/commands.log" "pm2 start $APP_DIR/node_modules/next/dist/bin/next --name b2c-target --cwd $APP_DIR -- start -H 127.0.0.1 -p 3410"
assert_contains "$MOCK_PM2_HOME/commands.log" "GOOGLE_CLIENT_ID=unset"
assert_contains "$MOCK_PM2_HOME/commands.log" "GOOGLE_CLIENT_SECRET=unset"
assert_contains "$MOCK_PM2_HOME/commands.log" "HOME=$HOME"
assert_contains "$MOCK_PM2_HOME/commands.log" "PATH=$PATH"
assert_contains "$MOCK_PM2_HOME/commands.log" "USER=${USER:-$(id -un)}"
assert_contains "$MOCK_PM2_HOME/commands.log" "LOGNAME=${LOGNAME:-${USER:-$(id -un)}}"
assert_contains "$MOCK_PM2_HOME/commands.log" "SHELL=${SHELL:-/bin/sh}"
assert_contains "$MOCK_PM2_HOME/commands.log" "PM2_HOME=$MOCK_PM2_HOME"
assert_contains "$MOCK_PM2_HOME/commands.log" "NODE_ENV=production"
assert_not_contains "$MOCK_PM2_HOME/commands.log" "pm2 delete b2c-other"

before_missing_check="$(wc -l < "$MOCK_PM2_HOME/commands.log")"
if rebuild_site_pm2_clean "$TEST_ROOT/missing-app" "b2c-target" "3410" >/dev/null 2>&1; then
  fail "missing Next.js executable must fail"
fi
after_missing_check="$(wc -l < "$MOCK_PM2_HOME/commands.log")"
[[ "$before_missing_check" == "$after_missing_check" ]] || fail "PM2 was touched before Next.js executable validation"

update_source="$SOURCE_DIR/update-site.sh"
configure_source="$SOURCE_DIR/configure-google.sh"
sitectl_source="$SOURCE_DIR/sitectl.sh"
assert_not_contains "$update_source" "pm2 restart \"\$SITE_PM2_NAME\" --update-env"
assert_contains "$update_source" "rebuild_site_pm2_clean \"\$SITE_APP_DIR\" \"\$SITE_PM2_NAME\" \"\$SITE_PORT\""
build_line="$(grep -n 'run_step_display "build"' "$update_source" | cut -d: -f1)"
pm2_line="$(grep -n 'run_step_display "pm2 clean rebuild"' "$update_source" | cut -d: -f1)"
[[ -n "$build_line" && -n "$pm2_line" && "$build_line" -lt "$pm2_line" ]] \
  || fail "PM2 clean rebuild must occur only after a successful build"
assert_contains "$update_source" 'run_step "pm2 save" pm2 save'
assert_contains "$update_source" 'run_step_display "health check"'
assert_contains "$configure_source" 'IFS= read -r -s -p "Google Client Secret: " CLIENT_SECRET'
assert_not_contains "$configure_source" "--client-secret"
assert_contains "$configure_source" 'mktemp "$SITE_APP_DIR/.env.google.XXXXXX"'
assert_contains "$configure_source" 'mv -f "$temp_file" "$ENV_FILE"'
assert_contains "$configure_source" 'BACKUP_DIR="$(mktemp -d "$SITE_DATA_DIR/backups/${TIMESTAMP}-google-oauth.XXXXXX")"'
assert_contains "$sitectl_source" "configure-google)"
assert_contains "$sitectl_source" 'configure-google does not accept credentials or additional arguments.'

SCRIPT_COPY="$TEST_ROOT/client-sites"
mkdir -p "$SCRIPT_COPY"
cp "$SOURCE_DIR/configure-google.sh" "$SOURCE_DIR/pm2-site-runtime.sh" "$SOURCE_DIR/site-registry.sh" "$SCRIPT_COPY/"
cat > "$SCRIPT_COPY/audit-site.sh" <<'EOF'
#!/usr/bin/env bash
printf 'audit invoked: %s\n' "$*"
if [[ -n "${B2C_TEST_AUDIT_FAIL_FILE:-}" && -f "$B2C_TEST_AUDIT_FAIL_FILE" ]]; then
  rm -f "$B2C_TEST_AUDIT_FAIL_FILE"
  exit 1
fi
printf 'audit ok: %s\n' "$*"
EOF
chmod +x "$SCRIPT_COPY"/*.sh

REGISTRY_ROOT="$TEST_ROOT/registry"
DATA_DIR="$TEST_ROOT/data"
mkdir -p "$REGISTRY_ROOT" "$DATA_DIR"
cat > "$REGISTRY_ROOT/testsite.site.env" <<EOF
SITE=testsite
ROLE=test
DOMAIN=example.test
APP_DIR=$APP_DIR
DATA_DIR=$DATA_DIR
PM2_NAME=b2c-target
PORT=3410
REF=main
EOF
cat > "$APP_DIR/.env" <<'EOF'
KEEP_THIS=value
ENABLE_GOOGLE_LOGIN=false
ENABLE_GOOGLE_LOGIN=duplicate
GOOGLE_CLIENT_ID=old-client.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=old-secret-value-123456
GOOGLE_CLIENT_SECRET=duplicate-secret-value
EOF
chmod 640 "$APP_DIR/.env"

VALID_CLIENT_ID="1234567890-example.apps.googleusercontent.com"
VALID_SECRET='safe #= "double" '\''single'\'' \slash $dollar'
CONFIG_OUTPUT="$TEST_ROOT/configure-output.log"
if ! printf 'y\ny\n%s\n%s\n' "$VALID_CLIENT_ID" "$VALID_SECRET" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  B2C_GOOGLE_HEALTH_ATTEMPTS=1 \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$CONFIG_OUTPUT" 2>&1; then
  cat "$CONFIG_OUTPUT" >&2
  fail "valid Google configuration failed"
fi

assert_contains "$APP_DIR/.env" "KEEP_THIS=value"
assert_contains "$APP_DIR/.env" "ENABLE_GOOGLE_LOGIN=true"
assert_contains "$APP_DIR/.env" "GOOGLE_CLIENT_ID=$VALID_CLIENT_ID"
assert_contains "$APP_DIR/.env" 'GOOGLE_CLIENT_SECRET=`safe #= "double" '\''single'\'' \slash \$dollar`'
assert_next_env_secret "$APP_DIR" "$VALID_SECRET"
[[ "$(grep -c '^ENABLE_GOOGLE_LOGIN=' "$APP_DIR/.env")" == "1" ]] || fail "ENABLE_GOOGLE_LOGIN was duplicated"
[[ "$(grep -c '^GOOGLE_CLIENT_ID=' "$APP_DIR/.env")" == "1" ]] || fail "GOOGLE_CLIENT_ID was duplicated"
[[ "$(grep -c '^GOOGLE_CLIENT_SECRET=' "$APP_DIR/.env")" == "1" ]] || fail "GOOGLE_CLIENT_SECRET was duplicated"
assert_mode_600 "$APP_DIR/.env"
backup_env="$(find "$DATA_DIR/backups" -type f -name site.env | head -n 1)"
[[ -n "$backup_env" ]] || fail "environment backup was not created"
assert_mode_600 "$backup_env"
assert_contains "$CONFIG_OUTPUT" "Authorized JavaScript origin: https://example.test"
assert_contains "$CONFIG_OUTPUT" "Authorized redirect URI: https://example.test/api/auth/callback/google"
assert_contains "$CONFIG_OUTPUT" "GOOGLE_CLIENT_SECRET=<configured>"
assert_not_contains "$CONFIG_OUTPUT" "$VALID_SECRET"
config_log="$(find "$DATA_DIR/logs" -type f -name 'google-oauth-config-*.log' | head -n 1)"
assert_not_contains "$config_log" "$VALID_SECRET"

BACKTICK_SECRET='safe '\''single'\'' `tick` #= \slash $dollar'
printf 'y\ny\n%s\n%s\n' "$VALID_CLIENT_ID" "$BACKTICK_SECRET" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  B2C_GOOGLE_HEALTH_ATTEMPTS=1 \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/backtick-output.log" 2>&1
assert_contains "$APP_DIR/.env" 'GOOGLE_CLIENT_SECRET="safe '\''single'\'' `tick` #= \slash \$dollar"'
assert_next_env_secret "$APP_DIR" "$BACKTICK_SECRET"
assert_not_contains "$TEST_ROOT/backtick-output.log" "$BACKTICK_SECRET"

cat > "$APP_DIR/.env" <<EOF
KEEP_THIS=value
ENABLE_GOOGLE_LOGIN=true
GOOGLE_CLIENT_ID="$VALID_CLIENT_ID"
GOOGLE_CLIENT_SECRET='$VALID_SECRET'
EOF
chmod 600 "$APP_DIR/.env"
printf 'y\nn\n' |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  B2C_GOOGLE_HEALTH_ATTEMPTS=1 \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/disable-output.log" 2>&1
assert_contains "$APP_DIR/.env" "ENABLE_GOOGLE_LOGIN=false"
assert_contains "$APP_DIR/.env" "GOOGLE_CLIENT_ID=\"$VALID_CLIENT_ID\""
assert_contains "$APP_DIR/.env" "GOOGLE_CLIENT_SECRET='$VALID_SECRET'"
assert_contains "$TEST_ROOT/disable-output.log" "Existing credentials were retained"

cp "$APP_DIR/.env" "$TEST_ROOT/pre-rollback.env"
touch "$TEST_ROOT/fail-audit"
if printf 'y\ny\n%s\n%s\n' "9876543210-new.apps.googleusercontent.com" "another-safe-secret-123456" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  B2C_GOOGLE_HEALTH_ATTEMPTS=1 \
  B2C_TEST_AUDIT_FAIL_FILE="$TEST_ROOT/fail-audit" \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/rollback-output.log" 2>&1; then
  fail "failed audit must fail configuration"
fi
cmp -s "$APP_DIR/.env" "$TEST_ROOT/pre-rollback.env" && fail "Audit failure should leave the locally healthy Google configuration active"
assert_contains "$APP_DIR/.env" "GOOGLE_CLIENT_ID=9876543210-new.apps.googleusercontent.com"
assert_contains "$TEST_ROOT/rollback-output.log" "The .env was not rolled back"
assert_contains "$TEST_ROOT/rollback-output.log" "audit invoked"

cp "$APP_DIR/.env" "$TEST_ROOT/pre-pm2-rollback.env"
touch "$MOCK_PM2_HOME/fail-next-start"
if printf 'y\ny\n%s\n%s\n' "2468013579-new.apps.googleusercontent.com" "pm2-failure-secret-123456" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  B2C_GOOGLE_HEALTH_ATTEMPTS=1 \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/pm2-rollback-output.log" 2>&1; then
  fail "failed PM2 start must fail configuration"
fi
cmp -s "$APP_DIR/.env" "$TEST_ROOT/pre-pm2-rollback.env" || fail "failed PM2 start did not restore the previous env"
assert_contains "$TEST_ROOT/pm2-rollback-output.log" "Rollback completed"

cp "$APP_DIR/.env" "$TEST_ROOT/pre-health-rollback.env"
touch "$MOCK_PM2_HOME/fail-local-health"
if printf 'y\ny\n%s\n%s\n' "1357924680-health.apps.googleusercontent.com" "health-failure-secret-123456" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  B2C_GOOGLE_HEALTH_ATTEMPTS=1 \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/health-rollback-output.log" 2>&1; then
  fail "failed local health check must fail configuration"
fi
cmp -s "$APP_DIR/.env" "$TEST_ROOT/pre-health-rollback.env" || fail "failed local health check did not restore the previous env"
assert_contains "$TEST_ROOT/health-rollback-output.log" "Rollback completed"

if printf 'y\ny\nreplace_google_client_id\n%s\n' "$VALID_SECRET" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/placeholder-output.log" 2>&1; then
  fail "placeholder Client ID must be rejected"
fi
assert_contains "$TEST_ROOT/placeholder-output.log" "still a placeholder"

ALL_QUOTES_SECRET='unsafe '\''single'\'' "double" `tick` value'
if printf 'y\ny\n%s\n%s\n' "$VALID_CLIENT_ID" "$ALL_QUOTES_SECRET" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/all-quotes-output.log" 2>&1; then
  fail "an unrepresentable dotenv secret must be rejected"
fi
assert_contains "$TEST_ROOT/all-quotes-output.log" "cannot be represented safely"
assert_not_contains "$TEST_ROOT/all-quotes-output.log" "$ALL_QUOTES_SECRET"

ESCAPED_NEWLINE_SECRET='unsafe '\''single'\'' `tick` literal\nvalue'
if printf 'y\ny\n%s\n%s\n' "$VALID_CLIENT_ID" "$ESCAPED_NEWLINE_SECRET" |
  B2C_SITE_REGISTRY_ROOT="$REGISTRY_ROOT" \
  "$SCRIPT_COPY/configure-google.sh" --site testsite > "$TEST_ROOT/escaped-newline-output.log" 2>&1; then
  fail "a dotenv secret whose literal escape would change must be rejected"
fi
assert_contains "$TEST_ROOT/escaped-newline-output.log" "cannot be represented safely"
assert_not_contains "$TEST_ROOT/escaped-newline-output.log" "$ESCAPED_NEWLINE_SECRET"

echo "Client site Google operations checks passed."
