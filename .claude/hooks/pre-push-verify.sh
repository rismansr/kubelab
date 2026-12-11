#!/usr/bin/env bash
# PreToolUse hook for `git push`: run the invariants and the UI smoke test when the branch changed dist/ or docs/verification/.
# Exit 2 (stderr goes back to Claude) blocks the push. Anything else lets it through.
set -u
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 0

base=$(git merge-base origin/main HEAD 2>/dev/null) || exit 0
changed=$(git diff --name-only "$base" HEAD; git diff --name-only HEAD)
printf '%s\n' "$changed" | grep -qE '^(dist/|docs/verification/)' || exit 0   # docs-only, nothing to verify

fail() { printf 'Push blocked by .claude/hooks/pre-push-verify.sh: %s\nFix it, then push again. Output:\n%s\n' "$1" "$2" >&2; exit 2; }

out=$(node docs/verification/check-invariants.js 2>&1) || fail "check-invariants.js failed" "$(printf '%s\n' "$out" | grep -v '^PASS' | tail -20)"

if ! node -e "require('playwright')" 2>/dev/null; then
  echo "Playwright is not installed here, so ui-smoke.js was skipped. Invariants passed." >&2; exit 0
fi

port=8099
while (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; do port=$((port + 1)); done   # take the next free port
python3 -m http.server "$port" --bind 127.0.0.1 --directory dist >/dev/null 2>&1 &
srv=$!
trap 'kill "$srv" 2>/dev/null' EXIT
for _ in $(seq 1 20); do (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && break; sleep 0.25; done

out=$(cd docs/verification && BASE="http://127.0.0.1:$port" timeout 150 node ui-smoke.js 2>&1); rc=$?
if [ "$rc" -ne 0 ] || printf '%s\n' "$out" | grep -q '^FAIL'; then
  fail "ui-smoke.js failed (exit $rc)" "$(printf '%s\n' "$out" | grep -v '^PASS' | tail -20)"
fi
exit 0
