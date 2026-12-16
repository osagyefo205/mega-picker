"use strict";
// ---------- Check my ticket ----------
// Compares numbers the visitor played with a stored draw. Nothing typed here is saved or sent.
const BOXES = PICK + (EXTRA ? 1 : 0);
$("myballs").innerHTML = Array.from({length: BOXES}, (x, i) =>
  `<input inputmode="numeric" maxlength="2" autocomplete="off" aria-label="${i < PICK ? "Number " + (i + 1) : G.extra}"${i < PICK ? "" : ` class="mega"`}>`).join("");
$("myhint").textContent = withExtra("Five white balls from 1 to 70, then the Mega Ball in the gold box.", "Your six numbers from 1 to 49. Leave out the bonus number, because it is not on your ticket.");
const boxes = [...$("myballs").children];
let dateChosen = false;

function showCheckDate() {                   // starts on the newest draw, and follows it until the visitor picks a date
  if (!dateChosen) $("mydate").value = draws[draws.length - 1].date;
  $("mydate").min = draws[0].date;
}
// The ticket as {whites, mega}, or a text saying what is wrong
function readTicket(date) {
  const typed = boxes.map(b => b.value.trim()), nums = typed.map(Number), whites = nums.slice(0, PICK), top = megaTop(date);
  if (typed.some(t => !t)) return `Fill in all ${BOXES} boxes.`;
  if (typed.some(t => !/^\d+$/.test(t)) || whites.some(n => n < 1 || n > TOP)) return `${EXTRA ? "White balls" : "Numbers"} must be from 1 to ${TOP}.`;
  if (new Set(whites).size < PICK) return "The same number is there twice.";
  if (EXTRA && (nums[PICK] < 1 || nums[PICK] > top)) return `The Mega Ball must be from 1 to ${top} for this draw.`;
  return {whites: whites.sort((a, b) => a - b), mega: EXTRA ? nums[PICK] : null};
}
function readDraw(date) {
  if (!date) return "Choose the date of the draw.";
  if (date < draws[0].date) return `The stored draws start on ${nice(draws[0].date)}.`;
  if (!G.days.includes(utc(date).getUTCDay())) return `${nice(date)} was not a draw day. ${G.name} is drawn on ${G.dayNames.replace("or", "and")}.`;
  if (date > lastFinishedDay()) return `The draw on ${nice(date)} has not been held yet.`;
  return draws.find(d => d.date === date) || `The result for ${nice(date)} is not here yet. Try again later.`;
}
function prizeText(r, date) {
  if (!isPrize(r)) return ["No prize", ""];
  const prize = PRIZES[prizeRank(r)][2];
  if (date < G.prizesFrom) return ["You won a prize", "Prizes were different at the time of this draw, so check the amount with the lottery."];
  if (prize === "Free play") return ["You won a free play", ""];
  if (prize === "Shared") return ["You won a share of the prize pool", "The amount changes with each draw. Check it with the lottery."];
  if (prize === "Jackpot") return ["You won the jackpot", "It is shared if more than one ticket won."];
  const amount = "$" + prize.toLocaleString("en-US");
  return EXTRA ? [`You won at least ${amount}`, "The multiplier on your ticket decides the exact amount. In California, prizes are different."]
    : [`You won ${amount}`, r.hit === PICK ? "It is shared if more than one ticket won." : ""];
}
function matchedWords(r) {
  const many = r.hit === 1 ? "" : "s", extra = `the ${EXTRA ? "Mega Ball" : "bonus number"}`;
  const parts = [r.hit ? `${r.hit} ${EXTRA ? "white ball" : "number"}${many}` : "", r.mega ? extra : ""].filter(Boolean);
  return parts.length ? `You matched ${parts.join(" and ")}` : "You matched nothing";
}
function checkTicket() {
  const date = $("mydate").value, draw = readDraw(date), ticket = typeof draw === "string" ? draw : readTicket(date);
  const wrong = [draw, ticket].find(x => typeof x === "string");
  if (wrong) { $("myresult").innerHTML = `<p class="notice"></p>`; $("myresult").firstChild.textContent = wrong; return; }
  const r = {...score(ticket, draw), ticket, draw}, [title, note] = prizeText(r, date);
  const ball = (n, on, mega) => `<span class="ball${mega ? " mega" : ""}${on ? "" : " miss"}" aria-label="${n}${on ? " matched" : ""}">${n}</span>`;
  const gotBonus = n => !EXTRA && n === draw.mega;
  $("myresult").innerHTML = `<div class="ticket"><strong class="outcome">${title}</strong><p>${matchedWords(r)} in the draw on ${nice(date)}.${note ? " " + note : ""}</p>
    <p class="muted">Your ticket</p><div class="balls">${ticket.whites.map(n => ball(n, draw.whites.includes(n) || gotBonus(n), gotBonus(n))).join("")}${EXTRA ? ball(ticket.mega, r.mega, true) : ""}</div>
    <p class="muted">Drawn</p>${ballsHtml(draw)}
    <p class="muted">${withExtra("", "This does not check Encore or the Gold Ball Draw. ")}Always confirm a win with the official lottery.</p></div>`;
}
$("myticket").onsubmit = e => { e.preventDefault(); checkTicket(); };
$("mydate").onchange = () => { dateChosen = true; };
$("myticket").oninput = () => { $("myresult").textContent = ""; };      // an old result must not sit next to new numbers
boxes.forEach((box, i) => {
  box.oninput = () => { if (box.value.length === 2 && boxes[i + 1]) boxes[i + 1].focus(); };
  box.onfocus = () => box.select();
  box.onpaste = e => {                       // a whole line of numbers fills all the boxes
    const nums = e.clipboardData.getData("text").match(/\d+/g) || [];
    if (nums.length < 2) return;
    e.preventDefault();
    nums.slice(0, BOXES - i).forEach((n, k) => { boxes[i + k].value = n.slice(0, 2); });
    $("myresult").textContent = "";
  };
});
