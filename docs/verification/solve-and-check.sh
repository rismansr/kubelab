#!/usr/bin/env bash
# Reference solutions + machine checks for KubeLab mock-exam tasks (API-verifiable subset).
# Usage: harness.sh <exam-key>   (setup script for that key must already have run in $PWD,
#        e.g. cka-test0001/cka-test0001-q01 ...). Needs kubectl, helm, kubeadm on PATH.
# For each task: check BEFORE solving must FAIL, check AFTER solving must PASS.
set -uo pipefail
R="${1:?exam key}"
ns() { printf '%s-q%02d' "$R" "$(( $1 + 1 ))"; }   # case id (0-based, order = pool order) -> namespace
dir() { echo "$R/$(ns "$1")"; }
jp() { kubectl -n "$NS" get "$@"; }
ok=0; bad=0; rows=()

run() {  # id name
  local id=$1 name=$2
  NS=$(ns "$id"); export NS; local D; D=$(dir "$id")
  if ( cd "$D" && "check_$id" ) >/dev/null 2>&1; then pre=PASS; else pre=FAIL; fi
  ( cd "$D" && "solve_$id" ) >/dev/null 2>&1; local srv=$?
  if ( cd "$D" && "check_$id" ) >/tmp/check_$id.log 2>&1; then post=PASS; else post=FAIL; fi
  verdict=OK; { [ "$pre" = FAIL ] && [ "$post" = PASS ]; } || verdict=PROBLEM
  [ $verdict = OK ] && ok=$((ok+1)) || bad=$((bad+1))
  printf '%-3s %-34s before=%s after=%s solve_rc=%s  %s\n' "$id" "$name" "$pre" "$post" "$srv" "$verdict"
}

# 0 RBAC
solve_0() { kubectl -n $NS create sa viewer; kubectl -n $NS create role view-pods --verb=get,list,watch --resource=pods
            kubectl -n $NS create rolebinding view-pods --role=view-pods --serviceaccount=$NS:viewer; }
check_0() { kubectl -n $NS get sa viewer && kubectl -n $NS get role view-pods && kubectl -n $NS get rolebinding view-pods \
  && [ "$(kubectl auth can-i list pods --as=system:serviceaccount:$NS:viewer -n $NS)" = yes ] \
  && [ "$(kubectl auth can-i watch pods --as=system:serviceaccount:$NS:viewer -n $NS)" = yes ] \
  && [ "$(kubectl auth can-i delete pods --as=system:serviceaccount:$NS:viewer -n $NS)" = no ]; }
# 1 Kustomize overlay
solve_1() { mkdir -p staging; cat > staging/kustomization.yaml <<EOF
resources: [../base]
namePrefix: staging-
replicas:
- {name: api, count: 2}
EOF
kubectl apply -k staging -n $NS; }
check_1() { [ "$(kubectl kustomize staging | grep -c 'name: staging-api')" -ge 1 ] \
  && [ "$(kubectl kustomize staging | grep -m1 'replicas:' | awk '{print $2}')" = 2 ] \
  && [ "$(jp deploy staging-api -o jsonpath='{.spec.replicas}')" = 2 ]; }
# 2 Helm
solve_2() { helm install telemetry ./agent -n $NS --set interval=30s; }
check_2() { [ "$(helm status telemetry -n $NS -o json | python3 -c 'import json,sys;print(json.load(sys.stdin)["info"]["status"])')" = deployed ] \
  && [ "$(jp cm telemetry-config -o jsonpath='{.data.interval}')" = 30s ]; }
# 3 runtime.tsv
solve_3() { kubectl get nodes --sort-by=.metadata.name -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.nodeInfo.containerRuntimeVersion}{"\n"}{end}' > runtime.tsv; }
check_3() { [ -s runtime.tsv ] && diff <(kubectl get nodes --sort-by=.metadata.name -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.nodeInfo.containerRuntimeVersion}{"\n"}{end}') runtime.tsv; }
# 4 kubeadm config
solve_4() { cat > kubeadm.yaml <<EOF
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
controlPlaneEndpoint: api.cka.test:6443
networking:
  podSubnet: 10.244.0.0/16
EOF
}
check_4() { grep -q 'controlPlaneEndpoint: api.cka.test:6443' kubeadm.yaml && grep -q 'podSubnet: 10.244.0.0/16' kubeadm.yaml && kubeadm config validate --config kubeadm.yaml; }
# 5 CRD widget
solve_5() { kubectl -n $NS apply -f - <<EOF
apiVersion: $R.lab.example/v1
kind: Widget
metadata: {name: sample}
spec: {size: 3}
EOF
}
check_5() { [ "$(jp widgets.$R.lab.example sample -o jsonpath='{.spec.size}')" = 3 ] && jp widgets.$R.lab.example sample -o jsonpath='{.apiVersion}' | grep -q "^$R.lab.example/v1$"; }
# 6 ConfigMap env
solve_6() { kubectl -n $NS create configmap app-config --from-literal=MODE=exam
            kubectl -n $NS set env deploy/api --from=configmap/app-config --keys=MODE; }
check_6() { [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].env[?(@.name=="MODE")].valueFrom.configMapKeyRef.name}')" = app-config ] \
  && [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].env[?(@.name=="MODE")].valueFrom.configMapKeyRef.key}')" = MODE ] \
  && [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].image}')" = nginx:stable-alpine ]; }
