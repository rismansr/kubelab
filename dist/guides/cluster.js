// Worked guides for the lessons, one file per domain. The eight short lesson fields (data.js, extra.js, topics-more.js) stay
// the part a learner can edit; a guide adds the depth around them and never overwrites a saved edit.
//   how     how it works, one idea per entry
//   steps   the worked answer to the Hands-on task: [where, what and why, commands, expected output (optional)]
//           where: '' = any terminal with kubectl; 'cp1', 'w1' or 'node' = a shell on that machine
//   asks    other ways the exam can put it: [task, answer]
//   faults  [what you see, what it means and what to do]
//   docs    pages to know: [title, path under kubernetes.io/docs/ or a full https address]
// Steps with where '' and no Pod-only command run against a real API server in CI (docs/verification/lesson-solution-check.sh).
const lessonGuides = {};
const sh = String.raw;

Object.assign(lessonGuides, {
  '0-0': {
    how: [
      'A Role is a list of rules. Each rule joins API groups, resources and verbs. It names nobody.',
      'A RoleBinding joins one Role (roleRef) to one or more subjects: a User, a Group or a ServiceAccount.',
      'RBAC only adds permission. There is no deny rule, so what a subject can do is the sum of every binding that names it.',
      'roleRef cannot be changed after creation. To point a binding at another Role, delete the binding and create it again.',
      'A ServiceAccount is named system:serviceaccount:<namespace>:<name> when you test it with --as.'
    ],
    steps: [
      ['', 'Create the Role. The core API group is the default for pods, so no group is needed.', sh`kubectl create role pod-reader --verb=get,list --resource=pods -n lab`],
      ['', 'Bind it to the user. The binding must be in the namespace where access is wanted.', sh`kubectl create rolebinding pod-reader-binding --role=pod-reader --user=ana -n lab`],
      ['', 'Prove both sides: what is allowed, and what is still refused.', sh`kubectl auth can-i list pods --as=ana -n lab
kubectl auth can-i delete pods --as=ana -n lab
kubectl auth can-i list pods --as=ana -n default`, 'yes\nno\nno']
    ],
    asks: [
      ['Give the ServiceAccount builder in lab the right to create Deployments and read Pod logs.', 'kubectl create role builder --verb=create --resource=deployments.apps -n lab\nkubectl create role log-reader --verb=get --resource=pods,pods/log -n lab\n# then one rolebinding for each, with --serviceaccount=lab:builder'],
      ['Which permissions does this ServiceAccount have?', 'kubectl auth can-i --list --as=system:serviceaccount:lab:builder -n lab'],
      ['Allow reading only one named ConfigMap.', 'kubectl create role one-cm --verb=get --resource=configmaps --resource-name=app-config -n lab']
    ],
    faults: [
      ['can-i answers no after you created everything', 'The binding is in another namespace, the subject is misspelled, or a ServiceAccount subject lacks its namespace. Read it with kubectl describe rolebinding.'],
      ['Reading logs is forbidden although get pods works', 'Logs are the subresource pods/log and need their own entry in resources.'],
      ['cannot change roleRef', 'Delete the RoleBinding and create it with the right Role.']
    ],
    docs: [['Using RBAC Authorization', 'reference/access-authn-authz/rbac/']]
  },
  '0-1': {
    how: [
      'The kubelet on each node reads every file in staticPodPath, set in /var/lib/kubelet/config.yaml. On kubeadm that is /etc/kubernetes/manifests.',
      'It starts those Pods by itself, with no scheduler and no API server. This is how the control plane can start before the API exists.',
      'For each one the kubelet publishes a read-only mirror Pod in the API, named <pod>-<node>, such as kube-apiserver-cp1.',
      'Deleting the mirror Pod changes nothing. Edit or move the file, and the kubelet restarts or stops the Pod.'
    ],
    steps: [
      ['cp1', 'Confirm which directory the kubelet watches, then list it.', sh`sudo grep staticPodPath /var/lib/kubelet/config.yaml
sudo ls -l /etc/kubernetes/manifests`, 'staticPodPath: /etc/kubernetes/manifests'],
      ['cp1', 'See the running container for the manifest you found.', sh`sudo crictl ps --name kube-apiserver`],
      ['', 'The same component as the API shows it. The node name is the suffix.', sh`kubectl get pods -n kube-system -o wide | grep apiserver`]
    ],
    asks: [
      ['Run nginx as a static Pod named web on node w1.', '# on w1; check staticPodPath first and create the directory if it is missing\nkubectl run web --image=nginx:stable --dry-run=client -o yaml > web.yaml   # where kubectl works\nsudo cp web.yaml /etc/kubernetes/manifests/web.yaml\n# it appears in the API as web-w1'],
      ['Stop the scheduler without deleting its manifest.', 'sudo mv /etc/kubernetes/manifests/kube-scheduler.yaml /root/\n# move it back to start it again'],
      ['Which Pods in kube-system are static?', "kubectl get pods -n kube-system -o jsonpath='{range .items[?(@.metadata.ownerReferences[0].kind==\"Node\")]}{.metadata.name}{\"\\n\"}{end}'"]
    ],
    faults: [
      ['The static Pod never appears', 'The YAML does not parse or the file is in another directory. Read sudo journalctl -u kubelet -n 50 on that node.'],
      ['Two copies of a component, or odd restarts', 'A backup file is inside the manifests directory. The kubelet runs every file there except hidden ones. Move the copy out.'],
      ['A static Pod that uses a ConfigMap or Secret is rejected', 'Static Pods cannot reference API objects. Use a hostPath file instead.']
    ],
    docs: [['Create static Pods', 'tasks/configure-pod-container/static-pod/']]
  },
  '0-2': {
    how: [
      'Helm: a chart is a package of templates. values.yaml holds the defaults, and --set or -f overrides them. An installed copy is a release.',
      'Every install, upgrade and rollback adds a revision to the release. A rollback is a new revision with old content.',
      'CRDs in a chart\'s crds/ directory are installed once. helm upgrade does not update them and helm uninstall does not remove them.',
      'Kustomize: a base is plain YAML plus a kustomization.yaml. An overlay lists the base in resources and changes it with namePrefix, images, replicas, labels or patches.',
      'kubectl has Kustomize built in: kubectl kustomize DIR prints, kubectl apply -k DIR applies.'
    ],
    steps: [
      ['', 'Read what the overlay produces before you apply it. Check the name, the namespace and the replica count.', sh`kubectl kustomize overlays/dev`],
      ['', 'Apply it with -k, not -f.', sh`kubectl apply -k overlays/dev`],
      ['', 'Confirm the object that exists now.', sh`kubectl get deployment dev-api -n lab`]
    ],
    asks: [
      ['Install version 1.2.3 of a chart from a repository in its own namespace.', 'helm repo add NAME URL && helm repo update\nhelm search repo NAME/CHART --versions | head\nhelm install RELEASE NAME/CHART --version 1.2.3 -n NS --create-namespace'],
      ['Which value turns the CRDs off, and what would be rendered?', 'helm show values NAME/CHART | grep -n -i -A3 crd\nhelm template RELEASE NAME/CHART --set KEY=false > rendered.yaml'],
      ['Change one value of a release and keep the rest.', 'helm get values RELEASE -n NS\nhelm upgrade RELEASE NAME/CHART -n NS --reuse-values --set KEY=VALUE'],
      ['Change the image tag in an overlay without editing the base.', '# in overlays/dev/kustomization.yaml\nimages:\n- name: nginx\n  newTag: 1.29-alpine']
    ],
    faults: [
      ['apply -f on an overlay: no matches for kind "Kustomization"', 'kubectl read kustomization.yaml as an object. Use apply -k.'],
      ['cannot re-use a name that is still in use', 'The release exists. Use helm upgrade --install, or uninstall it first.'],
      ['helm list shows nothing', 'Releases belong to a namespace. Use -A or -n.']
    ],
    docs: [['Declarative Management Using Kustomize', 'tasks/manage-kubernetes-objects/kustomization/'], ['Using Helm', 'https://helm.sh/docs/intro/using_helm/']]
  },
  '0-3': {
    how: [
      'kubeadm init checks the node (preflight), creates the certificates, writes the static Pod manifests, and stores its configuration in the cluster.',
      'It does not install a container runtime before that, nor a network plugin after it. Both are your steps.',
      'The Pod CIDR you give kubeadm must be the one the CNI plugin uses, and must not overlap the node or Service networks.',
      'Workers join with a token and the hash of the cluster CA. The kubelet then gets its own certificate through a CSR.'
    ],
    steps: [
      ['cp1', 'Check the runtime answers on its socket. kubeadm needs this before anything else.', sh`sudo systemctl is-active containerd
sudo crictl info | head -5`],
      ['cp1', 'Initialise from the file. Preflight errors stop it here, so fix the setting it names.', sh`sudo kubeadm init --config kubeadm.yaml`],
      ['cp1', 'Give your login user a kubeconfig, as the output of init says.', sh`mkdir -p $HOME/.kube
sudo cp /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown $(id -u):$(id -g) $HOME/.kube/config`],
      ['cp1', 'The node is NotReady until a CNI runs. Install one with the same Pod CIDR (the lab uses Calico with 10.244.0.0/16).', sh`kubectl apply -f calico.yaml
kubectl get nodes -w`],
      ['cp1', 'Print the join command for the worker.', sh`sudo kubeadm token create --print-join-command`],
      ['w1', 'Run what it printed, as root.', sh`sudo kubeadm join <cp1-ip>:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash>`],
      ['', 'Both nodes become Ready and the system Pods run.', sh`kubectl get nodes -o wide
kubectl get pods -A`]
    ],
    asks: [
      ['Initialise with a fixed Pod network and API address, without a file.', 'sudo kubeadm init --pod-network-cidr=10.244.0.0/16 --apiserver-advertise-address=<cp1-ip>'],
      ['The node has two runtimes. Tell kubeadm which socket to use.', 'sudo kubeadm init --cri-socket=unix:///run/containerd/containerd.sock'],
      ['Start over on a node where init failed half way.', 'sudo kubeadm reset -f\n# it leaves /etc/cni/net.d and iptables rules; remove the CNI files before the next init']
    ],
    faults: [
      ['Node stays NotReady: cni plugin not initialized', 'No network plugin yet, or its Pods fail. Read kubectl get pods -A and the plugin logs.'],
      ['CoreDNS stays Pending or ContainerCreating', 'Same cause: it waits for the Pod network.'],
      ['Join hangs or times out', 'The worker cannot reach port 6443 on cp1, or the token expired. Test with nc -zv <cp1-ip> 6443.']
    ],
    docs: [['Creating a cluster with kubeadm', 'setup/production-environment/tools/kubeadm/create-cluster-kubeadm/'], ['Installing kubeadm', 'setup/production-environment/tools/kubeadm/install-kubeadm/']]
  },
  '0-4': {
    how: [
      'Go up one minor version at a time. Control plane first, because a kubelet may be older than the API server but never newer.',
      'pkgs.k8s.io has one repository for each minor version. Until you change the version in /etc/apt/sources.list.d/kubernetes.list, apt cannot see the new packages.',
      'The package version and the cluster version are written differently: apt wants kubeadm=\'1.37.4-*\', kubeadm wants v1.37.4.',
      'kubeadm upgrade apply runs once, on the first control-plane node. Every other node, control plane or worker, uses kubeadm upgrade node.',
      'kubeadm does not upgrade the kubelet or kubectl. Drain, install the packages, restart the kubelet, uncordon.'
    ],
    steps: [
      ['cp1', 'Point apt at the next minor version. This example goes from 1.36 to 1.37; use the versions your task names.', sh`sudo sed -i 's#/v1.36/#/v1.37/#' /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update
apt-cache madison kubeadm | head -3`],
      ['cp1', 'Upgrade kubeadm itself, then read the plan.', sh`sudo apt-mark unhold kubeadm
sudo apt-get install -y kubeadm='1.37.4-*'
sudo apt-mark hold kubeadm
kubeadm version -o short
sudo kubeadm upgrade plan`],
      ['cp1', 'Upgrade the control plane. Answer y, or add -y.', sh`sudo kubeadm upgrade apply v1.37.4`],
      ['cp1', 'Now the kubelet of this node.', sh`kubectl drain cp1 --ignore-daemonsets
sudo apt-mark unhold kubelet kubectl
sudo apt-get install -y kubelet='1.37.4-*' kubectl='1.37.4-*'
sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload
sudo systemctl restart kubelet
kubectl uncordon cp1`],
      ['w1', 'On the worker: the same repository change, then kubeadm, then upgrade node.', sh`sudo sed -i 's#/v1.36/#/v1.37/#' /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update
sudo apt-mark unhold kubeadm
sudo apt-get install -y kubeadm='1.37.4-*'
sudo apt-mark hold kubeadm
sudo kubeadm upgrade node`],
      ['', 'Drain the worker from a machine where kubectl works.', sh`kubectl drain w1 --ignore-daemonsets --delete-emptydir-data`],
      ['w1', 'Then its kubelet.', sh`sudo apt-mark unhold kubelet kubectl
sudo apt-get install -y kubelet='1.37.4-*' kubectl='1.37.4-*'
sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload
sudo systemctl restart kubelet`],
      ['', 'Let Pods back in and compare the VERSION column.', sh`kubectl uncordon w1
kubectl get nodes`]
    ],
    asks: [
      ['Upgrade only the control plane, not the workers.', 'Do the cp1 steps and stop. The VERSION column of kubectl get nodes shows each kubelet, so w1 keeps the old version. That is a supported state.'],
      ['Upgrade to a newer patch of the same minor version.', 'The repository line stays as it is. apt-get update, then the same steps with the new patch number.'],
      ['Show what would change without changing it.', 'sudo kubeadm upgrade apply v1.37.4 --dry-run']
    ],
    faults: [
      ['Version \'1.37.4-*\' for \'kubeadm\' was not found', 'The repository file still names the old minor version, or apt-get update was not run.'],
      ['upgrade plan offers only patches of the current minor', 'kubeadm itself is still the old version. Upgrade the kubeadm package first.'],
      ['kubectl get nodes still shows the old version', 'The kubelet package was not upgraded or the kubelet not restarted. The column is the kubelet version, not the API server version.'],
      ['drain stops at a Pod with local storage or no controller', 'Read which one it names. --delete-emptydir-data accepts losing emptyDir data. --force deletes bare Pods for good.']
    ],
    docs: [['Upgrading kubeadm clusters', 'tasks/administer-cluster/kubeadm/kubeadm-upgrade/'], ['Changing the package repository', 'tasks/administer-cluster/kubeadm/change-package-repository/'], ['Upgrading Linux nodes', 'tasks/administer-cluster/kubeadm/upgrading-linux-nodes/']]
  },
  '0-5': {
    how: [
      'All clients and nodes use one address, controlPlaneEndpoint: a DNS name or virtual IP in front of every API server. Set it at kubeadm init. It cannot be added to a running single-node cluster with a simple edit.',
      'API servers are all active at once. The scheduler and the controller manager run on every control-plane node, but only the holder of a Lease works.',
      'etcd needs a majority to accept writes: 2 of 3, 3 of 5. Four members tolerate no more failures than three, so use odd numbers.',
      'Stacked etcd runs a member on each control-plane node. External etcd runs on its own hosts: more machines, but losing a control-plane node does not cost an etcd member.',
      'Shared certificates reach the next control-plane node with --upload-certs. They are stored encrypted for two hours.'
    ],
    steps: [
      ['', 'Find the address clients use and check that it answers.', sh`kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}{"\n"}'
kubectl get --raw=/readyz`],
      ['', 'Was the cluster built for more control-plane nodes? An empty answer means no shared endpoint was set.', sh`kubectl -n kube-system get cm kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | grep controlPlaneEndpoint`],
      ['', 'See which instance holds each leader lease.', sh`kubectl get lease -n kube-system kube-scheduler kube-controller-manager`],
      ['cp1', 'How an HA cluster starts. Read it here; it needs a load balancer and three machines.', sh`sudo kubeadm init --control-plane-endpoint "<lb-name>:6443" --upload-certs --pod-network-cidr=10.244.0.0/16
# on the second and third control-plane node, the longer join command it prints:
sudo kubeadm join <lb-name>:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash> --control-plane --certificate-key <key>`]
    ],
    asks: [
      ['The certificate key expired. Get a new join command for a control-plane node.', 'sudo kubeadm init phase upload-certs --upload-certs   # prints a key\nsudo kubeadm token create --print-join-command --certificate-key <key>'],
      ['List the etcd members and check their health.', 'sudo etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt --key=/etc/kubernetes/pki/etcd/healthcheck-client.key member list -w table\n# the same flags with: endpoint health --cluster'],
      ['How many members can fail in a cluster of five?', 'Two. Three remain, which is still a majority.']
    ],
    faults: [
      ['Joining a control-plane node: unable to add a new control plane instance to a cluster that doesn\'t have a stable controlPlaneEndpoint address', 'The cluster was initialised without --control-plane-endpoint.'],
      ['The second node cannot download certificates', 'More than two hours passed. Upload them again.'],
      ['API answers but every write fails', 'etcd has lost its majority. Bring members back before touching anything else.']
    ],
    docs: [['Creating Highly Available Clusters with kubeadm', 'setup/production-environment/tools/kubeadm/high-availability/'], ['Options for Highly Available Topology', 'setup/production-environment/tools/kubeadm/ha-topology/']]
  },
  '0-6': {
    how: [
      'CRI: the kubelet calls the runtime through a socket, for example unix:///run/containerd/containerd.sock. crictl uses the same one.',
      'CNI: the runtime calls the plugin binaries in /opt/cni/bin with the configuration in /etc/cni/net.d. No file there means a NotReady node.',
      'CSI: a driver registers a CSIDriver object, and each node it runs on has an entry in CSINode.',
      'Installing a CNI is a normal exam step: apply the manifest or chart, set the Pod CIDR, wait for the DaemonSet, and check the nodes become Ready.',
      'Not every plugin enforces NetworkPolicy. Flannel alone does not. Calico and Cilium do.'
    ],
    steps: [
      ['', 'Runtime and version of each node, from the API.', sh`kubectl get nodes -o custom-columns=NODE:.metadata.name,RUNTIME:.status.nodeInfo.containerRuntimeVersion`],
      ['', 'The network plugin is usually a DaemonSet. The storage drivers are objects of their own.', sh`kubectl get ds -A
kubectl get csidrivers
kubectl get csinodes`],
      ['w1', 'On the node: the socket, the CNI configuration and its binaries.', sh`sudo crictl info | grep -i -m3 -E 'runtime|cni'
cat /etc/crictl.yaml
sudo ls /etc/cni/net.d /opt/cni/bin`]
    ],
    asks: [
      ['Install a CNI that supports NetworkPolicy from the manifest at a given address, for Pod CIDR 10.244.0.0/16.', 'curl -LO <address>\ngrep -n -A1 CIDR calico.yaml   # set the pool to 10.244.0.0/16 if the manifest names another\nkubectl create -f calico.yaml   # create, because some CNI manifests are too large for client-side apply\nkubectl get pods -A -w'],
      ['Which Pod CIDR did the cluster start with?', "kubectl get cm kubeadm-config -n kube-system -o jsonpath='{.data.ClusterConfiguration}' | grep podSubnet"],
      ['crictl prints a warning about the endpoint. Fix it.', "printf 'runtime-endpoint: unix:///run/containerd/containerd.sock\\n' | sudo tee /etc/crictl.yaml"]
    ],
    faults: [
      ['FailedCreatePodSandBox', 'The runtime or the CNI plugin failed. Read the event text, then the plugin Pod on that node.'],
      ['Pods on one node cannot reach Pods on another', 'The plugin Pod on that node, or a firewall between the nodes, blocks the overlay.'],
      ['NetworkPolicies exist but nothing is blocked', 'The plugin does not enforce them.']
    ],
    docs: [['Network Plugins', 'concepts/extend-kubernetes/compute-storage-net/network-plugins/'], ['Installing Addons', 'concepts/cluster-administration/addons/'], ['Debugging with crictl', 'tasks/debug/debug-cluster/crictl/']]
  },
  '0-7': {
    how: [
      'A CustomResourceDefinition adds a type to the API: group, version, kind, plural name and a schema. After that, kubectl get and explain work on it.',
      'The CRD name is always <plural>.<group>, such as widgets.lab.example.com.',
      'The API server only stores and validates custom resources. An operator is a normal Deployment that watches them and does the work.',
      'Install order matters: CRDs first, wait until they are Established, then the operator, then the custom resources.'
    ],
    steps: [
      ['', 'Find the group, the version and whether it is namespaced.', sh`kubectl api-resources --api-group=lab.example.com
kubectl explain widget.spec`],
      ['', 'Create one. apiVersion is group/version.', sh`kubectl apply -f - <<'EOF'
apiVersion: lab.example.com/v1
kind: Widget
metadata:
  name: sample
  namespace: lab
spec:
  size: 3
EOF`],
      ['', 'Read it back. There is no status, because no controller watches Widgets.', sh`kubectl get widgets -n lab
kubectl get widget sample -n lab -o jsonpath='{.spec.size}{"\n"}'`]
    ],
    asks: [
      ['Which custom resources does one API group add?', 'kubectl api-resources --api-group=lab.example.com\nkubectl get crd | grep lab.example.com'],
      ['Which fields may a Widget have, all levels at once?', 'kubectl explain widget --recursive'],
      ['Install an operator from a manifest and prove it works.', 'kubectl apply -f crds.yaml\nkubectl wait --for=condition=Established crd/NAME --timeout=60s\nkubectl apply -f operator.yaml\nkubectl get deploy -n OPERATOR_NS\n# create a custom resource, then read its status']
    ],
    faults: [
      ['no matches for kind "Widget" in version …', 'The CRD is missing or not Established yet, or the apiVersion is wrong.'],
      ['The resource exists but nothing happens', 'The operator is not running, or watches another namespace. Read its Deployment and logs.'],
      ['The CRD hangs in Terminating', 'Custom resources with finalizers remain and their operator is gone. Bring the operator back so it can finish.']
    ],
    docs: [['Custom Resources', 'concepts/extend-kubernetes/api-extension/custom-resources/'], ['Operator pattern', 'concepts/extend-kubernetes/operator/']]
  },
  '0-8': {
    how: [
      'etcd holds every API object. It does not hold the files in persistent volumes or container images.',
      'etcdctl talks to a running etcd over TLS and takes the snapshot. etcdutl works on files: snapshot status and snapshot restore.',
      'The certificate paths are in the etcd manifest: --trusted-ca-file, --cert-file, --key-file. Read them there rather than from memory.',
      'A restore only writes a new data directory. etcd uses it after you change the hostPath of the etcd-data volume in /etc/kubernetes/manifests/etcd.yaml.',
      'Everything created after the snapshot is gone after the restore.'
    ],
    steps: [
      ['cp1', 'Read the endpoint and the file paths.', sh`sudo grep -E 'listen-client-urls|trusted-ca-file|cert-file|key-file|data-dir' /etc/kubernetes/manifests/etcd.yaml`],
      ['cp1', 'Take the snapshot.', sh`sudo etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key \
  snapshot save /tmp/cka-etcd.db
sudo etcdutl snapshot status /tmp/cka-etcd.db -w table`],
      ['cp1', 'Restore into a directory that does not exist yet.', sh`sudo etcdutl snapshot restore /tmp/cka-etcd.db --data-dir /var/lib/etcd-restore`],
      ['cp1', 'Stop the API server first, so nothing writes while etcd changes. Moving the manifest stops the static Pod.', sh`sudo mv /etc/kubernetes/manifests/kube-apiserver.yaml /root/`],
      ['cp1', 'Keep a copy of the etcd manifest outside the directory, then change the hostPath of the volume etcd-data. Leave the mountPath and --data-dir alone: inside the container the path stays /var/lib/etcd.', sh`sudo cp /etc/kubernetes/manifests/etcd.yaml /root/etcd.yaml.bak
sudo sed -i 's#path: /var/lib/etcd$#path: /var/lib/etcd-restore#' /etc/kubernetes/manifests/etcd.yaml
sudo grep -B3 -A1 'name: etcd-data' /etc/kubernetes/manifests/etcd.yaml`],
      ['cp1', 'Wait until etcd runs again, then bring the API server back. Allow a minute or two.', sh`sudo crictl ps --name etcd
sudo mv /root/kube-apiserver.yaml /etc/kubernetes/manifests/
sleep 60
kubectl get --raw=/readyz
kubectl get nodes`]
    ],
    asks: [
      ['The task gives you its own certificate files for the backup.', 'Use exactly those three paths with --cacert, --cert and --key. The endpoint is in the task or the manifest.'],
      ['Restore a snapshot file that already exists.', 'Skip the save. Restore it to a new directory and change the etcd-data hostPath as above.'],
      ['Prove that the restore worked.', 'Create a ConfigMap after the snapshot. After the restore it must be gone.'],
      ['The cluster will be upgraded later. What else should know the new directory?', 'kubeadm. Set etcd.local.dataDir in the kubeadm-config ConfigMap, or the next kubeadm upgrade writes a manifest for the old directory.']
    ],
    faults: [
      ['context deadline exceeded', 'Wrong endpoint or missing certificate flags. etcd only accepts TLS clients.'],
      ['data-dir … not empty or could not be read', 'Restore needs a new or empty directory.'],
      ['Nothing changed after the restore', 'The manifest still points at the old directory.'],
      ['The API does not return', 'Read sudo crictl ps -a --name etcd and its logs. A typo in the path or a wrong indent is the usual cause. Put the copy back.']
    ],
    docs: [['Operating etcd clusters for Kubernetes', 'tasks/administer-cluster/configure-upgrade-etcd/']]
  },
  '0-9': {
    how: [
      'Cluster-scoped things (nodes, persistentvolumes, namespaces, storageclasses) and URLs such as /healthz need a ClusterRole.',
      'ClusterRole + ClusterRoleBinding: everywhere. ClusterRole + RoleBinding: only in the namespace of the binding, and only for namespaced resources.',
      'The built-in ClusterRoles view, edit, admin and cluster-admin save time. Bind view with a RoleBinding to give read access to one namespace.',
      'view does not include Secrets, because reading them can hand out further access.'
    ],
    steps: [
      ['', 'Create the identity and the cluster-wide rule.', sh`kubectl create serviceaccount auditor -n lab
kubectl create clusterrole node-reader --verb=get,list,watch --resource=nodes
kubectl create clusterrolebinding node-reader --clusterrole=node-reader --serviceaccount=lab:auditor`],
      ['', 'Reuse the built-in view role, bound in one namespace.', sh`kubectl create rolebinding auditor-view --clusterrole=view --serviceaccount=lab:auditor -n lab`],
      ['', 'Test the four corners.', sh`kubectl auth can-i list nodes --as=system:serviceaccount:lab:auditor
kubectl auth can-i list pods -n lab --as=system:serviceaccount:lab:auditor
kubectl auth can-i list pods -n default --as=system:serviceaccount:lab:auditor
kubectl auth can-i get secrets -n lab --as=system:serviceaccount:lab:auditor`, 'yes\nyes\nno\nno']
    ],
    asks: [
      ['Reuse one ClusterRole so a ServiceAccount can restart Deployments in lab and nowhere else.', 'kubectl create clusterrole restarter --verb=get,patch --resource=deployments.apps\nkubectl create rolebinding restarter --clusterrole=restarter --serviceaccount=lab:oncall -n lab'],
      ['Which bindings mention this ServiceAccount?', 'kubectl get rolebinding,clusterrolebinding -A -o wide | grep auditor'],
      ['Use a ServiceAccount in a Deployment.', 'kubectl set serviceaccount deploy/web auditor -n lab']
    ],
    faults: [
      ['A RoleBinding for nodes has no effect', 'Nodes have no namespace. Use a ClusterRoleBinding.'],
      ['The account can suddenly read every namespace', 'A ClusterRoleBinding was used where a RoleBinding was meant.']
    ],
    docs: [['Using RBAC Authorization', 'reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding']]
  },
  '0-10': {
    how: [
      'Swap: the kubelet refuses to start with swap on by default. swapoff -a acts now, /etc/fstab decides after a reboot.',
      'Kernel: overlay and br_netfilter must be loaded, and net.ipv4.ip_forward must be 1.',
      'Runtime: containerd and the kubelet must use the same cgroup driver. On systemd hosts that is SystemdCgroup = true in /etc/containerd/config.toml.',
      'From 1.35 the kubelet does not start on cgroup v1 by default. stat -fc %T /sys/fs/cgroup must print cgroup2fs.',
      'Each setting has a "now" command and a "survives reboot" file. A task usually wants both.'
    ],
    steps: [
      ['node', 'Swap, now and after a reboot.', sh`sudo swapoff -a
sudo sed -ri 's@^([^#].*\sswap\s.*)$@# \1@' /etc/fstab
swapon --show`],
      ['node', 'Kernel modules. modprobe takes one module at a time unless you add -a: a second word is read as a parameter of the first.', sh`printf 'overlay\nbr_netfilter\n' | sudo tee /etc/modules-load.d/k8s.conf
sudo modprobe -a overlay br_netfilter
lsmod | grep -E 'overlay|br_netfilter'`],
      ['node', 'Kernel parameters, from a file so they persist.', sh`printf 'net.ipv4.ip_forward = 1\nnet.bridge.bridge-nf-call-iptables = 1\nnet.bridge.bridge-nf-call-ip6tables = 1\n' | sudo tee /etc/sysctl.d/99-k8s.conf
sudo sysctl --system
sysctl net.ipv4.ip_forward`],
      ['node', 'The cgroup driver of containerd.', sh`sudo mkdir -p /etc/containerd
containerd config default | sudo tee /etc/containerd/config.toml >/dev/null
sudo sed -i 's/SystemdCgroup = false/SystemdCgroup = true/' /etc/containerd/config.toml
sudo systemctl restart containerd`],
      ['node', 'Let kubeadm confirm it.', sh`sudo kubeadm init phase preflight`]
    ],
    asks: [
      ['Install a package file you were given and enable its service.', 'sudo dpkg -i ./package.deb\nsudo systemctl enable --now NAME.service\nsystemctl is-active NAME.service'],
      ['Set one kernel parameter persistently without a reboot.', "echo 'net.ipv4.ip_forward = 1' | sudo tee /etc/sysctl.d/99-task.conf\nsudo sysctl -p /etc/sysctl.d/99-task.conf"]
    ],
    faults: [
      ['[ERROR Swap] running with swap on is not supported', 'swapoff -a, and comment the line in /etc/fstab.'],
      ['cannot stat /proc/sys/net/bridge/…', 'br_netfilter is not loaded.'],
      ['Pods restart for no visible reason after install', 'The runtime and the kubelet use different cgroup drivers.']
    ],
    docs: [['Container Runtimes', 'setup/production-environment/container-runtimes/'], ['Installing kubeadm', 'setup/production-environment/tools/kubeadm/install-kubeadm/']]
  },
  '0-11': {
    how: [
      'kubeadm certificates live in /etc/kubernetes/pki and last one year. The CAs last ten.',
      'The kubeconfig files (admin.conf, controller-manager.conf, scheduler.conf) contain client certificates too, and are renewed by the same command.',
      'kubeadm upgrade renews them all, so a cluster upgraded every year never expires.',
      'A running process keeps the old certificate until it restarts. Static Pods restart when their manifest leaves and returns.',
      'The kubelet renews its own client certificate by itself.'
    ],
    steps: [
      ['cp1', 'List expiry dates. The first column is the name renew expects.', sh`sudo kubeadm certs check-expiration`],
      ['cp1', 'Renew only the one the task names.', sh`sudo kubeadm certs renew apiserver`],
      ['cp1', 'Restart that component: take its manifest away for about 20 seconds, then put it back.', sh`sudo mv /etc/kubernetes/manifests/kube-apiserver.yaml /root/
sleep 20
sudo mv /root/kube-apiserver.yaml /etc/kubernetes/manifests/`],
      ['cp1', 'Compare the file with what the server presents.', sh`sudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -enddate
echo | openssl s_client -connect 127.0.0.1:6443 2>/dev/null | openssl x509 -noout -enddate`]
    ],
    asks: [
      ['Write the expiry date of the API server certificate to a file.', 'sudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -enddate | cut -d= -f2 > expiry.txt'],
      ['Which names is the API server certificate valid for?', "sudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -ext subjectAltName"],
      ['Approve a pending certificate request for a new user.', 'kubectl get csr\nkubectl certificate approve NAME\nkubectl get csr NAME -o jsonpath=\'{.status.certificate}\' | base64 -d > user.crt']
    ],
    faults: [
      ['kubectl: x509: certificate has expired', 'Renew admin.conf (kubeadm certs renew admin.conf) and copy it to ~/.kube/config again.'],
      ['The new date shows in the file but not on port 6443', 'The API server was not restarted.']
    ],
    docs: [['Certificate Management with kubeadm', 'tasks/administer-cluster/kubeadm/kubeadm-certs/']]
  },
  '0-12': {
    how: [
      'kubectl reads --kubeconfig, then the KUBECONFIG variable, then ~/.kube/config.',
      'A context is a name for one cluster, one user and an optional namespace. current-context decides where your next command goes.',
      'The current exam gives every task its own host: you run the ssh command in the task, work there, and exit back to the base machine. That host already has the right cluster.',
      'Contexts still matter: a task can ask you to read or fix a kubeconfig, and most jobs have more than one cluster.'
    ],
    steps: [
      ['', 'See what exists. The star marks the current one.', sh`kubectl config get-contexts`],
      ['', 'Switch, and set a default namespace so you can leave out -n.', sh`kubectl config use-context lab
kubectl config set-context --current --namespace=lab`],
      ['', 'Confirm before you change anything.', sh`kubectl config current-context
kubectl config view --minify -o jsonpath='{..namespace}{"\n"}'`, 'lab\nlab']
    ],
    asks: [
      ['Write all context names to a file.', 'kubectl config get-contexts -o name > contexts.txt'],
      ['Decode the client certificate of one user in a kubeconfig.', "kubectl config view --raw -o jsonpath='{.users[?(@.name==\"NAME\")].user.client-certificate-data}' | base64 -d > user.crt"],
      ['Use another file for one command.', 'kubectl --kubeconfig=/path/config get nodes']
    ],
    faults: [
      ['connection to the server localhost:8080 was refused', 'kubectl found no kubeconfig. You are on the wrong machine, or root has none: use your login user, or KUBECONFIG=/etc/kubernetes/admin.conf.'],
      ['Objects are missing', 'You are in another namespace. Look with -A.']
    ],
    docs: [['Configure Access to Multiple Clusters', 'tasks/access-application-cluster/configure-access-multiple-clusters/']]
  },
  '0-13': {
    how: [
      'The token proves the node may join. It is a Secret named bootstrap-token-<id> in kube-system and lasts 24 hours by default.',
      'The CA hash protects the node: it proves that the API server it found is the real one.',
      'A control-plane node also needs the certificate key, which decrypts the kubeadm-certs Secret. That lasts two hours.',
      'Nothing about a joined node depends on its token. Deleting the token later is safe.'
    ],
    steps: [
      ['cp1', 'Create a token with a short life and print the full command.', sh`sudo kubeadm token create --ttl 2h --print-join-command`],
      ['cp1', 'Work out the CA hash yourself. It must equal the one in the command.', sh`openssl x509 -pubkey -in /etc/kubernetes/pki/ca.crt | openssl pkey -pubin -outform der | openssl dgst -sha256`],
      ['cp1', 'See the token and its expiry.', sh`sudo kubeadm token list`],
      ['w1', 'A worker runs the command as root. If it was in a cluster before, reset it first.', sh`sudo kubeadm join <cp1-ip>:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash>`],
      ['', 'The node appears within seconds and is Ready once its CNI Pod runs.', sh`kubectl get nodes`]
    ],
    asks: [
      ['Remove a worker from the cluster cleanly.', 'kubectl drain w1 --ignore-daemonsets --delete-emptydir-data\nkubectl delete node w1\n# on w1\nsudo kubeadm reset -f'],
      ['Label the new node as a worker.', 'kubectl label node w1 node-role.kubernetes.io/worker=']
    ],
    faults: [
      ['could not find a JWS signature / token is invalid', 'The token expired or was deleted. Create a new one.'],
      ['cluster CA found in cluster-info is invalid: none of the public keys is pinned', 'The hash belongs to another cluster.'],
      ['[ERROR FileAvailable--etc-kubernetes-kubelet.conf]', 'The node has joined a cluster before. Run kubeadm reset -f on it.']
    ],
    docs: [['kubeadm join', 'reference/setup-tools/kubeadm/kubeadm-join/'], ['kubeadm token', 'reference/setup-tools/kubeadm/kubeadm-token/']]
  }
});
