// Extra mock-exam tasks, per-task weights, node-level fixtures and the machine-grading script.
// Appended after exam.js so existing task ids (stored in saved history) never change.
// Row layout is unchanged: [domain, title, task, outcome 1, outcome 2, verification commands, fixture parts].
examCases.push(
  // ---- Cluster Architecture, Installation & Configuration (domain 0)
  [0, "Cluster-wide node reader", "Create a ServiceAccount named auditor in the task namespace. Create a ClusterRole named nodes-<ns> that allows get, list, and watch on nodes, and bind it to auditor with a ClusterRoleBinding named nodes-<ns>.", "The ServiceAccount, ClusterRole (get, list, watch on nodes), and ClusterRoleBinding exist with the requested names.", "auditor can list nodes but cannot delete nodes or read Secrets in kube-system.", "kubectl describe clusterrole nodes-<ns>\nkubectl auth can-i list nodes --as=system:serviceaccount:$NS:auditor\nkubectl auth can-i delete nodes --as=system:serviceaccount:$NS:auditor"],
  [0, "Helm upgrade and rollback", "Install the local chart in ./agent as release telemetry in the task namespace. Upgrade it with interval set to 45s. Then roll the release back to revision 1.", "The release history shows three revisions.", "The release status is deployed and the telemetry-config ConfigMap contains interval 60s.", "helm history telemetry -n \"$NS\"\nkubectl get cm telemetry-config -o jsonpath=\"{.data.interval}\"", "chart"],
  [0, "Kustomize image overlay", "The task directory contains a Kustomize base. Create an overlay named prod that uses it, sets the image of api to nginx:1.29-alpine with the images transformer, and adds the label env=prod to every resource. Apply it in the task namespace.", "kubectl kustomize prod renders the requested image and the env=prod label.", "The api Deployment in the cluster uses nginx:1.29-alpine.", "kubectl kustomize prod\nkubectl get deploy api -o jsonpath=\"{.spec.template.spec.containers[0].image}\"", "base"],
  [0, "etcd backup and restore", "On the control-plane node, save an etcd snapshot to /var/lib/cka-backup/<ns>.db. Restore that snapshot into the new directory /var/lib/etcd-restore-<ns>. Do not change the running etcd.", "The snapshot file exists and etcdutl reports a valid status.", "The restore directory contains a member directory.", "sudo etcdutl snapshot status /var/lib/cka-backup/<ns>.db -w table\nsudo ls /var/lib/etcd-restore-<ns>"],
  [0, "Upgrade planning", "On the control-plane node, run the kubeadm upgrade planning command and save its full output in upgrade-plan.txt in the task directory. Write the version you would upgrade to, in the form vX.Y.Z, in target-version.txt.", "upgrade-plan.txt contains kubeadm upgrade plan output.", "target-version.txt holds a version that appears in upgrade-plan.txt.", "cat upgrade-plan.txt target-version.txt"],
  [0, "Certificate expiry", "On the control-plane node, use kubeadm to read the expiration of the apiserver certificate. Save its EXPIRES value exactly as kubeadm prints it in cert-expiry.txt in the task directory.", "cert-expiry.txt contains one date line in kubeadm's format.", "The date matches the apiserver certificate on the control-plane node.", "sudo kubeadm certs check-expiration\ncat cert-expiry.txt"],
  // ---- Workloads & Scheduling (domain 1)
  [1, "Secret as a volume", "Create a Secret named db-cred with the key PASSWORD set to s3cret. Mount it read-only at /etc/db in the web container of the api Deployment. Keep the current image.", "The Secret exists with the requested key and value.", "The Pod template mounts the Secret read-only at /etc/db and the rollout completes.", "kubectl get secret db-cred -o jsonpath=\"{.data.PASSWORD}\" | base64 -d\nkubectl get deploy api -o yaml", "api"],
  [1, "Rolling update strategy and rollback", "Configure the api Deployment with a RollingUpdate strategy: maxSurge 1 and maxUnavailable 0. Update its image to nginx:alpine, then roll back so it runs nginx:stable-alpine again.", "The strategy uses maxSurge 1 and maxUnavailable 0.", "The Deployment runs nginx:stable-alpine and its revision history records the update and the rollback.", "kubectl get deploy api -o yaml\nkubectl rollout history deploy/api", "api"],
  [1, "Taint and tolerate", "Choose a schedulable node and taint it kubelab-<ns>=reserved:NoSchedule. Create a Pod named tolerant using nginx:stable-alpine that tolerates this taint and is pinned to that node with a kubernetes.io/hostname nodeSelector.", "The node carries the requested taint.", "The Pod tolerates the taint, selects that node, and is Running on it.", "kubectl describe node <node> | grep -A2 Taints\nkubectl get pod tolerant -o wide"],
  [1, "Quota and default limits", "In the task namespace create a ResourceQuota named cap that allows at most 3 Pods and 500m of total CPU requests. Create a LimitRange named defaults that gives each container a default CPU request of 50m and a default CPU limit of 100m.", "The ResourceQuota has the requested Pod and CPU request limits.", "The LimitRange sets the requested container default request and limit.", "kubectl describe resourcequota cap\nkubectl describe limitrange defaults"],
  [1, "Scheduled job", "Create a CronJob named tick that runs busybox:1.36 with the command echo tick every 5 minutes. Forbid concurrent runs and keep only the last 2 successful Jobs.", "The schedule is every 5 minutes and concurrency is Forbid.", "The CronJob runs busybox:1.36 with echo tick and keeps 2 successful Jobs.", "kubectl get cronjob tick -o yaml"],
  [1, "StatefulSet with storage", "Create a headless Service named db and a StatefulSet named db with two replicas of nginx:stable-alpine. Give each replica a 64Mi ReadWriteOnce volumeClaimTemplate named data mounted at /usr/share/nginx/html.", "The Service is headless and the StatefulSet uses it with two replicas.", "The volumeClaimTemplate and mount match the request, and both replicas are Ready.", "kubectl get svc,sts db\nkubectl get pvc"],
  // ---- Services & Networking (domain 2)
  [2, "Egress policy", "Create a NetworkPolicy named client-egress that selects Pods labeled role=client. Allow egress only to Pods labeled app=api on TCP 80 in the task namespace, and DNS (UDP and TCP 53) to the kube-system namespace.", "The policy selects role=client, covers Egress, and lists the API and DNS destinations.", "client still reaches http://api, but cannot reach an address outside the allowed destinations.", "kubectl describe netpol client-egress\nkubectl exec client -- wget -T 3 -qO- http://api", "api svc client"],
  [2, "LoadBalancer Service", "Expose the api Deployment with a LoadBalancer Service named edge-lb on port 80 that forwards to port 80.", "The Service is type LoadBalancer on port 80 with target port 80.", "The Service selects the api Pods and has a ready EndpointSlice backend.", "kubectl get svc edge-lb -o yaml\nkubectl get endpointslice -l kubernetes.io/service-name=edge-lb", "api"],
  [2, "CoreDNS configuration lookup", "Write the ClusterIP of the kube-dns Service to dns-ip.txt in the task directory. Write the upstream line of the CoreDNS Corefile (the line that starts with forward) to forward.txt.", "dns-ip.txt matches the kube-dns ClusterIP.", "forward.txt matches the forward line of the coredns ConfigMap.", "kubectl -n kube-system get svc kube-dns\nkubectl -n kube-system get cm coredns -o yaml"],
  // ---- Storage (domain 3)
  [3, "Pre-provisioned volume", "Create a PersistentVolume named pv-<ns> of 64Mi with ReadWriteOnce, the Retain reclaim policy, an empty storageClassName and a hostPath of /tmp/<ns>. Create a PVC named static in the task namespace that requests 64Mi and binds to this PV by name.", "The PV has the requested capacity, mode, policy, and empty class.", "The PVC static is bound to pv-<ns>.", "kubectl get pv pv-<ns>\nkubectl get pvc static"],
  // ---- Troubleshooting (domain 4)
  [4, "Worker not Ready", "Run ./break.sh in the task directory, then wait until a worker node reports NotReady. Diagnose it on the node and restore it without deleting or recreating the node.", "The kubelet service is active on the worker.", "The node reports Ready in the API.", "kubectl get nodes\nssh <worker> sudo systemctl status kubelet", "brokenkubelet"],
  [4, "Scheduler down", "Run ./break.sh in the task directory. New Pods now stay Pending. Find the cause on the control-plane node and fix it. The Pod probe must end up scheduled.", "The kube-scheduler static Pod manifest is corrected.", "The kube-scheduler Pod is Ready and the probe Pod is scheduled to a node.", "kubectl get pods -n kube-system -l component=kube-scheduler\nkubectl get pod probe -o wide", "brokensched"],
  [4, "Busiest Pod", "Using the Metrics API, find the Pod that uses the most CPU in the task namespace and write its name to busiest.txt in the task directory.", "busiest.txt holds one Pod name from this namespace.", "The name is the Pod with the highest CPU usage.", "kubectl top pod --sort-by=cpu\ncat busiest.txt", "busy"],
  [4, "Drain a node", "Drain one worker node that runs a drainme Pod, ignoring DaemonSet Pods and discarding emptyDir data. Write the node name to drained.txt, then make the node schedulable again.", "drained.txt names a node that was cordoned during the exam.", "The node is schedulable again and the drainme Deployment has all replicas Ready.", "kubectl get nodes\nkubectl get pods -o wide", "drainme"],
  [4, "Container logs of one container", "The Pod twin has two containers. Save only the logs of container b to b.log in the task directory.", "b.log contains the output of container b.", "b.log contains no output from container a.", "kubectl logs twin -c b\ncat b.log", "twin"],
  [4, "Policy blocks the backend", "The client Pod cannot reach the api Service although its endpoints are healthy. A NetworkPolicy blocks the traffic. Allow ingress to app=api from role=client on TCP 80 with a new policy named allow-client. Do not delete the existing deny-all policy.", "The allow-client policy selects app=api and admits role=client on TCP 80.", "The deny-all policy still exists and the client receives HTTP 200 from http://api.", "kubectl get netpol\nkubectl exec client -- wget -T 3 -qO- http://api", "denyall"],
  // ---- added last so earlier task ids stay stable
  [0, "Node prerequisites audit", "On the worker node, audit the kubeadm prerequisites and write exactly three lines to prereqs.txt in the task directory: swap=on or swap=off, ip_forward=0 or ip_forward=1 (net.ipv4.ip_forward), and SystemdCgroup=true or SystemdCgroup=false (from the containerd configuration).", "prereqs.txt has the three lines in the requested format.", "Each value matches the worker node.", "swapon --show\nsysctl net.ipv4.ip_forward\ngrep SystemdCgroup /etc/containerd/config.toml\ncat prereqs.txt"],
  [0, "Control-plane endpoint inventory", "Using only the API, write the controlPlaneEndpoint from the kubeadm ClusterConfiguration to endpoint.txt in the task directory, and the number of etcd Pods in kube-system to etcd-count.txt.", "endpoint.txt matches the controlPlaneEndpoint stored in the kubeadm-config ConfigMap.", "etcd-count.txt matches the number of etcd Pods.", "kubectl -n kube-system get cm kubeadm-config -o yaml\nkubectl -n kube-system get pods -l component=etcd"],
  [0, "CSI driver inventory", "Write the names of all CSIDriver objects in the cluster, one per line and sorted, to csi.txt in the task directory. The file may be empty if there are none.", "csi.txt exists in the task directory.", "csi.txt lists exactly the CSIDrivers of the cluster, sorted.", "kubectl get csidrivers\ncat csi.txt"]
);

