// The Quiz page: questions, flashcards, documentation lookups and evidence cases.

// ---- Page
let quizTab = 'questions',
  quizDom = -1, // -1 = every domain
  run = null; // the round in progress: { mode, ids, i, right, missed, … }
const quizTabs = [
  ['questions', 'Questions'],
  ['cards', 'Flashcards'],
  ['docs', 'Docs lookup'],
  ['evidence', 'Read the evidence'],
];
function tabBar(list, current, onclick, label, idPrefix = 'stab-') {
  const tab = ([key, name]) =>
    `<button id="${idPrefix}${key}" aria-pressed="${current === key}" class="tab${current === key ? ' sel' : ''}" onclick="${onclick}('${key}')">${name}</button>`;
  return `<div class="tools sidetabs" role="group" aria-label="${label}">${list.map(tab).join('')}</div>`;
}
function setQuizTab(k) {
  quizTab = k;
  run = null;
  render();
  $('#stab-' + k).focus();
}
function quizPage() {
  return tabBar(quizTabs, quizTab, 'setQuizTab', 'Quiz sections') + quizBody();
}
function quizBody() {
  if (quizTab === 'docs') return doc ? docView() : docList();
  if (quizTab === 'evidence') return ev ? evidenceView() : evidenceList();
  if (!run || run.mode !== quizTab) return quizStart();
  if (run.i >= run.ids.length) return runEnd();
  return quizTab === 'cards' ? cardView() : questionView();
}
function quizStart() {
  const cards = loadQuiz().cards,
    seen = quizBank.filter(x => cards[x.id]),
    known = seen.filter(x => cards[x.id].box >= 3).length,
    flash = quizTab === 'cards';
  return `<section class="panel"><h2>${flash ? 'Flashcards' : 'Practice questions'}</h2><p>${
    flash
      ? 'Say the answer to yourself, turn the card, and mark whether you knew it.'
      : 'Multiple choice, typed commands and ordering. No cluster needed.'
  } A right answer comes back after 1, 3, 7 and then 21 days. A wrong one comes back today.</p><dl class="stats"><div><dt>Due for review</dt><dd>${dueIds().length}</dd></div><div><dt>Seen</dt><dd>${seen.length} <small>of ${quizBank.length}</small></dd></div><div><dt>Well known</dt><dd>${known}</dd></div></dl><div class="tools statusrow"><button class="primary" onclick="startRun('${quizTab}')">${flash ? 'Start 10 cards' : 'Start 10 questions'}</button><label class="flt"><span>Domain</span><select id="qdom" onchange="quizDom=+this.value"><option value="-1">All, by exam weight</option>${domains.map(([, weight], g) => `<option value="${g}"${quizDom === g ? ' selected' : ''}>${esc(shortDom(g))} (${weight}%)</option>`).join('')}</select></label></div></section>`;
}

// ---- A round of questions or cards
function startRun(mode, ids) {
  quizTab = mode;
  run = { mode, ids: ids || pickQuestions(quizDom, 10), i: 0, right: 0, missed: [] };
  prepare();
  render();
  focusQ();
}
function prepare() {
  if (!run || run.i >= run.ids.length) return;
  const q = quizById.get(run.ids[run.i]),
    order = () => shuffled(q.o.map((_, i) => i));
  Object.assign(run, { checked: null, shown: false, typed: '', pick: -1, opts: q.t === 'm' ? order() : [] });
  if (q.t === 'o')
    do run.order = order();
    while (run.order.every((v, i) => v === i));
}
function focusQ() {
  $('#qh')?.focus();
}
const stopButton = '<button onclick="run=null;render()">Stop</button>';
const runHead = (word, q) =>
  `<p class="ey">${word} ${run.i + 1} of ${run.ids.length} · ${esc(shortDom(domOf(q.l)))}</p>${progressBar((100 * run.i) / run.ids.length)}<h2 id="qh" tabindex="-1">${esc(q.q)}</h2>`;
const listOf = (tag, items) => `<${tag}>${items.map(s => `<li>${esc(s)}</li>`).join('')}</${tag}>`;

// What the learner answers with, by question type
const ANSWER_VIEWS = {
  m: (q, done) =>
    `<fieldset class="opts"><legend class="sr">Answers</legend>${run.opts
      .map(k => {
        const right = done && k === 0,
          wrong = done && k === run.pick && k !== 0;
        return `<label class="opt${right ? ' ok' : wrong ? ' bad' : ''}"><input type="radio" name="qo" value="${k}"${run.pick === k ? ' checked' : ''}${done ? ' disabled' : ''} onchange="run.pick=+this.value"><span>${esc(q.o[k])}${right ? ' <b>(right answer)</b>' : wrong ? ' <b>(your answer)</b>' : ''}</span></label>`;
      })
      .join('')}</fieldset>`,
  c: (q, done) =>
    `<label class="cmdin"><span>Your command</span><input id="qcmd" class="wide" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(run.typed)}"${done ? ' readonly' : ''} oninput="run.typed=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();checkAnswer()}"></label>${done ? '<p class="sub">One way:</p>' + term(q.a[0]) : ''}`,
  o: (q, done) => {
    const step = (k, i) =>
      `<li><span>${esc(q.o[k])}</span>${done ? '' : `<span class="ob"><button id="up${i}" aria-label="Move up: ${esc(q.o[k])}"${i ? '' : ' disabled'} onclick="moveStep(${i},-1)">↑</button><button id="dn${i}" aria-label="Move down: ${esc(q.o[k])}"${i < run.order.length - 1 ? '' : ' disabled'} onclick="moveStep(${i},1)">↓</button></span>`}</li>`;
    return `<ol class="order">${run.order.map(step).join('')}</ol>${done && !run.checked ? '<p class="sub">Right order:</p>' + listOf('ol', q.o) : ''}`;
  },
};
const verdict = (right, why, lesson, extra = '') =>
  `<div class="callout verdict ${right ? 'ok' : 'bad'}"><strong>${right ? 'Right.' : 'Not this time.'}</strong> ${esc(why)}<br>Lesson: ${lessonRef(lesson)}${extra}</div>`;
