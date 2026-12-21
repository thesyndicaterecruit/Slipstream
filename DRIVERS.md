# Driver book

Open **Drivers** or choose **View profile** in the garage. Up and down browse the roster. Left and right switch tabs. **Take seat** selects the highlighted driver’s car. Back preserves the existing selection.

## Season snapshot

Slipstream keeps its fictional drivers and numbers. The 22 seats reflect [the confirmed 2027 line-up](https://www.formula1.com/en/latest/article/2027-f1-line-ups-confirmed-in-full-who-is-on-the-grid-for-next-season.4CSw0BzYUotJ459iJ8jEGX). Ages use 15 December 2026. A development route records an important junior programme or test role, including former affiliations.

- [Official 2026 standings](https://www.formula1.com/en/results/2026/drivers) and [the FIA’s final points document](https://www.fia.com/system/files/decision-document/2026_abu_dhabi_grand_prix_-_championship_points.pdf#page=2) give championship positions and points. The classification includes stand-ins, so some ranks exceed 22. [Season stats](https://poletopaddock.com/stats) provide a cross-check on wins and podiums.
- [Grand Prix team-mate comparisons](https://www.formula1.com/en/latest/article/in-numbers-the-qualifying-and-race-head-to-heads-between-team-mates-so-far-in-2026.D8AYcVEPGOs8OjIiVisZw) count only shared weekends against the team-mate displayed. Points totals cover the whole season including sprints.
- [Autosport’s driver index](https://www.autosport.com/f1/drivers/), [Rafael Câmara’s biography](https://www.fiaformula2.com/en/drivers/rafael-camara) and [Formula 2 results](https://www.fiaformula2.com/) inform age and development context. Kamera’s four Grand Prix weekends give a small sample, so his junior record carries more weight in his scouting assessment.
- Junior programme sources include [Mercedeez](https://www.mercedesamgf1.com/news/introducing-our-2026-junior-driver-line-up), [McLaran](https://www.mclaren.com/racing/formula-1/2023/what-is-the-mclaren-driver-development-programme/), [Bortolotto’s signing](https://www.formula1.com/en/latest/article/newly-crowned-f3-champion-gabriel-bortoleto-joins-mclaren-driver-development.rH8QWdML616HqHfmsAigS), [Red Bulb](https://www.redbull.com/int-en/juniorteam/about), [Ferrarei alumni](https://www.formula1.com/en/latest/article/the-ferrari-driver-academy-f1%27s-golden-ticket-to-the-top.5474CVH0xo2DA1e5sBGznc), [Ferrarei juniors](https://cdn.ferrari.com/cms/network/media/pdf/Ferrari%20NV%20Annual%20Report%202023%20%28AFM%20Filing%29.pdf#page=238), [Alpain](https://www.formula1.com/en/latest/article/interview-oscar-piastri-on-why-his-year-on-the-sidelines-is-a-statement-of.7tax25NLs4QGRBe4hGuAUv), [Willyams](https://www.williamsf1.com/articles/d7dfc8a7-d6c7-4899-a147-312ffb387ae3/franco-colapinto-joins-williams-racing-driver-academy) and test roles for [Hulkenburger](https://www.f1technical.net/news/7824) and [Bottass](https://www.theguardian.com/sport/2010/jan/29/williams-valterri-bottas-f1-test-driver).

## Scouting grades

Attributes, potential, reports, relationships and market scores are game design estimates. No score describes a private negotiation. The game models the car separately. Same-car results help rate a driver even when the team finishes outside the points. For example, Alfonso’s 21–2 qualifying record supports a strong rating despite a poor championship position. Antonello’s title and race margin support high ability despite limited experience.

| Overall component | Weight |
| --- | ---: |
| Race pace | 45% |
| Qualifying | 14% |
| Racecraft | 13% |
| Consistency | 12% |
| Tyre care | 7% |
| Starts | 4% |
| Experience | 5% |

Overall rounds once after weighting. Feedback, aggression, ambition, professionalism, loyalty, ego and adaptability describe style and career choices separately. In a career they decide how a driver takes a team order, a broken promise or a question from the press, and they move with what the driver does. See [Relationships and paddock politics](POLITICS.md). AI drivers use the profiles for pace, qualifying speed, defence, errors, launches, attacks and tyre wear. Taking a seat gives the player the same car physics as before.

## Market

**Team ties** ranks all 11 teams. Select a team to see its **Shortlist**, including the incumbents. Both views use the same grades out of 100 and support sorting on each metric.

- **Bond** is the initial relationship for each pairing. Shared history and development pathways inform the values.
- **Hire or keep** balances ability against the team’s needs, budget pressure, age, current seat, academy, potential and engineering feedback.
- **Would join** considers competitiveness, ambition, loyalty, academy ties, the current seat and the relationship.
- **Fit** combines 60% of the lower interest score with 40% of the geometric mean. Even very strong interest on one side needs a willing partner.

## Career integration

The browser directory lives in `drivers.js`, which the build inlines into `game.js`. The simulation interface in `sim.js` also works offline in the qualifying worker.

- Use `SIM.profiles` as the starting grid. A driver’s ID follows them between teams. Each pair of consecutive entries represents a constructor in `SIM.TEAMS` order. Update the team and seat fields when moving drivers. Pass the same ordered `roster` and seed to `SIM.qualify` and `SIM.createRace`. Keep the order fixed between sessions because the starting grid references seat indices.
- `SIM.developDriver(profile, {training, form, starts})` returns a new profile for the next year. Training and form run from 0 to 1. Starts measure exposure. Growth depends on age, adaptability and remaining potential. Experience and feedback can keep improving while outright pace declines. Quick Race leaves the initial database unchanged.
- `SIM.driverMarket(profile, team, context)` returns both interest grades, short reasons and fit. A career save can supply updated `relationship`, `reputation`, `currentReputation`, `standard` and `budget`. Budget uses the constructor record’s units. [The career guide](MARKET.md) covers negotiations and transfers.

## Checks

Run `node tests/drivers_test.js` for all profiles, 242 relationships, progression and AI behaviour. Run `python build.py test.html` and then `python tests/drivers_ui.py` for comparisons, inverse ranking, navigation and seat selection. Set `CHROME` to a Chromium executable if needed.
