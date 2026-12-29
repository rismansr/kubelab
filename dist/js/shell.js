// The frame around the pages: menu, routing, dialogs, theme, sidebar, contents lists, and the clock that ticks on every page.

// ---- Menu
const NAV = [
  ['', [P.overview]],
  ['Learn', [P.concepts, P.lessons]],
  ['Reference', [P.commands, P.yaml, P.lookup]],
  ['Practise', [P.practice, P.mocks, P.quiz]],
];
const TABS = [P.overview, P.lessons, P.quiz, P.mocks];

function buildNav() {
  const item = n =>
    `<button data-n="${n}" data-tip="${pages[n]}" onclick="go(${n})">${ic(PAGES[n].icon)}<span class="lbl">${pages[n]}</span></button>`;
  $('#nav').innerHTML = NAV.map(([group, list]) => (group ? `<span class="nlabel">${group}</span>` : '') + list.map(item).join('')).join('');
  $('#tabbar').innerHTML =
    TABS.map(n => `<button data-n="${n}" onclick="go(${n})">${ic(PAGES[n].icon)}<span>${pages[n]}</span></button>`).join('') +
    `<button onclick="moreMenu()" aria-haspopup="dialog">${ic('layers')}<span>More</span></button>`;
}
function navUi() {
  document.querySelectorAll('#nav button,#tabbar button[data-n]').forEach(b => {
    const n = +b.dataset.n,
      on = n === page || (n === P.mocks && page === P.fullMock);
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}
function moreMenu() {
  const row = n =>
    rowButton(pages[n], `dlg.close();go(${n})`, {
      icon: PAGES[n].icon,
      cls: n === page ? 'on' : '',
      attrs: n === page ? 'aria-current="page"' : '',
    });
  modal('<h2>All sections</h2>' + NAV.flatMap(([, list]) => list).map(row).join(''));
}

// ---- Routing: #<slug>, and #lesson/<id> for a lesson, so both can be bookmarked and Back works
const VIEWS = {
  [P.overview]: () => overviewPage(),
  [P.lessons]: () => lessonsPage(),
  [P.commands]: () => commandsPage(),
  [P.yaml]: () => yamlPage(),
  [P.practice]: () => practicePage(),
  [P.mocks]: () => mocksPage(),
  [P.fullMock]: () => fullMockPage(),
  [P.concepts]: () => conceptsPage(),
  [P.quiz]: () => quizPage(),
  [P.lookup]: () => lookupPage(),
};
function route() {
  let h = location.hash.slice(1);
  try {
    h = decodeURIComponent(h);
  } catch (e) {}
  const m = h.match(/^lesson\/(.+)$/);
  if (m && topicById.has(m[1])) return [P.lessons, m[1]];
  if (h === 'simulasi-penuh') return [P.fullMock, null]; // the address of the first, Indonesian version
  return [Math.max(0, slugs.indexOf(h)), null];
}
function show(n, id) {
  if (n === P.practice && page !== P.practice) practiceTab = 'setup';
  if (id) openDomain(topicById.get(id).g);
  page = n;
  lesson = id;
  render();
  scrollTo(0, 0);
  focusTitle();
}
function go(n) {
  if (location.hash !== '#' + slugs[n]) history.pushState(null, '', '#' + slugs[n]);
  show(n, null);
}
function topic(id) {
  if (!topicById.has(id)) return;
  if (dlg.open) dlg.close();
  if (location.hash !== '#lesson/' + id) history.pushState(null, '', '#lesson/' + id);
  show(P.lessons, id);
}
window.addEventListener('hashchange', () => {
  const [n, id] = route();
  if (n !== page || id !== lesson) show(n, id);
});

function render() {
  navUi();
  const t = lesson && topicById.get(lesson);
  if (t) {
    uiSet('kube.ui.lastLesson', t.id);
    uiSet('kube.ui.lastStudy', String(Date.now()));
  }
  $('#crumb').textContent = t ? 'Lesson ' + (topics.indexOf(t) + 1) + ' of ' + topics.length : pages[page];
  document.title = t ? data(t)[0] + ' · KubeLab' : page ? pages[page] + ' · KubeLab' : baseTitle;
  app.dataset.page = t ? 'lesson' : slugs[page];
  app.innerHTML = t ? lessonPage(t) : (page === P.overview ? '' : '<h1>' + pages[page] + '</h1>') + VIEWS[page]();
  if (!t && [P.commands, P.yaml, P.practice].includes(page)) {
    tocLayout();
    if (page !== P.commands) buildToc();
  }
  if (!t && page === P.commands) commands('');
  if (!t && page === P.concepts) paintConcepts();
  app.querySelectorAll('h1').forEach(h => (h.tabIndex = -1));
  addCopy(app);
  tick();
  railUi();
  themeUi();
}
function focusTitle() {
  const h = $('#app h1');
  if (h) h.focus({ preventScroll: true });
}
function focusMain() {
  const h = $('#app h1') || app;
  h.tabIndex = -1;
  h.focus();
}

// ---- Dialogs
function modal(html) {
  inside.innerHTML = html;
  addCopy(inside);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function notice(title, message) {
  modal(`<h2>${esc(title)}</h2><p>${esc(message)}</p><button class="primary" onclick="dlg.close()">OK</button>`);
}
dlg.addEventListener('close', () => dlg.classList.remove('search'));
dlg.addEventListener('click', e => {
  if (e.target !== dlg) return;
  const r = dlg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
});

// ---- Theme and collapsed sidebar: preferences of this browser, kept apart from the progress
const THEME_COLOR = { light: '#ffffff', dark: '#101214' };
function themeUi() {
  const light = document.documentElement.classList.contains('light'),
    b = $('#themebtn');
  b.innerHTML = `<b aria-hidden="true">${light ? '☾' : '☀'}</b><span class="lbl">${light ? 'Dark' : 'Light'}</span>`;
  b.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  $('meta[name=theme-color]').content = light ? THEME_COLOR.light : THEME_COLOR.dark;
}
function toggleTheme() {
  uiSet('kube.ui.theme', document.documentElement.classList.toggle('light') ? 'light' : 'dark');
  themeUi();
}
function railUi() {
  const rail = document.body.classList.contains('rail'),
    b = $('#railbtn'),
    label = (rail ? 'Expand' : 'Collapse') + ' sidebar';
  b.innerHTML = `<b aria-hidden="true">${rail ? '»' : '«'}</b><span class="lbl">Collapse sidebar</span>`;
  b.setAttribute('aria-label', label);
  b.title = label + ' ( [ )';
}
function toggleRail() {
  uiSet('kube.ui.rail', document.body.classList.toggle('rail') ? '1' : '0');
  railUi();
}

const typing = () => {
  const e = document.activeElement;
  return dlg.open || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName) || e.isContentEditable;
};
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
  if (e.key === '/') {
    e.preventDefault();
    searchPage();
  } else if (e.key === '[' && matchMedia('(min-width:751px)').matches) {
    e.preventDefault();
    toggleRail();
  }
});

