#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WIZARD="$SCRIPT_DIR/client-site-wizard.sh"

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  cat <<'EOF'
Install and register one independent B2C client site.

This is the stable lifecycle entry point. It delegates all validated arguments and
interactive prompts to client-site-wizard.sh. A successful install is registered in
$HOME/b2c-client-envs/sites without storing secrets.

EOF
  exec "$WIZARD" --help
fi

[[ -x "$WIZARD" ]] || { echo "ERROR: installer wizard is missing or not executable: $WIZARD" >&2; exit 1; }
exec "$WIZARD" "$@"
