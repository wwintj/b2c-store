#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "NOTICE: deploy-client-site.sh is retained for compatibility; use update-site.sh for new automation." >&2
exec "$SCRIPT_DIR/update-site.sh" "$@"
