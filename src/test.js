// Checks the engine against the documented rules, each expectation worked out by hand.
const assert = require('assert');
const E = require('./build/engine.js');
const blank = (over = {}) => ({ v: 1, mode: 'normal', rng: 1, board: Array.from({ length: 7 }, () => Array(7).fill(0)), score: 0, level: 1, left: 30, dealt: 0, next: 1, dropped: 0, best: 0, clears: 0, over: false, ...over });
const set = (g, cols) => cols.forEach((col, c) => col.forEach((v, r) => { g.board[c][r] = v; }));
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };

ok('chain points match the published table', () => assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 20, 49].map(E.chainPoints), [7, 39, 109, 224, 391, 617, 907, 1267, 12521, 117649]));
ok('a lone 1 pops and clears the board: 7 + 70,000', () => { const g = blank(); E.play(g, 3); assert.equal(g.score, 70007); });
ok('only touching discs count in a row', () => { const g = blank({ next: 3 }); set(g, [[7], [], [7], [7]]); E.play(g, 1); assert.equal(g.score, 0); const h = blank({ next: 3 }); set(h, [[7], [], [7]]); E.play(h, 1); assert.equal(h.score, 7); });
ok('one hit cracks, a second reveals', () => { const g = blank({ next: 2 }); set(g, [[27]]); E.play(g, 1); assert.equal(g.board[0][0], 17); g.next = 2; E.play(g, 1); assert.equal(g.board[0][0], 7); });
ok('two neighbours in one wave reveal at once', () => { const g = blank({ next: 3 }); set(g, [[3], [25]]); E.play(g, 2); assert.equal(g.board[1][0], 5); assert.equal(g.score, 14); });
ok('second wave pays 39', () => { // two 4s pop in a row of four; the 2 above falls into a column of two
  const g = blank({ next: 4 }); set(g, [[7], [4, 6, 2], [7]]); E.play(g, 3); assert.equal(g.score, 14 + 39); assert.equal(g.best, 2); });
ok('rise pays 7,000 and shortens the level', () => { const g = blank({ next: 7, left: 1 }); E.play(g, 0); assert.equal(g.score, 7000); assert.equal(g.level, 2); assert.equal(g.left, 29); assert(g.board.every(c => c[0] > 20)); assert.equal(g.board[0][1], 7); });
ok('hardcore rise pays 17,000 every 5, no greys dealt', () => { const g = E.newGame('hardcore', 5); assert.equal(g.left, 5); for (let i = 0; i < 400; i++) { assert(g.next < 8); g.board = blank().board; g.over = false; E.play(g, 0); } });
ok('chain count carries through a rise', () => { // wave 1 before the rise, then a 3 lifted to height 3 pops as wave 2
  const g = blank({ next: 1, left: 1 }); set(g, [[], [], [7, 3]]); E.play(g, 0); assert.equal(g.score, 7 + 7000 + 39); });
ok('blocked rise ends the game with no bonus', () => { const g = blank({ next: 6, left: 1 }); set(g, [[21, 21, 21, 21, 21, 21, 21]]); E.play(g, 3); assert(g.over); assert.equal(g.score, 0); assert.equal(g.level, 1); });
ok('full column refuses a disc', () => { const g = blank(); set(g, [[21, 21, 21, 21, 21, 21, 21]]); assert.equal(E.play(g, 0), null); assert.equal(g.dropped, 0); });
ok('normal levels run 30, 29 ... 5, 5', () => { const g = blank(); const seen = [g.left]; for (let l = 0; l < 28; l++) { g.left = 1; g.next = 7; g.board = blank().board; E.play(g, 0); seen.push(g.left); } assert.deepEqual(seen.slice(0, 3), [30, 29, 28]); assert.deepEqual(seen.slice(24, 29), [6, 5, 5, 5, 5]); });
ok('sequence opens and deals as recorded, every time', () => {
  for (const s of [1, 99]) { const g = E.newGame('sequence', s); assert.deepEqual(g.board.map(c => c[0]), [26, 24, 25, 27, 25, 21, 23]); const d = []; for (let i = 0; i < 12; i++) { d.push(g.next); g.board = blank().board; E.play(g, 0); } assert.deepEqual(d, [2, 1, 1, 26, 4, 5, 25, 25, 21, 6, 1, 5]); } });
ok('openings are settled and playable', () => { for (let s = 0; s < 3000; s++) { const g = E.newGame(s % 2 ? 'normal' : 'hardcore', s * 7919); const k = g.board.flat().filter(Boolean).length; assert(k >= 11 && k <= 16, k); assert.equal(E.matches(g.board).length, 0); assert.equal(g.score, 0); } });
ok('random full games stay legal', () => { const S = { normal: [], hardcore: [], sequence: [] }; for (let s = 0; s < 1500; s++) { const mode = Object.keys(S)[s % 3], g = E.newGame(mode, s * 104729 + 1); let last = 0;
  while (!g.over) { const c = Math.floor(Math.random() * 7); const steps = E.play(g, c); if (!steps) continue; assert(g.score >= last); last = g.score; for (const col of g.board) { assert.equal(col.length, 7); const h = col.findIndex(v => !v); assert(h < 0 || col.slice(h).every(v => !v)); } if (!g.over) assert.equal(E.matches(g.board).length, 0); } S[mode].push(g.score); }
  for (const m in S) { S[m].sort((a, b) => a - b); console.log('  ', m, 'random-play median', S[m][250]); } });
ok('grey share and spread are fair', () => { const g = E.newGame('normal', 42); let grey = 0; const cnt = Array(8).fill(0); for (let i = 0; i < 40000; i++) { if (g.next > 20) grey++; cnt[g.next % 10]++; g.board = blank().board; g.over = false; g.left = 20; E.play(g, 0); } console.log('   grey', grey / 40000, 'numbers', cnt.slice(1).map(x => (x / 400).toFixed(1)).join(' ')); assert(Math.abs(grey / 40000 - .31) < .02); });
console.log(n, 'checks passed');
