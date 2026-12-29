# KubeLab: notes for Claude sessions

Static, build-free CKA study app. No bundler, no package.json, no tests to install: edit files in `dist/` and they ship as written.
Read `README.md` for the layout and the mock exam workflow.

## Deployment (read before every push)

- Hosted on **Cloudflare Workers (static assets)**, project `kubelab`, serving only `./dist` (`wrangler.jsonc`).
- The Cloudflare project is **connected to this GitHub repo** through Workers Builds
  (set up by the repo owner in the Cloudflare dashboard; it is not in this repo's files).
  Do not run `wrangler deploy` by hand and do not ask for Cloudflare credentials to deploy.
- Confirmed (2026-12-10, build `a8c04d77` for commit `84ef234`): pushes to `main` run the production build (`npx wrangler deploy`);
  every other branch runs `npx wrangler preview`, which needs the `previews` block in `wrangler.jsonc` (keep it), and publishes
  `https://<branch-with-dashes>-kubelab.rismansr.workers.dev` (for `claude/relaxed-darwin-cdbvo4`: `claude-relaxed-darwin-cdbvo4-kubelab…`).
  A branch push therefore produces a preview, not a production deploy.
  Where to see preview builds: the `Workers Builds: kubelab` check run on the commit (`gh api repos/rismansr/kubelab/commits/<sha>/check-runs`,
  its `details_url` holds the build id), then `GET /accounts/{id}/builds/builds/{build_uuid}/logs` through the connector.
  The list endpoint `GET .../builds/workers/{tag}/builds` and the trigger list show production (`main`) only, so do not read
  "no branch builds" from them.
- Build watch paths on the production trigger: `dist/*` and `wrangler.jsonc` (narrowed from `*` on 2026-12-10 at the owner's request),
  meant to stop docs-, CI- and CLAUDE.md-only merges from redeploying production. Not yet observed on a `main` merge.
  They do not stop branch previews: the CLAUDE.md-only commit `dc51ee1` still built a preview after the change.
  Cloudflare builds a push with 0 changed files or 20+ commits regardless of paths.
- The deploy runs in parallel with the `verify` workflow; a failing workflow does **not** block it.
  The gate is merging to `main` only through a PR whose `verify` checks passed (branch protection on `main`, set by the owner).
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

- Interface code lives in `dist/js/`, one file per page or job (table in `README.md`); content lives in the files directly under `dist/` and `dist/guides/`. In `index.html` content scripts are plain `<script src>` and interface scripts `<script defer>`: `extract.js` runs every plain one without a browser, so a file that touches the page must have `defer`.
- Design rules: commands go in terminal blocks (`term(text, host)`), dark in both themes; pass the host when the content names one (worked solutions do), else the label is "Terminal". Sections are separated by thin lines, not boxes; text is sentence case, with no uppercase labels. Lesson and guide text is plain: `prose()` in `core.js` sets commands, flags, paths and field names as code.
- Lesson ids never change (they are also lesson URLs, `#lesson/<id>`, which people bookmark); new lessons go in `dist/topics-more.js`. Lessons are pages, not dialogs; keep `dlg` for short forms and notices. Saved lesson edits in `localStorage` override updated text (`dist/local-edits.js` migrates old ones).
- The mock exam is generated: tasks in `dist/exam.js` and `dist/exam-extra.js` need a setup, check and cleanup clause each; `check-invariants.js` enforces domain weights (5/3/4/2/6 of 20 tasks).
- Progress is stored client-side under `localStorage['kube.study.v1']`; keep that key and its shape backwards compatible.
  Quiz cards and study days live in `kube.quiz.v1` (read through `loadQuiz()`, written through `saveQuiz()` in `dist/js/cards.js`; a damaged copy is kept as `.bak`). UI preferences live in their own keys (`kube.ui.rail`: sidebar collapsed to an icon rail on screens wider than 750px; `kube.ui.theme`: `light` or `dark`, defaulting to the OS setting; `kube.ui.labReady`: `1` once the visitor has confirmed a lab cluster, from a quick mock, "My cluster is ready" on a lesson, Overview or the Practice lab. Unset, lessons show the setup reminder (the first lesson and Overview the full setup step); set, a small "Needs cluster" tag; `kube.ui.lastLesson`, `kube.ui.lastStudy`, `kube.ui.openDomains`, `kube.ui.lastBackup`), not in `kube.study.v1`.
  Every key must start with `kube.`: **Reset all data** (`resetAsk`/`resetAll`, `dist/js/backup.js`, in the Overview backup panel) removes all of them, sets `store.resetting` so `persist()`/`uiSet()` cannot write old state back, and reloads; other tabs reload on the `storage` event.
  `kube.study.v1` is read through `loadState()`/`cleanState()` and written through `persist()` (`dist/js/storage.js`): damaged or blocked storage must never blank the app, so keep any new read of it behind those.
  Colours, type sizes and radii are tokens (`:root` at the top of `style.css`); `html.light` swaps the colour tokens. Use `var(--...)` for every new colour, never a hex value, and check both themes (axe reports 0 violations in both; keep it so).
  Navigation is Learn (Cluster concepts, Lessons), Reference (Commands, YAML examples, Error lookup) and Practise (Practice lab, Mock exams, Quiz). The Full mock exam page (`#full-exam`) is part of Mock exams: it keeps that menu item selected and is not in the menu or the More sheet.
  Vocabulary: "mock exam" (timed, graded; quick mock 30 min, full mock 120 min), "lab" (the learner's own cluster), "drill" (the plain timer). Do not reintroduce "practice exam".
  Search (`/` or the header button) is `searchPage()` in `dist/js/search.js`: lessons, commands, YAML, concepts, pages and mock tasks, with the `SYN` synonym map; the Lessons filter, Commands search and YAML filter share its matcher (`qtok`/`matchAll`). Add a synonym there when a curriculum term finds nothing.
  Commands, YAML examples and Practice lab (setup tab and tasks tab each get their own list) get an "On this page" contents panel built from headings marked `data-toc` (`tocLayout`/`buildToc` in `dist/js/shell.js`); new sections on those pages need an `h2` (or `data-toc`) to appear in it.
  Under 750px the sidebar nav is replaced by a bottom tab bar (`#tabbar`) plus a "More" sheet that lists the nine menu pages.
- The "Cluster concepts" page (`dist/concepts.js`, hash `#how-it-works` kept for old links) links to lessons by their default title; `check-invariants.js` fails if a title is renamed or a flow step names a part that is not on the diagram.
- The CSP in `dist/_headers` allows only same-origin scripts, styles, images and fetches (inline allowed). External links must be plain `<a>` navigations.
- Study content (`quiz-data.js`, `evidence-data.js`, `debrief-data.js`, `library-data.js`) is checked by `check-invariants.js`: a new lesson needs a question and a "Break it"/"Teach it back" pair, a new mock task needs a debrief, and `competencies` mirrors `docs/cka-coverage.csv`. Question and case ids are stored in the learner's browser, so never reuse one.
- Every lesson has a worked guide in `dist/guides/<domain>.js` (shape in the header of `cluster.js`): a new lesson needs one, or `check-invariants.js` fails. Steps marked `''` (any kubectl terminal) run in course order against the API sandbox (`docs/verification/lesson-solution-check.sh`, `api-harness` job), so they must work after all earlier lessons and leave nothing behind that a later one trips over.
- The exam gives each task its own host: `ssh <host>` from `base`, `exit` when done. Lessons and tips must not tell the learner to switch contexts for a task. Write original tasks and explanations; never copy from real exams, paid simulators or other sites.
- `docs/verification/saved-ids.json` lists the lesson ids, YAML indexes, mock task ids and question ids that browsers have stored. Add new ones after a release; never remove, reorder or rename one.
- `Worker not Ready` and `Kubelet that keeps restarting` break the same kubelet, so `prepareExam` never draws both.
- A lesson's commands must not assume a file, a Pod or a fault that nothing creates. Put what is missing in `lessonSetup` (`dist/library-data.js`: why, setup commands, clean-up commands; shown as "Lab setup" under the Hands-on task) and add the lesson id to `NEEDS_SETUP` in `check-invariants.js`, which also fails on a relative file or a `worker`/`writer`/`twin`/`client`/`api` Pod that the setup does not create.
  Node names in lessons are the lab's (`cp1`, `w1`, `w2`), the lab context is `kubernetes-admin@kubernetes`. Blocks without `ssh` are run and cleaned up against the API sandbox by `docs/verification/lesson-setup-check.sh` (`api-harness` job); their manifests go through strict schema validation.
- A new script or style in `index.html` must also go in the `FILES` list of `dist/sw.js` (offline cache). The worker is network-first on purpose; do not make it cache-first without a way to update a running app safely.

## Practice lab (VMs)

`docs/lab-setup.md` and `docs/lab/` build the 3-VM kubeadm lab (Multipass or hand-made VMs, Ansible or shell scripts, exam add-ons).
They were linted and rendered offline but **never run on real VMs**. The Gateway `Programmed` status with Traefik on NodePort is the least proven part.
The app's Practice page has a "Build the practice lab" panel (`dist/extra.js`, `examGuide`) that summarises it and links to the guide.
Keep the sizes in the guide, `docs/lab/multipass-up.sh` and that panel in sync.
Versions for the lab add-ons are in `docs/lab/versions.env`.

## Owner context

The owner works in SoftwareOps (Azure DevOps, Azure, .NET 8, Ansible, Linux and Windows hosts, Docker, Grafana stack), so Ansible and Azure examples fit.
