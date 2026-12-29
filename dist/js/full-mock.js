// Full mock exam: prepare, run, review and archive. The tasks and the setup, check and cleanup scripts come from exam.js and exam-extra.js.
const FULL_MINUTES = 120;
// Both tasks break the kubelet of the same worker, so one session gets at most one of them.
const KUBELET_TASKS = ['Worker not Ready', 'Kubelet that keeps restarting'];
// What a drawn task needs from the lab, listed before the clock starts: [requirement, task titles]
const EXAM_NEEDS = [
  ['Helm 3 or 4', ['Helm component release', 'Helm upgrade and rollback']],
  ['etcdctl and etcdutl on the control-plane node', ['etcd backup and restore']],
  [
    'The worker can download from github.com (the task script fetches the cri-dockerd package)',
    ['Container runtime package and kernel settings'],
  ],
  ['Metrics Server', ['Busiest Pod']],
  ['At least two schedulable worker nodes', ['Drain a node', 'Taint and tolerate']],
  ['A CNI plugin that enforces NetworkPolicy (egress and ingress)', ['Backend isolation', 'Egress policy', 'Policy blocks the backend']],
  ['A local kubeadm binary', ['Kubeadm bootstrap plan']],
  ['Permission to create CRDs', ['Custom resource discovery']],
  ['openssl, for the practice certificate', ['TLS for an Ingress']],
  ['A running Ingress controller with an IngressClass named lab', ['HTTP routing with Ingress', 'TLS for an Ingress']],
  ['Gateway API and a controller with a GatewayClass named lab', ['Gateway API routing', 'Weighted traffic split']],
  ['A default StorageClass with an active provisioner', ['Dynamic volume provisioning', 'Storage retention policy']],
  ['Permission to create StorageClasses', ['Storage retention policy']],
];
const sshArgs = e => (e.nodes ? " 'ssh CONTROL_PLANE' 'ssh WORKER'" : '');

function fullMockPage() {
  const e = state.exam;
  if (e) return e.phase === 'prep' ? examPrep(e) : examView(e);
  return `<p><a class="back" href="#exams">‹ Mock exams</a></p><section class="panel"><h2>120 minutes · 20 tasks</h2><p class="sub">Needs your own kubeadm lab (three VMs). <a href="#practice">Build the practice lab</a></p><ol class="how"><li><strong>Prepare.</strong> KubeLab draws the 20 tasks and gives you a setup script and a check script.</li><li><strong>Set up.</strong> Run the setup script against your cluster.</li><li><strong>Start.</strong> The 120-minute timer begins only when you select <strong>Start exam</strong>.</li></ol><label class="bigcheck"><input type="checkbox" id="hasnodes"><span><strong>My lab has <code>ssh</code> and <code>sudo</code> access to a control-plane node and a worker.</strong><br>Tick this to include node-level tasks (etcd, kubelet, scheduler, upgrade planning, certificates). Leave it unticked and every task works with kubectl alone.</span></label><label class="bigcheck"><input type="checkbox" id="weakspots" checked><span><strong>Lean toward tasks I failed or have not seen.</strong><br>Uses your earlier full mocks. The domain weights stay the same.</span></label><button class="primary" onclick="prepareExam()">Prepare exam package</button></section>`;
}

// ---- Prepare
function prepareExam() {
  if (state.exam) return;
  const nodes = !!$('#hasnodes')?.checked,
    weak = !!$('#weakspots')?.checked,
    row = title => ({ row: [, title] }),
    leaveOut = drawTasks(KUBELET_TASKS.map(row), 2, weak)[1].row[1];
  const drawn = allocation.flatMap((count, g) => {
    const pool = examCases
      .map((row, id) => ({ row, id }))
      .filter(x => x.row[0] === g && (nodes || !examNeedsNode(x.row[1])) && x.row[1] !== leaveOut);
    return drawTasks(pool, count, weak).map(x => x.id);
  });
  state.exam = {
    key: 'cka-' + crypto.randomUUID().slice(0, 8),
    order: shuffled(drawn),
    phase: 'prep',
    at: 0,
    flags: {},
    completed: {},
    grades: {},
    nodes,
  };
  save();
  render();
}
function examPrep(e) {
  const titles = new Set(e.order.map(id => examCases[id][1])),
    needs = [
      'kubectl, Bash, and permission to create namespaces and lab resources',
      ...(e.nodes ? ['ssh and sudo access to a control-plane node and a worker (kubeadm cluster) for the node-level tasks'] : []),
      ...EXAM_NEEDS.filter(([, tasks]) => tasks.some(t => titles.has(t))).map(([need]) => need),
    ];
  return `<section class="panel"><h2>Prepare your exam</h2><p>Use a practice cluster. The setup script creates a separate namespace and starter files for each task. Run it from your working directory before starting the timer.</p><h3>Requirements for this exam</h3><ul>${needs.map(x => `<li>${x}</li>`).join('')}</ul><h3>1. Download and run the setup script</h3><p><button onclick="downloadSetup()">Download setup script</button></p>${term(`bash ${e.key}-setup.sh LAB_CONTEXT_NAME${sshArgs(e)}`)}<h3>2. Point your terminal at the lab</h3><p>From the directory where you ran the script:</p>${term('kubectl config use-context LAB_CONTEXT_NAME\nexport LAB_ROOT="$PWD"')}<h3>3. Start</h3><p>Once started, the timer runs continuously for ${FULL_MINUTES} minutes. This browser saves your session.</p><div class="tools"><button class="primary" onclick="beginExam()">Start exam</button><button onclick="discardExam()">Discard exam</button></div></section>`;
}
const downloadSetup = () => downloadText(state.exam.key + '-setup.sh', fixtureScript(state.exam));
const downloadGrader = () => downloadText(state.exam.key + '-check.sh', gradeScript(state.exam));
function beginExam() {
  const e = state.exam;
  if (e.phase !== 'prep') return;
  e.phase = 'active';
  e.end = Date.now() + FULL_MINUTES * 60000;
  save();
  render();
  scrollTo(0, 0);
}
function discardExam() {
  modal(
    '<h2>Discard this exam?</h2><p>The prepared exam package and its setup script are discarded. Namespaces you already created in your cluster are not removed.</p><div class="tools"><button class="primary" onclick="delete state.exam;save();dlg.close();render()">Discard exam</button><button onclick="dlg.close()">Keep it</button></div>',
  );
}

