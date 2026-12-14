# Slipstream liveries

Use **View livery** on the home screen. Drag to orbit, scroll to zoom, or choose a camera preset. Left and right select constructors. Up and down switch the view. The selection carries through to the next session. **Garage → Team partners** shows the active contracts.

## Artwork and sponsor assignments

`liveries.js` contains the original crests, wordmarks, paint patterns and default rosters. Each constructor has a palette and a named design. The keys of `locations` define the order of the 19 slots in the roster. A dash leaves a slot empty. A sponsor may occupy several slots.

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

## Rendering

`game.js` maps both flanks, the fin, halo, mirrors and wings to the car meshes. Driver-specific textures hold the number and helmet. Each pair of team cars shares the sidepod, engine cover and wing maps when the resolved contracts match. New deals take effect on the next mesh build, outside the race update loop. No redraw of sponsor artwork is needed during a lap.

Run `python build.py` for the release and `python build.py test.html` for the browser hooks. Run `node tests/liveries_test.js` for the roster and swap checks and `python tests/graphics_test.py monzza marinabae` for full grids, the showroom and sponsor texture changes.
