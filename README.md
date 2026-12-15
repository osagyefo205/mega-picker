# Mega Millions Number Picker

A single page that shows past Mega Millions draws and suggests numbers using a strategy you choose. It works without internet.

## Open it
Copy `index.html` to the device. It is the only file you need.

- **PC:** double-click it.
- **Android:** open it with Chrome from the Files app.
- **iPhone:** the Files preview may not run the page. If so, the file needs to be put on a web host and opened as a link.

## Strategies
- **Hot:** numbers drawn most often.
- **Overdue:** numbers that have waited longest.
- **Balanced:** random numbers with a mix of odd and even, low and high, and a usual total.

Every draw is random. No strategy improves the chance of winning, and the test on the page compares each one with random picks so you can see this.

## Add new draws
**On the page:** open the results page linked under "Add new draws", copy the new rows, paste them and press "Add draws". They are kept on that device only.

**On a PC with Python 3:** run `python3 update.py` in this folder while online, then copy the new `index.html` to your devices. This also updates `mega-millions-history.csv`, a spreadsheet copy of the same draws. Any edits you make to that file are replaced. Use `python3 update.py --full` to fetch the whole history again.

The history comes from ggdfeed.top and starts on 1 January 2019, the earliest draw that site provides. Always check tickets with the official lottery.

## For developers
Run `python3 test_update.py` to test the updater.
