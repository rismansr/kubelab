# KubeLab as a CKA study guide: review against primary sources

## Update 2026-12-29

All lessons, tasks and tips were read again against the exam page, the [Important Instructions for the CKA](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) and the documentation of v1.37 and v1.38 (released 2026-12-16; the exam follows about four to eight weeks after a release). The 27 competencies and their weights are unchanged. The pass mark of 66% is confirmed on the exam page.

Errors that would have cost marks, now corrected:

- The tips told the learner to switch contexts. Each exam task names a host to `ssh` to from `base`, where `kubectl` is not installed.
- The upgrade lesson left out the change of the package repository to the new minor version, and mixed the version formats of `apt` and `kubeadm`.
- The NetworkPolicy troubleshooting lab could not be solved with the one policy it asked for: with egress denied too, both directions and DNS must be allowed.
- `kubectl top pods --containers --sort-by=memory` sorts Pods, not containers.
- `modprobe overlay br_netfilter` loads only the first module.
- The volume expansion task used a class that refuses expansion, and the static volume had no node affinity on a cluster with several nodes.

Added: a worked guide for every lesson (run in CI against a real API server), 4 lessons, 9 mock tasks (65 in total), 26 questions, 12 YAML examples.

Reviewed 2026-12-09. Scope: `dist/data.js`, `dist/extra.js`, `dist/exam.js`, `dist/app.js`. The review itself changed nothing in `dist/`; the fixes below did.

## Status after fixes (2026-12-09)

All ten findings are addressed in `dist/` and re-verified. Original findings stay below for the record, each marked with its fix.

| # | Finding | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Self-assessed grading | **Fixed** | `exam-extra.js` generates `KEY-check.sh` (2 outcomes per task, 55 tasks). The review page downloads it and imports its `RESULT_JSON`. Harness: 110 outcomes, **86 verified FAIL→PASS in the API-only sandbox; 107 on a real kind cluster** (3 need an Ingress/Gateway controller), **0 problems** (`results/solve-and-check.txt`) |
| 2 | No node/control-plane tasks | **Fixed** | 6 node-level tasks (etcd backup+restore, upgrade plan, cert expiry, node prerequisites, worker NotReady, scheduler down) and 5 more API-level tasks for the gaps (drain, busiest Pod, container logs, CSI inventory, endpoint inventory). Coverage: 0 competencies with no task |
| 3 | No ssh workflow | **Fixed** | Opt-in "ssh and sudo access" box; setup and check scripts take `'ssh cp' 'ssh worker'`; faults live in a per-task `break.sh` so one fault cannot disturb other tasks |
| 4 | Little variety | **Fixed** | Pool 25 → 50. Expected overlap between two exams 80% → 42% (47% without node access) |
| 5 | Lesson gaps | **Fixed** | 16 new lessons (ClusterRole, egress, StatefulSet/Job/CronJob, node prerequisites, control-plane failures, ...); etcd lesson now has `restore`, upgrade lesson has the full package sequence; coverage 22 covered / 5 partial / 0 none |
| 6 | Lesson/guide collision | **Fixed** | Guide applies only `dns-test`; YAML notes say "use either". Lessons re-run in learner order: 23 of 24 mutating commands pass, 0 `AlreadyExists` (`results/lesson-commands.txt`); the 1 failure is a PVC expansion on an unbound claim in my controller-less sandbox |
| 7 | No version pin | **Fixed** | `targetVersion = '1.37.4'` shown on the Overview; CI workflow added and green on GitHub |
| 8 | Ambiguous task 1 | **Fixed** | Task now says "Create a ServiceAccount named viewer…" |
| 9 | Fixed scoring | **Fixed** | Tasks carry difficulty weights (4–8); each domain still totals its official weight (25/15/20/10/30). History stores per-task `max`; old entries still render |
| 10 | Allocation correct | **Guarded** | `check-invariants.js` asserts the draw equals the LF weights |

### What was verified and how

