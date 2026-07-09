#!/usr/bin/env bash
set -euo pipefail

SOURCE="${BASH_SOURCE[0]}"
while [[ -L "$SOURCE" ]]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done

SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
CLIENT_SITES_DIR="$SCRIPT_DIR"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." >/dev/null 2>&1 && pwd)"
SITECTL="$CLIENT_SITES_DIR/sitectl.sh"

if [[ ! -x "$SITECTL" && ! -f "$SITECTL" ]]; then
  echo "Error: sitectl.sh not found." >&2
  echo "Expected path: $SITECTL" >&2
  echo "Resolved script dir: $SCRIPT_DIR" >&2
  echo "Resolved repo root: $REPO_ROOT" >&2
  exit 1
fi

cd "$REPO_ROOT"

echo "------------------------------------------------------------"
echo "B2C Store Client Sites Update"
echo "------------------------------------------------------------"
echo "Project directory: $REPO_ROOT"
echo

CLIENT_SITES=()
while IFS= read -r site; do
  [[ -n "$site" ]] && CLIENT_SITES+=("$site")
done < <("$SITECTL" list | awk 'NF {print $1}')

if [[ ${#CLIENT_SITES[@]} -eq 0 ]]; then
  echo "No client sites found."
  exit 0
fi

update_and_audit_site() {
  local site="$1"

  echo "Updating client site: $site"
  if ! "$SITECTL" update "$site" --yes; then
    echo "Error: update failed for client site: $site. Audit was not run." >&2
    return 1
  fi

  echo
  echo "Auditing client site: $site"
  if ! "$SITECTL" audit "$site"; then
    echo "Error: audit failed for client site: $site." >&2
    return 1
  fi

  echo "Client site $site updated and audited successfully."
}

confirm_single_site() {
  local site="$1" answer

  echo "Detected 1 client site:"
  echo "- $site"
  echo

  while true; do
    read -r -p "Update $site now? [y/N]: " answer
    case "${answer:-}" in
      y|Y|yes|YES)
        update_and_audit_site "$site"
        return
        ;;
      ""|n|N|no|NO)
        echo "Skipped client site update."
        return
        ;;
      *)
        echo "Invalid input. Please answer y or n."
        ;;
    esac
  done
}

confirm_update_all() {
  local answer site index total

  echo "You are about to update ALL client sites:"
  for site in "${CLIENT_SITES[@]}"; do
    echo "- $site"
  done
  echo
  read -r -p "Type yes to continue: " answer
  if [[ "$answer" != "yes" ]]; then
    echo "Cancelled. No client sites were updated."
    return
  fi

  echo
  echo "Updating all client sites..."
  echo

  total="${#CLIENT_SITES[@]}"
  index=1
  for site in "${CLIENT_SITES[@]}"; do
    echo "[$index/$total] $site"
    update_and_audit_site "$site"
    echo "Done: $site"
    echo
    index=$((index + 1))
  done

  echo "All client sites updated and audited successfully."
}

show_menu() {
  local answer site_index selected_site

  while true; do
    echo "Detected client sites:"
    echo
    site_index=1
    for selected_site in "${CLIENT_SITES[@]}"; do
      echo "$site_index) $selected_site"
      site_index=$((site_index + 1))
    done
    echo "a) Update all"
    echo "q) Quit"
    echo

    read -r -p "Select a site to update: " answer
    case "${answer:-}" in
      "")
        echo "No client site selected. Exiting."
        return
        ;;
      q|Q)
        echo "No client site selected. Exiting."
        return
        ;;
      a|A)
        confirm_update_all
        return
        ;;
      ''|*[!0-9]*)
        echo "Invalid selection. Please choose a number, a, or q."
        echo
        ;;
      *)
        if (( answer >= 1 && answer <= ${#CLIENT_SITES[@]} )); then
          selected_site="${CLIENT_SITES[$((answer - 1))]}"
          update_and_audit_site "$selected_site"
          return
        fi
        echo "Invalid selection. Please choose a number, a, or q."
        echo
        ;;
    esac
  done
}

if [[ ${#CLIENT_SITES[@]} -eq 1 ]]; then
  confirm_single_site "${CLIENT_SITES[0]}"
else
  show_menu
fi
