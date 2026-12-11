# KubeLab — CKA workspace

A static, build-free study workspace for the Certified Kubernetes Administrator (CKA) exam:
topic map with mastery tracking, command reference, YAML examples, hands-on practice,
30-minute quick drills and a 20-task / 120-minute mock exam drawn from a pool of 55 tasks and graded by a generated check script.
Content and checks are validated against Kubernetes v1.37.4 (see `docs/`).

Everything runs in the browser. Progress is stored in `localStorage` (`kube.study.v1`);
use **Export / Import progress** on the Overview page to back it up or move it between browsers.
The theme (`kube.ui.theme`) and the collapsed or expanded state of the sidebar (« at the bottom of the sidebar, or the `[` key) is a separate
UI preference in `kube.ui.rail`; it is not part of the exported progress.

## Layout

| Path | Purpose |
| --- | --- |
| `dist/index.html` | App shell |
| `dist/data.js`, `dist/extra.js` | Domains, lessons, YAML manifests, exam guide |
| `dist/exam.js`, `dist/exam-extra.js` | Full mock exam: task pool, setup-script, check-script and cleanup generators, weighted scoring |
| `dist/topics-more.js` | Lessons appended after the originals (ids never change) |
| `dist/concepts.js` | "Cluster concepts" page (`#how-it-works`): clickable cluster diagram, step-through flows, and analogies (everyday life, Azure/.NET/Ansible) for each part |
| `dist/local-edits.js` | Migration of lesson/YAML edits saved by older versions |
| `dist/app.js`, `dist/style.css` | UI and styling |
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

1. **Full exam → Prepare exam package.** Tick the box if your lab has `ssh` and `sudo` access to a control-plane node and a worker; this adds etcd, kubelet, scheduler, certificate and upgrade-planning tasks.
2. Download the setup script and run it: `bash KEY-setup.sh LAB_CONTEXT ['ssh cp' 'ssh worker']`. Fault tasks write a `break.sh` into their task directory; run it only when you start that task.
3. Start the 120-minute timer and work through the tasks.
4. After submitting, download `KEY-check.sh`, run it from the same directory (`bash KEY-check.sh LAB_CONTEXT ['ssh cp' 'ssh worker']`), and paste its `RESULT_JSON` line into the review page. Outcomes marked `SKIP` are yours to grade by hand.

Saved lesson edits take precedence over updated lesson text, so reset a lesson to default to see changes.
