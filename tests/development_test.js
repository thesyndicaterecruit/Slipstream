// Run from the repo root with node tests/development_test.js.
const assert=require('node:assert/strict'),fs=require('node:fs');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const sim=make(),car=sim.career,D=car.development,m=car.market;
const copy=x=>JSON.parse(JSON.stringify(x));
function start(seed) {
  const c=car.create('faston',0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy:'faston',developmentSeed:seed});
  c.driver.deal.end=2036;
  return c;
}
// Known finishing order to force a reversal of the testing allowances.
function tick(c) {
  const order=D.ids.slice().reverse();
  const rows=m.grid(c).sort((a,b)=>order.indexOf(a.team)-order.indexOf(b.team)).map((p,i)=>({
    team:p.team,name:p.name,player:p===c.driver,grid:i+1,pos:i+1,points:car.POINTS[i]||0,pen:0,out:false,best:84+i*.16,l1:i+1}));
  const e={rows,track:car.trackOf(c),round:c.round,season:c.season,order};
  c.results.push(e);c.round++;car.rate(c,e);m.finishRound(c,e);
  assert.equal(c.market.dev.round,c.round);
}
const c=start(9),d=c.market.dev;
const random=Math.random;
try {
  let n=0;
  Math.random=()=>++n/100;
  assert.notEqual(start().market.dev.seed,start().market.dev.seed);
} finally {Math.random=random;}
assert.notDeepEqual(d.teams,start(8).market.dev.teams);
assert.deepEqual(d,start(9).market.dev);
assert.deepEqual([1.99,2,3.99,4,6,8,10,11].map(x=>D.allowance(x).slots),[0,1,1,2,2,2,2,2]);
assert.deepEqual([0,2,4,6,8,10].map(x=>D.allowance(x).cash),[0,3,4.65,6.35,8,11]);
assert.deepEqual([0,2,4,6,8,10].map(x=>D.allowance(x).hours),[0,70,110,150,190,230]);
assert.deepEqual(Object.fromEntries(Object.values(d.units).map(u=>[u.id,u.carry])),
  {mercedeez:1,ferrarei:2,bulbfjord:0,oddi:2,hondo:2});
