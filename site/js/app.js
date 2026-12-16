"use strict";
// ---------- Draw data ----------
// The rules and draws of the chosen game come from games.js
const HISTORY = G.draws, STORE = G.store, DAY = 864e5;
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const toDraw = r => ({date: r[0], whites: r.slice(1, PICK + 1), mega: r[PICK + 1]});
const toRow = d => [d.date, ...d.whites, d.mega];
const pad = n => String(n).padStart(2, "0");
const utc = iso => new Date(iso + "T00:00:00Z");
const iso = d => d.toISOString().slice(0, 10);
const nice = s => { const d = utc(s); return `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${pad(d.getUTCDate())}, ${d.getUTCFullYear()}`; };

const addDays = (date, n) => iso(new Date(+utc(date) + n * DAY));

// Every game here has held its draw by 11 PM Eastern.
const DRAWN_BY = 23;
function easternNow() {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-US", {timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit"}).formatToParts(new Date())) p[x.type] = x.value;
  return {date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour};
}
// The moment of a draw. Eastern time is 4 or 5 hours behind GMT, depending on the season.
function drawMoment(date) {
  const hour = new Intl.DateTimeFormat("en-US", {timeZone: "America/New_York", hourCycle: "h23", hour: "2-digit"});
  return [4, 5].map(gap => new Date(+utc(date) + ((G.hour + gap) * 60 + G.minute) * 60000)).find(t => +hour.format(t) === G.hour);
}
// Draw time in Eastern time, and in the visitor's own time zone when that is different.
// "zone" is only for testing; normally the device decides.
function drawTimeText(date, zone) {
  const t = drawMoment(date), show = (timeZone, options) => new Intl.DateTimeFormat("en-US", {timeZone, ...options}).format(t);
  const clock = {weekday: "short", hour: "numeric", minute: "2-digit"};
  if (show(zone, clock) === show("America/New_York", clock)) return `About ${G.time} Eastern`;
  const time = show(zone, {hour: "numeric", minute: "2-digit", timeZoneName: "short"}).replace(":00", "");
  const day = show(zone, {weekday: "short", month: "short", day: "2-digit"}).replace(",", "");
  const sameDay = show(zone, {day: "numeric"}) === show("America/New_York", {day: "numeric"});
  return `About ${G.time} Eastern\nYour time: ${sameDay ? "" : day + ", "}${time}`;
}
function showDrawTime() { if (draws.length) $("drawtime").textContent = drawTimeText(nextDate()); }
function lastFinishedDay() { const n = easternNow(); return n.hour >= DRAWN_BY ? n.date : addDays(n.date, -1); }

