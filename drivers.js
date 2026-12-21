  // Built into game.js by build.py. This directory does no work during a lap.
  const driverBook = (() => {
    const people=SIM.profiles, teams=SIM.TEAMS, rows=$('dRows'), body=$('dBody');
    const filter=$('dSearch'), sort=$('dSort');
    const teamOf=p=>teams.find(t=>t.id===p.team);
    const seriesName={f1:'Formula 1',f2:'Formula 2',f3:'Formula 3',kart:'Karting'};
    $('dGridSize').textContent=(SIM.SERIES.id==='f1'?'':SIM.SERIES.id.toUpperCase()+'  /  ')+'2027 grid  /  '+people.length+' seats';
    const anyTeam=id=>Object.values(SIM.LADDER).flat().find(t=>t.id===id);
    const seated=()=>people.find(p=>p.team===S.team && p.seat===+S.seat);
    const teammate=p=>people.find(other=>other.team===p.team && p!==other);
    const last=p=>p.name.split(' ').slice(1).join(' ');
    const labels={pace:'Race pace',qualifying:'Qualifying',racecraft:'Racecraft',consistency:'Consistency',
      tyres:'Tyre care',starts:'Starts',experience:'Experience',feedback:'Feedback',
      aggression:'Aggression',ambition:'Ambition',professionalism:'Professionalism',loyalty:'Loyalty',ego:'Ego',adaptability:'Adaptability',wet:'Wet pace'};
    const teamColour=t=>['invincta','damms','rodent','calidac','redbulb','faston','racingbulbs','oddi','haaz','mercedeez'].includes(t.org||t.id)?css(t.acc):css(t.col);
    const getDriver=id=>people.find(p=>p.id===id);
    const tabs=[...$('driverTabs').children];
    let selected, compare, tab='profile', club, garageFrom=null, order='relation', descending=true;
    const palettes={
      ant:['#0356b3','#c0ff32'],rus:['#1779df','#ff3539'],ham:['#ffd737','#633acf'],lec:['#ff3739','#fff3de'],
      ver:['#e9edf6','#ff6e13'],had:['#143792','#f34942'],nor:['#f2ff00','#292b46'],pia:['#ff9523','#1268d7'],
      law:['#f22e38','#ecf3ff'],lin:['#2254d2','#feed4c'],gas:['#f8f9fc','#fa396b'],col:['#75dfff','#fff'],
      bea:['#f73424','#ffee6d'],kam:['#fee702','#159854'],hul:['#c8ff18','#282c38'],bor:['#21d07e','#ffeb21'],
      sai:['#f8382a','#ffdb22'],alb:['#2175ec','#ff6966'],alo:['#03beeb','#ffe613'],str:['#194045','#ff3044'],
      per:['#ceff2f','#02b886'],bot:['#f5f7ff','#2474ff']
    };
    // Original vector badge with the driver's colours and racing number.
    function helmet(p) {
      const t=teamOf(p), [paint,stripe]=palettes[p.id]||[css(t.col),css(t.acc)];
      return `<svg class="dHelmet" viewBox="0 0 240 190" aria-hidden="true">
        <defs>
          <linearGradient id="dGlass" x2=".9" y2=".68"><stop stop-color="#fff"/><stop offset=".16" stop-color="#84d5fa"/>
            <stop offset=".35" stop-color="#273e62"/><stop offset=".67" stop-color="#101625"/><stop offset=".92" stop-color="#597195"/><stop offset="1" stop-color="#131931"/></linearGradient>
          <radialGradient id="dGlaze" cx=".37" cy=".17" r=".82"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/>
            <stop offset=".8" stop-color="#061025" stop-opacity=".28"/><stop offset="1" stop-color="#030618" stop-opacity=".75"/></radialGradient>
          <clipPath id="dShell"><path d="M21 113 Q9 56 59 27 C106 1 176 11 200 59 L205 76 L200 96 L220 138 Q222 153 207 156 L147 164 L117 153 L41 146Z"/></clipPath>
        </defs>
        <ellipse cx="124" cy="166" rx="95" ry="8" fill="#030815" opacity=".55"/>
        <path fill="#080e1b" d="M24 121L6 87L27 88L42 141L126 143L210 152L204 161L146 170L41 151Z"/>
        <g clip-path="url(#dShell)">
          <path fill="${paint}" d="M0 0H240V190H0Z"/>
          <path fill="#101728" d="M3 83L86 43L206 37L216 63L108 139L31 144Z"/>
          <path fill="${stripe}" d="M0 105L86 53L185 26L180 12L112 24L74 36L2 75ZM12 121L110 141L222 121L229 134L125 154L26 142Z"/>
          <path fill="${paint}" d="M4 81L106 31L206 21L148 34L71 62L6 97Z"/>
          <path fill="#131b2d" d="M85 68L130 53L210 59L216 112L173 124L103 112Z"/>
          <path fill="url(#dGlass)" d="M102 72L134 62L211 66L210 103L173 115L117 105Z"/>
          <path fill="#d9f5ff" opacity=".36" d="M115 72L207 70L141 77L128 96Z"/>
          <path fill="#070c17" d="M133 95L208 101L207 106L168 116L116 105Z"/>
          <path fill="#071322" d="M135 120L173 128L168 134L146 130ZM178 128L211 117L210 125L179 135ZM177 145L218 137L212 144L178 150Z"/>
          <text x="65" y="114" fill="white" font-family="GridWide,Arial" font-style="italic" font-size="29" font-weight="bold" text-anchor="middle">${p.num}</text>
          <path fill="url(#dGlaze)" d="M0 0H240V190H0Z"/>
          <path fill="#fff" opacity=".42" d="M44 59Q73 15 139 23Q80 29 44 59Z"/>
        </g>
        <circle cx="102" cy="86" r="10" fill="#091224" stroke="#8290a7" stroke-width="2"/>
        <circle cx="102" cy="86" r="4" fill="#8593a9"/>
      </svg>`;
    }
    function hero() {
      const p=selected,t=teamOf(p);
      $('dArticle').style.setProperty('--dc',teamColour(t));
      $('dHero').innerHTML=`${helmet(p)}<div class="dIdentity">
        <div>${LIVERIES.crest(t.id)} ${t.name} <b>#${p.num}</b></div>
        <h3>${p.name}</h3><p>${p.nation} · Age ${p.age} · ${p.academy}</p></div>
        <div class="dOverall"><b>${p.overall}</b>Overall</div><div class="dOverall pot"><b>${p.potential}</b>Potential</div>`;
    }
    function roster() {
      const query=filter.value.toLowerCase().trim(), by=sort.value;
      const list=people.filter(p=>[p.name,p.nation,teamOf(p).name,p.academy,'#'+p.num].join(' ').toLowerCase().includes(query));
      const value=p=>by==='rank'?p.season.rank:by==='team'?teamOf(p).last:p[by];
      list.sort((a,b)=>(value(a)-value(b))*(['team','age','rank'].includes(by)?1:-1) || b.overall-a.overall);
      rows.innerHTML=list.map(p=>{
        const t=teamOf(p), x=by==='team'?p.overall:by==='rank'?'P'+value(p):value(p);
        return `<button data-person="${p.id}" aria-pressed="${selected===p}" style="--dc:${teamColour(t)}">
          ${LIVERIES.crest(t.id)}<span>${p.name}<small>${t.name} &nbsp; / &nbsp; #${p.num}</small></span>
          <strong>${x}</strong></button>`;
      }).join('') || '<div class="dEmpty">No match. Try a name, team or number.</div>';
    }
    function metric(label,value){
      return `<div class="dMetric"><small>${label}</small><b>${value}</b></div>`;
    }
    function attributes() {
      const p=selected;
      const attr=key=>{
        const value=d=>key==='wet'?SIM.weather.talent(d):d[key];
        const v=value(p), diff=v-value(compare);
        return `<div class="dSkill"><span>${labels[key]}</span><i><s style="width:${v}%"></s><u style="left:${value(compare)}%"></u></i>
          <strong>${v}</strong><b style="color:${diff===0?'var(--dim)':diff>0?'var(--grn)':'#ff8b94'}">${diff>0?'+':''}${diff}</b></div>`;
      };
      return `<div class="dControls"><b>Attributes</b>
        <label>Compare with <select id="dCompare">${people.filter(other=>p!==other).map(other=>
          `<option value="${other.id}" ${other===compare?'selected':''}>${other.name} · ${other.overall}</option>`).join('')}</select></label></div>
        <div class="dSkills"><div>${Object.keys(labels).slice(0,8).map(attr).join('')}</div>
        <div>${Object.keys(labels).slice(8).map(attr).join('')}</div></div>
        <div class="dReport"><b>Scout report</b><span>${p.report}</span></div>
        <p class="dHint">White marks show ${last(compare)}’s scores. Race pace makes up 45% of overall.</p>`;
    }

    function season() {
      const p=selected, mate=teammate(p), s=p.season;
      const dob=new Date(p.born+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
      function duel(label,a,b){
        return `<div class="dDuel"><span>${label}</span><strong>${a}</strong><i><s style="width:${100*a/(a+b)}%"></s></i><strong>${b}</strong></div>`;
      }
      if (SIM.SERIES.id!=='f1') { const jr=SIM.SERIES.id==='kart'?'OK':SIM.SERIES.id.toUpperCase(), mates=people.filter(o=>o.team===p.team&&o!==p).map(last).join(' · ');
        return `<div class="dMetrics">${metric('Series',seriesName[SIM.SERIES.id])}${metric('Team',teamOf(p).name)}${metric('Number','#'+p.num)}${metric(mates.includes('·')?'Team-mates':'Team-mate',mates)}</div>
        <div class="dBio">${metric('Born',p.born.slice(0,4))}${metric(jr+' seat',p.debut)}${metric('Development route',p.academy)}</div>
        <p class="dHint">Ratings use the same scale as Formula 1, so ${jr==='F2'?'an F2 front-runner rates like an F1 rookie':jr==='OK'?'a world karting champion rates like an F3 rookie: years of car racing still lie ahead':'an F3 front-runner rates like an F2 midfielder'}. Season records are kept for Formula 1 drivers only.</p>`; }
      return `<div class="dMetrics">${metric('2026 finish','P'+s.rank)}${metric('Points',s.points)}${metric('Wins',s.wins)}${metric('Podiums',s.podiums)}</div>
        <div class="dControls"><b>Head to head</b><span>${last(p)} &nbsp; / &nbsp; ${last(mate)}</span></div>
        ${duel('Qualifying',s.qWins,s.qLosses)}${duel('Race',s.rWins,s.rLosses)}
        <p class="dHint">Shared Grands Prix only. Points include sprints. The 2026 standings include stand-ins.</p>
        <div class="dBio">${metric('Born',dob)}${metric('GP debut',p.debut)}${metric('Development route',p.academy)}</div>
        <p class="dHint">Based on FIA results and Formula 1 team-mate records through Abu Dhabi 2026. Ages on 15 December 2026.</p>`;
    }
    const columns={relation:'Bond',teamWants:'Hire or keep',driverWants:'Would join',mutual:'Fit'};
    function market() {
      const reverse=tab==='list', p=selected;
      // a driver's ties cover the teams of his own series and every series above it, never below
      const groups=reverse?[[SIM.SERIES.id,people.map(person=>SIM.driverMarket(person,club))]]:
        SIM.ABOVE[SIM.SERIES.id].map(sid=>[sid,SIM.LADDER[sid].map(t=>SIM.driverMarket(p,t))]);
      for(const [,data] of groups)data.sort((a,b)=>(a[order]-b[order])*(descending?-1:1)||b.mutual-a.mutual||b.relation-a.relation);
      function grade(n){
        return `<b style="color:${n>=85?'var(--grn)':n>=65?'var(--ice)':n<35?'#ff9695':'inherit'}">${n}</b>`;
      }
      const table=groups.map(([sid,data])=>(groups.length>1?`<tr class="dGroup"><th colspan="${3+Object.keys(columns).length}">${seriesName[sid]}${sid===SIM.SERIES.id?'':' · next step'}</th></tr>`:'')+data.map((row,i)=>{
        const t=anyTeam(row.team), person=getDriver(row.driver), current=t.id===person.team, here=teams.includes(t);
        const item=reverse?person.name:t.name;
        const active=reverse?person===p:current;
        return `<tr class="${active?'dHighlight':''}"><td>${i+1}</td><td>
          <button ${here||reverse?`data-link="${reverse?person.id:t.id}" title="${reverse?'Open profile':'View shortlist'}"`:'disabled title="Plays in a higher series"'}>
          ${LIVERIES.crest(reverse?teamOf(person).id:t.id)}<span>${item}${current?'<small>Seat</small>':''}</span></button></td>
          ${Object.keys(columns).map(k=>'<td>'+grade(row[k])+'</td>').join('')}
          <td class="dReason">${row.teamReason} · ${row.driverReason}</td></tr>`;
      }).join('')).join('');
      return `<div class="dControls"><b>${reverse?'Team shortlist':'Team relationships'}</b>${reverse?
        `<select id="dClub" aria-label="Team shortlist">${teams.map(t=>`<option value="${t.id}" ${t===club?'selected':''}>${t.name}</option>`).join('')}</select>`:
        '<span>Pick a team to see its shortlist</span>'}</div>
        <p class="dHint">Scouting grades / 100. Bond tracks the relationship. Fit weighs both sides’ interest in a deal.</p>
        <div class="dTable"><table><thead><tr><th>#</th><th>${reverse?'Driver':'Team'}</th>${Object.keys(columns).map(k=>
          `<th aria-sort="${order!==k?'none':descending?'descending':'ascending'}"><button data-order="${k}">${columns[k]}${order===k?(descending?' ↓':' ↑'):''}</button></th>`).join('')}
          <th class="dReason">Team · Driver</th></tr></thead><tbody>${table}</tbody></table></div>`;
    }
    function content(){
      body.classList.toggle('dMarket',tab==='links'||tab==='list');
      for(const el of tabs) el.setAttribute('aria-pressed',String(el.dataset.book===tab));
      body.innerHTML=tab==='profile'?attributes():tab==='season'?season():market();
      body.scrollTop=0;
    }
    function choose(p) {
      selected=p; compare=teammate(p);
      if (tab!=='list') club=teamOf(p);
      rows.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.person===p.id)));
      hero(); content();
    }
    function showTab(name){
      if(tab!==name){tab=name;order=name==='list'?'mutual':'relation';descending=true;}
      content();
    }
    function focus(){
      const entry=rows.querySelector('[aria-pressed=true]') || rows.querySelector('button');
      if(!entry){filter.focus();return;}
      entry.focus({preventScroll:true});
      entry.scrollIntoView({block:'center',inline:'nearest'});
    }
    function open(){
      tab='profile'; selected=seated(); club=teamOf(selected);
      if(previous!=='garage') garageFrom=null;
      filter.value=''; roster(); choose(selected);
    }
    function seatLabel(){
      const p=seated();
      $('inspectDriver').innerHTML=`<span>${p.overall} OVR</span>${last(p)} · View profile <svg aria-hidden="true" class="icon"><use href="#chev"/></svg>`;
    }
    $('inspectDriver').onclick=()=>{garageFrom=previous;visit('drivers','garage');};
    function back(){
      if(previous==='garage')visit('garage',garageFrom||'home');
      else visit(previous);
    }
    function takeSeat(){
      S.team=selected.team;S.seat=selected.seat;
      document.querySelector('input[name=team][value="'+S.team+'"]').checked=true;
      syncMenu();back();
    }
    new ResizeObserver(()=>{
      if (page==='drivers') rows.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }).observe(rows);
    function key(e){
      const key=e.code,active=document.activeElement;
      if(active===filter){
        if(key==='ArrowDown'){e.preventDefault();focus();}
        else if(key==='Escape'){
          e.preventDefault(); if(filter.value){filter.value='';roster();}else back();
        }
        return true;
      }
      if(active.tagName==='SELECT')return true;
      if(active.closest('#nav'))return false;
      if(key==='ArrowRight'||key==='ArrowLeft'){
        e.preventDefault(); const step=key==='ArrowRight'?1:-1;
        const i=tabs.findIndex(el=>el.dataset.book===tab);
        tabs[(i+step+tabs.length)%tabs.length].click();
        return true;
      }
      if(key==='ArrowDown'||key==='ArrowUp'){
        if(active.closest('#dBody'))return true;
        e.preventDefault();
        const buttons=[...rows.querySelectorAll('button')];
        const i=buttons.findIndex(b=>b.dataset.person===selected.id);
        const next=buttons[(i+(key==='ArrowDown'?1:-1)+buttons.length)%buttons.length];
        if(next) {choose(getDriver(next.dataset.person));focus();}
        return true;
      }
      return false;
    }
    sort.onchange=()=>{roster();rows.scrollTop=0;};
    filter.oninput=()=>{roster();rows.scrollTop=0;};
    for(const el of tabs) el.onclick=()=>showTab(el.dataset.book);
    rows.onclick=e=>{
      const b=e.target.closest('button[data-person]');
      if(b){
        choose(getDriver(b.dataset.person));
        b.scrollIntoView({block:'nearest',inline:'nearest'});
        AU.click();
      }
    };
    body.onchange=e=>{
      if(e.target.id==='dCompare')compare=getDriver(e.target.value);
      else if(e.target.id==='dClub')club=teams.find(t=>t.id===e.target.value);
      else return;
      const id=e.target.id;content();$(id).focus({preventScroll:true});
    };
    body.onclick=e=>{
      const el=e.target.closest('button'); if(!el)return;
      if(el.dataset.order){
        const next=el.dataset.order;
        descending=order===next?!descending:true;order=next;content();
        body.querySelector('[data-order="'+order+'"]').focus({preventScroll:true});
      } else if(el.dataset.link){
        if(tab==='links'){
          club=teams.find(t=>t.id===el.dataset.link);showTab('list');$('dClub').focus({preventScroll:true});
        } else {
          tab='profile';filter.value='';roster();choose(getDriver(el.dataset.link));focus();
        }
      }
    };
    return {open,back,key,focus,takeSeat,seatLabel};
  })();
