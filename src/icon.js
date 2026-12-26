const { chromium } = require('playwright');
const chip = `<circle cx="50" cy="53" r="45" fill="#1c0a22"/><circle cx="50" cy="48" r="45" fill="#dca212"/><g fill="#fff">${Array.from({ length: 7 }, (_, i) => `<rect x="44.5" y="4" width="11" height="13" rx="2.5" transform="rotate(${i * 360 / 7} 50 48)"/>`).join('')}</g><circle cx="50" cy="48" r="31.5" fill="#ffd23f"/><text x="49" y="65.5" text-anchor="middle" font-family="SDHead" font-size="49" fill="#2a1230">7</text>`;
const f = require('fs').readFileSync(__dirname + '/head.woff2').toString('base64');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 for (const [name, px, pad] of [['icon-180', 180, 9], ['icon-192', 192, 9], ['icon-512', 512, 9], ['icon-maskable', 512, 19]]) {
  const p = await b.newPage({ viewport: { width: px, height: px } }), k = 100 + pad * 2;
  await p.setContent(`<style>@font-face{font-family:SDHead;src:url(data:font/woff2;base64,${f})}body{margin:0;background:#4a2456}svg{display:block}</style><svg width="${px}" height="${px}" viewBox="${-pad} ${-pad - 1} ${k} ${k}">${chip}</svg>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  await p.screenshot({ path: `${__dirname}/../${name}.png` }); }
 await b.close(); })();
