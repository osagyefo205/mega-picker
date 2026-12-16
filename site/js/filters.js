"use strict";
// ---------- Pattern filters ----------
// A filter removes numbers from the white ball and Mega Ball pools before any ticket is made.
// To add one, add an entry here: both functions get all earlier draws and return the numbers to take out.
const FILTERS = [
  {id: "neverAgain", name: "Never Again", about: "Removes the numbers of the last draw from both pools.", 
   whites: past => past[past.length - 1].whites, mega: past => [past[past.length - 1].mega]}
];

// Returns the numbers the chosen filters take out of this pool. "kind" is "whites" or "mega".
function removedBy(pool, past, on, kind) {
  const out = new Set();
  for (const f of FILTERS) if (on.includes(f.id)) for (const n of f[kind](past)) if (pool.includes(n)) out.add(n);
  return out;
}
