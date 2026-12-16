"use strict";
// ---------- Backtest ----------
const WARMUP = 50;
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
const CHANCE = [0, 1, 2, 3, 4, 5].map(k => choose(5, k) * choose(65, 5 - k) / choose(70, 5));
function backtest(list, strategy, win, filters) {
  const r = {n: 0, skipped: 0, whites: 0, mega: 0, megaChance: 0, table: [0, 0, 0, 0, 0, 0]};
  for (let i = WARMUP; i < list.length; i++) {
    const d = list[i], past = list.slice(0, i);
    const prep = prepare(past, d.date, strategy, win, filters);
    if (!enough(prep, strategy)) { r.skipped++; continue; }
    const t = pick(prep, strategy, random(d.date), true);
    const hit = t.whites.filter(n => d.whites.includes(n)).length;
    r.n++; r.whites += hit; r.table[hit]++;
    r.mega += t.mega === d.mega; r.megaChance += 1 / megaTop(d.date);
  }
  return r;
}
