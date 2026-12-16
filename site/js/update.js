"use strict";
// ---------- Fetch new draws when one is due ----------
// ggdfeed.top does not let other web pages read it, so Mega Millions uses New York State open data.
// There is no such source for Lotto 6/49, so that looks for a newer copy of this site's own draws file,
// which the scheduled job on GitHub updates.
const SOURCE = "https://data.ny.gov/resource/5xaw-6ayf.json";
let checking = false;

function dueDates() { return draws.length ? scheduled(draws[draws.length - 1].date, lastFinishedDay()) : []; }

async function fetchStored(after) {
  const res = await fetch(G.file, {cache: "no-cache"});
  if (!res.ok) throw new Error("HTTP " + res.status);
  const block = (await res.text()).split("/*DRAWS-START*/")[1].split("/*DRAWS-END*/")[0];
  return JSON.parse(block).map(toDraw).filter(d => d.date > after && !problem(d));
}
async function fetchLive(after) {
  const query = new URLSearchParams({$where: `draw_date > '${after}T00:00:00'`, $order: "draw_date", $limit: "1000"});
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch(`${SOURCE}?${query}`, {signal: stop.signal});
    if (!res.ok) throw new Error("HTTP " + res.status);
    return (await res.json()).map(r => ({
      date: String(r.draw_date).slice(0, 10),
      whites: String(r.winning_numbers).trim().split(/\s+/).map(Number).sort((a, b) => a - b),
      mega: Number(r.mega_ball)
    })).filter(d => !problem(d));
  } finally { clearTimeout(timer); }
}

const fetchDraws = after => G.live ? fetchLive(after) : fetchStored(after);

async function checkForDraws() {
  if (checking || !draws.length) return;
  const due = dueDates(), say = (text, retry) => { $("status").textContent = text; $("retry").hidden = !retry; };
  if (!due.length) { if (!$("status").textContent) say("Up to date.", false); return; }
  checking = true;
  say("Checking for new draws…", false);
  try {
    const have = new Set(draws.map(d => d.date));
    const fresh = (await fetchDraws(draws[draws.length - 1].date)).filter(d => !have.has(d.date) && have.add(d.date));
    if (fresh.length) { added.push(...fresh); saveAdded(); }
    showAll();
    const left = dueDates(), got = fresh.length ? `${fresh.length} new draw${fresh.length === 1 ? "" : "s"} added. ` : "";
    say(got + (left.length ? `The result for ${nice(left[left.length - 1])} ${G.live ? "is not published yet." : "is not here yet. It is added automatically, usually by the next morning."}` : "Up to date."), left.length > 0);
  } catch (e) {
    showTickets();
    say(`Could not check for new draws. The result for ${nice(due[due.length - 1])} is not shown yet.`, true);
  } finally { checking = false; }
}
