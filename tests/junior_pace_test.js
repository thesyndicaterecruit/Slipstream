// F2 and F3. Every car in a spec series is the same, so the leaders have to be quick through driving alone:
// they qualify close to the most the car can do, a higher AI pace is always a faster one (it used to send them off the road),
// and nobody fails to finish a qualifying lap for going faster. Also: no DRS detection line is painted on a starting grid, where it
// passes for a start line with the front rows beyond it, and the Sprint grid is the qualifying order with the top places reversed.
// Run from the project root.
const THREE = require('three'), assert = require('assert'), src = require('fs').readFileSync('sim.js', 'utf8');
const assist = { abs: true, tc: true, steer: true };
for (const id of (process.argv[2] || 'f3,f2').split(',')) {
  const S = new Function('THREE', src + '; return createSimulation(null,"' + id + '");')(THREE), n = S.DRIVERS.length;
  const base = { team: S.TEAMS[0].id, seat: 0, seed: 5, laps: 3, auto: true, assist, weather: 'dry' };
  for (const { id: track } of S.TRACKS) {
    const T = S.setTrack(track);
    const grid = [-1, ...Array.from({ length: n }, (_, i) => i).filter(i => i !== 0)];
    const start = format => S.createRace({ ...base, mode: 'race', opp: n - 1, diff: 1, format, grid });
    const feature = start('feature'), sprint = start('sprint'), rev = S.SERIES.reverse;
    assert.strictEqual(feature.player.id, 0, 'pole starts the Feature Race first');
    assert.strictEqual(sprint.player.id, rev - 1, 'pole starts the Sprint at the back of the reversed places');
    assert.deepStrictEqual(sprint.cars.map(c => c.di), [...grid.slice(0, rev).reverse(), ...grid.slice(rev)]);
    assert.ok(feature.cars.every(c => c.s > T.len / 2), track + ': every car starts behind the line');
    const last = feature.cars[n - 1].s;
    for (const z of T.sm) assert.ok(z.det < last - 3 || z.det > T.len, `${id} ${track}: a detection line ${(T.len - z.det).toFixed(0)} m before the line is on the grid`);
  }
  for (const track of ['sakheer', 'suzooka', 'monzza']) {
    S.setTrack(track);
    const pole = diff => { const q = S.qualify({ ...base, mode: 'osq', opp: 8, diff }); let r; do r = q.next(); while (!r.done);
      assert.ok(r.value.rows.every(x => x.time), `${id} ${track} at ${diff}: every car completes its lap`); return r.value.rows[0].time; };
    const club = pole(.85), pro = pole(1), top = pole(1.06);
    console.log(id, track, 'pole at 85%', club.toFixed(1), '100%', pro.toFixed(1), '106%', top.toFixed(1));
    assert.ok(club > pro * 1.03, 'the lowest settings are still gentle');
    assert.ok(top < pro - .3, 'the highest setting is the fastest');
    assert.ok(pro < top * 1.013, 'at 100% the leaders are close to the most the car can do');
  }
}
console.log('Junior pace test passed: grids, detection lines and AI pace.');
