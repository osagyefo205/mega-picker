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
  overdue: (a, b) => b.gap - a.gap || a.hits - b.hits || a.n - b.n,
  cold: (a, b) => a.hits - b.hits || b.gap - a.gap || a.n - b.n,
  recent: (a, b) => b.trend - a.trend || a.n - b.n
};
// What makes a number more likely to be picked for the tickets after the first
const LEAN = {hot: "hits", overdue: "gap", cold: "rare", recent: "trend"};
function addRare(stats) {                    // the fewer times drawn, the higher
  const most = Math.max(...stats.map(s => s.hits));
  for (const s of stats) s.rare = most - s.hits;
  return stats;
}
// Every draw counts, but a draw 25 draws ago (about three months) counts half as much as the latest.
const HALF_LIFE = 25;
function addTrend(stats, past, get) {
  for (const s of stats) s.trend = 0;
  const step = .5 ** (1 / HALF_LIFE);
  for (let i = past.length - 1, w = 1; i >= 0; i--, w *= step) for (const n of get(past[i])) stats[n - 1].trend += w;
  return stats;
}
// How often every two white balls came up in the same draw: together[a][b]
function pairCounts(past, win) {
  const together = Array.from({length: TOP + 1}, () => new Uint16Array(TOP + 1));
  for (const d of lastN(past, win)) for (const a of d.whites) for (const b of d.whites) if (a !== b) together[a][b]++;
  return together;
}
// Starts with the pair drawn together most, then keeps adding the number drawn most often with those chosen.
function pairPool(stats, together, k) {
  let first = [1, 2];
  for (let a = 1; a <= TOP; a++) for (let b = a + 1; b <= TOP; b++) if (together[a][b] > together[first[0]][first[1]]) first = [a, b];
  const out = first.map(n => stats[n - 1]).sort(order.hot), bond = new Array(TOP + 1).fill(0);
  for (const s of out) for (let n = 1; n <= TOP; n++) bond[n] += together[s.n][n];
  while (out.length < k) {
    let next = null;
    for (const s of stats) if (!out.includes(s) && (!next || (bond[next.n] - bond[s.n] || order.hot(s, next)) < 0)) next = s;
    out.push(next);
    for (let n = 1; n <= TOP; n++) bond[n] += together[next.n][n];
  }
  return out;
}
function pairWhites(stats, together, rnd) {  // one number, then others that tend to come with those chosen
  const out = weighted(stats, "hits", 1, rnd);
  while (out.length < PICK) {
    const left = stats.filter(s => !out.includes(s.n)).map(s => ({n: s.n, bond: sum(out.map(n => together[n][s.n]))}));
    out.push(...weighted(left, "bond", 1, rnd));
  }
  return out;
}
// The lowest number of one past draw, then steps up, each taken from a past draw.
function gapWhites(recent, left, rnd) {
  const any = () => recent[Math.floor(rnd() * recent.length)];
  for (let tries = 0; tries < 5000; tries++) {
    const w = [any().whites[0]];
    while (w.length < PICK) { const d = any().whites, i = 1 + Math.floor(rnd() * (PICK - 1)); w.push(w[w.length - 1] + d[i] - d[i - 1]); }
    if (w.every(n => left.has(n))) return w;
  }
  return anyFrom(left, rnd);                // filters can make the usual gaps impossible
}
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
function anyFrom(left, rnd) {                // a ticket of different numbers that are still in the pool
  const set = new Set();
  while (set.size < PICK) { const n = 1 + Math.floor(rnd() * TOP); if (left.has(n)) set.add(n); }
  return [...set];
}
const isLow = n => n <= TOP / 2;
function balancedWhites(range, left, rnd) {
  let w;
  const lows = [...left].filter(isLow).length;
  const tries = lows < 2 || left.size - lows < 2 ? 1 : 5000;      // filters can make the mix impossible
  for (let i = 0; i < tries; i++) {
    w = anyFrom(left, rnd);
    const odd = w.filter(n => n % 2).length, low = w.filter(isLow).length, s = sum(w);
    if (odd >= 2 && odd <= PICK - 2 && low >= 2 && low <= PICK - 2 && s >= range[0] && s <= range[1]) break;
  }
  return w;
}
// Many people play birthdays and neat patterns. Avoiding them does not change the chance
// of winning, but makes it less likely that a jackpot is shared.
function unpopularWhites(left, rnd) {
  for (let tries = 1; ; tries++) {
    const w = anyFrom(left, rnd).sort((a, b) => a - b), steps = w.slice(1).map((n, i) => n - w[i]);
    const digits = w.map(n => w.filter(m => m % 10 === n % 10).length);
    if (w[PICK - 4] > 31 && !steps.includes(1) && new Set(steps).size > 1 && Math.max(...digits) <= 2 || tries === 5000) return w;
  }
}
const RANDOM_ONLY = ["balanced", "unpopular", "spread", "random", "notRecent", "gaps"];      // no fixed first ticket
const NO_WINDOW = ["overdue", "unpopular", "spread", "random", "recent", "notRecent"];         // "History to use" makes no difference

