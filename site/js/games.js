"use strict";
// ---------- The games ----------
// Everything that differs between games is here. To add one, add an entry, its draws file and a menu option.
//   pick, top    numbers on a ticket, and the highest number
//   extraPicked  true: the extra ball is chosen on the ticket and has its own range (Mega Ball)
//                false: it comes from the same numbers and is only drawn (bonus)
//   word         what one main number is called
//   extraPool    how many extra balls the strategies choose from; extraGone: draws unseen before "Long Gone" removes one
//   extraRecent  draws of extra balls that "Not recent" leaves out, when it is fewer than for the main numbers
//   prizesFrom   first draw with today's prizes
//   prizes       biggest first: main numbers matched, extra matched (null: either way), lowest prize.
//                A text instead of an amount means there is no fixed amount.
const MB24_FROM = "2025-04-08";
const GAMES = {
  lotto649: {
    name: "Lotto 6/49", draws: typeof BUILT_IN_649 === "undefined" ? [] : BUILT_IN_649, store: "lotto649AddedDraws", live: false, file: "js/draws-649.js",
    pick: 6, top: 49, days: [3, 6], dayNames: "Wednesday or Saturday", hour: 22, minute: 30, time: "10:30 PM",
    extraPicked: false, extra: "Bonus", short: "B", extraTop: () => 49, mixHot: 10,
    word: "number", column: "Number", balls: "Main numbers", pool: "Number pool", hit: n => `${n} number${n === 1 ? "" : "s"}`, shortHit: n => n,
    price: 3, prizesFrom: "2022-09-14",
    prizes: [[6, null, 5000000], [5, true, "Shared"], [5, false, "Shared"], [4, null, "Shared"], [3, null, 10], [2, true, 5], [2, false, "Free play"]],
    ticketHint: "Your six numbers from 1 to 49. Leave out the bonus number, because it is not on your ticket.",
    notChecked: "This does not check Encore or the Gold Ball Draw. ",
    matchNote: "B means the ticket also had the bonus number. Shared prizes change with each draw.",
    moneyNote: "This counts only the fixed prizes. Every play also enters the Gold Ball Draw with a separate number that nobody can choose, so it is not tested here.",
    csv: "lotto-649", source: "Draw history from ggdfeed.top."
  },
  daily: {
    name: "Daily Grand", draws: typeof BUILT_IN_DAILY === "undefined" ? [] : BUILT_IN_DAILY, store: "dailyAddedDraws", live: false, file: "js/draws-daily.js",
    pick: 5, top: 49, days: [1, 4], dayNames: "Monday or Thursday", hour: 22, minute: 30, time: "10:30 PM",
    extraPicked: true, extra: "Grand Number", short: "GN", extraTop: () => 7, mixHot: 12,
    extraPool: 5, extraGone: 15, extraRecent: 2, word: "main number", column: "Main", balls: "Main numbers", pool: "Main number pool", hit: n => `${n} number${n === 1 ? "" : "s"}`, shortHit: n => n,
    price: 3, prizesFrom: "",
    prizes: [[5, true, "$1,000 a day for life"], [5, false, "$25,000 a year for life"], [4, true, 1000], [4, false, 500], [3, true, 100], [3, false, 20], [2, true, 10], [1, true, 4], [0, true, "Free play"]],
    ticketHint: "Five main numbers from 1 to 49, then the Grand Number from 1 to 7 in the gold box.",
    notChecked: "This does not check Encore or the Bonus Draws. ",
    matchNote: "GN means the Grand Number matched too.",
    moneyNote: "This uses today's prizes. Bonus Draws, held on some dates, are not tested here.",
    csv: "daily-grand", source: "Draw history from ggdfeed.top."
  },
  mega: {
    name: "Mega Millions", draws: typeof BUILT_IN === "undefined" ? [] : BUILT_IN, store: "megaAddedDraws", live: true, file: "js/draws.js",
    pick: 5, top: 70, days: [2, 5], dayNames: "Tuesday or Friday", hour: 23, minute: 0, time: "11 PM",
    extraPicked: true, extra: "Mega Ball", short: "MB", extraTop: date => date >= MB24_FROM ? 24 : 25, mixHot: 12,
    extraPool: 8, extraGone: 50, word: "white ball", column: "White", balls: "White balls", pool: "White ball pool", hit: n => `${n} white`, shortHit: n => `${n} white`,
    price: 5, prizesFrom: MB24_FROM,
    prizes: [[5, true, "Jackpot"], [5, false, 2000000], [4, true, 20000], [4, false, 1000], [3, true, 400], [3, false, 20], [2, true, 20], [1, true, 14], [0, true, 10]],
    ticketHint: "Five white balls from 1 to 70, then the Mega Ball in the gold box.", notChecked: "", multiplier: true,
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
const withExtra = (text, without = "") => EXTRA ? text : without;       // words about the extra ball's own pool
// What a ticket matched, in words: "2 white + MB", "3 numbers", "2 + B"
function matchText(hit, extra) {
  if (!extra) return hit ? G.hit(hit) : "No match";
  return hit ? `${G.shortHit(hit)} + ${G.short}` : EXTRA ? G.short : "Bonus only";
}
// How a ticket did in a draw. "mega" is true when the extra ball matched.
const score = (t, d) => ({hit: t.whites.filter(n => d.whites.includes(n)).length, mega: EXTRA ? t.mega === d.mega : t.whites.includes(d.mega)});