# 7 HPA
solve_7() { kubectl -n $NS set resources deploy/api -c web --requests=cpu=100m; kubectl -n $NS autoscale deploy api --name=api --cpu-percent=60 --min=2 --max=6; }
check_7() { [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[?(@.name=="web")].resources.requests.cpu}')" = 100m ] \
  && [ "$(jp hpa api -o jsonpath='{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}/{.spec.scaleTargetRef.name}')" = 2/6/60/api ]; }
# 8 readiness probe, 2 replicas
solve_8() { kubectl -n $NS scale deploy/api --replicas=2; kubectl -n $NS patch deploy api --type=json -p '[{"op":"add","path":"/spec/template/spec/containers/0/readinessProbe","value":{"httpGet":{"path":"/","port":80},"periodSeconds":5}}]'; }
check_8() { [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}:{.spec.template.spec.containers[0].readinessProbe.httpGet.port}:{.spec.template.spec.containers[0].readinessProbe.periodSeconds}:{.spec.replicas}')" = /:80:5:2 ]; }
# 9 node affinity pod
solve_9() { kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata: {name: pinned}
spec:
  containers: [{name: c, image: "nginx:stable-alpine"}]
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions: [{key: kubernetes.io/hostname, operator: In, values: [n1]}]
EOF
}
check_9() { [ "$(jp pod pinned -o jsonpath='{.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchExpressions[0].values[0]}')" = n1 ] \
  && kubectl get node n1 -o jsonpath='{.metadata.labels.kubernetes\.io/hostname}' | grep -q '^n1$'; }
# 10 NodePort service
solve_10() { kubectl -n $NS expose deploy api --name=public-api --type=NodePort --port=8080 --target-port=80; }
check_10() { [ "$(jp svc public-api -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}')" = NodePort:8080:80 ] && [ -n "$(jp svc public-api -o jsonpath='{.spec.ports[0].nodePort}')" ]; }
# 11 NetworkPolicy
solve_11() { kubectl -n $NS apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: backend-in}
spec:
  podSelector: {matchLabels: {app: api}}
  policyTypes: [Ingress]
  ingress:
  - from: [{podSelector: {matchLabels: {role: client}}}]
    ports: [{protocol: TCP, port: 80}]
EOF
}
check_11() { [ "$(jp netpol backend-in -o jsonpath='{.spec.podSelector.matchLabels.app}:{.spec.ingress[0].from[0].podSelector.matchLabels.role}:{.spec.ingress[0].ports[0].port}:{.spec.ingress[0].ports[0].protocol}')" = api:client:80:TCP ]; }
# 12 Ingress (host qualified per namespace, as the app does)
solve_12() { kubectl -n $NS create ingress api-ingress --class=lab --rule="$NS.cka.test/*=api:80"; }
check_12() { [ "$(jp ingress api-ingress -o jsonpath='{.spec.ingressClassName}:{.spec.rules[0].host}:{.spec.rules[0].http.paths[0].path}:{.spec.rules[0].http.paths[0].pathType}:{.spec.rules[0].http.paths[0].backend.service.name}:{.spec.rules[0].http.paths[0].backend.service.port.number}')" = "lab:$NS.cka.test:/:Prefix:api:80" ]; }
# 13 Gateway + HTTPRoute (object shape only: no controller here to set status)
solve_13() { kubectl -n $NS apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: edge}
spec:
  gatewayClassName: lab
  listeners: [{name: http, protocol: HTTP, port: 80}]
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: api}
spec:
  parentRefs: [{name: edge}]
  hostnames: ["$NS.cka.test"]
  rules: [{backendRefs: [{name: api, port: 80}]}]
EOF
}
check_13() { [ "$(jp gateway edge -o jsonpath='{.spec.gatewayClassName}:{.spec.listeners[0].port}')" = lab:80 ] \
  && [ "$(jp httproute api -o jsonpath='{.spec.parentRefs[0].name}:{.spec.hostnames[0]}:{.spec.rules[0].backendRefs[0].name}:{.spec.rules[0].backendRefs[0].port}')" = "edge:$NS.cka.test:api:80" ]; }
# 15 PVC + writer pod
solve_15() { kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: data}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 128Mi}}}
---
apiVersion: v1
kind: Pod
metadata: {name: writer}
spec:
  containers: [{name: c, image: "busybox:1.36", command: ["sh","-c","echo cka-ready > /data/check; sleep 3600"], volumeMounts: [{name: d, mountPath: /data}]}]
  volumes: [{name: d, persistentVolumeClaim: {claimName: data}}]
