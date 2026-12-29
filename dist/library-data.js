// Reference content: documentation-lookup practice, the error lookup, the glossary, public incidents, release changes and
// the competency list used by the coverage view. Facts that date (release changes, incidents) carry their source link.
const K8S_DOCS = 'https://kubernetes.io/docs/';

// [id, task, page title, path under kubernetes.io/docs/ (with anchor)]
const docDrills = [
  ['d01', 'You need the exact etcdctl command to take a snapshot.', 'Operating etcd clusters for Kubernetes', 'tasks/administer-cluster/configure-upgrade-etcd/#backing-up-an-etcd-cluster'],
  ['d02', 'Find the package steps to upgrade a kubeadm control plane.', 'Upgrading kubeadm clusters', 'tasks/administer-cluster/kubeadm/kubeadm-upgrade/#upgrading-control-plane-nodes'],
  ['d03', 'You need a default-deny ingress NetworkPolicy to copy.', 'Network Policies', 'concepts/services-networking/network-policies/#default-deny-all-ingress-traffic'],
  ['d04', 'Find how namespaceSelector and podSelector combine in one policy rule.', 'Network Policies', 'concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors'],
  ['d05', 'You need a PersistentVolume and claim example with access modes.', 'Persistent Volumes', 'concepts/storage/persistent-volumes/#access-modes'],
  ['d06', 'Find the field that lets a claim be expanded.', 'Storage Classes', 'concepts/storage/storage-classes/#allow-volume-expansion'],
  ['d07', 'You need a node affinity example.', 'Assigning Pods to Nodes', 'concepts/scheduling-eviction/assign-pod-node/#node-affinity'],
  ['d08', 'Find an HTTP readiness probe example.', 'Configure Liveness, Readiness and Startup Probes', 'tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#define-readiness-probes'],
  ['d09', 'You need an Ingress manifest with a host rule.', 'Ingress', 'concepts/services-networking/ingress/#name-based-virtual-hosting'],
  ['d10', 'Find a Gateway and HTTPRoute example.', 'Gateway API', 'concepts/services-networking/gateway/#api-kind-httproute'],
  ['d11', 'Find how kubeadm reports certificate expiry.', 'Certificate Management with kubeadm', 'tasks/administer-cluster/kubeadm/kubeadm-certs/#check-certificate-expiration'],
  ['d12', 'You need the steps to drain a node safely.', 'Safely Drain a Node', 'tasks/administer-cluster/safely-drain-node/#use-kubectl-drain-to-remove-a-node-from-service'],
  ['d13', 'Find how to change the upstream DNS server of CoreDNS.', 'Customizing DNS Service', 'tasks/administer-cluster/dns-custom-nameservers/#coredns-configmap-options'],
  ['d14', 'You need the checks for a Service that does not answer.', 'Debug Services', 'tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices'],
  ['d15', 'Find a RoleBinding example that grants a ClusterRole in one namespace.', 'Using RBAC Authorization', 'reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding'],
  ['d16', 'You need a HorizontalPodAutoscaler manifest and its behaviour.', 'Horizontal Pod Autoscaling', 'concepts/workloads/autoscaling/horizontal-pod-autoscale/'],
  ['d17', 'Find where static Pod manifests are configured.', 'Create static Pods', 'tasks/configure-pod-container/static-pod/#static-pod-creation'],
  ['d18', 'You need the kubectl one-liners for output formats and sorting.', 'kubectl Quick Reference', 'reference/kubectl/quick-reference/#formatting-output'],
  ['d19', 'Find how to change the package repository to another minor version.', 'Changing The Kubernetes Package Repository', 'tasks/administer-cluster/kubeadm/change-package-repository/'],
  ['d20', 'You need an example of a sidecar as a restartable init container.', 'Sidecar Containers', 'concepts/workloads/pods/sidecar-containers/'],
  ['d21', 'Find how to debug a Pod whose image has no shell.', 'Debug Running Pods', 'tasks/debug/debug-application/debug-running-pod/#ephemeral-container'],
  ['d22', 'You need the YAML of a slower scale-down for an HPA.', 'Horizontal Pod Autoscaling', 'concepts/workloads/autoscaling/horizontal-pod-autoscale/#configurable-scaling-behavior'],
  ['d23', 'Find an example of a volume with several sources.', 'Projected Volumes', 'concepts/storage/projected-volumes/']
];

