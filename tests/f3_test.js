// Formula 3: createSimulation(null, 'f3'). Checks the rules (spec car, three-car teams, 30 cars, no ERS,
// naturally aspirated 3.4 V6 at 8,000 rpm, six gears, DRS from lap 3, Sprint reverse top 12, no mandatory
// stop), the ratings ladder (F3 below F2 below F1), the team relationships (own series and above, never
// below), and the pace gap to Formula 2 with full 30-car AI races. Run from the project root.
const THREE = require('three'), fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('sim.js', 'utf8');
const build = s => new Function('THREE', src + '; return createSimulation(null, "' + s + '");')(THREE);
const F1 = build('f1'), F2 = build('f2'), F3 = build('f3');
const tracks = (process.argv[2] || 'monzza,sakheer,monoco,silverstown').split(',');
const assists = { abs: true, tc: true, steer: true };

assert.strictEqual(F3.SERIES.id, 'f3');
assert.strictEqual(F3.SEATS, 3); assert.strictEqual(F2.SEATS, 2); assert.strictEqual(F1.SEATS, 2);
assert.strictEqual(F3.TEAMS.length, 10); assert.strictEqual(F3.DRIVERS.length, 30);
assert.ok(F3.TEAMS.every(t => t.pu === 'meka3' && t.mass === 680), 'spec car: one engine, one weight');
assert.strictEqual(new Set(F3.DRIVERS.map(d => d[1])).size, 30, 'unique race numbers');
assert.strictEqual(new Set(F3.DRIVERS.map(d => d[0])).size, 30, 'unique driver ids');
for (const O of [F1, F2]) assert.ok(!F3.DRIVERS.some(d => O.DRIVERS.some(e => e[0] === d[0])), 'no driver on two grids');
assert.ok(F3.TEAMS.every(t => !F2.TEAMS.some(u => u.id === t.id) && !F1.TEAMS.some(u => u.id === t.id)), 'team ids unique across series');
assert.strictEqual(F3.P.gears.length, 6); assert.strictEqual(F3.P.lim, 8000); assert.strictEqual(F3.P.kEff, 0);
assert.ok(F3.SERIES.drs && F3.SERIES.drsLap === 3 && F3.SERIES.reverse === 12 && !F3.SERIES.mandatory);

// ratings: one scale for every series
const mean = (S, k) => { const a = S.profiles.map(p => p[k]); return a.reduce((x, y) => x + y) / a.length; };
const o1 = mean(F1, 'overall'), o2 = mean(F2, 'overall'), o3 = mean(F3, 'overall');
assert.ok(o3 < o2 - 5 && o2 < o1 - 10, `ladder ${o1.toFixed(1)} > ${o2.toFixed(1)} > ${o3.toFixed(1)}`);
assert.ok(F3.profiles.every(p => p.potential >= p.overall), 'potential at least overall');

// relationships: own series and every series above, never below
const ids = S => S.TEAMS.map(t => t.id);
for (const p of F3.profiles) {
  for (const t of [...ids(F3), ...ids(F2), ...ids(F1)]) assert.ok(typeof p.links[t] === 'number', p.name + ' has no link to ' + t);
  assert.ok(p.links[p.team] >= 50, p.name + ' is not at war with own team');
}
for (const p of F2.profiles) {
  for (const t of [...ids(F2), ...ids(F1)]) assert.ok(typeof p.links[t] === 'number', p.name + ' has no link to ' + t);
  for (const t of ids(F3)) assert.ok(!(t in p.links), p.name + ' should have no F3 link');
}
for (const p of F1.profiles) for (const t of [...ids(F2), ...ids(F3)]) assert.ok(!(t in p.links), p.name + ' should have no junior link');

F3.setTrack('monzza');
const laps = F3.carStats().map(s => s.lap);
assert.ok(Math.max(...laps) - Math.min(...laps) < 0.6, 'spec cars within 0.6 s: ' + laps.map(x => x.toFixed(2)).join(' '));

