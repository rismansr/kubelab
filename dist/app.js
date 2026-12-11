const $=s=>document.querySelector(s),app=$('#app'),inside=$('#inside'),dlg=$('#dlg'),pages=['Overview','Topic map','Command reference','YAML examples','Practice lab','Mock exams','Full exam','How it works'],icons=['grid','map','terminal','file','flask','clock','file','network'],paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',map:'m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15 M15 6v15',terminal:'M3 4h18v16H3z M6 9l3 3-3 3 M12 15h5',file:'M5 2h9l5 5v15H5z M14 2v6h5 M8 13h8 M8 17h6',flask:'M9 3h6 M10 3v7L4 20h16l-6-10V3 M8 15h8',clock:'M12 3a9 9 0 1 0 .01 0 M12 6v6l4 2',cube:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',network:'M9 3h6v5H9z M12 8v5 M5 17v-4h14v4 M2 17h6v4H2z M16 17h6v4h-6z',db:'M3 5c0-4 18-4 18 0s-18 4-18 0v13c0 4 18 4 18 0V5 M3 12c0 4 18 4 18 0',pulse:'M2 12h5l3-8 4 16 3-8h5',chart:'M4 20V4 M4 20h17 M8 16v-4 M13 16V8 M18 16V5',book:'M2 4q6-2 10 2 4-4 10-2v15q-6-2-10 2-4-4-10-2z M12 6v15'};
const ic=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>',badge=(i,c)=>'<span class="icon '+c+'">'+ic(i)+'</span>',esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state=JSON.parse(localStorage.getItem('kube.study.v1')||'{}');state=Object.assign({levels:{},edits:{},yaml:{},history:[],timer:{left:1500,min:25,end:0}},state);const save=()=>localStorage.setItem('kube.study.v1',JSON.stringify(state)),levels=['Not started','In progress','Mastered'];let page=0,labAsk=false,filter=-1,expanded=-1,backupOpen=false;
const topics=domains.flatMap((d,g)=>d[4].map((v,j)=>({id:g+'-'+j,g,v}))),data=t=>state.edits[t.id]||t.v,lvl=t=>state.levels[t.id]||0,done=()=>topics.filter(t=>lvl(t)===2).length;
if (state.contentLanguage !== "en" && (Object.keys(state.edits).length || Object.keys(state.yaml).length)) {
  updateSavedDefaults(state, topics);
  save();
}
function go(n){if(location.hash!=='#'+slugs[n])history.pushState(null,'','#'+slugs[n]);page=n;expanded=-1;render();scrollTo(0,0)}function searchPage(){go(1);$('#q').focus()}document.addEventListener('keydown',e=>{if(e.key==='/'&&!dlg.open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();searchPage()}});
function map(q=''){return domains.map((d,g)=>{let ts=topics.filter(t=>t.g===g&&(filter<0||lvl(t)===filter)&&(!q||(data(t)[0]+' '+d[0]).toLowerCase().includes(q.toLowerCase())));return ts.length?'<div class="domain"><button aria-expanded="'+((expanded===g||!!q)?'true':'false')+'" onclick="expand('+g+')">'+badge(d[3],d[2])+'<span><strong>'+d[0]+'</strong><small>'+ts.length+(ts.length===1?' topic':' topics')+' &nbsp;·&nbsp; Exam weight '+d[1]+'%</small></span><span class="chev">'+(expanded===g?'⌄':'›')+'</span></button>'+((expanded===g||q)?ts.map(t=>'<button class="item" onclick="topic(\''+t.id+'\')"><span>'+esc(data(t)[0])+'<small>'+levels[lvl(t)]+'</small></span></button>').join(''):'')+'</div>':''}).join('')||'<p>No matching topics.</p>'}
function refreshMap(){ $('#map').innerHTML=map($('#q')?.value||'')}function expand(g){expanded=expanded===g?-1:g;refreshMap()}function mapPanel(full){return '<section class="panel"><div class="head"><h2>'+(full?'Lessons by domain':'Topic map')+'</h2><select aria-label="Filter by mastery" onchange="filter=+this.value;refreshMap()">'+['All levels',...levels].map((v,i)=>'<option value="'+(i-1)+'" '+(filter===i-1?'selected':'')+'>'+v+'</option>').join('')+'</select></div>'+(full?'<input class="wide" id="q" oninput="refreshMap()" placeholder="Search topics or domains…">':'<p class="sub">Explore topics across the five CKA exam domains.</p>')+'<div id="map">'+map()+'</div></section>'}
function timer(){let t=state.timer;return '<section class="panel timer"><h2>'+ic2('clock')+'Practice timer</h2><p class="sub">A plain countdown for your own drills. It is not tied to the mock exams.</p><div class="clock" id="clock" role="timer" aria-label="Practice timer"></div><div class="presets">'+[15,25,50].map(v=>'<button class="'+(v===t.min?'sel':'')+'" onclick="resetTime('+v+')">'+v+' min</button>').join('')+'</div><div class="actions"><button class="primary" id="play" onclick="play()"></button><button title="Reset timer" aria-label="Reset timer" onclick="resetTime(state.timer.min)">↺</button></div></section>'}
function ic2(n){return '<span style="color:#92a8ca;display:inline-flex;width:18px;vertical-align:-3px;margin-right:9px">'+ic(n)+'</span>'}
function seconds(){let t=state.timer;return t.end?Math.max(0,Math.ceil((t.end-Date.now())/1000)):t.left}function tick(){examTick();let t=state.timer,s=seconds();if(t.end&&!s){t.end=0;t.left=0;save();announce('Practice timer finished')}if($('#clock')){$('#clock').textContent=fmt(s);$('#play').textContent=t.end?'Ⅱ  Pause':s?'▷  Start timer':'Time is up · Restart'}if($('#simclock')){const left=Math.max(0,Math.ceil((state.sim.end-Date.now())/1000));$('#simclock').textContent=left?fmt(left):'Time is up';if(!left&&!window.simAnnounced){window.simAnnounced=1;announce('Practice exam time is up')}if(left)window.simAnnounced=0}}function fmt(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}function play(){let t=state.timer,s=seconds();if(t.end){t.left=s;t.end=0;announce('Timer paused')}else{t.end=Date.now()+(s||t.min*60)*1000;announce('Timer started')}save();tick()}function announce(m){const l=document.getElementById('live');if(l){l.textContent='';setTimeout(()=>{l.textContent=m},50)}}function resetTime(min){state.timer={min,left:min*60,end:0};save();render()}setInterval(tick,500);
function home(){
  const usable=state.history.filter(h=>Array.isArray(h.breakdown)&&h.breakdown.length===domains.length&&Number.isFinite(h.score)),
    last=usable.find(h=>h.results)||usable[0],full=!!(last&&last.results),started=Object.values(state.levels).some(v=>v>0);
  // points lost in a domain: from stored points when numeric, else from passed/total (older entries); null = no task in that domain
  const lossOf=(g,b)=>{if(!b||!(b.total>0))return null;return typeof b.points==='number'&&Number.isFinite(b.points)?domains[g][1]-b.points:domains[g][1]*(1-b.passed/b.total)};
  const dom=domains.map((d,g)=>{const ts=topics.filter(t=>t.g===g),m=ts.filter(t=>lvl(t)===2).length,b=last&&last.breakdown[g];return {g,name:d[0],w:d[1],n:ts.length,m,pct:Math.round(100*m/ts.length),b,lost:lossOf(g,b)}});
  const tested=dom.filter(d=>d.lost!==null),focus=last&&tested.length?[...tested].sort((a,b)=>b.lost-a.lost||b.w-a.w)[0]:null;
  const nextIn=g=>topics.find(t=>t.g===g&&lvl(t)===1)||topics.find(t=>t.g===g&&lvl(t)===0),pending=topics.find(t=>lvl(t)===1)||topics.find(t=>lvl(t)===0);
  const btn=(t,label)=>t?'<button class="primary" id="nextbtn" onclick="topic(\''+t.id+'\')">'+esc(label+data(t)[0])+'</button>':'',top=[...domains].sort((a,b)=>b[1]-a[1])[0];
  let card;
  if(focus){const kind=full?'MOCK':'PRACTICE EXAM',best=Math.max(...usable.filter(h=>!!h.results===full).map(h=>h.score)),nt=nextIn(focus.g),cleared=last.score>=passMark&&focus.lost<3;
    card='<div class="ey">EXAM READINESS &nbsp;/&nbsp; LAST '+kind+' '+esc(new Date(last.date).toLocaleDateString('en-US',{month:'short',day:'numeric'}))+'</div><h1>'+last.score+'/100, '+(cleared?'target reached':'target '+passMark)+'</h1><p>'+(cleared?'Every domain is within 3 points of full marks. Best so far '+best+'. Keep your edge with another mock.':'Biggest gap: <b>'+esc(focus.name)+'</b> ('+focus.b.passed+'/'+focus.b.total+' tasks, '+(+focus.lost.toFixed(0))+' of '+focus.w+' points lost). Best so far '+best+'.'+(nt?'':' All its lessons are marked Mastered, so retest it with another mock.'))+'</p><div class="row">'+(cleared?'':btn(nt,'Study: '))+'<button onclick="go(6)">Take another mock exam</button></div>'}
  else if(started&&!pending){
    card='<div class="ey">KUBERNETES &nbsp;/&nbsp; CKA</div><h1>All '+topics.length+' lessons mastered</h1><p>Test it under time pressure: a full mock exam shows which domain still costs you points.</p><div class="row"><button class="primary" id="nextbtn" onclick="go(6)">Take a mock exam</button><button onclick="go(5)">Open mock exams</button></div>'}
  else if(started){const t=pending,d=dom[t.g];
    card='<div class="ey">CONTINUE &nbsp;/&nbsp; '+esc(d.name.toUpperCase())+'</div><h1>'+esc(data(t)[0])+'</h1><p>'+d.m+' of '+d.n+' lessons mastered in this domain, which is '+d.w+'% of the exam. Finish a practice exam to see your gaps per domain.</p><div class="row">'+btn(t,'Continue: ')+'<button onclick="go(5)">Open mock exams</button></div>'}
  else{const t=topics[0];
    card='<div class="ey">KUBERNETES &nbsp;/&nbsp; CKA</div><h1>Pass at '+passMark+'%. Start with '+esc(data(t)[0])+'.</h1><p class="what"><strong>KubeLab is a free CKA study workspace:</strong> '+topics.length+' short lessons in '+domains.length+' weighted domains, a command and YAML reference, and timed mock exams you run on your own practice cluster. No account needed.</p><p>Lessons build on each other, so start at lesson 1. '+esc(top[0])+' is '+top[1]+'% of the score, so it carries the most weight in your plan.</p><div class="row">'+btn(t,'Start: ')+'<button onclick="topic(\''+topics.find(x=>domains[x.g]===top).id+'\')">Jump to '+esc(top[0])+' ('+top[1]+'%)</button><button onclick="go(7)">How it works</button></div>'}
  const what=full?'Last mock':'Last practice exam',rows=[...dom].sort((a,b)=>focus?(b.lost??-1)-(a.lost??-1)||b.w-a.w:b.w-a.w).map(d=>'<div class="r'+(focus&&d.g===focus.g?' focus':'')+'"><div><strong>'+esc(d.name)+'</strong><br><small>'+d.m+'/'+d.n+' lessons mastered</small></div><div><span class="sr">Exam weight </span>'+d.w+'%</div><div class="bar" role="img" aria-label="'+d.pct+'% of lessons mastered"><b style="width:'+d.pct+'%"></b></div><div class="gap'+(d.lost!==null&&d.lost<3?' ok':'')+(d.lost===null?' none':'')+'"><span class="sr">'+what+': </span>'+(d.lost!==null?d.b.passed+'/'+d.b.total+' tasks':(focus?'not tested':'no mock yet'))+'</div></div>').join('');
  return '<div class="nb">'+card+(started||state.history.length?'':'<p class="sub storenote">Your progress is saved only in this browser. Clearing site data erases it, so use <b>Back up your progress</b> on this page now and then.</p>')+'<small class="ver">Content and checks are validated against Kubernetes v'+targetVersion+'.</small></div><div class="cols"><div><section class="panel ready"><h2>Readiness by domain</h2><p class="sub">'+(focus?'Sorted by points lost in your '+what.toLowerCase()+'. ':'Sorted by exam weight. ')+'The bars show lessons you marked Mastered; the right column is your '+(focus?what.toLowerCase():'last mock exam')+'.</p><div class="rh" aria-hidden="true"><span>Domain</span><span>Weight</span><span>Mastered</span><span>Result</span></div>'+rows+'</section></div><div>'+timer()+'<section class="panel phone-only"><h2>Quick links</h2>'+[7,2,3,5].map(n=>'<button class="quick" onclick="go('+n+')">'+ic(icons[n])+pages[n]+'<span>›</span></button>').join('')+'</section><details class="panel backup"'+(backupOpen?' open':'')+' ontoggle="backupOpen=this.open"><summary>Back up your progress</summary><p class="sub">Progress, lesson edits, YAML edits and exam history are stored in this browser only. Export them to back up or move to another browser.</p><button class="quick" onclick="exportProgress()">Export progress<span>↓</span></button><button class="quick" onclick="imp.click()">Import progress<span>↑</span></button><input id="imp" type="file" accept="application/json,.json" hidden onchange="importProgress(this)"></details></div></div>'
}
function notice(title,msg){modal('<h2>'+esc(title)+'</h2><p>'+esc(msg)+'</p><button class="primary" onclick="dlg.close()">OK</button>')}
function exportProgress(){
  const {levels,edits,yaml,history}=state,url=URL.createObjectURL(new Blob([JSON.stringify({app:'kubelab',version:1,levels,edits,yaml,history},null,2)],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='kubelab-progress-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function importProgress(input){
  const f=input.files[0];input.value='';if(!f)return;
  const r=new FileReader();
  r.onerror=()=>notice('Import failed','The file could not be read.');
  r.onload=()=>{
    let d;try{d=JSON.parse(r.result)}catch{return notice('Import failed','This file is not valid JSON.')}
    const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),ids=new Set(topics.map(t=>t.id)),num=Number.isFinite;
    const okHistory=h=>obj(h)&&typeof h.date==='string'&&num(h.score)&&(h.breakdown===undefined||Array.isArray(h.breakdown)&&h.breakdown.length===domains.length&&h.breakdown.every(obj))&&(h.results===undefined||Array.isArray(h.results)&&h.results.every(x=>obj(x)&&Number.isInteger(x.id)&&x.id>=0&&x.id<examCases.length&&num(x.points)&&(x.max===undefined||num(x.max))));
    if(!obj(d)||!obj(d.levels||{})||!obj(d.edits||{})||!obj(d.yaml||{})||!Array.isArray(d.history||[]))return notice('Import failed','This is not a KubeLab progress file.');
    const levelsIn=Object.entries(d.levels||{}).filter(([k,v])=>ids.has(k)&&[0,1,2].includes(v)),
      editsIn=Object.entries(d.edits||{}).filter(([k,v])=>ids.has(k)&&Array.isArray(v)&&v.length===8&&v.every(x=>typeof x==='string')),
      yamlIn=Object.entries(d.yaml||{}).filter(([k,v])=>manifests[k]!==undefined&&typeof v==='string'),
      historyIn=(d.history||[]).filter(okHistory);
    if(!confirm('Replace the progress saved in this browser with '+f.name+'?\n\n'+levelsIn.length+' topic levels, '+editsIn.length+' edited lessons, '+yamlIn.length+' edited manifests, '+historyIn.length+' exam results.\nA running timer or exam is not affected.'))return;
    Object.assign(state,{levels:Object.fromEntries(levelsIn),edits:Object.fromEntries(editsIn),yaml:Object.fromEntries(yamlIn),history:historyIn,contentLanguage:undefined});
    updateSavedDefaults(state,topics);save();render();notice('Progress imported','Your progress has been restored.');
  };
  r.readAsText(f);
}
function render(){ $('#nav').innerHTML=navOrder.map(n=>[pages[n],n]).map(([v,n])=>(n===4?'<small>PRACTICE</small>':'')+'<button class="'+(n===page?'on':'')+'"'+(n===page?' aria-current="page"':'')+' onclick="go('+n+')">'+ic(icons[n])+'<span class="lbl">'+v+'</span></button>').join('');$('#crumb').textContent=pages[page];$('#tabbar').innerHTML=[[0,'Overview'],[1,'Lessons'],[5,'Mock exams']].map(([n,l])=>'<button'+(n===page?' class="on" aria-current="page"':'')+' onclick="go('+n+')">'+ic(icons[n])+'<span>'+l+'</span></button>').join('')+'<button onclick="moreMenu()" aria-haspopup="dialog">'+ic('layers')+'<span>More</span></button>';app.innerHTML=page===0?home():'<h1>'+pages[page]+'</h1>'+(page===1?mapPanel(true):page===2?'<section class="panel"><input id="cq" class="wide" placeholder="Search Linux commands, kubectl commands, or topics…" oninput="commands(this.value)"><div id="cmds"></div></section>':page===3?yamls():page===4?practice():page===6?fullExamPage():page===7?conceptsPage():sim());if(page===2)commands('');if(page===7)paintConcepts();tick();railUi();themeUi()}
dlg.addEventListener('click',e=>{const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()});
function modal(html){inside.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function topic(id){let t=topics.find(t=>t.id===id),v=data(t);const at=topics.indexOf(t),nx=topics[at+1];modal('<div class="ey">Lesson '+(at+1)+' of '+topics.length+' · '+domains[t.g][0]+'</div><h2>'+esc(v[0])+'</h2><div class="tools"><select aria-label="Mastery level" onchange="state.levels[\''+id+'\']=+this.value;save();render()">'+levels.map((l,i)=>'<option value="'+i+'" '+(lvl(t)===i?'selected':'')+'>'+l+'</option>').join('')+'</select><button onclick="editTopic(\''+id+'\')">Edit lesson</button></div>'+['What & Why','Mnemonic','Essential commands','Hands-on practice','Verification','Common mistakes','Exam tips'].map((k,i)=>'<h3>'+k+'</h3>'+([2,4].includes(i)?'<pre>'+esc(v[i+1])+'</pre>':'<p>'+esc(v[i+1]||'Check the context and namespace first. Verify the result before moving to the next task.')+'</p>')).join('')+'<button class="primary" onclick="state.levels[\''+id+'\']=2;save();dlg.close();render()">✓ Mark as mastered</button> '+(nx?'<button onclick="topic(\''+nx.id+'\')">Next: '+esc(data(nx)[0])+' ›</button>':'<button onclick="dlg.close();go(1)">Back to Topic map</button>'))}
function editTopic(id){let t=topics.find(t=>t.id===id),v=data(t);modal('<h2>Edit lesson</h2><form id="edit">'+['Title','What & Why','Mnemonic','Commands','Practice task','Verification','Common mistakes','Exam tips'].map((k,i)=>'<label>'+k+'<textarea '+(i===7?'':'required')+'>'+esc(v[i]||'')+'</textarea></label>').join('')+'<button class="primary">Save changes</button>'+(state.edits[id]?' <button type="button" onclick="delete state.edits[\''+id+'\'];save();render();topic(\''+id+'\')">Reset to default</button>':'')+'</form>');$('#edit').onsubmit=e=>{e.preventDefault();state.edits[id]=[...inside.querySelectorAll('textarea')].map(x=>x.value);save();render();topic(id)}}
function commands(q){$('#cmds').innerHTML=topics.map(t=>{let v=data(t),lines=[...new Set((v[3]+'\n'+v[5]).split('\n'))].filter(l=>(l+' '+v[0]+(l.startsWith('sudo')?' Linux':'')).toLowerCase().includes(q.toLowerCase()));return lines.length?'<h3>'+esc(v[0])+'</h3><pre>'+esc(lines.join('\n'))+'</pre>':''}).join('')||'<p>No matching commands.</p>'}
function yamls(){
  return yamlNames.map((name,i)=>'<section class="panel"><div class="head"><h2>'+name+'</h2><button onclick="editYaml('+i+')">Edit YAML</button></div><p class="sub">'+yamlNotes[i]+'</p><pre>'+esc(state.yaml[i]??manifests[i])+'</pre></section>').join('');
}function editYaml(i){modal('<h2>Edit YAML</h2><textarea id="ye" style="height:44vh">'+esc(state.yaml[i]??manifests[i])+'</textarea><button class="primary" id="ys">Save</button>'+(state.yaml[i]!==undefined?' <button onclick="delete state.yaml['+i+'];save();dlg.close();render()">Reset to default</button>':''));$('#ys').onclick=()=>{state.yaml[i]=$('#ye').value;save();dlg.close();render()}}
function practice(){return examGuide+domains.map((d,g)=>'<section class="panel"><h2>'+d[0]+'</h2>'+topics.filter(t=>t.g===g).map(t=>'<button class="listbtn" onclick="topic(\''+t.id+'\')"><strong>'+esc(data(t)[0])+'</strong><br>'+esc(data(t)[4])+'</button>').join('')+'</section>').join('')}
function moreMenu(){modal('<h2>All sections</h2>'+navOrder.map(n=>'<button class="quick'+(n===page?' on':'')+'"'+(n===page?' aria-current="page"':'')+' onclick="dlg.close();go('+n+')">'+ic(icons[n])+pages[n]+'<span>›</span></button>').join(''))}
function quickPractice(){let ok=false;try{ok=localStorage.getItem('kube.ui.labReady')==='1'}catch(e){}if(ok)return startSim(30);labAsk=true;render();const b=$('.labask button');if(b)b.focus()}
function labOk(){try{localStorage.setItem('kube.ui.labReady','1')}catch(e){}labAsk=false;startSim(30)}
const labNote='<p class="callout"><strong>Mock exams run on your own kubeadm cluster, not in the browser.</strong> You need three VMs (6 vCPU and 8 GB RAM in total), with a terminal beside this page on a desktop browser. <a href="#practice">Build the practice lab</a></p>';
function startSim(mode){
  const duration = mode===120?120:30;
  const groups = duration===120?[3,2,3,2,4]:[1,1,1,1,1];
  const ids = groups.flatMap((count,group)=>{
    const pool=topics.filter(t=>t.g===group);
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool.slice(0,count).map(t=>t.id);
  });
  state.sim={ids,duration,end:Date.now()+duration*60000,checks:{}};
  save();
  render();
}
function finish(){
  const attempt=state.sim;
  const breakdown=domains.map((domain,group)=>{
    const tasks=attempt.ids.filter(id=>topics.find(t=>t.id===id).g===group);
    const passed=tasks.filter(id=>attempt.checks[id]).length;
    return {passed,total:tasks.length,points:domain[1]*passed/tasks.length};
  });
  const score=Math.round(breakdown.reduce((sum,group)=>sum+group.points,0));
  const count=breakdown.reduce((sum,group)=>sum+group.passed,0);
  state.history.unshift({date:new Date().toISOString(),score,count,total:attempt.ids.length,duration:attempt.duration??30,breakdown});
  delete state.sim;
  save();
  render();
}
function sim(){
  if(state.exam && !state.sim)return '<section class="panel"><h2>Full exam in progress</h2><p>A full CKA mock exam is '+(state.exam.phase==='active'?'running':state.exam.phase==='review'?'waiting for your self-assessment':'being prepared')+'. Finish it before starting another practice exam.</p><button class="primary" onclick="go(6)">Go to full exam</button></section>';
  const attempt=state.sim;
  let controls=labAsk?'<div class="callout labask" role="group" aria-label="Before you start"><strong>Do you have a lab cluster ready?</strong> The 30-minute timer starts as soon as you continue, and the tasks need kubectl access to your own cluster.<div class="tools"><button class="primary" onclick="labOk()">Yes, start the timer</button><button onclick="labAsk=false;go(4)">No, show me how to build the lab</button><button onclick="labAsk=false;render()">Cancel</button></div></div>':'<div class="tools"><button class="primary" onclick="quickPractice()">Quick practice · 30 minutes · 5 tasks</button><button onclick="go(6)">Full exam · 120 minutes · 20 tasks</button></div>';
  if(attempt){
    controls='<div class="ey">TIME REMAINING</div><div id="simclock" class="clock" role="timer" aria-label="Time remaining"></div>'+attempt.ids.map(id=>{
      const t=topics.find(t=>t.id===id), v=data(t);
      return '<div class="domain" style="padding:14px"><small>'+domains[t.g][0]+'</small><strong>'+esc(v[0])+'</strong><p>'+esc(v[4])+'</p><details><summary>Verification commands</summary><pre>'+esc(v[5])+'</pre></details><label class="check"><input type="checkbox" '+(attempt.checks[id]?'checked':'')+' onchange="state.sim.checks[\''+id+'\']=this.checked;save()"> Result verified</label></div>';
    }).join('')+'<button class="primary" onclick="finish()">Finish and save results</button>';
  }
  const history=state.history.map(h=>{
    const summary=new Date(h.date).toLocaleString('en-US')+' · '+(h.duration??30)+' min · '+h.count+'/'+(h.total??5)+' tasks · '+h.score+'%';
    if(h.results){
      return '<details class="check"><summary>'+summary+' · '+(h.score>=passMark?'Target reached':'More practice needed')+'</summary><p>Score from check-script results and your own review. The target is 66/100. Domain totals follow the official domain weights; tasks inside a domain carry difficulty weights.</p><ul>'+h.breakdown.map((g,i)=>'<li>'+domains[i][0]+' · '+(+(+g.points).toFixed(1))+'/'+(g.max??domains[i][1])+' points</li>').join('')+'</ul><ol>'+h.results.map(r=>'<li>'+esc(examCases[r.id][1])+' · '+(+(+r.points).toFixed(1))+'/'+(+(+(r.max??5)).toFixed(1))+'</li>').join('')+'</ol></details>';
    }
    if(!h.breakdown)return '<p class="check">'+summary+'</p>';
    return '<details class="check"><summary>'+summary+'</summary><ul>'+h.breakdown.map((group,i)=>'<li>'+domains[i][0]+' · '+group.passed+'/'+group.total+' tasks</li>').join('')+'</ul></details>';
  }).join('');
  return '<section class="panel"><h2>CKA mock exams</h2>'+labNote+'<p>The full exam gives you 120 minutes to complete 20 hands-on tasks worth 100 points. Each exam draws five cluster architecture tasks, three workload tasks, four networking tasks, two storage tasks, and six troubleshooting tasks from a pool of '+examCases.length+'. Work in your lab cluster terminal. When you submit or time runs out, a generated check script grades what it can and you review the rest.</p><p class="sub">The official exam includes 15–20 tasks. KubeLab keeps the official domain weights and gives harder tasks more points inside a domain; the real exam weights tasks individually. <a href="https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad" target="_blank" rel="noopener">Candidate instructions</a> · <a href="https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/" target="_blank" rel="noopener">CKA domains</a></p>'+controls+'</section><section class="panel"><h2>Exam history</h2>'+(history||'<p>Your results will appear here after your first practice exam.</p>')+'</section>';
}
function fullExamPage(){
  if(state.exam)return examView();
  return '<section class="panel"><h2>20 hands-on tasks · 120 minutes</h2>'+labNote+'<p>Prepare your exam package and lab cluster first. The timer begins when you select <strong>Start exam</strong>.</p><label class="check"><input type="checkbox" id="hasnodes"> My lab has <code>ssh</code> and <code>sudo</code> access to a control-plane node and a worker. Include node-level tasks (etcd, kubelet, scheduler, upgrade planning, certificates).</label><button class="primary" onclick="prepareExam()">Prepare exam package</button></section>';
}
const slugs=['overview','topics','commands','yaml','practice','exams','full-exam','how-it-works'],navOrder=[0,7,1,2,3,4,5,6];
function pageFromHash(){const h=location.hash.slice(1);if(h==='simulasi-penuh')return 6;const n=slugs.indexOf(h);return n<0?0:n}
window.addEventListener('hashchange',()=>{const n=pageFromHash();if(n!==page){page=n;expanded=-1;render();scrollTo(0,0)}});
// Sidebar rail (desktop only): a UI preference, kept apart from the progress in kube.study.v1.
function railUi(){const r=document.body.classList.contains('rail'),b=$('#railbtn');b.innerHTML='<b aria-hidden="true">'+(r?'»':'«')+'</b><span class="lbl">Collapse sidebar</span>';b.setAttribute('aria-label',r?'Expand sidebar':'Collapse sidebar');b.title=(r?'Expand':'Collapse')+' sidebar ( [ )';document.querySelectorAll('#nav button').forEach(n=>{if(r)n.title=n.textContent;else n.removeAttribute('title')})}
function themeUi(){const l=document.documentElement.classList.contains('light'),b=$('#themebtn');if(b){b.innerHTML='<b aria-hidden="true">'+(l?'☾':'☀')+'</b><span class="lbl">'+(l?'Dark theme':'Light theme')+'</span>';b.setAttribute('aria-label',l?'Switch to dark theme':'Switch to light theme')}}function toggleTheme(){const l=document.documentElement.classList.toggle('light');try{localStorage.setItem('kube.ui.theme',l?'light':'dark')}catch(e){}themeUi()}function toggleRail(){const r=document.body.classList.toggle('rail');try{localStorage.setItem('kube.ui.rail',r?'1':'0')}catch(e){}railUi()}
document.addEventListener('keydown',e=>{if(e.key==='['&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!dlg.open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!document.activeElement.isContentEditable&&matchMedia('(min-width:751px)').matches){e.preventDefault();toggleRail()}});
page=pageFromHash();
render();