// Error lookup. re matches pasted text (case-insensitive); l is the lesson to read.
const errorGuide = [
  { id: 'insufficient', title: 'Insufficient cpu or memory', re: 'insufficient (cpu|memory|ephemeral-storage)', cause: 'No node has enough unreserved capacity for the Pod requests.', fix: 'kubectl describe pod <pod>\nkubectl describe node <node>   # Allocated resources\nkubectl set resources deploy/<name> --requests=cpu=100m,memory=128Mi', l: '4-0' },
  { id: 'taint', title: 'Untolerated taint', re: 'untolerated taint|had taint', cause: 'Every candidate node has a taint the Pod does not tolerate.', fix: 'kubectl describe node <node> | grep -A3 Taints\n# add a toleration to the workload, or remove the taint if the task allows it\nkubectl taint nodes <node> <key>:NoSchedule-', l: '1-7' },
  { id: 'affinity', title: "Didn't match node affinity or selector", re: "didn'?t match (pod's )?node (affinity|selector)", cause: 'nodeSelector or required affinity names labels no node has.', fix: 'kubectl get nodes --show-labels\nkubectl get pod <pod> -o yaml | grep -A5 -E "nodeSelector|affinity"', l: '1-1' },
  { id: 'unbound', title: 'Unbound immediate PersistentVolumeClaims', re: 'unbound immediate persistentvolumeclaims', cause: 'The Pod waits for a claim that is not bound.', fix: 'kubectl get pvc,pv,sc\nkubectl describe pvc <claim>', l: '3-0' },
  { id: 'noclass', title: 'StorageClass not found', re: 'storageclass\\.storage\\.k8s\\.io "[^"]+" not found', cause: 'The claim names a StorageClass that does not exist.', fix: 'kubectl get sc\n# storageClassName cannot be edited: delete the claim and create it with an existing class', l: '3-2' },
  { id: 'errimage', title: 'ErrImagePull or ImagePullBackOff', re: 'errimagepull|imagepullbackoff|failed to pull image|manifest unknown', cause: 'The image name or tag is wrong, the registry needs credentials, or the node cannot reach it.', fix: 'kubectl describe pod <pod>\nkubectl set image deploy/<name> <container>=<image:tag>\n# private registry: add imagePullSecrets', l: '4-1' },
  { id: 'crashloop', title: 'CrashLoopBackOff', re: 'crashloopbackoff|back-off restarting failed container', cause: 'The container starts and exits again and again.', fix: 'kubectl logs <pod> --previous\nkubectl describe pod <pod>   # Last State, Exit Code', l: '4-1' },
  { id: 'oom', title: 'OOMKilled (exit code 137)', re: 'oomkilled|exit code:?\\s*137', cause: 'The container went over its memory limit, or the node ran out of memory.', fix: 'kubectl describe pod <pod>\nkubectl set resources deploy/<name> --limits=memory=256Mi', l: '4-1' },
  { id: 'configerr', title: 'CreateContainerConfigError: ConfigMap or Secret not found', re: 'createcontainerconfigerror|(configmap|secret) "[^"]+" not found|couldn\'t find key', cause: 'The Pod references a ConfigMap, Secret or key that does not exist in its namespace.', fix: 'kubectl describe pod <pod>\nkubectl get cm,secret\nkubectl create configmap <name> --from-literal=<key>=<value>', l: '1-2' },
  { id: 'runcontainer', title: 'RunContainerError: executable file not found', re: 'runcontainererror|executable file not found|no such file or directory.*exec|oci runtime create failed', cause: 'The command in the Pod spec does not exist in the image.', fix: 'kubectl get pod <pod> -o yaml | grep -A5 command\n# correct command and args, or remove them to use the image default', l: '4-1' },
  { id: 'readiness', title: 'Readiness or liveness probe failed', re: '(readiness|liveness|startup) probe failed', cause: 'The probe path, port or timing does not fit the application.', fix: 'kubectl describe pod <pod>\nkubectl logs <pod>\n# compare the probe with what the process serves', l: '1-5' },
  { id: 'evicted', title: 'Evicted: node was low on resource', re: 'evicted|low on resource|diskpressure|memorypressure', cause: 'The kubelet removed Pods to protect the node.', fix: 'kubectl describe node <node>   # Conditions\nsudo df -h   # on the node\n# set requests and limits, and free disk space', l: '4-4' },
  { id: 'quota', title: 'Forbidden: exceeded quota', re: 'exceeded quota', cause: 'A ResourceQuota in the namespace is full.', fix: 'kubectl describe resourcequota -n <ns>', l: '1-8' },
  { id: 'mustspecify', title: 'Failed quota: must specify requests or limits', re: 'failed quota.*must specify', cause: 'A quota on CPU or memory requires every container to declare them.', fix: 'kubectl describe resourcequota -n <ns>\n# set requests on the workload, or add a LimitRange with defaults', l: '1-8' },
  { id: 'forbidden', title: 'Forbidden: user cannot list or get a resource', re: 'forbidden: user|cannot (get|list|watch|create|update|patch|delete) resource', cause: 'RBAC grants no rule for this verb, resource and namespace.', fix: 'kubectl auth can-i <verb> <resource> --as=<user> -n <ns>\nkubectl get rolebinding,clusterrolebinding -A -o wide | grep <name>', l: '0-0' },
  { id: 'connrefused', title: 'The connection to the server was refused', re: 'connection to the server .* was refused|6443.*connection refused|did you specify the right host', cause: 'kubectl reaches no API server: wrong context, or the control plane is down.', fix: 'kubectl config current-context\nkubectl config view --minify\n# on the control plane: sudo crictl ps -a; sudo journalctl -u kubelet -n 50', l: '4-3' },
  { id: 'x509', title: 'x509: certificate has expired or unknown authority', re: 'x509|certificate (has expired|signed by unknown authority)', cause: 'A certificate expired, or the kubeconfig belongs to another cluster.', fix: 'sudo kubeadm certs check-expiration\nsudo kubeadm certs renew all   # then restart the control-plane static Pods\nkubectl config view --minify', l: '0-11' },
  { id: 'cni', title: 'Network plugin not ready: cni plugin not initialized', re: 'cni plugin not initialized|networkpluginnotready|network plugin is not ready', cause: 'No CNI configuration on the node, so it stays NotReady.', fix: 'ls /etc/cni/net.d\nkubectl get pods -n kube-system -o wide\n# install or repair the network add-on', l: '0-6' },
  { id: 'sandbox', title: 'FailedCreatePodSandBox', re: 'failedcreatepodsandbox|failed to create (pod )?sandbox', cause: 'The runtime or the CNI plugin could not set up the Pod network or sandbox.', fix: 'kubectl describe pod <pod>\nsudo journalctl -u kubelet -n 50\nsudo systemctl status containerd', l: '0-6' },
  { id: 'notready', title: 'Node NotReady: kubelet stopped posting status', re: 'kubelet stopped posting node status|notready', cause: 'The kubelet is stopped or cannot reach the API server.', fix: 'kubectl describe node <node>\nsudo systemctl status kubelet\nsudo journalctl -u kubelet -n 50 --no-pager\nsudo systemctl restart kubelet', l: '4-2' },
  { id: 'preflight', title: 'kubeadm preflight: swap, ip_forward or port errors', re: '\\[error (swap|filecontent|port-\\d+|numcpu|mem|dirAvailable)|running with swap on|preflight', cause: 'The node does not meet a kubeadm prerequisite.', fix: 'sudo swapoff -a\nsudo sysctl -w net.ipv4.ip_forward=1\nsudo kubeadm init phase preflight', l: '0-10' },
  { id: 'token', title: 'kubeadm join: token invalid or expired', re: 'token.*(expired|invalid)|could not find a jws signature|unable to fetch the kubeadm-config', cause: 'The bootstrap token expired (24 hours by default).', fix: 'sudo kubeadm token create --print-join-command', l: '0-13' },
  { id: 'dns', title: 'Name resolution fails', re: "nxdomain|server can't find|could not resolve host|temporary failure in name resolution|bad address", cause: 'Wrong name or namespace, CoreDNS down, or egress to port 53 blocked.', fix: 'kubectl get pods -n kube-system -l k8s-app=kube-dns\nkubectl exec <pod> -- cat /etc/resolv.conf\nkubectl exec <pod> -- nslookup <service>.<namespace>', l: '2-1' },
  { id: 'timeout', title: 'Connection timed out between Pods', re: '(connection|operation|download) timed out|i/o timeout', cause: 'Traffic is dropped, often by a NetworkPolicy, or a node network problem.', fix: 'kubectl get netpol -A\nkubectl describe netpol -n <ns>\nkubectl get pods -o wide --show-labels', l: '4-9' },
  { id: 'refused-svc', title: "Connection refused through a Service", re: "can't connect to remote host.*refused|curl: \\(7\\)", cause: 'targetPort does not match the listening port, or the process listens on 127.0.0.1 only.', fix: 'kubectl describe svc <svc>\nkubectl get endpointslice -l kubernetes.io/service-name=<svc>\nkubectl exec <pod> -- netstat -ltn', l: '4-5' },
  { id: 'metrics', title: 'Metrics API not available', re: 'metrics api not available|metrics not available|failedgetresourcemetric', cause: 'Metrics Server is missing or unhealthy.', fix: 'kubectl get apiservice | grep metrics\nkubectl -n kube-system logs deploy/metrics-server', l: '4-7' },
  { id: 'missingrequest', title: 'HPA: missing request for cpu', re: 'missing request for (cpu|memory)', cause: 'Utilization targets need a request on every container.', fix: 'kubectl set resources deploy/<name> --requests=cpu=100m', l: '1-4' },
  { id: 'nomatch', title: 'No matches for kind (unknown API)', re: 'no matches for kind|the server could not find the requested resource|ensure crds are installed', cause: 'The apiVersion is wrong, or the CRD is not installed.', fix: 'kubectl api-resources | grep -i <kind>\nkubectl explain <kind>\nkubectl get crd', l: '0-7' },
  { id: 'immutable', title: 'Field is immutable', re: 'field is immutable|forbidden: (pod )?updates? to .* (are|is) forbidden|may not be updated', cause: 'Some fields cannot change after creation, such as a Deployment selector or most Pod fields.', fix: 'kubectl get <object> -o yaml > obj.yaml\n# edit, then\nkubectl replace --force -f obj.yaml', l: '1-0' },
  { id: 'yaml', title: 'Error converting YAML to JSON', re: 'error converting yaml|error parsing|did not find expected key|mapping values are not allowed|unknown field', cause: 'Indentation, a missing colon or space, or a misspelled field.', fix: 'kubectl apply --dry-run=server -f file.yaml\nkubectl explain <kind>.spec --recursive | less', l: '1-0' },
  { id: 'pdb', title: "Cannot evict pod: disruption budget", re: 'cannot evict pod|violate.*disruption budget', cause: 'A PodDisruptionBudget allows no more disruptions right now.', fix: 'kubectl get pdb -A\n# scale up the workload or fix unready Pods, then drain again', l: '1-6' },
  { id: 'drain', title: 'Cannot delete DaemonSet-managed or local-storage Pods', re: 'cannot delete daemonset|cannot delete pods with local storage|unmanaged pods|declare no controller', cause: 'kubectl drain refuses these without the matching flag.', fix: 'kubectl drain <node> --ignore-daemonsets --delete-emptydir-data\n# --force deletes Pods that have no controller: they do not come back', l: '1-7' }
];

