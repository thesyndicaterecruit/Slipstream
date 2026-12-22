// Run from the repository root with node tests/tyre_test.js. Five-lap strategy balance in Formula 1.
// A no-stop race on hards used to beat every plan with a stop: in full fields it was worth about 7 s and six places.
const assert = require('node:assert/strict');
const sim = new Function('THREE', require('fs').readFileSync('sim.js','utf8')+';return SIM;')(require('three'));
const LAPS = 5, plan = (start, ...stops) => ({start, stops:stops.map(([lap,compound]) => ({lap,compound})), wing:'keep', assist:true});
// One car alone, driven by the AI, so nothing but the tyres and the pit lane separates the plans.
function time(strategy) {
  const o = {mode:'race', team:sim.TEAMS[1].id, opp:1, laps:LAPS, diff:.95, auto:true,
    assist:{steer:true, abs:true, tc:true}, damage:0, seed:3, strategy};
  const r = sim.createRace(o), p = r.player, T = sim.T;
  r.goAt = 6;
  p.ai = sim.createRace({...o, mode:'attract', opp:2}).cars[p.id].ai;
  p.ai.tOff = p.ai.off = p.lat - T.off[p.idx];
  for (const c of r.cars) if (c !== p) c.gone = c.out = true;
  for (let k = 0; k < (T.est*LAPS*2 + 60)/sim.H && !p.finished; k++) { sim.update(r, sim.H); r.events.length = 0; }
  assert(p.finished, 'Did not finish on ' + T.id);
  assert.equal(p.pit.history.length, strategy.stops.length);
  return {t:p.finishT, wear:p.pit.wear};
}
const cost = {};
for (const id of ['sakheer','silverstown','monzza']) {
  sim.setTrack(id);
  const none = time(plan('H')), stop = Math.min(time(plan('S',[2,'M'])).t, time(plan('M',[3,'S'])).t);
  cost[id] = none.t - stop;
  assert(none.wear > .9, `${id}: hards should be nearly finished after five laps, wear ${none.wear}`);
  // Track position and traffic still favour staying out, so clear air has to favour the stop, but not hopelessly.
  assert(cost[id] < 16, `${id}: no-stop on hards is ${cost[id].toFixed(1)} s off the pace and no longer a real choice`);
}
assert(cost.sakheer > 6 && cost.silverstown > 5, 'No-stop on hards is too strong again: ' + JSON.stringify(cost));
assert(cost.monzza < cost.sakheer - 4, 'Monzza is easy on tyres, so staying out should make most sense there');
// Two cars, one box: a team never plans both stops for the same lap.
sim.setTrack('monzza');
let pairs = 0;
for (let seed = 1; seed <= 40; seed++) for (const laps of [3,5,8]) {
  const teams = {};
  for (const c of sim.createRace({mode:'race', team:'alpain', opp:21, laps, diff:.95, seed}).cars)
    if (!c.player) (teams[c.team.id] ??= []).push(c.pit.plan.map(s => s.lap));
  for (const [a,b] of Object.values(teams)) if (a?.length && b?.length) {
    pairs++;
    assert(!a.some(lap => b.includes(lap)), `Team-mates share a pit lap, seed ${seed}, ${laps} laps`);
  }
}
assert(pairs > 300);
console.log('No-stop on hards over five laps, against the best one-stop in clear air:',
  Object.entries(cost).map(([id,s]) => `${id} ${s > 0 ? '+' : ''}${s.toFixed(1)} s`).join(', '));
