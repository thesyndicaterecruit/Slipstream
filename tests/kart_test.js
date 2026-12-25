// Karting: createSimulation(null, 'kart'). Checks the rules (KIK OK class: 125cc two-stroke, direct drive,
// 16,000 rpm, 145 kg with driver, rear brakes only, no ERS, no DRS, no pit lane, one set of slicks, rolling
// start, 5 s penalty for a displaced front fairing), the 10 three-kart teams and 30 drivers, the ratings
// ladder (karting below F3), relationships (kart drivers rate every team up to F1; no one rates karting
// teams from above), the four kart circuits, and full 30-kart AI races. Run from the project root.
const THREE = require('three'), fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('sim.js', 'utf8');
const build = s => new Function('THREE', src + '; return createSimulation(null, "' + s + '");')(THREE);
const F1 = build('f1'), F2 = build('f2'), F3 = build('f3'), K = build('kart');
const assists = { abs: true, tc: true, steer: true };

assert.strictEqual(K.SERIES.id, 'kart');
assert.strictEqual(K.SEATS, 3); assert.strictEqual(K.TEAMS.length, 10); assert.strictEqual(K.DRIVERS.length, 30);
assert.strictEqual(new Set(K.DRIVERS.map(d => d[1])).size, 30, 'unique race numbers');
for (const O of [F1, F2, F3]) assert.ok(!K.DRIVERS.some(d => O.DRIVERS.some(e => e[0] === d[0])), 'no driver on two grids');
for (const O of [F1, F2, F3]) assert.ok(K.TEAMS.every(t => !O.TEAMS.some(u => u.id === t.id)), 'team ids unique across series');
assert.ok(K.TEAMS.every(t => t.mass === 145 && t.bias === 0), '145 kg, rear brakes only');
assert.deepStrictEqual(K.P.gears.length, 1, 'direct drive'); assert.strictEqual(K.P.lim, 16000); assert.strictEqual(K.P.kEff, 0);
assert.ok(!K.SERIES.ers && !K.SERIES.drs && K.SERIES.noPits && K.SERIES.rolling && K.SERIES.fairing === 5 && !K.SERIES.mandatory);
// circuits: four of their own, none of the formula circuits
assert.deepStrictEqual(K.TRACKS.map(t => t.id), ['lonnato', 'ghenk', 'brandum', 'worrington']);
assert.ok(!F1.TRACKS.some(t => t.kart), 'kart circuits are not in the formula calendars');
for (const t of K.TRACKS) { assert.ok(t.inspired && t.width <= 5 && t.len < 1500, t.id); }

// ratings ladder and relationships
const mean = (S, k) => { const a = S.profiles.map(p => p[k]); return a.reduce((x, y) => x + y) / a.length; };
const o3 = mean(F3, 'overall'), ok = mean(K, 'overall');
assert.ok(ok < o3 - 5, `ladder F3 ${o3.toFixed(1)} > kart ${ok.toFixed(1)}`);
assert.ok(K.profiles.every(p => p.potential >= p.overall), 'potential at least overall');
const ids = S => S.TEAMS.map(t => t.id);
for (const p of K.profiles) {
  for (const t of [...ids(K), ...ids(F3), ...ids(F2), ...ids(F1)]) assert.ok(typeof p.links[t] === 'number', p.name + ' has no link to ' + t);
  assert.ok(p.links[p.team] >= 50, p.name + ' is not at war with own team');
}
for (const S of [F1, F2, F3]) for (const p of S.profiles) for (const t of ids(K)) assert.ok(!(t in p.links), p.name + ' should have no kart link');

// physics sanity: about 118 km/h flat out, close to 2 g in a corner, lap about 48-51 s
K.setTrack('lonnato');
const st = K.carStats();
assert.ok(st.every(s => s.top > 105 && s.top < 130), 'top speed ' + st.map(s => s.top.toFixed(0)).join(' '));
assert.ok(st.every(s => s.g80 > 1.5 && s.g80 < 2.4), 'grip');

