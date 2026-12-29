// Structural guarantees that must hold for every commit. Usage: node check-invariants.js   (exit 1 on failure)
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.resolve(__dirname, '../../dist') + '/';
const ctx = { crypto: require('crypto').webcrypto, console }; vm.createContext(ctx);
// Data files only, in the order the page loads them. The rest needs a browser.
const BROWSER = ['local-edits.js', 'ux.js', 'lesson-guide.js', 'study.js', 'app.js'];
const dataFiles = [...fs.readFileSync(D + 'index.html', 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => !BROWSER.includes(f));
vm.runInContext(dataFiles.map(f => fs.readFileSync(D + f, 'utf8')).join('\n') +
  ';globalThis.o={concepts,conceptParts,conceptObjects,conceptFlows,domains,examCases,examChecks,examMeta,allocation,examNeedsNode,targetVersion,manifests,yamlNames,yamlNotes,quizBank,taskDebrief,evidenceCases,lessonExtras,lessonSetup,competencies,errorGuide,incidents,releaseNotes,docDrills,glossary,lessonGuides}', ctx);
const o = ctx.o; let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const total = o.allocation.reduce((a, b) => a + b, 0);
ok(total === 20, 'a draw has 20 tasks');
ok(o.allocation.every((c, g) => Math.abs(100 * c / total - o.domains[g][1]) < 1e-9), 'draw allocation equals the official domain weights (' + o.domains.map(d => d[1]).join('/') + ')');
ok(o.domains.reduce((s, d) => s + d[1], 0) === 100, 'domain weights sum to 100');
const missing = o.examCases.filter(r => !o.examChecks[r[1]]).map(r => r[1]);
ok(missing.length === 0, 'every task has a machine check' + (missing.length ? ': ' + missing : ''));
ok(Object.values(o.examChecks).every(c => c.length === 2 && !c.some(s => s.includes('${'))), 'every check has exactly 2 outcomes and no dollar-brace sequences');
ok(new Set(o.examCases.map(r => r[1])).size === o.examCases.length, 'task titles are unique');
const per = o.allocation.map((_, g) => o.examCases.filter(r => r[0] === g).length), noNode = o.allocation.map((_, g) => o.examCases.filter(r => r[0] === g && !o.examNeedsNode(r[1])).length);
ok(per.every((n, g) => n >= o.allocation[g]) && noNode.every((n, g) => n >= o.allocation[g]), 'pools are large enough with and without node access: ' + per + ' / ' + noNode);
const ov = p => o.allocation.reduce((s, d, g) => s + d * d / p[g], 0) / total;
ok(ov(per) <= 0.5, 'expected overlap between two exams with node access <= 50% (' + (100 * ov(per)).toFixed(0) + '%)');
ok(ov(noNode) <= 0.55, 'expected overlap between two exams without node access <= 55% (' + (100 * ov(noNode)).toFixed(0) + '%)');
ok(o.domains.flatMap(d => d[4]).every(t => t.length === 8 && t.every(x => typeof x === 'string')), 'every lesson has the 8 required string fields');
ok(o.yamlNames.length === o.manifests.length && o.yamlNames.length === o.yamlNotes.length, 'manifests, names and notes line up');
ok(/^1\.\d+\.\d+$/.test(o.targetVersion), 'validated Kubernetes version is pinned: ' + o.targetVersion);
const titles = new Set(o.domains.flatMap(d => d[4].map(t => t[0]))), cIds = [...o.conceptParts, ...o.conceptObjects];
const cFields = ['name', 'kind', 'what', 'life', 'it', 'breaks', 'lessons'];
ok(new Set(cIds).size === cIds.length && cIds.length === Object.keys(o.concepts).length && cIds.every(id => o.concepts[id]), 'every concept is listed once as a diagram part or an object');
ok(cIds.every(id => cFields.every(f => o.concepts[id][f] && o.concepts[id][f].length)), 'every concept has what, analogies, where it breaks and lessons');
// Analogies must work for any learner: a cloud vendor named in one must be paired with the other two, and nothing may address one reader's own tools.
const aText = id => ['life', 'it', 'breaks'].flatMap(f => [].concat(o.concepts[id][f])).join(' ');
const vendorSkew = cIds.filter(id => { const t = aText(id), n = [/\bAWS\b|\bAmazon\b/, /\bAzure\b/, /\bGCP\b|\bGoogle\b|\bgcloud\b/].filter(r => r.test(t)).length; return n === 1 || n === 2; });
ok(vendorSkew.length === 0, 'cloud examples in the concept analogies name AWS, Azure and Google Cloud together' + (vendorSkew.length ? ': ' + vendorSkew.join(', ') : ''));
ok(cIds.every(id => !/your stack|\.NET|Azure DevOps|Grafana/i.test(aText(id))), 'concept analogies are not tied to one team\'s stack');
const badLinks = cIds.flatMap(id => o.concepts[id].lessons.filter(t => !titles.has(t)).map(t => id + ': ' + t));
ok(badLinks.length === 0, 'concept lesson links name existing lessons' + (badLinks.length ? ': ' + badLinks.join('; ') : ''));
const badSteps = o.conceptFlows.flatMap(f => f.steps.flatMap(s => s[0].filter(id => id !== 'users' && !o.conceptParts.includes(id))));
ok(badSteps.length === 0 && o.conceptFlows.every(f => f.steps.every(s => s.length === 3 && s[1] && s[2])), 'every flow step lights diagram parts and has a "stuck here" hint' + (badSteps.length ? ': ' + badSteps : ''));
// Study features: every item points at a lesson or task that exists. Quiz and evidence ids are stored in the learner's browser.
const lessonIds = o.domains.flatMap((d, g) => d[4].map((_, j) => g + '-' + j)), has = new Set(lessonIds), taskTitles = new Set(o.examCases.map(r => r[1]));
const uniq = l => new Set(l).size === l.length, list = l => l.length ? ': ' + l.join(', ') : '';
const badQ = o.quizBank.filter(x => !(/^q\d{3}$/.test(x.id) && has.has(x.l) && x.q && x.w && (x.t === 'm' ? x.o.length === 4 && uniq(x.o) : x.t === 'c' ? x.a.length && x.a.every(a => a.trim()) : x.t === 'o' && x.o.length >= 3 && uniq(x.o)))).map(x => x.id);
ok(badQ.length === 0 && uniq(o.quizBank.map(x => x.id)), 'every question has a unique id, an existing lesson and an answer' + list(badQ));
ok(lessonIds.every(id => o.quizBank.some(x => x.l === id)), 'every lesson has at least one question');
const noDebrief = [...taskTitles].filter(t => !(o.taskDebrief[t] && o.taskDebrief[t].length === 4 && o.taskDebrief[t].every(x => x && !x.includes('${'))));
ok(noDebrief.length === 0 && Object.keys(o.taskDebrief).every(t => taskTitles.has(t)), 'every mock task has a debrief, and no debrief is orphaned' + list(noDebrief));
ok(uniq(o.evidenceCases.map(x => x.id)) && o.evidenceCases.every(x => /^e\d\d$/.test(x.id) && has.has(x.l) && x.o.length === 4 && x.ev && x.q && x.w), 'every evidence case has 4 options and an existing lesson');
ok(lessonIds.every(id => o.lessonExtras[id] && o.lessonExtras[id].length === 2) && Object.keys(o.lessonExtras).length === lessonIds.length, 'every lesson has a "Break it" and a "Teach it back" prompt');
const text = x => typeof x === 'string' && x.trim().length > 0, WHERE = ['', 'node', 'cp1', 'w1'];
const guideOk = g => g && g.how.length >= 3 && g.how.every(text) && g.steps.length >= 2 && g.steps.every(s => WHERE.includes(s[0]) && text(s[1]) && typeof s[2] === 'string') &&
  [g.asks, g.faults, g.docs].every(l => l.length && l.every(p => p.length === 2 && p.every(text))) && g.docs.every(d => !/^(\/|http:)/.test(d[1]));
ok(lessonIds.every(id => guideOk(o.lessonGuides[id])) && Object.keys(o.lessonGuides).every(id => has.has(id)), 'every lesson has a worked guide' + list(lessonIds.filter(id => !guideOk(o.lessonGuides[id]))));
// Lessons must not assume files, objects or faults that nothing creates. These need a "Lab setup" block (library-data.js).
const NEEDS_SETUP = ['0-2', '0-3', '0-5', '0-7', '0-12', '1-1', '2-6', '3-1', '3-3', '4-0', '4-1', '4-2', '4-3', '4-6', '4-8', '4-9', '4-10'];
const setupOk = id => { const s = o.lessonSetup[id]; return Array.isArray(s) && s.length === 3 && s.every(x => typeof x === 'string') && s[0].trim().length > 0; };
ok(NEEDS_SETUP.every(setupOk) && Object.keys(o.lessonSetup).every(id => has.has(id) && setupOk(id)), 'lessons that need a file, a Pod or a fault carry a Lab setup block' + list(NEEDS_SETUP.filter(id => !setupOk(id))));
const lessonsText = o.domains.flatMap((d, g) => d[4].map((t, i) => ({ id: g + '-' + i, t })));
ok(!lessonsText.some(l => l.t.some(x => x.includes('worker-1'))), 'lessons use the lab node names (cp1, w1, w2), not worker-1');
// A relative file or directory named in a lesson's commands (-f, --config, -k, kustomize) must appear in that lesson's setup.
// A Pod the lesson addresses by name must be created there too (dns-test comes from the YAML page and the prepare panel).
const unmade = lessonsText.flatMap(({ id, t }) => {
  const cmd = t[3] + '\n' + t[5], setup = (o.lessonSetup[id] || ['', '', ''])[1], out = [];
  for (const m of cmd.matchAll(/(?:\s-f|\s-k|--config|kustomize)\s+([\w][\w./-]*)/g)) if (!/^(https?:|-)/.test(m[1]) && !setup.includes(m[1])) out.push(id + ' ' + m[1]);
  for (const n of ['worker', 'writer', 'twin', 'client', 'api']) if (new RegExp('(?<![\\w=-])' + n + '(?![\\w-])').test(cmd) && !new RegExp('(name|app): ' + n + '\\b|run ' + n + '\\b').test(setup)) out.push(id + ' ' + n);
  return out;
});
ok(unmade.length === 0, 'every file and named Pod a lesson command uses is created by its Lab setup' + list(unmade));
const csvText = fs.readFileSync(path.resolve(__dirname, '../cka-coverage.csv'), 'utf8').trim().split('\n').slice(1);
const badRow = o.competencies.filter(c => { const row = csvText.find(r => r.includes(c[1])); return !row || !c[3].every(l => new RegExp('(^|[;, "])' + l + '\\b').test(row)); }).map(c => c[1]);
ok(badRow.length === 0, 'cka-coverage.csv names every lesson of the coverage view' + list(badRow));
const badC = o.competencies.filter(c => !(c[2].length && c[2].every(t => taskTitles.has(t)) && c[3].length && c[3].every(l => has.has(l)))).map(c => c[1]);
const csvRows = fs.readFileSync(path.resolve(__dirname, '../cka-coverage.csv'), 'utf8').trim().split('\n').length - 1;
ok(badC.length === 0 && o.competencies.length === csvRows, 'the coverage view lists the ' + csvRows + ' competencies of cka-coverage.csv with existing tasks and lessons' + list(badC));
ok(uniq(o.errorGuide.map(e => e.id)) && o.errorGuide.every(e => has.has(e.l) && e.title && e.cause && e.fix && new RegExp(e.re, 'i')), 'every error entry compiles and names an existing lesson');
ok(o.incidents.every(i => i.url.startsWith('https://') && i.l.every(l => has.has(l))) && o.releaseNotes.every(r => r.url.startsWith('https://kubernetes.io/blog/')), 'incidents and release changes carry their source');
ok(uniq(o.docDrills.map(d => d[0])) && o.docDrills.every(d => d.length === 4 && !d[3].startsWith('/') && !d[3].startsWith('http')) && uniq(o.glossary.map(g => g[0])), 'documentation lookups and glossary terms are well formed');
// A learner's browser stores lesson ids, YAML indexes, mock task ids and question ids. What was once published must keep its place.
const saved = JSON.parse(fs.readFileSync(path.join(__dirname, 'saved-ids.json'), 'utf8')), lost = [];
for (const [id, title] of Object.entries(saved.lessons)) if (o.domains[id.split('-')[0]][4][id.split('-')[1]]?.[0] !== title) lost.push('lesson ' + id);
saved.yaml.forEach((n, i) => o.yamlNames[i] === n || lost.push('YAML ' + i)); saved.tasks.forEach((t, i) => o.examCases[i]?.[1] === t || lost.push('task ' + i));
for (const [id, x] of Object.entries(saved.questions)) if (!o.quizBank.some(q => q.id === id && q.l + ' ' + q.t === x)) lost.push('question ' + id);
for (const [id, l] of Object.entries(saved.evidence)) if (!o.evidenceCases.some(q => q.id === id && q.l === l)) lost.push('evidence ' + id);
saved.lookups.forEach(id => o.docDrills.some(d => d[0] === id) || lost.push('lookup ' + id));
ok(lost.length === 0, 'saved progress, edits, history and bookmarks still point at the same lesson, example, task and question' + list(lost));
// Offline: the service worker precaches every script and style the page loads.
const html = fs.readFileSync(D + 'index.html', 'utf8'), sw = fs.readFileSync(D + 'sw.js', 'utf8');
const cached = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const loaded = [...html.matchAll(/(?:<script src|rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]);
ok(loaded.every(f => cached.includes(f)) && cached.every(f => f === './' || fs.existsSync(D + f)), 'the service worker precaches every script and style, and only files that exist' + list(loaded.filter(f => !cached.includes(f))));
process.exit(bad ? 1 : 0);
