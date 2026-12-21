// Garage decisions run on the session clock, outside the 480 Hz physics loop.
// Everything except an explicit change() is a read-only view of the car and race.
function createEngineer(sim,R,options={}) {
  const c=R?.player;
  if(!c?.pit || sim.SERIES.noPits || R.series==='kart' || R.mode==='attract')return null;
  const p=c.pit, wx=sim.weather, team=c.team.id, race=R.mode==='race', quali=R.mode==='osq';
  const career=options.career, gaps=options.gap||(()=>null), history=[];
  // Fictional personnel. Read measures how early they trust a forecast.
  // Strategy controls the crossover margin and the window for a cheap stop.
  const crews={
    mercedeez:['Alex Ward',92,91],ferrarei:['Luca Bassi',83,76],redbulb:['Erin Beck',90,94],
    mclaran:['Sam Mercer',93,87],racingbulbs:['Marco Riva',79,75],alpain:['Camille Rey',74,71],
    haaz:['Jess Cole',76,80],oddi:['Felix Haas',78,73],willyams:['Ben Walsh',85,82],
    faston:['Eva Cruz',86,84],calidac:['Nico West',72,69]
  };
  const juniors=['Eli Park','Noah Bell','Iris Meier','Anna Serra','Joe Hill','Lena Falk','Owen Frost',
    'Theo Moss','Rae Ellis','Elio Costa','Finn Rose','Ren Ito','Stef Martin','Max Ross','Kit Scott',
    'Ari Chen','Ines Vidal','Jules Roy','Mara Webb','Evan Cole','Alex Silva'];
  const ix=Math.max(0,sim.TEAMS.findIndex(t=>t.id===team))+(R.series==='f3'?11:0);
  const [name,read,strategy]=crews[team]||[juniors[ix%juniors.length],65+(ix*17+15)%21,63+(ix*13+12)%22];
  const profile={name,read,strategy,team};
  const points=new Map(career&&race?sim.career.standings(career).map(d=>[d.name,d.points]):[]);
  const frequency=['normal','essential','request'];
  let level=frequency.includes(options.level)?options.level:'normal';
  const nick=o=>o.name.split(' ').slice(1).join(' ')||o.name;
  const label=k=>({S:'softs',M:'mediums',H:'hards',I:'intermediates',W:'full wets'})[k];
  const pct=x=>Math.round(x*100)+'%';
  const lap=()=>Math.max(1,c.lap);
  const done=()=>c.out||c.finished||R.playerDone;
  const due=()=>race&&R.format==='feature'&&sim.SERIES.mandatory&&R.laps>=2&&!R.weather?.declared&&p.history.every(h=>h.from===h.to);
  const suggestion=(topic,text,plan=null)=>({topic,text,plan});
  const fmtTime=t=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0');
  const lastAt=new Map();
  const live=o=>o&&!o.out&&!o.gone&&!o.finished;
  const clearTrack=()=>!R.fl.sc&&!R.fl.red&&!['yellow','dyellow','sc','red'].includes(c.flag);
  let trend={},lastSample=-1,nextCall=0,quietUntil=0,lastStop=0,wetSince=-1,desired='',lastRain='',waterThen=null;
  let ahead=null,behind=null,position=1,order=[],lastRestart=0,rivalStop=null;
  function note(msg){
    const entry={...msg,lap:lap(),time:R.t};
    history.unshift(entry);
    if(history.length>32)history.pop();
    return entry;
  }
  function sample(){
    if(!race)return;
    order=sim.standings(R);
    position=order.indexOf(c)+1;
    const prev=ahead;
    ahead=order[position-2];behind=order[position];
    if(prev?.pit?.phase&&trend.ahead?.car===prev&&trend.ahead.gap<3.2)
      rivalStop={name:nick(prev),time:R.t};
    if(rivalStop&&(R.t-rivalStop.time>24||p.phase||!clearTrack()))rivalStop=null;
    for(const [side,other] of [['ahead',ahead],['behind',behind]]) {
      const prev=trend[side],inLane=!!p.phase||other?.pit?.phase;
      if(!live(other)||inLane||!clearTrack()||Math.abs(sim.total(c)-sim.total(other))>=sim.T.len){
        trend[side]=null;continue;
      }
      const gap=side==='ahead'?gaps(c,other):gaps(other,c);
      if(!Number.isFinite(gap)||gap<0){trend[side]=null;continue;}
      const z=prev?.car===other&&R.t-prev.time<3?prev:{car:other,points:[]};
      z.gap=gap;z.time=R.t;
      if(!z.points.length||R.t-z.points.at(-1).t>=1)z.points.push({t:R.t,gap});
      while(z.points.length&&R.t-z.points[0].t>21)z.points.shift();
      const start=z.points[0];
      z.seconds=R.t-start.t;
      z.gain=z.seconds>=13?start.gap-gap:0;
      trend[side]=z;
    }
  }
  function traffic(side){
    const front=side==='ahead',o=front?ahead:behind,z=trend[side];
    const tag=front?'Car ahead':'Car behind';
    if(!live(o))return suggestion(tag,front?(position===1?'You’re leading. We’ll watch the gap behind.':'No running car in front on this lap.'):'No running car behind you.');
    const who=nick(o);
    if(o.pit?.phase)return suggestion(tag,who+' is in the pits. Watch the exit.');
    if(!z)return suggestion(tag,who+' is '+side+'. Waiting for a clean timing split.');
    const diff=z.gain,trendText=Math.abs(diff)>=.22?
      (front?(diff>0?'You’ve gained ':'You’ve lost '):(diff>0?'They’ve gained ':'They’ve lost '))+
        Math.abs(diff).toFixed(1)+'s in '+Math.round(z.seconds)+'s.':
      z.seconds>=13?'The gap is steady.':'They’re on '+label(o.pit.compound)+'.';
    return suggestion(tag,who+', '+z.gap.toFixed(1)+'s '+side+'. '+trendText);
  }
  function weatherReport(){
    const w=R.weather;
    if(!w||w.fixedDry)return suggestion('Weather','Dry circuit. No rain expected this session.');
    const secs=Math.round(w.lapTime*(.46+(read-65)*.009)), f=wx.forecast(w,secs);
    const worst=w.sectors.indexOf(Math.max(...w.sectors));
    const local=Math.max(...w.sectors)-Math.min(...w.sectors)>.12;
    const now=local?'Sector '+(worst+1)+' is wettest at '+pct(w.sectors[worst])+'.':
      wx.label(c.rain||0)+' here. '+pct(w.mean)+' water on the line.';
    const outlook=f.label===wx.label(c.rain||0)?'Similar conditions':f.rain<.04?'Rain easing off':f.label;
    return suggestion('Weather',now+' '+outlook+' in '+secs+'s. Rain chance '+f.chance+'%.');
  }
  function rivalReport(){
    const rivals=[ahead,behind].filter(live);
    return suggestion('Rival tyres',rivals.map(o=>nick(o)+(o.pit.phase?' is in the pits.':
      ' on '+label(o.pit.compound)+', '+o.pit.age.toFixed(1)+' laps old.')).join(' ')||
      'No cars running immediately ahead or behind.');
  }
  // Estimate lane loss against the normal route. Once cars have stopped, use
  // their measured lane times, excluding queues and wing changes. Nobody knows
  // another team's next stop or whether traffic will delay our own release.
  function rejoin(){
    if(!sim.pitWindow(R))return suggestion('Pit exit','The pit window is closed.');
    const a=sim.T.pit,entry=p.assist?a.entry:a.manual;
    const observed=[];
    for(const o of order)for(const h of o.pit.history)
      if(h.laneTime&&!h.wing&&h.wait<.5)observed.push(h.laneTime);
    observed.sort((x,y)=>x-y);
    const safety=R.fl.sc&&R.fl.sc.phase!=='gone';
    const pace=safety?Math.max(22,R.fl.sc.u||30):Math.max(36,sim.T.len/(c.bestLap||sim.T.est)*1.21);
    const lane=observed[Math.floor(observed.length/2)]||
      (a.limit-entry)*2/(pace+a.speed)+(a.clear-a.limit)/a.speed+
      (a.merge-a.clear)/36+1.9+2.5*sim.SERIES.pitScale;
    const wing=p.wing==='change'||(p.wing==='auto'&&(c.dmg.fwL+c.dmg.fwR>=.22||c.dmg.lost.fwL||c.dmg.lost.fwR));
    const loss=Math.max(2,Math.round(lane+(wing?3.25*sim.SERIES.pitScale:0)-(a.merge-entry)/pace));
    const following=order.slice(position).filter(o=>live(o)&&!o.pit.phase&&sim.total(c)-sim.total(o)<sim.T.len);
    const times=following.map(o=>gaps(o,c));
    const uncertain=times.some(t=>!Number.isFinite(t))||R.t<18||safety;
    const result=uncertain?'Rejoin position uncertain.':'Estimated rejoin P'+(position+times.filter(t=>t<loss).length)+' if everyone else stays out.';
    return suggestion('Pit exit','We’d lose about '+loss+'s in the pits. '+result);
  }
  function crossover(){
    const w=R.weather;
    if(!w)return 0;
    // Teams only receive the same uncertain forecast available to the player.
    const trust=.085+(read-65)*.003;
    const water=w.mean*(.84-trust)+w.max*.16+w.ahead.rain*trust;
    const margin=.012+(95-strategy)*.001;
    if(p.compound==='W'&&water>.52-margin)return 2;
    if(p.compound==='I'&&water>.164-margin&&water<.52+margin)return 1;
    if(!wx.wet(p.compound)&&water<.164+margin)return 0;
    return water>.52?2:water>.164?1:0;
  }
  function pick(at=lap()){
    const type=crossover();
    if(type)return type===2?'W':'I';
    const left=race?R.laps-at:2;
    const dry=['S','M','H'].filter(k=>!due()||k!==p.compound);
    return dry.find(k=>sim.COMPOUNDS[k].life>=left-.04)||dry.at(-1);
  }
  function proposal(reason,k,wing=p.wing){
    const win=sim.pitWindow(R);
    if(!win||win.first!==lap()||p.skip)return null;
    const plan={lap:lap(),compound:k,wing};
    if(p.call&&p.next===k&&wing===p.wing)return null;
    return suggestion('Strategy',reason+' Box this lap for '+label(k)+(wing==='change'?' and a new wing.':'.'),plan);
  }
  function garage(){
    const win=sim.pitWindow(R);
    if(!win)return suggestion('Strategy',quali?'One flying lap. No stop available.':p.phase?'Pit entry committed. The crew has the call.':'The pit window is closed.');
    const k=pick(),a=win.next;
    let offer;
    if(!p.skip){
      if(c.dmg.fwL+c.dmg.fwR>.25)offer=proposal('Front wing damage.',k,'change');
      else if(k!==p.compound&&(wx.wet(k)||wx.wet(p.compound))){
        const reason=k==='W'?'Too much standing water.':k==='I'&&!wx.wet(p.compound)?
          'It’s getting too wet for slicks.':'There’s a dry line forming.';
        offer=proposal(reason,k);
      }
      else if(p.wear>.78)offer=proposal('We’re losing grip.',k);
      else if(due()&&lap()===R.laps-1)offer=proposal('We still need a second compound.',k);
      else if(R.fl.sc&&a&&a.lap>lap()&&a.lap-lap()<=1&&sim.COMPOUNDS[k].life>=R.laps-lap()-.08)
        offer=proposal('We can save time under the safety car.',k);
      else if(rivalStop&&a?.lap===lap()+1&&p.wear>.44&&sim.COMPOUNDS[k].life>=R.laps-lap()&&
              R.t-rivalStop.time>1+(95-strategy)*.18)
        offer=proposal(rivalStop.name+' has pitted. We can cover the undercut.',k);
    }
    if(offer)return offer;
    if(a)return suggestion('Strategy','Box '+(a.lap===lap()?'this lap':'at the end of lap '+a.lap)+' for '+label(a.compound)+'. '+(p.assist?'Pit assist is on.':'Manual entry on the '+(sim.T.pit.side>0?'left.':'right.')));
    if(due())return suggestion('Strategy','We still need two compounds. Schedule a stop by lap '+(R.laps-1)+'.');
    return suggestion('Strategy',p.skip?'Staying out. No further stop scheduled.':'No stop planned. We’ll monitor the '+label(p.compound)+'.');
  }
  function tyreReport(){
    const remain=Math.max(0,1-p.wear), life=sim.COMPOUNDS[p.compound].life;
    const estimate=p.age>.3&&p.wear>.02?p.age*remain/p.wear:life*remain;
    const advice=p.heat>.45?'They’re overheating on the dry line.':c.aqua>.05?'Standing water. Ease off before the puddles.':
      p.wear>.8?'Grip is dropping quickly.':'Roughly '+estimate.toFixed(1)+' laps left at this wear rate.';
    return suggestion('Tyres',sim.COMPOUNDS[p.compound].name+' tyres, '+pct(remain)+' left. '+advice);
  }
  function carReport(){
    const d=c.dmg,items=[];
    if(d.fwL+d.fwR>.055)items.push('front wing');
    if(d.rw>.055)items.push('rear wing');
    if(d.floor>.055)items.push('floor');
    if(d.susp.some(x=>x>.055))items.push('suspension');
    const status=items.length?'Damage to the '+items.join(' and ')+'.':'No significant damage.';
    const suffix=sim.SERIES.ers?' Battery at '+pct(c.ers.soc/c.ers.store)+'. '+sim.ERS_MODES[c.ers.mode]+' mode.':
      R.weather?.restricted?' DRS is suspended.':c.sm?' DRS is open.':' DRS is closed.';
    return suggestion('Car status',status+suffix);
  }
  function teammate(){
    const mates=order.filter(o=>o!==c&&o.team.id===team);
    return suggestion('Team',mates.length?mates.map(o=>nick(o)+(o.out?' is out.':' P'+(order.indexOf(o)+1)+(o.pit?.phase?', in the pits.':', on '+label(o.pit.compound)+'.'))).join(' '):'No team-mate in this session.');
  }
  function raceReport(){
    const penalties=c.pen.time?' You have '+c.pen.time+'s in penalties.':c.pen.warn?' Track limits, '+c.pen.warn+' of '+R.rules.warnings+' warnings.':'';
    if(race)return suggestion('Race update','P'+position+', lap '+lap()+' of '+R.laps+'. '+(position===1?'You’re leading.':nick(order[0])+' leads.')+penalties);
    return suggestion('Lap time',quali?(c.lapInv?'Lap deleted.':'One timed lap. Keep it inside the white lines.'):
      c.bestLap?'Best lap '+fmtTime(c.bestLap)+'. Last lap '+fmtTime(c.lastLap)+'.':'We’re waiting for your first valid lap.');
  }
  // Requests are tied to the actual pair, team policy and current standings.
  // No position, pace, reputation or contract changes are applied by the radio.
  function orderRequest(){
    if(!career||!race||lap()<2||R.laps-lap()>2||!clearTrack()||p.call)return null;
    const side=[trend.ahead,trend.behind].find(z=>z&&z.car.team.id===team&&z.gap<1.65&&z.seconds>=13&&!z.car.pit.call);
    if(!side)return null;
    const o=side.car,who=nick(o),behindMe=side===trend.behind;
    const id=JSON.stringify([R.series,team,...[c.name,o.name].sort()]);
    const heat=career.market?.press?.pairs?.[id]?.heat||0;
    const advantage=(points.get(o.name)||0)-(points.get(c.name)||0);
    const leader=team==='redbulb'||team==='ferrarei';
    if(behindMe && side.gain>.22 && (advantage>18||leader&&advantage>4))
      return suggestion('Team request',who+' is ahead in the championship and closing. Let them through if it’s safe.');
    if(!behindMe && heat>=46 && lap()===R.laps)
      return suggestion('Team request','Hold position behind '+who+'. We need both cars home.');
    if(heat>60||side.gap<.65&&lap()===R.laps)
      return suggestion('Team request','You’re free to race '+who+'. Give each other room.');
    return null;
  }
  function ask(topic){
    sample();
    const fn={weather:weatherReport,strategy:garage,tyres:tyreReport,car:carReport,team:teammate,rejoin,rivals:rivalReport,
      race:raceReport,ahead:()=>traffic('ahead'),behind:()=>traffic('behind')}[topic];
    return fn?note(fn()):null;
  }
  // Poll at most three times a second. Conditions are re-evaluated at send
  // time rather than stacking messages that would be stale by the next corner.
  function poll(blocked=false){
    if(done()||R.state!=='run'||R.t-lastSample<.36)return null;
    const t=lastSample=R.t;
    if(lastRestart!==R.fl.restarts){lastRestart=R.fl.restarts;trend={};quietUntil=t+5;}
    sample();
    const k=pick(),w=R.weather;
    if(k!==desired){wetSince=desired?t:0;desired=k;}
    if(p.phase||blocked||t<5||level==='request'||t<quietUntil)return null;
    function send(id,msg,delay=60,urgent=false) {
      if(!msg||(!urgent&&(level==='essential'||t<nextCall))||t-(lastAt.get(id)??-Infinity)<delay)return null;
      lastAt.set(id,t);
      quietUntil=t+(urgent?11:9);nextCall=t+23+(100-strategy)*.22;
      return note(msg);
    }
    const lapNow=lap(),win=sim.pitWindow(R),dist=sim.pitDistance(c);
    const available=win?.first===lapNow&&c.lap>0&&dist>Math.max(140,c.u*3);
    const mismatch=k!==p.compound&&(wx.wet(k)||wx.wet(p.compound));
    let m;
    if(available&&!p.skip&&(!mismatch||t-wetSince>2+(95-strategy)*.19)){
      const call=garage();
      if(call.plan&&(m=send('offer/'+lapNow+'/'+k+'/'+call.plan.wing,call,Infinity,true)))return m;
    }
    if(p.history.length>lastStop){
      lastStop=p.history.length;
      const stop=p.history.at(-1);
      if(t-p.startTime<45&&(m=send('out/'+lastStop,suggestion('Pit exit','Stop complete in '+stop.time.toFixed(2)+'s. You’re on '+label(stop.to)+'.'),Infinity)))return m;
    }
    if(p.call&&c.lap>0&&dist<Math.max(870,c.u*19)&&dist>380&&
      (m=send('box/'+lapNow,suggestion('Pit entry','Box this lap. '+label(p.next).replace(/^./,s=>s.toUpperCase())+
        ' ready. Entry on the '+(sim.T.pit.side>0?'left.':'right.')),Infinity,true)))return m;
    if(R.fl.sc)return null;
    if(c.pen.time&&race&&lapNow===R.laps&&trend.behind&&trend.behind.gap<c.pen.time+2){
      const need=c.pen.time-behind.pen.time;
      if(need>0&&(m=send('penalty',suggestion('Penalty','You need '+need+'s over '+nick(behind)+'. The gap is '+trend.behind.gap.toFixed(1)+'s.'),Infinity,true)))return m;
    }
    if(w){
      const rain=wx.label(w.intensity),prev=lastRain;
      if(!lastRain)lastRain=rain;
      if(waterThen==null)waterThen=w.mean;
      if((rain!==prev&&prev||Math.abs(w.mean-waterThen)>.21)&&
         (m=send('change',weatherReport(),43,true))){lastRain=rain;waterThen=w.mean;return m;}
      if(w.ahead.rain>w.intensity+.26&&w.ahead.chance>55&&
         (m=send('inbound',weatherReport(),85,true)))return m;
    }
    if(level==='essential'||t<nextCall)return null;
    if(t<18&&!quali){
      const text=w&&w.max>.12?(w.mean>.5?'Watch the spray.':'The track is damp.')+
        ' You’re on '+label(p.compound)+'. We’ll monitor the crossover.':
        race?(win?.next?'First stop, lap '+win.next.lap+' for '+label(win.next.compound)+'.':'No scheduled stop. Let’s look after the '+label(p.compound)+'.'):
        'Radio check. We’re tracking tyre wear and your lap times.';
      if((m=send('start',suggestion('Pit wall',text),Infinity)))return m;
    }
    if(quali)return null;
    if((m=send('order',orderRequest(),Infinity)))return m;
    for(const side of ['behind','ahead']){
      const z=trend[side];
      if(z&&z.gap<=(side==='behind'?2.5:8)&&z.gain>=.26&&
        (m=send(side,traffic(side),49)))return m;
    }
    if(sim.SERIES.ers&&c.ers.soc/c.ers.store<.13&&c.ers.mode!==0&&lapNow<R.laps&&
       (m=send('energy',suggestion('Energy','Battery below 13%. Try Harvest for the next few corners.'),90)))return m;
    if(p.wear>.56&&p.wear<.8&&!p.call&&lapNow<R.laps&&(m=send('wear/'+lastStop,tyreReport(),Infinity)))return m;
    if(race&&lapNow===R.laps&&t>24&&(m=send('finish',raceReport(),Infinity)))return m;
    if(race&&trend.ahead?.gap<3&&(m=send('ahead',traffic('ahead'),68)))return m;
    if(race&&trend.behind?.gap<2&&(m=send('behind',traffic('behind'),68)))return m;
    if(c.bestLap&&c.lastLap&&!c.lastInv&&lapNow>=2&&
       (m=send('lap/'+lapNow,suggestion('Lap time','Last lap '+fmtTime(c.lastLap)+'. '+(c.lastLap===c.bestLap?'That’s your best so far.':'Your best is '+fmtTime(c.bestLap)+'.')),Infinity)))return m;
    return null;
  }
  function change(plan){
    if(!sim.changePlan(R,plan))return null;
    quietUntil=R.t+12;nextCall=R.t+24;
    return note(suggestion('Confirmed',plan.cancel?'Understood. Next stop cancelled.':
      'Copy. Box '+(plan.lap===lap()?'this lap':'on lap '+plan.lap)+' for '+label(plan.compound)+'. '+({keep:'Keep the wing.',change:'Replace the front wing.',auto:'Wing check on arrival.'})[plan.wing]));
  }
  return {profile,history,poll,ask,change,pick,label,due,weatherReport,
    get level(){return level;},set level(v){if(frequency.includes(v))level=v;}};
}
