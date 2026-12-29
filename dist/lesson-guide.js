// Renders the worked guide of a lesson (dist/guides/*.js) around the eight editable fields. Each function returns '' without a guide.
const GUIDE_HOSTS = { '': 'your terminal', node: 'on the node', cp1: 'on cp1', w1: 'on w1' };

function guideHow(id) {
  const g = lessonGuides[id];
  return g ? '<h2>How it works</h2><ul class="guide-list">' + g.how.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '';
}

// Closed by default: the learner tries the task first.
function guideSolution(id) {
  const g = lessonGuides[id];
  if (!g) return '';
  const step = ([where, text, commands, output]) =>
    '<li><p>' + esc(text) + '</p>' +
    (commands ? '<p class="sub host">Run in: ' + (GUIDE_HOSTS[where] || esc(where)) + '</p><pre>' + esc(commands) + '</pre>' : '') +
    (output ? '<p class="sub">You should see</p><pre class="output">' + esc(output) + '</pre>' : '') + '</li>';
  return '<details class="solution"><summary>Show the worked solution</summary><ol class="guide-steps">' + g.steps.map(step).join('') + '</ol></details>';
}

function guideFaults(id) {
  const g = lessonGuides[id];
  return g ? '<h2>If it goes wrong</h2><dl class="guide-faults">' + g.faults.map(([sign, fix]) => '<dt>' + esc(sign) + '</dt><dd>' + esc(fix) + '</dd>').join('') + '</dl>' : '';
}

function guideAsks(id) {
  const g = lessonGuides[id];
  if (!g) return '';
  const url = path => path.startsWith('https://') ? path : K8S_DOCS + path;
  return '<h2>The exam could also ask</h2>' +
    g.asks.map(([task, answer]) => '<details class="ask"><summary>' + esc(task) + '</summary><pre>' + esc(answer) + '</pre></details>').join('') +
    '<h2>In the documentation</h2><ul class="guide-list">' + g.docs.map(([title, path]) => '<li><a href="' + esc(url(path)) + '" target="_blank" rel="noopener">' + esc(title) + '</a></li>').join('') + '</ul>';
}

// Text of a guide for the search box and the lesson filter.
function guideText(id) {
  const g = lessonGuides[id];
  return g ? [...g.how, ...g.steps.map(s => s[1] + ' ' + s[2]), ...g.asks.flat(), ...g.faults.flat()].join(' ') : '';
}
