# Build the practice lab

KubeLab does not ship a cluster. The lesson commands and the mock exam need a **kubeadm cluster of
three VMs** that you reach over `ssh` with `sudo`. This guide gives the sizes, then two ways to
create the VMs and one shared way to build the cluster. All files are in [`docs/lab/`](lab/).

> **Status.** The scripts, the playbook and the Helm values were linted and rendered offline
> (`shellcheck`, `ansible-playbook --syntax-check`, `ansible-lint`, `helm template`, and a check that the
> Calico edit applies). **They were not run on real VMs**; the first run is yours. Anything that goes
> wrong is most likely in [Troubleshooting](#troubleshooting). The repo's own end-to-end proof is the
> kind cluster in CI (`.github/workflows/verify.yml`), not these VMs.

## 1. Sizing

| VM | Role | vCPU | RAM | Disk | Notes |
| --- | --- | --- | --- | --- | --- |
| `cp1` | control plane + etcd | 2 | 4 GB | 20 GB | kubeadm needs at least 2 vCPU and 2 GB; the extra RAM is for Calico, Metrics Server and Traefik |
| `w1` | worker | 2 | 2 GB | 20 GB | |
| `w2` | worker | 2 | 2 GB | 20 GB | two schedulable workers are needed for the drain and taint tasks |

Total: **6 vCPU, 8 GB RAM, 60 GB disk**. For the kubeadm install, upgrade and HA practice the lessons
suggest a separate set of VMs; add a fourth VM (2 vCPU, 2 GB) for that and keep it out of the inventory.

Every VM needs:

- Ubuntu **22.04 or 24.04** (the scripts use `apt`), a unique hostname, and a static or reserved private IP
- outbound internet (`pkgs.k8s.io`, `registry.k8s.io`, `github.com`, `raw.githubusercontent.com`, `traefik.github.io`)
- a user with **SSH key login and passwordless `sudo`** (the exam checks run `ssh <node> 'sudo ...'`)
- swap off (the scripts do it), and no other container runtime fighting `containerd`

Network: put the VMs on one private network and **allow all traffic between them**; expose only TCP 22
(and 6443 if you run `kubectl` from outside that network). If you must restrict, the per-node ports are in the
[Kubernetes ports list](https://kubernetes.io/docs/reference/networking/ports-and-protocols/), plus Calico's
IP-in-IP (IP protocol 4) between nodes.

## 2. Create the VMs

### Option A: Multipass (one command)

Needs [Multipass](https://multipass.run), an SSH key (`~/.ssh/id_ed25519.pub` or `id_rsa.pub`), `python3` and Ansible.

```bash
cd docs/lab
bash multipass-up.sh        # creates cp1, w1, w2 (Ubuntu 24.04) and writes ansible/inventory.ini
```

Change sizes with `CP_CPUS`, `CP_MEM`, `W_CPUS`, `W_MEM`, `DISK`. Delete the lab with `bash multipass-up.sh destroy`.
Continue at [3A](#3a-with-ansible-recommended).

### Option B: VMs you provision yourself (manual)

Use any hypervisor or cloud: Hyper-V, VirtualBox, VMware, KVM/libvirt, Proxmox, or Azure.

1. Create three VMs from the Ubuntu 22.04 or 24.04 server image with the sizes in the table.
2. Put them on one private network and note each private IP.
3. Create the login user (Azure and most cloud images give you `azureuser` or `ubuntu` with passwordless `sudo`). On a hand-made VM:
   ```bash
   sudo useradd -m -s /bin/bash -G sudo lab
   echo 'lab ALL=(ALL) NOPASSWD:ALL' | sudo tee /etc/sudoers.d/lab
   sudo install -d -m 700 -o lab -g lab /home/lab/.ssh
   # append your public key to /home/lab/.ssh/authorized_keys
   ```
4. Set the hostname on each VM (`sudo hostnamectl set-hostname cp1`, `w1`, `w2`).
5. From your workstation check `ssh lab@<ip> 'sudo -n true && echo ok'` for all three.

On Azure: put the three VMs in one VNet and subnet (a size with 2 vCPU such as `Standard_B2s` meets the
minimum), use private IPs, and note that **Azure does not carry IP-in-IP**, which Calico uses by default.
Run the lab on a hypervisor, or switch Calico to VXLAN first (see the
[Calico docs](https://docs.tigera.io/calico/latest/networking/configuring/vxlan-ipip)); `addons.sh` does not do this for you.

Then pick **3A** (Ansible, from your workstation) or **3B** (shell scripts on each VM, no Ansible).

## 3. Build the cluster

Both paths run the same two scripts, `docs/lab/node-prep.sh` (swap off, `overlay` and `br_netfilter`,
`ip_forward`, containerd with the systemd cgroup driver, kubeadm/kubelet/kubectl and `crictl` held at the chosen minor) and
`docs/lab/control-plane-init.sh` (`kubeadm init` with pod CIDR `10.244.0.0/16`, the same value the mock exam's bootstrap task uses; then `etcdctl` and `etcdutl` at `ETCD_VERSION`, checked against the release checksums, for the etcd backup task).

### 3A. With Ansible (recommended)

```bash
cd docs/lab/ansible
# Option B only: cp inventory.example.ini inventory.ini and put your IPs, user and key in it
ansible-playbook site.yml
```

This prepares all nodes, runs `kubeadm init` on `cp1`, joins `w1` and `w2`, and downloads the kubeconfig to
`docs/lab/kubeconfig-lab`. Re-running is safe. To practise the upgrade task, install the previous minor:
`ansible-playbook site.yml -e k8s_minor=v1.36`.

### 3B. Without Ansible

On **every** VM (copy `docs/lab/` there, for example with `scp -r docs/lab lab@<ip>:`):

```bash
sudo bash lab/node-prep.sh
```

On `cp1` only:

```bash
sudo ADVERTISE_ADDRESS=<cp1-private-ip> bash lab/control-plane-init.sh
```

It prints a `kubeadm join ...` line. Run that line with `sudo` on `w1` and `w2`. Then copy the kubeconfig to your workstation:

```bash
scp lab@<cp1-private-ip>:.kube/config docs/lab/kubeconfig-lab
```

If `kubectl` on your workstation cannot reach the API server, check that port 6443 on `cp1` is reachable and that
the kubeconfig `server:` address is the IP you passed as `ADVERTISE_ADDRESS`.

## 4. Install the add-ons the exam needs

From your workstation (needs `kubectl`, `helm` 3.x, `curl`):

```bash
cd docs/lab
KUBECONFIG=$PWD/kubeconfig-lab bash addons.sh
```

| Add-on | Version | Why the mock exam needs it |
| --- | --- | --- |
| Calico | v3.30.0 (same as CI) | CNI that enforces NetworkPolicy; nodes stay `NotReady` without a CNI |
| Metrics Server | v0.7.2 (same as CI) | `kubectl top`, HPA, "busiest Pod" task |
| local-path-provisioner | v0.0.37 | default StorageClass for the PVC and retention tasks |
| Gateway API CRDs | v1.6.3 | `Gateway`, `HTTPRoute` |
| Traefik (Helm chart 43.1.0) | | serves **IngressClass `lab`** and, with the `GatewayClass lab` the script creates, **GatewayClass `lab`** |

Versions are in `docs/lab/versions.env` and can be overridden from the environment. Traefik is a lab choice:
the exam only asks for *a* controller with these class names, and Traefik covers Ingress and Gateway API in one install.
It listens on NodePorts `30080` (HTTP) and `30443` (HTTPS) on every node.

## 5. Check the lab and connect it to KubeLab

```bash
export KUBECONFIG=$PWD/docs/lab/kubeconfig-lab
kubectl get nodes                                   # 3 nodes Ready
kubectl get ingressclass,gatewayclass,storageclass  # lab, lab (Accepted True), local-path (default)
kubectl top nodes                                   # works after about a minute
kubectl config current-context                      # kubernetes-admin@kubernetes  <- the LAB_CONTEXT
ssh lab@<cp1-ip> 'sudo etcdutl version && sudo crictl ps'   # the etcd tools and crictl on the node
```

For the full exam, tick **My lab has ssh and sudo access** in KubeLab and run the setup and check scripts with
your context and two ssh commands, for example:

```bash
bash cka-test0001-setup.sh kubernetes-admin@kubernetes 'ssh lab@<cp1-ip>' 'ssh lab@<w1-ip>'
```

Work from the directory the setup ran in, as the app says. Multipass users use `ubuntu@<ip>` (`multipass list` shows the IPs).

Requirement-to-lab map (the same list the app shows on the exam prepare screen):

| App requirement | Provided by |
| --- | --- |
| ssh and sudo to a control plane and a worker | the three VMs |
| `etcdctl` and `etcdutl` on the control-plane node (etcd backup task) | `control-plane-init.sh` |
| At least two schedulable workers | `w1`, `w2` |
| CNI that enforces NetworkPolicy | Calico |
| Metrics Server | `addons.sh` |
| IngressClass `lab` | Traefik |
| Gateway API and GatewayClass `lab` | CRDs + Traefik + the `lab` GatewayClass |
| Default StorageClass with a provisioner | local-path |
| Helm 3 or 4, local `kubeadm` binary | your workstation (`helm`); `kubeadm` is on every node, install it on your workstation too for the bootstrap-plan task |
| Permission to create CRDs and StorageClasses | the admin kubeconfig |

## 6. Reset, snapshot, tear down

- **Snapshot the VMs** right after step 4 (Hyper-V checkpoint, `virsh snapshot-create-as`, cloud disk snapshot; Multipass `multipass snapshot cp1`, `w1`, `w2` while stopped). Restoring is faster than rebuilding between exams.
- Exam leftovers: the app's cleanup script removes the task namespaces.
- Rebuild from scratch: Multipass `bash docs/lab/multipass-up.sh destroy`; hand-made VMs, run `sudo kubeadm reset -f` on each node, then repeat step 3.

## 7. Practice the install steps (optional)

The exam hosts are kubeadm clusters that were built for you, and the mock exams assume the same. The curriculum still lists
preparing the infrastructure, creating a cluster with kubeadm and installing a CNI, and some tasks start from a node or cluster that is
not finished (candidates report installing a package and kernel settings, or a CNI on a cluster that has none; the exam is under NDA,
so treat that as something to practise, not a confirmed list). To practise those steps on the same three VMs, **snapshot all three
VMs together at each stage** and roll back between sessions:

| Stage | Take the snapshot | The VMs hold | Practise (lesson) |
| --- | --- | --- | --- |
| `s0-bare` | after step 2 | Ubuntu and the login user, nothing Kubernetes | node preparation: swap, `overlay` and `br_netfilter`, sysctl, containerd with `SystemdCgroup`, the kubeadm packages (Node prerequisites for kubeadm) |
| `s1-prepped` | after `node-prep.sh` on every node (path 3B) | containerd and the held kubeadm packages, no cluster | `kubeadm init`, `kubeadm join` (Node preparation & kubeadm init/join) |
| `s2-nocni` | after `ansible-playbook site.yml` (3A), or after `control-plane-init.sh` and both joins (3B), **before** `addons.sh` | a cluster whose nodes are `NotReady` | install a CNI that enforces NetworkPolicy and verify it (CNI, CSI & CRI) |
| `s3-exam` | after step 4 | the full lab | the mock exams |

Check each stage before you snapshot it:

```bash
# s0-bare / s1-prepped: no cluster yet
ssh lab@<cp1-ip> 'command -v containerd; command -v kubeadm; ls /etc/kubernetes/admin.conf'   # s0: nothing; s1: both binaries, no admin.conf
# s2-nocni
kubectl get nodes                                  # 3 nodes, all NotReady
kubectl -n kube-system get pods | grep -E 'calico|flannel'   # nothing
# s3-exam: step 5 above
```

Snapshots are taken with the VMs shut down, so every stage starts from a clean boot. A snapshot pins the Kubernetes version and the
certificates that kubeadm made (valid for one year), so rebuild the stages after a version bump. A practice stage must not be finished
by a later `ansible-playbook` or `addons.sh` run: roll back to `s3-exam` before a mock exam. The Ansible path always runs prep, init and
join together, so use the shell scripts (3B) when you want the `s1-prepped` stage.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Nodes `NotReady` | Calico not installed yet (`addons.sh`), or `kubectl -n kube-system get pods` shows `calico-node` failing; IP protocol 4 blocked between nodes |
| `kubeadm init` preflight fails on swap, `br_netfilter` or CRI | rerun `node-prep.sh`; `swapon --show` must print nothing |
| Pods restart repeatedly | `grep SystemdCgroup /etc/containerd/config.toml` must say `true` |
| `kubectl top` says metrics not available | wait about a minute; `kubectl -n kube-system logs deploy/metrics-server` |
| Gateway not `Programmed` | the listener port must be 80 (Traefik's `web` entry point). The script sets the Gateway status address to the first worker's IP; check `kubectl get gateway -A` and `kubectl -n traefik logs deploy/traefik`. **This path is the least proven part of the lab.** |
| Ingress returns 404 or hangs | `curl -H 'Host: api.cka.test' http://<node-ip>:30080/` from a machine that can reach the nodes |
| Join command expired | on `cp1`: `sudo kubeadm token create --print-join-command` |
