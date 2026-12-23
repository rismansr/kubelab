// Append topics so existing progress IDs keep pointing to the same lessons.
const additions = [
  [
    [
      "Node preparation & kubeadm init/join",
      "kubeadm bootstraps the control plane and generates the worker join command. Each node needs a CRI-enabled runtime and compatible network settings.",
      "Runtime → init → CNI → join.",
      "sudo systemctl status containerd\nsudo crictl info\nsudo kubeadm init --config kubeadm.yaml\nsudo kubeadm token create --print-join-command",
      "Start with clean lab VMs. Configure the runtime and kubelet, initialize the control plane, install a CNI plugin with the correct Pod CIDR, and join one worker.",
      "kubectl get nodes -o wide\nkubectl get pods -A",
      "Choosing a Pod CIDR that overlaps the node network or ignoring a preflight error.",
      "Inspect the defaults with kubeadm config print init-defaults. Check the CRI socket when a node has multiple runtimes."
    ],
    [
      "Node upgrades & maintenance",
      "A kubeadm upgrade updates control plane components and cluster configuration. Draining a node evicts eligible workloads before maintenance.",
      "Plan → upgrade kubeadm → apply/node → drain → upgrade kubelet → uncordon.",
      "sudo kubeadm upgrade plan\nsudo apt-mark unhold kubeadm\nsudo apt-get install -y kubeadm=<target-version>\nsudo apt-mark hold kubeadm\nsudo kubeadm upgrade apply v<target-version>   # first control-plane node only\nsudo kubeadm upgrade node   # every other node\nkubectl drain w1 --ignore-daemonsets --delete-emptydir-data\nsudo apt-mark unhold kubelet kubectl\nsudo apt-get install -y kubelet=<target-version> kubectl=<target-version>\nsudo apt-mark hold kubelet kubectl\nsudo systemctl daemon-reload\nsudo systemctl restart kubelet\nkubectl uncordon w1",
      "Upgrade a kubeadm lab cluster by one minor version using the documented package sequence. Start with the first control plane node, then upgrade the remaining nodes.",
      "kubectl get nodes\nkubectl get --raw=/readyz",
      "Running kubeadm upgrade apply on a worker or forcing an eviction blocked by a PDB.",
      "Follow the guide for your target version. The first control plane node and subsequent nodes use different steps."
    ],
    [
      "Highly available control planes & etcd",
      "A shared API endpoint allows clients to reach multiple control plane nodes. An etcd quorum requires a majority of members.",
      "Stable endpoint + majority quorum.",
      "kubectl get --raw='/readyz?verbose'\nkubectl get pods -n kube-system -l component=etcd -o wide",
      "Identify the endpoint that kubectl uses to reach the API server and check that it is ready. In an HA lab with a load balancer and three control plane nodes, also take one backend out of rotation and verify that the API still responds.",
      "kubectl cluster-info\nkubectl get --raw=/readyz\nkubectl get nodes -l node-role.kubernetes.io/control-plane",
      "Using a single node address as the client endpoint or assuming a two-member etcd cluster can lose a member and keep quorum.",
      "Check load balancer backend health and etcd quorum before changing control plane components."
    ],
    [
      "CNI, CSI & CRI",
      "CNI handles Pod networking. CSI connects storage drivers. CRI connects the kubelet to the container runtime.",
      "CNI for networking, CSI for storage, CRI for runtime.",
      "kubectl get daemonset -A\nkubectl get csidrivers,csinodes\nsudo crictl info\nsudo ls /etc/cni/net.d",
      "Inspect your lab cluster and a node. Identify the network plugin, container runtime, and any installed CSI driver.",
      "kubectl get node w1 -o jsonpath='{.status.nodeInfo.containerRuntimeVersion}'\nkubectl get storageclass",
      "Assuming every CNI plugin enforces NetworkPolicy.",
      "Use the first reported error. A sandbox failure points toward the runtime or CNI. A mount failure points toward the PVC or CSI."
    ],
    [
      "CRDs & operators",
      "A CRD registers a new resource type with the API. An operator reconciles the custom resources it watches.",
      "The CRD defines. The operator reconciles.",
      "kubectl get crd\nkubectl api-resources\nhelm list -A",
      "Inspect a CRD in your lab, create a sample custom resource from it, and check its status. With an operator installed from its Helm chart the resource would also get a status.",
      "kubectl get crd widgets.lab.example.com\nkubectl get widgets -n lab\nkubectl explain widget.spec",
      "Deleting a CRD during troubleshooting also deletes its associated custom resources.",
      "Use kubectl explain on the registered resource. Check operator logs if its status stops changing."
    ],
    [
      "etcd snapshots",
      "An etcd snapshot captures Kubernetes API data for recovery. A restore writes a new data directory. To use it, point the etcd-data hostPath in the etcd static Pod manifest at that directory; the kubelet then restarts etcd.",
      "Snapshot → validate → restore to a new directory → repoint the manifest.",
      "sudo etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt --key=/etc/kubernetes/pki/etcd/healthcheck-client.key snapshot save /tmp/cka-etcd.db\nsudo etcdutl snapshot status /tmp/cka-etcd.db -w table\nsudo etcdutl snapshot restore /tmp/cka-etcd.db --data-dir /var/lib/etcd-restore\nsudo grep -n -B1 -A3 'name: etcd-data' /etc/kubernetes/manifests/etcd.yaml",
      "In a kubeadm lab with stacked etcd and matching tools, take a snapshot, restore it to a separate empty directory, then change the etcd-data hostPath to that directory and wait for the control plane to return.",
      "sudo etcdutl snapshot status /tmp/cka-etcd.db -w table",
      "Restoring over the active data directory, forgetting to repoint the hostPath, or using certificate paths that differ from the manifest.",
      "Read the endpoint and TLS settings in the etcd manifest before starting."
    ]
  ],
  [
    [
      "Secrets & workload configuration",
      "A Secret supplies sensitive settings to a Pod through environment variables or a volume. Its base64-encoded values can be decoded.",
      "Secret → key reference → environment or volume.",
      "kubectl create secret generic app-secret --from-literal=TOKEN=lab-demo -n lab\nkubectl set env deploy/web --from=secret/app-secret -n lab",
      "Attach the sample Secret to the web Deployment. Verify that the container has the key without printing its value.",
      "kubectl rollout status deploy/web -n lab\nkubectl exec -n lab deploy/web -- sh -c 'test -n \"$TOKEN\"'",
      "Committing raw Secrets to a repository or printing their values while debugging.",
      "Use secretKeyRef when you need a single key."
    ],
    [
      "HPA & Metrics Server",
      "A HorizontalPodAutoscaler changes the replica count in response to metrics. A CPU utilization percentage is relative to the CPU request.",
      "Metrics → requests → HPA.",
      "kubectl top pods -n lab\nkubectl autoscale deployment web -n lab --cpu-percent=60 --min=2 --max=5\nkubectl describe hpa web -n lab",
      "With the Metrics API available and CPU requests set on the web containers, create an HPA with a minimum of two replicas, a maximum of five, and a 60% CPU target.",
      "kubectl get hpa web -n lab\nkubectl describe hpa web -n lab",
      "Ignoring an unknown target when metrics are unavailable or a CPU request is missing.",
      "Check kubectl top and HPA conditions before generating test traffic."
    ],
    [
      "Probes, requests, limits & admission",
      "Readiness controls whether a container is ready to receive traffic. Failed liveness probes can trigger restarts, and startup probes give a slow application time to initialize. The scheduler uses requests for placement, while limits constrain usage.",
      "Readiness for traffic, liveness for restarts, startup for initialization.",
      "kubectl describe pod -n lab -l app=web\nkubectl get limitrange,resourcequota -n lab\nkubectl explain deployment.spec.template.spec.containers.readinessProbe",
      "Add an HTTP readiness probe for / on port 80 and a 100m CPU request to the web Deployment. Check whether namespace admission rules reject the configuration.",
      "kubectl rollout status deploy/web -n lab\nkubectl get endpointslice -n lab -l kubernetes.io/service-name=web",
      "Setting an aggressive liveness probe that repeatedly restarts a slow-starting application.",
      "Check rollout status and events. If no Pods appear, inspect the ReplicaSet for admission errors."
    ],
    [
      "Rollbacks & PodDisruptionBudgets",
      "A rollback restores an earlier Deployment revision. A PDB limits voluntary evictions that would disrupt availability.",
      "History → undo → status.",
      "kubectl rollout history deploy/web -n lab\nkubectl rollout undo deploy/web -n lab\nkubectl get pdb -n lab",
      "With three replicas of web, recover from a rollout that uses the wrong image. Add a PDB that keeps two Pods available.",
      "kubectl rollout status deploy/web -n lab\nkubectl get pdb -n lab",
      "Assuming a PDB prevents every failure or replaces a rolling update strategy.",
      "Check the target revision first. Confirm the PDB selector matches the Pods."
    ]
  ],
  [
    [
      "Pod connectivity & Service types",
      "Pod IPs can change. ClusterIP provides internal access, NodePort opens a port on nodes, and LoadBalancer requests a load balancer from a supported implementation.",
      "Pod IP → Service IP → external path.",
      "kubectl get pods -n lab -o wide\nkubectl expose deployment web -n lab --name=web-node --type=NodePort --port=80\nkubectl get svc -n lab",
      "Create a NodePort Service for web. Test its ClusterIP from a client Pod and its nodePort from a lab network that can reach the node.",
      "kubectl get svc web-node -n lab -o wide\nkubectl get endpointslice -n lab -l kubernetes.io/service-name=web-node",
      "Expecting a LoadBalancer Service to receive an external IP on every local cluster.",
      "Test the Pod IP, ClusterIP, and nodePort separately to locate the failing hop."
    ],
    [
      "Ingress & controllers",
      "Ingress routes HTTP requests by host and path. An Ingress controller implements rules for an IngressClass it supports.",
      "Class → host and path → Service.",
      "kubectl get ingressclass\nkubectl describe ingress web -n lab",
      "With an active controller, route requests for web.example.test at / to port 80 of the web Service.",
      "curl -H 'Host: web.example.test' http://<controller-address>/",
      "Creating an Ingress without a controller or testing with the wrong Host header.",
      "Check the backend Service and EndpointSlices first."
    ],
    [
      "Gateway API & HTTPRoute",
      "A GatewayClass identifies an implementation. A Gateway opens a listener, and an HTTPRoute sends matching requests to a Service.",
      "Class → Gateway → Route → Service.",
      "kubectl get gatewayclass\nkubectl get gateway,httproute -n lab\nkubectl describe httproute web -n lab",
      "With the Gateway API CRDs and a controller installed, create an HTTP listener and route web.example.test to port 80 of the web Service.",
      "kubectl describe gateway lab-gateway -n lab\nkubectl describe httproute web -n lab",
      "Putting the container port in backendRefs when the Service uses a different port.",
      "Inspect Accepted, Programmed, and ResolvedRefs on the objects that report them before testing HTTP."
    ]
  ],
  [
    [
      "StorageClasses & dynamic provisioning",
      "A StorageClass defines the provisioner, binding mode, and reclaim policy for dynamically provisioned PVs.",
      "Class → claim → provisioner → volume.",
      "kubectl get storageclass -o wide\nkubectl describe storageclass <class-name>\nkubectl get pvc,pv -n lab",
      "Choose an available StorageClass. Create a PVC that explicitly names the class. Start a consuming Pod if the class uses WaitForFirstConsumer.",
      "kubectl describe pvc data -n lab\nkubectl get pv",
      "Guessing the CSI provisioner name or assuming a Pending PVC always indicates a failure.",
      "Check events on both the PVC and the Pod. Use the class name present in the task's cluster."
    ],
    [
      "Static PVs, access modes & reclaim policies",
      "A static PV registers an existing volume. Binding requires compatible capacity, storage class, and access mode. Retain preserves the backing storage for manual recovery.",
      "Match size, mode, and class.",
      "kubectl get pv,pvc -n lab\nkubectl explain pv.spec.persistentVolumeReclaimPolicy",
      "Create a 1Gi hostPath PV named lab-pv with the Retain policy (the Static PV & PVC example has the manifest) and bind a 1Gi PVC to it.",
      "kubectl get pvc data-static -n lab -o wide\nkubectl describe pv lab-pv",
      "Assuming ReadWriteOnce means only one Pod can mount the volume. It limits read-write mounts to one node.",
      "Set storageClassName to an empty string on both a classless PV and its PVC to prevent default StorageClass assignment."
    ]
  ],
  [
    [
      "API server & control plane components",
      "If the API is unavailable, you can diagnose control plane failures directly on the node using the kubelet, runtime, and static Pod manifests.",
      "API down → SSH → journal → CRI.",
      "sudo journalctl -u kubelet -n 60 --no-pager\nsudo crictl ps -a --name kube-apiserver\nsudo crictl logs <container-id>\nsudo ls /etc/kubernetes/manifests",
      "On a lab control plane with a misconfigured kube-apiserver manifest, find the error through the container runtime and restore the correct setting.",
      "kubectl get --raw='/readyz?verbose'",
      "Relying on kubectl while the API server cannot serve requests.",
      "Keep working copies outside the manifests directory. Recheck logs after the kubelet reconciles the manifest."
    ],
    [
      "Resource usage & container logs",
      "The Metrics API reports CPU and memory usage. Logs and events provide additional evidence when investigating crashes or throttling.",
      "Top for usage, describe for events, logs for output.",
      "kubectl top nodes\nkubectl top pods -A --containers --sort-by=memory\nkubectl logs -n lab <pod> -c <container> --previous --tail=50",
      "Find the container using the most memory. If it restarts, use its termination status and logs to distinguish an OOM kill from an application error.",
      "kubectl describe pod -n lab <pod>",
      "Inferring an OOM kill from kubectl top alone, since earlier usage may no longer be visible.",
      "Read the termination reason under Last State alongside the previous container's logs."
    ],
    [
      "Missing Service endpoints & DNS failures",
      "Services need matching, ready endpoints. DNS lets clients find a Service before connecting to its backends.",
      "DNS → Service → EndpointSlice → Pod.",
      "kubectl get svc web -n lab -o yaml\nkubectl get endpointslice -n lab -l kubernetes.io/service-name=web -o yaml\nkubectl get pods -n lab --show-labels\nkubectl logs -n kube-system -l k8s-app=kube-dns --tail=30",
      "In your lab, give the web Service a selector that matches no Pods. Diagnose the failure from a client Pod, correct the selector, and test the HTTP response.",
      "kubectl get endpointslice -n lab -l kubernetes.io/service-name=web\nkubectl exec -n lab dns-test -- wget -qO- http://web.lab.svc",
      "Editing CoreDNS before checking name resolution and endpoint availability.",
      "If DNS works but the connection fails, check readiness, policies, the backend port, and the network path."
    ]
  ]
];
additions.forEach((group, index) => domains[index][4].push(...group));

