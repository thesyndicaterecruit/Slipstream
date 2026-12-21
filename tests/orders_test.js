// From the repo root: node tests/orders_test.js
// Team orders in a live race: the call, your three answers, the deal that the place comes back, the second call when it has
// to, holding station, first call on pit stops, what the other garages do, and that a race without a brief has none of it.
const fs=require('node:fs'),assert=require('node:assert/strict');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const sim=make(null,'f1'),car=sim.career,POL=car.politics,copy=x=>JSON.parse(JSON.stringify(x));
const t0=Date.now(),track='ridgeway';
sim.setTrack(track);
function begin(seed=1,laps=4) {
  const C=car.create('ferrarei',0,laps,{name:'Robin Storm',nation:'Britain',num:77,academy:'independent',developmentSeed:500+seed});
  C.driver.deal.end=2036;return C;
}
const honest={pro:98,ego:10,loy:95,faith:90},proud={pro:20,ego:99,loy:20,faith:30};
// A race for a few cars, so that a scenario takes seconds. You are driven by an AI that does what you answered: eases off
// after a yes, and stays behind a team-mate for as long as a deal is open. Stops as soon as `end` says so.
function race(C,{front,brief,laps=3,seed=1,pace={},answer=()=>null,wait=true,cars=front,end=()=>false,on=()=>{},set=()=>{},each=()=>{}}) {
  const roster=car.roster(C),ix=id=>id==='you'?-1:roster.findIndex(d=>d.id===id),lead=front.map(ix),me=roster.indexOf(C.driver);
  const given=copy(brief),R=sim.createRace({mode:'race',team:C.team,seat:C.seat,opp:21,laps,diff:.95,auto:true,assist:{abs:true,tc:true,steer:true},damage:1,stewards:1,
    seed:9000+seed,roster,grid:lead.concat(roster.map((d,i)=>i).filter(i=>i!==me&&!lead.includes(i))),weather:'dry',politics:brief,strategy:{start:'M',stops:[]}});
  const c=R.player,by=Object.fromEntries(R.cars.map(x=>[x.driver.id,x])),log=[],all=R.cars;
  c.ai={...R.cars.find(x=>x.ai&&x.team===c.team).ai};c.ai.off=c.ai.tOff=c.lat-sim.T.off[c.idx];
  R.cars=R.cars.filter(x=>cars.includes(x.driver.id));
  R.wall.garages=R.wall.garages.filter(g=>g.cars.every(x=>R.cars.includes(x)));
  for(const [id,k] of Object.entries(pace))by[id].ai.skill*=k;
  const own=c.ai.skill;
  for(const x of R.cars){x.pit.compound='M';x.pit.plan=[];x.pit.call=false;}
  set(R,by);
  const order=()=>R.cars.slice().sort((a,b)=>sim.total(b)-sim.total(a)).map(x=>x.driver.id);
  const ahead=(a,b)=>sim.total(by[a])>sim.total(by[b]);
  let stop=false;
  for(let t=0;t<900&&!stop;t+=sim.H) {
    sim.update(R,sim.H);
    for(const e of R.events.splice(0))if(e.type==='order') {
      const o=e.order,x={what:e.what,k:o.k,from:o.from.driver.id,to:o.to.driver.id,t:R.t,back:o.back,why:o.why,deal:o.deal,order:order()};
      log.push(x);on(x,o,R,by);
      if(e.what==='call'&&o.from===c){const a=answer(o,R);if(a)assert(sim.orderReply(R,o.id,a),a);}
      if(end(x,o))stop=true;
    }
    if(c.yld)c.yld.ease=.84;
    each(R);
    const g=R.wall.garages.find(g=>g.id===C.team),deal=g?.deal;
    if(!g?.order&&wait){const mine=deal&&deal.from===c;c.mind=mine?deal.to:null;c.ai.skill=own*(mine?.985:1);}
    if(R.cars.every(x=>x.finished||x.out))break;
  }
  assert.deepEqual(given,copy(brief),'a race never writes to its brief');
  return {R,log,ahead,by,all,said:log.map(x=>x.k+' '+x.what).join(', '),report:()=>sim.wallReport(R)};
}
// a garage where the call is certain: the other car has a title to win
function brief(C,{want='lec',mate=honest,me={}}={}) {
  const b=POL.brief(C),other=want==='lec'?'you':'lec';
  b.drivers[want].stake=.9;b.drivers[other].stake=0;b.teams.ferrarei.lean={[want]:30,[other]:-30};b.heat={};
  Object.assign(b.drivers.lec,mate);Object.assign(b.drivers.you,me);
  return b;
}

