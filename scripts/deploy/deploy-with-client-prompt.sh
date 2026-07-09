#!/usr/bin/env bash
set -euo pipefail

CLIENT_SITE="coldshrink"
FALLBACK_PROJECT_DIR="/opt/b2c-store"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

if [[ ! -f "$REPO_ROOT/scripts/client-sites/sitectl.sh" ]]; then
  REPO_ROOT="$FALLBACK_PROJECT_DIR"
fi

if [[ ! -d "$REPO_ROOT" ]]; then
  echo "Error: project directory not found: $REPO_ROOT" >&2
  exit 1
fi

cd "$REPO_ROOT"

echo "------------------------------------------------------------"
echo "B2C Store Interactive Deploy"
echo "------------------------------------------------------------"
echo "Project directory: $REPO_ROOT"
echo

echo "Pulling latest code..."
git pull origin main

CURRENT_COMMIT="$(git rev-parse --short HEAD)"
echo "Current commit: $CURRENT_COMMIT"
echo

if ! command -v deploy-b2c-store >/dev/null 2>&1; then
  echo "Error: deploy-b2c-store command not found." >&2
  exit 1
fi

echo "Deploying test site..."
deploy-b2c-store
echo "Deploy completed."
echo

ask_update_client_site() {
  local answer

  while true; do
    read -r -p "Update client site ${CLIENT_SITE} now? [y/N]: " answer
    case "${answer:-}" in
      y|Y|yes|YES)
        return 0
        ;;
      ""|n|N|no|NO)
        return 1
        ;;
      *)
        echo "Please answer y or n."
        ;;
    esac
  done
}

if ! ask_update_client_site; then
  echo "Skipped client site update."
  exit 0
fi

echo
echo "Updating client site ${CLIENT_SITE}..."
if ! scripts/client-sites/sitectl.sh update "$CLIENT_SITE"; then
  echo "Error: client site update failed. Audit was not run." >&2
  exit 1
fi

echo
echo "Auditing client site ${CLIENT_SITE}..."
if ! scripts/client-sites/sitectl.sh audit "$CLIENT_SITE"; then
  echo "Error: client site audit failed." >&2
  exit 1
fi

echo
echo "Client site ${CLIENT_SITE} updated and audited successfully."
