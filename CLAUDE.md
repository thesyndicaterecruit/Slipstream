# Slipstream

A 3D browser F1-style racing game (three.js r128), being grown into a Football Manager-style
team-management game: car R&D, budgets, driver signings, a 12-round calendar.
The owner is Bobby. He plays it on an Intel Core Ultra 7 laptop (integrated graphics), so
performance matters: test changes on the "low" and "auto" graphics settings.

## Layout

| File | What it is |
|---|---|
| `sim.js` | Everything that isn't drawing: physics (480 Hz, `H = 1/480`), tyres, ERS/battery, AI drivers, stewards and penalties, damage, teams/engines/drivers, and the track system. Exposes a `SIM` object. No DOM, so it runs in Node too. |
| `game.js` | Rendering, scenery, cameras, HUD, menus, audio, input (keyboard, mouse, gamepad). Reads `SIM`. |
| `shell.html` | Page markup and CSS. Contains the `/*SIM*/` and `/*GAME*/` placeholders. |
| `build.py` | Inlines `sim.js` and `game.js` into `shell.html`. |
| `index.html` | **Built output, never edit by hand.** Single self-contained file; loads three.js r128 from cdnjs. |
| `test.html` | Built debug version (gitignored). Adds `window.__dbg()` (returns race, SIM, cam, scene, meshes, AU) and `window.__camLock`. |
| `tests/` | Node and Playwright test scripts, see below. |

## Build

```
python build.py            # -> index.html (release)
python build.py test.html  # -> test.html (debug hooks)
```

Always rebuild both after editing `sim.js`, `game.js` or `shell.html`.

## Tests (run from the project root)

Node tests load `sim.js` directly with the `three` npm package (`npm install` first):

- `node tests/track_race.js`: 16-car, 2-lap AI race on every track. Expect 15/15 finishers,
  no retirements and no stuck cars; reports grid straight length, wall hits and steward calls.
- `node tests/launch.js`: launches and collision damage.
- `node tests/steward_test.js`: penalties.
- `node tests/handling.js`, `node tests/kbd_test.js`, `node tests/kbd_hard.js`,
  `node tests/mouse_test.js`: driving and assists (the keyboard-spin fix must keep passing).
- `node tests/ers_test.js`: battery and energy.
- `node tests/f2_test.js`: Formula 2 rules: spec car, no ERS, DRS from lap 3 within 1 s, Sprint reverse top 10,
  Feature Race mandatory stop and two compounds, and F2 pace (about 9% slower than F1).
- `node tests/career_test.js`: a full 12-round career season with AI in the player's seat, standings, save round trip, season 2.
- `node tests/preview.js` then `python tests/preview_draw.py`: track outlines and lengths
  written to a PNG.

Browser tests use Playwright for Python (`pip install playwright`, then `playwright install chromium`):

- `python tests/menu_test.py`: menu loads, picks a calendar round, starts, checks the reload
  lands on the new track. Screenshots go to `shots/`.
- `python tests/career_ui.py` (needs `test.html`): career mode through the real menus, a round stored, a mid-race quit
  not stored, season end and season 2. Screenshots go to `shots/`.
- `python tests/f2_ui.py`: switches to Formula 2 from the home screen, checks the garage, drivers, career notice,
  Feature Race strategy rule and race HUD. Screenshots go to `shots/f2_*.png`.
- `python tests/shots_tracks.py sakheer,monoco,...` (prefix `SERIES=f2` for the F2 field): chase, aerial and TV-camera screenshots per
  track to `shots/`. Look at them after any scenery change.

Set the `CHROME` environment variable to a Chrome path to use it in place of Playwright's own Chromium.

## Key systems

- **Teams**: 11 parody teams (Mercedeez, Ferrarei, Red Bulb, McLaran, Faston Martins, Calidac...) with 22
  drivers, power units, budgets and staff in `TEAMS`, `PUS` and `DRIVERS` in `sim.js`. Per-car
  physics parameters come from `carP()`. Keep names parody-safe; never use real team names or logos.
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
- **Switching tracks** reloads the page: `location.hash = track=ID&go=MODE`, and on boot the
  game reads the hash, calls `SIM.setTrack()`, clears the hash and auto-starts.
- **Water** is built as run-length quads from a mask canvas, not as an alpha map. In r128 the ripple
  normal map's tiling would also apply to the alpha map, which hides the water.

- **Formula 2**: `createSimulation(snapshot, 'f1'|'f2')`; `SERIES` in `sim.js` holds the rules. The series is picked
  at page load (hash `series=`, else `localStorage['slipstream-hyper'].series`) and switching reloads the page.
  F2 is a spec series: one chassis (Dellara F2/24), one 3.4 V6 turbo (Mekachrome, 620 hp, 8,750 rpm, 6 gears),
  795 kg, no hybrid, DRS (detection 1 s, from lap 3), no tyre blankets, slower pit stops. 11 teams and 22 drivers in
  `TEAMS_F2` and `profilesF2`. Quick Race offers Sprint (reverse top 10, no stop) or Feature (one stop, two compounds,
  30 s penalty otherwise). F2 is not in career mode yet. `F2`/`SER`/`RL` in `game.js` switch boards, HUD, garage
  and the car model (tall shark fin, upper-flap DRS).
- **Career mode** (bare bones, built to be extended): rules and save format in `SIM.career` in `sim.js`
  (`create`, `record`, `standings`, `nextSeason`, `load`; save has `v: 1`). Menu page, race hook and
  storage (`localStorage['slipstream-career']`) in `game.js` around `renderCareer()`. Pick a driver, race the 12
  rounds in order on a full grid (no qualifying), points 25-18-15-12-10-8-6-4-2-1, then the next season.
  A round is stored once the player finishes or retires; quitting mid-race stores nothing. Hash `go=career`.

## Conventions

- Keep the shipped game a single self-contained `index.html` with no build tools beyond `build.py`.
- Wrap all `localStorage` use in try/catch; the game must work when storage is unavailable.
- After changing physics or AI, run `tests/track_race.js` plus the driving tests. After changing
  scenery or UI, take screenshots and look at them.

## Roadmap

The management-game design doc is at https://claude.ai/artifact/NghVyWBStEpsXwjvWjWqRW.
Likely next: a season mode that runs the 12 rounds in order with championship standings,
then R&D, budget and driver-market loops.
