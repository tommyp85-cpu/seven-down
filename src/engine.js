// Seven Down rules engine. No DOM in here, so it can be tested on its own.
// A cell is 0 (empty), 1-7 (numbered), 11-17 (cracked grey), 21-27 (solid grey).
// board[col][row], row 0 at the bottom.
//
// The Sequence mode discs and rows below were recorded from play by Daniel Walton
// (github.com/dwalton76/Drop7-Sequence-Mode), MIT License, Copyright (c) 2019 Daniel Walton.
const SEQ_ROWS = '__ROWS__'.split(' ');
const SEQ_DISCS = '__DISCS__';

const N = 7;
const MODES = {
  normal:   { name: 'Normal',   grey: 0.31, bonus: 7000,  drops: l => Math.max(5, 31 - l) },
  hardcore: { name: 'Hardcore', grey: 0,    bonus: 17000, drops: () => 5 },
  sequence: { name: 'Sequence', grey: 0.31, bonus: 7000,  drops: l => Math.max(5, 31 - l) },
};
const CLEAR_BONUS = 70000;
const chainPoints = d => Math.floor(7 * Math.pow(d, 2.5) + 1e-9);
const isNum = v => v > 0 && v < 10;
const isGrey = v => v > 10;

// Small seeded generator whose whole state is one saved number.
function rnd(g) {
  g.rng = (g.rng + 0x6D2B79F5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rnd7 = g => 1 + Math.floor(rnd(g) * 7);

function dealDisc(g) {
  const i = g.dealt++;
  if (g.mode === 'sequence' && i < SEQ_DISCS.length) {
    const c = SEQ_DISCS[i];
    return c > '9' ? 21 + 'abcdefg'.indexOf(c) : +c;
  }
  const grey = rnd(g) < MODES[g.mode].grey;
  return (grey ? 20 : 0) + rnd7(g);
}
function dealRow(g, level) {
  if (g.mode === 'sequence' && level <= SEQ_ROWS.length) return [...SEQ_ROWS[level - 1]].map(c => 20 + +c);
  return Array.from({ length: N }, () => 20 + rnd7(g));
}

const height = (b, c) => { let h = 0; while (h < N && b[c][h]) h++; return h; };
const isFull = b => b.every(col => col[N - 1]);
const isEmpty = b => b.every(col => !col[0]);

function matches(b) {
  const out = [];
  const h = b.map((_, c) => height(b, c));
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N;) {
      if (!b[c][r]) { c++; continue; }
      let e = c; while (e < N && b[e][r]) e++;
      for (let x = c; x < e; x++) {
        const v = b[x][r];
        if (isNum(v) && (v === e - c || v === h[x])) out.push({ c: x, r, v, row: v === e - c ? [c, e - 1] : null, col: v === h[x] ? h[x] : 0 });
      }
      c = e;
    }
  }
  return out;
}

// One wave: every match goes at once, each hitting the greys beside it, then everything falls.
function wave(b, m) {
  const cracks = [];
  for (const { c, r } of m) {
    for (const [x, y] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
      if (x < 0 || x >= N || y < 0 || y >= N || !isGrey(b[x][y])) continue;
      b[x][y] -= 10;
      const seen = cracks.find(k => k.c === x && k.r === y);
      if (seen) seen.v = b[x][y]; else cracks.push({ c: x, r: y, v: b[x][y] });
    }
  }
  for (const { c, r } of m) b[c][r] = 0;
  const falls = [];
  for (let c = 0; c < N; c++) {
    let w = 0;
    for (let r = 0; r < N; r++) {
      if (!b[c][r]) continue;
      if (w !== r) { falls.push({ c, from: r, to: w }); b[c][w] = b[c][r]; b[c][r] = 0; }
      w++;
    }
  }
  return { cracks, falls };
}

function newGame(mode, seed, opening = 'scatter') {
  const g = { v: 1, mode, seed, rng: seed >>> 0, board: Array.from({ length: N }, () => Array(N).fill(0)),
    score: 0, level: 1, left: MODES[mode].drops(1), dealt: 0, next: 0, dropped: 0, best: 0, clears: 0, over: false };
  if (mode === 'sequence') { g.rng = 7; opening = 'row'; }
  if (opening === 'row') dealRow(g, 1).forEach((v, c) => { g.board[c][0] = v; });
  else {
    const want = 11 + Math.floor(rnd(g) * 6);
    for (let tries = 0, n = 0; tries < 400 && n < want; tries++) {
      const c = Math.floor(rnd(g) * N), h = height(g.board, c);
      if (h >= 4) continue;
      g.board[c][h] = (rnd(g) < 0.31 ? 20 : 0) + rnd7(g);
      for (let m; (m = matches(g.board)).length;) wave(g.board, m);
      n = g.board.flat().filter(Boolean).length;
    }
  }
  g.next = dealDisc(g);
  return g;
}

// Plays one disc. Changes g and returns the steps for the screen to act out, or null if the column is full.
function play(g, c) {
  if (g.over || height(g.board, c) >= N) return null;
  const b = g.board, steps = [];
  const r = height(b, c);
  b[c][r] = g.next;
  steps.push({ t: 'drop', c, r, v: g.next });
  g.dropped++; g.left--;
  let depth = 0;
  const cascade = () => {
    for (let m; (m = matches(b)).length;) {
      depth++;
      const each = chainPoints(depth);
      g.score += each * m.length;
      g.best = Math.max(g.best, depth);
      const w = wave(b, m);
      steps.push({ t: 'wave', depth, each, m, ...w, score: g.score });
      if (isEmpty(b)) { g.score += CLEAR_BONUS; g.clears++; steps.push({ t: 'clear', pts: CLEAR_BONUS, score: g.score }); }
    }
  };
  cascade();
  if (g.left === 0) {
    const row = dealRow(g, g.level + 1);
    if (b.some(col => col[N - 1])) {
      g.over = true;
      steps.push({ t: 'burst', row }, { t: 'over', why: 'rise' });
      return steps;
    }
    for (let x = 0; x < N; x++) { b[x].pop(); b[x].unshift(row[x]); }
    g.level++;
    g.score += MODES[g.mode].bonus;
    g.left = MODES[g.mode].drops(g.level);
    steps.push({ t: 'rise', row, level: g.level, pts: MODES[g.mode].bonus, left: g.left, score: g.score });
    cascade(); // the chain count carries on through a rise
  }
  if (isFull(b)) { g.over = true; steps.push({ t: 'over', why: 'full' }); return steps; }
  g.next = dealDisc(g);
  steps.push({ t: 'next', v: g.next });
  return steps;
}
if (typeof module !== 'undefined') module.exports = { newGame, play, matches, chainPoints, height, SEQ_DISCS, SEQ_ROWS };
