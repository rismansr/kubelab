---
paths:
  - "docs/lab/**"
  - "docs/lab-setup.md"
---

# Practice lab rules

- The lab is 3 VMs (2 vCPU each; 4 GB control plane, 2 GB workers) built with kubeadm. It has been linted with shellcheck and rendered offline, but **never run on real VMs**.
  The Gateway `Programmed` status with Traefik on NodePort is the least proven part. Do not describe the lab as tested.
- Keep the sizes in `docs/lab-setup.md`, `docs/lab/multipass-up.sh` and the "Build the practice lab" panel (`examGuide` in `dist/extra.js`) in sync.
- Add-on versions live in `docs/lab/versions.env`; scripts read them from there.
- Run `shellcheck -S warning docs/lab/*.sh` after editing a script. CI's `lab-lint` job does the same when `docs/lab/` changes.
- The owner knows Ansible well, so the Ansible path (`docs/lab/ansible/`) deserves equal care to the shell scripts. Generated files (`inventory.ini`, `kubeconfig-lab`) are git-ignored.
