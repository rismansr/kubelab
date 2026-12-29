// Shared state and small helpers. Loaded after the data files and storage.js, before every page module.
const $ = s => document.querySelector(s),
  app = $('#app'),
  inside = $('#inside'),
  dlg = $('#dlg');

// Page number = index. Numbers and slugs are bookmarked and used in links, so append only.
const PAGES = [
  { slug: 'overview', name: 'Overview', icon: 'grid' },
  { slug: 'topics', name: 'Lessons', icon: 'map' },
  { slug: 'commands', name: 'Commands', icon: 'terminal' },
  { slug: 'yaml', name: 'YAML examples', icon: 'file' },
  { slug: 'practice', name: 'Practice lab', icon: 'flask' },
  { slug: 'exams', name: 'Mock exams', icon: 'clock' },
  { slug: 'full-exam', name: 'Full mock exam', icon: 'file' },
  { slug: 'how-it-works', name: 'Cluster concepts', icon: 'network' },
  { slug: 'quiz', name: 'Quiz', icon: 'book' },
  { slug: 'lookup', name: 'Error lookup', icon: 'pulse' },
];
const pages = PAGES.map(p => p.name),
  slugs = PAGES.map(p => p.slug);
const P = { overview: 0, lessons: 1, commands: 2, yaml: 3, practice: 4, mocks: 5, fullMock: 6, concepts: 7, quiz: 8, lookup: 9 };

const ICONS = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  map: 'm3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15 M15 6v15',
  terminal: 'M3 4h18v16H3z M6 9l3 3-3 3 M12 15h5',
  file: 'M5 2h9l5 5v15H5z M14 2v6h5 M8 13h8 M8 17h6',
  flask: 'M9 3h6 M10 3v7L4 20h16l-6-10V3 M8 15h8',
  clock: 'M12 3a9 9 0 1 0 .01 0 M12 6v6l4 2',
  layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  network: 'M9 3h6v5H9z M12 8v5 M5 17v-4h14v4 M2 17h6v4H2z M16 17h6v4h-6z',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  book: 'M2 4q6-2 10 2 4-4 10-2v15q-6-2-10 2-4-4-10-2z M12 6v15',
};
const ic = name =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  ICONS[name] +
  '"/></svg>';
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Plain text from the content files, with commands, flags, paths and field names set as code.
// What the patterns cannot know (a whole command with a JSON argument) goes between backticks in the text.
const ARGS =
  '(?: (?:-n lab|-f [\\w-]+\\.yaml|-k DIR|--?[a-zA-Z][\\w-]*(?:=[\\w./*-]*\\w)?|nodes?(?:/NAME)?|pods|svc|rs|deployment|rolebinding|storageclass|current-context|DIR|NAME)(?![\\w/]))*';
const CODE_IN_PROSE = new RegExp(
  [
    '`[^`]+`',
    '--[a-z][\\w-]*(?:=[\\w./:-]*\\w)?', // --flag, --flag=value
    '(^|[^\\w/:.])/(?:etc|var|tmp|opt|usr|proc|sys)/[\\w./-]*\\w', // /etc/kubernetes/manifests (no lookbehind: Safari before 16.4 rejects it)
    '\\b(?:kubectl|k) (?:api-resources|annotate|apply|auth can-i|config|cordon|create|debug|delete|describe|diff|drain|edit|exec|explain|expose|get|kustomize|label|logs|patch|port-forward|replace|rollout|run|scale|set|taint|top|uncordon|wait)\\b' + ARGS,
    '\\bkubeadm (?:certs(?: renew [a-z.]*[a-z])?|config(?: print init-defaults)?|init|join|reset(?: -f)?|token|upgrade(?: (?:apply|node|plan))?)\\b',
    '\\bhelm (?:install|list|repo|rollback|search|show|template|uninstall|upgrade(?: --install)?)\\b',
    '\\b(?:sudo )?crictl(?: (?:images|inspect|logs|pods|ps)(?: -a)?(?: --name [a-z-]+)?)?\\b',
    '\\b(?:sudo )?journalctl(?: -u [a-z]+)?(?: -n \\d+)?\\b',
    '\\b(?:sudo )?systemctl(?: (?:daemon-reload|enable|restart|start|status|stop)(?: --now)?(?: (?:containerd|kubelet))?)?\\b',
    '\\b(?:etcdctl|etcdutl)(?: snapshot (?:restore|save|status))?\\b',
    '\\b(?:spec|status|metadata|data)(?:\\.\\w+)+', // spec.template.metadata
    '\\b[a-z]+(?:[A-Z][a-z]+)+\\b(?!\\.\\w)', // maxSurge, storageClassName
  ].join('|'),
  'g',
);
const prose = v => esc(v).replace(CODE_IN_PROSE, (m, before = '') => `${before}<code>${m.slice(before.length).replace(/`/g, '')}</code>`);

// ---- Lessons
const topics = domains.flatMap((d, g) => d[4].map((v, j) => ({ id: g + '-' + j, g, v })));
const topicById = new Map(topics.map(t => [t.id, t]));
const levels = ['Not started', 'In progress', 'Mastered'],
  markIc = ['○', '●', '✓'];
const data = t => state.edits[t.id] || t.v, // the learner's own version of the eight lesson fields, or ours
  lvl = t => state.levels[t.id] || 0,
  shortDom = g => domains[g][0].split(',')[0];
const inDomain = g => topics.filter(t => t.g === g);
const mastered = list => list.filter(t => lvl(t) === 2).length;

// ---- State: kube.study.v1 (progress, edits, history, running timers) and what is on screen
const DEFAULT_TIMER = { left: 1500, min: 25, end: 0 };
let state = cleanState(Object.assign({ levels: {}, edits: {}, yaml: {}, history: [], timer: { ...DEFAULT_TIMER } }, loadState()));
const save = () => persist(state);
if (state.sim && !state.sim.ids.every(id => topicById.has(id))) delete state.sim;
let page = 0,
  lesson = null;

// ---- Helpers
function downloadText(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function announce(message) {
  const live = $('#live');
  live.textContent = '';
  setTimeout(() => {
    live.textContent = message;
  }, 50);
}
function shuffled(items) {
  const r = [...items];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
function fmt(s) {
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

// ---- Pieces every page uses
// A row that opens something. icon is optional; mark is the character at its end.
function rowButton(label, onclick, { icon = '', mark = '›', cls = '', attrs = '' } = {}) {
  return `<button class="quick ${cls}" onclick="${onclick}" ${attrs}>${icon && ic(icon)}<span class="qtext">${label}</span><span class="qmark" aria-hidden="true">${mark}</span></button>`;
}
function progressBar(percent, label = '') {
  return `<div class="bar" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><b style="width:${percent}%"></b></div>`;
}
// A terminal block. host says where the commands run; addCopy() turns it into the header of the block.
const term = (text, host = '') => `<pre${host ? ` data-host="${esc(host)}"` : ''}>${esc(text)}</pre>`;