// [term, plain definition]
const glossary = [
  ['Admission controller', 'Code in the API server that checks or changes a request after authentication and authorization.'],
  ['API server', 'The front door of the cluster. Every read and write goes through it.'],
  ['Affinity', 'Rules that attract a Pod to nodes, or to other Pods, by their labels.'],
  ['CNI', 'Container Network Interface: the plugin interface that gives Pods their network.'],
  ['ConfigMap', 'An object holding non-secret settings as keys and values.'],
  ['Context', 'A named cluster, user and namespace in a kubeconfig file.'],
  ['Controller', 'A loop that compares the desired state with the actual state and acts to close the gap.'],
  ['Cordon', 'Mark a node unschedulable without touching the Pods already on it.'],
  ['CRD', 'CustomResourceDefinition: adds a new object type to the API.'],
  ['CRI', 'Container Runtime Interface: how the kubelet talks to the container runtime.'],
  ['CSI', 'Container Storage Interface: the plugin interface for storage drivers.'],
  ['DaemonSet', 'Runs one Pod on every matching node.'],
  ['Deployment', 'Manages ReplicaSets to run and update stateless Pods.'],
  ['Drain', 'Cordon a node and evict its Pods.'],
  ['EndpointSlice', 'The list of Pod addresses behind a Service.'],
  ['etcd', 'The key-value store that holds all cluster data.'],
  ['Ephemeral container', 'A temporary container added to a running Pod for debugging.'],
  ['Eviction', 'Removing a Pod from a node, voluntarily or because the node is under pressure.'],
  ['Gateway API', 'The newer APIs for traffic into the cluster: GatewayClass, Gateway and routes.'],
  ['Headless Service', 'A Service with clusterIP: None, which returns Pod addresses in DNS.'],
  ['Ingress', 'HTTP routing rules by host and path, carried out by an Ingress controller.'],
  ['Init container', 'A container that must finish before the app containers start.'],
  ['kube-proxy', 'Programs each node so Service addresses reach Pods.'],
  ['kubelet', 'The agent on each node that runs the Pods assigned to it.'],
  ['Kustomize', 'Builds manifests from a base and overlays, without templates.'],
  ['LimitRange', 'Default, minimum and maximum resources per container in a namespace.'],
  ['Liveness probe', 'Restarts a container that stops responding.'],
  ['Namespace', 'A scope for names, access rules and quotas.'],
  ['NetworkPolicy', 'Allow rules for traffic to and from selected Pods.'],
  ['Operator', 'A controller that manages an application through custom resources.'],
  ['PersistentVolume', 'A piece of storage in the cluster.'],
  ['PersistentVolumeClaim', 'A request for storage that binds to a PersistentVolume.'],
  ['PodDisruptionBudget', 'Limits how many Pods voluntary evictions may take down at once.'],
  ['Preemption', 'Evicting Pods of lower priority to make room for a Pending Pod.'],
  ['PriorityClass', 'Names a number that ranks Pods for scheduling and preemption.'],
  ['QoS class', 'Guaranteed, Burstable or BestEffort, from requests and limits. It affects eviction order.'],
  ['Readiness probe', 'Keeps a Pod out of Service endpoints until it can serve.'],
  ['ReplicaSet', 'Keeps a number of identical Pods running.'],
  ['Request and limit', 'The request is reserved for scheduling. The limit is the most a container may use.'],
  ['ResourceQuota', 'Caps the total resources or object counts of a namespace.'],
  ['Scheduler', 'Chooses a node for each new Pod.'],
  ['Secret', 'An object for sensitive values, stored base64 encoded.'],
  ['ServiceAccount', 'An identity for processes that run in Pods.'],
  ['Service', 'A stable name and address for a set of Pods.'],
  ['Sidecar container', 'An init container with restartPolicy: Always, which runs next to the app.'],
  ['StatefulSet', 'Runs Pods with stable names and their own storage.'],
  ['Static Pod', 'A Pod the kubelet runs from a file on the node.'],
  ['StorageClass', 'Describes how volumes are provisioned on demand.'],
  ['Taint and toleration', 'A taint keeps Pods off a node unless they tolerate it.']
];

