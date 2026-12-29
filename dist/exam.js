// Each case has a domain, assignment, two separately assessable outcomes,
// verification commands and any resources needed before the clock starts.
const examCases = [
  [0, "Observability team access", "Create a ServiceAccount named viewer in the task namespace and grant it permission to read Pods there. The team needs only get, list, and watch. Name both the Role and the RoleBinding view-pods.", "The viewer ServiceAccount, the view-pods Role (get, list, watch on Pods), and the view-pods RoleBinding exist in the task namespace.", "The viewer identity can list and watch Pods. A request to delete a Pod is denied.", "kubectl get sa viewer; kubectl describe role,rolebinding view-pods\nkubectl auth can-i list pods --as=system:serviceaccount:$NS:viewer -n \"$NS\"\nkubectl auth can-i delete pods --as=system:serviceaccount:$NS:viewer -n \"$NS\""],
  [0, "Staging overlay", "The task directory contains a Kustomize base. Create a staging overlay that uses this base. Rename the api Deployment to staging-api and set its replica count to two. Apply the overlay in the task namespace.", "kubectl kustomize staging renders a Deployment named staging-api with two replicas.", "The staging-api Deployment has two Ready replicas in the task namespace.", "kubectl kustomize staging\nkubectl get deployment staging-api", "base"],
  [0, "Helm component release", "Install the local chart in ./agent as a release named telemetry in the task namespace. Set the interval value to the string 30s. Verify that the rendered resources exist in the cluster.", "The telemetry release has status deployed in the task namespace.", "The interval key in the telemetry-config ConfigMap contains 30s.", "helm status telemetry -n \"$NS\"\nkubectl get cm telemetry-config -o jsonpath=\"{.data.interval}\"", "chart"],
  [0, "Node runtime inventory", "Create runtime.tsv in the task directory. Query the cluster API and write one line per node in the format NAME<TAB>CONTAINER_RUNTIME_VERSION. Sort the rows by node name.", "Every node appears exactly once, in order by node name.", "The second column matches status.nodeInfo.containerRuntimeVersion for each node.", "cat -T runtime.tsv\nkubectl get nodes --sort-by=.metadata.name -o custom-columns=NODE:.metadata.name,RUNTIME:.status.nodeInfo.containerRuntimeVersion"],
  [0, "Kubeadm bootstrap plan", "Create kubeadm.yaml for a new cluster in the task directory. Use a kubeadm configuration API version supported by the local binary. Set controlPlaneEndpoint to api.cka.test:6443 and podSubnet to 10.244.0.0/16. Validate the configuration offline to complete the task.", "The ClusterConfiguration document contains the requested endpoint and CIDR.", "kubeadm config validate accepts the file.", "cat kubeadm.yaml\nkubeadm config validate --config kubeadm.yaml"],
  [0, "Custom resource discovery", "The lab setup script installed a namespaced CRD for widgets. Find its API group and a served version for this session. Create a Widget named sample with spec.size set to the integer 3.", "The sample Widget exists in the task namespace and uses the lab API group and version.", "The value of spec.size is the integer 3.", "kubectl api-resources | grep widgets\nkubectl get widgets.$GROUP sample -o yaml", "crd"],
  [1, "Application configuration", "The api Deployment is already running. Create a ConfigMap named app-config with MODE=exam. Use configMapKeyRef to expose that key as the MODE environment variable. Keep the current application image.", "The Pod template references the MODE key in app-config.", "The rollout completes and the application reads MODE=exam.", "kubectl get deploy api -o yaml\nkubectl exec deploy/api -- printenv MODE", "api"],
  [1, "API autoscaling", "Set a CPU request of 100m on the web container in the existing api Deployment. Create an HPA named api with a target average CPU utilization of 60%, a minimum of two replicas, and a maximum of six.", "The web container requests 100m of CPU.", "The HPA targets the api Deployment, scales between two and six replicas, and targets 60% CPU utilization.", "kubectl get deploy api -o yaml\nkubectl describe hpa api", "api"],
  [1, "Application readiness", "Run two replicas of api. Configure an HTTP readinessProbe for / on port 80 and set periodSeconds to 5. Verify that both replicas are ready to receive traffic.", "The probe in the Pod template uses the requested path, port, and period.", "The Deployment has two Ready replicas.", "kubectl get deploy api -o yaml\nkubectl get deploy api", "api"],
  [1, "Workload placement", "Choose a Ready, schedulable node. Create a Pod named pinned using nginx:stable-alpine. Use required node affinity to match the value of the node's kubernetes.io/hostname label.", "The Pod declares requiredDuringSchedulingIgnoredDuringExecution for the selected hostname.", "The Pod is Running on the selected node.", "kubectl get pod pinned -o yaml\nkubectl get pod pinned -o wide"],
  [2, "Expose a Service", "Expose the api Deployment through a NodePort Service named public-api. Accept requests on Service port 8080 and forward them to port 80. Let Kubernetes assign the nodePort.", "The Service type is NodePort and port 8080 maps to target port 80.", "The EndpointSlice has a ready backend and an in-cluster client receives HTTP 200.", "kubectl get svc public-api -o yaml\nkubectl get endpointslice -l kubernetes.io/service-name=public-api\nkubectl exec client -- wget -S -O /dev/null http://public-api:8080", "api client"],
  [2, "Backend isolation", "Protect Pods labeled app=api with a NetworkPolicy named backend-in. Allow inbound TCP traffic on port 80 only from Pods labeled role=client in the task namespace. Test with the provided client and guest Pods.", "The policy selects the requested Pods and restricts the source namespace, protocol, and port as specified.", "After the policy takes effect, HTTP from client succeeds and HTTP from guest fails.", "kubectl describe netpol backend-in\nkubectl exec client -- wget -T 3 -qO- http://api\nkubectl exec guest -- wget -T 3 -qO- http://api", "api svc client guest"],
  [2, "HTTP routing with Ingress", "Create an Ingress named api-ingress using the active IngressClass lab. Route host api.cka.test and path / with path type Prefix to the api Service on port 80.", "The Ingress specifies the requested class, host, path, and path type.", "The controller returns a backend response to a request with the Host header api.cka.test.", "kubectl describe ingress api-ingress\ncurl -H \"Host: api.cka.test\" http://<listener-address>/", "api svc"],
  [2, "Gateway API routing", "Use the accepted GatewayClass named lab. Create a Gateway named edge with an HTTP listener on port 80. Create an HTTPRoute named api for host edge.cka.test that sends traffic to the api Service on port 80.", "The edge Gateway has a True Programmed condition and the requested listener.", "The HTTPRoute attaches to edge and its parent status shows both Accepted and ResolvedRefs as True.", "kubectl describe gateway edge\nkubectl describe httproute api", "api svc"],
  [2, "Service DNS lookup", "The api Service is available in the task namespace. From the client Pod, resolve api.<namespace>.svc and make an HTTP request to that name. Save the nslookup output in dns.txt and the HTTP response body in response.txt in the task directory.", "dns.txt shows that the Service name resolves to the correct ClusterIP.", "response.txt contains the application response obtained through that DNS name.", "kubectl get svc api -o wide\ncat dns.txt response.txt", "api svc client"],
  [3, "Dynamic volume provisioning", "Request 128Mi of storage with a PVC named data, the ReadWriteOnce access mode, and the default StorageClass. Mount the claim at /data in a Pod named writer. Write cka-ready to /data/check.", "The PVC is Bound and the writer Pod mounts it at /data.", "The container can read /data/check and the file contains cka-ready.", "kubectl get pvc data; kubectl describe pod writer\nkubectl exec writer -- cat /data/check"],
  [3, "Storage retention policy", "Copy the default StorageClass configuration into a new class named retain-<namespace>. Use the same provisioner and driver parameters. Set the reclaim policy to Retain and volumeBindingMode to WaitForFirstConsumer. Keep the original class as the default.", "The new class uses the original provisioner and driver parameters. Only the original class is marked as default.", "The reclaim policy and volume binding mode match the requested settings.", "kubectl get sc\nkubectl get sc retain-$NS -o yaml"],
  [3, "Share temporary storage between containers", "Create a Pod named shared with two containers named writer and reader, both using busybox:1.36. Mount a shared emptyDir at /shared. Have writer create /shared/probe containing ready. Keep both containers running for inspection.", "Both containers are Running and mount the same emptyDir.", "Running cat /shared/probe in reader prints ready.", "kubectl get pod shared -o yaml\nkubectl exec shared -c reader -- cat /shared/probe"],
  [4, "Service with no backends", "The api Service cannot serve traffic even though the Deployment is healthy. Diagnose the failure and restore traffic while keeping the existing Service and Pod labels.", "The api Service selects the correct Deployment backends.", "An HTTP request from the client Pod to http://api succeeds.", "kubectl get endpointslice -l kubernetes.io/service-name=api\nkubectl exec client -- wget -qO- http://api", "api badselector client"],
  [4, "Stalled rollout", "The api Deployment cannot produce a Ready replica. Inspect events and fix the cause in the Pod template. Use the nginx:stable-alpine image and keep the current replica count.", "The Pod template uses the requested image.", "The rollout completes and the Ready replica count matches the Deployment spec.", "kubectl get deploy api -o yaml\nkubectl rollout status deploy/api --timeout=30s", "badimage"],
  [4, "Unschedulable Pod", "The api Deployment has a Pending Pod because of an incorrect placement constraint. Restore scheduling without changing any node labels or taints. Make one replica available.", "The workload's scheduling constraint allows its Pod to be scheduled.", "The Deployment is Available and its Pod is scheduled on a Ready node.", "kubectl get deploy api -o yaml\nkubectl get pods -o wide", "badschedule"],
  [4, "Readiness probe failure", "The web process is running, but its backend never becomes Ready. Diagnose the api Pod. Keep the HTTP readinessProbe and point it to a healthy endpoint served by the image.", "The HTTP readiness probe is enabled and succeeds against the web backend.", "The EndpointSlice for the api Service shows an endpoint with ready=true.", "kubectl describe pods -l app=api\nkubectl get endpointslice -l kubernetes.io/service-name=api -o yaml", "badprobe svc"],
  [4, "Repeated container restarts", "The api Deployment keeps restarting. Capture the logs from the previous container instance in previous.log. Restore the image's default command so the rollout can complete.", "previous.log contains the failure message from the previous container instance.", "The web container runs the image's default process and the Deployment is Available.", "cat previous.log\nkubectl get deploy api -o yaml\nkubectl rollout status deploy/api --timeout=30s", "badcmd"],
  [4, "Missing startup configuration", "The api Deployment cannot start its container because a referenced configuration is missing. Find the object name and key in the Pod spec. Supply the value production while preserving the Deployment.", "The ConfigMap name and key satisfy the workload's existing reference.", "The Pod is Ready and the MODE environment variable in the container is set to production.", "kubectl get cm -o yaml\nkubectl exec deploy/api -- printenv MODE", "badconfig"],
  [4, "Incorrect backend port", "DNS and the EndpointSlice for the api Service are available, but requests from client fail. Fix the Service port mapping. Keep the public port at 8080 and preserve the application configuration.", "The Service accepts requests on port 8080 and forwards them to the correct listener.", "The client receives HTTP 200 from http://api:8080.", "kubectl describe svc api\nkubectl exec client -- wget -S -O /dev/null http://api:8080", "api badport client"]
];

