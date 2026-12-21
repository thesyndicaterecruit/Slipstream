// Run from the repo root with node tests/news_test.js
const assert=require('node:assert/strict'),fs=require('node:fs');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const source=new Function(fs.readFileSync('news-copy.js','utf8')+';return createPaddockCopy()')();
const sim=make(),car=sim.career,M=car.market,copy=x=>JSON.parse(JSON.stringify(x));
const seen=new Set(),verdicts=new Set(),owned=new Set();
function check(c){
  const n=c.market.press;
  assert(n.items.length<=240);
  assert.equal(n.year,2026+c.season);
  for(const a of n.items){
    if(a.verdict)verdicts.add(a.verdict);
    if(owned.has(a))continue;
    owned.add(a);
    if(a.k==='clinch')assert(a.data.gap>a.data.max);
    if(a.k==='champion')assert.equal(a.data.left,0);
    if(a.k==='risk')assert(a.data.pressure>=50);
    if(a.k==='quiet')assert(a.data.subject);
    if(a.k==='fansPenalty')assert(a.data.pen);
    if(a.section==='Fans'){const w=source.write(a);assert(w.reply&&w.handle&&w.replyTo!==w.handle);}
    if(a.origin)assert(a.origin<a.id);
    assert(source.stories[a.k],a.k);
    const variants=seen.has(a.k)?1:Math.max(10,source.stories[a.k].heads.length);
    for(let i=0;i<variants;i++){
      const w=source.write({...a,v:a.v+i});
      assert(w.by&&w.title&&w.lead&&w.text);
      assert(!/undefined|NaN|\bnull\b|[{}]/.test(Object.values(w).join(' ')),JSON.stringify({a,w}));
    }
    seen.add(a.k);
  }
  for(const q of n.tips){
    const a=n.items.find(b=>b.id===q.start);assert.equal(a.verdict,'Open');
  }
}
function create(seed){
  const c=car.create('faston',0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy:'faston',developmentSeed:seed});
  c.driver.deal.end=2036;
  return c;
}
function play(c,special={},jitter=0,modify,x={}) {
  const order=c.market.order;
  const grid=M.grid(c).sort((a,b)=>order.indexOf(a.team)-order.indexOf(b.team));
  const rows=grid.map((p,i)=>({team:p.team,name:p.name,player:p===c.driver,grid:i+1,pos:i+1,points:0,pen:0,out:false,
    time:96+i*.26,best:84+i*.16,l1:i+1,sort:special[p.id]??i+1+Math.sin((c.round+1)*(i+1))*jitter})).sort((a,b)=>a.sort-b.sort);
  rows.forEach((r,i)=>{r.pos=i+1;r.points=car.POINTS[i]||0;r.time=95+i*(c.round%3===0?.23:1.4);});
  if(modify)modify(rows);
  const e={rows,track:car.trackOf(c),round:c.round,season:c.season,order,...x};
  c.results.push(e);c.round++;car.rate(c,e);M.finishRound(c,e);
  check(c);
}
const c=create(9);
check(c);
assert.deepEqual(c.market.press,create(9).market.press);
assert.notDeepEqual(c.market.press,create(13).market.press);
for(let r=0;r<4;r++)play(c);
const original=copy(c),reload=car.load(copy(c)),legacy=copy(c);
delete legacy.market.press;
const old=car.load(copy(legacy));
assert.deepEqual(old.results,c.results);
assert.equal(old.market.press.last,4);
assert.equal(old.market.press.items.filter(a=>a.k==='welcome').length,1);
assert.deepEqual(car.load(copy(old)).market.press,copy(old.market.press));
play(old);
const titles=original.market.press.items.map(a=>source.write(a).title);
for(let j=0;j<4;j++){play(c);play(reload);}
assert.deepEqual(copy(c.market.press),copy(reload.market.press));
const all=c.market.press.items;
assert.deepEqual(original.market.press.items.map(o=>source.write(all.find(a=>a.id===o.id)).title),titles);
assert(all.some(a=>a.verdict==='Unfounded'));
assert(all.some(a=>a.k==='pursuit' && a.verdict==='Went cold'));
assert(all.some(a=>a.k==='tension'||a.k==='photo'||a.k==='fight'));
assert(all.some(a=>a.k==='testing'));
for(const a of all.filter(s=>s.outcome))assert(all.find(s=>s.id===a.outcome)?.related.includes(a.id));
const seal=create(300);
for(let i=0;i<12;i++)play(seal,{ant:-10,rus:100});
assert.equal(seal.market.press.items.filter(a=>a.k==='champion'||a.k==='defend').length,2);
// A live offer can leak, be declined and be followed by a new approach.
// Reading the same save and accepting instead must give the opposite outcome.
const negotiation=create(2);
negotiation.driver.deal.end=2027;
for(let i=0;i<5;i++)play(negotiation,{you:-10});
const home=negotiation.market.offers.find(o=>o.team===negotiation.team);
const renewal=car.load(copy(negotiation));
assert(M.action(renewal,home.key,'sign'));
check(renewal);
assert.equal(renewal.market.press.items.find(a=>a.k==='extension').verdict,'Confirmed');
assert(M.action(negotiation,home.key,'pass'));
check(negotiation);
assert.equal(negotiation.market.press.items.find(a=>a.k==='extension').verdict,'Talks ended');
play(negotiation,{you:-10});
const offer=negotiation.market.offers[0],story=negotiation.market.press.items.find(a=>a.k==='offer');
assert.equal(story.team,offer.team);
assert.equal(story.data.start,offer.start);
assert(M.action(negotiation,offer.key,'sign'));
check(negotiation);
assert.equal(story.verdict,'Confirmed');
assert(negotiation.market.press.items.find(a=>a.id===story.outcome).related.includes(story.id));

