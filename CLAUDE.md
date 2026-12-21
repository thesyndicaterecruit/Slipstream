# Slipstream

A 3D browser F1-style racing game (three.js r128), being grown into a Football Manager-style
team-management game: car R&D, budgets, driver signings, a 12-round calendar.
The owner is Bobby. He plays it on an Intel Core Ultra 7 laptop (integrated graphics), so
performance matters: test changes on the "low" and "auto" graphics settings.

## Layout

| File | What it is |
|---|---|
| `sim.js` | Everything that isn't drawing: physics (480 Hz, `H = 1/480`), tyres, ERS/battery, AI drivers, team orders, stewards and penalties, damage, weather, teams/engines/drivers, the track system, and the whole career (`SIM.career`). Exposes a `SIM` object. No DOM, so it runs in Node too. |
| `game.js` | Rendering, scenery, cameras, HUD, menus, audio, input (keyboard, mouse, gamepad). Reads `SIM`. |
| `kart.js` | The kart model (chassis, bodywork, engine, seated driver, wheels, far LOD) and its per-frame pose. `build.py` inlines it into `game.js` at `/*KART_MODEL*/`. |
| `cockpit.js`, `liveries.js`, `rain-fx.js` | Formula steering wheel and onboard parts; team liveries, crests and sponsors as 2D artwork; rain and spray. |
| `drivers.js` | The driver book: profiles, comparisons, team ties. |
| `engineer.js`, `radio-ui.js` | Your race engineer (what is said and when, no DOM) and the team radio (card, dialog, team order line). |
| `weather-ui.js` | The forecast desk and the weather on the pit wall. |
| `career-ui.js`, `career-art.js` | The career shell: navigation, race calendar, briefing, posters. Each section below opens inside it. |
| `market-ui.js`, `ladder-ui.js`, `development-ui.js` | Driver market, promotion through the junior series, car development. |
| `news-copy.js`, `news-ui.js`, `history-data.js`, `history-export.js`, `history-ui.js` | Paddock News (text, page); career history (archive reader, exports, page). |
| `politics-copy.js`, `politics-ui.js` | Relationships: every line anybody says (no DOM), and the page. The rules are in `makePolitics()` in `sim.js`. |
| `ui.css`, `career.css`, `politics.css`, `radio.css`, `weather.css` | Styles. |
| `shell.html` | Page markup. Contains the `/*UI*/`, `/*SIM*/` and `/*GAME*/` placeholders. |
| `build.py` | Inlines the styles, `sim.js` and `game.js` into `shell.html`, and every other script into `game.js` at its own `/*NAME*/` placeholder. |
| `index.html` | **Built output, never edit by hand.** Single self-contained file; loads three.js r128 from cdnjs. |
| `test.html` | Built debug version (gitignored). Adds `window.__dbg()` (returns race, SIM, cam, scene, meshes, AU) and `window.__camLock`. |
| `tests/` | Node and Playwright test scripts, see below. |
| `*.md` | One guide per system: `MARKET.md`, `DEVELOPMENT.md`, `NEWS.md`, `HISTORY.md`, `POLITICS.md`, `DRIVERS.md`, `LIVERIES.md`. |

## Build

```
python build.py            # -> index.html (release)
python build.py test.html  # -> test.html (debug hooks)
```

Always rebuild both after editing any source file.

## Tests (run from the project root)

Node tests load `sim.js` directly with the `three` npm package (`npm install` first):

- `node tests/track_race.js`: 16-car, 2-lap AI race on every track. Expect 15/15 finishers,
  no retirements and no stuck cars; reports grid straight length, wall hits and steward calls.
- `node tests/launch.js`: launches and collision damage.
- `node tests/steward_test.js`: penalties: sizes by race length, rear-enders judged on whether the car behind could stop or steer round,
  chain reactions, one penalty per accident.
- `node tests/flags_test.js` (`SERIES=f2|f3|kart`, `TRACK=`): yellow, safety car, red flag and restart, last-lap red flag, all-AI races with scripted crashes.
- `node tests/handling.js`, `node tests/kbd_test.js`, `node tests/kbd_hard.js`,
  `node tests/mouse_test.js`: driving and assists (the keyboard-spin fix must keep passing).
