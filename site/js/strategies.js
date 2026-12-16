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
// Random numbers without repeats; a higher "hits" or "gap" makes a number more likely.
function weighted(stats, key, k, rnd) {
  const pool = stats.map(s => ({n: s.n, w: s[key] + 1})), out = [];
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
function fiveFrom(left, rnd) {               // five different numbers that are still in the pool
  const set = new Set();
  while (set.size < 5) { const n = 1 + Math.floor(rnd() * 70); if (left.has(n)) set.add(n); }
  return [...set];
}
function balancedWhites(range, left, rnd) {
  let w;
  const lows = [...left].filter(n => n <= 35).length;
  const tries = lows < 2 || left.size - lows < 2 ? 1 : 5000;      // filters can make the mix impossible
  for (let i = 0; i < tries; i++) {
    w = fiveFrom(left, rnd);
    const odd = w.filter(n => n % 2).length, low = w.filter(n => n <= 35).length, s = sum(w);
    if ((odd === 2 || odd === 3) && (low === 2 || low === 3) && s >= range[0] && s <= range[1]) break;
  }
  return w;
}
// Many people play birthdays and neat patterns. Avoiding them does not change the chance
// of winning, but makes it less likely that a jackpot is shared.
function unpopularWhites(left, rnd) {
  for (let tries = 1; ; tries++) {
    const w = fiveFrom(left, rnd).sort((a, b) => a - b), steps = w.slice(1).map((n, i) => n - w[i]);
    const digits = w.map(n => w.filter(m => m % 10 === n % 10).length);
    if (w[1] > 31 && !steps.includes(1) && new Set(steps).size > 1 && Math.max(...digits) <= 2 || tries === 5000) return w;
  }
}
const RANDOM_ONLY = ["balanced", "unpopular", "spread"];      // no fixed first ticket
const NO_WINDOW = ["overdue", "unpopular", "spread"];         // "History to use" makes no difference

// Two pools, because white balls and the Mega Ball are drawn separately: the strategy's best
// 20 white balls and best 8 Mega Balls. Filters then remove some, and tickets use the rest.
const POOL = 20, MEGA_POOL = 8, MIX_HOT = 12;                      // the mix pool holds 12 hot and 8 overdue numbers
const best = (stats, by, k) => [...stats].sort(order[by]).slice(0, k);

function prepare(past, date, strategy, win, filters = []) {
  const top = megaTop(date), prep = {top};
  let main, extra = [], megas;
  if (RANDOM_ONLY.includes(strategy)) {             // these pick from all 70 numbers
    main = Array.from({length: 70}, (x, i) => ({n: i + 1}));
    megas = Array.from({length: top}, (x, i) => ({n: i + 1}));
    if (strategy === "balanced") prep.range = sumRange(past, win);
  } else {
    const era = past.filter(d => megaTop(d.date) === top);
    prep.whites = tally(past, 70, win, d => d.whites);
    prep.megas = tally(era, top, win, d => [d.mega]);
    megas = best(prep.megas, strategy === "overdue" ? "overdue" : "hot", MEGA_POOL);
    if (strategy === "mix") {
      main = best(prep.whites, "hot", MIX_HOT);
      extra = best(prep.whites.filter(s => !main.includes(s)), "overdue", POOL - MIX_HOT);
    } else main = best(prep.whites, strategy, POOL);
  }
  prep.pool = [...main, ...extra].map(s => s.n);
  prep.removed = removedBy(prep.pool, past, filters, "whites");
  prep.left = new Set(prep.pool.filter(n => !prep.removed.has(n)));
  prep.main = main.filter(s => prep.left.has(s.n));
  prep.extra = extra.filter(s => prep.left.has(s.n));
  prep.megaPool = megas.map(s => s.n);
  prep.megaRemoved = removedBy(prep.megaPool, past, filters, "mega");
  prep.megaLeft = megas.filter(s => !prep.megaRemoved.has(s.n));
  return prep;
}
function pick(prep, strategy, rnd, ranked) {
  if (RANDOM_ONLY.includes(strategy)) {
    const w = strategy === "balanced" ? balancedWhites(prep.range, prep.left, rnd)
      : strategy === "spread" ? fiveFrom(prep.left, rnd) : unpopularWhites(prep.left, rnd);
    return {whites: w.sort((a, b) => a - b), mega: prep.megaLeft[Math.floor(rnd() * prep.megaLeft.length)].n};
  }
  // "main", "extra" and "megaLeft" are already in ranked order
  const take = (list, by, k) => ranked ? list.slice(0, k).map(s => s.n) : weighted(list, by === "hot" ? "hits" : "gap", k, rnd);
  const by = strategy === "overdue" ? "overdue" : "hot";
  const parts = strategy === "mix" ? {hot: take(prep.main, "hot", 3), overdue: take(prep.extra, "overdue", 2)} : null;
  const whites = parts ? [...parts.hot, ...parts.overdue] : take(prep.main, by, 5);
  return {whites: whites.sort((a, b) => a - b), mega: take(prep.megaLeft, by, 1)[0], parts};
}
// Filters can leave too few numbers for a ticket.
function enough(prep, strategy) {
  if (!prep.megaLeft.length) return false;
  return strategy === "mix" ? prep.main.length >= 3 && prep.extra.length >= 2 : prep.left.size >= 5;
}
// Every ticket gets its own Mega Ball while the pool has unused ones, because tickets that share
// a Mega Ball win or lose together. "Spread" also never repeats a white ball while enough are left.
function makeTickets(past, date, strategy, win, count, seed, filters) {
  const prep = prepare(past, date, strategy, win, filters), rnd = random(seed), out = [], seen = new Set();
  const usedWhites = new Set(), usedMegas = new Set();
  if (!enough(prep, strategy)) return {prep, tickets: out};
  for (let tries = 0; out.length < count && tries < 500; tries++) {
    const now = {...prep}, newMegas = prep.megaLeft.filter(s => !usedMegas.has(s.n));
    if (newMegas.length) now.megaLeft = newMegas;
    if (strategy === "spread") {
      const newWhites = [...prep.left].filter(n => !usedWhites.has(n));
      if (newWhites.length >= 5) now.left = new Set(newWhites);
    }
    const t = pick(now, strategy, rnd, out.length === 0), key = t.whites + "|" + t.mega;
    if (seen.has(key)) continue;
    t.shared = t.whites.some(n => usedWhites.has(n)) || usedMegas.has(t.mega);
    seen.add(key); out.push(t); usedMegas.add(t.mega); t.whites.forEach(n => usedWhites.add(n));
  }
  return {prep, tickets: out};
}
