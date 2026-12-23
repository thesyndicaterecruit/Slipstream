# Slipstream liveries

Use **View livery** on the home screen. Drag to orbit, scroll to zoom, or choose a camera preset. Left and right select constructors. Up and down switch the view. The selection carries through to the next session. **Garage → Team partners** shows the active contracts.

## Artwork and sponsor assignments

`liveries.js` contains the original crests, wordmarks, paint designs and default rosters. The keys of `locations` define the order of the 19 slots in the roster. A dash leaves a slot empty. A sponsor may occupy several slots. `where(id, slot)` says where a slot sits on that team's car (karts have their own list, `kartLocations`) and is what the garage shows, so keep it true when a design moves a logo.

Future modes can persist a small object of overrides in the team save. Apply it before creating the next grid. Team assignments feed the garage, showroom and both race cars. A car may override individual slots for a special event.

```js
// Replace every Alpain placement belonging to Sod Off! with BuckMe.
const team = SIM.TEAMS.find(t => t.id === 'alpain');
team.sponsors = LIVERIES.replacePartner(team.id, 'soda', 'buck', team.sponsors);

// Leave the nose tip unbranded on one car only, keeping the rest of the team deals.
car.sponsors = {nose: null};

// In a later session, remove the team overrides to use the stock roster.
delete team.sponsors;
```

Use `LIVERIES.resolve(id, overrides)` to validate and preview a roster without mutating anything. `null` removes a placement. A missing key inherits its default. Use `LIVERIES.brands` for labels and `LIVERIES.logo` to paint a partner into a canvas. Sponsor names are drawn as text. Only authored constructor paths go into inline SVG.

## Drawing a car

Each design in `looks` is one continuous drawing, wrapped over the nose, sidepods, engine cover and fin by position, so a stripe runs on from panel to panel. Units are centimetres: `side(p, s)` runs from the nose tip (X 0) to the tail (X 540) and from the top of the airbox (Y 0) to the floor (Y 108), with `s` 1 on the car's left and -1 on its right. `top(p)` is the nose from above. The landmarks are listed beside `sheet`.

Every design is painted twice, once for its colours and once for its finish. A paint carries both: `gloss`, `satin`, `pearl`, `metal`, `chrome` and `carbon` set how metallic and how rough it is, so Oddi's chrome nose, red gloss and bare carbon live on one material. Add a finish by adding a paint, not a material.

- `ink` gives the lettering colour in each zone. `spots` moves a logo (`[X, Y, width, height, zone]`) or drops it (`null`). Every contracted partner needs at least one place; `tests/liveries_test.js` checks all four series.
- `wing` sets the wings, endplates, mirrors and halo flashes.
- Lettering is never stretched. It scales evenly until it fits its box, so widen the box to make a logo bigger.
- Formula 3 teams reuse the design of their Formula 2 namesake (`kampos3` looks up `kampos`).

`karts` holds the ten kart designs, one rectangle per panel (`kartSheet`), and `suits` the race suits: a cut (`yoke`, `panels`, `sash` or `split`) and four colours.

The nine typefaces in `fonts/` are cut down to the letters in use and built into the page. They are under the SIL Open Font License (`fonts/OFL.txt`). A new partner name with a new letter needs that letter added to its font file, or it falls back to Arial.

## Rendering

`game.js` wraps the bodywork onto the sheet in `paintPanel`. Driver-specific textures hold the race numbers, endplates and helmet; every driver has their own helmet design. Each pair of team cars shares the paint sheet, its finish and the wings when the resolved contracts match. New deals take effect on the next mesh build, outside the race update loop. No redraw of sponsor artwork is needed during a lap.

`kart.js` builds the karts and their drivers. `hull` skins a row of rings and always faces outwards; `limb` runs one along a curve. The arms are two rigid parts with an elbow: `poseArms` puts the shoulders where the body leans and the hands where the wheel turns, and bends the elbow to join them.

Run `python build.py` for the release and `python build.py test.html` for the browser hooks. Run `node tests/liveries_test.js` for the roster and swap checks and `python tests/graphics_test.py monzza marinabae` for full grids, the showroom and sponsor texture changes.
