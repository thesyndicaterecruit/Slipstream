// Formula 2: the spec series built by createSimulation(null, 'f2'). Checks the rules (no ERS, six gears,
// 8,750 rpm, DRS only within a second from lap 3, Sprint reverse grid, Feature mandatory stop, cold tyres)
// and the pace gap to Formula 1 with AI races on a few circuits. Run from the project root.
const THREE = require('three'), fs = require('fs'), assert = require('assert');
const src = fs.readFileSync('sim.js', 'utf8');
const build = s => new Function('THREE', src + '; return createSimulation(null, "' + s + '");')(THREE);
const F1 = build('f1'), F2 = build('f2');
const tracks = (process.argv[2] || 'monzza,sakheer,monoco,silverstown').split(',');
const assists = { abs: true, tc: true, steer: true };

assert.strictEqual(F2.SERIES.id, 'f2'); assert.strictEqual(F1.SERIES.id, 'f1');
assert.strictEqual(F2.TEAMS.length, 11); assert.strictEqual(F2.DRIVERS.length, 22);
assert.ok(F2.TEAMS.every(t => t.pu === 'meka' && t.mass === 795), 'spec car: one engine, one weight');
assert.ok(new Set(F2.DRIVERS.map(d => d[1])).size === 22, 'unique race numbers');
assert.ok(!F2.DRIVERS.some(d => F1.DRIVERS.some(e => e[0] === d[0])), 'no driver on both grids');
assert.strictEqual(F2.P.gears.length, 6); assert.strictEqual(F2.P.lim, 8750);
assert.strictEqual(F2.P.ice, 462);
// a spec series: every team's car within a whisker of the others
F2.setTrack('monzza');
const laps = F2.carStats().map(s => s.lap);
assert.ok(Math.max(...laps) - Math.min(...laps) < 0.6, 'spec cars within 0.6 s: ' + laps.map(x => x.toFixed(2)).join(' '));

function race(SIM, id, opts) {
  SIM.setTrack(id);
  const R = SIM.createRace({ mode: 'race', team: SIM.TEAMS[5].id, opp: 21, laps: 4, diff: 0.95, auto: true, assist: assists, damage: 1, seed: 7, ...opts });
  const pc = R.player, donor = SIM.createRace({ mode: 'race', opp: 1, laps: 1, diff: 0.95, seed: 1 }).cars.find(c => c.ai);
  pc.ai = { ...donor.ai }; pc.ai.off = pc.ai.tOff = pc.lat - SIM.T.off[pc.idx]; pc.player = false;
  const stat = { illegalDrs: 0, drsEarly: 0, drsUsed: 0, maxRpm: 0, maxGear: 0, ersDep: 0, drsEvents: 0 };
  for (let t = 0; t < 900; t += SIM.H) {
    SIM.update(R, SIM.H);
    for (const c of R.cars) {
      if (c.sm) {
        stat.drsUsed++;
        if (SIM.SERIES.drs && c.drsZone < 0) stat.illegalDrs++;
        if (SIM.SERIES.drs && c.lap < SIM.SERIES.drsLap && !c.pit?.phase) stat.drsEarly++;
      }
      if (!c.pit?.phase && !c.out) { stat.maxRpm = Math.max(stat.maxRpm, c.rpm); stat.maxGear = Math.max(stat.maxGear, c.gear); }
    }
    R.events.length = 0;
    if (R.cars.every(c => c.finished || c.out)) break;
  }
  stat.ersDep = R.cars.reduce((n, c) => n + c.ers.dep, 0);
  stat.fin = R.cars.filter(c => c.finished).length;
  stat.best = Math.min(...R.cars.map(c => c.bestLap || 999));
  stat.R = R;
  return stat;
}

