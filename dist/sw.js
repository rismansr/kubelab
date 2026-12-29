// Offline support. Network first: an online visit always gets the current files, so a deploy needs no cache version bump and no
// reload prompt, and a running mock exam is never swapped under the learner. The cache answers only when the network cannot.
const CACHE = 'kubelab-v1';
const FILES = ['./', 'style.css', 'data.js', 'extra.js', 'topics-more.js', 'exam.js', 'exam-extra.js', 'local-edits.js', 'concepts.js',
  'ux.js', 'quiz-data.js', 'debrief-data.js', 'evidence-data.js', 'library-data.js', 'study.js', 'app.js',
  'guides/cluster.js', 'guides/workloads.js', 'guides/networking.js', 'guides/storage.js', 'guides/troubleshooting.js', 'lesson-guide.js',
  'fonts/inter-latin-wght.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kubelab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.status === 200 && !res.redirected) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); }
    return res;
  }).catch(async () => (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await caches.match('./')) || Response.error()));
});
