// From the repo root: node tests/politics_test.js
// Relationships and paddock politics away from the track: characters, saves, the place that was not given back with all
// four answers, promises, conversations, the press, the words for all of it, and what several seasons do to a grid of AI
// drivers. The live calls in a race are in tests/orders_test.js.
const fs=require('node:fs'),assert=require('node:assert/strict');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const words=new Function(fs.readFileSync('politics-copy.js','utf8')+';return politicsCopy')();
const sims=Object.fromEntries(['f1','f2','f3','kart'].map(s=>[s,make(null,s)]));
const sim=sims.f1,car=sim.career,M=car.market,POL=car.politics;
const copy=x=>JSON.parse(JSON.stringify(x)),mean=a=>a.reduce((n,x)=>n+x,0)/a.length;
const politics=C=>C.market.politics,year=C=>M.year(C),ferrarei='boss/ferrarei';

// Every line a player can read goes through here
const lines=new Set();
function say(text,where) {
  assert.equal(typeof text,'string',where);assert(text.trim(),'empty text: '+where);
  assert(!/undefined|\bnull\b|NaN|[{}]|\[object/.test(text),where+': '+text);
  assert(!/\b(he|she|his|hers?|him|himself|herself)\b/i.test(text),'no guess at anybody’s pronouns: '+text);
  lines.add(text);return text;
}
const lookup={boss:id=>words.last(POL.office(id).name),team:id=>sim.TEAMS.find(t=>t.id===id)?.name||id};
const facts=C=>({boss:POL.office(C.team).name,mate:'Oscar Pastry',team:'McLaran',claim:'points'});
function read(C) {
  for(const n of politics(C).log){const text=words.entry(n,lookup);if(text)say(text,'diary '+n.k);}
  for(const q of POL.desk(C)) {
    const d=words.decision(q,{...facts(C),claim:q.k==='press'?POL.claim(C,q.x):null});
    say(d.title,q.k);say(d.kicker,q.k);say(d.wait,q.k);if(d.text)say(d.text,q.k);
    for(const o of d.options)['label','line','hint'].forEach(k=>say(o[k],q.k+' '+o.k+' '+k));
  }
  for(const d of POL.past(C)){const [a,b]=words.past(d,facts(C));say(a,'past '+d.k);if(b)say(b,'past '+d.k);}
}
// What the save must always look like: plain data that survives a round trip exactly, inside its limits
function valid(C) {
  const p=politics(C);
  assert.deepEqual(copy(p),p);
  for(const v of Object.values(p.views))assert(v>=0&&v<=100);
  for(const h of Object.values(p.heat))assert(h.h>=0&&h.h<=100&&h.why.length<=5);
  for(const v of Object.values(p.lean))assert(v>=-100&&v<=100);
  for(const w of Object.values(p.word))assert(w>=6&&w<=97);
  for(const r of Object.values(p.rep))for(const v of Object.values(r))assert(v>=-6&&v<=6);
  assert(p.desk.length<=5&&p.log.length<=140&&p.past.length<=60&&p.marks.length<=90&&p.promises.length<=130);
  const here=new Set(M.grid(C).map(d=>d.id));
  for(const d of M.grid(C))for(const k of ['professionalism','ego','loyalty','ambition','aggression'])assert(Number.isInteger(d[k])&&d[k]>=5&&d[k]<=99,d.name+' '+k);
  for(const q of p.promises)if(q.state==='open'&&q.s==='f1'&&q.start<=p.year)assert(here.has(q.to),'an open promise belongs to somebody on the grid');
}

// ---------- A career to play with ----------
function begin(team='ferrarei',seat=0,seed=1,end=2036) {
  const C=car.create(team,seat,3,{name:'Robin Storm',nation:'Britain',num:77,academy:'independent',developmentSeed:500+seed});
  C.driver.deal.end=end;return C;
}
// One round with these drivers at the front, in this order, and whatever happened between them
function play(C,front=[],x={}) {
  const all=M.grid(C),rank=d=>{const i=front.indexOf(d.id);return i<0?20+all.indexOf(d):i;};
  const rows=all.slice().sort((a,b)=>rank(a)-rank(b)).map((d,i)=>({name:d.name,team:d.team,player:d===C.driver,pos:i+1,grid:i+1,
    points:car.POINTS[i]||0,laps:3,best:80+i*.1,time:300+i*2,pen:0,out:false,l1:i+1}));
  const e={season:C.season,round:C.round,track:car.trackOf(C),order:C.market.order,rows,laps:3,...x};
  C.results.push(e);C.round++;car.rate(C,e);M.finishRound(C,e);valid(C);read(C);
  return e;
}
const turns=['lec','ver','ant','you','nor'],title=C=>turns.slice().sort((a,b)=>((turns.indexOf(a)+C.round)%3+turns.indexOf(a))-((turns.indexOf(b)+C.round)%3+turns.indexOf(b)));
// "I let you past, you did not catch third, and you kept the place"
const swap=(from,to,x={})=>({k:'swap',team:'ferrarei',from,to,why:'title',deal:'back',extra:null,asked:null,end:'done',reply:null,back:'refused',lap:2,pos:4,tgt:'ver',...x});

// ---------- Characters ----------
for(const [s,x] of Object.entries(sims)) {
  const kinds={};
  for(const p of x.profiles) {
    for(const k of ['professionalism','ego','loyalty','ambition','aggression'])assert(Number.isInteger(p[k])&&p[k]>=5&&p[k]<=99,s+' '+p.name+' '+k);
    const k=POL.character(p);assert(words.characters[k],k);kinds[k]=(kinds[k]||0)+1;
  }
  assert(Object.keys(kinds).length>=(s==='f1'?9:6),s+' has a mix of characters: '+JSON.stringify(kinds));
  assert(Math.max(...Object.values(kinds))<=x.profiles.length*.35,s+' is not all one type: '+JSON.stringify(kinds));
}
const who=id=>sim.profiles.find(p=>p.id===id);
assert(who('ver').ego>who('pia').ego&&who('pia').professionalism>who('ver').professionalism);

// ---------- Saves ----------
{
  const a=begin(),b=begin();
  assert.deepEqual(politics(a),politics(b),'the same career starts with the same paddock');
  assert.notDeepEqual(politics(begin('ferrarei',0,2)).promises,politics(a).promises);
  for(let i=0;i<4;i++)play(a,title(a));
  const before=JSON.stringify(a);
  POL.circle(a);POL.paddock(a);POL.promises(a);POL.brief(a);POL.topics(a,ferrarei);POL.desk(a).map(q=>q.k==='press'&&POL.claim(a,q.x));
  M.grid(a).forEach(p=>POL.topics(a,p.id));
  assert.equal(JSON.stringify(a),before,'looking at a screen changes nothing');
  // reloading between two races never rolls anything again
  const reload=car.load(copy(a));
  assert.deepEqual(politics(reload),politics(a));
  for(const c of [a,reload]){POL.answer(c,POL.desk(c)[0].id,POL.desk(c)[0].options[0]);POL.talk(c,ferrarei,'back');play(c,title(c));}
  assert.deepEqual(politics(reload),politics(a));assert.deepEqual(reload.results,a.results);
  // a save from before this update: no politics, no character
  const old=copy(a);delete old.market.politics;
  for(const d of [...Object.values(old.market.people),...Object.values(old.market.juniors).flat(),...(old.market.bridge||[]),old.driver]){delete d.ego;delete d.professionalism;}
  const upgraded=car.load(old);
  valid(upgraded);
  for(const d of M.grid(upgraded))if(who(d.id)&&d.id!=='you')assert.deepEqual([d.ego,d.professionalism],[who(d.id).ego,who(d.id).professionalism],d.name);
  assert.equal(POL.circle(upgraded).mates[0].id,'lec');
  while(upgraded.round<12)play(upgraded,title(upgraded));
  car.nextSeason(upgraded);valid(upgraded);play(upgraded);
}

// ---------- The place that was not given back ----------
// Fourth at Ferrarei, the team-mate is fighting for the championship. You let the car by on the understanding that the place
// comes back. It does not come back.
function betrayed(seed,end) {
  const C=begin('ferrarei',0,seed,end);
  while(C.round<8)play(C,title(C));
  const was={heat:POL.heat(C,'you','lec'),mate:POL.view(C,'you','lec'),boss:POL.view(C,ferrarei,'lec')};
  play(C,['ver','ant','lec','you','nor'],{orders:[swap('you','lec',{reply:'obey'})]});
  const q=POL.desk(C).find(q=>q.k==='betrayal');
  assert(q&&q.x.by==='lec'&&q.x.pos===4,'it lands on your desk');
  assert.deepEqual(q.options,['public','private','accept','explore']);
  assert(POL.heat(C,'you','lec')>was.heat+8&&POL.reasons(C,'you','lec').some(w=>w.k==='betrayal'),was.heat+' > '+POL.heat(C,'you','lec'));
  assert(POL.view(C,'you','lec')<was.mate-10&&POL.view(C,ferrarei,'lec')<was.boss,'the principal is not pleased with the other driver either');
  assert.equal(C.market.press.items.filter(a=>a.k==='placeKept').length,1,'and it is in the news');
  return {C,q};
}
const state=C=>({trust:POL.view(C,'boss/'+C.team,'you'),faith:POL.view(C,'you','boss/'+C.team),mate:POL.view(C,'lec','you'),heat:POL.heat(C,'you','lec'),lean:POL.lean(C,'you'),
  word:POL.wordOf(C,'ferrarei'),rep:{...POL.rep(C,'you')},eye:!!POL.eye(C,'you'),promises:POL.promises(C).yours.filter(v=>v.state==='open').map(v=>v.kind)});
const tally={heard:0,unheard:0,leaked:0,quiet:0},later={};
for(let seed=1;seed<=14;seed++) {
  const {C,q}=betrayed(seed,seed%2?2036:2027),out={};
  for(const choice of [...q.options,'silence']) {
    const K=copy(C),a=choice==='silence'?null:POL.answer(K,q.id,choice);
    if(a) {
      assert.equal(POL.desk(K).some(d=>d.id===q.id),false);assert.equal(POL.answer(K,q.id,choice),null,'an answer is final');
      say(words.outcome(a.q,choice,a.result,facts(K)),'outcome '+choice);
      const rows=a.changes.map(c=>words.change(c,'you',id=>POL.nameOf(K,id))).filter(Boolean);
      assert(rows.length>=2);rows.forEach(r=>say(r.text,'change'));
      if(choice==='private')tally[a.result.heard?'heard':'unheard']++;
      if(choice==='explore')tally[a.result.out?'leaked':'quiet']++;
      out[choice]={...state(K),result:a.result,news:K.market.press.items.filter(x=>x.thread==='driver/you').map(x=>x.k),traits:copy(K.driver)};
    }
    // and on through this season and half of the next, with every later question ignored
    while(K.round<12)play(K,title(K));
    const end=state(K);car.nextSeason(K);valid(K);
    if(!K.market.reserve)for(let i=0;i<6;i++)play(K,title(K));
    (later[choice]||=[]).push({end,next:state(K),brief:K.market.reserve?null:POL.brief(K).drivers.you,team:K.team});
  }
  const now=state(C);
  assert(out.public.trust<now.trust&&out.public.mate<now.mate&&out.public.heat>now.heat&&out.public.word<now.word&&out.public.rep.voice>0);
  assert(out.public.news.includes('outburst')&&!out.private.news.includes('outburst'));
  assert(out.private.result.heard?out.private.faith>now.faith&&out.private.promises.length>now.promises.length&&out.private.lean>now.lean:out.private.faith<now.faith);
  assert(out.accept.trust>now.trust&&out.accept.mate>now.mate&&out.accept.heat<now.heat&&out.accept.lean<now.lean&&out.accept.rep.yields>0);
  assert(out.explore.eye&&out.explore.rep.roam>0&&out.explore.traits.loyalty<C.driver.loyalty);
  if(out.explore.result.out)assert(out.explore.trust<now.trust&&out.explore.news.includes('lookingAround'));
  // teams can only make an offer once the contract allows it
  if(seed%2)assert(out.explore.result.bound===2036&&!out.explore.result.offers);
}
assert(tally.heard>=3&&tally.unheard>=2&&tally.leaked>=2&&tally.quiet>=2,JSON.stringify(tally));
{
  // Averages across the seeds: each answer still shows a season later
  const at=(choice,k)=>mean(later[choice].map(x=>x.next[k])),rep=(choice,k)=>mean(later[choice].map(x=>x.next.rep[k]));
  assert(at('public','heat')>at('accept','heat')+3,'a public row outlives the season: '+at('public','heat')+' / '+at('accept','heat'));
  assert(at('public','trust')<at('accept','trust')-2);
  assert(rep('public','voice')>.8&&rep('private','voice')<0&&rep('accept','yields')>rep('public','yields')+.8&&rep('explore','roam')>.8);
  // the driver who let it go is the one the pit wall asks next time
  const soft=choice=>mean(later[choice].filter(x=>x.brief).map(x=>x.brief.soft));
  assert(soft('accept')>soft('public')+.8);
}

// ---------- AI drivers go through the same thing ----------
// The same broken deal between two others. What they do depends on who they are, and nobody asks you.
function wronged(seed,mind) {
  const C=begin('haaz',1,seed),d=M.grid(C).find(d=>d.id==='pia');
  Object.assign(d,mind);
  play(C,['ver','ant','nor','pia','you'],{orders:[swap('pia','nor',{team:'mclaran'})]});
  assert(!POL.desk(C).some(q=>q.k==='betrayal'));
  return politics(C).log.find(n=>n.who===d.name&&['spoke','heard','unheard','letGo','looking','quietLook'].includes(n.k)).k;
}
{
  const count=mind=>{const n={};for(let seed=1;seed<=60;seed++){const k=wronged(seed,mind);n[k]=(n[k]||0)+1;}return n;};
  const proud=count({ego:95,professionalism:42,aggression:92,loyalty:45,ambition:95}),pro=count({ego:35,professionalism:96,aggression:60,loyalty:92,ambition:70});
  const any=count({}),some=(n,...k)=>k.reduce((s,k)=>s+(n[k]||0),0);
  assert(some(proud,'spoke')>=20&&some(pro,'spoke')<=6,'pride goes to the press: '+JSON.stringify([proud,pro]));
  assert(some(pro,'letGo','heard','unheard')>=45);
  assert(some(proud,'looking','quietLook')>some(pro,'looking','quietLook')+8);
  assert(some(any,'heard')&&some(any,'letGo')&&some(any,'spoke'),'one driver can react in different ways: '+JSON.stringify(any));
}

// ---------- Orders and contact ----------
{
  const run=(orders,x={})=>{const C=begin('ferrarei',0,3);while(C.round<4)play(C,title(C));const was=state(C);x.before?.(C);play(C,['ver','lec','you'],{orders,...x.e});return {C,was,now:state(C)};};
  const base=run([]),done=run([swap('you','lec',{back:null,deal:null})]),refused=run([swap('you','lec',{back:null,deal:null,end:'refused',reply:'ignore'})]);
  assert(done.now.trust>base.now.trust&&done.now.mate>base.now.mate&&done.now.rep.yields>0);
  assert(refused.now.trust<base.now.trust-5&&refused.now.mate<base.now.mate-5&&refused.now.heat>base.now.heat+8&&refused.now.rep.yields<0);
  const q=POL.desk(refused.C).find(q=>q.k==='order');assert(q&&q.x.call==='swap');
  assert(POL.topics(refused.C,ferrarei).some(t=>t.k==='sorry'),'there is a way back');
  const sorry=copy(refused.C),proud=copy(refused.C);
  POL.answer(sorry,q.id,'sorry');POL.answer(proud,q.id,'defiant');
  assert(POL.view(sorry,ferrarei,'you')>POL.view(proud,ferrarei,'you')+6&&POL.mood(proud,proud.driver)>POL.mood(sorry,sorry.driver));
  // your team-mate gives the place back: the best thing that can happen after an order
  const given=run([swap('you','lec',{reply:'obey',back:'given'})]);
  assert(given.now.heat<base.now.heat&&POL.view(given.C,'you','lec')>POL.view(base.C,'you','lec'));
  // an agreed favour becomes a promise, and the next call in your favour keeps it
  const extra=run([swap('you','lec',{back:null,deal:null,extra:'favour',asked:'favour'})]);
  assert(extra.now.promises.some(k=>['favour','upgrade'].includes(k)));
  // contact: guilty or not, team-mate or not, and the peace you can make afterwards
  const hit=run([],{e:{clashes:[{by:'you',on:'ver',out:true,major:true}]}}),clash=POL.desk(hit.C).find(q=>q.k==='clash');
  assert(clash.x.guilty&&POL.heat(hit.C,'you','ver')>POL.heat(base.C,'you','ver')+12);
  const mend=copy(hit.C),blame=copy(hit.C);POL.answer(mend,clash.id,'mend');POL.answer(blame,clash.id,'blame');
  assert(POL.heat(mend,'you','ver')<POL.heat(hit.C,'you','ver')&&POL.heat(blame,'you','ver')>POL.heat(hit.C,'you','ver'));
  const mates=run([],{e:{clashes:[{by:'lec',on:'you',out:true,major:true}]}});
  assert(POL.heat(mates.C,'you','lec')>POL.heat(base.C,'you','lec')+15&&mates.now.trust<base.now.trust);
  // a pact between team-mates does not survive a crash
  const pact=run([],{before:C=>{politics(C).pact['lec|you']=year(C);},e:{clashes:[{by:'lec',on:'you',out:false,major:false}]}});
  assert.equal(politics(pact.C).pact['lec|you'],undefined);
}

// ---------- Promises ----------
{
  const C=begin('haaz',1,4);C.driver.deal.role=null;
  while(C.round<3)play(C);
  const deal=(kind,x={})=>{const K=copy(C);POL.pledge(K,kind,'haaz',K.driver,x.via||'contract',{end:2030,...x});return K;};
  const mine=(K,kind)=>politics(K).promises.find(q=>q.to==='you'&&q.kind===kind),order=(from,to,x)=>[swap(from,to,{team:'haaz',back:null,deal:null,why:'status',...x})];
  const mate=M.grid(C).find(d=>d.team==='haaz'&&d.id!=='you').id;
  const broken=(K,kind)=>{
    assert.equal(mine(K,kind).state,'broken',kind);
    const q=POL.desk(K).find(q=>q.k==='promise'&&q.x.kind===kind);assert(q,kind+' reaches your desk');
    assert(POL.wordOf(K,'haaz')<POL.wordOf(C,'haaz')-2);
    return POL.answer(K,q.id,'private').result;
  };
  let K=deal('noorders',{via:'talk',end:2027});play(K,[],{orders:order('you',mate)});broken(K,'noorders');
  K=deal('lead');play(K,[],{orders:order('you',mate,{why:'title'})});broken(K,'lead');
  K=deal('equal');play(K,[],{orders:order('you',mate)});broken(K,'equal');
  K=deal('favour',{via:'order',end:2027});play(K,[],{orders:order('you',mate)});broken(K,'favour');
  K=deal('favour',{via:'order',end:2027});play(K,[],{orders:order(mate,'you')});assert.equal(mine(K,'favour').state,'kept');
  // the garage works for the other car for two rounds running
  K=deal('lead');for(let i=0;i<2;i++){POL.shift(K,K.driver,-90);play(K);}broken(K,'lead');
  // one round is not enough, and a garage that comes back round starts from nothing again
  K=deal('lead');
  for(const d of [-90,150,-150]){POL.shift(K,K.driver,d);play(K);assert.equal(mine(K,'lead').slips,d<0?1:0);assert.equal(mine(K,'lead').state,'open');}
  // checked after round 8
  const eight=K=>{while(K.round<8)play(K);return K;};
  K=deal('car',{goal:2});broken(eight(K),'car');
  K=deal('car',{goal:11});eight(K);assert.equal(mine(K,'car').state,'kept');assert(POL.wordOf(K,'haaz')>POL.wordOf(C,'haaz'));
  let left=0,closed=0;
  for(let i=0;i<14&&!(left&&closed);i++) {
    K=deal('exit',{goal:1});K.driver.deal.end=2030;K.market.dev.seed+=i;K.name=K.driver.name='Robin Storm'+String.fromCharCode(97+i);
    for(const e of K.results)for(const r of e.rows)if(r.player)r.name=K.name;
    eight(K);
    const q=POL.desk(K).find(q=>q.k==='exit');
    if(q){left++;read(K);assert.equal(POL.answer(K,q.id,'leave').q.x.at>1,true);assert.equal(K.driver.deal.end,2027);}
    else {closed++;assert.equal(mine(K,'exit').state,'broken');}
  }
  assert(left,'an exit clause can be used');
  // Your own contract talks: one promise per offer, honest odds, and it starts with the contract
  const O=begin('haaz',1,31,2027);
  while(O.round<8&&!O.market.offers.length)play(O,['you','ver','nor']);
  const offer=O.market.offers.find(o=>!o.now);assert(offer,'an offer to negotiate');
  const list=POL.clauses(O,offer);assert(list.length>=3);
  for(const c of list){assert(c.chance>=.05&&c.chance<=.92);say(words.ask(c.kind,c.goal),'ask');}
  const best=list.slice().sort((a,b)=>b.chance-a.chance)[0];
  assert(M.action(O,offer.key,'ask/'+best.kind));assert.equal(M.action(O,offer.key,'ask/'+best.kind),false,'one question per offer');
  assert.equal(O.market.offers.find(o=>o.key===offer.key).asked,best.kind);
  offer.clause=O.market.offers.find(o=>o.key===offer.key).clause||{kind:'equal'};
  assert(M.action(O,offer.key,'sign'));
  const signed=politics(O).promises.find(q=>q.to==='you'&&q.via==='contract'&&q.start===2028);
  assert(signed&&signed.team===offer.team&&signed.kind===offer.clause.kind);
  while(O.round<12)play(O);car.nextSeason(O);valid(O);
  assert.equal(O.team,offer.team);assert(POL.promises(O).yours.some(q=>q.id===signed.id&&q.state==='open'));
}

// ---------- Private conversations ----------
{
  const C=begin('ferrarei',0,6);while(C.round<5)play(C,title(C));
  const c=POL.circle(C),people=[c.boss,c.crew,...c.mates,...c.rivals,...c.allies,...c.rest];
  assert.equal(c.mates.length,1);assert.equal(people.length,23,'the principal, the engineer and the 21 other drivers');
  const said=new Set();
  for(const p of people)for(const t of p.topics) {
    const w=words.topic(t.k,{...facts(C),other:p.name,name:words.last(p.name)});say(w.label,t.k);say(w.line,t.k);
    if(t.chance!=null)assert(t.chance>=.05&&t.chance<=.93);
    if(t.why){say(t.why,t.k);assert.equal(POL.talk(copy(C),p.id,t.k),null);continue;}
    const K=copy(C),a=POL.talk(K,p.id,t.k);
    assert(a,p.id+' '+t.k);valid(K);read(K);
    say(words.reply(t.k,a.result,{...facts(K),other:p.name,name:words.last(p.name)}),'reply '+t.k);
    said.add(t.k);assert.equal(POL.talksLeft(K),t.k==='status'?2:1,'only asking where you stand is free');
    if(t.k!=='status')assert.equal(POL.talk(K,p.id,t.k),null,'not twice');
  }
  for(const k of ['status','parts','orders','release','back','debrief','credit','fault','pact','respect','needle'])assert(said.has(k),k);
  const before=state(C);
  assert(POL.talk(C,ferrarei,'back')&&POL.talk(C,c.crew.id,'debrief'));
  assert(POL.view(C,ferrarei,'you')>before.trust&&POL.lean(C,'you')<before.lean);
  assert.equal(POL.talksLeft(C),0);assert(POL.topics(C,'lec').every(t=>t.why));
  play(C,title(C));assert.equal(POL.talksLeft(C),2,'a new round, new time');
  // a talk clears the air more often with a professional than with a proud driver
  const air=mind=>{let n=0;for(let i=0;i<50;i++){const K=begin('ferrarei',0,60+i);Object.assign(M.grid(K).find(d=>d.id==='ver'),mind);POL.stir(K,'you','ver',60,'clash');n+=POL.talk(K,'ver','air').result.ok;}return n;};
  const easy=air({professionalism:95,ego:40}),hard=air({professionalism:45,ego:98});assert(easy>hard+12,easy+' / '+hard);
}

// ---------- Press conferences ----------
{
  const C=begin('ferrarei',0,7);while(C.round<5)play(C,title(C));
  const outcomes=new Set();
  // every question in every form it can take: a key with a slash is the same question when something else is true
  const asks=[...new Set(Object.keys(words.questions).map(k=>k.split('/')[0]))];
  const tonesOf=q=>[...new Set(Object.keys(words.quotes).filter(k=>k.split('/')[0]===q).flatMap(k=>Object.keys(words.quotes[k])))];
  for(const q of asks)for(const tone of tonesOf(q)) {
    for(const x of [{},{guilty:true,first:true,rank:1,gap:0},{rank:1,gap:12},{hold:true,road:true,n:1,gap:1},{first:true,clear:true,rank:0},{gap:0}]) {
      const K=copy(C),id=++politics(K).serial,tones=tonesOf(q);
      politics(K).desk=[{id,k:'press',x:{q,tones,other:'ver',name:'Max Verstoppen',n:3,pos:2,gap:12,rank:5,first:false,guilty:false,...x},options:tones,year:year(K),round:K.round,s:'f1'}];
      read(K);
      const a=POL.answer(K,id,tone);assert(a,q+' '+tone);valid(K);
      outcomes.add(say(words.outcome(a.q,tone,a.result,facts(K)),q+' '+tone));
    }
  }
  assert(outcomes.size>=11,"reactions "+outcomes.size);
  // a promise to the press is checked at the next race
  const pledge=pos=>{
    const K=copy(C),id=++politics(K).serial;
    politics(K).desk=[{id,k:'press',x:{q:'next',tones:['pledge','team','dodge']},options:['pledge','team','dodge'],year:year(K),round:K.round,s:'f1'}];
    assert.equal(POL.answer(K,id,'pledge').result.claim,'points');
    const was=POL.mood(K,K.driver);play(K,pos<11?['you','ver']:sim.profiles.map(p=>p.id));
    return {mood:POL.mood(K,K.driver)-was,note:politics(K).log.find(n=>n.k.startsWith('claim')).k};
  };
  const kept=pledge(1),missed=pledge(22);
  assert(kept.note==='claimKept'&&missed.note==='claimMissed'&&kept.mood>missed.mood);
  // the question follows from what happened, and is not the same one every week
  const D=begin('mclaran',0,8),asked=[];
  while(D.round<12){play(D,['nor','you','ver'].slice(0,2+D.round%2));const q=POL.desk(D).find(q=>q.k==='press');if(q)asked.push(q.x.q);}
  assert(new Set(asked).size>=5&&asked.every((q,i)=>q!==asked[i-1]),asked.join(' '));
}

// ---------- The junior series ----------
for(const s of ['f2','f3','kart']) {
  const J=sims[s],j=J.career,P=j.politics,name='Robin Storm',{seats}=j.offers(name,'Britain','redbulb');
  const c=j.create(seats[0].team,seats[0].seat,3,{name,nation:'Britain',num:78,academy:'redbulb',developmentSeed:77});
  const seen=[];
  while(!j.done(c)) {
    const roster=j.roster(c),grid=roster.map((p,i)=>i).filter(i=>roster[i]!==c.driver);grid.splice(4+c.round%5,0,-1);
    const race=J.createRace({mode:'race',team:c.team,seat:c.seat,opp:roster.length-1,seed:71+c.round,laps:j.laps(c),format:j.format(c),roster,grid:c.featureGrid||grid});
    race.cars.slice().sort((a,b)=>grid.indexOf(a.player?-1:a.di)-grid.indexOf(b.player?-1:b.di)).forEach((p,i)=>{p.out=false;p.finished=true;p.lap=race.laps+1;p.bestLap=70+i*.1;p.finishT=220+i*.9;});
    const sprint=j.format(c)==='sprint';
    assert(j.record(c,race));
    assert.deepEqual(copy(politics(c)),politics(c));
    const q=P.desk(c);assert(!sprint||!q.some(q=>q.k==='press'),'nobody faces the press after a sprint');
    for(const d of q.slice())seen.push(d.k),P.answer(c,d.id,d.options[(c.round+d.id)%d.options.length]);
    const circle=P.circle(c);assert.equal(circle.mates.length,s==='f2'?1:2);
    assert(circle.boss.topics.every(t=>!['parts','future','release'].includes(t.k)),'no factory and no F1 contract here');
    P.talk(c,circle.boss.id,'back');P.talk(c,circle.mates[0].id,'respect');
    for(const n of politics(c).log){const text=words.entry(n,{boss:id=>words.last(P.office(id).name),team:id=>J.TEAMS.find(t=>t.id===id)?.name||lookup.team(id)});if(text)say(text,s+' '+n.k);}
  }
  assert(seen.includes('press'),s);
  const p=P.paddock(c);assert.equal(p.teams.length,J.TEAMS.length);assert(p.teams.every(t=>t.boss&&t.drivers.length===J.SEATS));
  assert(p.rivalries.length&&p.log.some(n=>n.s===s)&&p.log.some(n=>n.s==='f1'),'their own paddock and Formula 1 above it');
}

// ---------- Seasons of it ----------
// A grid of 22 AI drivers with nobody at the wheel. Everything above has to happen to them on its own, in healthy amounts.
{
  const n={},add=(k,v=1)=>n[k]=(n[k]||0)+v,seeds=10,years=6,hot=[],sizes=[],first=[0,0],promised={},t0=Date.now();
  for(let seed=0;seed<seeds;seed++) {
    const C=begin('calidac',1,1000+seed);
    // you watch from the reserve bench: somebody else takes the seat
    const sub=Object.values(C.market.people).find(p=>!p.deal);
    C.market.reserve=true;C.driver.deal=null;C.driver.freeSince=2027;sub.deal={end:2027,basis:'x',pay:1};sub.team='calidac';sub.seat=1;delete sub.freeSince;
    C.market.grid[C.market.grid.indexOf('you')]=sub.id;C.seat=C.driver.seat=-1;
    for(let y=0;y<years;y++) {
      while(C.round<12) {
        const parts=politics(C).parts;M.reserveRound(C);C.market.offers=[];
        const e=C.results.at(-1);
        for(const o of e.orders){add('orders');add('end.'+o.end);if(o.deal)add('back.'+o.back);}
        add('clashes',e.clashes.length);
        // who gets the new part first: the driver the garage leans towards
        for(const x of Object.values(politics(C).parts)){const L=POL.lean(C,x.first)-POL.lean(C,x.second);if(Math.abs(L)>=24)first[L>0?0:1]++;}
        assert.equal(POL.desk(C).length,0);assert.equal(POL.talk(C,'boss/calidac','status'),null);assert.equal(POL.circle(C),null);
      }
      valid(C);read(C);
      for(const x of politics(C).log)if(x.year===year(C)&&x.s==='f1')add('log.'+x.k);
      for(const q of politics(C).promises)if(q.closed?.year===year(C)){const v=promised[q.kind]||=[0,0];v[q.state==='kept'?0:1]++;}
      hot.push(POL.paddock(C,'f1').rivalries.filter(r=>r.heat>=60).length);
      sizes.push(JSON.stringify(politics(C)).length);
      if(y<years-1)car.nextSeason(C);
    }
  }
  const per=k=>(n[k]||0)/(seeds*years);
  if(process.env.SHOW)console.log(promised,Object.fromEntries(Object.keys(n).sort().map(k=>[k,+per(k).toFixed(2)])));
  assert(per('orders')>=4&&per('orders')<=10,'orders a season '+per('orders'));
  const obeyed=(per('end.done')+per('end.late'))/per('orders');assert(obeyed>.6&&obeyed<.93,'orders followed '+obeyed);
  assert(per('back.given')>per('back.refused')&&per('back.refused')>.08,'most give the place back, some do not');
  assert(per('clashes')>=6&&per('clashes')<=30,'contacts '+per('clashes'));
  assert(mean(hot)>.2&&mean(hot)<4,'open feuds at the end of a season '+mean(hot));
  assert(first[0]>first[1]*2.2,'the favourite runs new parts first '+first);
  for(const [k,[a,b]] of Object.entries(promised))assert(a+b>=3&&a&&(k==='noorders'||b),k+' is kept and broken '+[a,b]);
  assert.deepEqual(Object.keys(promised).sort(),['car','equal','exit','favour','lead','noorders','parts','upgrade']);
  const [good,bad]=Object.values(promised).reduce(([a,b],[c,d])=>[a+c,b+d],[0,0]);assert(good/(good+bad)>.35&&good/(good+bad)<.8,'promises kept '+good+' broken '+bad);
  for(const k of ['spoke','heard','unheard','letGo','looking','quietLook','defied','given','kept','caught','order','clash','truce','pact','pactBroken','promiseKept','promiseBroken',
    'numberOne','summit','feud','leaving','exit'])assert(per('log.'+k)>0,'AI drivers live through "'+k+'" too');
  assert(Math.max(...sizes)<90000,'save size '+Math.max(...sizes));
  console.log('Ten grids over six seasons in',((Date.now()-t0)/1000).toFixed(1)+' s, per season:',['orders','end.refused','back.given','back.refused','clashes','log.spoke','log.promiseKept','log.promiseBroken'].map(k=>k+' '+per(k).toFixed(1)).join(', '),
    '| feuds',mean(hot).toFixed(1),'| new parts',first.join(' to '),'| save',Math.round(mean(sizes)/1000)+' KB');
}
console.log('Politics passed.',lines.size,'different lines read. Betrayal answers',JSON.stringify(tally));