const reserve=create(0);
reserve.driver.deal.end=2027;
for(let i=0;i<12;i++)reserve.market.reserve?M.reserveRound(reserve):play(reserve,{you:55});
car.nextSeason(reserve);
assert(reserve.market.reserve);
check(reserve);
assert(reserve.market.press.items.find(a=>a.k==='reserve').mine);
M.reserveRound(reserve);
check(reserve);

// Force uncommon results while keeping the game’s own grading and standings.
const penalties=create(33);
for(let i=0;i<5;i++)play(penalties,{},0,rows=>rows.forEach(r=>{r.pen=5;}));
assert(seen.has('fansPenalty'));
const retirements=create(21);
for(let i=0;i<6;i++)play(retirements,{},0,rows=>{
  for(const r of rows)if(r.player||r.grid===6)Object.assign(r,{out:true,pos:0,points:0,why:'Suspension'});
  rows.filter(r=>!r.out).forEach((r,i)=>{r.pos=i+1;r.points=car.POINTS[i]||0;});
});
assert(seen.has('fansOut')&&seen.has('shock')&&seen.has('out'));
// What happened between team-mates on the track is in the papers the next day.
const orders=create(17),swap=(end,back)=>[{k:'swap',team:'faston',from:'you',to:M.grid(orders).find(p=>p.team==='faston'&&p.id!=='you').id,why:'title',deal:back?'back':null,
  extra:null,asked:null,end,reply:end==='refused'?'ignore':'obey',back,lap:2,pos:4,tgt:null}];
