// Run with node tests/market_test.js. Use ROUNDS_OF_TESTING=20 for 400 seasons.
// Use synthetic results here. career_test.js covers the full physics and race recording path.
const THREE = require('three'), fs = require('fs'), assert = require('assert');
const SIM = new Function('THREE', fs.readFileSync('sim.js', 'utf8') + '; return SIM;')(THREE);
const car=SIM.career, M=car.market;
function create(team='haaz',seat=1,name='Alex Mercer',academy='ferrarei') {
  return car.create(team,seat,5,{name,nation:'Britain',num:78,academy,developmentSeed:145});
}
function play(c,special={},rng=draw) {
  if(c.market.reserve)return M.reserveRound(c);
  const order=c.market.order, all=car.roster(c);
  const sequence=k=>{
    const weight=d=>order.indexOf(d.team)*1.6-(d.overall-80)*.21+5*rng();
    const a=all.map(d=>({d,v:weight(d)})).sort((a,b)=>a.v-b.v).map(v=>v.d);
    for (const [id,pos] of Object.entries(special)){
      let i=a.findIndex(p=>p.id===id);if(i<0)continue;
      a.splice((typeof pos==='number'?pos:pos[k])-1,0,a.splice(i,1)[0]);
    }return a;
  };
  const q=sequence(0),rs=sequence(1);
  const rows=rs.map((p,i)=>({name:p.name,player:p.id===c.driver.id,team:p.team,pos:i+1,grid:q.indexOf(p)+1,out:false,points:car.POINTS[i]||0,pen:0,best:84+i*.19,l1:i+1}));
  const e={rows,track:car.trackOf(c),round:c.round,season:c.season,order};
  c.results.push(e);c.round++;car.rate(c,e);M.finishRound(c,e);
}
const status=c=>c.market.offers.map(o=>[o.team,o.start,o.end,o.reason].join(' '));
let seed=145;
const draw=()=> (seed = seed * 16807 % 2147483647) / 2147483647;

const team=id=>SIM.TEAMS.find(t=>t.id===id);
const stable=c=>car.load(JSON.parse(JSON.stringify(c)));
const signedIds=c=>Object.values(c.market.signed).map(s=>s.id);
function valid(c) {
  const m=c.market, grid=M.grid(c);
  assert.equal(grid.length,22);
  for (const k of ['id','name','num']) assert.equal(new Set(grid.map(p=>p[k])).size,22,k);
  assert.equal(m.reserve,!m.grid.includes(c.driver.id));
  assert.equal(new Set(signedIds(c)).size,signedIds(c).length);
  if(!m.reserve) assert.strictEqual(grid[2*SIM.TEAMS.indexOf(team(c.team))+c.seat],c.driver);
  for(const [i,p] of grid.entries()) {
    assert.equal(p.team,SIM.TEAMS[i>>1].id);
    assert.equal(p.seat,i%2);
    assert(p.deal.end>=M.year(c));
    assert(p.loyalty>0 && p.loyalty<=100);
    assert(Number.isFinite(p.overall));
    if(p.deal.end>M.year(c)) assert(!m.signed[i] && !signedIds(c).includes(p.id));
  }
  const all=grid.concat(...Object.values(m.juniors));
  assert.equal(all.length,104);
  assert.equal(new Set(all.map(d=>d.id)).size,104);
  for (const o of m.offers) {
    assert(!m.signed[o.slot]);
    assert.equal(o.replaces,m.grid[o.slot]);
  }
}
const db=JSON.stringify(SIM.profiles), old=create();
delete old.market; delete old.driver.deal;
const c=stable(old); valid(c);
assert.deepEqual(Object.keys(M.terms).sort(),SIM.profiles.map(p=>p.id).sort());
assert.equal(Object.keys(M.policies).length,11);
assert.equal(c.market.people.ver.deal.end,2030);
assert.equal(c.market.people.nor.deal.end,2030);
assert.equal(c.market.people.per.deal.end,2029);
assert.match(c.market.people.lec.deal.basis,/Estimated/);
assert(M.takenName('nikola tsolove'));
const {bot,col}=c.market.people;
assert(bot.overall>col.overall);
assert(M.value(c,col,team('racingbulbs')).worth>M.value(c,bot,team('racingbulbs')).worth);
assert(M.value(c,bot,team('calidac')).score>M.value(c,col,team('calidac')).score);
assert(M.value(c,{...col,loyalty:99},team('willyams')).desire<M.value(c,{...col,loyalty:10},team('willyams')).desire);
assert(M.value(c,{...col,academyId:'redbulb'},team('racingbulbs')).score>M.value(c,col,team('racingbulbs')).score);

// Same car deficit over four starts, different responses. No swaps after one bad Sunday.
const pressure=id=>{
  seed=145;
  const s=create('calidac',1);
  const p=s.market.people[id], employer=p.team;
  for(let i=0;i<4;i++) {
    play(s,{[id]:22});
    if(i<3)assert.equal(p.team,employer);
  }
  return [M.review(s,p,employer).pressure,p.team];
};
const red=pressure('had'), merc=pressure('ant');
assert(red[0]>merc[0]); assert.equal(red[1],'racingbulbs'); assert.equal(merc[1],'mercedeez');

