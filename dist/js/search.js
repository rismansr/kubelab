// Search: the matcher shared by every filter, and the dialog that searches everything.
const SYN = {
  backup: ['snapshot'],
  restore: ['snapshot'],
  pvc: ['persistentvolumeclaim', 'persistent volume claim'],
  pv: ['persistentvolume', 'persistent volume'],
  np: ['networkpolicy', 'network polic'],
  netpol: ['networkpolicy'],
  svc: ['service'],
  hpa: ['horizontalpodautoscaler', 'autoscal'],
  sa: ['serviceaccount', 'service account'],
  ns: ['namespace'],
  cm: ['configmap'],
  ds: ['daemonset'],
  sts: ['statefulset'],
  rs: ['replicaset'],
  deploy: ['deployment'],
  ing: ['ingress'],
  crd: ['customresourcedefinition', 'custom resource'],
  cert: ['certificate'],
  certs: ['certificate'],
  pdb: ['poddisruptionbudget', 'disruption budget'],
  sc: ['storageclass'],
  rollback: ['rollout undo', 'undo'],
  top: ['metrics'],
  cordon: ['drain'],
  drain: ['cordon'],
  crashloop: ['crashloopbackoff'],
  oom: ['oomkilled'],
  dns: ['coredns'],
  cni: ['calico', 'pod network'],
  gw: ['gateway'],
  ctl: ['kubectl'],
  lb: ['loadbalancer'],
  probe: ['liveness', 'readiness'],
};
const qtok = q =>
    String(q)
      .toLowerCase()
      .split(/[^a-z0-9.]+/)
      .filter(Boolean),
  alts = t => {
    const a = [t];
    if (t.length > 3 && t.endsWith('s')) a.push(t.slice(0, -1));
    return a.concat(SYN[t] || []);
  },
  matchAll = (tokens, hay) => tokens.every(t => alts(t).some(a => hay.includes(a)));
const topicHay = t => (data(t).join(' ') + ' ' + domains[t.g][0] + ' ' + guideText(t.id)).toLowerCase().replace(/[-_]/g, ' ');

// ---- Dialog
let sIdx = null,
  sHits = [],
  sAct = -1;