// ---- "On this page": contents of the long pages, built from headings marked data-toc after render.
// Sticky column from 1280px, one collapsed row below that; the current section is highlighted.
let tocEls = [],
  tocOn = -1,
  tocRaf = 0;
function tocLayout() {
  const h1 = app.querySelector('h1'),
    wrap = document.createElement('div'),
    main = document.createElement('div');
  wrap.className = 'tocwrap';
  main.className = 'tocmain';
  while (h1.nextSibling) main.appendChild(h1.nextSibling);
  if (page !== P.commands) main.querySelectorAll('h2:not([data-toc])').forEach(h => (h.dataset.toc = '1'));
  main.insertAdjacentHTML(
    'afterbegin',
    '<details class="toc-sm"><summary>On this page <small></small></summary><div class="toc tocbody" role="navigation" aria-label="On this page"></div></details>',
  );
  wrap.appendChild(main);
  wrap.insertAdjacentHTML('beforeend', '<div class="toc toc-lg" role="navigation" aria-label="On this page"></div>');
  app.appendChild(wrap);
}
function buildToc() {
  const main = $('#app .tocmain');
  if (!main) return;
  tocEls = [...main.querySelectorAll('[data-toc]')].filter(e => !e.closest('[hidden]'));
  tocOn = -1;
  tocEls.forEach(e => (e.tabIndex = -1));
  const n = tocEls.filter(e => e.dataset.toc === '1').length,
    note = n + (n === 1 ? ' section' : ' sections'),
    item = (e, i) =>
      `<li class="l${e.dataset.toc}" data-i="${i}"><button onclick="tocGo(${i})">${esc(e.textContent)}${e.dataset.note ? `<small>${esc(e.dataset.note)}</small>` : ''}</button></li>`,
    list = '<ol>' + tocEls.map(item).join('') + '</ol>';
  $('#app .toc-lg').innerHTML =
    `<div class="ohead"><strong>On this page</strong><span>${note}</span></div>` + (n ? list : '<p class="sub">Nothing matches.</p>');
  $('#app .toc-sm .tocbody').innerHTML = list;
  $('#app .toc-sm summary small').textContent = note;
  tocSpy();
}
function tocGo(i) {
  const e = tocEls[i];
  if (!e) return;
  const small = $('#app .toc-sm');
  if (small) small.open = false;
  e.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  e.focus({ preventScroll: true });
}
function tocSpy() {
  if (!tocEls.length || !$('#app .tocmain')) return;
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  let current = 0;
  const line = parseFloat(getComputedStyle(tocEls[0]).scrollMarginTop) + 48; // a little below where a chosen heading lands
  tocEls.forEach((e, i) => {
    const top = e.getBoundingClientRect().top;
    if (top < line || (atEnd && top < innerHeight - 40)) current = i;
  });
  if (current === tocOn) return;
  tocOn = current;
  const parentOf = i => {
      while (i > 0 && tocEls[i].dataset.toc !== '1') i--;
      return i;
    },
    parent = parentOf(current);
  document.querySelectorAll('#app .toc li').forEach(li => {
    const i = +li.dataset.i,
      b = li.firstChild;
    li.classList.toggle('on', i === current);
    li.classList.toggle('open', parentOf(i) === parent);
    if (i === current) b.setAttribute('aria-current', 'location');
    else b.removeAttribute('aria-current');
  });
  const box = $('#app .toc-lg'),
    on = box && box.querySelector('li.on');
  if (on && box.scrollHeight > box.clientHeight) {
    const r = on.getBoundingClientRect(),
      b = box.getBoundingClientRect();
    if (r.top < b.top + 60 || r.bottom > b.bottom - 20) box.scrollTop += r.top - b.top - box.clientHeight / 3;
  }
}
addEventListener(
  'scroll',
  () => {
    if (!tocRaf)
      tocRaf = requestAnimationFrame(() => {
        tocRaf = 0;
        tocSpy();
      });
  },
  { passive: true },
);

// ---- Clock: drives the drill timer, the quick mock, the full mock and the chips in the header
const secondsLeft = end => Math.max(0, Math.ceil((end - Date.now()) / 1000));
let simAnnounced = false;
function tick() {
  examTick();
  drillTick();
  if (state.sim) {
    const left = secondsLeft(state.sim.end);
    if ($('#simclock')) $('#simclock').textContent = left ? fmt(left) : 'Time is up';
    if (!left && !simAnnounced) {
      simAnnounced = true;
      if (Date.now() - state.sim.end < 10000) {
        timeUp('Quick mock time is up');
        if (page === P.mocks && !dlg.open) render();
      }
    }
    if (left) simAnnounced = false;
  }
  chips();
}