// Buy-in for the following year, one counter, no change to this year's car, no double signing.
seed=145;
let deal=create();
for (const pos of [11,9,7,10,8]) play(deal,{you:pos,had:19,ver:1,law:6});
assert(deal.market.offers.length>=2);
assert(new Set(deal.market.offers.map(o=>o.pay)).size>1);
assert.deepEqual(status(stable(deal)),status(deal));
const bid=deal.market.offers.find(o=>o.team!==deal.team), expiry=stable(deal), decline=stable(deal);
assert(M.action(decline,bid.key,'pass')); assert(!M.action(decline,bid.key,'sign'));
assert(M.action(deal,bid.key,'term')); assert(!M.action(deal,bid.key,'pay'));
assert(M.action(deal,bid.key,'sign')); assert(!M.action(deal,bid.key,'sign'));
assert.equal(deal.team,'haaz'); assert.equal(deal.market.offers.length,0);
deal=stable(deal);
while(!car.done(deal)) {play(deal,{you:9});valid(deal);}
const firstGrid=deal.market.grid.slice(), hold=deal.market.people.ver.deal.end;
const champ=M.standing(deal,'f2')[0], f3winner=M.standing(deal,'f3')[0];
assert(M.standing(deal,'kart').every(p=>p.rounds===1));
assert(M.standing(deal,'f3').every(p=>p.rounds===10));
car.nextSeason(deal); valid(deal);
assert.equal(deal.team,bid.team); assert.equal(deal.driver.deal.end,bid.end);
assert.equal(deal.driver.deal.pay,bid.pay); assert.equal(deal.driver.age,20);
assert.equal(deal.market.people.ver.deal.end,hold);
assert(!deal.market.juniors.f2.some(p=>p.id===champ.id));
assert(deal.market.juniors.f2.some(p=>p.id===f3winner.id));
assert(firstGrid.some((id,i)=>id!==deal.market.grid[i]));
const live=SIM.createRace({mode:'race',team:deal.team,seat:deal.seat,opp:21,laps:1,diff:1,roster:car.roster(deal)});
assert.equal(live.player.driver.id,'you'); assert.equal(live.player.team.id,bid.team);
assert.deepEqual(live.cars.map(x=>x.driver.id).sort(),deal.market.grid.slice().sort());
while(expiry.round<=bid.expires) play(expiry,{you:8});
assert(!M.action(expiry,bid.key,'sign'));

// In-season swap and points split. Historic race rows must keep their original constructor.
seed=145;
let move=create('racingbulbs',1,'Alex Mercer','redbulb');
for(let i=0;i<4;i++)play(move,{you:3,had:21,ver:1,law:10});
const urgent=move.market.offers.find(o=>o.now);
assert(urgent && urgent.team==='redbulb');
assert(!M.action(move,urgent.key,'term'));
assert(M.action(move,urgent.key,'sign'));
assert.equal(move.team,'redbulb'); assert.equal(move.market.people.had.team,'racingbulbs');
valid(move);play(move,{you:2});
assert.equal(car.teammate(move).rounds,1);
assert.equal(move.results[0].rows.find(r=>r.player).team,'racingbulbs');
assert.equal(move.results[4].rows.find(r=>r.player).team,'redbulb');
assert.equal(car.standings(move).find(d=>d.name===move.name).starts,5);
for(const t of car.teamStandings(move)) assert.equal(t.points,move.results.flatMap(e=>e.rows)
  .filter(r=>r.team===t.team).reduce((n,r)=>n+r.points,0));

// A dismissal never inserts the player into somebody else's car or ends the save.
seed=145;
const bench=create('haaz',1,'Nik Rossi');
for(let i=0;i<4;i++) play(bench,{you:22,had:7,col:11});
assert(bench.market.reserve);assert(!bench.market.offers.length);
assert(M.reserveRound(bench));assert(bench.results.at(-1).rows.every(r=>!r.player));
valid(stable(bench));
let returned=false;
for(let i=0;i<48 && !returned;i++) {
  if(car.done(bench)) car.nextSeason(bench);
  else M.reserveRound(bench);
  const o=bench.market.offers[0];
  if(o) {assert(M.action(bench,o.key,'sign'));returned=true;}
}
assert(returned,'Reserve test performances can earn a new drive');

// Stress repeated transitions, unsigned players, rebids, active grid and feeder turnover.
let mid=0,winter=0,promoted=0,seasons=0;
for(let j=0;j<Number(process.env.ROUNDS_OF_TESTING||3);j++) {
  seed=145+j;
  let test=create('haaz',1,'Test Driver '+j);
  for(let s=0;s<20;s++) {
    for(let i=0;i<12;i++) {
      play(test);valid(test);
      const o=test.market.offers[0];
      if(o)assert(M.action(test,o.key,'sign'));
    }
    const prior=test.market.grid.slice(), junior=test.market.juniors.f2.map(p=>p.id);
    mid+=test.market.changes;
    car.nextSeason(test);test=stable(test);valid(test);seasons++;
    winter+=prior.filter((id,i)=>test.market.grid[i]!==id).length;
    promoted+=test.market.grid.filter(id=>junior.includes(id)).length;
  }
}
assert(winter>mid*3 && mid>0 && promoted>0);
assert.equal(JSON.stringify(SIM.profiles),db,'Quick Race profiles remain unchanged');
console.log('Driver market passed', {seasons,midSeasonEvents:mid,winterSeatChanges:winter,F2promotions:promoted});
