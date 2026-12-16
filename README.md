# Lottery Number Picker

A page that shows past Lotto 6/49 and Daily Grand (Canada) and Mega Millions (US) draws and suggests numbers using a strategy you choose.

**Open it here:** https://osagyefo205.github.io/mega-picker/

## Open it
The link works on any phone or PC, and new draws are added automatically after each draw.

Lotto 6/49 opens first. The menu at the top switches to Daily Grand or Mega Millions, and the page remembers the choice. To link straight to a game, add `?game=lotto649`, `?game=daily` or `?game=mega` to the address.

To use it without internet on a PC, copy the whole `site` folder and double-click `index.html` inside it. Keep the files together. An offline copy does not update itself.

## Strategies
- **Hot:** numbers drawn most often.
- **Cold:** numbers drawn least often.
- **Overdue:** numbers that have waited longest.
- **Hot and overdue mix:** three hot numbers and two overdue ones (three and three in Lotto 6/49).
- **Recent trend:** like Hot, but newer draws count more than older ones.
- **Often together:** numbers that often came up in the same draw.
- **Not recent:** random numbers that were not drawn in the last 9 draws (last 2 for the Grand Number).
- **Usual gaps:** random numbers with the same kind of spacing as past draws.
- **Balanced:** random numbers with a mix of odd and even, low and high, and a usual total.
- **Less popular:** random numbers, mostly above 31, that fewer people are likely to play. A jackpot is less likely to be shared, but the chance of winning it is the same.
- **Spread:** random tickets that share no numbers with each other.
- **Random:** plain random numbers, for comparison.

Every draw is random. No strategy makes a ticket more likely to win, and the test on the page compares each one with random picks so you can see this.

In Lotto 6/49, a ticket has six numbers and nothing else. The bonus number is drawn from the same 49 numbers, so nobody picks it. The page uses it only to work out prizes.

In Daily Grand, a ticket has five main numbers and a Grand Number from 1 to 7. In Mega Millions, it has five white balls and a Mega Ball. In both games, every strategy gives each ticket a different Grand Number or Mega Ball when the pool allows it. Tickets with the same one win or lose together, so this makes it a little more likely that at least one wins a prize.

## Backtest
The Backtest tab plays the chosen strategy on past draws, with the number of tickets set in the Picks tab, and compares it with random picks. It shows the prizes won, cost and winnings at today's prices, all strategies side by side, results year by year, and the best five tickets.

## Archive
The Archive tab lists past draws with the tickets the chosen strategy would have predicted, 1 to 5 per draw as set in the Picks tab, and how many numbers each one matched. These predictions were not saved at the time. They are worked out now, using only the draws before each one, like the backtest.

## Check my ticket
At the top of the Draws tab, type the numbers you played and choose the draw date. The page shows what matched and the prize. It does not check Encore, the Gold Ball Draw (Lotto 6/49) or Bonus Draws (Daily Grand). The numbers are not saved or sent anywhere. Always confirm a win with the official lottery.

## Saved predictions
**Save these picks** in the Picks tab keeps the tickets on the screen for the next draw. After the draw, the Archive tab shows how many numbers each one matched. **Download file** saves those of the chosen game as `lotto-649-predictions.csv`, `daily-grand-predictions.csv` or `mega-millions-predictions.csv`, which opens in Excel or Google Sheets.

Saved picks stay in the browser that saved them. They are not uploaded, other devices do not see them, and clearing browsing data deletes them.

## Number pools and filters
Lotto 6/49 has one pool. In Daily Grand and Mega Millions, the Grand Number and Mega Ball are drawn separately, so they have their own pool. Hot, Cold, Overdue, the mix, Recent trend and Often together use a pool of 20 numbers, plus 5 Grand Numbers in Daily Grand or 8 Mega Balls in Mega Millions. Not recent uses every number that has not come up in the last 9 draws. The others use all the numbers. A filter removes numbers from the pools before tickets are made.

| Filter | What it removes |
|---|---|
| **Never Again** | The numbers of the last draw |
| **Too Hot** | Numbers drawn 2 or more times in the last 5 draws |
| **No Neighbours** | Numbers right next to those of the last draw |
| **Long Gone** | Numbers not seen for 30 or more draws, Mega Balls not seen for 50 or more, Grand Numbers not seen for 15 or more |
| **No Birthdays** | Numbers 1 to 31, but not Grand Numbers or Mega Balls |

Never Again and Too Hot usually make no difference to Overdue, because numbers drawn recently are not overdue. With several filters on, a pool can run out of numbers; the page then asks you to turn one off. No filter improves the chance of winning.

## New draws
Lotto 6/49 is drawn at about 10:30 PM Eastern time on Wednesdays and Saturdays, Daily Grand at the same time on Mondays and Thursdays, and Mega Millions at about 11 PM Eastern on Tuesdays and Fridays. The page also shows this in the time zone of the phone or PC. Results are added in two ways:

- **On GitHub:** a scheduled job fetches them from ggdfeed.top several times on the mornings after a draw and republishes the page.
- **When the page opens:** if a Mega Millions draw is due but not stored yet, the page fetches it from New York State open data. The ggdfeed.top version replaces it once the scheduled job has run. There is no such source for Lotto 6/49 or Daily Grand, so a new result appears only after the scheduled job has run.

**On a PC with Python 3:** run `python3 update.py` in this folder while online. It updates all the games. It also updates `lotto-649-history.csv`, `daily-grand-history.csv` and `mega-millions-history.csv`, spreadsheet copies of the same draws. Any edits you make to those files are replaced. Use `python3 update.py --full` to fetch the whole history again.

The history comes from ggdfeed.top and starts in January 2019, the earliest month that site provides. Daily Grand for 4 December 2025 is missing there, so it was added by hand after checking two other results sites. Always check tickets with the official lottery.

## For developers
- `site/index.html`: layout
- `site/style.css`: design
- `site/js/draws-649.js`, `site/js/draws-daily.js` and `site/js/draws.js`: draw history of Lotto 6/49, Daily Grand and Mega Millions, rewritten by `update.py`
- `site/js/games.js`: the rules, prizes and draw days of each game; add new games here and in `update.py`
- `site/js/filters.js`: pattern filters; add new ones here
- `site/js/strategies.js`: how numbers are picked
- `site/js/backtest.js`: replays a strategy on past draws
- `site/js/app.js`: dates, draw checks, and everything shown on the page
- `site/js/tabs.js`: the tabs: Picks, Backtest, Archive, Charts and Draws
- `site/js/saved.js`: saves picks on the device and makes the predictions file
- `site/js/ticket.js`: checks a ticket the visitor types in
- `site/js/update.js`: fetches a new draw when one is due
- `site/js/buttons.js`: what buttons and menus do; starts the page, so it loads last
- `.github/workflows/pages.yml`: scheduled update and publishing

Run `git pull` before making changes, because GitHub saves new draws to the repository. Run `python3 test_update.py` to test the updater.
