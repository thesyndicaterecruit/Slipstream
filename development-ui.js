  // F1 engineering desk. All displayed figures read from the active save.
  const developmentUI=(()=>{
    const D=SIM.career.development, tabs={car:'Performance',parts:'Upgrades',pu:'Power units',rules:'Regulations'};
    let tab='',id='',annual=false,all=false;
    const team=id=>teamById(id), name=id=>esc(team(id).name);
    const money=x=>'$'+x.toFixed(1)+'m', tag=(s,c='')=>`<span class="mkTag ${c}">${esc(s)}</span>`;
    const colour=id=>id==='faston'?'#28c4a2':id==='calidac'?'#d2d2d5':id==='redbulb'?'#6692ff':css(team(id).col);
    const delta=x=>`<b class="${x>.049?'pass':x<-.049?'risk':''}">${Math.abs(x)<.05?'–':signed(x)}</b>`;
    const metric=(k,v)=>`<div><small>${k}</small><strong>${v}</strong></div>`;
    const title=(s,n='')=>`<div class="rdTitle"><small>${s}</small><span>${n}</span></div>`;
    const unitName=k=>esc(D.names[k]);
    const logo=id=>`<span class="mkLogo">${LIVERIES.crest(id)}</span>`;
    const select=(d,rows)=>`<div class="rdBoard">
      <div class="rdColumn"><small>Car index</small><small>Now</small><small>Gain</small></div>
      ${rows.map(({id:k,score},i)=>`<button data-constructor-id="${k}" aria-pressed="${id===k}" style="--bar:${colour(k)}">
        <span>${i+1}</span>${logo(k)}<div>${name(k)}${k===career.team&&!career.market.reserve?'<i>YOU</i>':''}</div>
        <strong>${score.toFixed(1)}</strong>${delta(score-d.teams[k].start)}
      </button>`).join('')}
      <p>Gain since launch · Select any team</p></div>
      <label class="rdMobile">Constructor<select id="rdTeam">${rows.map(({id:k,score},i)=>`<option value="${k}" ${k===id?'selected':''}>P${i+1} · ${name(k)} · ${score.toFixed(1)}</option>`).join('')}</select></label>`;
    function chart(d) {
      const years=d.history.slice().reverse(), points=annual?years.map(h=>h.scores).concat([d.trend.at(-1)]):d.trend;
      const values=points.flat(),lo=Math.floor(Math.min(...values)/4)*4,hi=Math.ceil(Math.max(...values)/4)*4;
      const x=i=>42+694*i/Math.max(1,(annual?points.length:12)-1), y=n=>148-(n-lo)*134/(hi-lo);
      const j=D.ids.indexOf(id), last=points.length-1;
      const path=k=>points.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p[k]).toFixed(1)).join('');
      const label=(s,i)=>`<text x="${x(i)}" y="172" text-anchor="middle">${s}</text>`;
      const header=`<div class="rdTitle"><small>${points.length===1?'Launch rank by circuit':annual?'Season comparisons':'Car development'}</small>
        <div class="rdSwitch"><button data-year="0" aria-pressed="${!annual}">By round</button>
          <button data-year="1" aria-pressed="${annual}" ${years.length?'':'disabled'}>By season</button></div></div>`;
      // At launch there is no time series yet. Compare the current design on
      // each circuit without projecting changes still in the factory.
      if(points.length===1) {
        const ranks=CAL.map(k=>D.table(d,k).findIndex(x=>x.id===id)+1);
        return header+`<svg class="rdGraph" viewBox="0 0 760 180" role="img"
          aria-label="Estimated launch car rank by round. ${ranks.join(', ')}">
          ${ranks.map((rank,i)=>{
            const cx=x(i),h=10*(12-rank);
            return `<g><title>${esc(trackInfo(CAL[i]).name)} · P${rank}</title>
              <rect x="${cx-18}" y="38" width="36" height="110" fill="#ffffff0a"/>
              <rect x="${cx-18}" y="${148-h}" width="36" height="${h}" fill="var(--bar)" opacity=".82"/>
              <text x="${cx}" y="${138-h}" text-anchor="middle">P${rank}</text>${label('R'+(i+1),i)}</g>`;
          }).join('')}</svg>`;
      }
      return header+`
        <svg class="rdGraph" viewBox="0 0 760 180" role="img" aria-label="${name(id)} car index over time. ${points.map(v=>v[j].toFixed(1)).join(', ')}">
        ${Array.from({length:5},(_,i)=>{const val=lo+(hi-lo)*i/4;
          return `<path d="M42 ${y(val)}H736" stroke="#ffffff19"/><text x="2" y="${y(val)+4}">${val}</text>`;}).join('')}
        ${(annual?years.map(h=>h.year).concat([d.year]):CAL.map((_,i)=>'R'+(i+1))).map(label).join('')}
        <path d="M${x(last)} 12 V150" stroke="#d1e4ff66" stroke-dasharray="4 5"/>
        ${D.ids.map((k,i)=>i===j?'':`<path d="${path(i)}" fill="none" stroke="${colour(k)}" stroke-width="2" opacity=".42"/><circle cx="${x(last)}" cy="${y(points[last][i])}" r="3" fill="${colour(k)}"/>`).join('')}
        <path d="${path(j)}" fill="none" stroke="var(--bar)" stroke-width="3.5" stroke-linejoin="round"/>
        ${points.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p[j])}" r="${i===last?5:3}" stroke="white" fill="var(--bar)"><title>${p[j].toFixed(2)}</title></circle>`).join('')}</svg>`;
    }
    function performance(d,t,rows) {
      const j=rows.findIndex(o=>o.id===id), spec=D.spec(d,t), index=rows[j].score;
      const physical=[spec.cla.toFixed(2)+' m²',spec.cda.toFixed(2)+' m²',spec.mech.toFixed(3)+'×',
        spec.brake.toLocaleString('en-GB')+' Nm',spec.mass.toFixed(1)+' kg',(spec.wearFactor*100).toFixed(1)+'% wear'];
      const k=Math.min(CAL.length-1,d.round), venue=trackInfo(CAL[k]);
      const forecast=D.table(d,CAL[k]).findIndex(x=>x.id===id)+1;
      return `<header class="rdHero">${logo(id)}<div><small>${unitName(t.pu)} · ${spec.works?'Works':id==='racingbulbs'?'Sister team':'Customer'}</small>
        <h3>${name(id)}</h3></div><div class="rdIndex"><small>Car index</small><strong>${index.toFixed(1)}</strong> ${delta(index-t.start)}</div></header>
        ${chart(d)}
        ${title('Car specification','Grade &nbsp; / &nbsp; Change')}
        <div class="rdBars">${D.fields.map((n,i)=>`<div class="rdBar"><span>${n}</span><i><b style="width:${t.car[i]}%"></b></i>
          <em>${physical[i]}</em><strong>${t.car[i].toFixed(1)}</strong>${delta(t.car[i]-t.startCar[i])}</div>`).join('')}</div>
        <div class="rdFoot"><p>${d.round===12?'Season complete':esc(venue.name)+' estimate · P'+forecast} &nbsp; / &nbsp; ${spec.ice.toFixed(1)} kW ICE &nbsp; / &nbsp; ${spec.drive/1000} kW deployment</p>
          <button data-rd="parts">View packages ›</button></div>
        <p class="rdInfo">The index compares all cars on a balanced circuit, independently of drivers. Actual pace varies with the circuit. Gains are measured from the opening specification.</p>`;
    }
    function stories(d,filter) {
      const events=d.log.filter(filter);
      return `<div class="rdFeed">${events.length?events.map(e=>{
        const who=e.id==='all'?'F1':e.kind==='Power unit'||e.kind==='ADUO'?unitName(e.id):name(e.id);
        const tone=['Rejected'].includes(e.status)?'hot':['Delayed','Below target','Review'].includes(e.status)?'warm':'ok';
        return `<article><div><small>${e.year} · R${e.at} &nbsp; / &nbsp; ${who}</small><strong>${esc(e.name)}</strong>
        <p>${esc(e.detail)}</p></div>${e.status?tag(e.status,tone):''}</article>`;
      }).join(''):'<p class="rdInfo">Track tests and engineering decisions will appear here.</p>'}</div>`;
    }
    function packages(d,t) {
      const can=t.stop>d.round+1 && t.funds-t.spent>=3.1;
      const committed=t.running+t.spent+t.winter;
      return `${title('Development budget',tag('Aero testing '+t.atr+'%','ok'))}
        <div class="rdMetrics">${metric('Team budget','$'+t.budget+'m')+metric('Cost cap','$'+t.cap+'m')+metric('Allocated',money(committed))+metric('Parts left',money(t.funds-t.spent))}</div>
        <div class="rdBudget">${[t.running,t.winter,t.spent].map(v=>`<i style="width:${100*v/t.limit}%"></i>`).join('')}</div>
        <div class="rdLegend"><span>Operations ${money(t.running)}</span><span>Next car ${money(t.winter)}</span><span>Parts ${money(t.spent)}</span></div>
        <p class="rdInfo">${money(t.limit)} available under the cap. Testing allocation ${t.early}% at launch, ${d.round>=6?t.atr+'% after the review':'review after R6'}. New projects focus on ${d.year+1} from R${t.stop}.</p>
        ${t.review?`<p class="rdInfo"><b>R6 · ${esc(t.review.reason)}</b> &nbsp; ${esc(t.review.detail)}</p>`:''}
        ${title('In production',t.fitted+' fitted · '+t.failed+' rejected')}
        <div class="rdJobs">${t.queue.length?t.queue.map(p=>`<div><small>R${p.due} / ${esc(trackInfo(CAL[p.due-1]).name)}</small>
          <h4>${p.name}</h4><p>${D.fields[p.field]} +${p.planned.toFixed(1)} planned</p>
          <div>${money(p.cost)} &nbsp; · &nbsp; ${p.retest?'Redesign':Math.round(p.risk*100)+'% test risk'}</div></div>`).join(''):'<p class="rdInfo">This year’s production run is finished. Work continues on the next car.</p>'}</div>
        ${id===career.team&&!career.market.reserve&&can?`<label class="rdVote"><span><b>Driver feedback</b><span>Influence the next project. The factory makes the final call.</span></span>
        <select id="rdFocus"><option value="-1">Team choice</option>${D.fields.map((n,i)=>`<option value="${i}" ${t.request===i?'selected':''}>Prioritise ${n.toLowerCase()}</option>`).join('')}</select></label>`:''}
        <div class="rdTitle"><small>Development log</small><div class="rdSwitch"><button data-log="0" aria-pressed="${!all}">This team</button><button data-log="1" aria-pressed="${all}">All teams</button></div></div>
        ${stories(d,e=>all||e.id===id||e.id==='all'||e.id===t.pu)}`;
    }

    function engines(d,t) {
      const p=d.units[t.pu], r=D.rules(d.year), frozen=D.isFrozen(d.year,d.round+1), v8=d.year>=2030;
      const signed=t.next||t.programme;
      const who=k=>D.ids.filter(a=>d.teams[a].pu===k).map(a=>name(a)).join(' · ');
      const last=p.reviews.at(-1);
      const due=p.job?'Next test at R'+p.job.due:frozen?'Reliability work only':p.left?'Awaiting a funded test slot':'No pending engine tests';
      return `${title('Power unit partners',tag(t.end?'Through '+t.end:id==='racingbulbs'?'Sister team':'Works team','ok'))}
        <div class="rdMetrics">${metric('Supplier',unitName(t.pu))+metric('ICE output',(p.index*r.ice).toFixed(1)+' kW')+metric('Hybrid efficiency',(p.eff*100).toFixed(1)+'%')+metric('Reliability',(p.rel*100).toFixed(1)+'%')}</div>
        <p class="rdInfo">${r.era} · ${r.drive} kW deployment · ${r.overtake} kW with overtake · ${r.harvest} kW recovery · ${r.store.toFixed(1)} MJ usable. ${due}.
        ${signed?'Planned for '+(signed.year||d.year+1)+' – '+unitName(signed.id||signed.pu)+'.':''}</p>
        ${title(v8?'V8 engine development':'Additional development and upgrade opportunities',tag(frozen?'Freeze':v8?'Simulation':'ADUO',frozen?'warm':''))}
        ${v8?'<p class="rdInfo">Each manufacturer has one in-season V8 revision in this simulation. The new formula replaces the V6 upgrade mechanism.</p>':
        `<div class="rdMetrics">${metric('Approvals left',p.left)+metric('Bench allowance','+'+p.hours+' h')+metric('Cap relief','+$'+p.relief+'m')+metric('Last ICE gap',last?last.gap.toFixed(2)+'%':'Pending')}</div>
        <p class="rdInfo">${frozen?'Combustion performance is locked until 2030. Cooling and reliability work can continue.':
          p.carry+' prior-year approvals and '+p.award+' earned this season. A 2% ICE deficit can unlock one approval, 4% unlocks two. A test can still fail.'}</p>`}
        ${title('Manufacturer comparison','Shared hardware')}
        <div class="rdEngines">${Object.values(d.units).sort((a,b)=>b.index-a.index).map(u=>`<article class="${u===p?'chosen':''}"><div><b>${unitName(u.id)}</b>
          <span>${who(u.id)}</span></div><strong>${(u.index*r.ice).toFixed(1)} kW</strong><span>${u.job?'Test R'+u.job.due:frozen?'Frozen':u.left?'Pending':'Complete'}</span></article>`).join('')}</div>
        <p class="rdInfo">Power unit projects use a separate manufacturer budget. ${money(p.spent)} of ${money(p.budget+p.relief)} allocated to revisions.</p>
        ${title('Supply and test reports')+stories(d,e=>e.kind==='Supply'||((e.kind==='Power unit'||e.kind==='ADUO')&&e.id===p.id))}`;
    }
    function regulations(d,t) {
      const items=[
        [2027,'V6 power rebalance','300 kW deployment, 350 kW on overtake and 4.5 MJ usable energy. Aero testing uses the previous constructors’ order until the R6 review.'],
        [2028,'More combustion power','450 kW reference ICE, 400 kW recovery and 5 MJ usable. V6 performance freezes at R7 on this calendar. V8 dyno testing can begin.'],
        [2029,'V6 performance freeze','Manufacturers can address reliability. Constructors continue developing their own cars while preparing for the new engine era.'],
        [2030,'New turbo V8 formula','A 2.1 L turbo V8 with 100 kW of electric deployment and a further 100 kW for overtaking. Calidac targets General Motion power. The game also resets chassis development.']
      ];
      if(d.year>=2030){
        items.push([d.year+1,d.change.title,d.change.major?'Less of the previous design carries over to the next car.':d.change.area<0?'No major rewrite. More of this season’s gains carry over.':'Development in '+D.fields[d.change.area].toLowerCase()+' faces a partial reset.']);
        if(!d.change.major)items.push([d.reset,'Next chassis formula','A larger rewrite gives new concepts a chance to catch the established cars.']);
      }
      return `${title('Regulation calendar',tag(d.year+' season','ok'))}
        <div class="rdRules">${items.map(([y,n,desc])=>`<article class="${y===d.year?'current':''}"><strong>${y}</strong><div><h4>${n}</h4><p>${desc}</p></div></article>`).join('')}</div>
        ${title('Next season',d.change.title)}
        <p class="rdInfo">${name(id)} reserved ${money(t.winter)} for the next car. Unused development funds can help winter research. New suppliers carry integration risk.</p>
        <p class="rdInfo">The 2027–30 engine calendar reflects published rules and announced plans. The freeze timing is compressed. V8 performance, supply limits, future chassis rules and factory projects are game assumptions.</p>`;
    }
    function entry() {
      const d=career.market.dev, t=d.teams[career.team], mine=!career.market.reserve;
      const note=mine&&t?d.log.find(e=>e.year===d.year&&e.at===d.round+1&&(e.id===t.id||e.id===t.pu)):null;
      const desc=note?note.name+' · '+note.status:mine&&t&&t.queue.length?'R'+t.queue[0].due+' · '+t.queue[0].name:D.rules(d.year).era;
      return `<button id="rdOpen"><b>Car development</b><span>${esc(desc)} &nbsp; ›</span></button>`;
    }
    function draw() {
      const d=career.market.dev, body=$('cBody'),rows=D.table(d),t=d.teams[id];
      body.classList.add('marketMode','rdPage');
      $('cTitle').textContent='Car development';
      $('cEyebrow').textContent='Career   /   '+d.year+'   /   '+(d.round===12?'Season review':'Round '+(d.round+1)+' of 12');
      $('cSub').textContent=D.rules(d.year).era+'   /   '+(d.year>=2030?'V8 era':D.isFrozen(d.year,d.round+1)?'Engine freeze':'Hybrid era');
      body.innerHTML=`<div class="mkNav"><button id="rdBack">‹ Career</button><div class="tabs" aria-label="Car development">
        ${Object.entries(tabs).map(([k,v])=>`<button data-rd="${k}" aria-pressed="${tab===k}">${v}</button>`).join('')}</div></div>
        <div class="rdLayout" style="--bar:${colour(id)}">${select(d,rows)}<section class="rdDetail">
        ${tab!=='car'?`<div class="rdSelected">${logo(id)}<h3>${name(id)}</h3><span>${d.year}</span></div>`:''}
        ${{car:performance,parts:packages,pu:engines,rules:regulations}[tab](d,t,rows)}</section></div>`;
    }
    function back() {
      if(!tab)return false;
      renderCareer();focusChoice($('rdOpen'));return true;
    }
    $('cBody').addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||!career||NOF1)return;
      if(b.id==='rdOpen'){id=career.team;tab='car';annual=false;all=false;draw();focusChoice(document.querySelector('[data-rd=car]'));return;}
      if(!tab)return;
      if(b.id==='rdBack'){back();return;}
      const data=b.dataset;
      if(data.rd)tab=data.rd;
      else if(data.constructorId)id=data.constructorId;
      else if(data.year!=null)annual=data.year==='1';
      else if(data.log!=null)all=data.log==='1';
      else return;
      const left=$('cBody').querySelector('.rdBoard').scrollTop;
      const top=$('cBody').querySelector('.rdDetail').scrollTop;
      const key=b.getAttributeNames().find(n=>n.startsWith('data-'));
      draw();
      $('cBody').querySelector('.rdBoard').scrollTop=left;
      if(data.log!=null||data.year!=null)$('cBody').querySelector('.rdDetail').scrollTop=top;
      $('cBody').querySelector('['+key+'="'+b.getAttribute(key)+'"]')?.focus({preventScroll:true});
    });
    $('cBody').addEventListener('change',e=>{
      if(!tab)return;
      if(e.target.id==='rdTeam'){id=e.target.value;draw();$('rdTeam').focus({preventScroll:true});}
      if(e.target.id==='rdFocus'){
        const t=career.market.dev.teams[career.team],old=t.request;
        if(!D.prefer(career,Number(e.target.value))||!saveCareer()){
          t.request=old;e.target.value=String(old);alert('Could not save the development request.');
        }
      }
    });
    return {entry,back,reset(){tab='';$('cBody').classList.remove('rdPage');}};
  })();