- `node tests/ers_test.js`: battery and energy.
- `node tests/track_race.js` also takes `SERIES=f2|f3` and `OPP=29` (full F3 grid).
- `node tests/f3_test.js`: Formula 3 rules: spec car, three-car teams, 30 cars, no ERS, 8,000 rpm, DRS from lap 3, Sprint reverse top 12,
  no mandatory stop, ratings ladder, relationships (own series and above, never below), F3 pace (about 6% slower than F2).
- `node tests/f2_test.js`: Formula 2 rules: spec car, no ERS, DRS from lap 3 within 1 s, Sprint reverse top 10,
  Feature Race mandatory stop and two compounds, and F2 pace (about 9% slower than F1).
- `node tests/kart_test.js`: Karting rules: 30 karts in 10 three-kart teams, direct drive, 16,000 rpm, rear brakes, no ERS/DRS/pits,
  rolling start, 5 s front-fairing penalty, ratings below F3, links up to F1, full races on the three kart circuits.
- `node tests/kart_kbd.js`: the keyboard driver on the three kart circuits; with assists on a kart must not spin (stability help).
- `node tests/career_test.js`: a full 12-round career season with AI in the player's seat, standings, save round trip, season 2;
  then your own driver: offers, programme partner seats, rookie ratings, roster swap, the car named after you, ratings after a round (P21 ahead of a P22
  team-mate in the slowest car rises, a DNF falls), old-save upgrade.
- `node tests/politics_test.js`: relationships away from the track: characters, the four answers to a broken deal, promises, talks, press,
  favouritism, AI drivers over several seasons, old saves, save round trip.
- `node tests/orders_test.js`: team orders in live races: a deal kept, broken, caught, taken back early, with pit stops in between; asking for a
  condition; holding station; first call on pit stops; a whole grid; races without a brief are unchanged.
- `node tests/market_test.js`, `ladder_test.js`, `development_test.js`, `development_balance.js`, `history_test.js`, `news_test.js`,
  `drivers_test.js`: the other career systems. The guide for each says what is covered and which environment variables lengthen a run.
- `node tests/weather_test.js`, `wet_tc_test.js`, `pit_test.js`, `qualifying_test.js`, `engineer_test.js`, `grid_test.js`, `liveries_test.js`:
  weather and wet tyres, wet traction control, pit stops, one-shot qualifying, the race engineer, points and best laps over seeded races, liveries.
- `node tests/race_perf.js [circuit] [laps]`: a repeatable 22-car race with timings and a hash. The hash must stay the same unless physics
  or AI was meant to change.
- `node tests/preview.js` then `python tests/preview_draw.py`: track outlines and lengths
  written to a PNG.

Browser tests use Playwright for Python (`pip install playwright`, then `playwright install chromium`):

- `python tests/menu_test.py`: menu loads, picks a calendar round, starts, checks the reload
  lands on the new track. Screenshots go to `shots/`.
- `python tests/career_ui.py` (needs `test.html`): career mode through the real menus: driver creation in three steps (driver, programme, seat), the driver's name in the tower, qualifying, strategy screen, grid from qualifying, a round stored, a mid-race quit
  not stored, season end and season 2. Screenshots go to `shots/`.
- `python tests/f3_ui.py`: Formula 3 through the menus: three seats, team ties grouped by series, no-stop strategy, race HUD.
  Screenshots go to `shots/f3_*.png`.
- `python tests/f2_ui.py`: switches to Formula 2 from the home screen, checks the garage, drivers, a career starting in F2,
  Feature Race strategy rule and race HUD. Screenshots go to `shots/f2_*.png`.
- `python tests/kart_ui.py` (needs `test.html`): Karting through the menus: showroom kart, three seats, ties down to F1, three circuits,
  no strategy screen, rolling start, HUD without ERS/DRS/pit widget. Screenshots go to `shots/kart_*.png`.
- `python tests/flags_ui.py` (needs `test.html`, `SERIES=f1|kart`): flag panel, safety car close-ups, red-flag countdown and restart.
  Screenshots go to `shots/flags_*.png`.