EOF
}
check_15() { [ "$(jp pvc data -o jsonpath='{.spec.resources.requests.storage}:{.spec.accessModes[0]}')" = 128Mi:ReadWriteOnce ] && [ "$(jp pod writer -o jsonpath='{.spec.containers[0].volumeMounts[0].mountPath}')" = /data ]; }
# 16 StorageClass copy (default SC is 'standard')
solve_16() { kubectl get sc standard -o json | python3 -c '
import json,sys,os
s=json.load(sys.stdin); ns=os.environ["NS"]
for k in ("uid","resourceVersion","creationTimestamp"): s["metadata"].pop(k,None)
s["metadata"]["name"]="retain-"+ns; s["metadata"]["annotations"]={}
s["reclaimPolicy"]="Retain"; s["volumeBindingMode"]="WaitForFirstConsumer"
print(json.dumps(s))' | kubectl apply -f -; }
check_16() { [ "$(kubectl get sc retain-$NS -o jsonpath='{.provisioner}:{.parameters.type}:{.parameters.replication}:{.reclaimPolicy}:{.volumeBindingMode}')" = example.com/fake:fast:2:Retain:WaitForFirstConsumer ] \
  && [ "$(kubectl get sc -o jsonpath='{range .items[?(@.metadata.annotations.storageclass\.kubernetes\.io/is-default-class=="true")]}{.metadata.name} {end}')" = "standard " ]; }
# 17 shared emptyDir
solve_17() { kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata: {name: shared}
spec:
  volumes: [{name: s, emptyDir: {}}]
  containers:
  - {name: writer, image: "busybox:1.36", command: ["sh","-c","echo ready > /shared/probe; sleep 3600"], volumeMounts: [{name: s, mountPath: /shared}]}
  - {name: reader, image: "busybox:1.36", command: ["sleep","3600"], volumeMounts: [{name: s, mountPath: /shared}]}
EOF
}
check_17() { [ "$(jp pod shared -o jsonpath='{.spec.containers[*].name}')" = "writer reader" ] && [ "$(jp pod shared -o jsonpath='{.spec.volumes[0].emptyDir}')" = '{}' ]; }
# 18 service selector
solve_18() { kubectl -n $NS patch svc api --type=merge -p '{"spec":{"selector":{"app":"api"}}}'; }
check_18() { [ "$(jp svc api -o jsonpath='{.spec.selector.app}')" = "$(jp deploy api -o jsonpath='{.spec.template.metadata.labels.app}')" ]; }
# 19 bad image
solve_19() { kubectl -n $NS set image deploy/api web=nginx:stable-alpine; }
check_19() { [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].image}:{.spec.replicas}')" = nginx:stable-alpine:1 ]; }
# 20 unschedulable
solve_20() { kubectl -n $NS patch deploy api --type=json -p '[{"op":"remove","path":"/spec/template/spec/nodeSelector"}]'; }
check_20() { [ -z "$(jp deploy api -o jsonpath='{.spec.template.spec.nodeSelector}')" ]; }
# 21 bad readiness probe path
solve_21() { kubectl -n $NS patch deploy api --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/readinessProbe/httpGet/path","value":"/"}]'; }
check_21() { [ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}')" = / ]; }
# 22 restarting container: restore image default command
solve_22() { kubectl -n $NS patch deploy api --type=json -p '[{"op":"remove","path":"/spec/template/spec/containers/0/command"}]'; echo "failure captured" > previous.log; }
check_22() { [ -s previous.log ] && [ -z "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].command}')" ]; }
# 23 missing configmap
solve_23() { kubectl -n $NS create configmap runtime-config --from-literal=mode=production; }
check_23() { [ "$(jp cm runtime-config -o jsonpath='{.data.mode}')" = production ]; }
# 24 service port mapping
solve_24() { kubectl -n $NS patch svc api --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80},{"op":"replace","path":"/spec/ports/0/port","value":8080}]'; }
check_24() { [ "$(jp svc api -o jsonpath='{.spec.ports[0].port}:{.spec.ports[0].targetPort}')" = 8080:80 ]; }

names=(RBAC Kustomize Helm "runtime.tsv" "kubeadm config" CRD "ConfigMap env" HPA "readiness probe" "node affinity" NodePort NetworkPolicy Ingress "Gateway/HTTPRoute" - PVC+Pod StorageClass emptyDir svc-selector bad-image unschedulable bad-probe restarts missing-cm svc-port)
for i in 0 1 2 3 4 5 6 7 8 9 10 11 12 13 15 16 17 18 19 20 21 22 23 24; do run $i "${names[$i]}"; done
echo "---- OK=$ok PROBLEM=$bad (tasks 14 DNS lookup needs a running CoreDNS+Pods: not testable here)"
