#!/usr/bin/env bash
# Create the three lab VMs with Multipass (Ubuntu 24.04) and write ansible/inventory.ini.
# Then:  cd ansible && ansible-playbook site.yml
# Override sizes with CP_CPUS, CP_MEM, W_CPUS, W_MEM, DISK; remove everything with:  bash multipass-up.sh destroy
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODES=(cp1 w1 w2)
CP_CPUS="${CP_CPUS:-2}"; CP_MEM="${CP_MEM:-4G}"; W_CPUS="${W_CPUS:-2}"; W_MEM="${W_MEM:-2G}"; DISK="${DISK:-20G}"
IMAGE="${IMAGE:-24.04}"

if [ "${1:-}" = destroy ]; then
  multipass delete "${NODES[@]}" 2>/dev/null || true
  multipass purge
  rm -f "$here/ansible/inventory.ini"
  exit 0
fi

command -v multipass >/dev/null || { echo "Install Multipass first: https://multipass.run" >&2; exit 1; }
pub=""
for k in ~/.ssh/id_ed25519.pub ~/.ssh/id_rsa.pub; do [ -f "$k" ] && { pub="$k"; break; }; done
[ -n "$pub" ] || { echo "No ~/.ssh/id_ed25519.pub or id_rsa.pub; run ssh-keygen -t ed25519 first" >&2; exit 1; }

ci="$(mktemp)"; trap 'rm -f "$ci"' EXIT
printf '#cloud-config\nssh_authorized_keys:\n  - %s\n' "$(cat "$pub")" > "$ci"

for n in "${NODES[@]}"; do
  if multipass info "$n" >/dev/null 2>&1; then echo "$n exists, skipping"; continue; fi
  if [ "$n" = cp1 ]; then c="$CP_CPUS"; m="$CP_MEM"; else c="$W_CPUS"; m="$W_MEM"; fi
  multipass launch "$IMAGE" --name "$n" --cpus "$c" --memory "$m" --disk "$DISK" --cloud-init "$ci"
done

node_ip() { multipass info "$1" --format json | python3 -c 'import json,sys; d=json.load(sys.stdin)["info"]; print(next(iter(d.values()))["ipv4"][0])'; }
cat > "$here/ansible/inventory.ini" <<INV
[control_plane]
cp1 ansible_host=$(node_ip cp1)

[workers]
w1 ansible_host=$(node_ip w1)
w2 ansible_host=$(node_ip w2)

[all:vars]
ansible_user=ubuntu
ansible_ssh_private_key_file=${pub%.pub}
INV
echo "Wrote $here/ansible/inventory.ini"
cat "$here/ansible/inventory.ini"