// Two pools when the extra ball is chosen on the ticket, because it is drawn separately: the strategy's
// best 20 numbers, and its best extra balls (8 Mega Balls or 5 Grand Numbers). Filters then remove some, and tickets use the rest.
const NO_PAST = ["unpopular", "spread", "random"];             // past draws are not used at all
const NOT_RECENT = 9, EXTRA_RECENT = G.extraRecent || NOT_RECENT;   // draws to stay away from: about a month
const MIX = [Math.ceil(PICK / 2), Math.floor(PICK / 2)];       // hot and overdue numbers on a mix ticket
const POOL = 20, MEGA_POOL = G.extraPool || 0, MIX_HOT = G.mixHot;                      // the mix pool holds this many hot numbers, and overdue ones for the rest
const best = (stats, by, k) => [...stats].sort(order[by]).slice(0, k);

function prepare(past, date, strategy, win, filters = []) {
  const top = megaTop(date), prep = {top};
  let main, extra = [], megas = [];
  if (RANDOM_ONLY.includes(strategy)) {             // these pick from all the numbers
    main = Array.from({length: TOP}, (x, i) => ({n: i + 1}));
    if (EXTRA) megas = Array.from({length: top}, (x, i) => ({n: i + 1}));
    if (strategy === "balanced") prep.range = sumRange(past, win);
    if (strategy === "gaps") prep.recent = lastN(past, win);
    if (strategy === "notRecent") {
      const last = past.slice(-NOT_RECENT), whites = new Set(last.flatMap(d => d.whites)), mega = new Set(last.slice(-EXTRA_RECENT).map(d => d.mega));
      main = main.filter(s => !whites.has(s.n));
      megas = megas.filter(s => !mega.has(s.n));
    }
  } else {
    const era = past.filter(d => megaTop(d.date) === top);
    prep.whites = tally(past, TOP, win, d => d.whites);
    prep.megas = EXTRA ? tally(era, top, win, d => [d.mega]) : [];
    if (strategy === "cold") { addRare(prep.whites); if (EXTRA) addRare(prep.megas); }
    if (strategy === "recent") { addTrend(prep.whites, past, d => d.whites); if (EXTRA) addTrend(prep.megas, era, d => [d.mega]); }
    prep.by = LEAN[strategy] ? strategy : "hot";
    megas = best(prep.megas, prep.by, MEGA_POOL);
    if (strategy === "mix") {
      main = best(prep.whites, "hot", MIX_HOT);
      extra = best(prep.whites.filter(s => !main.includes(s)), "overdue", POOL - MIX_HOT);
    } else if (strategy === "pairs") {
      prep.together = pairCounts(past, win);
      main = pairPool(prep.whites, prep.together, POOL);
    } else main = best(prep.whites, strategy, POOL);
  }
  prep.pool = [...main, ...extra].map(s => s.n);
  prep.removed = removedBy(prep.pool, past, filters, "whites");
  prep.left = new Set(prep.pool.filter(n => !prep.removed.has(n)));
  prep.main = main.filter(s => prep.left.has(s.n));
  prep.extra = extra.filter(s => prep.left.has(s.n));
  prep.megaPool = megas.map(s => s.n);
  prep.megaRemoved = EXTRA ? removedBy(prep.megaPool, past, filters, "mega") : new Set();
  prep.megaLeft = megas.filter(s => !prep.megaRemoved.has(s.n));
  return prep;
}
function pick(prep, strategy, rnd, ranked) {
  if (RANDOM_ONLY.includes(strategy)) {
    const w = strategy === "balanced" ? balancedWhites(prep.range, prep.left, rnd)
      : strategy === "unpopular" ? unpopularWhites(prep.left, rnd)
      : strategy === "gaps" ? gapWhites(prep.recent, prep.left, rnd) : anyFrom(prep.left, rnd);
    return {whites: w.sort((a, b) => a - b), mega: EXTRA ? prep.megaLeft[Math.floor(rnd() * prep.megaLeft.length)].n : null};
  }
  // "main", "extra" and "megaLeft" are already in ranked order
  const take = (list, by, k) => ranked ? list.slice(0, k).map(s => s.n) : weighted(list, LEAN[by], k, rnd);
  const by = prep.by;
  const parts = strategy === "mix" ? {hot: take(prep.main, "hot", MIX[0]), overdue: take(prep.extra, "overdue", MIX[1])} : null;
  const whites = parts ? [...parts.hot, ...parts.overdue] : strategy === "pairs" && !ranked ? pairWhites(prep.main, prep.together, rnd) : take(prep.main, by, PICK);
  return {whites: whites.sort((a, b) => a - b), mega: EXTRA ? take(prep.megaLeft, by, 1)[0] : null, parts};
}
// Filters can leave too few numbers for a ticket.
function enough(prep, strategy) {
  if (EXTRA && !prep.megaLeft.length) return false;
  return strategy === "mix" ? prep.main.length >= MIX[0] && prep.extra.length >= MIX[1] : prep.left.size >= PICK;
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
      if (newWhites.length >= PICK) now.left = new Set(newWhites);
    }
    const t = pick(now, strategy, rnd, out.length === 0), key = t.whites + "|" + t.mega;
    if (seen.has(key)) continue;
    t.shared = t.whites.some(n => usedWhites.has(n)) || EXTRA && usedMegas.has(t.mega);
    seen.add(key); out.push(t); usedMegas.add(t.mega); t.whites.forEach(n => usedWhites.add(n));
  }
  return {prep, tickets: out};
}
