# F1 car development in Slipstream

In **Career → Car development**, choose any constructor. **Performance** shows how the launch car suits each circuit, then tracks the grid by round and season. **Upgrades** shows commitments, test dates, risks and the factory log. **Power units** compares manufacturers and lists supply agreements. **Regulations** explains the next winter.

When you hold an F1 seat, you can ask the factory to prioritise one area under **Upgrades → Driver feedback**. This preference lasts until you change it or the season ends. It influences the choice of new work. The team still needs money, a free slot and time to build it. You can review progress during a reserve spell. Check car rank, gain since launch and incoming power suppliers when weighing up contract offers.

At round six, each team reassesses uncommitted funds. A title challenge or a close battle for position can justify another package. Failed upgrades, an upcoming regulation change or a new supplier can shift resources into winter development. Existing project costs and deadlines stay in place. The engineering priority compares the car with the rest of the field and accounts for parts already in production. Your chosen driver feedback takes precedence over the automatic preference.

The decision appears under **Upgrades** and **Driver market → Team plans**. The salary budget for the two drivers is separate from this development allocation.

## An example from one save

These are simulated events in the browser test's 2027 Faston Martins career, with seed 9 and controlled race finishes. Neither the team nor the engine maker has a fixed upgrade schedule.

| Round | What happened | Consequence |
|---|---|---|
| 2 | Hondo's first approved engine revision passed the durability test | The combustion engine gained 16.2 kW. |
| 3 | The first three rounds left Hondo 3.83% off the leading combustion engine on average | One further approval for this season, one for next year, 70 hours of bench time and $3m of cap relief. |
| 4 | A $7.0m floor and diffuser arrived | Downforce improved by 7.1 grade points against a target of 6.0. |
| 5 | The second engine revision passed | A further 4.3 kW. The R6 assessment found a gap of just 1.86%. |
| 8 | An $8.3m suspension concept made the rear unstable over kerbs | The factory kept the old geometry and lost the development spend. |
| 10 | Lightweight mounts failed their first test | A $1m redesign moved the next test to R11. |

Faston gained about 6.5 car-index points by R10 and **still ranked tenth**. Closing the gap to the midfield can take more than one good package.

## How the factories decide

The opening order uses Slipstream's existing 2026 team data and a small amount of winter uncertainty. A new save gets a new development seed. Reloading preserves commitments and outcomes, and opening the desk never advances a project. Each constructor favours two departments. Weak areas, design headroom, the driver's request, work already on the bench and fresh variation all influence which one wins the next slot.

| Constructor | Favoured work | Strategy in the simulation |
|---|---|---|
| Mercedeez | Floor and suspension | Selective packages and sustained current-car work |
| Ferrarei | Brakes and grip | A balance of large and small updates |
| Red Bulb | Drag and downforce | Aggressive aero packages and later winter switch |
| McLaran | Downforce and tyre life | Efficient long stints and ambitious floors |
| Racing Bulbs | Mechanical grip and drag | Smaller steps with a shared engine |
| Alpain | Weight and aero | Early winter investment with occasional major changes |
| Haaz | Tyre life and braking | Small projects to fit a tighter budget |
| Oddi | Mass and drag | Longer-term investment in a works car |
| Willyams | Drag and grip | Bigger concepts and an early switch to next year |
| Faston Martins | Floor and mass | High-risk packages with a substantial winter programme |
| Calidac | Weight and suspension | Early preparation for the next design and works engine |

These are game design choices. Team accounts, staffing, component costs, skill, failure odds, sponsorship, output and aero data are estimates.

### Money, testing and delivery

