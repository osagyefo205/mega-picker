"use strict";
// ---------- Draw data ----------
// BUILT_IN comes from draws.js
const HISTORY = typeof BUILT_IN === "undefined" ? [] : BUILT_IN;
const MB24_FROM = "2025-04-08", STORE = "megaAddedDraws", DAY = 864e5;
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const megaTop = date => date >= MB24_FROM ? 24 : 25;
const toDraw = r => ({date: r[0], whites: r.slice(1, 6), mega: r[6]});
const toRow = d => [d.date, ...d.whites, d.mega];
const pad = n => String(n).padStart(2, "0");
const utc = iso => new Date(iso + "T00:00:00Z");
const iso = d => d.toISOString().slice(0, 10);
const nice = s => { const d = utc(s); return `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${pad(d.getUTCDate())}, ${d.getUTCFullYear()}`; };

const addDays = (date, n) => iso(new Date(+utc(date) + n * DAY));

// Draws are held at about 11 PM Eastern on Tuesdays and Fridays.
const DRAW_HOUR = 23;
function easternNow() {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-US", {timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit"}).formatToParts(new Date())) p[x.type] = x.value;
  return {date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour};
}
function lastFinishedDay() { const n = easternNow(); return n.hour >= DRAW_HOUR ? n.date : addDays(n.date, -1); }

function problem(d) {
  const t = utc(d.date);
  if (isNaN(t) || iso(t) !== d.date) return "not a real date";
  if (d.date > easternNow().date) return "date is in the future";
  if (![2, 5].includes(t.getUTCDay())) return "not a Tuesday or Friday";
  if (new Set(d.whites).size !== 5 || d.whites.some(n => !(n >= 1 && n <= 70))) return "needs five different numbers from 1 to 70";
  if (!(d.mega >= 1 && d.mega <= megaTop(d.date))) return `Mega Ball must be 1 to ${megaTop(d.date)}`;
  return "";
}

// Draws fetched by update.js and kept on this device until draws.js has them
let added = [];
try { added = JSON.parse(localStorage.getItem(STORE) || "[]").map(toDraw).filter(d => !problem(d)); }
catch (e) { added = []; }
function saveAdded() {
  try { localStorage.setItem(STORE, JSON.stringify(added.map(toRow))); } catch (e) { /* they are fetched again next time */ }
}
let draws = [];
function mergeDraws() {
  const map = new Map(added.map(d => [d.date, d]));
  for (const r of HISTORY) map.set(r[0], toDraw(r));
  draws = [...map.values()].sort((a, b) => a.date < b.date ? -1 : 1);
}

// ---------- Page ----------
const $ = id => document.getElementById(id);
const ballsHtml = d => `<div class="balls">${d.whites.map(n => `<span class="ball">${n}</span>`).join("")}<span class="ball mega" aria-label="Mega Ball ${d.mega}">${d.mega}</span></div>`;
const ABOUT = {
  hot: "The pools are the 20 white balls and 8 Mega Balls drawn most often. Ticket 1 uses the top ones. Other tickets are random picks from the pools, leaning towards numbers drawn often.",
  overdue: "The pools are the 20 white balls and 8 Mega Balls that have waited longest. Ticket 1 uses the top ones. Other tickets are random picks from the pools, leaning towards long waits. This always looks at all draws.",
  mix: "The white ball pool is 12 numbers drawn most often and 8 that have waited longest. Each ticket takes three of the first and two of the second. The Mega Ball pool is the 8 drawn most often. Ticket 1 uses the top ones.",
  spread: "Random tickets that share no numbers with each other, so together they cover as many numbers as possible. Past draws are not used.",
  unpopular: "Random tickets with at least four numbers above 31 and no obvious pattern, because many people play birthdays. The chance of winning is the same, but a jackpot is less likely to be shared. Past draws are not used.",
  balanced: "Random tickets with a mix of odd and even, low and high, and a total close to what is usually drawn."
};
let seed = Date.now(), shown = 10;

