#!/usr/bin/env bash
# Runs the app's GENERATED check script before and after one reference solution per task and compares every outcome.
# Usage (from the directory where the setup script ran):  solve-and-check.sh <path/to/check-all.sh> <exam-key> [context]
# The check script runs with STATIC=1: clauses that need running Pods, HTTP or controllers are skipped (reported PASS-STATIC).
# Outcomes that need ssh arguments report SKIP. Needs kubectl, helm, kubeadm on PATH.
set -uo pipefail
CHECK="$(readlink -f "${1:?path to generated check script}")"; R="${2:?exam key}"; CTXARG="${3:-lab}"
GROUP="$R.lab.example"; N=$(grep -c '^chk ' "$CHECK"); N=$(( N / 2 ))
ns() { printf '%s-q%02d' "$R" "$(( $1 + 1 ))"; }
# RUNTIME=1 (kind job): no STATIC, ssh shims passed to the check script (HARNESS_CP / HARNESS_W), real node name in NODE1.
RUNTIME="${RUNTIME:-}"; NODE1="${NODE1:-n1}"; NODE2="${NODE2:-n2}"; HCP="${HARNESS_CP:-}"; HW="${HARNESS_W:-}"; UNPROVEN="${KNOWN_UNPROVEN:-}"
run_checks() {
  if [ -n "$RUNTIME" ]; then LAB_ROOT="$PWD" bash "$CHECK" "$CTXARG" "$HCP" "$HW" 2>&1 | grep '^task'
  else STATIC=1 LAB_ROOT="$PWD" bash "$CHECK" "$CTXARG" 2>&1 | grep '^task'; fi
}

# 0 RBAC
solve_0() { kubectl -n $NS create sa viewer; kubectl -n $NS create role view-pods --verb=get,list,watch --resource=pods
            kubectl -n $NS create rolebinding view-pods --role=view-pods --serviceaccount=$NS:viewer; }
# 1 Kustomize overlay
solve_1() { mkdir -p staging; cat > staging/kustomization.yaml <<EOF
resources: [../base]
namePrefix: staging-
replicas:
- {name: api, count: 2}
EOF
kubectl apply -k staging -n $NS; }
# 2 Helm
solve_2() { helm install telemetry ./agent -n $NS --set interval=30s; }
# 3 runtime.tsv
solve_3() { kubectl get nodes --sort-by=.metadata.name -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.nodeInfo.containerRuntimeVersion}{"\n"}{end}' > runtime.tsv; }
# 4 kubeadm config
solve_4() { cat > kubeadm.yaml <<EOF
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
controlPlaneEndpoint: api.cka.test:6443
networking:
  podSubnet: 10.244.0.0/16
EOF
}
# 5 CRD widget
solve_5() { kubectl -n $NS apply -f - <<EOF
apiVersion: $GROUP/v1
kind: Widget
metadata: {name: sample}
spec: {size: 3}
EOF
}
# 6 ConfigMap env
solve_6() { kubectl -n $NS create configmap app-config --from-literal=MODE=exam
            kubectl -n $NS set env deploy/api --from=configmap/app-config --keys=MODE; }
# 7 HPA
solve_7() { kubectl -n $NS set resources deploy/api -c web --requests=cpu=100m; kubectl -n $NS autoscale deploy api --name=api --cpu-percent=60 --min=2 --max=6; }
# 8 readiness probe, 2 replicas
solve_8() { kubectl -n $NS scale deploy/api --replicas=2; kubectl -n $NS patch deploy api --type=json -p '[{"op":"add","path":"/spec/template/spec/containers/0/readinessProbe","value":{"httpGet":{"path":"/","port":80},"periodSeconds":5}}]'; }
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
        - matchExpressions: [{key: kubernetes.io/hostname, operator: In, values: [$NODE1]}]
