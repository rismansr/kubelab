// Worked guides: Workloads & Scheduling. Format: see guides/cluster.js.
Object.assign(lessonGuides, {
  '1-0': {
    how: [
      'You edit the Deployment. It creates one ReplicaSet for each version of the Pod template, and the ReplicaSet creates the Pods.',
      'Only a change inside spec.template starts a rollout. Scaling does not.',
      'RollingUpdate replaces Pods in steps. maxSurge is how many extra Pods may exist, maxUnavailable how many may be missing.',
      'The selector must match the template labels and cannot be changed later.'
    ],
    steps: [
      ['', 'One command is enough. Add --dry-run=client -o yaml when the task needs fields the command has no flag for.', sh`kubectl create deployment web --image=nginx:stable --replicas=3 -n lab`],
      ['', 'Wait for the rollout, then compare READY with what was asked.', sh`kubectl rollout status deploy/web -n lab
kubectl get deploy,rs,pods -n lab -l app=web`]
    ],
    asks: [
      ['Update the image and record why.', "kubectl set image deploy/web nginx=nginx:1.29 -n lab\nkubectl annotate deploy/web kubernetes.io/change-cause='nginx 1.29' -n lab"],
      ['Never drop below the full replica count during an update.', 'kubectl patch deploy web -n lab -p \'{"spec":{"strategy":{"rollingUpdate":{"maxSurge":1,"maxUnavailable":0}}}}\''],
      ['Restart all Pods without changing anything.', 'kubectl rollout restart deploy/web -n lab']
    ],
    faults: [
      ['READY stays below the target', 'kubectl describe the newest ReplicaSet, then a Pod. The event names the cause: image, scheduling, probe or quota.'],
      ['set image: unable to find container named "web"', 'kubectl create deployment names the container after the image (nginx), not after the Deployment.'],
      ['The rollout stops half way', 'New Pods are not becoming Ready. The old ones keep serving on purpose. Fix the template or undo.']
    ],
    docs: [['Deployments', 'concepts/workloads/controllers/deployment/']]
  },
  '1-1': {
    how: [
      'nodeSelector is the short form: every listed label must be on the node.',
      'Node affinity says the same with operators (In, NotIn, Exists, DoesNotExist). required… is a must. preferred… is a wish with a weight.',
      'Pod affinity and anti-affinity look at the labels of other Pods, inside a topologyKey such as kubernetes.io/hostname.',
      'Taints work from the node side. A toleration lets a Pod in, it does not pull it there. To dedicate a node you need both.'
    ],
    steps: [
      ['', 'Read why it is Pending.', sh`kubectl describe pod worker -n lab | tail -5`, "0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 node(s) didn't match Pod's node affinity/selector."],
      ['', 'The Pod asks for disk=ssd and no node has it. The task says the node should, so label the node.', sh`kubectl label node w1 disk=ssd
kubectl get nodes -L disk`],
      ['', 'The scheduler tries again by itself. Check the NODE column.', sh`kubectl get pod worker -n lab -o wide`]
    ],
    asks: [
      ['Write the same rule as required node affinity.', 'affinity:\n  nodeAffinity:\n    requiredDuringSchedulingIgnoredDuringExecution:\n      nodeSelectorTerms:\n      - matchExpressions:\n        - {key: disk, operator: In, values: [ssd]}'],
      ['Never put two replicas on the same node.', 'affinity:\n  podAntiAffinity:\n    requiredDuringSchedulingIgnoredDuringExecution:\n    - labelSelector: {matchLabels: {app: web}}\n      topologyKey: kubernetes.io/hostname'],
      ['Run a Pod on the control-plane node.', 'spec:\n  nodeSelector: {node-role.kubernetes.io/control-plane: ""}\n  tolerations:\n  - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}']
    ],
    faults: [
      ["didn't match Pod's node affinity/selector", 'Compare kubectl get nodes --show-labels with the Pod spec. Fix the side the task lets you change.'],
      ['Changing nodeSelector on a Pod is refused', 'It is immutable on a running Pod. Edit the Deployment, or export, delete and recreate the Pod.'],
      ['The third replica stays Pending', 'Required anti-affinity with more replicas than nodes. That may be exactly what the task wants.']
    ],
    docs: [['Assigning Pods to Nodes', 'concepts/scheduling-eviction/assign-pod-node/'], ['Taints and Tolerations', 'concepts/scheduling-eviction/taint-and-toleration/']]
  },
  '1-2': {
    how: [
      'A ConfigMap holds keys and values. A Pod uses them as environment variables or as files in a volume.',
      'env with configMapKeyRef takes one key and can rename it. envFrom takes every key as it is.',
      'Environment variables are read once, at container start. Files in a volume are updated in the running Pod after up to a minute or so, except with subPath.',
      'immutable: true blocks changes to the object. To change it, delete and recreate it.'
    ],
    steps: [
      ['', 'Create the ConfigMap.', sh`kubectl create configmap settings --from-literal=MODE=lab -n lab`],
      ['', 'Attach every key as a variable. This changes the Pod template, so a rollout starts.', sh`kubectl set env deploy/web --from=configmap/settings -n lab
kubectl rollout status deploy/web -n lab`],
      ['', 'Read the variable from inside a container.', sh`kubectl exec -n lab deploy/web -- printenv MODE`, 'lab']
    ],
    asks: [
      ['Create it from a file, with your own key name.', 'kubectl create configmap app --from-file=app.conf=./local.conf -n lab'],
      ['Mount it as files under /etc/app.', 'volumes:\n- name: conf\n  configMap: {name: settings}\ncontainers:\n- name: nginx\n  volumeMounts:\n  - {name: conf, mountPath: /etc/app}'],
      ['The application reads its mounted configuration only at start. Change one setting and make it count.', 'kubectl edit configmap NAME -n NS\nkubectl rollout restart deploy/NAME -n NS\n# if the ConfigMap is immutable: save the YAML, delete it, edit the file, create it again']
    ],
    faults: [
      ['CreateContainerConfigError', 'The ConfigMap or the key does not exist in the Pod namespace. The Pod starts by itself once you create it.'],
      ['The value did not change after an edit', 'It is an environment variable. Restart the rollout.'],
      ['Mounting hides files that were in the directory', 'A volume covers the whole directory. Use subPath to add a single file.']
    ],
    docs: [['Configure a Pod to Use a ConfigMap', 'tasks/configure-pod-container/configure-pod-configmap/']]
  },
  '1-3': {
    how: [
      'A Secret works like a ConfigMap, with base64 values. base64 is an encoding: anyone who can read the object can read the value.',
      'Types: generic (Opaque), tls (tls.crt and tls.key), docker-registry (for imagePullSecrets).',
      'stringData accepts plain text in a manifest and is stored as base64 in data.',
      'A mounted Secret lives in memory on the node, not on its disk.'
    ],
    steps: [
      ['', 'Create the Secret.', sh`kubectl create secret generic app-secret --from-literal=TOKEN=lab-demo -n lab`],
      ['', 'Attach it. Without --keys every key becomes a variable.', sh`kubectl set env deploy/web --from=secret/app-secret -n lab
kubectl rollout status deploy/web -n lab`],
      ['', 'Check that it is there without printing it.', sh`kubectl exec -n lab deploy/web -- sh -c 'test -n "$TOKEN" && echo present'`, 'present']
    ],
    asks: [
      ['Decode one key to a file.', "kubectl get secret app-secret -n lab -o jsonpath='{.data.TOKEN}' | base64 -d > token.txt"],
      ['Create a TLS Secret from two files.', 'kubectl create secret tls web-tls --cert=tls.crt --key=tls.key -n lab'],
      ['Mount it read-only at /etc/db.', 'volumes:\n- name: db\n  secret: {secretName: db-cred}\ncontainers:\n- name: web\n  volumeMounts:\n  - {name: db, mountPath: /etc/db, readOnly: true}']
    ],
    faults: [
      ['illegal base64 data', 'Plain text was written under data. Use stringData, or encode it with echo -n VALUE | base64.'],
      ['The value has a line break at the end', 'echo without -n was encoded too.'],
      ['secret "…" not found', 'Secrets do not cross namespaces. Create it where the Pod runs.']
    ],
    docs: [['Secrets', 'concepts/configuration/secret/'], ['Distribute Credentials Securely Using Secrets', 'tasks/inject-data-application/distribute-credentials-secure/']]
  },
  '1-4': {
    how: [
      'Every 15 seconds the controller compares current use with the target: wanted replicas = current replicas × current ÷ target, rounded up.',
      'Utilization is a percentage of the request. A container without a CPU request has nothing to compare with, so the target shows <unknown>.',
      'The numbers come from the Metrics API. If kubectl top fails, the HPA fails too.',
      'Scaling up is immediate. Scaling down waits for a window of 300 seconds, so short dips do not remove Pods. behavior.scaleDown.stabilizationWindowSeconds changes it.'
    ],
    steps: [
      ['', 'Is there a metric at all?', sh`kubectl top pods -n lab`],
      ['', 'Give the container a CPU request.', sh`kubectl set resources deploy/web -n lab --requests=cpu=100m`],
      ['', 'Create the HPA. --cpu takes a percentage of the request, or a quantity such as 500m. The older flag --cpu-percent is deprecated.', sh`kubectl autoscale deployment web -n lab --cpu=60% --min=2 --max=5`],
      ['', 'The TARGETS column needs up to a minute to fill.', sh`kubectl get hpa web -n lab
kubectl describe hpa web -n lab`],
      ['', 'Clean up. Left alone, the HPA takes the idle Deployment down to 2 replicas, and later lessons expect 3.', sh`kubectl delete hpa web -n lab
kubectl scale deploy/web --replicas=3 -n lab`]
    ],
    asks: [
      ['Remove at most one Pod per minute, after two quiet minutes.', 'spec:\n  behavior:\n    scaleDown:\n      stabilizationWindowSeconds: 120\n      policies:\n      - {type: Pods, value: 1, periodSeconds: 60}\n# kubectl edit hpa web -n lab'],
      ['Scale on memory, at an average of 200Mi per Pod.', 'kubectl autoscale deployment web -n lab --memory=200Mi --min=2 --max=5'],
      ['Make load to see it react.', 'kubectl run load -n lab --image=busybox:1.36 --restart=Never -- sh -c "while true; do wget -qO- http://web >/dev/null; done"\nkubectl get hpa web -n lab -w']
    ],
    faults: [
      ['cpu: <unknown>/60%', 'No CPU request on one of the containers, or no metrics. describe hpa says which.'],
      ['The HPA and your replica count fight', 'Once an HPA owns a Deployment, leave spec.replicas out of its manifest.'],
      ['It does not scale down', 'Wait for the five-minute window.']
    ],
    docs: [['Horizontal Pod Autoscaling', 'concepts/workloads/autoscaling/horizontal-pod-autoscale/'], ['HorizontalPodAutoscaler Walkthrough', 'tasks/run-application/horizontal-pod-autoscale-walkthrough/']]
  },
  '1-5': {
    how: [
      'Readiness: failing takes the Pod out of the Service. Nothing is restarted.',
      'Liveness: failing restarts the container. Use it only for a state the process cannot leave by itself.',
      'Startup: while it runs, the other two wait. It gives a slow application failureThreshold × periodSeconds to start.',
      'Requests are reserved and decide scheduling. Over the CPU limit a container is slowed down. Over the memory limit it is killed.',
      'Admission can change or refuse a Pod before it exists: LimitRange, ResourceQuota, Pod Security. The error then appears on the ReplicaSet, not on a Pod.'
    ],
    steps: [
      ['', 'Requests have a command.', sh`kubectl set resources deploy/web -n lab --requests=cpu=100m`],
      ['', 'A probe has none, so patch or edit. The container is named nginx.', sh`kubectl patch deploy web -n lab --patch '
spec:
  template:
    spec:
      containers:
      - name: nginx
        readinessProbe:
          httpGet: {path: /, port: 80}
          periodSeconds: 5'`],
      ['', 'Rollout done and Pods listed as ready backends.', sh`kubectl rollout status deploy/web -n lab
kubectl get endpointslice -n lab -l kubernetes.io/service-name=web`]
    ],
    asks: [
      ['An application needs up to five minutes to start.', 'startupProbe:\n  httpGet: {path: /healthz, port: 8080}\n  failureThreshold: 30\n  periodSeconds: 10'],
      ['A container needs 200m CPU to work and may use up to one CPU.', 'kubectl set resources deploy/NAME -c CONTAINER --requests=cpu=200m --limits=cpu=1'],
      ['A namespace enforces the restricted Pod Security level. What does a container need?', 'securityContext:\n  allowPrivilegeEscalation: false\n  runAsNonRoot: true\n  capabilities: {drop: ["ALL"]}\n  seccompProfile: {type: RuntimeDefault}']
    ],
    faults: [
      ['Pods run but the Service has no backends', 'Readiness fails. describe pod shows the HTTP code or the refused port.'],
      ['Restart count climbs right after start', 'Liveness starts too early. Add a startup probe.'],
      ['The Deployment shows 0 Pods and no Pod events', 'Read kubectl describe rs: admission refused them.']
    ],
    docs: [['Configure Liveness, Readiness and Startup Probes', 'tasks/configure-pod-container/configure-liveness-readiness-startup-probes/'], ['Resource Management for Pods and Containers', 'concepts/configuration/manage-resources-containers/']]
  },
  '1-6': {
    how: [
      'Each template change is a revision. undo copies the previous template back, and that becomes a new revision.',
      'revisionHistoryLimit (10 by default) decides how many old ReplicaSets remain to go back to.',
      'A PodDisruptionBudget counts Pods by label and answers one question: may this eviction happen now?',
      'kubectl drain asks for evictions, so a PDB can stop it. Deleting a Pod or losing a node does not ask.'
    ],
    steps: [
      ['', 'Cause the bad rollout, then see it stop with the old Pods still running.', sh`kubectl set image deploy/web nginx=nginx:no-such-tag -n lab
kubectl rollout status deploy/web -n lab --timeout=20s
kubectl get pods -n lab -l app=web`],
      ['', 'Look at the history and go back.', sh`kubectl rollout history deploy/web -n lab
kubectl rollout undo deploy/web -n lab
kubectl rollout status deploy/web -n lab`],
      ['', 'Add the budget. The selector is the Pod label.', sh`kubectl create poddisruptionbudget web --selector=app=web --min-available=2 -n lab
kubectl get pdb web -n lab`]
    ],
    asks: [
      ['Return to a specific revision.', 'kubectl rollout history deploy/web --revision=2 -n lab\nkubectl rollout undo deploy/web --to-revision=2 -n lab'],
      ['Several changes in one rollout.', 'kubectl rollout pause deploy/web -n lab\n# set image, set resources, …\nkubectl rollout resume deploy/web -n lab']
    ],
    faults: [
      ['ALLOWED DISRUPTIONS is 0', 'All allowed Pods are already down, or minAvailable equals the replica count. A drain will wait forever.'],
      ['undo says no rollout history found', 'There is only one revision.']
    ],
    docs: [['Deployments: rolling back', 'concepts/workloads/controllers/deployment/#rolling-back-a-deployment'], ['Specifying a Disruption Budget', 'tasks/run-application/configure-pdb/']]
  },
  '1-7': {
    how: [
      'NoSchedule keeps new Pods away. PreferNoSchedule tries to. NoExecute also evicts Pods that are already there and do not tolerate it.',
      'cordon marks the node unschedulable and touches nothing else. drain is cordon plus eviction. uncordon undoes the mark, it does not bring Pods back.',
      'The control plane carries node-role.kubernetes.io/control-plane:NoSchedule. That is why normal Pods do not land there.',
      'Kubernetes adds taints such as node.kubernetes.io/not-ready itself. Pods tolerate them for 300 seconds by default, then they are evicted.'
    ],
    steps: [
      ['', 'Taint the node.', sh`kubectl taint nodes w1 dedicated=lab:NoSchedule
kubectl describe node w1 | grep Taints`],
      ['', 'A Pod with the toleration, and a nodeSelector to choose the node.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: tolerant
spec:
  nodeSelector:
    kubernetes.io/hostname: w1
  tolerations:
  - key: dedicated
    operator: Equal
    value: lab
    effect: NoSchedule
  containers:
  - name: app
    image: nginx:stable
EOF
kubectl get pod tolerant -n lab -o wide`],
      ['', 'Remove the taint with a dash at the end, and tidy up.', sh`kubectl taint nodes w1 dedicated=lab:NoSchedule-
kubectl delete pod tolerant -n lab`]
    ],
    asks: [
      ['Empty w1 for maintenance, then return it.', 'kubectl drain w1 --ignore-daemonsets --delete-emptydir-data\n# work on it\nkubectl uncordon w1'],
      ['List the taints of all nodes.', 'kubectl get nodes -o custom-columns=NODE:.metadata.name,TAINTS:.spec.taints'],
      ['Tolerate every taint.', 'tolerations:\n- operator: Exists']
    ],
    faults: [
      ['drain: cannot delete Pods that declare no controller', 'Bare Pods. --force deletes them for good, so use it only if the task accepts that.'],
      ['The node shows Ready,SchedulingDisabled after your work', 'You forgot uncordon.'],
      ['The Pod tolerates the taint but runs elsewhere', 'Add the nodeSelector or affinity.']
    ],
    docs: [['Taints and Tolerations', 'concepts/scheduling-eviction/taint-and-toleration/'], ['Safely Drain a Node', 'tasks/administer-cluster/safely-drain-node/']]
  },
  '1-8': {
    how: [
      'A ResourceQuota adds up requests, limits and object counts in a namespace and refuses what would exceed them.',
      'If the quota covers requests.cpu, every new container must state a CPU request. Otherwise the Pod is refused.',
      'A LimitRange works on each container: defaultRequest and default fill in what is missing, min and max refuse what is out of range.',
      'Both act only when a Pod is created. Running Pods are not changed.'
    ],
    steps: [
      ['', 'The defaults first, so Pods created later pass the quota.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
spec:
  limits:
  - type: Container
    defaultRequest: {cpu: 50m}
    default: {cpu: 100m}
EOF`],
      ['', 'The quota. The web Pods already count, so compare Used with Hard.', sh`kubectl create quota cap --hard=pods=3,requests.cpu=500m -n lab
kubectl describe resourcequota cap -n lab
kubectl describe limitrange defaults -n lab`],
      ['', 'With three Pods already in the namespace, one more is refused.', sh`kubectl run extra --image=nginx:stable -n lab`, 'Error from server (Forbidden): pods "extra" is forbidden: exceeded quota: cap'],
      ['', 'Remove both, or the next lessons cannot create Pods.', sh`kubectl delete quota cap -n lab
kubectl delete limitrange defaults -n lab
kubectl delete pod extra -n lab --ignore-not-found`]
    ],
    asks: [
      ['Limit the number of claims and the storage they ask for.', 'kubectl create quota storage --hard=persistentvolumeclaims=5,requests.storage=20Gi -n lab'],
      ['Set the smallest and largest memory a container may ask for.', 'limits:\n- type: Container\n  min: {memory: 64Mi}\n  max: {memory: 1Gi}']
    ],
    faults: [
      ['failed quota: cap: must specify requests.cpu', 'Add requests, or a LimitRange with defaultRequest.'],
      ['A Deployment is short of Pods and shows no error', 'The refusal is on the ReplicaSet: kubectl describe rs -n lab.']
    ],
    docs: [['Resource Quotas', 'concepts/policy/resource-quotas/'], ['Limit Ranges', 'concepts/policy/limit-range/']]
  },
  '1-9': {
    how: [
      'StatefulSet: Pods db-0 and db-1 start in order, keep their names, and each keeps its own claim from volumeClaimTemplates.',
      'Its serviceName names a headless Service (clusterIP: None), which gives each Pod a DNS name such as db-0.db.lab.svc.',
      'DaemonSet: one Pod on each node that its selector and tolerations allow. New nodes get one by themselves.',
      'Job: runs until completions are reached. restartPolicy must be Never or OnFailure. backoffLimit is the number of retries.',
      'CronJob: creates Jobs from jobTemplate. concurrencyPolicy: Forbid skips a run while the last one still works.'
    ],
    steps: [
      ['', 'The CronJob has a command. Start one run now instead of waiting.', sh`kubectl create cronjob tick --image=busybox:1.36 --schedule='*/5 * * * *' -n lab -- echo tick
kubectl create job tick-now --from=cronjob/tick -n lab`],
      ['', 'A StatefulSet has none. This is the smallest useful one.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: db
spec:
  clusterIP: None
  selector: {app: db}
  ports:
  - port: 80
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
spec:
  serviceName: db
  replicas: 2
  selector:
    matchLabels: {app: db}
  template:
    metadata:
      labels: {app: db}
    spec:
      containers:
      - name: web
        image: nginx:stable
        volumeMounts:
        - {name: data, mountPath: /usr/share/nginx/html}
  volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      accessModes: [ReadWriteOnce]
      resources:
        requests: {storage: 64Mi}
EOF`],
      ['', 'Names, order, and one claim for each replica.', sh`kubectl get sts,pods,pvc -n lab -l app=db
kubectl get cronjob,job -n lab`],
      ['', 'Clean up. Deleting a StatefulSet leaves its claims behind.', sh`kubectl delete cronjob tick -n lab
kubectl delete sts,svc db -n lab
kubectl delete pvc data-db-0 data-db-1 -n lab --ignore-not-found`]
    ],
    asks: [
      ['Make a DaemonSet quickly.', 'kubectl create deployment agent --image=busybox:1.36 --dry-run=client -o yaml -- sleep 86400 > ds.yaml\n# change kind to DaemonSet; delete replicas, strategy and status'],
      ['A Job that must finish 5 times, 2 at once, and stop after 100 seconds.', 'spec:\n  completions: 5\n  parallelism: 2\n  activeDeadlineSeconds: 100'],
      ['Keep only the last 2 successful Jobs of a CronJob.', "kubectl patch cronjob tick -n lab -p '{\"spec\":{\"successfulJobsHistoryLimit\":2}}'"]
    ],
    faults: [
      ['db-1 never starts', 'It waits until db-0 is Ready. Look at db-0.'],
      ['DaemonSet DESIRED is one short', 'The control-plane taint. Add a toleration if the task wants every node.'],
      ['Job: restartPolicy Unsupported value: "Always"', 'Use OnFailure or Never.']
    ],
    docs: [['StatefulSets', 'concepts/workloads/controllers/statefulset/'], ['DaemonSet', 'concepts/workloads/controllers/daemonset/'], ['CronJob', 'concepts/workloads/controllers/cron-jobs/']]
  },
  '1-10': {
    how: [
      'Init containers run one after another. Each must exit 0 before the next starts, and all before the app containers.',
      'If one fails, the kubelet retries it according to restartPolicy. The Pod shows Init:Error or Init:CrashLoopBackOff.',
      'They share the volumes of the Pod, so an emptyDir is the usual way to hand over a file.',
      'topologySpreadConstraints compare the number of matching Pods between domains. maxSkew is the largest allowed difference.',
      'whenUnsatisfiable: DoNotSchedule leaves a Pod Pending. ScheduleAnyway only prefers.'
    ],
    steps: [
      ['', 'One Deployment with both features. The init container writes the page that nginx serves.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: spread
spec:
  replicas: 3
  selector:
    matchLabels: {app: spread}
  template:
    metadata:
      labels: {app: spread}
    spec:
      topologySpreadConstraints:
      - maxSkew: 1
        topologyKey: kubernetes.io/hostname
        whenUnsatisfiable: ScheduleAnyway
        labelSelector:
          matchLabels: {app: spread}
      initContainers:
      - name: prepare
        image: busybox:1.36
        command: ["sh", "-c", "hostname > /work/index.html"]
        volumeMounts:
        - {name: work, mountPath: /work}
      containers:
      - name: web
        image: nginx:stable
        volumeMounts:
        - {name: work, mountPath: /usr/share/nginx/html}
      volumes:
      - name: work
        emptyDir: {}
EOF
kubectl rollout status deploy/spread -n lab`],
      ['', 'Pods on both workers, and the file is there.', sh`kubectl get pods -n lab -l app=spread -o wide
kubectl exec -n lab deploy/spread -c web -- cat /usr/share/nginx/html/index.html`],
      ['', 'Clean up.', sh`kubectl delete deploy spread -n lab`]
    ],
    asks: [
      ['Wait for a Service before the app starts.', "initContainers:\n- name: wait\n  image: busybox:1.36\n  command: ['sh', '-c', 'until nslookup db; do sleep 2; done']"],
      ['Read the log of the init container.', 'kubectl logs POD -c prepare -n lab']
    ],
    faults: [
      ['Init:0/1 for a long time', 'The init container still runs or waits. Read its log.'],
      ['The app container has no log and cannot be entered', 'It has not started. Everything before it is still init.'],
      ['Only two of three Pods run', 'DoNotSchedule with a full or tainted node. describe pod says so.']
    ],
    docs: [['Init Containers', 'concepts/workloads/pods/init-containers/'], ['Pod Topology Spread Constraints', 'concepts/scheduling-eviction/topology-spread-constraints/']]
  },
  '1-11': {
    how: [
      'A PriorityClass is cluster-wide: a name and a number up to one billion. A Pod points to it with priorityClassName.',
      'Pods with a higher number are scheduled first. If no node has room, the scheduler may evict lower Pods to make some. That is preemption.',
      'preemptionPolicy: Never keeps the place in the queue but evicts nobody.',
      'system-cluster-critical and system-node-critical exist already and are far higher than any class you can make.',
      'The value is copied into the Pod when it is created. A new or changed class does not touch running Pods.'
    ],
    steps: [
      ['', 'Look at the classes that exist. A task may ask for a value relative to one of them.', sh`kubectl get priorityclass --sort-by=.value`],
      ['', 'Create the class.', sh`kubectl create priorityclass high-priority --value=100000 --description='Important lab work'`],
      ['', 'Use it in the Deployment. This starts a rollout.', sh`kubectl patch deploy web -n lab -p '{"spec":{"template":{"spec":{"priorityClassName":"high-priority"}}}}'`],
      ['', 'The class name and its number are now in each new Pod.', sh`kubectl rollout status deploy/web -n lab
kubectl get pods -n lab -l app=web -o custom-columns=POD:.metadata.name,CLASS:.spec.priorityClassName,VALUE:.spec.priority`],
      ['', 'Undo it before you delete the class.', sh`kubectl patch deploy web -n lab -p '{"spec":{"template":{"spec":{"priorityClassName":null}}}}'
kubectl delete priorityclass high-priority`]
    ],
    asks: [
      ['Rank a new class between two that exist, batch and web.', 'kubectl get priorityclass batch web -o custom-columns=NAME:.metadata.name,VALUE:.value\n# any number between the two values will do\nkubectl create priorityclass middle --value=3000'],
      ['Make it the default for Pods that name none.', 'kubectl create priorityclass NAME --value=1000 --global-default=true\n# only one class can be the default'],
      ['Queue ahead, but never evict.', 'kubectl create priorityclass NAME --value=1000 --preemption-policy=Never']
    ],
    faults: [
      ['no PriorityClass with name … was found', 'The Pod is refused. For a Deployment the message is on the ReplicaSet.'],
      ['Other Pods disappeared after your change', 'They were preempted. If the task says not to disturb them, lower the requests instead.']
    ],
    docs: [['Pod Priority and Preemption', 'concepts/scheduling-eviction/pod-priority-preemption/']]
  },
  '1-12': {
    how: [
      'A sidecar is an init container with restartPolicy: Always. It starts before the app, keeps running, and stops after it.',
      'Compared with a second normal container, the start order is fixed, and a Job can finish although the sidecar still runs.',
      'Two containers share files only through a volume that both mount. For logs, that is an emptyDir at the log directory.',
      'CPU and memory of a running Pod can be changed through the resize subresource. By default the container is not restarted. resizePolicy can ask for a restart.'
    ],
    steps: [
      ['', 'An app that writes a log file, and a sidecar that prints it to its own standard output.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: logger
spec:
  initContainers:
  - name: tail
    image: busybox:1.36
    restartPolicy: Always
    command: ["sh", "-c", "touch /var/log/app/app.log; tail -F /var/log/app/app.log"]
    volumeMounts:
    - {name: logs, mountPath: /var/log/app}
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "while true; do date >> /var/log/app/app.log; sleep 5; done"]
    resources:
      requests: {cpu: 50m}
      limits: {cpu: 100m}
    volumeMounts:
    - {name: logs, mountPath: /var/log/app}
  volumes:
  - name: logs
    emptyDir: {}
EOF`],
      ['', 'READY counts the sidecar, so 2/2. Its output is the application log.', sh`kubectl wait --for=condition=Ready pod/logger -n lab --timeout=60s
kubectl get pod logger -n lab
kubectl logs logger -c tail -n lab --tail=3`],
      ['', 'Give the app more CPU while it runs. The restart count stays 0.', sh`kubectl patch pod logger -n lab --subresource resize -p '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"100m"},"limits":{"cpu":"200m"}}}]}}'
kubectl get pod logger -n lab -o jsonpath='{.spec.containers[0].resources}{"\n"}'`],
      ['', 'Clean up.', sh`kubectl delete pod logger -n lab --grace-period=1`]
    ],
    asks: [
      ['Add a sidecar to an existing Deployment and share its log directory.', 'kubectl edit deploy NAME\n# 1. volumes: an emptyDir\n# 2. mount it at the log directory in the app container\n# 3. initContainers: the sidecar with restartPolicy: Always and the same mount'],
      ['The task says "add a co-located container", not "sidecar".', 'A second entry under containers does that. Use the name, image, command and mount path exactly as given.']
    ],
    faults: [
      ['Init:0/1 for ever', 'restartPolicy: Always is missing, so the Pod waits for the container to finish.'],
      ['The sidecar prints nothing', 'The two mounts name different volumes, or the path is not where the app writes.'],
      ['Changing resources with kubectl edit pod is refused', 'Use --subresource resize.']
    ],
    docs: [['Sidecar Containers', 'concepts/workloads/pods/sidecar-containers/'], ['Resize CPU and Memory Resources assigned to Containers', 'tasks/configure-pod-container/resize-container-resources/']]
  }
});
