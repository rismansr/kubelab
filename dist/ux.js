// UX layer shared by every page: safe storage, banner, header chips, global search, copy buttons, timer cue.
// Loaded before app.js; everything here runs from event handlers or render(), after app.js has defined its globals.
const store={ok:true,damaged:false,raw:'',asked:false,dismissed:false,resetting:false};
const uiGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},uiSet=(k,v)=>{if(store.resetting)return;try{localStorage.setItem(k,v)}catch(e){}};
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);

// ---- Storage: a blocked or damaged kube.study.v1 must never blank the app (audit E1)
function loadState(){
  let raw=null;
  try{raw=localStorage.getItem('kube.study.v1')}catch(e){store.ok=false;return {}}
  if(!raw)return {};
  try{const v=JSON.parse(raw);if(isObj(v))return v}catch(e){}
  store.damaged=true;store.raw=raw;
  try{localStorage.setItem('kube.study.v1.bak',raw)}catch(e){}
  return {};
}
function cleanState(s){
  for(const k of ['levels','edits','yaml'])if(!isObj(s[k]))s[k]={};
  s.history=Array.isArray(s.history)?s.history.filter(isObj):[];
  const t=s.timer;if(!isObj(t)||!Number.isFinite(t.min)||!Number.isFinite(t.left)||!Number.isFinite(t.end||0))s.timer={left:1500,min:25,end:0};
  if(s.sim&&(!isObj(s.sim)||!Array.isArray(s.sim.ids)||!isObj(s.sim.checks)||!Number.isFinite(s.sim.end)||!s.sim.ids.every(i=>typeof i==='string')))delete s.sim;
  return s;
}
function persist(state){
  if(store.resetting)return;
  try{
    localStorage.setItem('kube.study.v1',JSON.stringify(state));
    if(!store.ok){store.ok=true;storeBanner()}
    // ask the browser not to evict the data, once there is something worth keeping (best effort, no prompt in Chromium)
    if(!store.asked&&navigator.storage&&navigator.storage.persist&&(Object.keys(state.levels).length||state.history.length)){store.asked=true;navigator.storage.persist().catch(()=>{})}
  }catch(e){if(store.ok){store.ok=false;storeBanner()}}
}
// ---- Reset all data: every key this app owns starts with "kube." (kube.study.v1, its .bak copy, kube.ui.*)
function ownKeys(){const ks=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('kube.')===0)ks.push(k)}}catch(e){}return ks}
function resetAll(){
  try{localStorage.length}catch(e){notice('Nothing to erase','Your browser blocks site storage for KubeLab, so no data was saved and there is nothing to erase.');return}
  store.resetting=true;                      // nothing may write the old state back while we leave
  let failed=false;
  try{ownKeys().forEach(k=>localStorage.removeItem(k))}catch(e){failed=true}
  if(failed||ownKeys().length){store.resetting=false;notice('Could not erase everything','Your browser refused to delete some saved data. Clear site data for this site in the browser settings instead.');return}
  try{sessionStorage.setItem('kube.reset','1')}catch(e){}
  history.replaceState(null,'',location.pathname+location.search);location.reload();
}
// another tab erased the data: leave this tab's in-memory copy behind instead of writing it back
window.addEventListener('storage',e=>{if(!store.resetting&&(e.key===null||(e.key==='kube.study.v1'||e.key==='kube.quiz.v1')&&e.newValue===null)){store.resetting=true;location.reload()}});
function downloadRaw(){const url=URL.createObjectURL(new Blob([store.raw],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='kubelab-damaged-data.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function banner(html){const b=document.getElementById('banner');if(b)b.innerHTML=html?'<div class="bn">'+html+'</div>':''}
function storeBanner(){
  if(!store.ok)banner('<p><strong>Progress cannot be saved in this browser.</strong> Storage is blocked or full, so what you do now is lost when you close this tab. Allow site data for this site, or export your progress before you leave.</p><button onclick="exportProgress()">Export progress</button>');
  else if(store.damaged&&!store.dismissed)banner('<p><strong>Your saved data in this browser could not be read.</strong> KubeLab started empty and kept a copy of the damaged data.</p><button onclick="downloadRaw()">Download the damaged data</button><button onclick="store.dismissed=true;storeBanner()">Dismiss</button>');
  else banner('');
}

// ---- Dates and ages (one format everywhere: 8 Dec 2026)
const fmtDate=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const fmtStamp=d=>fmtDate(d)+', '+new Date(d).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const daysSince=ts=>Math.max(0,Math.floor((Date.now()-new Date(ts).getTime())/864e5));
const ago=ts=>{const n=daysSince(ts);return n===0?'today':n===1?'yesterday':n+' days ago'};
function hms(s){const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60,p=n=>String(n).padStart(2,'0');return h?h+':'+p(m)+':'+p(x):p(m)+':'+p(x)}

// ---- Timer cue: a short beep, a vibration and a banner, because a live region alone is silent for most people
let actx=null;
function primeAudio(){try{if(!actx){const C=window.AudioContext||window.webkitAudioContext;if(C)actx=new C()}if(actx&&actx.state==='suspended')actx.resume()}catch(e){}}
function beep(){try{primeAudio();if(navigator.vibrate)navigator.vibrate([200,100,200]);if(!actx)return;const t=actx.currentTime;[0,.3,.6].forEach(d=>{const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.value=880;g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.25,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.2);o.connect(g);g.connect(actx.destination);o.start(t+d);o.stop(t+d+.22)})}catch(e){}}
function timeUp(msg){beep();announce(msg);if(store.ok&&!store.damaged)banner('<p><strong>'+esc(msg)+'.</strong></p><button onclick="banner(\'\');document.title=baseTitle">Dismiss</button>');if(document.hidden)document.title='⏰ '+msg}

// ---- Header chips: a running mock or drill is visible on every page (audit O1, O2)
function setChip(id,text){const e=document.getElementById(id);if(!e)return false;if(text){if(e.textContent!==text)e.textContent=text;e.hidden=false}else e.hidden=true;return !!text}
function chips(){
  const now=Date.now(),sim=state.sim?Math.max(0,Math.ceil((state.sim.end-now)/1000)):-1,
    ex=state.exam&&state.exam.phase==='active'?Math.max(0,Math.ceil((state.exam.end-now)/1000)):-1,dr=state.timer.end?seconds():-1;
  const a=setChip('chipsim',sim>=0&&page!==5?'Quick mock · '+(sim?hms(sim)+' left':'time is up'):''),
    b=setChip('chipexam',ex>=0&&page!==6?'Full exam · '+hms(ex)+' left':''),
    c=setChip('chiptimer',dr>=0&&page!==0?'Drill · '+hms(dr):'');
  const bar=document.getElementById('chipbar');if(bar)bar.hidden=!(a||b||c);
  document.querySelectorAll('[data-clock=sim]').forEach(e=>{const t=sim>0?hms(sim):'time is up';if(e.textContent!==t)e.textContent=t});
  document.querySelectorAll('[data-clock=exam]').forEach(e=>{const t=ex>0?hms(ex):'time is up';if(e.textContent!==t)e.textContent=t});
}

// ---- Copy buttons on every code block (audit L1, R1, Y1)
async function copyText(text,btn){
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true}catch(e){
    const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';
    (dlg.open?dlg:document.body).appendChild(ta);ta.select();try{ok=document.execCommand('copy')}catch(_){}ta.remove();btn.focus({preventScroll:true});
  }
  btn.textContent=ok?'Copied':'Copy failed';announce(ok?'Copied to clipboard':'Copy failed. Select the text and copy it by hand.');
  clearTimeout(btn._t);btn._t=setTimeout(()=>{btn.textContent='Copy'},1800);
}
function addCopy(root){
  (root||document).querySelectorAll('pre').forEach(pre=>{
    if(pre.parentNode.classList.contains('codebox'))return;
    const w=document.createElement('div'),b=document.createElement('button');
    w.className='codebox';pre.parentNode.insertBefore(w,pre);w.appendChild(pre);
    b.type='button';b.className='copybtn';b.textContent='Copy';b.setAttribute('aria-label','Copy this code block');b.onclick=()=>copyText(pre.textContent,b);w.appendChild(b);
  });
}

// ---- Global search (audit N7): lessons, commands, YAML, concepts, pages and mock tasks, with synonyms
const SYN={backup:['snapshot'],restore:['snapshot'],pvc:['persistentvolumeclaim','persistent volume claim'],pv:['persistentvolume','persistent volume'],np:['networkpolicy','network polic'],netpol:['networkpolicy'],svc:['service'],hpa:['horizontalpodautoscaler','autoscal'],sa:['serviceaccount','service account'],ns:['namespace'],cm:['configmap'],ds:['daemonset'],sts:['statefulset'],rs:['replicaset'],deploy:['deployment'],ing:['ingress'],crd:['customresourcedefinition','custom resource'],cert:['certificate'],certs:['certificate'],pdb:['poddisruptionbudget','disruption budget'],sc:['storageclass'],rollback:['rollout undo','undo'],top:['metrics'],cordon:['drain'],drain:['cordon'],crashloop:['crashloopbackoff'],oom:['oomkilled'],dns:['coredns'],cni:['calico','pod network'],gw:['gateway'],ctl:['kubectl'],lb:['loadbalancer'],probe:['liveness','readiness']};
const qtok=q=>String(q).toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean),
  alts=t=>{const a=[t];if(t.length>3&&t.endsWith('s'))a.push(t.slice(0,-1));return a.concat(SYN[t]||[])},
  matchAll=(tokens,hay)=>tokens.every(t=>alts(t).some(a=>hay.includes(a)));