// ---------- The deal ----------
// You are second, the team-mate is third and fighting for the title. They may go by, and give the place back if they cannot
// catch the car in front. It is quicker, so they cannot.
const C=begin(),front=['ver','you','lec'];
{
  const kept=race(C,{front,brief:brief(C),pace:{ver:1.06},answer:()=>'obey',end:x=>x.k==='return'&&['done','late','refused','void'].includes(x.what)});
  assert.match(kept.said,/^swap call, swap obey, swap done, return call, return obey, return (done|late)$/);
  const [call,,done,back,,last]=kept.log;
  assert(call.why==='title'&&call.deal==='back'&&call.order.join()==='ver,you,lec',JSON.stringify(call));
  assert.equal(done.order.join(),'ver,lec,you');assert.equal(back.from,'lec');assert.equal(last.order.join(),'ver,you,lec','and there is your place back');
  assert(done.t-call.t<25&&back.t>done.t+20);
  const [o,...more]=kept.report();
  assert.equal(more.length,0);
  assert.deepEqual([o.k,o.from,o.to,o.end,o.back,o.reply,o.tgt,o.why],['swap','you','lec','done','given','obey','ver','title']);
}
{
  // The same, with a team-mate who keeps it. This is the story you find on your desk after the race.
  const K=copy(C);K.round=8;K.results=[];
  const lost=race(C,{front,brief:brief(C,{mate:proud}),pace:{ver:1.06},answer:()=>'obey',end:x=>x.k==='return'&&x.what==='refused'});
  assert.match(lost.said,/^swap call, swap obey, swap done, return call, return ignore, return refused$/);
  assert.equal(lost.log.at(-1).order.join(),'ver,lec,you');
  // bring the cars home and hand the race to the career
  const R=lost.R;for(const x of R.cars){x.finished=true;x.lap=R.laps+1;x.finishT=400-sim.total(x)/60;x.bestLap=80;}
  const e=car.record(K,R),q=POL.desk(K).find(q=>q.k==='betrayal');
  assert.equal(e.orders[0].back,'refused');assert.deepEqual(copy(e.orders),e.orders);
  assert(q&&q.x.by==='lec'&&q.options.join()==='public,private,accept,explore');
  assert(POL.answer(copy(K),q.id,'public')&&POL.answer(K,q.id,'accept'));
}
{
  // Caught: the place is theirs, and nobody has to do anything. After the swap the car in front loses its pace.
  const slow=(id,k)=>(x,o,R,by)=>{if(x.k==='swap'&&x.what==='done')by[id].ai.skill*=k;};
  const caught=race(C,{front,brief:brief(C),pace:{ver:1.06},on:slow('ver',.8),answer:()=>'obey',end:x=>x.what==='deal'});
  assert.match(caught.said,/swap done, swap deal$/);assert.equal(caught.log.at(-1).back,'caught');assert(caught.ahead('lec','ver'));
  // Taking it back before you are told to is going back on the deal, too
  const early=race(C,{front,brief:brief(C),pace:{ver:1.06},on:slow('lec',.86),wait:false,answer:()=>'obey',end:x=>x.what==='deal'||x.k==='return'});
  assert.equal(early.log.at(-1).back,'snatched',early.said);
}

{
  // Pit stops in between settle nothing. You lead on the road while the team-mate is in the lane, and they lead the car in
  // front while that one is, but the deal waits until everybody has stopped.
  const plan=(x,lap)=>{x.pit.plan=[{lap,compound:'M'}];x.pit.next='M';},seen=new Set();
  const stops=race(C,{front,brief:brief(C),laps:4,pace:{ver:1.06},answer:()=>'obey',set:(R,by)=>{plan(by.lec,2);plan(by.ver,3);plan(by.you,3);},
    each:R=>{const d=R.wall.garages[0].deal;if(d)for(const [k,x] of [['you',d.from],['target',d.target]])if((sim.total(d.to)-sim.total(x))*(k==='you'?1:-1)<-2)seen.add(k);},
    end:x=>x.what==='deal'||x.k==='return'});
  assert(seen.has('you'),'the stops put you ahead for a while');
  assert(stops.R.cars.every(x=>x.pit.history.length===1),'settled only after the last stop: '+stops.said);
  assert.match(stops.said,/^swap call, swap obey, swap done, (return call|swap deal)$/);assert.notEqual(stops.log.at(-1).back,'snatched');
}