// ---- Added to close the remaining Partial competencies (ids 50-54; append only)
examCases.push(
  [1, "Node agent DaemonSet", "Create a DaemonSet named node-agent in the task namespace that runs busybox:1.36 with the command sleep 86400 in a container named agent. Add an init container named prep (busybox:1.36) that creates the file /work/ready. Share an emptyDir volume named work, mounted at /work in both containers. The Pods must also run on the control-plane node.", "The DaemonSet has the prep init container, the emptyDir volume work mounted in both containers, and a toleration for the control-plane taint.", "A node-agent Pod is Ready on every node and /work/ready exists in it.", "kubectl get ds node-agent\nkubectl get pods -o wide\nkubectl exec ds/node-agent -- ls /work"],
  [0, "Operator install", "The task directory contains a local Helm chart ./operator that ships a CustomResourceDefinition and an operator Deployment. Install it as the release backup-operator in the task namespace. Then create a Backup resource named nightly in the task namespace with spec.schedule set to the string 0 2 * * *. Find the API group with kubectl api-resources.", "The release is deployed and the Backup CustomResourceDefinition is Established.", "The Backup nightly has the requested schedule and the operator Deployment is available.", "helm status backup-operator -n \"$NS\"\nkubectl api-resources | grep -i backup\nkubectl get backups.$GROUP nightly -o yaml", "operator"],
  [2, "CoreDNS rewrite", "Edit the CoreDNS Corefile in the kube-system namespace so that the name legacy.<ns>.svc.cluster.local resolves to the api Service in the task namespace. Use the rewrite plugin with an exact name match, place the rule before the kubernetes plugin, and keep every other line of the Corefile. Restart CoreDNS if it does not reload by itself.", "The Corefile contains the exact rewrite rule for legacy.<ns>.svc.cluster.local.", "The rule sits before the kubernetes plugin, the kubernetes and forward lines are still present, and the client Pod resolves the legacy name to the api ClusterIP.", "kubectl -n kube-system get cm coredns -o yaml\nkubectl -n kube-system rollout restart deploy coredns\nkubectl exec client -- nslookup legacy.<ns>.svc.cluster.local", "api svc client"],
  [0, "Worker join command", "On the control-plane node, create a bootstrap token with a lifetime of 2 hours and save the complete worker join command in join.txt in the task directory, exactly as kubeadm prints it (a line continuation is fine).", "join.txt holds one kubeadm join command with a token and the discovery-token-ca-cert-hash.", "The token exists as a bootstrap-token Secret that expires within 2 hours, and the hash matches the cluster CA published in kube-public/cluster-info.", "kubeadm token create --ttl 2h --print-join-command\nkubectl -n kube-system get secrets | grep bootstrap-token"],
  [0, "Control-plane join command", "On the control-plane node, upload the control-plane certificates for a new control-plane node and save a join command for it in join-cp.txt in the task directory, as kubeadm prints it (with --control-plane and the certificate key).", "join-cp.txt holds a control-plane join command with a token, the CA hash and a certificate key.", "The kubeadm-certs Secret exists in kube-system and the token in the command is a bootstrap-token Secret.", "kubeadm init phase upload-certs --upload-certs\nkubeadm token create --print-join-command --certificate-key <key>\nkubectl -n kube-system get secret kubeadm-certs"]
);

// ---- Added with the practice-stage lab (id 55; append only). The exam hosts start some tasks from an unfinished node, so this one installs a package and persists kernel settings.
examCases.push(
  [0, "Container runtime package and kernel settings", "On the worker node, run ./prepare.sh in the task directory: it saves the cri-dockerd package as cri-dockerd.deb in the home directory of the login user on the worker. Install that package. The lab has no Docker daemon, so the cri-docker service cannot run here: the installed package and its enabled service are the task. Then set these kernel parameters persistently in /etc/sysctl.d/99-runtime-<ns>.conf and apply them now without a reboot: net.bridge.bridge-nf-call-iptables=1, net.ipv6.conf.all.forwarding=1 and net.ipv4.ip_forward=1.", "The cri-dockerd package is installed and the cri-docker service is enabled on the worker.", "The sysctl file holds the three settings and the running kernel has the same values.", "ssh <worker>\nsudo dpkg -i cri-dockerd.deb\nsystemctl is-enabled cri-docker.service\nsudo sysctl --system\nsysctl net.ipv6.conf.all.forwarding", "runtimepkg"]
);

// ---- Added with the 2027 content review (ids 56-64; append only)
examCases.push(
  [1, "Priority for a critical workload", "Two PriorityClasses exist for this task: low-<ns> and mid-<ns>. Create a third named urgent-<ns> with exactly twice the value of mid-<ns>. It must never evict other Pods. Let the api Deployment use it.", "urgent-<ns> has twice the value of mid-<ns> and does not preempt.", "The Pod template of api uses urgent-<ns> and the rollout completes.", "kubectl get priorityclass --sort-by=.value\nkubectl get pods -l app=api -o custom-columns=POD:.metadata.name,CLASS:.spec.priorityClassName,VALUE:.spec.priority", "api prio"],
  [1, "Log sidecar", "The ledger Deployment writes its log only to the file /var/log/ledger/ledger.log inside the container app. Add a native sidecar named shipper to it (busybox:1.36, an init container that keeps running) that prints the file with tail -F. Share the log directory through an emptyDir volume named logs. Do not change the image or the command of app.", "The Pod template has the shipper sidecar, and both containers mount the emptyDir logs at /var/log/ledger.", "The rollout completes and kubectl logs of the shipper container shows the ledger entries.", "kubectl get deploy ledger -o yaml\nkubectl rollout status deploy/ledger\nkubectl logs deploy/ledger -c shipper --tail=3", "ledger"],
  [1, "Autoscaler scale-down policy", "The HorizontalPodAutoscaler api removes Pods too quickly after a peak. Change it so that it waits until the load has been low for 2 minutes, and then removes at most one Pod each minute. Keep its target, its minimum and its maximum.", "The scale-down window is 120 seconds and one Pod may be removed per 60 seconds.", "The HPA still targets api at 60% CPU with 2 to 6 replicas.", "kubectl get hpa api -o yaml\nkubectl describe hpa api", "api hpa"],
  [2, "Weighted traffic split", "The Services api and api-v2 run two versions of one application. Create a Gateway named front with the GatewayClass lab and an HTTP listener on port 80. Create an HTTPRoute named split for the host split-<ns>.cka.test that sends 80% of the requests to api and 20% to api-v2, both on port 80.", "The Gateway front and the HTTPRoute split exist with the requested class, listener, host, backends and weights.", "The route is attached: its parent status shows Accepted and ResolvedRefs as True.", "kubectl get gateway front -o yaml\nkubectl describe httproute split", "api svc apiv2"],
  [2, "TLS for an Ingress", "The task directory holds a certificate and its key, tls.crt and tls.key. Store them in a TLS Secret named web-tls. Create an Ingress named secure with the class lab that serves https://tls-<ns>.cka.test/ from the api Service on port 80 with that certificate. Use path type Prefix.", "The Secret web-tls has the type kubernetes.io/tls and holds the given certificate.", "The Ingress names the class, the host, the backend and the Secret for that host.", "kubectl get secret web-tls -o yaml\nkubectl get ingress secure -o yaml\ncurl -k --resolve tls-<ns>.cka.test:30443:<node-ip> https://tls-<ns>.cka.test:30443/", "api svc tlsfiles"],
  [3, "Claim that will not bind", "The claim reports stays Pending although the volume vol-<ns> was made for it. Find the reason. Correct the claim so that it binds to that volume. Keep the name of the claim and do not change the volume.", "The claim reports asks for an access mode, size and class that vol-<ns> offers.", "The claim is Bound to vol-<ns>.", "kubectl describe pvc reports\nkubectl get pv vol-<ns> -o yaml\nkubectl get pvc reports -o wide", "stuckclaim"],
  [3, "Projected configuration", "The ConfigMap bundle-config and the Secret bundle-secret exist. Create a Pod named bundle (busybox:1.36, command sleep 86400) that mounts both through one projected volume at /etc/bundle, read-only. The key password of the Secret must appear as the file private/password.", "The Pod has one projected volume with both sources, mounted read-only at /etc/bundle.", "The container can read /etc/bundle/mode and /etc/bundle/private/password.", "kubectl get pod bundle -o yaml\nkubectl exec bundle -- find /etc/bundle -follow -type f", "bundle"],
  [4, "Kubelet that keeps restarting", "Run ./break.sh in the task directory and wait until a worker reports NotReady. This time the kubelet does not stay up when you start it. Find the wrong setting on the node, correct it, and bring the node back.", "The kubelet configuration is correct and the service is active.", "The node reports Ready in the API.", "kubectl get nodes\nssh <worker> sudo journalctl -u kubelet -n 30 --no-pager", "badkubeletconfig"],
  [4, "Pod without a shell", "The image of the Pod sealed has no shell, so kubectl exec cannot help. Without restarting or replacing the Pod, add a debug container named probe (busybox:1.36, command sleep 3600) that sees the processes of the container app. Save the output of ps from probe in procs.txt in the task directory.", "The Pod sealed has an ephemeral container probe that targets app.", "procs.txt lists the pause process of app.", "kubectl get pod sealed -o jsonpath='{.spec.ephemeralContainers}'\ncat procs.txt", "sealed"]
);

