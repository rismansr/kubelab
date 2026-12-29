// Spaced repetition: quiz cards and study days (kube.quiz.v1), which questions come next, and how typed commands are compared.
const QKEY = 'kube.quiz.v1';
function cleanQuiz(v) {
  const out = { cards: {}, days: [] };
  if (!isObj(v)) return out;
  if (isObj(v.cards))
    for (const [id, c] of Object.entries(v.cards)) {
      if (!isObj(c) || !/^[a-z0-9-]{1,12}$/.test(id)) continue;
      out.cards[id] = { box: Number.isInteger(c.box) && c.box >= 0 && c.box <= 4 ? c.box : 0, due: isDay(c.due) ? c.due : dayKey() };
      if (Number.isFinite(c.best) && c.best > 0) out.cards[id].best = c.best;
      if (isDay(c.seen)) out.cards[id].seen = c.seen;
    }
  if (Array.isArray(v.days)) out.days = [...new Set(v.days.filter(isDay))].sort().slice(-400);
  return out;
}
const isDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
function dayKey(offset) {
  const d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function loadQuiz() {
  let raw = null;
  try {
    raw = localStorage.getItem(QKEY);
  } catch (e) {
    return cleanQuiz(memQuiz);
  }
  if (!raw) return cleanQuiz(memQuiz);
  try {
    const v = JSON.parse(raw);
    if (isObj(v)) return cleanQuiz(v);
  } catch (e) {}
  try {
    localStorage.setItem(QKEY + '.bak', raw);
  } catch (e) {}
  return cleanQuiz(null);
}
let memQuiz = null; // what this tab keeps when the browser refuses to store
function saveQuiz(q) {
  if (store.resetting) return;
  try {
    localStorage.setItem(QKEY, JSON.stringify(q));
    memQuiz = null;
  } catch (e) {
    memQuiz = q;
    if (store.ok) {
      store.ok = false;
      storeBanner();
    }
  }
}
const BOX_DAYS = [0, 1, 3, 7, 21];
function gradeCard(id, right) {
  const q = loadQuiz(),
    old = q.cards[id],
    box = right ? Math.min(4, (old ? old.box : 0) + 1) : 0;
  q.cards[id] = Object.assign({}, old, { box, due: dayKey(BOX_DAYS[box]), seen: dayKey() });
  if (!q.days.includes(dayKey())) q.days.push(dayKey());
  saveQuiz(q);
}
function activity() {
  const q = loadQuiz();
  if (!q.days.includes(dayKey())) {
    q.days.push(dayKey());
    saveQuiz(q);
  }
}
function streak(days) {
  const has = new Set(days);
  let n = 0,
    i = has.has(dayKey()) ? 0 : -1;
  while (has.has(dayKey(i))) {
    n++;
    i--;
  }
  return n;
}

// ---- Questions
const quizById = new Map(quizBank.map(x => [x.id, x]));
const domOf = l => +l.split('-')[0];
const lessonRef = id => (topicById.has(id) ? `<a href="#lesson/${id}">${esc(data(topicById.get(id))[0])}</a>` : '');
// Weighted sample without replacement: a higher weight makes an early place more likely.
function weightedOrder(items, weight) {
  return items
    .map(x => [-Math.log(1 - Math.random()) / weight(x), x])
    .sort((a, b) => a[0] - b[0])
    .map(x => x[1]);
}
function dueIds() {
  const c = loadQuiz().cards,
    today = dayKey();
  return quizBank.filter(x => c[x.id] && c[x.id].due <= today).map(x => x.id);
}
// Due reviews first (weakest box first), then unseen questions spread by domain weight, then the ones not yet due.
function pickQuestions(dom, n) {
  const c = loadQuiz().cards,
    today = dayKey(),
    pool = quizBank.filter(x => dom < 0 || domOf(x.l) === dom);
  const due = shuffled(pool.filter(x => c[x.id] && c[x.id].due <= today)).sort((a, b) => c[a.id].box - c[b.id].box),
    fresh = weightedOrder(
      pool.filter(x => !c[x.id]),
      x => domains[domOf(x.l)][1] / pool.filter(y => domOf(y.l) === domOf(x.l)).length,
    ),
    later = pool.filter(x => c[x.id] && c[x.id].due > today).sort((a, b) => (c[a.id].due < c[b.id].due ? -1 : 1));
  return due
    .concat(fresh, later)
    .slice(0, n)
    .map(x => x.id);
}

// ---- Typed commands: compare meaning, not spelling. Flag order, "k", --namespace and resource short names do not matter.
const LONG = {
  '--namespace': '-n',
  '--container': '-c',
  '--selector': '-l',
  '--output': '-o',
  '--filename': '-f',
  '--kustomize': '-k',
  '--unit': '-u',
  '--lines': '-n',
};
const TAKES = new Set([
  '-n',
  '-c',
  '-o',
  '-f',
  '-k',
  '-l',
  '-u',
  '--image',
  '--replicas',
  '--from-literal',
  '--verb',
  '--resource',
  '--hard',
  '--port',
  '--target-port',
  '--min',
  '--max',
  '--cpu-percent',
  '--cpu',
  '--ttl',
  '--schedule',
  '--clusterrole',
  '--serviceaccount',
  '--role',
  '--as',
  '--value',
  '--cert',
  '--key',
  '--sort-by',
  '--type',
  '--name',
  '--class',
  '--rule',
  '--certificate-key',
  '--data-dir',
]);
const RES = {
  po: 'pod',
  pods: 'pod',
  deploy: 'deployment',
  deployments: 'deployment',
  svc: 'service',
  services: 'service',
  cm: 'configmap',
  configmaps: 'configmap',
  no: 'node',
  nodes: 'node',
  ns: 'namespace',
  csidrivers: 'csidriver',
  resourcequota: 'quota',
  secrets: 'secret',
  events: 'event',
};
function normCmd(line) {
  const t = (String(line).match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || []).map(x => x.replace(/["']/g, '')),
    pos = [],
    flags = [];
  while (t[0] === 'sudo') t.shift();
  if (t[0] === 'k') t[0] = 'kubectl';
  for (let i = 0; i < t.length; i++) {
    let w = t[i];
    if (w === '--') {
      pos.push(...t.slice(i));
      break;
    }
    if (w.startsWith('-') && w.length > 1) {
      let [name, ...rest] = w.split('='),
        val = rest.length ? rest.join('=') : null;
      name = LONG[name] || name;
      if (name === '-p' && pos.includes('logs')) name = '--previous';
      if (name === '--no-pager') continue;
      if (val === null && /^-[ncolufk]./.test(name) && !name.startsWith('--')) {
        val = name.slice(2);
        name = name.slice(0, 2);
      }
      if (val === null && TAKES.has(name) && i + 1 < t.length) val = t[++i];
      if (val !== null && name === '--cpu-percent') {
        name = '--cpu';
        val += '%';
      }
      if (val !== null && name === '--verb') val = val.split(',').sort().join(',');
      flags.push(val === null ? name : name + '=' + val);
    } else {
      const parts =
        (pos.length && /^[a-z]+\/[a-z0-9.-]+$/.test(w) && RES[w.split('/')[0]] !== undefined) || /^(deployment|pod|service)\//.test(w)
          ? w.split('/')
          : [w];
      parts.forEach(p => pos.push(pos.length ? RES[p] || p : p));
    }
  }
  return pos.join(' ') + ' | ' + flags.sort().join(' ');
}
const cmdRight = (q, typed) => typed.trim() !== '' && q.a.some(a => normCmd(a) === normCmd(typed));
