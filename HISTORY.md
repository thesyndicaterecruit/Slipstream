# Career history

Open **Career → Career history** from the F1, junior or reserve hub. On a phone, use the section menu beside **Back**. The archive travels with the saved career, including when you change series.

## Explore a season

* **Seasons** shows the driver and constructor tables. Choose a year and series, then select a driver for their career results or a team to compare its performance.
* **Results** switches between a season grid and one driver's career. Purple marks fastest lap, a diamond marks pole and the podium colours show first, second and third. Purple takes priority. Select a cell to see that race's grid, classification and points. F2 and F3 have separate sprint and feature rows with the same full-season points and rank.
* **Ratings** lists the field by year. Choose one driver to plot their overall rating and see the seven component ratings. The current year uses the latest ratings. Completed years keep the ratings from before winter development. Change compares consecutive recorded years for that driver.
* **Records** lets you sort all-time drivers or constructors and see the record holders, including tied records, winning streaks and timed race laps by circuit and series. Sprint wins count towards victories and have their own column.
* **Teammates** compares every pair across their shared starts or splits them by season and team. Qualifying uses grid order and excludes reversed sprint grids. A finish beats a retirement. Two retirements are a draw. Each pairing in a three-car team is counted separately.
* **Transfers** shows completed moves, promotions, reserve spells and renewals. New contracts include the agreed role when one was negotiated. A future signing remains separate until the new season. A mid-season move shows the first round at the new team. Select one driver for their team history.
* **Teams** compares points, position, wins and podiums across years. In F1, compare the car index by season or round. The latest round can include parts already fitted for the upcoming race.
* **Hall of Fame** lists the champions for each completed championship. A points leader receives a title only after the final race, including the last feature in F2 and F3.

## What counts

The game archives the player's series alongside the background championships. Background karting runs one world final. A karting career runs all three events. Background F1 races use simulated pace for fastest lap, without awarding points or generating a lap time. Only a timed lap sets a circuit record.

Each driver keeps a stable identity through promotions, transfers and retirement. The first recorded year distinguishes drivers who share a name. Race points stay with the constructor that entered the car. A constructor start counts once per race. Career totals are for this save, including the live season. Quick Race is separate.

Older saves keep the summaries and available results they already contain. These can include previous champions, the player's points, victories and overall rating, plus recent F1 engine suppliers and closing car indices. Missing race classifications cannot be recovered. Partial totals count only known results, including each recorded victory as a guaranteed start and podium. The first full grid on file is the baseline for tracking transfers.

## Export

Choose **Export** to create a file locally. All downloads include the available years across all series, regardless of the selected filters.

| Format | Contents |
| --- | --- |
| Excel | 14 sheets covering standings, colour-coded matrix, race results, ratings, moves, teammate comparisons, all-time tables, records, champions, car development and player history |
| CSV | One row per driver per recorded race, including grid, finish, points, pole, fastest lap and simulation or projection flags |
| JSON | Structured statistics with driver IDs, teams, seasons, ratings, transfers, teammate pairs, totals, records, honours and legacy summaries |

These files are for analysis. They cannot restore a playable career. The game still saves progress in browser storage.

## Checks

Run `python build.py` and `python build.py test.html` to build the release and debug versions. Run `node tests/history_test.js` for a 19-year career, including promotion, migration, shared starts around a mid-season seat change and archive retention. Run `python tests/history_ui.py` with Python Playwright and Chromium for navigation, both hubs, phone layouts and all three downloads. Set `AUTO=1` to repeat with automatic graphics settings.
