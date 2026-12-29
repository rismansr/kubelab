// The "Cluster concepts" page: diagram, part cards and step-through flows. The content is in concepts.js.
let cSel = 'apiserver',
  cFlow = 0,
  cStep = -1,
  cTab = 'detail';

function cText(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
}
// An analogy field is one string or a list of strings (a second analogy where one is weak); each string is its own paragraph.
const cList = v => (Array.isArray(v) ? v : [v]);
const cLines = v =>
  cList(v)
    .map(t => '<p>' + cText(t) + '</p>')
    .join('');
function cLessonId(title) {
  const t = topics.find(t => t.v[0] === title);
  return t ? t.id : null;
}

function conceptCard(id) {
  const c = concepts[id];
  const links = c.lessons
    .map(cLessonId)
    .filter(Boolean)
    .map(l => '<button class="tab" onclick="topic(\'' + l + '\')">' + esc(data(topics.find(t => t.id === l))[0]) + ' ›</button>')
    .join('');
  return (
    '<div class="ccard"><div class="ey">' +
    esc(c.kind) +
    '</div><h2>' +
    esc(c.name) +
    '</h2><p>' +
    cText(c.what) +
    '</p>' +
    '<div class="analogy life"><b>Everyday life</b>' +
    cLines(c.life) +
    '</div>' +
    '<div class="analogy it"><b>In IT terms</b>' +
    cLines(c.it) +
    '</div>' +
    '<div class="analogy breaks"><b>Where the analogy breaks</b>' +
    cLines(c.breaks) +
    '</div>' +
    (c.where ? '<h3>Find it on the cluster</h3><pre>' + esc(c.where) + '</pre>' : '') +
    (c.fail ? '<h3>When it fails</h3><p>' + cText(c.fail) + '</p>' : '') +
    '<h3>Related lessons</h3><div class="lessonlinks">' +
    links +
    '</div></div>'
  );
}

function conceptDiagram() {
  const box = (id, x, y, w, h, label, cls = '') => {
    const lines = label.split('\n'),
      click = concepts[id],
      vis = lines.join(' ').trim(),
      aname = click ? (vis === concepts[id].name ? vis : vis + ', ' + concepts[id].name) : '';
    return (
      '<g class="' +
      (click ? 'cn ' : 'cbox ') +
      cls +
      '" data-c="' +
      id +
      '"' +
      (click
        ? ' role="button" tabindex="0" aria-label="' +
          esc(aname) +
          '" onclick="pickConcept(\'' +
          id +
          "')\" onkeydown=\"if(event.key==='Enter'||event.key===' '){event.preventDefault();pickConcept('" +
          id +
          '\')}"'
        : '') +
      '>' +
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      (cls === 'podbox' ? 14 : 7) +
      '"/>' +
      '<text x="' +
      (x + w / 2) +
      '" y="' +
      (y + h / 2 + 6 - (lines.length - 1) * 9.5) +
      '" text-anchor="middle">' +
      lines.map((l, i) => '<tspan x="' + (x + w / 2) + '" dy="' + (i ? 19 : 0) + '">' + esc(l) + '</tspan>').join(' ') +
      '</text></g>'
    );
  };
  const arrow = (x1, y1, x2, y2, cls = '') =>
    '<line class="carrow ' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#carr)"/>';
  const worker = (ox, n, pods) =>
    '<rect class="zone" x="' +
    ox +
    '" y="258" width="365" height="196" rx="10"/><text class="zlabel" x="' +
    (ox + 16) +
    '" y="282">WORKER NODE ' +
    n +
    '</text>' +
    box('kubelet', ox + 14, 296, 105, 40, 'kubelet') +
    box('kubeproxy', ox + 130, 296, 105, 40, 'kube-proxy') +
    box('cri', ox + 246, 296, 105, 40, 'containerd') +
    pods.map((p, i) => box(p[0], ox + 14 + i * 116, 370, 105, 58, p[1], 'podbox')).join('');
  return (
    '<svg class="cdiagram" viewBox="0 0 960 530" role="group" aria-label="Kubernetes cluster diagram. Select a part to read about it.">' +
    '<defs><marker id="carr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#7d93b4"/></marker></defs>' +
    '<rect class="zone cp" x="190" y="20" width="750" height="200" rx="10"/><text class="zlabel" x="206" y="44">CONTROL PLANE NODE</text>' +
    '<text class="znote" x="924" y="44" text-anchor="end">Static Pods run by the kubelet</text>' +
    arrow(150, 118, 453, 118) +
    arrow(385, 86, 453, 104) +
    arrow(385, 152, 453, 132) +
    '<line class="carrow" x1="637" y1="118" x2="718" y2="118" marker-start="url(#carr)" marker-end="url(#carr)"/><text class="znote" x="705" y="168" text-anchor="middle">only the API server</text><text class="znote" x="705" y="187" text-anchor="middle">talks to etcd</text>' +
    arrow(260, 296, 520, 148) +
    arrow(374, 296, 540, 148, 'dash') +
    arrow(645, 296, 570, 148) +
    arrow(759, 296, 590, 148, 'dash') +
    arrow(150, 399, 204, 399) +
    box('kubectl', 20, 93, 130, 50, 'You\nkubectl') +
    box('users', 20, 374, 130, 50, 'Users\n(browser)') +
    box('scheduler', 215, 62, 170, 48, 'kube-scheduler') +
    box('cm', 215, 128, 170, 48, 'controller\nmanager') +
    box('apiserver', 455, 90, 180, 56, 'kube-apiserver', 'key') +
    box('etcd', 720, 90, 180, 56, 'etcd') +
    worker(190, 1, [
      ['ingress', 'Ingress or\nGateway'],
      ['pod', 'app Pod'],
      ['pod', 'app Pod'],
    ]) +
    worker(575, 2, [
      ['coredns', 'CoreDNS'],
      ['pod', 'app Pod'],
      ['pod', 'app Pod'],
    ]) +
    box('cni', 190, 474, 750, 40, 'Pod network (CNI plugin): every Pod gets an IP and can reach every other Pod') +
    '</svg>'
  );
}