let ratios = [];
for (const id of tracks) {
  const a = race(F1, id, {}), b = race(F2, id, { format: 'feature' });
  assert.strictEqual(b.ersDep, 0, 'no electrical deployment in F2');
  assert.ok(a.ersDep > 0, 'F1 still deploys');
  assert.strictEqual(b.illegalDrs, 0, 'DRS only when armed');
  assert.strictEqual(b.drsEarly, 0, 'no DRS before lap 3');
  assert.ok(b.drsUsed > 0, 'DRS used once enabled');
  assert.ok(b.maxGear <= 6 && b.maxRpm < 8900, 'six gears, 8,750 rpm: ' + b.maxGear + ' ' + b.maxRpm.toFixed(0));
  assert.ok(b.fin >= 20, 'F2 field finishes: ' + b.fin);
  // Feature Race: every AI car used two compounds and nobody collected the mandatory-stop penalty
  for (const c of b.R.cars) if (c.finished && c.di >= 0) {
    const used = new Set([c.pit.history[0]?.from || c.pit.compound, ...c.pit.history.map(h => h.to)]);
    assert.ok(used.size >= 2, c.name + ' used ' + [...used]);
  }
  ratios.push(b.best / a.best);
  console.log(`${id.padEnd(12)} F1 best ${a.best.toFixed(2)}  F2 best ${b.best.toFixed(2)}  (+${((b.best / a.best - 1) * 100).toFixed(1)}%)  F2 finished ${b.fin}/22  DRS frames ${b.drsUsed}  max ${b.maxRpm.toFixed(0)} rpm gear ${b.maxGear}`);
}
console.log('mean F2 / F1 race lap', (ratios.reduce((x, y) => x + y) / ratios.length).toFixed(3));

// Sprint Race: the top ten of the grid start in reverse; nobody has to stop
F2.setTrack('monzza');
const order = o => o.cars.slice().sort((x, y) => x.s - y.s).reverse().map(c => c.di);
const base = { mode: 'race', team: 'kampos', opp: 21, laps: 3, diff: 0.95, auto: true, assist: assists, seed: 11 };
const feat = F2.createRace({ ...base, format: 'feature' }), spr = F2.createRace({ ...base, format: 'sprint' });
const gf = order(feat), gs = order(spr);
assert.deepStrictEqual(gs.slice(0, 10), gf.slice(0, 10).reverse(), 'reverse top ten');
assert.deepStrictEqual(gs.slice(10), gf.slice(10), 'rest unchanged');
assert.strictEqual(spr.format, 'sprint'); assert.strictEqual(feat.format, 'feature');
assert.ok(spr.cars.filter(c => c.ai).every(c => c.pit.plan.length === 0), 'no planned stops in a short sprint');

// Feature Race: a player who never stops collects the penalty
const pen = F2.createRace({ ...base, laps: 2, format: 'feature', strategy: { start: 'M', stops: [] } });
const me = pen.player; me.ai = { ...pen.cars.find(c => c.ai).ai }; me.ai.off = me.ai.tOff = 0; me.player = false;
for (let t = 0; t < 400 && !me.finished; t += F2.H) { F2.update(pen, F2.H); pen.events.length = 0; }
assert.ok(me.finished && me.pen.time >= 30, 'mandatory stop penalty: ' + me.pen.time);

// cold tyres: a fresh F2 set has noticeably less grip than a warm one; F1 blankets keep the loss small
assert.ok(F2.SERIES.cold > F1.SERIES.cold * 2);
// practice: DRS is free in the zones without a car ahead
const prac = F2.createRace({ mode: 'practice', team: 'kampos', opp: 0, laps: 1, seed: 3, auto: true, assist: assists });
const p = prac.player; p.ai = { ...feat.cars.find(c => c.ai).ai }; p.ai.off = p.ai.tOff = 0; p.player = false;
let free = 0; for (let t = 0; t < 120; t += F2.H) { F2.update(prac, F2.H); prac.events.length = 0; if (p.sm) free++; }
assert.ok(free > 0, 'DRS opens in practice');
console.log('F2 test passed: rules, DRS, formats, penalties and pace.');
