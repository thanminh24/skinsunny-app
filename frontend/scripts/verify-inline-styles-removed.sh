#!/bin/bash
# verify-inline-styles-removed.sh
# Scans all page files for remaining inline maxWidth styles.
# Exit 0 = clean, Exit 1 = violations found.
# Workspace: /home/than-minh/project/SkinSunny

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PAGES_DIR="$SCRIPT_DIR/../src/app/pages"

if [ ! -d "$PAGES_DIR" ]; then
  echo "ERROR: Pages directory not found at $PAGES_DIR"
  echo "This script MUST be run from within the SkinSunny repo."
  exit 1
fi

echo "=== Scanning for inline style={{ maxWidth: ... }} patterns ==="
echo "Directory: $PAGES_DIR"
echo ""

VIOLATIONS=$(grep -rn 'style={{.*maxWidth:' "$PAGES_DIR" --include="*.tsx" --include="*.jsx" 2>/dev/null || true)

if [ -z "$VIOLATIONS" ]; then
  echo "CLEAN - No inline maxWidth styles found in any page file."
  exit 0
else
  echo "VIOLATIONS FOUND - The following files still use inline maxWidth styles:"
  echo "$VIOLATIONS"
  echo ""
  echo "Fix: Replace 'style={{ maxWidth: \"Xpx\", margin: \"0 auto\" }}' with 'max-w-[Xpx] mx-auto' in className."
  exit 1
fi
