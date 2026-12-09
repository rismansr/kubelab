#!/usr/bin/env bash
# Starts a throw-away API-only Kubernetes (etcd + kube-apiserver, RBAC on) and installs the fixtures the harness expects:
# two fake Ready nodes (n1, n2), a default StorageClass "standard", Gateway API CRDs + GatewayClass "lab",
# a kube-dns Service and a coredns ConfigMap. No kubelet, scheduler or controllers run.
# Usage: TOOLS=/dir/with/etcd,kube-apiserver,kubectl WORK=/some/empty/dir bash sandbox.sh   (prints the kubeconfig path)
set -euo pipefail
TOOLS="${TOOLS:?directory containing etcd, kube-apiserver, kubectl}"; WORK="${WORK:?empty work directory}"
pkill -9 -f "$TOOLS/kube-apiserver" 2>/dev/null || true; pkill -9 -f "$TOOLS/etcd" 2>/dev/null || true
for _ in $(seq 1 20); do pgrep -f "$TOOLS/(kube-apiserver|etcd)" >/dev/null || break; sleep 0.5; done
rm -rf "$WORK/live"; mkdir -p "$WORK/live/etcd" "$WORK/live/certs"; cd "$WORK/live"
openssl genrsa -out certs/sa.key 2048 2>/dev/null; openssl rsa -in certs/sa.key -pubout -out certs/sa.pub 2>/dev/null
echo 'admintoken,admin,admin-uid,"system:masters"' > tokens.csv
nohup "$TOOLS/etcd" --data-dir etcd --listen-client-urls http://127.0.0.1:2379 --advertise-client-urls http://127.0.0.1:2379 --listen-peer-urls http://127.0.0.1:2380 > etcd.log 2>&1 &
sleep 4
nohup "$TOOLS/kube-apiserver" --etcd-servers=http://127.0.0.1:2379 --secure-port=6443 --bind-address=127.0.0.1 --cert-dir=certs \
  --service-account-issuer=https://kubernetes.default.svc --service-account-key-file=certs/sa.pub --service-account-signing-key-file=certs/sa.key \
  --token-auth-file=tokens.csv --authorization-mode=RBAC --service-cluster-ip-range=10.96.0.0/16 --disable-admission-plugins=ServiceAccount > apiserver.log 2>&1 &
cat > kubeconfig <<KC
apiVersion: v1
kind: Config
clusters: [{name: lab, cluster: {server: "https://127.0.0.1:6443", insecure-skip-tls-verify: true}}]
users: [{name: admin, user: {token: admintoken}}]
contexts: [{name: lab, context: {cluster: lab, user: admin}}]
current-context: lab
KC
export PATH="$TOOLS:$PATH" KUBECONFIG="$PWD/kubeconfig"
for _ in $(seq 1 40); do kubectl get --raw=/readyz >/dev/null 2>&1 && break; sleep 2; done
for r in gateways gatewayclasses httproutes; do
  curl -fsS -m 40 "https://raw.githubusercontent.com/kubernetes-sigs/gateway-api/v1.4.0/config/crd/standard/gateway.networking.k8s.io_$r.yaml" -o "gw-$r.yaml"; done
kubectl apply --server-side -f gw-gateways.yaml -f gw-gatewayclasses.yaml -f gw-httproutes.yaml >/dev/null
kubectl wait --for=condition=Established crd/gateways.gateway.networking.k8s.io crd/gatewayclasses.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io --timeout=30s >/dev/null
for n in n1 n2; do
  printf 'apiVersion: v1\nkind: Node\nmetadata: {name: %s, labels: {kubernetes.io/hostname: %s}}\n' "$n" "$n" | kubectl apply -f - >/dev/null
  kubectl patch node "$n" --subresource=status --type=merge -p '{"status":{"nodeInfo":{"containerRuntimeVersion":"containerd://2.1.0"},"conditions":[{"type":"Ready","status":"True","lastHeartbeatTime":"2026-12-09T00:00:00Z","lastTransitionTime":"2026-12-09T00:00:00Z","reason":"x","message":"x"}]}}' >/dev/null
done
kubectl apply -f - >/dev/null <<'YAML'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: {name: standard, annotations: {storageclass.kubernetes.io/is-default-class: "true"}}
provisioner: example.com/fake
parameters: {type: fast, replication: "2"}
---
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata: {name: lab}
spec: {controllerName: example.com/gateway}
---
apiVersion: v1
kind: Service
metadata: {name: kube-dns, namespace: kube-system}
spec: {clusterIP: 10.96.0.10, ports: [{port: 53, protocol: UDP, name: dns}], selector: {k8s-app: kube-dns}}
---
apiVersion: v1
kind: ConfigMap
metadata: {name: kubeadm-config, namespace: kube-system}
data:
  ClusterConfiguration: |
    apiVersion: kubeadm.k8s.io/v1beta4
    kind: ClusterConfiguration
    controlPlaneEndpoint: lab-api.example:6443
---
apiVersion: v1
kind: ConfigMap
metadata: {name: coredns, namespace: kube-system}
data:
  Corefile: |
    .:53 {
        errors
        kubernetes cluster.local in-addr.arpa ip6.arpa
        forward . /etc/resolv.conf
        cache 30
    }
YAML
# cluster-info with a real CA certificate, as kubeadm publishes it (the join-command tasks compare the CA hash)
openssl req -x509 -newkey rsa:2048 -nodes -keyout certs/lab-ca.key -out certs/lab-ca.crt -subj "/CN=lab-ca" -days 30 2>/dev/null
printf 'apiVersion: v1\nkind: Config\nclusters:\n- cluster:\n    certificate-authority-data: %s\n    server: https://lab-api.example:6443\n  name: ""\n' "$(base64 -w0 certs/lab-ca.crt)" > cluster-info.kubeconfig
kubectl -n kube-public create configmap cluster-info --from-file=kubeconfig=cluster-info.kubeconfig >/dev/null
echo "$PWD/kubeconfig"