- The team budget is a broad resource estimate, influenced by results and sponsorship. Relevant spending is limited to the smaller of available funding and the **$215m** team cap baseline. The game omits indexation, extra-event adjustments, excluded-cost accounting and full manufacturer accounts.
- Running costs come first. Each team reserves money for the next car, particularly ahead of major changes. What remains funds up to two simultaneous projects. A small change typically costs $3.1–4.6m, a large one $6.8–9.1m. Each takes two to four rounds before queue constraints. The cost is committed on approval.
- Aero testing follows the constructors' order. P1 gets 70% of the reference wind-tunnel and CFD allowance, then each place adds five percentage points to a ceiling of 115% at P10 and P11. The order resets after R6 of 12. This affects new aero projects and winter preparation. Previously commissioned parts retain their original forecasts.
- A forecast is a target. Both drivers' technical feedback, engineering strength, project size and testing room affect risk. A failed design can be rejected or delayed for a $1m rework. A sound part can still fall short on track. An aggressive floor can add drag, a low-drag solution can lose downforce, and extra grip can cost tyre life.
- Once the factory switches resources to next season it completes existing jobs. Winter preparation also benefits from 65% of unused parts funding.

### What you feel on track

The career supplies the same specifications to the race and the qualifying worker, for the player and every rival. A big new part arrives as one set, and so do some smaller ones. The car the garage favours runs it first and the other car follows a race later, so team-mates can have different cars for one round. [Relationships and paddock politics](POLITICS.md) explains who goes first. Downforce changes lift area, drag changes drag area, grip alters tyre friction, braking changes torque, lightweight parts reduce mass and shift time, and tyre management changes wear. Engine development changes combustion power, turbo response, electrical efficiency and reliability. Heat problems can trigger a protective 7.5% cut in combustion power for the rest of a race.

The comparison index weights downforce at 26%, drag efficiency at 13%, grip at 20.5%, braking at 6%, weight at 10.5%, tyre life at 7% and power unit at 17%. Each of the twelve tracks has a separate estimate. For example, Monzza puts 58% on drag and power together, while Monoco puts 34% on mechanical grip alone. Background races combine these estimates with driver ability and weekend variation. A driven session uses the circuit solver and full physics. Consequently a forecast can differ from the actual running order. The driver's performance review uses the event's pace order.

## How engine development works

ADUO stands for **Additional Development and Upgrade Opportunities**. The FIA assesses a manufacturer's combustion engine relative to the strongest one. It measures performance from track data. Slipstream approximates this by averaging the simulated combustion index over each review period. Constructors' points, driver finishing positions, aerodynamics and hybrid efficiency do not decide eligibility.

The 2027 save opens with the extra homologations awarded in 2026. A homologation is the approval of a particular engine specification. Mercedeez has one, Ferrarei, Hondo and Oddi have two each, and Bulb-Fjord has none. An approval allows an attempt at an updated engine specification. The manufacturer must still fund, test and validate it.

| Average combustion deficit | Extra approvals in the first eligible window, per season | Extra bench hours per eligible period | Manufacturer cap relief per eligible period |
|---|---:|---:|---:|
| Under 2% | 0 | 0 | $0 |
| 2% to under 4% | 1 | 70 | $3m |
| 4% to under 6% | 2 | 110 | $4.65m |
| 6% to under 8% | 2 | 150 | $6.35m |
| 8% to under 10% | 2 | 190 | $8m |
| 10% or more | 2 | 230 | $11m |

The three six-race review windows are compressed to R3, R6 and R9. The first qualifying review awards the approvals for this season and the next. A manufacturer cannot first qualify at R9 or accumulate more approvals each review. Prior-year grants can be combined with the new award. Unused current-season slots expire. For simplicity the game applies cap relief and bench time to current-season development and cuts off performance work at the freeze. The final timing of ADUO around that freeze remains subject to change.

Each manufacturer has a separate revision budget. More bench time can lower the risk of a durability failure. A failed test consumes a project attempt in the game. A major breakthrough can close much of a large deficit in one step. Every supplied team gets the new specification together, simplifying real component pools and installation timing.

## Regulation calendar

