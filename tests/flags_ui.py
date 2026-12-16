# Flags in the browser: yellow, safety car (HUD, minimap and the car itself), red flag and the restart.
# python tests/flags_ui.py   (needs test.html; GFX=low|medium; SERIES=f1|f2|kart). Screenshots go to shots/flags_*.png
import os, pathlib, asyncio
from playwright.async_api import async_playwright
os.makedirs('shots', exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()
GFX = os.environ.get('GFX', 'low'); SER = os.environ.get('SERIES', 'f1'); TRACK = os.environ.get('TRACK', 'lonnato' if SER == 'kart' else 'monzza')
FF = """(secs) => { const d = window.__dbg(), R = d.race, up = window.__upd || d.SIM.update; for (let q = 0; q < 480 * secs; q++) up(R, d.SIM.H); }"""
STRAND = """(ks) => { const d = window.__dbg(), R = d.race, pc = R.player, all = d.SIM.standings(R).filter(c => !c.out && !c.player), near = all.filter(c => d.SIM.total(c) < d.SIM.total(pc) - 30).concat(all.filter(c => d.SIM.total(c) > d.SIM.total(pc) + 60)), st = near.length >= 3 ? near : all;   // behind the player first, then well ahead
  for (const k of ks) { const c = st[Math.min(k, st.length - 1)]; c.dmg.off[0] = true; c.u = c.v = c.vx = c.vz = c.r = 0; c.w = [0,0,0,0]; d.SIM.retire(c, R, 'Accident'); }
  return ks.map(k => st[Math.min(k, st.length - 1)].name); }"""
STATE = """() => { const d = window.__dbg(), R = d.race, F = R.fl, pc = R.player;
  return { state: R.state, flag: pc.flag, sc: F.sc && F.sc.phase, red: !!F.red, zones: F.zones.length, lap: pc.lap, t: R.t.toFixed(1),
    box: document.getElementById('flagBox').hidden ? '' : document.getElementById('flagName').textContent + ' / ' + document.getElementById('flagText').textContent, toast: document.getElementById('eventName').textContent + ' / ' + document.getElementById('eventText').textContent }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        async def route(r):
            if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
            elif r.request.url.startswith('file:'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        await pg.add_init_script("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'%s', gfxAuto:false, laps:3, sound:false, opp:11, line:false, qualifying:'off'}))" % GFX)
        await pg.goto(f'{ROOT}/test.html#series={SER}&track={TRACK}&go=race')
        for k in range(120):
            if await pg.evaluate("!document.getElementById('boot') && window.__dbg && window.__dbg().race"): break
            await pg.wait_for_timeout(1000)
        # the player's car drives itself; run to mid-lap 1
        await pg.evaluate("""() => { const d = window.__dbg(), R = d.race, pc = R.player; pc.ai = {...R.cars.find(c => c.ai).ai}; pc.ai.off = pc.ai.tOff = 0;
          let k = 0; while (R.state !== 'run' && k < 480 * 40) { d.SIM.update(R, d.SIM.H); k++; } }""")
        await pg.evaluate(FF, 50)
        # 1. a car stopped on the track just ahead: double yellow for the player
        await pg.evaluate("""() => { const d = window.__dbg(), R = d.race, pc = R.player, T = d.SIM.T;
          const o = R.cars.filter(c => !c.player && !c.out && d.SIM.total(c) > d.SIM.total(pc)).sort((a, b) => d.SIM.total(a) - d.SIM.total(b))[0] || R.cars.find(c => !c.player);
          o.dmg.off[0] = true; o.u = o.v = o.vx = o.vz = o.r = 0; d.SIM.retire(o, R, 'Accident');
          const s = (pc.s + (d.SIM.SERIES.id === 'kart' ? 55 : 140)) % T.len, i = Math.floor(s / T.ds); const lat = -Math.sign(T.off[i] || 1) * (d.SIM.W - 1.6); o.x = T.px[i] + T.lx[i] * lat; o.z = T.pz[i] + T.lz[i] * lat; o.h = Math.atan2(T.fx[i], T.fz[i]) + 0.6; }""")
        await pg.evaluate(FF, 0.6)
        await pg.wait_for_timeout(1200)
        print('yellow', await pg.evaluate(STATE), flush=True)
        await pg.screenshot(path='shots/flags_yellow.png')
        await pg.evaluate("() => { const d = window.__dbg(), R = d.race; for (const c of R.cars) if (c.out) c.gone = true; R.fl.outs.length = 0; }")   # marshals clear it
        # 2. a second car stranded: safety car (not in karting)
        print('stranded', await pg.evaluate(STRAND, [6]))
        await pg.evaluate(FF, 3)
        if SER != 'kart': await pg.evaluate("() => { const d = window.__dbg(), R = d.race; if (!R.fl.sc && !R.fl.red) d.SIM.deploySC(R); }")   # in case the scene played out differently
        await pg.wait_for_timeout(1200)
        print('sc', await pg.evaluate(STATE), flush=True)
        await pg.screenshot(path='shots/flags_sc_hud.png')
        print('sc mesh', await pg.evaluate("""() => { const d = window.__dbg(), sc = d.race.fl.sc, g = d.scene.children.find(o => o.userData && o.userData.lamps);
          return g ? JSON.stringify({ vis: g.visible, pos: [g.position.x.toFixed(1), g.position.y.toFixed(1), g.position.z.toFixed(1)], sc: sc && [sc.x.toFixed(1), sc.z.toFixed(1)] }) : 'no safety car mesh'; }"""))
        if SER != 'kart' and await pg.evaluate('() => !!window.__dbg().race.fl.sc'):
            for name, f, l, y, fov in [('front', 6.5, 2.8, 1.4, 42), ('side', 0.3, -6.2, 1.3, 42), ('rear', -6.5, 2.2, 1.8, 42)]:
                await pg.evaluate("""([f,l,y,fov]) => { const d = window.__dbg(), sc = d.race.fl.sc, cam = d.cam; window.__camLock = true; if (!window.__upd) { window.__upd = d.SIM.update; d.SIM.update = () => {}; }   // hold the scene still
                  const sh = Math.sin(sc.h), ch = Math.cos(sc.h), cy = d.SIM.T.y[sc.idx];
                  cam.position.set(sc.x + sh*f + ch*l, cy + y, sc.z + ch*f - sh*l); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(sc.x, cy + .6, sc.z); }""", [f, l, y, fov])
                await pg.wait_for_timeout(900)
                await pg.screenshot(path=f'shots/flags_sc_{name}.png')
            await pg.evaluate("() => { window.__camLock = false; const d = window.__dbg(); d.SIM.update = window.__upd; window.__upd = null; }")
            await pg.evaluate(FF, 25)
            await pg.wait_for_timeout(1500)
            print('queue', await pg.evaluate(STATE), flush=True)
            await pg.screenshot(path='shots/flags_sc_queue.png')
        # 3. a pile-up: red flag, suspension, restart
        print('pile-up', await pg.evaluate(STRAND, [0, 1, 2]))
        await pg.evaluate(FF, 0.5)
        await pg.wait_for_timeout(800)
        print('red', await pg.evaluate(STATE), flush=True)
        await pg.screenshot(path='shots/flags_red.png')
        await pg.evaluate(FF, 3.5)
        await pg.wait_for_timeout(1200)
        print('suspended', await pg.evaluate(STATE), flush=True)
        await pg.screenshot(path='shots/flags_suspended.png')
        await pg.evaluate("() => { const d = window.__dbg(), R = d.race; let k = 0; while (R.state === 'red' && k < 480 * 20) { d.SIM.update(R, d.SIM.H); k++; } }")
        await pg.evaluate(FF, 2.5)
        await pg.wait_for_timeout(1000)
        print('restart', await pg.evaluate(STATE), flush=True)
        await pg.screenshot(path='shots/flags_restart.png')
        await pg.evaluate("() => { const d = window.__dbg(), R = d.race; let k = 0; while (R.state !== 'run' && k < 480 * 40) { d.SIM.update(R, d.SIM.H); k++; } }")
        await pg.evaluate(FF, 8)
        await pg.wait_for_timeout(1000)
        print('running', await pg.evaluate(STATE), flush=True)
        await pg.screenshot(path='shots/flags_after.png')
        print('errors', errs[:5])
        await b.close()
asyncio.run(main())
