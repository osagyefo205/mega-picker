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
const asText = d => `${nice(d.date)}  ${d.whites.map(pad).join("-")} MB:${pad(d.mega)}`;
const todayIso = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };

function problem(d) {
  const t = utc(d.date);
  if (isNaN(t) || iso(t) !== d.date) return "not a real date";
  if (d.date > todayIso()) return "date is in the future";
  if (![2, 5].includes(t.getUTCDay())) return "not a Tuesday or Friday";
  if (new Set(d.whites).size !== 5 || d.whites.some(n => !(n >= 1 && n <= 70))) return "needs five different numbers from 1 to 70";
  if (!(d.mega >= 1 && d.mega <= megaTop(d.date))) return `Mega Ball must be 1 to ${megaTop(d.date)}`;
  return "";
}

function parseText(text) {
  const re = new RegExp(`(?:(?:${DAYS.join("|")})\\w*,?\\s+)?(${MONTHS.join("|")})\\w*\\s+(\\d{1,2}),\\s*(\\d{4})\\s+(\\d{1,2}(?:\\s*-\\s*\\d{1,2}){4})\\s+MB:?\\s*(\\d{1,2})(?:\\s*x\\s*\\d+)?`, "gi");
  const good = [], bad = [];
  const rest = text.replace(re, (all, mon, day, year, nums, mega) => {
    const m = MONTHS.findIndex(x => x.toLowerCase() === mon.toLowerCase());
    const d = {date: `${year}-${pad(m + 1)}-${pad(+day)}`, whites: nums.split("-").map(Number).sort((a, b) => a - b), mega: +mega};
    const why = problem(d);
    if (why) bad.push(`${all.trim().replace(/\s+/g, " ")} (${why})`); else good.push(d);
    return "\n";
  });
  for (const line of rest.split("\n")) if (/\d/.test(line)) bad.push(`${line.trim().slice(0, 60)} (not recognised)`);
  return {good, bad};
}

let added = [], canStore = true;
try { added = JSON.parse(localStorage.getItem(STORE) || "[]").map(toDraw).filter(d => !problem(d)); }
catch (e) { canStore = false; }
function saveAdded() {
  try { localStorage.setItem(STORE, JSON.stringify(added.map(toRow))); canStore = true; } catch (e) { canStore = false; }
}
let draws = [];
function mergeDraws() {
  const map = new Map(added.map(d => [d.date, d]));
  for (const r of HISTORY) map.set(r[0], toDraw(r));
  draws = [...map.values()].sort((a, b) => a.date < b.date ? -1 : 1);
}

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

// ---------- Backtest ----------
const WARMUP = 50;
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
const CHANCE = [0, 1, 2, 3, 4, 5].map(k => choose(5, k) * choose(65, 5 - k) / choose(70, 5));
function backtest(list, strategy, win) {
  const r = {n: 0, whites: 0, mega: 0, megaChance: 0, table: [0, 0, 0, 0, 0, 0]};
  for (let i = WARMUP; i < list.length; i++) {
    const d = list[i], past = list.slice(0, i);
    const t = pick(prepare(past, d.date, strategy, win), strategy, random(d.date), true);
    const hit = t.whites.filter(n => d.whites.includes(n)).length;
    r.n++; r.whites += hit; r.table[hit]++;
    r.mega += t.mega === d.mega; r.megaChance += 1 / megaTop(d.date);
  }
  return r;
}

// ---------- Page ----------
const $ = id => document.getElementById(id);
const ballsHtml = d => `<div class="balls">${d.whites.map(n => `<span class="ball">${n}</span>`).join("")}<span class="ball mega" aria-label="Mega Ball ${d.mega}">${d.mega}</span></div>`;
const safe = s => s.replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
const ABOUT = {
  hot: "Ticket 1 uses the numbers drawn most often. Other tickets are random, leaning towards numbers drawn often.",
  overdue: "Ticket 1 uses the numbers that have waited longest. Other tickets are random, leaning towards long waits. This always looks at all draws.",
  balanced: "Random tickets with a mix of odd and even, low and high, and a total close to what is usually drawn."
};
let seed = Date.now(), shown = 20;

