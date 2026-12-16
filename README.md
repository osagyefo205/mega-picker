# Mega Millions Number Picker

A page that shows past Mega Millions draws and suggests numbers using a strategy you choose.

**Open it here:** https://osagyefo205.github.io/mega-picker/

## Open it
The link works on any phone or PC, and new draws are added automatically after each Tuesday and Friday draw.

To use it without internet on a PC, copy the whole `site` folder and double-click `index.html` inside it. Keep the files together. An offline copy does not update itself.

## Strategies
- **Hot:** numbers drawn most often.
- **Overdue:** numbers that have waited longest.
- **Hot and overdue mix:** three hot numbers and two overdue ones.
- **Balanced:** random numbers with a mix of odd and even, low and high, and a usual total.
- **Less popular:** random numbers, mostly above 31, that fewer people are likely to play. A jackpot is less likely to be shared, but the chance of winning it is the same.
- **Spread:** random tickets that share no numbers with each other.

Every draw is random. No strategy makes a ticket more likely to win, and the test on the page compares each one with random picks so you can see this.

Every strategy gives each ticket a different Mega Ball when the pool allows it. Tickets with the same Mega Ball win or lose together, so this makes it a little more likely that at least one wins a prize.

## Number pools and filters
White balls and the Mega Ball are drawn separately, so each has its own pool. Hot, Overdue and the mix use pools of 20 white balls and 8 Mega Balls. Balanced, Less popular and Spread use all the numbers. A filter removes numbers from both pools before tickets are made.

| Filter | What it removes |
|---|---|
| **Never Again** | The numbers of the last draw |
| **Too Hot** | Numbers drawn 2 or more times in the last 5 draws |
| **No Neighbours** | Numbers right next to those of the last draw |
| **Long Gone** | White balls not seen for 30 or more draws, Mega Balls not seen for 50 or more |
| **No Birthdays** | White balls 1 to 31 |

Never Again and Too Hot usually make no difference to Overdue, because numbers drawn recently are not overdue. With several filters on, a pool can run out of numbers; the page then asks you to turn one off. No filter improves the chance of winning.

## New draws
Draws are held at about 11 PM US Eastern time on Tuesdays and Fridays. Results are added in two ways:

- **On GitHub:** a scheduled job fetches them from ggdfeed.top on Wednesdays and Saturdays and republishes the page.
- **When the page opens:** if a draw is due but not stored yet, the page fetches it from New York State open data. The ggdfeed.top version replaces it once the scheduled job has run.

**On a PC with Python 3:** run `python3 update.py` in this folder while online. It updates `site/js/draws.js`. This also updates `mega-millions-history.csv`, a spreadsheet copy of the same draws. Any edits you make to that file are replaced. Use `python3 update.py --full` to fetch the whole history again.

The history comes from ggdfeed.top and starts on 1 January 2019, the earliest draw that site provides. Always check tickets with the official lottery.

## For developers
- `site/index.html`: layout
- `site/style.css`: design
- `site/js/draws.js`: draw history, rewritten by `update.py`
- `site/js/filters.js`: pattern filters; add new ones here
- `site/js/strategies.js`: how numbers are picked
- `site/js/backtest.js`: replays a strategy on past draws
- `site/js/app.js`: dates, draw checks, and everything shown on the page
- `site/js/update.js`: fetches a new draw when one is due
- `site/js/buttons.js`: what buttons and menus do; starts the page, so it loads last
- `.github/workflows/pages.yml`: scheduled update and publishing

Run `git pull` before making changes, because GitHub saves new draws to the repository. Run `python3 test_update.py` to test the updater.
