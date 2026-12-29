// Overview: one next step, the path from lessons to a full mock, readiness by domain, today's work, drill timer and backup.

// What the last mock says about each domain, joined with lesson progress.
function readiness() {
  const usable = state.history.filter(h => Array.isArray(h.breakdown) && h.breakdown.length === domains.length && Number.isFinite(h.score)),
    last = usable.find(h => h.results) || usable[0],
    full = !!(last && last.results);
  // points lost in a domain: from stored points when numeric, else from passed/total (older entries); null = no task in that domain
  const lossOf = (g, b) => {
    if (!b || !(b.total > 0)) return null;
    return typeof b.points === 'number' && Number.isFinite(b.points) ? domains[g][1] - b.points : domains[g][1] * (1 - b.passed / b.total);
  };
  const rows = domains.map(([name, weight], g) => {
    const list = inDomain(g),
      m = mastered(list),
      b = last && last.breakdown[g];
    return { g, name, w: weight, n: list.length, m, pct: Math.round((100 * m) / list.length), b, lost: lossOf(g, b) };
  });
  const tested = rows.filter(d => d.lost !== null),
    focus = last && tested.length ? [...tested].sort((a, b) => b.lost - a.lost || b.w - a.w)[0] : null,
    best = last ? Math.max(...usable.filter(h => !!h.results === full).map(h => h.score)) : null;
  return { rows, last, full, focus, best };
}

const lessonButton = (t, label) => (t ? `<button class="primary" id="nextbtn" onclick="topic('${t.id}')">${esc(label + data(t)[0])}</button>` : '');
const openLesson = list => list.find(t => lvl(t) === 1) || list.find(t => lvl(t) === 0);

