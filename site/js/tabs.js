"use strict";
// ---------- Tabs ----------
// The open tab is kept in the address (for example #backtest), so refreshing or sharing the link keeps it.
const TABS = [...document.querySelectorAll("[role=tab]")];
const tabName = tab => tab.id.replace("tab-", "");

function openTab(name, remember) {
  const chosen = TABS.find(t => tabName(t) === name) || TABS[0];
  for (const t of TABS) {
    const on = t === chosen;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById("panel-" + tabName(t)).hidden = !on;
  }
  showCompare();                             // only does work when the Backtest tab is open
  if (remember) try { history.replaceState(null, "", "#" + tabName(chosen)); } catch (e) { /* the tab still opens */ }
  return chosen;
}
TABS.forEach((t, i) => {
  t.onclick = () => openTab(tabName(t), true);
  t.onkeydown = e => {
    const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    openTab(tabName(TABS[(next + TABS.length) % TABS.length]), true).focus();
  };
});
window.addEventListener("hashchange", () => openTab(location.hash.slice(1)));
document.getElementById("tabs").hidden = false;
openTab(location.hash.slice(1));
