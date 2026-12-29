// Last script: everything is defined, so read the address and draw the first page.
const baseTitle = document.title;
[page, lesson] = route();
if (lesson) openDomain(topicById.get(lesson).g);
buildNav();
storeBanner();
render();
resetNotice();
setInterval(tick, 500);
