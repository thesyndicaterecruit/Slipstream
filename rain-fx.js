  // One tiny texture carries the same water film used by the tyre model. No
  // reflected-scene pass, screen capture, or per-car particle systems.
  const rainFX=(()=>{
    const count=SIM.weather.N, bytes=new Uint8Array(count*4);
    const film=new THREE.DataTexture(bytes,count,1,THREE.RGBAFormat);
    film.minFilter=film.magFilter=THREE.LinearFilter;
    film.wrapS=THREE.RepeatWrapping;film.needsUpdate=true;
    const sky={value:HAZE.clone()}, dry={zen:L(SK.zen),hor:HAZE.clone(),lit:L(SK.lit),hs:L(SK.hs),pearl:L(SK.cl[0]),slate:L(SK.cl[1])};
    const storm={zen:L(NIGHT?0x070c1d:0x3e516c),hor:L(NIGHT?0x29354a:0xa7b4c0),lit:L(0xc8dcf5),hs:L(0xe1ebfe),
      pearl:L(NIGHT?0x314260:0x9eabba),slate:L(NIGHT?0x12192b:0x394558)};
    const treads={};
    function tread(k){
      if(!SIM.weather.wet(k))return MC.tyre;
      if(!treads[k]){
        const full=k==='W';
        const map=pix(512,256,(x,y,i,p)=>{
          const d=Math.abs(y-127.5),ch=(x+(full?.81:.54)*d)%32;
          const grooves=Math.abs(d-51)<5||Math.abs(d-93)<4||(full&&d<4);
          const cut=ch<(full?7:4)&&d>(full?8:29);
          const v=grooves||cut?13:42+26*hAg[i]+(ch<10?7:0);
          p[0]=v;p[1]=v+1;p[2]=v+4;
        });
        treads[k]=std({map,roughness:.37,metalness:.08,envMapIntensity:.66});
      }
      return treads[k];
    }
    function rainSheet(){
      // World-space rain, wrapped around the camera. The exposure follows the
      // car for onboard cameras and stays vertical on static trackside shots.
      const n=6200,rand=rng(95),points=new Float32Array(n*6),tip=new Float32Array(n*2);
      for(let i=0;i<n;i++){
        for(let j=0;j<3;j++)points[i*6+j]=points[i*6+3+j]=rand();
        tip[i*2+1]=1;
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(points,3));
      g.setAttribute('tip',new THREE.BufferAttribute(tip,1));
      const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
        uniforms:{clock:{value:0},speed:{value:new V3()},opacity:{value:0}},
        vertexShader:`
          attribute float tip;uniform float clock,opacity;uniform vec3 speed;
          varying float a;
          void main(){
            vec3 box=vec3(28.,14.,28.);
            vec3 wind=vec3(2.4,-15.-position.x*5.,1.8);
            vec3 d=mod(position*box+wind*clock-cameraPosition,box)-box*.5;
            vec3 p=d+cameraPosition;
            float dist=length(d);
            a=opacity*(.21+tip*.79)*smoothstep(.6,2.2,dist)*(1.-smoothstep(8.,14.,dist))*smoothstep(.1,.7,p.y);
            p+=tip*(wind-speed)*(.011+.013*position.y);
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          }`,
        fragmentShader:'varying float a;void main(){gl_FragColor=vec4(.74,.84,.97,a);}'});
      const mesh=new THREE.LineSegments(g,mat);mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh);
      return (r,c,t,low)=>{
        mesh.visible=r>.015;
        if(!mesh.visible)return;
        const u=mat.uniforms;
        u.clock.value=t;u.opacity.value=.115+.23*r;
        if(camMode!==3)u.speed.value.set(c.vx,0,c.vz);else u.speed.value.set(0,0,0);
        g.setDrawRange(0,2*Math.floor(n*r*(low?.63:1)));
      };
    }
    function visor(){
      const n=220,rand=rng(144),points=new Float32Array(3*n);
      for(let j=0;j<points.length;j++)points[j]=rand();
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(points,3));
      const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,
        uniforms:{time:{value:0},pixels:{value:1},speed:{value:0}},
        vertexShader:`
          uniform float time,pixels,speed;
          varying float opacity;
          void main(){
            vec2 p=position.xy*2.-1.;
            float t=fract(time*(.2+.42*position.z)+position.x*11.);
            p+=t*t*t*(p*speed*.35+vec2(.007,-.08));
            opacity=smoothstep(.12,.6,length(p))*smoothstep(0.,.14,t)*(1.-smoothstep(.73,1.,t));
            gl_Position=vec4(p,0.,1.);
            gl_PointSize=pixels*(2.+position.z*position.z*8.);
          }`,
        fragmentShader:`
          varying float opacity;
          void main(){
            vec2 p=gl_PointCoord*2.-1.;
            float f=length(p);
            float a=1.-smoothstep(.7,1.,f);
            float spec=1.-smoothstep(.04,.43,length(p-vec2(-.28,-.4)));
            vec3 col=mix(vec3(.06,.1,.15),vec3(.88,.94,1.),spec+smoothstep(.0,.68,p.y));
            gl_FragColor=vec4(col,opacity*a*(.18+f*.32+spec*.55));
          }`});
      const mesh=new THREE.Points(g,mat);mesh.frustumCulled=false;mesh.renderOrder=12;scene.add(mesh);
      return (r,c,t)=>{
        mesh.visible=r>.025&&(camMode===1||camMode===2);
        if(!mesh.visible)return;
        mat.uniforms.time.value=t;
        mat.uniforms.speed.value=Math.min(1,Math.abs(c.u)/80);
        mat.uniforms.pixels.value=Math.max(.78,renderer.domElement.height/760);
        g.setDrawRange(0,Math.floor(n*r));
      };
    }
    function mist(){
      const size=920;
      const pos=new Float32Array(size*3),state=new Float32Array(size*2),vel=new Float32Array(size*3),age=new Float32Array(size);
      const strength=new Float32Array(size);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(pos,3));
      g.setAttribute('waft',new THREE.BufferAttribute(state,2));
      const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tex:{value:softDot},scale:{value:500},tint:{value:L(NIGHT?0x97aaca:0xc9d2dd)}},
        vertexShader:`
          attribute vec2 waft;uniform float scale;varying float a;
          void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            a=waft.y*smoothstep(.8,4.,-p.z);
            gl_PointSize=clamp(waft.x*scale/max(-p.z,.5),1.,180.);
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`
          varying float a;uniform sampler2D tex;uniform vec3 tint;
          void main(){
            float k=texture2D(tex,gl_PointCoord).a*a;
            if(k<.004)discard;
            gl_FragColor=vec4(tint,k);
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`});
      const mesh=new THREE.Points(g,mat);mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
      let head=0,emit=0,prev;
      const random=rng(173);
      return (R,dt,low)=>{
        if(prev!==R){strength.fill(0);state.fill(0);prev=R;}
        emit+=dt;
        if(emit>(low?.052:.032)){
          emit=0;
          for(const c of R.cars){
            if(c.gone||c.pit?.phase||c.u<6||c.water<.045||Math.abs(cam.position.x-c.x)>155||Math.abs(cam.position.z-c.z)>155)continue;
            const sn=Math.sin(c.h),cs=Math.cos(c.h), car=KART?.5:1;
            const a=clamp(c.u/(KART?24:55),0,1)*Math.sqrt(c.water);
            for(let j=-1;j<=1;j+=2){
              const i=head++%size,k=i*3;
              pos[k]=c.x-car*(sn*2.1+cs*j*.77);pos[k+1]=T.y[c.idx]+.24;pos[k+2]=c.z-car*(cs*2.1-sn*j*.77);
              vel[k]=c.vx*.32-cs*j*(1+random()*2);vel[k+1]=(.55+random()*1.8)*a;vel[k+2]=c.vz*.32+sn*j*(1+random()*2);
              strength[i]=a*(c.player&&camMode===0?.34:1)*(low?.56:.36);
              age[i]=0;
            }
          }
        }
        let active=false;
        const fade=Math.exp(-dt*2.8);
        for(let i=0;i<size;i++){
          if(!strength[i])continue;
          const t=age[i]+=dt,k=3*i;
          if(t>1.05){strength[i]=state[i*2+1]=0;continue;}
          active=true;
          vel[k]*=fade;vel[k+2]*=fade;
          pos[k]+=vel[k]*dt;pos[k+1]+=vel[k+1]*dt;pos[k+2]+=vel[k+2]*dt;
          state[i*2]=(KART?.38:.68)+t*(KART?3:6);
          state[i*2+1]=strength[i]*(1-t/1.05);
        }
        mesh.visible=active;
        if(active){
          g.attributes.position.needsUpdate=g.attributes.waft.needsUpdate=true;
          mat.uniforms.scale.value=renderer.domElement.height/(2*Math.tan(cam.fov*Math.PI/360));
        }
      };
    }
    // Project light streaks from the rear lamps onto the road towards the camera.
    // A single instanced strip batch shares the asphalt's breakup texture.
    function reflections(){
      const shape=new THREE.PlaneGeometry(1,1);
      shape.rotateX(-Math.PI/2);
      const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        uniforms:{grain:{value:macroT}},
        vertexShader:`varying vec2 st;varying vec3 worldPos;
          void main(){
            st=uv;
            vec4 p=instanceMatrix*vec4(position,1.);
            worldPos=p.xyz;
            gl_Position=projectionMatrix*viewMatrix*p;
          }`,
        fragmentShader:`uniform sampler2D grain;varying vec2 st;varying vec3 worldPos;
          void main(){
            float v=texture2D(grain,worldPos.xz*vec2(.29,1.8)).g;
            float x=abs(st.x-.5+(v-.5)*.2);
            float fade=smoothstep(0.,.14,st.y)*(1.-smoothstep(.15,1.,st.y));
            float glow=exp(-x*8.)+.33*exp(-x*26.);
            gl_FragColor=vec4(1.,.093,.045,clamp(glow*fade*(v*.96+.17),0.,1.));
          }`});
      const mesh=new THREE.InstancedMesh(shape,mat,SIM.DRIVERS.length);
      mesh.frustumCulled=false;mesh.renderOrder=1;scene.add(mesh);
      const pose=new THREE.Object3D();
      return (R)=>{
        mesh.count=0;
        for(const c of R.cars){
          if(c.gone||c.water<.13||c.pit?.phase||c.surf>=2||!meshes.get(c)?.flare?.visible)continue;
          const sn=Math.sin(c.h),cs=Math.cos(c.h),x=c.x-sn*2.32,z=c.z-cs*2.32;
          const dx=cam.position.x-x,dz=cam.position.z-z,d=Math.hypot(dx,dz);
          if(d>100||d<.25||dx*sn+dz*cs>-.1*d)continue;
          const y=T.y[c.idx];
          const length=clamp(d*.8/Math.max(.7,cam.position.y-y),.3,6)*Math.sqrt(c.water);
          pose.position.set(x+dx*length/(2*d),y+.037,z+dz*length/(2*d));
          pose.scale.set(.4+c.water,1,length);
          pose.rotation.y=Math.atan2(-dx,-dz);
          pose.updateMatrix();mesh.setMatrixAt(mesh.count++,pose.matrix);
        }
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
      };
    }
    let sheet,drops,spray,lights,prior,last=-1,cloud=0,r=0;
    function update(R,dt){
      const w=R.weather,c=R.player,low=Q===QUAL.low||perf.level>=2;
      if(w!==prior||w&&last!==w.serial){
        if(w){
          for(let i=0;i<count;i++){
            bytes[i*4]=Math.round(w.line[i]*255);bytes[i*4+1]=Math.round(w.water[i]*255);
            bytes[i*4+2]=Math.round(w.rain[i]*255);
          }
          last=w.serial;
        }else bytes.fill(0);
        film.needsUpdate=true;
      }
      if(!w&&!prior)return;
      const local=w&&c?SIM.weather.sample(w.rain,c.s*count/T.len):0;
      const cover=w?clamp(Math.sqrt(local)*.72+Math.sqrt(w.intensity)*.34+.20*w.ahead.rain,0,1):0;
      const mix=w!==prior?1:Math.min(1,dt*2.8);
      cloud+=(cover-cloud)*mix;r+=(local-r)*mix;
      prior=w;
      const u=skyMat.uniforms;
      for(const key of ['zen','hor','pearl','slate'])u[key].value.copy(dry[key]).lerp(storm[key],cloud);
      sky.value.copy(u.hor.value);
      scene.fog.color.copy(sky.value);
      scene.fog.near=SK.fog[0]*.23*(1-.94*cloud);
      scene.fog.far=SK.fog[1]*.76/(1+cloud*1.9+r*r*5.5);
      u.density.value=SK.cloud+(.33-SK.cloud)*cloud;
      u.solar.value=(NIGHT?0:TH.sky==='overcast'?.13:1)*(1-cloud);
      u.dusk.value=+DUSK*(1-cloud);
      sun.color.copy(dry.lit).lerp(storm.lit,cloud);
      sun.intensity=SK.si*(1-cloud*(NIGHT?.24:.79));
      hemi.color.copy(dry.hs).lerp(storm.hs,cloud);
      hemi.intensity=SK.hi+cloud*(NIGHT?.12:.48);
      if(!sheet&&w&&(w.max>.015||r>.015)){sheet=rainSheet();drops=visor();spray=mist();if(!KART)lights=reflections();}
      if(sheet){sheet(r,c,R.clock,low);drops(r,c,R.clock);spray(R,dt,low);if(lights)lights(R);}
    }
    return {film,sky,tread,update};
  })();
