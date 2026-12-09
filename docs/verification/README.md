# Verification harness

Reproduces the evidence in `../cka-review.md`. Nothing here changes `dist/`.

| File | What it proves |
| --- | --- |
| `check-invariants.js` | Draw allocation equals the LF domain weights, every task has a machine check, pool sizes and exam overlap, lesson shape, pinned version |
| `extract.js` | Runs the app's own generators in a VM and writes the lesson YAML, `setup-all.sh`, `check-all.sh`, a 20-task draw and `cleanup.sh` |
| `sandbox.sh` | Starts an API-only Kubernetes (etcd + kube-apiserver, RBAC on) with fake nodes, a default StorageClass, Gateway API CRDs, kube-dns and kubeadm-config |
| `solve-and-check.sh` | Runs the **generated** check script before and after one reference solution per task; every outcome must go FAIL → PASS |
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
python3 -m http.server 8099 --directory ../../dist & node ui-smoke.js
```

## Reading the harness output

- **verified FAIL→PASS**: the outcome failed on the untouched fixture and passed after the reference solution.
- **runtime-only**: the outcome's checks need running Pods, HTTP or controllers. The generated script runs `STATIC=1` here, which skips those clauses, so the outcome cannot be proven in this sandbox.
- **skipped (ssh)**: the outcome needs the `'ssh cp' 'ssh worker'` arguments.
- A few reference answers are derived from the API (DNS files, upgrade plan text, busiest Pod name); a real run produces them with `nslookup`, `kubeadm` or `kubectl top`.

The sandbox has no kubelet, scheduler, CNI, CoreDNS or controllers.
