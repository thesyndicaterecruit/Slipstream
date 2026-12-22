// node tests/engineer_test.js
const assert=require('node:assert/strict'),fs=require('fs');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const engineer=new Function(fs.readFileSync('engineer.js','utf8')+';return createEngineer')();
const sim=make(), track=sim.setTrack('monzza');
const opts={mode:'race',opp:1,laps:5,seed:5,diff:.95,auto:true,team:'mclaran',seat:0,
  damage:1,assist:{abs:true,tc:true,steer:true},weather:'heavy',strategy:{start:'S',stops:[]}};
function started(extra={},s=sim){
  const R=s.createRace({...opts,...extra});
  R.state='run';R.t=8;
  R.cars.forEach((c,i)=>{c.hold=false;c.lap=c.maxLap=1;c.s=100+i*30;});
  return R;
}
const r=started(),pc=r.player,p=pc.pit,e=engineer(sim,r);
const initial=JSON.stringify(p);
const first=e.poll();
assert.equal(first.plan.compound,'W');
assert.equal(e.poll(),null);
for(const key of ['weather','strategy','tyres','team','ahead','behind','race','car'])assert.ok(e.ask(key).text);
assert.equal(JSON.stringify(p),initial,'all requests and suggestions are advisory');
assert.equal(e.change({...first.plan,lap:5}),null);
assert.equal(e.change({...first.plan,compound:'X'}),null);
assert.equal(JSON.stringify(p),initial);
pc.s=track.len+track.pit.entry+1;
assert.equal(e.change(first.plan),null,'stale call after pit entry');
assert.equal(JSON.stringify(p),initial);
pc.s=800;
assert.ok(e.change(first.plan));
assert.equal(p.call,true);assert.equal(p.next,'W');
assert.ok(e.change({cancel:true}));assert.equal(p.call,false);
assert.ok(e.change({lap:2,compound:'I',wing:'change'}));
assert.equal(p.call,false);assert.equal(p.plan[0].lap,2);
p.phase='entry';assert.equal(e.change({cancel:true}),null);
p.phase='';pc.lap=5;assert.equal(sim.pitWindow(r),null);
pc.lap=2;pc.out=true;assert.equal(sim.pitWindow(r),null);
assert.equal(e.poll(),null);
const dry=started({weather:'dry',strategy:{start:'M',stops:[{lap:2,compound:'M'},{lap:4,compound:'S'}]}});
const dp=dry.player.pit,desk=engineer(sim,dry);
assert.ok(desk.change({lap:1,compound:'H',wing:'keep'}));
assert.deepEqual(dp.plan,[{lap:1,compound:'H'},{lap:4,compound:'S'}]);
assert.ok(desk.change({cancel:true}));assert.deepEqual(dp.plan,[{lap:4,compound:'S'}]);
assert.ok(desk.change({lap:2,compound:'W',wing:'auto'}));
assert.equal(dry.weather.fixedDry,true);
assert.equal(dry.weather.mean,0);
assert.equal(desk.ask('weather').text.includes('Dry'),true);
const muted=started(),silent=engineer(sim,muted,{level:'request'});
for(let i=0;i<300;i++){muted.t++;assert.equal(silent.poll(),null);}
assert.equal(silent.history.length,0);
for(let i=0;i<50;i++)silent.ask('car');
assert.equal(silent.history.length,32);
const sc=started({weather:'dry',strategy:{start:'S',stops:[{lap:2,compound:'M'}]}});
sc.fl.sc={phase:'out'};
assert.equal(engineer(sim,sc).poll().plan.lap,1);
const damage=started({weather:'dry'});
damage.player.dmg.fwL=.5;
const crew=engineer(sim,damage,{level:'essential'});
assert.equal(crew.poll().plan.wing,'change');
// Worn tyres that will reach the flag are not a reason to stop. Worn tyres that will not are.
for(const [start,lap,age,wear,offered] of [['H',4,3.95,.79,false],['H',3,2.95,.8,true],['M',3,2.95,.82,true],['S',4,3.95,1,true]]){
  const worn=started({weather:'dry',strategy:{start,stops:[]}}),w=worn.player;
  w.lap=w.maxLap=lap;w.s=track.len*.9;w.pit.age=age;w.pit.wear=wear;
  const call=engineer(sim,worn).ask('strategy');
  assert.equal(!!call.plan,offered,`${start} on lap ${lap} of 5, ${wear} worn: ${call.text}`);
}
const q=sim.createRace({...opts,mode:'osq'});
assert.equal(engineer(sim,q).ask('strategy').plan,null);
assert.equal(sim.pitWindow(q),null);
const kart=make(null,'kart'),kr=kart.createRace({...opts,team:kart.TEAMS[0].id});
assert.equal(engineer(kart,kr),null);assert.equal(kart.pitWindow(kr),null);
for(const sid of ['f2','f3']) {
  const jr=make(null,sid),jrR=started({team:jr.TEAMS[1].id,format:'feature',weather:'dry',opp:2},jr);
  const junior=engineer(jr,jrR);
  assert.equal(!!junior.due(),sid==='f2');
  assert.ok(!junior.ask('car').text.includes('Battery'));
  jrR.player.lap=4;
  assert.equal(!!junior.ask('strategy').plan,sid==='f2');
  assert.equal(junior.ask('team').text.match(/ P[0-9]+/g).length,sid==='f2'?1:2);
}
const chase=started({weather:'dry',opp:2});
const [lead,tail]=chase.cars.filter(o=>!o.player);
lead.s=400;chase.player.s=300;tail.s=240;
let gap=2.4;
const wall=engineer(sim,chase,{gap:(a,b)=>a===chase.player?gap:2.3});
for(let i=0;i<=18;i++){chase.t=i;gap-=.04;wall.poll(true);}
assert.match(wall.ask('ahead').text,/gained/);
assert.match(wall.ask('behind').text,/steady/);
assert.equal(wall.poll(),null);
chase.t+=1;assert.match(wall.poll().text,/gained/);
lead.pit.phase='lane';assert.match(wall.ask('ahead').text,/pits/);
lead.pit.phase='';lead.s=180;tail.s=390;
assert.ok(!wall.ask('ahead').text.includes('gained'),'trend resets on position change');
// Team orders: the pit wall decides (tests/orders_test.js), the engineer puts every call and every answer into words.
const career=sim.career.create('redbulb',0,5),old=JSON.stringify(career);
const teamRace=started({weather:'dry',team:'redbulb',opp:3,roster:sim.career.roster(career),politics:sim.career.politics.brief(career)});
const leader=teamRace.player,partner=teamRace.cars.find(o=>!o.player&&o.team.id==='redbulb'),target=teamRace.cars.find(o=>o.team.id!=='redbulb');
const duo=engineer(sim,teamRace,{career,gap:()=>1.2}),garage=teamRace.wall.garages.find(g=>g.id==='redbulb');
assert.equal(duo.profile.name,sim.crewFor('redbulb',leader.driver.seat).name);
const lines=new Set();
for(const k of ['swap','return','hold'])for(const why of ['title','status','pace','points','feud'])for(const deal of ['back',null])
  for(const [from,to] of [[leader,partner],[partner,leader]])for(const what of ['call','obey','ignore','granted','denied','done','late','passed','refused','void','deal'])
    for(const asked of [null,'back','favour','keep'])for(const back of [null,'caught','far','snatched','even']){
      if(k==='hold'!==['points','feud'].includes(why)||what==='deal'&&!back)continue;
      const o={id:1,k,why,deal,from,to,target:deal||k==='return'?target:null,ahead:target,asked,back,state:'open',reply:null};
      garage.order=o;garage.deal=null;
      const m=duo.relay({type:'order',what,order:o});
      if(m){assert.equal(m.topic,'Team order');assert.equal(m.plan,null);lines.add(m.text);assert.equal(!!m.order,from===leader);}
      const z=duo.standing();assert.ok(z.text&&z.tag);lines.add(z.text);
      if(from===leader){const r=duo.replies(o);assert.ok(r.obey&&r.ignore);Object.values(r).forEach(x=>x&&lines.add(x));}
      garage.order=null;garage.deal=o;lines.add(duo.standing().text);
    }