// ---- Run
function examTick() {
  const e = state.exam;
  if (e?.phase !== 'active') return;
  const left = Math.ceil((e.end - Date.now()) / 1000);
  if (left <= 0) {
    timeUp('Full mock time expired');
    lockExam('Time expired');
    return;
  }
  if ((left === 600 || left === 60) && e.warned !== left) {
    e.warned = left;
    announce(left === 600 ? '10 minutes remaining' : '1 minute remaining');
  }
  if ($('#examclock')) $('#examclock').textContent = fmt(left);
}
function stepExam(at) {
  state.exam.at = at;
  save();
  render();
}
function examToggle(field) {
  const e = state.exam;
  if (Date.now() >= e.end) return examTick();
  e[field][e.at] = !e[field][e.at];
  save();
  render();
}
function submitExam() {
  modal(
    `<h2>Submit your exam?</h2><p>${Object.values(state.exam.completed).filter(Boolean).length} of ${state.exam.order.length} tasks marked complete. Submit to review your results.</p><div class="tools"><button class="primary" onclick="lockExam('Submitted')">Submit exam</button><button onclick="dlg.close()">Keep working</button></div>`,
  );
}
function lockExam(reason) {
  const e = state.exam;
  if (e?.phase !== 'active') return;
  Object.assign(e, { phase: 'review', reason, at: 0 });
  save();
  if (dlg.open) dlg.close();
  render();
}

function examView(e) {
  const review = e.phase === 'review',
    i = e.at,
    row = examCases[e.order[i]],
    [, title, text, first, second, verify] = row,
    ns = examNamespace(e, i),
    points = examPoints(e)[i];
  // host names in the shared tasks become unique per namespace, so exams never collide on one controller
  const qualify = s =>
    s
      .replaceAll('api.cka.test', ns + '.cka.test')
      .replaceAll('edge.cka.test', ns + '.cka.test')
      .replaceAll('<ns>', ns);
  const number = j =>
    `<button type="button" class="qnum ${j === i ? 'selected ' : ''}${e.flags[j] ? 'flagged ' : ''}${e.completed[j] ? 'answered' : ''}" aria-label="Task ${j + 1}${e.flags[j] ? ', flagged' : ''}${e.completed[j] ? ', complete' : ''}"${j === i ? ' aria-current="step"' : ''} onclick="stepExam(${j})">${j + 1}${e.flags[j] ? ' ⚑' : e.completed[j] ? ' ✓' : ''}</button>`;
  const reasons = { Dikumpulkan: 'Submitted', 'Waktu habis': 'Time expired' }; // stored by the first, Indonesian version
  const setup = `export NS=${ns}\nkubectl config set-context --current --namespace="$NS"\ncd "$LAB_ROOT/${e.key}/${ns}"`;
  const work = `<div class="tools"><button onclick="examToggle('completed')">${e.completed[i] ? '✓ Complete' : 'Mark complete'}</button><button onclick="examToggle('flags')">${e.flags[i] ? '⚑ Flagged' : '⚐ Flag for review'}</button></div>`;
  return `<section class="exam"><div class="exambar"><h2>${review ? 'Review · ' + esc(reasons[e.reason] || e.reason) : 'Time remaining'}</h2>${review ? '' : '<strong id="examclock" class="examtime" role="timer" aria-label="Exam time remaining"></strong>'}</div><div class="questiongrid">${e.order.map((_, j) => number(j)).join('')}</div><p class="sub">✓ Complete &nbsp; ⚑ Flagged for review</p>${review && i === 0 ? gradingPanel(e) : ''}<p class="ey">Task ${i + 1} of ${e.order.length} · ${points.toFixed(1)} points${examNeedsNode(title) ? ' · node access' : ''}</p><h2>${esc(title)}</h2><p class="task">${esc(title === 'Kubeadm bootstrap plan' ? text : qualify(text))}</p>${term(setup)}${
    review
      ? rubric(e, i, points, [first, second].map(qualify), qualify(verify).replaceAll('$GROUP', e.key + '.lab.example')) +
        debriefHtml(title, ns)
      : '<p class="sub">These lines take you to the task. In the real exam the same place holds an <code>ssh</code> command to the host of the task, and you type <code>exit</code> when you are done.</p>' +
        work
  }${review ? cleanupPanel(e) : ''}<div class="tools examfoot"><button ${i ? '' : 'disabled'} onclick="stepExam(${i - 1})">Previous</button><button ${i === e.order.length - 1 ? 'disabled' : ''} onclick="stepExam(${i + 1})">Next</button>${review ? '<button class="primary" onclick="archiveExam()">Save self-assessment score</button>' : '<button onclick="submitExam()">Submit exam</button>'}</div></section>`;
}

