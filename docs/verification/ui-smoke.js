// Headless smoke test of the exam flow. Usage: BASE=http://localhost:8099 node ui-smoke.js  (serve dist/ first)
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) process.exitCode = 1; };
  await p.goto(BASE + '/#overview'); await p.waitForSelector('h1');
  ok((await p.textContent('.nb')).includes('Kubernetes v1.37.4'), 'overview shows validated version');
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
  ok(/58\/100/.test(await nbText('h1')) && /LAST MOCK/.test(await nbText('.ey')) && !/0\/0/.test(await p.textContent('.nb')), 'overview: a newer short practice attempt does not replace the last mock, and untested domains are never the gap');
  await hist([{ date: '2026-12-08T10:00:00Z', score: 96, count: 19, total: 20, results: [], breakdown: mk([5, 3, 4, 2, 6], T) }]);
  ok(/target reached/.test(await nbText('h1')) && !/Biggest gap/.test(await nbText('p')) && await p.locator('#nextbtn').count() === 0, 'overview: a cleared target shows no gap and no study button');
  await p.evaluate(() => { state.history = []; state.levels = Object.fromEntries(topics.map(t => [t.id, 2])); render(); });
  ok(/mastered/.test(await nbText('h1')) && /mock exam/i.test(await p.textContent('#nextbtn')), 'overview: all lessons mastered points to a mock exam, not a mastered lesson');
  ok(await p.evaluate(() => document.querySelectorAll('.ready .r .sr').length >= 10), 'overview: domain rows carry screen-reader labels');
  await p.evaluate(() => { state.levels = {}; render(); }); await p.click('.backup summary'); await p.click('.presets button >> nth=2');
  ok(await p.evaluate(() => document.querySelector('.backup').open), 'overview: backup panel stays open after a re-render');
  await p.evaluate(() => { state.levels = {}; state.history = []; save(); render(); }); await p.setViewportSize({ width: 1280, height: 720 });
  ok(await p.evaluate(() => topics.length) === 49, 'topic count 49 (got ' + await p.evaluate(() => topics.length) + ')');
  // legacy progress survives: ids are unchanged for the first lessons
  ok(await p.evaluate(() => topics[0].v[0] === 'RBAC' && topics[9].v[0] === 'ClusterRoles & cluster-wide RBAC'), 'old ids stable, new topics appended');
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
  const taskHead = await p.textContent('.ey'); ok(/TASK 1 \/ 20 .* POINTS/.test(taskHead.replace(/\s+/g,' ')), 'task header shows weighted points: ' + taskHead.replace(/\s+/g,' '));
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
  for (const h of ['overview', 'topics', 'commands', 'yaml', 'practice', 'exams', 'full-exam', 'how-it-works', 'lesson/0-0']) {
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
  for (const [h, n] of [['commands', 5], ['yaml', 11], ['practice', 3]]) {
    await p.evaluate(h => { location.hash = h; }, h); await p.waitForSelector('.toc-lg li');
    ok(await p.evaluate(n => getComputedStyle($('.toc-lg')).display === 'block' && getComputedStyle($('.toc-sm')).display === 'none' && document.querySelectorAll('.toc-lg li.l1').length === n && getComputedStyle($('.toc-lg')).position === 'sticky', n), '#' + h + ': contents column lists ' + n + ' sections');
    await p.click('.toc-lg li.l1 >> nth=' + (n - 1));
    ok(await p.waitForFunction(() => { const last = [...document.querySelectorAll('.toc-lg li.l1')].pop(); return last.classList.contains('on') || last.classList.contains('open'); }, null, { timeout: 4000 }).then(() => true, () => false), '#' + h + ': clicking a section scrolls to it and highlights it');
  }
  await p.evaluate(() => { location.hash = 'commands'; }); await p.waitForSelector('.toc-lg li'); await p.evaluate(() => scrollTo(0, 0));
  await p.fill('#cq', 'etcdctl'); ok(await p.evaluate(() => document.querySelectorAll('.toc-lg li.l1').length >= 1 && document.querySelectorAll('.toc-lg li.l1').length < 5 && document.querySelectorAll('#cmds h3').length === document.querySelectorAll('.toc-lg li.l2').length), 'command search narrows the contents to matching domains and lessons');
  await p.fill('#cq', ''); await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.documentElement.scrollHeight > innerHeight + 3000 && Math.abs($('#cq').getBoundingClientRect().top - 8) < 2), 'command search box stays in view while scrolling the full list');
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
  await p.click('#masterbtn'); ok(await p.evaluate(() => $('.outline-lg a[aria-current=page]').classList.contains('s2') && /1 mastered/.test($('.outline-lg .ohead').textContent) && $('.outline-lg .obar b').style.width === '11%'), 'outline shows the lesson as mastered after marking it');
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
  ok(await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor === 'rgb(243, 245, 250)' && getComputedStyle(document.body).backgroundColor === 'rgb(243, 245, 250)'), 'light theme paints the whole canvas light (no black band below short pages)');
  await p.evaluate(() => { notice('Test', 'Dialog'); }); ok(await p.evaluate(() => getComputedStyle(dlg).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle(dlg).color === 'rgb(18, 26, 39)'), 'light theme colours dialogs with the light tokens');
  await p.evaluate(() => { dlg.close(); document.documentElement.classList.remove('light'); });
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => go(0));
  ok(await p.evaluate(() => getComputedStyle($('#tabbar')).display === 'flex' && getComputedStyle($('#nav')).display === 'none'), 'phone: bottom tab bar replaces the clipped horizontal nav');
  await p.click('#tabbar button:has-text("More")');
  ok(await p.evaluate(() => [...inside.querySelectorAll('button.quick')].length === 7 && document.documentElement.scrollWidth <= innerWidth), 'phone: the More sheet lists all 7 sections without horizontal scroll');
  await p.click('#inside button.quick:has-text("Mock exams")'); ok((await p.textContent('#crumb')) === 'Mock exams', 'phone: a section picked from More opens');
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
})();
