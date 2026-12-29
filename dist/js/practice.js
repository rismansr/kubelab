// Practice lab: how to build the cluster and the exam tips (examGuide, extra.js), and all hands-on tasks on one page.
let practiceTab = 'setup';
function practicePage() {
  const tabs = tabBar(
    [
      ['setup', 'Set up the lab'],
      ['tasks', 'Tasks by domain'],
    ],
    practiceTab,
    'setPracticeTab',
    'Practice lab sections',
    'ptab-',
  );
  return tabs + (practiceTab === 'setup' ? clusterState() + examGuide : allTasks());
}
function setPracticeTab(tab) {
  practiceTab = tab;
  render();
  $('#ptab-' + tab).focus();
}
function clusterState() {
  return `<div class="callout labstate" role="group" aria-label="Practice cluster status">${
    labReady()
      ? '<strong>You marked your cluster as ready.</strong> Lessons show a small “Needs cluster” tag and no setup note. <div class="tools"><button class="quiet" onclick="setLab(false)">Not ready yet</button></div>'
      : '<strong>Is your cluster up?</strong> When the build below is done, confirm it. The setup note then leaves every lesson. <div class="tools"><button class="primary" onclick="setLab(true)">My cluster is ready</button></div>'
  }</div>`;
}
function allTasks() {
  const task = t => `<button class="listbtn" onclick="topic('${t.id}')"><strong>${esc(data(t)[0])}</strong><span>${esc(data(t)[4])}</span></button>`;
  return (
    '<p class="sub">Each task is the hands-on part of a lesson. Pick one, then work in your lab cluster.</p>' +
    domains
      .map(([name], g) => {
        const list = inDomain(g);
        return `<section class="panel"><h2 data-toc="1" data-note="${list.length} tasks">${esc(name)}</h2>${list.map(task).join('')}</section>`;
      })
      .join('')
  );
}
