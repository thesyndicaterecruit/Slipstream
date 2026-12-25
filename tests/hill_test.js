// Hills. The road height and gradient under a car are continuous (what the cameras and models follow), ramps are gentle,
// roads that cross leave headroom, a kart rolls back down a climb unless it is held or driven, loses speed uphill and gains it
// downhill, flat kart circuits are untouched, and it never rains indoors. Run from the project root.
const THREE = require('three'), fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('sim.js', 'utf8'), build = s => new Function('THREE', src + '; return createSimulation(null, "' + s + '");')(THREE);
const K = build('kart'), F1 = build('f1'), G = 9.81;

for (const [S, id, steepest, room] of [[K, 'brandum', .16, 3.5], [K, 'worrington', .12, 2.85], [F1, 'suzooka', .12, 5]]) {
  const T = S.setTrack(id), c = { idx: 0 }, gap = .05; let y0 = null, s0 = 0, jump = 0, kink = 0, top = 0, steep = 0;
  for (let q = 0; q <= T.len / gap; q++) {
    // along the chords between samples, handing over to the next sample half way, as a car does
    const f = q * gap / T.ds, i = Math.floor(f) % T.n, j = (i + 1) % T.n, t = f - Math.floor(f);
    c.x = T.px[i] + (T.px[j] - T.px[i]) * t; c.z = T.pz[i] + (T.pz[j] - T.pz[i]) * t; c.idx = t < .5 ? i : j;
    const g = S.ground(c), y = g.y, s = g.slope;
    if (y0 !== null) { jump = Math.max(jump, Math.abs(y - y0)); kink = Math.max(kink, Math.abs(s - s0)); }
    y0 = y; s0 = s; top = Math.max(top, y); steep = Math.max(steep, Math.abs(s));
  }
  let head = 99; for (let i = 0; i < T.n; i++) for (let j = 0; j < T.n; j++) { const d = T.y[j] - T.y[i], far = Math.abs(i - j) * T.ds; if (d > 1 && d < head && Math.min(far, T.len - far) > 30 && Math.hypot(T.px[i] - T.px[j], T.pz[i] - T.pz[j]) < 2 * T.W + 1.5) head = d; }
  console.log(id.padEnd(11), `top ${top.toFixed(2)} m  steepest ${(steep * 100).toFixed(1)}%  biggest step in ${gap * 100} cm of road ${(jump * 1000).toFixed(1)} mm, change of slope ${(kink * 100).toFixed(2)}%  clearance ${head.toFixed(2)} m`);
  assert.ok(steep < steepest, id + ' has a gentle climb'); assert.ok(jump < steep * gap * 1.1 + 1e-4, id + ': no step in the road'); assert.ok(kink < .006, id + ': no kink in the road'); assert.ok(head > room, id + ': room under the bridge');
}

// A kart on the steepest climb and descent of the indoor circuit, and on the flat
const T = K.setTrack('worrington'), up = T.slope.indexOf(Math.max(...T.slope)), down = T.slope.indexOf(Math.min(...T.slope)), flat = 8;
function drive(i, u, input, seconds) {
  const R = K.createRace({ mode: 'practice', team: K.TEAMS[4].id, opp: 0, laps: 9, diff: 1, auto: true, assist: { abs: true, tc: true, steer: true }, seed: 1 }), c = R.player;
  R.state = 'run'; c.hold = false; c.idx = i; c.x = T.px[i]; c.z = T.pz[i]; c.h = Math.atan2(T.fx[i], T.fz[i]); c.vx = u * Math.sin(c.h); c.vz = u * Math.cos(c.h); c.u = u; c.v = c.r = 0; c.w.fill(u / c.P.R);
  for (let k = 0; k < seconds / K.H; k++) { Object.assign(c.in, { steer: 0, thr: 0, brk: 0, ...input }); K.update(R, K.H); R.events.length = 0; }
  return { u: c.u, moved: (c.x - T.px[i]) * T.fx[i] + (c.z - T.pz[i]) * T.fz[i] };
}
assert.ok(T.climbs && T.slope[up] > .06 && T.slope[down] < -.06 && !T.slope[flat]);
const roll = drive(up, 0, {}, 3), held = drive(up, 0, { brk: .45 }, 3), still = drive(flat, 0, {}, 3), start = drive(up, 0, { thr: 1 }, 1.5);
console.log(`stopped on the climb: rolls ${roll.moved.toFixed(2)} m in 3 s, on the brake ${held.moved.toFixed(2)} m, on the flat ${still.moved.toFixed(2)} m, hill start ${start.moved.toFixed(2)} m`);
assert.ok(roll.moved < -1.5 && roll.u < -1, 'rolls back'); assert.ok(Math.abs(held.moved) < .1, 'the brake holds it'); assert.ok(Math.abs(still.moved) < .05, 'stays put on the flat'); assert.ok(start.moved > 1 && start.u > 1.5, 'can pull away uphill');
const lift = [up, flat, down].map(i => drive(i, 8, {}, .5).u), full = [up, flat, down].map(i => drive(i, 8, { thr: 1 }, .5).u);
console.log('from 8 m/s after half a second, up / flat / down: off the throttle', lift.map(v => v.toFixed(2)).join(' / '), ' flat out', full.map(v => v.toFixed(2)).join(' / '));
for (const v of [lift, full]) assert.ok(v[0] < v[1] - .2 && v[1] < v[2] - .2, 'slower uphill, faster downhill');
assert.ok(Math.abs(lift[1] - lift[0] - G * T.slope[up] * .5) < .15, 'the pull is that of gravity on the slope'); assert.ok(full[0] > 8, 'flat out it still gains speed uphill');

// Circuits without a hill have none of this
for (const id of ['lonnato', 'ghenk']) { const q = K.setTrack(id); assert.ok(!q.climbs && q.y.every(v => !v) && q.slope.every(v => !v), id); }
// Indoors the weather setting changes nothing
K.setTrack('worrington');
for (const weather of ['heavy', 'dynamic', 'showers']) { const R = K.createRace({ mode: 'race', team: K.TEAMS[0].id, opp: 5, laps: 3, weather, weatherSeed: 5 }); assert.strictEqual(R.weather, null); assert.ok(R.cars.every(c => (c.pit?.compound || 'S') === 'S'), 'everyone on slicks'); assert.strictEqual(K.weather.init({ weather, weatherSeed: 5, track: 'worrington', laps: 3 }).mode, 'dry'); }
K.setTrack('ghenk'); assert.ok(K.createRace({ mode: 'race', team: K.TEAMS[0].id, opp: 5, laps: 3, weather: 'heavy', weatherSeed: 5 }).weather, 'it still rains outdoors');
console.log('Hill test passed');