function questionView() {
  const q = quizById.get(run.ids[run.i]),
    done = run.checked !== null,
    last = run.i === run.ids.length - 1;
  const appeal =
    q.t === 'c' && !run.checked
      ? '<div class="tools"><button class="quiet" onclick="countRight()">My command does the same, count it as right</button></div>'
      : '';
  return `<section class="panel quiz">${runHead('Question', q)}${ANSWER_VIEWS[q.t](q, done)}${done ? verdict(run.checked, q.w, q.l, appeal) : ''}<div class="tools statusrow">${
    done
      ? `<button class="primary" id="qnext" onclick="nextItem()">${last ? 'See the result' : 'Next question'}</button>`
      : '<button class="primary" id="qcheck" onclick="checkAnswer()">Check answer</button>'
  }${stopButton}</div></section>`;
}
function moveStep(i, d) {
  const j = i + d;
  [run.order[i], run.order[j]] = [run.order[j], run.order[i]];
  render();
  const [same, other] = d < 0 ? ['#up', '#dn'] : ['#dn', '#up'],
    b = $(same + j);
  (b && !b.disabled ? b : $(other + j)).focus();
}
function checkAnswer() {
  if (!run || run.checked !== null) return;
  const q = quizById.get(run.ids[run.i]);
  if (q.t === 'm' && run.pick < 0) {
    announce('Choose an answer first');
    return $('.opts input').focus();
  }
  if (q.t === 'c' && !run.typed.trim()) {
    announce('Type a command first');
    return $('#qcmd').focus();
  }
  run.checked = q.t === 'm' ? run.pick === 0 : q.t === 'c' ? cmdRight(q, run.typed) : run.order.every((v, i) => v === i);
  gradeCard(q.id, run.checked);
  if (run.checked) run.right++;
  else run.missed.push(q.id);
  render();
  announce(run.checked ? 'Right' : 'Not this time');
  $('#qnext').focus();
}
function countRight() {
  const id = run.ids[run.i];
  run.checked = true;
  run.right++;
  run.missed = run.missed.filter(x => x !== id);
  gradeCard(id, true);
  render();
  $('#qnext').focus();
}
function nextItem() {
  run.i++;
  prepare();
  render();
  focusQ();
}
function cardView() {
  const q = quizById.get(run.ids[run.i]),
    back = { m: () => `<p><b>${esc(q.o[0])}</b></p>`, c: () => term(q.a[0]), o: () => listOf('ol', q.o) }[q.t];
  return `<section class="panel quiz">${runHead('Card', q)}${
    run.shown
      ? `<div class="callout">${back()}<p>${esc(q.w)}</p>Lesson: ${lessonRef(q.l)}</div><div class="tools statusrow"><button class="primary" id="knew" onclick="markCard(true)">I knew it</button><button onclick="markCard(false)">I missed it</button>${stopButton}</div>`
      : `<div class="tools statusrow"><button class="primary" id="flip" onclick="run.shown=true;render();$('#knew').focus()">Show the answer</button>${stopButton}</div>`
  }</section>`;
}
function markCard(right) {
  const id = run.ids[run.i];
  gradeCard(id, right);
  if (right) run.right++;
  else run.missed.push(id);
  nextItem();
}
function runEnd() {
  const lessons = [...new Set(run.missed.map(id => quizById.get(id).l))];
  return `<section class="panel quiz"><h2 id="qh" tabindex="-1">${run.right} of ${run.ids.length}${run.mode === 'cards' ? ' known' : ' right'}</h2>${
    lessons.length ? `<p>Read these again:</p><ul>${lessons.map(l => `<li>${lessonRef(l)}</li>`).join('')}</ul>` : '<p>Nothing missed.</p>'
  }<div class="tools statusrow"><button class="primary" onclick="startRun('${run.mode}')">Another round</button><button onclick="run=null;render()">Done</button></div></section>`;
}