const allocation = [5,3,4,2,6];
function shuffleExam(items) {
  const result = [...items];
  for (let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
function prepareExam() {
  if (state.exam) return;
  const nodes=!!document.querySelector('#hasnodes')?.checked;
  const weak=!!document.querySelector('#weakspots')?.checked;
  // both tasks break the kubelet of the same worker, so one session gets at most one of them
  const kubeletTasks=['Worker not Ready','Kubelet that keeps restarting'];
  const leaveOut=(typeof drawTasks==='function'?drawTasks(kubeletTasks.map(t=>({row:[4,t]})),2,weak):shuffleExam(kubeletTasks.map(t=>({row:[4,t]}))))[1].row[1];
  const groups=allocation.flatMap((count,g)=>{
    const pool=examCases.map((row,id)=>({row,id})).filter(x=>x.row[0]===g&&(nodes||!examNeedsNode(x.row[1]))&&x.row[1]!==leaveOut);
    return (typeof drawTasks==='function'?drawTasks(pool,count,weak):shuffleExam(pool).slice(0,count)).map(x=>x.id);
  });
  state.exam={key:'cka-'+crypto.randomUUID().slice(0,8),order:shuffleExam(groups),phase:'prep',at:0,flags:{},completed:{},grades:{},nodes};
  save(); render();
}
function examNamespace(e,i) {return e.key+'-q'+String(i+1).padStart(2,'0')}
function fixtureScript(e) {
  const lines=['#!/usr/bin/env bash','# shellcheck disable=SC2034  # CP and W are used only by node-level task fixtures','set -euo pipefail','CTX="${1:?Pass the lab cluster context as the first argument}"','CP="${2:-}"; W="${3:-}"  # optional ssh commands for the control-plane and a worker, e.g. "ssh cp1"','k() { kubectl --context "$CTX" "$@"; }','k cluster-info >/dev/null','mkdir -p '+e.key,'cd '+e.key];
  e.order.forEach((id,i)=>{
    const ns=examNamespace(e,i), parts=(examCases[id][6]||'').split(' ');
    lines.push('NS='+ns,'mkdir -p "$NS"','cd "$NS"','if k get ns "$NS" >/dev/null 2>&1; then','  test "$(k get ns "$NS" -o jsonpath=\'{.metadata.labels.kubelab-session}\')" = '+e.key+' || { echo "Namespace is already in use" >&2; exit 1; }','else','  k create namespace "$NS"','  k label namespace "$NS" kubelab-session='+e.key,'fi');
    if(parts.some(p=>['api','badimage','badschedule','badcmd','badconfig','badprobe','denyall'].includes(p))){
      const container={name:'web',image:parts.includes('badimage')?'nginx:cka-tag-missing':'nginx:stable-alpine',ports:[{containerPort:80}]};
      const spec={containers:[container]};
      if(parts.includes('badschedule'))spec.nodeSelector={'cka-lab-unavailable':'true'};
      if(parts.includes('badcmd'))container.command=['sh','-c','echo startup-failed; exit 1'];
      if(parts.includes('badconfig'))container.env=[{name:'MODE',valueFrom:{configMapKeyRef:{name:'runtime-config',key:'mode'}}}];
      if(parts.includes('badprobe'))container.readinessProbe={httpGet:{path:'/invalid-check-cka',port:80},periodSeconds:3};
      const dep={apiVersion:'apps/v1',kind:'Deployment',metadata:{name:'api'},spec:{replicas:1,selector:{matchLabels:{app:'api'}},template:{metadata:{labels:{app:'api'}},spec}}};
      lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'",JSON.stringify(dep),'RESOURCE');
    }
    if(parts.some(p=>['svc','badselector','badport','denyall'].includes(p))){
      const svc={apiVersion:'v1',kind:'Service',metadata:{name:'api'},spec:{selector:{app:parts.includes('badselector')?'retired':'api'},ports:[{port:parts.includes('badport')?8080:80,targetPort:parts.includes('badport')?9000:80}]}};
      lines.push("k -n \"$NS\" apply -f - <<'RESOURCE'",JSON.stringify(svc),'RESOURCE');
    }
    for(const name of ['guest','client'].filter(p=>parts.includes(p)||(p==='client'&&parts.includes('denyall')))){
      lines.push('k -n "$NS" run '+name+' --image=busybox:1.36 --labels=role='+name+' --restart=Never --dry-run=client -o yaml --command -- sleep 86400 | k -n "$NS" apply -f -');
    }
    if(parts.includes('base'))lines.push('mkdir -p base','k create deployment api --image=nginx:stable-alpine --dry-run=client -o yaml > base/api.yaml',"printf 'resources: [api.yaml]\\n' > base/kustomization.yaml");
    if(parts.includes('chart'))lines.push('mkdir -p agent/templates',"printf 'apiVersion: v2\\nname: agent\\nversion: 0.1.0\\n' > agent/Chart.yaml","printf 'interval: 60s\\n' > agent/values.yaml","cat > agent/templates/config.yaml <<'CHART'",'apiVersion: v1','kind: ConfigMap','metadata:','  name: {{ .Release.Name }}-config','data:','  interval: {{ .Values.interval | quote }}','CHART');
    if(parts.includes('crd')){
      const group=e.key+'.lab.example';
      const crd={apiVersion:'apiextensions.k8s.io/v1',kind:'CustomResourceDefinition',metadata:{name:'widgets.'+group},spec:{group,scope:'Namespaced',names:{plural:'widgets',singular:'widget',kind:'Widget'},versions:[{name:'v1',served:true,storage:true,schema:{openAPIV3Schema:{type:'object',properties:{spec:{type:'object',properties:{size:{type:'integer'}}}}}}}]}};
      lines.push("k apply -f - <<'RESOURCE'",JSON.stringify(crd),'RESOURCE','k wait --for=condition=Established crd/widgets.'+group+' --timeout=60s');
    }
    for(const part of parts)if(fixtureExtra[part])fixtureExtra[part](lines,e,ns);
    lines.push('cd ..');
  });
  lines.push('echo "Setup complete for '+e.key+'."');
  return lines.join('\n')+'\n';
}
function downloadSetup() {
  const url=URL.createObjectURL(new Blob([fixtureScript(state.exam)],{type:'text/plain'}));
  const a=document.createElement('a');a.href=url;a.download=state.exam.key+'-setup.sh';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function beginExam(){
  const e=state.exam;
  if(e.phase!=='prep')return;
  e.phase='active';e.end=Date.now()+7200000;save();render();
}
function lockExam(reason){
  const e=state.exam;
  if(e?.phase!=='active')return;
  e.phase='review';e.reason=reason;e.at=0;save();if(dlg.open)dlg.close();render();
}
function discardExam(){
  modal('<h2>Discard this exam?</h2><p>The prepared exam package and its setup script are discarded. Namespaces you already created in your cluster are not removed.</p><button class="primary" onclick="delete state.exam;save();dlg.close();render()">Discard exam</button> <button onclick="dlg.close()">Keep it</button>');
}
function cleanupScript(e){
  const lines=['kubectl delete namespace -l kubelab-session='+e.key];
  e.order.forEach((id,i)=>{if(examCases[id][1]==='Storage retention policy')lines.push('kubectl delete storageclass retain-'+examNamespace(e,i)+' --ignore-not-found')});
  if(e.order.some(id=>examCases[id][1]==='Custom resource discovery'))lines.push('kubectl delete crd widgets.'+e.key+'.lab.example --ignore-not-found');
  for(const extra of cleanupExtra(e))lines.push(extra);
  lines.push('rm -rf "$LAB_ROOT/'+e.key+'"');
  return lines.join('\n');
}
function submitExam(){
  modal('<h2>Submit your exam?</h2><p>'+Object.values(state.exam.completed).filter(Boolean).length+' of '+state.exam.order.length+' tasks marked complete. Submit to review your results.</p><button class="primary" onclick="lockExam(\'Submitted\')">Submit exam</button> <button onclick="dlg.close()">Keep working</button>');
}
function examTick(){
  const e=state.exam;
  if(e?.phase!=='active')return;
  const remaining=Math.ceil((e.end-Date.now())/1000);
  if(remaining<=0){timeUp('Full exam time expired');lockExam('Time expired');return}if((remaining===600||remaining===60)&&e.warned!==remaining){e.warned=remaining;announce(remaining===600?'10 minutes remaining':'1 minute remaining')}
  if($('#examclock'))$('#examclock').textContent=fmt(remaining);
}
function stepExam(at){state.exam.at=at;save();render()}
function examToggle(field){
  const e=state.exam;
  if(Date.now()>=e.end){examTick();return}
  e[field][e.at]=!e[field][e.at];save();render();
}
function gradeExam(part,checked){
  const e=state.exam;e.grades[e.at+'-'+part]=checked;save();
}
function examPoints(e) {
  // Each domain keeps its official weight; tasks inside a domain share it in proportion to their difficulty weight.
  const sums=allocation.map(()=>0);
  e.order.forEach(id=>{sums[examCases[id][0]]+=examWeight(examCases[id][1])});
  return e.order.map(id=>{const g=examCases[id][0];return domains[g][1]*examWeight(examCases[id][1])/sums[g]});
}
function archiveExam(){
  const e=state.exam, max=examPoints(e);
  const breakdown=allocation.map((count,g)=>({passed:0,total:e.order.filter(id=>examCases[id][0]===g).length,points:0,max:domains[g][1]}));
  const results=e.order.map((id,i)=>{
    const points=Math.round(max[i]*((e.grades[i+'-0']?0.4:0)+(e.grades[i+'-1']?0.6:0))*100)/100;
    const group=breakdown[examCases[id][0]];group.points+=points;if(points>=max[i]-0.001)group.passed++;
    return {id,points,max:Math.round(max[i]*100)/100};
  });
  const score=Math.round(results.reduce((sum,x)=>sum+x.points,0));
  state.history.unshift({date:new Date().toISOString(),duration:120,count:results.filter(x=>x.points>=x.max-0.001).length,total:results.length,score,breakdown,results,reason:e.reason});
  delete state.exam;save();if(typeof activity==='function')activity();go(5);
}
function examView(){
  const e=state.exam;
  if(e.phase==='prep'){
    const need=(title)=>e.order.some(id=>examCases[id][1]===title);
    const req=['kubectl, Bash, and permission to create namespaces and lab resources'];
    if(need('Helm component release')||need('Helm upgrade and rollback'))req.push('Helm 3 or 4');
    if(e.nodes)req.push('ssh and sudo access to a control-plane node and a worker (kubeadm cluster) for the node-level tasks');
    if(need('etcd backup and restore'))req.push('etcdctl and etcdutl on the control-plane node');
    if(need('Container runtime package and kernel settings'))req.push('The worker can download from github.com (the task script fetches the cri-dockerd package)');
    if(need('Busiest Pod'))req.push('Metrics Server');
    if(need('Drain a node')||need('Taint and tolerate'))req.push('At least two schedulable worker nodes');
    if(need('Egress policy')||need('Policy blocks the backend'))req.push('A CNI plugin that enforces NetworkPolicy (egress and ingress)');
    if(need('Kubeadm bootstrap plan'))req.push('A local kubeadm binary');
    if(need('Custom resource discovery'))req.push('Permission to create CRDs');
    if(need('Backend isolation'))req.push('A CNI plugin that enforces NetworkPolicy');
    if(need('TLS for an Ingress'))req.push('openssl, for the practice certificate');
    if(need('HTTP routing with Ingress')||need('TLS for an Ingress'))req.push('A running Ingress controller with an IngressClass named lab');
    if(need('Gateway API routing')||need('Weighted traffic split'))req.push('Gateway API and a controller with a GatewayClass named lab');
    if(e.order.some(id=>['Dynamic volume provisioning','Storage retention policy'].includes(examCases[id][1])))req.push('A default StorageClass with an active provisioner');
    if(need('Storage retention policy'))req.push('Permission to create StorageClasses');
    return '<section class="panel"><h2>Prepare your exam</h2><p>Use a practice cluster. The setup script creates a separate namespace and starter files for each task. Run it from your working directory before starting the timer.</p><h3>Requirements for this exam</h3><ul>'+req.map(x=>'<li>'+x+'</li>').join('')+'</ul><button onclick="downloadSetup()">Download setup script</button><pre>bash '+e.key+'-setup.sh LAB_CONTEXT_NAME'+(e.nodes?" 'ssh CONTROL_PLANE' 'ssh WORKER'":'')+'</pre><p>After setup, switch your terminal to the lab context with <code>kubectl config use-context LAB_CONTEXT_NAME</code>. From the directory where you ran the script, set <code>export LAB_ROOT="$PWD"</code>. Once started, the timer runs continuously for 120 minutes. This browser saves your session.</p><div class="tools"><button class="primary" onclick="beginExam()">Start exam</button><button onclick="discardExam()">Discard exam</button></div></section>';
  }
  const review=e.phase==='review', i=e.at, row=examCases[e.order[i]], ns=examNamespace(e,i);
  const navigate=e.order.map((id,j)=>'<button type="button" class="qnum '+(j===i?'selected ':'')+(e.flags[j]?'flagged ':'')+(e.completed[j]?'answered':'')+'" aria-label="Task '+(j+1)+(e.flags[j]?', flagged':'')+(e.completed[j]?', complete':'')+'"'+(j===i?' aria-current="step"':'')+' onclick="stepExam('+j+')">'+(j+1)+(e.flags[j]?' ⚑':e.completed[j]?' ✓':'')+'</button>').join('');
  const setup='export NS='+ns+'\nkubectl config set-context --current --namespace="$NS"\ncd "$LAB_ROOT/'+e.key+'/'+ns+'"';
  const qualify=value=>value.replaceAll('api.cka.test',ns+'.cka.test').replaceAll('edge.cka.test',ns+'.cka.test').replaceAll('<ns>',ns);
  const taskText=row[1]==='Kubeadm bootstrap plan'?row[2]:qualify(row[2]);
  const pts=examPoints(e)[i];
  const grade=review?(i===0?'<div class="panel"><h3>Machine grading</h3><p>Download the check script, run it from the directory where setup ran, and paste its <code>RESULT_JSON</code> line. Outcomes marked SKIP need ssh arguments or a manual check. You can still change any box afterwards.</p><pre>bash '+e.key+'-check.sh LAB_CONTEXT_NAME'+(e.nodes?" 'ssh CONTROL_PLANE' 'ssh WORKER'":'')+'</pre><div class="tools"><button onclick="downloadGrader()">Download check script</button></div><textarea id="grades" placeholder="RESULT_JSON={...}" style="width:100%;height:70px"></textarea><button onclick="applyGrades()">Apply results</button></div>':'')+'<h3>Rubric</h3><p>Check the resources in the task namespace and the files in its working directory. The script covers what it can; select the outcomes you achieved when the exam ended.</p><pre>'+esc(qualify(row[5]).replaceAll('$GROUP',e.key+'.lab.example'))+'</pre>'+[0,1].map(n=>'<label class="check"><input type="checkbox" onchange="gradeExam('+n+',this.checked)" '+(e.grades[i+'-'+n]?'checked':'')+'> '+esc(qualify(row[3+n]))+' <b>('+(pts*[0.4,0.6][n]).toFixed(1)+' points)</b></label>').join('')+(typeof debriefHtml==='function'?debriefHtml(row[1],ns):''):'<div class="tools"><button onclick="examToggle(\'completed\')">'+(e.completed[i]?'✓ Complete':'Mark complete')+'</button><button onclick="examToggle(\'flags\')">'+(e.flags[i]?'⚑ Flagged':'⚐ Flag for review')+'</button></div>';
  const cleanup=review?'<h3>Clean up your lab</h3><p>Run these after you finish grading. Retained PersistentVolumes created by the storage task may remain; list them with <code>kubectl get pv</code> and delete any whose claim was in a task namespace.</p><pre>'+esc(cleanupScript(e))+'</pre>':'';
  const finalAction=review?'<button class="primary" onclick="archiveExam()">Save self-assessment score</button>':'<button onclick="submitExam()">Submit exam</button>';
  return '<section class="panel"><div class="head"><h2>'+(review?'Review · '+esc(({Dikumpulkan:'Submitted','Waktu habis':'Time expired'})[e.reason] || e.reason):'Full CKA mock exam')+'</h2>'+(review?'':'<strong id="examclock" class="examtime" role="timer" aria-label="Exam time remaining"></strong>')+'</div><div class="questiongrid">'+navigate+'</div><p class="sub">✓ Complete &nbsp; ⚑ Flagged for review</p><div class="ey">TASK '+(i+1)+' / '+e.order.length+' &nbsp; · &nbsp; '+pts.toFixed(1)+' POINTS'+(examNeedsNode(row[1])?' &nbsp; · &nbsp; NODE ACCESS':'')+'</div><h2>'+esc(row[1])+'</h2><p>'+esc(taskText)+'</p><pre>'+esc(setup)+'</pre>'+(review?'':'<p class="sub">These lines take you to the task. In the real exam the same place holds an <code>ssh</code> command to the host of the task, and you type <code>exit</code> when you are done.</p>')+grade+cleanup+'<div class="tools examfoot"><button '+(!i?'disabled':'')+' onclick="stepExam('+(i-1)+')">Previous</button><button '+(i===e.order.length-1?'disabled':'')+' onclick="stepExam('+(i+1)+')">Next</button>'+finalAction+'</div></section>';
}
