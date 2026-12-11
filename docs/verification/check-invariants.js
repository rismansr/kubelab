// Structural guarantees that must hold for every commit. Usage: node check-invariants.js   (exit 1 on failure)
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.resolve(__dirname, '../../dist') + '/';
const ctx = { crypto: require('crypto').webcrypto, console }; vm.createContext(ctx);
vm.runInContext(['data.js', 'extra.js', 'topics-more.js', 'exam.js', 'exam-extra.js', 'concepts.js'].map(f => fs.readFileSync(D + f, 'utf8')).join('\n') +
  ';globalThis.o={concepts,conceptParts,conceptObjects,conceptFlows,domains,examCases,examChecks,examMeta,allocation,examNeedsNode,targetVersion,manifests,yamlNames,yamlNotes}', ctx);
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
process.exit(bad ? 1 : 0);
