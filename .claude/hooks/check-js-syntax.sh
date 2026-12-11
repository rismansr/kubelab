#!/usr/bin/env bash
# PostToolUse hook for Edit/Write: a syntax error in dist/*.js ships as written (no build step) and blanks the app, so catch it immediately.
f=$(jq -r '.tool_input.file_path // empty')
case "$f" in
  */dist/*.js) ;;
  *) exit 0 ;;
esac
[ -f "$f" ] || exit 0
err=$(node --check "$f" 2>&1) || { printf 'Syntax error in %s:\n%s\n' "$f" "$err" >&2; exit 2; }
exit 0
