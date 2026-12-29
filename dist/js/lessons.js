// The list of lessons, the lesson page, and the "is your cluster ready" notices that appear on both.

// ---- Lessons by domain
let filter = -1, // -1 = all, else a level
  openDom = (() => {
    try {
      const list = JSON.parse(uiGet('kube.ui.openDomains') || '[]');
      return new Set(Array.isArray(list) ? list.filter(Number.isInteger) : []);
    } catch (e) {
      return new Set();
    }
  })();
const saveOpen = () => uiSet('kube.ui.openDomains', JSON.stringify([...openDom]));
function openDomain(g) {
  openDom.add(g);
  saveOpen();
}

function lessonsPage() {
  const options = ['All', ...levels]
    .map((name, i) => `<option value="${i - 1}" ${filter === i - 1 ? 'selected' : ''}>${name}</option>`)
    .join('');
  return `<div class="filters"><input class="wide" id="q" type="search" aria-label="Filter lessons" oninput="refreshMap()" placeholder="Filter by title, resource or command"><label class="flt"><span>Status</span><select id="mapfilter" aria-label="Filter by mastery" onchange="filter=+this.value;refreshMap()">${options}</select></label></div><div id="map">${lessonList()}</div>`;
}
function lessonList(q = '') {
  const tk = qtok(q);
  const html = domains
    .map(([name, weight], g) => {
      const all = inDomain(g),
        done = mastered(all),
        list = all.filter(t => (filter < 0 || lvl(t) === filter) && (!tk.length || matchAll(tk, topicHay(t)))),
        open = openDom.has(g) || tk.length > 0;
      if (!list.length) return '';
      const item = t =>
        `<button class="item s${lvl(t)}" onclick="topic('${t.id}')"><b class="st" aria-hidden="true">${markIc[lvl(t)]}</b><span>${esc(data(t)[0])}<span class="sr"> (${levels[lvl(t)]})</span></span></button>`;
      return `<div class="domain"><button data-g="${g}" aria-expanded="${open}" onclick="expand(${g})"><span class="dtxt"><strong>${esc(name)}</strong><span class="cap">${done}/${all.length} mastered · ${weight}% of the exam</span></span>${progressBar(Math.round((100 * done) / all.length))}<span class="chev" aria-hidden="true">›</span></button>${open ? `<div class="items">${list.map(item).join('')}</div>` : ''}</div>`;
    })
    .join('');
  return html || emptyList(q.trim());
}
function emptyList(q) {
  const why = q
    ? `No lessons match “${esc(q)}”${filter >= 0 ? ` with the status “${levels[filter]}”` : ''}. Try a resource such as <code>pod</code> or a command such as <code>kubectl drain</code>.`
    : `No ${levels[filter].toLowerCase()} lessons yet.${filter === 2 ? ' Mark a lesson as mastered from its page and it appears here.' : ''}`;
  return `<div class="empty"><p>${why}</p><div class="tools">${q ? '<button onclick="clearSearch()">Clear search</button>' : ''}${filter >= 0 ? '<button onclick="clearFilter()">Show all statuses</button>' : ''}</div></div>`;
}
function refreshMap() {
  $('#map').innerHTML = lessonList($('#q')?.value || '');
}
function clearSearch() {
  $('#q').value = '';
  $('#q').focus();
  refreshMap();
}
function clearFilter() {
  filter = -1;
  $('#mapfilter').value = '-1';
  $('#mapfilter').focus();
  refreshMap();
}
function expand(g) {
  openDom.has(g) ? openDom.delete(g) : openDom.add(g);
  saveOpen();
  refreshMap();
  $(`.domain>button[data-g="${g}"]`)?.focus();
}

