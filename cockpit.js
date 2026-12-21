  // Formula steering assembly. The car faces +Z. Work in millimetres looking
  // at the wheel from the driver's seat, then turn the assembly towards them.
  // Only build the detailed kit once, on the first Formula onboard.
  const simpleWheel=merge([B(.224,.128,.044,0,.004,0), ...[-1,1].flatMap(s=>[
    B(.043,.162,.062,s*.131,0,0,0,0,-s*.06),B(.07,.028,.036,s*.1,-.061,0)])]);
  let wheelKit;
  function makeControls(c,wheel,body,mk,mirrors) {
    const simple=mk(simpleWheel,MC.carbon,wheel,false);
    if(!c.player)return null;
    const hands=new CarGroup();
    hands.rotation.y=Math.PI; hands.scale.setScalar(.00094); hands.visible=false;
    wheel.add(hands);
    return {hands,simple,body,mk,mirrors,arms:null};
  }

  function buildWheelKit() {
    const carbon=[],buttons=[],grips=[],patches=[];
    const black=0x161a22, white=0xf4f4ef, grey=0x666d79;
    const colours=(geo,rgb)=>tint(geo,L(rgb).toArray());
    const push=(geo,rgb)=>buttons.push(colours(geo,rgb));
    const puck=(x,y,z,r,h,n=12)=>put(new THREE.CylinderGeometry(r,r,h,n),x,y,z,Math.PI/2);
    const profile=(points,depth,z,bevel)=>{
      const shape=new THREE.Shape(points.map(v=>new THREE.Vector2(...v)));
      return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelSize:bevel,
        bevelThickness:bevel,bevelSegments:1}).translate(0,0,z);
    };
    const rim=[[0,79],[79,79],[106,75],[130,66],[131,52],[111,40],[106,-33],
      [128,-49],[128,-64],[93,-69],[68,-85],[0,-85]];
    const outline=[...rim,...rim.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
    carbon.push(profile(outline,27,-15,3),puck(0,0,-28,37,30,18));
    const front=new THREE.ShapeGeometry(new THREE.Shape(outline.map(p=>new THREE.Vector2(...p)))).translate(0,0,15.4);
    wrapPanel(front,320,180,(x,y)=>[x+160,90-y]);

    // A single static face texture for the weave, recessed bezels, dial scales
    // and legends. Button caps, rotary knobs and shifters have real depth.
    const face=draw(1024,512,g=>{
      g.scale(1024/320,512/180);g.translate(160,90);
      g.fillStyle='#14171c';g.fillRect(-160,-90,320,180);
      for(let j=-90;j<91;j+=2)for(let i=-160;i<=160;i+=2) {
        g.fillStyle=(i+j)%4?'#20242a':'#30333a';
        g.fillRect(i,j,1.8,1.5);
      }
      const shade=g.createLinearGradient(0,-85,0,85);
      shade.addColorStop(0,'#8196ab36');shade.addColorStop(.43,'#080c1133');shade.addColorStop(1,'#04060bc9');
      g.fillStyle=shade;g.fillRect(-160,-90,320,180);
      function disk(x,y,r,color) {
        g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
      }
      function legend(str,x,y,size=5.8,colour='#edf2f5'){
        g.textAlign='center';g.textBaseline='middle';g.font='bold '+size+'px Arial,sans-serif';
        g.fillStyle=colour;g.fillText(str,x,y);
      }
      const frame=(x,y,w,h,r,c)=>{
        g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
      };
      frame(-79,-73,158,108,8,'#525762');frame(-78,-72,156,108,8,'#0a0c10');
      frame(-75,-70,150,103,6,'#020407');
      for(const s of [-1,1]){
        const layout=s<0?
          [[95,-58,0xff334d,'N'],[92,-31,0x38cced,'RAD'],[91,-4,0xffda29,'PIT'],[90,23,0x97f054,'+1']]:
          [[95,-58,0xfed02c,JR?'DRS':'OT'],[92,-31,0x55f79e,'OK'],[91,-4,0xbb83ff,'PL'],[90,23,0xff473e,'−1']];
        for(const [a,y,col,txt] of layout) {
          const x=a*s;
          disk(x,y,10.1,'#050506');disk(x,y,9.3,'#707785');disk(x,y,8.3,'#101219');
          disk(x,y,7.3,css(col));
          push(put(new THREE.CylinderGeometry(5.4,6.7,4.8,12),x,-y,18,Math.PI/2),col);
          push(B(4,.72,.3,x,-y+3.6,20.5),0xfff7d9);
          legend(txt,x,y+13);
        }
        for(const [x,y] of [[71,-68],[71,29],[104,49],[76,59],[25,73],[111,-59]]){
          disk(x*s,y,2.7,'#040609');disk(x*s,y,1.95,'#aeb7c2');disk(x*s,y,1,'#131821');
        }
        frame(99*s-5,37,10,19,2,'#090c0e');
        for(let k=0;k<8;k++) {
          g.fillStyle=k===4?'white':'#677586';g.fillRect(99*s-4,38+k*2.2,8,1.2);
        }
        legend(s<0?'−  BB  +':'− DIF +',s*92,61,4.6);
      }
      const dials=JR?['CLUTCH','MULTI','MAP']:['ENTRY','STRAT','ERS'];
      for(let i=0;i<3;i++){
        const x=(i-1)*50,y=55,colour=['#42ddff','#f9db2d','#f97345'][i],ang=[-.73,.53,.98][i];
        disk(x,y,19.8,'#090c10');disk(x,y,18.8,'#393e49');disk(x,y,18.1,'#101116');
        for(let j=0;j<12;j++) {
          const a=j*Math.PI/6;
          g.save();g.translate(x,y);g.rotate(a);g.fillStyle=j<4?colour:'#e0e4e9';
          g.fillRect(-.95,-19,1.9,2.6);g.restore();
          legend(j+1,x+14.4*Math.sin(a),y-14.4*Math.cos(a),4.35);
        }
        disk(x,y,11.8,colour);disk(x,y,10.3,'#080a0c');
        push(puck(x,-y,18,9.6,5),[0x177ead,0xd5a921,0xd84b2b][i]);
        push(B(6,19,5,x,-y,22,0,0,ang),black);
        push(B(2.6,6,1,x-6*Math.sin(ang),-y+6*Math.cos(ang),25,0,0,ang),white);
        legend(dials[i],x,78.1,5.5);
      }
      legend('S L I P S T R E A M',0,-75.3,4.6);
    });
    face.wrapS=face.wrapT=THREE.ClampToEdgeWrapping;
    const faceMat=new THREE.MeshBasicMaterial({map:face,toneMapped:false});

    for(const s of [-1,1]){
      carbon.push(profile([[s*64,41],[s*121,56],[s*127,43],[s*114,6],[s*64,5]],5,-46,1.4),
        profile([[s*62,-14],[s*111,-12],[s*116,-45],[s*82,-56],[s*63,-48]],4,-48,1.4));
      grips.push(pipe([[118*s,58,0],[132*s,48,-1],[139*s,21,0],[135*s,-24,0],[129*s,-49,1],[113*s,-56,0]],15,10));
      push(puck(114*s,54,16,8.6,5),black);
      push(puck(114*s,54,19,6.5,3),s<0?0x74caff:0xff5566);
      push(B(2.1,9,1.1,114*s,54,21,0,0,.48*s),white);
    }


    // The knuckles follow the grip. The thumb folds across its inner edge,
    // leaving the shift paddle and the column of buttons accessible.
    const cloth=[],thread=(path,r,segments)=>new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(path.map(p=>new V3(...p))),segments,r,5);
    for(const s of [-1,1]){
      const glove=(rows,colour,n=10)=>cloth.push(colours(shell(rows.map(([z,y,w,h,x])=>
        [z,y,w,h,x*s]),n,2.35),colour));
      glove([[-29,7,30,69,145],[-13,5,45,84,156],[8,1,53,91,159],[27,-4,64,91,159],
        [46,-15,64,77,161],[65,-24,64,66,164],[85,-32,63,65,165]],black);
      // Padded fingers wrapping the back of the wheel.
      for(let k=0;k<4;k++){
        const y=36-20*k;
        glove([[-42,y,18,12,123],[-34,y,46,19,134],[-21,y,46,21,148],
          [-6,y-2,28,21,166],[9,y-5,23,17,172]],k%2?0x2b3039:0x343946,7);
      }
      glove([[1,7,11,75,181],[16,5,16,78,181],[33,-3,29,74,176],[51,-16,37,67,173],
        [67,-26,39,50,171],[81,-32,33,36,169]],white);
      glove([[10,25,20,31,121],[17,22,30,35,122],[30,11,37,43,128],
        [48,-5,39,44,139],[62,-19,35,38,151]],0x292e35);
      glove([[8,32,15,14,119],[17,33,25,21,118],[30,24,25,20,120],
        [42,14,20,17,128],[52,6,13,11,136],[57,2,2,2,140]],white);
      glove([[9,30,15,12,117],[14,32,24,20,117],[21,28,26,22,117]],0xd7dce0);
      const stitch=(path,r,col,n=8)=>cloth.push(colours(thread(path.map(([x,y,z])=>[x*s,y,z]),r,n),col));
      stitch([[144,39,16],[149,34,31],[155,19,50],[155,7,69],[154,-2,81]],1.25,grey);
      stitch([[108,23,17],[110,14,29],[119,-2,45],[135,-17,58]],1.15,0x9fa5af,6);
      for(let k=0;k<3;k++){
        const y=32-k*16;
        stitch([[182,y,-7],[190,y-3,14],[190,y-5,28],[185,y-9,42]],1.2,0x434955,5);
      }
      patches.push(thread([[145*s,39,11],[147*s,37,30],[157*s,20,52],[164*s,4,75]],3.6,9));
      // Gauntlet, cuff stripe and an embroidered pair of chevrons.
      glove([[66,-26,67,68,164],[73,-28,73,75,165],[99,-39,76,72,169]],0x191d24);
      patches.push(shell([[74,-28,75,78,165*s],[80,-31,76,78,166*s]],12));
      glove([[92,-36,77,76,167],[97,-38,78,76,168]],0xe3e6ec);
      for(const offset of [0,8]){
        stitch([[149,4-offset,77+offset],[165,11-offset,80+offset],[182,0-offset,82+offset]],1.8,white,4);
      }
    }
    // The elbow stays in the tub, while the wrist rotates with the wheel.
    const arm=shell([[0,0,.097,.114],[.25,0,.1,.108],[.59,0,.083,.082],[.68,0,.088,.085],
      [.72,0,.082,.081],[.81,0,.084,.078],[.89,0,.072,.069],[1,0,.056,.059]],12);
    // Pack the suit fabric in the unused right margin of the face texture.
    wrapPanel(arm,1024,512,(x,y,z,u,v)=>[950+70*u,508-502*v]);
    const suit=std({map:face,roughness:.93,metalness:0,envMapIntensity:.4});
    // Batch the fixed parts of the rotating wheel and both hands together.
    // The first vertices are the strips of team-coloured piping.
    const accent=merge(patches);
    const fixed=merge([accent,...buttons,...cloth,...carbon.concat(grips).map(geo=>colours(geo,black))]);
    const piping=accent.attributes.position.count;
    function uniform(c) {
      const col=L(c.acc),a=fixed.attributes.color;
      for(let i=0;i<piping;i++)a.setXYZ(i,col.r,col.g,col.b);
      a.needsUpdate=true;
      const g=face.image.getContext('2d');
      g.save();g.setTransform(1,0,0,1,0,0);
      g.fillStyle=css(c.color);g.fillRect(947,0,77,512);
      g.fillStyle='#191d2a';g.fillRect(969,0,31,512);
      g.fillStyle=css(c.acc);g.fillRect(971,0,5,512);g.fillRect(995,0,3,512);
      g.fillRect(947,84,77,12);g.fillRect(947,103,77,6);
      g.fillStyle='#eceff3';g.fillRect(947,99,77,3);
      for(let y=0;y<512;y+=6){
        g.fillStyle='#ffffff80';g.fillRect(967,y,1,3);g.fillRect(1001,y,1,3);
      }
      g.fillStyle='#fff';g.font='italic 900 14px Arial';g.textAlign='center';
      g.translate(990,205);g.rotate(-Math.PI/2);g.fillText('SLIPSTREAM',0,0,150);
      g.restore();face.needsUpdate=true;
    }
    const textile=std({vertexColors:true,roughness:.65,envMapIntensity:.66});
    const panel=draw(256,160,()=>{});
    panel.generateMipmaps=false;panel.minFilter=THREE.LinearFilter;panel.anisotropy=1;
    panel.wrapS=panel.wrapT=THREE.ClampToEdgeWrapping;
    return {mirrors:makeMirrors(),fixed,front,faceMat,textile,arm,suit,uniform,
      lcd:new THREE.PlaneGeometry(146,97).translate(0,18,16.1),
      display:new THREE.MeshBasicMaterial({map:panel,toneMapped:false}),panel,
      ctx:panel.image.getContext('2d'),last:'',next:0};
  }

  // A small, non-mipmapped LCD is the only live texture on the wheel.
  // Sample the same shift band as the HUD and don't upload unchanged frames.
  function updateWheelDisplay(c,kit) {
    const time=race.clock;
    if(time<kit.next && time>=kit.next-.04 && kit.gear===c.gear && kit.flag===c.flag
       && kit.led===prevLed && kit.aero===c.sm)return;
    kit.led=prevLed;kit.aero=c.sm;
    kit.next=time+.04;kit.gear=c.gear;kit.flag=c.flag;
    const speed=Math.round(Math.abs(c.u)*3.6), rpm=Math.round(c.rpm/10)*10;
    const gear=c.gear===-1?'R':c.hold&&!c.in.thr?'N':c.gear;
    const energy=JR?(c.sm?'OPEN':c.drsZone>=0?'ARM':'OFF'):Math.round(c.ers.soc*100/c.ers.store)+'%';
    const status=c.flag==='red'?'RED FLAG':c.flag==='sc'?'SAFETY CAR':c.flag==='dyellow'?'DOUBLE YELLOW':
      c.flag==='yellow'?'YELLOW':c.pit?.phase?'PIT LANE':'';
    const mode=JR?'DRS':c.ers.otOn?'OT':c.ers.boost?'BOOST':'ERS';
    const bottom=JR?'BB '+Math.round(c.P.bias*100)+'%':SIM.ERS_MODES[c.ers.mode].toUpperCase();
    const key=[speed,rpm,gear,energy,status,mode,bottom,c.sm,prevLed,c.lap].join('|');
    if(key===kit.last)return;
    kit.last=key;
    const g=kit.ctx;
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
    function label(value,x,y,px,col,max) {
      g.font='900 '+px+'px Arial, sans-serif';
      g.fillStyle=col;g.fillText(value,x,y,max);
    }
    const blue='#6bddff',white='#f4f9ff',green='#51fba0',yellow='#ffdb40';
    rect(0,0,256,160,'#050608');
    for(let k=0;k<15;k++){
      const x=23+k*15;
      const color=prevLed===16?'#bf89ff':k>=prevLed?'#283039':k<5?green:k<10?'#ff3441':'#9781ff';
      g.fillStyle=color;g.beginPath();g.arc(x,9,5.7,0,Math.PI*2);g.fill();
      if(k<prevLed)rect(x-2,6,4,3,'#ffffffae');
    }
    const warn=status==='RED FLAG'?'#ff3640':status?yellow:'#27323b';
    for(const x of [1,248])for(const y of [1,10])rect(x,y,7,7,warn);
    rect(0,24,256,136,'#0c151e');rect(86,24,84,104,'#030608');
    g.textAlign='center';g.textBaseline='middle';
    label('KM/H',43,39,16,blue,76);
    label(speed,43,74,39,white,81);
    label(rpm,43,106,21,'#c7d0dc',79);
    label('RPM',43,122,10,'#889fb4',79);
    label(gear,128,84,108,white,81);
    label(mode,213,39,16,JR?green:yellow,76);
    label(energy,213,74,JR?29:34,JR&&c.sm?green:white,80);
    label('LAP '+Math.max(1,c.lap),213,112,18,blue,76);
    rect(0,129,256,31,status?warn:'#172936');
    if(status)label(status,128,146,22,'#060709',246);
    else {
      label(bottom,62,146,19,white,119);
      const aero=JR?'DRS '+energy:c.sm?'STRAIGHT':'CORNER';
      rect(125,130,131,30,c.sm?'#52efac':'#29415b');
      label(aero,190,146,18,c.sm?'#061919':white,124);
    }
    kit.panel.needsUpdate=true;
  }
  // One strip for both convex mirrors. Project the road edges and the cars
  // behind onto it, with a cheaper silhouette than the main perspective pass.
  function makeMirrors() {
    const map=draw(512,64,()=>{}), g=map.image.getContext('2d');
    map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
    map.generateMipmaps=false; map.minFilter=THREE.LinearFilter; map.anisotropy=1;
    const mat=new THREE.MeshBasicMaterial({map,toneMapped:false});
    const sky=g.createLinearGradient(0,0,0,64);
    sky.addColorStop(0,NIGHT?'#090e20':'#7ea4c7');sky.addColorStop(.34,NIGHT?'#253657':'#e3e7ea');
    sky.addColorStop(.35,NIGHT?'#414351':STREET?'#969da7':TH.ground==='sand'?'#c3ad84':'#657746');
    sky.addColorStop(1,'#434656');
    let last=-1;
    const traffic=[];
    function update(c,force) {
      const time=race.clock;
      if(!force&&time>=last&&time-last<(Q===QUAL.low||perf.level>=3?.1:.066))return;
      last=time;
      const sn=Math.sin(c.h),cs=Math.cos(c.h);
      traffic.length=0;
      for(const other of race.cars) {
        if(other===c||other.gone)continue;
        const dx=other.x-c.x,dz=other.z-c.z, depth=.65-sn*dx-cs*dz;
        const gap=(c.s-other.s+T.len)%T.len;
        if(depth<1.5||depth>105||gap>depth*1.6+4)continue;
        traffic.push({other,depth,x:cs*dx-sn*dz});
      }
      traffic.sort((a,b)=>b.depth-a.depth);
      const poly=(a,b,d,e,y,h,col)=>{
        g.fillStyle=col;g.beginPath();g.moveTo(a,y);g.lineTo(b,y);g.lineTo(d,h);g.lineTo(e,h);g.fill();
      };
      for(const side of [1,-1]){
        g.save();g.translate(side>0?0:256,0);
        g.beginPath();g.rect(0,0,256,64);g.clip();
        g.fillStyle=sky;g.fillRect(0,0,256,64);
        const mid=128+side*53;
        // The drawing is already reversed so a car on the left appears left.
        let prev=null;
        for(let d=104;d>1.8;d*=.8) {
          const p=atS(c.s-d,0,0),dx=p[0]-c.x,dz=p[2]-c.z;
          const depth=.65-sn*dx-cs*dz;
          if(depth<1.3||depth<.65*d){prev=null;continue;}
          const scale=179/depth, x=mid-(cs*dx-sn*dz-side*.62)*scale;
          const y=21+(.83+T.y[c.idx]-p[1])*scale;
          const l=x-W*scale,r=x+W*scale;
          if(prev){
            poly(prev.l,prev.r,r,l,prev.y,y+.8,NIGHT?'#4c5365':'#686b74');
            for(const k of [-1,1]){
              const edge=k===1?r:l,far=k===1?prev.r:prev.l;
              poly(far,far+k*prev.scale*.16,edge+k*scale*.16,edge,prev.y,y,'#dce2e4');
              const a=far+k*prev.scale*3,b=edge+k*scale*3;
              const wall=(low,high,col)=>{
                g.fillStyle=col;g.beginPath();
                g.moveTo(a-k,prev.y-prev.scale*low);g.lineTo(a-k,prev.y-prev.scale*high);
                g.lineTo(b,y-scale*high);g.lineTo(b,y-scale*low);g.fill();
              };
              wall(0,STREET?3.4:2.4,STREET?'#627387':'#40583f');
              wall(0,1,STREET?'#c34c50':'#287495');wall(.9,1.03,'#c2cbd3');
            }
          }
          prev={l,r,y,scale};
        }
        for(const v of traffic){
          const scale=179/v.depth,x=mid-(v.x-side*.62)*scale;
          if(x<-scale||x>256+scale)continue;
          const o=v.other,paint=css(o.color),stripe=css(o.acc);
          g.save();g.translate(x,21+(.83+T.y[c.idx]-T.y[o.idx])*scale);g.scale(scale,scale);
          g.fillStyle='#12141d';g.fillRect(-1,-.12,2,.17);
          g.fillRect(-.54,-1.08,1.08,.21);
          g.fillStyle=paint;g.fillRect(-.53,-1.08,1.06,.12);
          g.fillRect(-.78,-.64,1.56,.45);g.fillRect(-.26,-.91,.52,.42);
          g.fillStyle='#101722';g.fillRect(-.18,-.91,.36,.17);
          for(const k of [-1,1]){
            g.fillRect(k*.78-.19,-.72,.38,.72);
            g.fillRect(k*.42-.22,-.58,.44,.24);
          }
          poly(-.23,.23,.1,-.1,-.76,-.09,paint);
          g.fillStyle=stripe;g.fillRect(-.98,-.21,1.96,.09);g.fillRect(-.06,-.73,.12,.53);
          g.restore();
        }
        g.fillStyle='#81a5cb26';g.fillRect(0,0,256,64);
        if(c.water>.04){
          g.globalAlpha=.44*c.water;g.fillStyle=NIGHT?'#233147':'#899cae';g.fillRect(0,0,256,64);
          g.globalAlpha=1;
        }
        g.fillStyle='#ffffff3d';g.fillRect(0,0,256,2);g.restore();
      }
      map.needsUpdate=true;
    }
    return {mat,update};
  }

  const wrist=new V3(), armAxis=new V3(0,0,1);
  function poseControls(m,c,onboard) {
    // Local +X points left. A left steer has to lift the right grip.
    m.wheel.rotation.z=-2.32*Math.tanh(c.steer*3.45);
    const ctl=m.controls;
    if(!ctl)return;
    const {hands,simple}=ctl;
    simple.visible=!onboard;
    hands.visible=!!onboard;
    if(!onboard){
      if(ctl.arms && ctl.mirrors.material!==MC.glass){
        for(const a of ctl.arms)a.visible=false;
        ctl.mirrors.material=MC.glass;
      }
      return;
    }
    const kit=wheelKit||(wheelKit=buildWheelKit());
    if(!ctl.arms){
      const {mk,body}=ctl;
      for(const [geo,mat] of [[kit.fixed,kit.textile],[kit.front,kit.faceMat],[kit.lcd,kit.display]]){
        const part=mk(geo,mat,hands,false);part.receiveShadow=false;
      }
      kit.uniform(c);
      ctl.arms=[-1,1].map(s=>{
        const arm=mk(kit.arm,kit.suit,body,false);
        arm.position.set(s*.204,.551,-.04);arm.receiveShadow=false;
        return arm;
      });
      kit.last='';kit.next=0;
    }
    for(let i=0;i<2;i++){
      const arm=ctl.arms[i],s=i?1:-1;
      arm.visible=true;
      wrist.set(s*.155,-.03,-.074).applyQuaternion(m.wheel.quaternion).add(m.wheel.position).sub(arm.position);
      arm.scale.z=wrist.length();
      arm.quaternion.setFromUnitVectors(armAxis,wrist.normalize());
    }
    kit.mirrors.update(c,ctl.mirrors.material!==kit.mirrors.mat);
    ctl.mirrors.material=kit.mirrors.mat;
    updateWheelDisplay(c,kit);
  }

