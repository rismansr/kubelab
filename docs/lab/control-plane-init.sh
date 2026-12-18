#!/usr/bin/env bash
# Run as root on the control-plane VM, after node-prep.sh. Creates the cluster and prints the join command.
#   sudo ADVERTISE_ADDRESS=192.168.64.10 bash control-plane-init.sh
# ADVERTISE_ADDRESS defaults to the address of the default route interface.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root: sudo bash $0" >&2; exit 1; }
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=versions.env
. "$here/versions.env"

ADVERTISE_ADDRESS="${ADVERTISE_ADDRESS:-$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')}"
[ -n "$ADVERTISE_ADDRESS" ] || { echo "Could not detect the node IP; set ADVERTISE_ADDRESS" >&2; exit 1; }

if [ ! -f /etc/kubernetes/admin.conf ]; then
  cat > /root/kubeadm-init.yaml <<YAML
apiVersion: kubeadm.k8s.io/v1beta4
kind: InitConfiguration
localAPIEndpoint:
  advertiseAddress: ${ADVERTISE_ADDRESS}
  bindPort: 6443
nodeRegistration:
  criSocket: unix:///run/containerd/containerd.sock
---
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
networking:
  podSubnet: ${POD_CIDR}
  serviceSubnet: ${SERVICE_CIDR}
apiServer:
  certSANs:
    - ${ADVERTISE_ADDRESS}
YAML
  kubeadm init --config /root/kubeadm-init.yaml
fi

# etcdctl and etcdutl for the etcd backup lessons and the mock exam's etcd task. kubeadm runs etcd in a
# container and installs no client on the host. Skipped when the right version is already there.
if ! grep -q "${ETCD_VERSION#v}" <<<"$(etcdutl version 2>/dev/null || true)"; then
  etcd_tmp="$(mktemp -d)"
  etcd_tar="etcd-${ETCD_VERSION}-linux-amd64.tar.gz"
  etcd_url="https://github.com/etcd-io/etcd/releases/download/${ETCD_VERSION}"
  curl -fsSL "$etcd_url/$etcd_tar" -o "$etcd_tmp/$etcd_tar"
  curl -fsSL "$etcd_url/SHA256SUMS" -o "$etcd_tmp/SHA256SUMS"
  (cd "$etcd_tmp" && grep " ${etcd_tar}\$" SHA256SUMS | sha256sum -c -)
  tar -xzf "$etcd_tmp/$etcd_tar" -C /usr/local/bin --strip-components=1 --wildcards '*/etcdctl' '*/etcdutl'
  rm -rf "$etcd_tmp"
fi

# kubectl for the login user that ran sudo (and for root)
for h in /root "$(getent passwd "${SUDO_USER:-root}" | cut -d: -f6)"; do
  mkdir -p "$h/.kube"
  cp -f /etc/kubernetes/admin.conf "$h/.kube/config"
  [ -n "${SUDO_USER:-}" ] && [ "$h" != /root ] && chown -R "$SUDO_USER": "$h/.kube"
done

echo
echo "== join command for the workers (run it with sudo on each worker, valid 24h):"
kubeadm token create --print-join-command
echo
echo "== copy the kubeconfig to your workstation, e.g.:"
echo "   scp ${SUDO_USER:-root}@${ADVERTISE_ADDRESS}:.kube/config ./kubeconfig-lab"