const yamlNames = ['Role','Deployment','Service','PersistentVolumeClaim','Diagnostic Pod','NetworkPolicy','HorizontalPodAutoscaler','PodDisruptionBudget','Ingress','Gateway & HTTPRoute','Static PV & PVC'];
manifests.push(
`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-in
  namespace: lab
spec:
  podSelector:
    matchLabels: {app: web}
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: {role: client}
    ports:
    - protocol: TCP
      port: 80`,
`apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
  namespace: lab
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: web
  minReplicas: 2
  maxReplicas: 5
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 60`,
`apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web
  namespace: lab
spec:
  minAvailable: 2
  selector:
    matchLabels: {app: web}`,
`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web
  namespace: lab
spec:
  ingressClassName: REPLACE_ME
  rules:
  - host: web.example.test
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80`,
`apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: lab-gateway
  namespace: lab
spec:
  gatewayClassName: REPLACE_ME
  listeners:
  - name: http
    protocol: HTTP
    port: 80
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web
  namespace: lab
spec:
  parentRefs:
  - name: lab-gateway
  hostnames: [web.example.test]
  rules:
  - backendRefs:
    - name: web
      port: 80`,
`# Single-node lab. Create the directory on the node before applying this manifest.
apiVersion: v1
kind: PersistentVolume
metadata:
  name: lab-pv
spec:
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ""
  hostPath:
    path: /mnt/cka-lab
    type: Directory
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-static
  namespace: lab
spec:
  volumeName: lab-pv
  storageClassName: ""
  accessModes: [ReadWriteOnce]
  resources:
    requests: {storage: 1Gi}`);

