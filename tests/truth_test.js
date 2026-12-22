// From the repo root: node tests/truth_test.js        SAVES=60 for a longer look (FROM=60 for other careers), SHOW=1 to list how often each claim came up
// Does what people say match what happened? Careers in all four series are played with random results. After every round each
// line on the desk, in every possible conversation, in the news and in the contract talks is read, and every line that states
// a fact is compared with the results themselves. The facts are worked out here from the race results, not taken from the
// code that chose the line.
const fs=require('node:fs'),assert=require('node:assert/strict');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const W=new Function(fs.readFileSync('politics-copy.js','utf8')+';return politicsCopy')();
const paper=new Function(fs.readFileSync('news-copy.js','utf8')+';return createPaddockCopy()')();
const sims=Object.fromEntries(['f1','f2','f3','kart'].map(s=>[s,make(null,s)]));
const copy=x=>JSON.parse(JSON.stringify(x)),last=W.last;
const words={no:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
const num=s=>words[String(s).toLowerCase()]??+s;
const noise=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

// ---------- What really happened, straight from the results ----------
const row=(e,name)=>e?.rows.find(r=>r.name===name);
const points=(C,name)=>C.results.reduce((n,e)=>n+(row(e,name)?.points||0),0);
const ahead=(e,a,b)=>{const x=row(e,a),y=row(e,b);return x?.pos&&y?.pos?Math.sign(y.pos-x.pos):0;};
function streak(C,a,b) {
  let n=0;
  for(const e of C.results.slice().reverse()){
    const x=row(e,a),y=row(e,b);
    if(!x||!y||x.team!==y.team||!x.pos!==!y.pos)break;
    if(!x.pos)continue;
    if(x.pos>y.pos)break;n++;
  }
  return n;
}
// Over the last n starts: [ahead of the other car, behind it], when both finished
const often=s=>s==='once'?1:s==='twice'?2:s?parseInt(s,10):0;
function duels(C,name,n) {
  let w=0,l=0;
  for(const e of C.results.filter(e=>row(e,name)).slice(-n)) {
    const a=row(e,name),b=e.rows.find(r=>r.team===a.team&&r!==a);
    if(a.pos&&b?.pos)a.pos<b.pos?w++:l++;
  }
  return [w,l];
}
const dry=(C,name)=>{let n=0;for(const e of C.results.slice().reverse()){const r=row(e,name);if(!r)continue;if(r.points)break;n++;}return n;};
const table=C=>Object.values(C.results.flatMap(e=>e.rows).reduce((m,r)=>((m[r.name]||={name:r.name,points:0}).points+=r.points,m),{})).sort((a,b)=>b.points-a.points);

// ---------- The claims ----------
// [what the line says, what has to be true]. x: {C, sim, e, me (your row), who (the driver it is about), other, mates, lean}
const fired={};
function claims(list,text,x,where) {
  for(const [re,test] of list) {
    const m=re.exec(text);if(!m)continue;
    fired[re.source]=(fired[re.source]||0)+1;
    assert(test(m,x),where+'\n  says: '+text+'\n  about: '+x.who+' / '+x.other+', points '+points(x.C,x.who)+' / '+(x.other?points(x.C,x.other):'-')+', garage '+x.lean+', team-mates now '+x.mates.join(', ')+', in the race '+x.e.rows.filter(r=>r.team===x.C.team).map(r=>r.name).join(', '));
  }
}
const mateOf=(x,name)=>x.mates.find(m=>last(m)===name)||x.other;
const best=x=>Math.max(...x.mates.map(m=>points(x.C,m)));
const talk=[
  [/Parts go where the points are\. (.+) has (\d+), you have (\d+)/,(m,x)=>+m[2]>+m[3]&&points(x.C,mateOf(x,m[1]))===+m[2]&&points(x.C,x.who)===+m[3]],
  [/You have the points, (\d+) to (\d+)/,(m,x)=>+m[1]>+m[2]&&points(x.C,x.who)===+m[1]&&best(x)===+m[2]],
  [/nothing between you and .+ on points/,(m,x)=>points(x.C,x.who)===best(x)],
  [/already leans your way, and you have the points/,(m,x)=>x.lean>=13&&points(x.C,x.who)>best(x)],
  [/The next one is promised to (.+)\. I don’t go back/,(m,x)=>x.sim.career.politics.vow(x.C,x.grid.find(d=>d.name===mateOf(x,m[1])),'upgrade')||x.sim.career.politics.vow(x.C,x.grid.find(d=>d.name===mateOf(x,m[1])),'parts')],
  [/On points you’re ahead, (\d+) to (\d+)/,(m,x)=>+m[1]>+m[2]&&points(x.C,x.who)===+m[1]&&best(x)===+m[2]],
  [/On points, (.+) is ahead, (\d+) to (\d+)/,(m,x)=>+m[2]>+m[3]&&points(x.C,mateOf(x,m[1]))===+m[2]&&points(x.C,x.who)===+m[3]],
  [/^“You’re level\./,(m,x)=>points(x.C,x.who)===best(x)&&Math.abs(x.lean)<15],
  [/I know you have more points/,(m,x)=>points(x.C,x.who)>best(x)],
  [/(.+) has more points, so don’t/,(m,x)=>points(x.C,x.who)<best(x)],
  [/You’re the one we build around/,(m,x)=>x.lean>=37],
  [/comes first\. I won’t pretend/,(m,x)=>x.lean<=-37],
  [/lost in the last sector/,(m,x)=>ahead(x.e,x.who,x.other)>0],
  [/Enjoy it while it lasts/,(m,x)=>row(x.e,x.other)?.pos&&ahead(x.e,x.who,x.other)<=0],
  [/proper drive last time/,(m,x)=>{const r=row(x.e,x.other);return r?.pos&&(r.pos<=3||r.grid-r.pos>=3||ahead(x.e,x.other,x.who)>0);}],
  [/was perfect last time/,(m,x)=>x.me?.pos&&(x.me.pos<=3||x.me.grid-x.me.pos>=3||x.me.points>0&&x.me.pos<=x.me.grid)],
  [/more with the strategy last time/,(m,x)=>x.me&&x.me.pos!==1],
];
const press=[
  [/^You have beaten (.+?) (\w+) times in a row/,(m,x)=>streak(x.C,x.who,x.other)===num(m[2])],
  [/^(\w+) in a row over/,(m,x)=>streak(x.C,x.who,x.other)===num(m[1])],
  [/finished ahead of you (\w+) times in a row/,(m,x)=>streak(x.C,x.other,x.who)===num(m[1])],
  [/^That is (\w+) in a row to/,(m,x)=>streak(x.C,x.other,x.who)===num(m[1])],
  [/the team is built around you|looks built around you/,(m,x)=>x.lean>=37],
  [/garage seems to lean your way/,(m,x)=>x.lean>=15],
  [/seems to get the better of the garage/,(m,x)=>x.lean<=-15],
  [/^You won today|^A win\. What/,(m,x)=>x.me.pos===1&&x.C.results.filter(e=>row(e,x.who)?.pos===1).length===1],
  [/^That is win number (\d+)/,(m,x)=>x.me.pos===1&&x.C.results.filter(e=>row(e,x.who)?.pos===1).length===+m[1]],
  [/^Another win/,(m,x)=>x.me.pos===1&&x.C.results.filter(e=>row(e,x.who)?.pos===1).length>1],
  [/^P(\d+) today/,(m,x)=>x.me.pos===+m[1]&&+m[1]<=3],
  [/^Not the race you wanted|^Your race ended early/,(m,x)=>x.me.out],
  [/^You lead (.+) by (\d+) points?/,(m,x)=>points(x.C,x.who)-points(x.C,x.other)===+m[2]&&table(x.C)[0].points===points(x.C,x.who)],
  [/^(\d+) points? clear of/,(m,x)=>points(x.C,x.who)-points(x.C,x.other)===+m[1]],
  [/^(\d+) points? behind/,(m,x)=>points(x.C,x.other)-points(x.C,x.who)===+m[1]],
  [/ is (\d+) points? ahead\. Do you believe/,(m,x)=>points(x.C,x.other)-points(x.C,x.who)===+m[1]],
  [/level on points/,(m,x)=>points(x.C,x.other)===points(x.C,x.who)],
  [/^(\w+) races without a point/,(m,x)=>dry(x.C,x.who)===num(m[1])],
  [/^Another weekend without points/,(m,x)=>!x.me.points&&dry(x.C,x.who)>1],
  [/had the new parts this weekend|one set of new parts/,(m,x)=>x.C.series==='f1'],
  [/^You let (.+) through|moved you aside/,(m,x)=>x.e.orders.some(o=>o.from==='you'&&o.k==='swap'&&o.end!=='refused')],
  [/told to stay behind .+ and you did|hold station behind (.+)\. Are you happy/,(m,x)=>x.e.orders.some(o=>o.from==='you'&&o.k==='hold'&&o.end!=='refused')],
  [/and you didn’t\. Why|We all heard the call\. You stayed/,(m,x)=>x.e.orders.some(o=>o.from==='you'&&o.k==='swap'&&o.end==='refused')],
  [/you went for the place|You raced anyway/,(m,x)=>x.e.orders.some(o=>o.from==='you'&&o.k==='hold'&&o.end==='refused')],
  [/^One race down/,(m,x)=>x.C.round===1],
  [/one of the best cars on the grid/,(m,x)=>x.C.series==='f1'&&x.e.order.indexOf(x.C.team)<=3],
  [/^A quiet weekend|^Not many headlines/,(m,x)=>x.me.pos>3&&!x.e.clashes.some(c=>[c.by,c.on].includes('you'))],
];
const news=[
  [/gained (\d+) positions/,(m,x)=>x.row.grid-x.row.pos===+m[1]],
  [/puts (\d+) points? on the board for this race/,(m,x)=>x.row.points===+m[1]&&+m[1]>0],
  [/not enough for points|There were no points for it/,(m,x)=>x.row.points===0],
  [/still brought in (\d+) point/,(m,x)=>x.row.points===+m[1]&&+m[1]>0],
  [/out of reach|way into the points/,(m,x)=>points(x.C,x.who)===0],
  [/finished behind the other car (once|twice|\d+ times) in the last (\d+) races(?:, and ahead of it (once|twice|\d+ times))?/,(m,x)=>{const [w,l]=duels(x.C,x.who,+m[2]);return l===often(m[1])&&w===often(m[3]);}],
  [/finished ahead of the other car (once|twice|\d+ times) in the last (\d+) races(?:, and behind it (once|twice|\d+ times))?/,(m,x)=>{const [w,l]=duels(x.C,x.who,+m[2]);return w===often(m[1])&&l===often(m[3]);}],
  [/sets the standard as|to beat (.+)\.$/,(m,x)=>x.a.k!=='risk'||x.a.data.lost>x.a.data.won],
  [/points explain some of it, (\d+) to (\d+)/,(m,x)=>+m[1]>+m[2]&&points(x.C,x.who)===+m[1]&&points(x.C,x.other)===+m[2]],
  [/has scored more points this season, (\d+) to (\d+)/,(m,x)=>+m[1]>+m[2]&&points(x.C,x.other)===+m[1]&&points(x.C,x.who)===+m[2]],
  [/same grid spot|finished where we started/,(m,x)=>x.row.grid===x.row.pos],
  [/loved that climb|charge from P|counting places on my fingers/,(m,x)=>x.row.grid-x.row.pos>=3],
  [/Where did the places go|Supporters want answers/,(m,x)=>x.row.pos-x.row.grid>=3],
  [/without a fuss|plays the team game/,(m,x)=>x.order&&x.order.end==='done'&&!x.order.asked],
  [/“No” on the/,(m,x)=>x.order&&x.order.end==='refused'],
  [/New parts, strategy calls/,(m,x)=>x.a.data.series==='F1'],
  [/faces fresh competition|looks beyond|has competition from the junior/,(m,x)=>!x.grid.find(d=>d.name===x.other)?.retiring],
];
const contract=[
  [/^Your seat is under review\. Beat/,(m,x)=>x.r.losses>=x.r.wins],
  [/ahead of your team-mate/,(m,x)=>x.r.wins>=x.r.losses],
  [/^You are beating your team-mate/,(m,x)=>x.r.wins>x.r.losses],
  [/^(\d+) defeats? against the other car in (\d+)/,(m,x)=>+m[1]===x.r.losses&&+m[1]>x.r.wins],
];

// ---------- Playing ----------
const seen=new Set(),said={};let lines=0;
function read(sim,C,e,deep) {
  const car=sim.career,POL=car.politics,M=car.market,s=C.series,grid=s==='f1'?M.grid(C):car.roster(C),who=C.name,c=POL.circle(C);
  if(!c)return;
  const has={pits:!sim.SERIES.noPits,parts:s==='f1',kart:s==='kart'},base={boss:c.boss.name,mate:c.place.mate,team:sim.TEAMS.find(t=>t.id===C.team).name,...has};
  const x={C,sim,e,grid,who,me:row(e,who),mates:grid.filter(d=>d.team===C.team&&d.name!==who).map(d=>d.name),lean:c.place.lean};
  // the desk
  for(const q of POL.desk(C)) {
    if(q.k==='press'&&q.round===C.round) {
      const d=W.decision(q,{...base,claim:POL.claim(C,q.x)});lines++;
      claims(press,d.title,{...x,other:q.x.name},'question '+q.x.q);
      if(car.done(C))assert(!q.options.includes('pledge'),'no promise about the next race after the last one');
      const hit=e.clashes.find(c=>c.on==='you'&&!c.even);
      if(q.x.q==='out'&&hit)assert(!q.options.includes('own'),'nobody taken out by '+hit.by+' says it was their own fault');
      if(q.x.q==='car'&&s!=='f1')assert(!q.options.includes('blame'),'the car is the same for everybody');
    }
    if(q.k==='promise'){const t=W.decision(q,base).text;lines++;assert(!/undefined|\{/.test(t),t);
      if(/It is P(\d+)/.test(t))assert.equal(+/It is P(\d+)/.exec(t)[1],q.x.at);
      if(/latest new part went to|is on .+’s car|has the latest one/.test(t)){const p=C.market.politics.parts[C.team];assert(p&&p.second==='you',t+' '+JSON.stringify(p));}}
  }
  // the garage, on the screen
  const [head,body]=W.garage(c.place.lean,last(c.place.mate),has);lines++;
  if(s!=='f1')assert(!/new parts/.test(body),s+': '+body);
  if(s==='kart')assert(!/pit stop|move over/.test(body),s+': '+body);
  if(/^The garage (works|leans your)/.test(head))assert(x.lean>=13,head);
  assert.equal(c.left>0&&c.over,car.done(C));
  // every conversation that is open, with everybody close and two others
  if(deep)for(const p of [c.boss,c.crew,...c.mates,...grid.filter(d=>d.team!==C.team).slice(C.round%7,C.round%7+2)]) {
    const topics=p.topics||POL.topics(C,p.id),scene=p.scene||c.mates.find(m=>m.id===p.id)?.scene||c.drivers?.find(d=>d.id===p.id)?.scene;
    for(const t of topics) {
      const f={...base,other:p.name,name:last(p.name),scene},y={...x,other:p.name};
      if(t.why){
        if(/leans your way/.test(t.why))assert(x.lean>=13,t.why);
        if(/level terms/.test(t.why))assert(Math.abs(x.lean)<=15,t.why);
        if(/before the next race/.test(t.why))assert(!car.done(C),t.why);
        if(/won the last race/.test(t.why))assert.equal(x.me.pos,1);
        continue;
      }
      claims(talk,W.topic(t.k,f).line,y,'line '+t.k);lines++;
      const K=copy(C),a=POL.talk(K,p.id,t.k);assert(a,t.k);
      const text=W.reply(t.k,a.result,f);lines++;seen.add(t.k+(a.result.ok===false?' no '+(a.result.why||''):''));
      assert(!/undefined|\{|null|NaN/.test(text),t.k+': '+text);
      claims(talk,text,y,'reply '+t.k);
      if(t.k==='parts'&&!a.result.ok&&points(C,who)>best(x))assert(!/Parts go where/.test(text),text);
    }
  }
  // going to see the principal: a new promise is new, and a stood-by one is not
  for(const q of POL.desk(C).filter(q=>q.options.includes('private'))) {
    const K=copy(C),open=()=>POL.promises(K).yours.filter(v=>v.state==='open').length,n=open(),a=POL.answer(K,q.id,'private'),t=W.outcome(a.q,'private',a.result,base);
    assert.equal(open()-n,/new promise/.test(t)?1:0,t);lines++;
  }
  for(const q of POL.desk(C).filter(q=>q.options.includes('explore'))) {
    const K=copy(C),n=C.market.offers.length,a=POL.answer(K,q.id,'explore'),t=W.outcome(a.q,'explore',a.result,base);lines++;
    assert.equal(K.market.offers.length>n,/made an offer/.test(t),t);
    if(/still on the table/.test(t))assert(n>0);if(/already signed/.test(t))assert(K.market.signed.some(z=>z?.id==='you'));
    if(/Nobody has a seat/.test(t))assert(!K.market.offers.length&&s==='f1');
  }
  // the news about this round, in the series that just raced
  for(const a of C.market.press.items.filter(a=>a.round===C.round&&a.year===M.year(C)&&!read.done.has(a.id))) {
    read.done.add(a.id);
    const w=paper.write(a),text=[w.title,w.lead,w.text,w.reply||''].join('\n'),d=a.data;lines++;
    if(d.series!==(s==='kart'?'Karting':s.toUpperCase()))continue;
    const r=row(e,d.who),id=grid.find(g=>g.name===d.who)?.id;
    claims(news,text,{...x,a,who:d.who,other:d.other,row:r,order:e.orders.find(o=>o.from===id)},'news '+a.k);
  }
  // contract talks
  if(s==='f1'&&!C.market.reserve) {
    const r=M.review(C,C.driver);
    for(const t of sim.TEAMS){const z=M.assessment(C,t);lines++;said[z.message.replace(/[A-Z][a-z]+ [A-Z][\w’'-]+/g,'X')]=(said[z.message.replace(/[A-Z][a-z]+ [A-Z][\w’'-]+/g,'X')]||0)+1;claims(contract,z.message,{...x,r},'talks '+t.id);
      if(/^They want six starts/.test(z.message))assert(r.n<6);if(/needs 1 more/.test(z.message))assert(/start |test /.test(z.message));}
    if(r.n)claims(contract,M.pressureNote(r),{...x,r},'pressure');
  }
}
// One Formula 1 round. The pit walls and the contacts come from the same code that runs the races nobody drives.
function f1Round(sim,C,rnd,form) {
  // you are as quick as the other car, plus or minus your form
  const M=sim.career.market,all=M.grid(C),order=C.market.order,mate=all.find(d=>d.team===C.team&&d.id!=='you');
  const skill=d=>((d.id==='you'?mate.overall:d.overall)-80)*.4-order.indexOf(d.team)*1.4+(d.id==='you'?form:0);
  const list=all.map(d=>({d,q:skill(d)+rnd()*9})).sort((a,b)=>b.q-a.q);list.forEach((a,i)=>{a.grid=i+1;a.run=skill(a.d)+rnd()*12;});
  list.sort((a,b)=>b.run-a.run);
  const staged=sim.career.politics.stage(C,list),out=new Set(list.filter(()=>rnd()<.09).map(x=>x.d.id));
  for(const o of staged.orders)if(o.from==='you')o.reply=o.end==='refused'?rnd()<.3?'obey':'ignore':'obey';
  for(const c of staged.clashes)if(out.has(c.by)||out.has(c.on))c.out=true;
  const run=list.filter(x=>!out.has(x.d.id)).concat(list.filter(x=>out.has(x.d.id)));
  const rows=run.map(({d,grid},i)=>({name:d.name,team:d.team,player:d.id==='you',grid,pos:out.has(d.id)?0:i+1,out:out.has(d.id),
    points:out.has(d.id)?0:sim.career.POINTS[i]||0,laps:3,best:80+i*.1,time:out.has(d.id)?null:300+i*2,pen:0,l1:i+1}));
  const e={season:C.season,round:C.round,track:sim.career.trackOf(C),order:order.slice(),rows,laps:3,...staged};
  C.results.push(e);C.round++;sim.career.rate(C,e);M.finishRound(C,e);
  return e;
}
const saves=+(process.env.SAVES||14),from=+(process.env.FROM||0),t0=Date.now();
for(let seed=from;seed<from+saves;seed++) {
  const sim=sims.f1,car=sim.career,rnd=noise(900+seed),team=sim.TEAMS[seed%sim.TEAMS.length].id;
  let C=car.create(team,seed%2,3,{name:'Robin Storm',nation:'Britain',num:77,academy:'independent',developmentSeed:40+seed});
  if(seed%2)C.driver.deal.end=2029;
  read.done=new Set();
  for(let y=0;y<2&&!C.market.reserve;y++) {
    const form=[-5,0,5,2][(seed+y)%4];
    while(!car.done(C)&&!C.market.reserve) {
      // now and then a garage changes its mind, whatever the points say
      if(rnd()<.14)car.politics.shift(C,C.driver,(rnd()-.5)*130);
      const e=f1Round(sim,C,rnd,form);read(sim,C,e,(C.round+seed)%3===0||car.done(C));
      for(const q of car.politics.desk(C).slice())if(rnd()<.8)car.politics.answer(C,q.id,q.options[Math.floor(rnd()*q.options.length)]);
      const c=car.politics.circle(C),open=c&&[c.boss,...c.mates].flatMap(p=>p.topics.filter(t=>!t.why&&!['status','release','future'].includes(t.k)).map(t=>[p.id,t.k]));
      if(open?.length&&rnd()<.6)car.politics.talk(C,...open[Math.floor(rnd()*open.length)]);
    }
    if(!car.nextSeason(C))break;
  }
}
for(const s of ['f2','f3','kart'])for(let seed=from;seed<from+Math.ceil(saves/5);seed++) {
  const sim=sims[s],car=sim.career,rnd=noise(70+seed),name='Robin Storm',{seats}=car.offers(name,'Britain','redbulb'),seat=seats[seed%seats.length];
  const C=car.create(seat.team,seat.seat,3,{name,nation:'Britain',num:78,academy:'redbulb',developmentSeed:77+seed});
  read.done=new Set();
  while(!car.done(C)) {
    const roster=car.roster(C),grid=roster.map((p,i)=>i).filter(i=>roster[i]!==C.driver).sort(()=>rnd()-.5);grid.splice(Math.floor(rnd()*8),0,-1);
    const R=sim.createRace({mode:'race',team:C.team,seat:C.seat,opp:roster.length-1,seed:71+C.round,laps:car.laps(C),format:car.format(C),roster,grid:C.featureGrid||grid});
    const at=new Map(R.cars.map(c=>[c,rnd()*12+grid.indexOf(c.player?-1:c.di)*.6-(c.player?[0,5,-5][seed%3]:0)]));
    R.cars.slice().sort((a,b)=>at.get(a)-at.get(b)).forEach((p,i)=>{
      if(rnd()<.08){p.out=true;p.why='Engine';p.finished=false;return;}
      p.out=false;p.finished=true;p.lap=R.laps+1;p.bestLap=70+i*.1;p.finishT=220+i*.9;});
    assert(car.record(C,R));const e=C.results.at(-1);e.clashes||=[];e.orders||=[];
    read(sim,C,e,(C.round+seed)%3===0);
    for(const q of car.politics.desk(C).slice())if(rnd()<.8)car.politics.answer(C,q.id,q.options[Math.floor(rnd()*q.options.length)]);
  }
}

// ---------- News that is rare ----------
// Every story in every version, from facts chosen here. A story from an older save knows less, and must still read properly.
{
  const write=(k,data)=>Array.from({length:60},(_,v)=>paper.write({id:v+1,k,v,section:'Paddock',type:'Report',data})).map(w=>[w.title,w.lead,w.text,w.reply||''].join('\n'));
  const base={who:'Robin Storm',other:'Max Verstoppen',team:'Haaz',boss:'Ayao Komatsoo',series:'F1',year:2027,track:'Monzza',n:6,places:1,now:60,old:50};
  const never=(k,data,re)=>{for(const t of write(k,{...base,...data}))assert(!re.test(t),k+': '+t);};
  const some=(k,data,re)=>assert(write(k,{...base,...data}).some(t=>re.test(t)),k+' '+re);
  never('numberOne',{points:12,theirs:40,cars:2},/explain some of it/);some('numberOne',{points:12,theirs:40,cars:2},/more points this season, 40 to 12/);
  never('numberOne',{points:40,theirs:12,cars:2},/more points this season/);some('numberOne',{points:40,theirs:12,cars:2},/explain some of it, 40 to 12/);
  never('numberOne',{points:4,theirs:0,cars:3,series:'Karting'},/new parts|both cars/i);never('numberOne',{points:4,theirs:0,series:'F2'},/new parts/i);
  const still=/same grid spot|finished where we started/;
  never('fansPodium',{grid:2,pos:3},still);some('fansPodium',{grid:3,pos:3},still);
  never('fansGain',{grid:6,pos:5},/loved that climb|charge from|counting places|season highlights/);some('fansGain',{grid:16,pos:5},/loved that climb/);
  never('fansLoss',{grid:5,pos:6},/Hard questions|Where did the places go|better explanation/);some('fansLoss',{grid:3,pos:12},/Hard questions/);
  never('orderObeyed',{reason:'title',late:true,terms:false},/without a fuss|team game/);never('orderDefied',{reason:'title',said:true,flat:false},/“No” on the/);
  never('risk',{n:6,won:4,lost:2,points:9},/beat Max|sets the standard/);never('callup',{vacant:true,rank:2,age:20,reason:'Form'},/competition|looks beyond/);
  const keys={quoteDemand:{ok:true},numberOne:{},orderObeyed:{reason:'pace'},orderDefied:{reason:'pace'},fansGain:{grid:9,pos:4},fansLoss:{grid:4,pos:9},fansPodium:{grid:2,pos:3},risk:{n:6,lost:4,points:3},quoteBlame:{},exitClause:{at:7,goal:5}};
  for(const [k,data] of Object.entries(keys))for(const t of write(k,{...base,...data}))assert(!/undefined|NaN|\[\w+\]/.test(t.replace(/\bnull\b/g,'')),k+' from an older save: '+t);
}
// A promise of points is kept by scoring points. The F2 sprint pays the top eight only.
{
  const sim=sims.f2,car=sim.career,POL=car.politics,name='Robin Storm',seat=car.offers(name,'Britain','redbulb').seats[0];
  const C=car.create(seat.team,seat.seat,3,{name,nation:'Britain',num:78,academy:'redbulb',developmentSeed:5});
  const race=place=>{
    const roster=car.roster(C),grid=roster.map((p,i)=>i).filter(i=>roster[i]!==C.driver);grid.splice(place-1,0,-1);
    const R=sim.createRace({mode:'race',team:C.team,seat:C.seat,opp:roster.length-1,seed:3+C.round,laps:car.laps(C),format:car.format(C),roster,grid});
    grid.map(i=>R.cars.find(c=>i<0?c.player:!c.player&&c.di===i)).forEach((p,i)=>{p.out=false;p.finished=true;p.lap=R.laps+1;p.bestLap=70+i*.1;p.finishT=220+i*.9;});
    assert(car.record(C,R));return row(C.results.at(-1),name);
  };
  let tried=0;
  while(!car.done(C)&&tried<3) {
    race(12);
    if(car.done(C)||car.format(C)!=='sprint')continue;
    const p=C.market.politics;p.claims.push({by:'you',k:'points',of:null,round:C.round,year:car.market.year(C),s:'f2'});
    const r=race(9),n=p.log.find(n=>n.k.startsWith('claim'));tried++;
    assert.equal(r.pos,9);assert.equal(r.points,0);assert.equal(n?.k,'claimMissed','ninth in a sprint scores nothing');
  }
  assert(tried>0);
}

// ---------- The case that started this ----------
// Three rounds into a season at Haaz you have all twelve of the team's points, and you ask for the next new part.
{
  const sim=sims.f1,car=sim.career,M=car.market,POL=car.politics,said=new Set(),reasons=new Set();
  // the same three races with the points shared out differently, and a garage that prefers one of you or neither
  const strict=sim.TEAMS.find(t=>POL.office(t.id).fair<60).id;
  const career=(seed,yours,theirs,team='haaz')=>{
    const C=car.create(team,1,3,{name:'Robin Storm',nation:'Britain',num:77,academy:'independent',developmentSeed:seed}),mate=M.grid(C).find(d=>d.team===team&&d.id!=='you');
    for(const [mine,other] of [[4,15],[10,17],[11,18]]) {
      const rest=M.grid(C).filter(d=>d.team!==team),list=[];
      for(let i=1;i<=22;i++)list.push(i===mine?C.driver:i===other?mate:rest.shift());
      const rows=list.map((d,i)=>({name:d.name,team:d.team,player:d===C.driver,pos:i+1,grid:i+1,points:d.team!==team?car.POINTS[i]||0:mine!==4?0:d===mate?theirs:yours,laps:3,best:80+i*.1,time:300+i*2,pen:0,out:false,l1:i+1}));
      const e={season:C.season,round:C.round,track:car.trackOf(C),order:C.market.order,rows,laps:3};
      C.results.push(e);C.round++;car.rate(C,e);M.finishRound(C,e);
    }
    return {C,mate};
  };
  for(let seed=0;seed<150;seed++)for(const [yours,theirs] of [[12,0],[0,12],[6,6]]) {
    const {C,mate}=career(seed,yours,theirs,seed%2?strict:'haaz');
    if(seed%7===0)POL.nudge(C,'boss/'+C.team,'you',-40);
    POL.shift(C,C.driver,[-70,0,0,45,85][seed%5]);
    const c=POL.circle(C),x={C,sim,e:C.results.at(-1),grid:M.grid(C),who:C.name,other:c.boss.name,mates:[mate.name],lean:c.place.lean},f={boss:c.boss.name,mate:mate.name,team:'Haaz'};
    const t=c.boss.topics.find(t=>t.k==='parts');
    for(const k of ['status',...(t.why?[]:['parts'])]) {
      const r=POL.talk(copy(C),c.boss.id,k).result,text=W.reply(k,r,f);
      claims(talk,text,x,'reply '+k);if(r.why)reasons.add(r.why);
    }
  }
  assert.deepEqual([...reasons].sort(),Object.keys(W.refusals).sort(),'every reason to refuse, and each one true');
  for(let seed=0;seed<60;seed++) {
    const {C,mate}=career(seed,12,0);
    const c=POL.circle(C),t=c.boss.topics.find(t=>t.k==='parts');
    if(t.why)continue;
    const a=POL.talk(C,c.boss.id,'parts'),text=W.reply('parts',a.result,{boss:c.boss.name,mate:mate.name,team:'Haaz'});
    said.add(text);
    assert(!/Parts go where the points are|nothing between you/.test(text),text);
    if(a.result.why==='fair'||a.result.why==='open')assert(/12 to 0/.test(text),text);
    const now=W.reply('status',POL.talk(C,c.boss.id,'status').result,{boss:c.boss.name,mate:mate.name,team:'Haaz'});
    assert(!/“You’re level\./.test(now),now);
  }
  assert(said.size>=2,'yes to some, and no with the true reason to others');
  // a number on the screen and the word next to it belong together
  for(const [f,at] of [[W.trust,[34,48,62,82]],[W.bond,[30,44,58,76]],[W.rivalry,[20,40,60,80]],[W.wordLabel,[45,62,80]]])for(const v of at){assert.equal(f(v-.4),f(v));assert.notEqual(f(v-.6),f(v));}
  if(process.env.SHOW)console.log([...said].join('\n'));
}

const all=[...talk,...press,...news,...contract].map(c=>c[0].source),never=all.filter(k=>!fired[k]);
if(process.env.SHOW)console.log(said,Object.fromEntries(Object.entries(fired).sort((a,b)=>b[1]-a[1])),'\nnever:',never,'\n',[...seen].sort().join(' | '));
assert(never.length<=(saves>=14?14:99),'claims this run never met: '+never.join('  '));
console.log('Truth passed. '+lines+' lines read, '+Object.values(fired).reduce((a,b)=>a+b,0)+' statements of fact compared with the results, '+(all.length-never.length)+' of '+all.length+' kinds met, in '+((Date.now()-t0)/1000).toFixed(1)+' s.');
