# Slipstream career and driver market

Open **Career** and choose your starting series while creating your driver. Each new career begins in 2027. Pick a driver programme or go independent, then choose a seat. Older saves continue in F1. Quick Race keeps its own starting grids.

F1 contracts show the current car index, gains since launch and announced engine deals. See [the car development guide](DEVELOPMENT.md) for budgets, upgrade decisions, engine supply and rule changes.

[Paddock News](NEWS.md) follows driver rumours, contracts, results and development through your career. Open it from any career hub.

[Relationships and paddock politics](POLITICS.md) covers team orders, promises, rivalries and the press, and what they do to a contract.

[Career history](HISTORY.md) tracks each championship, race, driver rating, teammate pairing and seat change. It also includes constructor graphs, a Hall of Fame and Excel, CSV and JSON exports.

## Earning the next seat

| Starting series | Starting age | Season | Championship target |
| --- | --- | --- | --- |
| Karting | 15 | 3 rolling-start finals | Top 8 for F3 |
| Formula 3 | 16 | 10 sprint and feature weekends | Top 6 for F2 |
| Formula 2 | 17 | 12 sprint and feature weekends | Top 4 for F1 consideration |
| Formula 1 | 19 | 12 Grands Prix | Earn a new contract |

**Progress** tracks your results and next target. Promotion also requires championship points, an average grade of at least 65 out of 100 and finishes in at least two thirds of the races. These are gameplay targets. You choose your next seat at the end of the season. Your age, ratings, team relationships and results follow you.

Each race grade counts finishing position for 55%, qualifying for 15%, results against all team-mates for 20% and finishing for 10%. A penalty costs nine points. One qualifying lap sets both grids in F3 and F2. The sprint reverses the first 12 in F3 or 10 in F2 and uses the finish for the qualifying share of the grade. The feature uses the original order, even after saving and reloading.

Your team sets its own renewal target. Meet it with a grade of at least 45 and retain any existing backing to earn a renewal. If released, you can take an open trial with another team at the same level. An academy starts at 65% confidence. Its patience and the number of repeat seasons determine the grade needed to hold that confidence. A season ending below 35% costs you academy support, partner placements and extra training. Independent drivers can earn a new backer with a grade of 75 or better and a championship position within two places of the promotion target.

F1 teams race and sign drivers in the background throughout your junior career. Even a successful F2 season can leave you with a choice between another year in F2 and an F1 reserve role if no team offers a race seat. Signed contracts stay protected.

## The F1 driver market

Open **Career → Driver market** once in F1. Starting directly in F1 replaces one driver with your rookie and moves the displaced driver into the reserve pool.

- **My offers** shows salary, duration, proposed start, car rank and expiry. For a future deal you can counter once for another season or a 15% raise. You can also ask for one promise per offer, such as equal treatment, new parts first or an exit clause. The card shows the odds and how well that principal keeps promises. A rejected counter or promise leaves the original offer open. Declining or missing the deadline removes that team from your offers for the rest of the season.
- **Team plans** lets you inspect all eleven teams, compare seat requirements, see who is being scouted and ask your agent for an introduction. A scout’s confidence reflects their knowledge of a driver’s potential. The list shows AI candidates. Your own assessment appears separately.
- **F1 seats** shows the current driver, the current contract and who has signed for the following year. Select a driver to see the team's recruitment policy. The loyalty score is a personal tendency. A team bond measures the relationship with one specific employer.
- **Juniors** shows the three background competitions. F2 and F3 have annual seats and race weekends. The background karting simulation uses a single world final and sends prospects to regional training. The playable karting season uses all three circuits and compresses regional training into the move to F3.
- **Activity** records approaches, transfers, renewals, releases, promotions and retirements. The latest 160 notices stay in the save.

Teams assess up to six recent starts in the same car, with more weight on newer results. They compare qualifying and race results to the car's expected positions and the other driver in that team. A DNF carries a smaller penalty here than in the player's overall rating. Repeated defeats can trigger action. The lead driver is assessed by pace, relationships and head-to-head results, independently of seat order.