function buildIndex() {
  const lessons = [],
    cmds = [],
    yaml = [],
    cons = [],
    pg = [],
    tasks = [],
    low = s => s.toLowerCase().replace(/[-_]/g, ' '),
    errs = errorGuide.map(e => ({ k: 'error', t: e.title, s: 'Error lookup', id: e.id, h: low(e.title + ' error'), b: low(e.cause) })),
    terms = glossary.map(([t, d]) => ({ k: 'term', t, s: 'Glossary', h: low(t), b: low(d) }));
  topics.forEach(t => {
    const v = data(t),
      title = v[0],
      dom = domains[t.g][0];
    lessons.push({
      k: 'lesson',
      t: title,
      s: dom,
      id: t.id,
      h: (title + ' ' + dom).toLowerCase().replace(/[-_]/g, ' '),
      b: low(v.slice(1).join(' ')),
      g: low(guideText(t.id)),
    });
    [
      ...new Set(
        (v[3] + '\n' + v[5])
          .split('\n')
          .map(l => l.trim())
          .filter(Boolean),
      ),
    ].forEach(l => cmds.push({ k: 'cmd', t: l, s: title, id: t.id, h: (l + ' ' + title).toLowerCase().replace(/[-_]/g, ' ') }));
  });
  yamlNames.forEach((n, i) =>
    yaml.push({
      k: 'yaml',
      t: n,
      s: 'YAML example',
      i,
      h: (n + ' ' + (yamlNotes[i] || '')).toLowerCase(),
      b: String(state.yaml[i] ?? manifests[i]).toLowerCase(),
    }),
  );
  conceptParts.concat(conceptObjects).forEach(id => {
    const c = concepts[id];
    cons.push({
      k: 'concept',
      t: c.name,
      s: 'Cluster concepts · ' + c.kind,
      id,
      h: (c.name + ' ' + c.kind).toLowerCase(),
      b: [c.what].concat(c.life, c.it).join(' ').toLowerCase(),
    });
  });
  pages.forEach((n, i) => pg.push({ k: 'page', t: n, s: 'Page', n: i, h: n.toLowerCase() }));
  examCases.forEach(c =>
    tasks.push({ k: 'task', t: c[1], s: 'Mock exam task · ' + domains[c[0]][0], h: (c[1] + ' ' + domains[c[0]][0]).toLowerCase() }),
  );
  return { lessons, cmds, yaml, cons, pg, tasks, errs, terms };
}
function runSearch(q) {
  const tk = qtok(q),
    box = document.getElementById('gres'),
    inp = document.getElementById('gq');
  sAct = -1;
  sHits = [];
  if (!tk.length) {
    box.innerHTML = '';
    inp.removeAttribute('aria-activedescendant');
    return;
  }
  const phrase = tk.join(' '),
    I = sIdx,
    pick = (arr, cap, f) =>
      arr
        .map(e => [f(e), e])
        .filter(x => x[0] > 0)
        .sort((a, b) => b[0] - a[0])
        .slice(0, cap)
        .map(x => x[1]),
    rank = e => {
      let s = 0;
      if (matchAll(tk, e.h)) {
        s += 10;
        if (e.h.includes(phrase)) s += 10;
      } else if (tk.some(t => alts(t).some(a => e.h.includes(a)))) s += 1;
      if (e.b && matchAll(tk, e.h + ' ' + e.b)) {
        s += 1;
        const b = e.b.replace(/[-_]/g, ' ');
        if (b.includes(phrase)) s += 3 + Math.min(4, b.split(phrase).length - 1);
      }
      return s >= 10 || (e.b && s >= 1 && matchAll(tk, e.h + ' ' + e.b)) ? s : e.g && matchAll(tk, e.h + ' ' + e.b + ' ' + e.g) ? 0.5 : 0;
    },
    groups = [
      ['Lessons', pick(I.lessons, 6, rank)],
      ['Commands', pick(I.cmds, 6, e => (matchAll(tk, e.h) ? 1 : 0))],
      ['YAML examples', pick(I.yaml, 4, rank)],
      ['Cluster concepts', pick(I.cons, 4, rank)],
      ['Errors', pick(I.errs, 4, rank)],
      ['Glossary', pick(I.terms, 3, e => (matchAll(tk, e.h) ? 1 : 0))],
      ['Pages', pick(I.pg, 3, e => (matchAll(tk, e.h) ? 1 : 0))],
      ['Mock exam tasks', pick(I.tasks, 3, e => (matchAll(tk, e.h) ? 1 : 0))],
    ].filter(g => g[1].length);
  let n = 0;
  box.innerHTML =
    groups
      .map(
        ([name, list]) =>
          '<div role="group" aria-label="' +
          name +
          '"><div class="sgrp" aria-hidden="true">' +
          name +
          '</div>' +
          list
            .map(e => {
              sHits.push(e);
              const i = n++;
              return (
                '<div role="option" id="so' +
                i +
                '" class="sopt" aria-selected="false" onclick="openHit(' +
                i +
                ')"><span class="st">' +
                (e.k === 'cmd' ? '<code>' + esc(e.t) + '</code>' : esc(e.t)) +
                '</span><span class="ss">' +
                esc(e.s) +
                '</span></div>'
              );
            })
            .join('') +
          '</div>',
      )
      .join('') ||
    '<p class="sempty">No results for “' +
      esc(q.trim()) +
      '”. Try a resource (<code>pod</code>), a command (<code>kubectl drain</code>) or a topic (<code>etcd</code>).</p>';
  inp.removeAttribute('aria-activedescendant');
  const live = document.getElementById('sstat');
  if (live) live.textContent = n ? n + ' results' : 'No results';
}
function searchMove(d) {
  if (!sHits.length) return;
  const inp = $('#gq');
  if (sAct >= 0) {
    const o = $('#so' + sAct);
    if (o) o.setAttribute('aria-selected', 'false');
  }
  sAct = (sAct + d + sHits.length) % sHits.length;
  const o = $('#so' + sAct);
  o.setAttribute('aria-selected', 'true');
  inp.setAttribute('aria-activedescendant', o.id);
  o.scrollIntoView({ block: 'nearest' });
}
function searchKey(e) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    searchMove(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    searchMove(sAct < 0 ? 0 : -1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (sHits.length) openHit(sAct >= 0 ? sAct : 0);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    dlg.close();
  }
}
function openHit(i) {
  const h = sHits[i];
  if (!h) return;
  dlg.close();
  if (h.k === 'lesson' || h.k === 'cmd') topic(h.id);
  else if (h.k === 'yaml') {
    go(P.yaml);
    tocGo(h.i);
  } else if (h.k === 'concept') {
    go(P.concepts);
    pickConcept(h.id);
  } else if (h.k === 'page') go(h.n);
  else if (h.k === 'error') {
    lookTab = 'errors';
    errQ = '';
    go(P.lookup);
    const e = $('#err-' + h.id);
    if (e) {
      e.scrollIntoView({ block: 'start' });
      e.focus({ preventScroll: true });
    }
  } else if (h.k === 'term') {
    lookTab = 'glossary';
    glossQ = h.t;
    go(P.lookup);
  } else go(P.mocks);
}
function searchPage() {
  sIdx = buildIndex();
  sHits = [];
  sAct = -1;
  dlg.classList.add('search');
  modal(
    '<h2 class="sr">Search KubeLab</h2><input id="gq" type="search" role="combobox" aria-expanded="true" aria-controls="gres" aria-autocomplete="list" aria-label="Search lessons, commands, YAML and concepts" placeholder="Search lessons, commands, YAML…" autocomplete="off" oninput="runSearch(this.value)" onkeydown="searchKey(event)"><div id="gres" role="listbox" aria-label="Results"></div><p class="sub shint">Try <code>etcd backup</code>, <code>kubectl drain</code>, <code>pvc</code> or <code>nodeport</code>. Arrow keys move, Enter opens, Esc closes.</p><div id="sstat" class="sr" role="status"></div>',
  );
  $('#gq').focus();
}
