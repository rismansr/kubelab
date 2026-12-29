// Backup, restore and reset of everything KubeLab keeps in this browser. Version 1 files (no quiz, no settings) still import.
const UI_KEYS = {
  'kube.ui.theme': v => v === 'light' || v === 'dark',
  'kube.ui.rail': v => v === '0' || v === '1',
  'kube.ui.labReady': v => v === '1',
  'kube.ui.lastLesson': v => /^\d-\d{1,2}$/.test(v),
  'kube.ui.lastStudy': v => /^\d{1,15}$/.test(v),
  'kube.ui.openDomains': v => /^\[[\d,]{0,20}\]$/.test(v),
};
let backupOpen = false;
function backupPanel() {
  return `<details class="panel backup"${backupOpen ? ' open' : ''} ontoggle="backupOpen=this.open"><summary>Back up your progress</summary><p class="sub">Progress, lesson and YAML edits, exam history, quiz results and settings are stored in this browser only. Export them to back up or move to another browser.</p>${rowButton('Export progress', 'exportProgress()', { mark: '↓' })}${rowButton('Import progress', 'imp.click()', { mark: '↑' })}<input id="imp" type="file" accept="application/json,.json" hidden onchange="importProgress(this)">${rowButton('Reset all data', 'resetAsk()', { mark: '⟲', cls: 'dangerlink' })}</details>`;
}
function backupNudge() {
  const worthKeeping =
    Object.values(state.levels).some(v => v > 0) ||
    state.history.length ||
    Object.keys(loadQuiz().cards).length ||
    Object.keys(state.edits).length ||
    Object.keys(state.yaml).length;
  const last = +uiGet('kube.ui.lastBackup') || 0,
    days = last ? daysSince(last) : 0;
  if (!worthKeeping || (last && days < 14)) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  return `<div class="callout backupnudge" role="group" aria-label="Back up your progress"><strong>${
    last ? 'Your last backup was ' + days + ' days ago.' : 'Your progress is saved only in this browser.'
  }</strong> ${ios ? 'Safari on iPhone can erase site data after 7 days without a visit.' : 'Clearing site data erases it.'} A file backup takes a second.<div class="tools"><button class="primary" onclick="exportProgress()">Back up now</button></div></div>`;
}

// ---- Export
function backupData() {
  const { levels, edits, yaml, history } = state,
    settings = {};
  for (const k of Object.keys(UI_KEYS)) {
    const v = uiGet(k);
    if (v !== null) settings[k] = v;
  }
  return { app: 'kubelab', version: 2, levels, edits, yaml, history, quiz: loadQuiz(), settings };
}
function exportProgress() {
  downloadText(
    'kubelab-progress-' + new Date().toISOString().slice(0, 10) + '.json',
    JSON.stringify(backupData(), null, 2),
    'application/json',
  );
  uiSet('kube.ui.lastBackup', String(Date.now()));
  $('.backupnudge')?.remove();
  announce('Progress exported');
}

// ---- Import: read, keep only what is valid, show what would be replaced, then apply
let pendingImport = null;
const cleanSettings = s =>
  isObj(s)
    ? Object.fromEntries(Object.entries(s).filter(([k, v]) => Object.hasOwn(UI_KEYS, k) && typeof v === 'string' && UI_KEYS[k](v)))
    : {};
