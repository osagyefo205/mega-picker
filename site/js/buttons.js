"use strict";
// ---------- Choosing a game ----------
// The page starts again with the other game and stays on the same tab
$("game").innerHTML = Object.entries(GAMES).map(([id, g]) => `<option value="${id}">${g.name}</option>`).join("");
$("game").value = GAME;
$("game").onchange = () => {
  const id = $("game").value;
  try { localStorage.setItem("chosenGame", id); } catch (e) { /* the address still has it */ }
  location.href = `?game=${id}${location.hash}`;
};
document.title = `${G.name} Number Picker`;
$("source").textContent = G.source;

// ---------- Buttons and menus ----------
$("strategy").onchange = $("window").onchange = () => { showTickets(); showBacktest(); showFrequency(); };
$("count").onchange = () => { showTickets(); showBacktest(); };

// One tick box per filter; the choice is remembered on this device
let savedFilters = [];
try { savedFilters = JSON.parse(localStorage.getItem("megaFilters") || "[]"); } catch (e) { /* start with none */ }
$("filters").insertAdjacentHTML("beforeend", FILTERS.map(f =>
  `<label class="tick"><input type="checkbox" id="filter-${f.id}"${savedFilters.includes(f.id) ? " checked" : ""}><span>${f.name}<small>${f.about}</small></span></label>`).join(""));
// Filters start folded on phones, to keep the tickets close
$("filterbox").open = filtersOn().length > 0 || matchMedia("(min-width:960px)").matches;
$("filters").onchange = () => {
  try { localStorage.setItem("megaFilters", JSON.stringify(filtersOn())); } catch (e) { /* works until the page closes */ }
  showTickets(); showBacktest();
};
$("save").onclick = savePicks;
$("download").onclick = downloadSaved;
$("again").onclick = () => { seed++; showTickets(); };
// Searching looks in every month; choosing a month clears the search
$("search").oninput = () => { $("month").value = ""; shown = 10; showHistory(); };
$("month").onchange = () => { $("search").value = ""; shown = 10; showHistory(); };
$("morearchive").onclick = () => { archiveShown += 20; showArchive(); };
$("more").onclick = () => { shown += 20; showHistory(); };
$("retry").onclick = checkForDraws;
// Phones keep pages open for days, so check again when the visitor comes back
document.addEventListener("visibilitychange", () => { if (!document.hidden) { showDrawTime(); checkForDraws(); } });

// Night and day mode: follows the device until the visitor chooses
const deviceDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (document.documentElement.dataset.theme || (deviceDark.matches ? "dark" : "light")) === "dark";
function showTheme() {
  const label = isDark() ? "Switch to day mode" : "Switch to night mode";
  $("theme").setAttribute("aria-label", label);
  $("theme").title = label;
  $("theme").querySelector(".sun").toggleAttribute("hidden", !isDark());
  $("theme").querySelector(".moon").toggleAttribute("hidden", isDark());
}
$("theme").onclick = () => {
  const theme = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("megaTheme", theme); } catch (e) { /* works until the page closes */ }
  showTheme();
};
deviceDark.addEventListener("change", showTheme);
showTheme();

// ---------- Start the page (this file loads last) ----------
$("nodata").hidden = HISTORY.length > 0;
showAll();
checkForDraws();