EOF
}
# 10 NodePort service
solve_10() { kubectl -n $NS expose deploy api --name=public-api --type=NodePort --port=8080 --target-port=80; }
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
# 12 Ingress (host qualified per namespace, as the app does)
solve_12() { kubectl -n $NS create ingress api-ingress --class=lab --rule="$NS.cka.test/*=api:80"; }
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
# 16 StorageClass copy (default SC is 'standard')
solve_16() { kubectl get sc standard -o json | python3 -c '
import json,sys,os
s=json.load(sys.stdin); ns=os.environ["NS"]
for k in ("uid","resourceVersion","creationTimestamp"): s["metadata"].pop(k,None)
s["metadata"]["name"]="retain-"+ns; s["metadata"]["annotations"]={}
s["reclaimPolicy"]="Retain"; s["volumeBindingMode"]="WaitForFirstConsumer"
print(json.dumps(s))' | kubectl apply -f -; }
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
# 18 service selector
solve_18() { kubectl -n $NS patch svc api --type=merge -p '{"spec":{"selector":{"app":"api"}}}'; }
# 19 bad image
solve_19() { kubectl -n $NS set image deploy/api web=nginx:stable-alpine; }
# 20 unschedulable
solve_20() { kubectl -n $NS patch deploy api --type=json -p '[{"op":"remove","path":"/spec/template/spec/nodeSelector"}]'; }
# 21 bad readiness probe path
solve_21() { kubectl -n $NS patch deploy api --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/readinessProbe/httpGet/path","value":"/"}]'; }
# 22 restarting container: restore image default command
solve_22() { kubectl -n $NS patch deploy api --type=json -p '[{"op":"remove","path":"/spec/template/spec/containers/0/command"}]'; echo "startup-failed" > previous.log; }
# 23 missing configmap
solve_23() { kubectl -n $NS create configmap runtime-config --from-literal=mode=production; }
# 24 service port mapping
solve_24() { kubectl -n $NS patch svc api --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80},{"op":"replace","path":"/spec/ports/0/port","value":8080}]'; }

# 14 DNS lookup files (reference output derived from the API; a real run uses nslookup/wget in the client Pod)
solve_14() { kubectl -n $NS get svc api -o jsonpath='Name: api.'$NS'.svc Address: {.spec.clusterIP}{"\n"}' > dns.txt; echo "Welcome to nginx!" > response.txt; }
# 25 ClusterRole
solve_25() { kubectl -n $NS create sa auditor; kubectl create clusterrole nodes-$NS --verb=get,list,watch --resource=nodes
             kubectl create clusterrolebinding nodes-$NS --clusterrole=nodes-$NS --serviceaccount=$NS:auditor; }
# 26 Helm upgrade + rollback
solve_26() { helm install telemetry ./agent -n $NS; helm upgrade telemetry ./agent -n $NS --set interval=45s; helm rollback telemetry 1 -n $NS; }
# 27 Kustomize prod overlay
solve_27() { mkdir -p prod; cat > prod/kustomization.yaml <<EOF
resources: [../base]
images:
- {name: nginx, newTag: 1.29-alpine}
labels:
- pairs: {env: prod}
EOF
kubectl apply -k prod -n $NS; }
# 28 etcd and 30 certificates need ssh to a control plane: not reproducible here
solve_28() { if [ -n "$RUNTIME" ]; then
  $HCP "sudo mkdir -p /var/lib/cka-backup && sudo etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /var/lib/cka-backup/$NS.db"
  $HCP "sudo etcdutl snapshot restore /var/lib/cka-backup/$NS.db --data-dir /var/lib/etcd-restore-$NS"
  fi; }
# 29 upgrade plan (reference output; a real run pipes `sudo kubeadm upgrade plan` over ssh)
solve_29() { printf 'You can now apply the upgrade by executing:\n\tkubeadm upgrade apply v1.37.5\n' > upgrade-plan.txt; echo v1.37.5 > target-version.txt; }
solve_30() { if [ -n "$RUNTIME" ]; then $HCP 'sudo kubeadm certs check-expiration' | awk '/^apiserver /{print $2,$3,$4,$5,$6}' > cert-expiry.txt
  else echo "Dec 09, 2027 10:00 UTC" > cert-expiry.txt; fi; }
# 31 Secret volume
solve_31() { kubectl -n $NS create secret generic db-cred --from-literal=PASSWORD=s3cret
  kubectl -n $NS patch deploy api --type=json -p '[{"op":"add","path":"/spec/template/spec/volumes","value":[{"name":"db","secret":{"secretName":"db-cred"}}]},{"op":"add","path":"/spec/template/spec/containers/0/volumeMounts","value":[{"name":"db","mountPath":"/etc/db","readOnly":true}]}]'; }
# 32 strategy + rollback end state (no Deployment controller here, so no revision history)
solve_32() { kubectl -n $NS patch deploy api -p '{"spec":{"strategy":{"type":"RollingUpdate","rollingUpdate":{"maxSurge":1,"maxUnavailable":0}}}}'; kubectl -n $NS set image deploy/api web=nginx:alpine; kubectl -n $NS set image deploy/api web=nginx:stable-alpine; }
# 33 taint + tolerant pod
solve_33() { kubectl taint nodes $NODE2 kubelab-$NS=reserved:NoSchedule; kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata: {name: tolerant}
spec:
  nodeSelector: {kubernetes.io/hostname: $NODE2}
  tolerations: [{key: kubelab-$NS, operator: Equal, value: reserved, effect: NoSchedule}]
  containers: [{name: c, image: "nginx:stable-alpine"}]
EOF
}
# 34 quota + limitrange
solve_34() { kubectl -n $NS create quota cap --hard=pods=3,requests.cpu=500m; kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: LimitRange
metadata: {name: defaults}
spec:
  limits: [{type: Container, defaultRequest: {cpu: 50m}, default: {cpu: 100m}}]
EOF
}
# 35 cronjob
solve_35() { kubectl -n $NS create cronjob tick --image=busybox:1.36 --schedule='*/5 * * * *' -- echo tick
             kubectl -n $NS patch cronjob tick -p '{"spec":{"concurrencyPolicy":"Forbid","successfulJobsHistoryLimit":2}}'; }
# 36 statefulset
solve_36() { kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: Service
metadata: {name: db}
spec: {clusterIP: None, selector: {app: db}, ports: [{port: 80}]}
---
apiVersion: apps/v1
kind: StatefulSet
metadata: {name: db}
spec:
  serviceName: db
  replicas: 2
  selector: {matchLabels: {app: db}}
  template:
    metadata: {labels: {app: db}}
    spec:
      containers: [{name: c, image: "nginx:stable-alpine", volumeMounts: [{name: data, mountPath: /usr/share/nginx/html}]}]
  volumeClaimTemplates:
  - metadata: {name: data}
    spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 64Mi}}}