function validHistory(h) {
  const num = Number.isFinite,
    numbers = (o, keys) => keys.every(k => o[k] === undefined || o[k] === null || num(o[k]));
  const breakdown = b => b === undefined || (Array.isArray(b) && b.length === domains.length && b.every(x => isObj(x) && numbers(x, ['passed', 'total', 'points', 'max'])));
  const result = x => isObj(x) && Number.isInteger(x.id) && !!examCases[x.id] && num(x.points) && (x.max === undefined || num(x.max));
  return (
    isObj(h) &&
    typeof h.date === 'string' &&
    num(h.score) &&
    numbers(h, ['count', 'total', 'duration']) &&
    breakdown(h.breakdown) &&
    (h.results === undefined || (!!h.breakdown && Array.isArray(h.results) && h.results.every(result)))
  );
}
// null when the text is not a KubeLab progress file
function readBackup(d) {
  if (!isObj(d) || !['levels', 'edits', 'yaml'].every(k => d[k] === undefined || isObj(d[k])) || !Array.isArray(d.history || [])) return null;
  const keep = (o, ok) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => ok(k, v)));
  return {
    levels: keep(d.levels, (k, v) => topicById.has(k) && [0, 1, 2].includes(v)),
    edits: keep(d.edits, (k, v) => topicById.has(k) && Array.isArray(v) && v.length === 8 && v.every(x => typeof x === 'string')),
    yaml: keep(d.yaml, (k, v) => manifests[+k] !== undefined && typeof v === 'string'),
    history: (d.history || []).filter(validHistory),
    quiz: d.quiz === undefined ? null : cleanQuiz(d.quiz),
    settings: cleanSettings(d.settings),
  };
}
function importProgress(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = () => notice('Import failed', 'The file could not be read.');
  reader.onload = () => {
    let d;
    try {
      d = JSON.parse(reader.result);
    } catch {
      return notice('Import failed', 'This file is not valid JSON.');
    }
    pendingImport = readBackup(d);
    if (!pendingImport) return notice('Import failed', 'This is not a KubeLab progress file.');
    previewImport(file.name);
  };
  reader.readAsText(file);
}
function previewImport(fileName) {
  const d = pendingImport,
    now = loadQuiz(),
    size = o => Object.keys(o).length,
    started = o => Object.values(o).filter(v => v > 0).length;
  const rows = [
    ['Lessons in progress or mastered', started(state.levels), started(d.levels)],
    ['Edited lessons', size(state.edits), size(d.edits)],
    ['Edited YAML examples', size(state.yaml), size(d.yaml)],
    ['Mock exam results', state.history.length, d.history.length],
    ['Quiz cards', size(now.cards), d.quiz ? size(d.quiz.cards) : 'kept'],
    ['Study days', now.days.length, d.quiz ? d.quiz.days.length : 'kept'],
  ];
  modal(
    `<h2>Replace the data in this browser?</h2><p>${esc(fileName)}</p><table class="preview"><thead><tr><th scope="col">Item</th><th scope="col">This browser</th><th scope="col">In the file</th></tr></thead><tbody>${rows.map(([k, a, b]) => `<tr><th scope="row">${k}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table><p class="sub">${size(d.settings) ? 'Settings in the file are applied too.' : 'The file holds no settings, so yours stay.'}${d.quiz ? '' : ' It is an older file without quiz results, so yours are kept.'} A running timer or exam is not affected.</p><div class="tools"><button autofocus onclick="pendingImport=null;dlg.close()">Cancel</button><button class="primary" id="importgo" onclick="applyImport()">Replace with the file</button></div>`,
  );
}
function applyImport() {
  const d = pendingImport;
  if (!d) return;
  pendingImport = null;
  Object.assign(state, { levels: d.levels, edits: d.edits, yaml: d.yaml, history: d.history, contentLanguage: undefined });
  updateSavedDefaults(state, topics);
  save();
  if (d.quiz) saveQuiz(d.quiz);
  applySettings(d.settings);
  render();
  notice('Progress imported', 'Your progress has been restored.');
}
function applySettings(s) {
  for (const [k, v] of Object.entries(s)) uiSet(k, v);
  if (s['kube.ui.theme']) document.documentElement.classList.toggle('light', s['kube.ui.theme'] === 'light');
  if (s['kube.ui.rail']) document.body.classList.toggle('rail', s['kube.ui.rail'] === '1');
  if (s['kube.ui.openDomains'])
    try {
      openDom = new Set(JSON.parse(s['kube.ui.openDomains']).filter(Number.isInteger));
    } catch (e) {}
}

// ---- Reset: every key this app owns starts with "kube."
function resetAsk() {
  const live = state.sim
    ? 'your running quick mock'
    : state.exam?.phase === 'active'
      ? 'your running full exam'
      : state.timer.end
        ? 'your running drill timer'
        : '';
  modal(
    `<h2>Erase all KubeLab data?</h2><p>This permanently deletes everything KubeLab keeps in this browser: your lesson progress, edited lessons and YAML, exam history, quiz results and study streak${live ? ', ' + live : ''}, and your settings (theme, sidebar, cluster ready). KubeLab then starts as if you had never opened it. <strong>This cannot be undone.</strong></p><p class="sub">A backup file holds progress, edits, exam history, quiz results and settings, but not a running timer or exam.</p><p><button id="resetbk" onclick="exportProgress();this.textContent='Backup downloaded. Export again'">Export a backup first</button></p><div class="tools"><button autofocus onclick="dlg.close()">Cancel</button><button class="danger" id="resetgo" onclick="resetAll()">Erase everything</button></div>`,
  );
}
function resetAll() {
  try {
    localStorage.length;
  } catch (e) {
    notice('Nothing to erase', 'Your browser blocks site storage for KubeLab, so no data was saved and there is nothing to erase.');
    return;
  }
  store.resetting = true; // nothing may write the old state back while we leave
  let failed = false;
  try {
    ownKeys().forEach(k => localStorage.removeItem(k));
  } catch (e) {
    failed = true;
  }
  if (failed || ownKeys().length) {
    store.resetting = false;
    notice(
      'Could not erase everything',
      'Your browser refused to delete some saved data. Clear site data for this site in the browser settings instead.',
    );
    return;
  }
  try {
    sessionStorage.setItem('kube.reset', '1');
  } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}
function resetNotice() {
  try {
    if (sessionStorage.getItem('kube.reset') !== '1') return;
    sessionStorage.removeItem('kube.reset');
    notice('All data erased', 'KubeLab is back to its first-visit state.');
  } catch (e) {}
}
