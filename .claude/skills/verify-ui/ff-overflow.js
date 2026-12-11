// Firefox layout check: horizontal overflow and the Inter font for every page, 3 widths, 2 themes.
// Usage: BASE=http://localhost:8099 FIREFOX=/path/to/firefox NODE_PATH=/path/to/node_modules node ff-overflow.js
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE || 'http://localhost:8099';
const PAGES = ['overview', 'topics', 'commands', 'yaml', 'practice', 'exams', 'full-exam', 'how-it-works', 'lesson/0-0'];
const VPS = [[1440, 900], [1024, 768], [390, 844]];
(async () => {
  const b = await puppeteer.launch({ browser: 'firefox', executablePath: process.env.FIREFOX, headless: true, protocol: 'webDriverBiDi' });
  const bad = [];
  for (const theme of ['dark', 'light']) for (const [w, h] of VPS) {
    const p = await b.newPage(); await p.setViewport({ width: w, height: h });
    for (const hash of PAGES) {
      await p.goto(BASE + '/#' + hash, { waitUntil: 'load' });
      await p.evaluate(t => localStorage.setItem('kube.ui.theme', t), theme); await p.reload({ waitUntil: 'load' });
      await p.waitForSelector('#app h1, #app h2', { timeout: 8000 }).catch(() => {}); await new Promise(r => setTimeout(r, 300));
      const m = await p.evaluate(() => ({ ox: document.documentElement.scrollWidth - innerWidth, inter: document.fonts.check('16px Inter') }));
      if (m.ox > 0 || !m.inter) bad.push(`${theme} ${w}px #${hash}: overflow ${m.ox}px, Inter ${m.inter}`);
    }
    await p.close();
  }
  await b.close();
  console.log(bad.join('\n') || 'no horizontal overflow, Inter loaded everywhere');
  process.exitCode = bad.length ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