// ---------- Saying no, and asking for something ----------
{
  let asked=0;
  const no=race(C,{front,brief:brief(C),pace:{ver:1.06,lec:.97},answer:(o,R)=>{
    const d=R.wall.brief.drivers.you,g=R.wall.brief.teams.ferrarei,was=[d.trust,g.fair];
    const ask=(trust,fair)=>{d.trust=trust;g.fair=fair;o.asked=null;o.granted=false;o.extra=null;const from=R.events.length;assert.equal(sim.orderReply(R,o.id,'ask'),o);asked++;return R.events.splice(from).map(e=>e.what).join();};
    assert.equal(ask(-60,0),'denied');assert(o.asked==='favour'&&!o.extra,'the place back is already on offer');
    assert.equal(ask(150,100),'granted');assert.equal(o.extra,'favour');
    assert.equal(sim.orderReply(R,o.id,'ask'),null,'one condition per call');
    assert.equal(sim.orderReply(R,o.id,'maybe'),null);assert.equal(sim.orderReply(R,999,'obey'),null);
    [d.trust,g.fair]=was;return 'ignore';
  },end:x=>x.k==='swap'&&['refused','passed'].includes(x.what)});
  assert.equal(asked,2);
  assert.match(no.said,/^swap call, swap ignore, swap (refused|passed)$/);
  const [o]=no.report();assert(o.reply==='ignore'&&o.back===null&&['refused','passed'].includes(o.end));
}

// ---------- The other way round ----------
{
  // Your title, your team-mate moves over. You don't catch the car in front, and now it is your turn to give the place back.
  const mine=race(C,{front:['ver','lec','you'],brief:brief(C,{want:'you',me:{trust:-60}}),pace:{ver:1.06},answer:(o,R)=>{
    assert.equal(o.k,'return');
    const from=R.events.length;assert.equal(sim.orderReply(R,o.id,'ask'),o);assert.equal(o.asked,'keep');
    assert.equal(R.events.splice(from)[0].what,'denied');return 'obey';
  },end:x=>x.k==='return'&&['done','late','refused','void'].includes(x.what)});
  assert.match(mine.said,/^swap call, swap obey, swap done, return call, return obey, return done$/);
  assert.equal(mine.log.at(-1).order.join(),'ver,lec,you');assert.equal(mine.report()[0].back,'given');
  // a proud team-mate does not move at all
  const wall=race(C,{front:['ver','lec','you'],brief:brief(C,{want:'you',mate:proud}),pace:{ver:1.06,you:.97},end:x=>x.what==='ignore'});
  assert.match(wall.said,/^swap call, swap ignore$/);
  // Promised: no more orders. The wall doesn't call, however much it would like to.
  const word=brief(C);word.teams.ferrarei.keep.you=true;
  const quiet=race(C,{front,brief:word,laps:2,pace:{ver:1.06},set:R=>{R.wall.garages[0].held=true;}});
  assert.equal(quiet.said,'');
}

// ---------- Bring them home ----------
{
  const b=brief(C);b.heat={'lec|you':80};
  const set=R=>{const g=R.wall.garages[0];g.used=true;g.luck=1;};
  const hold=race(C,{front:['you','lec'],brief:b,laps:2,set});
  assert.match(hold.said,/^hold call, hold done$/);assert(hold.log[0].from==='lec'&&hold.log[0].why==='feud');
  assert.equal(hold.report()[0].end,'done');assert(hold.ahead('you','lec'));
}

// ---------- First call on pit stops ----------
{
  const roster=car.roster(C),start=(lean,stops=[{lap:3,compound:'H'}])=>{
    const b=POL.brief(C);for(const t of Object.values(b.teams))t.lean={};
    b.teams.ferrarei.lean=lean;b.teams.redbulb.lean={ver:60,had:-60};
    return sim.createRace({mode:'race',team:'ferrarei',seat:0,opp:21,laps:6,seed:7,roster,weather:'dry',politics:b,strategy:{start:'M',stops}});
  };
  const find=(R,id)=>R.cars.find(c=>c.driver.id===id);
  let R=start({you:-50,lec:50});
  assert(find(R,'lec').crew>0&&find(R,'you').crew<0,'the favourite gets the sharper crew');
  const their=find(R,'lec').pit.plan[0]?.lap;assert(their>0);
  R=start({you:-50,lec:50},[{lap:their,compound:'H'}]);
  assert(R.wall.clash?.lap===their&&R.wall.clash.by===find(R,'lec'),'you wait in the lane behind the favourite');
  R=start({you:50,lec:-50},[{lap:their,compound:'H'}]);
  assert.equal(R.wall.clash,null);assert.notEqual(find(R,'lec').pit.plan[0]?.lap,their,'the other car moves for you');
  const [a,z]=['ver','had'].map(id=>find(R,id).pit.plan.map(s=>s.lap));assert(!a.some(l=>z.includes(l)));
}

