# KubeLab — CKA workspace

A static, build-free study workspace for the Certified Kubernetes Administrator (CKA) exam:
topic map with mastery tracking, command reference, YAML examples, hands-on practice, quiz and flashcards, error lookup,
30-minute quick drills and a 20-task / 120-minute mock exam drawn from a pool of 65 tasks and graded by a generated check script.
Content and checks are validated against Kubernetes v1.37.4 (see `docs/`).

Everything runs in the browser. Progress is stored in `localStorage` (`kube.study.v1`);
Quiz cards and study days are in `kube.quiz.v1`.
Use **Export / Import progress** on the Overview page to back up progress, lesson and YAML edits, exam history, quiz results and settings, or to move them between browsers. Import shows a preview first. A running timer or exam is not included.
**Reset all data** (same panel) erases every key starting with `kube.` after a confirmation that offers a backup first, then reloads into the first-visit state. New keys must keep the `kube.` prefix so the reset finds them.
UI preferences have their own keys: the theme (`kube.ui.theme`), the collapsed sidebar (« at the bottom of the sidebar, or the `[` key, `kube.ui.rail`),
the lesson you opened last (`kube.ui.lastLesson`, `kube.ui.lastStudy`), the open domains on the Lessons page (`kube.ui.openDomains`) and the time of the last backup (`kube.ui.lastBackup`).
If the saved data is damaged or the browser blocks storage, the app still opens and shows a banner (a copy of damaged data is kept in `kube.study.v1.bak`).

## Layout

| Path | Purpose |
| --- | --- |
| `dist/index.html` | App shell |
| `dist/data.js`, `dist/extra.js` | Domains, lessons, YAML manifests, exam guide |
| `dist/exam.js`, `dist/exam-extra.js` | Full mock exam: task pool, setup-script, check-script and cleanup generators, weighted scoring |
| `dist/topics-more.js` | Lessons appended after the originals (ids never change) |
| `dist/guides/`, `dist/lesson-guide.js` | The worked guide of each lesson, one file per domain (how it works, worked solution, faults, other exam questions, documentation), and the code that shows it |
| `dist/study.js` | Quiz and flashcards, documentation lookup, evidence cases, error lookup page, debriefs, weak-spot draw, competency coverage, daily task, backup data, service worker registration |
| `dist/quiz-data.js`, `dist/evidence-data.js` | Questions (spaced repetition ids `q001`…) and "Read the evidence" cases. Ids are stored in the learner's browser: never reuse one |
| `dist/debrief-data.js` | One debrief per mock task, shown after grading, never while the exam runs |
| `dist/library-data.js` | Documentation lookups, error guide, glossary, incidents, release changes, competencies, each lesson's "Break it" and "Teach it back", and the "Lab setup" blocks for lessons that need a file, a Pod or a fault |
| `dist/sw.js`, `dist/manifest.webmanifest`, `dist/icons/` | Install and offline use. The worker fetches from the network first, so a deploy needs no cache version bump. Add new scripts to its file list |
| `dist/concepts.js` | "Cluster concepts" page (`#how-it-works`): clickable cluster diagram, step-through flows, and analogies (everyday life, and vendor-neutral IT terms that pair AWS, Azure and Google Cloud) for each part |
| `dist/local-edits.js` | Migration of lesson/YAML edits saved by older versions |
| `dist/app.js`, `dist/ux.js`, `dist/style.css` | UI and styling. `ux.js` holds the shared pieces: safe storage loading, banner, header chips for a running mock or drill, global search, copy buttons, timer cue |
| `dist/fonts/` | Self-hosted Inter (variable, Latin subset, SIL Open Font License) |
| `dist/_headers` | Security headers served by Cloudflare |
| `wrangler.jsonc` | Cloudflare Workers static-assets config |
| `docs/` | CKA review, coverage matrix, and the verification harness (`docs/verification/README.md`) |
| `docs/lab-setup.md`, `docs/lab/` | How to build the 3-VM practice lab: sizes, Multipass or manual VMs, Ansible or shell scripts, add-ons |
| `.github/workflows/verify.yml` | CI: invariants, schema validation, shellcheck, UI smoke test, API-server harness |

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
