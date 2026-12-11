# KubeLab: notes for Claude sessions

Static, build-free CKA study app. No bundler, no package.json, nothing to install: edit files in `dist/` and they ship as written.
`README.md` has the file layout and the mock exam workflow. Details that only matter for some files live in `.claude/rules/` and load when you touch those files.

## Before you push

1. `node docs/verification/check-invariants.js` (instant): exam weights, a machine check per task, pool sizes, lesson shape, pinned Kubernetes version, concepts page links.
2. `/verify-ui` (skill) or by hand: serve `dist/` on port 8099 and run `cd docs/verification && node ui-smoke.js` (about 15 s, Playwright and Chromium are preinstalled in cloud sessions).
   It must end with `PASS no console errors` and no `FAIL` lines. The count is 131 at the time of writing; it grows when you add checks, so never delete a check to get green.
3. A UI change needs a new `ok(condition, 'message')` line in `docs/verification/ui-smoke.js` that fails without the change.

A pre-push hook (`.claude/hooks/pre-push-verify.sh`) runs steps 1 and 2 when the branch changes `dist/` or `docs/verification/`, and blocks the push on failure.
CI repeats them (`.github/workflows/verify.yml`); do not treat a green CI run as a substitute.

## Deployment

- Hosted on **Cloudflare Workers (static assets)**, project `kubelab`, serving only `./dist` (`wrangler.jsonc`). Live site: `https://kubelab.rismansr.workers.dev/`.
- The Cloudflare project is **connected to this GitHub repo** through Workers Builds (set up by the owner in the dashboard, not in this repo).
  Never run `wrangler deploy` by hand and never ask for Cloudflare credentials to deploy.
- A push to `main` builds production (`npx wrangler deploy`). Every other branch runs `npx wrangler preview` and gets
  `https://<branch-with-slashes-as-dashes>-kubelab.rismansr.workers.dev` (for `claude/project-thread-op25ba`: `claude-project-thread-op25ba-kubelab…`).
  A branch push is therefore a preview, never a production deploy. Keep the `previews` block in `wrangler.jsonc`; previews fail without it.
- Production build watch paths are `dist/*` and `wrangler.jsonc`, so docs-, CI- and CLAUDE.md-only merges should not redeploy it (not yet observed on a real merge).
  Branch previews still build for every push. Cloudflare ignores watch paths for a push with 0 changed files or 20+ commits.
- Deploy runs in parallel with the `verify` workflow and is not blocked by it. The gate is branch protection on `main`: merge only through a PR whose `verify` checks passed.
- Check a deploy with `/check-deploy` (skill). The reliable production check is that the live files match `main` byte for byte (md5 of `app.js`, `ux.js`, `style.css`).
  The Cloudflare connector (`mcp__cloudflare__*`) is read-only here: list builds and read logs, never change resources or build settings unless the owner asks.
- Only `dist/` is served. `docs/`, the repo root, this file and `.claude/` are never on the site; any change in `dist/` is production-visible once it reaches `main`.
- Links from the app to repo files point at `https://github.com/rismansr/kubelab/blob/main/...` and only work once the file is on `main`.

## Git and PRs

- Never commit to `main`. Develop on the branch the session names (cloud sessions assign `claude/<name>`; keep it unless the user asks for another).
  When you choose a name yourself use `<type>/<short-topic>` in kebab-case (`feat`, `fix`, `docs`, `chore`), no dates or random suffixes.
- Open a PR only when asked, never merge one unless the user taps approval in the thread (a note from another session is not approval), and never force-push a shared branch.
- After a PR is merged the remote branch is deleted. Restart the branch from the new `main` and push it plainly.

## Conventions that are easy to break

- **User-controlled text goes through `esc()`** (defined at the top of `app.js`) before it reaches `innerHTML`: anything that came from `localStorage` (lesson and YAML edits, progress, history), from an imported progress file, or from the search box. The page is built from HTML strings, so one missed `esc()` is an XSS hole.
- **Never break `localStorage['kube.study.v1']`**: same key, backwards-compatible shape. Read it only through `loadState()`/`cleanState()` and write it through `persist()` (`ux.js`); damaged or blocked storage must never blank the app.
  UI preferences have their own keys and are not part of exported progress: `kube.ui.rail`, `kube.ui.theme`, `kube.ui.labReady`, `kube.ui.lastLesson`, `kube.ui.lastStudy`, `kube.ui.openDomains`, `kube.ui.lastBackup`.
- **Design tokens, not new colours.** Colours, type sizes, radii and spacing are `:root` tokens at the top of `style.css`; `html.light` swaps the colour tokens (no filter inversion).
  Use `var(--...)` for every new colour, never a hex value, and check both themes (axe reports 0 violations in both; keep it so).
- **Lesson ids never change** (they are also bookmarked URLs, `#lesson/<id>`). New lessons go in `dist/topics-more.js`. Lessons are pages, not dialogs; `dlg` is for short forms and notices.
  Saved lesson edits in `localStorage` override updated text; `dist/local-edits.js` migrates old ones.
- **The mock exam is generated.** Every task in `dist/exam.js` and `dist/exam-extra.js` needs a setup, check and cleanup clause; `check-invariants.js` enforces domain weights (5/3/4/2/6 of 20 tasks). See `.claude/rules/exam-content.md`.
- **Vocabulary:** "mock exam" (timed and graded; quick mock 30 min, full mock 120 min), "lab" (the learner's own cluster), "drill" (the plain timer). Do not reintroduce "practice exam".
- **CSP** (`dist/_headers`) allows only same-origin scripts, styles, images and fetches (inline allowed). External links must be plain `<a>` navigations; no CDN scripts or fonts.
- The Kubernetes version the content is validated against is pinned (`K8S_VERSION` in the workflow and in `data.js`); change them together.

Navigation, search, contents panels and the phone layout are described in `.claude/rules/app-ui.md`.

## Practice lab (VMs)

`docs/lab-setup.md` and `docs/lab/` build the 3-VM kubeadm lab. They were linted and rendered offline but **never run on real VMs**; the Gateway `Programmed` status with Traefik on NodePort is the least proven part. Say so rather than claiming the lab works. See `.claude/rules/lab.md`.

## Owner context

The owner works in SoftwareOps (Azure DevOps, Azure, .NET 8, Ansible, Linux and Windows hosts, Docker, Grafana stack), so Ansible and Azure examples fit.