const yamlNotes = [
  "Create a RoleBinding to grant the permissions in this Role to a user or ServiceAccount.",
  "The manifest form of the web Deployment that the Deployments & rollouts lesson creates. Use either this manifest or the lesson command, not both, before trying the Service and HTTP routing examples.",
  "The manifest form of the Service in the Services & EndpointSlices lesson (use one or the other). Check that app=web matches the Pods and that targetPort matches the container's listening port.",
  "This example needs a default StorageClass. Use a different claim name when repeating the exercise.",
  "Run nslookup or wget from this Pod to test the network.",
  "Use a CNI plugin that enforces NetworkPolicy. Test from two clients with different labels.",
  "The Metrics API must be available, and the web Deployment's containers need CPU requests.",
  "Use this PDB with three replicas of web when practicing a node drain.",
  "Replace REPLACE_ME with an IngressClass from your cluster.",
  "Replace REPLACE_ME with a supported GatewayClass. Apply the web Service first.",
  "Use this example in a single-node lab. Verify that the claim reaches Bound."
];

const examGuide = `
<section class="panel">
<h2>Build the practice lab</h2>
<p>The lessons and the full mock exam need a kubeadm cluster you can reach over <code>ssh</code> with <code>sudo</code>. Three Ubuntu 22.04 or 24.04 VMs are enough. Total: 6 vCPU, 8 GB RAM, 60 GB disk.</p>
<ul>
<li><strong>Control plane</strong> (<code>cp1</code>): 2 vCPU, 4 GB RAM, 20 GB disk</li>
<li><strong>Workers</strong> (<code>w1</code>, <code>w2</code>): 2 vCPU, 2 GB RAM, 20 GB disk each. Two schedulable workers are needed for the drain and taint tasks</li>
</ul>
<p>Create the VMs with Multipass or provision them yourself (Hyper-V, VirtualBox, KVM, Proxmox, Azure). Build the cluster with the Ansible playbook or the shell scripts, then run the add-on script: Calico, Metrics Server, a default StorageClass, Gateway API, and a controller for IngressClass <code>lab</code> and GatewayClass <code>lab</code>.</p>
<p>To practise the install steps themselves (node preparation, <code>kubeadm init</code>, installing a CNI), snapshot the VMs at those stages: <a href="https://github.com/rismansr/kubelab/blob/main/docs/lab-setup.md#7-practice-the-install-steps-optional" target="_blank" rel="noopener">Practice the install steps</a>.</p>
<p><a href="https://github.com/rismansr/kubelab/blob/main/docs/lab-setup.md" target="_blank" rel="noopener">Lab setup guide: sizing, VM options, scripts, add-ons, troubleshooting</a></p>
</section>
<section class="panel">
<h2>Prepare your lab cluster</h2>
<p>Create the <code>lab</code> namespace and apply only the <code>dns-test</code> Pod from the YAML examples. The first Workloads lesson creates the <code>web</code> Deployment and the first Networking lesson creates its Service, so do not apply those two manifests as well (it fails with <code>AlreadyExists</code>). Later lessons assume both exist. Lessons whose commands need a file, a Pod or a fault that nothing else creates show a <strong>Lab setup</strong> block under the Hands-on task, with a clean-up. The lab nodes are <code>cp1</code>, <code>w1</code> and <code>w2</code>. Use a fresh lab cluster or namespace for exercises that reuse the same resource names. Use separate kubeadm VMs for installation, upgrade, high availability, and recovery practice.</p>
<pre>kubectl config get-contexts
kubectl config current-context
kubectl get nodes
kubectl create namespace lab
kubectl get ns lab</pre>
<p>Review the verification steps for each task. Use <code>kubectl explain</code> to look up a field, <code>--dry-run=client -o yaml</code> to generate a manifest, and <code>--dry-run=server</code> to check API validation and admission.</p>
<pre>kubectl create deployment demo --image=nginx:stable -n lab --dry-run=client -o yaml > demo.yaml
kubectl apply --dry-run=server -f demo.yaml
kubectl apply -f demo.yaml
kubectl rollout status deploy/demo -n lab</pre>
<h3>Exam strategy</h3>
<p>Select the context and namespace specified in the task. Complete tasks you can verify quickly, mark any that stall, and return to them with the remaining time. Use <code>apply</code> for manifests, <code>edit</code> for interactive changes, and <code>patch</code> for targeted field updates. Verify the result from a client's perspective as well as checking resource status. For a Service, send an HTTP request through it.</p>
<p><a href="https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/" target="_blank" rel="noopener">CKA domains and exam details</a> · <a href="https://kubernetes.io/docs/" target="_blank" rel="noopener">Kubernetes documentation</a> · <a href="https://gateway-api.sigs.k8s.io/" target="_blank" rel="noopener">Gateway API documentation</a></p>
</section>
<section class="panel" id="exam-tips">
<h2>Exam tips and tricks</h2>
<p>The CKA is a performance exam: about two hours in a live terminal, several clusters, and a score of 66% to pass. Speed comes from habits you rehearse, so use these in every practice task and in the mock exam. Check the current Linux Foundation Candidate Handbook for the exact rules, allowed websites and tools of your exam version.</p>
<h3>1. First two minutes: set up the shell</h3>
<p>The exam terminal normally has <code>kubectl</code> completion and the <code>k</code> alias ready. Check with <code>k get ns</code> and add what is missing. Put the shortcuts in <code>~/.bashrc</code> so they survive a new shell, and repeat on a node only if you need them there.</p>
<pre>alias k=kubectl
source &lt;(kubectl completion bash)
complete -o default -F __start_kubectl k
export do="--dry-run=client -o yaml"
export now="--force --grace-period=0"
# usage: k run web --image=nginx $do > web.yaml     k delete pod web $now</pre>
<p>Make vim indent YAML correctly: <code>~/.vimrc</code> with <code>set expandtab tabstop=2 shiftwidth=2</code>. Before pasting from the docs, type <code>:set paste</code> so auto-indent does not shift every line.</p>
<h3>2. The routine for every task</h3>
<ol>
<li><strong>Copy the context command from the task and run it first.</strong> Each task names its cluster. Acting in the wrong cluster scores zero even if the work is perfect. Confirm with <code>k config current-context</code>.</li>
<li>Read the whole task once, noting the namespace, the exact names, file paths to write, and every "must" condition. Copy names rather than retyping them.</li>
<li>Look before you change: <code>k get all -n NS</code>, <code>k get deploy,svc,pod -n NS --show-labels</code>. Many tasks start from an existing object.</li>
<li>Do the work, always with <code>-n NS</code> (a stray default-namespace object earns nothing).</li>
<li>Verify the requirement the task states, then move on. Do not polish.</li>
</ol>
<p>Scoring gives credit per requirement, so a half-finished task still earns something. Finish the parts that are certain and move on.</p>
<h3>3. Time management</h3>
<ul>
<li>Roughly 6 minutes per task on average. The weight of each task is shown in its text: do the heavy, quick ones first and the long, low-weight ones last.</li>
<li>If a task has you stuck for about 8 minutes, flag it (keep a list in the exam notepad if the interface offers one), and come back with the time you saved.</li>
<li>First pass in about 80 minutes. Spend the remaining time on the flagged tasks, then re-verify the cheap ones.</li>
<li>Do not read documentation for something you can do from memory. Do read it for anything with long YAML (NetworkPolicy, PV, Ingress, Gateway, RBAC edge cases).</li>
</ul>
<h3>4. Generate, never type, manifests</h3>
<pre>k run web --image=nginx:stable --port=80 -l app=web $do > pod.yaml
k run tmp --image=busybox:1.36 --command $do -- sleep 3600 > pod.yaml
k create deploy web --image=nginx:stable --replicas=3 $do > deploy.yaml
k expose deploy web --port=80 --target-port=8080 --type=NodePort
k create job once --image=busybox:1.36 -- date
k create cronjob tick --image=busybox:1.36 --schedule="*/5 * * * *" -- date
k create cm app --from-literal=MODE=prod --from-file=app.conf
k create secret generic db --from-literal=password=S3cret
k create sa builder -n lab
k create role r --verb=get,list --resource=pods -n lab
k create rolebinding rb --role=r --serviceaccount=lab:builder -n lab
k create clusterrole cr --verb=get,list --resource=nodes
k create clusterrolebinding crb --clusterrole=cr --user=jane
k create quota q --hard=cpu=2,memory=2Gi,pods=10 -n lab
k create pdb web --selector=app=web --min-available=2 -n lab
k create ingress web --class=lab --rule="web.example.com/=web:80" -n lab $do</pre>
<ul>
<li><code>k create ... -h</code> ends with worked examples. It is faster and more accurate than recalling flags.</li>
<li>Arguments after <code>--</code> are the command. Without <code>--command</code>, <code>k run</code> treats them as args to the image's entrypoint.</li>
<li><code>k explain pod.spec.containers.securityContext</code> (add <code>--recursive</code> to see the tree) answers field-name questions offline and instantly. Use it before searching the docs.</li>
<li>For quick edits to live objects use <code>k set image</code>, <code>k set resources</code>, <code>k set env</code>, <code>k scale</code>, <code>k label</code>, <code>k annotate</code>, <code>k patch</code>.</li>
<li>Many Pod fields are immutable. If <code>k edit</code> is rejected, it saves a copy to <code>/tmp</code>: use <code>k replace --force -f /tmp/THATFILE</code>, or export the YAML, delete, edit and apply.</li>
</ul>
<h3>5. The documentation is your cheat sheet</h3>
<ul>
<li>Only the sites allowed in the handbook (kubernetes.io/docs and blog, and the other listed projects such as Helm and Gateway API) can be opened. Practise with just those.</li>
<li>Search the exact object (for example "networkpolicy") and copy the YAML from the Concepts or Tasks page, then trim it. The <em>kubectl Quick Reference</em> page has most of the commands in this list.</li>
<li>Terminal copy and paste usually use <code>Ctrl+Shift+C</code> and <code>Ctrl+Shift+V</code> (see the handbook for your platform). Practise them, because plain <code>Ctrl+C</code> in a terminal interrupts the running command.</li>
</ul>
<h3>6. Find and filter fast</h3>
<pre>k get pods -A -o wide --show-labels
k get pods -l app=web --field-selector spec.nodeName=w1 -A
k get pods -A --sort-by=.metadata.creationTimestamp
k get events -A --sort-by=.lastTimestamp
k top pods -A --sort-by=cpu
k get nodes -o jsonpath='{.items[*].status.nodeInfo.kubeletVersion}'
k get pods -o custom-columns=NAME:.metadata.name,NODE:.spec.nodeName,IP:.status.podIP
k get pod web -o jsonpath='{.spec.containers[*].image}'
k api-resources --namespaced=false
k get pods -o name > /opt/pods.txt</pre>
<ul>
<li>When a task says "write the names to /path/file", use redirection (<code>&gt;</code>), then <code>cat</code> the file. Check which host the path is on: a file written on a node is not on the machine you started from.</li>
<li>Combine <code>jq</code> with <code>-o json</code> when JSONPath gets awkward, if <code>jq</code> is installed.</li>
</ul>
<h3>7. Node and control-plane tasks</h3>
<ul>
<li><code>ssh NODE</code>, then <code>sudo -i</code>. When finished, <code>exit</code> twice and check the prompt hostname. Running <code>kubectl</code> on a worker node usually fails, and a failed <code>exit</code> leaves you typing in the wrong place.</li>
<li><strong>Static Pods</strong> (<code>kube-apiserver</code>, <code>etcd</code>, scheduler, controller-manager) live in <code>/etc/kubernetes/manifests</code>. Edit there and the kubelet recreates them. Copy a backup to a directory <em>outside</em> the manifests folder, because every file inside it is treated as a manifest.</li>
<li>If the API server is down, <code>kubectl</code> will not help. Use <code>crictl ps -a</code> and <code>crictl logs ID</code>, and read <code>journalctl -u kubelet --no-pager | tail -50</code>.</li>
<li><strong>NotReady node:</strong> <code>systemctl status kubelet</code>, <code>journalctl -u kubelet</code>, then check <code>/var/lib/kubelet/config.yaml</code>, <code>/etc/kubernetes/kubelet.conf</code>, the container runtime (<code>systemctl status containerd</code>) and <code>systemctl enable --now kubelet</code>.</li>
<li><strong>etcd backup:</strong> read the endpoint and certificate paths from <code>/etc/kubernetes/manifests/etcd.yaml</code> instead of remembering them. Run <code>etcdctl snapshot save FILE --endpoints=https://127.0.0.1:2379 --cacert=... --cert=... --key=...</code> and check it with <code>etcdutl snapshot status FILE</code>. To restore, run <code>etcdutl snapshot restore FILE --data-dir=NEWDIR</code>, then change the etcd hostPath volume in the manifest to the new directory.</li>
<li><strong>Upgrade:</strong> <code>kubeadm upgrade plan</code>. On the first control plane: unhold and install the new <code>kubeadm</code>, run <code>kubeadm upgrade apply vX.Y.Z</code>, drain the node, install <code>kubelet</code> and <code>kubectl</code>, then <code>systemctl daemon-reload &amp;&amp; systemctl restart kubelet</code> and uncordon. Other nodes use <code>kubeadm upgrade node</code>. Upgrade one minor version at a time.</li>
<li>Draining: <code>k drain NODE --ignore-daemonsets --delete-emptydir-data</code>. Cordon only stops new scheduling. Remember <code>k uncordon</code> at the end.</li>
<li>Join a node: <code>kubeadm token create --print-join-command</code> on the control plane. Certificates: <code>kubeadm certs check-expiration</code> and <code>kubeadm certs renew all</code>.</li>
<li>Taints: <code>k taint nodes NODE key=value:NoSchedule</code>. A trailing <code>-</code> removes it: <code>key=value:NoSchedule-</code>.</li>
</ul>
<h3>8. Troubleshooting order</h3>
<ol>
<li><code>k get pod -o wide</code> for the status and node.</li>
<li><code>k describe pod NAME</code>: read the <em>Events</em> at the bottom first (scheduling, image pull, probes, volumes).</li>
<li><code>k logs NAME -c CONTAINER --previous</code> for crashes.</li>
<li>Services with no endpoints: <code>k get endpointslices -n NS</code> and compare the Service selector with the Pod labels.</li>
<li>DNS: run <code>nslookup SERVICE.NS.svc.cluster.local</code> from a throwaway Pod; check CoreDNS Pods and its ConfigMap in <code>kube-system</code>.</li>
<li>Pending PVC: check the StorageClass, access mode, size and <code>volumeBindingMode</code>.</li>
</ol>
<h3>9. Verify like a client</h3>
<pre>k run tmp --rm -it --restart=Never --image=busybox:1.36 -- wget -qO- -T 3 web.lab
k auth can-i list pods -n lab --as system:serviceaccount:lab:builder
k rollout status deploy/web -n lab
k get pod web -n lab -o yaml | grep -A3 resources</pre>
<ul>
<li>Check a Service, Ingress or NetworkPolicy by sending a request, not by reading the YAML.</li>
<li><code>--rm</code> removes the throwaway Pod when you exit, so it does not pollute the namespace.</li>
</ul>
<h3>10. Mistakes that cost points</h3>
<ul>
<li>Wrong context or namespace. Always copy the context command and use <code>-n</code>.</li>
<li>NetworkPolicy: in <code>ingress.from</code> or <code>egress.to</code>, two list items mean OR, while <code>namespaceSelector</code> and <code>podSelector</code> in the same item mean AND. An empty <code>podSelector: {}</code> selects every Pod in the namespace. Egress policies usually need a DNS rule (UDP and TCP 53).</li>
<li>RBAC: a Role and RoleBinding are namespaced. A ServiceAccount subject needs its <code>namespace</code>. Test with <code>auth can-i --as</code>.</li>
<li>Labels and selectors that do not match, so a Service has no endpoints. Deployment selector labels are immutable.</li>
<li>PV and PVC: <code>storageClassName: ""</code> opts out of dynamic provisioning. The access modes and the requested size must be satisfied by the PV.</li>
<li>Deleting or changing something the task did not ask for. Do not "tidy up" resources that already exist.</li>
<li>Not saving the file the task asks for, or saving it on the wrong host.</li>
<li>Leaving a control-plane edit half done. After changing a static Pod manifest wait a minute, then confirm with <code>k get pods -n kube-system</code>.</li>
<li>Helm and Kustomize tasks: <code>helm list -A</code>, <code>helm repo add</code>, <code>helm search repo</code>, <code>helm install NAME CHART --set k=v -n NS --create-namespace</code>, <code>helm upgrade</code>, <code>helm rollback</code>. For Kustomize use <code>k kustomize DIR</code> to preview and <code>k apply -k DIR</code> to apply.</li>
</ul>
<h3>11. Practise this way</h3>
<ul>
<li>Run the <strong>Full exam</strong> with the timer on, with only the shortcuts above and the allowed documentation sites. Review every failed check, then redo that task from scratch without notes.</li>
<li>Do the 30-minute drills often rather than one long session. Speed with <code>kubectl</code> and <code>vim</code> is the largest gain.</li>
<li>Rebuild the cluster tasks (upgrade, etcd, kubelet repair) at least twice on throwaway VMs. They are the ones where typing from memory does not work and the steps must be second nature.</li>
</ul>
</section>`;