// ---------- Everybody else ----------
{
  // The whole grid, with a title fight in two garages. The pit walls work on their own.
  const K=begin(3,3),b=POL.brief(K);
  for(const t of Object.values(b.teams)){const [x,y]=Object.keys(t.lean);t.lean={[x]:-45,[y]:45};b.drivers[y].stake=.5;b.drivers[x].stake=0;}
  const everyone=car.roster(K).map(d=>d.id),grid=everyone.slice().sort((x,y)=>Math.floor(everyone.indexOf(x)/2)-Math.floor(everyone.indexOf(y)/2)||everyone.indexOf(x)-everyone.indexOf(y));
  const full=race(K,{front:grid,brief:b,laps:3,seed:3}),report=full.report(),teams=new Set(report.map(o=>o.team));
  assert(report.length>=3&&teams.size>=3,'calls in several garages: '+report.map(o=>o.team+' '+o.k+' '+o.end).join(', '));
  assert.deepEqual(copy(report),report);
  for(const o of report) {
    assert(['done','late','passed','refused','excused'].includes(o.end)&&['swap','hold'].includes(o.k)&&o.pos>=1&&o.pos<=22&&o.lap>=1);
    assert([null,'given','taken','refused','excused','caught','far','lost','even','snatched'].includes(o.back));assert.equal(!!o.back,o.deal==='back'&&['done','late','passed'].includes(o.end));
    const [x,y]=[o.from,o.to].map(id=>everyone.indexOf(id)>>1);assert.equal(x,y,'only ever inside one garage');
  }
  assert(report.some(o=>o.from!=='you'&&['done','late'].includes(o.end)),'an AI driver moved over');
  const out=full.R.cars.filter(c=>c.out).length;assert(out<=6,out+' retired');
  for(const c of sim.contacts(full.R))assert(everyone.includes(c.by)&&everyone.includes(c.on)&&c.by!==c.on);
}
{
  // Quick Race and practice: no brief, no pit wall. Karts: no radio, no brief.
  const drive={diff:.95,auto:true,assist:{abs:true,tc:true,steer:true}};
  const plain=sim.createRace({mode:'race',team:'ferrarei',seat:0,opp:3,laps:2,seed:2,...drive});
  for(let t=0;t<60;t+=sim.H)sim.update(plain,sim.H);
  assert(!plain.wall&&!plain.events.some(e=>e.type==='order'));assert.equal(sim.wallReport(plain),null);
  for(const s of ['f2','f3','kart']) {
    const J=make(null,s),j=J.career,{seats}=j.offers('Robin Storm','Britain','redbulb');
    const c=j.create(seats[0].team,seats[0].seat,3,{name:'Robin Storm',nation:'Britain',num:78,academy:'redbulb',developmentSeed:77}),b=j.politics.brief(c);
    if(s==='kart'){assert.equal(b,null);continue;}
    const R=J.createRace({mode:'race',team:c.team,seat:c.seat,opp:j.roster(c).length-1,laps:3,seed:5,roster:j.roster(c),politics:b,format:'feature',...drive});
    assert.equal(R.wall.garages.length,J.TEAMS.length);assert(R.wall.garages.every(g=>g.cars.length===J.SEATS));
    for(let t=0;t<25;t+=J.H)J.update(R,J.H);
  }
  // contact worth talking about: the worst of it for each pair, yours always included
  const hits=sim.contacts({player:{driver:{id:'you'}},clashes:[{by:'ver',on:'nor',v:3},{by:'nor',on:'ver',v:9,out:true},{by:'you',on:'lec',v:1,even:true},{by:null,on:'ham',v:9}]});
  assert.deepEqual(hits,[{by:'you',on:'lec',out:false,even:true},{by:'nor',on:'ver',out:true,major:false}]);
}
console.log('Team orders passed in',((Date.now()-t0)/1000).toFixed(0),'s');
