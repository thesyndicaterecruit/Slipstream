  // Driver market inside Career. All commitments are validated by SIM before saving.
  const marketUI = (() => {
    const M = SIM.career.market, POL = SIM.career.politics;
    let tab = '', club = '', selected = 0, series = 'f2', prospect = '', offer = '', filter = 'all';
    const crest = t => `<span class="mkLogo">${LIVERIES.crest(t.id)}</span>`;
    const tint = t => `style="--mc:${css(t.col)};--ma:${css(t.acc)}"`;
    const price = pay => '$' + pay.toFixed(1) + 'm';
    const label = (k,v) => `<div><small>${k}</small><strong>${v}</strong></div>`;
    const pill = (s,c='') => `<span class="mkTag ${c}">${esc(s)}</span>`;
    const gauge = (k,v) => `<div class="mkGauge"><span>${k}</span><i><b style="width:${v}%"></b></i><strong>${Math.round(v)}</strong></div>`;
    const period = o => o.start===o.end ? String(o.end) : o.start+' – '+o.end;
    const pageSize = () => SIM.career.calendar().length;
    function status(p,r) {
      if (p.retiring) return pill('Retiring','hot');
      if (M.next(career,p.id)) return pill('Signed','ok');
      if (!p.deal) return pill('Reserve');
      if (p.deal.end>M.year(career)) return pill('Contracted','ok');
      if (r.pressure>=50) return pill('At risk','hot');
      if (r.pressure>=33) return pill('Review','warm');
      return pill('Expiring','warm');
    }
    function driverCard(p,full) {
      const C=career, t=teamById(p.team), r=M.review(C,p), pol=M.policies[t.id];
      const record=M.trackRecord(C,p.id),training=M.coaching(C,p);
      const next=M.next(C,p.id), other=C.market.signed[C.market.grid.indexOf(p.id)];
      const note=p.retiring ? 'Retires at the end of this season.' : next ? 'Signed for '+teamById(next.team).name+' from '+next.start+' through '+next.end+'.' :
        other ? 'Replaced next season by '+other.name+'.' :
        !p.deal ? (p.tests||0)+' reserve tests completed. Strong tests can earn a new offer.' :
        r.pressure>=50 && p.deal.end<=M.year(C) ? 'Seat under threat. '+r.losses+' defeats against the other car in '+r.n+' recent starts.' :
        r.n ? 'Last '+r.n+' starts against team-mate · '+r.wins+' wins, '+r.losses+' losses.' : 'Performance reviews begin after the first three rounds.';
      return `<section class="mkProfile" ${tint(t)}>
        <header><div class="mkTitle">${crest(t)}<span>${p.deal?esc(t.name):'Reserve driver'}</span>${status(p,r)}</div>
          <h3>${esc(p.name)}</h3>
          <div class="mkMeta">${esc(p.nation)} &nbsp; / &nbsp; Age ${p.age} &nbsp; / &nbsp; #${p.num}</div>
          <div class="mkStats">${label('Overall',p.overall)}${label('Potential',p.potential)}${label('Loyalty',p.loyalty)}${label('Experience',Math.round(p.experience))}</div>
        </header>
        <div class="mkBody">
        ${p.deal?`<div class="mkDeal"><div><small>${esc(p.deal.basis)}</small><b>${p.deal.end}</b></div><div><small>Salary / year</small><b>${price(p.deal.pay)}</b></div></div>`:''}
        ${p.deal?.role?`<p><b>Agreed role · ${esc(p.deal.role)}</b></p>`:''}
        <p class="mkNote">${esc(note)}</p>
        <button data-club="${p.team}" class="mkClubLink">${esc(t.name)} · Team plans ›</button>
        ${record?.starts?`<div class="mkCut"><small>Previous three seasons · F1</small>
          <p>${record.starts} starts · ${record.wins} wins · ${record.titles} titles<br>Beat teammate in ${record.beat} of ${record.duels} shared finishes</p></div>`:''}
        ${p!==C.driver?`<div class="mkCut"><small>Coaching focus</small><h4>${esc(training.label)}</h4>
          ${training.mentor?`<p>Mentor · ${esc(training.mentor)}</p>`:''}</div>`:''}
        <div class="mkCut"><small>Character</small><h4>${esc(POL.character(p))}</h4><p>${esc(politicsCopy.characters[POL.character(p)])}</p></div>
        ${full?`<div class="mkCut"><small>Recruitment policy</small><h4>${pol.title}</h4><p>${pol.text}</p>
          ${gauge('Patience',pol.patience)}${gauge('Youth',pol.youth)}${gauge('Experience',pol.experience)}${gauge('Academy',pol.academy)}</div>`:
          `<div class="mkCut"><small>Driver report</small>
          ${gauge('Team bond',p.links[p.team])}${gauge('Ambition',p.ambition)}${gauge('Feedback',p.feedback)}
          <p>${esc(p.academy)} · ${p.deal ? 'Expected P'+Math.round(r.target) : 'On standby'}</p></div>`}
        <p class="mkFine">Salary and scouting grades are game estimates.</p></div></section>`;
    }
    function plans(){
      const C=career,m=C.market,t=teamById(club),d=m.dev.teams[club],pol=M.policies[club];
      const {project:a,slots,agent}=M.report(C,club),year=M.year(C)+1;
      const header=`<section class="mkProfile mkPlanClub" ${tint(t)}>
        <header><div class="mkTitle">${crest(t)}<label for="mkClub">Team plans · ${year}</label></div>
          <select id="mkClub" aria-label="Select a team">${SIM.LADDER.f1.map(o=>`<option value="${o.id}" ${club===o.id?'selected':''}>${esc(o.name)}</option>`).join('')}</select>
          <div class="mkMeta">${esc(t.boss)}</div>
          <div class="mkStats">${label('Car rank','P'+a.rank)}${label('Since launch',signed(a.progress))}${label('Last year','P'+d.last)}</div></header>
        <div class="mkBody"><small>Board priority</small><h4>${esc(a.priority)}</h4>
          <p>${esc(pol.text)}</p>
          <div class="mkCut"><small>Driver salaries · ${year}</small>
            <h4>${price(a.spent)} of ${price(a.payroll)}</h4>
            <div class="mkPayBar"><i style="width:${clamp(a.spent/a.payroll*100,0,100)}%"></i></div>
            <p>${price(Math.max(0,a.payroll-a.spent))} left after contracts and open offers. The team reserves funds for both seats.</p>
          </div><div class="mkCut"><small>Engineering</small><h4>${esc(SIM.career.development.names[d.pu])} power</h4>
            <p>${d.fitted} upgrades fitted · ${d.failed} rejected</p>
            ${d.review?`<p>${esc(d.review.reason)}. ${esc(d.review.detail)}</p>`:''}
            <p>${year} · ${esc(m.dev.change.title)}</p></div>
        </div></section>`;
      const last=m.scouts.enquiry,live=m.offers.find(o=>o.team===club),reply=last&&last.team===club&&last.round===C.round;
      const action=live?`<button class="mkPrimary" data-market="offers" data-review="${live.key}">Review offer ›</button>`:
        `<button class="mkPrimary" id="mkContact" ${agent.blocked?'disabled':''}>Ask agent to approach</button>`;
      const response=reply&&!live&&!m.passed[club]&&!M.next(C,C.driver.id)?last.message:agent.message;
      const agentBox=`<article class="mkOffer mkAgent" ${tint(t)}>
        <div><small>${reply?'Agent reply · R'+C.round:'Your prospects · '+esc(t.name)}</small>
        <h4>${live?'Offer received':agent.ready?'Open to talks':agent.v?'Outside the shortlist':'No approach available'}</h4>
        <p role="status">${esc(response)}</p>
        ${agent.ready?`<p class="mkAgentRole">${esc(agent.v.role)} · Estimated salary ${price(agent.v.wage)}</p>`:''}</div>
        <div class="mkActions">${action}${!live?`<span>${esc(agent.blocked&&agent.blocked!==response?agent.blocked:agent.blocked?'':'One approach every two rounds.')}</span>`:''}</div>
        </article>`;
      const seat=({i,p,signed:deal,offer,open,list,role,review:r})=>{
        const next=deal?.name||offer&&C.name||p.name;
        const title=deal?deal.id===p.id?'Renewed':'Signed':offer?'Offer out':!open?'Under contract':
          p.retiring||M.next(C,p.id)?'Vacancy':r.pressure>=50?'At risk':'In review';
        const current=`<header><div><small>Seat ${i%2+1} · Current driver</small>${pill(title,open?r.pressure>=50?'hot':'warm':'ok')}</div>
          <button data-seat-id="${i}">${esc(p.name)} ›</button>
          <span>${p.overall} OVR · Age ${p.age} · Through ${p.deal.end}</span></header>`;
        const status=`<div class="mkAssignment"><small>${year} · ${open?'Looking for':offer?'Offer sent to':'Confirmed'}</small>
          <h4>${esc(open?role:next)}</h4>${!open?`<span>${esc(deal?.role||offer?.role||p.deal?.role||'')}</span>`:''}</div>`;
        const rows=list.map((r,j)=>`<li><strong>${j+1}</strong><div><b>${esc(r.name)}</b>
          <span>${esc(r.home?'Renewal · ':r.series==='f2'?'F2 · ':'')}${esc(r.reason)}</span></div>
          <div class="mkSeen"><b>${r.confidence}%</b><span>${r.looks?r.looks+' review'+(r.looks===1?'':'s'):'Initial'}</span></div></li>`).join('');
        return `<article class="mkPlannedSeat">${current}${status}${open?
          `<div class="mkCandidates"><small>Shortlist <span>Scout confidence</span></small>${rows?`<ol>${rows}</ol>`:'<p>No available candidate currently meets the brief.</p>'}</div>`:
          `<p>${offer?'Waiting for your decision.':price(deal?.pay??p.deal.pay)+' per season · Through '+(deal?.end??p.deal.end)}</p>`}</article>`;
      };
      return header+`<section class="mkScroll mkPlan" ${tint(t)}>${agentBox}<div class="mkBar"><b>Seat plans · ${year}</b>
        <span>${slots.filter(o=>o.open).length} open</span></div>
        <div class="mkPair">${slots.map(seat).join('')}</div>
        <p class="mkFine">Shortlists show AI candidates. Confidence measures how well scouts know a driver. Your agent reports on your own chances separately.</p></section>`;
    }

    // One promise can be part of the talks. Whether it is kept is another matter: a principal's record is on the card.
    function promiseBox(o,t,btn) {
      if(o.now)return '';
      const text=politicsCopy,word=text.wordLabel(POL.wordOf(career,t.id)),boss=esc(text.last(t.boss));
      const about=o.clause&&text.promise(o.clause.kind,o.clause.goal);
      return `<div class="mkCut mkPromise"><small>${o.asked?'Promise':'You can ask for one promise'}</small>
        ${about?`<p class="mkReply" role="status">${boss} agreed: ${esc(about[0].charAt(0).toLowerCase()+about[0].slice(1))}.</p><p>${esc(about[1])}</p>`:
          o.asked?`<p role="status">${boss} would not agree to ${esc(text.promise(o.asked)[2])}.</p>`:
          `<div class="mkActions">${POL.clauses(career,o).map(c=>btn('ask/'+c.kind,`${esc(text.ask(c.kind,c.goal))} <span>${Math.round(c.chance*100)}%</span>`)).join('')}</div>`}
        <p class="mkFine">${esc(t.boss)} · ${esc(word)}</p></div>`;
    }
    function offerCard(o) {
      const C=career,t=teamById(o.team), m=C.market, open=o.key===offer, mine=o.replaces===C.driver.id;
      const D=SIM.career.development, design=m.dev.teams[o.team], next=design.next||design.programme;
      const pace=D.table(m.dev),rank=pace.findIndex(x=>x.id===o.team);
      const version=o.now?'Immediate transfer':mine?'Renewal':'New team';
      const n=o.end-o.start+1, other=m.signed[o.slot^1]?.name || M.grid(C)[o.slot^1].name;
      const due=o.expires===C.round ? (C.round===pageSize()?'Before season change':'Before next race') : 'After round '+o.expires;
      const btn=(kind,name,cls='')=>`<button class="${cls}" data-action="${kind}" data-offer="${o.key}">${name}</button>`;
      return `<article class="mkOffer ${open?'expanded':''}" ${tint(t)}>
        <div class="mkOfferHead">${crest(t)}<div><small>${version}</small><h3>${esc(t.name)}</h3></div>
          <div class="mkAmount"><b>${price(o.pay)}</b><small>Per year</small></div></div>
        <div class="mkTerms">${label('Contract',o.now?'Rest of '+o.start:period(o))}${label('Car rank','P'+(rank+1)+' / 11') }${label('Deadline',due)}</div>
        <div class="mkReason"><div><i></i>${esc(o.reason)}</div>${btn('review',open?'Close':'Review offer  ›','mkOutline')}</div>
        ${open?`<div class="mkDetail">
          <p>${esc(t.boss)} offers ${o.now?'an immediate start':n+' season'+(n>1?'s':'')+' starting in '+o.start}. ${mine?'':'You would replace '+esc(M.grid(C)[o.slot].name)+'. '}Other seat${m.signed[o.slot^1]?' confirmed':' currently held'} by ${esc(other)}.</p>
          <p>Car index ${pace[rank].score.toFixed(1)} · ${signed(pace[rank].score-design.start)} since launch · ${esc(D.names[design.pu])} power${next?' · '+esc(D.names[next.pu||next.id])+' from '+(next.year||m.dev.year+1):''}</p>
          ${o.role?`<p><b>Proposed role · ${esc(o.role)}</b></p>`:''}
          <p>${M.policies[t.id].text}</p>
          ${o.now?'':o.counter?`<p class="mkReply" role="status">${esc(o.counter)}</p>`:`<small>One counteroffer available</small><div class="mkActions">${btn('term','Request extra year') }${btn('pay','Request +15% pay')}</div>`}
          ${promiseBox(o,t,btn)}
          <div class="mkActions">${btn('sign','Sign contract','mkPrimary') }${btn('pass','Decline','mkDecline')}</div>
          <p class="mkFine">Signing closes all other offers. ${o.now?'You change teams immediately.':'Your current season is unchanged.'}</p>
        </div>`:''}</article>`;
    }
    function inbox() {
      const C=career, m=C.market, p=C.driver, signed=M.next(C,p.id);
      const list=offer?m.offers.slice().sort((a,b)=>Number(b.key===offer)-Number(a.key===offer)):m.offers;
      let body=list.map(offerCard).join('');
      if (!list.length) {
        const deal=signed || p.deal, t=teamById(signed?.team || p.team);
        const locked=signed || (deal && deal.end>M.year(C));
        const message=signed?'You will race for '+t.name+' in '+signed.start+'. Finish this season in your current role.':
          locked?'Other teams can approach you in your final contract year.':
          m.reserve?'Complete reserve tests to improve your chances. Teams can offer a seat during the year or for next season.':
          SIM.career.done(C)?'No deal is in place for next season. Continue as a reserve to work towards a return.':
          C.round<5?'Teams make offers from round 5. Use Team plans to ask your agent for an introduction from round 4.':
          'No active approaches. Teams review performance and remaining vacancies after rounds 5, 7, 9, 11 and 12.';
        body=`<article class="mkOffer mkEmpty" ${tint(t)}><div class="mkOfferHead">${crest(t)}<div><small>${locked?'Under contract':'Negotiations'}</small><h3>${signed?esc(t.name)+' · '+period(signed):locked?'Signed through '+deal.end:'No open offers'}</h3></div></div>
          <p>${esc(message)}</p>${signed?.role?`<p><b>Agreed role · ${esc(signed.role)}</b></p>`:''}${signed?`<div class="mkTerms">${label('Annual salary',price(signed.pay))}${label('Start',signed.start)}${label('Through',signed.end)}</div>`:''}</article>`;
      }
      return `${driverCard(p,false)}<div class="mkScroll" id="mkInbox"><div class="mkBar"><b>Contract offers</b><span>${list.length} open</span></div>
        ${body}<div class="mkBar"><b>Latest activity</b><button data-market="news">View all ›</button></div>${news(m.news.slice(0,3))}</div>`;
    }
    function seats() {
      const C=career, m=C.market, rows=M.grid(C);
      const slot=(p,i)=>{
        const s=m.signed[i], t=teamById(p.team), r=M.review(C,p);
        const future=s?s.name:p.deal.end>M.year(C)?p.name:'Open';
        return `<button class="mkSeat ${i===selected?'picked':''}" data-seat-id="${i}" ${tint(t)}>
          <div><b>${esc(p.name)}</b><span>${esc(t.name)}</span></div>
          <strong>${p.overall}</strong><span>${p.age}</span><span>${p.loyalty}</span>
          <span title="${esc(p.deal.basis)}">${p.deal.end}${/Reported|Estimated|Rolling/.test(p.deal.basis)?'*':''}</span>
          <span>${status(p,r)}</span><span class="mkFuture">${esc(future)}</span></button>`;
      };
      return `${driverCard(rows[selected],true)}<div class="mkScroll">
        <div class="mkBar"><b>Formula 1 · 22 seats</b><span>* Reported, estimated or rolling</span></div>
        <div class="mkHead mkSeat"><span>Driver / team</span><span>OVR</span><span>Age</span><span>Loyalty</span><span>Until</span><span>Status</span><span>${M.year(C)+1} seat</span></div>
        ${rows.map(slot).join('')}</div>`;
    }
    function prospects() {
      const C=career,m=C.market,list=M.standing(C,series);
      const p=list.find(d=>d.id===prospect)||list[0],t=SIM.LADDER[series].find(d=>d.id===p.team);
      const details={f2:'One-year seats. Front-runners can earn an F1 drive or a reserve role. The champion graduates.',f3:'Three drivers per team. Leading drivers compete for F2 seats, with links to sister teams taken into account.',kart:'A single world final in round 9. Selected drivers enter regional training before F3.'};
      const seriesName={f2:'Formula 2',f3:'Formula 3',kart:'Karting'};
      const bid=M.next(C,p.id), pos=list.indexOf(p)+1;
      return `<section class="mkProfile" ${tint(t)}><header><div class="mkTitle">${esc(t.name)}${pill(p.rounds?'P'+pos:'Pre-event','ok')}</div>
        <h3>${esc(p.name)}</h3><div class="mkMeta">${esc(p.nation)} &nbsp; / &nbsp; Age ${p.age}</div>
        <div class="mkStats">${label('Overall',p.overall)}${label('Potential',p.potential)}${label('Loyalty',p.loyalty)}${label('Points',p.pts)}</div></header>
        <div class="mkBody"><small>Programme</small><h4>${esc(p.academy)}</h4>
        <p>${bid?esc(teamById(bid.team).name)+' has signed this driver for '+bid.start+'.':details[series]}</p>
        <div class="mkCut"><small>Scouting report</small>${gauge('Pace',p.pace)}${gauge('Qualifying',p.qualifying)}${gauge('Racecraft',p.racecraft)}${gauge('Adaptability',p.adaptability)}</div>
        <p class="mkFine">Junior results are simulated alongside your F1 calendar.</p></div></section>
        <div class="mkScroll"><div class="mkBar"><div class="mkSwitch">${Object.entries(seriesName).map(([k,n])=>`<button data-jr="${k}" aria-pressed="${series===k}">${n}</button>`).join('')}</div>
        <span>${series==='kart'?(p.rounds?'Final results':'Final in round 9'):p.rounds+' rounds'}</span></div>
        <div class="mkHead mkJunior"><span>Pos</span><span>Driver / team</span><span>Programme</span><span>Age</span><span>OVR</span><span>Pot</span><span>Pts</span></div>
        ${list.map((d,i)=>`<button class="mkJunior ${p===d?'picked':''}" data-prospect="${d.id}"><strong>${d.rounds?i+1:'–'}</strong><div><b>${esc(d.name)}</b><span>${esc(SIM.LADDER[series].find(a=>a.id===d.team).name)}</span></div><span>${esc(d.academy)}</span><span>${d.age}</span><span>${d.overall}</span><span>${d.potential}</span><strong>${d.pts}</strong></button>`).join('')}</div>`;
    }
    function news(items) {
      return items.map(e=>{
        const t=e.team && teamById(e.team);
        return `<article class="mkStory" ${t?tint(t):''}>
          <div class="mkTime"><b>${e.year}</b><small>${e.round?'R'+String(e.round).padStart(2,'0'):'Grid'}</small></div>
          ${t?crest(t):'<div class="mkLogo">F2</div>'}<div><small>${esc(e.type)}</small><h4>${esc(e.title)}</h4><p>${esc(e.detail)}</p></div></article>`;
      }).join('');
    }
    function activity() {
      const C=career, m=C.market, list=m.news.filter(e=>filter==='all'||(filter==='team'?e.team===C.team:['Swap','Dismissal','Signing','Renewal','Retirement','Academy','Release'].includes(e.type)));
      const y=M.year(C), signed=Object.values(m.signed), fixed=M.grid(C).filter(p=>p.deal.end>y).length;
      return `<section class="mkProfile" ${tint(teamById(C.team))}><header><small>${y+1} grid</small><h3>${fixed+signed.length} of 22 seats filled</h3>
        <div class="mkSegments">${Array.from({length:22},(_,i)=>`<i class="${i<fixed?'held':i<fixed+signed.length?'new':''}"></i>`).join('')}</div>
        <div class="mkStats">${label('Existing',fixed)}${label('Signed',signed.length)}${label('Open',22-fixed-signed.length)}</div></header>
        <div class="mkBody"><small>Season calendar</small>${[['01 – 04','Performance reviews'],['05 – 08','First approaches'],['09 – 12','Contract decisions'],['Winter','Transfers take effect']].map(([range,title],i)=>`<div class="mkPhase ${i===Math.floor(Math.max(0,C.round-1)/4)?'on':''}"><b>${range}</b>${title}</div>`).join('')}
        <p class="mkFine">Mid-season replacements start immediately. Other signings take effect next season.</p></div></section>
        <div class="mkScroll"><div class="mkBar"><div class="mkSwitch">${[['all','All activity'],['moves','Transfers'],['team','My team']].map(([k,v])=>`<button data-filter="${k}" aria-pressed="${filter===k}">${v}</button>`).join('')}</div></div>
        ${news(list)||'<p>No announcements yet.</p>'}</div>`;
    }
    function draw(keep=false) {
      const body=$('cBody'), prev=keep?body.querySelector('.mkScroll')?.scrollTop:0;
      const C=career,m=C.market;
      body.classList.add('marketMode');
      $('cTitle').textContent='Driver market';
      $('cEyebrow').textContent='Career   /   '+M.year(C)+'   /   '+(C.round?'After round '+C.round:'Pre-season');
      $('cSub').textContent='';
      body.innerHTML=`<div class="mkNav mkMarketNav"><button id="mkBack">‹ Career</button><div class="tabs" aria-label="Driver market">
        ${[['offers','My offers'+(m.offers.length?' ('+m.offers.length+')':'')],['plans','Team plans'],['seats','F1 seats'],['juniors','Juniors'],['news','Activity']].map(([k,n])=>`<button data-market="${k}" aria-pressed="${tab===k}">${n}</button>`).join('')}
        </div></div><div class="mkLayout">${({offers:inbox,plans,seats,juniors:prospects,news:activity})[tab]()}</div>`;
      if (prev) body.querySelector('.mkScroll').scrollTop=prev;
      badge();careerUI.sync();
    }
    function back() {
      if (!tab) return false;
      tab='';careerUI.restore('mkOpen');badge(); return true;
    }
    function launch(start='offers') {
      selected=Math.max(0,career.market.grid.indexOf(career.driver.id));
      club=career.team;offer=''; filter='all'; series='f2'; prospect=''; tab=start; draw();
      focusChoice(document.querySelector('.mkNav [data-market][aria-pressed=true]'));
    }
    $('cBody').addEventListener('change',e=>{
      if(tab==='plans'&&e.target.id==='mkClub'){
        club=e.target.value;draw();$('mkClub').focus({preventScroll:true});
      }
    });
    $('cBody').addEventListener('click',e=>{
      const b=e.target.closest('button'); if (!b || !career) return;
      if (!tab) return;
      const d=b.dataset;
      let focus='',keep=false;
      if (b.id==='mkBack') { back(); return; }
      if (d.market) { tab=d.market; offer=d.review||''; focus='[data-market='+tab+']'; }
      else if (d.club) {club=d.club;tab='plans';focus='#mkClub';}
      else if (b.id==='mkContact') {
        const old=career.market.scouts.enquiry,count=career.market.offers.length,news=career.market.news.slice();
        const result=M.contact(career,club,true);
        if(!result||result.blocked)return;
        if(!saveCareer()){
          career.market.scouts.enquiry=old;career.market.offers.length=count;career.market.news=news;
          alert('Could not save this approach.');return;
        }
        focus='#mkClub';
      }
      else if (d.seatId!=null) { selected=+d.seatId;keep=tab==='seats';tab='seats';focus='[data-seat-id="'+selected+'"]'; }
      else if (d.jr) { series=d.jr;prospect='';focus='[data-jr='+series+']'; }
      else if (d.prospect) { prospect=d.prospect;keep=true;focus='[data-prospect="'+prospect+'"]'; }
      else if (d.filter) { filter=d.filter;focus='[data-filter='+filter+']'; }
      else if (d.action==='review') { offer=offer===d.offer?'':d.offer;focus='[data-action=review][data-offer="'+d.offer+'"]'; }
      else if (d.action) {
        const o=career.market.offers.find(a=>a.key===d.offer); if (!o) return;
        const t=teamById(o.team);
        if (d.action==='sign' && !confirm('Sign with '+t.name+' for '+period(o)+' at '+price(o.pay)+' per year? This closes all other offers.')) return;
        if (d.action==='pass' && !confirm('Decline '+t.name+'? They will not approach again this season.')) return;
        if (M.action(career,o.key,d.action)) saveCareer();
        if (d.action==='sign' || d.action==='pass') offer='';
        focus=offer?'[data-action=sign]':'[data-market=offers]';
      } else return;
      draw(keep);
      if (focus) $('cBody').querySelector(focus)?.focus({preventScroll:true});
    });
    function advance() {
      if (career.market.offers.length && !confirm('Continue without signing? Open offers will lapse and you will start as a reserve.')) { launch();return; }
      cView='drivers'; cRound=-1; SIM.career.nextSeason(career); saveCareer(); renderCareer(); badge(); focusChoice($('cRace'));
    }
    function runReserve(e) {
      const fast=e.currentTarget.id==='mkSim';
      do {
        if (!M.reserveRound(career)) break;
      } while (fast && !career.market.offers.length && !SIM.career.done(career));
      saveCareer();renderCareer();badge();
      focusChoice($(career.market.offers.length?'mkOpen':SIM.career.done(career)?'cNext':'cRace'));
    }
    return {launch,back,advance,runReserve,reset:()=>{tab='';$('cBody').classList.remove('marketMode');}};
  })();