EOF
}
# 37 egress policy
solve_37() { kubectl -n $NS apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: client-egress}
spec:
  podSelector: {matchLabels: {role: client}}
  policyTypes: [Egress]
  egress:
  - to: [{podSelector: {matchLabels: {app: api}}}]
    ports: [{protocol: TCP, port: 80}]
  - to: [{namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: kube-system}}}]
    ports: [{protocol: UDP, port: 53}, {protocol: TCP, port: 53}]
EOF
}
# 38 LoadBalancer
solve_38() { kubectl -n $NS expose deploy api --name=edge-lb --type=LoadBalancer --port=80 --target-port=80; }
# 39 CoreDNS lookup
solve_39() { kubectl -n kube-system get svc kube-dns -o jsonpath='{.spec.clusterIP}' > dns-ip.txt
             kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | grep -E '^ *forward ' | head -1 > forward.txt; }
# 40 static PV + PVC
solve_40() { kubectl apply -f - <<EOF
apiVersion: v1
kind: PersistentVolume
metadata: {name: pv-$NS}
spec: {capacity: {storage: 64Mi}, accessModes: [ReadWriteOnce], persistentVolumeReclaimPolicy: Retain, storageClassName: "", hostPath: {path: /tmp/$NS}}
EOF
kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: static}
spec: {volumeName: pv-$NS, storageClassName: "", accessModes: [ReadWriteOnce], resources: {requests: {storage: 64Mi}}}
EOF
}
# 41 worker not ready: break.sh would write node.txt; the fake node n1 is Ready
solve_41() { if [ -n "$RUNTIME" ]; then $HW "sudo systemctl reset-failed kubelet; sudo systemctl start kubelet; systemctl is-active kubelet"; else echo n1 > node.txt; fi; }
solve_42() { if [ -n "$RUNTIME" ]; then $HCP "sudo sed -i 's#scheduler.cnf#scheduler.conf#' /etc/kubernetes/manifests/kube-scheduler.yaml"; fi; }
# 43 busiest pod (reference answer; real run reads kubectl top)
solve_43() { if [ -n "$RUNTIME" ]; then
  for _ in $(seq 1 24); do kubectl -n $NS top pods --no-headers --sort-by=cpu 2>/dev/null | head -1 | awk '{print $1}' > busiest.txt; grep -q '^busy-' busiest.txt && break; sleep 10; done
  else echo busy-abc123 > busiest.txt; fi; }
