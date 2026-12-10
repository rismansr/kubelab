#!/usr/bin/env bash
# Install what the mock exam asks for, from your workstation (or the control plane):
#   Calico (enforces NetworkPolicy), Metrics Server, local-path default StorageClass,
#   Gateway API CRDs, and Traefik serving IngressClass "lab" and GatewayClass "lab".
# Needs kubectl, helm 3.x and curl, and KUBECONFIG pointing at the lab cluster.
#   KUBECONFIG=./kubeconfig-lab bash addons.sh
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=versions.env
. "$here/versions.env"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

echo "== Calico $CALICO_VERSION (pod CIDR $POD_CIDR)"
curl -fsSL "https://raw.githubusercontent.com/projectcalico/calico/${CALICO_VERSION}/manifests/calico.yaml" -o "$tmp/calico.yaml"
# the manifest ships the pool CIDR commented out (192.168.0.0/16); set it to the kubeadm podSubnet
sed -i -e 's|^\( *\)# - name: CALICO_IPV4POOL_CIDR|\1- name: CALICO_IPV4POOL_CIDR|' \
       -e "s|^\( *\)#   value: \"192.168.0.0/16\"|\1  value: \"${POD_CIDR}\"|" "$tmp/calico.yaml"
grep -q "value: \"${POD_CIDR}\"" "$tmp/calico.yaml" || { echo "Could not set CALICO_IPV4POOL_CIDR" >&2; exit 1; }
kubectl apply -f "$tmp/calico.yaml"
kubectl -n kube-system rollout status ds/calico-node --timeout=300s

echo "== Metrics Server $METRICS_SERVER_VERSION"
kubectl apply -f "https://github.com/kubernetes-sigs/metrics-server/releases/download/${METRICS_SERVER_VERSION}/components.yaml"
kubectl -n kube-system patch deploy metrics-server --type=json \
  -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

echo "== default StorageClass (local-path $LOCAL_PATH_VERSION)"
kubectl apply -f "https://raw.githubusercontent.com/rancher/local-path-provisioner/${LOCAL_PATH_VERSION}/deploy/local-path-storage.yaml"
kubectl patch storageclass local-path -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'

echo "== Gateway API CRDs $GATEWAY_API_VERSION"
kubectl apply -f "https://github.com/kubernetes-sigs/gateway-api/releases/download/${GATEWAY_API_VERSION}/standard-install.yaml"

echo "== Traefik (chart $TRAEFIK_CHART_VERSION): IngressClass lab + GatewayClass lab"
helm repo add traefik https://traefik.github.io/charts >/dev/null
helm repo update traefik >/dev/null
# The Service is NodePort (no load balancer), so give Gateways a status address by hand: the first worker's IP.
GATEWAY_IP="${GATEWAY_IP:-$(kubectl get nodes -l '!node-role.kubernetes.io/control-plane' -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')}"
helm upgrade --install traefik traefik/traefik --version "$TRAEFIK_CHART_VERSION" \
  --namespace traefik --create-namespace -f "$here/traefik-values.yaml" \
  --set "providers.kubernetesGateway.statusAddress.ip=${GATEWAY_IP}" \
  --set providers.kubernetesGateway.statusAddress.service.enabled=false \
  --wait --timeout 5m
kubectl apply -f - <<'YAML'
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: lab
spec:
  controllerName: traefik.io/gateway-controller
YAML

echo "== status"
kubectl get nodes -o wide
kubectl get ingressclass,gatewayclass,storageclass
