#!/usr/bin/env bash
# Prepare ONE Ubuntu 22.04/24.04 VM to become a kubeadm node: swap off, kernel modules,
# sysctl, containerd (systemd cgroup driver), kubelet/kubeadm/kubectl from pkgs.k8s.io.
# Run it as root (sudo) on every node, control plane and workers. Safe to re-run.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root: sudo bash $0" >&2; exit 1; }
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=versions.env
. "$here/versions.env"

export DEBIAN_FRONTEND=noninteractive

echo "== swap off (now and after reboot)"
swapoff -a
sed -ri 's@^([^#].*[[:space:]]swap[[:space:]].*)$@# \1@' /etc/fstab

echo "== kernel modules and sysctl"
printf 'overlay\nbr_netfilter\n' > /etc/modules-load.d/k8s.conf
modprobe overlay
modprobe br_netfilter
printf 'net.bridge.bridge-nf-call-iptables = 1\nnet.bridge.bridge-nf-call-ip6tables = 1\nnet.ipv4.ip_forward = 1\n' > /etc/sysctl.d/99-k8s.conf
sysctl --system >/dev/null

echo "== packages"
apt-get update -qq
apt-get install -y -qq apt-transport-https ca-certificates curl gnupg containerd

echo "== containerd: systemd cgroup driver"
mkdir -p /etc/containerd
containerd config default > /etc/containerd/config.toml
sed -i 's/SystemdCgroup = false/SystemdCgroup = true/' /etc/containerd/config.toml
grep -q 'SystemdCgroup = true' /etc/containerd/config.toml
systemctl enable containerd >/dev/null 2>&1
systemctl restart containerd

echo "== kubeadm, kubelet, kubectl ($K8S_MINOR)"
install -d -m 755 /etc/apt/keyrings
curl -fsSL "https://pkgs.k8s.io/core:/stable:/${K8S_MINOR}/deb/Release.key" | gpg --dearmor --yes -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
chmod 644 /etc/apt/keyrings/kubernetes-apt-keyring.gpg
echo "deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/${K8S_MINOR}/deb/ /" > /etc/apt/sources.list.d/kubernetes.list
apt-get update -qq
apt-mark unhold kubelet kubeadm kubectl cri-tools >/dev/null 2>&1 || true
# cri-tools gives crictl, which the lessons use on the nodes; kubeadm 1.37 no longer pulls it in
apt-get install -y -qq kubelet kubeadm kubectl cri-tools
apt-mark hold kubelet kubeadm kubectl cri-tools
systemctl enable kubelet >/dev/null 2>&1

# point crictl at containerd
printf 'runtime-endpoint: unix:///run/containerd/containerd.sock\n' > /etc/crictl.yaml

echo "== done: $(hostname) $(kubeadm version -o short)"
