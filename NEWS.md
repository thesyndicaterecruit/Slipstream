# Paddock News

Open **Career → Paddock news** from the hub in karting, F3, F2 or F1. The front page shows the latest headline and an unread count. The news desk covers the racing world inside your save. Every reporter, fan post and conversation is fictional.

## Following a story

Select **Rumours**, then search for a driver or constructor. An **Open** report is still developing. Once the story has an outcome, select its verdict to read the follow-up or official decision. The timeline in the article links back to the original reporting. **Back** or **Escape** retraces those links.

**Follow story** stars a thread. Follow a driver’s transfer story and **Following** also picks up reports where that driver is the rival, outgoing driver or runner-up. Follow a title race, a garage rivalry or a development programme to track that subject. **My career** filters to your own driver, team and relevant stories. Use the topic menu or search to narrow the results. The read button applies to everything matching the current filters, including older results.

One test career linked Ollie Bareman to Calidac in round four. The report persisted in round five because he remained on the shortlist. The trail went cold in round seven. In round eight, Alpain announced him for the following year. The original report kept its date, evidence and outcome. Another save can produce a different sequence.

## How the desk decides what to print

| Desk | What drives the reporting |
| --- | --- |
| Driver market | A team’s actual shortlist or a live player offer can leak. A second report requires the driver to remain in contention. A review uses the team’s own performance and contract checks. Signings, swaps, retirements and releases come from the market. Contract reports can name a competing bidder and the role agreed with the driver. |
| Paddock gossip | A shared taxi can link an available driver and a team even when the candidate is outside its top three. Lighter stories get their own explanations a couple of rounds later. A rumour never creates a contract. |
| Racing and titles | Grid and finishing positions, penalties, retirements, winning runs, surprise points and gaps to rivals. A title can be called early only when the lead exceeds the remaining points. Junior calculations include sprint, feature, pole and fastest-lap opportunities. |
| Garage | Close finishes, reversals and fights for the win build tension for the actual pair. Quieter rounds let it cool. In a three-car junior team each pair has its own record. |
| Paddock politics | Team orders ignored or paid back, places kept, public rows, broken promises, feuds, peace talks, exit clauses and drivers looking around. Each story comes from what a driver or principal did in your save. [Relationships](POLITICS.md) has the rules. |
| Grandstand | Form, gains and losses from the grid, penalties and retirements shift supporter sentiment. Fan posts and replies represent different takes on that result. Some sentiment and tension carry over through winter. Supporter sentiment is a small tiebreaker for recruiters. A sustained one-sided rivalry can weaken a driver’s desire to stay. Fan opinion and rumours never alter driver ratings or race pace. |
| Juniors | Scout reports use the current junior tables. Coverage follows academy confidence, lost backing, promotion eligibility, actual moves and fresh intakes. The F1 season progresses while you race in the junior series. |
| Tech and rules | Factory tests, failed parts, budgets, engine reviews, supplier changes, testing limits and the regulation calendar come from the development simulation. The round-six testing report includes a team’s funding decision. F1 articles link to car development and the driver market where available. |

## Saves and tests

Coverage starts when an older career first loads with this feature. The archive keeps the newest 240 reports and up to 80 followed threads across seasons. It stores the facts and copy selection made at publication. Reading, searching or reloading cannot reroll a negotiation. Quick Race does not use the archive.

The desk runs on career events, outside the racing loop. The release build includes the headline bank, interface and illustrations. No news service or additional image requests are needed.

Run these checks from the project root with the usual Three.js and Playwright test dependencies installed.

```sh
python build.py
python build.py test.html
node tests/news_test.js
python tests/news_ui.py
AUTO=1 python tests/news_ui.py
```

A line in `news-copy.js` that starts with `[name]` is printed only when that is true of the story, for example `[climb]` for a gain of three places or more. The conditions are at the end of `write()`. Every list needs at least one line without a condition. `node tests/truth_test.js` compares the news with the race results, as described in [POLITICS.md](POLITICS.md).

The news test runs eight ten-season campaigns plus scenarios for transfers, reserve work, title decisions, junior promotion and lost backing. The browser test uses a controlled finishing order and the game’s real driver market and car development. It covers filtering, saved follows and read state, mobile navigation, links to development and an F3 career.
