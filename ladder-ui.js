  // Career progression. The simulation owns thresholds, reviews and offers.
  const ladder=(()=>{
    const car=SIM.career, {steps,path}=car;
    const colours={kart:'#51edab',f3:'#ffb84d',f2:'#73cdff',f1:'#ff4963'};
    const short=id=>id==='kart'?'OK':id.toUpperCase();
    const schedule=id=>steps[id].rounds.length+({kart:' finals',f3:' race weekends',f2:' race weekends',f1:' Grands Prix'})[id];
    const trackLabel=i=>JR?(Math.floor(i/2)+1)+' · '+(i%2?'Feature':'Sprint'):String(i+1);
    const carArt=id=>{
      const kart=id==='kart',rear=id==='f1'?39:47,front=id==='f3'?164:175;
      const tyre=(x,r)=>`<g transform="translate(${x} ${62-r})">
        <circle r="${r}" fill="#080e18" stroke="#637086" stroke-width=".8"/>
        <circle r="${r*.81}" stroke="currentColor" stroke-width="1" opacity=".66" fill="none"/>
        <circle r="${r*.59}" fill="#263349" stroke="#9daabe" stroke-width=".9"/>
        <circle r="${r*.39}" fill="#0e1724"/><circle r="${r*.17}" fill="#a9b6c8"/></g>`;
      return `<svg class="cpArt" viewBox="0 0 226 69" aria-hidden="true">
        <path d="M2 62H222" stroke="currentColor" opacity=".4"/><path d="M4 51H83M19 45H60M7 39H45" stroke="currentColor" opacity=".28"/>
        ${kart?`<path fill="#8395aa" d="M39 51L92 46L111 17H114L102 41L144 47L181 46L192 57H40Z"/>
        <path fill="#18263b" d="M77 44L87 18L99 18L112 36L140 41L145 51H89Z"/>
        <path fill="currentColor" d="M81 37L88 17L99 16L108 25L124 24L130 28L106 32L98 26L97 37ZM65 40H138L144 55H74ZM139 24L165 36L199 48L204 57H170L157 42L133 34Z"/>
        <path fill="#eee" d="M88 41H130L113 49H79ZM146 33L179 45L149 39Z"/>
        <path fill="#eaf4ff" d="M82 18L80 9Q82 0 94 1Q105 2 106 11L104 17L90 21Z"/>
        <path fill="#162238" d="M94 8H106L104 13H95Z"/>${tyre(60,14)}${tyre(161,12)}`:
        `<path fill="#111b2d" d="M11 20H19L30 40L98 20L134 27L207 51L219 55V59H21Z"/>
        <path fill="currentColor" d="M5 13H27L26 36L9 30ZM28 40L83 22L90 13L99 13L103 27L135 29L198 44L211 54H178L132 42L122 55H42Z"/>
        <path fill="#c6d6e8" d="M46 33L86 21L94 15L98 26L88 26ZM52 46L102 33L126 34L113 40Z"/>
        <path fill="#162033" d="M58 49L116 40L112 48L85 53H58ZM86 24L94 18L96 22Z"/>
        <path fill="#f6f8fb" d="M107 24Q110 12 120 20L122 27H108Z"/><path d="M114 20H122V23H115Z" fill="#162033"/>
        <path d="M103 26Q109 12 128 17L137 30M22 40L35 48M132 42L174 48" fill="none" stroke="#93a7bf" stroke-width="2.4"/>
        <path d="M26 56H162L158 60H21ZM192 51L220 49V59H190Z" fill="currentColor"/>
        ${tyre(rear,18)}${tyre(front,16)}`}</svg>`;
    };
    function picker(chosen){
      return `<b>Starting series</b><div class="cpPicker" role="radiogroup" aria-label="Starting series">${path.map(id=>{
        const step=steps[id],desc=id==='f1'?'Enter the driver market':'Finish top '+step.cut+' to challenge for '+short(path[path.indexOf(id)+1]);
        return `<label style="--tier:${colours[id]}"><input type="radio" name="careerSeries" value="${id}" ${id===chosen?'checked':''}>
          <span><strong>${short(id)}</strong><span><b>${step.name}</b><small>Age ${step.start} · ${schedule(id)}</small><em>${desc}</em></span>${carArt(id)}<i></i></span></label>`;
      }).join('')}</div>`;
    }
    const route=()=>`<div class="cpRoute">${path.map(s=>`<div style="--tier:${colours[s]}" class="${s===SER.id?'active':career.history.some(h=>h.series===s)?'past':''}">
      <span>${steps[s].name}</span><i></i></div>`).join('')}</div>`;
    function history(){
      if(!career.history.length)return '';
      return `<div class="cpTitle">Career record</div><div class="cpHistory">${career.history.slice().reverse().map(h=>{
        const team=teamById(h.team),series=h.series||'f1';
        return `<div><strong>${2026+h.season}</strong><b style="color:${colours[series]}">${short(series)}</b><span>${team?esc(team.name):'Formula 1'}</span>
          <strong>${h.pos?'P'+h.pos:'Reserve'}</strong><span>${h.points} pts</span><span>${h.wins} wins</span>
          ${h.lost||h.joined?`<small>${h.lost?'Backing withdrawn by '+esc(h.academy):'New academy backing secured'}</small>`:''}</div>`;
      }).join('')}</div>`;
    }
    function panel(){
      if(!NOF1)return route()+history();
      const C=career, r=car.progress(C),done=car.done(C), next=steps[r.up].name;
      const review=C.results.at(-1)?.review, trust=Math.floor(C.confidence);
      const title=done?(r.eligible?'Ready for '+next:'Another year in '+SNAME):'Road to '+next;
      const bar=car.backingTarget(C.driver.academyId,C.stints);
      const state=done?(r.eligible?'Eligible':'Target missed'):!C.round?'Pre-season':r.onCourse?'On course':'Below target';
      const stat=(label,number,goal,ok)=>`<div><small>${label}</small><b>${number}</b><span class="${C.round&&ok?'pass':''}">${goal}</span></div>`;
      const note=!C.round?'Score points, beat your team-mates and finish cleanly.':
        !r.scored?'You need championship points to earn a move.':r.rank>r.cut?'Your championship position is outside the top '+r.cut+'.':
        r.grade<65?'Better qualifying and race results against your team-mates will lift your grade.':
        r.finishes*3<C.round*2?'Finish at least two thirds of the races.':
        done?'You met all three targets.':'Keep this up to qualify for a move at the end of the season.';
      const message=r.supported?(r.dropped?(done?'Backing withdrawn. You will race independently next season.':'At risk. Recover to 35 before the last review to retain support.'):
        done?'Backing renewed for next season.':'Target a race grade of '+bar+' to hold confidence. Finish the year with at least 35% to retain backing.'):
        r.scout?'A new backer wants to sign you.':'A season grade of 75 and a top '+(r.cut+2)+' finish can attract an academy.';
      return `<section class="cpPanel">${route()}
        <div class="cpHeading"><h3>${title}</h3><span class="${r.onCourse?'pass':C.round?'warn':''}">${state}</span></div>
        <div class="cpStats">${stat('Standings',r.rank?'P'+r.rank:'–','Top '+r.cut,r.scored&&r.rank<=r.cut)}
          ${stat('Season grade',C.round?r.grade+' / 100':'–','65 or higher',r.grade>=65)}
          ${stat('Finishes',r.finishes+' / '+CAL.length,'At least '+r.minimum,r.finishes>=r.minimum)}</div>
        <p>${note} ${r.up==='f1'?'F1 contracts can limit openings to reserve roles.':''}</p>
        ${done?decisions(C,r):''}
        <div class="cpBacking">
          <div class="cpTitle">${esc(C.driver.academy)}<strong class="${r.dropped?'risk':''}">${r.supported?trust+'% confidence':'Independent'}</strong></div>
          ${r.supported?`<div class="cpBar" style="--v:${C.confidence}%;--tone:${r.dropped?'var(--red)':C.confidence<45?'var(--yel)':'var(--grn)'}"><i></i></div>`:''}
          <p>${message} ${review?.change?'Last grade '+review.grade+' · '+signed(review.change)+' pts.':''}</p>
        </div>
        <div class="cpTitle">Team review <strong>${r.beaten} / ${r.duels} duels won</strong></div>
        <p>${done?(r.retained?'Your team offered a renewal.':'Your team released you. Choose a seat from the offers above.'):
          'Finish in the top '+r.target+' with a grade of 45 and keep any current backing to earn a renewal.'}</p>
        <details><summary>How performance is judged</summary><p>Race finish counts for 55%, qualifying for 15%, beating team-mates for 20% and finishing for 10%. A penalty costs nine grade points. Sprints use the race result for the qualifying share because the grid is reversed.</p>
        <p>${KART?'Three rolling-start finals. Points go to the first ten finishers in each race.':'One qualifying lap sets both grids. The sprint reverses the first '+SER.reverse+' places. The feature follows qualifying order and awards two points for pole. Fastest lap earns one point for a top-ten finisher.'}</p></details>
        ${history()}
        ${C.market.news.length?`<details><summary>Latest F1 moves</summary>${C.market.news.slice(0,6).map(n=>`<p>${n.year} · ${esc(n.title)}</p>`).join('')}</details>`:''}
      </section>`;
    }
    function decisions(C,r) {
      const options=car.choices(C);
      return `<div class="cpDecisions"><div class="cpTitle">${2027+C.season} seat offers <strong>${options.length} available</strong></div>
        ${r.dropped?`<p class="risk">${esc(C.driver.academy)} withdrew support at ${Math.floor(C.confidence)}% confidence. You can earn a new backer.</p>`:''}
        ${r.scout?`<label class="cpNew"><input type="checkbox" id="cpJoin" checked> Accept backing from ${esc(car.academyName(r.scout))}</label>`:''}
        ${options.map(o=>{
          const t=teamById(o.team), label=o.reserve?'Reserve':o.series!==C.series?'Move up':o.team===C.team?'Renew':'Switch';
          return `<button data-contract="${o.key}" style="--tier:${colours[o.series]};--team:${css(t.col)}">
            ${LIVERIES.crest(t.id)}<span><b>${esc(o.reserve?'F1 reserve pool':t.name)}</b>
            <small>${short(o.series)} · ${o.reason}${o.reserve?' · Test duties':o.pay?' · $'+o.pay.toFixed(1)+'m':' · Team rank '+o.rank+' · Target top '+o.target}</small></span>
            <strong>${label} ›</strong></button>`;
        }).join('')}</div>`;
    }
    function hub(){
      const c=career,done=car.done(c),r=car.progress(c),team=teamById(c.team);
      const t=!done&&trackInfo(car.trackOf(c)),format=car.format(c),feature=format==='feature';
      const round=JR?Math.floor(c.round/2)+1:c.round+1, label=KART?'Final':feature?'Feature':'Sprint';
      const year=2026+c.season;
      $('cEyebrow').textContent=year+'  /  '+SNAME+'  /  '+c.name;
      $('cTitle').textContent=done?'Season review':'Round '+round+' of '+steps[SER.id].rounds.length+'  /  '+label;
      $('cSub').textContent=team.name+'  /  Age '+c.driver.age+'  /  '+c.driver.overall+' OVR';
      const brief=KART?'One-shot qualifying and a rolling start. No pit stops.':feature?
        'Your qualifying lap puts you P'+(c.featureGrid.indexOf(-1)+1)+'. '+(SER.mandatory?'Use two compounds and make a pit stop.':'No mandatory stop.'):
        'Qualify once for both races. The top '+SER.reverse+' start in reverse order for the sprint.';
      const winner=done&&car.standings(c)[0];
      $('cBody').innerHTML=`<div class="rack cpLeft" style="--tier:${colours[SER.id]}">
        <div class="cpTeam">${LIVERIES.crest(team.id)}<div><b>${esc(team.name)}</b><small>${esc(c.name)} · #${c.driver.num}</small></div>${carArt(SER.id)}</div>
        ${done?`<b>Season ${c.season} · ${SNAME}</b><h3>${r.rank===1?'Champion':'Finished P'+r.rank}</h3>
          <p>${c.driver.pts} points · ${r.rank===1?'You won the title.':esc(winner.name)+' won the title.'}</p>
          <button class="pri" id="cpOffers">Review seats for ${year+1}</button>`:
        `<b>Next race · ${label}</b><h3>${esc(t.name)}</h3>
          <p>${esc(t.country)} · ${car.laps(c)} laps · ${SIM.DRIVERS.length} drivers</p><p>${brief}</p>
          <button class="pri" id="cRace">${feature?'Plan feature race':'Qualify at '+esc(t.name)}</button>`}
        ${newsroom.entry()}${historyBook.entry()}
        <b>Season calendar</b><div class="tableScroll"><table class="cTable"><tr><th>Event</th><th>Circuit</th><th class="n">Pos</th><th class="n">Pts</th></tr>
        ${CAL.map((id,i)=>{
          const e=c.results[i],me=e?.rows.find(x=>x.player);
          return `<tr class="${i===c.round?'next':''}"><td>${trackLabel(i)}</td>
            <td>${e?`<button class="cLink" data-round="${i}">${esc(trackInfo(id).name)}</button>`:esc(trackInfo(id).name)}</td>
            <td class="n">${me?me.out?'DNF':'P'+me.pos:'–'}</td><td class="n">${me?me.points:'–'}</td></tr>`;
        }).join('')}</table></div>
        <details><summary>Team-mate comparison</summary>${mateCard()}${SEATS===3?mateCard(1):''}</details>
        <div class="cBtns"><button id="cQuit" class="cSecondary">Abandon career</button></div>
        </div><div class="rack" id="cRight"></div>`;
      renderStandings();
      $('cBody').querySelector('tr.next')?.scrollIntoView({block:'nearest'});
      if(!done)$('cRace').onclick=raceCareerRound;
      else $('cpOffers').onclick=()=>{
        cView='path';renderStandings();
        $('cRight').querySelector('[data-contract]')?.focus();
      };
      $('cQuit').onclick=abandonCareer;
    }
    $('cBody').addEventListener('click',e=>{
      const key=e.target.closest('[data-contract]')?.dataset.contract;
      if(!key||!career||!NOF1)return;
      const offer=car.choices(career).find(o=>o.key===key);
      if(!offer)return;
      const seat=offer.reserve?'the F1 reserve pool':teamById(offer.team).name+' in '+steps[offer.series].name;
      if(!confirm('Join '+seat+' for '+(2027+career.season)+'? This closes all other seat offers.'))return;
      const next=car.load(JSON.parse(JSON.stringify(career)));
      if(!next||!car.takeSeat(next,key,!!$('cpJoin')?.checked))return;
      if(!storeCareer(next)){alert('Could not save the contract. Check browser storage and try again.');return;}
      if(next.series!==SER.id){switchCareer(next.series);return;}
      career=next;cView='path';cRound=-1;renderCareer();badge();focusChoice($('cRace'));
    });
    return {picker,short,schedule,panel,hub,carArt};
  })();
