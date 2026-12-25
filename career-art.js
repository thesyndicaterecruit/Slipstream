  // Race posters are built once per selected venue. No canvas or per-frame work.
  const careerArt=(()=>{
    const venues={
      // Sky, haze, horizon, landscape and race abbreviation.
      sakheer:['#352955','#d7695a','#ffd283','desert','BAH'],
      melbun:['#204074','#4db6ba','#ffcb89','lake','AUS'],
      suzooka:['#472657','#e96987','#ffd29d','volcano','JPN'],
      monoco:['#163783','#7385dd','#ffb97d','harbour','MON'],
      montreel:['#2b3565','#bd5d78','#ffca86','bridge','CAN'],
      silverstown:['#192f5c','#6496cc','#ffd3a6','stands','GBR'],
      spa:['#173b50','#488c8b','#f8dd95','forest','BEL'],
      sandfoort:['#502d54','#f27c43','#ffdb99','coast','NED'],
      monzza:['#293a61','#ca7752','#ffd398','forest','ITA'],
      marinabae:['#101b49','#6344a0','#fe7b76','night','SGP'],
      interlagoon:['#153756','#35969c','#f8db82','hills','BRA'],
      yasmarinaa:['#302056','#ab5098','#ffc578','hotel','UAE'],
      lonnato:['#283c70','#dd846e','#ffdd95','forest','LON'],
      ghenk:['#113246','#3c9089','#ffdca0','forest','GHE'],
      brandum:['#293457','#7791c0','#f3ae83','stands','BRD'],
      worrington:['#0b131d','#27506e','#8fe3ff','hall','WOR']
    };
    const code=id=>venues[id]?.[4]||id.slice(0,3).toUpperCase();
    const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
    // Indoors: a roof on trusses, rows of lights, and the raised track on its columns.
    function hall([sky,haze,gold]){
      const lamp=(row,i)=>{const z=.2+.8*Math.pow(row/6,1.7),w=46*z,x=560+(i-3.5)*230*z,y=136-150*z;return `<path d="M${x-w} ${y}h${w*2}l${w*.16} ${7*z}h-${w*2.32}Z" fill="#effaff" opacity="${.35+.6*z}"/>`;};
      // a black skirt, the tyres standing behind it, and the light strip under the deck
      const rail=(d,h,glow)=>`<path d="${d}" transform="translate(0 ${-h*.62})" fill="none" stroke="#3a4048" stroke-width="${h*.8}" stroke-linecap="round" stroke-dasharray=".1 ${h*.62}"/>
        <path d="${d}" fill="none" stroke="#0d0f13" stroke-width="${h}"/><path d="${d}" transform="translate(0 ${-h*.5})" fill="none" stroke="#565e68" stroke-width="1"/>
        ${glow?`<path d="${d}" transform="translate(0 ${h*.95})" fill="none" stroke="#12365f" stroke-width="${h*.9}"/><path d="${d}" transform="translate(0 ${h*.62})" fill="none" stroke="#3fc4ff" stroke-width="1.8"/>`:''}`;
      return `<svg class="crArt" viewBox="0 0 900 290" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        <defs><linearGradient id="crRoof" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="#1d2c3c"/></linearGradient>
          <linearGradient id="crWall" x2="0" y2="1"><stop stop-color="#33475a"/><stop offset="1" stop-color="${haze}"/></linearGradient>
          <linearGradient id="crFloor" x2="0" y2="1"><stop stop-color="#4b5b69"/><stop offset="1" stop-color="#1b2530"/></linearGradient>
          <pattern id="crRib" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M2 0V9" stroke="#0d1721" stroke-width="2" opacity=".34"/></pattern></defs>
        <path fill="url(#crRoof)" d="M0 0H900V290H0Z"/>
        <g stroke="#284a7d" fill="none">${repeat(6,i=>{const z=.2+.8*Math.pow(i/5,1.6),y=134-128*z,h=15*z;return `<path d="M0 ${y}H900M0 ${y+h}H900" stroke-width="${1+2.4*z}"/><path d="M0 ${y}${repeat(Math.ceil(450/(26*z)),()=>`l${26*z} ${h}l${26*z} -${h}`)}" stroke-width="${.6+1.5*z}"/>`;})}</g>
        ${repeat(6,r=>repeat(8,i=>lamp(r+1,i)))}
        <path fill="url(#crWall)" d="M0 126H900V182H0Z"/><path fill="url(#crRib)" d="M0 126H900V182H0Z"/><path d="M0 178H900" stroke="${gold}" stroke-width="2" opacity=".5"/>
        <path fill="url(#crFloor)" d="M0 182H900V290H0Z"/>
        <g fill="#1f54a8">${[392,470,556,640,724,808,884].map((x,i)=>`<path d="M${x} ${150+i*2}h7v${50+i*3}h-7Z"/><path fill="#0d0f13" d="M${x-2} ${172+i*5}h11v${28+i*.5}h-11Z"/>`).join('')}</g>
        <path d="M340 160Q520 138 640 152T900 168V176Q770 164 640 162T340 168Z" fill="#39424d"/>
        ${rail('M340 160Q520 139 640 154T900 170',10,true)}
        <g stroke="#a9bccb" stroke-width="1" opacity=".5">${repeat(38,i=>`<path d="M${346+i*15} ${Math.round(150-6*Math.sin(i/9)+i*.32)}v-17"/>`)}<path d="M340 143Q520 122 640 137T900 153" fill="none"/></g>
        <path d="M900 212C402 214 398 233 811 311H188V240Q364 206 900 212" fill="#2c333d"/>
        ${rail('M918 211C269 208 429 234 551 299',15)}
        <g fill="#dff1ff" opacity=".2"><path d="M620 226l34 0 8 64h-60Z"/><path d="M742 224l26 0 22 66h-54Z"/><path d="M846 223l20 0 34 67h-46Z"/></g>
      </svg>`;
    }
    function scene(id){
      const [sky,haze,gold,style]=venues[id]||venues.sakheer;
      if(style==='hall')return hall(venues[id]);
      const noise=i=>Math.abs(Math.sin((i+id.length)*7.638+1.6));
      const water=['lake','bridge','night','hotel','harbour','coast'].includes(style);
      const night=style==='night'||style==='hotel';
      const towers=style==='bridge'||style==='harbour'||style==='night'||style==='lake';
      const ink='#10172c',mid='#29243b';
      let skyline='';
      if(towers){
        skyline=repeat(32,i=>{
          const x=330+i*19,w=Math.round(9+noise(i)*16),h=Math.round(noise(i+10)*(style==='harbour'?40:81)+13);
          return `<path d="M${x} 202v-${h}h${w}v${h}" fill="${i%3?'#242943':'#343850'}"/>
            <path d="M${x+3} ${208-h}h${w-7}v${h-8}h-${w-7}Z" fill="url(#crWindows)"/>`;
        });
      }
      if(style==='night'){
        skyline+=`<g fill="#151c37">${[757,794,831].map(x=>`<path d="M${x} 201l4-107h23l-2 108Z"/><path fill="url(#crWindows)" d="M${x+5} 198l3-98h15v98Z"/>`).join('')}
          <path d="M742 87q68 4 128-4l-10 14H753Z" stroke="#ee947d" stroke-width="1.1"/></g>`;
      }
      if(style==='night'||style==='volcano'){
        skyline+=`<g transform="translate(${style==='night'?480:813} 147)" stroke="${night?'#ffc1fc':mid}" stroke-width="1.5" fill="none">
          <circle r="48"/><circle r="43"/><path d="M-18 58L0 0L18 58" stroke-width="4" stroke="${ink}"/>
          ${repeat(16,i=>`<g transform="rotate(${i*22.5})"><path d="M0 0V-47" opacity=".5"/><circle cy="-49" r="2.7" fill="${gold}" stroke="${ink}"/></g>`)}</g>`;
      }
      if(style==='bridge'){
        skyline+=`<g stroke="#191e35" fill="none">
          <path d="M334 171L900 158M501 193V114M783 191V96" stroke-width="7"/>
          <path d="M355 170Q458 166 501 116Q640 201 783 99Q837 153 910 151" stroke-width="3"/>
          ${repeat(13,i=>`<path d="M${512+22*i} 166v-${Math.round(10+Math.pow(i-5,2)*.99)}"/>`)}
          </g><path d="M334 168L900 155" stroke="#ffcb89" stroke-width="2" stroke-dasharray="4 6"/>`;
      }
      if(style==='desert'){
        skyline+=`<g fill="${ink}"><path d="M764 206V94h38v112ZM782 102V53h3v49Z"/>
          ${repeat(8,i=>`<path d="M${738+i*3} ${88+i*14}h${90-i*6}l-8 7h-${74-i*6}Z" stroke="#ffb476" stroke-width="1.4"/>`)}
          <circle cx="783" cy="53" r="2.2" fill="#fc5848"/></g>`;
      }
      if(style==='hotel')skyline+=`<path d="M517 198Q736 37 871 190L865 198Z" fill="#523388" stroke="#f7baff" stroke-width="3"/><path d="M517 198Q736 37 871 190L865 198Z" fill="url(#crWindows)"/>`;
      if(style==='coast')skyline+=`<g transform="translate(802 137)" fill="${ink}"><path d="M-8 55l4-57h8l8 57Z"/>${repeat(4,i=>`<path d="M0 0L1-47H8L5-13Z" transform="rotate(${i*90+15})"/>`)}</g>`;
      if(style==='forest'||style==='stands'||style==='volcano'){
        skyline+=repeat(58,i=>{
          const x=330+10*i,y=Math.round(175-21*Math.sin(i/6)-39*noise(i+7));
          return `<path fill="${i%2?ink:'#1c2639'}" d="M${x} ${y}l-8 25h4l-9 21h6l-11 30h38l-10-30h6l-10-21h5Z"/>`;
        });
      }
      if(style==='stands'||style==='hills'){
        skyline+=`<path fill="${ink}" d="M624 94l276 41v72H636Z"/><path fill="url(#crWindows)" d="M635 105l265 40v38H636Z"/>
          <path d="M609 91l291 42M620 96l280 42M634 143l266 27" stroke="${gold}" stroke-width="2"/>`;
      }
      const hills=(y,offset)=>`M0 225 L0 ${y} `+repeat(30,i=>`L${i*32} ${Math.floor(y+(Math.sin(i*.48+offset)*23)-noise(i+offset)*15)} `)+'V245H0Z';
      return `<svg class="crArt" viewBox="0 0 900 290" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="crSky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".42" stop-color="${haze}"/><stop offset=".67" stop-color="${gold}"/><stop offset="1" stop-color="${ink}"/></linearGradient>
          <radialGradient id="crSun"><stop stop-color="#fff5c6" stop-opacity=".91"/><stop offset=".3" stop-color="${gold}" stop-opacity=".52"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></radialGradient>
          <pattern id="crWindows" width="11" height="9" patternUnits="userSpaceOnUse"><path d="M1 2h6M7 6h3" stroke="${night?'#fdd4fc':gold}" opacity=".8" stroke-width="1.5"/></pattern>
          <radialGradient id="crLight"><stop stop-color="#fff"/><stop offset=".2" stop-color="#ffffcb" stop-opacity=".6"/><stop offset="1" stop-color="#eeeaff" stop-opacity="0"/></radialGradient>
        </defs>
        <path fill="url(#crSky)" d="M0 0H900V290H0Z"/>
        ${night?repeat(50,i=>`<circle cx="${Math.round(365+530*noise(i*15))}" cy="${Math.round(110*noise(3*i))}" r="${i%3?.65:1}" fill="#fff9e8" opacity=".7"/>`):`<circle cx="542" cy="126" r="161" fill="url(#crSun)"/><circle cx="542" cy="126" r="39" fill="#fff9d6" opacity=".94"/>`}
        <g fill="${gold}" opacity=".25">${repeat(12,i=>`<path d="M${Math.round(175+610*noise(i))} ${Math.round(32+i*6)}l${48+i*7}-4 71 2Z"/>`)}</g>
        <path d="${hills(water?185:156,3)}" fill="${mid}" opacity=".34"/>
        <path d="${hills(water?192:174,1)}" fill="${mid}" opacity=".54"/>
        ${style==='volcano'?'<path d="M285 190L560 65h32l199 125Z" fill="#6a4a76"/><path d="M466 108L560 65H592L654 104 599 90 604 110 576 85 552 110 556 85Z" fill="#fff5eb" opacity=".85"/>':''}
        ${skyline}<path d="M0 196H900V290H0Z" fill="${ink}"/>
        ${water?`<path d="M0 198H900V255H0Z" fill="${haze}" opacity=".65"/>${repeat(42,i=>`<path d="M${Math.floor(349+517*noise(i+10))} ${197+i%31}h${5+i%14}" stroke="${gold}" opacity=".62"/>`)}`:''}
        <path d="M0 174L398 174 586 202 721 213 900 208V290H0Z" fill="#151a2b"/>
        <path d="M0 172L412 186 616 216 902 227M0 158L420 180 604 209" fill="none" stroke="#f9ad99" stroke-width="2" opacity=".55"/>
        ${[0,1,2,3].map(i=>`<g transform="translate(${346+i*60} ${193+i*6}) scale(${1-i*.18})"><path d="M0 12V-138" stroke="#101328" stroke-width="5"/>
          <path d="M-25-145H25V-131H-25Z" fill="#161b2f"/><circle cy="-140" r="58" fill="url(#crLight)"/>
          <path d="M-22-141H22M-22-135H22" stroke="white" stroke-width="4" stroke-dasharray="6 2"/></g>`).join('')}
        <path d="M900 212C402 214 398 233 811 311H188V240Q364 206 900 212" fill="#363149"/>
        ${['#ff2751','#f96648','#ffbf74','#ffebc2','#ce2345','#ff4155'].map((color,i)=>`<path d="M918 ${212+i*.9}C${269+i*33} 211 ${429+i*31} 237 ${551+i*88} 302" stroke="${color}" stroke-width="${[8,4,2,1,5,10][i]}" fill="none"/>`).join('')}
        <path d="M648 224Q840 227 900 227V257Z" fill="#e85647"/><path d="M640 224L902 241" stroke="#ffffdc" stroke-width="7" stroke-dasharray="24 17"/>
      </svg>`;
    }
    function map(id,small=false){
      const x=small?outline(id,78,38,3):outline(id,325,208,18);
      return `<svg class="crMap" viewBox="0 0 ${small?'78 38':'325 208'}" aria-hidden="true">
        <path d="${x.d}" fill="none" stroke="currentColor" stroke-width="${small?2.7:6.5}" stroke-linejoin="round"/>
        ${small?'':`<circle cx="${x.s[0]}" cy="${x.s[1]}" r="8" fill="#fb284a" stroke="#fff" stroke-width="3"/>`}</svg>`;
    }
    return {scene,map,code};
  })();
