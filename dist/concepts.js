// "Cluster concepts" page (#how-it-works): cluster diagram, request flows and analogies for each Kubernetes part.
// Lesson links use the default lesson titles (domains[g][4][j][0]); check-invariants.js verifies they exist.
// Text fields may use `backticks` for inline code.

const concepts = {
  kubectl: {
    name: 'kubectl & kubeconfig', kind: 'Client',
    what: 'The command-line client. It turns your commands and YAML into HTTPS calls to the API server. The kubeconfig file says which cluster, which user and which default namespace to use.',
    life: 'A TV remote: it does nothing by itself, it only sends commands to the TV.',
    it: 'Cloud command-line tools such as `aws`, `az` and `gcloud`: they only send API calls for you. A kubeconfig context is a saved profile (cluster, user, namespace), like an AWS profile, an Azure subscription or a gcloud configuration.',
    breaks: 'A context also sets a default namespace, so the wrong context silently creates objects in the wrong place. kubectl never talks to etcd or to nodes directly; even `logs` and `exec` go through the API server.',
    where: 'kubectl config get-contexts\nkubectl config current-context\n~/.kube/config',
    fail: '"connection refused" or a timeout: the API server is down or the kubeconfig points to the wrong server.',
    lessons: ['kubeconfig & contexts']
  },
  apiserver: {
    name: 'kube-apiserver', kind: 'Control plane',
    what: 'The only front door to the cluster. It authenticates the caller, checks RBAC, runs admission (defaults, quotas, policies), validates the object and stores it in etcd. Every other component watches it for changes.',
    life: 'A bank teller: checks your ID and your form, then writes the record in the ledger. Nobody walks into the vault on their own.',
    it: 'The API of a cloud provider (AWS, Azure Resource Manager, Google Cloud APIs): the web console, the CLI and pipelines all call the same API, which checks permissions before anything happens.',
    breaks: 'A cloud API also creates the resources itself. The API server only records the desired state; the controllers, the scheduler and the kubelets do the actual work.',
    where: 'sudo cat /etc/kubernetes/manifests/kube-apiserver.yaml\nsudo crictl ps --name kube-apiserver\nsudo crictl logs <container-id>',
    fail: 'Every kubectl command fails. On a kubeadm node it runs as a static Pod, so a typo in its manifest stops it: read the container logs with `crictl`.',
    lessons: ['API server & control plane components', 'Static Pods']
  },
  etcd: {
    name: 'etcd', kind: 'Control plane',
    what: 'A key-value database that holds the whole cluster state: every object you have created. Only the API server reads and writes it.',
    life: 'The land registry: if the record is lost, nobody can prove who owns what.',
    it: ['The source of truth a tool keeps about what exists, like a Terraform state file.', 'The database behind a cloud provider\'s API.'],
    breaks: 'You cannot rebuild it from what is running: Pods do not carry the Deployment, Service or Secret definitions that created them. Without an `etcdctl snapshot` (or your YAML in git), a lost etcd means a lost cluster definition.',
    where: 'sudo cat /etc/kubernetes/manifests/etcd.yaml\n/var/lib/etcd   (data)\n/etc/kubernetes/pki/etcd   (certificates)',
    fail: 'The API server returns errors or keeps restarting. Check the etcd container logs and its certificate paths.',
    lessons: ['etcd snapshots', 'Highly available control planes & etcd']
  },
  scheduler: {
    name: 'kube-scheduler', kind: 'Control plane',
    what: 'Chooses a node for every new Pod that has none. It filters out nodes that cannot run the Pod (resources, taints, affinity, nodeSelector), scores the rest and writes the choice into the Pod. It does not start anything.',
    life: 'A restaurant host: checks the party size and the wishes ("by the window"), then points to a table. The waiters do the serving.',
    it: ['A CI job queue that matches a job\'s requirements to runner labels (GitHub Actions `runs-on`, GitLab runner tags, Jenkins agent labels). Those requirements work like nodeSelector and affinity.', 'A cloud service that picks a host with enough free CPU and memory for a new VM.'],
    breaks: 'A CI queue hands the job to any free runner that matches. The scheduler scores every node that fits and picks the best one. It places a Pod once and never moves a running Pod.',
    where: 'sudo cat /etc/kubernetes/manifests/kube-scheduler.yaml\nkubectl describe pod <pod>   (Events)',
    fail: 'Pods stay Pending. If the Events show nothing from default-scheduler at all, the scheduler itself is down.',
    lessons: ['Pending Pods', 'Affinity & taints', 'Scheduler, controller-manager & etcd failures']
  },
  cm: {
    name: 'kube-controller-manager', kind: 'Control plane',
    what: 'Runs dozens of control loops. Each one compares the desired state with the actual state and acts on the difference: Deployments create ReplicaSets, ReplicaSets create Pods, unhealthy nodes are noticed, PVCs are bound to PVs.',
    life: 'A thermostat: you set 22 °C, and it keeps checking and switching the heating until the room matches.',
    it: ['An autoscaling group: you say "3 instances", and it keeps replacing any that disappear.', 'A configuration-management agent (Puppet, Chef) that re-applies the desired state every few minutes.'],
    breaks: 'Those tools check on a schedule or when triggered. Controllers watch all the time and react within seconds, and they change things only through the API server.',
    where: 'sudo cat /etc/kubernetes/manifests/kube-controller-manager.yaml',
    fail: 'You create a Deployment but no ReplicaSet or Pods appear, and scaling does nothing.',
    lessons: ['Scheduler, controller-manager & etcd failures', 'Deployments & rollouts']
  },
  kubelet: {
    name: 'kubelet', kind: 'Every node',
    what: 'The agent on every node, the control plane included. It watches the API server for Pods assigned to its node, asks the container runtime to run them, runs probes, mounts volumes and reports status. It also runs static Pods from a local folder.',
    life: 'The foreman on one floor: receives the work orders, directs the workers and reports progress to head office.',
    it: 'The agent installed on every server that takes orders from a central service and reports back, like a CI runner (GitHub Actions, GitLab, Jenkins) or a configuration-management agent.',
    breaks: 'The kubelet is a systemd service, not a Pod. If it stops, the node becomes NotReady. It keeps restarting crashed containers on its own, without asking head office.',
    where: 'systemctl status kubelet\njournalctl -u kubelet\n/var/lib/kubelet/config.yaml\n/etc/kubernetes/manifests   (static Pods)',
    fail: 'The node shows NotReady and its Pods are eventually evicted.',
    lessons: ['Node NotReady', 'Static Pods']
  },
  kubeproxy: {
    name: 'kube-proxy', kind: 'Every node',
    what: 'Runs on every node and turns Services into kernel packet rules (iptables, IPVS or nftables), so traffic to a ClusterIP is sent to one of the ready Pod IPs.',
    life: 'The rules of an office switchboard: dial the department number and the system rings one free desk.',
    it: ['Cloud load balancer rules (AWS ELB, Azure Load Balancer, Google Cloud Load Balancing): a frontend IP and port mapped to a pool of backends.', 'Port-forwarding rules on a router: traffic to one address and port is rewritten to another.'],
    breaks: 'There is no load balancer box for traffic to pass through: the rules are written into every node\'s kernel. Some CNI plugins (for example Cilium) replace kube-proxy completely.',
    where: 'kubectl -n kube-system get ds kube-proxy\nkubectl -n kube-system get cm kube-proxy -o yaml',
    fail: 'Calling a Pod IP works but calling the Service ClusterIP times out.',
    lessons: ['kube-proxy & Service routing', 'Services & EndpointSlices']
  },
  cri: {
    name: 'Container runtime (containerd)', kind: 'Every node',
    what: 'Pulls images and starts containers. The kubelet talks to it through the Container Runtime Interface (CRI). containerd and CRI-O are the usual ones.',
    life: 'The kitchen that cooks the food; the foreman only hands it the orders.',
    it: 'Docker Engine (or Podman). containerd is the part inside Docker that actually runs containers.',
    breaks: 'There is no `docker` command on a kubeadm node: use `crictl`. Images built with Docker still run, because they are standard OCI images.',
    where: 'systemctl status containerd\nsudo crictl ps -a\n/etc/containerd/config.toml   (SystemdCgroup = true)',
    fail: 'Pods stay in ContainerCreating, or the node goes NotReady when the runtime is down.',
    lessons: ['CNI, CSI & CRI', 'Node prerequisites for kubeadm']
  },
  cni: {
    name: 'Pod network (CNI plugin)', kind: 'Every node',
    what: 'A network plugin such as Calico, Cilium or Flannel. It gives every Pod an IP and lets every Pod reach every other Pod on any node without NAT. Most plugins also enforce NetworkPolicy.',
    life: 'The internal phone wiring of a building: every desk can call every other desk directly.',
    it: 'A cloud virtual network (AWS VPC, Azure VNet, Google VPC): every machine gets an IP address and can reach the others.',
    breaks: 'Kubernetes ships without one. Until you install a CNI plugin, nodes stay NotReady and CoreDNS stays Pending. NetworkPolicy does nothing with a plugin that does not enforce it (Flannel).',
    where: '/etc/cni/net.d/\n/opt/cni/bin/\nkubectl -n kube-system get ds',
    fail: 'Nodes are NotReady with "network plugin not ready", or Pods cannot reach Pods on other nodes.',
    lessons: ['CNI, CSI & CRI', 'Pod connectivity & Service types']
  },
  coredns: {
    name: 'CoreDNS', kind: 'Add-on Pod',
    what: 'The cluster DNS server, running as a Deployment in kube-system behind the `kube-dns` Service. It resolves names like `api.shop.svc.cluster.local` to Service IPs.',
    life: 'The office phone book: ask for a name, get the extension.',
    it: 'A private DNS zone inside a cloud network (AWS Route 53 private hosted zone, Azure Private DNS, Google Cloud DNS private zone), or your office DNS server.',
    breaks: 'Short names are relative to the caller\'s namespace: `api` resolves only inside the same namespace; from elsewhere use `api.shop`.',
    where: 'kubectl -n kube-system get deploy coredns\nkubectl -n kube-system get cm coredns -o yaml   (Corefile)\ncat /etc/resolv.conf   (inside a Pod)',
    fail: '`nslookup` fails from a Pod. Check the CoreDNS Pods, the endpoints of the kube-dns Service, and egress NetworkPolicies on port 53.',
    lessons: ['Cluster DNS', 'CoreDNS configuration', 'Missing Service endpoints & DNS failures']
  },
  ingress: {
    name: 'Ingress / Gateway controller', kind: 'Add-on Pod',
    what: 'A proxy running as Pods (Traefik, NGINX, Envoy…) that receives HTTP(S) traffic from outside and routes it by host and path to Services. The routing rules are Ingress objects or Gateway API objects (Gateway and HTTPRoute).',
    life: 'The hotel reception: visitors give a name and are sent to the right room.',
    it: 'A reverse proxy or application load balancer with host and path rules (NGINX, HAProxy, AWS Application Load Balancer, Azure Application Gateway, Google Cloud HTTP(S) load balancer).',
    breaks: 'An Ingress or HTTPRoute does nothing until a controller is installed, and the controller itself needs a NodePort or LoadBalancer Service to be reachable.',
    where: 'kubectl get ingressclass,gatewayclass\nkubectl get ingress,gateway,httproute -A',
    fail: 'The Ingress ADDRESS stays empty or the Gateway is not Programmed: no controller handles that class. A 404 from the controller: host or path do not match a rule.',
    lessons: ['Ingress & controllers', 'Gateway API & HTTPRoute']
  },
  pod: {
    name: 'Pod', kind: 'Workload',
    what: 'The smallest unit Kubernetes runs: one or more containers that share an IP address, `localhost` and volumes, and are always placed together on one node.',
    life: 'A flat: the people living there share the address, the kitchen and the front door.',
    it: ['A tiny host for one app: its processes share one IP address, talk over `localhost` and can share folders.', 'In Docker Compose, containers started with `network_mode: service:app` share one network namespace.'],
    breaks: 'Pods are disposable: a replacement gets a new name and a new IP. You do not repair a Pod, its controller replaces it.',
    where: 'kubectl get pod -o wide\nkubectl describe pod <pod>\nkubectl logs <pod> -c <container> --previous',
    fail: 'Pending: scheduling. ContainerCreating: image, volume or network. CrashLoopBackOff: the app itself exits.',
    lessons: ['CrashLoopBackOff', 'Init containers & topology spread', 'Volume mounts']
  },
  deployment: {
    name: 'Deployment & ReplicaSet', kind: 'Workload',
    what: 'Keeps N identical Pods running through a ReplicaSet and replaces them gradually when you change the template (rolling update). Old ReplicaSets are kept for rollback.',
    life: 'A staffing agency contract: "always 3 cashiers on duty". When one leaves, the agency sends another.',
    it: 'A cloud autoscaling group with a rolling update (AWS Auto Scaling group, Azure VM Scale Set, Google managed instance group).',
    breaks: 'Every template change creates a new ReplicaSet; `rollout undo` switches back to an older ReplicaSet. Scaling alone does not create a new revision.',
    where: 'kubectl rollout status deploy/<name>\nkubectl rollout history deploy/<name>\nkubectl rollout undo deploy/<name>',
    lessons: ['Deployments & rollouts', 'Rollbacks & PodDisruptionBudgets']
  },
  daemonset: {
    name: 'DaemonSet', kind: 'Workload',
    what: 'Runs one copy of a Pod on every node (or every matching node). Used for node agents: log shippers, CNI plugins, kube-proxy.',
    life: 'A fire extinguisher on every floor.',
    it: 'A log or monitoring agent installed on every server by a configuration tool (Ansible with `hosts: all`, Puppet, Chef).',
    breaks: 'A new node gets the Pod automatically, no tool run needed. Taints still apply: to run on control plane nodes it needs a toleration.',
    where: 'kubectl get ds -A',
    lessons: ['StatefulSets, DaemonSets, Jobs & CronJobs']
  },
  statefulset: {
    name: 'StatefulSet', kind: 'Workload',
    what: 'Like a Deployment, but every Pod has a stable name (db-0, db-1), its own PVC and an ordered start and stop. Used for databases and clustered apps.',
    life: 'Reserved parking spots with your name on them, instead of a valet car park.',
    it: 'Named servers (`db-0`, `db-1`) that each keep their own data disk, instead of identical throw-away instances in an autoscaling group.',
    breaks: 'Deleting a StatefulSet does not delete its PVCs. It needs a headless Service to give each Pod a stable DNS name.',
    where: 'kubectl get sts,pvc',
    lessons: ['StatefulSets, DaemonSets, Jobs & CronJobs']
  },
  job: {
    name: 'Job & CronJob', kind: 'Workload',
    what: 'A Job runs Pods until a number of them finish successfully, retrying on failure. A CronJob creates a Job on a schedule.',
    life: 'A one-off repair ticket, and a weekly cleaning rota.',
    it: 'A one-off CI pipeline run, and a scheduled pipeline or Unix `cron` entry.',
    breaks: 'The schedule uses the controller-manager\'s time zone unless the CronJob sets `timeZone`. A Job\'s Pods are not restarted after they complete.',
    where: 'kubectl get jobs,cronjobs\nkubectl create job test --from=cronjob/<name>',
    lessons: ['StatefulSets, DaemonSets, Jobs & CronJobs']
  },
  service: {
    name: 'Service', kind: 'Networking',
    what: 'A stable virtual IP and DNS name in front of a changing set of Pods, chosen by a label selector. ClusterIP is reachable inside the cluster, NodePort on a port of every node, LoadBalancer through a cloud load balancer.',
    life: 'A company hotline: callers never know which agent answers, and agents can come and go.',
    it: ['A cloud load balancer with a backend pool (AWS ELB, Azure Load Balancer, Google Cloud Load Balancing). On a managed cluster, type LoadBalancer creates one for you.', 'A DNS name that always points at whichever servers are currently healthy.'],
    breaks: 'The selector is the only link to the Pods. A typo in a label gives a Service with no endpoints and no error message.',
    where: 'kubectl get svc,endpointslices\nkubectl get endpointslices -l kubernetes.io/service-name=<svc>',
    lessons: ['Services & EndpointSlices', 'Pod connectivity & Service types', 'Missing Service endpoints & DNS failures']
  },
  netpol: {
    name: 'NetworkPolicy', kind: 'Networking',
    what: 'Firewall rules for Pods, chosen by labels. As soon as one policy selects a Pod for ingress (or egress), all traffic in that direction that no policy allows is blocked.',
    life: 'The guest list at the door: once there is a list, only names on it get in.',
    it: 'Cloud firewall rules (AWS security groups, Azure network security groups, Google Cloud firewall rules), but attached to Pods by label instead of to subnets or network interfaces.',
    breaks: 'There are no priorities and no deny rules: policies only add allows. An egress policy must also allow DNS (port 53), or name lookups stop working.',
    where: 'kubectl get netpol -A\nkubectl describe netpol <name>',
    lessons: ['NetworkPolicy', 'NetworkPolicy egress, namespaces & ipBlock', 'NetworkPolicy and connectivity troubleshooting']
  },
  config: {
    name: 'ConfigMap & Secret', kind: 'Configuration',
    what: 'Configuration kept outside the image and given to Pods as environment variables or mounted files. Secrets are meant for sensitive values.',
    life: 'A notice board, and a locked drawer.',
    it: 'An app settings file or environment variables per environment (`.env`, `appsettings.json`, `application.yml`), and a secrets manager for secrets (AWS Secrets Manager, Azure Key Vault, Google Secret Manager, HashiCorp Vault).',
    breaks: 'Secrets are only base64-encoded and stored readable in etcd unless encryption at rest is configured. Environment variables do not change when the ConfigMap changes; mounted files do, after a delay, except with `subPath`.',
    where: 'kubectl create configmap app --from-literal=MODE=prod\nkubectl get secret <name> -o jsonpath=\'{.data.password}\' | base64 -d',
    lessons: ['ConfigMaps', 'Secrets & workload configuration', 'Volume expansion & Secret, ConfigMap and projected volumes']
  },
  storage: {
    name: 'PV, PVC & StorageClass', kind: 'Storage',
    what: 'A PVC is a request for storage ("10Gi, ReadWriteOnce"). A PV is the actual volume. A StorageClass describes how to create PVs on demand through a CSI driver.',
    life: 'A cloakroom ticket (PVC), the hook your coat hangs on (PV), and the price list of cloakroom sizes (StorageClass).',
    it: 'Ordering a cloud disk by type and size (AWS EBS `gp3`, Azure Managed Disk `Premium_LRS`, Google Persistent Disk `pd-ssd`) and attaching it to a VM. The StorageClass is the disk type.',
    breaks: 'A PVC binds to exactly one PV for life. With reclaimPolicy Delete, the default for dynamic volumes, deleting the PVC deletes the disk and its data.',
    where: 'kubectl get sc,pv,pvc\nkubectl describe pvc <name>',
    lessons: ['PersistentVolumeClaims', 'StorageClasses & dynamic provisioning', 'Static PVs, access modes & reclaim policies']
  },
  namespace: {
    name: 'Namespace', kind: 'Organisation',
    what: 'A named scope for objects, quotas and RBAC. Names only have to be unique inside one namespace.',
    life: 'Floors of an office building: room 12 can exist on every floor.',
    it: ['A project or resource group that holds related cloud resources (Google Cloud project, Azure resource group, AWS account).', 'A folder on a shared drive: the same file name can exist in different folders.'],
    breaks: 'A namespace is not a network boundary: Pods in different namespaces talk freely until a NetworkPolicy says otherwise. Nodes, PVs, StorageClasses and ClusterRoles belong to no namespace.',
    where: 'kubectl api-resources --namespaced=false\nkubectl config set-context --current --namespace=<ns>',
    lessons: ['ResourceQuota & LimitRange', 'NetworkPolicy egress, namespaces & ipBlock']
  },
  labels: {
    name: 'Labels & selectors', kind: 'Organisation',
    what: 'Key-value tags on objects, and queries over them. They are how Services find Pods, how a ReplicaSet knows which Pods are its own, and how NetworkPolicies pick their targets.',
    life: 'Coloured stickers on moving boxes: "all red boxes go to the kitchen".',
    it: 'Cloud resource tags (AWS, Azure, Google Cloud), plus a query that selects resources by tag.',
    breaks: 'Cloud tags are mostly informational (billing, search). In Kubernetes labels are the wiring: change a label and traffic or ownership changes with it.',
    where: 'kubectl get pods --show-labels\nkubectl get pods -l app=web,tier!=db',
    lessons: ['Services & EndpointSlices', 'Affinity & taints']
  },
  rbac: {
    name: 'RBAC: Role & RoleBinding', kind: 'Security',
    what: 'A Role lists allowed verbs on resources in one namespace; a ClusterRole does the same cluster-wide. A RoleBinding or ClusterRoleBinding grants it to a user, group or ServiceAccount.',
    life: 'A job description, and the badge that grants it on one floor.',
    it: 'Cloud IAM (AWS IAM, Azure RBAC, Google Cloud IAM): a role lists permissions and an assignment grants it to a user, group or workload identity. Role = Role, assignment = RoleBinding, workload identity = ServiceAccount.',
    breaks: 'Kubernetes RBAC only allows; there are no deny rules (cloud IAM has them: Azure deny assignments, AWS explicit deny). Kubernetes has no user objects: users come from certificates or an external identity provider.',
    where: 'kubectl auth can-i list pods --as=jane -n dev\nkubectl auth can-i --list --as=system:serviceaccount:dev:app',
    lessons: ['RBAC', 'ClusterRoles & cluster-wide RBAC']
  },
  probes: {
    name: 'Probes', kind: 'Health',
    what: 'Health checks the kubelet runs on containers. A failed liveness probe restarts the container. A failed readiness probe removes the Pod from Service endpoints. A startup probe gives slow apps time before the other probes start.',
    life: '"Are you alive?" decides whether to call an ambulance; "are you open?" decides whether the sign says Closed.',
    it: 'A load balancer health check decides who gets traffic (readiness). A process supervisor such as systemd restarts a dead process (liveness). Web frameworks often expose separate `/live` and `/ready` endpoints.',
    breaks: 'A liveness probe that checks the database turns a database outage into a restart storm. Keep liveness shallow and put dependencies in readiness.',
    where: 'kubectl describe pod <pod>   (Liveness/Readiness lines and Events)',
    lessons: ['Probes, requests, limits & admission', 'CrashLoopBackOff']
  },
  resources: {
    name: 'Requests & limits', kind: 'Health',
    what: 'Requests are what the scheduler reserves on a node. Limits are the cap enforced at runtime: going over the memory limit gets the container OOMKilled, going over the CPU limit gets it throttled.',
    life: 'Booking a table for four (request) versus the maximum number of people the fire code allows in the room (limit).',
    it: 'Choosing a VM size or instance type is the request. A container or cgroup cap (`docker run --memory`) is the limit. CPU throttling shows up in your metrics dashboards.',
    breaks: 'The scheduler looks only at requests, not at real usage, so a node can be "full" while it sits idle.',
    where: 'kubectl describe node <node>   (Allocated resources)\nkubectl top pod',
    lessons: ['Probes, requests, limits & admission', 'ResourceQuota & LimitRange', 'Resource usage & container logs']
  },
  taints: {
    name: 'Taints & tolerations', kind: 'Scheduling',
    what: 'A taint on a node keeps Pods away; a toleration on a Pod lets it ignore that taint. nodeSelector and affinity do the opposite: they pull Pods towards nodes.',
    life: 'A "staff only" sign on a door (taint) and a staff badge (toleration).',
    it: 'A dedicated pool of servers reserved for some workloads, like a GPU or production-only CI runner pool that other jobs must not use.',
    breaks: 'A toleration only allows a Pod onto the node, it does not send it there. To pin Pods to that node, add affinity or nodeSelector too.',
    where: 'kubectl describe node <node> | grep -i taint\nkubectl taint nodes <node> key=value:NoSchedule',
    lessons: ['Affinity & taints', 'Taints, tolerations & node maintenance']
  }
};