// The one thing to do next. Returns { context, title, text, actions } as HTML.
function nextStep(r, started) {
  if (state.sim) {
    const over = state.sim.end <= Date.now(),
      verified = Object.values(state.sim.checks).filter(Boolean).length + ' of ' + state.sim.ids.length + ' tasks verified. ';
    return {
      context: over ? 'Quick mock · time is up' : 'Mock exam in progress',
      title: over ? 'Your quick mock has ended' : 'Quick mock: <span data-clock="sim"></span> left',
      text: `<p>${verified}${over ? 'Save the result or discard the attempt.' : 'The timer keeps running while you look around.'}</p>`,
      actions: `<button class="primary" id="nextbtn" onclick="go(${P.mocks})">${over ? 'Save or discard it' : 'Back to the mock exam'}</button>`,
    };
  }
  if (state.exam && state.exam.phase === 'active')
    return {
      context: 'Mock exam in progress',
      title: 'Full exam: <span data-clock="exam"></span> left',
      text: `<p>${Object.values(state.exam.completed || {}).filter(Boolean).length} of ${state.exam.order.length} tasks marked complete. The timer keeps running while you look around.</p>`,
      actions: `<button class="primary" id="nextbtn" onclick="go(${P.fullMock})">Back to the full exam</button>`,
    };
  if (r.focus) {
    const { last, focus, full, best } = r,
      cleared = last.score >= passMark && focus.lost < 3,
      next = openLesson(inDomain(focus.g)),
      days = daysSince(last.date),
      stale = days >= 7 ? ` It has been ${days} days since this attempt, so take another to see where you stand.` : '';
    return {
      context: `Last ${full ? 'mock' : 'quick mock'} · ${esc(fmtDate(last.date))} · ${esc(ago(last.date))}`,
      title: `${last.score}/100, ${cleared ? 'target reached' : 'target ' + passMark}`,
      text: cleared
        ? `<p>Every domain is within 3 points of full marks. Best so far ${best}. Keep your edge with another mock.${stale}</p>`
        : `<p>Biggest gap: <b>${esc(focus.name)}</b> (${focus.b.passed}/${focus.b.total} tasks, ${+focus.lost.toFixed(0)} of ${focus.w} points lost). Best so far ${best}.${next ? '' : ' All its lessons are marked Mastered, so retest it with another mock.'}${stale}</p>`,
      actions: (cleared ? '' : lessonButton(next, 'Study: ')) + `<button onclick="go(${P.mocks})">Take another mock exam</button>`,
    };
  }
  const pending = openLesson(topics);
  if (started && !pending)
    return {
      context: 'Lessons done',
      title: `All ${topics.length} lessons mastered`,
      text: '<p>Test it under time pressure: a full mock exam shows which domain still costs you points.</p>',
      actions: `<button class="primary" id="nextbtn" onclick="go(${P.mocks})">Take a mock exam</button>`,
    };
  if (started) {
    const recent = topicById.get(uiGet('kube.ui.lastLesson')),
      resume = recent && lvl(recent) < 2 ? recent : null,
      opened = +uiGet('kube.ui.lastStudy') || 0,
      t = resume || pending,
      d = r.rows[t.g];
    return {
      context: 'Continue · ' + esc(d.name),
      title: esc(data(t)[0]),
      text: `<p>${d.m} of ${d.n} lessons mastered in this domain, which is ${d.w}% of the exam. ${resume && opened ? 'You last opened this lesson ' + ago(opened) + '. ' : ''}Finish a mock exam to see your gaps per domain.</p>`,
      actions: lessonButton(t, 'Continue: ') + `<button onclick="go(${P.mocks})">Open mock exams</button>`,
    };
  }
  const first = topics[0],
    top = [...domains].sort((a, b) => b[1] - a[1])[0],
    cluster = needsClusterStep()
      ? `<p class="setupline"><strong>First, set up your practice cluster.</strong> Lessons and mock exams run on it: three VMs, 6 vCPU and 8 GB RAM in total. <a href="#practice">Build the practice lab</a> <button class="quiet" onclick="setLab(true)">My cluster is ready</button></p>`
      : '';
  return {
    context: 'Certified Kubernetes Administrator',
    title: `Pass at ${passMark}%. Start with ${esc(data(first)[0])}.`,
    text: `<p class="what"><strong>KubeLab is a free CKA study workspace:</strong> ${topics.length} short lessons in ${domains.length} weighted domains, a command and YAML reference, and timed mock exams you run on your own practice cluster. No account needed.</p><p>Lessons build on each other, so start at lesson 1. ${esc(top[0])} is ${top[1]}% of the score, so it carries the most weight in your plan.</p>${cluster}`,
    actions:
      lessonButton(first, 'Start: ') +
      `<button onclick="topic('${topics.find(t => domains[t.g] === top).id}')">Jump to ${esc(top[0])} (${top[1]}%)</button><button onclick="go(${P.concepts})">Cluster concepts</button>`,
  };
}
const needsClusterStep = () => !labReady() && !state.history.length && !state.sim && !(state.exam && state.exam.phase === 'active');

// Lessons → quiz → quick mock → full mock, each with where the learner stands.
function studyPath() {
  const quiz = loadQuiz().cards,
    seen = quizBank.filter(q => quiz[q.id]).length,
    due = dueIds().length,
    done = mastered(topics),
    scores = full => state.history.filter(h => !!h.results === full && Number.isFinite(h.score)).map(h => h.score),
    bestOf = list => (list.length ? `Best ${Math.max(...list)}/100` : 'Not taken yet'),
    quick = scores(false),
    full = scores(true);
  const steps = [
    ['Lessons', `${done} of ${topics.length} mastered`, '#topics', done === topics.length],
    ['Quiz', due ? `${due} due for review` : `${seen} of ${quizBank.length} seen`, '#quiz', seen === quizBank.length && !due],
    ['Quick mock', bestOf(quick), '#exams', quick.some(s => s >= passMark)],
    ['Full mock', bestOf(full), '#exams', full.some(s => s >= passMark)],
  ];
  return `<ol class="path" aria-label="Your way to the exam">${steps.map(([name, note, href, ok]) => `<li class="${ok ? 'ok' : ''}"><a href="${href}"><strong>${name}</strong><span>${note}</span></a></li>`).join('')}</ol>`;
}

