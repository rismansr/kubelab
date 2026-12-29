const domains = [
  [
    "Cluster Architecture, Installation & Configuration",
    25,
    "blue",
    "cube",
    [
      [
        "RBAC",
        "A Role defines permissions in a namespace. A RoleBinding grants those permissions to a user, group, or service account.",
        "Subject → binding → permissions.",
        "kubectl create role pod-reader --verb=get,list --resource=pods -n lab\nkubectl create rolebinding pod-reader-binding --role=pod-reader --user=ana -n lab",
        "Give ana permission to read Pods in the lab namespace.",
        "kubectl auth can-i list pods --as=ana -n lab",
        "Creating the RoleBinding in the wrong namespace."
      ],
      [
        "Static Pods",
        "The kubelet watches a local manifest directory and runs the control plane components defined there.",
        "Change the file, and the kubelet reconciles the Pod.",
        "sudo ls /etc/kubernetes/manifests\nsudo crictl ps -a",
        "Find the kube-apiserver manifest on a kubeadm control plane node.",
        "sudo crictl ps --name kube-apiserver",
        "Saving a backup manifest in the directory the kubelet watches."
      ],
      [
        "Helm & Kustomize",
        "Helm uses values to configure a chart. Kustomize applies an overlay to a base set of manifests.",
        "Chart + values. Base + overlay.",
        "helm list -A\nkubectl kustomize overlays/dev",
        "In a project with a dev overlay, inspect the rendered manifests and apply the overlay.",
        "kubectl get -k overlays/dev",
        "Running apply -f against an overlay directory."
      ]
    ]
  ],
  [
    "Workloads & Scheduling",
    15,
    "purple",
    "layers",
    [
      [
        "Deployments & rollouts",
        "A Deployment manages ReplicaSets to keep the requested number of Pods running the declared version.",
        "Deployment → ReplicaSet → Pod.",
        "kubectl create deployment web --image=nginx:stable --replicas=3 -n lab\nkubectl rollout status deploy/web -n lab",
        "Create a Deployment named web in lab with three replicas running nginx:stable.",
        "kubectl get deploy web -n lab",
        "Checking the desired replica count and overlooking the READY column."
      ],
      [
        "Affinity & taints",
        "A node selector limits where a Pod can run. A toleration lets it run on a node with a matching taint.",
        "Selectors choose. Tolerations permit.",
        "kubectl get nodes --show-labels\nkubectl label node w1 disk=ssd\nkubectl describe pod worker -n lab",
        "Schedule the worker Pod on a lab node labeled disk=ssd.",
        "kubectl get pod worker -n lab -o wide",
        "Assuming a toleration guarantees placement on a particular node. It only allows it."
      ],
      [
        "ConfigMaps",
        "A ConfigMap separates application settings from the container image.",
        "Data → reference → container.",
        "kubectl create configmap settings --from-literal=MODE=lab -n lab\nkubectl set env deploy/web --from=configmap/settings -n lab",
        "Use a ConfigMap to set MODE=lab on the web Deployment.",
        "kubectl exec -n lab deploy/web -- printenv MODE",
        "Expecting an environment variable to change inside an already running Pod."
      ]
    ]
  ],
  [
    "Services & Networking",
    20,
    "green",
    "network",
    [
      [
        "Services & EndpointSlices",
        "A Service provides a stable address. Its selector determines which Pods appear as backends in its EndpointSlices.",
        "Match the selector to find the endpoints.",
        "kubectl expose deploy web --port=80 --target-port=80 -n lab\nkubectl get endpointslice -n lab -l kubernetes.io/service-name=web",
        "Expose the web Deployment through a ClusterIP Service on port 80.",
        "kubectl describe svc web -n lab",
        "Assuming port and targetPort should match without checking which port the application listens on."
      ],
      [
        "Cluster DNS",
        "CoreDNS resolves Service names to addresses inside the cluster.",
        "Service → namespace → svc.",
        "kubectl get svc -n kube-system\nkubectl exec -n lab dns-test -- nslookup web.lab.svc",
        "Use nslookup from the dns-test Pod to resolve the web Service in lab.",
        "kubectl get svc web -n lab -o wide",
        "Using a short Service name to reach another namespace."
      ],
      [
        "NetworkPolicy",
        "A NetworkPolicy selects Pods and restricts their traffic when the cluster's network plugin supports enforcement.",
        "Select the destination. Allow the source.",
        "kubectl get pods -n lab --show-labels\nkubectl explain networkpolicy.spec.ingress.from\nkubectl get netpol -n lab\nkubectl describe netpol web-in -n lab",
        "In the lab namespace, allow ingress to app=web Pods on TCP port 80 only from Pods labeled role=client in the same namespace. Use a test namespace with no other policies.",
        "kubectl describe netpol web-in -n lab",
        "Skipping connection tests from either the allowed client or the blocked client."
      ]
    ]
  ],
  [
    "Storage",
    10,
    "amber",
    "db",
    [
      [
        "PersistentVolumeClaims",
        "A PVC requests storage capacity and an access mode. A provisioner can create a matching PV dynamically.",
        "Pod → PVC → PV.",
        "kubectl get sc\nkubectl get pvc,pv -n lab",
        "On a cluster with a default StorageClass, request 1Gi with ReadWriteOnce access.",
        "kubectl describe pvc data -n lab",
        "Overlooking that WaitForFirstConsumer waits for a Pod that uses the claim."
      ],
      [
        "Volume mounts",
        "The volumes field identifies the data source. A container's volumeMounts field specifies where the volume appears.",
        "Match the volume names.",
        "kubectl apply -f writer.yaml\nkubectl describe pod writer -n lab\nkubectl exec writer -n lab -- df -h /data",
        "Mount the data PVC at /data in the writer Pod and create a test file there.",
        "kubectl exec writer -n lab -- ls /data",
        "Mounting a volume at a different path from the one the application writes to."
      ]
    ]
  ],
  [
    "Troubleshooting",
    30,
    "red",
    "pulse",
    [
      [
        "Pending Pods",
        "When the scheduler cannot place a Pod on a node, it records the reason in the Pod's events.",
        "Pending → events → constraints.",
        "kubectl describe pod -n lab -l app=worker\nkubectl get events -n lab --sort-by=.metadata.creationTimestamp",
        "The worker Deployment's Pod requests more CPU than any single node can allocate. Adjust the request on the workload that owns the Pod.",
        "kubectl get pods -n lab -o wide",
        "Editing a Deployment-managed Pod instead of its owner's Pod template."
      ],
      [
        "CrashLoopBackOff",
        "When a container repeatedly exits, Kubernetes waits progressively longer between restart attempts.",
        "Describe → previous logs → fix.",
        "kubectl logs -n lab deploy/web --previous\nkubectl describe pod -n lab -l app=web",
        "The web Deployment overrides the image command with one that exits immediately. Restore the image's default command and verify the rollout.",
        "kubectl rollout status deploy/web -n lab",
        "Reading only the current container's logs."
      ],
      [
        "Node NotReady",
        "The kubelet reports node conditions to the API server. A failed service or runtime can interrupt those reports.",
        "Node → kubelet → runtime.",
        "kubectl describe node w1\nsudo systemctl status kubelet\nsudo journalctl -u kubelet -n 50 --no-pager",
        "On a lab worker where the kubelet has stopped, identify the cause and bring the service back up.",
        "kubectl get node w1",
        "Reading the client machine's journal instead of the affected node's journal."
      ]
    ]
  ]
];
const manifests=[`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: lab
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list"]`,`apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: lab
spec:
  replicas: 3
  selector:
    matchLabels: {app: web}
  template:
    metadata:
      labels: {app: web}
    spec:
      containers:
      - name: nginx
        image: nginx:stable`,`apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: lab
spec:
  selector: {app: web}
  ports:
  - port: 80
    targetPort: 80`,`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
  namespace: lab
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi`,`apiVersion: v1
kind: Pod
metadata:
  name: dns-test
  namespace: lab
spec:
  containers:
  - name: tools
    image: busybox:1.36
    command: ["sleep", "3600"]`];
// Kubernetes release the lessons, manifests and mock-exam checks were validated against (see docs/verification).
const targetVersion = '1.37.4';
const passMark = 66; // CKA passing score, in points out of 100
