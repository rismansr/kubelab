# KubeLab — CKA workspace

A static, build-free study workspace for the Certified Kubernetes Administrator (CKA) exam:
topic map with mastery tracking, command reference, YAML examples, hands-on practice, quiz and flashcards, error lookup,
30-minute quick drills and a 20-task / 120-minute mock exam drawn from a pool of 65 tasks and graded by a generated check script.
Content and checks are validated against Kubernetes v1.37.4 (see `docs/`).

Everything runs in the browser. Progress is stored in `localStorage` (`kube.study.v1`);
quiz cards and study days are in `kube.quiz.v1`.
Use **Export / Import progress** on the Overview page to back up progress, lesson and YAML edits, exam history, quiz results and settings, or to move them between browsers. Import shows a preview first. A running timer or exam is not included.
**Reset all data** (same panel) erases every key starting with `kube.` after a confirmation that offers a backup first, then reloads into the first-visit state. New keys must keep the `kube.` prefix so the reset finds them.
UI preferences have their own keys: the theme (`kube.ui.theme`), the collapsed sidebar (« at the bottom of the sidebar, or the `[` key, `kube.ui.rail`),
the lesson you opened last (`kube.ui.lastLesson`, `kube.ui.lastStudy`), the open domains on the Lessons page (`kube.ui.openDomains`) and the time of the last backup (`kube.ui.lastBackup`).
If the saved data is damaged or the browser blocks storage, the app still opens and shows a banner (a copy of damaged data is kept in `kube.study.v1.bak`).

## Layout

| Path | Purpose |
| --- | --- |
| `dist/index.html` | App shell. Content scripts load first (plain `<script src>`), interface scripts after them (`<script defer>`); the tests read their file list from here |
| `dist/data.js`, `dist/extra.js` | Domains, lessons, YAML manifests, exam guide |
| `dist/exam.js`, `dist/exam-extra.js` | Full mock exam: task pool, setup-script, check-script and cleanup generators, weighted scoring |
| `dist/topics-more.js` | Lessons appended after the originals (ids never change) |
| `dist/guides/` | The worked guide of each lesson, one file per domain: how it works, worked solution, faults, other exam questions, documentation |
| `dist/quiz-data.js`, `dist/evidence-data.js` | Questions (spaced repetition ids `q001`…) and "Read the evidence" cases. Ids are stored in the learner's browser: never reuse one |
| `dist/debrief-data.js` | One debrief per mock task, shown after grading, never while the exam runs |
| `dist/library-data.js` | Documentation lookups, error guide, glossary, incidents, release changes, competencies, each lesson's "Break it" and "Teach it back", and the "Lab setup" blocks for lessons that need a file, a Pod or a fault |
| `dist/sw.js`, `dist/manifest.webmanifest`, `dist/icons/` | Install and offline use. The worker fetches from the network first, so a deploy needs no cache version bump. Add new scripts to its file list |
| `dist/concepts.js` | Content of the "Cluster concepts" page (`#how-it-works`): parts, step-through flows, and analogies (everyday life, and vendor-neutral IT terms that pair AWS, Azure and Google Cloud) for each part |
| `dist/local-edits.js` | Migration of lesson/YAML edits saved by older versions |
| `dist/js/` | The interface, one file per page or job (see below) |
| `dist/style.css` | All styling: tokens for both themes at the top, then base, frame, shared pieces and one part per page |
| `dist/fonts/` | Self-hosted Inter (variable, Latin subset, SIL Open Font License) |
| `dist/_headers` | Security headers served by Cloudflare |
| `wrangler.jsonc` | Cloudflare Workers static-assets config |
| `docs/` | CKA review, coverage matrix, and the verification harness (`docs/verification/README.md`) |
| `docs/lab-setup.md`, `docs/lab/` | How to build the 3-VM practice lab: sizes, Multipass or manual VMs, Ansible or shell scripts, add-ons |
| `.github/workflows/verify.yml` | CI: invariants, schema validation, shellcheck, UI smoke test, API-server harness |

### Interface code (`dist/js/`)

Plain scripts that share one global scope, loaded in this order. Content files hold no interface code.

| File | Purpose |
| --- | --- |
| `storage.js` | Reading, checking and saving `localStorage`; damaged or blocked storage never blanks the app |
| `core.js` | Page list, icons, escaping, lesson helpers, app state and the small HTML builders every page uses |
| `feedback.js`, `shell.js`, `search.js` | Terminal blocks, copy buttons and dialogs; menu, routes, render, theme, header clocks and "On this page"; global search |
| `backup.js`, `cards.js`, `today.js` | Export, import and reset; quiz cards and command matching; the daily panel |
| `overview.js`, `lessons.js`, `guide.js`, `reference.js`, `practice.js`, `concepts-view.js`, `quiz.js`, `lookup.js` | One page each (`guide.js`: the worked guide inside a lesson; `reference.js`: Commands and YAML examples) |
| `mock.js`, `full-mock.js` | Mock exams page, quick mock, history and coverage; the full mock from preparation to grading |
| `boot.js` | Starts the app and the offline worker. Loaded last |

### Design

The terminal is the subject and everything around it stays quiet. Commands sit in dark terminal blocks in both themes, and a worked solution labels each one with the host it runs on.
Pages are plain text separated by thin lines; only things you choose between (start cards, answers) get a box. One blue for actions, green for done, amber for in progress or attention.

## Run locally

```bash
python3 -m http.server 8080 --directory dist
```

## Deploy (Cloudflare Workers static assets)

```bash
npx wrangler deploy
```

Needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.

The Cloudflare project is also connected to this GitHub repo and deploys on every push, so a manual deploy is normally not needed. See `CLAUDE.md` for what is and is not confirmed about that setup.

### Moving progress from another host

`localStorage` is per origin. In the browser console of the old site run
`copy(localStorage['kube.study.v1'])`, save the clipboard as `progress.json`, then use
**Import progress** on the new site.

## Practice lab

The app needs a kubeadm cluster you can `ssh` into. [`docs/lab-setup.md`](docs/lab-setup.md) lists the VM sizes (3 VMs, 2 vCPU each, 4 GB control plane and 2 GB workers) and builds the cluster either with Multipass or on VMs you provision yourself, then installs the add-ons the exam requires.

## Mock exam workflow

1. **Mock exams → Set up a full mock → Prepare exam package.** Tick the box if your lab has `ssh` and `sudo` access to a control-plane node and a worker; this adds etcd, kubelet, scheduler, certificate and upgrade-planning tasks.
2. Download the setup script and run it: `bash KEY-setup.sh LAB_CONTEXT ['ssh cp' 'ssh worker']`. Fault tasks write a `break.sh` into their task directory; run it only when you start that task.
3. Start the 120-minute timer and work through the tasks.
4. After submitting, download `KEY-check.sh`, run it from the same directory (`bash KEY-check.sh LAB_CONTEXT ['ssh cp' 'ssh worker']`), and paste its `RESULT_JSON` line into the review page. Outcomes marked `SKIP` are yours to grade by hand.

Saved lesson edits take precedence over updated lesson text, so reset a lesson to default to see changes.
