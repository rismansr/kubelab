// Study features around the lessons and mock exams: quiz and flashcards, documentation lookup, evidence cases, the error lookup
// and glossary, debriefs, weak-spot draws, competency coverage, the daily task and the full backup.
// Loaded before app.js; everything here runs from event handlers or render(), after app.js has defined its globals.

// ---- Storage: kube.quiz.v1 holds review cards and study days. A damaged or blocked store must never blank the app.
const QKEY = 'kube.quiz.v1';
function cleanQuiz(v) {
  const out = { cards: {}, days: [] };
  if (!isObj(v)) return out;
  if (isObj(v.cards)) for (const [id, c] of Object.entries(v.cards)) {
    if (!isObj(c) || !/^[a-z0-9-]{1,12}$/.test(id)) continue;
    out.cards[id] = { box: Number.isInteger(c.box) && c.box >= 0 && c.box <= 4 ? c.box : 0, due: isDay(c.due) ? c.due : dayKey() };
    if (Number.isFinite(c.best) && c.best > 0) out.cards[id].best = c.best;
    if (isDay(c.seen)) out.cards[id].seen = c.seen;
  }
  if (Array.isArray(v.days)) out.days = [...new Set(v.days.filter(isDay))].sort().slice(-400);
  return out;
}
const isDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
function dayKey(offset) { const d = new Date(); d.setDate(d.getDate() + (offset || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function loadQuiz() {
  let raw = null;
  try { raw = localStorage.getItem(QKEY); } catch (e) { return cleanQuiz(memQuiz); }
  if (!raw) return cleanQuiz(memQuiz);
  try { const v = JSON.parse(raw); if (isObj(v)) return cleanQuiz(v); } catch (e) {}
  try { localStorage.setItem(QKEY + '.bak', raw); } catch (e) {}
  return cleanQuiz(null);
}
let memQuiz = null; // what this tab keeps when the browser refuses to store
function saveQuiz(q) {
  if (store.resetting) return;
  try { localStorage.setItem(QKEY, JSON.stringify(q)); memQuiz = null; } catch (e) { memQuiz = q; if (store.ok) { store.ok = false; storeBanner(); } }
}
const BOX_DAYS = [0, 1, 3, 7, 21];
function gradeCard(id, right) {
  const q = loadQuiz(), old = q.cards[id], box = right ? Math.min(4, (old ? old.box : 0) + 1) : 0;
  q.cards[id] = Object.assign({}, old, { box, due: dayKey(BOX_DAYS[box]), seen: dayKey() });
  if (!q.days.includes(dayKey())) q.days.push(dayKey());
  saveQuiz(q);
}
function activity() { const q = loadQuiz(); if (!q.days.includes(dayKey())) { q.days.push(dayKey()); saveQuiz(q); } }
function streak(days) {
  const has = new Set(days); let n = 0, i = has.has(dayKey()) ? 0 : -1;
  while (has.has(dayKey(i))) { n++; i--; }
  return n;
}

// ---- Questions
const quizById = new Map(quizBank.map(x => [x.id, x]));
const domOf = l => +l.split('-')[0];
const lessonOf = id => topics.find(t => t.id === id);
function lessonRef(id) { const t = lessonOf(id); return t ? '<a href="#lesson/' + id + '">' + esc(data(t)[0]) + '</a>' : ''; }
const md = s => esc(s);
function shuffled(a) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
// Weighted sample without replacement: a higher weight makes an early place more likely.
function weightedOrder(items, weight) { return items.map(x => [-Math.log(1 - Math.random()) / weight(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
function dueIds() { const c = loadQuiz().cards, today = dayKey(); return quizBank.filter(x => c[x.id] && c[x.id].due <= today).map(x => x.id); }
// Due reviews first (weakest box first), then unseen questions spread by domain weight, then the ones not yet due.
function pickQuestions(dom, n) {
  const c = loadQuiz().cards, today = dayKey(), pool = quizBank.filter(x => dom < 0 || domOf(x.l) === dom);
  const due = shuffled(pool.filter(x => c[x.id] && c[x.id].due <= today)).sort((a, b) => c[a.id].box - c[b.id].box),
    fresh = weightedOrder(pool.filter(x => !c[x.id]), x => domains[domOf(x.l)][1] / pool.filter(y => domOf(y.l) === domOf(x.l)).length),
    later = pool.filter(x => c[x.id] && c[x.id].due > today).sort((a, b) => c[a.id].due < c[b.id].due ? -1 : 1);
  return due.concat(fresh, later).slice(0, n).map(x => x.id);
}

// ---- Typed commands: compare meaning, not spelling. Flag order, "k", --namespace and resource short names do not matter.
const LONG = { '--namespace': '-n', '--container': '-c', '--selector': '-l', '--output': '-o', '--filename': '-f', '--kustomize': '-k', '--unit': '-u', '--lines': '-n' };
const TAKES = new Set(['-n', '-c', '-o', '-f', '-k', '-l', '-u', '--image', '--replicas', '--from-literal', '--verb', '--resource', '--hard', '--port', '--target-port', '--min', '--max', '--cpu-percent', '--cpu', '--ttl', '--schedule', '--clusterrole', '--serviceaccount', '--role', '--as', '--sort-by', '--type', '--name', '--class', '--rule', '--certificate-key', '--data-dir']);
const RES = { po: 'pod', pods: 'pod', deploy: 'deployment', deployments: 'deployment', svc: 'service', services: 'service', cm: 'configmap', configmaps: 'configmap', no: 'node', nodes: 'node', ns: 'namespace', csidrivers: 'csidriver', resourcequota: 'quota', secrets: 'secret', events: 'event' };
function normCmd(line) {
  const t = (String(line).match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || []).map(x => x.replace(/["']/g, '')), pos = [], flags = [];
  while (t[0] === 'sudo') t.shift();
  if (t[0] === 'k') t[0] = 'kubectl';
  for (let i = 0; i < t.length; i++) {
    let w = t[i];
    if (w === '--') { pos.push(...t.slice(i)); break; }
    if (w.startsWith('-') && w.length > 1) {
      let [name, ...rest] = w.split('='), val = rest.length ? rest.join('=') : null;
      name = LONG[name] || name;
      if (name === '-p' && pos.includes('logs')) name = '--previous';
      if (name === '--no-pager') continue;
      if (val === null && /^-[ncolufk]./.test(name) && !name.startsWith('--')) { val = name.slice(2); name = name.slice(0, 2); }
      if (val === null && TAKES.has(name) && i + 1 < t.length) val = t[++i];
      if (val !== null && name === '--cpu-percent') { name = '--cpu'; val += '%'; }
      if (val !== null && name === '--verb') val = val.split(',').sort().join(',');
      flags.push(val === null ? name : name + '=' + val);
    } else {
      const parts = pos.length && /^[a-z]+\/[a-z0-9.-]+$/.test(w) && RES[w.split('/')[0]] !== undefined || /^(deployment|pod|service)\//.test(w) ? w.split('/') : [w];
      parts.forEach(p => pos.push(pos.length ? RES[p] || p : p));
    }
  }
  return pos.join(' ') + ' | ' + flags.sort().join(' ');
}
const cmdRight = (q, typed) => typed.trim() !== '' && q.a.some(a => normCmd(a) === normCmd(typed));

// ---- Quiz page
let quizTab = 'questions', quizDom = -1, run = null;
const quizTabs = [['questions', 'Questions'], ['cards', 'Flashcards'], ['docs', 'Docs lookup'], ['evidence', 'Read the evidence']];
function tabBar(list, cur, fn, label) { return '<div class="tools sidetabs" role="group" aria-label="' + label + '">' + list.map(([k, l]) => '<button id="stab-' + k + '" aria-pressed="' + (cur === k) + '" class="tab' + (cur === k ? ' sel' : '') + '" onclick="' + fn + '(\'' + k + '\')">' + l + '</button>').join('') + '</div>'; }
function setQuizTab(k) { quizTab = k; run = null; render(); $('#stab-' + k).focus(); }
function quizPage() {
  const body = quizTab === 'docs' ? docsView() : quizTab === 'evidence' ? evidenceView() : run && run.mode === quizTab ? (run.i < run.ids.length ? (quizTab === 'cards' ? cardView() : questionView()) : runEnd()) : quizStart();
  return tabBar(quizTabs, quizTab, 'setQuizTab', 'Quiz sections') + body;
}
function quizStart() {
  const c = loadQuiz().cards, due = dueIds().length, seen = quizBank.filter(x => c[x.id]).length, strong = quizBank.filter(x => c[x.id] && c[x.id].box >= 3).length, cards = quizTab === 'cards';
  return '<section class="panel"><h2>' + (cards ? 'Flashcards' : 'Practice questions') + '</h2><p class="sub">' + (cards ? 'Say the answer to yourself, turn the card, and mark whether you knew it.' : 'Multiple choice, typed commands and ordering. No cluster needed.') + ' A right answer comes back after 1, 3, 7 and then 21 days. A wrong one comes back today.</p><p><b>' + due + '</b> due for review &nbsp;·&nbsp; <b>' + seen + '</b> of ' + quizBank.length + ' seen &nbsp;·&nbsp; <b>' + strong + '</b> well known</p><label class="flt"><span>Domain</span><select id="qdom" onchange="quizDom=+this.value"><option value="-1">All, by exam weight</option>' + domains.map((d, g) => '<option value="' + g + '"' + (quizDom === g ? ' selected' : '') + '>' + esc(shortDom(g)) + ' (' + d[1] + '%)</option>').join('') + '</select></label><div class="tools statusrow"><button class="primary" onclick="startRun(\'' + quizTab + '\')">' + (cards ? 'Start 10 cards' : 'Start 10 questions') + '</button></div></section>';
}
function startRun(mode, ids) {
  quizTab = mode; run = { mode, ids: ids || pickQuestions(quizDom, 10), i: 0, right: 0, missed: [] };
  prepare(); render(); focusQ();
}
function prepare() {
  if (!run || run.i >= run.ids.length) return;
  const q = quizById.get(run.ids[run.i]);
  run.checked = null; run.shown = false; run.typed = ''; run.pick = -1;
  run.opts = q.t === 'm' ? shuffled(q.o.map((_, i) => i)) : [];
  if (q.t === 'o') { do run.order = shuffled(q.o.map((_, i) => i)); while (run.order.every((v, i) => v === i)); }
}
function focusQ() { const h = $('#qh'); if (h) h.focus(); }
function questionView() {
  const q = quizById.get(run.ids[run.i]), done = run.checked !== null;
  let body;
  if (q.t === 'm') body = '<fieldset class="opts"><legend class="sr">Answers</legend>' + run.opts.map(k => '<label class="opt' + (done && k === 0 ? ' ok' : done && k === run.pick ? ' bad' : '') + '"><input type="radio" name="qo" value="' + k + '"' + (run.pick === k ? ' checked' : '') + (done ? ' disabled' : '') + ' onchange="run.pick=+this.value"><span>' + md(q.o[k]) + (done && k === 0 ? ' <b>(right answer)</b>' : done && k === run.pick ? ' <b>(your answer)</b>' : '') + '</span></label>').join('') + '</fieldset>';
  else if (q.t === 'c') body = '<label class="cmdin"><span>Your command</span><input id="qcmd" class="wide" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(run.typed) + '"' + (done ? ' readonly' : '') + ' oninput="run.typed=this.value" onkeydown="if(event.key===\'Enter\'){event.preventDefault();checkAnswer()}"></label>' + (done ? '<p class="sub">One way:</p><pre>' + esc(q.a[0]) + '</pre>' : '');
  else body = '<ol class="order">' + run.order.map((k, i) => '<li><span>' + md(q.o[k]) + '</span>' + (done ? '' : '<span class="ob"><button id="up' + i + '" aria-label="Move up: ' + esc(q.o[k]) + '"' + (i ? '' : ' disabled') + ' onclick="moveStep(' + i + ',-1)">↑</button><button id="dn' + i + '" aria-label="Move down: ' + esc(q.o[k]) + '"' + (i < run.order.length - 1 ? '' : ' disabled') + ' onclick="moveStep(' + i + ',1)">↓</button></span>') + '</li>').join('') + '</ol>' + (done && !run.checked ? '<p class="sub">Right order:</p><ol>' + q.o.map(s => '<li>' + md(s) + '</li>').join('') + '</ol>' : '');
  const verdict = done ? '<div class="callout verdict ' + (run.checked ? 'ok' : 'bad') + '"><strong>' + (run.checked ? 'Right.' : 'Not this time.') + '</strong> ' + md(q.w) + '<br>Lesson: ' + lessonRef(q.l) + (!run.checked && q.t === 'c' ? '<div class="tools"><button class="quiet" onclick="countRight()">My command does the same, count it as right</button></div>' : '') + '</div>' : '';
  return '<section class="panel quiz"><div class="ey">QUESTION ' + (run.i + 1) + ' OF ' + run.ids.length + ' · ' + esc(shortDom(domOf(q.l)).toUpperCase()) + '</div><h2 id="qh" tabindex="-1">' + md(q.q) + '</h2>' + body + verdict + '<div class="tools statusrow">' + (done ? '<button class="primary" id="qnext" onclick="nextItem()">' + (run.i < run.ids.length - 1 ? 'Next question' : 'See the result') + '</button>' : '<button class="primary" id="qcheck" onclick="checkAnswer()">Check answer</button>') + '<button onclick="run=null;render()">Stop</button></div></section>';
}
function moveStep(i, d) { const j = i + d; [run.order[i], run.order[j]] = [run.order[j], run.order[i]]; render(); const b = $((d < 0 ? '#up' : '#dn') + j); (b && !b.disabled ? b : $((d < 0 ? '#dn' : '#up') + j)).focus(); }
function checkAnswer() {
  if (!run || run.checked !== null) return;
  const q = quizById.get(run.ids[run.i]);
  if (q.t === 'm' && run.pick < 0 || q.t === 'c' && !run.typed.trim()) { announce(q.t === 'm' ? 'Choose an answer first' : 'Type a command first'); const e = q.t === 'm' ? $('.opts input') : $('#qcmd'); if (e) e.focus(); return; }
  run.checked = q.t === 'm' ? run.pick === 0 : q.t === 'c' ? cmdRight(q, run.typed) : run.order.every((v, i) => v === i);
  gradeCard(q.id, run.checked);
  if (run.checked) run.right++; else run.missed.push(q.id);
  render(); announce(run.checked ? 'Right' : 'Not this time'); $('#qnext').focus();
}
function countRight() { const id = run.ids[run.i]; run.checked = true; run.right++; run.missed = run.missed.filter(x => x !== id); gradeCard(id, true); render(); $('#qnext').focus(); }
function nextItem() { run.i++; prepare(); render(); focusQ(); }
function cardView() {
  const q = quizById.get(run.ids[run.i]);
  const back = q.t === 'm' ? '<p><b>' + md(q.o[0]) + '</b></p>' : q.t === 'c' ? '<pre>' + esc(q.a[0]) + '</pre>' : '<ol>' + q.o.map(s => '<li>' + md(s) + '</li>').join('') + '</ol>';
  return '<section class="panel quiz"><div class="ey">CARD ' + (run.i + 1) + ' OF ' + run.ids.length + ' · ' + esc(shortDom(domOf(q.l)).toUpperCase()) + '</div><h2 id="qh" tabindex="-1">' + md(q.q) + '</h2>' + (run.shown ? '<div class="callout">' + back + '<p>' + md(q.w) + '</p>Lesson: ' + lessonRef(q.l) + '</div><div class="tools statusrow"><button class="primary" id="knew" onclick="markCard(true)">I knew it</button><button onclick="markCard(false)">I missed it</button><button onclick="run=null;render()">Stop</button></div>' : '<div class="tools statusrow"><button class="primary" id="flip" onclick="run.shown=true;render();$(\'#knew\').focus()">Show the answer</button><button onclick="run=null;render()">Stop</button></div>') + '</section>';
}
function markCard(right) { const id = run.ids[run.i]; gradeCard(id, right); if (right) run.right++; else run.missed.push(id); nextItem(); }
function runEnd() {
  const n = run.ids.length;
  return '<section class="panel quiz"><h2 id="qh" tabindex="-1">' + run.right + ' of ' + n + (run.mode === 'cards' ? ' known' : ' right') + '</h2>' + (run.missed.length ? '<p>Read these again:</p><ul>' + [...new Set(run.missed.map(id => quizById.get(id).l))].map(l => '<li>' + lessonRef(l) + '</li>').join('') + '</ul>' : '<p>Nothing missed.</p>') + '<div class="tools statusrow"><button class="primary" onclick="startRun(\'' + run.mode + '\')">Another round</button><button onclick="run=null;render()">Done</button></div></section>';
}

// ---- Documentation lookup: the exam allows kubernetes.io, so finding the page fast is a skill of its own.
let doc = null;
function docsView() {
  const c = loadQuiz().cards;
  if (doc) {
    const d = docDrills.find(x => x[0] === doc.id);
    return '<section class="panel quiz"><div class="ey">DOCS LOOKUP</div><h2 id="qh" tabindex="-1">' + esc(d[1]) + '</h2><p>Find the page and section on kubernetes.io/docs, using only the site\'s own search and menu.</p><p><a href="' + K8S_DOCS + 'home/" target="_blank" rel="noopener">Open the documentation (new tab)</a></p>' + (doc.secs === undefined ? '<p class="sub">The clock is running.</p><div class="tools statusrow"><button class="primary" id="found" onclick="docStop(true)">I found it</button><button onclick="docStop(false)">Show me the page</button></div>' : '<div class="callout"><strong>' + (doc.found ? 'Found in ' + doc.secs + ' s.' : 'Here it is.') + '</strong><br><a href="' + K8S_DOCS + d[3] + '" target="_blank" rel="noopener">' + esc(d[2]) + '</a><br><code>/docs/' + esc(d[3]) + '</code></div><div class="tools statusrow"><button class="primary" id="dnext" onclick="docStart()">Next lookup</button><button onclick="doc=null;render()">Back to the list</button></div>') + '</section>';
  }
  return '<section class="panel"><h2>Documentation lookup</h2><p class="sub">' + docDrills.length + ' things you may need during the exam. Time yourself finding each one. Your best time is kept.</p><div class="tools"><button class="primary" onclick="docStart()">Start a lookup</button></div>' + docDrills.map(d => { const b = c['doc-' + d[0]] && c['doc-' + d[0]].best; return '<button class="listbtn" onclick="docStart(\'' + d[0] + '\')"><strong>' + esc(d[1]) + '</strong><br><small>' + (b ? 'Best ' + b + ' s' : 'Not timed yet') + '</small></button>'; }).join('') + '</section>';
}
function docStart(id) {
  const c = loadQuiz().cards;
  if (!id) id = weightedOrder(docDrills.filter(d => !doc || d[0] !== doc.id), d => c['doc-' + d[0]] ? 1 : 4)[0][0];
  doc = { id, t: Date.now() }; render(); focusQ(); scrollTo(0, 0);
}
function docStop(found) {
  doc.secs = Math.max(1, Math.round((Date.now() - doc.t) / 1000)); doc.found = found;
  if (found) {
    const q = loadQuiz(), k = 'doc-' + doc.id, old = q.cards[k];
    q.cards[k] = { box: 1, due: dayKey(1), best: old && old.best ? Math.min(old.best, doc.secs) : doc.secs };
    if (!q.days.includes(dayKey())) q.days.push(dayKey());
    saveQuiz(q);
  }
  render(); $('#dnext').focus();
}

// ---- Read the evidence
let ev = null;
function evidenceView() {
  const c = loadQuiz().cards;
  if (ev) {
    const x = evidenceCases.find(y => y.id === ev.id), done = ev.pick >= 0;
    return '<section class="panel quiz"><div class="ey">READ THE EVIDENCE</div><h2 id="qh" tabindex="-1">' + esc(x.title) + '</h2><pre class="evid" tabindex="0">' + esc(x.ev) + '</pre><h3>' + esc(x.q) + '</h3><div class="opts">' + ev.opts.map(k => '<button class="opt' + (done && k === 0 ? ' ok' : done && k === ev.pick ? ' bad' : '') + '"' + (done ? ' disabled' : '') + ' onclick="evPick(' + k + ')">' + esc(x.o[k]) + (done && k === 0 ? ' (right answer)' : done && k === ev.pick ? ' (your answer)' : '') + '</button>').join('') + '</div>' + (done ? '<div class="callout verdict ' + (ev.pick ? 'bad' : 'ok') + '"><strong>' + (ev.pick ? 'Not this time.' : 'Right.') + '</strong> ' + esc(x.w) + '<br>Lesson: ' + lessonRef(x.l) + '</div>' : '') + '<div class="tools statusrow">' + (done ? '<button class="primary" id="enext" onclick="evNext()">Next case</button>' : '') + '<button onclick="ev=null;render()">Back to the list</button></div></section>';
  }
  const state_ = x => !c[x.id] ? 'New' : c[x.id].box ? 'Solved' : 'Missed';
  return '<section class="panel"><h2>Read the evidence</h2><p class="sub">No terminal: read real output or two manifests and say what is wrong. ' + evidenceCases.filter(x => c[x.id] && c[x.id].box).length + ' of ' + evidenceCases.length + ' solved.</p>' + evidenceCases.map(x => '<button class="listbtn" onclick="evOpen(\'' + x.id + '\')"><strong>' + esc(x.title) + '</strong><br><small>' + state_(x) + ' · ' + esc(shortDom(domOf(x.l))) + '</small></button>').join('') + '</section>';
}
function evOpen(id) { ev = { id, pick: -1, opts: shuffled([0, 1, 2, 3]) }; render(); scrollTo(0, 0); focusQ(); }
function evPick(k) { ev.pick = k; gradeCard(ev.id, k === 0); render(); announce(k ? 'Not this time' : 'Right'); $('#enext').focus(); }
function evNext() { const c = loadQuiz().cards, rest = evidenceCases.filter(x => x.id !== ev.id); evOpen(weightedOrder(rest, x => !c[x.id] ? 5 : c[x.id].box ? 1 : 3)[0].id); }

// ---- Lookup page: errors, glossary, incidents, release changes
let lookTab = 'errors', errQ = '', glossQ = '';
const lookTabs = [['errors', 'Errors'], ['glossary', 'Glossary'], ['incidents', 'Incidents'], ['releases', 'Release changes']];
function setLookTab(k) { lookTab = k; render(); $('#stab-' + k).focus(); }
function matchErrors(text) {
  const t = text.trim();
  if (!t) return errorGuide.map(e => [e, '']);
  const hits = errorGuide.map(e => { const m = t.match(new RegExp(e.re, 'i')); return m ? [e, m[0]] : null; }).filter(Boolean);
  if (hits.length) return hits;
  const tk = qtok(t);
  return tk.length ? errorGuide.filter(e => matchAll(tk, (e.title + ' ' + e.cause).toLowerCase())).map(e => [e, '']) : [];
}
function errList(text) {
  const hits = matchErrors(text), t = text.trim();
  return '<p class="sub" role="status">' + (t ? hits.length + (hits.length === 1 ? ' match' : ' matches') : errorGuide.length + ' common errors') + '</p>' + (hits.length ? hits.map(([e, m]) => '<section class="panel err" id="err-'+e.id+'" tabindex="-1"><h2>' + esc(e.title) + '</h2>' + (m ? '<p class="sub">Matched: <code>' + esc(m) + '</code></p>' : '') + '<p>' + esc(e.cause) + '</p><pre>' + esc(e.fix) + '</pre><p class="sub">Lesson: ' + lessonRef(e.l) + '</p></section>').join('') : '<p class="empty">No known error matches. Read the Events at the end of <code>kubectl describe</code>, then the logs.</p>');
}
function errFilter(v) { errQ = v; $('#errs').innerHTML = errList(v); addCopy($('#errs')); }
function glossList(q) { const tk = qtok(q), l = glossary.filter(([t, d]) => !tk.length || matchAll(tk, (t + ' ' + d).toLowerCase())); return l.length ? '<dl class="gloss">' + l.map(([t, d]) => '<dt>' + esc(t) + '</dt><dd>' + esc(d) + '</dd>').join('') + '</dl>' : '<p class="empty">No term matches.</p>'; }
function lookupPage() {
  let body;
  if (lookTab === 'errors') body = '<section class="panel"><label class="cmdin"><span>Paste an error message, or type a word</span><textarea id="errq" rows="3" spellcheck="false" oninput="errFilter(this.value)" placeholder="0/3 nodes are available: 3 Insufficient cpu">' + esc(errQ) + '</textarea></label><p class="sub">What you paste stays in this browser.</p></section><div id="errs">' + errList(errQ) + '</div>';
  else if (lookTab === 'glossary') body = '<section class="panel"><input class="wide" type="search" aria-label="Filter the glossary" placeholder="Filter terms…" value="' + esc(glossQ) + '" oninput="glossQ=this.value;$(\'#gloss\').innerHTML=glossList(glossQ)"><div id="gloss">' + glossList(glossQ) + '</div></section>';
  else if (lookTab === 'incidents') body = '<p class="sub">Public outages, summarised in our own words. Read the original for the detail.</p>' + incidents.map(i => '<section class="panel"><div class="ey">' + esc(i.org.toUpperCase()) + ' · ' + esc(i.date) + '</div><h2>' + esc(i.title) + '</h2><p>' + esc(i.what) + '</p><h3>Chain of causes</h3><ol>' + i.chain.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol><h3>Take away</h3><ul>' + i.take.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p class="sub">Practise: ' + i.l.map(lessonRef).join(', ') + '</p><p><a href="' + i.url + '" target="_blank" rel="noopener">' + esc(i.link || 'Original account') + '</a></p></section>').join('');
  else body = '<p class="sub">Changes worth knowing for the CKA. This app\'s content is validated against v' + targetVersion + '. Check the exam\'s current Kubernetes version on the Linux Foundation page.</p>' + releaseNotes.map(r => '<section class="panel"><div class="ey">' + esc(r.date.toUpperCase()) + '</div><h2>Kubernetes ' + r.v + '</h2><ul>' + r.items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p><a href="' + r.url + '" target="_blank" rel="noopener">Release post</a></p></section>').join('');
  return tabBar(lookTabs, lookTab, 'setLookTab', 'Lookup sections') + body;
}

// ---- Debrief of a mock task
function debriefHtml(title, ns, open) {
  const d = taskDebrief[title];
  if (!d) return '';
  const q = s => ns ? s.replaceAll('<ns>', ns) : s;
  return '<details class="debrief"' + (open ? ' open' : '') + '><summary>Debrief: ' + esc(title) + '</summary><p><b>What it tests.</b> ' + esc(q(d[0])) + '</p><p><b>One way to solve it.</b></p><pre>' + esc(q(d[1])) + '</pre><p><b>How to spot or confirm it.</b> ' + esc(q(d[2])) + '</p><p><b>The tempting wrong move.</b> ' + esc(q(d[3])) + '</p></details>';
}
function showDebrief(id) { modal('<h2>' + esc(examCases[id][1]) + '</h2><p>' + esc(examCases[id][2]) + '</p>' + debriefHtml(examCases[id][1], '', true)); }

// ---- Weak spots: the latest result of every task that has been in a full mock
function taskRecord() {
  const seen = new Map(); // title -> {passed: ever, last: latest passed}
  state.history.forEach(h => (Array.isArray(h.results) ? h.results : []).forEach(r => {
    const row = r && examCases[r.id]; if (!row) return;
    const ok = r.points >= (r.max ?? 5) - 0.001, rec = seen.get(row[1]);
    if (!rec) seen.set(row[1], { passed: ok, last: ok, id: r.id }); else if (ok) rec.passed = true;
  }));
  return seen;
}
// Failed last time: 4 times as likely as a task passed last time. Never drawn: twice as likely.
function drawTasks(candidates, count, weak) {
  if (!weak) return shuffled(candidates).slice(0, count);
  const rec = taskRecord();
  return weightedOrder(candidates, x => { const r = rec.get(x.row[1]); return !r ? 2 : r.last ? 1 : 4; }).slice(0, count);
}

// ---- Competency coverage (Mock exams page)
function coveragePanel() {
  const rec = taskRecord(), rows = competencies.map(c => ({ c, tried: c[2].some(t => rec.has(t)), passed: c[2].some(t => rec.get(t)?.passed) })), n = rows.filter(r => r.tried).length, p = rows.filter(r => r.passed).length;
  return '<details class="panel coverage"><summary><h2>Competency coverage: ' + n + ' of ' + competencies.length + ' practised</h2></summary><p class="sub">' + p + ' passed at least once. Counted from full mocks. ✓ passed, ● tried, ○ not yet.</p>' + domains.map((d, g) => '<h3>' + esc(d[0]) + '</h3><ul class="cov">' + rows.filter(r => r.c[0] === g).map(r => '<li><b aria-hidden="true" class="' + (r.passed ? 'ok' : r.tried ? 'warn' : '') + '">' + (r.passed ? '✓' : r.tried ? '●' : '○') + '</b><span>' + esc(r.c[1]) + '<span class="sr"> (' + (r.passed ? 'passed' : r.tried ? 'tried' : 'not practised') + ')</span><small>Mock tasks: ' + r.c[2].map(esc).join(', ') + '. Lessons: ' + r.c[3].map(lessonRef).join(', ') + '</small></span></li>').join('') + '</ul>').join('') + '</details>';
}

// ---- Daily task and what to study next (Overview)
function hashStr(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function todaysQuestion() { return quizBank[hashStr('q' + dayKey()) % quizBank.length]; }
function todaysLesson() { const open = topics.filter(t => lvl(t) < 2), pool = open.length ? open : topics; return pool[hashStr('l' + dayKey()) % pool.length]; }
function answerToday() { run = { mode: 'questions', ids: [todaysQuestion().id], i: 0, right: 0, missed: [] }; quizTab = 'questions'; prepare(); go(8); focusQ(); }
function reviewDue() { quizDom = -1; const ids = dueIds().slice(0, 10); quizTab = 'questions'; run = null; go(8); startRun('questions', ids); }
function todayPanel() {
  const q = loadQuiz(), n = streak(q.days), did = q.days.includes(dayKey()), tq = todaysQuestion(), answered = q.cards[tq.id]?.seen === dayKey(), tl = todaysLesson(), due = dueIds().length;
  // no debriefs while a full mock is running: they hold the solutions
  const failed = state.exam?.phase === 'active' ? [] : [...taskRecord().values()].filter(r => !r.last).slice(0, 3);
  const install = '<button id="installbtn" class="quick" onclick="installApp()"' + (installEvent ? '' : ' hidden') + '>Install as an app<span>↓</span></button>';
  return '<section class="panel today"><h2>Today</h2><p class="sub">' + (n ? n + '-day study streak' + (did ? '.' : '. Study today to keep it.') : 'Answer a question or finish a lesson to start a streak.') + '</p><button class="quick" onclick="answerToday()">Question of the day' + (answered ? ' (done)' : '') + '<span>›</span></button><button class="quick" onclick="topic(\'' + tl.id + '\')">Lab task: ' + esc(data(tl)[0]) + '<span>›</span></button>' + (due ? '<button class="quick" onclick="reviewDue()">' + due + (due === 1 ? ' question' : ' questions') + ' due for review<span>›</span></button>' : '') + (failed.length ? '<h3>Missed in your mocks</h3>' + failed.map(r => '<button class="quick" onclick="showDebrief(' + r.id + ')">' + esc(examCases[r.id][1]) + '<span>›</span></button>').join('') : '') + install + '</section>';
}

// ---- Lesson additions
// Files and objects a lesson's commands assume (lessonSetup, library-data.js), shown under the Hands-on task.
function labSetup(id) {
  const s = lessonSetup[id];
  if (!s) return '';
  return '<div class="callout labsetup"><h3>Lab setup</h3><p>' + esc(s[0]) + '</p>' + (s[1] ? '<pre>' + esc(s[1]) + '</pre>' : '') + (s[2] ? '<details><summary>Clean up afterwards</summary><pre>' + esc(s[2]) + '</pre></details>' : '') + '</div>';
}
function lessonMore(id) {
  const x = lessonExtras[id];
  return x ? '<h2>Break it</h2><p>' + esc(x[0]) + ' <small>Use a lab cluster you can rebuild, and undo the change afterwards.</small></p><h2>Teach it back</h2><p>Answer out loud, as if to a colleague: ' + esc(x[1]) + '</p>' : '';
}

// ---- Full backup: progress, edits, exam history, quiz cards, study days and settings. Version 1 files still import.
const UI_KEYS = { 'kube.ui.theme': v => v === 'light' || v === 'dark', 'kube.ui.rail': v => v === '0' || v === '1', 'kube.ui.labReady': v => v === '1', 'kube.ui.lastLesson': v => /^\d-\d{1,2}$/.test(v), 'kube.ui.lastStudy': v => /^\d{1,15}$/.test(v), 'kube.ui.openDomains': v => /^\[[\d,]{0,20}\]$/.test(v) };
function backupData() {
  const { levels, edits, yaml, history } = state, settings = {};
  for (const k of Object.keys(UI_KEYS)) { const v = uiGet(k); if (v !== null) settings[k] = v; }
  return { app: 'kubelab', version: 2, levels, edits, yaml, history, quiz: loadQuiz(), settings };
}
function cleanSettings(s) { return isObj(s) ? Object.fromEntries(Object.entries(s).filter(([k, v]) => Object.hasOwn(UI_KEYS, k) && typeof v === 'string' && UI_KEYS[k](v))) : {}; }
function applySettings(s) {
  for (const [k, v] of Object.entries(s)) uiSet(k, v);
  const root = document.documentElement.classList;
  if (s['kube.ui.theme']) root.toggle('light', s['kube.ui.theme'] === 'light');
  if (s['kube.ui.rail']) document.body.classList.toggle('rail', s['kube.ui.rail'] === '1');
  if (s['kube.ui.openDomains']) try { openDom = new Set(JSON.parse(s['kube.ui.openDomains']).filter(Number.isInteger)); } catch (e) {}
}

// ---- Offline and install. The service worker fetches from the network first, so an online visit is always current.
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; const b = document.getElementById('installbtn'); if (b) b.hidden = false; });
function installApp() { if (!installEvent) return; installEvent.prompt(); installEvent = null; const b = document.getElementById('installbtn'); if (b) b.hidden = true; }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
// another tab changed the quiz store: repaint the pages that show it
window.addEventListener('storage', e => { if (e.key === QKEY && typeof page === 'number' && page === 0 && !lesson) render(); });