// Parts drawn on the cluster diagram, then the objects shown as cards.
const conceptParts = ['kubectl', 'apiserver', 'etcd', 'scheduler', 'cm', 'kubelet', 'kubeproxy', 'cri', 'cni', 'coredns', 'ingress', 'pod'];
const conceptObjects = ['deployment', 'daemonset', 'statefulset', 'job', 'service', 'netpol', 'config', 'storage', 'namespace', 'labels', 'rbac', 'probes', 'resources', 'taints'];

// Flows: each step lists the diagram parts it lights up ('users' is drawn but has no card).
const conceptFlows = [
  {
    name: 'kubectl apply → running Pod', intro: 'What happens after `kubectl apply -f web.yaml` for a Deployment with 3 replicas.',
    steps: [
      [['kubectl', 'apiserver'], 'You run `kubectl apply`. kubectl sends the Deployment to the API server, which authenticates you, checks RBAC, runs admission and validates the YAML.', '`Forbidden`: RBAC. An admission or validation error: fix the YAML or the quota. Connection refused: API server down or wrong kubeconfig.'],
      [['apiserver', 'etcd'], 'The API server stores the Deployment in etcd and answers. kubectl prints `created`, but nothing is running yet.', 'If etcd is unhealthy, writes fail and the API server returns errors or timeouts.'],
      [['cm', 'apiserver'], 'The Deployment controller in the controller-manager notices the new Deployment and creates a ReplicaSet. The ReplicaSet controller then creates 3 Pod objects, still without a node.', 'Deployment shows 0/3 and no ReplicaSet or Pods exist: the controller-manager is down. Pods missing with a quota error: see `kubectl describe rs`.'],
      [['scheduler', 'apiserver'], 'The scheduler sees Pods without a node. It filters nodes (resources, taints, affinity), scores the rest and writes the chosen node into each Pod.', 'Pod `Pending`: the Events of `kubectl describe pod` say why (Insufficient cpu, untolerated taint…). No scheduler Events at all: the scheduler is down.'],
      [['kubelet', 'cri', 'cni', 'pod'], 'The kubelet on that node sees a Pod assigned to it. It asks containerd to pull the image and start the containers, the CNI plugin gives the Pod an IP, and volumes are mounted.', '`ContainerCreating`: network or volume problem. `ImagePullBackOff`: wrong image name or no registry access. `CrashLoopBackOff`: the app exits, read `kubectl logs --previous`.'],
      [['kubelet', 'apiserver', 'pod'], 'The kubelet runs the probes and reports the status. When the readiness probe passes, the Pod is Ready and Services start sending it traffic.', 'Running but `0/1` Ready: the readiness probe fails, so the Pod gets no Service traffic.']
    ]
  },
  {
    name: 'A request reaches a Pod', intro: 'A browser calls shop.example.com, and the shop Pod then calls an internal `api` Service.',
    steps: [
      [['users', 'ingress'], 'The request reaches the Ingress or Gateway controller Pods, which are exposed through a NodePort or LoadBalancer Service.', 'Nothing answers: check that the controller is installed and how its Service is exposed. Ingress ADDRESS empty or Gateway not Programmed: no controller handles that class.'],
      [['ingress', 'pod'], 'The controller matches the host and path against the Ingress or HTTPRoute rules and forwards the request to a ready Pod of the backend Service.', '404 from the controller: host or path match no rule. 503: the backend Service has no ready endpoints.'],
      [['pod', 'coredns'], 'The shop Pod calls `http://api.shop.svc.cluster.local`. CoreDNS answers with the ClusterIP of the `api` Service.', '`nslookup` fails: check the CoreDNS Pods, the kube-dns Service, and egress NetworkPolicies that block port 53.'],
      [['kubeproxy', 'apiserver'], 'kube-proxy on every node has watched the Service and its EndpointSlices and written kernel rules: ClusterIP:port goes to one of the ready Pod IPs. Only Pods whose readiness probe passes are in the EndpointSlice.', 'Service with no endpoints: the selector does not match the Pod labels, or no Pod is Ready. Pod IP works but ClusterIP does not: kube-proxy, or port/targetPort mismatch.'],
      [['cni', 'pod'], 'The packet is rewritten to a Pod IP and travels over the Pod network, possibly to another node, where the `api` container answers.', 'Works on the same node but not across nodes: a CNI problem, or a NetworkPolicy blocking the traffic.']
    ]
  },
  {
    name: 'A Pod gets a disk', intro: 'A Pod mounts a PersistentVolumeClaim that uses a StorageClass.',
    steps: [
      [['kubectl', 'apiserver'], 'You create a PVC: 5Gi, ReadWriteOnce, storageClassName `fast`. It is a request, not a disk.', 'PVC `Pending`: `kubectl describe pvc` says why: no matching PV, no default StorageClass, or waiting for a Pod.'],
      [['scheduler'], 'With `volumeBindingMode: WaitForFirstConsumer`, nothing happens until a Pod that uses the PVC is scheduled, so the disk is created where that node can reach it.', '"waiting for first consumer to be created before binding" is normal until a Pod uses the PVC.'],
      [['cm', 'apiserver'], 'The CSI provisioner of the StorageClass (a Pod, not drawn here) creates the volume and a PV. The PV controller in the controller-manager binds the PVC to that PV, one to one. With static PVs it picks an existing PV that matches size, access mode and class.', 'No PV appears: the provisioner is missing or failing; read its Pod logs. A static PV is not chosen: size, accessModes or storageClassName do not match.'],
      [['kubelet', 'pod'], 'The volume is attached to the node and the kubelet mounts it into the container at the `volumeMounts` path.', 'Pod stuck in `ContainerCreating` with FailedMount or FailedAttachVolume Events: the node cannot reach the storage, or a ReadWriteOnce volume is still attached to another node.'],
      [['pod'], 'Deleting the Pod keeps the data. Deleting the PVC applies the reclaimPolicy: Delete removes the PV and the disk (default for dynamic volumes), Retain keeps them for manual cleanup.', 'A retained PV shows `Released` and binds again only after you remove its `spec.claimRef`.']
    ]
  },
  {
    name: 'A worker node dies', intro: 'A worker running a Deployment replica, a StatefulSet Pod and a DaemonSet Pod loses power.',
    steps: [
      [['kubelet', 'apiserver'], 'The kubelet on that node stops with it. Its heartbeats stop: the Node status and the node\'s Lease in `kube-node-lease` are no longer renewed.', 'The node can still show `Ready` for a short while. `kubectl describe node` shows when the last heartbeat arrived.'],
      [['cm', 'apiserver'], 'The node controller in the controller-manager sets the node\'s Ready condition to `Unknown`, shown as `NotReady`, and adds the `node.kubernetes.io/unreachable` taint.', '`NotReady` on a machine that is up: on the node, check `systemctl status kubelet` and `journalctl -u kubelet`, then containerd.'],
      [['cm', 'kubeproxy', 'pod'], 'The Pods on that node are marked not Ready. They drop out of the ready endpoints, and kube-proxy stops sending them new connections.', 'A Service whose only replica was there now has nothing to send to: `kubectl get endpointslices`.'],
      [['cm', 'apiserver', 'pod'], 'Nothing is moved yet. By default a Pod tolerates the `unreachable` taint for 300 seconds, then it is marked for deletion. DaemonSet Pods have no time limit and stay.', 'Pods still listed on a `NotReady` node after a minute are normal. Afterwards they stay `Terminating`, because no kubelet can confirm the deletion.'],
      [['cm', 'scheduler', 'apiserver'], 'The ReplicaSet no longer counts the `Terminating` Pod and creates a replacement, which the scheduler places on a healthy node. A bare Pod with no controller is not replaced.', 'Replacement `Pending`: read its Events. There may be no room, or its node selector, affinity or volume ties it to the dead node.'],
      [['cm', 'apiserver', 'pod'], 'The StatefulSet Pod is not replaced while the old one is `Terminating`, so two Pods never run with one identity.', 'If the machine is really off, delete the Node object or force delete the Pod. Do this only when you are sure the old Pod is not running anywhere.']
    ]
  },
  {
    name: 'The control plane starts', intro: 'A kubeadm control-plane node reboots. None of it can be driven with `kubectl` until the API server is back.',
    steps: [
      [['kubelet', 'cri'], 'systemd starts containerd and the kubelet. Both are ordinary Linux services, not Pods.', '`systemctl status containerd kubelet` and `journalctl -u kubelet`. Swap turned on or a broken kubelet config stops the kubelet.'],
      [['kubelet'], 'The kubelet reads the manifests in `/etc/kubernetes/manifests` (its `staticPodPath`). It needs no API server for this.', 'A manifest that was moved or deleted means that component never starts.'],
      [['kubelet', 'cri', 'etcd', 'apiserver', 'scheduler', 'cm'], 'It asks containerd to run these static Pods: etcd, the API server, the controller-manager and the scheduler. They start at about the same time.', 'Use the runtime directly: `sudo crictl ps -a`, then `sudo crictl logs <container-id>`.'],
      [['apiserver', 'etcd'], 'Once the API server reaches etcd, it serves on port 6443. Until then `kubectl` cannot connect.', 'Connection refused on 6443: read the kube-apiserver and etcd logs with `crictl`. Look for a wrong flag, certificate path or etcd address.'],
      [['scheduler', 'cm', 'apiserver'], 'The scheduler and the controller-manager connect to the API server and take their leader leases. Reconciling resumes.', 'New Pods `Pending` with no Events: the scheduler. A Deployment that creates no Pods: the controller-manager.'],
      [['kubelet', 'apiserver'], 'The kubelet reports the node and shows a mirror Pod for each static Pod. Those are what you see in `kubectl get pods -n kube-system`.', 'Deleting a mirror Pod does not stop the container. Change or move the manifest file instead.'],
      [['kubeproxy', 'cni', 'coredns'], 'kube-proxy and the network add-on run on the node, and CoreDNS answers again. The node is `Ready` and Services and DNS work.', 'Node `NotReady` with `cni plugin not initialized`: look at the network add-on.']
    ]
  },
  {
    name: 'The API checks a request', intro: 'You run `kubectl create -f pod.yaml -n lab`. The API server decides whether to accept it.',
    steps: [
      [['kubectl', 'apiserver'], 'kubectl takes the server address and your credentials from the current context in the kubeconfig and sends an HTTPS request.', 'Connection refused or timeout: wrong server, or the API server is down. An `x509` error: wrong CA or an expired certificate.'],
      [['apiserver'], 'Authentication: who are you? The API server checks the client certificate or token.', '`401 Unauthorized`: check the user in `kubectl config view --minify`.'],
      [['apiserver'], 'Authorization: may this user create Pods in `lab`? RBAC looks for a role bound to the user or its groups that allows it.', '`403 Forbidden` names the verb, resource and namespace. Test it with `kubectl auth can-i create pods -n lab --as=<user>`.'],
      [['apiserver'], 'Mutating admission may change the object: it sets the default ServiceAccount, and a LimitRange adds default requests and limits.', 'Fields you did not write come from here. See `kubectl get pod <name> -o yaml` and `kubectl describe limitrange`.'],
      [['apiserver'], 'The object is checked against its schema, then validating admission applies policy such as ResourceQuota, Pod Security and webhooks.', '`unknown field`, `exceeded quota`, `violates PodSecurity` or a webhook timeout all stop the request here.'],
      [['apiserver', 'etcd'], 'Only now is the Pod stored in etcd, and you see `pod/web created`. Reads such as get, list and watch are authenticated and authorized but skip admission.', 'Created but not running: the request is done. Follow the first flow from the scheduler step.']
    ]
  }
];

