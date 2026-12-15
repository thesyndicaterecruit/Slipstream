import os
import pathlib
os.makedirs('shots', exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()
import asyncio, sys, json
from playwright.async_api import async_playwright
ids = sys.argv[1].split(',')
SER = os.environ.get('SERIES', '')   # SERIES=f2 to shoot the Formula 2 field
PRE = SER + '_' if SER else ''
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
    await pg.add_init_script("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, laps:3, sound:false, opp:11, line:false}))")
    await pg.goto(f'{ROOT}/test.html#{'series='+SER+'&' if SER else ''}track={tid}&go=race')
    for k in range(90):
        if await pg.evaluate("!document.getElementById('boot') && window.__dbg && window.__dbg().race"): break
        await pg.wait_for_timeout(1000)
    info = await pg.evaluate("""() => { const d = window.__dbg(), R = d.race, pc = R.player, T = d.SIM.T;
      pc.ai = {skill:0.95, off: 0, tOff: 0, pt:0, react:0.15, clutch:1.6, aggr:0.5, def:0.5, cons:0.9, brk:1, cor:1, mode:'line', cover:-1, apex:-1, err:1, seed:3};
      let k=0; while (R.state !== 'run' && k < 480*12) { d.SIM.update(R, d.SIM.H); k++; }
      for (let q=0;q<480*25;q++) d.SIM.update(R, d.SIM.H); R.events.length=0;
      return { name: T.name, len: T.len, y: Math.max(...T.y) }; }""")
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f'shots/{PRE}{tid}_chase.png')
    await pg.evaluate("""() => { const d = window.__dbg(), T = d.SIM.T, cam = d.cam; window.__camLock = true;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for (let i=0;i<T.n;i++){x0=Math.min(x0,T.px[i]);x1=Math.max(x1,T.px[i]);z0=Math.min(z0,T.pz[i]);z1=Math.max(z1,T.pz[i]);}
      const cx=(x0+x1)/2, cz=(z0+z1)/2, ext=Math.max(x1-x0,z1-z0);
      cam.position.set(cx - ext*0.25, ext*0.55, cz + ext*0.85); cam.fov = 50; cam.far = 12000; cam.updateProjectionMatrix(); cam.lookAt(cx, 0, cz); d.scene.fog.far = 20000; }""")
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f'shots/{PRE}{tid}_air.png')
    # a TV-camera view of a car
    await pg.evaluate("() => { window.__camLock = false; const d = window.__dbg(); d.scene.fog.far = 2600; }")
    await pg.keyboard.press('KeyC'); await pg.keyboard.press('KeyC'); await pg.keyboard.press('KeyC')
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f'shots/{PRE}{tid}_tv.png')
    print(tid, info, errs[:3], flush=True)
    await pg.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for tid in ids: await one(b, tid)
        await b.close()
asyncio.run(main())
