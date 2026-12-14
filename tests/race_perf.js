// Repeatable 22-car run. Compare hashes and timings with another sim.js on the same Node version.
// node tests/race_perf.js [circuit] [laps] [path/to/sim.js]
const fs = require('node:fs'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const source = fs.readFileSync(process.argv[4] || 'sim.js', 'utf8');
const sim = new Function('THREE', source + ';return SIM;')(require('three'));
const track = process.argv[2] || 'monzza', laps = Number(process.argv[3] || 3);
const T = sim.setTrack(track);
const options = {mode:'race', team:'alpain', opp:21, laps, diff:.95, auto:true,
  assist:{steer:true, abs:true, tc:true}, damage:1, seed:3};
const race = sim.createRace(options);
race.goAt = 6;
// Use the existing AI to drive the player's car, including timing, lap traces and steward checks.
const p = race.player;
p.ai = sim.createRace({...options, mode:'attract', opp:22}).cars[p.id].ai;
p.ai.tOff = p.ai.off = p.lat - T.off[p.idx];
const digest = crypto.createHash('sha256');
const perFrame = Math.round(1 / (60 * sim.H)), samples = [];
let totalMs = 0, frames = 0, events = 0;
function report() {
  samples.sort((a,b) => a-b);
  const percentile = q => samples[Math.floor((samples.length-1)*q)].toFixed(3);
  console.log('Race time',race.t.toFixed(1),'s, ms per 60 Hz frame of physics, median',percentile(.5),
              'p95',percentile(.95),'p99',percentile(.99));
  samples.length = 0;
}
for (; frames < (T.est * laps * 2 + 50) * 60; frames++) {
  const start = performance.now();
  for(let i = 0; i < perFrame; i++) sim.update(race, sim.H);
  const ms = performance.now()-start;
  samples.push(ms); totalMs += ms;
  for(const e of race.events) {
    events++;
    digest.update(JSON.stringify([frames,e.type,e.car?.id,e.a?.id,e.b?.id,e.t,e.m,e.part,e.text]));
  }
  race.events.length = 0;
  if(frames % 60 === 0) {
    for(const c of race.cars) {
      assert(Number.isFinite(c.u + c.x + c.z + c.s + c.ers.soc));
      digest.update(JSON.stringify([c.x,c.z,c.u,c.h,c.w,c.ers.soc,c.gear,c.dmg,c.pen.time,c.lap,c.finishT]));
    }
  }
  if(samples.length === 3600) report();
  if(race.cars.every(c => c.finished || c.out)) break;
}
if(samples.length) report();
assert(race.cars.every(c => c.finished || c.out), 'Race timed out');
console.log(track,laps,'laps,',race.cars.filter(c=>c.finished).length,'finished,',events,'events,',
            totalMs.toFixed(0),'ms in simulation,',digest.digest('hex'));
