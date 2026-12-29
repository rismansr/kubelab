// Loads the data scripts of the page in a VM (no browser) and writes:
//   $OUT/yaml/*.yaml      every lesson manifest
//   $OUT/setup-all.sh     the app's own generated setup script for ALL tasks (fixed order)
//   $OUT/setup-20.sh      one realistic 20-task draw
//   $OUT/cleanup.sh       the app's own generated cleanup script
//   $OUT/lesson-setup/    each lesson's "Lab setup" and clean-up commands as scripts (<id>.setup.sh, <id>.cleanup.sh),
//                         api-only.txt (the ids that need no ssh), and the manifests inside them in yaml/lesson-*.yaml
//   $OUT/lesson-solution/ each lesson's worked solution: <id>.sh (steps for any kubectl terminal) and <id>.node.sh (steps on a node),
//                         <id>.answers (the yes/no answers the lesson shows for kubectl auth can-i),
//                         order.txt (lesson ids in course order)
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.resolve(__dirname, '../../dist') + '/', OUT = process.env.OUT || 'out';
const ctx = { crypto: require('crypto').webcrypto, console }; vm.createContext(ctx);
// every script the page loads, except the ones that need a browser
const BROWSER = ['local-edits.js', 'ux.js', 'lesson-guide.js', 'study.js', 'app.js'];
const files = [...fs.readFileSync(D + 'index.html', 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => !BROWSER.includes(f));
let src = files.map(f => fs.readFileSync(D + f, 'utf8')).join('\n');
src += '\n;globalThis.__out={domains,manifests,yamlNames,examCases,allocation,fixtureScript,cleanupScript,gradeScript,examNeedsNode,examChecks,lessonSetup,lessonGuides};';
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

// Lesson "Lab setup" blocks. <cp1-ip> style placeholders become a dummy address so the scripts can be linted.
const LS = OUT + '/lesson-setup'; fs.mkdirSync(LS, { recursive: true });
const apiOnly = [];
for (const [id, [, setup, clean]] of Object.entries(o.lessonSetup)) {
  const fix = t => t.replace(/<[a-z0-9]+-ip>/g, '10.0.0.1');
  fs.writeFileSync(`${LS}/${id}.setup.sh`, '#!/usr/bin/env bash\n# shellcheck disable=SC2164 # a learner pastes these into a shell, where cd || exit would close it\n' + fix(setup) + '\n');
  fs.writeFileSync(`${LS}/${id}.cleanup.sh`, '#!/usr/bin/env bash\n' + fix(clean) + '\n');
  if (setup.trim() && !/\bssh\b/.test(setup + clean)) apiOnly.push(id);
  let n = 0; // manifests inside heredocs (kubeadm and kustomize files are not Kubernetes objects the validator knows)
  for (const m of setup.matchAll(/<<'EOF'\n([\s\S]*?)\nEOF/g)) if (/^apiVersion: /m.test(m[1]) && !/^apiVersion: kubeadm\./m.test(m[1]) && /^kind: /m.test(m[1])) fs.writeFileSync(`${OUT}/yaml/lesson-${id}-${++n}.yaml`, m[1] + '\n');
}
fs.writeFileSync(LS + '/api-only.txt', apiOnly.join('\n') + '\n');

// Worked solutions. A step for "any kubectl terminal" runs in lesson-solution-check.sh; a step on a node is only parsed (bash -n).
const SOL = OUT + '/lesson-solution'; fs.mkdirSync(SOL, { recursive: true });
const order = o.domains.flatMap((d, g) => d[4].map((_, i) => g + '-' + i));
for (const id of order) {
  const part = here => o.lessonGuides[id].steps.filter(s => (s[0] === '') === here && s[2]).map(s => s[2]).join('\n') + '\n';
  fs.writeFileSync(`${SOL}/${id}.sh`, part(true));
  fs.writeFileSync(`${SOL}/${id}.node.sh`, part(false));
  // what "kubectl auth can-i" must answer, from the expected output shown in the lesson
  const answers = o.lessonGuides[id].steps.filter(s => s[2].startsWith('kubectl auth can-i') && s[3]).map(s => s[3]).join('\n');
  if (answers) fs.writeFileSync(`${SOL}/${id}.answers`, answers + '\n');
}
fs.writeFileSync(SOL + '/order.txt', order.join('\n') + '\n');
console.log('cases', o.examCases.length, 'manifests', o.manifests.length, 'draw', draw.length);