- `python tests/politics_ui.py` (needs `test.html`): the Relationships page on a desktop and a phone in both orientations: desk, answers, talks,
  promises, paddock, a promise in contract talks, a reserve driver, Formula 3. Screenshots go to `shots/politics_*.png`.
- `python tests/orders_ui.py` (needs `test.html`): a team order from the car: call, refusal of a condition, agreement, the deal, a team-mate who
  keeps the place, and the decision on the desk after the race. Screenshots go to `shots/orders_*.png`.
- `python tests/dashboard_ui.py`, `market_ui.py`, `recruitment_ui.py`, `ladder_ui.py`, `development_ui.py`, `news_ui.py`, `history_ui.py`,
  `drivers_ui.py`: the other career pages. `radio_ui.py`, `qualifying_ui.py`, `pit_ui.py`, `weather_ui.py`: the session screens.
  `onboard_ui.py`, `safety_car_ui.py`, `graphics_test.py`: the look of the race. `AUTO=1` runs several of them on automatic graphics, and
  `SHOTS=dir` puts the screenshots of the newer ones somewhere else.
- `python tests/kart_shots.py lonnato,ghenk,brandum` (needs `test.html`, `GFX=low|medium`): chase, close-ups from four sides,
  aerial, TV and helmet camera screenshots of the kart field.
- `python tests/shots_tracks.py sakheer,monoco,...` (prefix `SERIES=f2` or `SERIES=f3` for the junior fields): chase, aerial and TV-camera screenshots per
  track to `shots/`. Look at them after any scenery change.

Set the `CHROME` environment variable to a Chrome path to use it in place of Playwright's own Chromium.

Two traps when writing one. If the very first script of a `file://` page opens `localStorage`, Chromium now and then hands it an
empty or old copy. An `add_init_script` is that first script, so in tests that reload store settings and saves from another file
(open `package.json`, then `evaluate`). The game itself waits for three.js before it reads and is not affected. A test that paints
frames itself needs `fps: 0` in the settings, or the frame limit drops frames painted close together.

## Key systems

- **Teams**: 11 parody teams (Mercedeez, Ferrarei, Red Bulb, McLaran, Faston Martins, Calidac...) with 22
  drivers, power units, budgets and staff in `TEAMS`, `PUS` and `DRIVERS` in `sim.js`. Per-car
  physics parameters come from `carP()`. Keep names parody-safe; never use real team names or logos.
- **AI pace**: `aiDrive()` follows the car's speed map times skill. `AIBRK` (1.045, karts 1) lets formula-car AI brake later than the
  map's safety margin (not on lap 1, when attacking or close behind a car); measured solo, that was free lap time on every circuit.
- **ERS (2026 rules)**: 4 MJ store, 350 kW MGU-K with speed taper, superclipping, Overtake mode,
  battery modes. Lift-and-coast regen only applies when straight and fast; regen applied mid-corner
  was the cause of the old keyboard spins.
- **Tracks**: `TRACKS` in `sim.js`. Each track is a turtle programme (`['S', metres]` for a
  straight, `['T', degrees (+right), radius]` for a corner). `trace()` closes the loop by
  least-squares stretching of the straights (the first and last straights stay fixed for the grid),
  then scales the straights toward the real lap length. `buildTrack()` makes the spline, per-sample
  wall distances, gravel, braking zones and elevation (only the Suzooka crossing is raised).
  `theme` drives the scenery in `game.js`: sky preset, ground, trees, hills, city, water,
  landmarks and grandstands.
- **Frame rate and Auto graphics**: `S.fps` (Display > Frame rate: 30, 60 default, 0 = no limit) holds the loop in `frame()` to that rate,
  so high refresh-rate laptop panels don't overheat integrated graphics in long races. `adaptQuality()` judges frames against that
  target; its deeper levels (`scales`, `lodScale`) also shorten the detailed-car range and give rivals proxy shadows.