// ---- Review and score
function gradingPanel(e) {
  return `<div class="callout"><h3>Machine grading</h3><p>Download the check script, run it from the directory where setup ran, and paste its <code>RESULT_JSON</code> line. Outcomes marked SKIP need ssh arguments or a manual check. You can still change any box afterwards.</p>${term(`bash ${e.key}-check.sh LAB_CONTEXT_NAME${sshArgs(e)}`)}<div class="tools"><button onclick="downloadGrader()">Download check script</button></div><textarea id="grades" aria-label="RESULT_JSON line" placeholder="RESULT_JSON={...}"></textarea><div class="tools"><button onclick="applyGrades()">Apply results</button></div></div>`;
}
const OUTCOME_SHARE = [0.4, 0.6];
function rubric(e, i, points, outcomes, verify) {
  return `<h3>Rubric</h3><p>Check the resources in the task namespace and the files in its working directory. The script covers what it can; select the outcomes you achieved when the exam ended.</p>${term(verify)}${outcomes
    .map(
      (text, n) =>
        `<label class="check"><input type="checkbox" onchange="gradeExam(${n},this.checked)" ${e.grades[i + '-' + n] ? 'checked' : ''}> ${esc(text)} <b>(${(points * OUTCOME_SHARE[n]).toFixed(1)} points)</b></label>`,
    )
    .join('')}`;
}
function cleanupPanel(e) {
  return `<h3>Clean up your lab</h3><p>Run these after you finish grading. Retained PersistentVolumes created by the storage task may remain; list them with <code>kubectl get pv</code> and delete any whose claim was in a task namespace.</p>${term(cleanupScript(e))}`;
}
function gradeExam(part, checked) {
  const e = state.exam;
  e.grades[e.at + '-' + part] = checked;
  save();
}
function applyGrades() {
  const e = state.exam,
    text = $('#grades').value,
    m = text.match(/\{[^{}]*\}/);
  let d;
  try {
    d = JSON.parse(m ? m[0] : text);
  } catch {
    return notice('Import failed', 'Paste the RESULT_JSON line printed by the check script.');
  }
  let n = 0;
  for (const [k, v] of Object.entries(d))
    if (/^\d{1,2}-[01]$/.test(k) && typeof v === 'boolean' && +k.split('-')[0] < e.order.length) {
      e.grades[k] = v;
      n++;
    }
  save();
  render();
  notice('Results applied', n + ' outcomes were filled in. Review them and mark any skipped outcome yourself.');
}
// Each domain keeps its official weight; tasks inside a domain share it in proportion to their difficulty weight.
function examPoints(e) {
  const domainOf = id => examCases[id][0],
    weight = id => examWeight(examCases[id][1]),
    sums = allocation.map((_, g) => e.order.filter(id => domainOf(id) === g).reduce((sum, id) => sum + weight(id), 0));
  return e.order.map(id => (domains[domainOf(id)][1] * weight(id)) / sums[domainOf(id)]);
}
function archiveExam() {
  const e = state.exam,
    max = examPoints(e),
    round = v => Math.round(v * 100) / 100,
    full = r => r.points >= r.max - 0.001;
  const results = e.order.map((id, i) => ({
    id,
    points: round(max[i] * OUTCOME_SHARE.reduce((sum, share, n) => sum + (e.grades[i + '-' + n] ? share : 0), 0)),
    max: round(max[i]),
  }));
  const breakdown = domains.map(([, weight], g) => {
    const own = results.filter(r => examCases[r.id][0] === g);
    return { passed: own.filter(full).length, total: own.length, points: own.reduce((sum, r) => sum + r.points, 0), max: weight };
  });
  state.history.unshift({
    date: new Date().toISOString(),
    duration: FULL_MINUTES,
    count: results.filter(full).length,
    total: results.length,
    score: Math.round(results.reduce((sum, r) => sum + r.points, 0)),
    breakdown,
    results,
    reason: e.reason,
  });
  delete state.exam;
  save();
  activity();
  go(P.mocks);
}