// ---- Lesson page
// Sections in reading order. The eight editable fields (v) carry the lesson; the guide (guides/*.js) adds the depth around them.
const LESSON_SECTIONS = [
  ['learn', 'Understand', (t, v) => `<p>${prose(v[1])}</p><p class="mnemo"><b>Remember:</b> ${prose(v[2])}</p>${guideHow(t.id)}`],
  ['commands', 'Commands', (t, v) => term(v[3])],
  ['do', 'Hands-on task', (t, v) => `<p class="task">${prose(v[4])}</p>${labHint(t)}${labSetup(t.id)}${guideSolution(t.id)}`],
  ['check', 'Check your work', (t, v) => term(v[5])],
  ['wrong', 'If it goes wrong', (t, v) => `<p><b>Common mistake:</b> ${prose(v[6])}</p>${guideFaults(t.id)}`],
  [
    'exam',
    'In the exam',
    (t, v) => `<p>${prose(v[7] || 'Check the host and the namespace first. Verify the result before moving to the next task.')}</p>${guideAsks(t.id)}`,
  ],
  ['more', 'Go further', t => lessonMore(t.id) + guideDocs(t.id)],
];
function lessonPage(t) {
  const v = data(t),
    at = topics.indexOf(t),
    prev = topics[at - 1],
    next = topics[at + 1],
    level = lvl(t),
    list = inDomain(t.g);
  const jump = LESSON_SECTIONS.map(([key, name]) => `<li><button onclick="lessonGo('${key}')">${name}</button></li>`).join('');
  const body = LESSON_SECTIONS.map(
    ([key, name, view]) => `<section class="ls" id="ls-${key}"><h2 tabindex="-1">${name}</h2>${view(t, v)}</section>`,
  ).join('');
  return `<div class="lessonwrap"><div class="lesson">${outline(t, false)}<p class="ey"><a href="#topics">‹ Lessons</a> · ${esc(domains[t.g][0])} · ${list.indexOf(t) + 1} of ${list.length}</p><h1 tabindex="-1">${esc(v[0])}</h1><div class="tools"><span class="badge s${level}"><b aria-hidden="true">${markIc[level]}</b> ${levels[level]}</span>${labReady() ? '<span class="needtag">Needs cluster</span>' : ''}<button class="quiet" onclick="editTopic('${t.id}')">Edit lesson</button></div>${!labReady() && t === topics[0] ? setupStep(true) : ''}<ol class="jump" aria-label="Sections of this lesson">${jump}</ol>${body}<div class="tools statusrow">${levelButtons(t.id, level)}</div><div class="pager" role="navigation" aria-label="Lessons">${
    prev ? lessonLink(prev, 'prev', '‹ Previous lesson') : '<a class="prev" href="#topics"><small>‹ Back</small><span>Lessons</span></a>'
  }${
    next
      ? lessonLink(next, 'next', 'Next lesson ›')
      : '<a class="next" href="#topics"><small>Last lesson</small><span>Back to Lessons ›</span></a>'
  }</div></div>${outline(t, true)}</div>`;
}
function lessonGo(key) {
  const s = $('#ls-' + key);
  s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  s.querySelector('h2').focus({ preventScroll: true });
}
const lessonLink = (t, cls, label) => `<a class="${cls}" href="#lesson/${t.id}"><small>${label}</small><span>${esc(data(t)[0])}</span></a>`;

function levelButtons(id, level) {
  if (level === 2)
    return `<button class="primary" id="masterbtn" disabled>✓ Mastered</button><button id="undobtn" onclick="setLevel('${id}',1)">Undo</button>`;
  return `<button class="primary" id="masterbtn" onclick="setLevel('${id}',2)">Mark as mastered</button>${level === 0 ? `<button onclick="setLevel('${id}',1)">Mark in progress</button>` : ''}`;
}
function setLevel(id, level) {
  state.levels[id] = level;
  save();
  activity();
  render();
  announce('Marked as ' + levels[level].toLowerCase());
  ($('#masterbtn:not(:disabled)') || $('#undobtn')).focus();
}