# 44 drain: the cordon event is what a real drain leaves behind; created here as an Event object
solve_44() { if [ -n "$RUNTIME" ]; then
  n=$(kubectl -n $NS get pods -l app=drainme -o jsonpath='{.items[0].spec.nodeName}'); echo "$n" > drained.txt
  kubectl drain "$n" --pod-selector=app=drainme --ignore-daemonsets --delete-emptydir-data --timeout=120s
  kubectl uncordon "$n"; kubectl -n $NS rollout status deploy/drainme --timeout=120s
  else echo n1 > drained.txt; kubectl apply -f - <<EOF
apiVersion: v1
kind: Event
metadata: {name: drain-n1.$NS, namespace: default}
type: Normal
reason: NodeNotSchedulable
message: Node n1 status is now NodeNotSchedulable
involvedObject: {kind: Node, name: n1, apiVersion: v1}
EOF
  fi
}
solve_45() { printf 'from-b\nfrom-b\n' > b.log; }
solve_46() { kubectl -n $NS apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: allow-client}
spec:
  podSelector: {matchLabels: {app: api}}
  policyTypes: [Ingress]
  ingress: [{from: [{podSelector: {matchLabels: {role: client}}}], ports: [{protocol: TCP, port: 80}]}]
EOF
}
# 47 node prerequisites: A is verifiable here, B needs ssh to the worker
solve_47() { if [ -n "$RUNTIME" ]; then
  sw=off; [ -n "$($HW 'swapon --show')" ] && sw=on; fw=$($HW 'sysctl -n net.ipv4.ip_forward'); cg=false; $HW "grep -qE 'SystemdCgroup *= *true' /etc/containerd/config.toml" && cg=true
  printf 'swap=%s\nip_forward=%s\nSystemdCgroup=%s\n' "$sw" "$fw" "$cg" > prereqs.txt
  else printf 'swap=off\nip_forward=1\nSystemdCgroup=true\n' > prereqs.txt; fi; }
# 48 endpoint inventory from the API
solve_48() { kubectl -n kube-system get cm kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | sed -n 's/^ *controlPlaneEndpoint: *//p' > endpoint.txt
             kubectl -n kube-system get pods -l component=etcd --no-headers | wc -l | tr -d ' ' > etcd-count.txt; }