// Public incidents. The summaries are our own words; the link is the primary account.
const incidents = [
  { org: 'Reddit', date: '14 March 2023', title: 'An upgrade removed a node label that networking depended on', what: 'An upgrade to Kubernetes 1.24 took the site down for more than five hours.', chain: ['Kubernetes 1.24 removed the remaining uses of "master", including the node-role.kubernetes.io/master label on running clusters.', 'The route reflector configuration selected nodes by that label, so it matched nothing after the upgrade.', 'There is no supported downgrade, so restoring from a backup was the only way back.'], take: ['Search your own charts and configuration for removed labels before an upgrade.', 'Keep hand-applied configuration in version control, and rehearse restoring from backup.'], url: 'https://geek-cookbook.funkypenguin.co.nz/blog/2023/03/24/post-mortem-reddit-pi-day-kube-1.25/', link: 'Third-party summary of Reddit\'s post-mortem', l: ['0-4', '0-8'] },
  { org: 'OpenAI', date: '11 December 2024', title: 'A telemetry rollout overloaded the API servers', what: 'APIs, ChatGPT and Sora were degraded or unavailable for about four hours.', chain: ['A new telemetry service made every node call expensive Kubernetes API operations.', 'In large clusters the API servers were overwhelmed.', 'Service discovery depended on the control plane, so DNS failed as cached records expired.', 'Removing the service was hard because the API it had overloaded was the way to remove it.'], take: ['Roll out cluster-wide agents in stages and watch control-plane health.', 'Know how you will reach a cluster whose API server is saturated.'], url: 'https://status.openai.com/incidents/ctrsv3lwd797', l: ['4-3', '2-1'] },
  { org: 'Datadog', date: '8 March 2023', title: 'An automatic OS update removed the routes of the CNI plugin', what: 'Several regions were affected at once, and tens of thousands of nodes went offline.', chain: ['A systemd update was applied automatically.', 'On restart, systemd-networkd deleted routes managed by the Cilium CNI plugin.', 'The same update window hit every region at about the same time.'], take: ['Control when node operating systems update, and stagger it.', 'A node can be healthy as a host and still have lost its Pod network.'], url: 'https://www.datadoghq.com/blog/2023-03-08-multiregion-infrastructure-connectivity-issue/', l: ['0-6', '4-2'] },
  { org: 'Zalando', date: '7 January 2019', title: 'CoreDNS ran out of memory', what: 'Cluster DNS failed and the services that depended on it returned errors.', chain: ['Retries after timeouts caused a spike of requests and DNS lookups.', 'CoreDNS had a 100Mi memory limit and was OOMKilled repeatedly.', 'With ndots:5, one external name caused several lookups.', 'Monitoring also depended on the failing DNS, so paging was late.'], take: ['Give cluster DNS realistic limits and watch its memory.', 'Keep monitoring able to work when the cluster does not.'], url: 'https://github.com/zalando-incubator/kubernetes-on-aws/blob/dev/docs/postmortems/jan-2019-dns-outage.md', l: ['2-7', '4-1'] }
];

// What changed by release, for someone preparing for the CKA. Entries come from the linked post; those of 1.38 come from its changelog.
const releaseNotes = [
  { v: '1.38', date: 'December 2026', url: 'https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/', items: ['Released on 16 December 2026. The exam moves to a new minor version about 4 to 8 weeks later, so check the version on the exam page in the week you sit it. The commands in these lessons work on 1.37 and 1.38.', 'kubectl drain and kubectl uncordon now also write the node conditions DrainInProgress and Drained.', 'kuberc, the file with your own kubectl defaults and aliases, is stable.', 'kubeadm runs etcd 3.7.3.', 'kubectl explain completes field names with Tab.'] },
  { v: '1.37', date: 'August 2026', url: 'https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/', items: ['The metrics.k8s.io API is now stable. v1beta1 keeps working during the transition.', 'KYAML output (kubectl get -o kyaml) is stable.', 'kube-proxy ipvs mode now logs a deprecation warning, with removal expected by 1.43.', 'kube-dns is deprecated. CoreDNS has been the default since 1.13.', 'Static Pods can no longer reference Secrets or ConfigMaps.', 'kubectl run --filename is being deprecated.', 'The kubelet still refuses cgroup v1 by default (failCgroupV1).'] },
  { v: '1.36', date: 'April 2026', url: 'https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/', items: ['Service .spec.externalIPs is deprecated, with removal planned for 1.43.', 'The gitRepo volume type is permanently disabled. Use an init container or git-sync.', 'Fine-grained kubelet API authorization and user namespaces in Pods are stable.', 'The ingress-nginx project was retired in March 2026. The Ingress API itself remains.'] },
  { v: '1.35', date: 'December 2025', url: 'https://kubernetes.io/blog/2025/11/26/kubernetes-v1-35-sneak-peek/', items: ['The kubelet fails to start on cgroup v1 nodes by default.', 'kube-proxy ipvs mode is deprecated.', '1.35 is the last release that supports containerd 1.x. Move to containerd 2.0 or later.', 'In-place update of Pod CPU and memory is stable.'] }
];

