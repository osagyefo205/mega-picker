"use strict";
// ---------- The games ----------
// Everything that differs between games is here. To add one, add an entry, its draws file and a menu option.
//   pick, top    numbers on a ticket, and the highest number
//   extraPicked  true: the extra ball is chosen on the ticket and has its own range (Mega Ball)
//                false: it comes from the same numbers and is only drawn (bonus)
//   prizesFrom   first draw with today's prizes
//   prizes       biggest first: main numbers matched, extra matched (null: either way), lowest prize.
//                A text instead of an amount means there is no fixed amount.
const MB24_FROM = "2025-04-08";
const GAMES = {
  lotto649: {
    name: "Lotto 6/49", draws: typeof BUILT_IN_649 === "undefined" ? [] : BUILT_IN_649, store: "lotto649AddedDraws", live: false, file: "js/draws-649.js",
    pick: 6, top: 49, days: [3, 6], dayNames: "Wednesday or Saturday", hour: 22, minute: 30, time: "10:30 PM",
    extraPicked: false, extra: "Bonus", short: "B", extraTop: () => 49, mixHot: 10,
    balls: "Main numbers", pool: "Number pool", hit: n => `${n} number${n === 1 ? "" : "s"}`, shortHit: n => n,
    price: 3, prizesFrom: "2022-09-14",
    prizes: [[6, null, 5000000], [5, true, "Shared"], [5, false, "Shared"], [4, null, "Shared"], [3, null, 10], [2, true, 5], [2, false, "Free play"]],
    matchNote: "B means the ticket also had the bonus number. Shared prizes change with each draw.",
    moneyNote: "This counts only the fixed prizes. Every play also enters the Gold Ball Draw with a separate number that nobody can choose, so it is not tested here.",
    csv: "lotto-649", source: "Draw history from ggdfeed.top."
  },
  mega: {
    name: "Mega Millions", draws: typeof BUILT_IN === "undefined" ? [] : BUILT_IN, store: "megaAddedDraws", live: true, file: "js/draws.js",
    pick: 5, top: 70, days: [2, 5], dayNames: "Tuesday or Friday", hour: 23, minute: 0, time: "11 PM",
    extraPicked: true, extra: "Mega Ball", short: "MB", extraTop: date => date >= MB24_FROM ? 24 : 25, mixHot: 12,
    balls: "White balls", pool: "White ball pool", hit: n => `${n} white`, shortHit: n => `${n} white`,
    price: 5, prizesFrom: MB24_FROM,
    prizes: [[5, true, "Jackpot"], [5, false, 2000000], [4, true, 20000], [4, false, 1000], [3, true, 400], [3, false, 20], [2, true, 20], [1, true, 14], [0, true, 10]],
    matchNote: "MB means the Mega Ball matched too.",
    moneyNote: "This uses the lowest prize for each win. Real prizes are 2 to 10 times a base amount, chosen at random. Before April 2025, tickets and prizes were different.",
    csv: "mega-millions", source: "Draw history from ggdfeed.top. The newest draws may come from New York State open data."
  }
};
// The address decides (for example ?game=mega), then the last choice on this device, then the first game.
const GAME = (() => {
  let choice = new URLSearchParams(location.search).get("game");
  if (!Object.hasOwn(GAMES, choice)) try { choice = localStorage.getItem("chosenGame"); } catch (e) { /* use the first game */ }
  return Object.hasOwn(GAMES, choice) ? choice : "lotto649";
})();
const G = GAMES[GAME], PICK = G.pick, TOP = G.top, EXTRA = G.extraPicked, megaTop = G.extraTop;
const withExtra = (text, without = "") => EXTRA ? text : without;       // words about the Mega Ball pool
// What a ticket matched, in words: "2 white + MB", "3 numbers", "2 + B"
function matchText(hit, extra) {
  if (!extra) return hit ? G.hit(hit) : "No match";
  return hit ? `${G.shortHit(hit)} + ${G.short}` : EXTRA ? G.short : "Bonus only";
}
// How a ticket did in a draw. "mega" is true when the extra ball matched.
const score = (t, d) => ({hit: t.whites.filter(n => d.whites.includes(n)).length, mega: EXTRA ? t.mega === d.mega : t.whites.includes(d.mega)});
