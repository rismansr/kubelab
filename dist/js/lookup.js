// Error lookup: paste an error message, plus glossary, public incidents and what each Kubernetes release changed.
let lookTab = 'errors',
  errQ = '',
  glossQ = '';
const lookTabs = [
  ['errors', 'Errors'],
  ['glossary', 'Glossary'],
  ['incidents', 'Incidents'],
  ['releases', 'Release changes'],
];
const LOOK_VIEWS = { errors: errorsView, glossary: glossaryView, incidents: incidentsView, releases: releasesView };
function lookupPage() {
  return tabBar(lookTabs, lookTab, 'setLookTab', 'Lookup sections') + LOOK_VIEWS[lookTab]();
}
function setLookTab(k) {
  lookTab = k;
  render();
  $('#stab-' + k).focus();
}
const external = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${esc(text)}</a>`;

// ---- Errors
function errorsView() {
  return `<label class="cmdin"><span>Paste an error message, or type a word</span><textarea id="errq" rows="3" spellcheck="false" oninput="errFilter(this.value)" placeholder="0/3 nodes are available: 3 Insufficient cpu">${esc(errQ)}</textarea></label><p class="sub">What you paste stays in this browser.</p><div id="errs">${errList(errQ)}</div>`;
}
// [entry, the text that matched]: by pattern first, else by the words of the title and cause
function matchErrors(text) {
  const t = text.trim();
  if (!t) return errorGuide.map(e => [e, '']);
  const hits = errorGuide.flatMap(e => {
    const m = t.match(new RegExp(e.re, 'i'));
    return m ? [[e, m[0]]] : [];
  });
  if (hits.length) return hits;
  const tk = qtok(t);
  return tk.length ? errorGuide.filter(e => matchAll(tk, (e.title + ' ' + e.cause).toLowerCase())).map(e => [e, '']) : [];
}
function errList(text) {
  const hits = matchErrors(text),
    count = text.trim() ? `${hits.length} ${hits.length === 1 ? 'match' : 'matches'}` : `${errorGuide.length} common errors`;
  const entry = ([e, hit]) =>
    `<section class="panel err" id="err-${e.id}" tabindex="-1"><h2>${esc(e.title)}</h2>${hit ? `<p class="sub">Matched: <code>${esc(hit)}</code></p>` : ''}<p>${prose(e.cause)}</p>${term(e.fix)}<p class="sub">Lesson: ${lessonRef(e.l)}</p></section>`;
  return (
    `<p class="sub" role="status">${count}</p>` +
    (hits.map(entry).join('') ||
      '<p class="empty">No known error matches. Read the Events at the end of <code>kubectl describe</code>, then the logs.</p>')
  );
}
function errFilter(v) {
  errQ = v;
  $('#errs').innerHTML = errList(v);
  addCopy($('#errs'));
}

// ---- Glossary
function glossaryView() {
  return `<input class="wide" type="search" aria-label="Filter the glossary" placeholder="Filter terms" value="${esc(glossQ)}" oninput="glossQ=this.value;$('#gloss').innerHTML=glossList(glossQ)"><div id="gloss">${glossList(glossQ)}</div>`;
}
function glossList(q) {
  const tk = qtok(q),
    list = glossary.filter(([t, d]) => !tk.length || matchAll(tk, (t + ' ' + d).toLowerCase()));
  return list.length
    ? `<dl class="gloss">${list.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`
    : '<p class="empty">No term matches.</p>';
}

// ---- Incidents and releases
const items = (tag, list) => `<${tag}>${list.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
function incidentsView() {
  const one = i =>
    `<section class="panel"><p class="ey">${esc(i.org)} · ${esc(i.date)}</p><h2>${esc(i.title)}</h2><p>${esc(i.what)}</p><h3>Chain of causes</h3>${items('ol', i.chain)}<h3>Take away</h3>${items('ul', i.take)}<p class="sub">Practise: ${i.l.map(lessonRef).join(', ')}</p><p>${external(i.url, i.link || 'Original account')}</p></section>`;
  return '<p class="sub">Public outages, summarised in our own words. Read the original for the detail.</p>' + incidents.map(one).join('');
}
function releasesView() {
  const one = r =>
    `<section class="panel"><p class="ey">${esc(r.date)}</p><h2>Kubernetes ${esc(r.v)}</h2>${items('ul', r.items)}<p>${external(r.url, 'Release post')}</p></section>`;
  return `<p class="sub">Changes worth knowing for the CKA. The content of KubeLab is validated against v${targetVersion}. Check the exam's current Kubernetes version on the Linux Foundation page.</p>${releaseNotes.map(one).join('')}`;
}