// The CKA competencies (curriculum wording for v1.37), with the mock tasks and lessons that exercise each.
// Mirrors docs/cka-coverage.csv. [domain index, competency, task titles, lesson ids]
const competencies = [
  [0, 'Manage role based access control (RBAC)', ['Observability team access', 'Cluster-wide node reader'], ['0-0', '0-9']],
  [0, 'Prepare underlying infrastructure for installing a Kubernetes cluster', ['Node prerequisites audit', 'Container runtime package and kernel settings'], ['0-3', '0-10']],
  [0, 'Create and manage Kubernetes clusters using kubeadm', ['Kubeadm bootstrap plan', 'Worker join command', 'Upgrade planning'], ['0-3', '0-12', '0-13']],
  [0, 'Manage the lifecycle of Kubernetes clusters', ['etcd backup and restore', 'Upgrade planning', 'Certificate expiry'], ['0-4', '0-8', '0-11']],
  [0, 'Implement and configure a highly-available control plane', ['Control-plane endpoint inventory', 'Control-plane join command'], ['0-5', '0-13']],
  [0, 'Use Helm and Kustomize to install cluster components', ['Staging overlay', 'Helm component release', 'Helm upgrade and rollback', 'Kustomize image overlay'], ['0-2']],
  [0, 'Understand extension interfaces (CNI, CSI, CRI, etc.)', ['Node runtime inventory', 'CSI driver inventory'], ['0-6']],
  [0, 'Understand CRDs, install and configure operators', ['Custom resource discovery', 'Operator install'], ['0-7']],
  [1, 'Understand application deployments and how to perform rolling update and rollbacks', ['Stalled rollout', 'Rolling update strategy and rollback'], ['1-0', '1-6']],
  [1, 'Use ConfigMaps and Secrets to configure applications', ['Application configuration', 'Missing startup configuration', 'Secret as a volume'], ['1-2', '1-3']],
  [1, 'Configure workload autoscaling', ['API autoscaling', 'Autoscaler scale-down policy'], ['1-4']],
  [1, 'Understand the primitives used to create robust, self-healing, application deployments', ['Application readiness', 'Scheduled job', 'StatefulSet with storage', 'Node agent DaemonSet', 'Log sidecar'], ['1-5', '1-9', '1-10', '1-12']],
  [1, 'Configure Pod admission and scheduling (limits, node affinity, etc.)', ['Workload placement', 'Unschedulable Pod', 'Taint and tolerate', 'Quota and default limits', 'Priority for a critical workload'], ['1-1', '1-7', '1-8', '1-11']],
  [2, 'Understand connectivity between Pods', ['Expose a Service', 'Service DNS lookup', 'Egress policy'], ['2-3', '2-8']],
  [2, 'Define and enforce Network Policies', ['Backend isolation', 'Egress policy', 'Policy blocks the backend'], ['2-2', '2-6']],
  [2, 'Use ClusterIP, NodePort, LoadBalancer service types and endpoints', ['Expose a Service', 'LoadBalancer Service'], ['2-0', '2-3']],
  [2, 'Use the Gateway API to manage Ingress traffic', ['Gateway API routing', 'Weighted traffic split'], ['2-5', '2-9']],
  [2, 'Know how to use Ingress controllers and Ingress resources', ['HTTP routing with Ingress', 'TLS for an Ingress'], ['2-4', '2-9']],
  [2, 'Understand and use CoreDNS', ['Service DNS lookup', 'CoreDNS configuration lookup', 'CoreDNS rewrite'], ['2-1', '2-7']],
  [3, 'Implement storage classes and dynamic volume provisioning', ['Dynamic volume provisioning', 'Storage retention policy'], ['3-2', '3-4']],
  [3, 'Configure volume types, access modes and reclaim policies', ['Storage retention policy', 'Share temporary storage between containers', 'Secret as a volume', 'Projected configuration'], ['3-1', '3-3', '3-4']],
  [3, 'Manage persistent volumes and persistent volume claims', ['Dynamic volume provisioning', 'Pre-provisioned volume', 'Claim that will not bind'], ['3-0', '3-3']],
  [4, 'Troubleshoot clusters and nodes', ['Worker not Ready', 'Kubelet that keeps restarting', 'Drain a node'], ['4-2']],
  [4, 'Troubleshoot cluster components', ['Scheduler down'], ['4-3', '4-6']],
  [4, 'Monitor cluster and application resource usage', ['Busiest Pod'], ['4-4', '4-7']],
  [4, 'Manage and evaluate container output streams', ['Container logs of one container', 'Repeated container restarts'], ['4-4', '4-8']],
  [4, 'Troubleshoot services and networking', ['Service with no backends', 'Incorrect backend port', 'Readiness probe failure', 'Service DNS lookup', 'Policy blocks the backend', 'Pod without a shell'], ['4-5', '4-9', '4-10']]
];

