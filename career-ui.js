  // One navigation bar and race calendar for every championship. Section modules
  // keep their own filters and drill-downs until a different section is opened.
  const careerUI=(()=>{
    const car=SIM.career, pageNode=$('careerPage'), header=$('careerBar'), body=$('cBody');
    const svg={
      home:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
      news:'M4 5h13v15H5q-2 0-2-2V5ZM17 9h4v9q0 2-2 2h-3M7 9h6M7 13h6M7 17h3',
      history:'M4 4v6h6M4.2 10a8.5 8.5 0 1 1 1.2 7M13 7v6l3 2',
      market:'M3 7h17l-4-4m4 14H3l4 4M3 7l4 4m13 6-4-4',
      car:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',
      arrow:'M4 12h16m-6-6 6 6-6 6',
      menu:'M3 6h18M3 12h18M3 18h18',
      note:'M6 3h9l4 4v14H5V3ZM14 3v6h5m-10 4h6m-6 4h4',
      path:'M5 20v-4h5v-5h5V6h5M4 10l6-6M4 4h6v6',
      politics:'M3 5h12v9H8l-3 3v-3H3ZM18 9h3v9h-2v3l-3-3h-5'
    };
    const icon=(name)=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${svg[name]?`<path d="${svg[name]}"/>`:`<use href="#${name}"/>`}</svg>`;
    const next=icon('chev'), year=()=>2026+career.season;
    const pad=n=>String(n).padStart(2,'0'), round=i=>Math.floor(i/(JR?2:1))+1;
    let active='',preview=-1,origin=null;
    function driverLinks(){
      // Results can include a driver who left the grid during the current season.
      const ids=new Map(Object.entries(career.market.archive.names).map(([id,name])=>[name,id]));
      for(const d of car.roster(career))ids.set(d.name,d.id);
      return name=>ids.has(name)?
        `<button class="crLink" data-section="history" data-target="results" data-subject="${esc(ids.get(name))}" title="View career results">${esc(name)}</button>`:esc(name);
    }
    const clubLink=t=>`<button class="crLink" data-section="history" data-target="teams" data-subject="${esc(t.id)}" title="View constructor performance">
      ${LIVERIES.crest(t.id)}${esc(t.name)}</button>`;
    const tableTitle=text=>`<div class="crHeading crCaption"><h3>${text}</h3><button data-section="history">All seasons ${next}</button></div>`;
    function bar(){
      const brand=`<button class="brand" data-home aria-label="Slipstream main menu"><svg aria-hidden="true" class="icon"><use href="#mark"/></svg><span>SLIPSTREAM</span></button>`;
      if(!career){
        header.innerHTML=brand+`<button class="crBack" data-previous>‹ &nbsp; Back</button>`;
        return;
      }
      const link=(id,k,label,compact=label)=>`<button id="${id}" data-section="${k}" aria-label="${label}">
        ${icon(k)}<span>${label}</span><small>${compact}</small>${['news','market','politics'].includes(k)?'<i hidden></i>':''}</button>`;
      header.innerHTML=brand+`<nav id="crNav" aria-label="Career">
        ${link('crHome','home','Overview','Home')}${link('newsOpen','news','Paddock news','News')}
        ${link('ppOpen','politics','Relationships','People')}
        ${NOF1?link('crPath','path','Progress'):link('mkOpen','market','Driver market','Market')+link('rdOpen','car','Development','Car')}
        ${link('hbOpen','history','History')}</nav>
        <button class="crPlayer" data-detail="driver" title="My driver">
          <span><b>${esc(career.name)}</b><small></small></span><i></i></button>
        <details id="crMenu"><summary aria-label="Career options">${icon('menu')}</summary>
          <div><button data-detail="driver">My driver</button>
          <button data-settings>Settings</button><button data-home>Return to main menu</button>
          <button id="cQuit">Abandon career</button></div>
        </details>`;
      sync();
    }
    function sync(){
      body.querySelector('.mkNav [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
      if(!career||!$('crNav'))return;
      const reserve=career.market.reserve;
      for(const b of $('crNav').children) {
        const k=b.dataset.section;
        b.setAttribute('aria-current',active===k?'page':'false');
        const count=b.querySelector('i');
        if(!count)continue;
        const [label,n,what]={news:()=>['Paddock news',newsroom.unseen(),' unread'],market:()=>['Driver market',career.market.offers.length,' open'],
          politics:()=>['Relationships',politicsUI.waiting(),' waiting for an answer']}[k]();
        count.hidden=!n;count.textContent=n>99?'99+':n;
        b.setAttribute('aria-label',label+(n?', '+n+what:''));
      }
      const player=header.querySelector('.crPlayer');
      player.querySelector('small').textContent='#'+career.driver.num+'   ·   '+(reserve?'Reserve':teamById(career.team).name);
      if(player.dataset.team!==(reserve?'reserve':career.team)){
        player.dataset.team=reserve?'reserve':career.team;
        player.lastElementChild.outerHTML=reserve?icon('helmet'):LIVERIES.crest(career.team);
      }
    }
    function reset(id){
      marketUI.reset();developmentUI.reset();newsroom.reset();historyBook.reset();politicsUI.reset();
      active=id;pageNode.dataset.desk=id;
      body.scrollTop=pageNode.scrollTop=0;
      preview=-1;
    }
    function open(id,target,source){
      if(id==='home'){
        home();focusChoice($('cRace')||$('cpOffers')||$('cNext'));return;
      }
      if(id==='path'){showDetail('path');return;}
      if(NOF1&&(id==='market'||id==='car'))return;
      if(active==='home'&&body.contains(source)){
        const grid=body.querySelector('.tableScroll');
        origin={top:body.scrollTop,row:grid?.scrollTop,left:grid?.scrollLeft,tab:cView,round:cRound,
          target:[...body.querySelectorAll('[data-section]')].indexOf(source)};
      }else origin=null;
      reset(id);
      if(id==='news')newsroom.open(+target||0);
      if(id==='market')marketUI.launch(target);
      if(id==='car')developmentUI.open(target);
      if(id==='history')historyBook.open(target,source?.dataset.subject);
      if(id==='politics')politicsUI.open(target);
      sync();
    }
    function restore(id){
      const prev=origin;
      home();
      if(!prev){focusChoice($(id));return;}
      if(cView!==prev.tab){cView=prev.tab;cRound=prev.round;renderStandings();}
      const grid=body.querySelector('.tableScroll');
      if(grid){grid.scrollTop=prev.row||0;grid.scrollLeft=prev.left||0;}
      body.scrollTop=prev.top;
      (body.querySelectorAll('[data-section]')[prev.target]||$(id)).focus({preventScroll:true});
    }
    function home(){
      origin=null;
      reset(career?'home':'setup');
      bar();
      if(!career){renderNewCareer(body);return;}
      const C=career, table=car.standings(C), pos=table.findIndex(d=>d.name===C.name)+1,me=table[pos-1];
      const done=car.done(C),reserve=C.market.reserve;
      $('cEyebrow').textContent=year()+'   /   Season '+pad(C.season);
      $('cTitle').textContent=done?'Season complete':SNAME;
      const stat=(name,value,target)=>`<button data-detail="${target}"><small>${name}</small><b>${value}</b></button>`;
      $('cSub').innerHTML=stat('Position',pos?'P'+pos:'–','drivers')+stat('Points',me?.points||0,'drivers')+
        stat('Wins',me?.wins||0,'drivers')+stat('Podiums',me?.podiums||0,'drivers')+
        stat('Overall',SIM.overall(C.driver),'driver');
      const results=new Map(C.results.map(e=>[e.round,e]));
      const due=!NOF1&&C.market.offers.filter(o=>o.expires<=C.round).length;
      const desk=politicsUI.headline(),notice=(section,symbol,text,action)=>`<button class="crAlert" data-section="${section}">${icon(symbol)}
        <b>${esc(text)}</b><span>${action} ${next}</span></button>`;
      const alert=(desk&&!desk.press?notice('politics','politics',desk.title,'Answer'):'')+
        (due?notice('market','time',(due===1?'One offer expires':due+' offers expire')+' before '+(done?'the season changes':'the next race'),'Review'):'');
      body.innerHTML=`<div class="crGrid">
        ${alert?`<div class="crNotices">${alert}</div>`:''}
        <section class="crWeekend crBox" aria-label="Race weekend">
          <div id="crEvent" aria-live="polite"></div>${calendar(results)}
        </section>
        ${news()}
        <div class="rack crBox" id="cRight"></div>
        <aside class="crTeam">
          ${brief()}
          ${reserve?'':`<section class="crBox crDuel">${heading('Team-mate comparison','Career','history','mates')}${mateCard()}${SEATS===3?mateCard(1):''}</section>`}
          <button class="crArchive crBox" data-section="history">${icon('history')}<span>Season archive</span>
            ${C.history.length+1} season${C.history.length?'s':''} ${next}</button>
        </aside></div>`;
      if(done&&NOF1)cView='path';
      eventCard();
      renderStandings();
      body.scrollTop=0;
      requestAnimationFrame(()=>{ if(active==='home')centreEvent(cView==='results'?cRound:C.round); });
    }
    const heading=(label,more,section,go='')=>`<div class="crHeading"><h3>${label}</h3>
      <button data-section="${section}" data-target="${go}">${more} ${next}</button></div>`;
    function news(){
      const items=newsroom.headlines(3);
      return `<section class="crNews crBox">
        ${heading('Paddock news','View all','news')}
        ${items.map(a=>`<button class="crHeadline" data-section="news" data-target="${a.id}">
          <span class="crBadge">${a.badge}</span><span><small><em style="color:${a.tone}">${esc(a.type)}</em> &nbsp; ${esc(a.time)}</small>
          <b>${esc(a.title)}</b></span>${a.read?'':`<i aria-label="Unread"></i>`}</button>`).join('')||
          '<p>Stories will appear as the season unfolds.</p>'}</section>`;
    }
    function brief(){
      const C=career, m=C.market;
      const row=(symbol,label,detail,button,hot=false)=>`<button ${button} class="crItem">
        ${icon(symbol)}<span><small>${label}</small><b ${hot?'class="crHot"':''}>${esc(detail)}</b></span>${next}</button>`;
      // What is waiting on your desk, or who the garage works for when nothing is
      const relations=()=>{
        const desk=politicsUI.headline();
        return row('politics','Relationships',desk?desk.n>1?desk.n+' people are waiting for an answer':desk.title:politicsUI.brief(),'data-section="politics"',!!desk&&!desk.press);
      };
      let rows='';
      if(NOF1){
        const r=car.progress(C),n=car.done(C)?car.choices(C).length:0;
        rows=row('path',n?'Next season':'Promotion target',n?n+' seat offer'+(n===1?'':'s'):'Top '+r.cut+' · Grade 65 · '+r.minimum+' finishes','data-detail="path"')+
          relations()+
          row('helmet','Academy',r.supported?C.driver.academy+' · '+Math.floor(C.confidence)+'% confidence':'Racing independently','data-detail="path"',r.dropped);
      }else{
        const signed=car.market.next(C,C.driver.id),n=m.offers.length,end=C.driver.deal?.end;
        const risk=!m.reserve&&!signed&&end<=year()&&car.market.review(C,C.driver).pressure>=50;
        const status=n?n+' open offer'+(n===1?'':'s')+' · Review terms':signed?teamById(signed.team).name+' from '+signed.start:
          m.reserve?'Reserve · See opportunities':risk?'Seat at risk · Review contract':car.done(C)&&end<=year()?'No deal for next season':'Signed through '+end;
        rows=row('note','Contract',status,'data-section="market"',risk||n>0);
        const d=m.dev,t=d.teams[C.team],job=t?.queue[0];
        const note=t&&d.log.find(e=>e.year===d.year&&e.at===d.round+1&&(e.id===t.id||e.id===t.pu));
        if(!m.reserve&&t){
          const rank=car.development.table(d).findIndex(r=>r.id===C.team)+1;
          const info=note?note.name+' · '+note.status:job?job.name+' · Round '+job.due:'Next season’s car in development';
          rows+=row('car','Car development · P'+rank,info,'data-section="car" data-target="parts"');
        }
        if(!m.reserve)rows+=relations();
        rows+=row('people','Team plans',m.reserve?'Explore openings':'Scouting & seat plans','data-section="market" data-target="plans"');
      }
      return `<section class="crBrief crBox"><div class="crHeading"><h3>${NOF1?'Your targets':'Team briefing'}</h3>
        <span>${m.reserve?'Reserve':esc(teamById(C.team).name)}</span></div>${rows}</section>`;
    }
    function calendar(results){
      const on=career.round;
      function cell(id,i){
        const t=trackInfo(id),e=results.get(i),me=e?.rows.find(r=>r.player);
        const fast=me&&me.name===car.fastest(e);
        const tone=me?(me.out?'out':fast?'fastest':me.pos===1?'winner':me.points>0?'scored':''):'';
      const result=me?(me.out?'DNF':'P'+me.pos):e?'–':i===on?'Next':'R'+pad(round(i));
        const kind=JR?(i%2?'Feature':'Sprint'):KART?'Final':'Grand Prix';
        const label='Round '+round(i)+' · '+t.name+' · '+kind+(e?me?' · '+result+' · '+me.points+' pts'+(fast?' · Fastest lap':''):' · Results':i===on?' · Next race':' · Preview');
        return `<button ${e?'data-round':'data-preview'}="${i}" title="${esc(label)}" aria-label="${esc(label)}"
          class="${i===on?'current':''} ${tone}" ${i===on?'aria-current="step"':''}>
          ${careerArt.map(id,true)}<b>${careerArt.code(id)}${JR?'<span> · '+kind.charAt(0)+'</span>':''}</b>
          <small>${result}</small></button>`;
      }
      return `<div class="crStrip"><div id="crCalendar" role="group" aria-label="Season calendar">${CAL.map(cell).join('')}</div>
        <button data-shift="-1" aria-label="Earlier rounds">${next}</button><button data-shift="1" aria-label="Later rounds">${next}</button></div>`;
    }
    function centreEvent(i=career.round){
      const track=$('crCalendar');if(!track)return;
      const strip=track.parentElement;
      strip.classList.remove('pannable');
      strip.classList.toggle('pannable',track.scrollWidth>track.clientWidth+1);
      const cell=track.children[Math.min(i,CAL.length-1)];
      track.scrollLeft=cell.offsetLeft+(cell.offsetWidth-track.clientWidth)/2;
      track.onscroll=scrollEdges;scrollEdges();
    }
    function scrollEdges(){
      const track=$('crCalendar');if(!track)return;
      const wrap=track.parentNode;
      wrap.querySelector('[data-shift="-1"]').hidden=track.scrollLeft<2;
      wrap.querySelector('[data-shift="1"]').hidden=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;
    }
    function eventCard(){
      const C=career,done=car.done(C),reserve=C.market.reserve;
      const stage=$('crEvent');
      const action=(id,text,other='')=>`<button class="pri" id="${id}" ${other}>${text}${icon('arrow')}</button>`;
      if(done){
        const st=car.standings(C),champ=st[0],pos=st.findIndex(d=>d.name===C.name)+1;
        const noDeal=!NOF1&&!car.market.next(C,C.driver.id)&&(!C.driver.deal||C.driver.deal.end<=year());
        stage.innerHTML=`<div class="crPoster crFinal">
          ${icon('cup')}<div class="crCopy"><div class="crKicker">${SNAME} &nbsp; / &nbsp; ${year()} &nbsp; / &nbsp; Final standings</div>
          <h3>${pos===1?'Champion':pos?'Finished P'+pos:'Reserve season'}</h3>
          <p>${champ?(pos===1?esc(teamById(champ.team).name)+' · '+champ.points+' pts':'Champion · '+esc(champ.name)+' · '+champ.points+' pts'):''}</p>
          <span>${noDeal?'Check the market or continue as a reserve.':NOF1?'Choose your next seat.':pos===1?'You won the drivers’ title.':champ?esc(teamById(champ.team).name):''}</span>
          <div class="crActions">${NOF1?action('cpOffers','Review '+(year()+1)+' seats'):action('cNext','Start '+(year()+1))}
          ${noDeal?'<button data-section="market">Check offers</button>':''}</div></div></div>`;
        if(NOF1)$('cpOffers').onclick=()=>showDetail('path');
        else $('cNext').onclick=marketUI.advance;
        return;
      }
      const i=preview<0?C.round:preview,id=CAL[i],t=trackInfo(id),feature=JR&&i%2;
      const label=preview>=0?'Circuit preview':reserve?'Reserve duties':KART?'Final':JR?feature?'Feature race':'Sprint race':'Next race';
      const tip=preview>=0?(JR?(feature?'Feature · ':'Sprint · '):'')+(t.kind||t.place):
        reserve?'Test while the rest of the grid races.':KART?'One-shot qualifying · Rolling start · No stops':
        feature?'Starting P'+(C.featureGrid.indexOf(-1)+1)+' · '+(SER.mandatory?'Two compounds in a dry race':'No mandatory stop'):
        JR?'One lap sets both grids · Top '+SER.reverse+' reversed for the sprint':'One-shot qualifying, then race strategy';
      const laps=car.laps({round:i,laps:C.laps});
      const wx=SIM.weather;
      const outlook=wx.init(wx.event(C,id,laps)),later=wx.forecast(outlook,outlook.duration*.56);
      const report=t.indoor?'Indoors · Always dry':wx.label(outlook.intensity)+' start · '+later.chance+'% rain risk later';
      stage.innerHTML=`<div class="crPoster">${careerArt.scene(id)}${careerArt.map(id)}
        <div class="crCopy"><div class="crKicker"><i></i>${label}<span>Round ${pad(round(i))} / ${pad(round(CAL.length-1))}</span></div>
        <h3 class="${t.name.length>13?'crLong':t.name.length>9?'crMedium':''}">${esc(t.name)}</h3>
        <p>${esc(t.country)} <i></i> ${(t.len/1000).toFixed(2)} km <i></i> ${laps} ${laps===1?'lap':'laps'}</p>
        <span>${preview<0&&!reserve?'<b class="crWeather">'+report+'</b>':''}${esc(tip)}</span>
        <div class="crActions">${preview>=0?action('crReturn','Back to next race'):
          action('cRace',reserve?'Test &amp; simulate':feature?'Plan feature race':'Start qualifying')}
          ${reserve&&preview<0&&!C.market.offers.length?'<button id="mkSim">Skip to offer or season end</button>':''}</div>
        </div></div>`;
      if($('cRace'))$('cRace').onclick=reserve?marketUI.runReserve:raceCareerRound;
      if($('mkSim'))$('mkSim').onclick=marketUI.runReserve;
      if($('crReturn'))$('crReturn').onclick=()=>{select(-1);focusChoice($('cRace'));};
    }
    function select(i){
      preview=i>career.round?i:-1;
      eventCard();centreEvent(preview<0?career.round:preview);
      markResult(preview<0&&cView==='results'?cRound:-1);
      body.scrollTop=0;
    }
    function markResult(i){
      const line=$('crCalendar');if(!line)return;
      for(const button of line.children){
        const match=button.dataset.round===String(i);
        button.classList.toggle('picked',match||button.dataset.preview===String(preview));
      }
      if(i>=0)centreEvent(i);
      else if(preview<0)centreEvent();
    }
    function revealDetail(){
      const details=$('cRight'),panel=details.getBoundingClientRect(),bounds=body.getBoundingClientRect();
      if(panel.top<bounds.top||panel.top+Math.min(panel.height,bounds.height*.8)>bounds.bottom)
        body.scrollTop+=panel.top-bounds.top;
    }
    function showDetail(v){
      if(active!=='home')home();
      cView=v;renderStandings('[data-cv='+v+']');revealDetail();
      if(v==='path'&&NOF1&&car.done(career))body.querySelector('[data-contract]')?.focus();
    }
    function back(){
      if($('crMenu')?.open){$('crMenu').open=false;header.querySelector('summary').focus();return true;}
      if(newCareerBack&&newCareerBack())return true;
      if(preview>=0){$('crReturn').click();return true;}
      return historyBook.back()||newsroom.back()||developmentUI.back()||marketUI.back()||politicsUI.back();
    }
    function arrows(el,k,h,e){
      const group=el.closest('#crNav,#crCalendar');
      if(!h||!group)return false;
      e.preventDefault();cycle(el,[...group.children],k);return true;
    }
    pageNode.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if($('crMenu'))$('crMenu').open=false;
      const d=b.dataset;
      if(d.home!=null)visit('home');
      else if(d.previous!=null)backPage();
      else if(d.settings!=null)visit('settings','career');
      else if(b.id==='cQuit')abandonCareer();
      else if(d.section)open(d.section,d.target||undefined,b);
      else if(d.detail)showDetail(d.detail);
      else if(d.preview!=null)select(+d.preview);
      else if(d.shift){
        const line=$('crCalendar');
        line.scrollLeft+=+d.shift*line.firstElementChild.offsetWidth*Math.max(1,Math.floor(line.clientWidth/line.firstElementChild.offsetWidth)-1);
      }
    });
    pageNode.addEventListener('pointerdown',e=>{
      if(!e.target.closest('#crMenu')&&$('crMenu'))$('crMenu').open=false;
    });
    addEventListener('resize',()=>{if(page==='career'&&active==='home'&&career)centreEvent(preview<0?career.round:preview);});
    return {home,back,restore,sync,arrows,markResult,revealDetail,tableTitle,driverLinks,clubLink,
      endPreview(){if(preview>=0)select(-1);}};
  })();
