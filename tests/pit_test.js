// Run from the repository root with node tests/pit_test.js.
const assert = require('node:assert/strict');
const sim = new Function('THREE',require('fs').readFileSync('sim.js','utf8')+';return SIM;')(require('three'));
const base = {mode:'race',team:'alpain',opp:0,laps:3,diff:.95,auto:true,
  assist:{abs:true,tc:true,steer:true},damage:1,seed:3,strategy:sim.strategy(3,1)};

function race(opts={}) {
  const r=sim.createRace({...base,...opts});
  r.state='run';r.t=80;
  return r;
}
function approach(c,d,lat=0,lap=1){
  const T=sim.T, i=T.w(Math.round(d/T.ds));
  c.s=c.prevS=i*T.ds;c.idx=i;c.lat=lat;
  c.x=T.px[i]+lat*T.lx[i];c.z=T.pz[i]+lat*T.lz[i];
  c.h=Math.atan2(T.fx[i],T.fz[i]);c.u=55;c.vx=T.fx[i]*55;c.vz=T.fz[i]*55;
  c.gear=5;c.w.fill(55/c.P.R);c.hold=false;c.lap=c.maxLap=lap;c.sec=2;
}
function run(r,until,check=()=>{}){
  for(let k=0;k<70/sim.H;k++){
    sim.update(r,sim.H);
    check();
    if(until()) return;
  }
  assert.fail('Pit timeout on '+sim.T.id+' '+r.cars.map(c=>c.pit.phase+' '+c.pit.d));
}
const finished=c=>c.pit.history.length>0&&!c.pit.phase;
const samples = new Set();
for(const {id} of sim.TRACKS){
  const T=sim.setTrack(id),r=race(),c=r.player,p=c.pit;
  assert(p.call);
  approach(c,-316);
  c.dmg.lost.fwL=true;c.dmg.fwL=.82;c.dmg.floor=.24;p.wear=.79;
  run(r,()=>finished(c),()=>{
    if(['lane','queue','service','release','exit'].includes(p.phase))assert(c.u<=T.pit.speed+.001);
    if(p.phase==='service'){
      assert.equal(c.u,0);
      assert(Math.abs(c.lat-T.pit.side*T.pit.stall)<.02);
    }
    assert(Number.isFinite(c.x+c.z+c.h));
  });
  assert.equal(c.lap,2);
  assert.equal(p.compound,'S');
  assert.equal(p.history.length,1);
  assert.equal(p.history[0].lap,1);
  assert.equal(p.history[0].wing,true);
  assert(p.history[0].laneTime>p.service);
  assert.equal(c.dmg.fwL,0);
  assert(!c.dmg.lost.fwL);
  assert.equal(c.dmg.floor,.24);
  assert.equal(p.wear,0);
  assert.deepEqual(r.events.filter(e=>e.type==='pit').map(e=>e.kind),['entry','service','fitted','release','merge']);
  assert(!c.pen.time && !c.pen.warn);
  assert(Math.abs(c.lat-T.off[c.idx])<.02);
  for(let k=0;k<20;k++)sim.update(r,sim.H);
  assert.equal(c.lap,2);
  assert(!c.out && c.u>10);
}
sim.setTrack('monzza');
for(let seed=1;seed<=32;seed++){
  const r=race({seed}),c=r.player,p=c.pit;
  approach(c,-318);
  assert(sim.pitCommand(r,'box'));assert(!p.call);
  assert(sim.pitCommand(r,'box'));assert(p.call);
  assert(sim.pitCommand(r,'tyre'));assert.equal(p.next,'M');
  assert(sim.pitCommand(r,'wing'));assert.equal(p.wing,'change');
  assert(sim.pitCommand(r,'wing'));assert.equal(p.wing,'keep');
  c.dmg.fwL=.64;c.dmg.lost.fwL=true;
  run(r,()=>p.phase==='service');
  assert(!sim.pitCommand(r,'tyre')&&!sim.pitCommand(r,'wing')&&!sim.pitCommand(r,'box'));
  assert.equal(p.service,p.tyreTime);
  samples.add(p.quality);
  run(r,()=>finished(c));
  assert(c.dmg.lost.fwL && c.dmg.fwL===.64 && p.compound==='M');
}
assert.deepEqual([...samples].sort(),['Clean','Quick','Slow']);
// Manual entry needs a deliberate move to the correct edge of the track.
for(const success of [false,true]){
  const r=race(),c=r.player, a=sim.T.pit;
  approach(c,a.manual-6,success?a.side*(sim.W-.8):0);
  c.pit.assist=false;
  run(r,()=>!c.pit.call);
  assert.equal(c.pit.phase,success?'entry':'');
  if(success)run(r,()=>finished(c));
  else assert(r.events.some(e=>e.kind==='missed'));
}
// Teammates share the same box, including when both call on the same lap.
{
  const r=race({opp:1}),c=r.player,mate=r.cars.find(o=>o!==c);
  assert.equal(mate.team,c.team);
  approach(c,-312);approach(mate,-325);
  mate.pit.call=true;c.pit.wing='change';
  let queued=false;
  run(r,()=>r.cars.every(finished),()=>{
    queued ||= mate.pit.phase==='queue';
    assert(!(mate.pit.phase==='service' && c.pit.phase==='service'));
  });
  assert(queued);
  assert.equal(c.pit.history.length,1);assert.equal(mate.pit.history.length,1);
  assert.equal(c.pit.change,true);assert.equal(c.pit.service,c.pit.tyreTime+3.25);
}
{
  const r=race({strategy:sim.strategy(3,2)}),c=r.player;
  approach(c,-310);run(r,()=>finished(c));
  assert(c.pit.call && c.pit.plan.length===1);
  approach(c,-310,0,2);run(r,()=>finished(c)&&c.pit.history.length===2);
  assert.equal(c.lap,3);
  assert(!sim.pitCommand(r,'box'));
}
// Abrasion affects both remaining life and actual grip. Identical distances
// should cost more on softs, which must also have the most grip when new.
{
  function sample(compound,wear) {
    const r=race({mode:'practice',strategy:{start:compound}}),c=r.player;
    approach(c,-488);c.pit.wear=wear;
    for(let k=0;k<26;k++)sim.update(r,sim.H);
    return c.pit;
  }
  const s=sample('S',0),m=sample('M',0),h=sample('H',0);
  assert(s.grip>m.grip && m.grip>h.grip);
  assert(s.wear>m.wear && m.wear>h.wear);
  assert(sample('S',.95).grip<h.grip);
}
// A cancelled call should let the car race straight through. A tyre
// override before a scheduled lap must survive crossing the timing line.
{
  const r=race({laps:5,strategy:sim.strategy(5,1)}),c=r.player;
  approach(c,-312);
  assert(!c.pit.call);
  assert(sim.pitCommand(r,'box') && sim.pitCommand(r,'box'));
  assert(sim.pitCommand(r,'tyre') && c.pit.next==='H');
  run(r,()=>c.s>sim.T.len-290);
  assert(!c.pit.phase && !sim.pitCommand(r,'box'));
  approach(c,-7);
  run(r,()=>c.lap===2);
  assert(c.pit.call && c.pit.next==='H');
}
// Practice supports unscheduled calls and has no final lap.
{
  const r=race({mode:'practice'}),c=r.player;
  approach(c,-318,0,9);
  assert(!c.pit.call && sim.pitCommand(r,'box'));
  run(r,()=>finished(c));
  assert(c.lap===10 && !c.finished && !c.pit.call);
}
console.log('Pit tests passed on '+sim.TRACKS.length+' tracks, including calls, turn-in, queues, service variation, repairs and timing.');
