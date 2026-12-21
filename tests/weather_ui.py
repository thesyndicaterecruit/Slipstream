"""Build test.html and run with CHROME=/path/to/chromium. Uses a real local race and the bundled npm dependency."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json

root=Path(__file__).resolve().parents[1]
shots=Path(os.getenv('SHOTS',root/'shots'))
shots.mkdir(exist_ok=True)
track=os.getenv('TRACK','spa')
gfx=os.getenv('GFX','low')
mode=os.getenv('WEATHER','heavy')
label=os.getenv('LABEL','Weather')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=[
        '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    pg=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce')
    errors=[]
    def error(e):
        print('Error',e)
        errors.append(str(e))
    pg.on('pageerror',error)
    pg.on('console',lambda m: error(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    def handle(req):
        if 'three.min.js' in req.request.url:
            req.fulfill(path=str(root/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif req.request.url.startswith('file:'): req.continue_()
        else: req.abort()
    pg.route('**/*',handle)
    settings=dict(gfx='medium' if gfx=='auto' else gfx,gfxAuto=gfx=='auto',laps=5,track=track,team='haaz',
                  opp=16,qualifying='off',line=False,weather='dry',fps=0,sound=False)
    pg.add_init_script("localStorage.setItem('slipstream-hyper', JSON.stringify("+json.dumps(settings)+"))")
    pg.add_init_script("""{
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=f=>{if(f.name==='frame')window.tick=f;else return raf(f)};
      let seed=1073;
      Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    }""")
    pg.goto((root/'test.html').as_uri())
    pg.wait_for_function("window.__dbg && !document.getElementById('boot') && !!window.tick",timeout=85000)
    def snap(name):
        pg.mouse.move(1,1)
        pg.screenshot(path=shots/(label+'-'+name+'.png'),timeout=100000)
        print('Shot',name)
        assert not errors,errors
    pg.click('#quick')
    pg.select_option('#sWeather',mode)
    pg.click('#go')
    pg.wait_for_selector('#strategy[open]')
    assert pg.locator('.wxTile').count()==4
    assert pg.locator('.stint').first.locator('button').count()==5
    snap('Forecast')
    if mode=='heavy':
        pg.click('[data-stint="0"][data-tyre="S"]')
        assert 'aquaplaning' in pg.inner_text('#planNote')
        pg.click('[data-stint="0"][data-tyre="W"]')
    for width,height in [(390,844),(320,640),(844,390),(1366,768)]:
        pg.set_viewport_size({'width':width,'height':height})
        assert pg.evaluate("strategy.scrollWidth<=strategy.clientWidth+2"),width
        if width==390: snap('Phone')
    pg.click('#confirmPlan')
    pg.wait_for_function("!!__dbg().race")
    print('Grid',pg.evaluate("""()=>{const r=__dbg().race;return [r.weather?.mode,r.player.pit.compound,r.weather?.mean]}"""))
    if mode=='heavy': assert pg.evaluate("__dbg().race.player.pit.compound==='W'")
    pg.evaluate("""()=>{
       window.clock=performance.now();window.advance=()=>tick(clock+=42);
       const {race:R,SIM}=__dbg(), c=R.player;
       c.ai={...R.cars.find(o=>o.ai).ai}; c.ai.off=c.ai.tOff=c.lat-SIM.T.off[c.idx];
       for(let i=0;i<480*20&&(R.state!=='run'||R.t<6.4);i++)SIM.update(R,SIM.H);
       R.events.length=0;
       if(R.state!=='run')throw Error(R.state);
       advance();
    }""")
    print('Rendering',pg.evaluate("""()=>{const d=__dbg();return [d.race.player.u,d.renderer.info.render.calls]}"""))
    for i in range(9): pg.evaluate("advance()")
    assert pg.is_visible('#wxHud')
    snap('Chase')
    for cam in ['Onboard','Cockpit','Trackside']:
        pg.keyboard.press('c')
        pg.evaluate("advance()")
        snap(cam)
    pg.keyboard.press('t')
    if not pg.evaluate('__dbg().race.player.pit.call'): pg.keyboard.press('x')
    assert pg.evaluate("__dbg().race.player.pit.selected && __dbg().race.player.pit.call")
    assert not errors,errors
    browser.close()
    print('Weather UI passed')

