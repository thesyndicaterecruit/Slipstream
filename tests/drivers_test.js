// Run from the project root with node tests/drivers_test.js
const assert=require('node:assert/strict');
const sim=new Function('THREE',require('fs').readFileSync('sim.js','utf8')+';return SIM;')(require('three'));
const {profiles,TEAMS,DRIVERS,weights,driverMarket,developDriver,overall}=sim;
assert.equal(profiles.length,22);
assert.equal(TEAMS.length,11);
for (const field of ['name','id','num']) assert.equal(new Set(profiles.map(p=>p[field])).size,22);
assert.equal(Object.values(weights).reduce((a,b)=>a+b,0),100);
const before=JSON.stringify(profiles);
const total=key=>profiles.reduce((sum,p)=>sum+p.season[key],0);
assert.equal(total('wins'),23);
assert.equal(total('podiums'),69);
const grades=['relation','teamWants','driverWants','mutual'];
const grid=[];
profiles.forEach((p,i)=>{
  assert.equal(p.name,DRIVERS[i][0]);
  assert.equal(p.num,DRIVERS[i][1]);
  assert.equal(p.seat,i%2);
  assert.equal(p.team,TEAMS[Math.floor(i/2)].id);
  assert.equal(p.age,sim.ageAt(p.born,'2026-12-15'));
  assert.ok(p.academy && p.report);
  assert.equal(p.overall,overall(p));
  assert.ok(p.potential>=p.overall);
  for(const field of [...Object.keys(weights),'feedback','aggression','ambition','professionalism','loyalty','ego','adaptability','potential']){
    assert.ok(Number.isInteger(p[field])&&p[field]>0&&p[field]<=99,field+' '+p.id);
  }
  const mate=profiles[i^1];
  assert.equal(p.season.qWins,mate.season.qLosses);
  assert.equal(p.season.rWins,mate.season.rLosses);
  assert.equal(Object.keys(p.links).length,TEAMS.length);
  for(const t of TEAMS){
    const link=driverMarket(p,t);
    assert.equal(link.relation,p.links[t.id]);
    for(const field of grades){
      assert.ok(Number.isInteger(link[field])&&link[field]>=0&&link[field]<=100,field+' '+p.id);
    }
    grid.push(link);
  }
  let aged=p;
  for(let y=0;y<15;y++){
    aged=developDriver(aged);
    assert.equal(aged.age,p.age+y+1);
    assert.equal(overall(aged),aged.overall);
    assert.ok(aged.overall<=p.potential);
  }
});
assert.equal(grid.length,242);
const rookie=profiles.find(p=>p.id==='lin'), veteran=profiles.find(p=>p.id==='alo');
assert.ok(developDriver(rookie).overall>rookie.overall);
assert.ok(developDriver(rookie,{training:1,form:1}).overall>developDriver(rookie,{training:0,form:0}).overall);
assert.ok(developDriver(veteran).overall<veteran.overall);
const ace=profiles.find(p=>p.id==='ver');
const newTeam=TEAMS.find(t=>t.id==='calidac');
const base=driverMarket(ace,newTeam);
assert.ok(base.teamWants>base.driverWants);
assert.ok(driverMarket(ace,newTeam,{budget:550}).teamWants>base.teamWants);
assert.ok(driverMarket(ace,newTeam,{reputation:98}).driverWants>base.driverWants);
const opts={team:'alpain',mode:'race',opp:21,diff:.94,auto:true,assist:{},laps:3,seed:852};
const r=sim.createRace(opts), rivals=[];
sim.createRace({...opts,mode:'osq'},rivals);
assert.ok(!r.player.ai);
for(const c of rivals){
  const a=r.cars.find(x=>x.di===c.di);
  assert.equal(c.driver,a.driver);
  assert.ok(Number.isFinite(c.ai.wearRate));
}
const testRoster=profiles.map(p=>p.id===ace.id?{...p,pace:74,overall:79,tyres:71,aggression:55}:p);
const testCar=roster=>sim.createRace({...opts,roster,grid:r.cars.map(c=>c.di)}).cars.find(c=>c.driver.id===ace.id);
const fast=testCar(profiles), slow=testCar(testRoster);
assert.ok(fast.ai.skill>slow.ai.skill);
assert.ok(fast.ai.aggr>slow.ai.aggr);
assert.ok(fast.ai.wearRate<slow.ai.wearRate);
assert.equal(JSON.stringify(profiles),before);
console.log('22 profiles, 242 relationships, AI behaviour, career progression and market changes passed.');
