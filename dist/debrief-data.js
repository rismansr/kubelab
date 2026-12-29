// Debrief for every mock exam task, shown after an exam is submitted and in the exam history, never while the timer runs.
// Keyed by task title. [what the task tests, one way to solve it, how to recognise or confirm it, the tempting wrong move].
// The commands follow the reference solutions in docs/verification/solve-and-check.sh. They assume the task's namespace is the
// current one, as the exam's setup lines arrange; <ns> is replaced with the task namespace on screen.
const taskDebrief = {
  'Observability team access': [
    'Namespaced RBAC has three parts: an identity, a Role that lists verbs on resources, and a RoleBinding that joins them.',
    'kubectl create serviceaccount viewer\nkubectl create role view-pods --verb=get,list,watch --resource=pods\nkubectl create rolebinding view-pods --role=view-pods --serviceaccount=<ns>:viewer',
    'Ask the API as that identity: kubectl auth can-i list pods --as=system:serviceaccount:<ns>:viewer. Check a verb that must be refused as well.',
    'Binding with --user=viewer. A ServiceAccount is --serviceaccount=namespace:name.'],
  'Staging overlay': [
    'An overlay points at a base and changes it without editing the base files.',
    "mkdir -p staging\ncat > staging/kustomization.yaml <<EOF\nresources: [../base]\nnamePrefix: staging-\nreplicas:\n- {name: api, count: 2}\nEOF\nkubectl apply -k staging",
    'kubectl kustomize staging shows the result before you apply it.',
    'Putting the new name in replicas. That field matches the name in the base, before the prefix is added.'],
  'Helm component release': [
    'Installing a chart creates a release, and --set overrides a value from values.yaml.',
    'helm install telemetry ./agent -n <ns> --set interval=30s',
    'helm status telemetry -n <ns>, then read the rendered ConfigMap.',
    'Leaving out -n. Helm uses the current context namespace, which may not be the task namespace.'],
  'Node runtime inventory': [
    'jsonpath and --sort-by turn API objects into an exact report file.',
    'kubectl get nodes --sort-by=.metadata.name -o jsonpath=\'{range .items[*]}{.metadata.name}{"\\t"}{.status.nodeInfo.containerRuntimeVersion}{"\\n"}{end}\' > runtime.tsv',
    'cat -T runtime.tsv shows tabs as ^I, so you can see that they are tabs and not spaces.',
    'Copying the table from kubectl get -o wide, which keeps headers and space padding.'],
  'Kubeadm bootstrap plan': [
    'kubeadm reads its settings from a versioned configuration file that you can validate without a cluster.',
    "cat > kubeadm.yaml <<EOF\napiVersion: kubeadm.k8s.io/v1beta4\nkind: ClusterConfiguration\ncontrolPlaneEndpoint: api.cka.test:6443\nnetworking:\n  podSubnet: 10.244.0.0/16\nEOF\nkubeadm config validate --config kubeadm.yaml",
    'kubeadm config print init-defaults shows the API version your binary expects.',
    'Writing podSubnet at the top level. It belongs under networking.'],
  'Custom resource discovery': [
    'You find an unknown API with discovery, then use it like any built-in resource.',
    'kubectl api-resources | grep widgets\nkubectl explain widgets\ncat <<EOF | kubectl apply -f -\napiVersion: <group>/v1\nkind: Widget\nmetadata: {name: sample}\nspec: {size: 3}\nEOF',
    'The APIGROUP and version columns of api-resources give you apiVersion.',
    'Quoting the number. size must be the integer 3, not the string "3".'],
  'Application configuration': [
    'A Pod can read one ConfigMap key into an environment variable with configMapKeyRef.',
    'kubectl create configmap app-config --from-literal=MODE=exam\nkubectl set env deploy/api --from=configmap/app-config --keys=MODE',
    'kubectl exec deploy/api -- printenv MODE, after kubectl rollout status deploy/api.',
    'Setting env MODE=exam directly. The task asks for a reference to the ConfigMap.'],
  'API autoscaling': [
    'CPU utilization in an HPA is a percentage of the request, so the request comes first.',
    'kubectl set resources deploy/api -c web --requests=cpu=100m\nkubectl autoscale deploy api --name=api --min=2 --max=6 --cpu=60%',
    'kubectl describe hpa api shows the target, the limits and the conditions.',
    'Creating the HPA without a CPU request, which leaves the target unknown.'],
  'Application readiness': [
    'A readiness probe decides when a Pod may receive traffic.',
    "kubectl scale deploy/api --replicas=2\nkubectl patch deploy api --type=json -p '[{\"op\":\"add\",\"path\":\"/spec/template/spec/containers/0/readinessProbe\",\"value\":{\"httpGet\":{\"path\":\"/\",\"port\":80},\"periodSeconds\":5}}]'",
    'kubectl get deploy api shows READY 2/2 once both probes succeed.',
    'Adding a livenessProbe instead. It restarts containers and does not gate traffic.'],
  'Workload placement': [
    'Required node affinity is a hard scheduling rule that matches node labels.',
    'kubectl get nodes --show-labels\ncat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata: {name: pinned}\nspec:\n  containers: [{name: c, image: "nginx:stable-alpine"}]\n  affinity:\n    nodeAffinity:\n      requiredDuringSchedulingIgnoredDuringExecution:\n        nodeSelectorTerms:\n        - matchExpressions: [{key: kubernetes.io/hostname, operator: In, values: [NODE]}]\nEOF',
    'kubectl get pod pinned -o wide shows the node. A wrong value leaves the Pod Pending.',
    'Using nodeName, which skips the scheduler and is not node affinity.'],
  'Expose a Service': [
    'A Service has its own port, the Pod port it targets, and for NodePort a port on every node.',
    'kubectl expose deploy api --name=public-api --type=NodePort --port=8080 --target-port=80',
    'kubectl get endpointslice -l kubernetes.io/service-name=public-api must list a ready address.',
    'Swapping port and targetPort.'],
  'Backend isolation': [
    'An ingress policy selects the destination and lists who may connect, and on which port.',
    'cat <<EOF | kubectl apply -f -\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: backend-in}\nspec:\n  podSelector: {matchLabels: {app: api}}\n  policyTypes: [Ingress]\n  ingress:\n  - from: [{podSelector: {matchLabels: {role: client}}}]\n    ports: [{protocol: TCP, port: 80}]\nEOF',
    'Test both sides: the client succeeds and the guest times out.',
    'Making ports a separate list item with its own dash, which allows that port from anyone.'],
  'HTTP routing with Ingress': [
    'An Ingress names a class, a host, a path type and a backend Service.',
    'kubectl create ingress api-ingress --class=lab --rule="<ns>.cka.test/*=api:80"',
    'kubectl describe ingress api-ingress, then curl with the Host header against the controller.',
    'Leaving out the *. Without it the path type is Exact.'],
  'Gateway API routing': [
    'A Gateway opens a listener from a GatewayClass, and an HTTPRoute attaches to it with parentRefs.',
    'cat <<EOF | kubectl apply -f -\napiVersion: gateway.networking.k8s.io/v1\nkind: Gateway\nmetadata: {name: edge}\nspec:\n  gatewayClassName: lab\n  listeners: [{name: http, protocol: HTTP, port: 80}]\n---\napiVersion: gateway.networking.k8s.io/v1\nkind: HTTPRoute\nmetadata: {name: api}\nspec:\n  parentRefs: [{name: edge}]\n  hostnames: ["<ns>.cka.test"]\n  rules: [{backendRefs: [{name: api, port: 80}]}]\nEOF',
    'Read the conditions: Programmed on the Gateway, Accepted and ResolvedRefs on the route.',
    'Forgetting parentRefs. The route then attaches to nothing and reports no parent status.'],
  'Service DNS lookup': [
    'Service names resolve as service.namespace.svc from any Pod.',
    'kubectl exec client -- nslookup api.<ns>.svc.cluster.local > dns.txt\nkubectl exec client -- wget -qO- http://api.<ns>.svc > response.txt',
    'The address in dns.txt equals the ClusterIP from kubectl get svc api.',
    'Running nslookup on your workstation, which does not use cluster DNS.'],
  'Dynamic volume provisioning': [
    'A claim on the default StorageClass gets a volume created for it, often only once a Pod uses it.',
    'cat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: PersistentVolumeClaim\nmetadata: {name: data}\nspec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 128Mi}}}\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: writer}\nspec:\n  containers: [{name: c, image: "busybox:1.36", command: ["sh","-c","echo cka-ready > /data/check; sleep 3600"], volumeMounts: [{name: d, mountPath: /data}]}]\n  volumes: [{name: d, persistentVolumeClaim: {claimName: data}}]\nEOF',
    'kubectl get pvc data shows Bound, and kubectl exec writer -- cat /data/check prints the text.',
    'Treating Pending as a failure when the class uses WaitForFirstConsumer.'],
  'Storage retention policy': [
    'A StorageClass cannot be edited into a new one: you copy it and change the fields.',
    'kubectl get sc <default-class> -o yaml > retain.yaml\n# set metadata.name: retain-<ns>, remove the default annotation, uid and resourceVersion\n# set reclaimPolicy: Retain and volumeBindingMode: WaitForFirstConsumer\nkubectl apply -f retain.yaml',
    'kubectl get sc marks only the original class as (default).',
    'Keeping the default-class annotation in the copy, so two classes are default.'],
  'Share temporary storage between containers': [
    'An emptyDir is shared by every container of one Pod that mounts it.',
    'cat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata: {name: shared}\nspec:\n  volumes: [{name: s, emptyDir: {}}]\n  containers:\n  - {name: writer, image: "busybox:1.36", command: ["sh","-c","echo ready > /shared/probe; sleep 3600"], volumeMounts: [{name: s, mountPath: /shared}]}\n  - {name: reader, image: "busybox:1.36", command: ["sleep","3600"], volumeMounts: [{name: s, mountPath: /shared}]}\nEOF',
    'kubectl exec shared -c reader -- cat /shared/probe prints ready.',
    'Letting a container exit after its command. It needs a sleep to stay Running.'],
  'Service with no backends': [
    'A healthy Deployment with an unreachable Service usually means the selector matches nothing.',
    "kubectl describe svc api\nkubectl get pods --show-labels\nkubectl patch svc api --type=merge -p '{\"spec\":{\"selector\":{\"app\":\"api\"}}}'",
    'No endpoints: kubectl get endpointslice -l kubernetes.io/service-name=api shows none.',
    'Relabelling the Pods to fit the Service. The task keeps the labels.'],
  'Stalled rollout': [
    'ImagePullBackOff means the image name or tag cannot be pulled.',
    'kubectl describe pod -l app=api\nkubectl set image deploy/api web=nginx:stable-alpine',
    'The Events name the image and say it was not found.',
    'Deleting the Pods. The template still has the bad tag, so new Pods fail the same way.'],
  'Unschedulable Pod': [
    'A Pending Pod explains itself in its events: here a nodeSelector that no node satisfies.',
    "kubectl describe pod -l app=api\nkubectl patch deploy api --type=json -p '[{\"op\":\"remove\",\"path\":\"/spec/template/spec/nodeSelector\"}]'",
    'FailedScheduling: node(s) did not match the Pod\'s node affinity/selector.',
    'Labelling a node to match. The task says to leave nodes alone.'],
  'Readiness probe failure': [
    'A Pod can be Running and still not Ready when the probe asks for something the server does not serve.',
    "kubectl describe pods -l app=api\nkubectl patch deploy api --type=json -p '[{\"op\":\"replace\",\"path\":\"/spec/template/spec/containers/0/readinessProbe/httpGet/path\",\"value\":\"/\"}]'",
    'Events show Readiness probe failed with statuscode 404.',
    'Removing the probe. The symptom goes, and so does the protection the task asks you to keep.'],
  'Repeated container restarts': [
    'The reason for a crash loop is in the logs of the previous instance.',
    "kubectl logs deploy/api --previous > previous.log\nkubectl patch deploy api --type=json -p '[{\"op\":\"remove\",\"path\":\"/spec/template/spec/containers/0/command\"}]'",
    'Last State: Terminated with a non-zero exit code, and a restart count that grows.',
    'Fixing first and collecting logs afterwards. The failing instance is gone by then.'],
  'Missing startup configuration': [
    'CreateContainerConfigError names a ConfigMap or Secret that the Pod references and cannot find.',
    'kubectl describe pod -l app=api\nkubectl create configmap runtime-config --from-literal=mode=production',
    'The Events give the exact missing name. The key is in the Pod spec under configMapKeyRef.',
    'Guessing the name or the key case. mode and MODE are different keys.'],
  'Incorrect backend port': [
    'Endpoints exist but requests fail: check which port the Service sends to and where the process listens.',
    "kubectl describe svc api\nkubectl patch svc api --type=json -p '[{\"op\":\"replace\",\"path\":\"/spec/ports/0/targetPort\",\"value\":80},{\"op\":\"replace\",\"path\":\"/spec/ports/0/port\",\"value\":8080}]'",
    'Connection refused means nothing listens on that port.',
    'Changing the container instead of the Service.'],
  'Cluster-wide node reader': [
    'Cluster-scoped resources need a ClusterRole and a ClusterRoleBinding.',
    'kubectl create serviceaccount auditor\nkubectl create clusterrole nodes-<ns> --verb=get,list,watch --resource=nodes\nkubectl create clusterrolebinding nodes-<ns> --clusterrole=nodes-<ns> --serviceaccount=<ns>:auditor',
    'kubectl auth can-i list nodes --as=system:serviceaccount:<ns>:auditor answers yes, and delete answers no.',
    'Binding with a RoleBinding. It cannot grant access to nodes.'],
  'Helm upgrade and rollback': [
    'Every upgrade and rollback adds a revision to the release history.',
    'helm install telemetry ./agent -n <ns>\nhelm upgrade telemetry ./agent -n <ns> --set interval=45s\nhelm rollback telemetry 1 -n <ns>',
    'helm history telemetry -n <ns> lists three revisions.',
    'Upgrading back to 60s instead of rolling back.'],
  'Kustomize image overlay': [
    'Transformers change images and add labels without touching the base.',
    "mkdir -p prod\ncat > prod/kustomization.yaml <<EOF\nresources: [../base]\nimages:\n- {name: nginx, newTag: 1.29-alpine}\nlabels:\n- pairs: {env: prod}\nEOF\nkubectl apply -k prod",
    'kubectl kustomize prod shows the new tag and the label.',
    'Using the Deployment name in images. name matches the image name, nginx.'],
  'etcd backup and restore': [
    'etcdctl takes a snapshot from the running etcd with its TLS files, and etcdutl restores it into a new directory.',
    'sudo mkdir -p /var/lib/cka-backup\nsudo etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /var/lib/cka-backup/<ns>.db\nsudo etcdutl snapshot restore /var/lib/cka-backup/<ns>.db --data-dir /var/lib/etcd-restore-<ns>',
    'etcdutl snapshot status prints a hash and a key count. The certificate paths are in the etcd static Pod manifest.',
    'Restoring into /var/lib/etcd, the directory the running etcd uses.'],
  'Upgrade planning': [
    'kubeadm upgrade plan shows which versions you can move to and what each component would become.',
    'sudo kubeadm upgrade plan   # run on the control plane, save the output as upgrade-plan.txt\n# write the target, for example vX.Y.Z, to target-version.txt',
    'The plan ends with the kubeadm upgrade apply command for the target.',
    'Running apply. The task only plans.'],
  'Certificate expiry': [
    'kubeadm reports the expiry of every certificate it manages.',
    "sudo kubeadm certs check-expiration | awk '/^apiserver /{print $2,$3,$4,$5,$6}'",
    'The apiserver row, not apiserver-etcd-client or apiserver-kubelet-client.',
    'Retyping the date in another format. Copy it exactly.'],
  'Secret as a volume': [
    'A Secret mounted as a volume appears as one file per key.',
    "kubectl create secret generic db-cred --from-literal=PASSWORD=s3cret\nkubectl patch deploy api --type=json -p '[{\"op\":\"add\",\"path\":\"/spec/template/spec/volumes\",\"value\":[{\"name\":\"db\",\"secret\":{\"secretName\":\"db-cred\"}}]},{\"op\":\"add\",\"path\":\"/spec/template/spec/containers/0/volumeMounts\",\"value\":[{\"name\":\"db\",\"mountPath\":\"/etc/db\",\"readOnly\":true}]}]'",
    'kubectl exec deploy/api -- ls /etc/db lists PASSWORD.',
    'Forgetting readOnly: true on the mount.'],
  'Rolling update strategy and rollback': [
    'The strategy sets how many Pods may be added or missing during a rollout, and history lets you go back.',
    "kubectl patch deploy api -p '{\"spec\":{\"strategy\":{\"type\":\"RollingUpdate\",\"rollingUpdate\":{\"maxSurge\":1,\"maxUnavailable\":0}}}}'\nkubectl set image deploy/api web=nginx:alpine\nkubectl rollout status deploy/api\nkubectl rollout undo deploy/api",
    'kubectl rollout history deploy/api shows the revisions.',
    'Setting the old image by hand instead of rollout undo.'],
  'Taint and tolerate': [
    'A taint keeps other Pods off a node. A toleration plus a selector puts yours on it.',
    'kubectl taint nodes NODE kubelab-<ns>=reserved:NoSchedule\ncat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata: {name: tolerant}\nspec:\n  nodeSelector: {kubernetes.io/hostname: NODE}\n  tolerations: [{key: kubelab-<ns>, operator: Equal, value: reserved, effect: NoSchedule}]\n  containers: [{name: c, image: "nginx:stable-alpine"}]\nEOF',
    'kubectl describe node NODE shows the taint, and get pod -o wide the node.',
    'Adding the toleration only. The Pod may then land anywhere.'],
  'Quota and default limits': [
    'A quota caps the namespace, and a LimitRange gives containers the requests the quota requires.',
    'kubectl create quota cap --hard=pods=3,requests.cpu=500m\ncat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: LimitRange\nmetadata: {name: defaults}\nspec:\n  limits: [{type: Container, defaultRequest: {cpu: 50m}, default: {cpu: 100m}}]\nEOF',
    'kubectl describe resourcequota cap and kubectl describe limitrange defaults.',
    'Swapping default (the limit) and defaultRequest (the request).'],
  'Scheduled job': [
    'A CronJob creates Jobs on a schedule and controls overlap and history.',
    "kubectl create cronjob tick --image=busybox:1.36 --schedule='*/5 * * * *' -- echo tick\nkubectl patch cronjob tick -p '{\"spec\":{\"concurrencyPolicy\":\"Forbid\",\"successfulJobsHistoryLimit\":2}}'",
    'kubectl get cronjob tick -o yaml shows the schedule and both fields.',
    'Putting the two fields under jobTemplate. They belong to the CronJob spec.'],
  'StatefulSet with storage': [
    'A StatefulSet needs a headless Service and creates one claim per replica from a template.',
    'cat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: Service\nmetadata: {name: db}\nspec: {clusterIP: None, selector: {app: db}, ports: [{port: 80}]}\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata: {name: db}\nspec:\n  serviceName: db\n  replicas: 2\n  selector: {matchLabels: {app: db}}\n  template:\n    metadata: {labels: {app: db}}\n    spec:\n      containers: [{name: c, image: "nginx:stable-alpine", volumeMounts: [{name: data, mountPath: /usr/share/nginx/html}]}]\n  volumeClaimTemplates:\n  - metadata: {name: data}\n    spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 64Mi}}}\nEOF',
    'kubectl get pvc shows data-db-0 and data-db-1.',
    'Declaring the claim under volumes. It goes in volumeClaimTemplates.'],
  'Egress policy': [
    'An egress policy must allow the application traffic and the DNS lookups that come before it.',
    'cat <<EOF | kubectl apply -f -\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: client-egress}\nspec:\n  podSelector: {matchLabels: {role: client}}\n  policyTypes: [Egress]\n  egress:\n  - to: [{podSelector: {matchLabels: {app: api}}}]\n    ports: [{protocol: TCP, port: 80}]\n  - to: [{namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: kube-system}}}]\n    ports: [{protocol: UDP, port: 53}, {protocol: TCP, port: 53}]\nEOF',
    'The client reaches http://api by name and times out to anything else.',
    'Forgetting DNS, so even the allowed destination fails by name.'],
  'LoadBalancer Service': [
    'A LoadBalancer Service is a NodePort Service that also asks the platform for an external address.',
    'kubectl expose deploy api --name=edge-lb --type=LoadBalancer --port=80 --target-port=80',
    'The EndpointSlice has a ready backend. EXTERNAL-IP may stay pending on a lab cluster.',
    'Waiting for an external address that nothing in the lab will assign.'],
  'CoreDNS configuration lookup': [
    'Cluster DNS is a Service (kube-dns) and a ConfigMap (coredns) in kube-system.',
    "kubectl -n kube-system get svc kube-dns -o jsonpath='{.spec.clusterIP}' > dns-ip.txt\nkubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | grep -E '^ *forward ' > forward.txt",
    'cat both files and compare with the objects.',
    'Looking for a Service named coredns.'],
  'Pre-provisioned volume': [
    'A static PV binds to the claim that names it, when class, size and mode agree.',
    'cat <<EOF | kubectl apply -f -\napiVersion: v1\nkind: PersistentVolume\nmetadata: {name: pv-<ns>}\nspec: {capacity: {storage: 64Mi}, accessModes: [ReadWriteOnce], persistentVolumeReclaimPolicy: Retain, storageClassName: "", hostPath: {path: /tmp/<ns>}}\n---\napiVersion: v1\nkind: PersistentVolumeClaim\nmetadata: {name: static}\nspec: {volumeName: pv-<ns>, storageClassName: "", accessModes: [ReadWriteOnce], resources: {requests: {storage: 64Mi}}}\nEOF',
    'kubectl get pv,pvc shows both as Bound to each other.',
    'Leaving storageClassName out of the claim, which asks for the default class.'],
  'Worker not Ready': [
    'A node goes NotReady when its kubelet stops reporting.',
    'kubectl get nodes\nssh WORKER sudo systemctl status kubelet\nssh WORKER sudo systemctl start kubelet',
    'describe node shows Kubelet stopped posting node status.',
    'Deleting the Node object. The service on the host is what failed.'],
  'Scheduler down': [
    'With no scheduler, Pods stay Pending and no event explains why.',
    'kubectl get pods -n kube-system\nsudo crictl ps -a --name kube-scheduler\nsudo crictl logs <id>\nsudo vi /etc/kubernetes/manifests/kube-scheduler.yaml   # correct the --kubeconfig path',
    'The log names the file that cannot be opened.',
    'Setting nodeName on the probe Pod. It runs, and the scheduler is still broken.'],
  'Busiest Pod': [
    'kubectl top reads live usage from the Metrics API.',
    "kubectl top pod --sort-by=cpu --no-headers | head -1 | awk '{print $1}' > busiest.txt",
    'cat busiest.txt holds one name from this namespace.',
    'Writing the whole line, with the CPU and memory columns.'],
  'Drain a node': [
    'Drain evicts the Pods of a node and uncordon lets it take Pods again.',
    'kubectl get pods -o wide\nkubectl drain NODE --ignore-daemonsets --delete-emptydir-data\necho NODE > drained.txt\nkubectl uncordon NODE\nkubectl rollout status deploy/drainme',
    'kubectl get nodes no longer shows SchedulingDisabled.',
    'Stopping after the drain. The node must be schedulable again.'],
  'Container logs of one container': [
    'In a Pod with several containers you name the one you want.',
    'kubectl logs twin -c b > b.log',
    'b.log has only lines from b.',
    'Using --all-containers, which mixes both.'],
  'Policy blocks the backend': [
    'NetworkPolicies add up, so you open access by adding an allow policy.',
    'cat <<EOF | kubectl apply -f -\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: allow-client}\nspec:\n  podSelector: {matchLabels: {app: api}}\n  policyTypes: [Ingress]\n  ingress: [{from: [{podSelector: {matchLabels: {role: client}}}], ports: [{protocol: TCP, port: 80}]}]\nEOF',
    'Healthy endpoints and a timeout point at a policy.',
    'Deleting the deny-all policy.'],
  'Node prerequisites audit': [
    'kubeadm depends on swap, IP forwarding and a matching cgroup driver on every node.',
    "swapon --show\nsysctl net.ipv4.ip_forward\ngrep SystemdCgroup /etc/containerd/config.toml\n# write swap=, ip_forward= and SystemdCgroup= lines to prereqs.txt",
    'Empty output from swapon --show means swap=off.',
    'Writing the values you expect instead of the values the node reports.'],
  'Control-plane endpoint inventory': [
    'kubeadm stores its ClusterConfiguration in a ConfigMap, and static Pods show up as mirror Pods.',
    "kubectl -n kube-system get cm kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | sed -n 's/^ *controlPlaneEndpoint: *//p' > endpoint.txt\nkubectl -n kube-system get pods -l component=etcd --no-headers | wc -l > etcd-count.txt",
    'cat both files. The endpoint has a host and a port.',
    'Using the API server address from your kubeconfig, which can differ.'],
  'CSI driver inventory': [
    'CSIDriver objects show which storage drivers are registered.',
    "kubectl get csidrivers -o jsonpath='{range .items[*]}{.metadata.name}{\"\\n\"}{end}' | sort > csi.txt",
    'The file exists even when the cluster has no driver.',
    'Keeping the table header in the file.'],
  'Node agent DaemonSet': [
    'A DaemonSet runs one Pod per node, and a toleration is needed for the control plane.',
    'kubectl create deploy node-agent --image=busybox:1.36 --dry-run=client -o yaml -- sleep 86400 > ds.yaml\n# kind: DaemonSet, remove replicas and strategy, name the container agent,\n# add the prep init container, the work emptyDir in both, and the toleration:\n#   tolerations: [{key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}]\nkubectl apply -f ds.yaml',
    'kubectl get pods -o wide shows one Pod on each node, the control plane included.',
    'Forgetting the toleration, so the control plane is skipped without an error.'],
  'Operator install': [
    'A chart can install a CRD and the controller that serves it, and you then create the custom resource.',
    'helm install backup-operator ./operator -n <ns>\nkubectl api-resources | grep -i backup\ncat <<EOF | kubectl apply -f -\napiVersion: <group>/v1\nkind: Backup\nmetadata: {name: nightly}\nspec: {schedule: "0 2 * * *"}\nEOF',
    'The CRD condition Established is True and the operator Deployment is available.',
    'Creating the resource before the CRD is established.'],
  'CoreDNS rewrite': [
    'The rewrite plugin changes a query name before the kubernetes plugin answers it.',
    'kubectl -n kube-system edit cm coredns\n# add above the kubernetes line:\n#   rewrite name exact legacy.<ns>.svc.cluster.local api.<ns>.svc.cluster.local\nkubectl -n kube-system rollout restart deploy/coredns',
    'kubectl exec client -- nslookup legacy.<ns>.svc.cluster.local returns the ClusterIP of api.',
    'Placing the rule after kubernetes or deleting other lines of the Corefile.'],
  'Worker join command': [
    'kubeadm prints the whole join command with a fresh token and the CA hash.',
    'sudo kubeadm token create --ttl 2h --print-join-command > join.txt',
    'kubeadm token list shows the token and when it expires.',
    'Using the default lifetime of 24 hours.'],
  'Control-plane join command': [
    'A control-plane join also needs the certificate key that unlocks the uploaded certificates.',
    'sudo kubeadm init phase upload-certs --upload-certs   # the last line is the key\nsudo kubeadm token create --print-join-command --certificate-key KEY > join-cp.txt',
    'The command contains --control-plane and --certificate-key.',
    'Adding --control-plane to a worker command without a certificate key.'],
  'Container runtime package and kernel settings': [
    'Node preparation combines a package install, an enabled service and persistent kernel settings.',
    "./prepare.sh\nssh WORKER\nsudo dpkg -i cri-dockerd.deb && sudo systemctl enable cri-docker.service\nprintf 'net.bridge.bridge-nf-call-iptables=1\\nnet.ipv6.conf.all.forwarding=1\\nnet.ipv4.ip_forward=1\\n' | sudo tee /etc/sysctl.d/99-runtime-<ns>.conf\nsudo sysctl --system",
    'systemctl is-enabled cri-docker.service and sysctl of each of the three keys.',
    'Using sysctl -w only. The values are lost at reboot.'],
  'Priority for a critical workload': [
    'Reading existing PriorityClasses, creating one with the right policy, and using it in a Pod template.',
    'kubectl get priorityclass mid-<ns> -o jsonpath=\'{.value}\'   # 5000\nkubectl create priorityclass urgent-<ns> --value=10000 --preemption-policy=Never\nkubectl patch deploy api -p \'{"spec":{"template":{"spec":{"priorityClassName":"urgent-<ns>"}}}}\'\nkubectl rollout status deploy/api',
    'The new Pods show the class and the number 10000 in .spec.priority.',
    'Leaving out the preemption policy. The default evicts Pods with a lower value.'],
  'Log sidecar': [
    'A native sidecar is an init container with restartPolicy: Always. A shared volume carries the file.',
    'kubectl edit deploy ledger\n# under spec.template.spec:\nvolumes:\n- name: logs\n  emptyDir: {}\ninitContainers:\n- name: shipper\n  image: busybox:1.36\n  restartPolicy: Always\n  command: ["sh", "-c", "tail -F /var/log/ledger/ledger.log"]\n  volumeMounts:\n  - {name: logs, mountPath: /var/log/ledger}\n# and in the container app:\n  volumeMounts:\n  - {name: logs, mountPath: /var/log/ledger}',
    'The Pod shows 2/2, and kubectl logs deploy/ledger -c shipper prints the entries.',
    'Forgetting the mount in app. The sidecar then watches an empty directory.'],
  'Autoscaler scale-down policy': [
    'The behavior section of an HPA: how long to wait and how fast to go.',
    'kubectl edit hpa api\nbehavior:\n  scaleDown:\n    stabilizationWindowSeconds: 120\n    policies:\n    - type: Pods\n      value: 1\n      periodSeconds: 60',
    'kubectl describe hpa api prints the scale-down policy.',
    'Deleting the HPA and creating it again with kubectl autoscale, which has no flag for behavior and can lose the old limits.'],
  'Weighted traffic split': [
    'Weights in the backendRefs of an HTTPRoute.',
    'apiVersion: gateway.networking.k8s.io/v1\nkind: Gateway\nmetadata: {name: front}\nspec:\n  gatewayClassName: lab\n  listeners: [{name: http, protocol: HTTP, port: 80}]\n---\napiVersion: gateway.networking.k8s.io/v1\nkind: HTTPRoute\nmetadata: {name: split}\nspec:\n  parentRefs: [{name: front}]\n  hostnames: [split-<ns>.cka.test]\n  rules:\n  - backendRefs:\n    - {name: api, port: 80, weight: 80}\n    - {name: api-v2, port: 80, weight: 20}',
    'Both conditions, Accepted and ResolvedRefs, are True under status.parents.',
    'Two rules with one backend each. The first rule then takes every request.'],
  'TLS for an Ingress': [
    'A TLS Secret and the tls section of an Ingress.',
    "kubectl create secret tls web-tls --cert=tls.crt --key=tls.key\nkubectl create ingress secure --class=lab --rule='tls-<ns>.cka.test/*=api:80,tls=web-tls'",
    'kubectl describe ingress secure shows TLS: web-tls terminates tls-<ns>.cka.test.',
    'A generic Secret. The keys must be tls.crt and tls.key, and the type kubernetes.io/tls.'],
  'Claim that will not bind': [
    'The three things that must fit between a claim and a volume: class, access mode, size.',
    'kubectl get pv vol-<ns>   # RWO, 64Mi, class manual-<ns>\nkubectl get pvc reports -o yaml > reports.yaml\n# change ReadWriteMany to ReadWriteOnce, then\nkubectl replace --force -f reports.yaml\nkubectl get pvc reports',
    'The claim shows Bound and the volume shows the claim.',
    'Editing the claim in place, which is refused, or changing the volume, which the task forbids.'],
  'Projected configuration': [
    'One volume with several sources, and renaming a key into a sub-directory.',
    'kubectl run bundle --image=busybox:1.36 --dry-run=client -o yaml --command -- sleep 86400 > bundle.yaml\n# add to the container:\n    volumeMounts:\n    - {name: all, mountPath: /etc/bundle, readOnly: true}\n# add to the Pod:\n  volumes:\n  - name: all\n    projected:\n      sources:\n      - configMap: {name: bundle-config}\n      - secret:\n          name: bundle-secret\n          items: [{key: password, path: private/password}]\nkubectl apply -f bundle.yaml',
    'kubectl exec bundle -- cat /etc/bundle/private/password prints the value.',
    'Writing secretName as in a normal Secret volume. In a projected source the field is name.'],
  'Kubelet that keeps restarting': [
    'A kubelet that starts and fails: the journal names the setting.',
    "ssh WORKER\nsudo journalctl -u kubelet -n 30 --no-pager   # unable to load client CA file … cluster-ca.crt\nsudo ls /etc/kubernetes/pki\nsudo sed -i 's#cluster-ca.crt#ca.crt#' /var/lib/kubelet/config.yaml\nsudo systemctl restart kubelet",
    'systemctl is-active kubelet stays active for a minute, and the node becomes Ready.',
    'Restarting the kubelet again and again, or enabling it, without reading the journal.'],
  'Pod without a shell': [
    'Ephemeral debug containers and process sharing with --target.',
    'kubectl debug sealed --image=busybox:1.36 --target=app -c probe -- sleep 3600\nkubectl exec sealed -c probe -- ps > procs.txt',
    'procs.txt contains /pause next to the sleep of the debug container.',
    'Leaving out --target. ps then shows only the debug container.']
};
