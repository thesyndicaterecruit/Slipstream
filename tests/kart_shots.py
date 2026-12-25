# Karting screenshots: chase, close-ups of a kart from four sides, the pack, an aerial view and the TV camera.
# python tests/kart_shots.py lonnato,ghenk,brandum,worrington   (needs test.html; GFX=low|medium|high)
import os, pathlib, asyncio, sys
from playwright.async_api import async_playwright
os.makedirs('shots', exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()
ids = (sys.argv[1] if len(sys.argv) > 1 else 'lonnato').split(',')
GFX = os.environ.get('GFX', 'low')
async def one(b, tid):
    pg = await b.new_page(viewport={'width':1280,'height':720})
    errs=[]
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    async def route(r):
        if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
        elif r.request.url.startswith('file:'): await r.continue_()
        else: await r.abort()
    await pg.route('**/*', route)
    await pg.add_init_script("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'%s', gfxAuto:false, laps:3, sound:false, opp:29, line:false}))" % GFX)
    await pg.goto(f'{ROOT}/test.html#series=kart&track={tid}&go=race')
    for k in range(120):
        if await pg.evaluate("!document.getElementById('boot') && window.__dbg && window.__dbg().race"): break
        await pg.wait_for_timeout(1000)
    await pg.wait_for_timeout(500)
    await pg.screenshot(path=f'shots/kart_{tid}_rolling.png')
    info = await pg.evaluate("""() => { const d = window.__dbg(), R = d.race, pc = R.player, T = d.SIM.T;
      pc.ai = {...R.cars.find(c => c.ai).ai}; pc.ai.off = pc.ai.tOff = 0;
      let k=0; while (R.state !== 'run' && k < 480*30) { d.SIM.update(R, d.SIM.H); k++; }
      for (let q=0;q<480*14;q++) d.SIM.update(R, d.SIM.H); R.events.length=0;
      return { name: T.name, state: R.state, lap: pc.lap, u: pc.u.toFixed(1) }; }""")
    await pg.wait_for_timeout(1200)
    await pg.screenshot(path=f'shots/kart_{tid}_chase.png')
    # freeze and orbit the player's kart
    for name, f, l, y, fov in [('front', 2.6, 1.4, .9, 40), ('side', 0.1, -2.6, .7, 40), ('rear', -2.4, 1.2, 1.1, 40), ('top', 0.4, 0.3, 3.2, 45)]:
        await pg.evaluate("""([f,l,y,fov]) => { const d = window.__dbg(), R = d.race, c = R.player, cam = d.cam; window.__camLock = true; d.paused = true;
          const sh = Math.sin(c.h), ch = Math.cos(c.h), cy = d.SIM.T.y[c.idx];
          cam.position.set(c.x + sh*f + ch*l, cy + y, c.z + ch*f - sh*l); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(c.x, cy + .3, c.z); }""", [f, l, y, fov])
        await pg.wait_for_timeout(700)
        await pg.screenshot(path=f'shots/kart_{tid}_{name}.png')
    await pg.evaluate("""() => { const d = window.__dbg(), T = d.SIM.T, cam = d.cam;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for (let i=0;i<T.n;i++){x0=Math.min(x0,T.px[i]);x1=Math.max(x1,T.px[i]);z0=Math.min(z0,T.pz[i]);z1=Math.max(z1,T.pz[i]);}
      const cx=(x0+x1)/2, cz=(z0+z1)/2, ext=Math.max(x1-x0,z1-z0);
      cam.position.set(cx - ext*0.25, ext*0.6, cz + ext*0.85); cam.fov = 50; cam.far = 12000; cam.updateProjectionMatrix(); cam.lookAt(cx, 0, cz); d.scene.fog.far = 20000; }""")
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f'shots/kart_{tid}_air.png')
    await pg.evaluate("() => { window.__camLock = false; const d = window.__dbg(); d.scene.fog.far = 2600; }")
    for k in range(3): await pg.keyboard.press('KeyC')
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f'shots/kart_{tid}_tv.png')
    await pg.keyboard.press('KeyC'); await pg.keyboard.press('KeyC'); await pg.keyboard.press('KeyC')
    await pg.wait_for_timeout(1000)
    await pg.screenshot(path=f'shots/kart_{tid}_cockpit.png')
    print(tid, info, errs[:4], flush=True)
    await pg.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for tid in ids: await one(b, tid)
        await b.close()
asyncio.run(main())