let cSel = 'apiserver', cFlow = 0, cStep = -1, cTab = 'detail';

function cText(s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>'); }
// An analogy field is one string or a list of strings (a second analogy where one is weak); each string is its own paragraph.
const cList = v => Array.isArray(v) ? v : [v];
const cLines = v => cList(v).map(t => '<p>' + cText(t) + '</p>').join('');
function cLessonId(title) { const t = topics.find(t => t.v[0] === title); return t ? t.id : null; }

function conceptCard(id) {
  const c = concepts[id];
  const links = c.lessons.map(cLessonId).filter(Boolean).map(l => '<button class="tab" onclick="topic(\'' + l + '\')">' + esc(data(topics.find(t => t.id === l))[0]) + ' ›</button>').join('');
  return '<div class="ccard"><div class="ey">' + esc(c.kind) + '</div><h2>' + esc(c.name) + '</h2><p>' + cText(c.what) + '</p>' +
    '<div class="analogy life"><b>Everyday life</b>' + cLines(c.life) + '</div>' +
    '<div class="analogy it"><b>In IT terms</b>' + cLines(c.it) + '</div>' +
    '<div class="analogy breaks"><b>Where the analogy breaks</b>' + cLines(c.breaks) + '</div>' +
    (c.where ? '<h3>Find it on the cluster</h3><pre>' + esc(c.where) + '</pre>' : '') +
    (c.fail ? '<h3>When it fails</h3><p>' + cText(c.fail) + '</p>' : '') +
    '<h3>Related lessons</h3><div class="lessonlinks">' + links + '</div></div>';
}

function conceptDiagram() {
  const box = (id, x, y, w, h, label, cls = '') => {
    const lines = label.split('\n'), click = concepts[id], vis = lines.join(' ').trim(), aname = click ? (vis === concepts[id].name ? vis : vis + ', ' + concepts[id].name) : '';
    return '<g class="' + (click ? 'cn ' : 'cbox ') + cls + '" data-c="' + id + '"' + (click ? ' role="button" tabindex="0" aria-label="' + esc(aname) + '" onclick="pickConcept(\'' + id + '\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();pickConcept(\'' + id + '\')}"' : '') + '>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (cls === 'podbox' ? 14 : 7) + '"/>' +
      '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 6 - (lines.length - 1) * 9.5) + '" text-anchor="middle">' + lines.map((l, i) => '<tspan x="' + (x + w / 2) + '" dy="' + (i ? 19 : 0) + '">' + esc(l) + '</tspan>').join(' ') + '</text></g>';
  };
  const arrow = (x1, y1, x2, y2, cls = '') => '<line class="carrow ' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#carr)"/>';
  const worker = (ox, n, pods) => '<rect class="zone" x="' + ox + '" y="258" width="365" height="196" rx="10"/><text class="zlabel" x="' + (ox + 16) + '" y="282">WORKER NODE ' + n + '</text>' +
    box('kubelet', ox + 14, 296, 105, 40, 'kubelet') + box('kubeproxy', ox + 130, 296, 105, 40, 'kube-proxy') + box('cri', ox + 246, 296, 105, 40, 'containerd') +
    pods.map((p, i) => box(p[0], ox + 14 + i * 116, 370, 105, 58, p[1], 'podbox')).join('');
  return '<svg class="cdiagram" viewBox="0 0 960 530" role="group" aria-label="Kubernetes cluster diagram. Select a part to read about it.">' +
    '<defs><marker id="carr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#7d93b4"/></marker></defs>' +
    '<rect class="zone cp" x="190" y="20" width="750" height="200" rx="10"/><text class="zlabel" x="206" y="44">CONTROL PLANE NODE</text>' +
    '<text class="znote" x="924" y="44" text-anchor="end">Static Pods run by the kubelet</text>' +
    arrow(150, 118, 453, 118) + arrow(385, 86, 453, 104) + arrow(385, 152, 453, 132) +
    '<line class="carrow" x1="637" y1="118" x2="718" y2="118" marker-start="url(#carr)" marker-end="url(#carr)"/><text class="znote" x="705" y="168" text-anchor="middle">only the API server</text><text class="znote" x="705" y="187" text-anchor="middle">talks to etcd</text>' +
    arrow(260, 296, 520, 148) + arrow(374, 296, 540, 148, 'dash') + arrow(645, 296, 570, 148) + arrow(759, 296, 590, 148, 'dash') +
    arrow(150, 399, 204, 399) +
    box('kubectl', 20, 93, 130, 50, 'You\nkubectl') + box('users', 20, 374, 130, 50, 'Users\n(browser)') +
    box('scheduler', 215, 62, 170, 48, 'kube-scheduler') + box('cm', 215, 128, 170, 48, 'controller\nmanager') +
    box('apiserver', 455, 90, 180, 56, 'kube-apiserver', 'key') + box('etcd', 720, 90, 180, 56, 'etcd') +
    worker(190, 1, [['ingress', 'Ingress or\nGateway'], ['pod', 'app Pod'], ['pod', 'app Pod']]) +
    worker(575, 2, [['coredns', 'CoreDNS'], ['pod', 'app Pod'], ['pod', 'app Pod']]) +
    box('cni', 190, 474, 750, 40, 'Pod network (CNI plugin): every Pod gets an IP and can reach every other Pod') +
    '</svg>';
}

function paintConcepts() {
  const svg = $('.cdiagram'); if (!svg) return;
  const lit = cStep >= 0 ? conceptFlows[cFlow].steps[cStep][0] : [];
  [svg, $('.cparts')].forEach(root => {
    if (!root) return;
    root.classList.toggle('dim', lit.length > 0);
    root.querySelectorAll('[data-c]').forEach(g => {
      g.classList.toggle('sel', g.dataset.c === cSel && !lit.length);
      g.classList.toggle('hl', lit.includes(g.dataset.c));
      if (g.classList.contains('cn')) g.setAttribute('aria-pressed', g.dataset.c === cSel);
    });
  });
}

const cNarrow = () => matchMedia('(max-width:1399px)').matches;
function sideTabs() {
  return '<div class="tools sidetabs">' + [['detail', 'Part details'], ['flow', 'Follow a flow']].map(t => '<button id="ctab-' + t[0] + '" data-f="tab-' + t[0] + '" aria-pressed="' + (cTab === t[0]) + '" class="tab' + (cTab === t[0] ? ' sel' : '') + '" onclick="setTab(\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '</div>';
}
function sidePanel() { return sideTabs() + '<div id="cdetail"' + (cTab === 'detail' ? '' : ' hidden') + '>' + conceptCard(cSel) + '</div><div id="cflow"' + (cTab === 'flow' ? '' : ' hidden') + '>' + flowPanel() + '</div>'; }
// Re-rendering replaces the focused button; put focus back on the same control (or the nearest usable step control).
function cKeep() { const a = document.activeElement; return a && a.closest && a.closest('#cside') ? a.dataset.f || '' : null; }
function cRestore(key) {
  if (key === null) return;
  let el = key && $('#cside [data-f="' + key + '"]');
  if (!el || el.disabled) el = $('#cside .stepctl button:not([disabled])');
  if (el) el.focus({ preventScroll: true });
}
function refreshSide() { const k = cKeep(); $('#cside').innerHTML = sidePanel(); addCopy($('#cside')); $('#cside').scrollTop = 0; paintConcepts(); cRestore(k); }
function setTab(t) { cTab = t; if (t === 'detail') cStep = -1; refreshSide(); }
function pickConcept(id) {
  cSel = id; cStep = -1; cTab = 'detail'; refreshSide();
  if (cNarrow()) $('#cside').scrollIntoView({ behavior: 'smooth', block: 'start' });   // the card is below the diagram here
}
function openConcept(id) { modal(conceptCard(id)); }

function flowPanel() {
  const f = conceptFlows[cFlow], name = id => id === 'users' ? 'Users' : concepts[id].name;
  return '<div class="tools flowtabs">' + conceptFlows.map((x, i) => '<button data-f="flow-' + i + '" aria-pressed="' + (i === cFlow) + '" class="tab' + (i === cFlow ? ' sel' : '') + '" onclick="setFlow(' + i + ')">' + esc(x.name) + '</button>').join('') + '</div>' +
    '<p class="sub">' + cText(f.intro) + ' Step through it to light up the parts involved in the diagram.</p>' +
    '<div class="tools stepctl"><button data-f="prev" onclick="setStep(' + Math.max(0, cStep - 1) + ')" ' + (cStep <= 0 ? 'disabled' : '') + '>‹ Previous</button><button data-f="next" class="primary" onclick="setStep(' + (cStep + 1) + ')" ' + (cStep >= f.steps.length - 1 ? 'disabled' : '') + '>' + (cStep < 0 ? 'Start' : 'Next step') + ' ›</button>' + (cStep >= 0 ? '<button data-f="clear" onclick="setStep(-1)">Clear</button>' : '') + '</div>' +
    '<ol class="steps">' + f.steps.map((s, i) => '<li class="' + (i === cStep ? 'on' : '') + '"><button data-f="step-' + i + '" class="steptext" aria-current="' + (i === cStep ? 'step' : 'false') + '" onclick="setStep(' + i + ')">' + cText(s[1]) + '</button>' +
      (i === cStep ? '<div class="lit"><b>Parts involved:</b> ' + s[0].map(id => '<span>' + esc(name(id)) + '</span>').join('') + '</div><div class="stuck"><b>Stuck here?</b> ' + cText(s[2]) + '</div>' : '') + '</li>').join('') + '</ol>';
}
function setFlow(i) { cFlow = i; cStep = -1; cTab = 'flow'; refreshSide(); }
function setStep(i) {
  const k = cKeep();
  cStep = i; cTab = 'flow'; $('#cflow').innerHTML = flowPanel(); paintConcepts(); cRestore(k);
  const side = $('#cside'), li = side.querySelector('.steps li.on');
  if (li && side.scrollHeight > side.clientHeight) side.scrollTop = Math.max(0, li.offsetTop - 120);
}

// Narrow screens get the same parts as a grouped list (the SVG would render at 7 to 9 px there); it shares the highlighting.
function partsList() {
  const g = [['You', ['kubectl']], ['Control plane node', ['apiserver', 'etcd', 'scheduler', 'cm']], ['Every worker node', ['kubelet', 'kubeproxy', 'cri']], ['Add-ons that run as Pods', ['ingress', 'coredns', 'pod']], ['Cluster network', ['cni']]];
  return '<div class="cparts" role="group" aria-label="Cluster parts">' + g.map(([n, ids]) => '<h3>' + n + '</h3><div class="partrow">' + ids.map(id => '<button class="cn partbtn" data-c="' + id + '" aria-pressed="false" onclick="pickConcept(\'' + id + '\')">' + esc(concepts[id].name) + '</button>').join('') + '</div>').join('') + '</div>';
}
function conceptsPage() {
  const all = conceptParts.concat(conceptObjects);
  return '<p class="sub lead">Each part of Kubernetes in a few sentences, compared with everyday life and with familiar IT tools (cloud services from AWS, Azure and Google Cloud, CI runners, Docker). Select a part of the cluster to read about it, or open <b>Follow a flow</b> to watch the parts work together.</p>' +
    '<div class="cgrid"><section class="panel"><h2>The cluster</h2><div class="cscroll">' + conceptDiagram() + '</div>' + partsList() +
    '<div class="legend"><span><i class="lg proc"></i>Process or service</span><span><i class="lg podl"></i>Pod</span><span><i class="lg arr"></i>Talks to the API server (dashed: kube-proxy)</span></div>' +
    '<p class="keyidea"><b>Key idea:</b> every arrow ends at the API server. The other components do not call each other: each one watches the API server for the objects it cares about and writes back what it did. (The API server does call the kubelet for <code>kubectl logs</code> and <code>exec</code>.)</p></section>' +
    '<section class="panel cdetail" id="cside" aria-live="polite">' + sidePanel() + '</section></div>' +
    '<section class="panel"><h2>Objects you create</h2><p class="sub">The things you write in YAML. Select one for the full card.</p><div class="ogrid">' +
    conceptObjects.map(id => '<button class="ocard" onclick="openConcept(\'' + id + '\')"><small>' + esc(concepts[id].kind) + '</small><strong>' + esc(concepts[id].name) + '</strong><span>' + cText(cList(concepts[id].life)[0]) + '</span></button>').join('') + '</div></section>' +
    '<details class="panel fold"><summary><h2>All analogies</h2></summary><p class="sub">Every part on one page, for quick review. This table also describes everything shown in the diagram.</p><div class="tablewrap"><table class="atable"><thead><tr><th scope="col">Kubernetes</th><th scope="col">Everyday life</th><th scope="col">In IT terms</th><th scope="col">Where it breaks</th></tr></thead><tbody>' +
    all.map(id => '<tr><th scope="row"><button class="linkish" onclick="openConcept(\'' + id + '\')">' + esc(concepts[id].name) + '</button></th><td>' + cLines(concepts[id].life) + '</td><td>' + cLines(concepts[id].it) + '</td><td>' + cLines(concepts[id].breaks) + '</td></tr>').join('') +
    '</tbody></table></div></details>';
}
