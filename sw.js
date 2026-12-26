// Offline copy of the game. Tries for a fresh page first, and falls back to the saved one.
// Other apps live on the same web address, so this only ever touches caches starting "seven-down-".
const CACHE = 'seven-down-d90ff91303';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('seven-down-') && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
async function page(req) {
  const c = await caches.open(CACHE), old = await c.match('./');
  const fresh = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put('./', r.clone()); return r; });
  if (!old) return fresh;
  fresh.catch(() => {});
  return Promise.race([fresh.then(r => r.ok ? r : old).catch(() => old), new Promise(r => setTimeout(r, 2500, old))]);
}
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(page(e.request));
  else e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});
