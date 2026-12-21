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
    assist: { abs: true, tc: true, steer: true }, damage: 1, seed: r + 1, roster: CAR.roster(C), politics: CAR.politics.brief(C) });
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
  assert.ok(Array.isArray(e.orders) && Array.isArray(e.clashes), 'team orders and contact are kept with the result');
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

// ---- your own driver: offers, rookie ratings, the roster swap, names in the race, ratings that move ----
const of = CAR.offers('Bobby Marsh', 'Britain'), order = CAR.carOrder();
assert.strictEqual(of.seats.length, 3, 'three seat offers'); assert.strictEqual(of.progs.length, 4, 'three programmes and independent');
assert.ok(of.seats.every(o => order.indexOf(o.team) >= order.length - 5), 'seats come from the slower teams');
assert.deepStrictEqual(CAR.offers('Bobby Marsh', 'Britain'), of, 'offers are fixed for a name');
// a programme places you: one seat comes through its partner team; independent and McLaran (top-four team, no engine customers) get open offers
assert.deepStrictEqual(CAR.partners('redbulb'), ['racingbulbs']); assert.deepStrictEqual(CAR.partners('ferrarei').sort(), ['calidac', 'haaz']);
assert.deepStrictEqual(CAR.partners('mclaran'), []); assert.deepStrictEqual(CAR.partners('oddi'), ['oddi']); assert.deepStrictEqual(CAR.partners('independent'), []);
for (const a of ['redbulb', 'ferrarei', 'mercedeez', 'oddi']) { const ss = CAR.offers('Bobby Marsh', 'Britain', a).seats, v = ss.filter(x => x.via);
  assert.ok(ss.length === 3 && v.length === 1 && CAR.partners(a).includes(v[0].team), a + ' places you'); assert.strictEqual(new Set(ss.map(x => x.team)).size, 3); }
