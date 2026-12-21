// Expand the compact archive only when reading or exporting it. Never read
// mutable team assignments when attributing results from an earlier round.
function readCareerHistory(SIM,C) {
  const car=SIM.career,book=C.market.archive,{category,labels}=car.archive;
  const teams=Object.fromEntries(Object.values(SIM.LADDER).flat().map(t=>[t.id,t.name]));
  const names={...book.names},player=C.driver.id,latest=2026+C.season;
  const series=['f1','f2','f3','kart'],seasons=[],moves=[],ratings=[];
  const team=id=>teams[id]||({reserve:'Reserve pool',regional:'Regional training'})[id]||'—';
  const seriesName=s=>s==='kart'?'Karting':s==='all'?'All series':s.toUpperCase();
  const fields=['starts','wins','podiums','poles','fl','points','dnf','sprintWins','titles'];
  const totals=()=>Object.fromEntries(fields.map(k=>[k,0]));
  const line=(id,name)=>({id,name,...totals(),best:null,rank:null});
  const add=(a,b)=>{
    for(const k of fields)a[k]+=b[k]||0;
    if(b.best&&(!a.best||b.best<a.best))a.best=b.best;
  };
  const medalOrder=(a,b)=>b.titles-a.titles||b.wins-a.wins||b.podiums-a.podiums||b.points-a.points||a.name.localeCompare(b.name);
  const resultOrder=(a,b)=>b.points-a.points||b.wins-a.wins||(a.best||99)-(b.best||99);
  function score(d,r) {
    d.starts++;d.points+=r.points;
    if(r.pos===1){d.wins++;if(r.format==='sprint')d.sprintWins++;}
    if(r.pos&&r.pos<=3)d.podiums++;
    if(r.pole)d.poles++;
    if(r.fast)d.fl++;
    if(!r.pos)d.dnf++;
    if(r.pos&&(!d.best||r.pos<d.best))d.best=r.pos;
  }
  function decode(y,s,g) {
    const year=y.year,active=y.active===s,jr=s==='f2'||s==='f3';
    const table=new Map(),byTeam=new Map(SIM.LADDER[s].map(t=>[t.id,{...line(t.id,t.name),team:t.id}]));
    const season={year,series:s,active,rounds:g.rounds,partial:!!g.prior,offset:g.offset||0};
    // Only issue a title after every session, including the last feature.
    const count=g.rounds.length*(jr?2:1);
    season.held=season.offset+g.races.filter(Boolean).length;
    season.final=season.held===count;
    for(const p of g.drivers){
      let d=table.get(p.id);
      if(!d){
        d={...line(p.id,names[p.id]),teams:[],finishes:[]};
        table.set(p.id,d);
      }
      d.team=p.team;d.teams.push(p.team);d.age=p.age;d.values=p.values;
    }
    for(const [id,pts,bestResult] of g.prior||[]){
      const d=table.get(id);
      d.points=pts;d.prior=true;
      if(bestResult)d.best=SIM.LADDER[s].length*(s==='f3'||s==='kart'?3:2)-bestResult;
      byTeam.get(d.team).points+=pts;
    }
    season.races=Array.from({length:count},(_,i)=>{
      const e=g.races[i],round=jr?Math.floor(i/2)+1:i+1;
      const track=e?.track||g.rounds[round-1],format=e?.format||(jr?(i%2?'feature':'sprint'):s==='kart'?'final':'gp');
      const event={year,series:s,i,round,format,track,circuit:labels[track]||track,simulated:!!e?.simulated,
        state:e?'Held':i<season.offset?'Unavailable':'Upcoming',rows:[]};
      if(!e)return event;
      if(e.fastTime)event.fastTime=e.fastTime;
      const seen=new Set();
      for(let k=0;k<e.rows.length;k+=4){
        const ix=e.rows[k],p=g.drivers[ix],grid=Math.abs(e.rows[k+1]),pos=e.rows[k+2];
        const r={id:p.id,name:names[p.id],team:p.team,grid,pos,points:e.rows[k+3],estimated:e.rows[k+1]<0,
          fast:ix===e.fast,pole:grid===1&&format!=='sprint',format};
        event.rows.push(r);
        const d=table.get(p.id),t=byTeam.get(p.team);
        d.team=p.team;d.finishes.push(pos||99);
        score(d,r);score(t,r);
        if(seen.has(t.id))t.starts--;
        seen.add(t.id);
      }
      event.rows.sort((a,b)=>(a.pos||99)-(b.pos||99));
      return event;
    });
    const all=Array.from(table.values());
    for(const d of all){
      d.finishes.sort((x,y)=>x-y);
      if(d.values)ratings.push({year,series:s,id:d.id,name:d.name,teams:d.teams,age:d.age,values:d.values});
    }
    // The feeder simulation uses best result and overall. The playable
    // junior ladder counts back every finishing position, then pole count.
    function order(a,b) {
      if(s==='f1')return resultOrder(a,b)||a.name.localeCompare(b.name);
      if(a.points!==b.points)return b.points-a.points;
      if(!active)return (a.best||99)-(b.best||99)||(b.values?.[0]||0)-(a.values?.[0]||0)||a.id.localeCompare(b.id);
      for(let i=0;i<a.finishes.length;i++)if(a.finishes[i]!==b.finishes[i])return a.finishes[i]-b.finishes[i];
      return b.poles-a.poles||a.name.localeCompare(b.name);
    }
    season.drivers=all.filter(d=>d.starts||d.prior||!season.held);
    season.teams=[...byTeam.values()];
    if(season.held){
      season.drivers.sort(order);season.teams.sort(resultOrder);
      for(const rows of [season.drivers,season.teams])rows.forEach((d,i)=>{
        d.rank=i+1;
        if(!i&&season.final)d.titles=1;
      });
    }
    if(s==='f1'){
      const dev=C.market.dev;
      for(const d of season.teams){
        const i=car.development.ids.indexOf(d.id);
        d.pace=(y.trend||dev.trend).map(row=>row[i]);
        d.engine=car.development.names[y.units?.[i]||dev.teams[d.id].pu];
      }
    }
    return season;
  }

  for(const y of book.years){
    const start=ratings.length;
    for(const s of series)seasons.push(decode(y,s,y.groups[s]));
    const racing=new Set(ratings.slice(start).map(r=>r.id));
    for(const p of Object.values(y.pool))if(!racing.has(p.id))
      ratings.push({year:y.year,series:p.team==='reserve'?'f1':'regional',teams:[p.team],name:names[p.id],id:p.id,age:p.age,values:p.values});
    for(const move of y.moves)moves.push({...move,year:y.year,name:names[move.id]});
  }
  const current=book.years.at(-1);
  for(const [id,deal] of Object.entries(current.deals)){
    const from=book.seats[id],to=deal.team;
    moves.push({id,name:names[id],year:latest+1,round:0,signed:deal.round,end:deal.end,role:deal.role,from,to,pending:true,
      kind:from===to?'Renewal':category[from]==='f2'?'Promotion':'Signing'});
  }
  // Pre-archive careers kept just a personal summary plus a champion's name.
  // Keep that evidence separate from complete tables. Never infer lost rounds.
  const legacy=C.history.filter(h=>2026+h.season<book.years[0].year).map(h=>({...h,series:h.series||'f1',year:2026+h.season}));
  // The development office retained a limited set of year-end engine
  // suppliers and car scores. They don't include a full points table.
  const legacyCars=(C.market.dev.history||[]).filter(h=>h.year<book.years[0].year).map(h=>({
    year:h.year,summary:true,teams:car.development.ids.map((id,i)=>({
      id,engine:car.development.names[h.units[i]],pace:[h.scores[i]]
    }))
  })).sort((a,b)=>a.year-b.year);
  for(const h of legacy)if(h.overall)ratings.push({year:h.year,series:h.series,id:player,name:C.name,teams:h.pos?[h.team]:['reserve'],age:null,values:[h.overall]});
  ratings.sort((a,b)=>a.year-b.year||series.indexOf(b.series)-series.indexOf(a.series)||a.name.localeCompare(b.name));
  const last=new Map();
  for(const r of ratings){
    const p=last.get(r.id);
    if(p&&p.year<r.year)r.change=r.values[0]-p.values[0];
    last.set(r.id,r);
  }
  // Two drivers in different generations can have the same display name.
  // Use the first year on file to distinguish them in historical lookups.
  const counts=new Map(),firstYear=new Map();
  for(const n of Object.values(names))counts.set(n,(counts.get(n)||0)+1);
  for(const r of ratings)if(!firstYear.has(r.id))firstYear.set(r.id,r.year);
  const identify=id=>counts.get(names[id])>1?names[id]+' ('+(firstYear.get(id)||id)+')':names[id];
  const matches=(f,s)=>f==='all'||f===s;
  function allTime(f='all',clubs=false){
    const list=new Map();
    function get(id,name,year) {
      if(!list.has(id))list.set(id,{...line(id,name),first:year,last:year,years:new Set()});
      const d=list.get(id);d.years.add(year);d.first=Math.min(year,d.first);d.last=Math.max(year,d.last);
      return d;
    }
    for(const g of seasons)if(matches(f,g.series)&&g.held){
      for(const row of clubs?g.teams:g.drivers){
        const d=get(row.id,row.name,g.year);
        add(d,row);d.partial=!!(g.partial||d.partial);
        d.team=clubs?d.id:row.team;
      }
    }
    // Only totals explicitly present in an old summary can be credited.
    if(!clubs)for(const h of legacy)if(matches(f,h.series)){
      if(h.pos){
        const d=get(player,C.name,h.year);
        d.partial=true;d.points+=h.points||0;d.wins+=h.wins||0;
        // Wins are the only guaranteed starts and podiums in a legacy summary.
        d.starts+=h.wins||0;d.podiums+=h.wins||0;
        d.best=d.wins?1:d.best;
        if(!d.team)d.team=h.team;
      }
      if(h.champion){
        const ids=Object.keys(names).filter(k=>names[k]===h.champion);
        const id=h.champion===C.name?player:ids.length===1?ids[0]:'legacy/'+h.champion;
        const d=get(id,h.champion,h.year);d.titles++;d.partial=true;
      }
    }
    return Array.from(list.values(),v=>({...v,years:v.years.size})).sort(medalOrder);
  }
  function duels(id,f='all') {
    const rows=new Map(),summary=new Map();
    const init=other=>({id:other.id,name:other.name,shared:0,q:0,oq:0,w:0,ow:0,points:0,against:0,podiums:0,otherPodiums:0});
    for(const g of seasons)if(matches(f,g.series))for(const e of g.races){
      const me=e.rows.find(r=>r.id===id);
      if(!me)continue;
      for(const p of e.rows)if(p.team===me.team&&p.id!==id){
        const key=[g.year,g.series,me.team,p.id].join('/');
        if(!rows.has(key))rows.set(key,{...init(p),year:g.year,series:g.series,team:p.team});
        if(!summary.has(p.id))summary.set(p.id,init(p));
        for(const d of [rows.get(key),summary.get(p.id)]){
          d.shared++;d.points+=me.points;d.against+=p.points;
          if(me.pos&&me.pos<=3)d.podiums++;
          if(p.pos&&p.pos<=3)d.otherPodiums++;
          if(e.format!=='sprint'&&me.grid&&p.grid&&me.grid!==p.grid)d[me.grid<p.grid?'q':'oq']++;
          if(me.pos!==p.pos)d[(me.pos||99)<(p.pos||99)?'w':'ow']++;
        }
      }
    }
    return {overall:[...summary.values()].sort((a,b)=>b.shared-a.shared),byYear:[...rows.values()]};
  }
  function records(f='all') {
    const lines=allTime(f),stats=[];
    const update=(label,value,name,where)=>{
      if(!value)return;
      let d=stats.find(x=>x.label===label);
      if(!d){d={label,value:0,holders:[]};stats.push(d);}
      if(value>d.value){d.value=value;d.holders=[];}
      if(value===d.value)d.holders.push({name,where});
    };
    for(const [k,title] of Object.entries({titles:'Championships',wins:'Race wins',podiums:'Podiums',poles:'Pole positions',fl:'Fastest laps',starts:'Starts',points:'Points'})){
      for(const d of lines)update(title,d[k],identify(d.id)||d.name,'');
    }
    const streaks=new Map(),laps=new Map();
    for(const g of seasons)if(matches(f,g.series)){
      const where=seriesName(g.series)+' '+g.year;
      if(g.final)for(const d of g.drivers){
        update('Wins in a season',d.wins,identify(d.id),where);
        update('Points in a season',d.points,identify(d.id),where);
      }
      for(const e of g.races)for(const r of e.rows){
        const key=g.series+'/'+r.id;
        const run=r.pos===1?(streaks.get(key)||0)+1:0;
        streaks.set(key,run);
        const name=identify(r.id);
        update('Consecutive wins',run,name,where);
        if(r.pos&&r.grid>r.pos)update('Places gained',r.grid-r.pos,name,where+' · '+e.circuit);
        if(r.pos===1)update('Win from deepest grid slot',r.grid,name,where+' · '+e.circuit);
        if(r.fast&&e.fastTime){
          const id=g.series+'/'+e.track,record=laps.get(id);
          if(!record||e.fastTime<record.value)laps.set(id,{label:seriesName(g.series)+' lap record · '+e.circuit,value:e.fastTime,unit:'s',holders:[]});
          if(e.fastTime===laps.get(id).value)laps.get(id).holders.push({name,where:g.year+' · '+team(r.team)});
        }
      }
    }
    return stats.concat([...laps.values()]);
  }
  return {player,latest,series,teams,names,identify,team,category,seriesName,labels,legacy,legacyCars,seasons,ratings,moves,allTime,duels,records,fields};
}
