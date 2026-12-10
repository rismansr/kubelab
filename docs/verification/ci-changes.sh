#!/usr/bin/env bash
# Decides which verify jobs a change needs. Used by the `changes` job in .github/workflows/verify.yml.
# usage: ci-changes.sh <base-commit>     (run from the repo root of the checked-out head, full history)
# prints: app=true|false   anything outside the docs-only paths changed (static + api-harness run)
#         exam=true|false  the GENERATED exam scripts or the kind harness changed (kind job runs on PRs)
#         lab=true|false   the practice-lab scripts in docs/lab/ changed (lab-lint runs)
# exam compares the output of extract.js at both commits, so an exam change that comes from
# data.js, extra.js or topics-more.js counts, and a UI or lesson-text edit does not.
set -euo pipefail
base="$1"
files=$(git diff --name-only "$base" HEAD)
printf 'changed files:\n%s\n' "${files:-  (none)}" >&2

# docs-only: docs/** except docs/verification/**, any *.md, .claude/**
app=$(printf '%s\n' "$files" | awk 'NF && !(/^docs\// && !/^docs\/verification\//) && !/\.md$/ && !/^\.claude\// {f=1} END {print f ? "true" : "false"}')

exam=false
if printf '%s\n' "$files" | grep -qE '^(docs/verification/(extract\.js|solve-and-check\.sh)|\.github/workflows/verify\.yml)$'; then
  exam=true; echo "exam: harness or workflow changed" >&2
elif printf '%s\n' "$files" | grep -qE '^dist/.*\.js$'; then
  tmp=$(mktemp -d); trap 'git worktree remove --force "$tmp/base" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
  git worktree add --detach "$tmp/base" "$base" >/dev/null 2>&1
  if ! OUT="$tmp/out-base" node "$tmp/base/docs/verification/extract.js" >/dev/null 2>&1; then
    exam=true; echo "exam: extract.js failed at base" >&2
  elif ! OUT="$tmp/out-head" node docs/verification/extract.js >/dev/null; then
    exam=true; echo "exam: extract.js failed at head" >&2
  else
    for f in setup-all.sh check-all.sh cleanup.sh; do
      cmp -s "$tmp/out-base/$f" "$tmp/out-head/$f" || { exam=true; echo "exam: generated $f differs" >&2; }
    done
  fi
fi
lab=$(printf '%s\n' "$files" | grep -qE '^docs/lab/' && echo true || echo false)
echo "app=$app"
echo "exam=$exam"
echo "lab=$lab"