garage.order=garage.deal=null;assert.equal(duo.standing(),null);assert.equal(duo.pending(),null);
for(const text of lines)assert.ok(!/undefined|null|NaN|\b(he|she|his|her|him)\b/i.test(text),text);
assert.ok(lines.size>45,'every situation has its own words: '+lines.size);
assert.equal(duo.relay({type:'order',what:'call',order:{k:'swap',from:target,to:target}}),null,'other garages stay off your radio');
assert.equal(JSON.stringify(career),old,'the radio does not modify the save');
// A confirmed plan must result in an actual service, even with a later stop scheduled.
const actual=sim.createRace({...opts,weather:'dry',strategy:{start:'S',stops:[{lap:3,compound:'S'}]}});
const player=actual.player,ai=actual.cars.find(o=>o.ai).ai;
player.ai={...ai,off:player.lat-track.off[player.idx],tOff:player.lat-track.off[player.idx]};
actual.cars=[player];
const live=engineer(sim,actual);
assert.ok(live.change({lap:2,compound:'M',wing:'change'}));
for(let i=0;i<480*310&&player.pit.history.length===0;i++){
  sim.update(actual,sim.H);actual.events.length=0;
  if(i%200===0)live.poll();
}
const service=player.pit.history[0];
assert.ok(service);
assert.deepEqual([service.lap,service.to,service.wing],[2,'M',true]);
console.log('Team radio passed. Actual pit service',service);