// Per lesson: a one-line fault to cause and repair in your lab, and a question to answer out loud.
const lessonExtras = {
  '0-0': ['Delete the RoleBinding, run the can-i check, read the answer, then recreate it.', 'Why does a RoleBinding that points at a ClusterRole not grant access to other namespaces?'],
  '0-1': ['Add a typo to the image of a test static Pod on a lab node and find the error in the kubelet journal.', 'What is a mirror Pod, and why does deleting it change nothing?'],
  '0-2': ['Point a kustomization at a file that does not exist and read the build error.', 'When would you use an overlay, and when a chart value?'],
  '0-3': ['On a spare VM, run kubeadm init with swap on and read the preflight error.', 'What has to exist on a node before kubeadm join can succeed?'],
  '0-4': ['After draining a lab worker, leave it cordoned, deploy something and explain where the Pods go.', 'Why is the control plane upgraded before the kubelets?'],
  '0-5': ['Stop one API server in an HA lab and check that kubectl still works through the shared endpoint.', 'Why do etcd clusters have an odd number of members?'],
  '0-6': ['Move the CNI configuration file away on a lab worker, watch the node, then put it back.', 'Which of CNI, CSI and CRI is involved when a Pod gets an IP, a disk and a running container?'],
  '0-7': ['Scale the operator to zero, change a custom resource and describe what does not happen.', 'What does a CRD give you without a controller?'],
  '0-8': ['Restore a snapshot to a new directory and leave the manifest unchanged. Explain why nothing changed.', 'What is lost between a snapshot and a restore?'],
  '0-9': ['Bind a node-reading ClusterRole with a RoleBinding and test it with can-i.', 'How do you decide between a Role and a ClusterRole?'],
  '0-10': ['Turn IP forwarding off on a spare node and run the preflight phase.', 'Why must the kubelet and the runtime agree on the cgroup driver?'],
  '0-11': ['Renew one certificate without restarting anything and check which one the API server still serves.', 'What is the difference between renewing a certificate and rotating the CA?'],
  '0-12': ['Set the context to a namespace that does not exist, create a Deployment and read the error.', 'What three things does a context decide for your next command?'],
  '0-13': ['Join with a deleted token and read the error on the worker.', 'What does the CA hash protect the new node from?'],
  '1-0': ['Set an image tag that does not exist and watch the rollout stop with the old Pods still serving.', 'How does maxUnavailable change what users see during a rollout?'],
  '1-1': ['Require a node label that no node has and read the event.', 'Why does a toleration not guarantee placement?'],
  '1-2': ['Reference a key that is not in the ConfigMap and find the message.', 'Which updates when the ConfigMap changes: an env variable or a mounted file?'],
  '1-3': ['Reference a Secret that does not exist, then create it without restarting the Pod.', 'Who can read a Secret, and how would you limit that?'],
  '1-4': ['Create an HPA for a Deployment without CPU requests and read its conditions.', 'What is 60% utilization a percentage of?'],
  '1-5': ['Point the readiness probe at port 81 and check the Service endpoints.', 'When would a liveness probe make an outage worse?'],
  '1-6': ['Set a PDB with minAvailable equal to the replica count and try to drain the node.', 'Which disruptions does a PDB not cover?'],
  '1-7': ['Drain a node that runs a bare Pod and read why it refuses.', 'What is the difference between cordon, drain and a NoExecute taint?'],
  '1-8': ['Add a CPU quota, then create a Pod without requests.', 'Why do a quota and a LimitRange usually appear together?'],
  '1-9': ['Give a StatefulSet a serviceName that does not exist and test the Pod DNS names.', 'What does a StatefulSet keep that a Deployment does not?'],
  '1-10': ['Make the init container exit 1 and read the Pod status and logs.', 'Why is an init container better than a startup script in the app image?'],
  '1-11': ['Name a PriorityClass that does not exist in a Deployment and find the message.', 'Why can a high priority harm other teams, and what prevents that?'],
  '1-12': ['Leave out restartPolicy: Always on the sidecar and watch the Pod status.', 'Why does a Job with a normal second container never finish?'],
  '2-0': ['Change one label in the Service selector and watch the EndpointSlice empty.', 'What is the difference between port, targetPort and nodePort?'],
  '2-1': ['Look up a Service by its short name from another namespace.', 'How does a Pod know which DNS server and search domains to use?'],
  '2-2': ['Apply a policy that selects your app with no ingress rules and test a client.', 'What changes for a Pod the moment the first policy selects it?'],
  '2-3': ['Use a nodePort from a client while the Pods are not Ready.', 'When would you choose NodePort over LoadBalancer?'],
  '2-4': ['Name an IngressClass that no controller owns and see what happens to the Ingress.', 'What does the Ingress object do when no controller watches it?'],
  '2-5': ['Point the HTTPRoute at a port the Service does not have and read its conditions.', 'Who owns the Gateway and who owns the route in a team setup?'],
  '2-6': ['Turn an AND rule into an OR rule with one dash and test from another namespace.', 'How do you allow DNS in an egress policy?'],
  '2-7': ['In a disposable lab, set the forward line to an unused address and compare internal and external lookups.', 'Which names does the kubernetes plugin answer?'],
  '2-8': ['Delete the kube-proxy Pod on a lab node and watch whether existing Services keep working.', 'Why can Pod IPs work while a ClusterIP fails?'],
  '2-9': ['Delete the TLS Secret and read the status of the Gateway listener.', 'Where is traffic encrypted, and where not, when TLS ends at the controller?'],
  '3-0': ['Ask for more storage than any PV offers and read the claim events.', 'What makes a PV and a PVC match?'],
  '3-1': ['Misspell the volume name in volumeMounts and read the validation error.', 'What happens to an emptyDir when the container restarts, and when the Pod is deleted?'],
  '3-2': ['Create a claim on a class with WaitForFirstConsumer and explain its state before a Pod exists.', 'What happens to the data when a claim is deleted under Delete and under Retain?'],
  '3-3': ['Give the PV and the PVC different storageClassName values and watch them stay apart.', 'Why does a Released PV not bind to a new claim?'],
  '3-4': ['Try to shrink a claim and read the refusal.', 'When does a filesystem grow after the volume did?'],
  '4-0': ['Request 64 CPUs and read the scheduler event.', 'Where would you look for a Pending Pod that has no events?'],
  '4-1': ['Run a Deployment with the command false and follow it from status to logs.', 'Why does the restart delay grow?'],
  '4-2': ['Stop the kubelet on a lab worker and time how long until the node shows NotReady.', 'What happens to the Pods on a NotReady node?'],
  '4-3': ['In a disposable lab, add a wrong flag to the API server manifest and find it with crictl logs.', 'How do you work when kubectl cannot answer?'],
  '4-4': ['Start a busy loop Pod and find it with kubectl top.', 'What is the difference between logs, events and metrics?'],
  '4-5': ['Set a targetPort nothing listens on and compare the error with a selector mismatch.', 'How do a timeout and a refused connection point to different causes?'],
  '4-6': ['Move the scheduler manifest out of the manifests directory in a lab and create a Pod.', 'Which symptom tells you the controller manager, not the scheduler, is down?'],
  '4-7': ['Scale metrics-server to zero and run kubectl top.', 'Which features stop when the Metrics API is gone?'],
  '4-8': ['Ask for logs of a two-container Pod without -c and read the message.', 'When do you need --previous?'],
  '4-9': ['Add a deny-all policy, then restore access with a second policy.', 'Why can you not fix a blocked client with a deny rule?'],
  '4-10': ['Attach a debug container without --target and compare what ps shows.', 'Why is a debug container better than adding tools to the image?']
};

