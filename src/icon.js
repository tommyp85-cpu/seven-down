// Draws the app icons: node src/icon.js (needs Playwright and Chrome)
const { chromium } = require('playwright'), fs = require('fs');
const f = fs.readFileSync(__dirname + '/text.woff2').toString('base64');
const dot = (x, y, r, a, b, id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><circle cx="${x}" cy="${y + r * .09}" r="${r}" fill="#3a3d60" opacity=".12"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
const art = dot(50, 50, 45, '#ffcdc7', '#fba69d', 'a') + '<text x="50" y="68.5" text-anchor="middle" font-family="SDText" font-weight="800" font-size="53" fill="#98231c">7</text>';
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
 for (const [name, px, pad] of [['icon-180', 180, 14], ['icon-192', 192, 14], ['icon-512', 512, 14], ['icon-maskable', 512, 24]]) {
  const p = await b.newPage({ viewport: { width: px, height: px } }), k = 100 + pad * 2;
  await p.setContent(`<style>@font-face{font-family:SDText;font-weight:200 1000;src:url(data:font/woff2;base64,${f})}body{margin:0;background:radial-gradient(90% 80% at 0 0,#d5e7ff,transparent),radial-gradient(90% 80% at 100% 10%,#efdcff,transparent),radial-gradient(100% 70% at 60% 100%,#ffe6d6,transparent),#f8f8fd}svg{display:block}</style><svg width="${px}" height="${px}" viewBox="${-pad} ${-pad} ${k} ${k}">${art}</svg>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  await p.screenshot({ path: `${__dirname}/../${name}.png` }); }
 await b.close(); })();
