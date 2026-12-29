// Today: the question and lab task of the day, reviews that are due, tasks missed in mocks, and installing the app.
function hashStr(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
const todaysQuestion = () => quizBank[hashStr('q' + dayKey()) % quizBank.length];
function todaysLesson() {
  const open = topics.filter(t => lvl(t) < 2),
    pool = open.length ? open : topics;
  return pool[hashStr('l' + dayKey()) % pool.length];
}
function answerToday() {
  go(P.quiz);
  startRun('questions', [todaysQuestion().id]);
}
function reviewDue() {
  quizDom = -1;
  go(P.quiz);
  startRun('questions', dueIds().slice(0, 10));
}
function todayPanel() {
  const { cards, days } = loadQuiz(),
    n = streak(days),
    question = todaysQuestion(),
    lab = todaysLesson(),
    due = dueIds().length;
  const streakLine = n
    ? `${n}-day study streak${days.includes(dayKey()) ? '.' : '. Study today to keep it.'}`
    : 'Answer a question or finish a lesson to start a streak.';
  // no debriefs while a full mock is running: they hold the solutions
  const missed = state.exam?.phase === 'active' ? [] : [...taskRecord().values()].filter(r => !r.last).slice(0, 3);
  return `<section class="panel today"><h2>Today</h2><p class="sub">${streakLine}</p>${rowButton('Question of the day' + (cards[question.id]?.seen === dayKey() ? ' (done)' : ''), 'answerToday()')}${rowButton('Lab task: ' + esc(data(lab)[0]), `topic('${lab.id}')`)}${
    due ? rowButton(`${due} ${due === 1 ? 'question' : 'questions'} due for review`, 'reviewDue()') : ''
  }${missed.length ? '<h3>Missed in your mocks</h3>' + missed.map(r => rowButton(esc(examCases[r.id][1]), `showDebrief(${r.id})`)).join('') : ''}${rowButton('Install as an app', 'installApp()', { mark: '↓', attrs: 'id="installbtn"' + (installEvent ? '' : ' hidden') })}</section>`;
}
// Another tab changed the quiz store: repaint the page that shows it.
window.addEventListener('storage', e => {
  if (e.key === QKEY && page === P.overview && !lesson) render();
});

// ---- Install and offline. The service worker fetches from the network first, so an online visit is always current.
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
  const b = $('#installbtn');
  if (b) b.hidden = false;
});
function installApp() {
  if (!installEvent) return;
  installEvent.prompt();
  installEvent = null;
  $('#installbtn').hidden = true;
}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