// Lab setup: what a lesson's commands assume but nothing else creates. [why, setup commands, clean-up commands].
// Shown under the Hands-on task. The lab guide names the nodes cp1, w1 and w2; <cp1-ip> and <w1-ip> are the VM addresses.
// docs/verification/check-invariants.js lists the lessons that need an entry; extract.js and the api-harness job run these blocks.
const lessonSetup = {
  '0-2': ['The commands run against overlays/dev, which does not exist yet. This builds a small base and a dev overlay in a scratch folder; run the rest of the lesson from inside it.',
    String.raw`mkdir -p kdemo/base kdemo/overlays/dev && cd kdemo
kubectl create deployment api --image=nginx:stable-alpine --dry-run=client -o yaml > base/api.yaml
printf 'resources:\n- api.yaml\n' > base/kustomization.yaml
cat > overlays/dev/kustomization.yaml <<'EOF'
resources:
- ../../base
namePrefix: dev-
namespace: lab
replicas:
- name: api
  count: 2
EOF`,
    String.raw`kubectl delete -k overlays/dev --ignore-not-found
cd .. && rm -rf kdemo`],
  '0-3': ['kubeadm init reads a configuration file. This one sets only the Pod CIDR the lab uses, so a CNI installed with the same value works. Create it on cp1. kubeadm init itself only works on a VM at the s1-prepped snapshot (lab guide, step 7): on the finished lab cluster it stops at the preflight checks because the cluster already exists. kubeadm config validate works anywhere.',
    String.raw`cat > kubeadm.yaml <<'EOF'
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
networking:
  podSubnet: 10.244.0.0/16
EOF
kubeadm config validate --config kubeadm.yaml`,
    'rm kubeadm.yaml'],
  '0-5': ['The 3-VM lab has one control plane, so it has no shared endpoint with three backends and nothing to take out of rotation. Do the read-only part against your single API server (kubectl cluster-info shows its address). The load-balancer step needs an HA lab, which the lab guide does not build.', '', ''],
  '0-7': ['No chart ships with the lab, so this creates a small CRD to inspect. Create a Widget from it with kubectl explain widget.spec as your guide. Nothing reconciles a Widget, because no operator is installed: that is what the Teach it back question is about. To try a real operator, install one with helm from its documentation.',
    String.raw`kubectl apply -f - <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: widgets.lab.example.com
spec:
  group: lab.example.com
  scope: Namespaced
  names: {plural: widgets, singular: widget, kind: Widget, shortNames: [wg]}
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        properties:
          spec:
            type: object
            properties:
              size: {type: integer}
EOF`,
    'kubectl delete crd widgets.lab.example.com'],
  '0-12': ['The lab has one context, kubernetes-admin@kubernetes. This adds a second one named lab that points at the same cluster, so there is something to switch to.',
    String.raw`kubectl config set-context lab \
  --cluster="$(kubectl config view --minify -o jsonpath='{.contexts[0].context.cluster}')" \
  --user="$(kubectl config view --minify -o jsonpath='{.contexts[0].context.user}')"
kubectl config get-contexts`,
    String.raw`kubectl config use-context kubernetes-admin@kubernetes
kubectl config set-context --current --namespace=default
kubectl config delete-context lab`],
  '1-1': ['Creates the worker Pod with a node selector for disk=ssd. It stays Pending until a node carries that label, which is your task.',
    String.raw`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: worker
spec:
  nodeSelector: {disk: ssd}
  containers:
  - name: app
    image: nginx:stable
EOF
kubectl get pod worker -n lab`,
    String.raw`kubectl delete pod worker -n lab
kubectl label node w1 disk-`],
  '2-6': ['Creates the api Service and the client Pod (role=client) that the policy is written for. Policies need a CNI that enforces them (Calico in the lab).',
    String.raw`kubectl apply -n lab -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 1
  selector:
    matchLabels: {app: api}
  template:
    metadata:
      labels: {app: api}
    spec:
      containers:
      - name: nginx
        image: nginx:stable
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: {app: api}
  ports:
  - port: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: client
  labels: {role: client}
spec:
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "86400"]
EOF
kubectl rollout status deploy/api -n lab
kubectl wait --for=condition=Ready pod/client -n lab --timeout=120s`,
    String.raw`kubectl delete netpol client-egress -n lab --ignore-not-found
kubectl delete pod client -n lab
kubectl delete svc,deploy api -n lab
kubectl label namespace lab team-`],
  '3-1': ['Needs the data claim from the PersistentVolumeClaims lesson (created here only if it is missing) and a Pod manifest to edit. writer.yaml has no volume yet: add a volumes entry for the claim and a volumeMounts entry at /data, then apply it.',
    String.raw`kubectl get pvc data -n lab >/dev/null 2>&1 || kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
EOF
kubectl run writer --image=busybox:1.36 -n lab --dry-run=client -o yaml --command -- sleep 86400 > writer.yaml`,
    String.raw`kubectl delete pod writer -n lab --ignore-not-found
rm -f writer.yaml`],
  '3-3': ['The PV is a hostPath volume, so its directory must exist on the node a Pod lands on. The PV and claim manifests are on the YAML examples page (Static PV & PVC).',
    String.raw`for ip in <cp1-ip> <w1-ip> <w2-ip>; do ssh lab@$ip 'sudo mkdir -p /mnt/cka-lab'; done`,
    String.raw`kubectl delete pvc data-static -n lab --ignore-not-found
kubectl delete pv lab-pv --ignore-not-found
for ip in <cp1-ip> <w1-ip> <w2-ip>; do ssh lab@$ip 'sudo rmdir /mnt/cka-lab'; done`],
  '4-0': ['Creates a worker Deployment whose Pod asks for 64 CPUs, more than any lab node has, so its Pod stays Pending. The Pod name is worker-<hash>, so the commands select it by label.',
    String.raw`kubectl apply -n lab -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: worker
spec:
  replicas: 1
  selector:
    matchLabels: {app: worker}
  template:
    metadata:
      labels: {app: worker}
    spec:
      containers:
      - name: app
        image: nginx:stable
        resources:
          requests: {cpu: "64"}
EOF
kubectl get pods -n lab -l app=worker`,
    'kubectl delete deployment worker -n lab'],
  '4-1': ['Needs the web Deployment from the Deployments & rollouts lesson. This overrides its command with one that exits at once, so the Pods go into CrashLoopBackOff.',
    String.raw`kubectl patch deployment web -n lab --patch '{"spec":{"template":{"spec":{"containers":[{"name":"nginx","command":["sh","-c","echo starting; exit 1"]}]}}}}'
kubectl get pods -n lab -l app=web`,
    'kubectl rollout undo deploy/web -n lab   # only if you gave up on the fix; after the fix it would bring the fault back'],
  '4-2': ['Stops the kubelet on w1. After about a minute the node reports NotReady. The commands on the node run over ssh to the VM (lab user, as in the lab guide).',
    String.raw`ssh lab@<w1-ip> 'sudo systemctl stop kubelet'
kubectl get nodes   # repeat until w1 shows NotReady`,
    String.raw`ssh lab@<w1-ip> 'sudo systemctl start kubelet'`],
  '4-3': ['Breaks the --client-ca-file path in the API server manifest on cp1, after saving the original outside the manifests folder (the kubelet runs everything inside it). kubectl stops answering within a minute, so find the error on cp1 with crictl, as the lesson says.',
    String.raw`ssh lab@<cp1-ip> "sudo cp /etc/kubernetes/manifests/kube-apiserver.yaml /root/kube-apiserver.yaml.orig && sudo sed -i 's#--client-ca-file=/etc/kubernetes/pki/ca.crt#--client-ca-file=/etc/kubernetes/pki/ca.crtx#' /etc/kubernetes/manifests/kube-apiserver.yaml"`,
    String.raw`ssh lab@<cp1-ip> 'sudo cp /root/kube-apiserver.yaml.orig /etc/kubernetes/manifests/kube-apiserver.yaml && sudo rm /root/kube-apiserver.yaml.orig'`],
  '4-6': ['Breaks the kubeconfig path in the scheduler manifest on cp1 (the original is saved outside the manifests folder), then starts a Pod named probe, which stays Pending because nothing schedules it.',
    String.raw`ssh lab@<cp1-ip> "sudo cp /etc/kubernetes/manifests/kube-scheduler.yaml /root/kube-scheduler.yaml.orig && sudo sed -i 's#--kubeconfig=/etc/kubernetes/scheduler.conf#--kubeconfig=/etc/kubernetes/scheduler.cnf#' /etc/kubernetes/manifests/kube-scheduler.yaml"
sleep 20
kubectl run probe -n lab --image=nginx:stable-alpine --restart=Never`,
    String.raw`ssh lab@<cp1-ip> 'sudo cp /root/kube-scheduler.yaml.orig /etc/kubernetes/manifests/kube-scheduler.yaml && sudo rm /root/kube-scheduler.yaml.orig'
kubectl delete pod probe -n lab --ignore-not-found`],
  '4-8': ['Creates the twin Pod: two containers, a and b, that each print a line every five seconds.',
    String.raw`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: twin
spec:
  containers:
  - name: a
    image: busybox:1.36
    command: ["sh", "-c", "while true; do echo from-a; sleep 5; done"]
  - name: b
    image: busybox:1.36
    command: ["sh", "-c", "while true; do echo from-b; sleep 5; done"]
EOF
kubectl wait --for=condition=Ready pod/twin -n lab --timeout=120s`,
    String.raw`kubectl delete pod twin -n lab
rm -f twin-b.log`],
  '4-10': ['Creates the Pod shellless from an image that contains one program and nothing else.',
    String.raw`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: shellless
spec:
  containers:
  - name: app
    image: registry.k8s.io/pause:3.10.2
EOF
kubectl wait --for=condition=Ready pod/shellless -n lab --timeout=60s`,
    'kubectl delete pod shellless -n lab --grace-period=1'],
  '4-9': ['Creates the api Service and the client Pod (role=client), then a deny-all policy that blocks all traffic in the namespace, in both directions. Needs a CNI that enforces policies (Calico in the lab).',
    String.raw`kubectl apply -n lab -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 1
  selector:
    matchLabels: {app: api}
  template:
    metadata:
      labels: {app: api}
    spec:
      containers:
      - name: nginx
        image: nginx:stable
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: {app: api}
  ports:
  - port: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: client
  labels: {role: client}
spec:
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "86400"]
EOF
kubectl rollout status deploy/api -n lab
kubectl wait --for=condition=Ready pod/client -n lab --timeout=120s
kubectl apply -n lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
EOF`,
    String.raw`kubectl delete netpol -n lab --all
kubectl delete pod client -n lab
kubectl delete svc,deploy api -n lab`]
};
