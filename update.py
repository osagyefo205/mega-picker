#!/usr/bin/env python3
"""Refresh the Mega Millions draws in index.html and mega-millions-history.csv.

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

PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html")
CSV_NAME = "mega-millions-history.csv"   # written next to index.html
URL = "https://ggdfeed.top/apps/past-results.php?state=CA&game=MUMM&mon={m}&year={y}"
START = "/*DRAWS-START*/"
END = "/*DRAWS-END*/"
FIRST_MONTH = (2017, 10)            # white balls have been 1-70 since 31 Oct 2017
MB24_FROM = dt.date(2025, 4, 8)     # Mega Ball range went from 1-25 to 1-24
EMPTY_LIMIT = 3
PAUSE = 1.0

MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
ROW = re.compile(
    r"(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (" + "|".join(MONTHS) + r") (\d{1,2}), (\d{4})"
    r"\s+(\d{1,2}(?:-\d{1,2}){4})\s+MB:\s*(\d{1,2})"
)


def check(day, whites, mega):
    """Raise ValueError if a draw is impossible."""
    if len(set(whites)) != 5 or not all(1 <= n <= 70 for n in whites):
        raise ValueError(f"{day}: bad white balls {whites}")
    top = 24 if day >= MB24_FROM else 25
    if not 1 <= mega <= top:
        raise ValueError(f"{day}: bad Mega Ball {mega}")


def parse(page, year, month):
    """Return the draws of one month.

    The site answers an unavailable month with recent draws instead of an
    error, so rows from any other month are dropped.
    """
    text = html.unescape(re.sub(r"<[^>]+>", " ", page))
    text = re.sub(r"\s+", " ", text)
    draws = {}
    for mon, d, y, whites, mega in ROW.findall(text):
        day = dt.date(int(y), MONTHS.index(mon) + 1, int(d))
        if (day.year, day.month) != (year, month):
            continue
        nums = sorted(int(n) for n in whites.split("-"))
        check(day, nums, int(mega))
        draws[day.isoformat()] = nums + [int(mega)]
    return draws


def fetch(year, month):
    req = urllib.request.Request(
        URL.format(m=month, y=year), headers={"User-Agent": "Mozilla/5.0 (draw-history updater)"}
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read().decode("utf-8", "replace")


def previous(year, month):
    return (year - 1, 12) if month == 1 else (year, month - 1)


def load(source):
    """Return (text before data, draws, text after data)."""
    if source.count(START) != 1 or source.count(END) != 1:
        raise ValueError("index.html does not contain exactly one draw data block")
    before, rest = source.split(START)
    block, after = rest.split(END)
    rows = json.loads(block.strip() or "[]")
    return before, {r[0]: r[1:] for r in rows}, after


def collect(today, stored, get=fetch, pause=PAUSE):
    """Walk back from this month. Returns (new draws, months without rows)."""
    stop = FIRST_MONTH
    if stored:
        newest = max(stored)
        stop = (int(newest[:4]), int(newest[5:7]))
    found, empty, run = {}, [], []
    year, month = today.year, today.month
    while (year, month) >= stop:
        rows = parse(get(year, month), year, month)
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


def update(path=PAGE, full=False, today=None, get=fetch, pause=PAUSE):
    with open(path, encoding="utf-8") as f:
        before, stored, after = load(f.read())
    found, empty = collect(today or dt.date.today(), {} if full else stored, get, pause)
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
    csv_path = os.path.join(os.path.dirname(os.path.abspath(path)), CSV_NAME)
    with open(csv_path + ".tmp", "w", encoding="utf-8", newline="") as f:
        out = csv.writer(f)
        out.writerow(["date", "ball1", "ball2", "ball3", "ball4", "ball5", "mega_ball"])
        out.writerows([day] + merged[day] for day in sorted(merged))
    os.replace(csv_path + ".tmp", csv_path)
    os.replace(tmp, path)
    if empty:
        print("Months with no draws:", ", ".join(empty))
    print(f"{added} added, {len(merged)} stored, {min(merged)} to {max(merged)}")
    return added


if __name__ == "__main__":
    try:
        update(full="--full" in sys.argv[1:])
    except (OSError, ValueError) as err:
        sys.exit(f"Update failed, index.html was not changed: {err}\n"
                 "If the CSV is open in another program, close it and try again.")
