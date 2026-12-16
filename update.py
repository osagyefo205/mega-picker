#!/usr/bin/env python3
"""Refresh the Lotto 6/49, Daily Grand and Mega Millions draws: one file in site/js and one CSV for each game.

Usage: python3 update.py          fetch new draws only
       python3 update.py --full   fetch the whole available history again

Uses only the Python standard library.
"""
import csv
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
URL = "https://www.ggdfeed.top/apps/past-results.php?state={state}&game={code}&mon={m}&year={y}"
START = "/*DRAWS-START*/"
END = "/*DRAWS-END*/"
MB24_FROM = dt.date(2025, 4, 8)     # Mega Ball range went from 1-25 to 1-24
EMPTY_LIMIT = 3
PAUSE = 1.0

MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


class Game:
    def __init__(self, name, state, code, draws, history, pick, top, extra, first_month, header):
        self.name, self.state, self.code = name, state, code
        self.draws = os.path.join(ROOT, "site", "js", draws)
        self.history = os.path.join(ROOT, history)
        self.pick, self.top, self.extra = pick, top, extra      # extra: letters before the extra ball, if any
        self.first_month, self.header = first_month, header
        self.row = re.compile(
            r"(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (" + "|".join(MONTHS) + r") (\d{1,2}), (\d{4})"
            r"\s+(\d{1,2}(?:-\d{1,2}){" + str(pick - 1) + r"})\s+" + extra + r":\s*(\d{1,2})"
        )


LOTTO = Game("Lotto 6/49", "ON", "NALOT649", "draws-649.js", "lotto-649-history.csv", 6, 49, "BB",
             (2019, 1), ["date", "ball1", "ball2", "ball3", "ball4", "ball5", "ball6", "bonus"])
DAILY = Game("Daily Grand", "ON", "NADG", "draws-daily.js", "daily-grand-history.csv", 5, 49, "",
             (2016, 10), ["date", "ball1", "ball2", "ball3", "ball4", "ball5", "grand_number"])
# White balls have been 1-70 since 31 Oct 2017
MEGA = Game("Mega Millions", "CA", "MUMM", "draws.js", "mega-millions-history.csv", 5, 70, "MB",
            (2017, 10), ["date", "ball1", "ball2", "ball3", "ball4", "ball5", "mega_ball"])


def check(day, whites, extra, game):
    """Raise ValueError if a draw is impossible."""
    if len(set(whites)) != game.pick or not all(1 <= n <= game.top for n in whites):
        raise ValueError(f"{day}: bad numbers {whites}")
    if game is MEGA:
        good = 1 <= extra <= (24 if day >= MB24_FROM else 25)
    elif game is DAILY:
        good = 1 <= extra <= 7
    else:
        good = 1 <= extra <= game.top and extra not in whites
    if not good:
        raise ValueError(f"{day}: bad extra ball {extra}")


def parse(page, year, month, game=MEGA):
    """Return the draws of one month.

    The site answers an unavailable month with recent draws instead of an
    error, so rows from any other month are dropped.
    """
    text = html.unescape(re.sub(r"<[^>]+>", " ", page))
    text = re.sub(r"\s+", " ", text)
    draws = {}
    for mon, d, y, whites, mega in game.row.findall(text):
        day = dt.date(int(y), MONTHS.index(mon) + 1, int(d))
        if (day.year, day.month) != (year, month):
            continue
        nums = sorted(int(n) for n in whites.split("-"))
        check(day, nums, int(mega), game)
        draws[day.isoformat()] = nums + [int(mega)]
    return draws


def fetch(year, month, game=MEGA):
    req = urllib.request.Request(
        URL.format(state=game.state, code=game.code, m=month, y=year), headers={"User-Agent": "Mozilla/5.0 (draw-history updater)"}
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read().decode("utf-8", "replace")


def previous(year, month):
    return (year - 1, 12) if month == 1 else (year, month - 1)


def load(source):
    """Return (text before data, draws, text after data)."""
    if source.count(START) != 1 or source.count(END) != 1:
        raise ValueError("the draws file does not contain exactly one draw data block")
    before, rest = source.split(START)
    block, after = rest.split(END)
    rows = json.loads(block.strip() or "[]")
    return before, {r[0]: r[1:] for r in rows}, after


def collect(today, stored, get=fetch, pause=PAUSE, game=MEGA):
    """Walk back from this month. Returns (new draws, months without rows)."""
    stop = game.first_month
    if stored:
        newest = max(stored)
        stop = (int(newest[:4]), int(newest[5:7]))
    found, empty, run = {}, [], []
    year, month = today.year, today.month
    while (year, month) >= stop:
        rows = parse(get(year, month, game), year, month, game)
        print(f"{year}-{month:02d}: {len(rows)} draws")
        if rows:
            found.update(rows)
            empty += run            # a gap with older data behind it
            run = []
        else:
            run.append(f"{year}-{month:02d}")
            if not stored and len(run) >= EMPTY_LIMIT:
                break
        year, month = previous(year, month)
        if (year, month) >= stop:
            time.sleep(pause)
    return found, empty


def update(game=MEGA, path=None, csv_path=None, full=False, today=None, get=fetch, pause=PAUSE):
    path, csv_path = path or game.draws, csv_path or game.history
    print(game.name)
    with open(path, encoding="utf-8") as f:
        before, stored, after = load(f.read())
    found, empty = collect(today or dt.date.today(), {} if full else stored, get, pause, game)
    if not stored and not found:
        raise ValueError("no draws found; the site layout may have changed")
    merged = {**stored, **found}
    added = len(merged) - len(stored)
    rows = ",\n".join(
        json.dumps([day] + merged[day], separators=(",", ":")) for day in sorted(merged)
    )
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(f"{before}{START}[\n{rows}\n]{END}{after}")
    with open(csv_path + ".tmp", "w", encoding="utf-8", newline="") as f:
        out = csv.writer(f)
        out.writerow(game.header)
        out.writerows([day] + merged[day] for day in sorted(merged))
    os.replace(csv_path + ".tmp", csv_path)
    os.replace(tmp, path)
    if empty:
        print("Months with no draws:", ", ".join(empty))
    print(f"{added} added, {len(merged)} stored, {min(merged)} to {max(merged)}")
    return added


if __name__ == "__main__":
    failed = False
    for game in (LOTTO, DAILY, MEGA):          # a problem with one game does not stop the other
        try:
            update(game, full="--full" in sys.argv[1:])
        except (OSError, ValueError) as err:
            failed = True
            print(f"{game.name}: update failed, its files were not changed: {err}\n"
                  "If the CSV is open in another program, close it and try again.", file=sys.stderr)
    sys.exit(failed)
