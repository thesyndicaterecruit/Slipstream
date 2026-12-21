  const radio=(()=>{
    const menu=$('garageRadio'),card=$('radioCard'),dock=$('radioDock');
    const [menuKey,acceptKey,passKey]=radioKeys;
    const wave='<span class="rWave" aria-hidden="true">'+
      [3,6,10,5,14,19,12,28,36,17,7,22,14,9,4,11,24,39,26,14,17,9,23,13,7,12,6,3,8,4,2]
        .map((h,i)=>'<i style="height:'+h*2.35+'%;animation-delay:-'+((i*37)%110)/100+'s"></i>').join('')+'</span>';
    const accents={mercedeez:'#46ead1',ferrarei:'#ff5d65',redbulb:'#7fa6ff',mclaran:'#ffa343',
      racingbulbs:'#9cbaff',alpain:'#ff97cc',haaz:'#ff697b',oddi:'#ff8072',willyams:'#6cb6ff',faston:'#45e0be',calidac:'#e4ce9a'};
    let engineer=null,active=null,displayAt=0,until=0,answer=null,draft=null,fromPause=false,controller=null;
    const press=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
    const accent=team=>accents[team.id]||[16,8,0].reduce((s,k)=>s+Math.round(((team.col>>k)&255)*.48+129).toString(16),'#');
    const mast=c=>'<b class="rNum">'+esc(c.num)+'</b>'+wave+'<span class="rName"><b>'+
      esc(c.name.split(' ').slice(1).join(' ')||c.name)+'</b><strong>Radio</strong></span>'+LIVERIES.crest(c.team.id);
    $('radioKeys').hidden=$('radioHelp').hidden=KART;
    if(!KART){
      $('radioKeys').textContent=radioKeys.map(keyText).join(' / ');
      $('radioHelp').textContent='Open team radio, accept strategy, dismiss message. Controller '+padText(radioPad)+' opens radio.';
      dock.querySelector('kbd').textContent=keyText(menuKey);
      dock.querySelector('.rSignal').innerHTML=wave;
      $('bRadio').textContent='Team radio  /  '+keyText(menuKey);
    }
    function clear(){
      active=null;card.hidden=true;
    }
    function start(R,career){
      clear();answer=draft=null;
      engineer=KART?null:createEngineer(SIM,R,{career,gap:splitGap,level:S.radioLevel});
      $('bRadio').hidden=dock.hidden=!engineer;
      if(!engineer)return;
      const c=R.player,colour=accent(c.team);
      for(const el of [card,dock,menu])el.style.setProperty('--rAccent',colour);
      $('radioMast').innerHTML=$('rBadge').innerHTML=mast(c);
      $('radioSource').textContent=engineer.profile.name;
      $('rEngineer').textContent=engineer.profile.name;
      $('rTeam').textContent=c.team.name;
      $('rRating').textContent='Weather '+engineer.profile.read+'  /  Strategy '+engineer.profile.strategy;
      $('rLog').open=false;
    }
    function usable(){
      return engineer&&race&&!race.playerDone&&!race.player.finished&&!race.player.out&&
        !resultsFinal&&!pitMenu.open&&!qLoad.open&&$('results').classList.contains('hidden');
    }
    function transmit(m){
      active=m;
      if(!m){clear();return;}
      displayAt=race.t;until=race.t+(m.plan?11:Math.max(6,Math.min(9,m.text.length*.085)));
      $('radioTopic').textContent=m.topic;
      $('radioLine').textContent=m.text;
      $('radioAccept').hidden=!m.plan;
      $('radioAccept').textContent=keyText(acceptKey)+'   Accept';
      $('radioPass').textContent=keyText(passKey)+(m.plan?'   Keep plan':'   Dismiss');
      $('radioLife').style.transform='scaleX(1)';
      card.hidden=false;AU.radio();
    }
    function liveReply(accept){
      if(!active||card.hidden||!usable()||paused)return;
      if(accept&&active.plan){
        const m=engineer.change(active.plan);
        pitTimer=0;
        if(m)transmit(m);
        else {clear();toast('Pit window closed',1300);}
      }else clear();
    }
    function update(){
      if(!engineer)return;
      if(!usable()){clear();$('bRadio').hidden=true;return;}
      const R=race, c=R.player;
      if(R.state!=='run'||resumeT>0||paused){card.hidden=true;return;}
      const safetyCar=c.flag==='sc'&&R.fl.sc&&!R.fl.red&&innerHeight>=610&&innerWidth>=860;
      const held=toastT>0||!$('pitBanner').hidden||(!$('flagBox').hidden&&!safetyCar)||notes.length>0;
      if(active){
        if(R.t>=until||active.plan&&(active.lap!==Math.max(1,c.lap)||SIM.pitWindow(R)?.first!==active.lap)||
           c.pit.phase||R.fl.red||active.time<R.goT)clear();
        else {
          card.hidden=held;
          $('radioLife').style.transform='scaleX('+((until-R.t)/(until-displayAt))+')';
        }
      }
      const m=engineer.poll(held||!!active);
      if(m)transmit(m);
    }
    const compoundButtons=KART?'':Object.entries(SIM.COMPOUNDS).map(([k,v])=>
      '<button data-compound="'+k+'" style="--rTyre:'+v.colour+'"><b>'+k+'</b>'+v.name+'</button>').join('');
    $('rTyres').innerHTML=compoundButtons;
    function repaintPlan(){
      const win=SIM.pitWindow(race);
      if(!win||!draft)return;
      $('rLap').textContent=draft.lap;
      $('rMinus').disabled=draft.lap===win.first;
      $('rPlus').disabled=draft.lap===win.last;
      $('rCancelStop').disabled=!win.next;
      $('rApply').textContent=draft.lap===Math.max(1,race.player.lap)?'Box this lap':'Box on lap '+draft.lap;
      for(const b of $('rTyres').children)press(b,b.dataset.compound===draft.compound);
      for(const b of $('rWing').querySelectorAll('button'))press(b,b.dataset.wing===draft.wing);
      const k=draft.compound,pc=race.player,loss=pc.pit.plan.some(s=>s.lap>(win.next?.lap||0)&&s.lap<=draft.lap);
      const advise=engineer.pick(draft.lap),w=race.weather;
      const warnings=[];
      if(engineer.due())warnings.push(k===pc.pit.compound?'A second compound is still compulsory.':'Dry feature race. Two compounds required.');
      if(w?.max>.38&&!SIM.weather.wet(k))warnings.push('Aquaplaning risk on slicks.');
      else if(SIM.weather.wet(k)&&(w?.mean||0)<(k==='W'?.25:.075))warnings.push('These tyres will overheat on the dry line.');
      if(loss)warnings.push('This replaces both scheduled stops.');
      $('rCaution').textContent=warnings.join(' ')||'Suggested for current conditions · '+engineer.label(advise);
      $('rCaution').classList.toggle('rWarn',!!warnings.length);
    }
    function resetPlan(){
      const win=SIM.pitWindow(race),pc=race.player;
      $('rPlan').hidden=!win;$('rClosed').hidden=!!win;
      $('rCurrent').textContent=win?.next?'L'+win.next.lap+' · '+SIM.COMPOUNDS[win.next.compound].name:win?'No stop planned':'Closed';
      $('rClosed').textContent=pc.osq?'No stops in one-shot qualifying.':pc.pit.phase?'The car is in the pit lane.':race.state==='red'?'Session suspended.':'No more stops available this race.';
      draft=win?{lap:win.next?.lap||win.first,compound:win.next?.compound||engineer.pick(win.first),wing:pc.pit.wing}:null;
      repaintPlan();
    }
    function log(){
      const rows=engineer.history;
      $('rCount').textContent=rows.length;
      $('rEntries').innerHTML=rows.map(m=>'<li><time>L'+m.lap+' · '+Math.floor(m.time/60)+':'+String(Math.floor(m.time%60)).padStart(2,'0')+'</time><span><b>'+esc(m.topic)+'</b> '+esc(m.text)+'</span></li>').join('');
    }
    function show(m){
      answer=m;
      $('rTopic').textContent=m.topic;
      $('rResponse').textContent=m.text;
      $('rReply').hidden=!m.plan;
      log();
    }
    function apply(plan){
      const changed=engineer.change(plan);
      if(changed){
        clear();pitTimer=0;
        pitHud(race.player,0);
        resetPlan();show(changed);
      }else show({topic:'Pit wall',text:'This stop is no longer available. Your plan is unchanged.'});
    }
    function refreshLevel(){
      for(const b of $('rLevel').querySelectorAll('button'))press(b,b.dataset.level===engineer.level);
    }
    function open(){
      if(!usable()||menu.open)return false;
      fromPause=paused;
      if(!paused)setPause(true);
      keys.clear();ms.brk=ms.thr=false;
      $('pause').classList.add('hidden');
      const pc=race.player,w=race.weather;
      $('rSession').textContent=(race.mode==='race'?'Lap '+Math.max(1,pc.lap)+' / '+race.laps:pc.osq?'Qualifying':'Practice')+'  ·  Paused';
      $('rRisk').textContent=w?'+'+Math.round(w.lapTime*.52)+'s · '+w.ahead.chance+'% rain':'Dry track';
      $('rSplits').innerHTML=(w?.sectors||[0,0,0]).map((d,i)=>'<div style="--water:'+Math.round(d*100)+'%">S'+(i+1)+'<b>'+Math.round(d*100)+'%</b></div>').join('');
      for(const b of $('rRequests').children) {
        b.hidden=race.mode!=='race'&&['ahead','behind','team','rejoin','rivals'].includes(b.dataset.ask)||pc.osq&&b.dataset.ask==='strategy';
        if(b.dataset.ask==='race')b.textContent=race.mode==='race'?'Race update':'Lap time';
      }
      resetPlan();refreshLevel();
      show(active||engineer.ask('weather'));
      card.hidden=true;
      menu.showModal();menu.scrollTop=0;
      $('rBack').textContent=fromPause?'Back to pause':'Return to track';
      $('rBack').focus({preventScroll:true});
      padLoop();
      return true;
    }
    function close(){
      if(!menu.open)return;
      menu.close();keys.clear();controller=null;
      if(fromPause||document.hidden){$('pause').classList.remove('hidden');$('bResume').focus();}
      else setPause(false);
    }
    // The main animation loop sleeps while paused. Poll the pad only while
    // the radio is open, using edge detection to avoid a held button selecting a stop.
    function padLoop(){
      if(!menu.open)return;
      let gp;
      try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected);}catch{}
      if(gp){
        const down=gp.buttons.map(b=>b.pressed),hit=k=>controller&&down[k]&&!controller[k];
        if(hit(radioPad)||hit(9)){pad.b[radioPad]=down[radioPad];pad.b[9]=down[9];close();return;}
        if(hit(12)||hit(13)||hit(14)||hit(15)){
          const all=[...menu.querySelectorAll('button:enabled,summary')].filter(b=>b.getClientRects().length);
          const n=all.indexOf(document.activeElement)+(hit(12)||hit(14)?-1:1);
          all[(n+all.length)%all.length]?.focus();
        }
        if(hit(0))document.activeElement?.click();
        if(!menu.open)return;
        controller=down;
      }
      requestAnimationFrame(padLoop);
    }
    $('rBack').onclick=close;
    menu.oncancel=e=>{e.preventDefault();close();};
    $('bRadio').onclick=dock.onclick=open;
    $('radioAccept').onclick=()=>liveReply(true);
    $('radioPass').onclick=()=>liveReply(false);
    $('rRequests').onclick=e=>{
      const key=e.target.closest('button')?.dataset.ask;
      if(key)show(engineer.ask(key));
    };
    $('rMinus').onclick=()=>{draft.lap--;repaintPlan();};
    $('rPlus').onclick=()=>{draft.lap++;repaintPlan();};
    $('rTyres').onclick=e=>{const b=e.target.closest('button');if(b){draft.compound=b.dataset.compound;repaintPlan();}};
    $('rWing').onclick=e=>{const b=e.target.closest('button');if(b){draft.wing=b.dataset.wing;repaintPlan();}};
    $('rApply').onclick=()=>apply(draft);
    $('rCancelStop').onclick=()=>apply({cancel:true});
    $('rYes').onclick=()=>{if(answer?.plan)apply(answer.plan);};
    $('rNo').onclick=()=>{clear();show({topic:'Strategy',text:'Understood. We’ll keep the current plan.'});};
    $('rLevel').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      engineer.level=b.dataset.level;S.radioLevel=engineer.level;save();refreshLevel();
      if(engineer.level!=='normal')clear();
    };
    addEventListener('keydown',e=>{
      if(!race||!engineer||e.ctrlKey||e.altKey||e.metaKey)return;
      const k=e.code;
      if(menu.open){
        if([menuKey,'Escape','KeyP'].includes(k)){
          e.preventDefault();e.stopImmediatePropagation();
          if(!e.repeat)close();
        }
        return;
      }
      if(!usable()||k!==menuKey&&(paused||card.hidden||k!==passKey&&(k!==acceptKey||!active?.plan)))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){if(k===menuKey)open();else liveReply(k===acceptKey);}
    },true);
    return {start,update,open,clear,get dialogOpen(){return menu.open;}};
  })();