// Difficulty weights (default 5). Inside each domain the weights are normalised to the official domain percentage.
const examMeta = {
  "Cluster-wide node reader": {w: 5}, "Node prerequisites audit": {w: 4, node: true}, "Control-plane endpoint inventory": {w: 4}, "CSI driver inventory": {w: 4}, "Helm upgrade and rollback": {w: 6}, "Kustomize image overlay": {w: 5},
  "etcd backup and restore": {w: 8, node: true}, "Upgrade planning": {w: 6, node: true}, "Certificate expiry": {w: 4, node: true},
  "Secret as a volume": {w: 5}, "Rolling update strategy and rollback": {w: 6}, "Taint and tolerate": {w: 6},
  "Quota and default limits": {w: 5}, "Scheduled job": {w: 4}, "StatefulSet with storage": {w: 7},
  "Egress policy": {w: 7}, "LoadBalancer Service": {w: 4}, "CoreDNS configuration lookup": {w: 4},
  "Pre-provisioned volume": {w: 6},
  "Worker not Ready": {w: 8, node: true}, "Scheduler down": {w: 8, node: true}, "Busiest Pod": {w: 4},
  "Drain a node": {w: 6}, "Container logs of one container": {w: 4}, "Policy blocks the backend": {w: 7},
  "Kubeadm bootstrap plan": {w: 6}, "Gateway API routing": {w: 7}, "Backend isolation": {w: 6}, "Helm component release": {w: 5},
  "Staging overlay": {w: 5}, "Dynamic volume provisioning": {w: 5}, "Storage retention policy": {w: 5},
  "Service with no backends": {w: 6}, "Stalled rollout": {w: 5}, "Unschedulable Pod": {w: 6},
  "Node agent DaemonSet": {w: 6}, "Operator install": {w: 6}, "CoreDNS rewrite": {w: 6}, "Worker join command": {w: 5, node: true}, "Control-plane join command": {w: 6, node: true},
  "Container runtime package and kernel settings": {w: 5, node: true},
  "Priority for a critical workload": {w: 5}, "Log sidecar": {w: 6}, "Autoscaler scale-down policy": {w: 5}, "Weighted traffic split": {w: 7}, "TLS for an Ingress": {w: 5},
  "Claim that will not bind": {w: 5}, "Projected configuration": {w: 5}, "Kubelet that keeps restarting": {w: 8, node: true}, "Pod without a shell": {w: 5}
};
const examWeight = title => examMeta[title]?.w ?? 5;
const examNeedsNode = title => !!examMeta[title]?.node;

// Fixtures for the extra tasks. Faults are never injected by setup: they live in break.sh, which the learner runs
// when the task starts, so one broken component cannot disturb the other tasks.
const fixtureExtra = {
  brokenkubelet(lines) {
    lines.push("{ printf '%s\\n' '#!/usr/bin/env bash' 'set -e' \"W='$W'\"; cat <<'BREAK'",
      '[ -n "$W" ] || { echo "Re-run setup with a worker ssh command as third argument, or stop the kubelet on a worker yourself." >&2; exit 1; }',
      '$W hostname > node.txt', '$W "sudo systemctl stop kubelet"', 'echo "Fault injected on $(cat node.txt)."', 'BREAK', '} > break.sh', 'chmod +x break.sh');
  },
  brokensched(lines) {
    lines.push("{ printf '%s\\n' '#!/usr/bin/env bash' 'set -e' \"CP='$CP'\"; cat <<'BREAK'",
      '[ -n "$CP" ] || { echo "Re-run setup with a control-plane ssh command as second argument, or break kube-scheduler yourself." >&2; exit 1; }',
      '$CP "sudo sed -i \'s#--kubeconfig=/etc/kubernetes/scheduler.conf#--kubeconfig=/etc/kubernetes/scheduler.cnf#\' /etc/kubernetes/manifests/kube-scheduler.yaml"',
      'sleep 20', 'kubectl run probe -n "${NS:?Run the task setup commands first (export NS=...)}" --image=nginx:stable-alpine --restart=Never', 'echo "Fault injected."', 'BREAK', '} > break.sh', 'chmod +x break.sh');
  },
  busy(lines) {
    const dep = (n, cmd) => JSON.stringify({apiVersion: 'apps/v1', kind: 'Deployment', metadata: {name: n}, spec: {replicas: 1, selector: {matchLabels: {app: n}}, template: {metadata: {labels: {app: n}}, spec: {containers: [{name: 'c', image: 'busybox:1.36', command: ['sh', '-c', cmd]}]}}}});
    lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", dep('busy', 'while true; do :; done'), 'RESOURCE', "k -n \"$NS\" apply -f - <<'RESOURCE'", dep('idle', 'sleep 86400'), 'RESOURCE');
  },
  drainme(lines) {
    const dep = {apiVersion: 'apps/v1', kind: 'Deployment', metadata: {name: 'drainme'}, spec: {replicas: 2, selector: {matchLabels: {app: 'drainme'}}, template: {metadata: {labels: {app: 'drainme'}}, spec: {containers: [{name: 'c', image: 'nginx:stable-alpine'}], topologySpreadConstraints: [{maxSkew: 1, topologyKey: 'kubernetes.io/hostname', whenUnsatisfiable: 'ScheduleAnyway', labelSelector: {matchLabels: {app: 'drainme'}}}]}}}};
    lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(dep), 'RESOURCE');
  },
  twin(lines) {
    const pod = {apiVersion: 'v1', kind: 'Pod', metadata: {name: 'twin'}, spec: {containers: ['a', 'b'].map(n => ({name: n, image: 'busybox:1.36', command: ['sh', '-c', 'while true; do echo from-' + n + '; sleep 5; done']}))}};
    lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(pod), 'RESOURCE');
  },
  operator(lines, e) {
    const group = e.key + '.lab.example';
    lines.push('mkdir -p operator/crds operator/templates', "printf 'apiVersion: v2\\nname: operator\\nversion: 0.1.0\\n' > operator/Chart.yaml", "cat > operator/crds/backups.yaml <<'CHART'",
      'apiVersion: apiextensions.k8s.io/v1', 'kind: CustomResourceDefinition', 'metadata:', '  name: backups.' + group, 'spec:', '  group: ' + group, '  scope: Namespaced',
      '  names: {plural: backups, singular: backup, kind: Backup}', '  versions:', '  - name: v1', '    served: true', '    storage: true', '    schema:', '      openAPIV3Schema:', '        type: object',
      '        properties:', '          spec:', '            type: object', '            properties:', '              schedule: {type: string}', 'CHART',
      "cat > operator/templates/deploy.yaml <<'CHART'", 'apiVersion: apps/v1', 'kind: Deployment', 'metadata:', '  name: {{ .Release.Name }}-controller', 'spec:', '  replicas: 1',
      '  selector: {matchLabels: {app: backup-operator}}', '  template:', '    metadata: {labels: {app: backup-operator}}', '    spec:', '      containers:',
      '      - {name: controller, image: "busybox:1.36", command: ["sleep", "86400"]}', 'CHART');
  },
  // prepare.sh downloads the pinned cri-dockerd package onto the worker (the exam hands you the file; here the script does).
  // Pins: release v0.4.11 digests from the GitHub release API. Newer Debian releases (kind nodes) use the bookworm package.
  runtimepkg(lines) {
    const base = 'https://github.com/Mirantis/cri-dockerd/releases/download/v0.4.11/cri-dockerd_0.4.11.3-0.';
    const remote = 'set -e; cd; . /etc/os-release; case "$ID-$VERSION_CODENAME-$(dpkg --print-architecture)" in ' +
      'ubuntu-noble-amd64) pkg=ubuntu-noble; sum=71959d6f2261f58f294bbd25cb40218a7b5223f9849f778ec8b025c675e2aec3;; ' +
      'ubuntu-jammy-amd64) pkg=ubuntu-jammy; sum=57af9a1ccbdbfab5f90f0cdc978fe7157d6beab3c54a105b0ff611784c979311;; ' +
      'debian-*-amd64) pkg=debian-bookworm; sum=6e291dbdda27f28ae11f71b671587db0f860954be82e480e387452c91c6a2e17;; ' +
      '*) echo "No pinned cri-dockerd package for this OS: save the matching .deb from https://github.com/Mirantis/cri-dockerd/releases/tag/v0.4.11 as cri-dockerd.deb in the home directory of the login user." >&2; exit 1;; esac; ' +
      'curl -fsSLo cri-dockerd.deb "' + base + '"$pkg"_amd64.deb"; echo "$sum  cri-dockerd.deb" | sha256sum -c -';
    lines.push("{ printf '%s\\n' '#!/usr/bin/env bash' 'set -e' \"W='$W'\"; cat <<'PREPARE'",
      '[ -n "$W" ] || { echo "Re-run setup with a worker ssh command as third argument, or save the cri-dockerd package on the worker yourself." >&2; exit 1; }',
      "$W '" + remote + "'", 'echo "Saved cri-dockerd.deb in the home directory of the login user on the worker."', 'PREPARE', '} > prepare.sh', 'chmod +x prepare.sh');
  },
  // prio: two user classes to compare with. apply keeps a second run of setup harmless.
  prio(lines, e, ns) {
    for (const [n, v] of [['low', 1000], ['mid', 5000]]) lines.push("k apply -f - <<'RESOURCE'", JSON.stringify({apiVersion: 'scheduling.k8s.io/v1', kind: 'PriorityClass', metadata: {name: n + '-' + ns}, value: v, description: 'KubeLab mock exam'}), 'RESOURCE');
  },
  ledger(lines) {
    const dep = {apiVersion: 'apps/v1', kind: 'Deployment', metadata: {name: 'ledger'}, spec: {replicas: 1, selector: {matchLabels: {app: 'ledger'}}, template: {metadata: {labels: {app: 'ledger'}}, spec: {containers: [{name: 'app', image: 'busybox:1.36', command: ['sh', '-c', 'mkdir -p /var/log/ledger; n=0; while true; do n=$((n+1)); echo "entry $n" >> /var/log/ledger/ledger.log; sleep 5; done']}]}}}};
    lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(dep), 'RESOURCE');
  },
  hpa(lines) {
    const h = {apiVersion: 'autoscaling/v2', kind: 'HorizontalPodAutoscaler', metadata: {name: 'api'}, spec: {scaleTargetRef: {apiVersion: 'apps/v1', kind: 'Deployment', name: 'api'}, minReplicas: 2, maxReplicas: 6, metrics: [{type: 'Resource', resource: {name: 'cpu', target: {type: 'Utilization', averageUtilization: 60}}}]}};
    lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(h), 'RESOURCE');
  },
  apiv2(lines) {
    const dep = {apiVersion: 'apps/v1', kind: 'Deployment', metadata: {name: 'api-v2'}, spec: {replicas: 1, selector: {matchLabels: {app: 'api-v2'}}, template: {metadata: {labels: {app: 'api-v2'}}, spec: {containers: [{name: 'web', image: 'nginx:stable-alpine'}]}}}},
      svc = {apiVersion: 'v1', kind: 'Service', metadata: {name: 'api-v2'}, spec: {selector: {app: 'api-v2'}, ports: [{port: 80}]}};
    for (const o of [dep, svc]) lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(o), 'RESOURCE');
  },
  tlsfiles(lines) {
    lines.push('[ -s tls.crt ] || openssl req -x509 -nodes -newkey rsa:2048 -days 30 -keyout tls.key -out tls.crt -subj "/CN=tls-$NS.cka.test" 2>/dev/null');
  },
  // The claim asks for ReadWriteMany; the volume offers ReadWriteOnce.
  stuckclaim(lines, e, ns) {
    const pv = {apiVersion: 'v1', kind: 'PersistentVolume', metadata: {name: 'vol-' + ns}, spec: {capacity: {storage: '64Mi'}, accessModes: ['ReadWriteOnce'], persistentVolumeReclaimPolicy: 'Retain', storageClassName: 'manual-' + ns, hostPath: {path: '/tmp/vol-' + ns}}},
      pvc = {apiVersion: 'v1', kind: 'PersistentVolumeClaim', metadata: {name: 'reports'}, spec: {accessModes: ['ReadWriteMany'], storageClassName: 'manual-' + ns, resources: {requests: {storage: '64Mi'}}}};
    lines.push("k apply -f - <<'RESOURCE'", JSON.stringify(pv), 'RESOURCE', "k -n \"$NS\" get pvc reports >/dev/null 2>&1 || k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(pvc), 'RESOURCE');
  },
  bundle(lines) {
    for (const o of [{apiVersion: 'v1', kind: 'ConfigMap', metadata: {name: 'bundle-config'}, data: {mode: 'blue'}}, {apiVersion: 'v1', kind: 'Secret', metadata: {name: 'bundle-secret'}, stringData: {password: 'lab-only'}}]) lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(o), 'RESOURCE');
  },
  sealed(lines) {
    lines.push("k -n \"$NS\" get pod sealed >/dev/null 2>&1 || k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify({apiVersion: 'v1', kind: 'Pod', metadata: {name: 'sealed'}, spec: {containers: [{name: 'app', image: 'registry.k8s.io/pause:3.10.2'}]}}), 'RESOURCE');
  },
  // A wrong CA path in the kubelet configuration: the service starts, fails and is restarted by systemd, over and over.
  badkubeletconfig(lines) {
    lines.push("{ printf '%s\\n' '#!/usr/bin/env bash' 'set -e' \"W='$W'\"; cat <<'BREAK'",
      '[ -n "$W" ] || { echo "Re-run setup with a worker ssh command as third argument, or change clientCAFile in /var/lib/kubelet/config.yaml on a worker yourself." >&2; exit 1; }',
      '$W hostname > node.txt', '$W "sudo sed -i \'s#clientCAFile: /etc/kubernetes/pki/ca.crt#clientCAFile: /etc/kubernetes/pki/cluster-ca.crt#\' /var/lib/kubelet/config.yaml; sudo systemctl restart kubelet" || true', 'echo "Fault injected on $(cat node.txt)."', 'BREAK', '} > break.sh', 'chmod +x break.sh');
  },
  denyall(lines) {
    const np = {apiVersion: 'networking.k8s.io/v1', kind: 'NetworkPolicy', metadata: {name: 'deny-all'}, spec: {podSelector: {matchLabels: {app: 'api'}}, policyTypes: ['Ingress']}};
    lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'", JSON.stringify(np), 'RESOURCE');
  }
};

