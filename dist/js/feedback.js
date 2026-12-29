// What KubeLab tells the learner outside the page itself: banner, header chips, copy buttons, the time-up cue, dates.

// ---- Banner under the header
function banner(html) {
  $('#banner').innerHTML = html ? '<div class="bn">' + html + '</div>' : '';
}
function storeBanner() {
  if (!store.ok)
    banner(
      '<p><strong>Progress cannot be saved in this browser.</strong> Storage is blocked or full, so what you do now is lost when you close this tab. Allow site data for this site, or export your progress before you leave.</p><button onclick="exportProgress()">Export progress</button>',
    );
  else if (store.damaged && !store.dismissed)
    banner(
      '<p><strong>Your saved data in this browser could not be read.</strong> KubeLab started empty and kept a copy of the damaged data.</p><button onclick="downloadRaw()">Download the damaged data</button><button onclick="store.dismissed=true;storeBanner()">Dismiss</button>',
    );
  else banner('');
}
function downloadRaw() {
  downloadText('kubelab-damaged-data.txt', store.raw);
}

// ---- Dates and ages (one format everywhere: 8 Dec 2026)
const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtStamp = d => fmtDate(d) + ', ' + new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const daysSince = ts => Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 864e5));
const ago = ts => {
  const n = daysSince(ts);
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago';
};
function hms(s) {
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    x = s % 60,
    p = n => String(n).padStart(2, '0');
  return h ? h + ':' + p(m) + ':' + p(x) : p(m) + ':' + p(x);
}

// ---- Timer cue: a short beep, a vibration and a banner, because a live region alone is silent for most people
let actx = null;
function primeAudio() {
  try {
    if (!actx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) actx = new C();
    }
    if (actx && actx.state === 'suspended') actx.resume();
  } catch (e) {}
}
function beep() {
  try {
    primeAudio();
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (!actx) return;
    const t = actx.currentTime;
    [0, 0.3, 0.6].forEach(d => {
      const o = actx.createOscillator(),
        g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      o.connect(g);
      g.connect(actx.destination);
      o.start(t + d);
      o.stop(t + d + 0.22);
    });
  } catch (e) {}
}
function timeUp(msg) {
  beep();
  announce(msg);
  if (store.ok && !store.damaged)
    banner('<p><strong>' + esc(msg) + '.</strong></p><button onclick="banner(\'\');document.title=baseTitle">Dismiss</button>');
  if (document.hidden) document.title = '⏰ ' + msg;
}

// ---- Header chips: a running mock or drill is visible on every page
function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}
function setChip(id, text) {
  const chip = $(id);
  if (text) setText(chip, text);
  chip.hidden = !text;
  return !!text;
}
function chips() {
  const left = end => {
      const s = secondsLeft(end);
      return s ? hms(s) : '';
    },
    sim = state.sim && (left(state.sim.end) || 'time is up'),
    exam = state.exam?.phase === 'active' && (left(state.exam.end) || 'time is up'),
    drill = state.timer.end && left(state.timer.end);
  const withLeft = t => (t === 'time is up' ? t : t + ' left');
  const shown = [
    setChip('#chipsim', sim && page !== P.mocks ? 'Quick mock · ' + withLeft(sim) : ''),
    setChip('#chipexam', exam && page !== P.fullMock ? 'Full exam · ' + withLeft(exam) : ''),
    setChip('#chiptimer', drill && page !== P.overview ? 'Drill · ' + drill : ''),
  ];
  const bar = $('#chipbar');
  bar.hidden = !shown.some(Boolean);
  document.documentElement.style.setProperty('--chips', bar.offsetHeight + 'px'); // bars that stick below it move down (style.css)
  if (sim) setText($('[data-clock=sim]'), sim);
  if (exam) setText($('[data-clock=exam]'), exam);
}

// ---- Copy
async function copyText(text, btn) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    (dlg.open ? dlg : document.body).appendChild(ta);
    ta.select();
    try {
      ok = document.execCommand('copy');
    } catch (_) {}
    ta.remove();
    btn.focus({ preventScroll: true });
  }
  btn.textContent = ok ? 'Copied' : 'Copy failed';
  announce(ok ? 'Copied to clipboard' : 'Copy failed. Select the text and copy it by hand.');
  clearTimeout(btn._t);
  btn._t = setTimeout(() => {
    btn.textContent = 'Copy';
  }, 1800);
}
// Every <pre> becomes a terminal block: a header that says where it runs, a Copy button, and the text.
function addCopy(root) {
  root.querySelectorAll('pre').forEach(pre => {
    if (pre.parentNode.classList.contains('codebox')) return;
    const box = document.createElement('div'),
      head = document.createElement('div'),
      label = document.createElement('span'),
      button = document.createElement('button');
    box.className = 'codebox' + (pre.classList.contains('output') ? ' is-output' : '');
    head.className = 'codehead';
    label.textContent = pre.dataset.host || 'Terminal';
    Object.assign(button, { type: 'button', className: 'copybtn', textContent: 'Copy', onclick: () => copyText(pre.textContent, button) });
    button.setAttribute('aria-label', 'Copy this code block');
    head.append(label, button);
    pre.before(box);
    box.append(head, pre);
  });
  markScrollable();
}
// A block wider than its box must take focus, or the keyboard cannot reach its end (Safari does not do this by itself)
function markScrollable() {
  document.querySelectorAll('.codebox > pre').forEach(pre => {
    if (pre.scrollWidth <= pre.clientWidth) {
      ['tabindex', 'role', 'aria-label'].forEach(a => pre.removeAttribute(a));
      return;
    }
    pre.tabIndex = 0;
    pre.setAttribute('role', 'group');
    pre.setAttribute('aria-label', 'Code, scrolls sideways');
  });
}
addEventListener('resize', markScrollable);
document.addEventListener('toggle', markScrollable, true); // blocks inside a closed <details> have no size yet