function readinessTable({ rows, focus, full }) {
  const what = full ? 'Last mock' : 'Last quick mock',
    byLoss = (a, b) => (focus ? (b.lost ?? -1) - (a.lost ?? -1) : 0) || b.w - a.w;
  const row = d => {
    const result =
        d.lost !== null
          ? `${d.b.passed}/${d.b.total} tasks`
          : `<span aria-hidden="true">–</span><span class="sr"> ${focus ? 'not tested' : 'no mock yet'}</span>`,
      cls = d.lost === null ? 'none' : d.lost < 3 ? 'ok' : '';
    return `<div class="r${focus && d.g === focus.g ? ' focus' : ''}"><div><strong>${esc(d.name)}</strong><small>${d.m}/${d.n} lessons mastered</small></div><div class="w"><span class="sr cap">Exam weight </span>${d.w}%</div>${progressBar(d.pct, d.pct + '% of lessons mastered')}<div class="gap ${cls}"><span class="sr cap">${what}: </span>${result}</div></div>`;
  };
  return `<section class="panel ready"><h2>Readiness by domain</h2><p class="sub">${
    focus
      ? `Sorted by points lost in your ${what.toLowerCase()}. The bars show lessons you marked Mastered; the right column is your ${what.toLowerCase()}.`
      : 'Sorted by exam weight. The bars show lessons you marked Mastered. Take a mock exam and your result per domain appears in the last column.'
  }</p><div class="rh" aria-hidden="true"><span>Domain</span><span>Weight</span><span>Mastered</span><span>Last mock</span></div>${[...rows].sort(byLoss).map(row).join('')}</section>`;
}

function overviewPage() {
  const r = readiness(),
    started = Object.values(state.levels).some(v => v > 0),
    fresh = !started && !state.history.length,
    step = nextStep(r, started),
    clusterShown = step.text.includes('setupline');
  return `<div class="nb"><div class="ey">${step.context}</div><h1>${step.title}</h1>${step.text}<div class="row">${step.actions}</div>${
    fresh
      ? '<p class="sub storenote">Your progress is saved only in this browser. Clearing site data erases it, so use <b>Back up your progress</b> on this page now and then.</p>'
      : ''
  }</div>${needsClusterStep() && !clusterShown ? setupStep(false) : ''}${studyPath()}${backupNudge()}<div class="cols"><div>${readinessTable(r)}</div><div>${todayPanel()}${drillPanel()}${backupPanel()}</div></div><p class="ver">Content and checks are validated against Kubernetes v${targetVersion}.</p>`;
}

// ---- Drill timer: a plain countdown, separate from the mock exams
function drillPanel() {
  const { min } = state.timer;
  return `<section class="panel timer"><h2>Drill timer</h2><p class="sub">A plain countdown for your own drills. It keeps running on other pages and rings when it ends. It is separate from the mock exams.</p><div class="clock" id="clock" role="timer" aria-label="Drill timer"></div><div class="presets">${[
    15, 25, 50,
  ]
    .map(v => `<button class="${v === min ? 'sel' : ''}" aria-pressed="${v === min}" onclick="resetTime(${v})">${v} min</button>`)
    .join(
      '',
    )}</div><div class="actions"><button class="primary" id="play" onclick="play()"></button><button title="Reset timer" aria-label="Reset timer" onclick="resetTime(state.timer.min)">↺</button></div></section>`;
}
const drillLeft = () => (state.timer.end ? secondsLeft(state.timer.end) : state.timer.left);
function drillTick() {
  const t = state.timer,
    left = drillLeft();
  if (t.end && !left) {
    Object.assign(t, { end: 0, left: 0 });
    save();
    timeUp('Drill timer finished');
  }
  if (!$('#clock')) return;
  $('#clock').textContent = fmt(left);
  $('#play').textContent = t.end ? 'Pause' : left ? 'Start timer' : 'Time is up · Restart';
}
function play() {
  const t = state.timer,
    left = drillLeft();
  if (t.end) {
    Object.assign(t, { left, end: 0 });
    announce('Timer paused');
  } else {
    primeAudio();
    t.end = Date.now() + (left || t.min * 60) * 1000;
    announce('Timer started');
  }
  save();
  tick();
}
function resetTime(min) {
  state.timer = { min, left: min * 60, end: 0 };
  save();
  render();
}
