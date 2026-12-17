// Career mode: a full season on the real calendar with AI driving the player's car,
// then the season rollover and the save round trip. Run from the project root.
const THREE = require('three'), fs = require('fs'), assert = require('assert');
const SIM = new Function('THREE', fs.readFileSync('sim.js', 'utf8') + '; return SIM;')(THREE);
const CAR = SIM.career, cal = CAR.calendar();
assert.strictEqual(cal.length, 12, 'twelve rounds');
assert.ok(!cal.includes('ridgeway'), 'the test track is not a round');

const C = CAR.create('haaz', 1, 5);
assert.strictEqual(C.laps, 5, 'race length stored'); assert.strictEqual(CAR.create('haaz', 1).laps, 3, 'default length');
assert.strictEqual(C.name, SIM.DRIVERS[SIM.TEAMS.findIndex(t => t.id === 'haaz') * 2 + 1][0]);
const t0 = Date.now();
for (let r = 0; r < cal.length; r++) {
  assert.strictEqual(CAR.trackOf(C), cal[r]);
  SIM.setTrack(cal[r]);
  const R = SIM.createRace({ mode: 'race', team: C.team, seat: C.seat, opp: 21, laps: 1, diff: 0.95, auto: true,
    assist: { abs: true, tc: true, steer: true }, damage: 1, seed: r + 1 });
  // the player's seat is driven by an AI so the test needs no input
  const pc = R.player, donor = SIM.createRace({ mode: 'race', opp: 1, laps: 1, diff: 0.95, seed: 1 }).cars.find(c => c.ai);
  pc.ai = { ...donor.ai }; pc.ai.off = pc.ai.tOff = pc.lat - SIM.T.off[pc.idx];
  pc.player = false;
  if (r === 3) SIM.retire(pc, R);       // one retirement scores nothing
  for (let t = 0; t < 400; t += SIM.H) { SIM.update(R, SIM.H); R.events.length = 0; if (R.cars.every(c => c.finished || c.out)) break; }
  pc.player = true;
  assert.strictEqual(R.cars.length, 22, 'full grid');
  const e = CAR.record(C, R);
  assert.strictEqual(e.rows.length, 22);
  const me = e.rows.find(x => x.player);
  assert.ok(me && me.name === C.name, 'player row carries the driver name');
  if (r === 3) assert.ok(me.out && me.points === 0, 'retired, no points');
  // per-round results view: grid slots 1..22 once each, race times for finishers in order, a retirement reason
  assert.deepStrictEqual(e.rows.map(x => x.grid).sort((a, b) => a - b), [...Array(22).keys()].map(k => k + 1), 'grid slots');
  const fin = e.rows.filter(x => x.time != null);
  for (let k = 1; k < fin.length; k++) assert.ok(fin[k].time >= fin[k - 1].time, 'times in finishing order');
  assert.ok(e.rows[0].time > 0 && e.rows[0].laps >= 1 && e.rows.some(x => x.best > 0), 'winner time, laps and best laps stored');
  if (r === 3) assert.ok(me.why, 'retirement reason');
  const scored = e.rows.reduce((n, x) => n + x.points, 0);
  assert.ok(scored <= 101 && scored >= 25, 'points awarded ' + scored);
  console.log(`R${String(r + 1).padStart(2)} ${cal[r].padEnd(12)} you ${me.out ? 'DNF' : 'P' + me.pos}  winner ${e.rows[0].name}`);
}
assert.ok(CAR.done(C), 'season done after twelve rounds');
assert.strictEqual(CAR.record(C, null), null, 'no thirteenth round');
const st = CAR.standings(C);
assert.strictEqual(st.length, 22);
for (let k = 1; k < st.length; k++) assert.ok(st[k - 1].points >= st[k].points, 'standings sorted');
assert.strictEqual(st.reduce((n, d) => n + d.starts, 0), 12 * 22);
const ts = CAR.teamStandings(C);
assert.strictEqual(ts.length, SIM.TEAMS.length, 'every team in the teams championship');
assert.strictEqual(ts.reduce((n, d) => n + d.points, 0), st.reduce((n, d) => n + d.points, 0), 'team points add up to driver points');
for (const d of ts) assert.strictEqual(d.points, st.filter(x => x.team === d.team).reduce((n, x) => n + x.points, 0), 'team ' + d.team);
for (let k = 1; k < ts.length; k++) assert.ok(ts[k - 1].points >= ts[k].points, 'teams sorted');
assert.ok(ts.every(d => d.drivers.length === 2), 'two drivers a team');
assert.strictEqual(CAR.teamStandings(CAR.create('haaz', 0)).length, SIM.TEAMS.length, 'teams listed before round 1');
// poles (grid slot 1) and fastest laps: one each a round
assert.strictEqual(st.reduce((n, d) => n + d.poles, 0), 12, 'a pole a round');
assert.strictEqual(st.reduce((n, d) => n + d.fl, 0), 12, 'a fastest lap a round');
assert.strictEqual(ts.reduce((n, d) => n + d.poles, 0), 12, 'team poles');
// you against your team-mate
const h = CAR.teammate(C), mate = st.find(d => d.team === 'haaz' && d.name !== C.name);
assert.strictEqual(h.name, mate.name); assert.strictEqual(h.rounds, 12);
assert.strictEqual(h.me.points, st.find(d => d.name === C.name).points); assert.strictEqual(h.mate.points, mate.points);
assert.strictEqual(h.me.quali + h.mate.quali, 12, 'every round has a qualifying winner');
assert.ok(h.me.race + h.mate.race <= 12 && h.mate.race >= 1, 'race head-to-head (the retirement counts against you)');
assert.strictEqual(CAR.teammate(CAR.create('haaz', 1)).name, SIM.DRIVERS[SIM.TEAMS.findIndex(t => t.id === 'haaz') * 2][0], 'team-mate known before round 1');
console.log('head-to-head vs', h.name, JSON.stringify(h.me), JSON.stringify(h.mate));
console.log('champion', st[0].name, st[0].points, 'pts;', 'you P' + (st.findIndex(d => d.name === C.name) + 1));

// the save survives JSON and loads back; junk loads as nothing
const back = CAR.load(JSON.parse(JSON.stringify(C)));
assert.deepStrictEqual(CAR.standings(back), st);
assert.strictEqual(CAR.load(null), null);
assert.strictEqual(CAR.load({ v: 99 }), null);
assert.strictEqual(CAR.load({ v: 1, team: 'nope', results: [] }), null);

CAR.nextSeason(back);
assert.strictEqual(back.season, 2); assert.strictEqual(back.round, 0); assert.strictEqual(back.results.length, 0);
assert.strictEqual(back.history[0].champion, st[0].name);
assert.strictEqual(CAR.trackOf(back), cal[0]);
console.log(`Career test passed: 12 rounds, standings, save round trip and season 2 in ${((Date.now() - t0) / 1000).toFixed(0)}s.`);