function scheduled(after, until) {          // Tuesdays and Fridays after one date, up to another
  const out = [];
  for (let t = +utc(after) + DAY; t <= +utc(until); t += DAY) if ([2, 5].includes(new Date(t).getUTCDay())) out.push(iso(new Date(t)));
  return out;
}
function nextDate() {
  const last = draws[draws.length - 1].date, yesterday = iso(new Date(+utc(todayIso()) - DAY));
  const from = last > yesterday ? last : yesterday;
  return scheduled(from, iso(new Date(+utc(from) + 7 * DAY)))[0];
}
function showLatest() {
  const d = draws[draws.length - 1], yesterday = iso(new Date(+utc(todayIso()) - DAY));
  $("latest").innerHTML = `<p>${nice(d.date)}</p>${ballsHtml(d)}<p class="muted">${draws.length} draws stored, from ${nice(draws[0].date)} to ${nice(d.date)}.</p>`;
  const miss = scheduled(d.date, yesterday);
  $("stale").hidden = !miss.length;
  $("stale").textContent = miss.length === 1 ? `The draw of ${nice(miss[0])} is probably missing. You can add it at the bottom of this page.`
    : `About ${miss.length} draws since ${nice(d.date)} are missing. You can add them at the bottom of this page.`;
}
function reason(t, prep, strategy) {
  if (strategy === "balanced") {
    const odd = t.whites.filter(n => n % 2).length, low = t.whites.filter(n => n <= 35).length;
    return `${odd} odd and ${5 - odd} even, ${low} low and ${5 - low} high, total ${sum(t.whites)} (usual range ${prep.range[0]} to ${prep.range[1]}).`;
  }
  const s = [...t.whites.map(n => prep.whites[n - 1]), prep.megas[t.mega - 1]];
  const key = strategy === "hot" ? "hits" : "gap", v = s.map(x => x[key]);
  return (strategy === "hot" ? "Times drawn: " : "Draws since last seen: ") + v.slice(0, 5).join(", ") + `; Mega Ball ${v[5]}.`;
}
function options() { return {strategy: $("strategy").value, win: +$("window").value, count: +$("count").value}; }
function showTickets() {
  const o = options(), date = nextDate();
  const {prep, tickets} = makeTickets(draws, date, o.strategy, o.win, o.count, seed);
  $("about").textContent = ABOUT[o.strategy];
  $("window").disabled = o.strategy === "overdue";
  $("again").disabled = o.strategy !== "balanced" && o.count === 1;
  $("tickets").innerHTML = `<p>For the draw on <strong>${nice(date)}</strong></p>` + tickets.map((t, i) =>
    `<div class="ticket"><strong>Ticket ${i + 1}</strong>${ballsHtml(t)}<p class="muted">${reason(t, prep, o.strategy)}</p></div>`).join("");
}
function showBacktest() {
  const o = options();
  if (draws.length <= WARMUP) { $("backtest").innerHTML = `<p>More than ${WARMUP} draws are needed for this test.</p>`; return; }
  const r = backtest(draws, o.strategy, o.strategy === "overdue" ? 0 : o.win), avg = r.whites / r.n, exp = 25 / 70;
  const variance = CHANCE.reduce((a, p, k) => a + p * (k - exp) ** 2, 0);
  const z = (avg - exp) / Math.sqrt(variance / r.n);
  const verdict = Math.abs(z) < 2 ? "This is within the normal range of luck. There is no real difference from random picks."
    : `This is a little ${z > 0 ? "above" : "below"} the normal range of luck. With several strategies and settings to try, that happens by chance now and then, and it says nothing about future draws.`;
  $("backtest").innerHTML = `<p>One ticket for each of the last ${r.n} draws, picked using only the draws before it.</p>
    <div class="stats"><div><span class="muted">White balls matched per ticket</span><b>${avg.toFixed(3)}</b><span class="muted">Random picks: ${exp.toFixed(3)}</span></div>
    <div><span class="muted">Mega Ball matched</span><b>${(100 * r.mega / r.n).toFixed(1)}%</b><span class="muted">Random picks: ${(100 * r.megaChance / r.n).toFixed(1)}%</span></div></div>
    <p>${verdict}</p>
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
function showHistory() {
  const q = $("search").value.trim().toLowerCase();
  const list = draws.filter(d => !q || (/^\d{1,2}$/.test(q) ? d.whites.includes(+q) || d.mega === +q : q.split(/[\s,]+/).every(w => (nice(d.date) + " " + d.date).toLowerCase().includes(w)))).reverse();
  $("found").textContent = `${list.length} draw${list.length === 1 ? "" : "s"} found`;
  $("history").innerHTML = list.length ? `<table><thead><tr><th>Date</th><th>White balls</th><th class="n">Mega</th></tr></thead><tbody>${
    list.slice(0, shown).map(d => `<tr><td>${nice(d.date)}</td><td>${d.whites.map(pad).join(" ")}</td><td class="n">${pad(d.mega)}</td></tr>`).join("")}</tbody></table>` : "";
  $("more").hidden = list.length <= shown;
}
function showAll() { mergeDraws(); if (!draws.length) return; showLatest(); showTickets(); showBacktest(); showFrequency(); showHistory(); }

$("strategy").onchange = $("window").onchange = () => { showTickets(); showBacktest(); showFrequency(); };
$("count").onchange = showTickets;
$("again").onclick = () => { seed++; showTickets(); };
$("search").oninput = () => { shown = 20; showHistory(); };
$("more").onclick = () => { shown += 50; showHistory(); };
$("add").onclick = () => {
  const {good, bad} = parseText($("paste").value), have = new Map(draws.map(d => [d.date, d]));
  let n = 0, same = 0;
  for (const d of good) {
    const old = have.get(d.date);
    if (!old) { added.push(d); have.set(d.date, d); n++; }
    else if (String(toRow(old)) === String(toRow(d))) same++;
    else bad.push(`${asText(d)} (different from the stored draw for that date, which was kept)`);
  }
  if (n) { saveAdded(); showAll(); }
  const msg = [`${n} draw${n === 1 ? "" : "s"} added.`];
  if (same) msg.push(`${same} already stored.`);
  if (n && !canStore) msg.push("This browser will not keep them after you close the page.");
  $("addmsg").innerHTML = safe(msg.join(" ")) + (bad.length ? "<br>Not added:<br>" + bad.map(safe).join("<br>") : "");
  if (!bad.length) $("paste").value = "";
};
$("export").onclick = () => {
  if (!added.length) { $("addmsg").textContent = "You have not added any draws on this device."; return; }
  $("paste").value = added.map(asText).join("\n"); $("paste").select();
  $("addmsg").textContent = "Your added draws are in the box above. Copy the text and keep it somewhere safe.";
};
$("clear").onclick = () => {
  if (!added.length) { $("addmsg").textContent = "You have not added any draws on this device."; return; }
  if (!confirm(`Remove the ${added.length} draw(s) you added? The built-in history stays.`)) return;
  added = []; saveAdded(); showAll(); $("addmsg").textContent = "Your added draws were removed.";
};
$("nodata").hidden = HISTORY.length > 0;
showAll();
