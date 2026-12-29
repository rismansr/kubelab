// Mock exams: the start page, the 30-minute quick mock, the exam history and the competency coverage.
let labAsk = false; // the "do you have a cluster?" question is open
const QUICK_MINUTES = 30;

function mocksPage() {
  if (state.exam && !state.sim) {
    const phase = { active: 'running', review: 'waiting for your self-assessment' }[state.exam.phase] || 'being prepared';
    return `<section class="panel"><h2>Full exam in progress</h2><p>A full CKA mock exam is ${phase}. Finish it before starting another mock exam.</p><button class="primary" onclick="go(${P.fullMock})">Go to full exam</button></section>`; // no history here: its debriefs hold solutions
  }
  return state.sim ? quickMockView() + historyPanel() : mockStart() + coveragePanel() + historyPanel();
}
function mockStart() {
  const quick = labAsk
    ? '<div class="callout labask" role="group" aria-label="Before you start"><strong>Do you have a lab cluster ready?</strong> The 30-minute timer starts as soon as you continue, and the tasks need kubectl access to your own cluster.<div class="tools"><button class="primary" onclick="labOk()">Yes, start the timer</button><button onclick="labAsk=false;go(' +
      P.practice +
      ')">No, show me how to build the lab</button><button onclick="labAsk=false;render()">Cancel</button></div></div>'
    : '<button class="primary" onclick="quickMock()">Start quick mock</button>';
  return `<p class="lead">A mock exam is timed and graded. You work in your own lab cluster with a terminal beside this page, and KubeLab scores what its check scripts can verify.</p><p class="callout"><strong>Mock exams run on your own kubeadm cluster, not in the browser.</strong> You need three VMs (6 vCPU and 8 GB RAM in total), with a terminal beside this page on a desktop browser. <a href="#practice">Build the practice lab</a></p>
<div class="startgrid"><section class="startcard" aria-labelledby="qh"><p class="ey">Quick mock</p><h2 id="qh">30 minutes · 5 tasks</h2><p>One task from each domain, picked at random. Use it for a quick check between lessons. You tick off each task yourself once its verification commands pass.</p>${quick}</section>
<section class="startcard" aria-labelledby="fh"><p class="ey">Full mock</p><h2 id="fh">120 minutes · 20 tasks</h2><p>The real exam length: 100 points over 20 tasks drawn from a pool of ${examCases.length}, with the official domain weights (${allocation[0]} cluster architecture, ${allocation[1]} workloads, ${allocation[2]} networking, ${allocation[3]} storage, ${allocation[4]} troubleshooting). KubeLab generates a setup script and a check script, and you review the rest yourself.</p><button class="primary" onclick="go(${P.fullMock})">Set up a full mock</button></section></div>
<p class="sub fineprint">The official exam includes 15–20 tasks. KubeLab keeps the official domain weights and gives harder tasks more points inside a domain; the real exam weights tasks individually.</p>
<p class="linkrow"><a href="https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad" target="_blank" rel="noopener">Candidate instructions</a><a href="https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/" target="_blank" rel="noopener">CKA domains</a></p>`;
}

// ---- Quick mock: the hands-on task of one random lesson per domain, ticked off by the learner
function quickMock() {
  if (labReady()) return startSim();
  labAsk = true;
  render();
  $('.labask button').focus();
}
function labOk() {
  uiSet('kube.ui.labReady', '1');
  labAsk = false;
  startSim();
}
function startSim() {
  primeAudio();
  state.sim = {
    ids: domains.map((_, g) => shuffled(inDomain(g))[0].id),
    duration: QUICK_MINUTES,
    end: Date.now() + QUICK_MINUTES * 60000,
    checks: {},
  };
  save();
  render();
}
function quickMockView() {
  const sim = state.sim,
    over = sim.end <= Date.now(),
    buttons =
      '<div class="tools"><button class="primary" onclick="finish()">Finish and save results</button><button onclick="discardSim()">Discard attempt</button></div>';
  const task = id => {
    const t = topicById.get(id),
      v = data(t);
    return `<section class="simtask"><p class="ey">${esc(domains[t.g][0])}</p><h2>${esc(v[0])}</h2><p>${esc(v[4])}</p><details><summary>Verification commands</summary>${term(v[5])}</details><label class="check"><input type="checkbox" ${sim.checks[id] ? 'checked' : ''} onchange="state.sim.checks['${id}']=this.checked;save()"> Result verified</label></section>`;
  };
  return `<section class="simrun"><div class="simbar"><p class="ey">Quick mock · ${over ? 'time is up' : 'time remaining'}</p><div id="simclock" class="clock" role="timer" aria-label="Time remaining"></div>${over ? '<p class="expired">Save what you have verified so far, or discard this attempt and start a new one.</p>' + buttons : ''}</div>${sim.ids.map(task).join('')}${buttons}</section>`;
}
function finish() {
  const { ids, checks, duration } = state.sim;
  const breakdown = domains.map(([, weight], g) => {
    const tasks = ids.filter(id => topicById.get(id).g === g),
      passed = tasks.filter(id => checks[id]).length;
    return { passed, total: tasks.length, points: (weight * passed) / tasks.length };
  });
  state.history.unshift({
    date: new Date().toISOString(),
    score: Math.round(breakdown.reduce((sum, b) => sum + b.points, 0)),
    count: breakdown.reduce((sum, b) => sum + b.passed, 0),
    total: ids.length,
    duration: duration ?? QUICK_MINUTES,
    breakdown,
  });
  endSim();
  activity();
  render();
}
function endSim() {
  delete state.sim;
  save();
  banner('');
}
function discardSim() {
  modal(
    '<h2>Discard this quick mock?</h2><p>The attempt is dropped and nothing is added to your exam history. You can start a new quick mock straight away.</p><div class="tools"><button class="primary" onclick="endSim();dlg.close();render();announce(\'Quick mock discarded\')">Discard attempt</button><button onclick="dlg.close()">Keep it</button></div>',
  );
}