| Season | Basis | What changes in the game |
|---|---|---|
| 2027 | Published V6 rules and agreed power targets | 420 kW reference combustion output, 300 kW normal deployment, 350 kW in overtake, 375 kW recovery and a 4.5 MJ usable energy window. Selected race sectors use 250 kW. |
| 2028 | Approved second step and reported mid-season freeze | 450 kW reference output, 400 kW recovery and 5 MJ usable. The freeze from the real calendar's R13 maps to R7 here. |
| 2029 | Final V6 season under the freeze | Combustion development stops. Reliability, aerodynamics, suspension and the other chassis departments can still progress. More of the budget goes into the new car. |
| 2030 | FIA-approved framework, with details still open | A 2.1-litre turbo V8, 100 kW electric deployment and another 100 kW on overtake. The change also affects the engine sound and the suppliers. |
| Later seasons | Fictional scenarios | Occasional changes target one department. A larger chassis rewrite follows every four to six years. The save reveals the timing so you can plan a move. |

For 2030 the game assumes 610 kW reference combustion output, 200 kW recovery, a 4 MJ usable window, 24 kg less car mass, one development attempt per manufacturer per year and a simultaneous chassis reset. These are provisional balance choices. The model retains Slipstream's energy taper, simplified fuel use and player-selected race lengths. It does not simulate FIA power measurement, component stock, individual engine penalties or visual geometry for every part.

### Supply negotiations

Ferrarei and Mercedeez keep their own engines. Oddi also stays a works team, the two Bulb teams share Bulb-Fjord, and Faston keeps Hondo as its works partner. Haaz has Ferrarei power through 2028. Calidac changes from Ferrarei to General Motion in 2030. McLaran, Willyams and Alpain retain Mercedeez through 2030.

In R8 of an expiring deal, customers weigh performance, price, continuity and available suppliers. A new contract lasts three to five years. Changing supplier costs integration performance in the first winter. The two-team limit for new deals is a planning assumption based on reporting, with existing contracts protected through 2030.

A sufficiently funded McLaran or Alpain board can approve a works project three seasons before launch. Approval depends on budget, recent results and the save. A factory needs preparation time and consumes resources. A Renno return, McLaran Power and a future General Motion customer such as Alpain are fictional possibilities.

## Why the order can change

Ordinary winter development keeps 84% of the previous design's difference from the reference level. A targeted rewrite keeps 55% in the affected department and a full reset keeps 44% across all departments. A normal department can move at most six grade points over winter, a rewritten one at most sixteen. Funding, aero allowances, technical capacity, driver feedback, supplier integration and concept quality determine the result. The new pecking order feeds back into driver recruitment through budget and reputation. No team is assigned a future title.

### Balance check

The final sample used 100 independent seeds over six 12-round seasons with the reserve simulation, including driver changes and save reloads. The midfield group is the five teams classified P5–P9 in the game's original 2026 order. These are sample results. They describe gameplay only.

| Measure | Result |
|---|---:|
| First-season championships won by the original top four | 100 of 100 |
| Season six with a midfield team within 1.5 car-index points of the fastest | 28 of 100 |
| Season six with a midfield team scoring at least 80% of the leaders' points | 15 of 100 |
| Season six constructors' titles won by that midfield | 9 of 100 |
| Mean absolute index movement from launch to finale, across all seasons | 1.88 |
| Mean absolute index movement in the winter leading into 2030 | 3.39 |
| McLaran using its own engine in season six | 8 of 100 |
| Alpain using Renno / General Motion in season six | 22 / 11 of 100 |

The nine titles split between Oddi (seven), Willyams (one) and Racing Bulbs (one). The effects are uneven. Investment and a works engine make Oddi a stronger long-term candidate than a cash-limited customer. The model is deliberately conservative before the 2030 reset. Separate 17-season runs check later rule cycles, power-unit availability and cost limits.

## Saves and verification

