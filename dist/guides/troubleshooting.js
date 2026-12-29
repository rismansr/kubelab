// Worked guides: Troubleshooting. Format: see guides/cluster.js.
Object.assign(lessonGuides, {
  '4-0': {
    how: [
      'Pending means the Pod has no node yet, or waits for a volume. No container has started, so there are no logs.',
      'The scheduler counts requests, not real use. Allocatable minus the requests of the Pods already there is what is left.',
      'The event lists every reason with a number: "0/3 nodes are available: 1 …, 2 …". The numbers add up to your nodes.',
      'No event at all means nobody looked. Then the scheduler is down.'
    ],
    steps: [
      ['', 'Read the reason.', sh`kubectl describe pod -n lab -l app=worker | tail -5`, '0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient cpu.'],
      ['', 'What can one node give?', sh`kubectl get nodes -o custom-columns=NODE:.metadata.name,CPU:.status.allocatable.cpu,MEM:.status.allocatable.memory
kubectl describe node w1 | grep -A8 'Allocated resources'`],
      ['', 'The Pod belongs to a Deployment, so change it there.', sh`kubectl set resources deploy/worker -n lab --requests=cpu=100m`],
      ['', 'A new Pod is made and gets a node.', sh`kubectl rollout status deploy/worker -n lab
kubectl get pods -n lab -l app=worker -o wide`]
    ],
    asks: [
      ['Find all Pending Pods in the cluster.', 'kubectl get pods -A --field-selector=status.phase=Pending'],
      ['The reason is an unbound claim.', 'kubectl describe pvc NAME: wrong class, no volume that fits, or a claim that does not exist.']
    ],
    faults: [
      ['Insufficient cpu', 'Lower the request, scale down something else, or add a node, as the task allows.'],
      ['untolerated taint', 'Add a toleration or remove the taint.'],
      ["didn't match Pod's node affinity/selector", 'Compare the labels of the nodes.'],
      ['persistentvolumeclaim "…" not found', 'The claim is missing in this namespace.']
    ],
    docs: [['Debug Pods', 'tasks/debug/debug-application/debug-pods/'], ['Assign CPU Resources', 'tasks/configure-pod-container/assign-cpu-resource/']]
  },
  '4-1': {
    how: [
      'The container starts and ends, again and again. The wait between tries doubles up to five minutes.',
      'The current container may have printed nothing yet. The reason is in the log of the one before: --previous.',
      'Exit code 1 or 2: the application said no. 126 or 127: the command cannot be run or found. 137: killed, usually for memory. 143: asked to stop.',
      'A failing liveness probe looks the same from outside. The events say "Liveness probe failed".'
    ],
    steps: [
      ['', 'What did the last run say?', sh`kubectl logs -n lab deploy/web --previous`, 'starting'],
      ['', 'Reason and exit code.', sh`kubectl describe pod -n lab -l app=web | grep -A5 'Last State'`],
      ['', 'The command in the template is the cause. Remove it, and the image uses its own.', sh`kubectl patch deploy web -n lab --type=json -p '[{"op":"remove","path":"/spec/template/spec/containers/0/command"}]'`],
      ['', 'Confirm.', sh`kubectl rollout status deploy/web -n lab`]
    ],
    asks: [
      ['Save the log of the crashed container.', 'kubectl logs POD --previous > /path/previous.log'],
      ['Look inside an image that dies too fast for exec.', 'kubectl debug POD -it --copy-to=debug-pod --container=NAME -- sh\nkubectl delete pod debug-pod'],
      ['It is OOMKilled.', 'kubectl set resources deploy/NAME --limits=memory=256Mi --requests=memory=128Mi']
    ],
    faults: [
      ['previous terminated container not found', 'It has not restarted yet. Read the current log.'],
      ['ImagePullBackOff', 'Another problem: the container never ran. Check image name, tag and registry secret.'],
      ['CreateContainerConfigError', 'A ConfigMap, Secret or key is missing.']
    ],
    docs: [['Debug Running Pods', 'tasks/debug/debug-application/debug-running-pod/'], ['Determine the Reason for Pod Failure', 'tasks/debug/debug-application/determine-reason-pod-failure/']]
  },
  '4-2': {
    how: [
      'The kubelet reports to the API every few seconds. After 50 seconds of silence (the default) the node becomes NotReady, with status Unknown.',
      'After five more minutes the Pods of that node are evicted. DaemonSet and static Pods stay listed.',
      'NotReady with status False is different: the kubelet talks, but says something is wrong, such as the network plugin.',
      'The kubelet has two important files: /etc/kubernetes/kubelet.conf (how to reach the API) and /var/lib/kubelet/config.yaml (its settings).'
    ],
    steps: [
      ['', 'Unknown or False? The message in the Ready line tells you which half to look at.', sh`kubectl get nodes
kubectl describe node w1 | grep -A8 Conditions`, 'Ready  Unknown  …  NodeStatusUnknown  Kubelet stopped posting node status.'],
      ['w1', 'Is the service running, and will it start at boot?', sh`sudo systemctl status kubelet --no-pager | head -5
sudo systemctl is-enabled kubelet`],
      ['w1', 'If it fails, the journal has the reason. Read from the end.', sh`sudo journalctl -u kubelet -n 50 --no-pager`],
      ['w1', 'Here it was only stopped. enable --now covers both states.', sh`sudo systemctl enable --now kubelet`],
      ['', 'Ready again after a few seconds.', sh`kubectl get node w1`]
    ],
    asks: [
      ['The kubelet starts and exits at once. How do you find the setting?', 'sudo journalctl -u kubelet -n 30 --no-pager | grep -iE "error|failed"\n# typical causes:\n#  a wrong path in /var/lib/kubelet/config.yaml (clientCAFile, staticPodPath)\n#  a wrong server or port in /etc/kubernetes/kubelet.conf (the API is on 6443)\n#  a wrong binary path: systemctl cat kubelet\nsudo systemctl daemon-reload && sudo systemctl restart kubelet'],
      ['The runtime is down.', 'sudo systemctl enable --now containerd\nsudo crictl info | head'],
      ['Which nodes are cordoned?', 'kubectl get nodes --field-selector spec.unschedulable=true']
    ],
    faults: [
      ['failed to load kubelet config file … no such file', 'The path or the file is wrong. Compare with a healthy node.'],
      ['dial tcp …: connect: connection refused', 'Wrong API address or port in kubelet.conf, or the API is down.'],
      ['container runtime network not ready', 'The CNI configuration is missing. Look in /etc/cni/net.d and at the plugin Pod.'],
      ['running with swap on is not supported', 'swapoff -a, and fix /etc/fstab.']
    ],
    docs: [['Troubleshooting Clusters', 'tasks/debug/debug-cluster/'], ['Troubleshooting kubeadm', 'setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/']]
  },
  '4-3': {
    how: [
      'kubectl needs the API server, so it cannot help here. Work on the control-plane node with crictl and the journal.',
      'The chain is: kubelet reads the manifest, starts the container, the API server connects to etcd. Check in that order.',
      'If the YAML is broken, there is no container at all and the kubelet journal has the error. If a flag is wrong, there is a container that exits, and its log has the error.',
      'The API server depends on etcd at 127.0.0.1:2379. If its log says connection refused to 2379, etcd is the problem.'
    ],
    steps: [
      ['cp1', 'Is there a container, and did it exit?', sh`sudo crictl ps -a --name kube-apiserver`],
      ['cp1', 'Read why. The last lines are enough.', sh`sudo crictl logs --tail 20 $(sudo crictl ps -a -q --name kube-apiserver | head -1)`, 'open /etc/kubernetes/pki/ca.crtx: no such file or directory'],
      ['cp1', 'Correct that value in the manifest. Saving it is enough: the kubelet restarts the Pod.', sh`sudo ls /etc/kubernetes/pki/ca.crt
sudo sed -i 's#ca.crtx#ca.crt#' /etc/kubernetes/manifests/kube-apiserver.yaml`],
      ['cp1', 'Wait up to a minute.', sh`sudo crictl ps --name kube-apiserver
kubectl get --raw='/readyz?verbose' | tail -5`]
    ],
    asks: [
      ['The API server log says connection refused, and names the etcd address.', "sudo grep etcd-servers /etc/kubernetes/manifests/kube-apiserver.yaml\nsudo grep listen-client-urls /etc/kubernetes/manifests/etcd.yaml\n# the address and port must match: 2379 is for clients, 2380 is for other members"],
      ['No container appears after your edit.', 'sudo journalctl -u kubelet -n 30 --no-pager | grep -i manifest\n# usually wrong indentation'],
      ['Which flags does it run with?', 'sudo crictl inspect $(sudo crictl ps -q --name kube-apiserver) | grep -A40 \'"args"\'']
    ],
    faults: [
      ['connection to the server <ip>:6443 was refused', 'The API server is not listening: crashed or not started.'],
      ['unknown flag: --…', 'A typo in the manifest.'],
      ['context deadline exceeded on 2379', 'Wrong etcd address or certificates, or etcd is down.'],
      ['It worked, then broke again', 'A second manifest, such as a backup copy, is in the directory.']
    ],
    docs: [['Troubleshooting Clusters', 'tasks/debug/debug-cluster/'], ['Debugging with crictl', 'tasks/debug/debug-cluster/crictl/']]
  },
  '4-4': {
    how: [
      'kubectl top shows use at this moment, from the Metrics API. It has no history.',
      'OOMKilled is in the Pod status under Last State, with exit code 137. top cannot show it afterwards.',
      'Logs come from the standard output of a container. Events come from Kubernetes and are kept for about an hour.',
      'A container at its CPU limit is slowed down, not restarted. A slow application with low restarts points there.'
    ],
    steps: [
      ['', 'The container with the most memory. With --containers, --sort-by orders the Pods by their total, not the containers, so sort the memory column yourself.', sh`kubectl top pods -A --containers --no-headers | sort -k5 -hr | head -3`],
      ['', 'Did anything restart, and why?', sh`kubectl get pods -A --sort-by='.status.containerStatuses[0].restartCount' | tail -5
kubectl describe pod POD -n NS | grep -A6 'Last State'`],
      ['', 'Compare with its own limit and its last log.', sh`kubectl get pod POD -n NS -o jsonpath='{.spec.containers[*].resources}{"\n"}'
kubectl logs POD -n NS --previous --tail=20`]
    ],
    asks: [
      ['Write the name of the Pod with the most CPU among those labeled app=api to a file.', 'kubectl top pod -A -l app=api --sort-by=cpu --no-headers | head -1 | awk \'{print $2}\' > /path/pod.txt'],
      ['Which node uses the most memory?', 'kubectl top nodes --sort-by=memory'],
      ['List events of one Pod.', 'kubectl events --for pod/NAME -n NS']
    ],
    faults: [
      ['error: Metrics API not available', 'Metrics Server is missing or not ready.'],
      ['The answer is wrong although the command looks right', 'With -A the first column is the namespace, so the name is the second.']
    ],
    docs: [['Resource metrics pipeline', 'tasks/debug/debug-cluster/resource-metrics-pipeline/'], ['Logging Architecture', 'concepts/cluster-administration/logging/']]
  },
  '4-5': {
    how: [
      'Walk the path in order: name, Service, endpoints, port, application. The first step that fails is the fault.',
      'Name does not resolve: DNS or the namespace. Refused: nothing listens on that port. Times out: something drops the packets.',
      'No endpoints: selector or readiness. Wrong selector gives an empty slice. Unready Pods are listed with ready: false.',
      'An application that listens on 127.0.0.1 cannot be reached through its Pod IP.'
    ],
    steps: [
      ['', 'Cause the fault: a selector that matches nothing.', sh`kubectl set selector svc web app=nothing -n lab`],
      ['', 'The name works, the connection does not.', sh`kubectl exec -n lab dns-test -- nslookup web.lab.svc
kubectl exec -n lab dns-test -- wget -qO- -T 3 http://web.lab.svc`],
      ['', 'No endpoints. Put the selector beside the Pod labels.', sh`kubectl get endpointslice -n lab -l kubernetes.io/service-name=web
kubectl get svc web -n lab -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods -n lab --show-labels`],
      ['', 'Repair, and test as a client again.', sh`kubectl set selector svc web app=web -n lab
kubectl exec -n lab dns-test -- wget -qO- -T 3 http://web.lab.svc | head -4`]
    ],
    asks: [
      ['Is it the Service or the application?', 'kubectl get pods -o wide   # take a Pod IP\nkubectl exec -n lab dns-test -- wget -qO- -T 3 http://POD_IP:PORT\n# answers: the application is fine, so look at the Service'],
      ['Reach a Pod from your own machine.', 'kubectl port-forward deploy/web 8080:80 -n lab\ncurl localhost:8080']
    ],
    faults: [
      ['bad address "web"', 'Another namespace, or DNS is down. Try the full name.'],
      ["can't connect to remote host: Connection refused", 'targetPort, or no endpoints.'],
      ['download timed out', 'NetworkPolicy, or the node network.']
    ],
    docs: [['Debug Services', 'tasks/debug/debug-application/debug-service/'], ['Debugging DNS Resolution', 'tasks/administer-cluster/dns-debugging-resolution/']]
  },
  '4-6': {
    how: [
      'Scheduler down: Pods stay Pending without an event. Pods that already run are not affected.',
      'Controller manager down: a new Deployment gets no ReplicaSet, a deleted Pod is not replaced, a dead node is not noticed.',
      'etcd down: every kubectl command fails or hangs, because the API server cannot read.',
      'All three are static Pods, so the repair is the same: container log, manifest, wait.'
    ],
    steps: [
      ['', 'The Pod is Pending and nobody commented on it.', sh`kubectl get pod probe -n lab
kubectl describe pod probe -n lab | tail -3
kubectl get pods -n kube-system | grep -E 'scheduler|controller|etcd'`, 'Events:  <none>'],
      ['cp1', 'Why does the container exit?', sh`sudo crictl ps -a --name kube-scheduler
sudo crictl logs --tail 10 $(sudo crictl ps -a -q --name kube-scheduler | head -1)`, 'stat /etc/kubernetes/scheduler.cnf: no such file or directory'],
      ['cp1', 'The file is scheduler.conf. The same path can appear more than once in the manifest (flag, mount, volume), so look at all of them.', sh`ls /etc/kubernetes/*.conf
sudo grep -n 'scheduler\.c' /etc/kubernetes/manifests/kube-scheduler.yaml
sudo sed -i 's#scheduler\.cnf#scheduler.conf#' /etc/kubernetes/manifests/kube-scheduler.yaml`],
      ['', 'The scheduler returns and the waiting Pod gets a node.', sh`kubectl get pods -n kube-system -l component=kube-scheduler
kubectl get pod probe -n lab -o wide`]
    ],
    asks: [
      ['Is the controller manager working?', 'kubectl get lease -n kube-system kube-controller-manager -o yaml | grep renewTime   # seconds ago\nkubectl create deployment t --image=nginx:stable -n lab && kubectl get rs -n lab\nkubectl delete deploy t -n lab'],
      ['Place a Pod while the scheduler is down.', 'Set spec.nodeName: w1 in its manifest. The kubelet of w1 starts it without a scheduler.']
    ],
    faults: [
      ['The Pod is missing from kube-system', 'The YAML does not parse. Read the kubelet journal on cp1.'],
      ['The component runs but shows 0/1', 'Its health probe fails: wrong port or address in the probe.']
    ],
    docs: [['Troubleshooting Clusters', 'tasks/debug/debug-cluster/'], ['Create static Pods', 'tasks/configure-pod-container/static-pod/']]
  },
  '4-7': {
    how: [
      'Metrics Server asks each kubelet for numbers and offers them as an API of its own, registered by an APIService object.',
      'kubectl top and the HPA read that API. Nothing else in the cluster needs it.',
      'In a kubeadm lab the kubelet certificates are self-signed, so Metrics Server needs --kubelet-insecure-tls. In production, sign them instead.',
      'metrics.k8s.io/v1 is stable from Kubernetes 1.37. Installed versions of Metrics Server may still register v1beta1. Both work.'
    ],
    steps: [
      ['', 'Is the API registered and available?', sh`kubectl get apiservice | grep metrics
kubectl -n kube-system get deploy metrics-server`],
      ['', 'The busiest Pod of the namespace, name only.', sh`kubectl top pod -n lab --sort-by=cpu --no-headers | head -1 | awk '{print $1}' > busiest.txt
cat busiest.txt`]
    ],
    asks: [
      ['Metrics Server runs but is not Ready.', "kubectl -n kube-system logs deploy/metrics-server | tail\n# x509: cannot validate certificate → add the flag\nkubectl -n kube-system patch deploy metrics-server --type=json -p '[{\"op\":\"add\",\"path\":\"/spec/template/spec/containers/0/args/-\",\"value\":\"--kubelet-insecure-tls\"}]'"],
      ['Install it.', 'kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml']
    ],
    faults: [
      ['APIService shows False (MissingEndpoints)', 'The metrics-server Pod is not Ready.'],
      ['metrics not available yet', 'Wait one minute after the start.']
    ],
    docs: [['Resource metrics pipeline', 'tasks/debug/debug-cluster/resource-metrics-pipeline/']]
  },
  '4-8': {
    how: [
      'kubectl logs reads what a container writes to standard output and standard error. Files inside the container do not appear.',
      'With several containers it uses the first one, or the one named in the annotation kubectl.kubernetes.io/default-container, and says so.',
      'On the node the same lines are in /var/log/pods and /var/log/containers.',
      'Logs disappear with the Pod. Only one earlier container is kept.'
    ],
    steps: [
      ['', 'Which containers are there?', sh`kubectl get pod twin -n lab -o jsonpath='{.spec.containers[*].name}{"\n"}'`, 'a b'],
      ['', 'Only b, into the file.', sh`kubectl logs twin -c b -n lab > twin-b.log
head -2 twin-b.log`, 'from-b\nfrom-b']
    ],
    asks: [
      ['Save only the lines with an error.', "kubectl logs POD -n NS | grep -i 'error' > /path/errors.log"],
      ['Logs of all Pods of a Deployment, with their names.', 'kubectl logs -l app=web --all-containers --prefix --tail=20 -n lab'],
      ['The log of a control-plane container while the API is down.', 'sudo crictl logs $(sudo crictl ps -a -q --name kube-apiserver | head -1)\n# or: sudo ls /var/log/pods']
    ],
    faults: [
      ['The log is empty', 'The application writes to a file. Use exec, or a sidecar that tails it.'],
      ['container "…" is not valid for pod', 'Init containers need -c too. Their names are under initContainers.']
    ],
    docs: [['Logging Architecture', 'concepts/cluster-administration/logging/'], ['kubectl Quick Reference', 'reference/kubectl/quick-reference/#interacting-with-running-pods']]
  },
  '4-9': {
    how: [
      'Endpoints are fine and the client times out: suspect a policy. A refused connection is not a policy.',
      'Check both directions. The client may be blocked on egress, the server on ingress, or both.',
      'With egress closed, the name lookup fails first. The message is then "bad address", not a timeout.',
      'Add an allow policy. Do not remove the deny policy: the task usually says so, and it protects everything else.'
    ],
    steps: [
      ['', 'What fails, and which policies are there?', sh`kubectl exec -n lab client -- wget -T 3 -qO- http://api
kubectl get netpol -n lab
kubectl describe netpol deny-all -n lab`, "wget: bad address 'api'"],
      ['', 'deny-all closes both directions for every Pod. So the client needs a way out to DNS and to api, and api needs a way in.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: client-out
spec:
  podSelector:
    matchLabels: {role: client}
  policyTypes: [Egress]
  egress:
  - to:
    - podSelector:
        matchLabels: {app: api}
    ports:
    - {protocol: TCP, port: 80}
  - to:
    - namespaceSelector:
        matchLabels: {kubernetes.io/metadata.name: kube-system}
    ports:
    - {protocol: UDP, port: 53}
    - {protocol: TCP, port: 53}
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-in
spec:
  podSelector:
    matchLabels: {app: api}
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: {role: client}
    ports:
    - {protocol: TCP, port: 80}
EOF`],
      ['', 'The client gets the page, and the first policy is still there.', sh`kubectl exec -n lab client -- wget -T 3 -qO- http://api | head -4
kubectl get netpol -n lab`]
    ],
    asks: [
      ['Only ingress is denied. What is the smallest fix?', 'One policy: podSelector is the server, from is the client, ports is the container port.'],
      ['The client is in another namespace.', 'from:\n- namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: CLIENT_NS}}\n  podSelector: {matchLabels: {role: client}}']
    ],
    faults: [
      ["bad address 'api'", 'Egress to DNS is closed.'],
      ['Still a timeout after the ingress rule', 'The egress side of the client is closed too.'],
      ['It works from every Pod now', 'podSelector: {} in from admits the whole namespace. Name the label.']
    ],
    docs: [['Network Policies', 'concepts/services-networking/network-policies/'], ['Debug Services', 'tasks/debug/debug-application/debug-service/']]
  },
  '4-10': {
    how: [
      'Many images have no shell and no tools. kubectl debug adds a temporary container to the running Pod instead of changing the image.',
      'It shares the network of the Pod, so localhost and the ports are the same. With --target it also sees the processes of that container.',
      'An ephemeral container cannot be removed or changed. It goes when the Pod goes.',
      'kubectl debug node/NAME starts a Pod on that node with the node file system under /host. It helps when ssh is not possible.',
      '--copy-to makes a second Pod to experiment with and leaves the original alone.'
    ],
    steps: [
      ['', 'exec fails: this image has no shell.', sh`kubectl exec -it shellless -n lab -- sh`, 'exec: "sh": executable file not found in $PATH'],
      ['', 'Attach a container with tools. Then type ps and netstat -ltn inside it, and exit.', sh`kubectl debug -it shellless -n lab --image=busybox:1.36 --target=app -- sh`],
      ['', 'It is recorded in the Pod.', sh`kubectl get pod shellless -n lab -o jsonpath='{.spec.ephemeralContainers[*].image}{"\n"}'`, 'busybox:1.36'],
      ['', 'A look at a node without ssh. chroot /host gives you its own commands.', sh`kubectl debug node/w1 -it --image=busybox:1.36 --profile=sysadmin -- chroot /host systemctl is-active kubelet`],
      ['', 'Debug Pods of nodes stay behind. Remove them.', sh`kubectl get pods -o name | grep node-debugger | xargs -r kubectl delete`]
    ],
    asks: [
      ['Test a copy of a Pod with another image.', 'kubectl debug POD -it --copy-to=trial --container=NAME --set-image=NAME=busybox:1.36 -- sh\nkubectl delete pod trial'],
      ['Which process listens on port 80 inside the Pod?', 'kubectl debug -it POD --image=busybox:1.36 --target=CONTAINER -- netstat -ltnp']
    ],
    faults: [
      ['ps shows only your own shell', '--target is missing, or the runtime does not support it.'],
      ['ephemeral containers are forbidden', 'You lack the right to update pods/ephemeralcontainers, or Pod Security refuses the profile.']
    ],
    docs: [['Debug Running Pods', 'tasks/debug/debug-application/debug-running-pod/#ephemeral-container'], ['Debugging Kubernetes Nodes With Kubectl', 'tasks/debug/debug-cluster/kubectl-node-debug/']]
  }
});
