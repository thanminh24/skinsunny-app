#!/bin/bash
# verify-backend-delete-integration.sh
# Tests the DELETE /captures backend endpoint contract.
# Requires: backend running at API_BASE_URL (default http://localhost:8000)
# Workspace: /home/than-minh/project/SkinSunny

set -euo pipefail

API_BASE="${API_BASE_URL:-http://localhost:5173}"
DEMO_EMAIL="${DEMO_EMAIL:-demo@skinsunny.app}"
DEMO_PASS="${DEMO_PASS:?Set DEMO_PASS to the value of DEMO_PASSWORD}"
PASSED=0
FAILED=0

green() { echo -e "\033[32m$1\033[0m"; }
red()   { echo -e "\033[31m$1\033[0m"; }

assert_status() {
  local desc="$1" expected="$2" actual="$3"
  if [ "$actual" -eq "$expected" ]; then
    green "  PASS $desc (HTTP $actual)"
    PASSED=$((PASSED + 1))
  else
    red "  FAIL $desc - expected HTTP $expected, got HTTP $actual"
    FAILED=$((FAILED + 1))
  fi
}

echo "=== Backend DELETE /captures Integration Test ==="
echo "API: $API_BASE"
echo ""

# -- Test 1: Unauthenticated request must return 401 --
echo "[Test 1] Unauthenticated DELETE -> 401"
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$API_BASE/api/v1/captures")
assert_status "Unauthenticated request" 401 "$STATUS"

# -- Test 2: Authenticated request contract --
echo "[Test 2] Authenticated DELETE -> 200 with {\"deleted\": N}"
LOGIN_RESP=$(curl -s -X POST "$API_BASE/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\": \"$DEMO_EMAIL\", \"password\": \"$DEMO_PASS\"}")
TOKEN=$(echo "$LOGIN_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('access_token',''))" 2>/dev/null || echo "")

if [ -z "$TOKEN" ]; then
  red "  FAIL Could not obtain auth token - is backend running and demo user valid?"
  FAILED=$((FAILED + 1))
else
  RESP=$(curl -s -w "\n%{http_code}" -X DELETE "$API_BASE/api/v1/captures" \
    -H "Authorization: Bearer $TOKEN")
  STATUS=$(echo "$RESP" | tail -1)
  BODY=$(echo "$RESP" | sed '$d')

  assert_status "Authenticated DELETE" 200 "$STATUS"

  DELETED=$(echo "$BODY" | python3 -c "import sys,json; print(json.load(sys.stdin).get('deleted','MISSING'))" 2>/dev/null || echo "MISSING")
  if [ "$DELETED" != "MISSING" ]; then
    green "  PASS Response contains 'deleted' field: $DELETED"
    PASSED=$((PASSED + 1))
  else
    red "  FAIL Response missing 'deleted' field. Body: $BODY"
    FAILED=$((FAILED + 1))
  fi

  # -- Test 3: Second delete returns 0 (no captures left) --
  echo "[Test 3] Second DELETE should return {\"deleted\": 0}"
  RESP2=$(curl -s -w "\n%{http_code}" -X DELETE "$API_BASE/api/v1/captures" \
    -H "Authorization: Bearer $TOKEN")
  STATUS2=$(echo "$RESP2" | tail -1)
  BODY2=$(echo "$RESP2" | sed '$d')
  DELETED2=$(echo "$BODY2" | python3 -c "import sys,json; print(json.load(sys.stdin).get('deleted','MISSING'))" 2>/dev/null || echo "MISSING")

  assert_status "Second DELETE (no captures)" 200 "$STATUS2"
  if [ "$DELETED2" = "0" ]; then
    green "  PASS Second delete returned deleted=0 as expected"
    PASSED=$((PASSED + 1))
  else
    red "  FAIL Second delete returned deleted=$DELETED2, expected 0"
    FAILED=$((FAILED + 1))
  fi
fi

# -- Summary --
echo ""
echo "=== Results: $PASSED passed, $FAILED failed ==="
if [ "$FAILED" -gt 0 ]; then
  exit 1
else
  green "All backend DELETE integration tests passed!"
  exit 0
fi
