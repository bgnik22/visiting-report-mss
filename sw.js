/* Service worker Visiting Report MSS.
   Saat ada internet, file diambil dari server supaya versi terbaru yang dipakai, lalu salinannya disimpan.
   Saat tidak ada internet, atau server tidak menjawab dalam 4 detik (sinyal lemah di lokasi customer),
   salinan terakhir yang dibuka. */
const CACHE = 'visiting-report-v1';
const FILES = ['VisitingReport.html', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const TIMEOUT = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromNet(req) {
  /* no-cache: selalu tanya server dulu, supaya file yang baru diunggah langsung terpakai. */
  return fetch(req.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.url, copy)); }
    return res;
  });
}

function fromCache(req) {
  return caches.match(req.url, { ignoreSearch: true })
    .then(hit => hit || (req.mode === 'navigate' ? caches.match('VisitingReport.html') : undefined));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const net = fromNet(req);
  e.waitUntil(net.then(() => {}, () => {}));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const give = res => { if (!done) { done = true; resolve(res); } };
    const timer = setTimeout(() => { fromCache(req).then(hit => { if (hit) give(hit); }); }, TIMEOUT);
    net.then(res => { clearTimeout(timer); give(res); })
       .catch(() => { clearTimeout(timer); fromCache(req).then(hit => give(hit || Response.error())); });
  }));
});