// ---- Documentation lookup: the exam allows kubernetes.io, so finding the page fast is a skill of its own
let doc = null; // the lookup in progress: { id, t, secs, found }
function docList() {
  const cards = loadQuiz().cards;
  const row = ([id, task]) => {
    const best = cards['doc-' + id]?.best;
    return `<button class="listbtn" onclick="docStart('${id}')"><strong>${esc(task)}</strong><span>${best ? 'Best ' + best + ' s' : 'Not timed yet'}</span></button>`;
  };
  return `<section class="panel"><h2>Documentation lookup</h2><p>${docDrills.length} things you may need during the exam. Time yourself finding each one. Your best time is kept.</p><div class="tools"><button class="primary" onclick="docStart()">Start a lookup</button></div>${docDrills.map(row).join('')}</section>`;
}
function docView() {
  const [, task, title, path] = docDrills.find(x => x[0] === doc.id);
  const running = `<p class="sub">The clock is running.</p><div class="tools statusrow"><button class="primary" id="found" onclick="docStop(true)">I found it</button><button onclick="docStop(false)">Show me the page</button></div>`,
    done = `<div class="callout"><strong>${doc.found ? 'Found in ' + doc.secs + ' s.' : 'Here it is.'}</strong><br><a href="${K8S_DOCS + path}" target="_blank" rel="noopener">${esc(title)}</a><br><code>/docs/${esc(path)}</code></div><div class="tools statusrow"><button class="primary" id="dnext" onclick="docStart()">Next lookup</button><button onclick="doc=null;render()">Back to the list</button></div>`;
  return `<section class="panel quiz"><p class="ey">Docs lookup</p><h2 id="qh" tabindex="-1">${esc(task)}</h2><p>Find the page and section on kubernetes.io/docs, using only the site's own search and menu.</p><p><a href="${K8S_DOCS}home/" target="_blank" rel="noopener">Open the documentation (new tab)</a></p>${doc.secs === undefined ? running : done}</section>`;
}
function docStart(id) {
  const cards = loadQuiz().cards,
    rest = docDrills.filter(d => !doc || d[0] !== doc.id);
  doc = { id: id || weightedOrder(rest, d => (cards['doc-' + d[0]] ? 1 : 4))[0][0], t: Date.now() };
  render();
  focusQ();
  scrollTo(0, 0);
}
function docStop(found) {
  doc.secs = Math.max(1, Math.round((Date.now() - doc.t) / 1000));
  doc.found = found;
  if (found) {
    const q = loadQuiz(),
      key = 'doc-' + doc.id,
      best = q.cards[key]?.best;
    q.cards[key] = { box: 1, due: dayKey(1), best: best ? Math.min(best, doc.secs) : doc.secs };
    if (!q.days.includes(dayKey())) q.days.push(dayKey());
    saveQuiz(q);
  }
  render();
  $('#dnext').focus();
}

// ---- Read the evidence: real output or manifests, and one question about them
let ev = null; // the open case: { id, pick, opts }
function evidenceList() {
  const cards = loadQuiz().cards,
    solved = evidenceCases.filter(x => cards[x.id]?.box).length,
    mark = x => (!cards[x.id] ? 'New' : cards[x.id].box ? 'Solved' : 'Missed');
  const row = x =>
    `<button class="listbtn" onclick="evOpen('${x.id}')"><strong>${esc(x.title)}</strong><span>${mark(x)} · ${esc(shortDom(domOf(x.l)))}</span></button>`;
  return `<section class="panel"><h2>Read the evidence</h2><p>No terminal: read real output or two manifests and say what is wrong. ${solved} of ${evidenceCases.length} solved.</p>${evidenceCases.map(row).join('')}</section>`;
}
function evidenceView() {
  const x = evidenceCases.find(y => y.id === ev.id),
    done = ev.pick >= 0;
  const option = k => {
    const right = done && k === 0,
      wrong = done && k === ev.pick && k !== 0;
    return `<button class="opt${right ? ' ok' : wrong ? ' bad' : ''}"${done ? ' disabled' : ''} onclick="evPick(${k})">${esc(x.o[k])}${right ? ' (right answer)' : wrong ? ' (your answer)' : ''}</button>`;
  };
  return `<section class="panel quiz"><p class="ey">Read the evidence</p><h2 id="qh" tabindex="-1">${esc(x.title)}</h2>${term(x.ev, 'Evidence')}<h3>${esc(x.q)}</h3><div class="opts">${ev.opts.map(option).join('')}</div>${done ? verdict(ev.pick === 0, x.w, x.l) : ''}<div class="tools statusrow">${done ? '<button class="primary" id="enext" onclick="evNext()">Next case</button>' : ''}<button onclick="ev=null;render()">Back to the list</button></div></section>`;
}
function evOpen(id) {
  ev = { id, pick: -1, opts: shuffled([0, 1, 2, 3]) };
  render();
  scrollTo(0, 0);
  focusQ();
}
function evPick(k) {
  ev.pick = k;
  gradeCard(ev.id, k === 0);
  render();
  announce(k ? 'Not this time' : 'Right');
  $('#enext').focus();
}
function evNext() {
  const cards = loadQuiz().cards,
    rest = evidenceCases.filter(x => x.id !== ev.id);
  evOpen(weightedOrder(rest, x => (!cards[x.id] ? 5 : cards[x.id].box ? 1 : 3))[0].id);
}