function cleanupExtra(e) {
  const out = [], has = t => e.order.some(id => examCases[id][1] === t), ns = t => examNamespace(e, e.order.findIndex(id => examCases[id][1] === t));
  if (has('Cluster-wide node reader')) { const n = 'nodes-' + ns('Cluster-wide node reader'); out.push('kubectl delete clusterrolebinding,clusterrole ' + n + ' --ignore-not-found'); }
  if (has('Taint and tolerate')) out.push('kubectl taint nodes --all kubelab-' + ns('Taint and tolerate') + '- 2>/dev/null || true');
  if (has('Operator install')) out.push('kubectl delete crd backups.' + e.key + '.lab.example --ignore-not-found');
  if (has('CoreDNS rewrite')) { const q = ns('CoreDNS rewrite'); out.push("cf=$(kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | grep -v 'legacy\\." + q + "\\.svc'); [ -n \"$cf\" ] && kubectl -n kube-system create cm coredns --from-literal=Corefile=\"$cf\" --dry-run=client -o yaml | kubectl replace -f - || true"); }
  if (has('Worker join command') || has('Control-plane join command')) out.push('# On the control plane: kubeadm token list; kubeadm token delete <id> for the tokens you created (they also expire by themselves)');
  if (has('Priority for a critical workload')) { const q = ns('Priority for a critical workload'); out.push('kubectl delete priorityclass low-' + q + ' mid-' + q + ' urgent-' + q + ' --ignore-not-found'); }
  if (has('Claim that will not bind')) out.push('kubectl delete pv vol-' + ns('Claim that will not bind') + ' --ignore-not-found');
  if (has('Kubelet that keeps restarting')) out.push('# On the worker: confirm /var/lib/kubelet/config.yaml has clientCAFile: /etc/kubernetes/pki/ca.crt');
  if (has('Pre-provisioned volume')) out.push('kubectl delete pv pv-' + ns('Pre-provisioned volume') + ' --ignore-not-found');
  if (has('etcd backup and restore')) out.push('# On the control plane: sudo rm -rf /var/lib/cka-backup/' + ns('etcd backup and restore') + '.db /var/lib/etcd-restore-' + ns('etcd backup and restore'));
  if (has('Container runtime package and kernel settings')) out.push('# On the worker: sudo dpkg -P cri-dockerd; sudo rm -f ~/cri-dockerd.deb /etc/sysctl.d/99-runtime-' + ns('Container runtime package and kernel settings') + '.conf; sudo sysctl -w net.ipv6.conf.all.forwarding=0');
  if (has('Scheduler down')) out.push('# On the control plane: confirm /etc/kubernetes/manifests/kube-scheduler.yaml uses --kubeconfig=/etc/kubernetes/scheduler.conf');
  if (has('Worker not Ready')) out.push('# On the worker: confirm "sudo systemctl is-active kubelet" prints active');
  return out;
}