assert.equal(d.teams.mercedeez.atr,70);
assert.equal(d.teams.calidac.atr,115);
assert(d.teams.haaz.limit<d.teams.ferrarei.limit);
assert(!D.prefer(c,10));
assert(D.prefer(c,0));
assert.equal(d.teams.faston.request,0);
assert.equal(d.teams.faston.queue.length,2);
const opening=D.specs(c);
const initial=JSON.stringify(sim.TEAMS);
for(let i=0;i<4;i++)tick(c);
const restored=car.load(copy(c)),legacy=copy(c);
delete legacy.market.dev;
const migrated=car.load(copy(legacy));
assert.equal(migrated.market.dev.round,4);
assert.deepEqual(migrated.market.dev,car.load(copy(legacy)).market.dev);
assert.deepEqual(migrated.results,c.results);
for(let i=0;i<2;i++){tick(c);tick(restored);}
assert.deepEqual(copy(d),copy(restored.market.dev));
assert.equal(d.teams.calidac.atr,70);
assert.equal(d.teams.mercedeez.atr,115);
const snapshot=JSON.stringify(d);
D.complete(c);D.table(d);D.specs(c);
assert.equal(JSON.stringify(d),snapshot);
assert.notDeepEqual(D.specs(c).map(t=>t.ice),opening.map(t=>t.ice));
function physical(year,drive,ot,regen) {
  sim.setTrack('monzza');
  const designs=D.specs(c),orig=sim.TEAMS.map(t=>sim.profFor(t).est);
  const opts={mode:'race',team:c.team,seat:0,opp:21,diff:.95,seed:2,laps:1,auto:true,
    roster:car.roster(c),designs,assist:{abs:true,tc:true,steer:true}};
  const race=sim.createRace(opts);
  assert.equal(race.cars.length,22);
  const engine=new Map(),boxes=new Set();
  for(const v of race.cars){
    // One car can be a race behind on parts. It runs the previous specification in full.
    const latest=designs.find(k=>k.id===v.team.id),seat=v.di<0?0:v.di%2;
    const t=latest.alt?.seat===seat?latest.alt:latest;
    assert(v.team.specKey && v.P.team===t);
    assert.equal(!!v.oldSpec,t!==latest);
    assert.equal(v.P.ice,t.ice);
    assert.equal(v.P.drive,drive);
    assert.equal(v.ers.store,year===2027?4.5e6:year===2028?5e6:4e6);
    assert.equal(v.ers.soc,v.ers.store);
    assert.equal(v.P.regen,regen);
    assert.equal(v.P.otPower,ot);
    assert.equal(v.P.brakeT,t.brake);
    assert.equal(v.P.kd,.6125*t.cda);
    assert.equal(v.P.kl,.6125*t.cla);
    assert.equal(v.P.wearFactor,t.wearFactor);
    assert(Number.isFinite(v.pit.box));boxes.add(v.pit.box);
    assert.equal(v.P.m,t.mass+v.fuel);
    if(engine.has(t.pu))assert.equal(engine.get(t.pu),v.P.ice);
    engine.set(t.pu,v.P.ice);
  }
  assert.equal(boxes.size,11);
  const q=sim.qualifyingSnapshot(opts),worker=make(structuredClone(q)),ai=[];
  const qualifying=worker.createRace({...structuredClone(opts),mode:'osq'},ai);
  assert.equal(ai.length,21);
  for(const v of [qualifying.player,...ai]){
    const r=race.cars.find(x=>x.di===v.di);
    assert.equal(v.prof.est,r.prof.est);
    assert.equal(v.P.ice,r.P.ice);
    assert.equal(v.team.specKey,r.team.specKey);
  }
  assert.deepEqual(sim.TEAMS.map(t=>sim.profFor(t).est),orig);
  assert.equal(JSON.stringify(sim.TEAMS),initial);
  const quick=sim.createRace({...opts,designs:undefined,roster:undefined});
  assert(quick.cars.every(v=>!v.team.specKey && v.P.drive===350000));
  const predicted=D.order(c,'monzza'),calculated=designs.slice().sort((a,b)=>sim.profFor(a).est-sim.profFor(b).est);
  console.log(year,'Monzza top 3 by index',predicted.slice(0,3),'by lap model',calculated.slice(0,3).map(t=>t.id));
  if(year!==2030)return;
  // One real V8 race. Remove the stationary user car to let the AI run freely.
  race.cars=race.cars.filter(v=>!v.player);
  for(let i=0;i<230/sim.H && !race.cars.every(v=>v.finished||v.out);i++){
    sim.update(race,sim.H);race.events.length=0;
  }
  assert(race.cars.some(v=>v.finished && v.finishT>0));
  assert(race.cars.every(v=>Number.isFinite(v.u)&&Number.isFinite(v.ers.soc)));
}
physical(2027,300000,350000,375000);
while(!car.done(c))tick(c);
assert(d.log.some(e=>e.status==='Rejected'));
assert(d.log.some(e=>e.status==='Delayed'));
for(const u of Object.values(d.units)){
  assert.equal(u.reviews.length,3);
  assert(u.reviews.filter(r=>r.slots).length<=1);
  assert.equal(u.reviews[2].slots,0);
  if(!u.award)assert.equal(u.reviews[2].cash,0);
  assert.equal(u.next,u.award);
}
assert(car.nextSeason(c));assert.equal(d.year,2028);
for(let i=0;i<6;i++)tick(c);
physical(2028,300000,350000,400000);
const frozen=()=>Object.values(d.units).map(p=>[p.id,p.index,p.eff,p.turbo]);
const locked=frozen();
while(!car.done(c))tick(c);
assert.deepEqual(frozen(),locked);
assert(car.nextSeason(c));assert.equal(d.year,2029);
while(!car.done(c))tick(c);
assert.deepEqual(frozen(),locked);
assert.equal(d.teams.calidac.pu,'ferrarei');
assert.equal(d.teams.calidac.next.pu,'gm');
assert(car.nextSeason(c));assert.equal(d.year,2030);
assert.equal(d.teams.calidac.pu,'gm');
assert.equal(d.history.length,3);
assert(d.teams.faston.queue.every(p=>p.due>1));
physical(2030,100000,200000,200000);

for(const series of ['kart','f3','f2']){
  const junior=make(null,series),j=junior.career;
  const p=j.create(junior.TEAMS[0].id,0,3,{name:'Alex Mercer',num:78,nation:'Britain',developmentSeed:9});
  assert.equal(j.development.specs(p),undefined);
  assert(!j.development.prefer(p,2));
  const stock=JSON.stringify(junior.TEAMS);
  p.round=j.calendar().length;j.market.background(p);
  assert.equal(p.market.dev.round,12);assert.equal(p.results.length,0);
  assert.equal(JSON.stringify(junior.TEAMS),stock);
  const r=junior.createRace({mode:'race',opp:4,laps:1,designs:opening,diff:.95,seed:2});
  assert(r.cars.every(v=>!v.team.specKey && v.team.series===series));
}
console.log('Development, save migration, testing, freeze, race physics and junior isolation passed.');