function problem(d) {
  const t = utc(d.date);
  if (isNaN(t) || iso(t) !== d.date) return "not a real date";
  if (d.date > easternNow().date) return "date is in the future";
  if (!G.days.includes(t.getUTCDay())) return `not a ${G.dayNames}`;
  if (d.whites.length !== PICK || new Set(d.whites).size !== PICK || d.whites.some(n => !(n >= 1 && n <= TOP))) return `needs ${PICK} different numbers from 1 to ${TOP}`;
  if (!(d.mega >= 1 && d.mega <= megaTop(d.date))) return `${G.extra} must be 1 to ${megaTop(d.date)}`;
  if (!EXTRA && d.whites.includes(d.mega)) return "the bonus cannot repeat a main number";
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
const ballsHtml = d => `<div class="balls">${d.whites.map(n => `<span class="ball">${n}</span>`).join("")}${d.mega ? `<span class="ball mega" aria-label="${G.extra} ${d.mega}">${d.mega}</span>` : ""}</div>`;
const POOLS = withExtra(`The pools are the 20 ${G.word}s and ${MEGA_POOL} ${G.extra}s`, "The pool is the 20 numbers"), FROM = withExtra("pools", "pool");
const MEGA_HOT = withExtra(` The ${G.extra} pool is the ${MEGA_POOL} drawn most often.`), THE_POOL = withExtra(`The ${G.word} pool`, "The pool"), WORDS = ["no", "one", "two", "three", "four", "five", "six"];
const RANDOM_TICKET = `${WORDS[PICK][0].toUpperCase() + WORDS[PICK].slice(1)} random numbers`;
const ABOUT = {
  hot: `${POOLS} drawn most often. Ticket 1 uses the top ones. Other tickets are random picks from the ${FROM}, leaning towards numbers drawn often.`,
  overdue: `${POOLS} that have waited longest. Ticket 1 uses the top ones. Other tickets are random picks from the ${FROM}, leaning towards long waits. This always looks at all draws.`,
  mix: `${THE_POOL} is ${MIX_HOT} numbers drawn most often and ${POOL - MIX_HOT} that have waited longest. Each ticket takes ${WORDS[MIX[0]]} of the first and ${WORDS[MIX[1]]} of the second.${MEGA_HOT} Ticket 1 uses the top ones.`,
  spread: "Random tickets that share no numbers with each other, so together they cover as many numbers as possible. Past draws are not used.",
  unpopular: "Random tickets with at least four numbers above 31 and no obvious pattern, because many people play birthdays. The chance of winning is the same, but a jackpot is less likely to be shared. Past draws are not used.",
  cold: `${POOLS} drawn least often. Ticket 1 uses the top ones. Other tickets are random picks from the ${FROM}, leaning towards numbers drawn rarely.`,
  recent: "Like Hot, but newer draws count more: a draw from 25 draws ago counts half as much as the latest one. Ticket 1 uses the top numbers. This always looks at all draws.",
  pairs: `${THE_POOL} starts with the two numbers drawn together most often, then adds numbers that often came up with them.${MEGA_HOT} Ticket 1 uses the top ones.`,
  notRecent: `Random tickets that leave out every number from the last ${NOT_RECENT} draws, about a month${EXTRA_RECENT < NOT_RECENT ? `, and the ${G.extra}s from the last ${EXTRA_RECENT}` : ""}.`,
  gaps: `Random tickets with the same kind of spacing between numbers as past draws.${withExtra(` ${G.extra}s are random.`)}`,
  random: `${RANDOM_TICKET}${withExtra(` and a random ${G.extra}`)} for each ticket. Past draws are not used. Good for comparing with the other strategies.`,
  balanced: "Random tickets with a mix of odd and even, low and high, and a total close to what is usually drawn."
};
let seed = Date.now(), shown = 10, archiveShown = 10, archiveRows = [], picks = null;      // "picks" is what the Picks tab shows now

function scheduled(after, until) {          // draw days after one date, up to another
  const out = [];
  for (let t = +utc(after) + DAY; t <= +utc(until); t += DAY) if (G.days.includes(new Date(t).getUTCDay())) out.push(iso(new Date(t)));
  return out;
}
function nextDate() {
  const last = draws[draws.length - 1].date, done = lastFinishedDay(), from = last > done ? last : done;
  return scheduled(from, addDays(from, 7))[0];
}
function showLatest() {
  const d = draws[draws.length - 1];
  $("latest").innerHTML = `<p>${nice(d.date)}</p>${ballsHtml(d)}<p class="muted">${draws.length} draws stored since ${nice(draws[0].date).slice(4)}</p>`;
}
function reason(t, prep, strategy) {
  const megaHits = EXTRA && prep.megas ? ` ${G.extra} drawn ${prep.megas[t.mega - 1].hits} times.` : "";
  if (strategy === "balanced") {
    const odd = t.whites.filter(n => n % 2).length, low = t.whites.filter(isLow).length;
    return `${odd} odd and ${PICK - odd} even, ${low} low and ${PICK - low} high, total ${sum(t.whites)} (usual range ${prep.range[0]} to ${prep.range[1]}).`;
  }
  if (strategy === "unpopular") return `${t.whites.filter(n => n > 31).length} numbers above 31, none next to each other.`;
  if (strategy === "spread") return t.shared ? "The filters left too few numbers, so this ticket shares some with another." : "Shares no numbers with the tickets above.";
  if (strategy === "random") return "Random numbers.";
  if (strategy === "notRecent" && EXTRA_RECENT < NOT_RECENT) return `No main number from the last ${NOT_RECENT} draws, and no ${G.extra} from the last ${EXTRA_RECENT}.`;
  if (strategy === "notRecent") return `None of these were drawn in the last ${NOT_RECENT} draws.`;
  if (strategy === "gaps") return `Steps between the numbers: ${t.whites.slice(1).map((n, i) => n - t.whites[i]).join(", ")}.`;
  if (strategy === "pairs") {
    let top = [t.whites[0], t.whites[1]];
    for (const a of t.whites) for (const b of t.whites) if (a < b && prep.together[a][b] > prep.together[top[0]][top[1]]) top = [a, b];
    const times = prep.together[top[0]][top[1]];
    return `${top[0]} and ${top[1]} were drawn together ${times} time${times === 1 ? "" : "s"}.${megaHits}`;
  }
  if (strategy === "mix") {
    const list = (nums, key) => [...nums].sort((a, b) => a - b).map(n => `${n} (${prep.whites[n - 1][key]})`).join(", ");
    return `Hot, with times drawn: ${list(t.parts.hot, "hits")}. Overdue, with draws waited: ${list(t.parts.overdue, "gap")}.${megaHits}`;
  }
  const value = x => strategy === "overdue" ? x.gap : strategy === "recent" ? x.trend.toFixed(1) : x.hits;
  return (strategy === "overdue" ? "Draws since last seen: " : strategy === "recent" ? "Trend score: " : "Times drawn: ") + t.whites.map(n => value(prep.whites[n - 1])).join(", ") + (EXTRA ? `; ${G.extra} ${value(prep.megas[t.mega - 1])}.` : ".");
}
const filtersOn = () => FILTERS.filter(f => $("filter-" + f.id).checked).map(f => f.id);
function poolHtml(title, pool, removed, limit, filters) {
  const out = [...removed].sort((a, b) => a - b);
  return `<p><strong>${title}: ${pool.length - out.length} of ${pool.length} left</strong>` +
    (filters.length ? `<br><span class="muted">${out.length ? "Removed: " + out.join(", ") : "Nothing to remove from this pool."}</span>` : "") + "</p>" +
    (pool.length > limit ? "" : `<div class="pool">${pool.map(n => removed.has(n) ? `<s aria-label="${n} removed">${n}</s>` : `<span>${n}</span>`).join("")}</div>`);
}
function showPool(prep, filters) {
  $("pool").innerHTML = poolHtml(G.pool, prep.pool, prep.removed, POOL, filters) + (EXTRA ? poolHtml(G.extra + " pool", prep.megaPool, prep.megaRemoved, MEGA_POOL, filters) : "");
}
function options() { return {filters: filtersOn(), strategy: $("strategy").value, win: +$("window").value, count: +$("count").value}; }
function showTickets() {
  const o = options(), date = nextDate();
  const {prep, tickets} = makeTickets(draws, date, o.strategy, o.win, o.count, seed, o.filters);
  picks = {game: GAME, date, strategy: $("strategy").selectedOptions[0].text, history: NO_WINDOW.includes(o.strategy) ? "" : $("window").selectedOptions[0].text,
    filters: FILTERS.filter(f => o.filters.includes(f.id)).map(f => f.name), tickets: tickets.map(t => ({whites: t.whites, mega: t.mega}))};
  $("save").disabled = !tickets.length;
  $("savenote").textContent = "";
  showPool(prep, o.filters);
  $("next").textContent = nice(date);
  showDrawTime();
  $("filtercount").textContent = o.filters.length ? `(${o.filters.length} on)` : "(none on)";
  $("about").textContent = ABOUT[o.strategy];
  $("window").disabled = NO_WINDOW.includes(o.strategy);
  $("again").disabled = !RANDOM_ONLY.includes(o.strategy) && o.count === 1;
  $("tickets").innerHTML = `<p>For the draw on <strong>${nice(date)}</strong></p>` + tickets.map((t, i) =>
    `<div class="ticket"><strong>Ticket ${i + 1}</strong>${ballsHtml(t)}<p class="muted">${o.strategy === "spread" && !i ? RANDOM_TICKET + withExtra(` and a ${G.extra}`) + "." : reason(t, prep, o.strategy)}</p></div>`).join("") + (tickets.length === o.count ? "" : `<p class="notice">${tickets.length ? "The filters leave too few numbers for more different tickets." : "The filters leave too few numbers to make a ticket. Turn one off."}</p>`);
}
// The same replay as the backtest, listed draw by draw
// One block per draw: the numbers drawn, then every ticket with what it matched.
// Used by the Archive and by the best tickets in the Backtest.
function resultTable(groups) {
  const mark = (n, on) => on ? `<mark>${pad(n)}</mark>` : pad(n);
  // When the extra ball is not on the ticket, the ticket number equal to it gets an outline
  const main = (n, others) => !EXTRA && others.some(o => o.mega === n) ? `<mark class="bonus">${pad(n)}</mark>` : mark(n, others.some(o => o.whites.includes(n)));
  const numbers = (t, others) => t.whites.map(n => main(n, others)).join("-") +
    (t.mega ? ` <span class="mb">${G.short}:<b>${mark(t.mega, others.some(o => EXTRA ? o.mega === t.mega : o.whites.includes(t.mega)))}</b></span>` : "");
  const badge = r => isPrize(r) ? ` <b class="prize">${PRIZES[prizeRank(r)][2] === "Free play" ? "Free play" : "Prize"}</b>` : "";
  const result = r => r.waiting ? "Waiting" : matchText(r.hit, r.mega) + badge(r);
  return `<table><thead><tr><th>Date</th><th>Draw</th><th>Prediction</th><th>Result</th></tr></thead>${groups.map(g => `<tbody>${
    g.tickets.map((r, i) => `<tr>${i ? "" : `<td class="date" rowspan="${g.tickets.length}">${nice(g.draw.date)}</td><td class="draw" rowspan="${g.tickets.length}">${g.draw.whites ? numbers(g.draw, g.tickets.map(t => t.ticket)) : "No result yet"}</td>`
    }<td class="guess"><span class="no">#${r.no}</span>${numbers(r.ticket, g.draw.whites ? [g.draw] : [])}</td><td class="got">${result(r)}</td></tr>`).join("")}</tbody>`).join("")}</table>`;
}
function showArchive() {
  const o = options(), name = $("strategy").selectedOptions[0].text, groups = byDraw(archiveRows), n = archiveRows.length;
  $("morearchive").hidden = groups.length <= archiveShown;
  if (!n) { $("archivenote").innerHTML = "<p>The filters leave too few numbers to make predictions.</p>"; $("archivelist").innerHTML = ""; return; }
  const won = archiveRows.filter(isPrize).length, wonDraws = groups.filter(g => g.tickets.some(isPrize)).length;
  const luck = sum(archiveRows.map(r => anyPrize(r.draw.date)));
  const filters = FILTERS.filter(f => o.filters.includes(f.id)).map(f => f.name).join(", ");
  $("archivenote").innerHTML = `<p>Strategy: <strong>${name}</strong>${filters ? ", with " + filters : ""}, <strong>${o.count} ticket${o.count === 1 ? "" : "s"}</strong> per draw. <span class="muted">To change this, open the Picks tab.</span></p>
    <p class="muted">These predictions were not saved at the time. The page works them out now for each draw, using only the draws before it. ${withExtra(`${G.short} means ${G.extra}.`, "B means the bonus number.")}</p>
    <p>${won} of ${n} tickets would have won a prize (${(100 * won / n).toFixed(1)}%). Random picks: about ${Math.round(luck)}.${o.count > 1 ? ` At least one ticket won in ${wonDraws} of ${groups.length} draws.` : ""}</p>`;
  $("archivelist").innerHTML = resultTable(groups.slice(0, archiveShown));
}
function showBacktest() {
  const o = options();
  if (draws.length <= WARMUP) { $("backtestresult").innerHTML = `<p>More than ${WARMUP} draws are needed for this test.</p>`; return; }
  const r = backtest(draws, o.strategy, NO_WINDOW.includes(o.strategy) ? 0 : o.win, o.filters, o.count);
  archiveRows = byDraw(r.rows).reverse().flatMap(g => g.tickets);      // newest draw first
  showArchive();
  if (!r.n) { $("backtestresult").innerHTML = "<p>The filters leave too few numbers to test this strategy.</p>"; return; }
  const more = details(r.rows), money = n => "$" + n.toLocaleString("en-US"), about = n => n < 1 ? "&lt; 1" : n.toFixed(0);
  const prizes = (text, one, many) => { const n = sum(more.tiers.filter(t => t.prize === text).map(t => t.won)); return n ? [`${n} ${n === 1 ? one : many}`] : []; };
  const extras = [...prizes("Jackpot", "jackpot", "jackpots"), ...PRIZES.filter(p => / for life$/.test(p[2])).flatMap(p => prizes(p[2], `prize of ${p[2]}`, `prizes of ${p[2]}`)), ...prizes("Shared", "shared prize", "shared prizes"), ...prizes("Free play", "free play", "free plays")];
  const avg = r.whites / r.n, exp = AVERAGE;
  const z = (r.whites - r.n * exp) / Math.sqrt(r.variance);
  const verdict = Math.abs(z) < 2 ? "This is within the normal range of luck. There is no real difference from random picks."
    : `This is a little ${z > 0 ? "above" : "below"} the normal range of luck. With several strategies and settings to try, that happens by chance now and then, and it says nothing about future draws.`;
  const pickName = $("strategy").selectedOptions[0].text, history = NO_WINDOW.includes(o.strategy) ? "" : `, ${$("window").selectedOptions[0].text.toLowerCase()}`;
  $("backtestresult").innerHTML = `<p>Testing <strong>${pickName}</strong>${history}. <span class="muted">To change this, open the Picks tab.</span></p><p><strong>${o.count} ticket${o.count === 1 ? "" : "s"}</strong> for each of ${r.skipped ? "" : "the last "}${r.played} draws${NO_PAST.includes(o.strategy) ? "" : ", using only the draws before it"}.${o.filters.length ? " Filters on: " + FILTERS.filter(f => o.filters.includes(f.id)).map(f => f.name).join(", ") + "." : ""}${r.skipped ? ` In ${r.skipped} more draws, the filters left too few numbers to make a ticket.` : ""}</p>
    <div class="stats"><div><span class="muted">${G.balls} matched per ticket</span><b>${avg.toFixed(3)}</b><span class="muted">Random picks: ${exp.toFixed(3)}</span></div>
${EXTRA ? `    <div><span class="muted">${G.extra} matched</span><b>${(100 * r.mega / r.n).toFixed(1)}%</b><span class="muted">Random picks: ${(100 * r.megaChance / r.n).toFixed(1)}%</span></div>
` : ""}    <div><span class="muted">Tickets that won a prize</span><b>${more.won} of ${r.n.toLocaleString("en-US")}</b><span class="muted">Random picks: about ${more.expected.toFixed(0)}, normally ${more.low} to ${more.high}</span></div>${o.count > 1 ? `
    <div><span class="muted">Draws with at least one prize</span><b>${more.wonDraws} of ${r.played}</b><span class="muted">${(100 * more.wonDraws / r.played).toFixed(1)}% of draws</span></div>` : ""}
    <div><span class="muted">Most draws in a row without a prize</span><b>${more.longest}</b><span class="muted">${more.wait ? `${more.wait} since the last prize` : "The latest draw won a prize"}</span></div></div>
    <p><strong>${G.balls}:</strong> ${verdict}${o.strategy === "spread" && o.count === 1 ? " This test plays one ticket per draw, so it cannot show the effect of spreading several." : ""}</p>
    <h3>Cost and winnings</h3>
    <p>At today's price of ${money(TICKET_PRICE)} a ticket, these ${r.n.toLocaleString("en-US")} tickets would cost <strong>${money(more.cost)}</strong> and win back at least <strong>${money(more.winnings)}</strong>${extras.length ? ", plus " + extras.join(" and ") : ""}.</p>
    <p class="muted">${G.moneyNote}</p>
    <h3>Prizes won</h3>
    <p class="muted">${G.matchNote}</p>
    <table class="tiers"><thead><tr><th>Match</th><th class="n">${G.multiplier ? "Lowest prize" : "Prize"}</th><th class="n">This strategy</th><th class="n">Random picks</th></tr></thead><tbody>${
    more.tiers.map(t => `<tr><td>${matchText(t.hit, t.mega)}</td><td class="n">${typeof t.prize === "number" ? money(t.prize) : t.prize}</td><td class="n">${t.won}</td><td class="n">${about(t.expected)}</td></tr>`).join("")
    }<tr><td>No prize</td><td class="n">$0</td><td class="n">${r.n - more.won}</td><td class="n">${about(r.n - more.expected)}</td></tr></tbody></table>
    <h3>${G.balls} matched</h3>
    <table><thead><tr><th>${G.balls}</th><th class="n">This strategy</th><th class="n">Random picks</th></tr></thead><tbody>${
    r.table.map((c, k) => `<tr><td>${k}</td><td class="n">${c}</td><td class="n">${about(CHANCE[k] * r.n)}</td></tr>`).join("")}</tbody></table>
    <h3>All strategies compared</h3>
    <p class="muted">Same history setting, filters and number of tickets for each one. One strategy always comes out on top by luck, so the leader here is not a better choice for the next draw.</p>
    <div id="compare"></div>
    <h3>Year by year</h3>
    <p class="muted">A strategy that really worked would beat random picks nearly every year.</p>
    <table><thead><tr><th>Year</th><th class="n">Tickets</th><th class="n">${G.balls} per ticket</th><th class="n">Prizes</th><th class="n">Random prizes</th></tr></thead><tbody>${
    more.years.map(y => `<tr><td>${y.year}</td><td class="n">${y.n}</td><td class="n">${y.whites.toFixed(2)}</td><td class="n">${y.won}</td><td class="n">${about(y.expected)}</td></tr>`).join("")}</tbody></table>
    <h3>Best five tickets</h3>
    <div class="results">${resultTable(more.best.map(t => ({draw: t.draw, tickets: [t]})))}</div>
    <h3>How this test works</h3>
    <ul><li>The page goes back to each past draw and makes the number of tickets set in the Picks tab, using only the draws before it.</li>
    <li>It compares each ticket with the numbers that were drawn. The first ${WARMUP} draws are used only as history.</li>
    <li>"Random picks" is the exact average expected from tickets chosen with no strategy.</li></ul>`;
  showCompare();
}
// Testing every strategy takes a moment on a phone, so this waits until the tab is open and
// tests one strategy at a time. Results are kept until the settings or the draws change.
const compared = new Map();
let compareTimer;
function showCompare() {
  clearTimeout(compareTimer);
  if (!$("compare") || $("panel-backtest").hidden) return;
  const o = options(), choices = [...$("strategy").options];
  const key = s => [s, NO_WINDOW.includes(s) ? 0 : o.win, o.filters, o.count, draws.length].join("|");
  const cells = s => {
    const c = compared.get(key(s));
    if (!c) return `<td class="n" colspan="${withExtra(3, 2)}">Testing...</td>`;
    return c.n ? `<td class="n">${(c.whites / c.n).toFixed(3)}</td>${EXTRA ? `<td class="n">${(100 * c.mega / c.n).toFixed(1)}%</td>` : ""}<td class="n">${(100 * c.won / c.n).toFixed(1)}%</td>` : `<td class="n" colspan="${withExtra(3, 2)}">Too few numbers left</td>`;
  };
  const tested = draws.slice(WARMUP), share = f => (100 * sum(tested.map(f)) / tested.length).toFixed(1);
  $("compare").innerHTML = `<table><thead><tr><th>Strategy</th><th class="n">${G.balls} per ticket</th>${withExtra(`<th class="n">${G.extra}</th>`)}<th class="n">Won a prize</th></tr></thead><tbody>${
    choices.map(c => `<tr${c.value === o.strategy ? ` class="chosen"` : ""}><td>${c.text}</td>${cells(c.value)}</tr>`).join("")
    }<tr><td>Random picks</td><td class="n">${AVERAGE.toFixed(3)}</td>${EXTRA ? `<td class="n">${share(d => 1 / megaTop(d.date))}%</td>` : ""}<td class="n">${share(d => anyPrize(d.date))}%</td></tr></tbody></table>`;
  const next = choices.map(c => c.value).find(s => !compared.has(key(s)));
  if (next) compareTimer = setTimeout(() => {
    const r = backtest(draws, next, NO_WINDOW.includes(next) ? 0 : o.win, o.filters, o.count);
    compared.set(key(next), {n: r.n, whites: r.whites, mega: r.mega, won: r.rows.filter(isPrize).length});
    showCompare();
  }, 20);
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
  const win = +$("window").value;
  if (!EXTRA) {
    $("freqnote").textContent = `Change the number of draws with “History to use” in the Picks tab. Last ${lastN(draws, win).length} draws. Bonus numbers are not counted, because a ticket does not choose one.`;
    $("freq").replaceChildren(chart(G.balls, tally(draws, TOP, win, d => d.whites)));
    return;
  }
  const top = megaTop(nextDate()), era = draws.filter(d => megaTop(d.date) === top);
  const n = lastN(draws, win).length, m = lastN(era, win).length;
  $("freqnote").textContent = `Change the number of draws with “History to use” in the Picks tab. ${G.balls}: last ${n} draws. ${G.extra}: last ${m} draws${era.length < draws.length ? ` since its range changed to 1–${top} in April 2025` : ""}.`;
  $("freq").replaceChildren(chart(G.balls, tally(draws, TOP, win, d => d.whites)), chart(G.extra, tally(era, top, win, d => [d.mega])));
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
    list.slice(0, shown).map(d => `<tr><td>${nice(d.date)}</td><td><b>${d.whites.map(pad).join("-")}</b> <span class="mb">${G.short}:<b>${pad(d.mega)}</b></span></td></tr>`).join("")}</tbody></table>` : "";
  $("more").hidden = list.length <= shown;
}
function showAll() { mergeDraws(); if (!draws.length) return; showLatest(); showTickets(); showBacktest(); showFrequency(); fillMonths(); showHistory(); showSaved(); showCheckDate(); }
