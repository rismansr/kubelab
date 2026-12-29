// Reading and writing localStorage. A blocked or damaged store must never blank the app: it starts empty and says so.
// UX layer shared by every page: safe storage, banner, header chips, global search, copy buttons, timer cue.
// Loaded before app.js; everything here runs from event handlers or render(), after app.js has defined its globals.
const store = { ok: true, damaged: false, raw: '', asked: false, dismissed: false, resetting: false };
const uiGet = k => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  uiSet = (k, v) => {
    if (store.resetting) return;
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  };
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem('kube.study.v1');
  } catch (e) {
    store.ok = false;
    return {};
  }
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (isObj(v)) return v;
  } catch (e) {}
  store.damaged = true;
  store.raw = raw;
  try {
    localStorage.setItem('kube.study.v1.bak', raw);
  } catch (e) {}
  return {};
}
function cleanState(s) {
  for (const k of ['levels', 'edits', 'yaml']) if (!isObj(s[k])) s[k] = {};
  s.history = Array.isArray(s.history) ? s.history.filter(isObj) : [];
  const t = s.timer;
  if (!isObj(t) || !Number.isFinite(t.min) || !Number.isFinite(t.left) || !Number.isFinite(t.end || 0))
    s.timer = { left: 1500, min: 25, end: 0 };
  if (
    s.sim &&
    (!isObj(s.sim) ||
      !Array.isArray(s.sim.ids) ||
      !isObj(s.sim.checks) ||
      !Number.isFinite(s.sim.end) ||
      !s.sim.ids.every(i => typeof i === 'string'))
  )
    delete s.sim;
  return s;
}
function persist(state) {
  if (store.resetting) return;
  try {
    localStorage.setItem('kube.study.v1', JSON.stringify(state));
    if (!store.ok) {
      store.ok = true;
      storeBanner();
    }
    // ask the browser not to evict the data, once there is something worth keeping (best effort, no prompt in Chromium)
    if (!store.asked && navigator.storage && navigator.storage.persist && (Object.keys(state.levels).length || state.history.length)) {
      store.asked = true;
      navigator.storage.persist().catch(() => {});
    }
  } catch (e) {
    if (store.ok) {
      store.ok = false;
      storeBanner();
    }
  }
}
// Every key this app owns starts with "kube.": the progress, its .bak copy, the quiz and the preferences.
function ownKeys() {
  const ks = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf('kube.') === 0) ks.push(k);
    }
  } catch (e) {}
  return ks;
}
// another tab erased the data: leave this tab's in-memory copy behind instead of writing it back
window.addEventListener('storage', e => {
  if (!store.resetting && (e.key === null || ((e.key === 'kube.study.v1' || e.key === 'kube.quiz.v1') && e.newValue === null))) {
    store.resetting = true;
    location.reload();
  }
});
