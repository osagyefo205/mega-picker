"use strict";
// ---------- Saved predictions ----------
// Picks the visitor saved before a draw. They stay on this device; a web page cannot write files
// by itself, so "Download file" makes a copy that opens in a spreadsheet.
const SAVED = "megaPredictions";
let saved = [];
function loadSaved() {
  try { saved = JSON.parse(localStorage.getItem(SAVED) || "[]").filter(p => p && p.date && Array.isArray(p.tickets) && p.tickets.length); }
  catch (e) { saved = []; }
}
function storeSaved() {
  try { localStorage.setItem(SAVED, JSON.stringify(saved)); return true; } catch (e) { return false; }
}
const gameOf = p => p.game || "mega";          // the first version had only Mega Millions
const sameTickets = (a, b) => gameOf(a) === gameOf(b) && a.date === b.date && JSON.stringify(a.tickets) === JSON.stringify(b.tickets);

function savePicks() {
  const say = text => { $("savenote").textContent = text; };
  if (!picks || !picks.tickets.length) return say("There are no tickets to save.");
  // A page left open can still show picks for a draw that has already been held
  if (picks.date !== nextDate()) { showTickets(); return say("That draw has been held. These are new picks for the next one. Press Save again to keep them."); }
  loadSaved();                                // another tab may have saved something
  if (saved.some(p => sameTickets(p, picks))) return say("These picks are already saved. See the Archive tab.");
  saved.push({...picks, saved: new Date().toISOString()});
  if (!storeSaved()) { saved.pop(); return say("This browser does not allow saving. Private browsing can cause this."); }
  showSaved();
  say(`Saved for ${nice(picks.date)}. See the Archive tab for the result after the draw.`);
}
// One row per ticket. "draw" is missing until the result is known.
function savedRows(p) {
  const draw = draws.find(d => d.date === p.date);
  return p.tickets.map((t, i) => ({draw: draw || {date: p.date}, ticket: t, no: i + 1, waiting: !draw,
    ...(draw ? score(t, draw) : {hit: 0, mega: false})}));
}
const newestFirst = () => saved.filter(p => gameOf(p) === GAME).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.saved < b.saved ? 1 : -1);

function showSaved() {
  const list = newestFirst(), rows = list.flatMap(savedRows), known = rows.filter(r => !r.waiting);
  $("download").hidden = !list.length;
  $("savedsummary").textContent = !list.length ? "Nothing saved yet. Press Save these picks in the Picks tab before a draw, and the result will show here afterwards."
    : `${rows.length} ticket${rows.length === 1 ? "" : "s"} saved. ` + (known.length ? `${known.filter(isPrize).length} of ${known.length} with a result won a prize.` : "No results yet.");
  $("saved").replaceChildren(...list.map(p => {
    const box = document.createElement("div"), about = document.createElement("p"), remove = document.createElement("button");
    box.className = "savedset";
    about.className = "muted";
    about.textContent = [p.strategy, p.history, ...(p.filters || [])].filter(Boolean).join(", ");
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove saved picks for ${nice(p.date)}`);
    remove.onclick = () => {
      if (!confirm(`Remove the saved picks for ${nice(p.date)}?`)) return;
      loadSaved(); saved = saved.filter(x => !(sameTickets(x, p) && x.saved === p.saved)); storeSaved(); showSaved();
    };
    box.innerHTML = resultTable([{draw: savedRows(p)[0].draw, tickets: savedRows(p)}]);
    const foot = document.createElement("div");
    foot.className = "savedfoot"; foot.append(about, remove); box.append(foot);
    return box;
  }));
}

function savedFile() {
  const cell = x => /[",\n]/.test(x) ? `"${String(x).replace(/"/g, '""')}"` : x;
  const head = ["Draw date", "Saved at (UTC)", "Strategy", "History", "Filters", "Ticket",
    ...Array.from({length: PICK}, (x, i) => `${EXTRA ? "White" : "Number"} ${i + 1}`), ...(EXTRA ? [G.extra] : []),
    `Drawn ${EXTRA ? "white balls" : "numbers"}`, `Drawn ${G.extra}`, `${EXTRA ? "White balls" : "Numbers"} matched`, `${G.extra} matched`, "Prize"];
  const lines = newestFirst().reverse().flatMap(p => savedRows(p).map(r => [p.date, p.saved.slice(0, 16).replace("T", " "), p.strategy, p.history, (p.filters || []).join("; "), r.no, ...r.ticket.whites, ...(EXTRA ? [r.ticket.mega] : []),
    ...(r.waiting ? ["", "", "", "", "Not drawn yet"] : [r.draw.whites.join(" "), r.draw.mega, r.hit, r.mega ? "Yes" : "No", isPrize(r) ? "Yes" : "No"])]));
  return "﻿" + [head, ...lines].map(l => l.map(cell).join(",")).join("\r\n") + "\r\n";
}
function downloadSaved() {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([savedFile()], {type: "text/csv"}));
  link.download = G.csv + "-predictions.csv";
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
loadSaved();