| Check | Result |
| --- | --- |
| `docs/verification/check-invariants.js` | 12/12 pass |
| Strict schema validation at 1.37 | 11 lesson manifests (Gateway via live CRD) and 35 setup-script resources pass |
| shellcheck | 0 findings on generated setup/check/cleanup scripts, every `break.sh`, and the harness |
| Real API server v1.37.4, clean state | Setup of all 55 tasks exits 0; harness 0 problems |
| Real `kubeadm`, `etcdctl`, `etcdutl` | `check-expiration` format, restore directory layout, `v1beta3` rejection (`results/real-tool-checks.txt`) |
| Headless Chromium (`ui-smoke.js`) | 16/16: prep with and without node access, weighted points total 100, check-script download, result import, history with and without `max`, no console errors |

### What is still not proven

- **Proven on a real cluster (kind job, run 48416800398, 2026-12-09):** 107 of 110 outcomes go FAIL -> PASS with `STATIC` unset on a 1 control-plane + 3 worker kind cluster (node image `kindest/node:v1.37.0`, Calico v3.30.0, metrics-server v0.7.2). That includes the runtime-only clauses (Pods Running, rollouts, HTTP, NetworkPolicy enforcement, `kubectl top`, drain) and the ssh outcomes (etcd snapshot/restore, certificate expiry, worker kubelet, scheduler manifest, node prerequisites), with `docker exec` standing in for ssh. Reference answers for the busiest Pod, certificate date, node prerequisites and drain are produced by the real commands in this mode.
- **Not proven: 3 outcomes.** Ingress routing (13.1) and both Gateway API outcomes (14.0, 14.1) need an ingress / Gateway controller the kind job does not install. The checks are statically valid but have never seen a passing cluster.
- **kind is not kubeadm.** kind nodes are containers: `kubeadm upgrade` and a real `kubelet` package/OS-level fault (systemd unit file, swap, kernel modules) are only approximated. Use your own kubeadm lab for those. The kind node image is v1.37.0; the API-only sandbox runs v1.37.4.
- **A check bug the real cluster found:** the drain check required a kubelet `NodeNotSchedulable` event, which a quick cordon/uncordon can miss. It now also accepts a `Killing` event from the eviction, and outcome B requires `drained.txt`. (Both were verified in the sandbox and kind runs.)
- **Earlier flake, now explained (inotify limit, see above):** in one kind run the worker kubelet was not running after the "restore" step (42.0/42.1 failed, 10.1 as a knock-on). The next run passed after the restart command gained `reset-failed` and solver output is now kept; the cause was not isolated. If it recurs, the job prints the kubelet journal.
- **CI:** `static` and `api-harness` run on every push. `kind` (~11 min) runs on manual dispatch, weekly, or when exam code, the harness or the workflow changes.
- **Reference answers for a few tasks are still derived in the API-only sandbox** (DNS files, upgrade plan text, busiest Pod name); in kind mode they come from the real commands.
- **Saved lesson edits** shadow new defaults: a learner who edited a lesson keeps their text.
- **Still Partial in the matrix (1):** `kubeadm init` and an actual node join cannot run inside a shared lab cluster. Token, CA-hash and certificate-key handling are now exercised (Worker/Control-plane join command tasks, proven on kind). The DaemonSet/init container, operator install, CoreDNS Corefile and HA-join-preparation gaps are closed.
- **Two real defects found by the kind run while adding them:** kubeadm prints join commands over two lines (checks now normalise line continuations), and kind kubelets fail to restart with "too many open files" on CI runners (inotify limits are raised in the job; this also explained the earlier unexplained worker-not-Ready flake).
- **66-point pass mark** still unconfirmed from an LF page.

---

# Original review (before fixes)

## Verdict

The content that exists is **accurate and runs**. The weakness is **what the exam rehearses**, not what the lessons say.

- Every lesson manifest and every resource the setup script creates passes strict schema validation for Kubernetes 1.37. The generated setup script ran against a real v1.37.4 API server, twice, with no error.
- 24 of the 25 mock tasks can be solved and machine-checked. Each check failed before the reference solution and passed after.
- But **6 of the 27** official competencies have **no mock task at all**, and they sit in the two heaviest domains (Troubleshooting 30%, Cluster Architecture 25%).
- Grading is **self-assessed** by ticking checkboxes. A learner cannot find out they are wrong.

## Sources

