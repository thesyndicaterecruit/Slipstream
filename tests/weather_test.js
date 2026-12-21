// Run from the repo root with node tests/weather_test.js. The same code runs inside the qualifying worker.
const assert=require('node:assert/strict');
const make=new Function('THREE',require('fs').readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const sim=make(),wx=sim.weather;
const track=sim.setTrack('monzza');
const inputs={mode:'race',team:'haaz',auto:true,assist:{tc:true,abs:true,steer:true},diff:.95,damage:1,seed:5,laps:5,opp:6};
const config=(mode,tyre)=>({...inputs,weather:mode,strategy:tyre?{start:tyre,stops:[]}:undefined});
const advance=(w,time)=>{for(let j=0;j<time;j+=.5)wx.tick(w,.5)};
const career=sim.career.create('haaz',0,5,{name:'Storm Field',nation:'Britain',num:70,academy:'independent',developmentSeed:7});
const opts=wx.event(career,'spa',5);
assert.deepEqual(opts,wx.event(JSON.parse(JSON.stringify(career)),'spa',5));
let seasons=new Set();
for(let year=0;year<16;year++){
  career.season++;
  seasons.add(wx.init(wx.event(career,'spa',5)).mode);
}
assert.ok(seasons.size>=3);
const storm=wx.init(config('front')),twin=wx.init(config('front'));
const early=wx.forecast(storm,storm.duration*.42);
advance(storm,storm.duration*.42);advance(twin,twin.duration*.42);
assert.deepEqual(storm.line,twin.line);
assert.ok(storm.max-storm.min>.45,'simultaneous wet and dry sectors');
assert.ok(Math.abs(storm.intensity-early.rain)>.01,'outlook is imperfect');
assert.ok(Math.abs(wx.forecast(storm,0).rain-storm.intensity)<.03);
assert.ok(wx.forecast(storm,10).confidence>early.confidence);
const drying=wx.init(config('drying')),empty=wx.init(config('drying'));
for(let t=0;t<drying.duration*.59;t+=.5){
  if(t%5===0)drying.passes.fill(1);
  wx.tick(drying,.5);wx.tick(empty,.5);
}
assert.ok(drying.mean<empty.mean && drying.mean>drying.intensity);
assert.ok(drying.water.some((v,i)=>v>drying.line[i]+.1));
const damp=drying.mean;
advance(drying,drying.duration*.55);
assert.ok(drying.mean<damp*.25,'drying line');
assert.ok(wx.factor('I',.27)>wx.factor('W',.27));
assert.ok(wx.factor('W',.86)>wx.factor('I',.86));
assert.ok(wx.factor('S',0)>wx.factor('I',0));
assert.equal(wx.forecast(wx.init(config('dry')),60).chance,0);
assert.deepEqual(sim.cleanPlan({start:'I',stops:[{lap:2,compound:'W'}]},5).stops,[{lap:2,compound:'W'}]);
const pit=sim.createRace(config('heavy'));
assert.ok(pit.cars.every(c=>c.pit.compound==='W'));
assert.ok(new Set(pit.cars.map(c=>c.wetRating)).size>3);
const ring=[];
for(let i=0;i<5;i++){
  assert.ok(sim.pitCommand(pit,'tyre'));
  ring.push(pit.player.pit.next);
}
assert.deepEqual(ring,['M','H','I','W','S']);
assert.equal(pit.weather.clock,0);
sim.update(pit,sim.H);
assert.equal(pit.weather.clock,0,'no progression under starting lights');
// Same assisted car, same approach, same film. Test forces through the wheel model.
function brake(mode,k){
  const R=sim.createRace({...config(mode,k),mode:'practice',opp:0});
  const c=R.player;
  c.u=75;c.vx=c.u*Math.sin(c.h);c.vz=c.u*Math.cos(c.h);
  c.w.fill(c.u/c.P.R);c.gear=7;c.clutch=1;c.in.brk=1;
  let metres=0,aqua=0;
  for(let i=0;i<480*15&&c.u>12;i++){
    sim.update(R,sim.H);
    metres+=c.u*sim.H;aqua=Math.max(aqua,c.aqua||0);
  }
  assert.ok(Number.isFinite(metres)&&c.u<=12);
  return {metres,aqua};
}
const wet=brake('heavy','W'),slick=brake('heavy','S'),dry=brake('dry','S');
console.log('Braking from 270 to 43 km/h', {dry,wet,slick});
assert.ok(slick.metres>wet.metres*1.3 && wet.metres>dry.metres*1.08);
assert.ok(slick.aqua>.35&&wet.aqua<.12);
function run(mode,k) {
  const R=sim.createRace({...config(mode,k),mode:'practice',opp:0});
  const c=R.player;
  c.ai={...pit.cars.find(o=>o.ai).ai,off:0,tOff:0};
  c.player=false;
  let t=0,wear=0;
  for(;t<240&&c.lap<2;t+=sim.H){
    sim.update(R,sim.H); R.events.length=0;
    if(c.lap===1&&c.s<track.len*.51)wear=c.pit.wear;
  }
  assert.ok(c.lap>=2 && Number.isFinite(c.lastLap)&&c.lastLap>0);
  return {time:c.lastLap,wear};
}
const fast=run('dry','S'),overheated=run('dry','W'),rain=run('heavy','W');
console.log('Matched driver laps and half-lap wear',{fast,overheated,rain});
assert.ok(overheated.time>fast.time*1.08 && overheated.wear>rain.wear*2);
assert.ok(rain.time>fast.time*1.05 && rain.time<fast.time*1.48);
const qopts={...config('heavy'),opp:3};
const q=make(sim.qualifyingSnapshot(qopts)).qualify(qopts);
let qr=q.next();
while(!qr.done)qr=q.next();
assert.ok(qr.value.rows.every(r=>r.time>0));
assert.ok(sim.createRace({...qopts,mode:'osq'}).player.pit.compound==='W');
console.log('Wet worker laps',qr.value.rows.map(x=>x.time.toFixed(1)));
function grid(weather,laps) {
  const R=sim.createRace({...config(weather),laps,opp:9});
  R.cars=R.cars.filter(c=>c.ai);
  let walls=0;
  for(let i=0;i<480*track.est*laps*2&&!R.cars.every(c=>c.finished||c.out);i++){
    sim.update(R,sim.H);
    for(const e of R.events)if(e.type==='hit'&&!e.b)walls++;
    R.events.length=0;
  }
  const finishers=R.cars.filter(c=>c.finished);
  console.log(weather,'finishers',finishers.length,'walls',walls,'stints',
    R.cars.map(c=>c.pit.history.map(h=>h.from+h.lap).join('')+c.pit.compound).join(' '));
  assert.ok(finishers.length>=8&&walls<12);
  return finishers;
}
assert.ok(grid('front',5).every(c=>c.pit.compound==='W'&&c.pit.history.length>=1));
assert.ok(grid('drying',5).every(c=>!wx.wet(c.pit.compound)&&c.pit.history.length>=1));
console.log('Weather tests passed');

