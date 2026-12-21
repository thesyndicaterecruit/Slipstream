  const historyBook=(()=>{
    const body=$('cBody');
    const tabs={seasons:'Seasons',results:'Results',ratings:'Ratings',records:'Records',mates:'Teammates',
      moves:'Transfers',teams:'Teams',hall:'Hall of Fame',export:'Export'};
    const formats={gp:'GP',feature:'Feature',sprint:'Sprint',final:'Final'};
    let b,state,stack=[];
    const entry=()=>`<button id="hbOpen"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z"/></svg><b>Career history</b><span>Stats &amp; records &nbsp;›</span></button>`;
    const series=s=>b.seriesName(s);
    const club=t=>b.team(t);
    const crest=t=>teamById(t)?LIVERIES.crest(t):'';
    const colour=t=>({calidac:'#c0cde1',redbulb:'#5976ff',faston:'#00c9a8',oddi:'#ff465c'}[t]|| (teamById(t)?css(teamById(t).col):'#6c8ab7'));
    const pos=n=>n?'P'+n:'—';
    const racePos=r=>r.pos||'DNF';
    const player=d=>d===b.player?' class="hbMine"':'';
    const name=(id,n=b.identify(id))=>`<button data-hdriver="${esc(id)}" class="hbName">${esc(n)}${id===b.player?'<i>YOU</i>':''}</button>`;
    const team=(t,link=true)=>`<${link?'button':'span'} class="hbTeam" ${link?'data-hteam="'+esc(t||'')+'"':''}>${crest(t)}${esc(club(t))}</${link?'button':'span'}>`;
    const options=(pairs,chosen)=>pairs.map(([v,k])=>`<option value="${esc(v)}" ${String(chosen)===String(v)?'selected':''}>${esc(k)}</option>`).join('');
    const select=(key,label,pairs)=>`<label class="hbSelect"><span>${esc(label)}</span><select data-hkey="${key}" aria-label="${esc(label)}">${options(pairs,state[key])}</select></label>`;
    const group=(key,choices)=>`<div class="hbSwitch">${Object.entries(choices).map(([v,t])=>
      `<button data-hswitch="${key}" data-value="${v}" aria-pressed="${state[key]===v}">${t}</button>`).join('')}</div>`;
    const header=(title,subtitle='')=>`<div class="hbHeading"><b>${esc(title)}</b><span>${esc(subtitle)}</span></div>`;
    const note=t=>`<p class="hbNote">${esc(t)}</p>`;
    const empty=t=>`<div class="hbEmpty">${esc(t)}</div>`;
    const stats=items=>`<div class="hbNumbers">${items.map(([k,v])=>`<div><small>${esc(k)}</small><b>${esc(v??'—')}</b></div>`).join('')}</div>`;
    const table=(heads,rows,extra='')=>`<div class="hbGrid"><table class="hbTable ${extra}"><thead><tr>${heads.map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    const cells=values=>values.map(v=>`<td>${v??'—'}</td>`).join('');
    const current=()=>b.seasons.find(g=>g.year===state.year&&g.series===state.s);
    const old=()=>b.legacy.find(g=>g.year===state.year&&g.series===state.s);
    const scope=()=>b.seasons.filter(g=>state.s==='all'||g.series===state.s);
    const years=()=>[...new Set([...scope(),...b.legacy.filter(g=>(state.s==='all'||g.series===state.s)&&state.page!=='teams')].map(g=>g.year))].sort((a,b)=>b-a);
    function yearPicker(){
      const list=years();
      if(!list.includes(state.year))state.year=list[0];
      const i=list.indexOf(state.year);
      return `<div class="hbYear"><button data-hyear="-1" aria-label="Previous year" ${i===list.length-1?'disabled':''}>‹</button>
        ${select('year','Season',list.map(y=>[y,y]))}<button data-hyear="1" aria-label="Next year" ${i===0?'disabled':''}>›</button></div>`;
    }
    function drivers(any=false){
      const list=Object.keys(b.names).filter(id=>id!==b.player).map(id=>[id,b.identify(id)]).sort((a,d)=>a[1].localeCompare(d[1]));
      list.unshift([b.player,b.names[b.player]+' · You']);
      if(any)list.unshift(['any','All drivers']);
      return select('driver','Driver',list);
    }
    const seasonLabel=g=>g.final?'Final standings':g.held?g.held+' of '+g.races.length+' races':'Pre-season';
    const status=g=>g.partial?note('Earlier rounds only have points totals. Race statistics cover the saved results.'):'';
    function legacy(h){
      return header(h.year+' · '+series(h.series),'Season summary')+
        stats([['Your finish',pos(h.pos)],['Points',h.points],['Wins',h.wins],['Overall',h.overall]])+
        note('Champion · '+(h.champion||'Unknown')+'   /   Your team · '+(h.pos?club(h.team):'Reserve'))+
        empty('This season ended before detailed archiving began. The old save kept the summary above.');
    }
    const sortHead=(key,text)=>`<button data-hsort="${key}" aria-pressed="${state.order===key}">${text}${state.order===key?state.up?' ↑':' ↓':''}</button>`;
    function sorted(arr){
      if(!state.order)return arr;
      const k=state.order;
      return arr.slice().sort((a,d)=>((d[k]??-1)-(a[k]??-1))*(state.up?-1:1));
    }
    function standings(){
      const g=current(),clubs=state.group==='teams';
      if(!g)return legacy(old());
      const list=clubs?g.teams:g.drivers,lead=list[0],id=lead?.team;
      const hero=!g.held?note('Opening grid · The championship starts with the first classified race.'):
        `<div class="hbLead" style="--accent:${colour(id)}">${crest(id)}<div><small>${series(g.series)} · ${clubs?'Constructors':'Drivers'}${g.final?' champion':' leader'}</small>
          <strong>${esc(lead.name)}</strong></div>
          ${stats([['Points',lead.points],['Wins',lead.wins],['Podiums',lead.podiums],['Margin',list[1]?'+'+(lead.points-list[1].points):'—']])}</div>`;
      return hero+status(g)+header(seasonLabel(g),g.year+' · '+series(g.series))+
        table(['Pos',clubs?'Constructor':'Driver',clubs?'Line-up':'Team','Starts','Wins','Podiums','Poles','FL','DNFs','Best','Pts'],
          list.map(d=>{
            const teams=clubs?g.drivers.filter(p=>p.teams.includes(d.id)).map(p=>p.name.split(' ').at(-1)).join(' / '):
              d.teams.map(t=>team(t)).join(' ');
            return `<tr${player(d.id)}><td class="hbRank">${d.rank||'—'}</td><td>${clubs?team(d.id):name(d.id)}</td>
              <td>${clubs?esc(teams):teams}</td>${cells([d.starts,d.wins,d.podiums,d.poles,d.fl,d.dnf,pos(d.best),`<strong>${d.points}</strong>`])}</tr>`;
          })) + note('Select a driver to open their results across seasons, or a team for its performance chart. FL counts fastest laps.');
    }
    const trackCode={sakheer:'BAH',melbun:'AUS',suzooka:'JPN',monoco:'MON',montreel:'CAN',silverstown:'GBR',spa:'BEL',sandfoort:'NED',
      monzza:'ITA',marinabae:'SGP',interlagoon:'BRA',yasmarinaa:'UAE',lonnato:'LON',ghenk:'GHE',brandum:'BRD',worldfinal:'OK'};
    const legend=()=>`<div class="hbLegend"><span><i class="hbFL"></i>Fastest lap</span><span><i class="hbP1"></i>Win</span><span><i class="hbP2"></i>Second</span><span><i class="hbP3"></i>Third</span><span>◆ Pole</span><span>DNF · Retired</span></div>`;
    function box(e,id){
      if(!e)return '<td></td>';
      const r=e.rows.find(p=>p.id===id);
      const detail=e.circuit+' · '+formats[e.format]+' · '+(r?club(r.team)+' · Grid '+pos(r.grid)+' · '+(r.pos?pos(r.pos):'DNF')+
        ' · '+r.points+' pts'+(r.fast?' · Fastest lap'+(e.fastTime?' '+fmt(e.fastTime):''):'')+(r.pole?' · Pole':''):e.state==='Held'?'No start':e.state);
      const style=!r?'':r.fast?'hbFL':!r.pos?'hbDNF':r.pos<=3?'hbP'+r.pos:r.points?'hbPoint':'';
      return `<td><button class="hbCell ${style}" title="${esc(detail)}" aria-label="${esc(detail)}" data-hrace="${e.year}/${e.series}/${e.i}" ${!e.rows.length?'disabled':''}>
        ${r?racePos(r):e.state==='Upcoming'?'·':'—'}${r?.pole?'<i>◆</i>':''}</button></td>`;
    }
    const circuit=t=>`<abbr title="${esc(b.labels[t])}">${trackCode[t]||esc(t.toUpperCase().slice(0,3))}</abbr>`;
    function matrix(){
      if(state.matrix==='field'){
        const g=current();
        if(!g)return legacy(old());
        const events=g.races.filter(e=>state.format==='sprint'?e.format==='sprint':e.format!=='sprint');
        return legend()+status(g)+header(g.year+' · '+series(g.series),seasonLabel(g))+
          table(['Driver',...events.map(e=>circuit(e.track)),'Pts','Pos'],g.drivers.map(d=>
            `<tr${player(d.id)}><td>${name(d.id)}</td>${events.map(e=>box(e,d.id)).join('')}${cells([d.points,pos(d.rank)])}</tr>`),'hbMatrix')+
          note('Points and rank cover the full championship. Select a round to see its grid, team, result and fastest lap.');
      }
      const id=state.driver;
      const seasons=scope().filter(g=>g.drivers.some(d=>d.id===id));
      const tracks=Array.from(new Set(seasons.flatMap(g=>g.rounds)));
      const rows=seasons.flatMap(g=>{
        const d=g.drivers.find(p=>p.id===id);
        return [...new Set(g.races.map(e=>e.format))].map(f=>
          `<tr><td><button data-hseason="${g.year}/${g.series}">${g.year} · ${series(g.series)}</button></td><td>${formats[f]}</td>
            ${tracks.map(t=>box(g.races.find(e=>e.track===t&&e.format===f),id)).join('')}${cells([d.points,pos(d.rank)])}</tr>`);
      });
      const d=b.allTime(state.s).find(a=>a.id===id);
      return (d?stats([['Starts',d.starts],['Wins',d.wins],['Podiums',d.podiums],['Poles',d.poles],['Fastest laps',d.fl],['Titles',d.titles]]):'')+
        header(b.identify(id),series(state.s))+
        `<div class="hbProfiles">${['ratings','mates','moves'].map(p=>`<button data-hprofile="${p}">${tabs[p]} ›</button>`).join('')}</div>`+legend()+
        (rows.length?table(['Season','Race',...tracks.map(circuit),'Pts','Pos'],rows,'hbMatrix hbByYear'):empty('No race entries for this driver in this series.'))+
        note('Each row shows the season total. Select a cell for the race classification or a year for its championship.');
    }
    function race(){
      const g=current(),e=g.races[state.event];
      return header(e.circuit+' · '+formats[e.format],series(g.series)+' · R'+e.round+' · '+e.year+(e.simulated?' · Simulated':''))+
        table(['Pos','Driver','Team','Grid','Change','Pole','Fastest lap','Points'],e.rows.map(r=>
          `<tr${player(r.id)}><td class="hbRank">${racePos(r)}${r.estimated?'*':''}</td><td>${name(r.id)}</td><td>${team(r.team)}</td>
            ${cells([pos(r.grid),r.pos&&r.grid?(r.grid>r.pos?'+':'')+(r.grid-r.pos):'—',r.pole?'◆':'',r.fast?'<span class="hbFast">'+(e.fastTime?fmt(e.fastTime):'Fastest lap')+'</span>':'',r.points])}</tr>`))+
        (e.rows.some(r=>r.estimated)?note('* Projected finish when the player left the race.'):'')+
        (!e.rows.some(r=>r.fast)?note('No fastest lap was recorded for this race.'):e.simulated?
          note('The simulation awards fastest lap by pace. Only timed laps can set a circuit record.'):'');
    }
    // The chart and its table use the same samples. Gaps are breaks in
    // the line. A missing season or unrun round is never plotted as zero.
    function graph(title,xLabels,lines,{rank=false,zero=false}={}){
      const data=lines.flatMap(l=>l.values).filter(Number.isFinite);
      if(!data.length)return '';
      const lo=rank?1:zero?0:Math.max(0,Math.floor(Math.min(...data))-1);
      const hi=rank?SIM.LADDER[state.s].length:Math.max(lo+4,Math.ceil(Math.max(...data))+(zero?0:1));
      const narrow=window.innerWidth<760;
      const width=narrow?Math.max(280,window.innerWidth-80,(xLabels.length-1)*(xLabels[0]?.[0]==='R'?34:43)+83):Math.max(710,xLabels.length*57),height=192;
      const x=i=>56+(xLabels.length===1?.5:i/(xLabels.length-1))*(width-94);
      const y=v=>14+141*(rank?v-lo:hi-v)/(hi-lo);
      const ticks=[...new Set([0,1,2,3,4].map(i=>Math.round(lo+(hi-lo)*i/4)))];
      const scale=ticks.map(t=>`<line x1="52" y1="${y(t)}" x2="${width-24}" y2="${y(t)}"/><text x="42" text-anchor="end" y="${y(t)+4}">${rank?pos(t):t}</text>`).join('');
      const axis=xLabels.map((t,i)=>`<text x="${x(i)}" y="183" text-anchor="middle">${esc(t)}</text>`).join('');
      const paths=lines.map((l,j)=>{
        let line='',dots='',draw=false;
        l.values.forEach((v,i)=>{
          if(v==null){draw=false;return;}
          line+=(draw?'L':'M')+x(i)+' '+y(v);draw=true;
          dots+=`<circle cx="${x(i)}" cy="${y(v)}" r="4.7" fill="${l.colour}"><title>${esc(l.name)} · ${xLabels[i]} · ${rank?pos(v):v}</title></circle>`;
        });
        return `<path d="${line}" stroke="${l.colour}" stroke-width="3" fill="none" stroke-linejoin="round" ${j?'stroke-dasharray="8 4"':''}/>${dots}`;
      }).join('');
      return `<div class="hbGraph"><div><b>${esc(title)}</b>${lines.map(l=>`<span style="--accent:${l.colour}">${esc(l.name)}</span>`).join('')}</div>
        <div class="hbPlot"><svg style="min-width:${width}px" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
        ${scale}${axis}${paths}</svg></div></div>`;
    }
    function ratingTable(){
      const chosen=state.driver!=='any';
      const rows=b.ratings.filter(r=>(state.s==='all'||r.series===state.s)&&(chosen?r.id===state.driver:r.year===state.year));
      if(!rows.length)return empty('No recorded ratings for this selection.');
      const ordered=chosen?rows.slice().reverse():rows.slice().sort((a,d)=>d.values[0]-a.values[0]);
      const byYear=new Map(rows.map(r=>[r.year,r.values[0]]));
      const axis=chosen?Array.from({length:rows.at(-1).year-rows[0].year+1},(_,i)=>rows[0].year+i):[];
      const chart=chosen?graph('Overall rating',axis,[{name:b.identify(state.driver),values:axis.map(y=>byYear.get(y)),colour:'#79e4ff'}]):'';
      return chart+table([chosen?'Year':'Driver','Team','Series','Age','OVR','Change','Pace','Quali','Racecraft','Consistency','Tyres','Starts','Exp.'],
        ordered.map(r=>`<tr${player(r.id)}><td>${chosen?r.year:name(r.id)}</td><td>${r.teams.map(t=>team(t,!!teamById(t))).join(' ')}</td>
        ${cells([series(r.series),r.age,`<strong>${r.values[0]}</strong>`,r.change==null?'—':`<b class="${r.change>0?'pass':r.change<0?'risk':''}">${r.change>0?'+':''}${r.change}</b>`,
          ...Array.from({length:7},(_,i)=>r.values[i+1])])}</tr>`))+
        note('Ratings are season-end snapshots or the latest values this year. Change compares with the previous recorded season. Select a driver to see their full progression.');
    }
    function records(){
      if(state.group==='records'){
        const rows=b.records(state.s);
        return rows.length?`<div class="hbRecords">${rows.map(r=>`<div><small>${esc(r.label)}</small><strong>${r.unit==='s'?fmt(r.value):r.value}</strong>
          <b>${esc(r.holders[0].name)}</b><span>${esc(r.holders[0].where)}</span>${r.holders.length>1?
          `<details><summary>${r.holders.length-1} more tied</summary>${r.holders.slice(1).map(h=>`<p>${esc(h.name+' '+h.where)}</p>`).join('')}</details>`:''}</div>`).join('')}</div>`:empty('The first race will set the first records.');
      }
      const clubs=state.group==='teams',list=sorted(b.allTime(state.s,clubs));
      const keys={titles:'Titles',starts:'Starts',wins:'Wins',podiums:'Podiums',poles:'Poles',fl:'FL',points:'Points',dnf:'DNFs',sprintWins:'Sprint wins'};
      return !list.length?empty('All-time standings begin after the first race.'):
        table(['#',clubs?'Constructor':'Driver','Years',...Object.entries(keys).map(([k,v])=>sortHead(k,v))],
          list.map((d,i)=>`<tr${player(d.id)}><td>${i+1}</td><td>${clubs?team(d.id):b.names[d.id]?name(d.id):esc(d.name)}${d.partial?' *':''}</td>
            <td>${d.first===d.last?d.first:d.first+'–'+String(d.last).slice(-2)}</td>${cells(Object.keys(keys).map(k=>`<b>${d[k]}</b>`))}</tr>`))+
        note('Select a statistic to sort. Wins include sprint victories. Constructor starts count races entered by the team. An asterisk marks partial history.');
    }
    function mates(){
      const d=b.duels(state.driver,state.s),split=state.duel==='year',rows=split?d.byYear.slice().reverse():d.overall;
      if(!rows.length)return empty('No shared race starts for this driver and series.');
      const pair=(a,d)=>`<span class="hbPair"><b class="${a>d?'pass':''}">${a}</b> – <b class="${d>a?'risk':''}">${d}</b></span>`;
      return header(b.identify(state.driver)+' vs teammates','Selected driver shown first')+
        table(['Teammate',...(split?['Year','Series','Team']:[]),'Shared starts','Qualifying','Races','Points','Podiums'],
          rows.map(r=>`<tr><td>${name(r.id)}</td>${cells([...(split?[r.year,series(r.series),team(r.team)]:[]),r.shared,pair(r.q,r.oq),pair(r.w,r.ow),pair(r.points,r.against),pair(r.podiums,r.otherPodiums)])}</tr>`))+
        note('Only shared starts at the same team count. Reverse sprint grids are excluded from qualifying. A finish beats a retirement and two retirements count as a draw. Each teammate is compared separately.');
    }
    function transfers(){
      const ids=state.driver==='any'?null:state.driver;
      const rows=b.moves.filter(m=>(!ids||m.id===ids)&&(state.s==='all'||[b.category[m.from],b.category[m.to]].includes(state.s)||
        state.s==='f1'&&[m.from,m.to].includes('reserve'))).slice().reverse();
      const side=id=>team(id,!!teamById(id));
      let timeline='';
      if(ids){
        const spells=[];
        for(const r of b.ratings)if(r.id===ids&&(state.s==='all'||r.series===state.s))for(const t of r.teams){
          const last=spells.at(-1);
          if(last&&last.t===t&&r.year<=last.end+1)last.end=r.year;
          else spells.push({t,start:r.year,end:r.year});
        }
        if(spells.length)timeline=header(b.identify(ids),'Teams by season')+
          `<div class="hbSpells">${spells.map(v=>`<div><small>${v.start}${v.start===v.end?'':'–'+v.end}</small>${side(v.t)}</div>`).join('')}</div>`;
      }
      if(!rows.length)return timeline+empty('No changes recorded for this selection.');
      return timeline+table(['Effective','Driver','From','To','Move','Signed','Through','Agreed role'],rows.map(m=>
        `<tr${player(m.id)}><td>${m.year} · ${m.round?'R'+m.round:'Winter'}</td><td>${name(m.id)}</td><td>${side(m.from)}</td><td>${side(m.to)}</td>
          <td><b class="${m.pending?'warn':m.kind==='Promotion'?'pass':''}">${m.pending?'Future · ':''}${esc(m.kind)}</b></td>
          <td>${m.signed?m.year-1+' R'+m.signed:'—'}</td><td>${m.end||'—'}</td><td>${esc(m.role||'—')}</td></tr>`))+
        note('Future deals take effect next season. Mid-season changes show the first round with the new team. The starting grid of a new archive is its baseline.');
    }
    function constructors(){
      const metric=state.metric,byRound=metric==='pace',index=metric==='index';
      const gs=index?[...b.legacyCars,...scope()]:scope();
      const focus=[state.team,state.compare].filter(Boolean),g=current();
      const value=d=>index?d.pace?.at(-1):d.starts?d[metric]:null;
      const lines=focus.map((id,i)=>({name:club(id),colour:i?'#ffbc62':'#65e0ff',
        values:byRound?g.teams.find(t=>t.id===id).pace:gs.map(o=>value(o.teams.find(t=>t.id===id)))}));
      const title={points:'Championship points',rank:'Championship position',wins:'Race wins',podiums:'Podiums',index:'Car index by season',pace:'Car index by round'}[metric];
      const axis=byRound?lines[0].values.map((_,i)=>'R'+(i+1)):gs.map(o=>o.year);
      const chart=graph(title,axis,lines,{rank:metric==='rank',zero:!byRound&&!index});
      if(byRound)return chart+table(['Round','Circuit',...focus.map(t=>esc(club(t)))],axis.map((k,i)=>
        `<tr>${cells([k,esc(g.races[i].circuit),...lines.map(l=>l.values[i]?.toFixed(2))])}</tr>`))+note('The balanced car index includes parts fitted for the next race.');
      const rows=gs.slice().reverse().flatMap(g=>focus.map(id=>{
        const t=g.teams.find(t=>t.id===id);
        const year=g.summary?g.year+' · Summary':`<button data-hseason="${g.year}/${state.s}">${g.year}${g.final?'':' · Live'}</button>`;
        return `<tr><td>${year}</td><td>${team(id,false)}</td>
          ${cells([pos(t.rank),t.points,t.wins,t.podiums,t.poles,t.fl,...(state.s==='f1'?[esc(t.engine),t.pace.at(-1).toFixed(2)]:[])])}</tr>`;
      }));
      return (chart||note('Championship trends begin with the first race.'))+
        table(['Year','Team','Pos','Points','Wins','Podiums','Poles','FL',...(state.s==='f1'?['Engine','Index']:[])],rows);
    }
    function hall(){
      const legends=b.allTime(state.s).filter(d=>d.titles).slice(0,3);
      const trophy=`<svg viewBox="0 0 76 84" aria-hidden="true"><path d="M20 11H5Q3 38 27 40M56 11H71Q73 38 49 40" stroke="currentColor" stroke-width="5" fill="none"/>
        <path fill="currentColor" d="M17 5H59Q59 43 42 48V60L54 67H22L34 60V48Q17 43 17 5ZM18 70H58V79H18Z"/>
        <path fill="#fff" opacity=".52" d="M21 8H29Q27 32 35 43Q22 36 21 8Z"/><path fill="#091428" opacity=".25" d="M50 8H56Q56 32 43 44Q50 32 50 8Z"/></svg>`;
      const roll=scope().filter(g=>g.final).map(g=>({year:g.year,series:g.series,champ:g.drivers[0],team:g.teams[0]}));
      for(const h of b.legacy)if(state.s==='all'||state.s===h.series)roll.push({year:h.year,series:h.series,champ:{name:h.champion}});
      if(!roll.length)return empty('Champions enter the Hall of Fame after the final race of their series.');
      return `<div class="hbHall">${legends.map(d=>`<div>${trophy}<div><small>${d.titles} ${d.titles===1?'championship':'championships'}</small><strong>
        ${b.names[d.id]?name(d.id):esc(d.name)}</strong><span>${d.wins} wins · ${d.podiums} podiums${d.partial?' · Partial':''}</span></div></div>`).join('')}</div>`+
        header('Roll of honour','Completed championships only')+
        table(['Year','Series','Champion','Wins','Points','Constructor','Points'],roll.sort((a,d)=>d.year-a.year).map(r=>
          `<tr><td><button data-hseason="${r.year}/${r.series}">${r.year} ›</button></td><td>${series(r.series)}</td><td>${r.champ.id?name(r.champ.id):esc(r.champ.name)}</td>
            ${cells([r.champ.wins,r.champ.points,r.team?team(r.team.id):'Summary only',r.team?.points])}</tr>`));
    }
    function exports(){
      return header('Download career data','Includes every tracked year and series')+`<div class="hbDownloads">${[
        ['xlsx','Excel workbook','14 sheets including the colour-coded results matrix, standings, moves and career records.'],
        ['csv','Race results','One row per driver and race, with grid, position, points, poles and fastest laps.'],
        ['json','Complete statistics','Structured results, ratings, transfers, teammates, records and champions.']
      ].map(([ext,n,d])=>`<button data-hdownload="${ext}"><small>.${ext}</small><b>${n}</b><p>${d}</p><strong>↓ &nbsp; Download</strong></button>`).join('')}</div>
        <p role="status" id="hbStatus">Files are created on this device. Exports contain statistics and cannot restore a saved game.</p>`;
    }
    const pages={seasons:standings,results:matrix,race,ratings:ratingTable,records,mates,moves:transfers,teams:constructors,hall,export:exports};
    function tools(){
      const p=state.page;
      if(p==='export'||p==='race')return '';
      const multi=['records','moves','mates','hall','ratings'].includes(p)||p==='results'&&state.matrix==='driver';
      if(state.s==='all'&&!multi)state.s=career.series;
      const choice=select('s','Series',(multi?['all',...b.series]:b.series).map(s=>[s,series(s)]));
      let rest='';
      if(p==='seasons')rest=yearPicker()+group('group',{drivers:'Drivers',teams:'Constructors'});
      if(p==='results'){
        const individual=state.matrix==='driver';
        rest=group('matrix',{field:'Season grid',driver:'Driver career'})+(individual?drivers():yearPicker());
        if(!individual&&['f2','f3'].includes(state.s))rest+=group('format',{main:'Feature',sprint:'Sprint'});
        else state.format='main';
      }
      if(p==='ratings')rest=(state.driver==='any'?yearPicker():'')+drivers(true);
      if(p==='records')rest=group('group',{drivers:'Drivers',teams:'Constructors',records:'Records'});
      if(p==='moves')rest=drivers(true);
      if(p==='mates')rest=drivers()+group('duel',{total:'Career',year:'By season'});
      if(p==='teams'){
        const list=SIM.LADDER[state.s].map(t=>[t.id,t.name]);
        if(!list.some(([id])=>id===state.team)){
          state.team=list[0][0];state.compare=list[1][0];
        }
        if(state.compare===state.team)state.compare='';
        const metrics={points:'Points',rank:'Position',wins:'Wins',podiums:'Podiums'};
        if(state.s==='f1')Object.assign(metrics,{index:'Car index',pace:'By round'});
        if(!metrics[state.metric])state.metric='points';
        rest=select('team','Team',list)+select('compare','Compare',[['','None'],...list.filter(([id])=>id!==state.team)])+
          select('metric','Measure',Object.entries(metrics))+(state.metric==='pace'?yearPicker():'');
      }
      return `<div class="hbTools">${choice}${rest}</div>`;
    }
    function render(){
      const page=state.page;
      $('cEyebrow').textContent='Career   /   '+career.name+'   /   '+b.latest;
      $('cTitle').textContent=page==='race'?'Race classification':'Career history';
      $('cSub').textContent=career.season+(career.season===1?' season':' seasons')+'   /   '+b.seasons.reduce((n,g)=>n+g.races.filter(e=>e.rows.length).length,0)+' races on file';
      body.classList.add('marketMode','hbPage');
      body.innerHTML=`<div class="mkNav hbNav"><button id="hbBack">‹ ${stack.length?'Back':'Career'}</button>
        <select id="hbJump" aria-label="Career history section">${options(Object.entries(tabs),page==='race'?'results':page)}</select>
        <div class="tabs" aria-label="Career history">${Object.entries(tabs).map(([id,n])=>
          `<button data-hpage="${id}" aria-pressed="${id===page||id==='results'&&page==='race'}">${n}</button>`).join('')}</div></div>
        ${tools()}<section id="hbBody">${pages[page]()}${b.legacy.length&&['ratings','records','mates','moves','results','hall','teams'].includes(page)?
          note('Older seasons have summaries only. Partial totals are minimums. Earlier wins count as known starts and podiums.'):''}</section>`;
      body.querySelector('[data-hpage][aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function navigate(p,changes={},save=true){
      const table=body.querySelector('.hbGrid');
      if(save)stack.push({state:{...state},top:$('hbBody').scrollTop,left:table?.scrollLeft||0,gridTop:table?.scrollTop||0});
      else stack=[];
      state={...state,page:p,order:'',up:false,group:'drivers',...changes};
      if(!changes.driver&&['ratings','moves'].includes(p))state.driver='any';
      if(state.driver==='any'&&['mates','results'].includes(p))state.driver=b.player;
      render();
      (save?$('hbBack'):$('hbJump').offsetWidth?$('hbJump'):body.querySelector('[data-hpage="'+p+'"]')).focus({preventScroll:true});
    }
    function open(){
      b=readCareerHistory(SIM,career);stack=[];
      state={page:'seasons',s:career.series,year:b.latest,group:'drivers',driver:b.player,team:career.team,
        compare:SIM.LADDER[career.series].find(t=>t.id!==career.team).id,matrix:'field',format:'main',metric:'points',duel:'total'};
      render();$('hbBack').focus({preventScroll:true});
    }
    function back(){
      if(!state)return false;
      if(stack.length){
        const h=stack.pop();state=h.state;render();
        $('hbBody').scrollTop=h.top;
        const table=body.querySelector('.hbGrid');
        if(table){table.scrollLeft=h.left;table.scrollTop=h.gridTop;}
        $('hbBack').focus({preventScroll:true});
      }else{renderCareer();focusChoice($('hbOpen'));}
      return true;
    }
    function download(kind){
      const node=$('hbStatus');
      try {
        const url=URL.createObjectURL(historyExport(b,kind)),link=document.createElement('a');
        link.download='Slipstream-'+career.name.replace(/[^a-zA-Z0-9]+/g,'-')+'-'+b.latest+'.'+kind;
        link.href=url;document.body.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
        node.textContent='Prepared '+link.download+' for download.';
      }catch{node.textContent='Unable to prepare this file. Try another format.';}
    }
    body.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(!btn||!career)return;
      if(btn.id==='hbOpen'){open();return;}
      if(!state)return;
      const d=btn.dataset;
      if(btn.id==='hbBack'){back();return;}
      if(d.hpage){navigate(d.hpage,{},false);return;}
      if(d.hdownload){download(d.hdownload);return;}
      if(d.hprofile){navigate(d.hprofile,{driver:state.driver,s:'all'});return;}
      if(d.hdriver){
        const driver=d.hdriver;
        if(state.page==='ratings')navigate('ratings',{driver,s:'all'});
        else navigate('results',{matrix:'driver',driver,s:'all'});
        return;
      }
      if(d.hteam){navigate('teams',{team:d.hteam,s:b.category[d.hteam]});return;}
      if(d.hrace||d.hseason){
        const [year,s,event]=(d.hrace||d.hseason).split('/');
        navigate(d.hrace?'race':'seasons',{s,year:+year,event:+event});return;
      }
      if(d.hswitch){
        state[d.hswitch]=d.value;state.up=false;state.order='';
      }else if(d.hyear)state.year=years()[years().indexOf(state.year)-Number(d.hyear)];
      else if(d.hsort){state.up=d.hsort===state.order&&!state.up;state.order=d.hsort;}
      else return;
      const left=body.querySelector('.hbGrid')?.scrollLeft||0;
      render();
      if(d.hsort)body.querySelector('.hbGrid').scrollLeft=left;
      const attr=d.hswitch?'hswitch':d.hyear?'hyear':'hsort';
      body.querySelector('[data-'+attr+'="'+d[attr]+'"]'+(d.hswitch?'[aria-pressed=true]':''))?.focus({preventScroll:true});
    });
    body.addEventListener('change',e=>{
      if(state&&e.target.id==='hbJump'){navigate(e.target.value,{},false);return;}
      const k=e.target.dataset.hkey;
      if(!state||!k)return;
      state[k]=k==='year'?+e.target.value:e.target.value;
      render();body.querySelector('[data-hkey="'+k+'"]')?.focus({preventScroll:true});
    });
    return {entry,back,reset(){b=state=null;stack=[];body.classList.remove('hbPage');}};
  })();