| Fact | Source |
| --- | --- |
| Exam is based on **Kubernetes v1.37**; 2 hours; domain weights 10 / 30 / 15 / 25 / 20; 27 competencies | [LF CKA page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) |
| Latest stable is v1.37.4 (matches the above) | `https://dl.k8s.io/release/stable.txt` |
| 15–20 tasks; each task starts with an `ssh <node>` instruction; `sudo -i` allowed; `k` alias, bash completion and `yq` pre-installed | [LF Tips: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) |
| Allowed docs: kubernetes.io/docs, kubernetes.io/blog, helm.sh/docs, and (CKA only) gateway-api.sigs.k8s.io | [LF Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed) |

I could not retrieve the CNCF curriculum PDF (the `cncf/curriculum` repo returned 404 for every versioned filename I tried, and github.com was blocked) or the CKA FAQ page. The competency list therefore comes from the LF page, which reproduces it.

## Method and evidence

| Check | Tool | Result |
| --- | --- | --- |
| Lesson YAML (11 manifests) | `kubernetes-validate --strict -k 1.37` | 10 pass. Gateway/HTTPRoute has no core schema; accepted by a live API server after installing Gateway API v1.4.0 CRDs |
| Resources inside the setup script (23 heredocs) | same | Pass |
| Generated setup and cleanup scripts | `bash -n`, `shellcheck -S warning` | 0 findings |
| Setup script behaviour | real `kube-apiserver` v1.37.4 + `etcd` 3.6.4, RBAC on | Exit 0 for a 20-task draw and for all 25 tasks; the 20-task script was re-run and reported `unchanged` |
| Reference solutions and checks | `docs/verification/solve-and-check.sh` | 24/24 `before=FAIL after=PASS` |
| Lesson commands | ran the 10 mutating `kubectl` lines | 8 pass, 2 `AlreadyExists` (finding 6) |
| kubeadm config claim | `kubeadm` v1.37.4 `config validate` | `v1beta3` rejected, `v1beta4` accepted, `v1beta5` unknown |
| Cleanup | ran it | StorageClass, CRD and fixture directory removed; namespace deletion not testable (no namespace controller) |

Raw output is in `docs/verification/results/`.

## What I could not verify

The test cluster has an API server only. It cannot show "Pod is Running", "rollout completes", "client gets HTTP 200", "Gateway is Programmed", NetworkPolicy enforcement, or Ingress routing. The checks assert object state. Read-only lesson commands (`describe`, `logs`, `top`, `exec`, `crictl`, `etcdctl`, `kubeadm upgrade`) were not executed. The "Node upgrades" and "etcd snapshots" findings below come from reading the lesson text against the curriculum, not from running it. The 66-point pass mark shown in the app (`app.js:95`) is not confirmed by any page I could fetch.

## Findings

Severity is for a learner preparing for the real exam.

### High

**1. Grading is self-assessed.** `gradeExam` (`exam.js:122`) stores the learner's checkbox ticks; `archiveExam` (`exam.js:125`) turns them into the score. A wrong answer ticked as right scores full marks. Evidence that machine grading is feasible: 24 of 25 tasks have a working check in `solve-and-check.sh`, and every one of them failed on the untouched fixture. Fix: ship a check script per task (the harness is a starting point), run by the learner after the exam ends, printing PASS/FAIL per rubric outcome.

**2. No mock task touches nodes or control-plane components.** In `exam.js`, keywords `etcd`, `kubelet`, `kubeadm upgrade`, `drain`/`cordon`, `kubectl top`, `CoreDNS` and `LoadBalancer` all return **0** hits. The six Troubleshooting tasks are all in-API workload and Service faults (bad image, bad selector, bad probe, and similar). Competencies with zero mock tasks (see `cka-coverage.csv`): *Troubleshoot clusters and nodes*, *Troubleshoot cluster components*, *Monitor resource usage*, *Prepare infrastructure*, *Manage the lifecycle of clusters*, *HA control plane*. The lessons mention several of these, but a learner is never tested on them. The real exam sends you to a node (`ssh`, `sudo -i`); nothing here rehearses that.

**3. The mock cannot rehearse the exam's working pattern.** The LF tips page describes SSH to a designated host per task and `sudo -i`. The mock runs every task through `kubectl` in one cluster and one terminal. Adding node-level tasks needs a multi-node lab where the learner can reach each node's shell. kind nodes can be entered with `docker exec`, but kubeadm VMs reached over `ssh` are closer to the exam's workflow. I did not test either.