// ---- Exam history
function historyPanel() {
  const num = v => +(+v).toFixed(1);
  const row = h => {
    const line = `${fmtStamp(h.date)} · ${h.duration ?? 30} min · ${h.count}/${h.total ?? 5} tasks · <b>${h.score}/100</b>`;
    if (h.results && h.breakdown)
      return `<details class="check"><summary>${line} · ${h.score >= passMark ? 'Target reached' : 'More practice needed'}</summary><p>Score from check-script results and your own review. The target is ${passMark}/100. Domain totals follow the official domain weights; tasks inside a domain carry difficulty weights.</p><ul>${h.breakdown.map((b, g) => `<li>${esc(domains[g][0])} · ${num(b.points)}/${b.max ?? domains[g][1]} points</li>`).join('')}</ul><h3>Tasks</h3><ol>${h.results.map(r => `<li>${esc(examCases[r.id][1])} · ${num(r.points)}/${num(r.max ?? 5)}</li>`).join('')}</ol><h3>Debriefs</h3>${h.results.map(r => debriefHtml(examCases[r.id][1])).join('')}</details>`;
    if (!h.breakdown) return `<p class="check">${line}</p>`;
    return `<details class="check"><summary>${line}</summary><ul>${h.breakdown.map((b, g) => `<li>${esc(domains[g][0])} · ${b.passed}/${b.total} tasks</li>`).join('')}</ul></details>`;
  };
  return `<section class="panel"><h2>Exam history</h2>${state.history.map(row).join('') || '<p>Your results will appear here after your first mock exam.</p>'}</section>`;
}

// ---- Competency coverage, counted from full mocks
function coveragePanel() {
  const rec = taskRecord(),
    rows = competencies.map(([g, name, tasks, lessons]) => ({
      g,
      name,
      tasks,
      lessons,
      tried: tasks.some(t => rec.has(t)),
      passed: tasks.some(t => rec.get(t)?.passed),
    })),
    count = key => rows.filter(r => r[key]).length;
  const item = r => {
    const [mark, cls, text] = r.passed ? ['✓', 'ok', 'passed'] : r.tried ? ['●', 'warn', 'tried'] : ['○', '', 'not practised'];
    return `<li><b aria-hidden="true" class="${cls}">${mark}</b><span>${esc(r.name)}<span class="sr"> (${text})</span><small>Mock tasks: ${r.tasks.map(esc).join(', ')}. Lessons: ${r.lessons.map(lessonRef).join(', ')}</small></span></li>`;
  };
  return `<details class="panel coverage"><summary><h2>Competency coverage: ${count('tried')} of ${rows.length} practised</h2></summary><p class="sub">${count('passed')} passed at least once. Counted from full mocks. ✓ passed, ● tried, ○ not yet.</p>${domains.map(([name], g) => `<h3>${esc(name)}</h3><ul class="cov">${rows.filter(r => r.g === g).map(item).join('')}</ul>`).join('')}</details>`;
}

// ---- Weak spots: the latest result of every task that has been in a full mock
function taskRecord() {
  const seen = new Map(); // title -> { passed: ever, last: latest passed, id }
  for (const h of state.history)
    for (const r of Array.isArray(h.results) ? h.results : []) {
      const row = r && examCases[r.id];
      if (!row) continue;
      const ok = r.points >= (r.max ?? 5) - 0.001,
        rec = seen.get(row[1]);
      if (!rec) seen.set(row[1], { passed: ok, last: ok, id: r.id });
      else if (ok) rec.passed = true;
    }
  return seen;
}
// Failed last time: 4 times as likely as a task passed last time. Never drawn: twice as likely.
function drawTasks(candidates, count, weak) {
  if (!weak) return shuffled(candidates).slice(0, count);
  const rec = taskRecord();
  return weightedOrder(candidates, x => {
    const r = rec.get(x.row[1]);
    return !r ? 2 : r.last ? 1 : 4;
  }).slice(0, count);
}

// ---- Debrief of a mock task: shown after grading, never while the exam runs
function debriefHtml(title, ns, open) {
  const d = taskDebrief[title];
  if (!d) return '';
  const [tests, solution, spot, trap] = ns ? d.map(s => s.replaceAll('<ns>', ns)) : d;
  return `<details class="debrief"${open ? ' open' : ''}><summary>Debrief: ${esc(title)}</summary><p><b>What it tests.</b> ${esc(tests)}</p><p><b>One way to solve it.</b></p>${term(solution)}<p><b>How to spot or confirm it.</b> ${esc(spot)}</p><p><b>The tempting wrong move.</b> ${esc(trap)}</p></details>`;
}
function showDebrief(id) {
  const [, title, text] = examCases[id];
  modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p>${debriefHtml(title, '', true)}`);
}
