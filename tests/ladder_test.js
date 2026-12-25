// Exercise the actual grid, scoring, market and save code with controlled finishes.
// node tests/ladder_test.js. The browser test also drives qualifying and race menus.
const assert=require('assert'),fs=require('fs');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const sims=Object.fromEntries(['kart','f3','f2','f1'].map(s=>[s,make(null,s)]));
const load=c=>sims[c.series].career.load(JSON.parse(JSON.stringify(c)));
function start(s,academy='redbulb',name='Casey Morgan'){
  const car=sims[s].career, nation='Britain', {seats,progs}=car.offers(name,nation,academy);
  assert.equal(seats.length,3);assert.equal(progs.length,4);
  return car.create(seats[0].team,seats[0].seat,3,{name,nation,num:78,academy});
}
function verify(c) {
  const sim=sims[c.series],car=sim.career,roster=car.roster(c);
  assert.equal(roster.length,sim.profiles.length);
  assert.equal(new Set(roster.map(p=>p.num)).size,roster.length);
  if(!c.market.reserve)assert.strictEqual(roster[sim.TEAMS.findIndex(t=>t.id===c.team)*sim.SEATS+c.seat],c.driver);
  const entries=c.market.grid.concat(...Object.values(c.market.juniors).map(grid=>grid.map(p=>p.id)));
  assert.equal(entries.length,104);
  assert.equal(new Set(entries).size,104);
  const all=car.market.grid(c).concat(...Object.values(c.market.juniors));
  assert.equal(new Set(all.map(d=>d.name)).size,104,'names must be unique within a season');
  assert.equal(entries.filter(id=>id===c.driver.id).length,c.market.reserve?0:1);
  for(const p of car.market.grid(c))assert(p.deal.end>=2026+c.season);
  assert.equal(c.driver.series,c.series);
  assert(Number.isFinite(c.driver.overall));
  assert(load(c));
}
function play(c,position,q=position) {
  const sim=sims[c.series],car=sim.career,roster=car.roster(c),format=car.format(c);
  const slot=roster.indexOf(c.driver);
  const grid=roster.map((p,i)=>i).filter(i=>i!==slot);
  // Rotate rivals so one rival does not win every round.
  grid.push(...grid.splice(0,(c.round*7)%grid.length));
  grid.splice((q||grid.length+1)-1,0,-1);
  const race=sim.createRace({mode:'race',team:c.team,seat:c.seat,opp:roster.length-1,diff:.95,auto:true,
    assist:{abs:true,tc:true,steer:true},seed:71,laps:car.laps(c),format,roster,grid:c.featureGrid||grid});
  if(format==='feature')assert.deepEqual(race.cars.map(d=>d.di),c.featureGrid);
  const field=race.cars.filter(d=>!d.player);
  field.splice((position||field.length+1)-1,0,race.player);
  field.forEach((p,i)=>{
    p.out=!position&&p.player;p.finished=!p.out;p.lap=race.laps+1;
    p.bestLap=70+i*.1;p.finishT=220+i;
  });
  const e=car.record(c,race);
  assert(e);
  assert.equal(e.rows.filter(r=>r.player).length,1);
  if(format==='sprint') {
    assert.deepEqual(c.featureGrid,grid);
    assert.equal(car.pole(e),null);
    assert.equal(e.rows[0].points,11);
    assert.equal(e.rows.filter(r=>r.points).length,c.series==='f2'?8:10);
  } else if(format==='feature'){
    assert(!c.featureGrid);
    assert.equal(e.rows.reduce((a,r)=>a+r.points,0),104);
  }
  return e;
}
function season(c,finish){
  const car=sims[c.series].career;
  while(!car.done(c)){
    const e=play(c,typeof finish==='function'?finish(c.round):finish);
    if(e.format==='sprint')Object.assign(c,load(c));
    if(!car.done(c))assert.deepEqual(car.choices(c),[]);
  }
  const standings=car.standings(c);
  assert.deepEqual(car.market.standing(c,c.series).map(p=>p.name),standings.map(p=>p.name));
  assert.equal(standings.reduce((n,p)=>n+p.points,0),car.teamStandings(c).reduce((n,p)=>n+p.points,0));
  for(const p of car.roster(c))assert.equal(p.pts,standings.find(d=>d.name===p.name).points);
  assert.deepEqual(car.choices(c),car.choices(load(c)));
  assert.equal(c.market.results.length,12);
  assert(!car.takeSeat(c,'invalid'));
  assert(!car.nextSeason(c));
  verify(c);
  return car.choices(c);
}
const originals=JSON.stringify(Object.values(sims).map(s=>s.profiles));
let c=start('kart');
for(const s of ['kart','f3','f2']){
  const car=sims[s].career;
  assert.equal(s,c.series);
  assert(!car.nextSeason(c));
  verify(c);
  const prev=c.driver.overall,age=c.driver.age,offers=season(c,1);
  const next=offers.find(o=>o.series!==s);
  assert(next && !next.reserve);
  console.log(s,car.progress(c),offers.map(o=>o.team));
  if(s==='f2')assert(c.market.people[c.market.grid[next.slot]].deal.end<=2026+c.season);
  assert(car.takeSeat(c,next.key));
  assert(!car.takeSeat(c,next.key));
  c=load(c);
  assert.equal(c.driver.age,age+1);assert(c.driver.overall>=prev);assert.equal(c.driver.num,78);
  assert.equal(c.round,0);assert.equal(c.driver.name,'Casey Morgan');verify(c);
}
assert.equal(c.series,'f1');assert.equal(c.driver.age,18);assert.equal(c.history.length,3);
assert.equal(c.driver.deal.end,2030);assert.equal(c.driver.academyId,'redbulb');
play(c,3);verify(c);
for(const s of ['kart','f3','f2']){
  const car=sims[s].career,bad=start(s),old=bad.team;
  const options=season(bad,i=>i===0?1:0);
  assert(options.length && options.every(o=>o.series===s&&o.team!==old));
  assert(car.progress(bad).dropped);
  assert(car.takeSeat(bad,options[0].key));
  const retry=load(bad);verify(retry);
  assert.equal(retry.driver.academyId,'independent');assert(retry.history[0].lost);
  const recovery=season(retry,1),scout=car.progress(retry).scout;
  assert(scout && recovery.some(o=>o.series!==s));
  assert(car.takeSeat(retry,recovery[0].key,true));
  assert.equal(retry.driver.academyId,scout);
  verify(load(retry));
  const middle=start(s),same=season(middle,12);
  assert(same.every(o=>o.series===s));assert(!car.progress(middle).dropped);
  assert(car.takeSeat(middle,same[0].key));verify(load(middle));
  assert.equal(middle.driver.academyId,'redbulb');
}
const independent=start('kart','independent');
const options=season(independent,1);
assert(sims.kart.career.takeSeat(independent,options[0].key,false));
assert.equal(independent.driver.academyId,'independent');
// Keep the same driver in F3 through several full intakes. A duplicated
// generated name used to merge two drivers' points in season five.
let repeat=start('f3','mercedeez');
for(let i=0;i<5;i++){
  const again=season(repeat,0)[0];
  assert(sims.f3.career.takeSeat(repeat,again.key));
  repeat=load(repeat);verify(repeat);
}
const blocked=start('f2');
for(const d of sims.f2.career.market.grid(blocked))d.deal.end=2040;
const waiting=season(blocked,1).find(o=>o.reserve);
const silver=sims.f2.career.market.standing(blocked,'f2')[1];
assert(waiting);assert(sims.f2.career.takeSeat(blocked,waiting.key));verify(load(blocked));
// The runner-up cannot be credited with the player's title after rollover.
assert.notEqual(blocked.market.people[silver.id]?.graduate,1);
assert(sims.f1.career.market.reserveRound(blocked));
// Karting had three rounds before the indoor circuit joined. A save that had finished them is still finished, with its seat
// offers, and the next season has all four. A save from the middle of that season simply gains a round.
{
  const car=sims.kart.career,old=start('kart');
  play(old,1);play(old,2);
  const half=JSON.parse(JSON.stringify(old));delete half.rounds;
  play(old,1);assert(!car.done(old),'a new season has a fourth round');
  delete old.rounds;
  const over=load(old);assert(over&&car.done(over));
  assert.equal(over.round,3);assert.equal(car.record(over,{}),null,'nothing left to race');
  const seats=car.choices(over);assert(seats.some(o=>o.series==='f3'),'the title still earns a promotion');
  const again=load(over);assert.deepEqual(car.choices(again),seats);verify(over);
  const stay=seats.find(o=>o.series==='kart');
  if(stay){const next=load(over);assert(car.takeSeat(next,stay.key));assert(!next.closed&&!car.done(next));season(next,3);assert.equal(next.round,4);verify(load(next));}
  assert(car.takeSeat(over,seats.find(o=>o.series==='f3').key));verify(load(over));
  const middle=load(half);assert(!car.done(middle));play(middle,1);assert(!car.done(load(middle)));play(middle,1);assert(car.done(load(middle)));assert(car.choices(middle).length);
}
const legacy=start('f1');delete legacy.series;delete legacy.confidence;
assert(sims.f1.career.load(legacy));assert(!sims.f3.career.load(legacy));
assert.equal(originals,JSON.stringify(Object.values(sims).map(s=>s.profiles)));
console.log('Career ladder passed. Grids, weekends, promotion, renewal, loss and recovery of backing, contracted seats and legacy saves.');

