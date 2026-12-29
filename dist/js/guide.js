// Parts of a lesson beyond its eight editable fields: the worked guide (guides/*.js), the lab setup and the extra prompts (library-data.js).
// Each function returns '' when the lesson has none.
const HOSTS = { '': 'Your terminal', cp1: 'cp1', w1: 'w1', node: 'The node' };
const bullets = (list, cls = '') => `<ul class="${cls}">${list.map(x => `<li>${prose(x)}</li>`).join('')}</ul>`;

function guideHow(id) {
  const g = lessonGuides[id];
  return g ? `<h3>How it works</h3>${bullets(g.how, 'guide-list')}` : '';
}
// What a lesson's commands assume and nothing else creates
function labSetup(id) {
  const s = lessonSetup[id];
  if (!s) return '';
  const [why, setup, clean] = s;
  return `<div class="callout labsetup"><h3>Lab setup</h3><p>${prose(why)}</p>${setup ? term(setup) : ''}${clean ? `<details><summary>Clean up afterwards</summary>${term(clean)}</details>` : ''}</div>`;
}
// Closed by default: the learner tries the task first.
function guideSolution(id) {
  const g = lessonGuides[id];
  if (!g) return '';
  const step = ([where, text, commands, output]) =>
    `<li><p>${prose(text)}</p>${commands ? term(commands, HOSTS[where]) : ''}${output ? `<pre class="output" data-host="Output">${esc(output)}</pre>` : ''}</li>`;
  return `<details class="solution"><summary>Show the worked solution</summary><ol class="guide-steps">${g.steps.map(step).join('')}</ol></details>`;
}
function guideFaults(id) {
  const g = lessonGuides[id];
  return g ? `<dl class="guide-faults">${g.faults.map(([sign, fix]) => `<div><dt>${esc(sign)}</dt><dd>${prose(fix)}</dd></div>`).join('')}</dl>` : '';
}
function guideAsks(id) {
  const g = lessonGuides[id];
  if (!g) return '';
  const ask = ([task, answer]) => `<details class="ask"><summary>${esc(task)}</summary>${term(answer, 'One answer')}</details>`;
  return `<h3>It could also ask</h3>${g.asks.map(ask).join('')}`;
}
function guideDocs(id) {
  const g = lessonGuides[id];
  if (!g) return '';
  const link = ([title, path]) => `<li>${external(path.startsWith('https://') ? path : K8S_DOCS + path, title)}</li>`;
  return `<h3>In the documentation</h3><ul class="guide-list">${g.docs.map(link).join('')}</ul>`;
}
function lessonMore(id) {
  const x = lessonExtras[id];
  return x
    ? `<h3>Break it</h3><p>${prose(x[0])} <small>Use a lab cluster you can rebuild, and undo the change afterwards.</small></p><h3>Teach it back</h3><p>Answer out loud, as if to a colleague: ${prose(x[1])}</p>`
    : '';
}
// Text of a guide for the search box and the lesson filter
function guideText(id) {
  const g = lessonGuides[id];
  return g ? [...g.how, ...g.steps.map(s => s[1] + ' ' + s[2]), ...g.asks.flat(), ...g.faults.flat()].join(' ') : '';
}