const topicHay=t=>(data(t).join(' ')+' '+domains[t.g][0]+' '+guideText(t.id)).toLowerCase().replace(/[-_]/g,' ');
let sIdx=null,sHits=[],sAct=-1;
function buildIndex(){
  const lessons=[],cmds=[],yaml=[],cons=[],pg=[],tasks=[],low=s=>s.toLowerCase().replace(/[-_]/g,' '),
    errs=errorGuide.map(e=>({k:'error',t:e.title,s:'Error lookup',id:e.id,h:low(e.title+' error'),b:low(e.cause)})),
    terms=glossary.map(([t,d])=>({k:'term',t,s:'Glossary',h:low(t),b:low(d)}));
  topics.forEach(t=>{
    const v=data(t),title=v[0],dom=domains[t.g][0];
    lessons.push({k:'lesson',t:title,s:dom,id:t.id,h:(title+' '+dom).toLowerCase().replace(/[-_]/g,' '),b:low(v.slice(1).join(' ')),g:low(guideText(t.id))});
    [...new Set((v[3]+'\n'+v[5]).split('\n').map(l=>l.trim()).filter(Boolean))].forEach(l=>cmds.push({k:'cmd',t:l,s:title,id:t.id,h:(l+' '+title).toLowerCase().replace(/[-_]/g,' ')}));
  });
  yamlNames.forEach((n,i)=>yaml.push({k:'yaml',t:n,s:'YAML example',i,h:(n+' '+(yamlNotes[i]||'')).toLowerCase(),b:String(state.yaml[i]??manifests[i]).toLowerCase()}));
  conceptParts.concat(conceptObjects).forEach(id=>{const c=concepts[id];cons.push({k:'concept',t:c.name,s:'Cluster concepts · '+c.kind,id,h:(c.name+' '+c.kind).toLowerCase(),b:[c.what].concat(c.life,c.it).join(' ').toLowerCase()})});
  pages.forEach((n,i)=>pg.push({k:'page',t:n,s:'Page',n:i,h:n.toLowerCase()}));
  examCases.forEach(c=>tasks.push({k:'task',t:c[1],s:'Mock exam task · '+domains[c[0]][0],h:(c[1]+' '+domains[c[0]][0]).toLowerCase()}));
  return {lessons,cmds,yaml,cons,pg,tasks,errs,terms};
}
function runSearch(q){
  const tk=qtok(q),box=document.getElementById('gres'),inp=document.getElementById('gq');sAct=-1;sHits=[];
  if(!tk.length){box.innerHTML='';inp.removeAttribute('aria-activedescendant');return}
  const phrase=tk.join(' '),I=sIdx,pick=(arr,cap,f)=>arr.map(e=>[f(e),e]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]).slice(0,cap).map(x=>x[1]),
    rank=e=>{let s=0;if(matchAll(tk,e.h)){s+=10;if(e.h.includes(phrase))s+=10}else if(tk.some(t=>alts(t).some(a=>e.h.includes(a))))s+=1;if(e.b&&matchAll(tk,e.h+' '+e.b)){s+=1;const b=e.b.replace(/[-_]/g,' ');if(b.includes(phrase))s+=3+Math.min(4,b.split(phrase).length-1)}return s>=10||(e.b&&s>=1&&matchAll(tk,e.h+' '+e.b))?s:e.g&&matchAll(tk,e.h+' '+e.b+' '+e.g)?.5:0},
    groups=[
      ['Lessons',pick(I.lessons,6,rank)],
      ['Commands',pick(I.cmds,6,e=>matchAll(tk,e.h)?1:0)],
      ['YAML examples',pick(I.yaml,4,rank)],
      ['Cluster concepts',pick(I.cons,4,rank)],
      ['Errors',pick(I.errs,4,rank)],
      ['Glossary',pick(I.terms,3,e=>matchAll(tk,e.h)?1:0)],
      ['Pages',pick(I.pg,3,e=>matchAll(tk,e.h)?1:0)],
      ['Mock exam tasks',pick(I.tasks,3,e=>matchAll(tk,e.h)?1:0)]
    ].filter(g=>g[1].length);
  let n=0;
  box.innerHTML=groups.map(([name,list])=>'<div role="group" aria-label="'+name+'"><div class="sgrp" aria-hidden="true">'+name+'</div>'+list.map(e=>{sHits.push(e);const i=n++;return '<div role="option" id="so'+i+'" class="sopt" aria-selected="false" onclick="openHit('+i+')"><span class="st">'+(e.k==='cmd'?'<code>'+esc(e.t)+'</code>':esc(e.t))+'</span><span class="ss">'+esc(e.s)+'</span></div>'}).join('')+'</div>').join('')||'<p class="sempty">No results for “'+esc(q.trim())+'”. Try a resource (<code>pod</code>), a command (<code>kubectl drain</code>) or a topic (<code>etcd</code>).</p>';
  inp.removeAttribute('aria-activedescendant');
  const live=document.getElementById('sstat');if(live)live.textContent=n?n+' results':'No results';
}
function searchMove(d){
  if(!sHits.length)return;const inp=$('#gq');
  if(sAct>=0){const o=$('#so'+sAct);if(o)o.setAttribute('aria-selected','false')}
  sAct=(sAct+d+sHits.length)%sHits.length;const o=$('#so'+sAct);o.setAttribute('aria-selected','true');inp.setAttribute('aria-activedescendant',o.id);o.scrollIntoView({block:'nearest'});
}
function searchKey(e){
  if(e.key==='ArrowDown'){e.preventDefault();searchMove(1)}
  else if(e.key==='ArrowUp'){e.preventDefault();searchMove(sAct<0?0:-1)}
  else if(e.key==='Enter'){e.preventDefault();if(sHits.length)openHit(sAct>=0?sAct:0)}
  else if(e.key==='Escape'){e.preventDefault();dlg.close()}
}
function openHit(i){
  const h=sHits[i];if(!h)return;dlg.close();
  if(h.k==='lesson'||h.k==='cmd')topic(h.id);
  else if(h.k==='yaml'){go(3);tocGo(h.i)}
  else if(h.k==='concept'){go(7);pickConcept(h.id)}
  else if(h.k==='page')go(h.n);
  else if(h.k==='error'){lookTab='errors';errQ='';go(9);const e=$('#err-'+h.id);if(e){e.scrollIntoView({block:'start'});e.focus({preventScroll:true})}}
  else if(h.k==='term'){lookTab='glossary';glossQ=h.t;go(9)}
  else go(5);
}
function searchPage(){
  sIdx=buildIndex();sHits=[];sAct=-1;dlg.classList.add('search');
  modal('<h2 class="sr">Search KubeLab</h2><input id="gq" type="search" role="combobox" aria-expanded="true" aria-controls="gres" aria-autocomplete="list" aria-label="Search lessons, commands, YAML and concepts" placeholder="Search lessons, commands, YAML…" autocomplete="off" oninput="runSearch(this.value)" onkeydown="searchKey(event)"><div id="gres" role="listbox" aria-label="Results"></div><p class="sub shint">Try <code>etcd backup</code>, <code>kubectl drain</code>, <code>pvc</code> or <code>nodeport</code>. Arrow keys move, Enter opens, Esc closes.</p><div id="sstat" class="sr" role="status"></div>');
  $('#gq').focus();
}

// ---- Back-up reminder on Overview (audit O4)
function backupNudge(){
  const has=Object.values(state.levels).some(v=>v>0)||state.history.length||Object.keys(loadQuiz().cards).length||Object.keys(state.edits).length||Object.keys(state.yaml).length;
  if(!has)return '';
  const lb=+uiGet('kube.ui.lastBackup')||0,days=lb?daysSince(lb):0;
  if(lb&&days<14)return '';
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!navigator.standalone;
  return '<div class="callout backupnudge" role="group" aria-label="Back up your progress"><strong>'+(lb?'Your last backup was '+days+' days ago.':'Your progress is saved only in this browser.')+'</strong> '+(ios?'Safari on iPhone can erase site data after 7 days without a visit. ':'Clearing site data erases it. ')+'A file backup takes a second.<div class="tools"><button class="primary" onclick="exportProgress()">Back up now</button></div></div>';
}
