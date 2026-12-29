// Commands and YAML examples: the lessons' commands on one page, and manifests to copy or edit.
const commandLines = v => [
  ...new Set(
    (v[3] + '\n' + v[5])
      .split('\n')
      .map(l => l.trimEnd())
      .filter(Boolean),
  ),
];

function commandsPage() {
  return '<input id="cq" class="wide" type="search" aria-label="Search commands" placeholder="Search commands" oninput="commands(this.value)"><div id="cmds"></div>';
}
function commands(q) {
  const tk = qtok(q);
  const block = t => {
    const v = data(t),
      hay = l => (l + ' ' + v[0] + (l.startsWith('sudo') ? ' Linux' : '')).toLowerCase().replace(/[-_]/g, ' '),
      lines = commandLines(v).filter(l => matchAll(tk, hay(l)));
    return lines.length ? `<h3 data-toc="2">${esc(v[0])}</h3>${term(lines.join('\n'))}` : '';
  };
  const html = domains
    .map(([name], g) => {
      const parts = inDomain(g).map(block).filter(Boolean);
      return parts.length
        ? `<h2 class="cdom" data-toc="1" data-note="${parts.length}${parts.length === 1 ? ' lesson' : ' lessons'}">${esc(name)}</h2>${parts.join('')}`
        : '';
    })
    .join('');
  $('#cmds').innerHTML =
    html ||
    `<p class="empty">No commands match “${esc(q.trim())}”. Try a shorter word, such as <code>etcdctl</code> or <code>drain</code>.</p>`;
  addCopy($('#cmds'));
  buildToc();
}

const yamlText = i => state.yaml[i] ?? manifests[i];
function yamlPage() {
  const example = (name, i) =>
    `<section class="panel" data-y="${i}"><div class="head"><h2>${esc(name)}</h2><button class="quiet" aria-label="Edit ${esc(name)} YAML" onclick="editYaml(${i})">Edit</button></div><p class="sub">${esc(yamlNotes[i])}</p>${term(yamlText(i), 'YAML')}</section>`;
  return (
    '<input id="yq" class="wide" type="search" aria-label="Filter YAML examples" placeholder="Filter YAML examples" oninput="yamlFilter(this.value)"><p id="yempty" class="empty" hidden>No YAML example matches.</p>' +
    yamlNames.map(example).join('')
  );
}
function yamlFilter(q) {
  const tk = qtok(q);
  let n = 0;
  document.querySelectorAll('[data-y]').forEach(s => {
    const i = +s.dataset.y,
      hit = matchAll(tk, (yamlNames[i] + ' ' + yamlNotes[i] + ' ' + yamlText(i)).toLowerCase());
    s.hidden = !hit;
    if (hit) n++;
  });
  $('#yempty').hidden = n > 0;
  buildToc();
}
function editYaml(i) {
  modal(
    `<h2>Edit YAML</h2><textarea id="ye" aria-label="YAML" spellcheck="false">${esc(yamlText(i))}</textarea><div class="tools"><button class="primary" id="ys">Save</button>${state.yaml[i] !== undefined ? `<button onclick="resetYaml(${i})">Reset to default</button>` : ''}</div>`,
  );
  $('#ys').onclick = () => {
    state.yaml[i] = $('#ye').value;
    save();
    dlg.close();
    render();
  };
}
function resetYaml(i) {
  delete state.yaml[i];
  save();
  dlg.close();
  render();
}