function race(id, laps = 3) {
  K.setTrack(id);
  const R = K.createRace({ mode: 'race', team: K.TEAMS[4].id, opp: 29, laps, diff: 0.95, auto: true, assist: assists, damage: 1, seed: 7 });
  assert.strictEqual(R.state, 'rolling', 'rolling start');
  assert.ok(R.cars.every(c => c.u > (K.T.def.pace || 14) * .9), 'karts start moving');
  const pc = R.player, donor = K.createRace({ mode: 'race', opp: 1, laps: 1, diff: 0.95, seed: 1 }).cars.find(c => c.ai);
  pc.ai = { ...donor.ai }; pc.ai.off = pc.ai.tOff = pc.lat - K.T.off[pc.idx]; pc.player = false;
  const s = { go: -1, walls: 0, fair: 0, pits: 0, maxRpm: 0, maxGear: 0, sm: 0, ers: 0 };
  let t = 0;
  for (; t < 700; t += K.H) {
    K.update(R, K.H);
    for (const e of R.events) { if (e.type === 'go') s.go = t; if (e.type === 'hit' && !e.b) s.walls++; if (e.type === 'steward' && /fairing/i.test(e.title + e.text)) s.fair++; }
    R.events.length = 0;
    for (const c of R.cars) { if (c.pit?.phase) s.pits++; if (c.sm) s.sm++; s.maxRpm = Math.max(s.maxRpm, c.rpm); s.maxGear = Math.max(s.maxGear, c.gear); }
    if (R.cars.every(c => c.finished || c.out)) break;
  }
  const fin = R.cars.filter(c => c.finished).length, best = Math.min(...R.cars.map(c => c.bestLap || 999));
  console.log(id.padEnd(8), `finished ${fin}/30  best ${best.toFixed(2)} s (ideal ${K.T.est.toFixed(2)})  green at ${s.go.toFixed(1)} s  walls ${s.walls}  fairing calls ${s.fair}  rpm ${Math.round(s.maxRpm)}`);
  assert.strictEqual(fin, 30, 'every kart finishes');
  assert.ok(s.go > 2 && s.go < 45, 'green flag after the formation');
  assert.strictEqual(s.pits, 0, 'no pit stops'); assert.strictEqual(s.sm, 0, 'no DRS'); assert.ok(s.maxGear <= 1, 'one gear');
  assert.ok(s.maxRpm <= 16050, 'rev limit');
  assert.ok(best < K.T.est * 1.15 && best > K.T.est * 0.97, 'race pace near the ideal lap');
  assert.ok(s.walls <= 6, 'few wall hits: ' + s.walls);
  return R;
}
for (const id of (process.argv[2] || 'lonnato,ghenk,brandum,worrington').split(',')) race(id);
// fairing rule: a displaced fairing at the flag costs 5 s
{
  K.setTrack('lonnato');
  const R = K.createRace({ mode: 'race', team: K.TEAMS[0].id, opp: 5, laps: 1, diff: 0.95, auto: true, assist: assists, damage: 1, stewards: 1, seed: 3 });
  const pc = R.player, donor = K.createRace({ mode: 'race', opp: 1, laps: 1, diff: 0.95, seed: 1 }).cars.find(c => c.ai);
  pc.ai = { ...donor.ai }; pc.ai.off = pc.ai.tOff = pc.lat - K.T.off[pc.idx]; pc.player = false;
  for (let t = 0; t < 200 && !R.cars.every(c => c.finished || c.out); t += K.H) { if (R.state === 'run') pc.fairing = true; K.update(R, K.H); R.events.length = 0; }
  assert.ok(pc.finished && pc.pen.list.some(p => p.sec === 5 && /fairing/i.test(p.reason)), 'fairing penalty applied at the flag: ' + JSON.stringify(pc.pen.list));
}
console.log('Kart test passed');
