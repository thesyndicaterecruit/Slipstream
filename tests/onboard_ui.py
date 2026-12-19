"""Camera regression shots. Run after python build.py test.html. CHROME, GFX, TRACK, SERIES, TEAM are optional."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
shots = root / 'shots'
shots.mkdir(exist_ok=True)
prefix = os.getenv('LABEL', 'Formula')
series = os.getenv('SERIES', 'f1')
track = os.getenv('TRACK', 'monzza')
quality = os.getenv('GFX', 'medium')
width = int(os.getenv('WIDTH', '1440'))
height = int(os.getenv('HEIGHT', str(round(width * 9 / 16))))
angles = os.getenv('ANGLES', 'Cockpit,T-Cam,TV').split(',')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or None, args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
        '--disable-dev-shm-usage'])
    motion = 'no-preference' if os.getenv('MOTION') else 'reduce'
    page = browser.new_page(viewport={'width':width, 'height':height}, reduced_motion=motion)
    validate = not os.getenv('PAGE') and series != 'kart'
    errors = []
    page.on('pageerror', lambda e: (print(e),errors.append(str(e))))
    def handle(route):
        if 'three.min.js' in route.request.url:
            route.fulfill(path=str(root/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif route.request.url.startswith('file:'):
            route.continue_()
        else:
            route.abort()
    page.route('**/*', handle)
    settings = dict(gfx=quality, gfxAuto=quality == 'auto', laps=3, sound=False, fps=0,
                    team=os.getenv('TEAM','alpain'), opp=int(os.getenv('OPP','7')), line=False, qualifying='off')
    page.add_init_script(f"localStorage.setItem('slipstream-hyper', JSON.stringify({json.dumps(settings)}))")
    page.add_init_script("""{
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=cb=>{
          if(cb.name!=='frame')return raf(cb);
          window.raceFrame=cb;
        };
        let seed=12345;
        Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
        // Three also uses Math.random for object IDs. Re-seed at the same point
        // in both builds so extra geometry cannot change the starting grid.
        const remove=Element.prototype.remove;
        Element.prototype.remove=function(){
          if(this.id==='boot') seed=101;
          return remove.call(this);
        };
    }""")
    page.goto((root/os.getenv('PAGE','test.html')).resolve().as_uri()+f'#series={series}&track={track}&go=race')
    page.wait_for_function("window.__dbg && __dbg().race && !document.getElementById('boot') && !!window.raceFrame",timeout=110000)
    page.evaluate("""seconds=>{
      const {race:R,SIM,meshes}=__dbg(), c=R.player;
      // Use the actual start and AI to obtain a moving field at a reproducible race time.
      c.ai={...R.cars.find(x=>x.ai).ai}; c.ai.off=c.ai.tOff=0;
      for(let i=0;i<480*(seconds+20) && (R.state!=='run'||R.t<seconds);i++)SIM.update(R,SIM.H);
      if(R.state!=='run') throw Error(R.state);
      R.events.length=0;
      SIM.update=()=>{};
      window.car=c; window.model=meshes.get(c);window.clock=performance.now();
      window.tick=()=>{raceFrame(clock+=40);};
      document.getElementById('toast').style.display='none';
    }""", float(os.getenv('SECONDS_IN','6.5')))
    if "STEER" in os.environ:
        page.evaluate("s=>{car.steer=s;}", float(os.environ["STEER"]))
    print(page.evaluate("({s:car.s, speed:car.u*3.6,rpm:car.rpm,gear:car.gear,steer:car.steer,team:car.team.name})"))
    if not os.getenv('HUD'):
        page.add_style_tag(content='#hud,#vig{display:none!important}')
    mode=0
    for name in angles:
        desired=['Chase','T-Cam','Cockpit','TV'].index(name)
        for _ in range((desired-mode)%4):
            page.keyboard.press("c")
        mode=desired
        print(name,page.evaluate("""()=>{
          tick();
          let meshes=0,tris=0;
          model.detail.traverseVisible(o=>{if(o.isMesh){
            meshes++;tris+=(o.geometry.index||o.geometry.attributes.position).count/3;
          }});
          const d=__dbg(),p=d.race.player,r=d.renderer.info;
          return {meshes,tris,draws:r.render.calls,triangles:r.render.triangles,textures:r.memory.textures,
                  fov:d.cam.fov,head:model.head.visible, dist:d.cam.position.distanceTo(model.g.position)};
        }"""))
        if validate:
            assert page.evaluate("""name=>{
              const ctl=model.controls, onboard=name==='T-Cam'||name==='Cockpit';
              return model.head.visible===(name!=='Cockpit') && ctl.hands.visible===onboard &&
                ctl.simple.visible!==onboard && (!onboard||ctl.arms?.length===2) &&
                (!ctl.arms||ctl.arms.every(a=>a.visible===onboard && Number.isFinite(a.scale.z)));
            }""", name), name
        page.screenshot(path=str(shots/f'{prefix}-{name}.png'))
    if validate:
        for _ in range((2-mode)%4):
            page.keyboard.press("c")
        print(page.evaluate("""()=>{
          // Exercise the actual frame loop without paying for more GPU draws.
          const {renderer,cam,race,SIM,updateCamera}=__dbg(), T=SIM.T;
          renderer.render=()=>{};
          tick();
          const ctl=model.controls;
          const lcd=ctl.hands.children.find(p=>p.material.map?.image.height===160).material.map;
          const glass=ctl.mirrors.material.map;
          const ctx=lcd.image.getContext('2d'), labels=[], drawText=ctx.fillText;
          ctx.fillText=function(text,...args){labels.push(String(text));drawText.call(this,text,...args);};
          const v=lcd.version, m=glass.version;
          tick();
          if(v!==lcd.version||m!==glass.version)throw Error('Unchanged texture refreshed');
          car.flag='sc'; car.steer=.27; race.clock+=.12; tick();
          if(!labels.includes('SAFETY CAR')||model.wheel.rotation.z>=0||glass.version===m)
            throw Error('Flag, left steer or mirrors');
          labels.length=0;
          car.flag='green'; car.gear=3; car.steer=-.27; car.sm=true; race.clock+=.12; tick();
          if(!labels.includes('3')||!labels.includes(SIM.SERIES.id==='f1'?'STRAIGHT':'DRS OPEN')||
             model.wheel.rotation.z<=0)throw Error('Gear, aero or right steer');
          // Step around the whole lap, including the start/finish wrap and every TV cut.
          const p={...car,pit:null,u:55}, prior=new THREE.Vector3(), centre=new THREE.Vector3();
          let cuts=0,samples=0;
          for(let j=0;j<=T.n;j+=Math.max(1,Math.round(3/T.ds))){
            const i=j%T.n;
            Object.assign(p,{s:i*T.ds,idx:i,x:T.px[i],z:T.pz[i],h:Math.atan2(T.fx[i],T.fz[i])});
            updateCamera(p,.05,3);cam.updateMatrixWorld();
            centre.set(p.x,T.y[i]+.6,p.z).project(cam);
            if(!centre.toArray().every(x=>Math.abs(x)<=1))throw Error('TV framing at '+p.s);
            if(!cam.position.equals(prior))cuts++;
            prior.copy(cam.position);samples++;
          }
          if(cuts<2||cuts>samples/2)throw Error('TV cuts '+cuts);
          return {series:SIM.SERIES.id,track:T.id,samples,cuts};
        }"""))
    assert not errors, errors
    browser.close()
