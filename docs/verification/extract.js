// Loads dist/data.js, extra.js, exam.js in a VM (no browser) and writes:
//   $OUT/yaml/*.yaml      every lesson manifest
//   $OUT/setup-all.sh     the app's own generated setup script for ALL 25 tasks (fixed order)
//   $OUT/setup-20.sh      one realistic 20-task draw
//   $OUT/cleanup.sh       the app's own generated cleanup script
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.resolve(__dirname, '../../dist') + '/', OUT = process.env.OUT || 'out';
const ctx = { crypto: require('crypto').webcrypto, console }; vm.createContext(ctx);
let src = ["data.js","extra.js","topics-more.js","exam.js","exam-extra.js"].map(f => fs.readFileSync(D + f, 'utf8')).join('\n');
src += '\n;globalThis.__out={domains,manifests,yamlNames,examCases,allocation,fixtureScript,cleanupScript,gradeScript,examNeedsNode,examChecks};';
vm.runInContext(src, ctx);
const o = ctx.__out; fs.mkdirSync(OUT + '/yaml', { recursive: true });
o.manifests.forEach((m, i) => fs.writeFileSync(`${OUT}/yaml/${String(i).padStart(2, '0')}-${o.yamlNames[i].replace(/\W+/g, '_')}.yaml`, m + '\n'));
const all = [...Array(o.examCases.length).keys()];
const full = { key: 'cka-test0001', order: all, nodes: true };
fs.writeFileSync(OUT + '/setup-all.sh', o.fixtureScript(full));
fs.writeFileSync(OUT + '/check-all.sh', o.gradeScript(full));
const draw = o.allocation.flatMap((c, g) => all.filter(i => o.examCases[i][0] === g && !o.examNeedsNode(o.examCases[i][1])).slice(0, c));
const small = { key: 'cka-test0002', order: draw };
fs.writeFileSync(OUT + '/setup-20.sh', o.fixtureScript(small));
fs.writeFileSync(OUT + '/check-20.sh', o.gradeScript(small));
fs.writeFileSync(OUT + '/cleanup.sh', '#!/usr/bin/env bash\n' + o.cleanupScript(full) + '\n');
console.log('cases', o.examCases.length, 'manifests', o.manifests.length, 'draw', draw.length);
