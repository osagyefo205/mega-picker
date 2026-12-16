"use strict";
// ---------- Buttons and menus ----------
$("strategy").onchange = $("window").onchange = () => { showTickets(); showBacktest(); showFrequency(); };
$("count").onchange = showTickets;

// One tick box per filter; the choice is remembered on this device
let savedFilters = [];
try { savedFilters = JSON.parse(localStorage.getItem("megaFilters") || "[]"); } catch (e) { /* start with none */ }
$("filters").insertAdjacentHTML("beforeend", FILTERS.map(f =>
  `<label class="tick"><input type="checkbox" id="filter-${f.id}"${savedFilters.includes(f.id) ? " checked" : ""}><span>${f.name}<small>${f.about}</small></span></label>`).join(""));
$("filters").onchange = () => {
  try { localStorage.setItem("megaFilters", JSON.stringify(filtersOn())); } catch (e) { /* works until the page closes */ }
  showTickets(); showBacktest();
};
$("again").onclick = () => { seed++; showTickets(); };
// Searching looks in every month; choosing a month clears the search
$("search").oninput = () => { $("month").value = ""; shown = 10; showHistory(); };
$("month").onchange = () => { $("search").value = ""; shown = 10; showHistory(); };
$("more").onclick = () => { shown += 20; showHistory(); };
$("retry").onclick = checkForDraws;
// Phones keep pages open for days, so check again when the visitor comes back
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForDraws(); });

// ---------- Start the page (this file loads last) ----------
$("nodata").hidden = HISTORY.length > 0;
showAll();
checkForDraws();