# 49 CSI drivers (none in the sandbox, so the sorted list is empty)
solve_49() { kubectl get csidrivers -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' | sort > csi.txt; }

# 50 DaemonSet with init container
solve_50() { kubectl -n $NS apply -f - <<EOF
apiVersion: apps/v1
kind: DaemonSet
metadata: {name: node-agent}
spec:
  selector: {matchLabels: {app: node-agent}}
  template:
    metadata: {labels: {app: node-agent}}
    spec:
      tolerations: [{key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}]
      initContainers: [{name: prep, image: "busybox:1.36", command: [sh, -c, "touch /work/ready"], volumeMounts: [{name: work, mountPath: /work}]}]
      containers: [{name: agent, image: "busybox:1.36", command: [sleep, "86400"], volumeMounts: [{name: work, mountPath: /work}]}]
      volumes: [{name: work, emptyDir: {}}]
EOF
}
# 51 operator chart with a CRD, then a custom resource
solve_51() { helm install backup-operator ./operator -n $NS && kubectl wait --for=condition=Established crd/backups.$GROUP --timeout=60s
  kubectl -n $NS apply -f - <<EOF
apiVersion: $GROUP/v1
kind: Backup
metadata: {name: nightly}
spec: {schedule: "0 2 * * *"}
EOF
}
# 52 CoreDNS rewrite before the kubernetes plugin
solve_52() { cf=$(kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | sed "s|^\( *\)kubernetes |\1rewrite name exact legacy.$NS.svc.cluster.local api.$NS.svc.cluster.local\n\1kubernetes |")
  kubectl -n kube-system create cm coredns --from-literal=Corefile="$cf" --dry-run=client -o yaml | kubectl replace -f -
  [ -n "$RUNTIME" ] && { kubectl -n kube-system rollout restart deploy/coredns; kubectl -n kube-system rollout status deploy/coredns --timeout=120s; }; true; }
# 53 / 54 join commands. Real kubeadm over the ssh shim in runtime mode; in the API-only sandbox the Secrets kubeadm would create are made by hand
ca_hash() { kubectl -n kube-public get cm cluster-info -o jsonpath='{.data.kubeconfig}' | awk '/certificate-authority-data/{print $2}' | base64 -d | openssl x509 -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 | awk '{print $NF}'; }
fake_token() { local id sec; id=$(openssl rand -hex 3); sec=$(openssl rand -hex 8)
  kubectl -n kube-system apply -f - >/dev/null <<EOF
apiVersion: v1
kind: Secret
metadata: {name: bootstrap-token-$id, namespace: kube-system}
type: bootstrap.kubernetes.io/token
stringData: {token-id: "$id", token-secret: "$sec", expiration: "$(date -u -d '+2 hours' +%Y-%m-%dT%H:%M:%SZ)", usage-bootstrap-authentication: "true", usage-bootstrap-signing: "true"}
EOF
  echo "$id.$sec"; }
solve_53() { if [ -n "$RUNTIME" ]; then $HCP "sudo kubeadm token create --ttl 2h --print-join-command" > join.txt
  else echo "kubeadm join lab-api.example:6443 --token $(fake_token) --discovery-token-ca-cert-hash sha256:$(ca_hash)" > join.txt; fi; }
solve_54() { if [ -n "$RUNTIME" ]; then key=$($HCP "sudo kubeadm init phase upload-certs --upload-certs" | tail -1)
    $HCP "sudo kubeadm token create --ttl 2h --print-join-command --certificate-key $key" > join-cp.txt
  else key=$(openssl rand -hex 32); kubectl -n kube-system create secret generic kubeadm-certs --from-literal=placeholder=x >/dev/null
    echo "kubeadm join lab-api.example:6443 --token $(fake_token) --discovery-token-ca-cert-hash sha256:$(ca_hash) --control-plane --certificate-key $key" > join-cp.txt; fi; }

# 55 runtime package and kernel settings: both outcomes need ssh to the worker, so only the kind job proves them (the sandbox reports SKIP).
# kind nodes are Debian with a containerd built from source, so the package's containerd dependency is not met there: --force-depends.
solve_55() { if [ -n "$RUNTIME" ]; then
  ./prepare.sh
  $HW "cd; sudo dpkg -i --force-depends cri-dockerd.deb"
  $HW "printf 'net.bridge.bridge-nf-call-iptables = 1\nnet.ipv6.conf.all.forwarding = 1\nnet.ipv4.ip_forward = 1\n' | sudo tee /etc/sysctl.d/99-runtime-$NS.conf >/dev/null; sudo sysctl -p /etc/sysctl.d/99-runtime-$NS.conf"
  fi; }

# 56 PriorityClass with twice the value of mid-<ns>, no preemption
solve_56() { kubectl create priorityclass "urgent-$NS" --value=10000 --preemption-policy=Never
             kubectl -n $NS patch deploy api -p '{"spec":{"template":{"spec":{"priorityClassName":"urgent-'"$NS"'"}}}}'; }
# 57 native sidecar that prints a log file
solve_57() { kubectl -n $NS patch deploy ledger -p '{"spec":{"template":{"spec":{"volumes":[{"name":"logs","emptyDir":{}}],
  "containers":[{"name":"app","volumeMounts":[{"name":"logs","mountPath":"/var/log/ledger"}]}],
  "initContainers":[{"name":"shipper","image":"busybox:1.36","restartPolicy":"Always","command":["sh","-c","tail -F /var/log/ledger/ledger.log"],"volumeMounts":[{"name":"logs","mountPath":"/var/log/ledger"}]}]}}}}'; }
