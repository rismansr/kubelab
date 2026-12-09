# Verification harness

Reproduces the evidence in `../cka-review.md`. Nothing here changes `dist/`.

| File | What it proves |
| --- | --- |
| `extract.js` | Runs the app's own `fixtureScript()` / `cleanupScript()` and dumps every lesson YAML (no browser needed). |
| `solve-and-check.sh` | One reference solution and one machine check per mock task (24 of 25). Each check must FAIL before the solution and PASS after. |
| `results/*.txt` | Output of the runs described in the review (2026-12-09, Kubernetes v1.37.4). |

## Reproduce

Needs `kubectl`, `kube-apiserver`, `kubeadm` (all v1.37.x from `dl.k8s.io`), `helm` 3.x, `etcd` 3.6.x,
`pip install kubernetes-validate shellcheck-py`.

```bash
OUT=out node extract.js
kubernetes-validate --strict -k 1.37 out/yaml/*.yaml
shellcheck -S warning out/setup-all.sh
# start etcd + kube-apiserver (RBAC on, no kubelet), create two fake Node objects,
# a default StorageClass "standard", Gateway API CRDs and a GatewayClass "lab", then:
bash out/setup-all.sh <context>
bash solve-and-check.sh cka-test0001      # run from the directory where setup-all.sh ran
```

## Limits (read before trusting a green run)

The cluster is an API server only: there is no scheduler, kubelet, CNI or CoreDNS. Checks therefore assert
**object state** (spec fields, RBAC decisions, rendered Helm/Kustomize output, kubeadm validation). They cannot assert
"Pod is Running", "rollout completes", "HTTP 200" or "Gateway Programmed". Task 14 (DNS lookup) is not covered.
Those outcomes need a real cluster (kind or kubeadm VMs).
