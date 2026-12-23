#!/usr/bin/env bash
# Runs each lesson's "Lab setup" and clean-up commands (extract.js writes them to $OUT/lesson-setup) against the API-only sandbox.
# Only the lessons whose block needs no ssh. Usage: KUBECONFIG=... bash lesson-setup-check.sh <OUT dir> <repo dir>   (cwd: an empty directory)
# The sandbox has no kubelet or controllers, so lines that wait for Pods (kubectl wait, rollout status, sleep) are dropped.
set -uo pipefail
OUT="${1:?extract.js output directory}"; REPO="${2:?repository root}"; LS="$OUT/lesson-setup"; fail=0; NS=lab
note() { echo "$1 $2"; [ "$1" = FAIL ] && fail=1; }
kubectl get ns "$NS" >/dev/null 2>&1 || kubectl create ns "$NS" >/dev/null
# the lessons that build on the web Deployment (Deployments & rollouts) find it here
kubectl apply -f "$OUT/yaml/01-Deployment.yaml" >/dev/null
objects() { kubectl get pods,deploy,svc,netpol -n "$NS" -o name 2>/dev/null | grep -v '^deployment.apps/web$' || true; }
for id in $(cat "$LS/api-only.txt"); do
  work=$(mktemp -d) && cd "$work" || exit 1
  grep -vE '^(kubectl (wait|rollout status)|sleep )' "$LS/$id.setup.sh" > setup.sh
  export KUBECONFIG_ORIG="${KUBECONFIG_ORIG:-$KUBECONFIG}"; cp "$KUBECONFIG_ORIG" kc && export KUBECONFIG="$PWD/kc"
  # one shell for setup, the lesson's own check and clean-up, like a learner's terminal
  {
    echo 'set -e'; cat setup.sh
    case "$id" in
      0-2) echo 'kubectl kustomize overlays/dev | grep -q "name: dev-api"; kubectl apply -k overlays/dev >/dev/null; kubectl get -k overlays/dev >/dev/null' ;;
      0-3) echo 'kubeadm config validate --config kubeadm.yaml' ;;
      0-7) echo 'kubectl wait --for=condition=Established crd/widgets.lab.example.com --timeout=60s; printf "apiVersion: lab.example.com/v1\nkind: Widget\nmetadata: {name: demo, namespace: lab}\nspec: {size: 2}\n" | kubectl apply -f -; kubectl get widgets -n lab' ;;
      0-12) echo 'kubectl config use-context lab; [ "$(kubectl config current-context)" = lab ]' ;;
      1-1) echo 'kubectl get pod worker -n lab -o jsonpath="{.spec.nodeSelector.disk}" | grep -qx ssd' ;;
      4-1) echo 'kubectl get deploy web -n lab -o jsonpath="{.spec.template.spec.containers[0].command[0]}" | grep -qx sh' ;;
      3-1) echo 'test -s writer.yaml; kubectl get pvc data -n lab' ;;
    esac
    echo 'set +e'; grep -v '^#!' "$LS/$id.cleanup.sh" | sed 's/ w1 / n1 /'  # the sandbox's fake nodes are n1 and n2
    echo true   # rollout undo needs a controller; the sandbox has none
  } > run.sh
  if bash run.sh > run.log 2>&1; then note PASS "lesson $id: setup, check and clean-up run"; else note FAIL "lesson $id: see below"; sed 's/^/    /' run.log; fi
  left=$(objects)
  if [ -n "$left" ]; then note FAIL "lesson $id: clean-up left objects in $NS: $(echo "$left" | tr '\n' ' ')"; kubectl delete pods,deploy,svc,netpol -n "$NS" --all >/dev/null 2>&1; kubectl apply -f "$OUT/yaml/01-Deployment.yaml" >/dev/null; fi
  kubectl delete pvc data -n "$NS" --ignore-not-found --wait=false >/dev/null 2>&1
  cd "$REPO" || exit 1
done
exit "$fail"