function paintConcepts() {
  const svg = $('.cdiagram');
  if (!svg) return;
  const lit = cStep >= 0 ? conceptFlows[cFlow].steps[cStep][0] : [];
  [svg, $('.cparts')].forEach(root => {
    if (!root) return;
    root.classList.toggle('dim', lit.length > 0);
    root.querySelectorAll('[data-c]').forEach(g => {
      g.classList.toggle('sel', g.dataset.c === cSel && !lit.length);
      g.classList.toggle('hl', lit.includes(g.dataset.c));
      if (g.classList.contains('cn')) g.setAttribute('aria-pressed', g.dataset.c === cSel);
    });
  });
}

const cNarrow = () => matchMedia('(max-width:1399px)').matches;
function sideTabs() {
  return (
    '<div class="tools sidetabs">' +
    [
      ['detail', 'Part details'],
      ['flow', 'Follow a flow'],
    ]
      .map(
        t =>
          '<button id="ctab-' +
          t[0] +
          '" data-f="tab-' +
          t[0] +
          '" aria-pressed="' +
          (cTab === t[0]) +
          '" class="tab' +
          (cTab === t[0] ? ' sel' : '') +
          '" onclick="setTab(\'' +
          t[0] +
          '\')">' +
          t[1] +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
function sidePanel() {
  return (
    sideTabs() +
    '<div id="cdetail"' +
    (cTab === 'detail' ? '' : ' hidden') +
    '>' +
    conceptCard(cSel) +
    '</div><div id="cflow"' +
    (cTab === 'flow' ? '' : ' hidden') +
    '>' +
    flowPanel() +
    '</div>'
  );
}
// Re-rendering replaces the focused button; put focus back on the same control (or the nearest usable step control).
function cKeep() {
  const a = document.activeElement;
  return a && a.closest && a.closest('#cside') ? a.dataset.f || '' : null;
}
function cRestore(key) {
  if (key === null) return;
  let el = key && $('#cside [data-f="' + key + '"]');
  if (!el || el.disabled) el = $('#cside .stepctl button:not([disabled])');
  if (el) el.focus({ preventScroll: true });
}
function refreshSide() {
  const k = cKeep();
  $('#cside').innerHTML = sidePanel();
  addCopy($('#cside'));
  $('#cside').scrollTop = 0;
  paintConcepts();
  cRestore(k);
}
function setTab(t) {
  cTab = t;
  if (t === 'detail') cStep = -1;
  refreshSide();
}
function pickConcept(id) {
  cSel = id;
  cStep = -1;
  cTab = 'detail';
  refreshSide();
  if (cNarrow()) $('#cside').scrollIntoView({ behavior: 'smooth', block: 'start' }); // the card is below the diagram here
}
function openConcept(id) {
  modal(conceptCard(id));
}

function flowPanel() {
  const f = conceptFlows[cFlow],
    name = id => (id === 'users' ? 'Users' : concepts[id].name);
  return (
    '<div class="tools flowtabs">' +
    conceptFlows
      .map(
        (x, i) =>
          '<button data-f="flow-' +
          i +
          '" aria-pressed="' +
          (i === cFlow) +
          '" class="tab' +
          (i === cFlow ? ' sel' : '') +
          '" onclick="setFlow(' +
          i +
          ')">' +
          esc(x.name) +
          '</button>',
      )
      .join('') +
    '</div>' +
    '<p class="sub">' +
    cText(f.intro) +
    ' Step through it to light up the parts involved in the diagram.</p>' +
    '<div class="tools stepctl"><button data-f="prev" onclick="setStep(' +
    Math.max(0, cStep - 1) +
    ')" ' +
    (cStep <= 0 ? 'disabled' : '') +
    '>‹ Previous</button><button data-f="next" class="primary" onclick="setStep(' +
    (cStep + 1) +
    ')" ' +
    (cStep >= f.steps.length - 1 ? 'disabled' : '') +
    '>' +
    (cStep < 0 ? 'Start' : 'Next step') +
    ' ›</button>' +
    (cStep >= 0 ? '<button data-f="clear" onclick="setStep(-1)">Clear</button>' : '') +
    '</div>' +
    '<ol class="steps">' +
    f.steps
      .map(
        (s, i) =>
          '<li class="' +
          (i === cStep ? 'on' : '') +
          '"><button data-f="step-' +
          i +
          '" class="steptext" aria-current="' +
          (i === cStep ? 'step' : 'false') +
          '" onclick="setStep(' +
          i +
          ')">' +
          cText(s[1]) +
          '</button>' +
          (i === cStep
            ? '<div class="lit"><b>Parts involved:</b> ' +
              s[0].map(id => '<span>' + esc(name(id)) + '</span>').join('') +
              '</div><div class="stuck"><b>Stuck here?</b> ' +
              cText(s[2]) +
              '</div>'
            : '') +
          '</li>',
      )
      .join('') +
    '</ol>'
  );
}
function setFlow(i) {
  cFlow = i;
  cStep = -1;
  cTab = 'flow';
  refreshSide();
}
function setStep(i) {
  const k = cKeep();
  cStep = i;
  cTab = 'flow';
  $('#cflow').innerHTML = flowPanel();
  paintConcepts();
  cRestore(k);
  const side = $('#cside'),
    li = side.querySelector('.steps li.on');
  if (li && side.scrollHeight > side.clientHeight) side.scrollTop = Math.max(0, li.offsetTop - 120);
}

// Narrow screens get the same parts as a grouped list (the SVG would render at 7 to 9 px there); it shares the highlighting.
function partsList() {
  const g = [
    ['You', ['kubectl']],
    ['Control plane node', ['apiserver', 'etcd', 'scheduler', 'cm']],
    ['Every worker node', ['kubelet', 'kubeproxy', 'cri']],
    ['Add-ons that run as Pods', ['ingress', 'coredns', 'pod']],
    ['Cluster network', ['cni']],
  ];
  return (
    '<div class="cparts" role="group" aria-label="Cluster parts">' +
    g
      .map(
        ([n, ids]) =>
          '<h3>' +
          n +
          '</h3><div class="partrow">' +
          ids
            .map(
              id =>
                '<button class="cn partbtn" data-c="' +
                id +
                '" aria-pressed="false" onclick="pickConcept(\'' +
                id +
                '\')">' +
                esc(concepts[id].name) +
                '</button>',
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '</div>'
  );
}
function conceptsPage() {
  const all = conceptParts.concat(conceptObjects);
  return (
    '<p class="sub lead">Each part of Kubernetes in a few sentences, compared with everyday life and with familiar IT tools (cloud services from AWS, Azure and Google Cloud, CI runners, Docker). Select a part of the cluster to read about it, or open <b>Follow a flow</b> to watch the parts work together.</p>' +
    '<div class="cgrid"><section class="panel"><h2>The cluster</h2><div class="cscroll">' +
    conceptDiagram() +
    '</div>' +
    partsList() +
    '<div class="legend"><span><i class="lg proc"></i>Process or service</span><span><i class="lg podl"></i>Pod</span><span><i class="lg arr"></i>Talks to the API server (dashed: kube-proxy)</span></div>' +
    '<p class="keyidea"><b>Key idea:</b> every arrow ends at the API server. The other components do not call each other: each one watches the API server for the objects it cares about and writes back what it did. (The API server does call the kubelet for <code>kubectl logs</code> and <code>exec</code>.)</p></section>' +
    '<section class="panel cdetail" id="cside" aria-live="polite">' +
    sidePanel() +
    '</section></div>' +
    '<section class="panel"><h2>Objects you create</h2><p class="sub">The things you write in YAML. Select one for the full card.</p><div class="ogrid">' +
    conceptObjects
      .map(
        id =>
          '<button class="ocard" onclick="openConcept(\'' +
          id +
          '\')"><small>' +
          esc(concepts[id].kind) +
          '</small><strong>' +
          esc(concepts[id].name) +
          '</strong><span>' +
          cText(cList(concepts[id].life)[0]) +
          '</span></button>',
      )
      .join('') +
    '</div></section>' +
    '<details class="panel fold"><summary><h2>All analogies</h2></summary><p class="sub">Every part on one page, for quick review. This table also describes everything shown in the diagram.</p><div class="tablewrap"><table class="atable"><thead><tr><th scope="col">Kubernetes</th><th scope="col">Everyday life</th><th scope="col">In IT terms</th><th scope="col">Where it breaks</th></tr></thead><tbody>' +
    all
      .map(
        id =>
          '<tr><th scope="row"><button class="linkish" onclick="openConcept(\'' +
          id +
          '\')">' +
          esc(concepts[id].name) +
          '</button></th><td>' +
          cLines(concepts[id].life) +
          '</td><td>' +
          cLines(concepts[id].it) +
          '</td><td>' +
          cLines(concepts[id].breaks) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div></details>'
  );
}
