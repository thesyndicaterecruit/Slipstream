  // ---------- Karts: tubular chassis, CIK bodywork, 125cc two-stroke and a seated driver ----------
  // Kart space: x across (driver's left is -x), y up from the ground, z forward. The origin sits under the
  // centre of mass: front axle at z +0.60, rear axle at z -0.44 (the simulation's a and b).
  const KWHEELS = [[.56,.60,1],[-.56,.60,1],[.65,-.44,0],[-.65,-.44,0]];
  const KR = [.13,.14], KW = [.135,.205];   // tyre radius and width, front and rear (10x4.50-5, 11x7.10-5)
  const NOSE = [0,.12,.9];   // the front fairing turns and comes off about its own middle
  const kartSideT = draw(256,256,(g,w)=>{
    // sidewall: black rubber with a moulded ring of lettering
    g.translate(w/2,w/2);
    g.fillStyle='#1b1c1f';g.beginPath();g.arc(0,0,128,0,7);g.fill();
    for(let i=0;i<70;i++){g.strokeStyle='rgba(255,255,255,.025)';g.lineWidth=1;g.beginPath();g.arc(0,0,70+i*.8,0,7);g.stroke();}
    g.font='italic 900 22px Arial,sans-serif';g.fillStyle='#e8e8e4';g.textAlign='center';g.textBaseline='middle';
    const ring=(txt,mid,rad,inc)=>[...txt].forEach((ch,i)=>{g.save();g.rotate(mid+(i-(txt.length-1)/2)*inc);g.fillText(ch,0,-rad);g.restore();});
    ring('LeCOUNT',0,104,.17);ring('LeCOUNT',Math.PI,104,.17);
    g.font='bold 10px Arial';g.fillStyle='#9a9a96';ring('OK SLICK · KIK',Math.PI/2,104,.07);ring('OK SLICK · KIK',-Math.PI/2,104,.07);
  });
  const KM = {
    side:std({map:kartSideT,roughness:.8,envMapIntensity:.3}),
    rim:std({color:L(0xc9ccd2),roughness:.28,metalness:.9,envMapIntensity:.9}),
    alu:std({color:L(0xb9bec6),roughness:.36,metalness:.85}),
    chrome:std({color:L(0xdfe3ea),roughness:.16,metalness:1,envMapIntensity:1.1}),
    black:std({color:L(0x121418),roughness:.62,metalness:.05,envMapIntensity:.4}),
    tank:std({color:L(0xe9e6dc),roughness:.35,transparent:true,opacity:.86}),
    rad:std({color:L(0x2a2e33),roughness:.7,metalness:.4}),
    chain:std({color:L(0x3b3d42),roughness:.45,metalness:.8}),
    glove:std({color:L(0x16181c),roughness:.8})
  };
  // a tapered tube between two points
  function seg(a,b,r0,r1=r0,n=8){
    const d=new V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=d.length(), g=new THREE.CylinderGeometry(r1,r0,len,n,1);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),d.normalize())));
    g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return g;
  }
  const tubes=(pts,r)=>{const out=[];for(let i=0;i<pts.length-1;i++)out.push(seg(pts[i],pts[i+1],r),put(new THREE.SphereGeometry(r,8,6),...pts[i+1]));return out;};
  const mirror=p=>[-p[0],p[1],p[2]];
  // UVs of a body part, mapped into a rectangle of the suit texture (512 x 256)
  const suitUV=(geo,x0,x1,y0,y1,flip)=>wrapPanel(geo,512,256,(x,y,z,u,v)=>[x0+u*(x1-x0),y0+(flip?v:1-v)*(y1-y0)]);
  function kartWheel(r,w){
    const h=w/2, lathe=(p,n=36)=>{const g=new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(...q)),n);g.rotateZ(Math.PI/2);return g;};
    // a tall, soft sidewall on a 5-inch magnesium rim
    const rubber=lathe([[.068,-h+.004],[.092,-h-.006],[r-.018,-h-.002],[r-.004,-h+.016],[r,-h+.03],[r,h-.03],[r-.004,h-.016],[r-.018,h+.002],[.092,h+.006],[.068,h-.004]]);
    const sides=[];
    for(const s of [-1,1]){const ring=new THREE.RingGeometry(.07,r-.016,32,1);
      const p=ring.attributes.position,uv=ring.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(2*r),.5+p.getY(i)/(2*r));
      ring.rotateY(s*Math.PI/2);ring.translate(s*(h+.0065),0,0);sides.push(ring);}
    const rim=[lathe([[.064,-h+.006],[.069,-h+.002],[.066,-h+.012],[.058,-h+.02],[.058,h-.02],[.066,h-.012],[.069,h-.002],[.064,h-.006]],24)];
    for(const s of [-1,1]){
      rim.push(put(new THREE.CylinderGeometry(.056,.056,.008,20),s*(h-.022),0,0,0,0,Math.PI/2),
        put(new THREE.CylinderGeometry(.024,.028,.03,12),s*(h-.012),0,0,0,0,Math.PI/2));
      for(let k=0;k<3;k++){const a=k*Math.PI*2/3;rim.push(put(new THREE.CylinderGeometry(.007,.007,.016,6),s*(h-.012),Math.cos(a)*.038,Math.sin(a)*.038,0,0,Math.PI/2));}
    }
    return {rubber,side:merge(sides),rim:merge(rim)};
  }
  const KG=(()=>{
    const frame=[],chrome=[],alu=[],black=[],chain=[],tank=[],rad=[];
    // chassis: two 30 mm main rails each side, cross members, the front spindle brackets and the seat struts
    for(const s of [-1,1]){
      const m=p=>[p[0]*s,p[1],p[2]];
      frame.push(...tubes([[.28,.07,.78],[.33,.055,.5],[.39,.05,.12],[.43,.05,-.24],[.40,.065,-.56]].map(m),.0155));
      frame.push(...tubes([[.17,.07,.78],[.15,.05,.36],[.12,.05,-.08],[.17,.055,-.56]].map(m),.0145));
      frame.push(seg(m([.33,.07,.6]),m([.45,.1,.6]),.016),seg(m([.31,.055,.48]),m([.45,.1,.6]),.013));
      // kingpin, steering arm and stub axle
      chrome.push(seg(m([.47,.05,.6]),m([.47,.2,.62]),.012),seg(m([.47,.13,.6]),m([.53,.13,.6]),.011),
        seg(m([.47,.12,.58]),m([.43,.13,.5]),.008));
      // tie rod from the steering column
      chrome.push(seg([.01*s,.11,.6],m([.43,.13,.5]),.0065));
      // seat struts down to the frame
      frame.push(seg(m([.15,.44,-.37]),m([.40,.07,-.5]),.009),seg(m([.17,.3,-.33]),m([.41,.06,-.3]),.009));
      // side nerf bars under the sidepods
      chrome.push(...tubes([[.33,.06,.38],[.6,.08,.28],[.62,.085,-.2],[.43,.065,-.28]].map(m),.011));
      // rear axle bearing carriers
      alu.push(B(.03,.08,.07,.4*s,.13,-.44),B(.03,.08,.07,.12*s,.13,-.44));
      // front bumper bars
      chrome.push(...tubes([[.17,.07,.78],[.24,.09,.9],[.42,.09,.92],[.5,.085,.83]].map(m),.0105));
    }
    frame.push(seg([-.33,.07,.62],[.33,.07,.62],.015),seg([-.39,.05,.12],[.39,.05,.12],.013),seg([-.40,.065,-.56],[.40,.065,-.56],.0155),
      seg([-.28,.07,.78],[.28,.07,.78],.014));
    // floor tray under the driver's feet
    alu.push(put(shell([[.82,.04,.36,.012],[.5,.038,.42,.012],[.12,.036,.36,.012]],8,6),0,0,0));
    // rear axle (50 mm), hubs, brake disc and caliper on the left, sprocket and chain on the right
    alu.push(seg([-.72,.14,-.44],[.72,.14,-.44],.025,.025,14));
    for(const s of [-1,1])alu.push(put(new THREE.CylinderGeometry(.04,.04,.08,14),.56*s,.14,-.44,0,0,Math.PI/2));
    chrome.push(put(new THREE.CylinderGeometry(.1,.1,.012,28),-.22,.14,-.44,0,0,Math.PI/2));
    black.push(B(.05,.07,.06,-.22,.2,-.37),B(.045,.05,.04,-.22,.07,-.36));
    chain.push(put(new THREE.CylinderGeometry(.085,.085,.008,30),.24,.14,-.44,0,0,Math.PI/2));
    chain.push(seg([.25,.225,-.44],[.28,.2,-.27],.006,.006,4),seg([.25,.055,-.44],[.28,.12,-.26],.006,.006,4));
    // steering column, pedals, fuel tank between the legs
    chrome.push(seg([0,.1,.64],[0,.39,.29],.011));
    alu.push(B(.06,.12,.016,-.12,.11,.76,-.3),B(.06,.12,.016,.12,.11,.76,-.3));
    tank.push(shell([[.62,.12,.15,.12],[.52,.14,.2,.16],[.38,.13,.17,.13]],14,3));
    black.push(put(new THREE.CylinderGeometry(.022,.022,.02,10),0,.225,.52));
    // engine on the driver's right: crankcase, water-cooled barrel and head, clutch drum, carburettor and intake silencer
    alu.push(B(.15,.17,.19,.38,.17,-.3),put(new THREE.CylinderGeometry(.07,.075,.14,18),.38,.32,-.3,-.18),
      put(new THREE.CylinderGeometry(.078,.07,.05,18),.38,.41,-.32,-.18),put(new THREE.CylinderGeometry(.075,.075,.05,20),.29,.18,-.27,0,0,Math.PI/2));
    black.push(put(new THREE.CylinderGeometry(.03,.03,.07,10),.38,.24,-.17,Math.PI/2),
      shell([[.08,.17,.17,.14,.39],[-.02,.19,.2,.18,.39],[-.14,.19,.17,.15,.39]],14,3));
    chain.push(seg([.38,.44,-.33],[.16,.47,-.2],.012),seg([.16,.47,-.2],[-.28,.40,-.16],.012));
    // exhaust: expansion chamber round behind the seat, silencer can on the left pointing back
    chrome.push(pipe([[.38,.33,-.38],[.36,.3,-.5],[.22,.28,-.6],[0,.27,-.63],[-.2,.26,-.6],[-.34,.24,-.52]],.048,28));
    chrome.push(put(new THREE.CylinderGeometry(.04,.048,.06,16),.38,.33,-.37,Math.PI/2));
    black.push(put(new THREE.CylinderGeometry(.052,.052,.24,18),-.36,.24,-.6,Math.PI/2+.3,0,0));
    // radiator on the left of the seat, with its hoses
    rad.push(B(.04,.3,.24,-.36,.38,-.14));
    alu.push(B(.05,.02,.26,-.36,.54,-.14),B(.05,.02,.26,-.36,.225,-.14),B(.05,.32,.02,-.36,.38,-.015),B(.05,.32,.02,-.36,.38,-.265));
    // seat: a moulded fibreglass bucket
    const seat=shell([[.06,.12,.3,.14,-.02],[-.06,.16,.36,.24,-.02],[-.2,.24,.38,.38,-.02],[-.32,.31,.38,.5,-.02],[-.38,.34,.34,.52,-.02],[-.4,.35,.26,.42,-.02]],18,3.2);
    // seat back (rear view) and rear number plate posts
    // bodywork: nose cone, front panel, sidepods, rear bumper
    const body=[];
    const nose=shell([[1.02,.075,.62,.05],[.99,.1,.96,.13],[.93,.12,1.04,.17],[.85,.13,1.06,.19],[.78,.125,1.0,.17],[.74,.1,.88,.1]],28,4);
    const noseCone=(wrapPanel(nose,1024,512,(x,y,z)=>[clamp((.53-x)/1.06*512,2,510),256+clamp((1.03-z)/.3*256,2,254)]));
    const panel=new THREE.BoxGeometry(.36,.3,.02,4,4,1);
    wrapPanel(panel,1024,512,(x,y)=>[512+(x+.18)/.36*256,256+(.15-y)/.3*256]);
    body.push(put(panel,0,.3,.52,-.38));
    for(const s of [-1,1]){
      const pod=shell([[.36,.12,.07,.09,.5*s],[.3,.15,.2,.16,.52*s],[.12,.16,.23,.18,.53*s],[-.12,.16,.23,.18,.53*s],[-.28,.15,.2,.16,.52*s],[-.32,.12,.08,.1,.51*s]],18,3);
      body.push(wrapPanel(pod,1024,512,(x,y,z)=>[(s>0?0:512)+clamp((.37-z)/.7*512,2,510),clamp((.25-y)/.18*256,2,254)]));
    }
    const bumper=shell([[-.58,.16,1.3,.14],[-.62,.17,1.42,.2],[-.72,.17,1.46,.22],[-.8,.15,1.4,.18],[-.82,.13,1.2,.1]],26,5);
    body.push(wrapPanel(bumper,1024,512,(x,y,z)=>[768+clamp((.73-x)/1.46*256,2,254),256+clamp((.28-y)/.22*128,2,126)]));
    // seat-back plate (sponsor), its texture is the lower right of the atlas
    const back=new THREE.PlaneGeometry(.26,.16);back.rotateY(Math.PI);
    wrapPanel(back,1024,512,(x,y)=>[768+(.13-x)/.26*256,384+(.08-y)/.16*128]);
    body.push(put(back,-.02,.4,-.665,-.25));
    // number plate decals: front panel top, both sidepod tails, rear plate on the bumper
    const plates=[];
    const pl=(w,h,x,y,z,rx,ry)=>{const g=new THREE.PlaneGeometry(w,h);g.rotateX(rx||0);g.rotateY(ry||0);g.translate(x,y,z);plates.push(g);};
    pl(.28,.14,0,.375,.532,-.38);
    for(const s of [-1,1])pl(.13,.08,.635*s+.004*s,.17,-.16,0,s*Math.PI/2);
    pl(.2,.11,0,.2,-.835,0,Math.PI);
    black.push(B(.22,.012,.12,0,.135,-.74));
    // steering wheel: alloy spokes, padded rim, a lap timer on the hub
    const sw=[put(new THREE.TorusGeometry(.15,.016,8,36),0,0,0)];
    for(const a of [0,2.2,-2.2])sw.push(seg([0,0,0],[Math.sin(a)*.145,Math.cos(a)*-.145,0],.008,.008,5));
    const swHub=[B(.11,.06,.035,0,.02,-.012),put(new THREE.CylinderGeometry(.03,.03,.03,14),0,0,-.01,Math.PI/2)];
    // the seated driver: legs forward to the pedals, back against the seat, helmet up near the top of the seat
    const suit=[],gl=[];
    for(const s of [-1,1]){
      const hip=[.1*s,.15,-.2],knee=[.15*s,.31,.2],ankle=[.13*s,.14,.62];
      suit.push(suitUV(seg(hip,knee,.072,.06,10),384,512,0,120,true),suitUV(seg(knee,ankle,.055,.045,10),384,512,120,226,true),
        suitUV(put(new THREE.SphereGeometry(.062,10,8),...knee),384,512,110,130));
      gl.push(put(new THREE.SphereGeometry(1,10,8),.13*s,.12,.7,0,0,0,.05,.055,.11));
    }
    suit.push(suitUV(put(new THREE.SphereGeometry(1,14,10),0,.15,-.2,0,0,0,.16,.08,.14),384,512,0,60));
    const torso=[suitUV(put(new THREE.SphereGeometry(1,20,14),0,.38,-.25,-.22,0,0,.19,.24,.13),0,256,0,256)];
    torso.push(suitUV(put(new THREE.SphereGeometry(1,16,10),0,.55,-.28,0,0,0,.21,.08,.12),0,256,0,60));
    const rib=[put(new THREE.TorusGeometry(.07,.024,8,20),0,.62,-.29,Math.PI/2)];   // neck brace
    const upperArms=[], elbows=[], hands=[];
    for(const s of [-1,1]){
      const sh=[.19*s,.54,-.27], el=[.24*s,.4,-.04];
      torso.push(suitUV(seg(sh,el,.05,.045,10),256,384,0,130,true),suitUV(put(new THREE.SphereGeometry(.052,10,8),...sh),256,384,0,20));
      elbows.push(new V3(...el));
      hands.push(new V3(.145*s,.01,.0));   // on the wheel rim, in steering-wheel space
    }
    const hp=new V3(0,.865,-.02);
    const helmet=CG.helmet.clone().translate(-hp.x,-hp.y,-hp.z).scale(.86,.86,.86).translate(0,.75,-.3);
    const visor=CG.visor.clone().translate(-hp.x,-hp.y,-hp.z).scale(.86,.86,.86).translate(0,.75,-.3);
    const forearm=suitUV(new THREE.CylinderGeometry(.04,.045,1,10,1).translate(0,.5,0),256,384,120,256,true);
    return {frame:merge(frame),chrome:merge(chrome),alu:merge(alu),black:merge([...black,seat]),chain:merge(chain),tank:merge(tank),rad:merge(rad),
      body:merge(body),nose:noseCone.translate(0,-NOSE[1],-NOSE[2]),plates:merge(plates),wheel:merge(sw),hub:merge(swHub),legs:merge(suit),gloves:merge(gl),torso:merge(torso),brace:merge(rib),
      helmet,visor,forearm,glove:new THREE.SphereGeometry(.036,10,8),elbows,hands,
      front:kartWheel(KR[0],KW[0]),rear:kartWheel(KR[1],KW[1]),shadow:new THREE.PlaneGeometry(1.75,2.3)};
  })();
  // A low-detail silhouette beyond the close camera range: bodywork, wheels, driver.
  const farKart=(()=>{
    const paint=[put(shell([[1.0,.11,1.0,.14],[.76,.12,.96,.16]],8),0,0,0),B(.32,.28,.04,0,.3,.52,-.38),
      B(.22,.17,.66,.53,.15,0),B(.22,.17,.66,-.53,.15,0),put(shell([[-.6,.17,1.4,.2],[-.8,.15,1.36,.18]],8),0,0,0),
      put(new THREE.SphereGeometry(1,8,6),0,.38,-.25,-.22,0,0,.19,.24,.13),put(new THREE.SphereGeometry(.12,10,8),0,.75,-.3)];
    const dark=[B(.8,.04,1.3,0,.05,.1),B(.36,.4,.3,0,.28,-.3),B(.16,.32,.2,.38,.26,-.3)];
    for(const [x,z,f] of KWHEELS)dark.push(put(new THREE.CylinderGeometry(KR[f?0:1],KR[f?0:1],KW[f?0:1],10),x,KR[f?0:1],z,0,0,Math.PI/2));
    for(const s of [-1,1])dark.push(seg([.15*s,.2,-.15],[.13*s,.25,.55],.06));
    return {body:merge(paint),dark:merge(dark)};
  })();
  const kartShadow=merge([farKart.body,farKart.dark]);
  const kartTeamMaps=new Map();
  function kartLivery(c,num){
    const team=c.team, l=LIVERIES.resolve(team.id,{...team.sponsors,...c.sponsors});
    let shared=kartTeamMaps.get(l.key);
    if(!shared){
      shared={body:draw(1024,512,g=>LIVERIES.kartBody(g,l)),suit:draw(512,256,g=>LIVERIES.kartSuit(g,l))};
      kartTeamMaps.set(l.key,shared);
    }
    const plate=draw(256,128,g=>LIVERIES.kartNumber(g,num));
    const helm=draw(256,128,g=>LIVERIES.helmet(g,l,num,c.player));
    const maps=[shared.body,shared.suit,plate,helm];
    for(const t of maps){t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;liveryMaps.add(t);}
    const glossy=(map,o={})=>std({map,roughness:.3,metalness:.08,envMapIntensity:.75,...o});
    return {body:glossy(shared.body),suit:std({map:shared.suit,roughness:.78,envMapIntensity:.35}),
      plate:std({map:plate,roughness:.45,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
      helm:glossy(helm,{roughness:.22,metalness:.25}),
      frame:std({color:L(c.color),roughness:.3,metalness:.55,envMapIntensity:.8}),base:std({color:L(c.color),roughness:.4}),maps};
  }
  function kartMesh(c,num){
    const g=new CarGroup(), detail=new CarGroup(), b=new THREE.Group(), distant=new CarGroup(), lv=kartLivery(c,num);
    const mk=(geo,mat,par=b,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;par.add(m);return m;};
    detail.add(b);g.add(detail,distant);
    mk(farKart.body,lv.base,distant);mk(farKart.dark,KM.black,distant);
    mk(KG.frame,lv.frame);mk(KG.chrome,KM.chrome,b,false);mk(KG.alu,KM.alu);mk(KG.black,KM.black);mk(KG.chain,KM.chain,b,false);
    mk(KG.tank,KM.tank,b,false);mk(KG.rad,KM.rad);mk(KG.plates,lv.plate,b,false);mk(KG.legs,lv.suit);mk(KG.gloves,KM.glove,b,false);
    // the nose cone is its own part: contact pushes it back on its mounts (the fairing rule) and a hard hit breaks it off
    mk(KG.body,lv.body);const body=new THREE.Group();body.position.set(...NOSE);b.add(body);mk(KG.nose,lv.body,body);
    // upper body pivots at the hips so the driver can lean out of the corners
    const upper=new THREE.Group();upper.position.set(0,.15,-.2);b.add(upper);
    const up=new THREE.Group();up.position.set(0,-.15,.2);upper.add(up);
    mk(KG.torso,lv.suit,up);mk(KG.brace,KM.black,up,false);
    const head=new THREE.Group();up.add(head);
    head.position.set(0,.62,-.29);const hd=new THREE.Group();hd.position.set(0,-.62,.29);head.add(hd);
    mk(KG.helmet,lv.helm,hd);mk(KG.visor,MC.visor,hd,false);
    const wheel=new THREE.Group();wheel.position.set(0,.4,.285);wheel.rotation.x=.7;b.add(wheel);
    mk(KG.wheel,KM.black,wheel,false);mk(KG.hub,KM.black,wheel,false);
    const arms=[0,1].map(()=>mk(KG.forearm,lv.suit,b,false)), gloves=[0,1].map(()=>mk(KG.glove,KM.glove,b,false));
    const wheels=[],pivots=[];
    KWHEELS.forEach(([x,z,f])=>{
      const pv=new THREE.Group(),w=new THREE.Group(),geo=f?KG.front:KG.rear;
      pv.position.set(x,KR[f?0:1],z);detail.add(pv);pv.add(w);
      mk(geo.rubber,MC.tyre,w);mk(geo.side,KM.side,w,false);mk(geo.rim,KM.rim,w,false);
      wheels.push(w);pivots.push(pv);
    });
    const sh=mk(KG.shadow,MC.shadow,g,false);sh.rotation.x=-Math.PI/2;sh.position.y=.03;sh.receiveShadow=false;
    const casters=[];detail.traverse(o=>{if(o.castShadow)casters.push(o);});
    const proxy=mk(kartShadow,shadowOnly,g);proxy.visible=proxy.receiveShadow=false;
    scene.add(g);
    const lightM=new THREE.MeshBasicMaterial();
    const m={kart:true,g,b,proxy,casters,prepared:0,wheels,pivots,parts:{fwL:body,fwR:body},lightM,lv,flare:new THREE.Object3D(),hinge:new THREE.Object3D(),flaps:[],
      head,wheel,distant,detail,sh,upper,arms,gloves,body,lean:0};
    poseArms(m);return m;
  }
  const _e1=new V3(), _h1=new V3(), _d1=new V3(), _yUp=new V3(0,1,0);
  // forearms run from the elbows (which lean with the body) to the hands (which turn with the wheel)
  function poseArms(m){
    m.upper.updateMatrix();m.up=m.up||m.upper.children[0];m.up.updateMatrix();m.wheel.updateMatrix();
    for(let k=0;k<2;k++){
      _e1.copy(KG.elbows[k]).applyMatrix4(m.up.matrix).applyMatrix4(m.upper.matrix);
      _h1.copy(KG.hands[k]).applyMatrix4(m.wheel.matrix);
      _d1.subVectors(_h1,_e1);const len=_d1.length();
      const a=m.arms[k];a.position.copy(_e1);a.quaternion.setFromUnitVectors(_yUp,_d1.multiplyScalar(1/len));a.scale.set(1,len,1);
      m.gloves[k].position.copy(_h1);
    }
  }
  function updateKart(m,c,D,onboard){
    m.head.visible=!onboard;
    // the steering wheel turns about twice the front wheel angle; drivers lean out against the corner load
    m.wheel.rotation.z=-c.steer*2.6;
    m.lean+=(clamp(-c.ay*.018,-.2,.2)-m.lean)*.2;
    m.upper.rotation.z=m.lean;m.head.rotation.z=-m.lean*.5;m.head.rotation.y=clamp(c.steer*1.4,-.3,.3);
    m.b.rotation.z=clamp(c.ay*.0016,-.02,.02);m.b.rotation.x=clamp(-c.ax*.001,-.012,.012);
    poseArms(m);
    // the front fairing slides back on its mounts after a nose-to-tail touch
    m.body.position.z+=(NOSE[2]-(c.fairing?.045:0)-m.body.position.z)*.3;
    m.body.visible=!(D.lost.fwL||D.lost.fwR);
    for(let k=0;k<4;k++){
      const pv=m.pivots[k], s=D.susp[k];
      pv.visible=!D.off[k];
      pv.rotation.y=k<2?c.steer:0;pv.rotation.z=(k%2?-1:1)*s*.2;
      m.wheels[k].rotation.x=c.wa[k];
    }
  }