function race(SIM, id, opts) {
  SIM.setTrack(id);
  const R = SIM.createRace({ mode: 'race', team: SIM.TEAMS[5].id, opp: SIM.DRIVERS.length - 1, laps: 4, diff: 0.95, auto: true, assist: assists, damage: 1, seed: 7, ...opts });
  const pc = R.player, donor = SIM.createRace({ mode: 'race', opp: 1, laps: 1, diff: 0.95, seed: 1 }).cars.find(c => c.ai);
  pc.ai = { ...donor.ai }; pc.ai.off = pc.ai.tOff = pc.lat - SIM.T.off[pc.idx]; pc.player = false;
  const stat = { illegalDrs: 0, drsEarly: 0, drsUsed: 0, maxRpm: 0, maxGear: 0, ret: 0 };
  for (let t = 0; t < 1000; t += SIM.H) {
    SIM.update(R, SIM.H);
    for (const c of R.cars) {
      if (c.sm) {
        stat.drsUsed++;
        if (c.drsZone < 0) stat.illegalDrs++;
        if (c.lap < SIM.SERIES.drsLap && !c.pit?.phase) stat.drsEarly++;
      }
      if (!c.pit?.phase && !c.out) { stat.maxRpm = Math.max(stat.maxRpm, c.rpm); stat.maxGear = Math.max(stat.maxGear, c.gear); }
    }
    for (const e of R.events) if (e.type === 'retire') stat.ret++;
    R.events.length = 0;
    if (R.cars.every(c => c.finished || c.out)) break;
  }
  stat.ersDep = R.cars.reduce((n, c) => n + c.ers.dep, 0);
  stat.n = R.cars.length;
  stat.fin = R.cars.filter(c => c.finished).length;
  stat.stuck = R.cars.filter(c => !c.finished && !c.out).length;
  stat.best = Math.min(...R.cars.map(c => c.bestLap || 999));
  stat.pen = R.cars.filter(c => c.pen && c.pen.time >= 30).length;
  return stat;
}

let ratios = [];
for (const id of tracks) {
  const a = race(F2, id, { format: 'sprint' }), b = race(F3, id, { format: 'sprint' });
  assert.strictEqual(b.n, 30, '30 cars on the grid');
  assert.strictEqual(b.ersDep, 0, 'no electrical deployment in F3');
  assert.strictEqual(b.illegalDrs, 0, 'DRS only when armed');
  assert.strictEqual(b.drsEarly, 0, 'no DRS before lap 3');
  assert.ok(b.drsUsed > 0, 'DRS used once enabled');
  assert.ok(b.maxGear <= 6 && b.maxRpm < 8150, 'six gears, 8,000 rpm: ' + b.maxGear + ' ' + b.maxRpm.toFixed(0));
  assert.strictEqual(b.stuck, 0, 'no stuck cars');
  assert.ok(b.fin >= 27, 'F3 field finishes: ' + b.fin);
  assert.strictEqual(b.pen, 0, 'no mandatory-stop penalty in F3');
  ratios.push(b.best / a.best);
  console.log(`${id.padEnd(12)} F2 best ${a.best.toFixed(2)}  F3 best ${b.best.toFixed(2)}  (+${((b.best / a.best - 1) * 100).toFixed(1)}%)  F3 finished ${b.fin}/30 retired ${b.ret}  DRS frames ${b.drsUsed}  max ${b.maxRpm.toFixed(0)} rpm gear ${b.maxGear}`);
}
const mr = ratios.reduce((x, y) => x + y) / ratios.length;
console.log('mean F3 / F2 race lap', mr.toFixed(3));
assert.ok(mr > 1.03 && mr < 1.11, 'F3 a few seconds a lap slower than F2');

// Sprint Race: the top twelve start in reverse
F3.setTrack('monzza');
const order = o => o.cars.slice().sort((x, y) => x.s - y.s).reverse().map(c => c.di);
const base = { mode: 'race', team: 'kampos3', opp: 29, laps: 3, diff: 0.95, auto: true, assist: assists, seed: 11 };
const feat = F3.createRace({ ...base, format: 'feature' }), spr = F3.createRace({ ...base, format: 'sprint' });
const gf = order(feat), gs = order(spr);
assert.deepStrictEqual(gs.slice(0, 12), gf.slice(0, 12).reverse(), 'reverse top twelve');
assert.deepStrictEqual(gs.slice(12), gf.slice(12), 'rest unchanged');
// all three seats of a team can be picked
for (let s = 0; s < 3; s++) {
  const r = F3.createRace({ ...base, seat: s });
  assert.strictEqual(r.player.driver.name, F3.profiles[F3.TEAMS.findIndex(t => t.id === 'kampos3') * 3 + s].name, 'seat ' + s);
  assert.ok(!r.cars.some(c => c !== r.player && c.driver.name === r.player.driver.name), 'seat ' + s + ' not duplicated');
}
// Feature Race: no stop needed, no penalty
const nf = F3.createRace({ ...base, laps: 2, format: 'feature', strategy: { start: 'M', stops: [] } });
const me = nf.player; me.ai = { ...nf.cars.find(c => c.ai).ai }; me.ai.off = me.ai.tOff = 0; me.player = false;
for (let t = 0; t < 400 && !me.finished; t += F3.H) { F3.update(nf, F3.H); nf.events.length = 0; }
assert.ok(me.finished && !(me.pen.time >= 30), 'no mandatory-stop penalty: ' + me.pen.time);
console.log('F3 test passed: rules, seats, ratings, relationships, formats and pace.');
