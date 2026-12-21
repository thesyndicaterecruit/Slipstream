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
assert.equal(deal.driver.deal.role,bid.role);
assert.equal(deal.market.archive.years.at(-1).moves.find(a=>a.id===deal.driver.id).role,bid.role);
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

// Every dashboard view is read-only. An approach moves the timing forward
// but never overrides seat protection or the team's sporting requirements.
seed=145;
const agent=create();
assert(M.contact(agent,'haaz',true).blocked);
for(const pos of [11,9,7,10])play(agent,{you:pos,had:19,ver:1,law:6});
const before=JSON.stringify(agent);
for(const t of SIM.TEAMS) {
  const plan=M.report(agent,t.id);
  assert.equal(plan.slots.length,2);
  for(const s of plan.slots) {
    assert(s.list.every(a=>a.confidence>0&&a.confidence<=100));
    if(!s.open)assert.equal(s.list.length,0);
  }
}
assert.deepEqual(M.report(agent,'haaz').slots.map(s=>s.role),['Development leader','Young challenger']);
assert.equal(JSON.stringify(agent),before);
const rejected=stable(agent);
assert(M.contact(rejected,'mclaran',true).blocked);
assert.equal(rejected.market.scouts.enquiry,null);
assert(!M.contact(rejected,'mercedeez',true).ready);
assert.equal(rejected.market.offers.length,0);
assert(M.contact(stable(rejected),'haaz',true).blocked);
assert(M.contact(agent,'haaz',true).ready);
assert.equal(agent.market.offers[0].role,'Young challenger');
assert.equal(agent.market.offers[0].team,'haaz');
assert(M.contact(agent,'alpain',true).blocked);
assert.deepEqual(stable(agent).market.scouts,agent.market.scouts);
const preAI=stable(agent);delete preAI.market.scouts;
const upgraded=stable(preAI);
assert.equal(upgraded.market.scouts.year,2027);
assert.deepEqual(upgraded.market.offers,agent.market.offers);
assert.deepEqual(upgraded.market.grid,agent.market.grid);

// Discarding a rumour is not a sporting event. A long-running one-sided
// rivalry affects willingness to stay, while an equal battle is healthy.
const trial=stable(agent), pair=trial.market.press.pairs;
const key=JSON.stringify(['f1','haaz',...[trial.name,trial.market.people.bea.name].sort()]);
const inclination=()=>M.value(trial,trial.driver,team('haaz'),trial.market.people.bea).desire;
pair[key]={count:[2,2],heat:90};
const settled=inclination();
pair[key].count=[0,4];
assert(inclination()<settled);
const untouched=inclination();
trial.market.press.items=[];trial.market.press.tips=[];
assert.equal(inclination(),untouched);

// Mid-year reinvestment moves money between the two existing allocations.
const plan=stable(agent);
const budget=Object.fromEntries(Object.entries(plan.market.dev.teams).map(([id,d])=>[id,d.funds+d.winter]));
plan.market.dev.change.major=true;
for(let i=0;i<2;i++)play(plan,{you:10});
const cars=Object.values(plan.market.dev.teams);
assert(cars.some(d=>d.review.delta>0)&&cars.some(d=>d.review.delta<0));
for(const d of cars){
  assert(Math.abs(d.funds+d.winter-budget[d.id])<.001);
  assert(d.spent<=d.funds&&d.running+d.winter+d.funds<d.limit+.001);
}
assert.deepEqual(stable(plan).market.dev.teams,plan.market.dev.teams);

// A new season must carry the previous championship into the live scouting
// grades. No reliance on current driver placements or the news archive.
while(!car.done(plan))play(plan,{you:9});
const previous=car.standings(plan),roster=Object.fromEntries(M.grid(plan).map(p=>[p.name,p.id]));
car.nextSeason(plan);
for(const [i,d] of previous.entries()){
  if(!roster[d.name])continue;
  const record=M.trackRecord(plan,roster[d.name]);
  assert.equal(record.wins,d.wins);
  assert.equal(record.starts,d.starts);
  assert.equal(record.titles,+!i);
}
const champion=M.grid(plan).find(p=>p.name===previous[0].name);
assert(champion);
assert(M.value(plan,champion,team(champion.team)).credit>0);
assert.deepEqual(M.trackRecord(stable(plan),champion.id),M.trackRecord(plan,champion.id));


// Stress repeated transitions, unsigned players, rebids, active grid and feeder turnover.
let mid=0,winter=0,promoted=0,seasons=0,competing=0,emergency=0;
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
    const budgets={};
    for(const t of SIM.TEAMS){
      const {project}=M.report(test,t.id);
      budgets[t.id]=project.payroll;
      assert(project.spent<=project.payroll,t.id+' exceeded the driver budget');
    }
    car.nextSeason(test);test=stable(test);valid(test);seasons++;
    for(const [i,d] of M.grid(test).entries())if(i%2){
      const total=d.deal.pay+M.grid(test)[i-1].deal.pay;
      assert(total<=budgets[d.team]+.001,d.team+' spent more than allocated at rollover');
    }
    const decisions=test.market.press.items.filter(a=>a.year===M.year(test)-1&&a.type==='Official');
    competing+=decisions.filter(a=>a.data.contest).length;
    emergency+=decisions.filter(a=>a.data.reason==='International reserve call-up').length;
    assert.equal(test.market.scouts.enquiry,null);
    assert.deepEqual(test.market.scouts.seats,{});
    winter+=prior.filter((id,i)=>test.market.grid[i]!==id).length;
    promoted+=test.market.grid.filter(id=>junior.includes(id)).length;
  }
}
assert(winter>mid*3 && mid>0 && promoted>0);
assert(competing>0 && emergency<seasons*.1);
assert.equal(JSON.stringify(SIM.profiles),db,'Quick Race profiles remain unchanged');
console.log('Driver market passed', {seasons,midSeasonEvents:mid,winterSeatChanges:winter,F2promotions:promoted,competing,emergency});