// ---- Machine grading -------------------------------------------------------------------------------------------
// One shell snippet per rubric outcome. Helpers available inside snippets:
//   kubectl/helm   already bound to the lab context      jp ...   kubectl -n "$NS" get ...
//   $NS $GROUP     task namespace and CRD group           rt cmd   a runtime-only clause (skipped when STATIC=1)
//   $CP $W         optional ssh commands (exit 99 = skipped when missing)
// Snippets must not contain a dollar sign followed by a brace.
const examChecks = {
  "Observability team access": [String.raw`jp sa viewer && jp role view-pods && jp rolebinding view-pods && [ "$(jp role view-pods -o jsonpath='{.rules[*].verbs[*]}' | tr ' ' '\n' | sort | tr '\n' ' ')" = "get list watch " ]`,
    String.raw`[ "$(kubectl auth can-i list pods --as=system:serviceaccount:$NS:viewer -n $NS)" = yes ] && [ "$(kubectl auth can-i watch pods --as=system:serviceaccount:$NS:viewer -n $NS)" = yes ] && [ "$(kubectl auth can-i delete pods --as=system:serviceaccount:$NS:viewer -n $NS)" = no ]`],
  "Staging overlay": [String.raw`kubectl kustomize staging | grep -q 'name: staging-api' && [ "$(kubectl kustomize staging | grep -m1 'replicas:' | awk '{print $2}')" = 2 ]`,
    String.raw`[ "$(jp deploy staging-api -o jsonpath='{.spec.replicas}')" = 2 ] && rt kubectl -n $NS rollout status deploy/staging-api --timeout=60s`],
  "Helm component release": [String.raw`[ "$(helm status telemetry -n $NS -o json | tr -d ' \n' | sed 's/.*"status":"\([a-z-]*\)".*/\1/')" = deployed ]`,
    String.raw`[ "$(jp cm telemetry-config -o jsonpath='{.data.interval}')" = 30s ]`],
  "Node runtime inventory": [String.raw`[ -s runtime.tsv ] && diff <(cut -f1 runtime.tsv) <(kubectl get nodes --sort-by=.metadata.name -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}')`,
    String.raw`diff <(kubectl get nodes --sort-by=.metadata.name -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.nodeInfo.containerRuntimeVersion}{"\n"}{end}') runtime.tsv`],
  "Kubeadm bootstrap plan": [String.raw`grep -q 'controlPlaneEndpoint: api.cka.test:6443' kubeadm.yaml && grep -q 'podSubnet: 10.244.0.0/16' kubeadm.yaml`,
    String.raw`command -v kubeadm >/dev/null && kubeadm config validate --config kubeadm.yaml`],
  "Custom resource discovery": [String.raw`jp widgets.$GROUP sample`,
    String.raw`[ "$(jp widgets.$GROUP sample -o jsonpath='{.spec.size}')" = 3 ] && jp widgets.$GROUP sample -o jsonpath='{.apiVersion}' | grep -q "^$GROUP/"`],
  "Application configuration": [String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].env[?(@.name=="MODE")].valueFrom.configMapKeyRef.name}:{.spec.template.spec.containers[0].env[?(@.name=="MODE")].valueFrom.configMapKeyRef.key}')" = app-config:MODE ] && [ "$(jp cm app-config -o jsonpath='{.data.MODE}')" = exam ]`,
    String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].image}')" = nginx:stable-alpine ] && rt kubectl -n $NS rollout status deploy/api --timeout=60s && rt bash -c 'kubectl -n $NS exec deploy/api -- printenv MODE | grep -qx exam'`],
  "API autoscaling": [String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[?(@.name=="web")].resources.requests.cpu}')" = 100m ]`,
    String.raw`[ "$(jp hpa api -o jsonpath='{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}/{.spec.scaleTargetRef.name}')" = 2/6/60/api ]`],
  "Application readiness": [String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}:{.spec.template.spec.containers[0].readinessProbe.httpGet.port}:{.spec.template.spec.containers[0].readinessProbe.periodSeconds}')" = /:80:5 ]`,
    String.raw`[ "$(jp deploy api -o jsonpath='{.spec.replicas}')" = 2 ] && rt bash -c '[ "$(kubectl -n $NS get deploy api -o jsonpath="{.status.readyReplicas}")" = 2 ]'`],
  "Workload placement": [String.raw`[ "$(jp pod pinned -o jsonpath='{.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchExpressions[0].key}')" = kubernetes.io/hostname ] && kubectl get nodes -l kubernetes.io/hostname="$(jp pod pinned -o jsonpath='{.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchExpressions[0].values[0]}')" -o name | grep -q node/`,
    String.raw`rt bash -c 'h=$(kubectl -n $NS get pod pinned -o jsonpath="{.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchExpressions[0].values[0]}"); [ "$(kubectl -n $NS get pod pinned -o jsonpath="{.status.phase}")" = Running ] && [ "$(kubectl -n $NS get pod pinned -o jsonpath="{.spec.nodeName}")" = "$(kubectl get node -l kubernetes.io/hostname=$h -o jsonpath="{.items[0].metadata.name}")" ]'`],
  "Expose a Service": [String.raw`[ "$(jp svc public-api -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}')" = NodePort:8080:80 ] && [ -n "$(jp svc public-api -o jsonpath='{.spec.ports[0].nodePort}')" ]`,
    String.raw`rt bash -c 'kubectl -n $NS get endpointslice -l kubernetes.io/service-name=public-api -o jsonpath="{.items[*].endpoints[*].conditions.ready}" | grep -q true && kubectl -n $NS exec client -- wget -T 3 -qO /dev/null http://public-api:8080'`],
  "Backend isolation": [String.raw`[ "$(jp netpol backend-in -o jsonpath='{.spec.podSelector.matchLabels.app}:{.spec.ingress[0].from[0].podSelector.matchLabels.role}:{.spec.ingress[0].ports[0].port}:{.spec.ingress[0].ports[0].protocol}')" = api:client:80:TCP ]`,
    String.raw`rt bash -c 'kubectl -n $NS exec client -- wget -T 3 -qO /dev/null http://api && [ "$(kubectl -n $NS exec guest -- sh -c "wget -T 3 -qO /dev/null http://api >/dev/null 2>&1; echo rc=\$?")" = rc=1 ]'`],
  "HTTP routing with Ingress": [String.raw`[ "$(jp ingress api-ingress -o jsonpath='{.spec.ingressClassName}:{.spec.rules[0].host}:{.spec.rules[0].http.paths[0].path}:{.spec.rules[0].http.paths[0].pathType}:{.spec.rules[0].http.paths[0].backend.service.name}:{.spec.rules[0].http.paths[0].backend.service.port.number}')" = "lab:$NS.cka.test:/:Prefix:api:80" ]`,
    String.raw`rt bash -c 'a=$(kubectl -n $NS get ingress api-ingress -o jsonpath="{.status.loadBalancer.ingress[0].ip}{.status.loadBalancer.ingress[0].hostname}"); [ -n "$a" ] && curl -fsS -m 5 -o /dev/null -H "Host: $NS.cka.test" http://$a/'`],
  "Gateway API routing": [String.raw`[ "$(jp gateway edge -o jsonpath='{.spec.gatewayClassName}:{.spec.listeners[0].port}:{.spec.listeners[0].protocol}')" = lab:80:HTTP ] && [ "$(jp httproute api -o jsonpath='{.spec.parentRefs[0].name}:{.spec.hostnames[0]}:{.spec.rules[0].backendRefs[0].name}:{.spec.rules[0].backendRefs[0].port}')" = "edge:$NS.cka.test:api:80" ]`,
    String.raw`rt bash -c '[ "$(kubectl -n $NS get gateway edge -o jsonpath="{.status.conditions[?(@.type==\"Programmed\")].status}")" = True ] && [ "$(kubectl -n $NS get httproute api -o jsonpath="{.status.parents[0].conditions[?(@.type==\"Accepted\")].status}{.status.parents[0].conditions[?(@.type==\"ResolvedRefs\")].status}")" = TrueTrue ]'`],
  "Service DNS lookup": [String.raw`[ -s dns.txt ] && grep -q "$(jp svc api -o jsonpath='{.spec.clusterIP}')" dns.txt`,
    String.raw`[ -s response.txt ] && grep -qi 'nginx' response.txt`],
  "Dynamic volume provisioning": [String.raw`[ "$(jp pvc data -o jsonpath='{.spec.resources.requests.storage}:{.spec.accessModes[0]}')" = 128Mi:ReadWriteOnce ] && [ "$(jp pod writer -o jsonpath='{.spec.containers[0].volumeMounts[0].mountPath}')" = /data ]`,
    String.raw`rt bash -c '[ "$(kubectl -n $NS get pvc data -o jsonpath="{.status.phase}")" = Bound ] && kubectl -n $NS exec writer -- cat /data/check | grep -qx cka-ready'`],
  "Storage retention policy": [String.raw`d=$(kubectl get sc -o jsonpath='{range .items[?(@.metadata.annotations.storageclass\.kubernetes\.io/is-default-class=="true")]}{.metadata.name} {end}'); [ "$d" != "" ] && [ "$(echo $d | wc -w)" = 1 ] && [ "$(kubectl get sc retain-$NS -o jsonpath='{.provisioner}')" = "$(kubectl get sc $d -o jsonpath='{.provisioner}')" ] && [ "$(kubectl get sc retain-$NS -o jsonpath='{.parameters}')" = "$(kubectl get sc $d -o jsonpath='{.parameters}')" ]`,
    String.raw`[ "$(kubectl get sc retain-$NS -o jsonpath='{.reclaimPolicy}:{.volumeBindingMode}')" = Retain:WaitForFirstConsumer ]`],
  "Share temporary storage between containers": [String.raw`[ "$(jp pod shared -o jsonpath='{.spec.containers[*].name}:{.spec.containers[*].image}')" = "writer reader:busybox:1.36 busybox:1.36" ] && [ "$(jp pod shared -o jsonpath='{.spec.volumes[0].emptyDir}')" = '{}' ] && [ "$(jp pod shared -o jsonpath='{.spec.containers[*].volumeMounts[0].mountPath}')" = "/shared /shared" ]`,
    String.raw`rt bash -c 'kubectl -n $NS exec shared -c reader -- cat /shared/probe | grep -qx ready'`],
  "Service with no backends": [String.raw`[ "$(jp svc api -o jsonpath='{.spec.selector.app}')" = "$(jp deploy api -o jsonpath='{.spec.template.metadata.labels.app}')" ]`,
    String.raw`rt bash -c 'kubectl -n $NS exec client -- wget -T 3 -qO /dev/null http://api'`],
  "Stalled rollout": [String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].image}:{.spec.replicas}')" = nginx:stable-alpine:1 ]`,
    String.raw`rt bash -c 'kubectl -n $NS rollout status deploy/api --timeout=60s'`],
  "Unschedulable Pod": [String.raw`[ -z "$(jp deploy api -o jsonpath='{.spec.template.spec.nodeSelector}')" ]`,
    String.raw`rt bash -c 'kubectl -n $NS wait --for=condition=Available deploy/api --timeout=60s'`],
  "Readiness probe failure": [String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}')" = / ]`,
    String.raw`rt bash -c 'kubectl -n $NS get endpointslice -l kubernetes.io/service-name=api -o jsonpath="{.items[*].endpoints[*].conditions.ready}" | grep -q true'`],
  "Repeated container restarts": [String.raw`[ -s previous.log ] && grep -q 'startup-failed' previous.log`,
    String.raw`[ -z "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].command}')" ] && rt bash -c 'kubectl -n $NS wait --for=condition=Available deploy/api --timeout=60s'`],
  "Missing startup configuration": [String.raw`[ "$(jp cm runtime-config -o jsonpath='{.data.mode}')" = production ]`,
    String.raw`rt bash -c 'kubectl -n $NS rollout status deploy/api --timeout=60s && [ "$(kubectl -n $NS exec deploy/api -- printenv MODE)" = production ]'`],
  "Incorrect backend port": [String.raw`[ "$(jp svc api -o jsonpath='{.spec.ports[0].port}:{.spec.ports[0].targetPort}')" = 8080:80 ]`,
    String.raw`rt bash -c 'kubectl -n $NS exec client -- wget -T 3 -qO /dev/null http://api:8080'`],
  // ---- extra tasks
  "Cluster-wide node reader": [String.raw`jp sa auditor && kubectl get clusterrole nodes-$NS && kubectl get clusterrolebinding nodes-$NS && [ "$(kubectl get clusterrole nodes-$NS -o jsonpath='{.rules[*].resources[*]}:{.rules[*].verbs[*]}')" = "nodes:get list watch" ]`,
    String.raw`[ "$(kubectl auth can-i list nodes --as=system:serviceaccount:$NS:auditor)" = yes ] && [ "$(kubectl auth can-i delete nodes --as=system:serviceaccount:$NS:auditor)" = no ] && [ "$(kubectl auth can-i get secrets -n kube-system --as=system:serviceaccount:$NS:auditor)" = no ]`],
  "Helm upgrade and rollback": [String.raw`[ "$(helm history telemetry -n $NS | tail -n +2 | wc -l)" -ge 3 ]`,
    String.raw`[ "$(helm status telemetry -n $NS -o json | tr -d ' \n' | sed 's/.*"status":"\([a-z-]*\)".*/\1/')" = deployed ] && [ "$(jp cm telemetry-config -o jsonpath='{.data.interval}')" = 60s ]`],
  "Kustomize image overlay": [String.raw`kubectl kustomize prod | grep -q 'image: nginx:1.29-alpine' && kubectl kustomize prod | grep -q 'env: prod'`,
    String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].image}')" = nginx:1.29-alpine ]`],
  "Node prerequisites audit": [String.raw`[ "$(wc -l < prereqs.txt)" -eq 3 ] && grep -qx 'swap=\(on\|off\)' prereqs.txt && grep -qx 'ip_forward=[01]' prereqs.txt && grep -qx 'SystemdCgroup=\(true\|false\)' prereqs.txt`,
    String.raw`[ -n "$W" ] || exit 99; sw=off; [ -n "$($W 'swapon --show')" ] && sw=on; fw=$($W 'sysctl -n net.ipv4.ip_forward'); cg=false; $W "grep -qE 'SystemdCgroup *= *true' /etc/containerd/config.toml" && cg=true; [ "$(cat prereqs.txt)" = "$(printf 'swap=%s\nip_forward=%s\nSystemdCgroup=%s' "$sw" "$fw" "$cg")" ]`],
  "Control-plane endpoint inventory": [String.raw`[ "$(cat endpoint.txt)" = "$(kubectl -n kube-system get cm kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | sed -n 's/^ *controlPlaneEndpoint: *//p')" ]`,
    String.raw`[ "$(cat etcd-count.txt)" = "$(kubectl -n kube-system get pods -l component=etcd --no-headers | wc -l | tr -d ' ')" ]`],
  "CSI driver inventory": [String.raw`[ -e csi.txt ]`,
    String.raw`[ -e csi.txt ] && diff <(kubectl get csidrivers -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' | sort) <(sort csi.txt | sed '/^$/d')`],
  "etcd backup and restore": [String.raw`[ -n "$CP" ] || exit 99; $CP "sudo etcdutl snapshot status /var/lib/cka-backup/$NS.db" >/dev/null`,
    String.raw`[ -n "$CP" ] || exit 99; $CP "sudo test -d /var/lib/etcd-restore-$NS/member"`],
  "Container runtime package and kernel settings": [String.raw`[ -n "$W" ] || exit 99; $W "dpkg -s cri-dockerd 2>/dev/null | grep -qx 'Status: install ok installed'" && [ "$($W 'systemctl is-enabled cri-docker.service 2>/dev/null')" = enabled ]`,
    String.raw`[ -n "$W" ] || exit 99; f=/etc/sysctl.d/99-runtime-$NS.conf; for kv in net.bridge.bridge-nf-call-iptables=1 net.ipv6.conf.all.forwarding=1 net.ipv4.ip_forward=1; do k=$(echo "$kv" | cut -d= -f1); v=$(echo "$kv" | cut -d= -f2); $W "grep -Eq '^ *$k *= *$v *\$' $f" || exit 1; [ "$($W "sysctl -n $k")" = "$v" ] || exit 1; done`],
  "Upgrade planning": [String.raw`grep -q 'kubeadm upgrade apply' upgrade-plan.txt`,
    String.raw`grep -qE '^v[0-9]+\.[0-9]+\.[0-9]+$' target-version.txt && grep -q "$(cat target-version.txt)" upgrade-plan.txt`],
  "Certificate expiry": [String.raw`[ "$(wc -l < cert-expiry.txt)" -ge 1 ] && grep -qE '[A-Z][a-z]{2} [0-9]{1,2}, [0-9]{4} [0-9]{2}:[0-9]{2} UTC' cert-expiry.txt`,
    String.raw`[ -n "$CP" ] || exit 99; [ "$($CP 'sudo kubeadm certs check-expiration' | awk '/^apiserver /{print $2,$3,$4,$5,$6}')" = "$(head -1 cert-expiry.txt | sed 's/^ *//;s/ *$//')" ]`],
  "Secret as a volume": [String.raw`[ "$(jp secret db-cred -o jsonpath='{.data.PASSWORD}' | base64 -d)" = s3cret ]`,
    String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/db")].readOnly}')" = true ] && [ "$(jp deploy api -o jsonpath='{.spec.template.spec.volumes[*].secret.secretName}')" = db-cred ] && rt bash -c 'kubectl -n $NS rollout status deploy/api --timeout=60s'`],
  "Rolling update strategy and rollback": [String.raw`[ "$(jp deploy api -o jsonpath='{.spec.strategy.type}:{.spec.strategy.rollingUpdate.maxSurge}:{.spec.strategy.rollingUpdate.maxUnavailable}')" = RollingUpdate:1:0 ]`,
    String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.containers[0].image}')" = nginx:stable-alpine ] && rt bash -c '[ "$(kubectl -n $NS get deploy api -o jsonpath="{.metadata.annotations.deployment\.kubernetes\.io/revision}")" -ge 3 ]'`],
  "Taint and tolerate": [String.raw`kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}={.spec.taints[*].key}{"\n"}{end}' | grep -q "kubelab-$NS"`,
    String.raw`n=$(kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}={.spec.taints[*].key}{"\n"}{end}' | grep "kubelab-$NS" | head -1 | cut -d= -f1); [ "$(jp pod tolerant -o jsonpath='{.spec.tolerations[?(@.key=="kubelab-'$NS'")].value}:{.spec.tolerations[?(@.key=="kubelab-'$NS'")].effect}')" = reserved:NoSchedule ] && [ "$(jp pod tolerant -o jsonpath='{.spec.nodeSelector.kubernetes\.io/hostname}')" = "$(kubectl get node $n -o jsonpath='{.metadata.labels.kubernetes\.io/hostname}')" ] && rt bash -c '[ "$(kubectl -n '$NS' get pod tolerant -o jsonpath="{.spec.nodeName}")" = '$n' ]'`],
  "Quota and default limits": [String.raw`[ "$(jp resourcequota cap -o jsonpath='{.spec.hard.pods}:{.spec.hard.requests\.cpu}')" = 3:500m ]`,
    String.raw`[ "$(jp limitrange defaults -o jsonpath='{.spec.limits[0].type}:{.spec.limits[0].defaultRequest.cpu}:{.spec.limits[0].default.cpu}')" = Container:50m:100m ]`],
  "Scheduled job": [String.raw`[ "$(jp cronjob tick -o jsonpath='{.spec.schedule}:{.spec.concurrencyPolicy}')" = '*/5 * * * *:Forbid' ]`,
    String.raw`[ "$(jp cronjob tick -o jsonpath='{.spec.successfulJobsHistoryLimit}:{.spec.jobTemplate.spec.template.spec.containers[0].image}')" = 2:busybox:1.36 ] && jp cronjob tick -o jsonpath='{.spec.jobTemplate.spec.template.spec.containers[0].command} {.spec.jobTemplate.spec.template.spec.containers[0].args}' | grep -q 'echo.*tick'`],
  "StatefulSet with storage": [String.raw`[ "$(jp svc db -o jsonpath='{.spec.clusterIP}')" = None ] && [ "$(jp sts db -o jsonpath='{.spec.serviceName}:{.spec.replicas}:{.spec.template.spec.containers[0].image}')" = db:2:nginx:stable-alpine ]`,
    String.raw`[ "$(jp sts db -o jsonpath='{.spec.volumeClaimTemplates[0].metadata.name}:{.spec.volumeClaimTemplates[0].spec.resources.requests.storage}:{.spec.volumeClaimTemplates[0].spec.accessModes[0]}:{.spec.template.spec.containers[0].volumeMounts[0].mountPath}')" = data:64Mi:ReadWriteOnce:/usr/share/nginx/html ] && rt bash -c '[ "$(kubectl -n $NS get sts db -o jsonpath="{.status.readyReplicas}")" = 2 ]'`],
  "Egress policy": [String.raw`[ "$(jp netpol client-egress -o jsonpath='{.spec.podSelector.matchLabels.role}:{.spec.policyTypes[*]}')" = client:Egress ] && [ "$(jp netpol client-egress -o jsonpath='{.spec.egress[*].to[*].podSelector.matchLabels.app}')" = api ]`,
    String.raw`p=$(jp netpol client-egress -o jsonpath='{.spec.egress[*].ports[*].port}:{.spec.egress[*].ports[*].protocol}'); echo "$p" | grep -q '80' && echo "$p" | grep -q '53' && echo "$p" | grep -q UDP && [ "$(jp netpol client-egress -o jsonpath='{.spec.egress[*].to[*].namespaceSelector.matchLabels}')" = '{"kubernetes.io/metadata.name":"kube-system"}' ] && rt bash -c 'kubectl -n $NS exec client -- wget -T 3 -qO /dev/null http://api && [ "$(kubectl -n $NS exec client -- sh -c "wget -T 3 -qO /dev/null http://1.1.1.1 >/dev/null 2>&1; echo rc=\$?")" = rc=1 ]'`],
  "LoadBalancer Service": [String.raw`[ "$(jp svc edge-lb -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}')" = LoadBalancer:80:80 ]`,
    String.raw`[ "$(jp svc edge-lb -o jsonpath='{.spec.selector.app}')" = api ] && rt bash -c 'kubectl -n $NS get endpointslice -l kubernetes.io/service-name=edge-lb -o jsonpath="{.items[*].endpoints[*].conditions.ready}" | grep -q true'`],
  "CoreDNS configuration lookup": [String.raw`[ "$(cat dns-ip.txt)" = "$(kubectl -n kube-system get svc kube-dns -o jsonpath='{.spec.clusterIP}')" ]`,
    String.raw`[ "$(sed 's/^ *//;s/ *$//' forward.txt | head -1)" = "$(kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | grep -E '^ *forward ' | head -1 | sed 's/^ *//;s/ *$//')" ]`],
  "Pre-provisioned volume": [String.raw`[ "$(kubectl get pv pv-$NS -o jsonpath='{.spec.capacity.storage}:{.spec.accessModes[0]}:{.spec.persistentVolumeReclaimPolicy}:{.spec.storageClassName}:{.spec.hostPath.path}')" = "64Mi:ReadWriteOnce:Retain::/tmp/$NS" ]`,
    String.raw`[ "$(jp pvc static -o jsonpath='{.spec.volumeName}:{.spec.resources.requests.storage}')" = "pv-$NS:64Mi" ] && rt bash -c '[ "$(kubectl -n $NS get pvc static -o jsonpath="{.status.phase}")" = Bound ]'`],
  "Worker not Ready": [String.raw`[ -n "$W" ] || exit 99; [ "$($W 'systemctl is-active kubelet')" = active ]`,
    String.raw`[ -s node.txt ] && [ "$(kubectl get node "$(cat node.txt)" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')" = True ]`],
  "Scheduler down": [String.raw`[ -n "$CP" ] || exit 99; $CP "sudo grep -q -- '--kubeconfig=/etc/kubernetes/scheduler.conf\$' /etc/kubernetes/manifests/kube-scheduler.yaml"`,
    String.raw`rt bash -c '[ "$(kubectl -n kube-system get pod -l component=kube-scheduler -o jsonpath="{.items[0].status.containerStatuses[0].ready}")" = true ] && [ -n "$(kubectl -n $NS get pod probe -o jsonpath="{.spec.nodeName}")" ]'`],
  "Busiest Pod": [String.raw`[ "$(wc -l < busiest.txt)" -le 1 ] && grep -qE '^busy-' busiest.txt`,
    String.raw`rt bash -c '[ -s busiest.txt ] && [ "$(cat busiest.txt)" = "$(kubectl -n $NS top pod --no-headers --sort-by=cpu | head -1 | awk "{print \$1}")" ]'`],
  "Drain a node": [String.raw`[ -s drained.txt ] && kubectl get node "$(cat drained.txt)" -o name >/dev/null && { kubectl get events -A --field-selector reason=NodeNotSchedulable,involvedObject.name="$(cat drained.txt)" -o name; kubectl -n "$NS" get events --field-selector reason=Killing -o name; } | grep -q event`,
    String.raw`[ -s drained.txt ] && [ -z "$(kubectl get node "$(cat drained.txt)" -o jsonpath='{.spec.unschedulable}')" ] && rt bash -c '[ "$(kubectl -n $NS get deploy drainme -o jsonpath="{.status.readyReplicas}")" = 2 ]'`],
  "Container logs of one container": [String.raw`[ -s b.log ] && grep -q 'from-b' b.log`,
    String.raw`[ -s b.log ] && ! grep -q 'from-a' b.log`],
  "Policy blocks the backend": [String.raw`[ "$(jp netpol allow-client -o jsonpath='{.spec.podSelector.matchLabels.app}:{.spec.ingress[0].from[0].podSelector.matchLabels.role}:{.spec.ingress[0].ports[0].port}')" = api:client:80 ]`,
    String.raw`jp netpol deny-all >/dev/null && rt bash -c 'kubectl -n $NS exec client -- wget -T 3 -qO /dev/null http://api'`],
  "Priority for a critical workload": [String.raw`m=$(kubectl get priorityclass mid-$NS -o jsonpath='{.value}'); [ "$(kubectl get priorityclass urgent-$NS -o jsonpath='{.value}:{.preemptionPolicy}')" = "$((m * 2)):Never" ]`,
    String.raw`[ "$(jp deploy api -o jsonpath='{.spec.template.spec.priorityClassName}')" = urgent-$NS ] && rt kubectl -n $NS rollout status deploy/api --timeout=60s`],
  "Log sidecar": [String.raw`[ "$(jp deploy ledger -o jsonpath='{.spec.template.spec.initContainers[?(@.name=="shipper")].restartPolicy}:{.spec.template.spec.initContainers[?(@.name=="shipper")].image}')" = Always:busybox:1.36 ] && [ "$(jp deploy ledger -o jsonpath='{.spec.template.spec.initContainers[?(@.name=="shipper")].volumeMounts[?(@.name=="logs")].mountPath}:{.spec.template.spec.containers[?(@.name=="app")].volumeMounts[?(@.name=="logs")].mountPath}')" = /var/log/ledger:/var/log/ledger ] && jp deploy ledger -o jsonpath='{.spec.template.spec.volumes[?(@.name=="logs")]}' | grep -q emptyDir`,
    String.raw`[ "$(jp deploy ledger -o jsonpath='{.spec.template.spec.initContainers[?(@.name=="shipper")].name}')" = shipper ] && [ "$(jp deploy ledger -o jsonpath='{.spec.template.spec.containers[?(@.name=="app")].image}')" = busybox:1.36 ] && rt bash -c 'kubectl -n $NS rollout status deploy/ledger --timeout=60s && kubectl -n $NS logs deploy/ledger -c shipper --tail=20 | grep -q entry'`],
  "Autoscaler scale-down policy": [String.raw`[ "$(jp hpa api -o jsonpath='{.spec.behavior.scaleDown.stabilizationWindowSeconds}')" = 120 ] && [ "$(jp hpa api -o jsonpath='{.spec.behavior.scaleDown.policies[*].type}:{.spec.behavior.scaleDown.policies[*].value}:{.spec.behavior.scaleDown.policies[*].periodSeconds}')" = Pods:1:60 ]`,
    String.raw`[ "$(jp hpa api -o jsonpath='{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}/{.spec.scaleTargetRef.name}')" = 2/6/60/api ] && [ -n "$(jp hpa api -o jsonpath='{.spec.behavior.scaleDown.policies[0].type}')" ]`],
  "Weighted traffic split": [String.raw`[ "$(jp gateway front -o jsonpath='{.spec.gatewayClassName}:{.spec.listeners[0].port}:{.spec.listeners[0].protocol}')" = lab:80:HTTP ] && [ "$(jp httproute split -o jsonpath='{.spec.parentRefs[0].name}:{.spec.hostnames[0]}')" = "front:split-$NS.cka.test" ] && [ "$(jp httproute split -o jsonpath='{range .spec.rules[0].backendRefs[*]}{.name}={.weight}:{.port}{"\n"}{end}' | sort | tr '\n' ' ')" = "api-v2=20:80 api=80:80 " ]`,
    String.raw`jp httproute split >/dev/null && rt bash -c '[ "$(kubectl -n $NS get httproute split -o jsonpath="{.status.parents[0].conditions[?(@.type==\"Accepted\")].status}{.status.parents[0].conditions[?(@.type==\"ResolvedRefs\")].status}")" = TrueTrue ]'`],
  "TLS for an Ingress": [String.raw`[ "$(jp secret web-tls -o jsonpath='{.type}')" = kubernetes.io/tls ] && [ "$(jp secret web-tls -o jsonpath='{.data.tls\.crt}' | base64 -d)" = "$(cat tls.crt)" ]`,
    String.raw`[ "$(jp ingress secure -o jsonpath='{.spec.ingressClassName}:{.spec.rules[0].host}:{.spec.rules[0].http.paths[0].path}:{.spec.rules[0].http.paths[0].pathType}:{.spec.rules[0].http.paths[0].backend.service.name}:{.spec.rules[0].http.paths[0].backend.service.port.number}')" = "lab:tls-$NS.cka.test:/:Prefix:api:80" ] && [ "$(jp ingress secure -o jsonpath='{.spec.tls[0].hosts[0]}:{.spec.tls[0].secretName}')" = "tls-$NS.cka.test:web-tls" ]`],
  "Claim that will not bind": [String.raw`[ "$(jp pvc reports -o jsonpath='{.spec.accessModes[*]}:{.spec.storageClassName}')" = "ReadWriteOnce:manual-$NS" ] && [ "$(kubectl get pv vol-$NS -o jsonpath='{.spec.accessModes[*]}')" = ReadWriteOnce ]`,
    String.raw`[ "$(jp pvc reports -o jsonpath='{.spec.accessModes[*]}')" = ReadWriteOnce ] && rt bash -c '[ "$(kubectl -n $NS get pvc reports -o jsonpath="{.status.phase}:{.spec.volumeName}")" = "Bound:vol-$NS" ]'`],
  "Projected configuration": [String.raw`jp pod bundle -o jsonpath='{range .spec.volumes[*]}{.projected.sources[*].configMap.name}:{.projected.sources[*].secret.name}{"\n"}{end}' | grep -qx bundle-config:bundle-secret && [ "$(jp pod bundle -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/bundle")].readOnly}')" = true ]`,
    String.raw`jp pod bundle -o jsonpath='{.spec.volumes[*].projected.sources[*].secret.items[*].path}' | grep -qx private/password && rt bash -c '[ "$(kubectl -n $NS exec bundle -- cat /etc/bundle/mode)" = blue ] && [ "$(kubectl -n $NS exec bundle -- cat /etc/bundle/private/password)" = lab-only ]'`],
  "Kubelet that keeps restarting": [String.raw`[ -n "$W" ] || exit 99; $W "sudo grep -q 'clientCAFile: /etc/kubernetes/pki/ca.crt\$' /var/lib/kubelet/config.yaml" && [ "$($W 'systemctl is-active kubelet')" = active ]`,
    String.raw`[ -s node.txt ] && [ "$(kubectl get node "$(cat node.txt)" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')" = True ]`],
  "Pod without a shell": [String.raw`[ "$(jp pod sealed -o jsonpath='{.spec.ephemeralContainers[?(@.name=="probe")].image}:{.spec.ephemeralContainers[?(@.name=="probe")].targetContainerName}')" = busybox:1.36:app ]`,
    String.raw`[ -s procs.txt ] && grep -q pause procs.txt`],
  "Node agent DaemonSet": [String.raw`[ "$(jp ds node-agent -o jsonpath='{.spec.template.spec.initContainers[0].name}')" = prep ] && [ "$(jp ds node-agent -o jsonpath='{.spec.template.spec.initContainers[0].volumeMounts[0].name}{.spec.template.spec.containers[0].volumeMounts[0].name}')" = workwork ] && kubectl -n $NS get ds node-agent -o yaml | grep -q 'emptyDir:' && jp ds node-agent -o jsonpath='{.spec.template.spec.tolerations[*].key}' | grep -q node-role.kubernetes.io/control-plane`,
    String.raw`jp ds node-agent >/dev/null && rt bash -c 'd=$(kubectl -n $NS get ds node-agent -o jsonpath={.status.desiredNumberScheduled}); [ "$d" -gt 0 ] && [ "$d" = "$(kubectl -n $NS get ds node-agent -o jsonpath={.status.numberReady})" ] && kubectl -n $NS exec ds/node-agent -- test -f /work/ready'`],
  "Operator install": [String.raw`[ "$(helm status backup-operator -n $NS -o json | tr -d ' \n' | sed 's/.*"status":"\([a-z-]*\)".*/\1/')" = deployed ] && [ "$(kubectl get crd backups.$GROUP -o jsonpath='{.status.conditions[?(@.type=="Established")].status}')" = True ]`,
    String.raw`[ "$(jp backups.$GROUP nightly -o jsonpath='{.spec.schedule}')" = "0 2 * * *" ] && rt bash -c '[ "$(kubectl -n $NS get deploy backup-operator-controller -o jsonpath={.status.availableReplicas})" = 1 ]'`],
  "CoreDNS rewrite": [String.raw`kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | grep -qE "^ *rewrite name (exact )?legacy\.$NS\.svc\.cluster\.local api\.$NS\.svc\.cluster\.local *$"`,
    String.raw`kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | awk '$1=="rewrite"{r=NR} $1=="kubernetes"{k=NR} $1=="forward"{f=1} END{exit !(r && k && f && r<k)}' && rt bash -c 'kubectl -n $NS exec client -- nslookup legacy.$NS.svc.cluster.local | grep -q "$(kubectl -n $NS get svc api -o jsonpath={.spec.clusterIP})"'`],
  "Worker join command": [String.raw`j=$(tr -d '\\' < join.txt | tr '\n\t' '  ' | tr -s ' ' | sed 's/ *$//'); printf '%s\n' "$j" | grep -qE '^kubeadm join [^ ]+:[0-9]+ --token [a-z0-9]{6}\.[a-z0-9]{16} --discovery-token-ca-cert-hash sha256:[0-9a-f]{64}$'`,
    String.raw`j=$(tr -d '\\' < join.txt | tr '\n\t' '  ' | tr -s ' ' | sed 's/ *$//'); id=$(printf '%s' "$j" | sed -E 's/.*--token ([a-z0-9]{6})\..*/\1/'); exp=$(kubectl -n kube-system get secret bootstrap-token-$id -o jsonpath='{.data.expiration}' | base64 -d); left=$(( $(date -d "$exp" +%s) - $(date +%s) )); [ "$left" -gt 0 ] && [ "$left" -le 7260 ] && [ "$(printf '%s' "$j" | sed -E 's/.*sha256:([0-9a-f]{64}).*/\1/')" = "$(kubectl -n kube-public get cm cluster-info -o jsonpath='{.data.kubeconfig}' | awk '/certificate-authority-data/{print $2}' | base64 -d | openssl x509 -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 | awk '{print $NF}')" ]`],
  "Control-plane join command": [String.raw`j=$(tr -d '\\' < join-cp.txt | tr '\n\t' '  ' | tr -s ' ' | sed 's/ *$//'); printf '%s\n' "$j" | grep -qE '^kubeadm join [^ ]+:[0-9]+ --token [a-z0-9]{6}\.[a-z0-9]{16} --discovery-token-ca-cert-hash sha256:[0-9a-f]{64} --control-plane --certificate-key [0-9a-f]{64}$'`,
    String.raw`j=$(tr -d '\\' < join-cp.txt | tr '\n\t' '  ' | tr -s ' ' | sed 's/ *$//'); id=$(printf '%s' "$j" | sed -E 's/.*--token ([a-z0-9]{6})\..*/\1/'); kubectl -n kube-system get secret kubeadm-certs -o name | grep -q secret && kubectl -n kube-system get secret bootstrap-token-$id -o name | grep -q secret`]
};