### Medium

**4. Little variety between exams.** The pool is 25 tasks (6, 4, 5, 3, 7 per domain) and each exam draws 20 (5, 3, 4, 2, 6; `exam.js:31`). Two independent exams share about 16 of 20 tasks (80%, computed). After two exams a learner has seen about 23.9 of 25 distinct tasks. The second exam mostly measures memory.

**5. Lesson depth is thin where the exam is heaviest.** Of 27 competencies, 10 are rated "Thin" (see CSV). Concrete gaps, each verified by keyword count:
- `ClusterRole` / `ClusterRoleBinding`: 0 hits.
- NetworkPolicy `egress`, `namespaceSelector`, `ipBlock`: 0 hits.
- `StatefulSet`, `Job`/`CronJob`, `initContainer`: 0 hits.
- `swap`, `sysctl`, `br_netfilter`, cgroup driver: 0 hits.
- `etcd snapshot restore`: not present; the lesson stops at `etcdutl snapshot status` (`extra.js:58-60`).
- Node upgrade lesson (`extra.js:15-23`) lists `kubeadm upgrade node` but not the package unhold/install or kubelet restart steps, and only `upgrade node` rather than `upgrade apply` for the first control-plane node.

**6. Lesson order collides with the practice guide.** `examGuide` (`extra.js:328`) tells the learner to apply the `web` Deployment and Service from the YAML page. Two lessons then say to create the same objects. Running those lines on that state gives `deployments.apps "web" already exists` and `services "web" already exists` (see `results/lesson-commands.txt`). The guide does warn to use a fresh namespace, but only in one sentence.

**7. No Kubernetes version is stated anywhere.** The only `1.36` strings are `busybox:1.36` images. The exam moves with Kubernetes minor releases (LF: aligned within 4–8 weeks), and kubeadm is version-sensitive: v1.37.4 rejects `v1beta3`. Fix: state "verified against Kubernetes v1.37.4" on the Overview page and re-run the harness each minor release.

### Low

**8. Task 1 is ambiguous.** "Grant the viewer ServiceAccount permission…" (`exam.js:4`) but the setup script creates no `viewer` ServiceAccount, and the rubric requires `kubectl get sa viewer`. A learner who assumes it exists and only creates the Role and RoleBinding loses the first outcome. Say "Create the ServiceAccount…" or have setup create it.

**9. Fixed scoring.** Every task is 5 points (2 + 3). The real exam weights tasks differently; the app already says so (`app.js:100`), so this is disclosed.

**10. Per-domain allocation is correct.** 5/3/4/2/6 of 20 equals 25/15/20/10/30%, matching the LF weights exactly. Noted because it is easy to get wrong and this gets it right.

## What is good

- Task design is outcome-based with two separately assessable results per task and explicit verification commands.
- Prerequisites are listed per exam (CNI that enforces NetworkPolicy, IngressClass `lab`, GatewayClass `lab`, default StorageClass).
- Each exam gets isolated namespaces, labelled for cleanup; cleanup removes cluster-scoped leftovers (SC, CRD).
- User-edited lesson text is HTML-escaped on render.
- Gateway API and Ingress are both covered, as the current curriculum requires.

## Recommended order of work

1. Machine-grade the mock (finding 1). Turn `solve-and-check.sh` checks into learner-facing per-task checks. Highest value, lowest risk.
2. Add node-level tasks run over SSH on a kubeadm lab (findings 2, 3): kubelet down, bad static-pod manifest, etcd snapshot + restore, `kubeadm upgrade`, drain/cordon, certificate expiry (`kubeadm certs check-expiration`).
3. Fill the lesson gaps in finding 5, then widen the task pool so two exams overlap less (finding 4).
4. Pin and test against a version (finding 7); run the harness in CI.
5. Fix finding 8 and the lesson/guide collision (finding 6).

## Files

- `docs/cka-coverage.csv`: 27 competencies × lessons, depth, mock tasks, coverage, gap evidence. Summary: 7 covered, 14 partial, 6 none; 17 adequate lessons, 10 thin.
- `docs/verification/`: harness, extractor and raw results (see its README for reproduction and limits).
