// Last script: everything is defined, so read the address and draw the first page.
const baseTitle = document.title;
// saves, and a failed save shows the banner, so this waits until every script is loaded
if (state.contentLanguage !== 'en' && (Object.keys(state.edits).length || Object.keys(state.yaml).length)) {
  updateSavedDefaults(state, topics);
  save();
}
[page, lesson] = route();
if (lesson) openDomain(topicById.get(lesson).g);
buildNav();
storeBanner();
render();
resetNotice();
setInterval(tick, 500);
