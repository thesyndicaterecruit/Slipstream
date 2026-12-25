// From the repo root: node tests/history_test.js
const fs=require('node:fs'),assert=require('node:assert/strict');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const read=new Function(fs.readFileSync('history-data.js','utf8')+';return readCareerHistory')();
const sims=Object.fromEntries(['kart','f3','f2','f1'].map(s=>[s,make(null,s)]));
const copy=x=>JSON.parse(JSON.stringify(x));
const name='Alex Mercer';
const start=(s='f1')=>sims[s].career.create(s==='f1'?'haaz':sims[s].TEAMS[0].id,0,3,{name,nation:'Britain',num:78,academy:'redbulb',developmentSeed:98});
function round(c,finish=1){
  const sim=sims[c.series],j=sim.career;
  if(c.market.reserve)return j.market.reserveRound(c);
  const ros=j.roster(c),grid=ros.map((p,i)=>i).filter(i=>ros[i]!==c.driver);
  grid.push(...grid.splice(0,c.round*3%grid.length));
  grid.splice(c.round%3,0,-1);
  const r=sim.createRace({mode:'race',team:c.team,seat:c.seat,opp:ros.length-1,roster:ros,diff:.95,
    seed:4,laps:1,format:j.format(c),grid:c.featureGrid||grid});
  const field=r.cars.filter(d=>!d.player);
  field.splice((finish||field.length+1)-1,0,r.player);
  field.forEach((k,i)=>{
    k.out=!finish&&k.player;k.finished=!k.out;k.lap=2;k.finishT=120+i;k.bestLap=80+i;
  });
  assert(j.record(c,r));
}
function compare(c) {
  const sim=sims[c.series],j=sim.career,book=read(sim,c),g=book.seasons.find(y=>y.active&&y.year===book.latest);
  const keys=['name','points','wins','podiums','poles','fl','starts'];
  assert.deepEqual(g.drivers.map(d=>keys.map(k=>d[k])),j.standings(c).map(d=>keys.map(k=>d[k])));
  const teamKeys=['team','points','wins','poles'];
  assert.deepEqual(g.teams.map(d=>teamKeys.map(k=>d[k])),j.teamStandings(c).map(d=>teamKeys.map(k=>d[k])));
  assert.equal(g.final,j.done(c));
  assert.equal(g.drivers.reduce((n,x)=>n+x.titles,0),Number(g.final));
  assert.equal(g.races.filter(e=>e.rows.length).length,c.round);
  for(const e of g.races)if(e.rows.length){
    const r=c.results[e.i];
    assert.equal(e.rows.find(x=>x.fast)?.name,j.fastest(r)||undefined);
    assert.equal(e.rows.find(x=>x.pole)?.name,j.pole(r)||undefined);
    assert.equal(e.fastTime,r.simulated?undefined:r.rows.find(x=>x.name===j.fastest(r))?.best);
    assert.equal(e.rows.reduce((n,x)=>n+x.points,0),r.rows.reduce((n,x)=>n+x.points,0));
  }
  return book;
}
let c=start('kart');
const prior=[];
for(const s of ['kart','f3','f2','f1']){
  const sim=sims[s],j=sim.career;
  assert.equal(c.series,s);
  while(!j.done(c)){
    round(c,c.round===4?0:1);
    c=j.load(copy(c));assert(c);
    compare(c);
  }
  const book=compare(c);
  const g=book.seasons.find(y=>y.active&&y.year===book.latest);
  for(const other of book.seasons.filter(y=>y.year===book.latest)){
    assert(other.final);
    assert.equal(other.drivers.reduce((n,d)=>n+d.points,0),other.teams.reduce((n,d)=>n+d.points,0));
    if(!other.active&&other.series!=='f1'){
      for(const p of c.market.juniors[other.series])assert.equal(other.drivers.find(d=>d.id===p.id).points,p.pts);
    }
  }
  assert.deepEqual(book.seasons.filter(y=>y.active&&y.year<book.latest),prior);
  prior.push(g);
  assert.equal(g.drivers[0].id,c.driver.id);
  const duel=book.duels(c.driver.id,s);
  assert.equal(duel.byYear.reduce((n,x)=>n+x.shared,0),c.round*(sim.SEATS-1));
  assert.equal(duel.byYear.reduce((n,x)=>n+x.q+x.oq,0),j.steps[s].rounds.length*(sim.SEATS-1));
  assert.equal(book.ratings.find(x=>x.id===book.player&&x.year===g.year).values[0],c.driver.overall);
  if(s==='f1')break;
  const offer=j.choices(c).find(o=>o.series!==s&&!o.reserve);
  assert(j.takeSeat(c,offer.key));
  c=sims[c.series].career.load(copy(c));assert(c);
}
let b=read(sims.f1,c);
assert.equal(b.moves.filter(m=>m.id===b.player&&m.kind==='Promotion').length,3);
assert.equal(b.allTime().find(d=>d.id===b.player).titles,4);
assert.equal(b.allTime().find(d=>d.id===b.player).starts,4+10*2+12*2+12);   // karting, then two races a weekend in F3 and F2, then F1
assert.equal(b.allTime('f1').find(d=>d.id===b.player).dnf,1);
assert(b.records().some(x=>x.label==='Fastest laps'));
assert.equal(b.records('f1').filter(x=>x.unit==='s').length,12);
assert(b.records().filter(x=>x.unit==='s').every(x=>x.value===80));
assert(b.seasons.filter(g=>!g.active).every(g=>g.races.every(e=>!e.fastTime)));
// A mid-season junior call-up must not retroactively take the old driver's
// race results or count as the teammate for races before the call-up.
const move=b.moves.find(m=>m.round>0&&m.kind==='Promotion'&&b.category[m.to]==='f1');
assert(move);
const exit=b.moves.find(m=>m.year===move.year&&m.round===move.round&&m.from===move.to);
const main=b.seasons.find(g=>g.year===move.year&&g.series==='f1');
assert(exit);
for(const e of main.races){
  assert.equal(e.rows.find(r=>r.id===(e.round<move.round?exit.id:move.id)).team,move.to);
  assert(!e.rows.some(r=>r.id===(e.round<move.round?move.id:exit.id)));
}
for(const [id,count] of [[exit.id,move.round-1],[move.id,13-move.round]]){
  const mates=b.duels(id,'f1').byYear.filter(r=>r.year===move.year&&r.team===move.to);
  assert.equal(mates.reduce((n,r)=>n+r.shared,0),count);
  assert.equal(main.drivers.find(d=>d.id===id).starts,count);
}
const old=copy(c);delete old.market.archive;
const migrated=sims.f1.career.load(old);
b=compare(migrated);
assert.equal(b.legacy.length,3);
assert.deepEqual(b.legacyCars.map(o=>o.year),[2027,2028,2029]);
assert.deepEqual(b.legacyCars[0].teams.map(t=>t.pace[0]),c.market.dev.history.at(-1).scores);
assert(b.allTime().every(d=>d.wins<=d.podiums&&d.podiums<=d.starts));
assert.equal(b.seasons.filter(g=>g.partial).length,3);
assert.equal(b.allTime().find(d=>d.id===b.player).titles,4);
assert.equal(b.ratings.filter(x=>x.id===b.player).length,4);
assert.deepEqual(read(sims.f1,sims.f1.career.load(copy(migrated))).seasons,b.seasons);