Normal approaches begin after round five. AI teams negotiate over the second half of the calendar. An accepted future deal leaves the current grid intact. Mid-season reviews run after rounds four, six and eight. One in-season change event per season is allowed, including a two-car swap or a replacement chain. The current implementation protects signed future commitments and existing multi-year deals. An out-of-contract player without a seat can test as a reserve and simulate rounds until an offer arrives or the season finishes.

## How the teams make decisions

From rounds 4 through 11 you can use **Team plans → Ask agent to approach** once every two rounds. An introduction can bring an offer forward. The agent uses the same performance tests as the normal inbox. A refusal gives a reason, and the team may reconsider as your form changes. You cannot approach a team whose seats are already committed. Declining an actual offer closes talks with that team for the year.

Teams keep their own policies as the competitive order changes. Their current car rank, progress since launch, last season’s finish, failed upgrades and upcoming rule or engine changes affect the brief. Teams consider both seats, including drivers who have already signed for next year. A team building a new car around a rookie may target an experienced development leader for the other seat. The role written into a new contract reflects the driver actually hired. Lead drivers and race winners face higher expectations. The extra patience given to prospects depends on the team.

The archive supplies up to three completed seasons of evidence, with greater weight on recent results. Scouts consider performance against the car, shared finishes with teammates, wins, titles, rating changes, previous service and strong junior results. Unavailable history gives no bonus or penalty. Scouts revisit their shortlists after rounds 3, 5, 7, 9 and 11. Viewing a report adds no observations. A less familiar driver has more uncertainty around their potential.

Teams bid in rounds 6, 8, 10 and 11, then fill the remaining seats in winter. Each team prioritises one vacancy at a time. Drivers compare competing approaches before signing. Pay, term, prospective role, car development, ambition and ties to the team all matter. So do trust in the current principal, a principal’s record on promises and a feud with the driver in the other seat. Losing bidders reassess availability and the other seat. Each team sets an annual salary budget separate from car development, honours existing contracts and leaves room for both salaries. Pending player offers reserve funds until resolved.

AI coaches use the season’s qualifying, race and penalty record to choose training. Experienced teammates can mentor rookies. Reserves receive periodic test work. In the junior series, established backers can withdraw after a poor campaign and independent prospects can attract programmes short of drivers in their age group. Academy and sister-team links matter when junior teams fill vacancies. A seat the player has accepted is held before the other placements are made.

## Contract research

Snapshot checked 19 December 2026. The year below is the final protected season in the game. A public minimum can be shorter than a private deal. Asterisks on the seats screen mark reported, estimated or rolling terms. Simulated salaries are in millions of US dollars per year. They reflect the in-game rating, form, budget and team fit. Salary figures, loyalty, team policy weights and future events are gameplay assumptions.

| Team | First driver | Second driver |
| --- | --- | --- |
| Mercedes | Antonelli through at least 2027 | Russell through at least 2027 |
| Ferrari | Hamilton through at least 2027 | Leclerc estimated 2029 |
| Red Bull | Verstappen 2030 | Hadjar 2027 |
| McLaren | Norris through at least 2030 | Piastri reported 2028 |
| Racing Bulls | Lawson 2027 | Lindblad 2027 |
| Alpine | Gasly through at least 2028 | Colapinto 2027 |
| Haas | Bearman 2027 | Câmara estimated 2028 |
| Audi | Hülkenberg through at least 2027 | Bortoleto through at least 2027 |
| Williams | Sainz reported 2028 | Albon 2027 |
| Aston Martin | Alonso 2027 | Stroll rolling review in 2027 |
| Cadillac | Pérez through at least 2029 | Bottas through at least 2027 |

