# KubeLab: notes for Claude sessions

Static, build-free CKA study app. No bundler, no package.json, no tests to install: edit files in `dist/` and they ship as written.
Read `README.md` for the layout and the mock exam workflow.

## Deployment (read before every push)

- Hosted on **Cloudflare Workers (static assets)**, project `kubelab`, serving only `./dist` (`wrangler.jsonc`).
- The Cloudflare project is **connected to this GitHub repo** through Workers Builds
  (set up by the repo owner in the Cloudflare dashboard; it is not in this repo's files).
  Do not run `wrangler deploy` by hand and do not ask for Cloudflare credentials to deploy.
- Workers Builds trigger (API, 2026-12-10): branch `main` only, deploy command `npx wrangler deploy`,
  build watch paths `dist/*` and `wrangler.jsonc` (narrowed from `*` on 2026-12-10 at the owner's request).
  So a push to `main` deploys production only when it touches the site or its config; docs-, CI- and CLAUDE.md-only merges do not deploy.
  Cloudflare still builds a push with 0 changed files or 20+ commits regardless of paths. Branch pushes build nothing (no preview).
  Keep the `previews` block in `wrangler.jsonc`: it is needed if the owner turns on non-production branch builds.
- The deploy runs in parallel with the `verify` workflow; a failing workflow does **not** block it.
  The gate is merging to `main` only through a PR whose `verify` checks passed.
- The Cloudflare connector (`mcp__cloudflare__*`, OAuth) is available in sessions where the owner has connected it.
  Use it read-only to check build status and logs: list builds with `GET /accounts/{id}/builds/workers/{worker_tag}/builds`
  (worker `kubelab`, tag from `GET /accounts/{id}/workers/scripts`) and read logs with `GET /accounts/{id}/builds/builds/{build_uuid}/logs`.
  Do not change Cloudflare resources or build settings without the owner asking.
- Only `dist/` is served. Anything under `docs/` or the repo root (this file, `README.md`) is never on the site.
  A change in `dist/` is a production-visible change once it reaches the production branch.
- Default branch is `main`. Sessions develop on the branch the session names (for example `claude/<name>`); do not open a PR unless asked.
- Links from the app to repo files point at `https://github.com/rismansr/kubelab/blob/main/...`; they only work once the file is on `main`.

## Branches

- Name branches `<type>/<short-topic>` in lowercase kebab-case. Types: `feat`, `fix`, `docs`, `chore`.
  The topic describes the change, for example `docs/lab-setup-panel` or `fix/exam-weights`.
- Choose the name from the diff or the request. Never use a date or random suffix.
- Never commit to `main`.
- In a cloud session the platform may assign the branch (for example `claude/<name>`) before work starts; keep that branch
  unless the user explicitly asks for a different name in their message.

## Verification (CI: `.github/workflows/verify.yml`)

The `changes` job (`docs/verification/ci-changes.sh`) decides what runs:
- `static` and `api-harness` (~2 min) on every push and PR, skipped when only docs (`docs/` outside `docs/verification/`, `*.md`) changed.
- `kind` (~10 min, real cluster) only on PRs whose **generated** exam scripts (`extract.js` output) or kind harness changed,
  on manual runs ("Run workflow" on any branch) and monthly. Never on push. Run it manually before asking for a PR if you changed exam checks.
- `lab-lint` (shellcheck) only when `docs/lab/` changed.

Run from the repo root before pushing changes to `dist/`:

```bash
node docs/verification/check-invariants.js     # weights, a machine check per task, pool sizes, lesson shape, pinned version
python3 -m http.server 8099 --directory dist & (cd docs/verification && node ui-smoke.js)   # needs Playwright
```

The heavier jobs (strict schema validation, API-server harness, kind cluster) need pinned binaries; see `docs/verification/README.md`.
The Kubernetes version the content is validated against is pinned (`K8S_VERSION` in the workflow, `data.js`); change them together.

## Conventions that are easy to break

- Lesson ids never change; new lessons go in `dist/topics-more.js`. Saved lesson edits in `localStorage` override updated text (`dist/local-edits.js` migrates old ones).
- The mock exam is generated: tasks in `dist/exam.js` and `dist/exam-extra.js` need a setup, check and cleanup clause each; `check-invariants.js` enforces domain weights (5/3/4/2/6 of 20 tasks).
- Progress is stored client-side under `localStorage['kube.study.v1']`; keep that key and its shape backwards compatible.
  UI preferences live in their own keys (`kube.ui.rail`: sidebar collapsed to an icon rail on screens wider than 750px), not in `kube.study.v1`.
- The "How it works" page (`dist/concepts.js`) links to lessons by their default title; `check-invariants.js` fails if a title is renamed or a flow step names a part that is not on the diagram.
- The CSP in `dist/_headers` allows only same-origin scripts, styles, images and fetches (inline allowed). External links must be plain `<a>` navigations.

## Practice lab (VMs)

`docs/lab-setup.md` and `docs/lab/` build the 3-VM kubeadm lab (Multipass or hand-made VMs, Ansible or shell scripts, exam add-ons).
They were linted and rendered offline but **never run on real VMs**. The Gateway `Programmed` status with Traefik on NodePort is the least proven part.
The app's Practice page has a "Build the practice lab" panel (`dist/extra.js`, `examGuide`) that summarises it and links to the guide.
Keep the sizes in the guide, `docs/lab/multipass-up.sh` and that panel in sync.
Versions for the lab add-ons are in `docs/lab/versions.env`.

## Owner context

The owner works in SoftwareOps (Azure DevOps, Azure, .NET 8, Ansible, Linux and Windows hosts, Docker, Grafana stack), so Ansible and Azure examples fit.
