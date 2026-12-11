---
name: check-deploy
description: Check whether a KubeLab branch preview or the production site is serving the current code (Workers Builds status, live file hashes vs git). Use after pushing, merging, or when asked "is it live?".
---

# Check a KubeLab deploy

Deploys come from Cloudflare Workers Builds, not from this repo's CI: a push to `main` is production, every other branch gets a preview. Never run `wrangler deploy` and never ask for Cloudflare credentials. Read-only checks only.

## Production (after a merge to `main`)

Compare the live files with `main`. Equal hashes are the proof; a green build check alone is not.

```bash
git fetch -q origin main
for f in app.js ux.js style.css index.html data.js; do
  url=$f; [ "$f" = index.html ] && url=""   # /index.html redirects (307) to /
  live=$(curl -s "https://kubelab.rismansr.workers.dev/$url" | md5sum | cut -d' ' -f1)
  main=$(git show origin/main:dist/$f | md5sum | cut -d' ' -f1)
  [ "$live" = "$main" ] && echo "same   $f" || echo "DIFFER $f"
done
```

`DIFFER` right after a merge usually means the build is still running (about a minute); look at the build before concluding anything. If a merge touched only docs, `.claude/`, or `*.md`, production is expected **not** to rebuild (watch paths are `dist/*` and `wrangler.jsonc`), and all files stay the same.

## Branch preview

The URL is the branch name with `/` turned into `-`: `https://claude-project-thread-op25ba-kubelab.rismansr.workers.dev` for `claude/project-thread-op25ba`.

```bash
sha=$(git rev-parse HEAD)
gh api "repos/rismansr/kubelab/commits/$sha/check-runs" --jq '.check_runs[] | [.name,.status,.conclusion,.details_url] | @tsv'
```

Look for the `Workers Builds: kubelab` row; its `details_url` contains the build id. Then compare the preview's `app.js` hash with `git show HEAD:dist/app.js | md5sum` as above, with the preview host.
A branch whose diff has no `dist/` change still builds a preview.

## Build logs (when a build failed or hangs)

With the Cloudflare connector (`mcp__cloudflare__search`, then `mcp__cloudflare__execute`): `GET /accounts/{id}/builds/builds/{build_uuid}/logs`.
`GET /accounts/{id}/builds/workers/{tag}/builds` and the trigger list show production only, so an empty list does not mean a preview never built.
Common cause of a failed preview: the `previews` block missing from `wrangler.jsonc`.

## Report

Say which commit you checked, which files matched, and whether you looked at production or a preview. If the build is still running, say so instead of guessing.
