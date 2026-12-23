"""Run after python build.py test.html. Use CHROME to pick a Chromium binary."""
import os
from playwright.sync_api import sync_playwright
from graphics_test import ROOT, SHOTS, local_assets


def test_pits(browser):
    page = browser.new_page(viewport={'width': 1180, 'height': 680})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', local_assets)
    page.add_init_script("""
        window.requestAnimationFrame=fn=>window.frame=fn;
        localStorage.setItem('slipstream-hyper',JSON.stringify({
          track:'marinabae', laps:5, sound:false, gfx:'low', gfxAuto:false, opp:1, fps:0
        }));
        window.testPad={connected:true, axes:[0],buttons:Array.from({length:17},
            ()=>({pressed:false,value:0}))};
        navigator.getGamepads=()=>[testPad];
    """)
    page.goto((ROOT/'test.html').as_uri())
    page.wait_for_function('!!window.frame', polling=200, timeout=90000)
    run = page.evaluate

    def click(selector):
        page.locator(selector).first.evaluate('el=>el.click()')

    def draw():
        run('frame(performance.now())')

    def shot(name):
        page.screenshot(path=SHOTS/('pit-'+name+'.png'),timeout=60000)

    draw()
    click('#quick')
    click('#go')
    click('[data-stops="2"]')
    assert run("document.querySelectorAll('[data-stop]').length===2")
    click('[data-stops="1"]')
    click('[data-stint="1"][data-tyre="H"]')
    assert run("document.querySelector('#stintSummary').textContent.includes('Hard')")
    shot('strategy')
    click('#bindings summary')
    click('[data-device="keys"][data-action="box"]')
    page.keyboard.press('KeyW')
    assert 'Reserved' in page.locator('#bindStatus').text_content()
    click('[data-device="keys"][data-action="box"]')
    page.keyboard.press('KeyV')
    assert 'Reserved' in page.locator('#bindStatus').text_content(), 'V answers the team radio'
    page.keyboard.press('KeyK')
    click('[data-device="pad"][data-action="wing"]')
    draw()
    run("testPad.buttons[14]={pressed:true,value:1}")
    draw()
    run("testPad.buttons[14]={pressed:false,value:0}")
    assert run("JSON.parse(localStorage.getItem('slipstream-hyper')).pitPad.wing===14")
    click('#confirmPlan')
    draw()
    run("""() => {
      // Everything the test needs sits in one object. A global called pit once hid a missing
      // variable of that name in the game, and every stop froze the picture for players.
      window.lab={db:__dbg()};lab.car=lab.db.race.player;lab.pit=lab.car.pit;
      lab.advance=predicate=>{
        for(let i=0;i<480*45 && !predicate();i++) lab.db.SIM.update(lab.db.race,lab.db.SIM.H);
        if(!predicate()) throw Error('Phase '+lab.pit.phase+' at '+lab.pit.d);
        frame(performance.now());
      };
    }""")
    assert run("lab.pit.next==='H' && lab.pit.plan[0].lap===2")
    page.keyboard.press('KeyX')
    assert not run("lab.pit.call")
    page.keyboard.press('KeyK')
    assert run("lab.pit.call")
    page.keyboard.press('KeyT')
    assert run("lab.pit.next==='I'"), 'the key steps through the wet tyres too'
    page.keyboard.press('KeyT')
    page.keyboard.press('KeyT')
    assert run("lab.pit.next==='S'")
    run("testPad.buttons[14]={pressed:true,value:1}")
    draw()
    draw()
    assert run("lab.pit.wing==='change'")
    run("testPad.buttons[14]={pressed:false,value:0}")
    draw()
    shot('grid')
    run("""() => {
      const r=lab.db.race,c=lab.car,T=lab.db.SIM.T;
      r.state='run';r.t=108;r.cars.forEach(o=>{if(o!==c)o.gone=true});
      c.hold=false;c.lap=c.maxLap=1;c.sec=2;
      const i=T.w(Math.round(-323/T.ds));c.s=c.prevS=i*T.ds;c.idx=i;c.lat=0;
      c.x=T.px[i];c.z=T.pz[i];c.h=Math.atan2(T.fx[i],T.fz[i]);
      c.u=60;c.vx=T.fx[i]*60;c.vz=T.fz[i]*60;c.w.fill(60/c.P.R);c.gear=5;
      lab.pit.wear=.73;
      lab.advance(()=>lab.pit.phase==='lane');
    }""")
    page.keyboard.press('KeyT')
    assert run("lab.pit.next==='M'")
    page.keyboard.press('KeyR')
    assert run("lab.pit.phase==='lane'")
    run("lab.advance(()=>lab.pit.phase==='service' && lab.pit.elapsed>lab.pit.tyreTime*.39)")
    assert run("lab.db.meshes.get(lab.car).pivots.every(p=>!p.visible)")
    shot('wheel-change')
    run("lab.advance(()=>lab.pit.elapsed>lab.pit.tyreTime+1.8)")
    assert run("lab.db.meshes.get(lab.car).pivots.every(p=>p.visible) && lab.pit.compound==='M'")
    assert 'Front wing' in page.locator('#pitHeadline').text_content()
    shot('wing')
    run("lab.advance(()=>!lab.pit.phase)")
    assert run("lab.car.lap===2 && lab.pit.history.length===1 && lab.pit.call")
    assert run("lab.db.renderer.getContext().getError()===0")
    run("lab.db.showResults()")
    assert 'wing' in page.locator('#resTable').text_content()
    assert not errors, errors
    page.close()


