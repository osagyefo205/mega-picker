"use strict";
// ---------- Backtest ----------
const WARMUP = 50;
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
// Chance of matching 0, 1, 2... main numbers with a random ticket, and the average number matched
const CHANCE = Array.from({length: PICK + 1}, (x, k) => choose(PICK, k) * choose(TOP - PICK, PICK - k) / choose(TOP, PICK));
const AVERAGE = PICK * PICK / TOP;
// Plays "count" tickets on every past draw, each made using only the draws before it.
// "rows" holds one entry per ticket, oldest draw first.
function backtest(list, strategy, win, filters, count = 1) {
  const r = {n: 0, played: 0, skipped: 0, whites: 0, variance: 0, mega: 0, megaChance: 0, table: new Array(PICK + 1).fill(0), rows: []};
  for (let i = WARMUP; i < list.length; i++) {
    const d = list[i], {tickets} = makeTickets(list.slice(0, i), d.date, strategy, win, count, d.date, filters);
    if (!tickets.length) { r.skipped++; continue; }
    r.played++;
    const used = new Array(TOP).fill(0);
    tickets.forEach((t, k) => {
      const {hit, mega} = score(t, d);
      for (const n of t.whites) used[n - 1]++;
      r.n++; r.whites += hit; r.table[hit]++;
      r.rows.push({draw: d, ticket: t, no: k + 1, hit, mega});
      r.mega += mega; r.megaChance += 1 / megaTop(d.date);
    });
    // How much luck moves the matches of one draw. Tickets that share numbers win or miss together.
    const mean = sum(used) / TOP;
    r.variance += PICK * (TOP - PICK) / (TOP - 1) * sum(used.map(u => (u - mean) ** 2)) / TOP;
  }
  return r;
}
// Tickets of the same draw, kept together
function byDraw(rows) {
  const out = [];
  for (const r of rows) {
    if (!out.length || out[out.length - 1].draw !== r.draw) out.push({draw: r.draw, tickets: []});
    out[out.length - 1].tickets.push(r);
  }
  return out;
}

const TICKET_PRICE = G.price, PRIZES = G.prizes;
const prizeRank = r => { const i = PRIZES.findIndex(p => p[0] === r.hit && (p[1] === null || p[1] === r.mega)); return i < 0 ? PRIZES.length : i; };
const isPrize = r => prizeRank(r) < PRIZES.length;
// Chance of one prize, and of any prize, for a random ticket in the draw of that date
function prizeChance([hit, mega], date) {
  if (mega === null) return CHANCE[hit];
  const extra = EXTRA ? 1 / megaTop(date) : (PICK - hit) / (TOP - PICK);      // the bonus must be one of the numbers that missed
  return CHANCE[hit] * (mega ? extra : 1 - extra);
}
const anyPrize = date => sum(PRIZES.map(p => prizeChance(p, date)));

// The details behind a backtest. "rows" are oldest first.
function details(rows) {
  const won = rows.filter(isPrize), expected = sum(rows.map(r => anyPrize(r.draw.date))), groups = byDraw(rows);
  // Tickets of one draw do not win independently. With a Mega Ball, different ones cannot both match it and
  // equal ones always do. Otherwise tickets share numbers, so this measures how much each draw really varied.
  const spread = 2 * Math.sqrt(sum(groups.map(g => {
    if (!EXTRA) return (g.tickets.filter(isPrize).length - g.tickets.length * anyPrize(g.draw.date)) ** 2;
    const top = megaTop(g.draw.date), k = g.tickets.length, same = {};
    for (const t of g.tickets) same[t.ticket.mega] = (same[t.ticket.mega] || 0) + 1;
    return sum(Object.values(same).map(x => x * x)) / top - (k / top) ** 2 + k * (anyPrize(g.draw.date) - 1 / top);
  })));
  let wait = 0, longest = 0;
  for (const g of groups) { wait = g.tickets.some(isPrize) ? 0 : wait + 1; longest = Math.max(longest, wait); }
  const years = [...new Set(rows.map(r => r.draw.date.slice(0, 4)))].reverse().map(year => {
    const part = rows.filter(r => r.draw.date.startsWith(year));
    return {year, n: part.length, whites: sum(part.map(r => r.hit)) / part.length, won: part.filter(isPrize).length, expected: sum(part.map(r => anyPrize(r.draw.date)))};
  });
  return {
    won: won.length, wonDraws: groups.filter(g => g.tickets.some(isPrize)).length, expected, low: Math.max(0, Math.ceil(expected - spread)), high: Math.floor(expected + spread), wait, longest, years,
    tiers: PRIZES.map((p, i) => ({hit: p[0], mega: p[1], prize: p[2], won: rows.filter(r => prizeRank(r) === i).length, expected: sum(rows.map(r => prizeChance(p, r.draw.date)))})),
    cost: rows.length * TICKET_PRICE, winnings: sum(won.map(r => PRIZES[prizeRank(r)][2]).filter(p => typeof p === "number")),
    best: [...rows].reverse().sort((a, b) => prizeRank(a) - prizeRank(b) || b.hit - a.hit).slice(0, 5)
  };
}
