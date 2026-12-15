// Run from the project root with node tests/qualifying_test.js
const assert = require('node:assert/strict');
const [sim, factory] = new Function('THREE', require('fs').readFileSync('sim.js','utf8')+
  ';return [SIM,createSimulation];')(require('three'));
const opts = {mode:'osq', team:'alpain', seat:1, opp:4, seed:343, auto:true, laps:5,
  diff:.93, assist:{abs:true,tc:true,steer:true}, stewards:1, damage:1};
const T = sim.setTrack('monzza');
const tick = r => sim.update(r,sim.H);
function runLaps(engine, options) {
  const laps = engine.qualify(options);
  let count = 0;
  for (;;) {
    const step = laps.next();
    if (step.done) {
      assert.equal(count, options.opp);
      return step.value;
    }
    if (step.value) assert.equal(step.value.completed, ++count);
  }
}

// Run with the exact data available in the offline worker, without Three.js.
const worker = factory(structuredClone(sim.qualifyingSnapshot()));
const field = runLaps(worker,opts);
assert.deepEqual(field,runLaps(sim,opts));
const {rows,replay} = field;
assert.equal(rows.length,opts.opp);
assert.equal(new Set(rows.map(r=>r.di)).size,opts.opp);
for (const [i,r] of rows.entries()) {
  assert.ok(r.time > 0 && (!i || r.time >= rows[i-1].time));
  assert.ok(r.sectors.every(t=>t>0));
  assert.ok(Math.abs(r.sectors.reduce((a,b)=>a+b,0)-r.time)<1e-7);
}
assert.equal(replay.length/4,1+Math.ceil(rows[0].time*sim.ghostHz));
assert.equal(replay[3],0);
assert.ok(Math.abs(replay.at(-1)-T.len)<.3);
assert.ok(runLaps(worker,{...opts,diff:.82}).rows[0].time > rows[0].time);
assert.ok(runLaps(worker,{...opts,diff:1.06}).rows[0].time < rows[0].time);

// Drive the player's one attempt with the fastest rival's controls.
const rivals = [], r = sim.createRace(opts,rivals), c = r.player;
assert.equal(r.cars.length,1);
assert.equal(c.pit.compound,'S');
assert.equal(sim.pitCommand(r,'box'),false);
assert.equal(c.s,0);
const lights = new Set();
while (r.state==='lights' && r.clock<8) {
  assert.equal(r.t,0);
  lights.add(r.lights);
  tick(r);
}
assert.deepEqual([...lights],[0,1,2,3,4,5]);
assert.equal(r.state,'run');
assert.equal(c.hold,false);
c.ai = {...rivals.find(a=>a.di===rows[0].di).ai};
while (!r.playerDone && r.t<200) tick(r);
assert.ok(c.finished && c.bestLap>0);
assert.equal(r.events.filter(e=>e.type==='sector').length,3);
assert.equal(r.events.filter(e=>e.type==='finish').length,1);
const t = r.t;
tick(r);
assert.equal(r.t,t);
const order = sim.qualifyingOrder([...rows,sim.qualifyingRow(c)]).map(a=>a.di);
const race = sim.createRace({...opts,mode:'race',grid:order,strategy:{start:'M',stops:[]}});
assert.deepEqual(race.cars.map(car=>car.di),order);
assert.equal(race.laps,opts.laps);
assert.equal(race.player.pit.compound,'M');
assert.equal(race.player.lap,0);
assert.ok(race.cars.every((a,i)=>!i || a.s<race.cars[i-1].s));
for (const rival of rivals) {
  const car = race.cars.find(a=>a.di===rival.di);
  assert.equal(car.ai.skill,rival.ai.skill);
  assert.equal(car.ai.react,rival.ai.react);
}

for (const stewards of [0,1,2]) {
  const q = sim.createRace({...opts,stewards}), p = q.player;
  q.lightT=q.goAt;
  p.x+=T.lx[0]*(sim.W+2.8); p.z+=T.lz[0]*(sim.W+2.8);
  tick(q);
  assert.equal(p.lapInv,stewards>0);
  sim.reset(p);
  assert.equal(p.lapInv,true);
  sim.retire(p,q);
  assert.ok(q.playerDone);
  const invalid = sim.qualifyingRow(p);
  assert.equal(invalid.time,null);
  assert.equal(sim.qualifyingOrder([...rows,invalid]).at(-1).di,-1);
}
const reverse=sim.createRace(opts);
reverse.lightT=reverse.goAt;
for (const d of [-.5,.5]) {
  reverse.player.x=T.px[0]+d*T.fx[0]; reverse.player.z=T.pz[0]+d*T.fz[0]; tick(reverse);
}
assert.equal(reverse.player.lap,1);
assert.equal(reverse.player.sec,0);
assert.equal(reverse.player.finished,false);
assert.equal(sim.createRace({...opts,mode:'practice'}).state,'run');
assert.equal(sim.createRace({...opts,mode:'race'}).cars.length,opts.opp+1);
console.log('Qualifying lights, solo laps, worker parity, replay, AI pace, classification and grid passed.');
