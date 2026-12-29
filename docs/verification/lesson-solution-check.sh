#!/usr/bin/env bash
# Runs the worked solution of every lesson (extract.js writes them to $OUT/lesson-solution) against the API-only sandbox, in course
# order and in one namespace, the way a learner works through them. A step that no longer matches the API, or that breaks a later
# lesson, fails here. Usage: KUBECONFIG=... bash lesson-solution-check.sh <OUT dir>   (cwd: an empty directory)
# The sandbox has no kubelet, scheduler or controllers: commands that need a running Pod or a controller (also a quota that is
# already used up) are left out.
set -uo pipefail
OUT="${1:?extract.js output directory}"; SOL="$OUT/lesson-solution"; LS="$OUT/lesson-setup"; fail=0; left=0
RUNTIME='^kubectl (.* )?(exec|logs|top|wait|rollout|debug)( |$)|^kubectl run .* -it |^curl |^(NODE_IP|NODE_PORT|POD_IP|SVC_IP)=|^echo "\$POD_IP|^cat busiest.txt|^head -2 twin|^kubectl run extra '
# objects of a real cluster that the sandbox does not have
MISSING='^kubectl get lease |get deploy metrics-server|^kubectl describe pod POD |^kubectl get pod POD '
# commands that the lesson means to be refused
REFUSED='^kubectl patch pvc data '
# lessons whose fault is injected over ssh, so their Pod does not exist here
SKIP=' 4-6 '

kubectl get ns lab >/dev/null 2>&1 || kubectl create ns lab >/dev/null
# a node with the name the lessons use
printf 'apiVersion: v1\nkind: Node\nmetadata: {name: w1, labels: {kubernetes.io/hostname: w1}}\n' | kubectl apply -f - >/dev/null
# the built-in role view collects its rules through a controller; fill it in here
kubectl patch clusterrole view --type=merge -p "{\"rules\":$(kubectl get clusterrole system:aggregate-to-view -o jsonpath='{.rules}')}" >/dev/null
cp "${KUBECONFIG:?}" kc-orig

while read -r id; do
  bash -n <(sed -E 's/<[a-zA-Z0-9_ .-]+>/X/g' "$SOL/$id.node.sh") 2> syntax.log || { echo "FAIL lesson $id: a node step does not parse"; sed 's/^/    /' syntax.log; fail=1; }
  [[ "$SKIP" == *" $id "* ]] && continue
  dir="$PWD/$id"; mkdir -p "$dir"; cp kc-orig "$dir/kc"
  setup=/dev/null; clean=/dev/null
  if grep -qx -- "$id" "$LS/api-only.txt"; then setup="$LS/$id.setup.sh"; clean="$LS/$id.cleanup.sh"; fi
  {
    echo 'set -e -o pipefail; grep() { command grep "$@" || true; }; export KUBECONFIG="$PWD/kc"'
    # a claim keeps its finalizer without a controller, so deleting one would wait forever
    echo 'kubectl() { case " $* " in *" delete pvc "*) command kubectl "$@" --wait=false; for c in $(command kubectl get pvc -n lab -o name); do command kubectl patch "$c" -n lab --type=merge -p "{\"metadata\":{\"finalizers\":null}}" >/dev/null; done ;; *) command kubectl "$@" ;; esac; }'
    grep -vE "$RUNTIME" "$setup" || true
    if grep -q CustomResourceDefinition "$setup"; then echo 'command kubectl wait --for=condition=Established crd --all --timeout=60s; for _ in $(seq 1 20); do command kubectl explain widget >/dev/null 2>&1 && break; sleep 1; done'; fi
    # can-i answers "no" with exit code 1; the answers themselves are compared below
    grep -vE "$RUNTIME|$MISSING" "$SOL/$id.sh" | sed -E "/^kubectl auth can-i/s/\$/ || true/; /$REFUSED/s/^(.*)\$/if \1; then echo 'was not refused' >\&2; exit 1; fi/" || true
    echo 'set +e'; grep -vE "$RUNTIME|^#!" "$clean" || true; echo true
  } > "$dir/run.sh"
  left=$((left + $(grep -cE "$RUNTIME" "$SOL/$id.sh")))
  if (cd "$dir" && timeout 120 bash run.sh > run.log 2>&1); then
    if [ -f "$SOL/$id.answers" ] && ! diff <(grep -xE 'yes|no' "$dir/run.log") "$SOL/$id.answers" > "$dir/diff.log"; then
      echo "FAIL lesson $id: can-i answers differ from the lesson"; sed 's/^/    /' "$dir/diff.log"; fail=1
    else echo "PASS lesson $id"; fi
  else echo "FAIL lesson $id:"; tail -12 "$dir/run.log" | sed 's/^/    /'; fail=1; fi
done < "$SOL/order.txt"
echo "---- $left commands need running Pods and were not run"
exit "$fail"