for (const a of ['independent', 'mclaran', undefined]) assert.ok(CAR.offers('Bobby Marsh', 'Britain', a).seats.every(x => !x.via && order.indexOf(x.team) >= order.length - 5), 'open offers ' + a);
assert.deepStrictEqual(CAR.offers('Bobby Marsh', 'Britain', 'redbulb').progs, of.progs, 'programmes do not depend on the programme');
const o0 = of.seats[0], pg = of.progs.find(x => x.team);
const Y = CAR.create(o0.team, o0.seat, 3, { name: 'Bobby Marsh', nation: 'Britain', num: 7, academy: pg.id });
assert.strictEqual(Y.name, 'Bobby Marsh'); assert.ok(Y.driver.custom && Y.driver.overall >= 60 && Y.driver.overall <= 72, 'rookie overall ' + Y.driver.overall);
assert.ok(Y.driver.links[pg.team] > Y.driver.links[order[0] === pg.team ? order[1] : order[0]] || pg.team === Y.team, 'programme team bond');
const ros = CAR.roster(Y), yi = SIM.TEAMS.findIndex(t => t.id === Y.team) * SIM.SEATS + Y.seat;
assert.strictEqual(ros[yi], Y.driver, 'your driver in your seat'); assert.ok(!ros.some(p => p.name === o0.replaces), 'the replaced driver is off the grid');
SIM.setTrack(cal[0]);
const RY = SIM.createRace({ mode: 'race', team: Y.team, seat: Y.seat, opp: 21, laps: 1, diff: 0.95, roster: ros, seed: 3 });
assert.strictEqual(RY.player.name, 'Bobby Marsh', 'the car carries your name, not You');
assert.ok(!RY.cars.some(c => c.name === 'You'), 'nobody is called You');
// synthetic rounds so each rule can be checked on its own
const mk = (mine, mate, extra, o = oS) => {
  const rs = CAR.roster(fresh(o)), mi = SIM.TEAMS.findIndex(t => t.id === o.team) * SIM.SEATS;
  const names = rs.filter((p, k) => k !== mi + o.seat).map(p => p.name), rows = [];
  const mateName = rs[mi + 1 - o.seat].name;
  const others = names.filter(n => n !== mateName);
  for (let p = 1; p <= 22; p++) rows.push(null);
  const put = (r, at) => { rows[at - 1] = r; };
  put({ name: 'Bobby Marsh', team: o.team, player: true, ...mine }, mine.slot);
  put({ name: mateName, team: o.team, ...mate }, mate.slot);
  let oi = 0; for (let k = 0; k < 22; k++) if (!rows[k]) { const n = others[oi++], ti = rs.findIndex(p => p.name === n); rows[k] = { name: n, team: SIM.TEAMS[Math.floor(ti / SIM.SEATS)].id, pos: k + 1, grid: k + 1, l1: k + 1, best: 80, laps: 3 }; }
  return { rows, ...extra };
};
const oS = of.seats[of.seats.length - 1];
const fresh = (o = oS) => { const Z = CAR.create(o.team, o.seat, 3, { name: 'Bobby Marsh', nation: 'Britain', num: 7, academy: pg.id }); return Z; };
// P21 ahead of a team-mate in P22 in the slowest car offered: a small rise
let Z = fresh(), r = CAR.rate(Z, mk({ slot: 21, pos: 21, grid: 21, l1: 21, best: 80, laps: 3 }, { slot: 22, pos: 22, grid: 22, l1: 22, best: 80.2, laps: 3 }));
assert.ok(r.d.overall > 0 && r.d.overall < 1, 'P21 ahead of team-mate P22 lifts you a little: ' + r.d.overall);
// a retirement hurts even when the team-mate retires too, and consistency takes the hit
Z = fresh(); r = CAR.rate(Z, mk({ slot: 21, pos: 0, out: true, why: 'Crash', grid: 15, l1: 15, best: 80, laps: 1 }, { slot: 22, pos: 0, out: true, why: 'Crash', grid: 16, l1: 16, best: 80, laps: 1 }));
assert.ok(r.d.overall < 0 && r.d.consistency < -0.5, 'DNF hurts: ' + JSON.stringify(r.d));
// a great result moves more than a dull one, but no rating jumps by more than ~2.5 in a round
Z = fresh(); r = CAR.rate(Z, mk({ slot: 6, pos: 6, grid: 8, l1: 6, best: 79.5, laps: 3 }, { slot: 15, pos: 15, grid: 14, l1: 14, best: 80.3, laps: 3 }));
assert.ok(r.d.overall > 0.5, 'P6 in a slow car is a big day: ' + r.d.overall);
assert.ok(CAR.PERF.every(k => Math.abs(r.d[k]) <= 2.5), 'no wild jumps: ' + JSON.stringify(r.d));
// a few real rounds: ratings move each round and the form list keeps the last five
for (let k = 0; k < 2; k++) {
  SIM.setTrack(CAR.trackOf(Y));
  const R = SIM.createRace({ mode: 'race', team: Y.team, seat: Y.seat, opp: 21, laps: 1, diff: 0.95, roster: CAR.roster(Y), seed: 9 + k, auto: true,
    assist: { abs: true, tc: true, steer: true }, damage: 1 });
  const pc = R.player, donor = SIM.createRace({ mode: 'race', opp: 1, laps: 1, diff: 0.95, seed: 1 }).cars.find(c => c.ai);
  pc.ai = { ...donor.ai }; pc.ai.off = pc.ai.tOff = pc.lat - SIM.T.off[pc.idx]; pc.player = false;
  for (let t = 0; t < 400; t += SIM.H) { SIM.update(R, SIM.H); R.events.length = 0; if (R.cars.every(c => c.finished || c.out)) break; }
  pc.player = true;
  const e = CAR.record(Y, R);
  assert.ok(e.rows.find(x => x.player).name === 'Bobby Marsh' && e.rate && Math.abs(e.rate.d.overall) < 2, 'rated round ' + JSON.stringify(e.rate && e.rate.d));
  console.log('rated round', k + 1, 'P' + (e.rows.find(x => x.player).pos || 'DNF'), 'overall', signed(e.rate.d.overall), e.rate.notes.join('; '));
}
assert.strictEqual(Y.form.length, 2);
assert.ok(CAR.standings(Y).some(d => d.name === 'Bobby Marsh'), 'you in the standings by name');
const Yb = CAR.load(JSON.parse(JSON.stringify(Y)));
assert.strictEqual(Yb.driver.name, 'Bobby Marsh'); assert.strictEqual(Yb.driver.overall, Y.driver.overall, 'ratings saved');
// an old save without a driver loads with the seat's driver
const old = JSON.parse(JSON.stringify(CAR.create('haaz', 1))); delete old.driver; delete old.base; delete old.form;
const ob = CAR.load(old); assert.ok(ob.driver && ob.driver.name === ob.name && ob.base && Array.isArray(ob.form), 'old save upgraded');
function signed(v) { return (v >= 0 ? '+' : '') + v.toFixed(2); }

console.log(`Career test passed: 12 rounds, standings, save round trip, season 2 and your own driver in ${((Date.now() - t0) / 1000).toFixed(0)}s.`);
