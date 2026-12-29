// Worked guides: Services & Networking. Format: see guides/cluster.js.
Object.assign(lessonGuides, {
  '2-0': {
    how: [
      'A Service is a fixed virtual IP and name. The selector finds Pods by label. The EndpointSlice lists the ones found.',
      'Only Pods that are Ready receive traffic. A Pod that is not Ready stays in the slice with ready: false.',
      'port is what clients use, targetPort is where the container listens, nodePort is the port on every node.',
      'targetPort can be a name from the container ports, so the number can change without touching the Service.'
    ],
    steps: [
      ['', 'Which port does the container listen on? nginx uses 80.', sh`kubectl get deploy web -n lab -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'`],
      ['', 'Create the Service. expose takes the selector from the Deployment.', sh`kubectl expose deploy web --port=80 --target-port=80 -n lab`],
      ['', 'Three addresses, one for each ready Pod.', sh`kubectl get endpointslice -n lab -l kubernetes.io/service-name=web`],
      ['', 'Then ask as a client would.', sh`kubectl run tmp --rm -it --restart=Never --image=busybox:1.36 -n lab -- wget -qO- -T 3 http://web | head -4`]
    ],
    asks: [
      ['One Service with two ports, for the application and its metrics.', 'kubectl create service clusterip web-two --tcp=80:80 --tcp=9113:9113 -n lab\nkubectl set selector svc web-two app=web -n lab'],
      ['Give stable names to the Pods of a StatefulSet.', 'kubectl create service clusterip db --clusterip=None -n lab\n# then set the selector: kubectl set selector svc db app=db -n lab'],
      ['Point a name inside the cluster at an outside host.', 'kubectl create service externalname db --external-name=db.example.com -n lab']
    ],
    faults: [
      ['ENDPOINTS is <none>', 'Compare the selector with kubectl get pods --show-labels.'],
      ['Connection refused', 'targetPort is not the port the process listens on.'],
      ['Some requests fail', 'The selector also matches Pods of another application.']
    ],
    docs: [['Service', 'concepts/services-networking/service/'], ['Debug Services', 'tasks/debug/debug-application/debug-service/']]
  },
  '2-1': {
    how: [
      'The full name is <service>.<namespace>.svc.cluster.local. Inside the same namespace the Service name is enough.',
      'Each Pod has /etc/resolv.conf with the address of the kube-dns Service and a list of search domains.',
      'ndots:5 means that a name with fewer than five dots is tried with the search domains first.',
      'A Pod behind a headless Service has its own name when it sets hostname and subdomain. A StatefulSet does this for you.'
    ],
    steps: [
      ['', 'What address should come back?', sh`kubectl get svc web -n lab -o jsonpath='{.spec.clusterIP}{"\n"}'`],
      ['', 'Look it up from a Pod. Both forms must give that address.', sh`kubectl exec -n lab dns-test -- nslookup web.lab.svc.cluster.local
kubectl exec -n lab dns-test -- nslookup web`],
      ['', 'See why the short name works.', sh`kubectl exec -n lab dns-test -- cat /etc/resolv.conf`, 'search lab.svc.cluster.local svc.cluster.local cluster.local\nnameserver 10.96.0.10\noptions ndots:5']
    ],
    asks: [
      ['Save the lookup of a Service to a file.', 'kubectl exec -n lab dns-test -- nslookup web.lab.svc.cluster.local > /path/dns.txt'],
      ['Look up the DNS name of a Pod by its IP 10.244.1.5.', 'kubectl exec -n lab dns-test -- nslookup 10-244-1-5.lab.pod.cluster.local']
    ],
    faults: [
      ['NXDOMAIN for a short name', 'The Service is in another namespace. Add it: web.lab.'],
      ['connection timed out; no servers could be reached', 'CoreDNS is down, or a NetworkPolicy blocks port 53.'],
      ['External names fail, cluster names work', 'The forward line in the Corefile, or the resolver of the node.']
    ],
    docs: [['DNS for Services and Pods', 'concepts/services-networking/dns-pod-service/'], ['Debugging DNS Resolution', 'tasks/administer-cluster/dns-debugging-resolution/']]
  },
  '2-2': {
    how: [
      'With no policy, a Pod accepts everything. As soon as one policy selects it for Ingress, only what some policy allows gets in.',
      'podSelector at the top chooses the protected Pods, in the namespace of the policy. from chooses the sources.',
      'ports belong to the same rule as from: both must match.',
      'Policies add up. There is no order and no deny rule.',
      'Replies to an allowed connection are allowed without a rule of their own.'
    ],
    steps: [
      ['', 'The policy. Labels, direction, source, port.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-in
spec:
  podSelector:
    matchLabels: {app: web}
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: {role: client}
    ports:
    - {protocol: TCP, port: 80}
EOF`],
      ['', 'A client with the label gets an answer.', sh`kubectl run ok --rm -it --restart=Never --image=busybox:1.36 --labels=role=client -n lab -- wget -qO- -T 3 http://web | head -4`],
      ['', 'One without it times out.', sh`kubectl run blocked --rm -it --restart=Never --image=busybox:1.36 -n lab -- wget -qO- -T 3 http://web`, 'wget: download timed out'],
      ['', 'Remove the policy, or later lessons cannot reach web.', sh`kubectl delete netpol web-in -n lab`]
    ],
    asks: [
      ['Deny all ingress in a namespace.', 'spec:\n  podSelector: {}\n  policyTypes: [Ingress]'],
      ['A policy lets the whole namespace shop in. Only its Pods labeled role=client should get in.', '# before: - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: shop}}\nfrom:\n- namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: shop}}\n  podSelector: {matchLabels: {role: client}}   # no dash: same item, so both must match']
    ],
    faults: [
      ['The policy exists and everyone still gets in', 'The network plugin does not enforce policies, or podSelector matches no Pod.'],
      ['Nobody gets in', 'The client label or the port is wrong. port is the container port, not the Service port.']
    ],
    docs: [['Network Policies', 'concepts/services-networking/network-policies/']]
  },
  '2-3': {
    how: [
      'Every Pod has its own IP, and every Pod can reach every other without NAT, until a policy says no.',
      'NodePort includes a ClusterIP, and LoadBalancer includes a NodePort. Each type adds one more way in.',
      'nodePort comes from 30000 to 32767 unless you name one in that range.',
      'externalTrafficPolicy: Local keeps the client address and only answers on nodes that run a Pod.'
    ],
    steps: [
      ['', 'Create the NodePort Service and read the port it got.', sh`kubectl expose deployment web -n lab --name=web-node --type=NodePort --port=80
kubectl get svc web-node -n lab`],
      ['', 'From inside, by name.', sh`kubectl run tmp --rm -it --restart=Never --image=busybox:1.36 -n lab -- wget -qO- -T 3 http://web-node | head -4`],
      ['', 'From outside, on any node address.', sh`NODE_IP=$(kubectl get node w1 -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
NODE_PORT=$(kubectl get svc web-node -n lab -o jsonpath='{.spec.ports[0].nodePort}')
curl -sI "http://$NODE_IP:$NODE_PORT" | head -1`, 'HTTP/1.1 200 OK'],
      ['', 'Clean up.', sh`kubectl delete svc web-node -n lab`]
    ],
    asks: [
      ['Use nodePort 30090 exactly.', "kubectl create service nodeport web-fixed --tcp=80:80 --node-port=30090 -n lab\nkubectl set selector svc web-fixed app=web -n lab\n# or patch an existing one:\nkubectl patch svc web-node -n lab --type=json -p '[{\"op\":\"replace\",\"path\":\"/spec/ports/0/nodePort\",\"value\":30090}]'"],
      ['Change a ClusterIP Service to NodePort.', "kubectl patch svc web -n lab -p '{\"spec\":{\"type\":\"NodePort\"}}'"]
    ],
    faults: [
      ['provided port is already allocated', 'Another Service has that nodePort: `kubectl get svc -A | grep PORT`. In the lab, 30080 and 30443 belong to Traefik.'],
      ['nodePort works on one node only', 'externalTrafficPolicy is Local, or a firewall blocks the other node.'],
      ['EXTERNAL-IP stays <pending>', 'Nothing in the cluster provides load balancers.']
    ],
    docs: [['Service: publishing types', 'concepts/services-networking/service/#publishing-services-service-types']]
  },
  '2-4': {
    how: [
      'The Ingress object is a list of rules. The controller of its ingressClassName reads them and configures a proxy.',
      'A rule is host, path, pathType and a backend Service with a port.',
      'Prefix matches path segments: /app matches /app and /app/x, not /apple. Exact matches only that path.',
      'The controller needs a way in: a LoadBalancer or a NodePort. In the lab it is NodePort 30080 for HTTP and 30443 for HTTPS.'
    ],
    steps: [
      ['', 'Which class exists? The lab has lab.', sh`kubectl get ingressclass`],
      ['', 'Create it. A star at the end of the path gives pathType Prefix.', sh`kubectl create ingress web -n lab --class=lab --rule='web.example.test/*=web:80'
kubectl describe ingress web -n lab`],
      ['', 'Send a request with the right Host header to a node address.', sh`NODE_IP=$(kubectl get node w1 -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: web.example.test' "http://$NODE_IP:30080/"`, '200']
    ],
    asks: [
      ['Two paths to two Services on one host.', "kubectl create ingress shop --class=lab --rule='shop.test/cart*=cart:80' --rule='shop.test/pay*=pay:8080' -n lab"],
      ['Test without changing DNS or /etc/hosts.', 'curl --resolve web.example.test:30080:$NODE_IP http://web.example.test:30080/']
    ],
    faults: [
      ['404 from the controller', 'No rule matches: wrong Host header, path or class.'],
      ['503, or "no endpoints"', 'The rule matches, but the Service has no ready Pods.'],
      ['ADDRESS stays empty', 'No controller has taken the Ingress. Check the class name and the controller Pod.']
    ],
    docs: [['Ingress', 'concepts/services-networking/ingress/'], ['Ingress Controllers', 'concepts/services-networking/ingress-controllers/']]
  },
  '2-5': {
    how: [
      'GatewayClass: which controller. Gateway: which ports and protocols are open. HTTPRoute: which requests go where.',
      'A route attaches with parentRefs. The Gateway decides which namespaces may attach with allowedRoutes. The default is its own.',
      'Read status rather than guess. Gateway: Accepted and Programmed. Route: Accepted and ResolvedRefs, under status.parents.',
      'Compared with Ingress, header matches, weights and redirects are fields, not annotations.'
    ],
    steps: [
      ['', 'Is there a class, and is it accepted?', sh`kubectl get gatewayclass`],
      ['', 'Gateway and route together.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: lab-gateway
spec:
  gatewayClassName: lab
  listeners:
  - name: http
    protocol: HTTP
    port: 80
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web
spec:
  parentRefs:
  - name: lab-gateway
  hostnames: ["web.example.test"]
  rules:
  - matches:
    - path: {type: PathPrefix, value: /}
    backendRefs:
    - {name: web, port: 80}
EOF`],
      ['', 'Read the conditions.', sh`kubectl get gateway lab-gateway -n lab
kubectl get httproute web -n lab -o jsonpath='{range .status.parents[0].conditions[*]}{.type}={.status}{"\n"}{end}'`, 'Accepted=True\nResolvedRefs=True']
    ],
    asks: [
      ['Move an Ingress to the Gateway API.', '1. kubectl get ingress NAME -o yaml: note host, path, Service, port and TLS secret\n2. Gateway: one listener with that host, port and secret\n3. HTTPRoute: the same host, paths and Service\n4. Test the route, then delete the Ingress if the task says so'],
      ['Let routes from every namespace attach.', 'listeners:\n- name: http\n  protocol: HTTP\n  port: 80\n  allowedRoutes:\n    namespaces: {from: All}']
    ],
    faults: [
      ['ResolvedRefs=False, BackendNotFound', 'The Service name, port or namespace is wrong. Another namespace needs a ReferenceGrant.'],
      ['Accepted=False, NoMatchingListenerHostname', 'The hostname of the route does not fit the listener.'],
      ['no matches for kind "Gateway"', 'The Gateway API CRDs are not installed. They are not part of Kubernetes itself.']
    ],
    docs: [['Gateway API', 'concepts/services-networking/gateway/'], ['HTTP routing', 'https://gateway-api.sigs.k8s.io/guides/user-guides/http-routing/']]
  },
  '2-6': {
    how: [
      'policyTypes: [Egress] closes the way out for the selected Pods. Everything they need must then be listed, DNS included.',
      'One item in from or to with namespaceSelector and podSelector means both must match. Two items mean either.',
      'Every namespace has the label kubernetes.io/metadata.name with its own name, so you can select it without adding a label.',
      'ipBlock is for addresses outside the cluster. except cuts a range out of it.',
      'For traffic between two Pods, the sender needs egress and the receiver needs ingress, if both are selected by a policy.'
    ],
    steps: [
      ['', 'Two destinations: the api Pods on port 80, and DNS in kube-system.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: client-egress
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
      podSelector:
        matchLabels: {k8s-app: kube-dns}
    ports:
    - {protocol: UDP, port: 53}
    - {protocol: TCP, port: 53}
EOF`],
      ['', 'The first must answer, the second must time out.', sh`kubectl exec -n lab client -- wget -T 3 -qO- http://api
kubectl exec -n lab client -- wget -T 3 -qO- http://1.1.1.1`]
    ],
    asks: [
      ['Admit Pods labeled app=web from the namespace shop only.', 'ingress:\n- from:\n  - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: shop}}\n    podSelector: {matchLabels: {app: web}}   # same item, so both must match'],
      ['Allow a range of addresses except one part.', 'to:\n- ipBlock:\n    cidr: 10.0.0.0/8\n    except: [10.244.0.0/16]']
    ],
    faults: [
      ['wget: bad address', 'DNS is blocked. Add port 53, UDP and TCP.'],
      ['Pods from the wrong namespace get in', 'A dash turned one item into two, so AND became OR.']
    ],
    docs: [['Network Policies', 'concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors'], ['Declare Network Policy', 'tasks/administer-cluster/declare-network-policy/']]
  },
  '2-7': {
    how: [
      'CoreDNS is a Deployment behind the Service kube-dns. Its Corefile is in the ConfigMap coredns.',
      'The plugin kubernetes answers cluster names. forward sends the rest to a resolver, by default the one in the node\'s /etc/resolv.conf.',
      'Other domains get their own server block, such as corp.example:53 { forward . 10.0.0.53 }.',
      'With the reload plugin, a change is picked up within about two minutes. A rollout restart is faster.'
    ],
    steps: [
      ['', 'Read the Corefile. Find the forward line.', sh`kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}'`],
      ['', 'The address Pods should use.', sh`kubectl -n kube-system get svc kube-dns -o jsonpath='{.spec.clusterIP}{"\n"}'`],
      ['', 'And the one they do use. The two must match.', sh`kubectl exec -n lab dns-test -- grep nameserver /etc/resolv.conf`]
    ],
    asks: [
      ['Send external names to 8.8.8.8.', 'kubectl -n kube-system edit cm coredns\n# forward . /etc/resolv.conf   becomes   forward . 8.8.8.8\nkubectl -n kube-system rollout restart deploy coredns'],
      ['Make a second cluster domain work, such as custom.local.', 'kubernetes cluster.local custom.local in-addr.arpa ip6.arpa {\n   …\n}\n# save a copy of the ConfigMap first: kubectl -n kube-system get cm coredns -o yaml > coredns.yaml'],
      ['Run more CoreDNS replicas.', 'kubectl -n kube-system scale deploy coredns --replicas=3']
    ],
    faults: [
      ['CoreDNS in CrashLoopBackOff after an edit', 'The log names the line. Put the saved copy back.'],
      ['Loop … detected', 'The node\'s resolv.conf points at itself. Forward to a real resolver.']
    ],
    docs: [['Customizing DNS Service', 'tasks/administer-cluster/dns-custom-nameservers/'], ['Debugging DNS Resolution', 'tasks/administer-cluster/dns-debugging-resolution/']]
  },
  '2-8': {
    how: [
      'A ClusterIP belongs to no network card. kube-proxy writes rules on each node that turn it into the address of a ready Pod.',
      'It runs as a DaemonSet and reads its configuration from the ConfigMap kube-proxy.',
      'iptables is the default mode. nftables is the newer one. ipvs is deprecated and planned to be off by default from 1.40.',
      'kube-proxy only handles Services. Traffic straight to a Pod IP is the job of the network plugin.'
    ],
    steps: [
      ['', 'Take one Pod IP and the Service IP.', sh`POD_IP=$(kubectl get pod -n lab -l app=web -o jsonpath='{.items[0].status.podIP}')
SVC_IP=$(kubectl get svc web -n lab -o jsonpath='{.spec.clusterIP}')
echo "$POD_IP $SVC_IP"`],
      ['', 'Same client, both addresses.', sh`kubectl exec -n lab dns-test -- wget -qO /dev/null -T 3 "http://$POD_IP" && echo pod ok
kubectl exec -n lab dns-test -- wget -qO /dev/null -T 3 "http://$SVC_IP" && echo service ok`, 'pod ok\nservice ok'],
      ['', 'If only the second fails, look at kube-proxy on the node of the client.', sh`kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs ds/kube-proxy --tail=20`],
      ['w1', 'The rules for the Service, on the node.', sh`sudo iptables-save | grep 'lab/web'`]
    ],
    asks: [
      ['Which mode does kube-proxy use?', "kubectl -n kube-system get cm kube-proxy -o jsonpath='{.data.config\\.conf}' | grep '^mode'\n# empty means iptables on Linux"],
      ['kube-proxy was changed in its ConfigMap. Apply it.', 'kubectl -n kube-system rollout restart ds kube-proxy']
    ],
    faults: [
      ['kube-proxy Pods crash', 'Read their log. A wrong kubeconfig path or a typo in the ConfigMap is common.'],
      ['Both addresses fail', 'Not kube-proxy. Look at the network plugin, a policy or the application.']
    ],
    docs: [['Virtual IPs and Service Proxies', 'reference/networking/virtual-ips/']]
  },
  '2-9': {
    how: [
      'TLS ends at the controller. It needs a Secret of type kubernetes.io/tls with tls.crt and tls.key, in the namespace of the Ingress or Gateway.',
      'Ingress: spec.tls lists hosts and a secretName. The host must also appear in a rule.',
      'Gateway: the listener has protocol HTTPS and tls.certificateRefs. mode: Terminate is the default.',
      'Weights in backendRefs split traffic between Services in proportion. 90 and 10 sends about one request in ten to the second.'
    ],
    steps: [
      ['', 'A certificate for practice, and its Secret.', sh`openssl req -x509 -nodes -newkey rsa:2048 -days 30 -keyout tls.key -out tls.crt -subj '/CN=tls.example.test' -addext 'subjectAltName=DNS:tls.example.test'
kubectl create secret tls web-tls --cert=tls.crt --key=tls.key -n lab`],
      ['', 'Ingress with TLS. The secret name goes at the end of the rule.', sh`kubectl create ingress web-tls -n lab --class=lab --rule='tls.example.test/*=web:80,tls=web-tls'
kubectl get ingress web-tls -n lab -o jsonpath='{.spec.tls}{"\n"}'`],
      ['', 'A second version of the application to split traffic to.', sh`kubectl create deployment web-v2 --image=nginx:stable-alpine -n lab
kubectl expose deployment web-v2 --port=80 -n lab`],
      ['', 'A Gateway with an HTTPS listener, and a route with weights.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: tls-gateway
spec:
  gatewayClassName: lab
  listeners:
  - name: https
    protocol: HTTPS
    port: 443
    hostname: tls.example.test
    tls:
      certificateRefs:
      - name: web-tls
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: split
spec:
  parentRefs:
  - name: tls-gateway
  hostnames: ["tls.example.test"]
  rules:
  - backendRefs:
    - {name: web, port: 80, weight: 90}
    - {name: web-v2, port: 80, weight: 10}
EOF`],
      ['', 'Test through the HTTPS port of the lab controller. --resolve sends the name to the node, so the certificate matches.', sh`NODE_IP=$(kubectl get node w1 -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
curl -sk -o /dev/null -w '%{http_code}\n' --resolve "tls.example.test:30443:$NODE_IP" https://tls.example.test:30443/`, '200'],
      ['', 'Clean up.', sh`kubectl delete httproute split -n lab
kubectl delete gateway tls-gateway -n lab
kubectl delete ingress web-tls -n lab
kubectl delete svc,deploy web-v2 -n lab
kubectl delete secret web-tls -n lab
rm -f tls.key tls.crt`]
    ],
    asks: [
      ['Redirect HTTP to HTTPS with a route.', 'rules:\n- filters:\n  - type: RequestRedirect\n    requestRedirect: {scheme: https, statusCode: 301}'],
      ['Send requests with the header version: v2 to web-v2.', 'rules:\n- matches:\n  - headers: [{name: version, value: v2}]\n  backendRefs: [{name: web-v2, port: 80}]\n- backendRefs: [{name: web, port: 80}]'],
      ['Which certificate does the server present?', "openssl s_client -connect $NODE_IP:30443 -servername tls.example.test </dev/null 2>/dev/null | openssl x509 -noout -subject -enddate"]
    ],
    faults: [
      ['The browser or curl shows a default certificate', 'The Secret is missing or in another namespace, or the host is not under spec.tls.'],
      ['Listener condition ResolvedRefs=False, InvalidCertificateRef', 'Wrong secret name or type.']
    ],
    docs: [['Ingress: TLS', 'concepts/services-networking/ingress/#tls'], ['Gateway API: TLS', 'https://gateway-api.sigs.k8s.io/guides/user-guides/tls/'], ['Gateway API: traffic splitting', 'https://gateway-api.sigs.k8s.io/guides/user-guides/traffic-splitting/']]
  }
});