// Generates KEY-check.sh: runs every outcome check and prints a JSON map that the review page can import.
function gradeScript(e) {
  const L = ['#!/usr/bin/env bash', '# shellcheck disable=SC2034  # CP, W and GROUP are used only by some task snippets',
    '# Machine checks for ' + e.key + '. Usage: bash ' + e.key + '-check.sh LAB_CONTEXT [\'ssh cp\'] [\'ssh worker\']',
    '# Run it from the directory where the setup script ran (or export LAB_ROOT). Needs kubectl, and helm for Helm tasks.',
    'CTX="${1:?Pass the lab cluster context as the first argument}"; CP="${2:-}"; W="${3:-}"',
    'ROOT="${LAB_ROOT:-$PWD}"; KEY=' + e.key + '; GROUP="$KEY.lab.example"; FLAG="$(mktemp)"; trap \'rm -f "$FLAG"\' EXIT',
    'kubectl() { command kubectl --context "$CTX" "$@"; }',
    'helm() { command helm --kube-context "$CTX" "$@"; }',
    'jp() { kubectl -n "$NS" get "$@"; }',
    'export -f kubectl helm jp  # so rt bash -c clauses see the context-bound helpers',
    'rt() { if [ -n "${STATIC:-}" ]; then : > "$FLAG"; return 0; fi; "$@"; }  # runtime-only clause; STATIC=1 skips it',
    'RESULT=""',
    'chk() { # task outcome function',
    '  local rc; rm -f "$FLAG"',
    '  printf \'### task %02d outcome %d\\n\' "$(( $1 + 1 ))" "$2" >> "${CHECK_LOG:-/dev/null}"  # CHECK_LOG=file CHECK_DEBUG=1 keeps a trace of every clause',
    '  ( set -e${CHECK_DEBUG:+x}; NS="$KEY-q$(printf %02d $(( $1 + 1 )))"; export NS; cd "$ROOT/$KEY/$NS"; "$3" ) >/dev/null 2>>"${CHECK_LOG:-/dev/null}"; rc=$?',
    '  if [ $rc -eq 0 ]; then st=PASS; [ -e "$FLAG" ] && st=PASS-STATIC; RESULT="$RESULT\\"$(( $1 ))-$2\\":true,"',
    '  elif [ $rc -eq 99 ]; then st=SKIP',
    '  else st=FAIL; RESULT="$RESULT\\"$(( $1 ))-$2\\":false,"; fi',
    '  printf \'task %02d outcome %d %-12s %s\\n\' "$(( $1 + 1 ))" "$2" "$st" "$4"',
    '}'];
  e.order.forEach((id, i) => {
    const row = examCases[id], c = examChecks[row[1]];
    [0, 1].forEach(n => L.push('c_' + i + '_' + n + '() {', '  ' + c[n], '}', 'chk ' + i + ' ' + n + ' c_' + i + '_' + n + " '" + row[1].replace(/'/g, '') + "'"));
  });
  L.push('echo', 'echo "SKIP = needs ssh arguments. Mark skipped outcomes by hand."', 'echo "RESULT_JSON={${RESULT%,}}"');
  return L.join('\n') + '\n';
}
function downloadGrader() {
  const url = URL.createObjectURL(new Blob([gradeScript(state.exam)], {type: 'text/plain'}));
  const a = document.createElement('a'); a.href = url; a.download = state.exam.key + '-check.sh'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function applyGrades() {
  const e = state.exam, text = $('#grades').value, m = text.match(/\{[^{}]*\}/);
  let d; try { d = JSON.parse(m ? m[0] : text); } catch { return notice('Import failed', 'Paste the RESULT_JSON line printed by the check script.'); }
  let n = 0;
  for (const [k, v] of Object.entries(d)) if (/^\d{1,2}-[01]$/.test(k) && typeof v === 'boolean' && +k.split('-')[0] < e.order.length) { e.grades[k] = v; n++; }
  save(); render(); notice('Results applied', n + ' outcomes were filled in. Review them and mark any skipped outcome yourself.');
}
