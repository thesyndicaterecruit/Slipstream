"""Build test.html and run with CHROME=/path/to/chromium. Uses a real local race and the bundled npm dependency."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json

root=Path(__file__).resolve().parents[1]
shots=Path(os.getenv('SHOTS',root/'shots'))
shots.mkdir(exist_ok=True)
track=os.getenv('TRACK','marinabae')
gfx=os.getenv('GFX','low')
mode=os.getenv('WEATHER','heavy')
label=os.getenv('LABEL','Radio')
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
    settings=dict(gfx='medium' if gfx=='auto' else gfx,gfxAuto=gfx=='auto',laps=5,track=track,team='mclaran',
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
    pg.set_default_timeout(75000)
    pg.click('#quick')
    pg.select_option('#sWeather',mode)
    pg.click('#go')
    if mode=='heavy':
        pg.click('[data-stint="0"][data-tyre="S"]')
    pg.click('#confirmPlan')
    pg.wait_for_function("!!__dbg().race")
    drive="""()=>{
       window.clock=performance.now();window.advance=()=>tick(clock+=42);
       const {race:R,SIM}=__dbg(), c=R.player;
       c.ai={...R.cars.find(o=>o.ai).ai}; c.ai.off=c.ai.tOff=c.lat-SIM.T.off[c.idx];
       for(let i=0;i<480*20&&(R.state!=='run'||R.t<6.4);i++)SIM.update(R,SIM.H);
       R.events.length=0;
       if(R.state!=='run')throw Error(R.state);
       advance();
    }"""
    pg.evaluate(drive)
    for i in range(5): pg.evaluate("advance()")
    print('Radio',pg.inner_text('#radioCard'),pg.evaluate("[__dbg().race.t,flagBox.hidden,radioCard.hidden]"))
    snap('Track')
    assert pg.is_visible('#radioCard')
    assert pg.evaluate("getComputedStyle(radioMast.querySelector('.rWave')).display==='flex'")
    initial=pg.evaluate("JSON.stringify(__dbg().race.player.pit)")
    if mode=='heavy':
        assert pg.is_visible('#radioAccept')
        pg.keyboard.press('n')
        assert pg.evaluate('radioCard.hidden')
        assert pg.evaluate("JSON.stringify(__dbg().race.player.pit)")==initial
    pg.keyboard.press('v')
    pg.wait_for_selector('#garageRadio[open]')
    pg.click('[data-ask="weather"]')
    snap('Desk')
    for ask in ['tyres','ahead','behind','team','car','race','rejoin','rivals','strategy']:
        pg.click('[data-ask="'+ask+'"]')
        print(ask,pg.inner_text('#rResponse'))
    assert pg.evaluate("JSON.stringify(__dbg().race.player.pit)")==initial
    if mode=='heavy':
        assert pg.is_visible('#rNo')
        pg.click('#rNo')
        assert pg.evaluate("JSON.stringify(__dbg().race.player.pit)")==initial
    pg.click('#rLog summary')
    assert pg.locator('#rEntries li').count()>=8
    pg.click('#rLog summary')
    for width,height in [(390,844),(320,640),(844,390),(1366,768)]:
        pg.set_viewport_size({'width':width,'height':height})
        assert pg.evaluate("garageRadio.scrollWidth<=garageRadio.clientWidth+1"),width
        if width==390:snap('Mobile')
    pg.click('[data-ask="strategy"]')
    if mode=='heavy':
        pg.click('#rYes')
        assert pg.evaluate("__dbg().race.player.pit.next==='W'&&__dbg().race.player.pit.call")
        pg.click('#rCancelStop')
        assert pg.evaluate("!__dbg().race.player.pit.call")
    pg.click('#rPlus')
    pg.click('[data-compound="I"]')
    pg.click('[data-wing="change"]')
    lap=int(pg.inner_text('#rLap'))
    pg.click('#rApply')
    assert pg.evaluate("__dbg().race.player.pit.plan[0].lap")==lap
    assert pg.evaluate("__dbg().race.player.pit.next==='I'&&__dbg().race.player.pit.wing==='change'")
    pg.click('[data-level="request"]')
    pg.keyboard.press('Escape')
    assert not pg.is_visible('#garageRadio')
    pg.keyboard.press('Escape')
    pg.click('#bRadio')
    assert pg.locator('[data-level="request"]').get_attribute('aria-pressed')=='true'
    pg.click('[data-level="normal"]')
    pg.click('#rBack')
    assert pg.is_visible('#pause')
    pg.click('#bRestart')
    pg.evaluate('advance()')
    assert pg.evaluate('__dbg().race.t===0 && radioCard.hidden')
    if mode=='heavy':
        pg.evaluate(drive)
        pg.keyboard.press('y')
        assert pg.evaluate("__dbg().race.player.pit.call&&__dbg().race.player.pit.next==='W'")
        pg.keyboard.press('x')
        assert pg.evaluate("!__dbg().race.player.pit.call")
    assert not errors,errors
    print('Radio UI passed')
    browser.close()
