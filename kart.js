  // ---------- Karts: tubular chassis, CIK bodywork, 125cc two-stroke and a seated driver ----------
  // Kart space: x across (the driver's left is +x), y up from the ground, z forward. The origin sits under the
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
    foam:std({color:L(0x17191d),roughness:.92,envMapIntensity:.25}),
    tank:std({color:L(0xe9e6dc),roughness:.35,transparent:true,opacity:.86}),
    rad:std({color:L(0x2a2e33),roughness:.7,metalness:.4}),
    chain:std({color:L(0x3b3d42),roughness:.45,metalness:.8}),
    seat:std({color:L(0x15171b),roughness:.3,metalness:.12,envMapIntensity:.6})
  };
  // a tapered tube between two points
  function seg(a,b,r0,r1=r0,n=8){
    const d=new V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=d.length(), g=new THREE.CylinderGeometry(r1,r0,len,n,1);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),d.normalize())));
    g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return g;
  }
  const tubes=(pts,r)=>{const out=[];for(let i=0;i<pts.length-1;i++)out.push(seg(pts[i],pts[i+1],r),put(new THREE.SphereGeometry(r,8,6),...pts[i+1]));return out;};
  const mirror=p=>[-p[0],p[1],p[2]];
  // A smooth run through rows of numbers (positions, widths, anything), n steps long.
  function spline(rows,n){
    const K=rows.length-1;
    return Array.from({length:n+1},(_,i)=>{
      const t=i/n*K,k=Math.min(K-1,Math.floor(t)),f=t-k,a=rows[Math.max(0,k-1)],b=rows[k],c=rows[k+1],d=rows[Math.min(K,k+2)];
      return b.map((v,j)=>v+.5*f*(c[j]-a[j]+f*(2*a[j]-5*v+4*c[j]-d[j]+f*(3*(v-c[j])+d[j]-a[j]))));
    });
  }
  // Stretch a closed skin over a row of rings with the same number of points each. The faces always look outwards, whichever
  // way the rings run, and the seam shades smoothly. u runs around a ring, v along the row. A row that ends where it began
  // (`closed`) needs no caps.
  function hull(rings,closed){
    const M=rings[0].length,R=rings.length,pos=[],uv=[],idx=[];
    rings.forEach((r,i)=>{for(let k=0;k<=M;k++){pos.push(...r[k%M]);uv.push(k/M,i/(R-1));}});
    for(let i=0;i<R-1;i++)for(let k=0;k<M;k++){const a=i*(M+1)+k,b=a+M+1;idx.push(a,b,a+1,a+1,b,b+1);}
    if(!closed)for(const i of [0,R-1]){
      const c=pos.length/3;pos.push(...[0,1,2].map(j=>rings[i].reduce((t,q)=>t+q[j],0)/M));uv.push(.5,i?1:0);
      for(let k=0;k<M;k++){const a=i*(M+1)+k;i?idx.push(c,a+1,a):idx.push(c,a,a+1);}
    }
    let volume=0;const at=i=>new V3(pos[i*3],pos[i*3+1],pos[i*3+2]);
    for(let i=0;i<idx.length;i+=3)volume+=at(idx[i]).dot(at(idx[i+1]).cross(at(idx[i+2])));
    if(volume<0)for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const n=g.attributes.normal,a=new V3(),b=new V3();
    for(let i=0;i<R;i++){const j=i*(M+1);a.fromBufferAttribute(n,j).add(b.fromBufferAttribute(n,j+M)).normalize();n.setXYZ(j,a.x,a.y,a.z);n.setXYZ(j+M,a.x,a.y,a.z);}
    if(closed)for(let k=0;k<=M;k++){const j=(R-1)*(M+1)+k;a.fromBufferAttribute(n,k).add(b.fromBufferAttribute(n,j)).normalize();n.setXYZ(k,a.x,a.y,a.z);n.setXYZ(j,a.x,a.y,a.z);}
    return g;
  }
  // Points round a rounded box: fn gets the across and up fractions (-1 to 1).
  const loop=(M,e,fn)=>Array.from({length:M},(_,k)=>{
    const t=k/M*Math.PI*2,c=Math.cos(t),q=Math.sin(t);
    return fn(Math.sign(c)*Math.abs(c)**(2/e),Math.sign(q)*Math.abs(q)**(2/e),t);
  });
  // A limb along rows of [x, y, z, half width, half depth]. Half width lies along `side`; `fold` creases the cloth.
  function limb(rows,n=14,M=12,side=[1,0,0],fold){
    const line=spline(rows,n),ax=new V3(...side),T=new V3(),A=new V3(),U=new V3();
    return hull(line.map((q,i)=>{
      const f=line[Math.max(0,i-1)],b=line[Math.min(n,i+1)];
      T.set(b[0]-f[0],b[1]-f[1],b[2]-f[2]).normalize();U.crossVectors(T,ax).normalize();A.crossVectors(U,T).normalize();
      return loop(M,2.15,(c,d,t)=>{
        const k=1+(fold?fold(i/n,t):0),x=c*q[3]*k,y=d*q[4]*k;
        return [q[0]+A.x*x+U.x*y,q[1]+A.y*x+U.y*y,q[2]+A.z*x+U.z*y];
      });
    }));
  }
  // The same part for the other side of the kart.
  function opposite(geo){
    const g=(geo.index?geo.toNonIndexed():geo.clone()).scale(-1,1,1);
    for(const [k,n] of [['position',3],['normal',3],['uv',2]]){
      const a=g.attributes[k].array;
      for(let i=0;i<a.length;i+=3*n)for(let j=0;j<n;j++)[a[i+n+j],a[i+2*n+j]]=[a[i+2*n+j],a[i+n+j]];
    }
    return g;
  }
  // UVs of a body part, mapped into a rectangle of the suit texture (512 x 256): v runs down the rectangle
  const suitUV=(geo,x0,x1,y0,y1)=>wrapPanel(geo,512,256,(x,y,z,u,v)=>[x0+u*(x1-x0),y0+v*(y1-y0)]);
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
      chrome.push(...tubes([[.33,.06,.38],[.55,.085,.28],[.57,.09,-.2],[.43,.065,-.28]].map(m),.011));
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
    chrome.push(put(new THREE.CylinderGeometry(.1,.1,.012,28),.22,.14,-.44,0,0,Math.PI/2));
    black.push(B(.05,.07,.06,.22,.2,-.37),B(.045,.05,.04,.22,.07,-.36));
    chain.push(put(new THREE.CylinderGeometry(.085,.085,.008,30),-.24,.14,-.44,0,0,Math.PI/2));
    chain.push(seg([-.25,.225,-.44],[-.28,.2,-.27],.006,.006,4),seg([-.25,.055,-.44],[-.28,.12,-.26],.006,.006,4));
    // steering column, pedals, fuel tank between the legs
    chrome.push(seg([0,.1,.64],[0,.39,.29],.011));
    alu.push(B(.07,.1,.014,-.118,.155,.79,-.45),B(.07,.1,.014,.118,.155,.79,-.45));
    tank.push(shell([[.62,.12,.15,.12],[.52,.14,.2,.16],[.38,.13,.17,.13]],14,3));
    black.push(put(new THREE.CylinderGeometry(.022,.022,.02,10),0,.225,.52));
    // engine on the driver's right: crankcase, water-cooled barrel and head, clutch drum, carburettor and intake silencer
    alu.push(B(.15,.17,.19,-.38,.17,-.3),put(new THREE.CylinderGeometry(.062,.068,.05,18),-.38,.272,-.292,-.18),
      put(new THREE.CylinderGeometry(.075,.075,.05,20),-.29,.18,-.27,0,0,Math.PI/2));
    alu.push(put(new THREE.CylinderGeometry(.062,.062,.1,18),-.38,.34,-.305,-.18));
    for(let i=0;i<7;i++)alu.push(put(new THREE.CylinderGeometry(.071,.071,.0065,18),-.38,.300+i*.0135,-.298-i*.0025,-.18));
    alu.push(put(new THREE.CylinderGeometry(.055,.072,.045,18),-.38,.415,-.32,-.18));
    black.push(put(new THREE.CylinderGeometry(.014,.014,.05,8),-.38,.455,-.328,-.18));
    const airbox=spline([[.09,.12,.05,.045],[.08,.17,.075,.07],[-.02,.19,.095,.088],[-.12,.19,.085,.075],[-.135,.19,.05,.045]],10);
    black.push(put(new THREE.CylinderGeometry(.03,.03,.07,10),-.38,.24,-.17,Math.PI/2),
      hull(airbox.map(([z,y,w,h])=>loop(16,3.6,(c,d)=>[-.4+c*w,y+d*h,z]))));
    for(const z of [.03,.0])black.push(put(new THREE.CylinderGeometry(.02,.02,.06,10),-.4,.275,z));
    chain.push(seg([-.38,.44,-.33],[-.16,.49,-.24],.011),seg([-.16,.49,-.24],[.3,.40,-.18],.011));
    // exhaust: expansion chamber round behind the seat, silencer can on the left pointing back
    chrome.push(pipe([[-.38,.33,-.38],[-.36,.29,-.5],[-.22,.25,-.6],[0,.235,-.625],[.2,.23,-.6],[.34,.23,-.52]],.042,28));
    chrome.push(put(new THREE.CylinderGeometry(.036,.042,.06,16),-.38,.33,-.37,Math.PI/2));
    black.push(put(new THREE.CylinderGeometry(.052,.052,.24,18),.36,.24,-.6,Math.PI/2+.3,0,0));
    // radiator on the left of the seat, with its hoses
    rad.push(B(.04,.3,.24,.37,.36,-.14));
    alu.push(B(.05,.02,.26,.37,.52,-.14),B(.05,.02,.26,.37,.205,-.14),B(.05,.32,.02,.37,.36,-.015),B(.05,.32,.02,.37,.36,-.265));
    // seat: an open fibreglass bucket, its sides rising round the driver's hips
    const seat=hull(spline([[.10,.135,.13,.012],[.03,.095,.17,.05],[-.10,.066,.185,.10],[-.24,.062,.19,.15],[-.345,.12,.19,.17],[-.40,.25,.19,.15],[-.432,.38,.18,.10],[-.452,.46,.15,.05],[-.458,.485,.11,.03]],26).map(([z,y,w,rise],i,all)=>{
      const f=all[Math.max(0,i-1)],b=all[Math.min(all.length-1,i+1)],l=Math.hypot(b[0]-f[0],b[1]-f[1]),nz=-(f[1]-b[1])/l,ny=(f[0]-b[0])/l;
      const inner=[],outer=[];
      for(let k=0;k<=12;k++){
        const t=k/6-1,up=rise*Math.abs(t)**3.4,x=w*Math.sin(t*1.45)/Math.sin(1.45)*(1+.12*Math.abs(t)**4);
        inner.push([x,y+ny*(up+.011),z+nz*(up+.011)]);outer.push([x*1.045,y+ny*up,z+nz*up]);
      }
      return [...inner,...outer.reverse()];
    }));
    // Bodywork. Each panel is projected onto its own rectangle of the kart sheet (liveries.js).
    const {pod:RP,nose:RN,rear:RR,panel:RF,plate:RB,dark:RD}=LIVERIES.kartSheet,W=1024,H=512,body=[];
    const inside=([x,y,w,h],u,v)=>[x+1+clamp(u,0,1)*(w-2),y+1+clamp(v,0,1)*(h-2)];
    // nose fairing: one moulding that sweeps back towards the front wheels, standing on a black lip
    const across=(n,half,fn)=>Array.from({length:n+1},(_,i)=>{const t=Math.sin((i/n-.5)*Math.PI)*.35+(i/n*2-1)*.65;return fn(t*half,Math.min(1,Math.abs(t)));});
    const noseAt=a=>({front:1.035-.15*a**2.4,depth:.215-.05*a*a,top:.205-.045*a*a,low:.052});
    const round=a=>Math.max(.12,Math.sqrt(1-a**7));
    const noseCone=wrapPanel(hull(across(22,.6,(x,a)=>{
      const {front,depth,top,low}=noseAt(a),k=round(a);
      return loop(18,2.9,(c,d)=>{const y=(top+low)/2+d*(top-low)/2*k;return [x,y,front-depth/2+c*depth/2*k-(y-low)*.32];});
    })),W,H,(x,y,z)=>{
      const {front,depth,top,low}=noseAt(Math.min(1,Math.abs(x)/.6)),drop=clamp((top-y)/(top-low),0,1),back=clamp((front-(top-low)*.32-z)/depth,0,1);
      return inside(RN,.5+x/1.2,.42*(1-back)+.58*drop);
    });
    const lip=wrapPanel(hull(across(16,.585,(x,a)=>{
      const {front}=noseAt(a),k=round(a);return loop(6,3,(c,d)=>[x,.044+d*.011,front-.085+c*.115*k]);
    })),W,H,()=>inside(RD,.5,.5));
    // front panel: a bowed shield behind the steering column, widest at the number plate
    const shield=spline([[.205,.602,.095],[.24,.585,.125],[.34,.535,.156],[.43,.487,.152],[.475,.462,.128],[.485,.455,.105]],12);
    const bow=(x,z)=>z-1.5*x*x;
    body.push(wrapPanel(hull(shield.map(([y,z,w],i)=>loop(24,5,(c,d)=>[c*w,y+d*.004,bow(c*w,z)+d*(i===0||i===12?.004:.011)]))),W,H,(x,y)=>inside(RF,.5+x/.32,(.49-y)/.29)));
    // sidepods between the wheels
    const podRows=spline([[.425,.085,.02,.022,.50],[.41,.10,.05,.05,.505],[.35,.125,.085,.085,.52],[.18,.143,.108,.103,.532],[0,.148,.112,.105,.538],[-.16,.15,.112,.105,.54],[-.255,.148,.095,.098,.535],[-.275,.145,.06,.07,.53]],14);
    for(const s of [-1,1]){
      const geo=hull(podRows.map(([z,y,w,h,x])=>loop(18,3.8,(c,d)=>[s*(x+c*w-.045*(d+1)*w/.11),y+d*h,z])));
      body.push(wrapPanel(geo,W,H,(x,y,z)=>{
        const r=podRows.reduce((a,b)=>Math.abs(a[0]-z)<Math.abs(b[0]-z)?a:b),drop=clamp((r[1]+r[3]-y)/(2*r[3]),0,1);
        const inward=clamp((r[4]+r[2]-.09*r[2]/.11-Math.abs(x))/(1.5*r[2]),0,1);
        return inside(RP[s>0?0:1],(.425-z)/.7,.36*(1-inward)+(inward>.98?.3:.64)*drop);
      }));
    }
    // rear bumper: two bulbous ends joined by a slim bar
    const tailAt=a=>{const t=clamp((a*.7-.2)/.2,0,1),k=t*t*(3-2*t);return {y:.15+.018*k,h:.062+.056*k,d:.05+.05*k,z:-.745+.03*k};};
    const bumper=hull(across(30,.7,(x,a)=>{const {y,h,d,z}=tailAt(a),k=round(a);return loop(16,3.4,(c,q)=>[x,y+q*h*k,z+c*d*k]);}));
    body.push(wrapPanel(bumper,W,H,(x,y,z)=>{
      const q=tailAt(Math.min(1,Math.abs(x)/.7)),drop=clamp((q.y+q.h-y)/(2*q.h),0,1),in_=clamp((z-q.z+q.d)/(2*q.d),0,1);
      return inside(RR,.5-x/1.4,.3*(1-in_)+.7*drop);
    }));
    // seat-back plate
    const back=new THREE.PlaneGeometry(.22,.092);back.rotateY(Math.PI);
    wrapPanel(back,W,H,(x,y)=>inside(RB,.5-x/.22,.5-y/.092));body.push(put(back,0,.375,-.462,-.17));
    // number plate decals: front panel, both sidepod tails, the middle of the rear bumper
    const plates=[];
    const pl=(w,h,x,y,z,ry)=>{const g=new THREE.PlaneGeometry(w,h);g.rotateY(ry||0);g.translate(x,y,z);plates.push(g);};
    {
      const g=new THREE.PlaneGeometry(.22,.11,10,4),q=g.attributes.position;
      for(let i=0;i<q.count;i++){const x=q.getX(i),y=.385+q.getY(i)*.9,z=.535-(y-.34)*.533;q.setXYZ(i,x,y,bow(x,z)+.0135);}
      g.computeVertexNormals();plates.push(g);
    }
    for(const s of [-1,1])pl(.105,.0525,s*.6105,.155,-.165,s*Math.PI/2);
    pl(.2,.1,0,.15,-.7985,Math.PI);
    // steering wheel: alloy spokes, padded rim, a lap timer on the hub
    const sw=[put(new THREE.TorusGeometry(.15,.016,8,36),0,0,0)];
    for(const a of [0,2.2,-2.2])sw.push(seg([0,0,0],[Math.sin(a)*.145,Math.cos(a)*-.145,0],.008,.008,5));
    const swHub=[B(.11,.06,.035,0,.02,-.012),put(new THREE.CylinderGeometry(.03,.03,.03,14),0,0,-.01,Math.PI/2)];
    // ---- The driver. Legs forward to the pedals, back against the seat, hands at a quarter to three.
    const legs=[];
    const crease=(at,wide,deep)=>(f,t)=>-deep*Math.exp(-(((f-at)/wide)**2))*Math.max(0,Math.sin((f-at)*95))*(.6+.4*Math.cos(t*2+1));
    for(const s of [-1,1]){
      legs.push(suitUV(limb([[.078,.15,-.21,.085,.078],[.1,.19,-.1,.086,.082],[.128,.262,.04,.077,.073],[.15,.322,.155,.065,.062],[.158,.338,.215,.061,.06],
        [.156,.318,.27,.058,.058],[.15,.262,.36,.058,.06],[.14,.195,.47,.049,.051],[.131,.15,.552,.044,.044],[.129,.14,.575,.049,.048],[.128,.132,.592,.045,.044]].map(q=>[q[0]*s,...q.slice(1)]),
        26,12,[s,0,0],(f,t)=>crease(.42,.06,.09)(f,t)+crease(.86,.07,.07)(f,t)+crease(.1,.08,.05)(f,t)),384,448,0,256));
      // boots: a close ankle, a flat sole and a rounded toe on the pedal
      const x=.127*s,shoe=[[-.056,.03,.02,.022],[-.05,.034,.029,.036],[-.02,.04,.034,.05],[.02,.042,.034,.05],[.06,.032,.038,.037],[.1,.024,.042,.027],[.135,.018,.038,.021],[.158,.014,.024,.014]];
      const foot=(rows,low)=>hull(spline(rows,16).map(([z,y,w,h])=>loop(14,2.6,(c,d)=>[x+c*w,low??(y+d*h),z]))).rotateX(-.42).translate(0,.074,.632);
      legs.push(wrapPanel(foot(shoe),512,256,(a,b,c)=>[480+(a-x)/.05*28,clamp(4+(c-.56)/.24*112,4,118)]));
      const sole=spline(shoe,16).map(([z,,w])=>loop(14,3,(c,d)=>[x+c*(w+.004),d*.006+.002,z*1.02]));
      legs.push(wrapPanel(hull(sole).rotateX(-.42).translate(0,.074,.632),512,256,()=>[480,124]));
      legs.push(wrapPanel(limb([[x,.095,.61,.04,.042],[x,.13,.595,.037,.037],[x,.165,.58,.039,.038]],5,12),512,256,(a,b,c,u)=>[452+u*56,8]));
    }
    // hips, belly, ribcage and shoulders in one skin: [height, centre z, half width, depth in front, depth behind]
    const trunk=spline([[.075,-.2,.1,.06,.07],[.10,-.2,.145,.115,.1],[.16,-.205,.165,.13,.112],[.24,-.222,.158,.122,.105],[.31,-.238,.152,.116,.1],[.39,-.255,.163,.12,.103],[.46,-.267,.178,.118,.105],
      [.515,-.277,.182,.104,.1],[.555,-.285,.158,.082,.088],[.583,-.291,.112,.066,.073],[.602,-.294,.078,.06,.064],[.63,-.296,.07,.056,.06],[.645,-.296,.06,.048,.052]],30);
    const torso=[suitUV(hull(trunk.map(([y,z,a,f,b],i)=>loop(26,2.25,(c,d,t)=>{
      const cloth=1-.022*Math.exp(-(((y-.27)/.07)**2))*Math.max(0,Math.sin(y*150+1.6*Math.cos(t*2)))-.012*Math.exp(-(((y-.45)/.06)**2))*Math.max(0,Math.sin(y*110+t*3));
      const sternum=d>0?-.012*Math.exp(-((c/.18)**2))*Math.exp(-(((y-.45)/.07)**2)):0;
      return [-c*a*cloth,y,z+d*(d>0?f:b)*cloth+sternum];
    }))),0,256,0,1)];
    wrapPanel(torso[0],512,256,(x,y,z,u)=>[u*512,clamp((.645-y)/.57*256,0,255)]);
    // neck brace
    const rib=hull(Array.from({length:25},(_,i)=>{const t=i/24*Math.PI*2;
      return loop(8,2.4,(c,d)=>{const r=.086+c*(.03-.006*d);return [Math.sin(t)*r*1.08,.617+d*.03+.01*Math.cos(t)-.014*Math.sin(t)**2,-.294+Math.cos(t)*r];});}),true);
    // Arms, built along +y from the joint, x pointing away from the body. poseArms bends them at the elbow.
    const ARM=[.285,.268];
    const sleeve=(rows,n,at,wide,deep)=>limb(rows.map(([y,a,b,x=0,z=0])=>[x,y,z,a,b]),n,12,[1,0,0],crease(at,wide,deep));
    const armUV=(geo,s,y0,y1)=>wrapPanel(geo.clone(),512,256,(x,y,z)=>[(s>0?256:320)+(.5+Math.atan2(z,x)/(2*Math.PI))*64,y0+clamp(y,0,1)*(y1-y0)]);
    const upperArm=sleeve([[-.062,.016,.018],[-.054,.036,.038],[-.03,.055,.057],[.02,.062,.063],[.09,.056,.058],[.18,.049,.052],[.25,.048,.05],[.3,.043,.044],[.322,.024,.026]],15,.8,.16,.12);
    const foreArm=sleeve([[-.04,.02,.022],[-.03,.036,.038],[0,.047,.049],[.06,.05,.052],[.14,.043,.045],[.215,.034,.036],[.24,.035,.037],[.262,.03,.031]],14,.3,.14,.1);
    const unit=(geo,len)=>geo.scale(1,1/len,1);
    unit(upperArm,ARM[0]);unit(foreArm,ARM[1]);
    // Gloves close round the rim and turn with the wheel. Built for the left hand, in steering-wheel space.
    const finger=(rows,r)=>limb(rows.map(q=>[...q,r,r]),5,5,[0,1,0]);
    const glove=[], dark=g=>glove.push(wrapPanel(g,512,256,()=>[480,240])), cloth=g=>glove.push(wrapPanel(g,512,256,(x,y,z)=>[480+(y/.06)*28,clamp(200-(z+.02)/.09*60,136,206)]));
    cloth(limb([[.192,-.016,-.082,.034,.032],[.187,-.011,-.062,.032,.027],[.182,-.004,-.038,.041,.025],[.176,.002,-.012,.043,.022],[.17,.003,.012,.039,.017],[.164,.003,.024,.03,.01]],8,10,[0,1,0]));
    for(let i=0;i<4;i++){
      const y=.033-i*.0195,l=[0,.004,.003,-.004][i];
      dark(finger([[.178+l,y,.004],[.171+l,y,.027],[.152,y,.035],[.133,y,.028],[.126,y,.01],[.131,y,-.004]],.0098-(i===3?.001:0)));
    }
    dark(finger([[.178,.03,-.036],[.166,.045,-.032],[.148,.05,-.026],[.133,.046,-.018]],.0112));
    glove.push(wrapPanel(limb([[.19,-.014,-.072,.037,.036],[.195,-.019,-.092,.04,.039],[.2,-.023,-.112,.041,.04]],4,12,[0,1,0]),512,256,(x,y,z,u)=>[452+u*56,222]));
    const gloveL=merge(glove), shoulders=[new V3(-.172,.53,-.28),new V3(.172,.53,-.28)], wrists=[new V3(-.195,-.018,-.088),new V3(.195,-.018,-.088)];
    const crown=g=>g.clone().translate(0,-.865,.02).scale(.86,.86,.86).translate(0,.765,-.3);
    return {frame:merge(frame),chrome:merge(chrome),alu:merge(alu),black:merge(black),seat,chain:merge(chain),tank:merge(tank),rad:merge(rad),
      body:merge(body),nose:merge([noseCone,lip]).translate(0,-NOSE[1],-NOSE[2]),plates:merge(plates),wheel:merge(sw),hub:merge(swHub),legs:merge(legs),torso:merge(torso),brace:rib,
      helmet:crown(CG.helmet),visor:crown(CG.visor),upperArms:[-1,1].map(s=>armUV(upperArm,s,0,132)),foreArms:[-1,1].map(s=>armUV(foreArm,s,132,256)),gloves:[opposite(gloveL),gloveL],shoulders,wrists,ARM,
      front:kartWheel(KR[0],KW[0]),rear:kartWheel(KR[1],KW[1]),shadow:new THREE.PlaneGeometry(1.75,2.3)};
  })();
  // A low-detail silhouette beyond the close camera range: bodywork, wheels, driver.
  const farKart=(()=>{
    const paint=[put(shell([[1.0,.11,1.0,.14],[.76,.12,.96,.16]],8),0,0,0),B(.32,.28,.04,0,.3,.52,-.38),
      B(.22,.17,.66,.53,.15,0),B(.22,.17,.66,-.53,.15,0),put(shell([[-.6,.17,1.4,.2],[-.8,.15,1.36,.18]],8),0,0,0),
      put(new THREE.SphereGeometry(1,8,6),0,.38,-.25,-.22,0,0,.19,.24,.13),put(new THREE.SphereGeometry(.12,10,8),0,.75,-.3)];
    const dark=[B(.8,.04,1.3,0,.05,.1),B(.36,.4,.3,0,.28,-.3),B(.16,.32,.2,-.38,.26,-.3),B(.05,.32,.26,.37,.36,-.14)];
    for(const [x,z,f] of KWHEELS)dark.push(put(new THREE.CylinderGeometry(KR[f?0:1],KR[f?0:1],KW[f?0:1],10),x,KR[f?0:1],z,0,0,Math.PI/2));
    for(const s of [-1,1])dark.push(seg([.15*s,.2,-.15],[.13*s,.25,.55],.06));
    return {body:merge(paint),dark:merge(dark),empty:merge(paint.slice(0,-2)),bare:merge(dark.slice(0,-2))};   // the last two of each are the driver
  })();
  const kartShadow=merge([farKart.body,farKart.dark]);
  const kartTeamMaps=new Map();
  function kartLivery(c,num){
    const team=c.team, l=LIVERIES.resolve(team.id,{...team.sponsors,...c.sponsors});
    let shared=kartTeamMaps.get(l.key);
    if(!shared){
      shared={body:draw(1024,512,g=>LIVERIES.kartBody(g,l,false)),finish:draw(256,128,g=>LIVERIES.kartBody(g,l,true),false),suit:draw(1024,512,g=>LIVERIES.kartSuit(g,l))};
      kartTeamMaps.set(l.key,shared);
    }
    const plate=draw(256,128,g=>LIVERIES.kartNumber(g,num));
    const helm=draw(512,256,g=>LIVERIES.helmet(g,l,num,c.player));
    const maps=[shared.body,shared.finish,shared.suit,plate,helm];
    for(const t of maps){t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;liveryMaps.add(t);}
    const glossy=(map,o={})=>std({map,roughness:.3,metalness:.08,envMapIntensity:.75,...o});
    return {body:glossy(shared.body,{roughnessMap:shared.finish,metalnessMap:shared.finish,roughness:1,metalness:1,envMapIntensity:.95}),suit:std({map:shared.suit,roughness:.72,envMapIntensity:.4}),
      plate:std({map:plate,roughness:.45,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
      helm:glossy(helm,{roughness:.16,metalness:.12}),
      frame:std({color:L(c.color),roughness:.3,metalness:.55,envMapIntensity:.8}),base:std({color:L(c.color),roughness:.4}),maps};
  }
  function kartMesh(c,num){
    const g=new CarGroup(), detail=new CarGroup(), b=new THREE.Group(), distant=new CarGroup(), lv=kartLivery(c,num);
    const mk=(geo,mat,par=b,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;par.add(m);return m;};
    detail.add(b);g.add(detail,distant);
    mk(farKart.body,lv.base,distant);mk(farKart.dark,KM.black,distant);
    mk(KG.frame,lv.frame);mk(KG.chrome,KM.chrome,b,false);mk(KG.alu,KM.alu);mk(KG.black,KM.black);mk(KG.seat,KM.seat);mk(KG.chain,KM.chain,b,false);
    mk(KG.tank,KM.tank,b,false);mk(KG.rad,KM.rad);mk(KG.plates,lv.plate,b,false);mk(KG.legs,lv.suit);
    // the nose cone is its own part: contact pushes it back on its mounts (the fairing rule) and a hard hit breaks it off
    mk(KG.body,lv.body);const body=new THREE.Group();body.position.set(...NOSE);b.add(body);mk(KG.nose,lv.body,body);
    // upper body pivots at the hips so the driver can lean out of the corners
    const upper=new THREE.Group();upper.position.set(0,.15,-.2);b.add(upper);
    const up=new THREE.Group();up.position.set(0,-.15,.2);upper.add(up);
    mk(KG.torso,lv.suit,up);mk(KG.brace,KM.foam,up,false);
    const head=new THREE.Group();up.add(head);
    head.position.set(0,.62,-.29);const hd=new THREE.Group();hd.position.set(0,-.62,.29);head.add(hd);
    mk(KG.helmet,lv.helm,hd);mk(KG.visor,MC.visor,hd,false);
    const wheel=new THREE.Group();wheel.position.set(0,.4,.285);wheel.rotation.x=.7;b.add(wheel);
    mk(KG.wheel,KM.black,wheel,false);mk(KG.hub,KM.black,wheel,false);
    const arms=[...KG.upperArms,...KG.foreArms].map(geo=>mk(geo,lv.suit,b)), gloves=KG.gloves.map(geo=>mk(geo,lv.suit,wheel,false));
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
  const _e1=new V3(), _h1=new V3(), _d1=new V3(), _s1=new V3(), _p1=new V3(), _x1=new V3(), _z1=new V3(), _m1=new THREE.Matrix4();
  // Lay a sleeve from one joint to the next, its outer seam away from the body.
  function layArm(a,from,to,side){
    _d1.subVectors(to,from);const len=_d1.length();_d1.multiplyScalar(1/len);
    _x1.set(side,.45,0).addScaledVector(_d1,-(side*_d1.x+.45*_d1.y)).normalize();_z1.crossVectors(_x1,_d1);
    a.position.copy(from);a.quaternion.setFromRotationMatrix(_m1.makeBasis(_x1,_d1,_z1));a.scale.set(1,len,1);
  }
  // Shoulders lean with the body and hands turn with the wheel; each elbow bends to join the two, down and out.
  function poseArms(m){
    m.upper.updateMatrix();m.up=m.up||m.upper.children[0];m.up.updateMatrix();m.wheel.updateMatrix();
    for(let k=0;k<2;k++){
      const side=k?1:-1;
      _s1.copy(KG.shoulders[k]).applyMatrix4(m.up.matrix).applyMatrix4(m.upper.matrix);
      _h1.copy(KG.wrists[k]).applyMatrix4(m.wheel.matrix);
      _d1.subVectors(_h1,_s1);const len=_d1.length(), reach=Math.max(1,len/(.985*(KG.ARM[0]+KG.ARM[1]))), a=KG.ARM[0]*reach, b=KG.ARM[1]*reach;
      _d1.multiplyScalar(1/len);
      const along=(a*a-b*b+len*len)/(2*len);
      _p1.set(side*.8,-1,-.2);_p1.addScaledVector(_d1,-_p1.dot(_d1)).normalize();
      _e1.copy(_s1).addScaledVector(_d1,along).addScaledVector(_p1,Math.sqrt(Math.max(0,a*a-along*along)));
      layArm(m.arms[k],_s1,_e1,side);layArm(m.arms[k+2],_e1,_h1,side);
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