- **Resume countdown**: unpausing a live session (`setPause(false)`, state 'run' or 'rolling', player still racing) holds the sim for
  `RESUME` (3.9 s, wall clock) while the `#lights` panel lights five reds then goes out; inputs are read throughout so the player can
  set steering and throttle first. Pausing again cancels it.
- **Switching tracks** reloads the page: `location.hash = track=ID&go=MODE`, and on boot the
  game reads the hash, calls `SIM.setTrack()`, clears the hash and auto-starts.
- **Water** is built as run-length quads from a mask canvas, not as an alpha map. In r128 the ripple
  normal map's tiling would also apply to the alpha map, which hides the water.

- **Formula 2**: `createSimulation(snapshot, 'f1'|'f2')`; `SERIES` in `sim.js` holds the rules. The series is picked
  at page load (hash `series=`, else `localStorage['slipstream-hyper'].series`) and switching reloads the page.
  F2 is a spec series: one chassis (Dellara F2/24), one 3.4 V6 turbo (Mekachrome, 620 hp, 8,750 rpm, 6 gears),
  795 kg, no hybrid, DRS (detection 1 s, from lap 3), no tyre blankets, slower pit stops. 11 teams and 22 drivers in
  `TEAMS_F2` and `profilesF2`. Quick Race offers Sprint (reverse top 10, no stop) or Feature (one stop, two compounds,
  30 s penalty otherwise). In a career, F2, F3 and karts are the steps towards F1 (`MARKET.md`). `F2`/`SER`/`RL` in `game.js` switch boards, HUD, garage
  and the car model (tall shark fin, upper-flap DRS).
- **Formula 3**: `createSimulation(snapshot, 'f3')`. Dellara F3/25, Mekachrome 3.4 V6 naturally aspirated (380 hp, 8,000 rpm),
  680 kg, no hybrid, DRS from lap 3, Sprint reverse top 12, no mandatory stop. 10 teams of three cars (`SERIES.seats`, exported
  as `SIM.SEATS`; driver index is `team * SEATS + seat`), 30 drivers in `TEAMS_F3` and `profilesF3`. F3 team ids end in `3` and
  carry `org` (the F2 sister team). `muR` 1.13 and a long wheelbase keep the light car stable on the keyboard. In `game.js`, `JR`
  means any junior series (F2 or F3); rule differences read `SER.mandatory`, `SER.reverse`, `SER.engineShort`.
- **Karting**: `createSimulation(snapshot, 'kart')`, the parody of the FIA Karting World Championship (KIK, OK class). 125cc two-stroke,
  direct drive, 16,000 rpm, 145 kg with driver, rear brakes only (solid rear axle via `lsd`), no ERS, no DRS or straight mode, no pit lane
  (`SERIES.noPits`: one set of `KSLICK` control slicks), rolling start (`R.state` 'rolling', `rollingStart()`), 5 s penalty for a front
  fairing pushed back in a nose-to-tail touch (`fairing()`). 10 teams of three (`TEAMS_KART`, engines `PUS_KART`), 30 fictitious drivers
  (`profilesKart`). Kart circuits carry `kart: true` and `inspired:` (Lonnato, Ghenk, Brandum with a flyover); each series sees only its own
  circuits (`OWN`). Player karts get a stability help with TC or steering help on (yaw damping once the rear tyres pass their peak);
  assists off is raw. Kart scale factors in `sim.js`: `SZ` (width), `SZL` (length), `VS` (speed), `VL` (distances in traffic); all are 1 for
  formula cars. In `game.js`, `KART` switches the model (`kart.js`), cameras (pole and helmet cams), two-stroke sound, scenery
  (`kartPaddock()`: race control, team awnings and transporters instead of pit building and garages; low plastic barriers; start corridor),
  HUD (fairing state) and menus (no strategy screen). `NOF1` covers anything without a hybrid (F2, F3, karts).
- **Ratings and relationships**: one rating scale for every series. `LIFT` raises the ratings the driving model reads by the measured gap between the series' top three and F1's (about F2 19, F3 27, karts 37),
  so junior fields race at full intensity in their own cars. `p.links` holds a bond with every team in the driver's own series and every
  series above it (`SIM.ABOVE`, `SIM.LADDER`), never below. `fillLinks()` fills unresearched pairs. The driver book's Team ties tab
  groups them by series.
