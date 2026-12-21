  // The pre-grid desk and the pit wall read the same forecasts as the teams.
  const weatherUI=(()=>{
    const api=SIM.weather;
    const condition=d=>d<.04?'Dry':d<.16?'Damp':d<.55?'Wet':'Standing water';
    const pct=v=>Math.round(v*100)+'%';
    const symbol=r=>'<svg aria-hidden="true" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">'+
      (r<.04?'<circle cx="15" cy="15" r="5.6"/><path d="M15 2v3m0 20v3M2 15h3m20 0h3M6 6l2 2m14 14 2 2M6 24l2-2M22 8l2-2"/>':
      '<path d="M9 18H7a5 5 0 0 1-.2-10 7.4 7.4 0 0 1 14.4 1A4.5 4.5 0 1 1 23 18h-3"/><path d="M16 16l-2 4'+
        (r>.21?'M10 21l-2 4M22 21l-2 4':'')+(r>.65?'M15 24l-1 2M6 21l-1 2M26 21l-1 2':'')+'"/>')+'</svg>';
    let preview, lastHud=-1, lastAdvice='', lastMap,serial;
    const trackOverlay=document.createElement('canvas');
    trackOverlay.width=trackOverlay.height=360;
    const g=trackOverlay.getContext('2d');
    function config() {
      return careerRace?api.event(career,S.track,LAPS()):
        {weather:S.weather,weatherSeed:S.weatherSeed,track:S.track,laps:isRace()?LAPS():5};
    }
    function desk() {
      const w=preview=api.init(config());
      const pick=api.compound(w.mean*.82+w.max*.18);
      const tile=(title,r,text)=>'<div class="wxTile" style="--sky:'+(r<.04?'#ffd984':r<.35?'#8de5ee':'#8ebaff')+'">'+
        symbol(r)+'<div><small>'+title+'</small><b>'+api.label(r)+'</b><span>'+text+'</span></div></div>';
      const grid=tile(isRace()?'Grid':'Pit exit',w.intensity,condition(w.mean)+' · '+pct(w.mean));
      const periods=isRace()?(LAPS()===2?[.3,.8]:LAPS()===3?[.5,.89]:[.34,.64,.91]):[.25,.5,.8];
      const outlook=periods.filter(f=>!isRace()||LAPS()>1).map(f=>{
        const lead=w.duration*f,a=api.forecast(w,lead);
        return tile(isRace()?'L'+Math.min(LAPS(),Math.floor(f*LAPS())+1):'+'+Math.round(lead)+' s',a.rain,a.chance+'% rain');
      });
      $('wxDesk').innerHTML='<div class="wxLead"><b>Track forecast</b><span>Suggested &nbsp;<strong style="color:'+SIM.COMPOUNDS[pick].colour+'">'+
        (pick==='S'?'Slicks':pick==='I'?'Intermediates':'Full wets')+'</strong></span></div>'+
        '<div class="wxTiles">'+grid+outlook.join('')+'</div>'+
        '<div class="wxLegend"><span>Water on line</span>'+w.sectors.map((s,i)=>'<b>S'+(i+1)+' &nbsp;'+pct(s)+'</b>').join('')+
        '<span>Forecast confidence &nbsp;'+api.forecast(w,w.duration*.8).confidence+'%</span></div>';
      return pick;
    }
    function advice(tyre) {
      const w=preview;
      if(!w)return '';
      const wet=api.wet(tyre);
      if(!wet&&w.max>.38)return 'Slicks risk aquaplaning in the wettest sections. Brake earlier and avoid standing water.';
      if(tyre==='I'&&w.mean>.57)return 'Water is too deep for intermediates in places. Full wets clear more water at speed.';
      if(wet&&w.mean<(tyre==='W'?.25:.075))return 'This tread will overheat on the dry line. Expect less grip and rapid wear.';
      if(w.declared&&SER.mandatory&&eventFormat()==='feature'&&isRace())return 'Wet race declared. The two-compound rule is waived. Watch the line as it dries.';
      if(wet)return 'Rain tyres wear quickly as the road dries. Check the blue sections on your map before switching.';
      return '';
    }
    function hud(R) {
      const w=R.weather,c=R.player,p=c.pit;
      const panel=$('wxHud');
      panel.hidden=!w||!p||c.finished||c.out;
      if(panel.hidden||w.clock-lastHud<.15&&w.clock>=lastHud)return;
      lastHud=w.clock;
      showText($('wxHere'),api.label(c.rain));
      showText($('wxFilm'),pct(c.water)+' water');
      w.sectors.forEach((d,i)=>{
        const cell=$('wxSectors').children[i];
        showText(cell,'S'+(i+1)+' '+pct(d));
        cell.style.setProperty('--water',pct(d));
      });
      const ahead=w.ahead;
      showText($('wxNext'),'+'+Math.round(.52*w.lapTime)+'s · '+ahead.label+' · '+ahead.chance+'% rain');
      const suggested=api.compound(w.call),k=p.compound;
      const change=api.wet(k)||api.wet(suggested)?k!==suggested:false;
      const canBox=!KART&&!c.osq&&!p.phase&&c.lap<R.laps;
      let msg='';
      if(c.aqua>.035)msg='Aquaplaning · lift gently';
      else if(c.water>(k==='I'?.64:.32)&&k!=='W')msg='Standing water · lift early';
      else if(p.heat>.57)msg='Tyres overheating';
      else if(change&&canBox)msg='Consider '+(suggested==='S'?'slicks':suggested==='I'?'inters':'full wets');
      else if(KART)msg=SIM.COMPOUNDS[k].name+' tyres';
      else if(JR&&w.restricted)msg='DRS suspended';
      showText($('wxAdvice'),msg);
      panel.classList.toggle('wxDanger',c.aqua>.035);
      if(canBox&&R.state==='run'&&c.lap>0&&w.clock>12){
        const hint=change?suggested:'';
        if(hint&&lastAdvice!==hint&&w.clock-(w.lastRadio??-50)>30){
          const choice=hint==='S'?'slicks':hint==='I'?'intermediates':'full wets';
          toast('Pit wall · Consider '+choice,2600);
          w.lastRadio=w.clock;
        }
        lastAdvice=hint;
      }
    }
    function map(w) {
      if(!w||w.max<.04)return;
      if(w!==lastMap||w.serial!==serial){
        lastMap=w;serial=w.serial;
        g.clearRect(0,0,360,360);
        g.lineCap='round';
        for(let i=0;i<api.N;i++){
          const d=w.line[i];
          if(d<.04)continue;
          const a=Math.floor(i*T.n/api.N),b=Math.floor((i+1)*T.n/api.N)%T.n;
          g.lineWidth=6+9*d;g.strokeStyle=d<.165?'#99e8e9':d<.52?'#52c4ff':'#5284ff';
          g.beginPath();g.moveTo(...mapF(T.px[a],T.pz[a]));g.lineTo(...mapF(T.px[b],T.pz[b]));g.stroke();
        }
      }
      mg.drawImage(trackOverlay,0,0);
    }
    return {config,desk,advice,map,hud,get declared(){return preview?.declared;},
      reset(){lastHud=-1;lastAdvice='';}};
  })();