[Formula 1's final 2027 grid](https://www.formula1.com/en/latest/article/2027-f1-line-ups-confirmed-in-full-who-is-on-the-grid-for-next-season.4CSw0BzYUotJ459iJ8jEGX.4CSw0BzYUotJ459iJ8jEGX) establishes the starters. [F1's contract breakdown](https://www.formula1.com/en/latest/article/f1-driver-contracts-from-max-verstappen-to-lewis-hamilton-how-long-do-the-drivers-current-deals-last.4ub4xFggoaKgzMCTZhdSXw) separates explicit dates from multi-year deals. [PlanetF1's completed grid](https://www.planetf1.com/news/f1-2027-driver-line-up-confirmed-grid) and [Motor Sport's contract table](https://www.motorsportmagazine.com/articles/single-seaters/f1/f1-2027-driver-line-ups-latest-contract-news-and-rumours/) provide cross-checks. [F1's Cadillac announcement](https://www.formula1.com/en/latest/article/perez-signs-contract-extension-to-remain-at-cadillac-until-at-least-2029.4oF3HFX8tK9qTWvU7wAXHM.4oF3HFX8tK9qTWvU7wAXHM) confirms Pérez's extension.

Reports on Leclerc differ. The game uses the earliest full season consistent with F1's reporting of a deal beyond 2028. Câmara's multi-year announcement is modelled as two seasons from 2027. Piastri and Sainz use the reported terms. Stroll's contract comes up for annual review. Private options and exit clauses are excluded.

## Sporting assumptions

The [Red Bull sister-team swap](https://www.formula1.com/es-ES/latest/article/breaking-tsunoda-to-replace-lawson-at-red-bull-from-japanese-gp-as-new.49qawI5Q4YYPhhMJpHqUiO), [Haas's late replacement](https://www.formula1.com/en/latest/article/haas-confirm-camara-will-drive-for-the-team-in-final-races-of-2026.2wYY9ymhyqr7rXcuK6S7bj) and [McLaren's equal opportunities policy](https://www.formula1.com/en/latest/article/we-will-keep-racing-the-mclaren-way-stella-reaffirms-norris-and-piastri-will.3OwpcJru3fv87XL7ZyCCfi) informed the simulation. Results depend on the save. A real-world incident is never scheduled to repeat.

Junior championships use [F2](https://www.fiaformula2.com/en/latest/article/the-regulations-f2.DyImndAsBNFcqYOOm4yWS) and [F3](https://www.fiaformula3.com/en/information/the-rules-and-regulations-f3.6Iosy860VzDs0INyfKw37E) scoring and reversed sprint grids. The [OK championship rules](https://www.fiakarting.com/sites/default/files/2026-02/5.1_RS%20WKC%20OK%202026_v3_clean.pdf) inform the one-event format. The game compresses the calendars to fit its twelve F1 rounds. A simplified age, rank and pace check controls F2 eligibility. It does not calculate a complete FIA Super Licence history.

## Implementation and checks

The market lives in `SIM.career.market` within `sim.js`. State belongs to the career save. Both qualifying and the race use that save's active roster. Quick Race uses the original database. Older version-one saves initialise the market on load. Historic constructor points stay with the team that earned them. The season rolls over only after the market allocates all seats.

Build with `python build.py` and `python build.py test.html`. The second build includes test hooks. After installing the existing Three.js dependency, run `node tests/market_test.js` and `node tests/career_test.js`. Set `ROUNDS_OF_TESTING=20` for the 400-season synthetic test. With Python Playwright installed, run `python tests/market_ui.py` and `python tests/career_ui.py`. The market UI test seeds race results for repeatability and uses the real market decisions, menus and save system. Screenshots go to the ignored shots directory.

Run `node tests/ladder_test.js` to check scoring, promotion, team renewals, loss and recovery of support, reserve offers, repeat seasons and save compatibility. Run `python tests/ladder_ui.py` to follow one driver from karting into F1 using controlled finishes in the real menus. Set `WEEKEND=kart`, `WEEKEND=f3` or `WEEKEND=f2` to exercise qualifying, race starts, retirements and the saved feature grid where applicable.

Run `python tests/recruitment_ui.py` for the agent, team plans, role and saved offer checks in the release build. Set `AUTO=1` to test automatic graphics selection.
