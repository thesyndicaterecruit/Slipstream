  // Relationships and paddock politics inside Career: your desk, the people around you, promises and the rest of the
  // paddock. SIM.career.politics decides everything, politics-copy.js has the words.
  const politicsUI=(()=>{
    const POL=SIM.career.politics, W=politicsCopy;
    // answered: decisions taken since this page was opened, so the outcome can stay on screen
    let tab='',who='',answered=[],spoken=null,only='all';
    const art={
      press:'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8',
      crew:'M4 14v-2a8 8 0 0 1 16 0v2M4 13h3v6H5a1 1 0 0 1-1-1Zm16 0h-3v6h2a1 1 0 0 0 1-1Zm-1 6q0 2-3 2h-3',
      promise:'M6 3h9l4 4v14H5V3ZM14 3v6h5m-10 5 2 2 4-4'
    };
    const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${art[k]}"/></svg>`;
    const tint=t=>`style="--mc:${css(t.col)};--ma:${css(t.acc)}"`;
    const short=id=>W.last(POL.nameOf(career,id));
    const garage=()=>teamById(career.team), pct=v=>Math.round(clamp(v,0,100));
    const field=()=>SIM.career.roster(career), driver=id=>field().find(d=>d.id===id);
    const clubOf=id=>id?.includes('/')?teamById(id.split('/')[1]):teamById(driver(id)?.team)||garage();
    const pill=(text,tone='')=>`<span class="mkTag ${tone}">${esc(text)}</span>`;
    // Formula 2 and 3 weekends hold two races. Everything else counts one round per race.
    const round=(n,s=SER.id)=>s==='f2'||s==='f3'?Math.floor((Math.max(1,n)-1)/2)+1:n;
    const when=n=>n.year+' · '+(n.round?'R'+String(round(n.round,n.s)).padStart(2,'0'):'Pre-season');
    const lookup={boss:id=>W.last(POL.office(id).name),team:id=>teamById(id)?.name||''};
    // A number plate for a driver, the crest for a principal, a symbol for everybody else
    function face(id){
      const t=clubOf(id),d=id&&!id.includes('/')&&driver(id);
      return `<span class="ppFace" ${tint(t)}>${d?`<b>${esc(d.num)}</b>`:id?.startsWith('boss/')?LIVERIES.crest(t.id):icon(id==='press'?'press':'crew')}</span>`;
    }
    // the colours change where the words do
    const shade=n=>n>0?'good':n<0?'bad':'';
    const tone=v=>shade(W.tone.view(v)), trusted=v=>shade(W.tone.trust(v)), honest=v=>shade(W.tone.word(v));
    // What this series has: junior teams get no new parts, karts have no pit stops
    const meter=(label,v,note,cls=tone(v))=>`<div class="ppMeter ${cls}"><span>${esc(label)}</span><strong>${esc(note)}</strong><i><b style="width:${pct(v)}%"></b></i></div>`;
    const has={pits:!SER.noPits,parts:!NOF1,kart:KART};
    const facts=q=>({boss:POL.office(career.team).name,mate:POL.circle(career)?.place.mate,team:garage().name,...has,
      claim:q?.k==='press'?POL.claim(career,q.x):null});
    // Who the garage works for, as a tug-of-war between two cars. Three-car teams get a bar each.
    function leanBar(ds,big){
      if(ds.length===2){
        const [a,b]=ds,x=clamp(50-a.lean*.62,3,97);
        return `<div class="ppLean ${big?'big':''}"><span class="${a.mine?'me':''}">${esc(W.last(a.name))}</span>
          <i role="img" aria-label="${esc(Math.abs(Math.round(a.lean))<14?'Even':'Leans towards '+(a.lean>0?a.name:b.name))}"><b style="left:${Math.min(50,x)}%;width:${Math.abs(x-50)}%"></b><u style="left:${x}%"></u></i>
          <span class="${b.mine?'me':''}">${esc(W.last(b.name))}</span></div>`;
      }
      return `<div class="ppLeans">${ds.map(d=>`<div class="ppMeter"><span class="${d.mine?'me':''}">${esc(W.last(d.name))}</span><strong>${place3(d)}</strong><i><b style="width:${share(d)}%"></b></i></div>`).join('')}</div>`;
    }
    const share=d=>clamp(Math.round(50+d.lean*.62),3,97), place3=d=>Math.round(d.lean)>=14?'Ahead':Math.round(d.lean)<=-14?'Behind':'Level';
    // the time left for private talks, before the next race or before the winter
    const until=c=>c.over?'left before the winter':'left before the next race';
    const mine=()=>POL.paddock(career).teams.find(t=>t.id===career.team);

    // ---------- What a decision or a conversation changed ----------
    function changes(list){
      const n=(v,signed)=>signed&&v<0?'−'+Math.abs(Math.round(v)):Math.round(v);
      const rows=list.map(c=>W.change(c,career.driver.id,id=>POL.nameOf(career,id))).filter(r=>r&&(r.to==null||Math.round(r.to)!==Math.round(r.from)));
      return rows.length?`<div class="ppChanges"><small>What changed</small><ul>${rows.map(r=>`<li class="${r.good==null?'':r.good?'up':'down'}">
        <span>${esc(r.text)}</span>${r.to==null?'':`<b>${n(r.from,r.signed)}<i>→</i>${n(r.to,r.signed)}</b>`}</li>`).join('')}</ul></div>`:'';
    }

    // ---------- Your desk ----------
    // the most pressing first, and the press last
    const weightOf=q=>['betrayal','promise','exit','order','clash','truce','press'].indexOf(q.k);
    const waiting=()=>POL.desk(career).slice().sort((a,b)=>weightOf(a)-weightOf(b));
    const place=q=>{const id=CAL[q.round-1];return (id?trackInfo(id).name+' · ':'')+'Round '+round(q.round);};
    const subject=q=>q.k==='press'?'press':q.k==='order'||q.k==='exit'||q.k==='promise'?'boss/'+career.team:q.x.by;
    function card(q){
      const d=W.decision(q,facts(q)),id=subject(q);
      return `<article class="ppCard" ${tint(clubOf(id))} aria-label="${esc(d.title)}">
        <header>${face(id)}<div><small>${esc(d.kicker)} · ${esc(place(q))}</small><h3>${esc(d.title)}</h3></div></header>
        ${d.text?`<p>${esc(d.text)}</p>`:''}
        <div class="ppOptions">${d.options.map(o=>`<button data-answer="${o.k}" data-item="${q.id}">
          <b>${esc(o.label)}</b><span>${esc(o.line)}</span><small>${esc(o.hint)}</small></button>`).join('')}</div>
        <p class="mkFine">${esc(d.wait)}</p></article>`;
    }
    function settled(a){
      const o=a.view.options.find(o=>o.k===a.choice),id=subject(a.q);
      return `<article class="ppCard ppDone" ${tint(clubOf(id))}><header>${face(id)}<div><small>${esc(a.view.kicker)} · ${esc(o.label)}</small><h3>${esc(a.view.title)}</h3></div></header>
        ${a.q.k==='press'?`<blockquote>${esc(o.line)}</blockquote>`:''}<p>${esc(W.outcome(a.q,a.choice,a.result,a.facts))}</p>
        ${a.result.kind?`<p><b>${esc(W.promise(a.result.kind)[0])}.</b> ${esc(W.promise(a.result.kind)[1])}</p>`:''}
        ${changes(a.changes)}${a.result.offers?`<div class="mkActions"><button class="mkPrimary" data-section="market">See the offer${a.result.offers===1?'':'s'} ›</button></div>`:''}</article>`;
    }
    function story(){
      const list=POL.past(career).slice(0,9);
      return list.length?`<ol class="ppStory">${list.map(d=>{const [a,b]=W.past(d,{...facts(),boss:POL.office(d.team||career.team).name});return `<li><time>${when(d)}</time><span>${esc(a)}${b?`<b>${esc(b)}</b>`:''}</span></li>`;}).join('')}</ol>`:
        '<p>Every decision you take is kept here.</p>';
    }
    function standing(){
      const c=POL.circle(career),t=mine(),[title,text]=W.garage(c.place.lean,W.last(c.place.mate)||'the other car',has),[name,about]=W.reputations[c.rep.k];
      return `<aside class="ppSide"><section class="ppBox" ${tint(garage())}><small>Who the garage works for</small><h4>${esc(title)}</h4>
          ${leanBar(t.drivers,true)}<p>${esc(text)}</p></section>
        <section class="ppBox" ${tint(garage())}><small>How they see you</small>
          ${meter(c.boss.name,c.boss.view,W.trust(c.boss.view),trusted(c.boss.view))}${meter(c.crew.name,c.crew.view,W.bond(c.crew.view))}
          ${c.mates.map(m=>meter(m.name,m.view,W.bond(m.view))).join('')}
          <button class="ppLink" data-tab="people">Talk to someone <span>${c.left} ${until(c)}</span> ›</button></section>
        <section class="ppBox"><small>Your reputation</small><h4>${esc(name)}</h4><p>${esc(about)}</p></section>
        <section class="ppBox"><small>Your story</small>${story()}</section></aside>`;
    }
    function desk(){
      const list=waiting(),c=POL.circle(career);
      const empty=`<article class="ppCard ppEmpty" ${tint(garage())}><header>${face('boss/'+career.team)}<div><small>Your desk</small><h3>${career.round?'Nothing is waiting for you':'The season hasn’t started yet'}</h3></div></header>
        <p>${career.round?'Decisions arrive after a race: team orders, contact with another driver, a promise that wasn’t kept, questions from the press.':
          'After each race, whatever needs an answer from you lands here. What you say follows you around the paddock.'}</p>
        <div class="mkActions"><button class="mkOutline" data-tab="people">Talk to someone · ${c.left} left ›</button></div></article>`;
      return `<div class="ppLayout"><section class="ppMain mkScroll" aria-live="polite">${answered.map(settled).join('')}${list.map(card).join('')||(answered.length?'':empty)}</section>${standing()}</div>`;
    }

    // ---------- People ----------
    function everyone(){
      const c=POL.circle(career);
      const grid=list=>list.map(m=>({...m,role:teamById(m.team).name,kind:'driver'}));
      return [['Your team',[{...c.boss,role:'Team principal',kind:'boss'},{...c.crew,role:'Race engineer',kind:'crew'},...c.mates.map(m=>({...m,role:'Team-mate',kind:'mate'}))]],
        ['Rivals',grid(c.rivals)],['On good terms',grid(c.allies)],['The rest of the grid',grid(c.rest)]].filter(([,list])=>list.length);
    }
    const odds=v=>v==null?'':(v>=.7?'Likely':v>=.5?'Good chance':v>=.32?'Uncertain':'Unlikely')+' · '+Math.round(v*100)+'%';
    function topicButton(p,t){
      const x={...facts(),other:p.name,name:W.last(p.name),scene:p.scene},{label,line}=W.topic(t.k,x);
      return `<button data-topic="${t.k}" data-with="${esc(p.id)}" ${t.why?'disabled':''}><b>${esc(label)}</b><span>${esc(t.why||line)}</span><small>${t.why?'':odds(t.chance)}</small></button>`;
    }
    // Each cause once, with its most recent year
    const causes=why=>why.filter((w,i)=>why.findIndex(z=>z.k===w.k)===i);
    function panel(p){
      const boss=p.kind==='boss',crew=p.kind==='crew',name=W.last(p.name),o=boss?POL.office(p.team):null;
      const said=spoken?.who===p.id?spoken:null, d=!boss&&!crew?driver(p.id):null;
      const about=boss?W.manner(o.authority,o.fair):
        crew?KART?'Looks after your kart. A full debrief is how your technical feedback grows.':'On your radio in every race. The better you get on, the sharper the calls.':(W.characters[p.character]||'');
      const log=(p.log||[]).map(n=>({n,text:W.entry(n,lookup)})).filter(x=>x.text);
      return `<section class="ppPerson mkScroll" ${tint(teamById(p.team))}>
        <header>${face(p.id)}<div><small>${esc(p.role)}${d?' · #'+d.num:''}</small><h3>${esc(p.name)}</h3><p>${d?`<b>${esc(p.character)}.</b> `:''}${esc(about)}</p></div></header>
        <div class="ppMeters">${boss?meter('Trust in you',p.view,W.trust(p.view),trusted(p.view)):meter('View of you',p.view,W.bond(p.view))}
          ${crew?'':meter('Your view of '+name,p.back,W.bond(p.back))}
          ${boss?meter('Their word',p.word,W.wordLabel(p.word),honest(p.word)):''}
          ${d?meter('Rivalry',p.heat,W.rivalry(p.heat),p.heat>=40?'hot':'warm'):''}</div>
        ${d&&(p.why.length||p.pact||p.rep)?`<div class="ppWhy">${p.pact?pill('Clean racing agreed','ok'):''}${p.rep?pill(W.reputations[p.rep][0],'warm'):''}${causes(p.why).map(w=>pill(W.reason(w))).join('')}</div>`:''}
        ${said?`<div class="ppReply" role="status"><p>${esc(W.reply(said.k,said.result,{...facts(),other:p.name,name}))}</p>${changes(said.changes)}</div>`:''}
        <div class="mkBar"><b>${boss?'Private conversation':crew?'In the garage':'Have a word'}</b><span>${POL.talksLeft(career)} ${until(POL.circle(career))}</span></div>
        <div class="ppTopics">${p.topics.map(t=>topicButton(p,t)).join('')}</div>
        ${log.length?`<div class="mkBar"><b>Between you</b></div><ol class="ppStory">${log.map(({n,text})=>`<li><time>${when(n)}</time><span>${esc(text)}</span></li>`).join('')}</ol>`:''}</section>`;
    }
    function people(){
      const groups=everyone(),all=groups.flatMap(([,l])=>l),p=all.find(p=>p.id===who)||all[0];
      who=p.id;
      return `<div class="ppLayout ppPeople"><section class="ppList mkScroll">${groups.map(([title,list])=>`<h4>${title}</h4>${list.map(q=>`<button data-who="${esc(q.id)}" aria-pressed="${q.id===p.id}" ${tint(teamById(q.team))}>
          ${face(q.id)}<span><b>${esc(q.name)}</b><small>${esc(q.role)}</small></span>
          <em class="${q.heat>=40?'bad':q.kind==='boss'?trusted(q.view):tone(q.view)}">${q.heat>=40?W.rivalry(q.heat):(q.kind==='boss'?W.trust:W.bond)(q.view)}</em></button>`).join('')}`).join('')}</section>${panel(p)}</div>`;
    }

    // ---------- Promises ----------
    function promiseCard(v){
      const [title,text]=W.promise(v.kind,v.goal),t=teamById(v.team),year=SIM.career.market.year(career);
      const state=v.state==='open'?v.slips?['Under strain','warm']:v.start>year?['From '+v.start,'']:[W.states.open,'ok']:v.state==='kept'?[W.states.kept,'ok']:v.state==='broken'?[W.states.broken,'hot']:[W.states.void,''];
      return `<article class="ppPromise" ${tint(t)}><span class="mkLogo">${LIVERIES.crest(t.id)}</span><div><small>${esc(W.via[v.via])} · ${when(v)}</small><h4>${esc(title)}</h4><p>${esc(text)}</p>
        <p class="mkFine">${esc(POL.office(v.team).name)}${v.via==='contract'&&v.state==='open'?' · Until the end of '+v.end:''}${v.closed?' · Closed '+when(v.closed):''}</p></div>${pill(...state)}</article>`;
    }
    function promises(){
      const {yours,others}=POL.promises(career),at=v=>(v.closed||v).year*100+(v.closed||v).round,open=yours.filter(v=>v.state==='open'),closed=yours.filter(v=>v.state!=='open').slice(0,8),teams=POL.paddock(career).teams.slice().sort((a,b)=>b.word-a.word);
      return `<div class="ppLayout"><section class="ppMain mkScroll"><div class="mkBar"><b>Promises to you</b><span>${open.length} open</span></div>
          ${open.map(promiseCard).join('')||`<p class="ppNone">Nobody owes you anything at the moment. Ask for a promise in private${NOF1?'':', or when you negotiate a contract'}.</p>`}
          ${closed.length?`<div class="mkBar"><b>Settled</b></div>${closed.map(promiseCard).join('')}`:''}
          ${others.length?`<div class="mkBar"><b>Broken elsewhere</b><span>${NOF1?'Formula 1':'Other drivers'}</span></div><ol class="ppStory">${others.sort((a,b)=>at(b)-at(a)).slice(0,14).map(v=>`<li><time>${when(v.closed||v)}</time><span><b>${esc(v.name)}</b> ${esc(teamById(v.team)?.name||'')} · ${esc(W.promise(v.kind,v.goal)[0])}</span></li>`).join('')}</ol>`:''}</section>
        <aside class="ppSide"><section class="ppBox"><small>What a word is worth</small><p>A promise kept raises a principal’s standing. A broken one costs it, and drivers weigh that when they choose a team.</p>
          ${teams.map(t=>`<div class="ppWord" ${tint(teamById(t.id))}><span class="mkLogo">${LIVERIES.crest(t.id)}</span>${meter(t.boss,t.word,W.wordLabel(t.word),honest(t.word))}</div>`).join('')}</section></aside></div>`;
    }

    // ---------- The paddock ----------
    function paddock(){
      const p=POL.paddock(career),list=p.rivalries.slice(0,12),own=n=>n.mine||n.team===career.team;
      const log=p.log.filter(n=>only==='own'?own(n):n.s===(only==='f1'?'f1':SER.id)).map(n=>({n,text:W.entry(n,lookup)})).filter(x=>x.text).slice(0,60);
      const chip=(id,name,team)=>`<b style="--tc:${css(teamById(team).col)}">${esc(W.last(name))}</b>`;
      return `<div class="ppLayout"><section class="ppMain mkScroll"><div class="mkBar"><b>Rivalries</b><span>${p.rivalries.filter(r=>r.heat>=40).length} serious</span></div>
          <div class="ppRivals">${list.map(r=>`<article class="${r.mine?'me':''}"><header>${chip(r.ids[0],r.a,r.teams[0])}<i>v</i>${chip(r.ids[1],r.b,r.teams[1])}<span>${W.rivalry(r.heat)}</span></header>
            <div class="ppHeat"><b style="width:${pct(r.heat)}%"></b></div><p>${causes(r.why).slice(0,2).map(w=>esc(W.reason(w))).join(' &nbsp; / &nbsp; ')}</p></article>`).join('')||'<p class="ppNone">No rivalries worth the name yet. Give it a few races.</p>'}</div>
          <div class="mkBar"><b>Inside the garages</b><span>Who each team works for</span></div>
          <div class="ppGarages">${p.teams.map(t=>`<article ${tint(teamById(t.id))}><header><span class="mkLogo">${LIVERIES.crest(t.id)}</span><div><b>${esc(t.name)}</b><small>${esc(t.boss)}</small></div></header>
            ${t.drivers.length===2?leanBar(t.drivers):''}<ul>${t.drivers.map(d=>`<li><span class="${d.mine?'me':''}">${esc(W.last(d.name))}</span><small>${esc(d.character)}${d.rep?' · '+esc(W.reputations[d.rep][0]):''}</small><em class="${trusted(d.trust)}">${W.trust(d.trust)}</em>${t.drivers.length>2?`<i title="${place3(d)}"><b style="width:${share(d)}%"></b></i>`:''}${d.eye?pill('Looking around','warm'):''}</li>`).join('')}</ul></article>`).join('')}</div></section>
        <aside class="ppSide mkScroll"><section class="ppBox"><div class="mkBar"><b>Paddock diary</b><div class="mkSwitch">${[['all',NOF1?SNAME:'Everyone'],['own','My team'],...(NOF1?[['f1','F1']]:[])].map(([k,n])=>`<button data-only="${k}" aria-pressed="${only===k}">${n}</button>`).join('')}</div></div>
          ${log.length?`<ol class="ppStory">${log.map(({n,text})=>`<li class="${n.mine?'me':''}"><time>${when(n)}</time><span>${esc(text)}</span></li>`).join('')}</ol>`:'<p>Nothing to report yet.</p>'}</section></aside></div>`;
    }

    // ---------- Page ----------
    function draw(keep=false){
      const body=$('cBody'),old=keep?[...body.querySelectorAll('.mkScroll,.ppSide')].map(e=>e.scrollTop):[],top=keep?body.scrollTop:0;
      const reserve=!POL.circle(career),n=POL.desk(career).length;
      if(reserve&&tab!=='paddock')tab='paddock';
      body.classList.add('marketMode','ppPage');
      $('cTitle').textContent='Relationships';
      $('cEyebrow').textContent='Career   /   '+SIM.career.market.year(career)+'   /   '+(career.round?'After round '+round(career.round):'Pre-season');
      $('cSub').textContent='';
      const tabs=reserve?[['paddock','The paddock']]:[['desk','Your desk'+(n?' ('+n+')':'')],['people','People'],['promises','Promises'],['paddock','The paddock']];
      body.innerHTML=`<div class="mkNav ppNav"><button id="ppBack">‹ Career</button><div class="tabs" aria-label="Relationships">
        ${tabs.map(([k,label])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${label}</button>`).join('')}</div></div>${({desk,people,promises,paddock})[tab]()}`;
      if(keep){[...body.querySelectorAll('.mkScroll,.ppSide')].forEach((e,i)=>{e.scrollTop=old[i]||0;});body.scrollTop=top;}
      careerUI.sync();
    }
    function open(target='desk'){
      tab=target;answered=[];spoken=null;
      const person=target.includes('/')||driver(target);
      if(person){who=target;tab='people';}
      draw();
      // Never onto an answer: it cannot be taken back, and a key pressed twice would give it
      focusChoice($('cBody').querySelector(person?'[data-who][aria-pressed=true]':'.ppNav [aria-pressed=true]'));
    }
    function back(){
      if(!tab)return false;
      tab='';careerUI.restore('ppOpen');return true;
    }
    $('cBody').addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||!career||!tab)return;
      const d=b.dataset;
      let focus='',keep=false;
      if(b.id==='ppBack'){back();return;}
      if(d.tab){tab=d.tab;spoken=null;focus='.ppNav [data-tab='+tab+']';}
      else if(d.who){who=d.who;spoken=null;keep=true;focus='[data-who="'+who+'"]';}
      else if(d.only){only=d.only;keep=true;focus='[data-only='+only+']';}
      else if(d.answer){
        const q=POL.desk(career).find(q=>q.id===+d.item);if(!q)return;
        // The question is put into words before it is answered: afterwards the save has moved on
        const x=facts(q),view=W.decision(q,x),a=POL.answer(career,q.id,d.answer);
        if(!a)return;
        answered.unshift({...a,view,facts:x});saveCareer();badge();
        draw();
        const done=$('cBody').querySelector('.ppDone');
        done?.setAttribute('tabindex','-1');done?.focus({preventScroll:true});
        return;
      }
      else if(d.topic){
        const a=POL.talk(career,d.with,d.topic);if(!a)return;
        spoken=a;saveCareer();badge();draw(true);
        const box=$('cBody').querySelector('.ppReply');
        box?.scrollIntoView({block:'nearest'});box?.setAttribute('tabindex','-1');box?.focus({preventScroll:true});
        return;
      }
      else return;
      draw(keep);
      if(focus)$('cBody').querySelector(focus)?.focus({preventScroll:true});
    });

    // ---------- For the other screens ----------
    // The most pressing thing on your desk, for the career home page
    function headline(){
      const list=POL.circle(career)?waiting():[];
      if(!list.length)return null;
      return {n:list.length,press:list[0].k==='press',title:list[0].k==='press'?'The press is waiting for you':W.decision(list[0],facts(list[0])).title};
    }
    function brief(){
      const c=POL.circle(career);
      return c?W.garage(c.place.lean,W.last(c.place.mate)||'Your team-mate',has)[0]:'';
    }
    // Before a race: who has first call on the pit wall, and who is running the older part
    function raceNote(){
      const c=KART?null:POL.circle(career);if(!c)return '';
      const mate=W.last(c.mates[0]?.name),b=POL.brief(career)?.teams[career.team],notes=[];
      // a sprint has no planned stops to argue about
      if(b&&SIM.career.format(career)!=='sprint'){
        const own=b.lean[career.driver.id]||0,top=c.mates.map(m=>({m,v:b.lean[m.id]||0})).sort((a,z)=>z.v-a.v)[0];
        if(own>=14&&own>=(top?.v||0))notes.push('You have first call on the pit wall. If '+(c.mates.length>1?'two cars plan':'both cars plan')+' the same lap, '+(c.mates.length>1?'yours goes first':mate+' moves')+'.');
        else if(top&&top.v>=14)notes.push(W.last(top.m.name)+' has first call on the pit wall. Stop on the same lap and you wait in the lane.');
      }
      const late=!NOF1&&SIM.career.development.late(career.market.dev,CAL[career.round])[career.team];
      if(late)notes.push(late.seat===career.seat?mate+' runs the new '+late.part.toLowerCase()+' this weekend. Yours arrives for the next race.':'You have the new '+late.part.toLowerCase()+' this weekend. '+mate+' gets it next time.');
      return notes.join(' ');
    }
    return {open,back,headline,brief,raceNote,waiting:()=>career.market.reserve?0:POL.desk(career).length,reset:()=>{tab='';who='';answered=[];spoken=null;$('cBody').classList.remove('ppPage','marketMode');}};
  })();