function scheduled(after, until) {          // Tuesdays and Fridays after one date, up to another
  const out = [];
  for (let t = +utc(after) + DAY; t <= +utc(until); t += DAY) if ([2, 5].includes(new Date(t).getUTCDay())) out.push(iso(new Date(t)));
  return out;
}
function nextDate() {
  const last = draws[draws.length - 1].date, done = lastFinishedDay(), from = last > done ? last : done;
  return scheduled(from, addDays(from, 7))[0];
}
function showLatest() {
  const d = draws[draws.length - 1];
  $("latest").innerHTML = `<p>${nice(d.date)}</p>${ballsHtml(d)}<p class="muted">${draws.length} draws stored, from ${nice(draws[0].date)} to ${nice(d.date)}.</p>`;
}
function reason(t, prep, strategy) {
  if (strategy === "balanced") {
    const odd = t.whites.filter(n => n % 2).length, low = t.whites.filter(n => n <= 35).length;
    return `${odd} odd and ${5 - odd} even, ${low} low and ${5 - low} high, total ${sum(t.whites)} (usual range ${prep.range[0]} to ${prep.range[1]}).`;
  }
  if (strategy === "unpopular") return `${t.whites.filter(n => n > 31).length} numbers above 31, none next to each other.`;
  if (strategy === "spread") return t.shared ? "The filters left too few numbers, so this ticket shares some with another." : "Shares no numbers with the tickets above.";
  if (strategy === "mix") {
    const list = (nums, key) => [...nums].sort((a, b) => a - b).map(n => `${n} (${prep.whites[n - 1][key]})`).join(", ");
    return `Hot, with times drawn: ${list(t.parts.hot, "hits")}. Overdue, with draws waited: ${list(t.parts.overdue, "gap")}. Mega Ball drawn ${prep.megas[t.mega - 1].hits} times.`;
  }
  const s = [...t.whites.map(n => prep.whites[n - 1]), prep.megas[t.mega - 1]];
  const key = strategy === "hot" ? "hits" : "gap", v = s.map(x => x[key]);
  return (strategy === "hot" ? "Times drawn: " : "Draws since last seen: ") + v.slice(0, 5).join(", ") + `; Mega Ball ${v[5]}.`;
}
const filtersOn = () => FILTERS.filter(f => $("filter-" + f.id).checked).map(f => f.id);
function poolHtml(title, pool, removed, limit, filters) {
  const out = [...removed].sort((a, b) => a - b);
  return `<p><strong>${title}: ${pool.length - out.length} of ${pool.length} left</strong>` +
    (filters.length ? `<br><span class="muted">${out.length ? "Removed: " + out.join(", ") : "Nothing to remove from this pool."}</span>` : "") + "</p>" +
    (pool.length > limit ? "" : `<div class="pool">${pool.map(n => removed.has(n) ? `<s aria-label="${n} removed">${n}</s>` : `<span>${n}</span>`).join("")}</div>`);
}
function showPool(prep, filters) {
  $("pool").innerHTML = poolHtml("White ball pool", prep.pool, prep.removed, POOL, filters) + poolHtml("Mega Ball pool", prep.megaPool, prep.megaRemoved, MEGA_POOL, filters);
}
function options() { return {filters: filtersOn(), strategy: $("strategy").value, win: +$("window").value, count: +$("count").value}; }
function showTickets() {
  const o = options(), date = nextDate();
  const {prep, tickets} = makeTickets(draws, date, o.strategy, o.win, o.count, seed, o.filters);
  showPool(prep, o.filters);
  $("about").textContent = ABOUT[o.strategy];
  $("window").disabled = NO_WINDOW.includes(o.strategy);
  $("again").disabled = !RANDOM_ONLY.includes(o.strategy) && o.count === 1;
  $("tickets").innerHTML = `<p>For the draw on <strong>${nice(date)}</strong></p>` + tickets.map((t, i) =>
    `<div class="ticket"><strong>Ticket ${i + 1}</strong>${ballsHtml(t)}<p class="muted">${o.strategy === "spread" && !i ? "Five random numbers and a Mega Ball." : reason(t, prep, o.strategy)}</p></div>`).join("") + (tickets.length === o.count ? "" : `<p class="notice">${tickets.length ? "The filters leave too few numbers for more different tickets." : "The filters leave too few numbers to make a ticket. Turn one off."}</p>`);
}
function showBacktest() {
  const o = options();
  if (draws.length <= WARMUP) { $("backtest").innerHTML = `<p>More than ${WARMUP} draws are needed for this test.</p>`; return; }
  const r = backtest(draws, o.strategy, NO_WINDOW.includes(o.strategy) ? 0 : o.win, o.filters);
  if (!r.n) { $("backtest").innerHTML = "<p>The filters leave too few numbers to test this strategy.</p>"; return; }
  const avg = r.whites / r.n, exp = 25 / 70;
  const variance = CHANCE.reduce((a, p, k) => a + p * (k - exp) ** 2, 0);
  const z = (avg - exp) / Math.sqrt(variance / r.n);
  const verdict = Math.abs(z) < 2 ? "This is within the normal range of luck. There is no real difference from random picks."
    : `This is a little ${z > 0 ? "above" : "below"} the normal range of luck. With several strategies and settings to try, that happens by chance now and then, and it says nothing about future draws.`;
  $("backtest").innerHTML = `<p>One ticket for each of ${r.skipped ? "" : "the last "}${r.n} draws${["unpopular", "spread"].includes(o.strategy) ? "" : ", picked using only the draws before it"}.${o.filters.length ? " Filters on: " + FILTERS.filter(f => o.filters.includes(f.id)).map(f => f.name).join(", ") + "." : ""}${r.skipped ? ` In ${r.skipped} more draws, the filters left too few numbers to make a ticket.` : ""}</p>
    <div class="stats"><div><span class="muted">White balls matched per ticket</span><b>${avg.toFixed(3)}</b><span class="muted">Random picks: ${exp.toFixed(3)}</span></div>
    <div><span class="muted">Mega Ball matched</span><b>${(100 * r.mega / r.n).toFixed(1)}%</b><span class="muted">Random picks: ${(100 * r.megaChance / r.n).toFixed(1)}%</span></div></div>
    <p>${verdict}${o.strategy === "spread" ? " This test plays one ticket per draw, so it cannot show the effect of spreading several." : ""}</p>
    <table><thead><tr><th>White balls matched</th><th class="n">This strategy</th><th class="n">Random picks</th></tr></thead><tbody>${
    r.table.map((c, k) => `<tr><td>${k}</td><td class="n">${c}</td><td class="n">${CHANCE[k] * r.n < 1 ? "under 1" : (CHANCE[k] * r.n).toFixed(0)}</td></tr>`).join("")}</tbody></table>`;
}
function chart(title, stats) {
  const max = Math.max(1, ...stats.map(s => s.hits)), top = stats.length;
  const hint = "Tap or point at a bar for details.";
  const el = document.createElement("div");
  el.innerHTML = `<h3>${title}</h3><p class="muted">${hint}</p>
    <div class="bars" role="img" aria-label="${title}: times drawn for numbers 1 to ${top}. Full figures are in the table below.">${stats.map(s => `<div data-i="${s.n - 1}"><i style="height:${100 * s.hits / max}%"></i></div>`).join("")}</div>
    <div class="axis"><span>1</span><span>${Math.round(top / 2)}</span><span>${top}</span></div>
    <details><summary>Show as a table</summary><div class="scroll"><table><thead><tr><th>Number</th><th class="n">Times drawn</th><th class="n">Draws since last seen</th></tr></thead><tbody>${
    [...stats].sort(order.hot).map(s => `<tr><td>${s.n}</td><td class="n">${s.hits}</td><td class="n">${s.gap}</td></tr>`).join("")}</tbody></table></div></details>`;
  const bars = el.querySelector(".bars"), note = el.querySelector("p");
  const show = e => {
    const b = e.target.closest("[data-i]"); if (!b) return;
    const s = stats[b.dataset.i];
    bars.querySelectorAll(".on").forEach(x => x.classList.remove("on")); b.classList.add("on");
    note.textContent = `Number ${s.n}: drawn ${s.hits} time${s.hits === 1 ? "" : "s"}, ${s.gap} draw${s.gap === 1 ? "" : "s"} since last seen.`;
  };
  bars.addEventListener("pointerover", show); bars.addEventListener("click", show);
  bars.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { bars.querySelectorAll(".on").forEach(x => x.classList.remove("on")); note.textContent = hint; } });
  return el;
}
function showFrequency() {
  const win = +$("window").value, top = megaTop(nextDate()), era = draws.filter(d => megaTop(d.date) === top);
  const n = lastN(draws, win).length, m = lastN(era, win).length;
  $("freqnote").textContent = `White balls: last ${n} draws. Mega Ball: last ${m} draws since its range changed to 1–${top} in April 2025.`;
  $("freq").replaceChildren(chart("White balls", tally(draws, 70, win, d => d.whites)), chart("Mega Ball", tally(era, top, win, d => [d.mega])));
}
function fillMonths() {
  const keep = $("month").value, months = [...new Set(draws.map(d => d.date.slice(0, 7)))].reverse();
  $("month").innerHTML = `<option value="">All months</option>` + months.map(m => `<option value="${m}">${MONTHS[m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join("");
  $("month").value = months.includes(keep) ? keep : "";
}
function showHistory() {
  const q = $("search").value.trim().toLowerCase(), month = $("month").value;
  const matches = d => /^\d{1,2}$/.test(q) ? d.whites.includes(+q) || d.mega === +q
    : q.split(/[\s,]+/).every(w => (nice(d.date) + " " + d.date).toLowerCase().includes(w));
  const list = draws.filter(d => d.date.startsWith(month) && (!q || matches(d))).reverse();
  $("found").textContent = `${list.length} draw${list.length === 1 ? "" : "s"}` + (list.length > shown ? `, showing the latest ${shown}` : "");
  $("history").innerHTML = list.length ? `<table><thead><tr><th>Draw date</th><th>Result</th></tr></thead><tbody>${
    list.slice(0, shown).map(d => `<tr><td>${nice(d.date)}</td><td><b>${d.whites.map(pad).join("-")}</b> <span class="mb">MB:<b>${pad(d.mega)}</b></span></td></tr>`).join("")}</tbody></table>` : "";
  $("more").hidden = list.length <= shown;
}
function showAll() { mergeDraws(); if (!draws.length) return; showLatest(); showTickets(); showBacktest(); showFrequency(); fillMonths(); showHistory(); }