for(const [end,back,story] of [['refused',null,'orderDefied'],['done',null,'orderObeyed'],['done','given','placeReturned'],['done','refused','placeKept']]) {
  play(orders,{},0,null,{orders:swap(end,back)});
  const a=orders.market.press.items.find(a=>a.k===story);
  assert(a?.mine,story);assert(source.write(a).text.length>40);
}
const recall=create(28);
M.press.announcement(recall,12,M.grid(recall)[13],M.grid(recall)[12],'recall',{destination:'Ferrarei'});
assert(source.write(recall.market.press.items[0]).lead.includes('Ferrarei'));
check(recall);
for(const academy of ['redbulb','independent']){
  const jsim=make(null,'f3'),j=jsim.career;
  const p=j.create(jsim.TEAMS[0].id,0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy,developmentSeed:7});
  while(!j.done(p)){
    const r=jsim.createRace({mode:'race',team:p.team,seat:0,opp:jsim.profiles.length-1,roster:j.roster(p),diff:.95,
      seed:4,laps:1,format:j.format(p),grid:p.featureGrid});
    r.cars.slice().sort((a,b)=>Number(a.player)-Number(b.player)||a.id-b.id).forEach((k,i)=>{
      k.finished=true;k.lap=2;k.finishT=120+i;k.bestLap=80+i;
    });
    assert(j.record(p,r));check(p);
  }
  assert(p.market.press.items.some(a=>a.k===(academy==='independent'?'hold':'lost')));
}
assert(seen.has('backing')&&seen.has('reverse'));


const totalHeads=Object.values(source.stories).reduce((n,t)=>n+t.heads.length,0);
assert(totalHeads>=475);
assert.equal(new Set(Object.values(source.stories).flatMap(t=>t.heads)).size,totalHeads);
let maxSize=0;
for(let s=0;s<+(process.env.SAVES||8);s++){
  let season=create(s);
  for(let y=0;y<+(process.env.YEARS||10);y++){
    for(let j=0;j<12;j++){
      if(season.market.reserve)M.reserveRound(season);
      else play(season,{},6);
      const offer=season.market.offers.find(o=>!o.now);
      if(offer && s%2)M.action(season,offer.key,s%3?'sign':'pass');
      check(season);
    }
    const prev=season.market.press.serial,lastMood=season.market.press.mood['f1/'+season.name];
    assert(car.nextSeason(season));
    check(season);
    assert(season.market.press.serial>prev);
    if(lastMood!=null&&!season.market.reserve)
      assert.equal(season.market.press.mood['f1/'+season.name],Math.round(50+(lastMood-50)*.55));
    for(const pair of Object.values(season.market.press.pairs))assert.deepEqual(pair.count,[0,0]);
    for(const a of season.market.press.items.filter(a=>a.year<season.market.press.year&&a.verdict))assert.notEqual(a.verdict,'Open');
    maxSize=Math.max(maxSize,JSON.stringify(season.market.press).length);
    season=car.load(copy(season));assert(season);
    owned.clear();
  }
}
for(const series of ['f2','f3','kart']){
  const junior=make(null,series),j=junior.career;
  const p=j.create(junior.TEAMS[0].id,0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy:'redbulb',developmentSeed:7});
  while(!j.done(p)){
    const r=junior.createRace({mode:'race',team:p.team,seat:0,opp:junior.profiles.length-1,roster:j.roster(p),diff:.95,
      seed:4,laps:1,format:j.format(p),grid:p.featureGrid});
    const field=r.cars.slice().sort((a,b)=>Number(b.player)-Number(a.player));
    field.forEach((k,i)=>{k.finished=true;k.lap=2;k.finishT=120+i;k.bestLap=80+i;});
    assert(j.record(p,r));check(p);
  }
  assert(p.market.press.items.some(a=>a.series===series&&a.mine&&a.k==='eligible'));
  assert(p.market.press.items.some(a=>a.series==='f1'&&a.section==='Tech'));
  const seat=j.choices(p).find(o=>o.series!==series&&!o.reserve);
  assert(j.takeSeat(p,seat.key));check(p);
  assert.equal(p.market.press.items.find(a=>a.k==='step').data.who,p.name);
}
const missing=Object.keys(source.stories).filter(k=>!seen.has(k));
if(!process.env.SAVES&&!process.env.YEARS)assert.deepEqual(missing,[]);
console.log('Verified',totalHeads,'headlines,',seen.size,'story types. Largest archive',maxSize,'characters.');
console.log('Outcomes',Array.from(verdicts));
if(missing.length)console.log('Outside sample',missing);
