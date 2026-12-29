// Headless smoke test of the exam flow. Usage: BASE=http://localhost:8099 node ui-smoke.js  (serve dist/ first)
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) process.exitCode = 1; };
  await p.goto(BASE + '/#overview'); await p.waitForSelector('h1');
  ok((await p.textContent('#app .ver')).includes('Kubernetes v1.37.4'), 'overview shows validated version');
  // overview adapts to progress: first visit, mid-study, exam week (weakest domain's lesson in view on a phone)
  ok(/Start with/.test(await p.textContent('.nb h1')) && await p.locator('#nextbtn').count() === 1, 'overview first visit names where to start');
  await p.evaluate(() => { state.levels = { '0-0': 1 }; render(); }); ok(/Continue:/.test(await p.textContent('#nextbtn')), 'overview mid-study offers the in-progress lesson');
  await p.setViewportSize({ width: 375, height: 812 });
  await p.evaluate(() => { const pts = [25, 15, 20, 10, 30], tot = [5, 3, 4, 2, 6], pass = [4, 2, 3, 2, 2]; state.history = [{ date: '2026-12-08T10:00:00Z', duration: 120, count: 11, total: 20, score: 58, breakdown: pts.map((m, i) => ({ passed: pass[i], total: tot[i], points: m * pass[i] / tot[i] })) }]; render(); });
  ok(/Troubleshooting/.test(await p.textContent('.nb p')) && await p.evaluate(() => { const r = $('#nextbtn').getBoundingClientRect(); return r.bottom <= innerHeight && topics.find(t => t.id === $('#nextbtn').getAttribute('onclick').match(/'(.+)'/)[1]).g === 4; }), 'overview exam week: weakest domain lesson button visible without scrolling at 375px');
  // overview edge cases from review: older history without points, practice newer than a mock, cleared target, all mastered, backup panel, row labels
  const W = [25, 15, 20, 10, 30], mk = (pass, tot, pts = true) => W.map((m, i) => ({ passed: pass[i], total: tot[i], ...(pts ? { points: tot[i] ? m * pass[i] / tot[i] : null } : {}) })), T = [5, 3, 4, 2, 6];
  const hist = h => p.evaluate(h => { state.history = h; render(); }, h), nbText = sel => p.textContent('.nb ' + sel);
  await hist([{ date: '2026-12-08T10:00:00Z', score: 70, count: 13, total: 20, breakdown: mk([5, 3, 1, 2, 6], T, false) }]);
  ok(/Services/.test(await nbText('p')) && /15 of 20/.test(await nbText('p')) && !/Troubleshooting/.test(await nbText('p')), 'overview: history without points still finds the real biggest gap');
  await hist([{ date: '2026-12-09T10:00:00Z', score: 40, count: 2, total: 3, breakdown: mk([1, 1, 0, 0, 1], [2, 1, 0, 0, 1]) }, { date: '2026-12-08T10:00:00Z', score: 58, count: 11, total: 20, results: [], breakdown: mk([4, 2, 3, 2, 2], T) }]);
  ok(/58\/100/.test(await nbText('h1')) && /Last mock/.test(await nbText('.ey')) && !/0\/0/.test(await p.textContent('.nb')), 'overview: a newer short practice attempt does not replace the last mock, and untested domains are never the gap');
  await hist([{ date: '2026-12-08T10:00:00Z', score: 96, count: 19, total: 20, results: [], breakdown: mk([5, 3, 4, 2, 6], T) }]);
  ok(/target reached/.test(await nbText('h1')) && !/Biggest gap/.test(await nbText('p')) && await p.locator('#nextbtn').count() === 0, 'overview: a cleared target shows no gap and no study button');
  await p.evaluate(() => { state.history = []; state.levels = Object.fromEntries(topics.map(t => [t.id, 2])); render(); });
  ok(/mastered/.test(await nbText('h1')) && /mock exam/i.test(await p.textContent('#nextbtn')), 'overview: all lessons mastered points to a mock exam, not a mastered lesson');
  ok(await p.evaluate(() => document.querySelectorAll('.ready .r .sr').length >= 10), 'overview: domain rows carry screen-reader labels');
  await p.evaluate(() => { state.levels = {}; render(); }); await p.click('.backup summary'); await p.click('.presets button >> nth=2');
  ok(await p.evaluate(() => document.querySelector('.backup').open), 'overview: backup panel stays open after a re-render');
  await p.evaluate(() => { state.levels = {}; state.history = []; save(); render(); }); await p.setViewportSize({ width: 1280, height: 720 });
  ok(await p.evaluate(() => topics.length) === 53, 'topic count 53 (got ' + await p.evaluate(() => topics.length) + ')');
  // legacy progress survives: ids are unchanged for the first lessons
  ok(await p.evaluate(() => topics[0].v[0] === 'RBAC' && topics[9].v[0] === 'ClusterRoles & cluster-wide RBAC'), 'old ids stable, new topics appended');
  // progress saved by the version before the 2027 content review opens unchanged: levels, a lesson edit, a YAML edit, mock history, quiz cards
  await p.evaluate(() => {
    const edit = [...topics[0].v]; edit[2] = 'my own mnemonic';
    localStorage['kube.study.v1'] = JSON.stringify({ levels: { '0-0': 2, '4-9': 1 }, edits: { '0-0': edit }, yaml: { 10: 'kind: Mine' }, contentLanguage: 'en', timer: { left: 1500, min: 25, end: 0 },
      history: [{ date: '2026-12-20T10:00:00Z', duration: 120, count: 1, total: 20, score: 5, breakdown: [25, 15, 20, 10, 30].map(m => ({ passed: 1, total: 5, points: m / 5 })), results: [{ id: 55, points: 5, max: 5 }] }] });
    localStorage['kube.quiz.v1'] = JSON.stringify({ cards: { q098: { box: 2, due: 1 } }, days: ['2026-12-20'] }); location.hash = 'lesson/0-0';
  });
  await p.reload(); await p.waitForSelector('.lesson h1');
  ok(await p.evaluate(() => /my own mnemonic/.test($('.lesson').textContent) && lvl(topics[0]) === 2 && state.levels['4-9'] === 1 && state.yaml[10] === 'kind: Mine' && yamlNames[10] === 'Static PV & PVC' && examCases[state.history[0].results[0].id][1] === 'Container runtime package and kernel settings' && loadQuiz().cards.q098.box === 2), 'saved progress: levels, lesson and YAML edits, mock history and quiz cards of the previous version are kept');
  await p.evaluate(() => { localStorage.clear(); state.levels = {}; state.edits = {}; state.yaml = {}; state.history = []; save(); location.hash = 'overview'; }); await p.reload(); await p.waitForSelector('.nb');
  // --- Cluster concepts page (hash kept as #how-it-works)
  await p.goto(BASE + '/#how-it-works'); await p.waitForSelector('.cdiagram');
  ok((await p.textContent('#crumb')) === 'Cluster concepts', 'concepts page opens from its hash');
  const parts = await p.evaluate(() => conceptParts.every(id => document.querySelector('.cdiagram .cn[data-c="' + id + '"]')));
  ok(parts, 'every diagram part is drawn and clickable');
  await p.click('.cdiagram .cn[data-c="scheduler"]'); ok((await p.textContent('#cdetail h2')) === 'kube-scheduler', 'clicking a part shows its card');
  await p.focus('.cdiagram .cn[data-c="etcd"]'); await p.keyboard.press('Enter'); ok((await p.textContent('#cdetail h2')) === 'etcd', 'parts work from the keyboard');
  await p.click('#ctab-flow'); await p.click('#cflow button.primary'); ok(await p.evaluate(() => [...document.querySelectorAll('.cdiagram .hl')].map(g => g.dataset.c).sort().join()) === 'apiserver,kubectl', 'flow step 1 lights kubectl and the API server');
  await p.focus('#cflow .stepctl button.primary'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  ok(await p.evaluate(() => document.activeElement.dataset.f === 'next' && cStep === 2), 'keyboard focus stays on Next step after the panel re-renders');
  ok((await p.textContent('#cflow li.on .lit')).includes('kube-controller-manager'), 'active step names the parts it lights up');
  // every flow can be stepped to its end, and each step lights exactly its parts
  const flowsOk = await p.evaluate(() => conceptFlows.every((f, i) => { setFlow(i); return f.steps.every((st, j) => { setStep(j); return $('#cflow li.on .stuck') && [...new Set([...document.querySelectorAll('.cdiagram .hl')].map(g => g.dataset.c))].sort().join() === [...st[0]].sort().join(); }); }));
  ok(flowsOk && await p.evaluate(() => conceptFlows.length === 6 && document.querySelectorAll('#cflow .flowtabs button').length === 6), 'all six flows step through and light their parts');
  await p.evaluate(() => { setFlow(0); setStep(2); });
  await p.click('.cdiagram .cn[data-c="etcd"]'); ok(await p.evaluate(() => !document.querySelector('.cdiagram .hl') && !$('#cdetail').hidden), 'picking a part clears the flow highlight'); await p.click('#cdetail .lessonlinks button >> nth=0'); await p.waitForSelector('.lesson h1'); ok(await p.evaluate(() => /^#lesson\/\d+-\d+$/.test(location.hash) && !dlg.open && $('#app h1').textContent.length > 0), 'lesson link opens the lesson page'); await p.goBack(); await p.waitForSelector('.cdiagram'); ok((await p.textContent('#crumb')) === 'Cluster concepts', 'Back returns from a lesson to the concepts page');
  ok(await p.evaluate(() => document.querySelectorAll('.atable tbody tr').length === conceptParts.length + conceptObjects.length), 'analogy table lists every part and object');
  // sidebar rail: collapses, widens the diagram, keeps the logo inside, survives a reload, toggles with [
  const w0 = await p.evaluate(() => $('.cdiagram').getBoundingClientRect().width);
  await p.click('#railbtn');
  ok(await p.evaluate(() => $('aside').getBoundingClientRect().width === 64 && localStorage.getItem('kube.ui.rail') === '1' && $('#railbtn').getAttribute('aria-label') === 'Expand sidebar'), 'sidebar collapses to a 64px rail and remembers it');
  ok(await p.evaluate(w0 => $('.cdiagram').getBoundingClientRect().width > w0 + 50, w0), 'collapsing the sidebar widens the diagram');
  ok(await p.evaluate(() => { const b = $('.brand'), a = $('aside').getBoundingClientRect(), l = $('.logo').getBoundingClientRect(); return b.scrollWidth <= b.clientWidth && l.left >= a.left && l.right <= a.right && $('#nav button').dataset.tip === 'Overview' && !$('#nav button').title; }), 'collapsed logo fits the rail and icons have titles');
  await p.reload(); await p.waitForSelector('h1'); ok(await p.evaluate(() => document.body.classList.contains('rail')), 'rail state survives a reload');
  await p.keyboard.press('['); ok(await p.evaluate(() => !document.body.classList.contains('rail') && localStorage.getItem('kube.ui.rail') === '0' && !$('#nav button').title), '[ expands the sidebar again');
  // --- exam without node access
  await p.goto(BASE + '/#full-exam'); await p.waitForSelector('#hasnodes');
  await p.click('text=Prepare exam package'); await p.waitForSelector('text=Prepare your exam');
  const noNodes = await p.evaluate(() => state.exam.order.filter(id => examNeedsNode(examCases[id][1])));
  ok(await p.evaluate(() => state.exam.order.length) === 20 && noNodes.length === 0, '20 tasks, none need node access when box unticked');
  ok(await p.evaluate(() => allocation.every((c, g) => state.exam.order.filter(id => examCases[id][0] === g).length === c)), 'draw keeps 5/3/4/2/6 per domain');
  const setup = await p.evaluate(() => fixtureScript(state.exam)); ok(!/ssh CONTROL/.test(await p.content()), 'no ssh args shown without nodes');
  await p.click('text=Discard exam'); await p.click('text=Discard exam >> nth=1').catch(() => {}); await p.evaluate(() => { delete state.exam; save(); render(); });
  // --- exam with node access
  await p.goto(BASE + '/#full-exam'); await p.reload(); await p.waitForSelector('#hasnodes'); await p.check('#hasnodes');
  await p.click('text=Prepare exam package'); await p.waitForSelector('text=Prepare your exam');
  ok((await p.textContent('#app')).includes("'ssh CONTROL_PLANE' 'ssh WORKER'"), 'prep screen shows ssh arguments when node access ticked');
  await p.click('text=Start exam'); await p.waitForSelector('#examclock');
  const taskHead = await p.textContent('.ey'); ok(/Task 1 of 20 · [\d.]+ points/.test(taskHead.replace(/\s+/g,' ')), 'task header shows weighted points: ' + taskHead.replace(/\s+/g,' '));
  const total = await p.evaluate(() => examPoints(state.exam).reduce((a, b) => a + b, 0)); ok(Math.abs(total - 100) < 1e-6, 'weighted points total ' + total);
  await p.click('text=Submit exam'); await p.click('button.primary:has-text("Submit exam")'); await p.waitForSelector('text=Machine grading');
  // check script download + content
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Download check script')]);
  const path = await dl.path(); const txt = require('fs').readFileSync(path, 'utf8');
  ok(/RESULT_JSON/.test(txt) && txt.includes('c_19_1()'), 'check script downloaded with 20 tasks: ' + dl.suggestedFilename());
  // apply grades: all tasks pass outcome 0, even tasks pass outcome 1
  const json = await p.evaluate(() => JSON.stringify(Object.fromEntries(state.exam.order.flatMap((_, i) => [[i + '-0', true], [i + '-1', i % 2 === 0]]))));
  await p.fill('#grades', 'noise\nRESULT_JSON=' + json + '\n'); await p.click('text=Apply results'); await p.waitForSelector('text=Results applied'); await p.click('dialog button:has-text("OK")');
  ok(await p.evaluate(() => Object.keys(state.exam.grades).length) === 40, 'import filled 40 outcomes');
  await p.click('text=Save self-assessment score'); await p.waitForSelector('text=Exam history');
  const h = await p.evaluate(() => state.history[0]);
  ok(h.results.length === 20 && h.results.every(r => typeof r.max === 'number'), 'history stores per-task max');
  ok(await p.evaluate(() => state.history[0].breakdown.every((g, i) => g.max === domains[i][1])), 'breakdown max equals official domain weights');
  const expected = await p.evaluate(() => Math.round(state.history[0].results.reduce((s, r) => s + r.points, 0)));
  ok(h.score === expected && h.score > 0 && h.score <= 100, 'score ' + h.score + ' = sum of task points');
  // old-format history renders and imports
  await p.evaluate(() => { state.history.push({ date: '2026-01-01T00:00:00Z', score: 70, count: 14, total: 20, duration: 120, breakdown: domains.map(d => ({ passed: 1, total: 2, points: 3 })), results: [{ id: 0, points: 5 }, { id: 1, points: 2 }] }); save(); render(); });
  ok((await p.textContent('#app')).includes('Observability team access · 5/5'), 'old history entry (no max) renders as n/5');
  // --- phone layout and accessibility
  await p.setViewportSize({ width: 390, height: 800 });
  for (const h of ['overview', 'topics', 'commands', 'yaml', 'practice', 'exams', 'full-exam', 'how-it-works', 'lesson/0-0', 'quiz', 'lookup']) {
    await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'phone: #' + h + ' has no sideways page scroll');
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.evaluate(() => { openDom.clear(); saveOpen(); location.hash = 'topics'; }); await p.waitForSelector('.domain > button');
  ok(await p.evaluate(() => [...document.querySelectorAll('.domain > button')].every(b => b.getAttribute('aria-expanded') === 'false')), 'topic map: domain rows start collapsed with aria-expanded=false');
  await p.click('.domain > button >> nth=0'); ok(await p.evaluate(() => document.querySelector('.domain > button').getAttribute('aria-expanded') === 'true'), 'topic map: expanding sets aria-expanded=true');
  ok(await p.evaluate(() => !!document.querySelector('#live[aria-live=polite]')), 'a polite live region exists for timer announcements');
  await p.evaluate(() => { location.hash = 'overview'; }); await p.waitForSelector('#clock[role=timer]');
  await p.click('#play'); await p.waitForTimeout(150); ok((await p.textContent('#live')) === 'Timer started', 'starting the practice timer is announced');
  await p.click('#play');
  await p.evaluate(() => { localStorage['kube.ui.theme'] = 'dark'; document.documentElement.classList.remove('light'); themeUi(); });
  await p.click('#themebtn'); ok(await p.evaluate(() => document.documentElement.classList.contains('light') && localStorage['kube.ui.theme'] === 'light'), 'theme toggle switches to light and remembers it');
  await p.click('#themebtn'); ok(await p.evaluate(() => !document.documentElement.classList.contains('light')), 'theme toggle returns to dark');
  // --- "On this page" contents on the long pages: column on wide screens, collapsed row below, current section highlighted
  await p.setViewportSize({ width: 1440, height: 900 });
  for (const [h, n] of [['commands', 5], ['yaml', 23], ['practice', 3]]) {
    await p.evaluate(h => { location.hash = h; }, h); await p.waitForSelector('.toc-lg li');
    ok(await p.evaluate(n => getComputedStyle($('.toc-lg')).display === 'block' && getComputedStyle($('.toc-sm')).display === 'none' && document.querySelectorAll('.toc-lg li.l1').length === n && getComputedStyle($('.toc-lg')).position === 'sticky', n), '#' + h + ': contents column lists ' + n + ' sections');
    await p.click('.toc-lg li.l1 >> nth=' + (n - 1));
    ok(await p.waitForFunction(() => { const last = [...document.querySelectorAll('.toc-lg li.l1')].pop(); return last.classList.contains('on') || last.classList.contains('open'); }, null, { timeout: 4000 }).then(() => true, () => false), '#' + h + ': clicking a section scrolls to it and highlights it');
  }
  await p.evaluate(() => { location.hash = 'commands'; }); await p.waitForSelector('.toc-lg li'); await p.evaluate(() => scrollTo(0, 0));
  await p.fill('#cq', 'etcdctl'); ok(await p.evaluate(() => document.querySelectorAll('.toc-lg li.l1').length >= 1 && document.querySelectorAll('.toc-lg li.l1').length < 5 && document.querySelectorAll('#cmds h3').length === document.querySelectorAll('.toc-lg li.l2').length), 'command search narrows the contents to matching domains and lessons');
  await p.fill('#cq', ''); await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.documentElement.scrollHeight > innerHeight + 3000 && Math.abs($('#cq').getBoundingClientRect().top - 64) < 2), 'command search box stays in view while scrolling the full list');
  await p.click('.toc-lg li.l1 >> nth=1'); ok(await p.waitForFunction(() => { const h = tocEls.filter(e => e.dataset.toc === '1')[1].getBoundingClientRect(), box = $('#cq').getBoundingClientRect(); return h.top >= box.bottom && h.top < box.bottom + 40; }, null, { timeout: 4000 }).then(() => true, () => false), 'commands: a chosen section lands below the sticky search box');
  await p.evaluate(() => scrollTo(0, 0));
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { location.hash = 'yaml'; }); await p.waitForSelector('.toc-sm');
  ok(await p.evaluate(() => getComputedStyle($('.toc-lg')).display === 'none' && !$('.toc-sm').open && document.documentElement.scrollWidth <= innerWidth + 1), 'phone: contents collapse to one row with no sideways scroll');
  await p.click('.toc-sm summary'); await p.click('.toc-sm li >> nth=5'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => !$('.toc-sm').open && Math.abs(document.querySelectorAll('.tocmain [data-toc]')[5].getBoundingClientRect().top - 78) < 40), 'phone: picking a section closes the row and scrolls to it');
  await p.setViewportSize({ width: 1280, height: 720 });
  // --- first-visit UX review fixes (F1 to F7)
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.evaluate(() => { localStorage.clear(); state.levels = {}; state.history = []; state.sim = null; labAsk = false; location.hash = 'overview'; render(); });
  ok(/free CKA study workspace/.test(await p.textContent('.nb .what')) && /own practice cluster/.test(await p.textContent('.nb .what')), 'first visit says what KubeLab is and that practice runs on your own cluster');
  ok(await p.locator('.nb button', { hasText: 'Jump to Troubleshooting' }).count() === 1, 'first visit offers a jump to the highest-weight domain');
  await p.evaluate(() => { location.hash = 'exams'; }); await p.waitForSelector('.callout');
  ok(/not in the browser/.test(await p.textContent('.callout')) && await p.locator('.callout a[href="#practice"]').count() === 1, 'mock exam page states the own-cluster requirement and links to the lab guide');
  await p.click('button:has-text("Start quick mock")'); await p.waitForSelector('.labask');
  ok(await p.evaluate(() => !state.sim && !state.timer.end), 'Quick practice asks about a lab cluster before it starts the timer');
  await p.click('.labask >> text=Yes, start the timer'); await p.waitForSelector('#simclock');
  ok(await p.evaluate(() => !!state.sim && localStorage['kube.ui.labReady'] === '1' && !('labReady' in JSON.parse(localStorage['kube.study.v1'] || '{}'))), 'confirming starts the quick practice and remembers it outside kube.study.v1');
  await p.evaluate(() => { state.sim = null; save(); render(); });
  // lessons are pages at #lesson/<id>: position, next/previous, Back, deep link, mastery
  await p.evaluate(() => { openDom.clear(); go(1); }); await p.click('.domain > button >> nth=0'); await p.click('.domain .item >> nth=0'); await p.waitForSelector('.lesson h1');
  ok(/Lesson 1 of \d+/.test(await p.textContent('#crumb')) && /1 of \d+/.test(await p.textContent('.lesson .ey')) && await p.evaluate(() => location.hash === '#lesson/0-0' && !dlg.open && document.activeElement === $('#app h1')), 'a Topic map row opens the lesson as a page with its position and focus on the title');
  ok(await p.evaluate(() => $('#nav button.on').textContent === 'Lessons' && /^Lesson 1 of/.test($('#crumb').textContent) && document.title.startsWith('RBAC')), 'lesson page keeps Lessons selected and names the lesson in the crumb and tab title');
  await p.click('.pager a.next'); ok(await p.waitForFunction(() => location.hash === '#lesson/0-1' && lesson === '0-1' && /Lesson 2 of/.test($('#crumb').textContent)).then(() => true, () => false), 'Next opens the following lesson');
  await p.click('.pager a.prev'); ok(await p.waitForFunction(() => location.hash === '#lesson/0-0' && lesson === '0-0' && /Lesson 1 of/.test($('#crumb').textContent)).then(() => true, () => false), 'Previous goes back one lesson');
  await p.goBack(); await p.waitForFunction(() => lesson === '0-1'); await p.goBack(); await p.waitForFunction(() => lesson === '0-0'); await p.goBack(); await p.waitForFunction(() => location.hash === '#topics' && !lesson);
  ok(await p.evaluate(() => !lesson && document.querySelector('.domain > button').getAttribute('aria-expanded') === 'true'), 'browser Back returns to the Topic map with the lesson domain still open');
  await p.goto(BASE + '/#lesson/2-3'); await p.waitForSelector('.lesson h1');
  ok(await p.evaluate(() => $('#app h1').textContent === data(topics.find(t => t.id === '2-3'))[0]), 'a lesson URL opens that lesson directly (bookmark)');
  ok(await p.evaluate(() => { const o = $('.outline-lg'), cur = o.querySelector('a[aria-current=page]'); return getComputedStyle(o).display === 'block' && getComputedStyle($('.outline-sm')).display === 'none' && o.querySelectorAll('ol a').length === topics.filter(t => t.g === 2).length && cur && cur.getAttribute('href') === '#lesson/2-3'; }), 'wide screen: outline column lists the domain lessons and marks the current one');
  await p.click('#masterbtn'); ok(await p.evaluate(() => $('.outline-lg a[aria-current=page]').classList.contains('s2') && /1 mastered/.test($('.outline-lg .ohead').textContent) && $('.outline-lg .obar b').style.width === Math.round(100 / topics.filter(t => t.g === 2).length) + '%'), 'outline shows the lesson as mastered after marking it');
  await p.setViewportSize({ width: 1920, height: 1000 }); ok(await p.evaluate(() => { const w = $('.lessonwrap').getBoundingClientRect(), o = $('.outline-lg').getBoundingClientRect(), a = $('article').getBoundingClientRect(), pad = parseFloat(getComputedStyle($('article')).paddingRight); return Math.abs(o.right - w.right) < 2 && Math.abs(w.right - (a.right - pad)) < 2 && $('.lesson').getBoundingClientRect().width > 1000; }), 'wide screen: lesson fills the width and the outline sits at the right edge (no empty gutter)');
  ok(await p.evaluate(() => $('.outline-lg .ohead strong').scrollWidth <= $('.outline-lg .ohead strong').clientWidth), 'outline shows the full domain name'); await p.setViewportSize({ width: 1366, height: 768 });
  await p.selectOption('.outline-lg select', '4'); await p.waitForFunction(() => lesson && topics.find(t => t.id === lesson).g === 4); ok(true, 'the domain switcher opens a lesson in the chosen domain');
  await p.goBack(); await p.waitForFunction(() => lesson === '2-3');
  await p.setViewportSize({ width: 1024, height: 768 }); ok(await p.evaluate(() => getComputedStyle($('.outline-lg')).display === 'none' && !$('.outline-sm').open && $('.outline-sm').getBoundingClientRect().height < 80), 'narrower screen: outline collapses to one row above the title');
  await p.click('.outline-sm summary'); await p.click('.outline-sm ol a >> nth=0'); await p.waitForFunction(() => lesson === '2-0'); ok(true, 'collapsed outline links open a lesson'); await p.goBack(); await p.waitForFunction(() => lesson === '2-3'); await p.setViewportSize({ width: 1366, height: 768 });
  ok(await p.evaluate(() => JSON.parse(localStorage['kube.study.v1']).levels['2-3'] === 2 && $('#masterbtn').disabled), 'Mark as mastered saves to kube.study.v1 and stays on the lesson');
  await p.click('.lesson .tools button:has-text("Edit lesson")'); await p.waitForSelector('dialog[open] #edit'); await p.evaluate(() => { inside.querySelector('textarea').value = 'Edited title'; }); await p.click('#edit button.primary');
  ok(await p.evaluate(() => !dlg.open && $('#app h1').textContent === 'Edited title'), 'editing a lesson closes the dialog and shows the edit on the page');
  await p.evaluate(() => { delete state.edits['2-3']; delete state.levels['2-3']; save(); location.hash = 'lesson/nope'; }); await p.waitForFunction(() => !lesson && page === 0); ok(true, 'an unknown lesson id falls back to the overview');
  await p.evaluate(() => { document.documentElement.classList.add('light'); go(6); });
  ok(await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle(document.body).backgroundColor === 'rgb(255, 255, 255)'), 'light theme paints the whole canvas light (no black band below short pages)');
  await p.evaluate(() => { notice('Test', 'Dialog'); }); ok(await p.evaluate(() => getComputedStyle(dlg).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle(dlg).color === 'rgb(21, 24, 27)'), 'light theme colours dialogs with the light tokens');
  await p.evaluate(() => { dlg.close(); document.documentElement.classList.remove('light'); });
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => go(0));
  ok(await p.evaluate(() => getComputedStyle($('#tabbar')).display === 'flex' && getComputedStyle($('#nav')).display === 'none'), 'phone: bottom tab bar replaces the clipped horizontal nav');
  await p.click('#tabbar button:has-text("More")');
  ok(await p.evaluate(() => [...inside.querySelectorAll('button.quick')].length === 9 && document.documentElement.scrollWidth <= innerWidth), 'phone: the More sheet lists all 9 sections without horizontal scroll');
  await p.click('#inside button.quick:has-text("Mock exams")'); ok((await p.textContent('#crumb')) === 'Mock exams', 'phone: a section picked from More opens');
  // --- learner-journey audit fixes
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.evaluate(() => { localStorage.clear(); location.hash = 'overview'; }); await p.reload(); await p.waitForSelector('h1');
  await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.classList.contains('skip')), 'skip link is the first tab stop');
  await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement === $('#app h1') && location.hash === '#overview'), 'skip link moves focus to the page heading without changing the route');
  await p.click('#nav button[data-n="1"]'); ok(await p.evaluate(() => document.activeElement === $('#app h1') && $('#nav button.on').textContent === 'Lessons'), 'choosing a menu item moves focus to the new page heading');
  ok(await p.evaluate(() => [...document.querySelectorAll('#nav .nlabel')].map(e => e.textContent).join() === 'Learn,Reference,Practise' && document.querySelectorAll('#nav button').length === 9), 'menu groups: Overview, Learn, Reference, Practise (9 items, no separate Full exam)');
  await p.evaluate(() => { location.hash = 'full-exam'; }); await p.waitForSelector('#hasnodes');
  ok(await p.evaluate(() => $('#nav button.on').textContent === 'Mock exams' && $('.back') && $('#hasnodes').getBoundingClientRect().width >= 24), 'Full exam is part of Mock exams: menu item stays selected, back link, large node-access control');
  // global search: finds by synonym, by command, by YAML; keyboard operable
  await p.keyboard.press('Escape'); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('/'); await p.waitForSelector('#gq');
  await p.fill('#gq', 'etcd backup'); ok(await p.evaluate(() => /etcd snapshots/i.test($('#gres [role=option]').textContent) && $('#gq').getAttribute('role') === 'combobox'), 'search: "etcd backup" finds the etcd snapshots lesson (synonym), combobox semantics');
  await p.keyboard.press('ArrowDown'); ok(await p.evaluate(() => $('#gq').getAttribute('aria-activedescendant') === 'so0' && $('#so0').getAttribute('aria-selected') === 'true'), 'search: arrow keys move the active result');
  await p.keyboard.press('Enter'); await p.waitForFunction(() => lesson && /snapshot/i.test(data(topics.find(t => t.id === lesson))[0])); ok(!(await p.evaluate(() => dlg.open)), 'search: Enter opens the lesson and closes the dialog');
  await p.keyboard.press('/'); await p.fill('#gq', 'pvc'); ok(await p.evaluate(() => [...document.querySelectorAll('#gres [role=group]')].some(g => g.getAttribute('aria-label') === 'YAML examples')), 'search: results are grouped (pvc reaches the YAML example)');
  await p.fill('#gq', 'zzzzqqq'); ok(await p.evaluate(() => /No results/.test($('#gres').textContent)), 'search: empty state says so'); await p.keyboard.press('Escape');
  // lessons list: progress, multi-open, specific empty states
  await p.evaluate(() => { state.levels = { '0-0': 2, '0-1': 1 }; openDom.clear(); location.hash = 'topics'; }); await p.waitForSelector('.domain > button');
  ok(await p.evaluate(() => /1\/14 mastered/.test($('.domain').textContent)), 'lessons: each domain shows how many lessons are mastered');
  await p.click('.domain > button[data-g] >> nth=0'); await p.click('.domain > button[data-g] >> nth=1');
  ok(await p.evaluate(() => document.querySelectorAll('.domain > button[aria-expanded=true]').length === 2 && document.querySelector('.item').getBoundingClientRect().height >= 44), 'lessons: several domains stay open, rows are at least 44px');
  await p.selectOption('#mapfilter', '2'); await p.evaluate(() => { state.levels = {}; refreshMap(); });
  ok(await p.evaluate(() => /No mastered lessons yet/.test($('#map').textContent) && !!$('#map button')), 'lessons: an empty filter says why and offers a way out');
  await p.click('#map button'); await p.fill('#q', 'zzzz'); ok(await p.evaluate(() => /No lessons match/.test($('#map').textContent)), 'lessons: an empty search has its own message');
  await p.fill('#q', 'pvc'); ok(await p.evaluate(() => document.querySelectorAll('#map .item').length > 0), 'lessons filter understands synonyms (pvc)');
  // copy buttons, YAML filter, practice tabs
  await p.evaluate(() => { localStorage.removeItem('kube.ui.labReady'); location.hash = 'lesson/0-0'; }); await p.waitForSelector('.codebox .copybtn');
  ok(await p.evaluate(() => document.querySelectorAll('.lesson .codebox .copybtn').length === document.querySelectorAll('.lesson pre').length && /Hands-on task/.test($('.lesson').textContent) && !!$('.setupstep a, .setupstep button')), 'lesson: copy button on each code block and the first lesson carries the cluster setup step');
  ok(await p.evaluate(() => { const h = [...document.querySelectorAll('.lesson h2')].map(x => x.textContent), s = $('.solution'); return ['Understand', 'Commands', 'Hands-on task', 'Check your work', 'If it goes wrong', 'In the exam', 'Go further'].join() === h.join() && s && !s.open && s.querySelectorAll('li').length >= 2; }), 'lesson: sections come in reading order, and the solution stays closed until it is asked for');
  ok(await p.evaluate(() => [...document.querySelectorAll('.solution .codehead span')].every(x => x.textContent === 'Your terminal' || x.textContent === 'Output') && [...document.querySelectorAll('.codebox')].every(b => b.querySelector('.codehead span').textContent && b.querySelector('.copybtn'))), 'terminal blocks: each one says where it runs and can be copied');
  await p.click('.jump button:has-text("Check your work")'); ok(await p.waitForFunction(() => { const t = $('#ls-check').getBoundingClientRect().top; return t > 90 && t < 130 && document.activeElement === $('#ls-check h2'); }, null, { timeout: 4000 }).then(() => true, () => false), 'lesson: the section list scrolls to a section below the sticky bars and moves focus there');
  await p.click('.solution summary'); ok(await p.evaluate(() => $('.solution').open && /kubectl create role/.test($('.solution').innerText)), 'lesson: the worked solution opens');
  ok(await p.evaluate(() => !$('.lesson .tools select') && !!$('.lesson .badge') && !!$('#masterbtn')), 'lesson: mastery is set in one place, the top shows a status badge');
  // lessons whose commands assume a file, a Pod or a fault show a Lab setup block under the Hands-on task, with copyable commands and a clean-up
  await p.evaluate(() => { location.hash = 'lesson/0-2'; }); await p.waitForSelector('.labsetup');
  ok(await p.evaluate(() => { const b = $('.labsetup'), h = [...document.querySelectorAll('.lesson h2')].find(x => x.textContent === 'Hands-on task'); return /overlays\/dev/.test(b.textContent) && b.querySelectorAll('.codebox .copybtn').length === 2 && !!b.querySelector('details') && h.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING && b.compareDocumentPosition([...document.querySelectorAll('.lesson h2')].find(x => x.textContent === 'Check your work')) & Node.DOCUMENT_POSITION_FOLLOWING; }), 'lesson: a lesson with a Lab setup block shows it under the Hands-on task, with copy buttons and a clean-up');
  ok(await p.evaluate(() => { location.hash = 'lesson/0-0'; return new Promise(r => setTimeout(() => r(!$('.labsetup')), 50)); }), 'lesson: a lesson that needs no setup shows no Lab setup block');
  await p.evaluate(() => { location.hash = 'lesson/1-0'; }); await p.waitForSelector('.labhint');
  ok(await p.evaluate(() => !$('.setupstep') && !!$('.lesson .labhint a[href="#practice"]') && !$('.needtag')), 'lesson: later lessons show the one-line setup reminder until the cluster is confirmed');
  await p.evaluate(() => { window.__si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'kube.ui.labReady') throw new Error('blocked'); return window.__si.call(this, k, v); }; });
  await p.click('.labhint button');
  ok(await p.evaluate(() => dlg.open && /Could not save/.test(dlg.textContent) && !!$('.labhint') && !$('.needtag')), 'lesson: blocked storage says the choice was not saved instead of pretending it was');
  await p.evaluate(() => { Storage.prototype.setItem = window.__si; dlg.close(); });
  await p.click('.labhint button'); await p.waitForSelector('.needtag');
  ok(await p.evaluate(() => !$('.labhint') && localStorage['kube.ui.labReady'] === '1' && !('labReady' in JSON.parse(localStorage['kube.study.v1'] || '{}')) && /Needs cluster/.test($('.needtag').textContent) && document.activeElement === $('.lesson h1')), 'lesson: confirming the cluster swaps the reminder for a Needs cluster tag, keeps it out of kube.study.v1 and moves focus to the title');
  await p.evaluate(() => { location.hash = 'lesson/0-0'; }); await p.waitForSelector('.needtag');
  ok(await p.evaluate(() => !$('.setupstep') && !$('.labhint')), 'lesson: the first lesson drops its setup step once the cluster is confirmed');
  await p.evaluate(() => { location.hash = 'overview'; }); await p.waitForSelector('.nb');
  ok(await p.evaluate(() => !$('.setupstep')), 'overview: no setup step once the cluster is confirmed');
  await p.evaluate(() => { location.hash = 'practice'; }); await p.waitForSelector('.labstate');
  await p.click('.labstate button');
  ok(await p.evaluate(() => !localStorage['kube.ui.labReady'] && !!$('.labstate .primary')), 'practice lab: "Not ready yet" undoes the confirmation');
  await p.evaluate(() => { location.hash = 'overview'; }); await p.waitForSelector('.nb');
  const keep = await p.evaluate(() => ({ levels: state.levels, history: state.history }));
  await p.evaluate(() => { state.levels = { '0-0': 1 }; state.history = []; render(); });
  ok(await p.evaluate(() => !!$('.setupstep') && !$('.setupline') && document.querySelectorAll('#nextbtn').length === 1), 'overview: mid-study with an unconfirmed cluster shows the setup step once, beside the study button');
  await p.evaluate(() => { state.levels = {}; render(); });
  ok(await p.evaluate(() => !!$('.nb .setupline a[href="#practice"]') && !!$('.nb .setupline button') && !$('.setupstep') && document.querySelectorAll('#nextbtn').length === 1), 'overview: a first visit shows the setup line inside the intro, above the Start button, not a second callout');
  await p.evaluate(() => { state.history = [{ date: Date.now(), score: 60, breakdown: [], results: {} }]; render(); });
  ok(await p.evaluate(() => !$('.setupstep') && !$('.setupline')), 'overview: a learner with mock history is not asked to set up a cluster');
  await p.evaluate(() => { state.levels = {}; state.history = []; render(); localStorage['kube.ui.labReady'] = '1'; window.dispatchEvent(new StorageEvent('storage', { key: 'kube.ui.labReady', newValue: '1' })); });
  ok(await p.evaluate(() => !$('.setupline') && !$('.setupstep')), 'overview: a change made in another tab repaints the page');
  await p.evaluate((k) => { localStorage.removeItem('kube.ui.labReady'); state.levels = k.levels; state.history = k.history; }, keep);
  await p.evaluate(() => { location.hash = 'topics'; });
  await p.evaluate(() => { location.hash = 'yaml'; }); await p.waitForSelector('#yq'); await p.fill('#yq', 'autoscal');
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-y]')].filter(s => !s.hidden).length === 1 && document.querySelectorAll('.toc-lg li.l1').length === 1), 'yaml: filter narrows the examples and the contents list');
  await p.evaluate(() => { location.hash = 'practice'; }); await p.waitForSelector('#ptab-setup');
  ok(await p.evaluate(() => $('#ptab-setup').getAttribute('aria-pressed') === 'true' && /Build the practice lab/.test($('#app').textContent)), 'practice lab opens on the setup tab');
  await p.click('#ptab-tasks'); ok(await p.evaluate(() => document.querySelectorAll('.toc-lg li.l1').length === 5 && !/Build the practice lab/.test($('#app').textContent)), 'practice lab: tasks tab lists the five domains');
  // running exam is visible everywhere; Overview switches to "in progress"; drill timer chip
  await p.evaluate(() => { location.hash = 'exams'; }); await p.waitForSelector('text=Start quick mock'); await p.evaluate(() => { startSim(30); });
  await p.waitForSelector('.simbar'); ok(await p.evaluate(() => getComputedStyle($('.simbar')).position === 'sticky' && !/Build the practice lab/.test($('#app').textContent) && !$('#chipsim') .offsetParent), 'running mock: sticky clock on its page, intro hidden, no chip on its own page');
  await p.evaluate(() => { location.hash = 'topics'; }); await p.waitForFunction(() => !$('#chipsim').hidden);
  ok(await p.evaluate(() => /Quick mock · \d\d:\d\d left/.test($('#chipsim').textContent) && $('#chipsim').getAttribute('href') === '#exams'), 'running mock: a header chip shows time left on every other page');
  await p.evaluate(() => { location.hash = 'overview'; }); await p.waitForSelector('[data-clock=sim]');
  ok(await p.evaluate(() => /Mock exam in progress/.test($('.nb').textContent) && /\d\d:\d\d/.test($('.nb h1').textContent)), 'overview switches to "mock exam in progress" with the clock');
  await p.evaluate(() => { state.sim = null; save(); state.timer = { min: 25, left: 1500, end: Date.now() + 600000 }; location.hash = 'commands'; }); await p.waitForFunction(() => !$('#chiptimer').hidden);
  ok(await p.evaluate(() => /^Drill · \d\d:\d\d$/.test($('#chiptimer').textContent)), 'drill timer: a chip shows it on other pages');
  await p.evaluate(() => { location.hash = 'lesson/0-0'; }); await p.waitForSelector('.jump'); await p.waitForFunction(() => !$('#chiptimer').hidden); await p.evaluate(() => scrollTo(0, 1500)); ok(await p.evaluate(() => $('.jump').getBoundingClientRect().top >= $('#chipbar').getBoundingClientRect().bottom - 1), 'a running clock does not cover the section list of a lesson');
  await p.evaluate(() => { state.timer = { min: 25, left: 1500, end: 0 }; save(); });
  // returning learner: resume the last lesson, recency, stale-mock nudge, backup reminder, date format
  await p.evaluate(() => { state.levels = { '0-0': 2, '0-3': 1, '2-1': 1 }; state.history = [{ date: new Date(Date.now() - 10 * 864e5).toISOString(), duration: 120, count: 11, total: 20, score: 58, results: [], breakdown: [25, 15, 20, 10, 30].map((m, i) => ({ passed: [4, 2, 3, 2, 2][i], total: [5, 3, 4, 2, 6][i], points: m * [4, 2, 3, 2, 2][i] / [5, 3, 4, 2, 6][i] })) }]; save(); localStorage['kube.ui.lastLesson'] = '2-1'; localStorage['kube.ui.lastStudy'] = String(Date.now() - 3 * 864e5); location.hash = 'overview'; render(); });
  ok(await p.evaluate(() => { const li = [...document.querySelectorAll('.path li')].map(x => x.textContent); return li.length === 4 && li[0].includes('1 of ' + topics.length + ' mastered') && li[3].includes('Best 58/100') && li[2].includes('Not taken yet'); }), 'overview: the path shows where you stand in lessons, quiz, quick mock and full mock');
  ok(await p.evaluate(() => /10 days ago/.test($('.nb .ey').textContent) && /\d{1,2} \w{3} 2026/.test($('.nb .ey').textContent) && /10 days since/.test($('.nb p').textContent)), 'overview: last mock shows its date as "8 Dec 2026", its age, and a nudge after 7 days');
  ok(await p.evaluate(() => !!$('.backupnudge') && /only in this browser/.test($('.backupnudge').textContent)), 'overview: reminds you to back up when progress exists and nothing was exported');
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('.backupnudge button')]); ok(await p.evaluate(() => !$('.backupnudge') && +localStorage['kube.ui.lastBackup'] > 0), 'backing up records the time outside kube.study.v1 and clears the reminder');
  await p.evaluate(() => { state.history = []; save(); render(); location.hash = 'overview'; });
  await p.evaluate(() => { state.levels = { '0-0': 2, '2-1': 1 }; render(); }); ok(await p.evaluate(() => /Continue:/.test($('#nextbtn').textContent) && $('#nextbtn').getAttribute('onclick').includes('2-1')), 'overview: Continue resumes the lesson you opened last');
  await p.evaluate(() => { location.hash = 'exams'; }); await p.waitForSelector('.startgrid');
  ok(await p.evaluate(() => document.querySelectorAll('.startcard').length === 2 && /30 minutes · 5 tasks/.test($('.startcard').textContent) && /120 minutes · 20 tasks/.test(document.querySelectorAll('.startcard')[1].textContent)), 'mock exams: two start cards, each with duration and task count');
  // cluster concepts: names start with the visible text; phone gets a parts list instead of a clipped diagram
  await p.evaluate(() => { location.hash = 'how-it-works'; }); await p.waitForSelector('.cdiagram');
  ok(await p.evaluate(() => [...document.querySelectorAll('.cdiagram .cn')].every(g => { const v = [...g.querySelectorAll('tspan')].map(t => t.textContent).join(' '); return g.getAttribute('aria-label').startsWith(v); })), 'concepts: every diagram part is named with its visible text first');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(100);
  ok(await p.evaluate(() => getComputedStyle($('.cscroll')).display === 'none' && getComputedStyle($('.cparts')).display === 'block' && document.querySelectorAll('.cparts .partbtn').length === 12), 'concepts: phone shows the parts as a list instead of a clipped diagram');
  await p.click('.cparts [data-c="etcd"]'); ok(await p.evaluate(() => $('.cparts [data-c="etcd"]').getAttribute('aria-pressed') === 'true' && $('#cdetail h2').textContent === 'etcd'), 'concepts: the parts list opens the same part card');
  await p.setViewportSize({ width: 1366, height: 768 });
  // storage failures never blank the app
  const bad = await ctx.newPage(); await bad.addInitScript(() => { localStorage.setItem('kube.study.v1', '{not json'); }); await bad.goto(BASE + '/#overview'); await bad.waitForSelector('h1');
  ok(await bad.evaluate(() => /could not be read/.test($('#banner').textContent) && !!$('#nav button') && localStorage.getItem('kube.study.v1.bak') === '{not json'), 'damaged saved data: the app starts, keeps a copy and says so'); await bad.close();
  const full = await b.newContext(), fp = await full.newPage(); await fp.addInitScript(() => { localStorage.setItem('kube.study.v1', JSON.stringify({ levels: { '0-0': 2 }, edits: {}, yaml: { 0: 'kind: Mine' }, history: [] })); const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'kube.study.v1') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; }); await fp.goto(BASE + '/#overview'); await fp.waitForSelector('h1');
  ok(await fp.evaluate(() => state.levels['0-0'] === 2 && !!$('#banner').textContent), 'full storage while old edits are migrated: the app opens with the progress and shows the banner'); await full.close();
  const blocked = await ctx.newPage(); await blocked.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); }); await blocked.goto(BASE + '/#overview'); await blocked.waitForSelector('h1');
  ok(await blocked.evaluate(() => !!$('#nav button') && !!$('#app h1')), 'blocked storage: the app still opens'); await blocked.evaluate(() => { state.levels['0-0'] = 1; save(); }); ok(/cannot be saved/.test(await blocked.textContent('#banner')), 'blocked storage: saving says progress cannot be kept'); await blocked.close();
  // an expired quick mock can be ended, and its time-up notice does not return on reload
  await p.evaluate(() => { localStorage.clear(); }); await p.goto(BASE + '/#exams'); await p.waitForSelector('h1');
  await p.evaluate(() => { state.sim = { ids: ['0-0', '1-0', '2-0', '3-0', '4-0'], duration: 30, end: Date.now() - 3 * 3600e3, checks: { '0-0': true } }; save(); });
  await p.reload(); await p.waitForSelector('.simbar'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !$('#banner').textContent && /time is up/.test($('.simbar').textContent) && !!$('.simbar .tools button') && /Time is up/.test($('#simclock').textContent)), 'expired quick mock: no time-up banner on reload, the page offers Finish and Discard at the top');
  await p.evaluate(() => { location.hash = 'overview'; }); await p.waitForSelector('.nb');
  ok(await p.evaluate(() => /has ended/.test($('.nb h1').textContent) && /Save or discard/.test($('#nextbtn').textContent)), 'expired quick mock: Overview says it has ended');
  await p.evaluate(() => { location.hash = 'exams'; }); await p.waitForSelector('.simbar'); await p.click('.simbar button:has-text("Discard attempt")'); await p.click('dialog button:has-text("Discard attempt")');
  await p.waitForSelector('.startgrid'); ok(await p.evaluate(() => !state.sim && !state.history.length && !JSON.parse(localStorage['kube.study.v1']).sim && $('#chipsim').hidden), 'discarding an expired quick mock removes it without adding history, and the chip goes');
  // reset all data: confirmation, backup offer, every kube.* key erased, first-visit state afterwards, other keys untouched
  await p.evaluate(() => { localStorage.clear(); localStorage['other.app'] = 'keep'; localStorage['kube.ui.theme'] = 'light'; localStorage['kube.ui.labReady'] = '1'; localStorage['kube.ui.rail'] = '1'; localStorage['kube.study.v1.bak'] = '{}'; state.levels = { '0-0': 2 }; state.history = []; save(); location.hash = 'overview'; render(); });
  await p.waitForSelector('.backup'); await p.click('.backup summary'); await p.click('.backup .dangerlink');
  ok(await p.evaluate(() => dlg.open && /cannot be undone/.test($('#inside').textContent) && document.activeElement.textContent === 'Cancel' && !!$('#resetbk') && !!$('#resetgo')), 'reset: asks first, says it cannot be undone, offers a backup, and focuses Cancel');
  await p.click('#inside button:has-text("Cancel")'); ok(await p.evaluate(() => !dlg.open && !!localStorage['kube.study.v1'] && localStorage['kube.ui.labReady'] === '1'), 'reset: Cancel leaves everything as it was');
  await p.click('.backup .dangerlink'); const [dl3] = await Promise.all([p.waitForEvent('download'), p.click('#resetbk')]);
  ok(await p.evaluate(() => !$('#resetbk').disabled && document.activeElement === $('#resetbk') && +localStorage['kube.ui.lastBackup'] > 0), 'reset: "Export a backup first" downloads the file from the dialog and keeps focus on the button');
  await Promise.all([p.waitForNavigation(), p.click('#resetgo')]); await p.waitForSelector('#inside h2');
  ok(await p.evaluate(() => /All data erased/.test($('#inside h2').textContent)), 'reset: confirms once the page has reloaded');
  ok(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('kube.')).length === 0 && localStorage['other.app'] === 'keep' && !document.body.classList.contains('rail') && !state.history.length && !Object.keys(state.levels).length && !labReady() && /Start with/.test($('.nb h1').textContent)), 'reset: every kube.* key is gone, other keys stay, and Overview is back to the first-visit state');
  await p.click('#inside button'); ok(await p.evaluate(() => !dlg.open && !sessionStorage.getItem('kube.reset')), 'reset: the notice shows once');
  const blk = await ctx.newPage(); await blk.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); }); await blk.goto(BASE + '/#overview'); await blk.waitForSelector('h1');
  await blk.evaluate(() => { window.__marker = 1; resetAll(); });
  ok(await blk.evaluate(() => window.__marker === 1 && /Nothing to erase/.test($('#inside').textContent)), 'reset: with blocked storage it says there is nothing to erase and does not reload'); await blk.close();
  // a second tab with old data in memory must not write it back
  const t2 = await ctx.newPage(); await t2.goto(BASE + '/#overview'); await t2.waitForSelector('h1'); await t2.evaluate(() => { state.levels = { '0-0': 2 }; save(); });
  await p.bringToFront(); await p.evaluate(() => { localStorage.removeItem('kube.study.v1'); }); await t2.waitForNavigation({ timeout: 5000 }).catch(() => {}); await t2.waitForSelector('h1');
  ok(await t2.evaluate(() => !Object.keys(state.levels).length && !localStorage['kube.study.v1']), 'reset: another open tab reloads instead of writing its old progress back'); await t2.close();
  // light theme: tokens, not a filter
  await p.evaluate(() => { document.documentElement.classList.add('light'); location.hash = 'overview'; render(); });
  ok(await p.evaluate(() => getComputedStyle($('header')).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle($('.primary')).filter === 'none' && getComputedStyle(document.body).filter === 'none'), 'light theme uses its own colours (no filter inversion), header has a background'); await p.evaluate(() => document.documentElement.classList.remove('light'));
  // --- quiz, lookup, debrief, weak spots, coverage, backup and offline
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.evaluate(() => { localStorage.clear(); state.levels = {}; state.history = []; delete state.sim; delete state.exam; save(); location.hash = 'quiz'; });
  await p.waitForSelector('text=Start 10 questions'); await p.click('text=Start 10 questions'); await p.waitForSelector('#qh');
  ok(await p.evaluate(() => run.ids.length === 10 && new Set(run.ids).size === 10 && new Set(run.ids.map(id => domOf(quizById.get(id).l))).size >= 3), 'quiz: a run has 10 different questions across domains');
  // answer every question correctly through the page
  for (let i = 0; i < 10; i++) {
    const t = await p.evaluate(() => quizById.get(run.ids[run.i]).t);
    if (t === 'm') await p.check('.opts input[value="0"]');
    else if (t === 'c') await p.fill('#qcmd', await p.evaluate(() => quizById.get(run.ids[run.i]).a[0]));
    else await p.evaluate(() => { run.order.sort((a, b) => a - b); render(); });
    await p.click('#qcheck'); if (i === 0) ok(await p.evaluate(() => /Right/.test($('.verdict').textContent) && !!$('.verdict a[href^="#lesson/"]') && document.activeElement === $('#qnext')), 'quiz: the verdict explains, links the lesson and takes focus');
    await p.click('#qnext');
  }
  ok(/10 of 10 right/.test(await p.textContent('#qh')), 'quiz: all right answers score 10 of 10');
  ok(await p.evaluate(() => { const q = JSON.parse(localStorage['kube.quiz.v1']); return Object.keys(q.cards).length === 10 && Object.values(q.cards).every(c => c.box === 1 && c.due === dayKey(1)) && q.days.length === 1; }), 'quiz: right answers move to box 1, due tomorrow, stored in kube.quiz.v1');
  ok(await p.evaluate(() => cmdRight({ a: ['kubectl get pods -n kube-system -o wide'] }, 'k get po --namespace=kube-system -owide') && cmdRight({ a: ['kubectl rollout undo deployment/web'] }, 'kubectl rollout undo deploy web') && !cmdRight({ a: ['kubectl get pods -n kube-system'] }, 'kubectl get pods') && !cmdRight({ a: ['kubectl drain node01 --ignore-daemonsets'] }, 'kubectl cordon node01')), 'quiz: command answers ignore spelling differences and keep real ones');
  ok(await p.evaluate(() => quizBank.filter(q => q.t === 'c').every(q => q.a.every(a => cmdRight(q, a)))), 'quiz: every listed command is accepted');
  await p.click('#stab-cards'); await p.click('text=Start 10 cards'); await p.click('#flip'); await p.click('text=I missed it');
  ok(await p.evaluate(() => run.i === 1 && run.missed.length === 1 && loadQuiz().cards[run.missed[0]].box === 0), 'flashcards: a missed card goes back to box 0');
  await p.click('#stab-docs'); await p.click('text=Start a lookup'); await p.click('#found');
  ok(await p.evaluate(() => /Found in \d+ s/.test($('.callout').textContent) && $('.callout a').href.startsWith('https://kubernetes.io/docs/') && Object.values(loadQuiz().cards).some(c => c.best > 0)), 'docs lookup: timed, shows the page and keeps the best time');
  await p.click('#stab-evidence'); await p.click('.listbtn >> nth=0'); await p.click('.opts button:has-text("' + await p.evaluate(() => evidenceCases[0].o[0]) + '")');
  ok(await p.evaluate(() => /Right/.test($('.verdict').textContent) && loadQuiz().cards.e01.box === 1), 'evidence: the right answer is marked and saved');
  await p.evaluate(() => { location.hash = 'lookup'; }); await p.waitForSelector('#errq');
  await p.fill('#errq', '0/3 nodes are available: 3 Insufficient cpu.'); ok(await p.evaluate(() => $('#errs h2').textContent === 'Insufficient cpu or memory' && document.querySelectorAll('#errs .err').length === 1), 'error lookup: a pasted message finds its entry');
  await p.fill('#errq', 'Error from server (Forbidden): pods is forbidden: User "dev" cannot list resource "pods"'); ok(/Forbidden/.test(await p.textContent('#errs h2')), 'error lookup: an RBAC refusal is recognised');
  await p.fill('#errq', '<img src=x onerror=alert(1)>'); ok(await p.evaluate(() => !$('#errs img')), 'error lookup: pasted text is never treated as markup');
  for (const [tab, sel] of [['glossary', '.gloss dt'], ['incidents', '#app .panel a[href^="https://"]'], ['releases', '#app .panel li']]) { await p.click('#stab-' + tab); ok(await p.locator(sel).count() > 2, 'lookup: ' + tab + ' tab has content'); }
  await p.keyboard.press('Escape'); await p.evaluate(() => { document.activeElement.blur(); searchPage(); }); await p.fill('#gq', 'crashloopbackoff'); await p.click('#gres [role=group][aria-label=Errors] [role=option]');
  ok(await p.evaluate(() => page === 9 && lookTab === 'errors' && document.activeElement.id === 'err-crashloop'), 'search: an error result opens its entry');
  await p.evaluate(() => { location.hash = 'lesson/2-0'; }); await p.waitForSelector('.lesson h1');
  ok(/Break it/.test(await p.textContent('#ls-more')) && /Teach it back/.test(await p.textContent('#ls-more')), 'lesson: has Break it and Teach it back');
  // weak spots: a task failed last time is drawn far more often than one passed
  const freq = await p.evaluate(() => { const g4 = examCases.map((row, id) => ({ row, id })).filter(x => x.row[0] === 4), [a, b] = g4;
    state.history = [{ date: new Date().toISOString(), score: 0, count: 1, total: 2, breakdown: domains.map(() => ({ passed: 0, total: 0 })), results: [{ id: a.id, points: 0, max: 5 }, { id: b.id, points: 5, max: 5 }] }];
    let fa = 0, fb = 0; for (let i = 0; i < 2000; i++) { const d = drawTasks(g4, 1, true)[0].id; if (d === a.id) fa++; if (d === b.id) fb++; } return [fa, fb, drawTasks(g4, 6, true).length]; });
  ok(freq[0] > freq[1] * 2 && freq[2] === 6, 'weak spots: failed tasks are drawn more often (' + freq[0] + ' vs ' + freq[1] + ')');
  await p.evaluate(() => { save(); location.hash = 'exams'; }); await p.waitForSelector('.coverage');
  ok(/[1-9]\d* of 27 practised/.test(await p.textContent('.coverage summary')), 'coverage: counts competencies from mock results');
  await p.click('.coverage summary'); await p.click('details.check > summary'); ok(await p.locator('details.check .debrief').count() === 2, 'history: each task of a full mock has a debrief');
  await p.evaluate(() => go(0)); ok(await p.evaluate(() => /Question of the day/.test($('.today').textContent) && /Lab task:/.test($('.today').textContent) && /Missed in your mocks/.test($('.today').textContent)), 'overview: today panel offers a question, a lab task and missed mock tasks');
  await p.click('.today button:has-text("Question of the day")'); ok(await p.evaluate(() => page === 8 && run.ids.length === 1 && run.ids[0] === todaysQuestion().id), 'overview: the question of the day opens');
  // no debrief while a full mock is running, one per task in review
  await p.evaluate(() => { location.hash = 'full-exam'; }); await p.waitForSelector('#weakspots'); ok(await p.isChecked('#weakspots'), 'full mock: leaning toward weak spots is on by default');
  await p.click('text=Prepare exam package'); await p.click('text=Start exam'); await p.waitForSelector('#examclock'); ok(await p.locator('.debrief').count() === 0, 'no debrief while the exam runs');
  await p.evaluate(() => go(0)); ok(await p.evaluate(() => !/Missed in your mocks/.test($('.today').textContent)), 'overview: no solutions from earlier mocks while the exam runs'); await p.evaluate(() => go(6));
  await p.evaluate(() => lockExam('Submitted')); await p.waitForSelector('text=Machine grading'); ok(await p.evaluate(() => !!$('.debrief') && !$('.debrief').textContent.includes('<ns>')), 'review shows the debrief with the task namespace filled in');
  await p.evaluate(() => { delete state.exam; save(); render(); });
  // full backup: export, erase, import with a preview, and an older version 1 file keeps quiz results
  await p.evaluate(() => { localStorage['kube.ui.labReady'] = '1'; state.levels = { '0-0': 2 }; save(); go(0); }); await p.click('.backup summary');
  const [dl4] = await Promise.all([p.waitForEvent('download'), p.click('.backup button:has-text("Export progress")')]);
  const file = require('fs').readFileSync(await dl4.path(), 'utf8'), bk = JSON.parse(file);
  ok(bk.version === 2 && Object.keys(bk.quiz.cards).length > 10 && bk.settings['kube.ui.labReady'] === '1' && bk.history.length === 1, 'backup holds progress, history, quiz cards and settings');
  await p.evaluate(() => { localStorage.clear(); state.levels = {}; state.history = []; render(); }); await p.click('.backup summary').catch(() => {}); await p.evaluate(() => { backupOpen = true; render(); });
  await p.setInputFiles('#imp', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await p.waitForSelector('#importgo');
  ok(await p.evaluate(() => !state.levels['0-0'] && /Quiz cards/.test($('.preview').textContent)), 'import shows a preview and changes nothing yet');
  await p.click('#importgo');
  ok(await p.evaluate(() => state.levels['0-0'] === 2 && state.history.length === 1 && Object.keys(loadQuiz().cards).length > 10 && localStorage['kube.ui.labReady'] === '1'), 'import restores progress, history, quiz cards and settings');
  ok(await p.evaluate(() => { const h = { date: '2026-12-01T00:00:00Z', score: 50, results: [] }; return !validHistory(h) && validHistory({ ...h, results: undefined }) && !validHistory({ ...h, results: undefined, count: '<img>' }); }), 'import: a history entry the page cannot draw is left out');
  await p.click('#inside button'); await p.evaluate(() => { backupOpen = true; go(0); });
  await p.setInputFiles('#imp', { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'kubelab', version: 1, levels: { '1-0': 2 }, edits: {}, yaml: {}, history: [] })) }); await p.click('#importgo');
  ok(await p.evaluate(() => state.levels['1-0'] === 2 && !state.levels['0-0'] && Object.keys(loadQuiz().cards).length > 10), 'a version 1 file still imports and keeps the quiz results');
  await p.click('#inside button');
  // damaged quiz storage must not blank the app
  await p.evaluate(() => { localStorage['kube.quiz.v1'] = '{oops'; run = null; quizTab = 'questions'; go(8); }); await p.waitForSelector('#app h1');
  ok(await p.evaluate(() => $('#app h1').textContent === 'Quiz' && localStorage['kube.quiz.v1.bak'] === '{oops'), 'damaged quiz data: the page still works and keeps a copy');
  // offline: the service worker serves the app without a network
  const off = await b.newContext(), op = await off.newPage(); await op.goto(BASE + '/'); await op.waitForSelector('h1'); await op.evaluate(() => navigator.serviceWorker.ready);
  await op.waitForFunction(() => caches.open('kubelab-v1').then(c => c.keys()).then(k => k.length >= 20));
  await off.setOffline(true); await op.goto(BASE + '/#quiz'); await op.reload();
  ok(await op.waitForSelector('text=Start 10 questions', { timeout: 5000 }).then(() => true, () => false), 'offline: the app and the quiz load from the cache'); await off.close();
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
})();