- **Stewards** (`rulesFor`, `decide`, `rearCheck` in `sim.js`): penalties are F1's 5 s and 10 s tiers scaled by race length
  (`clamp(0.1 + laps * 0.05, 0.2, 1)`: 2 laps 1/2 s, 5 laps 2/4 s, 8 laps 3/5 s). Rear-enders: at the moment of contact `rearCheck` looks
  back through both cars' `hist` (10 Hz, with `tot`) for when the car in front slowed suddenly (spin, off, hit, brake test, traffic) and
  simulates whether the car behind could have stopped (0.3 s reaction, grip-limited braking) or steered round (room beside, nobody there).
  Unavoidable is no blame; avoidable but avoiding action taken is lenient. A car shoved from behind into another (`lastHit.rear`) is not
  blamed, a car knocked into a spin is not "lost control", a squeezed car gets half blame, and one accident gives one penalty (the larger).
- **Flags** (`flagTick` in `sim.js`, `R.fl`): hazards are stricken, stopped or spinning cars; yellow 180 m before to 40 m past, double
  yellow on the racing surface; per-car `c.flag` ('green','yellow','dyellow','sc','red'). AI lifts (0.93/0.7), keeps station (`c.queue`)
  and does not pass (`noPass` in `plan`); a pass under yellow or the SC (after a 1.5 s grace) is a give-back, else a `colMinor` penalty.
  Retired AI cars pull off the racing surface. Safety car (not karts) only for the extreme: two stricken cars stranded on the surface, or
  one at a fast part for 7 s; it runs about a lap (`endLap`), "in this lap", peels off at pit entry, green when the leader crosses the
  line; overtaking only after each car's own line crossing (`c.scq`). Red flag for a pile-up (3 out within 12 s and 300 m, 4 anywhere,
  or 3 stranded): 3 s slow-down, `R.state 'red'` for `REDWAIT` s, stricken cars removed, damage repaired, then a standing (karts: rolling)
  restart in race order where crossing the line starts the next lap (`c.fresh` keeps that crossing from being timed as a lap; `R.t` is
  not reset, `R.goT` marks lights out). Red on the last lap ends the race as it stands. In `game.js`: `flagHud`/`flagEvent` (panel
  `#flagBox`), minimap yellow zones and SC marker, and `makeSafetyCar`/`updateSC` (a generic GT coupe, no real maker's shape or badge).
- **Career mode** (start in karting, F3, F2 or F1; `MARKET.md` has the ladder and the market): rules and save format in `SIM.career` in `sim.js`
  (`create`, `record`, `standings`, `nextSeason`, `load`; save has `v: 1`). Menu page, race hook and
  storage (`localStorage['slipstream-career']`) in `game.js` around `renderCareer()`. Create your driver, race the 12
  rounds in order on a full grid. Each round is one-shot qualifying (`beginQualifying`, grid from `qualifying.grid`), then the
  strategy screen (`openPlan`), then the race; `careerRace` is set for all three and cleared if the qualifying loader is cancelled. Points 25-18-15-12-10-8-6-4-2-1, then the next season.
  A round is stored once the player finishes or retires; quitting mid-race stores nothing.
  Rows carry grid slot, laps, time (cars still running get a projected time, `est`), best lap, penalty and retirement reason;
  `teamStandings` adds up each team; `standings` also counts podiums, poles (grid slot 1, `pole`) and fastest laps (`fastest`);
  `teammate` gives you-vs-team-mate (qualifying, races, points, poles, best finish) shown as a card on the career page.
  The race length is chosen at the start and locked (`C.laps`); in `game.js` `LAPS()` returns it during a career round, else `S.laps`. The career page's right panel has Drivers / Teams / Race results tabs (`renderStandings`),
  and each finished round in the season list opens its result. Hash `go=career`.
- **Your own driver** (career): a new career opens on driver creation (`renderNewCareer` in `game.js`) in three steps, so no offer
  shows (or changes) while the name is typed: 1 first and last name (letters only, not a grid driver's name), nationality
  (`SIM.career.NATIONS`), race number, race length; 2 a junior programme; 3 a seat. Esc goes back a step (`newCareerBack`). The offers
  come from `career.offers(name, nation, academy)`, fixed by name and nationality: three junior programmes plus independent (drawn when
  step 1 is confirmed), then three seats (drawn after step 2; the weaker driver makes way). A programme places you: one seat comes through
  it from `career.partners(academy)` (its own team unless a top-four car, an engine maker's customer teams outside the top four, Racing
  Bulbs for Red Bulb; McLaran has none), marked `via`; the rest come from the five slowest teams. Independent gets open offers only.
  A programme also has confidence in you (`C.confidence`, from 65), which junior results raise or lower. `career.newDriver` makes a rookie (`ROOKIE`,
  overall 67, age 19, potential 94, `custom: true`) stored as `C.driver`; `career.roster(C)` is `profiles` with your driver in your seat
  and is passed as `roster` to `createRace` for career qualifying and races. Cars carry the driver's real name everywhere (tower,
  results, standings); nothing is called "You" any more. Ratings are reputation only: they never change the car. `career.rate(C, e)`
  runs from `record()` and moves the performance ratings (`PERF`) and overall: qualifying and race against the car's pace rank, against
  the team-mate, against the drivers around you (`carOrder()`), best lap against the team-mate, lap-1 places (`l1`), penalties, and the
  result against the last five scores (`C.form`). A retirement always hurts; short races move less; gains shrink near potential.
  `e.rate = {d, notes, score}`; `C.base` holds the season-start ratings. The career page's first tab, My driver (`driverPanel`), shows
  ratings with last-race and season changes, form, notes, personality and programme. Old saves without `driver` get the seat's driver.

- **Relationships and paddock politics** (`POLITICS.md`): `makePolitics()` in `sim.js`, exposed as `SIM.career.politics`, state in
  `C.market.politics`. Every driver, principal and engineer holds a view of the others (`view`, `nudge`), pairs of drivers have a rivalry with
  reasons (`heat`, `stir`), garages lean towards a car (`lean`, `favour`), promises are made and kept or broken (`pledge`, `settle`), and
  behaviour moves traits (`drift`) and reputation (`regard`). AI drivers and the player go through the same `respond`, `speak` and `converse`;
  the only difference is that yours wait on the desk (`ask`, `answer`). `round()` runs after each race from `market.finishRound`; `share()`
  decides which car gets a new part first; `weigh`, `signed`, `dropped` feed the market. Luck comes from `roll(C, key)`, fixed by save, season
  and round, so never use `Math.random` here. Numbers and ids go in the save, words live in `politics-copy.js` and must avoid gendered pronouns
  (the test checks).
- **Team orders** (`wallTick` in `sim.js`, Formula series only): a career race gets `politics: SIM.career.politics.brief(C)`, plain data that a live
  race never writes back to. Without a brief nothing runs and races are bit for bit the same as before. Calls are `swap`, `return` and
  `hold`, one swap per garage per race; a swap can carry a deal (`dealTick`), which waits until both cars have made the same number of
  stops. Events have `type: 'order'`; the player answers with `SIM.orderReply(R, id, 'obey'|'ask'|'ignore')`. `wallReport(R)` and `contacts(R)`
  become `e.orders` and `e.clashes` in the stored round. Races nobody drives use `politics.stage()` with the same tests (`wallWants`,
  `orderWill`).

## Conventions

- Keep the shipped game a single self-contained `index.html` with no build tools beyond `build.py`.
- Wrap all `localStorage` use in try/catch; the game must work when storage is unavailable.
- After changing physics or AI, run `tests/track_race.js` plus the driving tests. After changing
  scenery or UI, take screenshots and look at them.

## Roadmap

The management-game design doc is at https://claude.ai/artifact/NghVyWBStEpsXwjvWjWqRW.
Built so far: career ladder, driver market, car development, news, history, weather, pit strategy and radio, relationships and politics,
all from the driver's side. Still only in the design doc: running a team as principal or from the pit wall, staff and facilities, sponsors, and
an academy of your own.
