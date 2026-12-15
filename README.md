# Mega Millions Number Picker

A page that shows past Mega Millions draws and suggests numbers using a strategy you choose.

**Open it here:** https://osagyefo205.github.io/mega-picker/

## Open it
The link works on any phone or PC, and new draws are added automatically after each Tuesday and Friday draw.

To use it without internet on a PC, copy the whole `site` folder and double-click `index.html` inside it. Keep the files together. An offline copy does not update itself.

## Strategies
- **Hot:** numbers drawn most often.
- **Overdue:** numbers that have waited longest.
- **Balanced:** random numbers with a mix of odd and even, low and high, and a usual total.

Every draw is random. No strategy improves the chance of winning, and the test on the page compares each one with random picks so you can see this.

## Add new draws
You normally do not need to. If a draw is missing:

**On the page:** open the results page linked under "Add new draws", copy the new rows, paste them and press "Add draws". They are kept on that device only.

**On a PC with Python 3:** run `python3 update.py` in this folder while online. It updates `site/draws.js`. This also updates `mega-millions-history.csv`, a spreadsheet copy of the same draws. Any edits you make to that file are replaced. Use `python3 update.py --full` to fetch the whole history again.

The history comes from ggdfeed.top and starts on 1 January 2019, the earliest draw that site provides. Always check tickets with the official lottery.

## For developers
- `site/index.html`: layout
- `site/style.css`: design
- `site/app.js`: strategies, backtest and buttons
- `site/draws.js`: draw history, rewritten by `update.py`
- `.github/workflows/pages.yml`: scheduled update and publishing

Run `git pull` before making changes, because GitHub saves new draws to the repository. Run `python3 test_update.py` to test the updater.