# 58 HPA scale-down behavior
solve_58() { kubectl -n $NS patch hpa api --type=merge -p '{"spec":{"behavior":{"scaleDown":{"stabilizationWindowSeconds":120,"policies":[{"type":"Pods","value":1,"periodSeconds":60}]}}}}'; }
# 59 weighted HTTPRoute
solve_59() { kubectl -n $NS apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: front}
spec:
  gatewayClassName: lab
  listeners: [{name: http, protocol: HTTP, port: 80}]
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: split}
spec:
  parentRefs: [{name: front}]
  hostnames: [split-$NS.cka.test]
  rules:
  - backendRefs:
    - {name: api, port: 80, weight: 80}
    - {name: api-v2, port: 80, weight: 20}
EOF
}
# 60 TLS Secret and Ingress
solve_60() { kubectl -n $NS create secret tls web-tls --cert=tls.crt --key=tls.key
             kubectl -n $NS create ingress secure --class=lab --rule="tls-$NS.cka.test/*=api:80,tls=web-tls"; }
# 61 claim with the wrong access mode: delete and create again (the finalizer needs a controller, which the sandbox lacks)
solve_61() { kubectl -n $NS delete pvc reports --wait=false
  [ -n "$RUNTIME" ] || kubectl -n $NS patch pvc reports --type=merge -p '{"metadata":{"finalizers":null}}'
  kubectl -n $NS wait --for=delete pvc/reports --timeout=30s
  kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: reports}
spec: {accessModes: [ReadWriteOnce], storageClassName: manual-$NS, resources: {requests: {storage: 64Mi}}}
EOF
}
# 62 projected volume
solve_62() { kubectl -n $NS apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata: {name: bundle}
spec:
  containers:
  - name: bundle
    image: busybox:1.36
    command: [sleep, "86400"]
    volumeMounts: [{name: all, mountPath: /etc/bundle, readOnly: true}]
  volumes:
  - name: all
    projected:
      sources:
      - configMap: {name: bundle-config}
      - secret: {name: bundle-secret, items: [{key: password, path: private/password}]}
EOF
}
# 63 wrong CA path in the kubelet configuration
solve_63() { if [ -n "$RUNTIME" ]; then $HW "sudo sed -i 's#cluster-ca.crt#ca.crt#' /var/lib/kubelet/config.yaml; sudo systemctl reset-failed kubelet; sudo systemctl restart kubelet"; else echo n1 > node.txt; fi; }
# 64 ephemeral debug container
solve_64() { kubectl -n $NS debug sealed --image=busybox:1.36 --target=app -c probe -- sleep 3600
  if [ -n "$RUNTIME" ]; then
    for _ in $(seq 1 24); do kubectl -n $NS exec sealed -c probe -- ps > procs.txt 2>/dev/null && break; sleep 5; done
  else echo '    1 65535     0:00 /pause' > procs.txt; fi; }