// Play past the limits of the news and the car development history.
const j=sims.f1.career;
for(let i=0;i<15;i++){
  assert(j.nextSeason(c));c=j.load(copy(c));
  while(!j.done(c))round(c,c.round%6+1);
  b=compare(c);
  assert.deepEqual(b.seasons.filter(g=>g.active).slice(0,4),prior);
}
assert.equal(b.seasons.length,19*4);
assert(b.seasons.filter(g=>g.series==='f1').every(g=>g.teams.every(t=>t.pace.length===12&&t.engine)));
assert.equal(b.allTime('f1',true).reduce((n,x)=>n+x.titles,0),19);
assert.equal(b.allTime('f1').reduce((n,x)=>n+x.wins,0),19*12);
assert.equal(b.allTime('f1').reduce((n,x)=>n+x.fl,0),19*12);
assert.equal(b.allTime('f1').reduce((n,x)=>n+x.podiums,0),19*12*3);
assert.equal(new Set(Object.keys(b.names).map(b.identify)).size,Object.keys(b.names).length);
if(process.env.FIXTURE)fs.writeFileSync(process.env.FIXTURE,JSON.stringify(c));
console.log('19 years,',b.seasons.length,'tables,',b.ratings.length,'ratings,',b.moves.length,'moves, save size',JSON.stringify(c).length);
