# Cameras over the hills: at a steady 60 frames a second none of the three driving cameras may jump, on the kart bridge, the
# indoor decks and the F1 bridge. Then the indoor hall: signal lights follow the flags, no rain, TV cameras near the karts.
# python tests/hill_ui.py   (needs test.html)
import asyncio, os, pathlib
from playwright.async_api import async_playwright
os.makedirs('shots', exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()
# the car is carried along the centre line; what counts is how much the climb rate of the camera (m/s) and the speed of its nod
# (degrees a second) change from one frame to the next
RIDE = """([v,mode])=>{const d=window.__dbg(),R=d.race,c=R.player,T=d.SIM.T;window.__camLock=true;d.SIM.update=()=>{};const dt=1/60,seen=[];
 const hilly=i=>{for(let q=-24;q<=24;q++)if(Math.abs(T.y[(i+q+T.n)%T.n]-T.y[i])>.02)return true;return false;};
 const n=Math.floor(T.len/v/dt),F=new d.cam.position.constructor();
 for(let k=0;k<n+60;k++){const s=(k*v*dt)%T.len,i=Math.floor(s/T.ds)%T.n,j=(i+1)%T.n,f=s/T.ds-i;c.x=T.px[i]+(T.px[j]-T.px[i])*f;c.z=T.pz[i]+(T.pz[j]-T.pz[i])*f;
  let a=Math.atan2(T.fx[i],T.fz[i]),b=Math.atan2(T.fx[j],T.fz[j]);b=a+Math.atan2(Math.sin(b-a),Math.cos(b-a));c.h=a+(b-a)*f;c.idx=f>.5?j:i;c.s=s;c.u=v;c.surf=0;
  d.updateCamera(c,dt,mode);if(k>=60){d.cam.getWorldDirection(F);seen.push([d.cam.position.y,Math.asin(F.y)*57.3,hilly(i)]);}}
 let climb=0,nod=0,frames=0;for(let k=2;k<seen.length;k++){if(!seen[k][2])continue;frames++;climb=Math.max(climb,Math.abs(seen[k][0]-2*seen[k-1][0]+seen[k-2][0])/dt);nod=Math.max(nod,Math.abs(seen[k][1]-2*seen[k-1][1]+seen[k-2][1])/dt);}
 return [climb,nod,frames];}"""
async def page(b, series, track):
    pg = await b.new_page(viewport={'width': 640, 'height': 360}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    async def route(r):
        if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
        elif r.request.url.startswith('file:'): await r.continue_()
        else: await r.abort()
    await pg.route('**/*', route)
    await pg.add_init_script("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, laps:3, sound:false, opp:5, weather:'heavy'}))")
    await pg.goto(f'{ROOT}/test.html#series={series}&track={track}&go=race')
    for _ in range(240):
        if errs: raise SystemExit(track + ': ' + errs[0])
        if await pg.evaluate("!document.getElementById('boot') && window.__dbg && window.__dbg().race"): return pg, errs
        await pg.wait_for_timeout(500)
    raise SystemExit(track + ' did not start')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for series, track, speed in [('kart', 'brandum', 16), ('kart', 'worrington', 14), ('f1', 'suzooka', 60)]:
            pg, errs = await page(b, series, track)
            if track == 'worrington':   # before the cameras are taken over
                hall = await pg.evaluate("""async()=>{const d=window.__dbg(),R=d.race,T=d.SIM.T,lights=[];d.scene.traverse(o=>{if(o.userData.signal!=null)lights.push(o);});
                  const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),show=()=>lights.map(o=>o.material.color.getHex()),upd=d.SIM.update;d.SIM.update=()=>{};
                  R.state='run';R.fl.zones=[];R.fl.red=null;await frame();const clear=show();
                  R.fl.zones=[{s:lights[4].userData.signal+40,t:9}];const seen=[];for(let k=0;k<14;k++){await frame();seen.push(show());await new Promise(r=>setTimeout(r,80));}
                  R.fl.zones=[];R.fl.red={t:1};await frame();const red=show();R.fl.red=null;await frame();const after=show();d.SIM.update=upd;
                  return {n:lights.length,clear,warned:lights.map((_,k)=>seen.some(s=>s[k]===0xffb010)),red,after,weather:R.weather};}""")
                assert hall['n'] == 13 and set(hall['clear']) == set(hall['after']) == {0x18e05a}, hall
                assert hall['warned'][4] and sum(hall['warned']) < 5, ('amber only near the flag', hall['warned'])
                assert set(hall['red']) == {0xff2230} and hall['weather'] is None, hall
                print('signals: 13 green, amber before a yellow flag', [k for k, w in enumerate(hall['warned']) if w], 'and all red when the race is stopped')
            for mode, name in enumerate(['chase', 'pole' if series == 'kart' else 'airbox', 'helmet']):
                climb, nod, frames = await pg.evaluate(RIDE, [speed, mode])
                print(f'{track:11}{name:7} climb rate changes by at most {climb:.3f} m/s a frame, nod by {nod:.2f} degrees/s, over {frames} frames on the hills')
                assert frames > 150 and climb < .4 and nod < 12, (track, name)
            if track == 'worrington':
                far = await pg.evaluate("""()=>{const d=window.__dbg(),c=d.race.player,T=d.SIM.T;let worst=0,cuts=0,last='';for(let i=0;i<T.n;i++){c.idx=i;c.x=T.px[i];c.z=T.pz[i];c.s=i*T.ds;d.updateCamera(c,1/60,3);const p=d.cam.position,k=p.x+','+p.z+','+p.y;if(k!==last){cuts++;last=k;}
                  worst=Math.max(worst,Math.hypot(p.x-c.x,p.z-c.z));}return [worst,cuts];}""")
                print(f'TV: {far[1]} cameras in a lap, never more than {far[0]:.0f} m away'); assert far[0] < 47 and 8 < far[1] < 45, far
            assert not errs, errs
            await pg.close()
        await b.close()
    print('Hill cameras and indoor hall passed')
asyncio.run(main())
