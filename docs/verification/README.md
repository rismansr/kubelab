# Verification harness

Reproduces the evidence in `../cka-review.md`. Nothing here changes `dist/`.

| File | What it proves |
| --- | --- |
| `check-invariants.js` | Draw allocation equals the LF domain weights, every task has a machine check, pool sizes and exam overlap, lesson shape, pinned version |
| `extract.js` | Runs the app's own generators in a VM and writes the lesson YAML, `setup-all.sh`, `check-all.sh`, a 20-task draw and `cleanup.sh` |
| `sandbox.sh` | Starts an API-only Kubernetes (etcd + kube-apiserver, RBAC on) with fake nodes, a default StorageClass, Gateway API CRDs, kube-dns and kubeadm-config |
| `solve-and-check.sh` | Runs the **generated** check script before and after one reference solution per task; every outcome must go FAIL → PASS |
| `solve-and-check.sh` (`RUNTIME=1`) | Same comparison on a real kind cluster: no `STATIC`, ssh emulated with `docker exec`, real node names, `break.sh` faults injected first. Run by the `kind` CI job |
| `lesson-setup-check.sh` | Runs each lesson's "Lab setup" block that needs no ssh (`extract.js` writes them to `out/lesson-setup/`) in the API-only sandbox: setup, a check that it produced what the lesson uses, clean-up, and that nothing is left in `lab`. The manifests inside the blocks are validated with the lesson YAML |
| `lesson-solution-check.sh` | Runs the worked solution of every lesson (`out/lesson-solution/`) in course order and one namespace against a fresh API-only sandbox, compares the `kubectl auth can-i` answers with those shown in the lesson, and parses the steps that run on a node. Commands that need a running Pod are left out |
| `saved-ids.json` | The ids and indexes stored in learners' browsers. `check-invariants.js` fails when one moves or disappears |
| `ci-changes.sh` | Decides which CI jobs a change needs: `app` (static + API harness), `exam` (kind), `lab` (lab shellcheck) |
| `ui-smoke.js` | Headless Chromium walk through prepare → start → submit → import results → history, with and without node access |
| `results/*.txt` | Output of the runs (2026-12-09, Kubernetes v1.37.4) |

## Reproduce

Needs `kubectl`, `kube-apiserver`, `kubeadm` (v1.37.x from `dl.k8s.io`), `helm` 3.x, `etcd` 3.6.x on one `PATH`,
plus `pip install kubernetes-validate shellcheck-py` and Playwright for the UI test.

```bash
node check-invariants.js
OUT=out node extract.js
kubernetes-validate --strict -k 1.37 out/yaml/*.yaml
shellcheck -S warning out/*.sh solve-and-check.sh sandbox.sh
export KUBECONFIG=$(TOOLS=/path/to/tools WORK=/path/to/empty/dir bash sandbox.sh | tail -1)
bash out/setup-all.sh lab                                     # run from an empty working directory
bash solve-and-check.sh out/check-all.sh cka-test0001 lab     # same directory
bash lesson-solution-check.sh out                              # fresh sandbox, empty directory
python3 -m http.server 8099 --directory ../../dist & node ui-smoke.js
```

## Reading the harness output

- **verified FAIL→PASS**: the outcome failed on the untouched fixture and passed after the reference solution.
- **runtime-only**: the outcome's checks need running Pods, HTTP or controllers. The generated script runs `STATIC=1` here, which skips those clauses, so the outcome cannot be proven in this sandbox.
- **skipped (ssh)**: the outcome needs the `'ssh cp' 'ssh worker'` arguments.
- A few reference answers are derived from the API (DNS files, upgrade plan text, busiest Pod name); a real run produces them with `nslookup`, `kubeadm` or `kubectl top`.

The sandbox has no kubelet, scheduler, CNI, CoreDNS or controllers.

## Runtime mode (kind job)

`solve-and-check.sh` switches behaviour with environment variables:

| Variable | Meaning |
| --- | --- |
| `RUNTIME=1` | Run the checks without `STATIC`, inject the `break.sh` faults (worker kubelet, scheduler), wait for the node to go NotReady, use the real command for derived answers, and retry the "after" run until the failing set stops changing (max 12 tries) |
| `NODE1`, `NODE2` | Node used by the pinned-Pod task, and by the taint task (separate nodes so they cannot block each other) |
| `HARNESS_CP`, `HARNESS_W` | ssh-style commands passed to the setup and check scripts, e.g. `kindssh kind-control-plane` |
| `KNOWN_UNPROVEN` | Comma list such as `13.1,14.0,14.1,60.1`: outcomes that need a controller the cluster lacks; reported as `UNPROVEN`, not as problems |

`kindssh <container> <cmd>` is `docker exec <container> bash -c "<cmd>"`; the job also installs a no-op `sudo` and copies `etcdctl`/`etcdutl` into the control-plane node. Per-clause traces: `CHECK_DEBUG=1 CHECK_LOG=file bash check-all.sh ...`.
Result of the last green run: `results/kind-runtime.txt`.

The `kind` CI job runs only on pull requests whose generated exam scripts or kind harness changed (`ci-changes.sh` compares the `extract.js` output at the PR base and head), on manual runs and monthly.
`ci-changes.sh <base-commit>` prints `app`, `exam` and `lab` for the checked-out commit; run it locally to see what CI will run.
