// Topics appended after the original lessons so saved progress ids (group-index) keep pointing at the same lessons.
// Field order matches the other lessons: title, what & why, mnemonic, commands, practice, verification, mistakes, tip.
const moreTopics = [
  [ // Cluster Architecture, Installation & Configuration
    [
      "ClusterRoles & cluster-wide RBAC",
      "A ClusterRole defines permissions for cluster-scoped resources such as nodes, or reusable rules for any namespace. A ClusterRoleBinding grants it everywhere. A RoleBinding that points at a ClusterRole grants it in one namespace only.",
      "Cluster scope needs ClusterRole + ClusterRoleBinding.",
      "kubectl create serviceaccount auditor -n lab\nkubectl create clusterrole node-reader --verb=get,list,watch --resource=nodes\nkubectl create clusterrolebinding node-reader --clusterrole=node-reader --serviceaccount=lab:auditor\nkubectl create rolebinding auditor-view --clusterrole=view --serviceaccount=lab:auditor -n lab",
      "Let the auditor ServiceAccount list nodes cluster-wide and read most objects in lab only.",
      "kubectl auth can-i list nodes --as=system:serviceaccount:lab:auditor\nkubectl auth can-i delete nodes --as=system:serviceaccount:lab:auditor\nkubectl api-resources --namespaced=false",
      "Using a RoleBinding for a cluster-scoped resource such as nodes. It has no effect.",
      "Run kubectl api-resources --namespaced=false to see which kinds are cluster-scoped."
    ],
    [
      "Node prerequisites for kubeadm",
      "kubeadm checks the node before it installs anything. Swap must be off, the br_netfilter and overlay modules must load, IPv4 forwarding must be on, and the container runtime and kubelet must use the same cgroup driver (systemd).",
      "Swap off, modules on, forwarding on, one cgroup driver.",
      "swapon --show\nsudo swapoff -a\nsudo modprobe -a overlay br_netfilter\nsudo sysctl -w net.ipv4.ip_forward=1 net.bridge.bridge-nf-call-iptables=1\ngrep -n SystemdCgroup /etc/containerd/config.toml\nsudo kubeadm init phase preflight",
      "On a clean lab VM, fix every preflight error without using --ignore-preflight-errors.",
      "sudo kubeadm init phase preflight\nlsmod | grep br_netfilter\nsysctl net.ipv4.ip_forward",
      "Turning swap off for the current boot only, so it returns after a reboot (also edit /etc/fstab). Persist modules and sysctls in /etc/modules-load.d and /etc/sysctl.d.",
      "The first preflight error names the setting. Fix it, then run the phase again."
    ],
    [
      "Certificates with kubeadm",
      "kubeadm creates the control-plane certificates with a one-year lifetime. kubeadm certs reports and renews them. The API server and other static Pods must restart to load renewed files.",
      "Check → renew → restart the static Pods.",
      "sudo kubeadm certs check-expiration\nsudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -enddate\nsudo kubeadm certs renew apiserver\nsudo kubeadm certs renew all",
      "Find which certificate expires first and renew only that one.",
      "sudo kubeadm certs check-expiration\nkubectl get --raw=/readyz",
      "Renewing a certificate and not restarting the control-plane Pods, so the old certificate stays in use.",
      "The EXPIRES and RESIDUAL TIME columns identify the certificate. A CA is listed separately."
    ],
    [
      "kubeconfig & contexts",
      "A kubeconfig file lists clusters, users and contexts. A context ties one cluster, one user and an optional namespace together. In the current exam each task has its own host that you reach with ssh, and that host already points at the right cluster.",
      "Cluster + user + namespace = context.",
      "kubectl config get-contexts\nkubectl config use-context lab\nkubectl config set-context --current --namespace=lab\nkubectl config view --minify",
      "Switch to a second context and confirm which cluster and namespace your next command will use.",
      "kubectl config current-context\nkubectl config view --minify -o jsonpath='{..namespace}'",
      "Working on the wrong host or in the wrong cluster. In the exam: ssh to the host the task names, and exit when it is done.",
      "If a task does name a context, run its command first and confirm it with kubectl config current-context."
    ],
    [
      "Joining nodes: tokens, CA hash and certificate key",
      "A new node proves it trusts the control plane with the CA hash and proves it may join with a bootstrap token. A control-plane node also needs the certificate key to download the shared control-plane certificates. Tokens expire (24 hours by default); certificates uploaded with upload-certs are deleted after 2 hours.",
      "Token + CA hash joins a worker; add the certificate key for a control plane.",
      "kubeadm token create --ttl 2h --print-join-command\nkubeadm token list\nkubeadm init phase upload-certs --upload-certs\nkubeadm token create --print-join-command --certificate-key <key>\nkubectl -n kube-system get secrets | grep -E 'bootstrap-token|kubeadm-certs'\nopenssl x509 -pubkey -in /etc/kubernetes/pki/ca.crt | openssl pkey -pubin -outform der | openssl dgst -sha256",
      "Create a token that lives 2 hours, read the CA hash two ways (the join command and openssl) and compare them.",
      "kubeadm token list\nkubectl -n kube-public get cm cluster-info -o jsonpath='{.data.kubeconfig}' | grep certificate-authority-data",
      "Passing --control-plane without a certificate key, or reusing a certificate key after the 2 hour expiry.",
      "The join command only works while its token exists; list tokens before blaming the network."
    ]
  ],
  [ // Workloads & Scheduling
    [
      "Taints, tolerations & node maintenance",
      "A taint repels Pods from a node unless they tolerate it. Cordon marks a node unschedulable. Drain also evicts its Pods, except DaemonSet Pods when you pass --ignore-daemonsets.",
      "Taint repels, toleration permits, drain empties.",
      "kubectl taint nodes w1 dedicated=lab:NoSchedule\nkubectl taint nodes w1 dedicated=lab:NoSchedule-\nkubectl cordon w1\nkubectl drain w1 --ignore-daemonsets --delete-emptydir-data\nkubectl uncordon w1",
      "Taint one worker, run a Pod that tolerates the taint and is pinned to the node, then remove the taint.",
      "kubectl describe node w1 | grep -A2 Taints\nkubectl get pods -n lab -o wide",
      "Forgetting the trailing dash that removes a taint, or draining without --ignore-daemonsets.",
      "A toleration permits a node. It does not choose one. Add a nodeSelector to pin the Pod."
    ],
    [
      "ResourceQuota & LimitRange",
      "A ResourceQuota caps the total objects or resources a namespace can use. A LimitRange sets default and maximum requests and limits for each container. The two work together: a quota on CPU requires containers to declare requests, and the LimitRange can supply them.",
      "Quota caps the namespace. LimitRange sets container defaults.",
      "kubectl create quota cap --hard=pods=3,requests.cpu=500m -n lab\nkubectl describe resourcequota cap -n lab\nkubectl explain limitrange.spec.limits\nkubectl get limitrange -n lab",
      "Cap lab at three Pods and give every container a default CPU request of 50m and limit of 100m.",
      "kubectl describe resourcequota cap -n lab\nkubectl describe limitrange -n lab",
      "Creating a CPU quota and then wondering why Pods without requests are rejected.",
      "Create the LimitRange before the workloads so defaults are applied at admission."
    ],
    [
      "StatefulSets, DaemonSets, Jobs & CronJobs",
      "A StatefulSet gives each replica a stable name and its own volume. A DaemonSet runs one Pod per node. A Job runs to completion and a CronJob creates Jobs on a schedule.",
      "Stable identity, one per node, run once, run on a clock.",
      "kubectl create job once --image=busybox:1.36 -n lab -- echo done\nkubectl create cronjob tick --image=busybox:1.36 --schedule='*/5 * * * *' -n lab -- echo tick\nkubectl create deployment agent --image=nginx:stable --dry-run=client -o yaml\nkubectl get sts,ds,job,cronjob -n lab",
      "Run a CronJob every five minutes. Then write a StatefulSet with a headless Service and a volumeClaimTemplate, using kubectl explain for the fields.",
      "kubectl get cronjob tick -n lab\nkubectl explain statefulset.spec.volumeClaimTemplates",
      "Forgetting that a StatefulSet needs serviceName pointing at a headless Service (clusterIP: None).",
      "There is no kubectl create command for a DaemonSet. Generate a Deployment manifest, change the kind and delete replicas and strategy."
    ],
    [
      "Init containers & topology spread",
      "Init containers run to completion, in order, before the app containers start. A topologySpreadConstraint spreads replicas across nodes or zones so one failure does not take them all.",
      "Init first. Spread to survive.",
      "kubectl explain pod.spec.initContainers\nkubectl explain pod.spec.topologySpreadConstraints\nkubectl get pods -n lab -o wide",
      "Add an init container that writes a file into an emptyDir the app container reads. Spread three replicas across nodes.",
      "kubectl describe pod -n lab -l app=web\nkubectl logs -n lab <pod> -c <init-container>",
      "Reading the main container logs when the Pod is stuck in Init and the failure is in an init container.",
      "A Pod in Init:0/1 means an init container has not finished. Check its logs with -c."
    ],
    [
      "Pod priority & preemption",
      "A PriorityClass gives Pods a number. The scheduler places Pods with a higher number first, and may evict lower ones when no node has room.",
      "Higher number goes first, and may push others out.",
      "kubectl get priorityclass --sort-by=.value\nkubectl create priorityclass high-priority --value=100000 --description='Important lab work'\nkubectl patch deploy web -n lab -p '{\"spec\":{\"template\":{\"spec\":{\"priorityClassName\":\"high-priority\"}}}}'",
      "Create a PriorityClass named high-priority with the value 100000 and let the web Deployment use it.",
      "kubectl get pods -n lab -l app=web -o custom-columns=POD:.metadata.name,CLASS:.spec.priorityClassName,VALUE:.spec.priority",
      "Setting priorityClassName on the Deployment's own spec instead of the Pod template.",
      "Two built-in classes start with system-. Their values are above one billion, so no class of yours can pass them."
    ],
    [
      "Sidecar containers & in-place resize",
      "A sidecar is an init container with restartPolicy: Always. It starts before the application, runs beside it and stops after it. CPU and memory of a running Pod can be changed without recreating it.",
      "Init container + restartPolicy: Always = sidecar.",
      "kubectl explain pod.spec.initContainers.restartPolicy\nkubectl logs logger -c tail -n lab\nkubectl patch pod logger -n lab --subresource resize -p '{\"spec\":{\"containers\":[{\"name\":\"app\",\"resources\":{\"requests\":{\"cpu\":\"100m\"},\"limits\":{\"cpu\":\"200m\"}}}]}}'",
      "Create a Pod named logger whose app container writes to /var/log/app/app.log. Add a sidecar named tail that prints this file. Then raise the CPU request of app from 50m to 100m without a restart.",
      "kubectl get pod logger -n lab\nkubectl logs logger -c tail -n lab --tail=3",
      "Mounting the shared volume in only one of the two containers.",
      "A sidecar counts in READY, so one application with one sidecar shows 2/2."
    ]
  ],
  [ // Services & Networking
    [
      "NetworkPolicy egress, namespaces & ipBlock",
      "A policy that lists Egress restricts outbound traffic from the selected Pods. Peers can be Pods, namespaces or IP ranges. Selectors in one list item combine with AND. Separate items combine with OR.",
      "One item = AND. Two items = OR.",
      "kubectl label namespace lab team=a\nkubectl get netpol -A\nkubectl explain networkpolicy.spec.egress.to\nkubectl describe netpol client-egress -n lab",
      "Allow Pods labeled role=client to reach app=api on TCP 80 and cluster DNS, and nothing else.",
      "kubectl exec -n lab client -- wget -T 3 -qO- http://api\nkubectl exec -n lab client -- wget -T 3 -qO- http://1.1.1.1",
      "Blocking all egress and forgetting DNS on UDP and TCP 53, so every name lookup fails.",
      "Match a namespace with the automatic label kubernetes.io/metadata.name."
    ],
    [
      "CoreDNS configuration",
      "CoreDNS reads its Corefile from the coredns ConfigMap in kube-system. The forward plugin sends names outside the cluster domain to an upstream resolver. Pods get the kube-dns Service address in /etc/resolv.conf.",
      "Corefile in a ConfigMap, Service named kube-dns.",
      "kubectl -n kube-system get cm coredns -o yaml\nkubectl -n kube-system get svc kube-dns\nkubectl -n kube-system rollout restart deploy/coredns\nkubectl exec -n lab dns-test -- cat /etc/resolv.conf",
      "Read the upstream resolver from the Corefile and confirm that a Pod's resolv.conf points to the kube-dns ClusterIP.",
      "kubectl -n kube-system get pods -l k8s-app=kube-dns\nkubectl exec -n lab dns-test -- nslookup kubernetes.default",
      "Editing the Corefile and not restarting CoreDNS when the reload plugin is absent.",
      "Compare an in-cluster name with an external name to see which part of the Corefile fails."
    ],
    [
      "kube-proxy & Service routing",
      "kube-proxy programs each node so that a Service address reaches a ready backend. If Pod-to-Pod traffic works but Service addresses do not, check kube-proxy and the node's rules.",
      "Pod works, ClusterIP fails: look at kube-proxy.",
      "kubectl -n kube-system get ds kube-proxy\nkubectl -n kube-system logs ds/kube-proxy --tail=30\nkubectl -n kube-system get cm kube-proxy -o yaml\nsudo iptables-save | grep web",
      "Compare a connection to a Pod IP with a connection to the Service ClusterIP from the same client.",
      "kubectl get pods -n lab -o wide\nkubectl get svc web -n lab",
      "Blaming kube-proxy before checking the Service selector and EndpointSlices.",
      "Test Pod IP, ClusterIP and nodePort separately to find the failing hop."
    ],
    [
      "TLS and traffic splitting for Ingress & Gateway",
      "The controller ends TLS with a certificate from a Secret of type kubernetes.io/tls. An Ingress names it under spec.tls, a Gateway in an HTTPS listener. An HTTPRoute can split traffic between Services by weight.",
      "Secret → listener or tls → route → weights.",
      "kubectl create secret tls web-tls --cert=tls.crt --key=tls.key -n lab\nkubectl create ingress web-tls -n lab --class=lab --rule='tls.example.test/*=web:80,tls=web-tls'\nkubectl explain gateway.spec.listeners.tls\nkubectl explain httproute.spec.rules.backendRefs.weight",
      "Serve web on https://tls.example.test with an Ingress and your own certificate. Then create a Gateway with an HTTPS listener and an HTTPRoute that sends 90% of the traffic to web and 10% to web-v2.",
      "kubectl get ingress web-tls -n lab -o jsonpath='{.spec.tls}'\nkubectl get httproute split -n lab -o jsonpath='{.spec.rules[0].backendRefs[*].weight}'",
      "Creating the Secret in another namespace than the Ingress or Gateway.",
      "Test with curl -k --resolve HOST:PORT:NODE_IP, so the name matches the certificate without touching /etc/hosts."
    ]
  ],
  [ // Storage
    [
      "Volume expansion & Secret, ConfigMap and projected volumes",
      "A claim can grow only if its StorageClass sets allowVolumeExpansion: true. ConfigMaps and Secrets can be mounted as files, and a projected volume combines several sources in one directory.",
      "Expand if the class allows. Mount config as files.",
      "kubectl get sc -o custom-columns=NAME:.metadata.name,EXPAND:.allowVolumeExpansion\nkubectl patch pvc data -n lab -p '{\"spec\":{\"resources\":{\"requests\":{\"storage\":\"2Gi\"}}}}'\nkubectl explain pod.spec.volumes.projected.sources",
      "Find out whether the class of the data claim allows expansion and ask for 2Gi. The lab's class refuses, so read the message. Then mount a ConfigMap and a Secret under one projected volume.",
      "kubectl get pvc data -n lab\nkubectl describe pvc data -n lab",
      "Trying to shrink a claim, or expanding when the class does not allow it.",
      "A filesystem resize may wait until the Pod restarts. Read the PVC conditions."
    ]
  ],
  [ // Troubleshooting
    [
      "Scheduler, controller-manager & etcd failures",
      "Each control-plane component has a recognisable symptom. With the scheduler down, new Pods stay Pending and no FailedScheduling event appears. With the controller-manager down, Deployments create no ReplicaSets. With etcd down, the API server fails.",
      "No scheduling events: scheduler. No ReplicaSets: controller-manager. API errors: etcd.",
      "kubectl get pods -n kube-system -o wide\nsudo ls /etc/kubernetes/manifests\nsudo crictl ps -a --name kube-scheduler\nsudo crictl logs <container-id>\nkubectl get lease -n kube-system",
      "On a lab control plane with a broken scheduler manifest, find the faulty flag from the container logs and correct it.",
      "kubectl get pods -n kube-system -l component=kube-scheduler\nkubectl get pod <pending-pod> -o wide",
      "Looking for FailedScheduling events when the scheduler itself is not running.",
      "Edit manifests in /etc/kubernetes/manifests with a copy kept outside the directory."
    ],
    [
      "Installing and checking the Metrics API",
      "kubectl top reads the Metrics API, which Metrics Server provides. If the APIService is not Available, top fails and HPAs report unknown targets.",
      "APIService Available, then top works.",
      "kubectl get apiservice | grep metrics\nkubectl -n kube-system get deploy metrics-server\nkubectl top nodes\nkubectl top pod -n lab --sort-by=cpu",
      "Find the busiest Pod in lab by CPU and write its name to busiest.txt.",
      "kubectl top pod -n lab --sort-by=cpu --no-headers | head -1",
      "Reading kubectl top immediately after a start, before the first metrics sample exists.",
      "If top reports the metrics API is not available, read the metrics-server logs."
    ],
    [
      "Container logs with several containers",
      "A Pod can have several containers, and the previous instance of a container keeps its own log. Select the container and instance explicitly.",
      "Pod, container, instance.",
      "kubectl logs twin -c b -n lab\nkubectl logs twin --all-containers --prefix -n lab\nkubectl logs deploy/web --since=10m -n lab\nkubectl get events -n lab --field-selector type=Warning",
      "Save only the logs of container b of the twin Pod to twin-b.log.",
      "kubectl logs twin -c b -n lab | head",
      "Forgetting -c on a multi-container Pod and reading the default container.",
      "kubectl logs --all-containers --prefix labels every line with its container."
    ],
    [
      "NetworkPolicy and connectivity troubleshooting",
      "When Service endpoints are healthy but a client times out, a NetworkPolicy may drop the traffic. Policies add up: any policy that selects a Pod and allows the traffic admits it. Check the way out of the client as well as the way in to the server.",
      "Endpoints fine, timeout: policies.",
      "kubectl get netpol -n lab\nkubectl describe netpol -n lab\nkubectl exec -n lab client -- wget -T 3 -qO- http://api\nkubectl get pods -n lab --show-labels",
      "A deny-all policy blocks all traffic of the namespace in both directions. Let the client Pod reach api on port 80 again without deleting it.",
      "kubectl exec -n lab client -- wget -T 3 -qO- http://api",
      "Deleting the deny-all policy, which removes a security control instead of adding an allow rule.",
      "If egress is closed too, the client also needs DNS on port 53. The error is then \"bad address\", not a timeout."
    ],
    [
      "Debugging without a shell: ephemeral containers & node debug",
      "Small images have no shell. kubectl debug attaches a temporary container with tools to the running Pod, makes a copy to experiment with, or opens a Pod on a node.",
      "Pod: --target. Copy: --copy-to. Node: node/<name>.",
      "kubectl debug -it shellless -n lab --image=busybox:1.36 --target=app -- sh\nkubectl debug node/w1 -it --image=busybox:1.36 --profile=sysadmin -- chroot /host systemctl is-active kubelet\nkubectl get pods -o name | grep node-debugger",
      "The Pod shellless has no shell. List the processes of its app container without changing or restarting it.",
      "kubectl get pod shellless -n lab -o jsonpath='{.spec.ephemeralContainers[*].image}'",
      "Leaving node-debugger Pods behind, or deleting a Pod that only needed a debug container.",
      "Try kubectl exec first. Use debug when it reports that sh is not found."
    ]
  ]
];
moreTopics.forEach((group, index) => domains[index][4].push(...group));