def test_every_frame(browser):
    """Draw a whole stop, from turn-in to rejoining, in each camera and with a new front wing."""
    page = browser.new_page(viewport={'width': 480, 'height': 270})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', local_assets)
    page.add_init_script("""
        window.requestAnimationFrame=fn=>window.frame=fn;
        localStorage.setItem('slipstream-hyper',JSON.stringify({
          track:'monzza', laps:5, sound:false, gfx:'low', gfxAuto:false, opp:1, fps:0
        }));
    """)
    page.goto((ROOT/'test.html').as_uri())
    page.wait_for_function('!!window.frame', polling=200, timeout=90000)
    page.evaluate('frame(performance.now())')
    for selector in ('#quick', '#go', '#confirmPlan'):
        page.locator(selector).first.evaluate('el=>el.click()')
    for camera in range(4):
        seen = page.evaluate("""camera => {
          const db=__dbg(),r=db.race,c=r.player,T=db.SIM.T,seen={};
          r.state='run';r.t=108+camera*60;r.cars.forEach(o=>{if(o!==c)o.gone=true});
          c.hold=false;c.lap=c.maxLap=1;c.sec=2;
          const i=T.w(Math.round(-312/T.ds));c.s=c.prevS=i*T.ds;c.idx=i;c.lat=0;
          c.x=T.px[i];c.z=T.pz[i];c.h=Math.atan2(T.fx[i],T.fz[i]);
          c.u=60;c.vx=T.fx[i]*60;c.vz=T.fz[i]*60;c.w.fill(60/c.P.R);c.gear=5;
          c.pit.call=true;c.pit.wing=camera%2?'change':'keep';
          for(let k=0;k<240;k++) {
            for(let n=0;n<72;n++)db.SIM.update(r,db.SIM.H);
            const before=db.renderer.info.render.frame;
            frame(performance.now());   // a step that fails is reported as a page error
            if(db.renderer.info.render.frame===before)throw Error('Nothing drawn in '+c.pit.phase);
            const phase=c.pit.phase||'track';
            seen[phase]=(seen[phase]||0)+1;
            if(phase==='track'&&seen.merge)return seen;
          }
          throw Error('Still in '+c.pit.phase+' at '+c.pit.d);
        }""", camera)
        assert {'entry', 'lane', 'service', 'exit', 'merge', 'track'} <= set(seen), (camera, seen)
        assert seen['service'] > 8, (camera, seen)
        page.keyboard.press('KeyC')
    page.evaluate('new Promise(done=>setTimeout(done,60))')
    page.wait_for_timeout(200)
    assert not errors, errors
    page.close()


if __name__=='__main__':
    with sync_playwright() as play:
        browser=play.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        test_pits(browser)
        test_every_frame(browser)
        browser.close()
        print('Race strategy, keyboard and gamepad remapping, service, every frame of a stop and results passed.')
