"use strict";
// ---------- Strategies: (earlier draws, date to pick for, options) -> ticket ----------
function random(seed) {                     // repeatable random numbers
  let a = 2166136261;
  for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const lastN = (list, n) => n ? list.slice(-n) : list;
const sum = a => a.reduce((x, y) => x + y, 0);

// For every number: times drawn inside the window, and draws since it last appeared.
function tally(past, top, win, get) {
  const out = [];
  for (let n = 1; n <= top; n++) out.push({n, hits: 0, gap: past.length});
  const from = win ? past.length - win : 0;
  past.forEach((d, i) => { for (const n of get(d)) { const s = out[n - 1]; s.gap = past.length - 1 - i; if (i >= from) s.hits++; } });
  return out;
}
const order = {
  hot: (a, b) => b.hits - a.hits || a.gap - b.gap || a.n - b.n,
  overdue: (a, b) => b.gap - a.gap || a.hits - b.hits || a.n - b.n
};
function weighted(stats, strategy, k, rnd) {
  const pool = stats.map(s => ({n: s.n, w: (strategy === "hot" ? s.hits : s.gap) + 1})), out = [];
  while (out.length < k) {
    let r = rnd() * sum(pool.map(p => p.w)), i = 0;
    while (i < pool.length - 1 && (r -= pool[i].w) >= 0) i++;
    out.push(pool.splice(i, 1)[0].n);
  }
  return out;
}
function sumRange(past, win) {
  const s = lastN(past, win).map(d => sum(d.whites)).sort((a, b) => a - b);
  return s.length ? [s[Math.floor(.15 * (s.length - 1))], s[Math.ceil(.85 * (s.length - 1))]] : [15, 340];
}
function balancedWhites(range, rnd) {
  let w;
  for (let tries = 0; tries < 5000; tries++) {
    const set = new Set();
    while (set.size < 5) set.add(1 + Math.floor(rnd() * 70));
    w = [...set];
    const odd = w.filter(n => n % 2).length, low = w.filter(n => n <= 35).length, s = sum(w);
    if ((odd === 2 || odd === 3) && (low === 2 || low === 3) && s >= range[0] && s <= range[1]) break;
  }
  return w;
}
function prepare(past, date, strategy, win) {
  const top = megaTop(date);
  if (strategy === "balanced") return {top, range: sumRange(past, win)};
  const era = past.filter(d => megaTop(d.date) === top);
  return {top, whites: tally(past, 70, win, d => d.whites), megas: tally(era, top, win, d => [d.mega])};
}
function pick(prep, strategy, rnd, ranked) {
  let whites, mega;
  if (strategy === "balanced") {
    whites = balancedWhites(prep.range, rnd);
    mega = 1 + Math.floor(rnd() * prep.top);
  } else if (ranked) {
    whites = [...prep.whites].sort(order[strategy]).slice(0, 5).map(s => s.n);
    mega = [...prep.megas].sort(order[strategy])[0].n;
  } else {
    whites = weighted(prep.whites, strategy, 5, rnd);
    mega = weighted(prep.megas, strategy, 1, rnd)[0];
  }
  return {whites: whites.sort((a, b) => a - b), mega};
}
function makeTickets(past, date, strategy, win, count, seed) {
  const prep = prepare(past, date, strategy, win), rnd = random(seed), out = [], seen = new Set();
  while (out.length < count) {
    const t = pick(prep, strategy, rnd, out.length === 0), key = t.whites + "|" + t.mega;
    if (!seen.has(key)) { seen.add(key); out.push(t); }
  }
  return {prep, tickets: out};
}