const originalTips = [
  [
    "Test both allowed and denied actions with kubectl auth can-i. The --as option requires impersonation permission.",
    "If the manifest directory differs, check staticPodPath in the kubelet configuration.",
    "Inspect rendered manifests with helm template or kubectl kustomize before applying them."
  ],
  [
    "Use --dry-run=client -o yaml to generate a starting manifest and rollout status to verify the result.",
    "Read FailedScheduling events before changing affinity, taints, or resource requests.",
    "Use envFrom for every key and configMapKeyRef for an individual key."
  ],
  [
    "Compare the selector and Pod labels before investigating the CNI plugin.",
    "Compare a lookup of the full DNS name with a connection to the ClusterIP to isolate DNS failures.",
    "Test with one allowed client and one blocked client in the same namespace."
  ],
  [
    "Check the StorageClass binding mode before interpreting a Pending claim.",
    "Write a test file and recreate the consuming Pod to confirm the data persists."
  ],
  [
    "Check ownerReferences before changing the Pod template. Use kubectl describe node to inspect allocatable resources.",
    "Select the container with -c when a Pod has several. Check the termination reason under Last State.",
    "Check the Ready condition, kubelet logs, and runtime connectivity before restarting the service."
  ]
];
originalTips.forEach((group,index)=>group.forEach((tip,topic)=>domains[index][4][topic][7]=tip));
