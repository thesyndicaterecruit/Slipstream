  const newsroom=(()=>{
    const desk=createPaddockCopy(), body=$('cBody');
    const shelves={all:'Latest',mine:'My career',rumours:'Rumours',follow:'Following'};
    const topics=['Racing','Market','Titles','Garage','Juniors','Tech','Rules','Fans','Paddock'];
    const tones={Rumour:'#ffce62',Gossip:'#d6a6ff','Fan view':'#ff9fba',Opinion:'#ffad88',Official:'#5beeb2',
      Result:'#6be4ff',Technical:'#91bcff',Bulletin:'#92ddff','Follow-up':'#dfc7ff'};
    const icon=(name)=>{
      const p={news:'M3 5h14v14H5a2 2 0 0 1-2-2ZM17 9h4v8a2 2 0 0 1-2 2h-2M7 9h6M7 12h6M7 15h3',
        flag:'M5 21V4c5-4 9 4 15 0v10c-7 4-9-4-15 0',star:'m12 2 3 6.3 7 1-5 4.9 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-4.9 7-1Z',
        search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5'};
      return `<svg aria-hidden="true" class="pnIcon" viewBox="0 0 24 24"><path d="${p[name]}" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" fill="none"/></svg>`;
    };
    let view='',section='',selected=0,needle='',history=[],display=[],show=36,scroll=0,issue;
    const mobile=()=>window.matchMedia('(max-width:860px)').matches;
    const book=()=>career.market.press;
    const find=id=>book().items.find(a=>a.id===id);
    const followed=a=>book().following.includes(a.thread);
    const inFeed=a=>followed(a)||a.also?.some(t=>book().following.includes(t));
    const unseen=()=>book().items.filter(a=>!a.read).length;
    const rank=a=>a.priority+(inFeed(a)?9:0);
    const sortNews=(a,b)=>b.day-a.day||rank(b)-rank(a)||b.id-a.id;
    const word=a=>issue.get(a.id);
    const when=a=>a.year+' · '+a.data.series+' · '+(a.round?'R'+a.round:'Pre-season');
    const ink=a=>tones[a.type]||'#abc6f5';
    const colour=a=>{
      const t=teamById(a.team);
      return !t?'#728cff':a.team==='calidac'?'#b1becb':a.team==='redbulb'?'#536eff':
        a.team==='faston'?'#00ac93':a.team==='oddi'?'#ed2045':css(t.col);
    };
    const badge=a=>a.team&&teamById(a.team)?LIVERIES.crest(a.team):icon('flag');
    function entry() {
      const news=book().items.slice().sort(sortNews),lead=news[0];
      if(!lead)return '';
      return `<button id="newsOpen">${icon('news')}<span><b>Paddock news</b><span>${esc(desk.write(lead).title)}</span></span>
        <em>${unseen()||'›'}</em></button>`;
    }
    function art(a) {
      const team=teamById(a.team),tint=team?css(team.acc??0xffffff):'#ffcc36';
      // Helmet shell, visor, shields and racing stripes share the game's
      // livery colours. No textures, downloads or additional render loop.
      const helmet=`<svg viewBox="0 0 360 240" class="pnHelmet" aria-hidden="true">
        <defs>
          <linearGradient id="pnShell" x2=".32" y2="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset=".46" stop-color="#fff" stop-opacity=".03"/><stop offset=".98" stop-color="#000" stop-opacity=".65"/></linearGradient>
          <linearGradient id="pnVisor" x2=".12" y2="1"><stop stop-color="#060b13"/><stop offset=".18" stop-color="#2b4257"/><stop offset=".43" stop-color="#6b9db4"/><stop offset=".51" stop-color="#b5e6ee"/><stop offset=".53" stop-color="#244151"/><stop offset=".71" stop-color="#132639"/><stop offset="1" stop-color="#090b10"/></linearGradient>
          <path id="pnShape" d="M43 170 Q36 141 52 123 L50 104 Q45 71 76 43 C115 3 220 -4 266 60 Q311 114 283 191 L261 215 L62 214 Q25 206 43 170Z"/>
          <clipPath id="pnClip"><use href="#pnShape"/></clipPath>
        </defs>
        <g transform="rotate(-8 180 116)">
          <path d="M251 91L316 113L313 135L300 142L281 190L250 203Z" fill="${tint}" stroke="#1a2535" stroke-width="3"/>
          <use href="#pnShape" fill="var(--pn)" stroke="#020b18" stroke-width="6"/>
          <g clip-path="url(#pnClip)">
            <path fill="${tint}" d="M39 71Q135 4 321 45L335 11H81ZM18 221L113 191L268 80L188 173L312 134L161 224Z"/>
            <path d="M44 194L115 172L255 74L193 138L307 73M62 59Q196 -10 298 81" fill="none" stroke="#fff" stroke-width="6"/>
            <path fill="#0b1019" d="M257 32L214 79L309 29ZM317 131L190 209L244 198L223 221H303ZM6 227L218 161L158 207Z"/>
            <use href="#pnShape" fill="url(#pnShell)"/>
            <path d="M107 29Q198 -3 244 50L221 67Q204 32 107 29Z" fill="#fff" opacity=".2"/>
            <path d="M60 172L97 159M66 180L97 170M77 188L95 182M237 78L262 63" stroke="#10131e" stroke-width="6" stroke-linecap="round"/>
          </g>
          <path d="M51 78Q92 62 182 75L205 97L184 125Q118 148 48 146Q38 111 51 78" fill="#090c17" stroke="#070912" stroke-width="4"/>
          <path d="M50 95Q78 87 185 91L196 103L175 120Q87 143 48 138Z" fill="url(#pnVisor)"/>
          <path d="M121 91L146 91L113 134L88 137ZM157 91L164 91L132 130L125 131Z" fill="white" opacity=".16"/>
          <path d="M55 79Q109 69 177 79" fill="none" stroke="white" stroke-opacity=".36" stroke-width="2"/>
          <text x="72" y="87" font-weight="900" font-family="Arial" font-size="11" fill="#f2f8ff" font-style="italic" letter-spacing="1.3">SLIPSTREAM</text>
          <circle cx="192" cy="97" r="15" fill="#171d29" stroke="#53667a" stroke-width="2"/>
          <circle cx="192" cy="97" r="9" fill="#303a4a" stroke="#8091a6"/><path d="M186 97H199" stroke="#121820" stroke-width="3"/>
          <path d="M45 200Q109 217 266 205" fill="none" stroke="#060914" stroke-width="10"/>
        </g></svg>`;
      const graphic=a.section==='Tech'||a.section==='Rules'||a.section==='Racing'?
        `<div class="pnMachine">${ladder.carArt(a.series)}</div>`:
        a.section==='Titles'?`<div class="pnEmblem">${badge(a)}</div>`:helmet;
      return `<div class="pnArt">${graphic}</div>`;
    }
    function graphic(a) {
      const d=a.data;
      if(d.rows?.length)return `<div class="pnData">${d.rows.map(([name,val],i)=>`<div>
        <small>${a.section==='Racing'?'Finish':a.section==='Tech'?'Index':'P'+(i+1)}</small>
        <b>${esc(name)}</b><strong>${esc(val)}${['Juniors','Titles'].includes(a.section)?' pts':''}</strong></div>`).join('')}</div>`;
      const bar=(caption,pct,note)=>`<div class="pnMeter"><div><b>${esc(caption)}</b><strong>${esc(note)}</strong></div>
        <i><span style="width:${Math.max(0,Math.min(100,pct))}%"></span></i></div>`;
      if(d.heat!=null)return `<div class="pnDuel"><span>${esc(d.who)}</span><b>${d.a} – ${d.b}</b><span>${esc(d.other)}</span></div>`
        +bar('Garage tension',d.heat,d.heat>=70?'High':d.heat>=45?'Building':'Easing');
      if(d.now!=null)return bar('Supporter mood',d.now,d.old+' → '+d.now+' / 100');
      if(d.pressure!=null)return bar('Seat pressure',d.pressure,d.pressure+' / 100');
      if(d.spend)return bar('Parts budget committed',100*d.spend/d.budget,'$'+d.spend+'m / $'+d.budget+'m');
      if(d.confidence!=null&&d.academy!=='Independent route')return bar('Academy confidence',d.confidence,d.confidence+' / 100');
      return '';
    }

    function links(a) {
      const related=[a.outcome,a.origin,...(a.related||[])].map(find).filter(Boolean);
      for(const b of book().items)if((b.thread===a.thread||b.also?.includes(a.thread))&&b!==a&&!related.includes(b)&&related.length<5)related.push(b);
      if(!related.length)return '';
      return `<div class="pnThread"><small>Story timeline</small>${related.sort((x,y)=>y.id-x.id).map(b=>
        `<button data-jump="${b.id}"><small>${esc(when(b))}</small><span>${esc(word(b).title)}</span><b>›</b></button>`).join('')}</div>`;
    }
    function article(a) {
      const c=word(a),state=followed(a);
      const action=!NOF1&&a.section==='Market'?'Driver market':!NOF1&&['Tech','Rules'].includes(a.section)?'Car development':'';
      const mode=`<span class="pnPill">${esc(a.type)}</span>`;
      const decision=a.verdict?`<button class="pnVerdict" ${a.outcome?'data-jump="'+a.outcome+'"':'disabled'}>${esc(a.verdict)}${a.outcome?' ›':''}</button>`:'';
      return `<div class="pnHero"><div class="pnLines"></div>${art(a)}<div class="pnLead">
        <div>${mode} ${decision}</div><h3>${esc(c.title)}</h3>
        <p>${esc(when(a))} &nbsp; / &nbsp; ${esc(a.section)}</p></div></div>
        <div class="pnText">
          <div class="pnBy"><div><span class="pnBadge">${badge(a)}</span><strong>${esc(c.by)}</strong></div>
          <button id="newsFollow" aria-pressed="${state}">${icon('star')}${state?'Following':'Follow story'}</button></div>
          <p class="pnIntro">${esc(c.lead)}</p>
          ${a.section==='Fans'?`<div class="pnPosts"><blockquote>“${esc(c.text)}”<small>@${esc(c.handle)} · Fan post</small></blockquote>
            <blockquote>“${esc(c.reply)}”<small>@${esc(c.replyTo)} · Reply</small></blockquote></div>`:`<p>${esc(c.text)}</p>`}
          ${graphic(a)}
          ${action?`<button class="pnAction" data-route="${a.section==='Market'?'mkOpen':'rdOpen'}">${action} &nbsp; ›</button>`:''}
          ${links(a)}
        </div>`;
    }
    function matches(a){
      if(view==='mine'&&!a.mine || view==='follow'&&!inFeed(a) ||
        view==='rumours'&&!(a.verdict||a.related?.length||a.type==='Rumour'||a.type==='Gossip'))return false;
      if(section&&a.section!==section)return false;
      if(!needle)return true;
      const w=word(a);
      return [w.title,w.lead,w.text,w.reply,w.handle,w.replyTo,a.data.team,a.data.who,a.data.other,when(a)].join(' ').toLowerCase().includes(needle);
    }
    const note=()=>`<p class="pnEmpty">${view==='follow'&&!book().following.length?'Follow a story to collect its updates here.':'No stories match these filters.'}
      <button data-shelf="all">Show latest news</button></p>`;
    function preview(a) {
      const status=a.verdict&&a.verdict!=='Open'?a.verdict:a.type;
      return `<button class="pnItem" data-story="${a.id}" aria-current="${a.id===selected}" style="--tone:${ink(a)};--pn:${colour(a)}">
        <span class="pnBadge">${badge(a)}</span><span>
        <small><em>${esc(status)}</em> &nbsp; ${esc(when(a))}</small>
        <b>${esc(word(a).title)}</b></span><span class="pnState">${inFeed(a)?icon('star'):''}${!a.read?'<i aria-label="Unread"></i>':''}</span></button>`;
    }
    function refresh() {
      $('cSub').textContent=unseen()+' unread   /   '+book().following.length+' followed';
      $('newsRead').disabled=!display.some(a=>!a.read);
      $('newsRead').textContent=view==='all'&&!section&&!needle?'Mark all read':'Mark filtered read';
      $('newsCount').textContent=display.length+' '+(display.length===1?'story':'stories');
    }
    function list() {
      const pane=$('newsList');
      pane.innerHTML=display.length?display.slice(0,show).map(preview).join('')+
        (display.length>show?'<button id="newsMore">Load earlier stories</button>':''):note();
      pane.scrollTop=scroll;refresh();
    }
    function showIssue(id,read=true){
      const a=find(id);
      selected=a?.id||0;
      body.classList.toggle('pnReading',!!a);
      const panel=$('newsArticle');
      if(a&&read&&!a.read){a.read=true;saveCareer();}
      panel.style.setProperty('--pn',a?colour(a):'#ffffff');
      panel.style.setProperty('--tone',a?ink(a):'#ffffff');
      panel.innerHTML=a?article(a):'';
      panel.scrollTop=0;
      list();
      $('newsBack').textContent=mobile()&&a||history.length?'‹ Back':'‹ Career';
    }
    function filter(read=true) {
      display=book().items.filter(matches).sort(sortNews);
      scroll=0;show=36;history=[];
      showIssue(mobile()?0:display[0]?.id,read);
    }
    function layout() {
      body.classList.add('marketMode','pnPage');
      $('cEyebrow').textContent='Career   /   '+(2026+career.season)+'   /   '+ladder.short(career.series);
      $('cTitle').textContent='Paddock news';
      body.innerHTML=`<div class="mkNav pnNav"><button id="newsBack">‹ Career</button>
        <div class="tabs" aria-label="News filters">${Object.entries(shelves).map(([k,label])=>
          `<button data-shelf="${k}" aria-pressed="${k===view}">${label}</button>`).join('')}</div>
        <label class="pnSearch">${icon('search')}<input type="search" id="newsSearch" aria-label="Search news" placeholder="Driver, team or circuit" maxlength="60"></label></div>
        <div class="pnLayout"><div class="pnRail">
          <div class="pnTools"><select id="newsTopic" aria-label="News topic"><option value="">All topics</option>
            ${topics.map(s=>`<option>${s}</option>`).join('')}</select><span id="newsCount"></span>
            <button id="newsRead">Mark all read</button></div>
          <div id="newsList"></div></div>
          <article id="newsArticle" aria-label="Selected news story" tabindex="-1"></article>
        </div>`;
      $('newsTopic').value=section;
      $('newsSearch').value=needle;
      filter();
    }
    function open(){
      issue=new Map(book().items.map(a=>[a.id,desk.write(a)]));
      view='all';needle=section='';layout();
      $('newsBack').focus({preventScroll:true});
    }
    function back(){
      if(!view)return false;
      if(history.length){
        const h=history.pop();showIssue(h.id);$('newsArticle').scrollTop=h.top;
      }else if(mobile()&&selected){
        const k=selected;showIssue(0);body.querySelector('[data-story="'+k+'"]')?.focus({preventScroll:true});
      }else {renderCareer();focusChoice($('newsOpen'));}
      return true;
    }
    body.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||!career)return;
      if(b.id==='newsOpen'){open();return;}
      if(!view)return;
      const d=b.dataset;
      if(b.id==='newsBack'){back();return;}
      if(d.route){renderCareer();$(d.route)?.click();return;}
      if(d.shelf){
        view=d.shelf;section=needle='';layout();
        body.querySelector('[data-shelf="'+view+'"]')?.focus({preventScroll:true});
        return;
      }
      scroll=$('newsList').scrollTop;
      if(d.story||d.jump) {
        if(d.jump)history.push({id:selected,top:$('newsArticle').scrollTop});
        else history=[];
        showIssue(+(d.story||d.jump));
        if(mobile()||d.jump)$('newsArticle').focus({preventScroll:true});
        else body.querySelector('[data-story="'+selected+'"]')?.focus({preventScroll:true});
      }else if(b.id==='newsFollow'){
        const n=book(),a=find(selected),top=$('newsArticle').scrollTop;
        n.following=followed(a)?n.following.filter(t=>t!==a.thread):[a.thread,...n.following].slice(0,80);
        saveCareer();
        if(view==='follow'&&!inFeed(a)){filter();return;}
        showIssue(selected);$('newsArticle').scrollTop=top;$('newsFollow').focus({preventScroll:true});
      }else if(b.id==='newsRead'){
        for(const a of display)a.read=true;
        saveCareer();list();
      }else if(b.id==='newsMore'){
        show+=36;list();
        body.querySelectorAll('[data-story]')[show-36]?.focus();
      }
    });
    body.addEventListener('input',e=>{
      if(view&&e.target.id==='newsSearch'){needle=e.target.value.trim().toLowerCase();filter(false);}
    });
    body.addEventListener('change',e=>{
      if(view&&e.target.id==='newsTopic'){section=e.target.value;filter();}
    });
    const mq=matchMedia('(max-width:860px)');
    mq.addEventListener('change',()=>{
      if(!view)return;
      scroll=$('newsList').scrollTop;
      showIssue(selected||(!mobile()&&display[0]?.id));
    });
    return {entry,back,reset(){view='';issue=null;history=[];display=[];body.classList.remove('pnPage','pnReading');}};
  })();
