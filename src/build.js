// Builds everything: node src/build.js
//   src/build/engine.js   the rules on their own, for src/test.js
//   src/build/claude.html the version that runs inside Claude
//   index.html, sw.js, manifest.webmanifest   the installable version, in the folder above
const fs = require('fs'), out = __dirname + '/../';
const read = f => fs.readFileSync(__dirname + '/' + f);
const seq = JSON.parse(read('sequence.json'));
const engine = read('engine.js').toString().replace('__ROWS__', seq.rows.join(' ')).replace('__DISCS__', seq.d.slice(0, 680));
fs.mkdirSync(__dirname + '/build', { recursive: true });
fs.writeFileSync(__dirname + '/build/engine.js', engine);
let p = read('page.html').toString()
  .replace('__HEAD__', () => read('head.woff2').toString('base64'))
  .replace('__TEXT__', () => read('text.woff2').toString('base64'))
  .replace('/*__ENGINE__*/', () => engine.replace(/\nif \(typeof module[^\n]*\n?/, '\n'));
fs.writeFileSync(__dirname + '/build/claude.html', p);
const version = require('crypto').createHash('sha256').update(p + read('build.js')).digest('hex').slice(0, 10);
const swap = (a, b) => { if (p.split(a).length !== 2) throw Error('expected once: ' + a.slice(0, 60)); p = p.replace(a, () => b); };
p = p.replace(/<meta name="claude:search"[^>]*>\n/, '');
swap('<title>Seven Down</title>', `<title>Seven Down</title>
<meta name="description" content="A number-dropping puzzle. Match the count, set off chains, keep the board open.">
<meta name="theme-color" content="#32143a">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Seven Down">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">`);
swap('<small style="margin-top:12px">Your game is saved after every drop.</small>', '<small style="margin-top:12px">Your game is saved on this phone after every drop.</small>');
swap('</body>', `<script>
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
</script>
</body>`);
fs.writeFileSync(out + 'index.html', p);
fs.writeFileSync(out + 'manifest.webmanifest', JSON.stringify({
  id: '/seven-down/', name: 'Seven Down', short_name: 'Seven Down', description: 'A number-dropping puzzle.', start_url: './', scope: './',
  display: 'standalone', orientation: 'portrait', background_color: '#32143a', theme_color: '#32143a',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 2) + '\n');
fs.writeFileSync(out + 'sw.js', `// Offline copy of the game. Tries for a fresh page first, and falls back to the saved one.
// Other apps live on the same web address, so this only ever touches caches starting "seven-down-".
const CACHE = 'seven-down-${version}';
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
`);
console.log('built', version, p.length);