// The lessons of this domain: a sticky column on wide screens, one collapsed row above the title elsewhere.
function outline(t, wide) {
  const list = inDomain(t.g),
    m = mastered(list),
    head = `${list.indexOf(t) + 1} of ${list.length} in this domain · ${m} mastered`;
  const links =
    '<ol>' +
    list
      .map(
        x =>
          `<li><a href="#lesson/${x.id}" class="s${lvl(x)}"${x === t ? ' aria-current="page"' : ''}><b aria-hidden="true">${markIc[lvl(x)]}</b><span>${esc(data(x)[0])}<span class="sr"> (${levels[lvl(x)]})</span></span></a></li>`,
      )
      .join('') +
    '</ol>';
  const pick = `<label class="oswitch"><span>Switch domain</span><select onchange="openDomainLesson(+this.value)">${domains.map((d, g) => `<option value="${g}"${g === t.g ? ' selected' : ''}>${esc(shortDom(g))}</option>`).join('')}</select></label>`;
  return wide
    ? `<div class="outline-lg" role="navigation" aria-label="Lessons in this domain"><div class="ohead"><strong>${esc(domains[t.g][0])}</strong><span>${head}</span><div class="bar obar" role="img" aria-label="${m} of ${list.length} mastered"><b style="width:${Math.round((100 * m) / list.length)}%"></b></div></div>${links}${pick}</div>`
    : `<details class="outline-sm"><summary>Lessons in this domain <small>${head}</small></summary><div role="navigation" aria-label="Lessons in this domain">${links}${pick}</div></details>`;
}
function openDomainLesson(g) {
  const list = inDomain(g);
  topic((list.find(t => lvl(t) < 2) || list[0]).id);
}

const LESSON_FIELDS = ['Title', 'Understand', 'Remember', 'Commands', 'Hands-on task', 'Check your work', 'Common mistake', 'In the exam'];
function editTopic(id) {
  const v = data(topicById.get(id));
  modal(
    `<h2>Edit lesson</h2><p class="sub">Your version is kept in this browser. The worked guide around it stays as it is.</p><form id="edit">${LESSON_FIELDS.map((name, i) => `<label>${name}<textarea ${i === 7 ? '' : 'required'}>${esc(v[i] || '')}</textarea></label>`).join('')}<div class="tools"><button class="primary">Save changes</button>${state.edits[id] ? `<button type="button" onclick="resetTopic('${id}')">Reset to default</button>` : ''}</div></form>`,
  );
  $('#edit').onsubmit = e => {
    e.preventDefault();
    state.edits[id] = [...inside.querySelectorAll('textarea')].map(x => x.value);
    save();
    dlg.close();
    render();
  };
}
function resetTopic(id) {
  delete state.edits[id];
  save();
  dlg.close();
  render();
}

// ---- Practice cluster. "My cluster is ready" lives in kube.ui.labReady (a preference, not progress); a quick mock sets it too.
const labReady = () => uiGet('kube.ui.labReady') === '1';
function setLab(on) {
  if (on) uiSet('kube.ui.labReady', '1');
  else
    try {
      localStorage.removeItem('kube.ui.labReady');
    } catch (e) {}
  if (labReady() !== on) {
    notice('Could not save this', 'Your browser is blocking site storage, so KubeLab cannot remember your choice.');
    return;
  }
  labAsk = false;
  render();
  announce(
    on ? 'Cluster marked as ready. Lessons now show a Needs cluster tag instead of the setup note.' : 'Cluster marked as not ready',
  );
  focusTitle();
}
// Another tab changed the flag: repaint the pages that show it.
window.addEventListener('storage', e => {
  if (e.key === 'kube.ui.labReady' && (page === P.overview || page === P.practice || lesson)) render();
});
// The full prompt appears on Overview and in the first lesson; other lessons carry a one-line reminder until the learner confirms.
function setupStep(inLesson) {
  return `<div class="callout setupstep" role="group" aria-label="Set up your practice cluster"><strong>Set up your practice cluster${inLesson ? ' before the hands-on task' : ''}.</strong> Every lesson has a hands-on task, and mock exams are graded on it. You run them on your own kubeadm cluster: three VMs with 6 vCPU and 8 GB RAM in total, plus a <code>lab</code> namespace. Once you confirm it, the reminder disappears from the lessons.<div class="tools"><button class="primary" onclick="go(${P.practice})">Build the practice lab</button><button onclick="setLab(true)">My cluster is ready</button></div></div>`;
}
function labHint(t) {
  return labReady() || t === topics[0]
    ? ''
    : '<p class="labhint">Needs your practice cluster and a <code>lab</code> namespace. <a href="#practice">Set it up</a> <button class="quiet" onclick="setLab(true)">My cluster is ready</button></p>';
}