if [ -n "$RUNTIME" ]; then
  # faults live in break.sh; inject them, then wait for the worker to be reported NotReady. 63 and 41 break the kubelet of the
  # same worker (the app never draws both), so 63 goes first here and is repaired before the tasks that need that worker.
  for id in 63 41 42; do NS=$(ns "$id"); export NS GROUP; ( cd "$R/$NS" && ./break.sh ) || echo "break $id failed" >&2; done
  for _ in $(seq 1 30); do grep -q NotReady <<<"$(kubectl get nodes --no-headers)" && break; sleep 5; done
fi
before="$(run_checks)"
for id in 63 $(seq 0 $(( N - 1 ))); do
  NS=$(ns "$id"); export NS GROUP
  if declare -F "solve_$id" >/dev/null; then ( cd "$R/$NS" && "solve_$id" ) >"$PWD/$R/solve-$id.log" 2>&1 || { echo "solve_$id exited non-zero" >&2; tail -5 "$PWD/$R/solve-$id.log" >&2; }; fi
done
after="$(run_checks)"
if [ -n "$RUNTIME" ]; then  # controllers need time: re-run until nothing fails, or the failing set stops changing
  failing() { echo "$1" | awk -v u="$UNPROVEN" 'BEGIN{n=split(u,a,",");for(i=1;i<=n;i++)k[a[i]]=1} / FAIL /{if(!(($2+0)"."$4 in k))print $2"."$4}'; }
  prev=""; same=0
  for _ in $(seq 1 12); do
    cur="$(failing "$after")"
    [ -z "$cur" ] && break
    if [ "$cur" = "$prev" ]; then same=$((same + 1)); [ "$same" -ge 3 ] && break; else same=0; fi
    prev="$cur"; sleep 15; after="$(run_checks)"
  done
fi
python3 -I - "$before" "$after" "$UNPROVEN" <<'PY'
import sys,re
def parse(t): return {(int(m[1]),int(m[2])):(m[3],m[4]) for m in (re.match(r'task (\d+) outcome (\d) (\S+)\s+(.*)',l) for l in t.splitlines()) if m}
b,a=parse(sys.argv[1]),parse(sys.argv[2]); unproven=set(x for x in sys.argv[3].split(',') if x)
good=skip=rtonly=bad=unp=0; notes=[]
for k in sorted(a):
    t=b[k][1]; pre,post=b[k][0],a[k][0]
    if post=='SKIP': skip+=1; notes.append(f"SKIP     task {k[0]:02d}.{k[1]} {t} (needs ssh)")
    elif pre=='FAIL' and post in('PASS','PASS-STATIC'): good+=1
    elif f'{k[0]}.{k[1]}' in unproven: unp+=1; notes.append(f"UNPROVEN task {k[0]:02d}.{k[1]} {t} (needs a controller the kind job does not install): before={pre} after={post}")
    elif pre=='PASS-STATIC' and post=='PASS-STATIC': rtonly+=1; notes.append(f"RUNTIME  task {k[0]:02d}.{k[1]} {t} (only runtime clauses; untestable without Pods)")
    else: bad+=1; notes.append(f"PROBLEM  task {k[0]:02d}.{k[1]} {t}: before={pre} after={post}")
print("\n".join(notes))
print(f"---- outcomes: {len(a)}  verified FAIL->PASS: {good}  runtime-only: {rtonly}  skipped (ssh): {skip}  unproven (no controller): {unp}  problems: {bad}")
sys.exit(1 if bad else 0)
PY