F1 development advances in the background while racing in karting, F3 or F2. Those series keep their existing equipment and sporting rules. Quick races use the original grid. Existing careers retain results, contracts and driver progression. When loading a pre-development save, the game creates a repeatable baseline for the current season and simulates development through the completed rounds. It cannot reconstruct earlier seasons' engineering data.

The save retains 12 season summaries and the most recent 220 engineering reports. Calculations run between rounds. The live session and qualifying worker receive just the specifications and pace data they need.

Run these checks from the repository root with the project's existing Node and Playwright dependencies installed.

```sh
python build.py
python build.py test.html
node tests/development_test.js
SAVES=100 node tests/development_balance.js
SAVES=8 YEARS=17 node tests/development_balance.js
LIVE=1 python tests/development_ui.py
AUTO=1 LIVE=1 python tests/development_ui.py
```

## Research notes

Rules and public plans checked 20 December 2026. The links below use the real organisations' names. The game retains Slipstream's fictional names.

- [FIA technical regulations, Section C](https://api.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_c_technical_-_iss_05_-_2026-12-10.pdf) covers power and battery limits in C5.2, manufacturer eligibility in Appendix C5 and approved 2028 changes on page C280. [Formula 1's power tables](https://www.formula1.com/en/latest/article/agreement-reached-on-proposed-f1-regulatory-changes-for-2027-and-2028.dlv3dZcWoXsXGbhw2WWyb) give the staged output targets.
- [FIA operational regulations, Section F](https://api.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_f_operational_-_iss_02_-_2026-12-10.pdf) gives the sliding scale in F4.6 and extra dyno hours in F5.2. [Team financial regulations](https://www.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_d_financial_-_f1_teams_-_iss_01_-_2026-12-10.pdf) and [manufacturer financial regulations](https://api.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_e_financial_-_pu_manufacturers_-_iss_01_-_2026-12-10.pdf) distinguish the team cost cap from manufacturer relief under E4.1.1.t.
- The FIA explains [how ADUO is awarded](https://www.fia.com/news/power-ups-how-f1s-additional-development-upgrade-opportunities-will-be-applied-and-whats) and reports [the final 2026 review](https://api.fia.com/news/fia-announces-aduo-results-following-third-review-periods-2026). Formula 1 explains [how track data checks design predictions](https://www.formula1.com/en/latest/article/from-aero-rakes-to-flow-vis-5-key-terms-you-need-to-know-for-f1-pre-season-testing.7gcryzPYiJAm1FqJGIrC9u).
- [FIA World Motor Sport Council, 10 December 2026](https://www.fia.com/news/rally-super-licences-and-new-era-v8s-formula-1-confirmed-final-fia-world-motor-sport-council) confirms the V8 framework. [Motorsport.com](https://www.motorsport.com/f1/news/fia-confirms-f1-engine-freeze-and-imposes-testing-restrictions-ahead-of-v8-return/10878333/) reports the freeze timetable and [Autosport](https://www.autosport.com/f1/news/f1-set-to-reduce-customer-teams-as-key-2030-details-emerge/10877058/) reports the proposed supplier limit.
- The opening order follows [the 2026 constructors' table](https://www.formula1.com/en/results/2026/team). Supply dates draw on [Haas](https://www.haasf1team.com/news/partnership-extended-between-moneygram-haas-f1-team-and-scuderia-ferrari), [McLaren](https://www.formula1.com/es-ES/latest/article/mclaren-agree-extension-to-use-mercedes-power-until-2030.10wqQXRsRIS84r4mi0vhT5), [Williams](https://www.formula1.com/en/latest/article/mercedes-to-power-williams-into-new-f1-era-with-engine-supply-for-2026.23SO8qmsy2g4Mes0c8M9kc), [Alpine](https://www.formula1.com/en/latest/article/alpine-to-use-mercedes-power-units-and-gearbox-from-2026.5jzzbQeHx7aPT3hoP5hRtc.html) and [Cadillac](https://www.formula1.com/en/teams/cadillac).
