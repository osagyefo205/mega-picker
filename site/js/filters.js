"use strict";
// ---------- Pattern filters ----------
// A filter removes numbers from the pools before any ticket is made. "mega" is used only in games
// where the extra ball is chosen on the ticket.
// To add one, add an entry here: both functions get all earlier draws and return the numbers to take out.
const lastDraw = past => past[past.length - 1];
const besides = nums => nums.flatMap(n => [n - 1, n + 1]).filter(n => !nums.includes(n));
const repeated = nums => [...new Set(nums.filter((n, i) => nums.indexOf(n) !== i))];
const unseen = (past, top, get, draws) => {
  const seen = new Set(past.slice(-draws).flatMap(get));
  return Array.from({length: top}, (x, i) => i + 1).filter(n => !seen.has(n));
};
const FILTERS = [
  {id: "neverAgain", name: "Never Again", about: `Removes the numbers of the last draw${withExtra(" from both pools")}.`,
   whites: past => lastDraw(past).whites, mega: past => [lastDraw(past).mega]},
  {id: "tooHot", name: "Too Hot", about: "Removes numbers drawn 2 or more times in the last 5 draws.",
   whites: past => repeated(past.slice(-5).flatMap(d => d.whites)), mega: past => repeated(past.slice(-5).map(d => d.mega))},
  {id: "noNeighbours", name: "No Neighbours", about: "Removes numbers right next to those of the last draw.",
   whites: past => besides(lastDraw(past).whites), mega: past => besides([lastDraw(past).mega])},
  {id: "longGone", name: "Long Gone", about: `Removes ${G.word}s not seen for 30 or more draws${withExtra(`, and ${G.extra}s not seen for ${G.extraGone} or more`)}.`,
   whites: past => unseen(past, TOP, d => d.whites, 30), mega: past => unseen(past, megaTop(past[0].date), d => [d.mega], G.extraGone)},
  {id: "noBirthdays", name: "No Birthdays", about: `Removes ${G.word}s 1 to 31, which many people play.${withExtra(` The ${G.extra} is not affected.`)}`,
   whites: () => Array.from({length: 31}, (x, i) => i + 1), mega: () => []}
];

// Returns the numbers the chosen filters take out of this pool. "kind" is "whites" or "mega".
function removedBy(pool, past, on, kind) {
  const out = new Set();
  for (const f of FILTERS) if (on.includes(f.id)) for (const n of f[kind](past)) if (pool.includes(n)) out.add(n);
  return out;
}
