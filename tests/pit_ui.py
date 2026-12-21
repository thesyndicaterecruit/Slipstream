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
      window.db=__dbg();window.car=db.race.player;window.pit=car.pit;
      window.advance=predicate=>{
        for(let i=0;i<480*45 && !predicate();i++) db.SIM.update(db.race,db.SIM.H);
        if(!predicate()) throw Error('Phase '+pit.phase+' at '+pit.d);
        frame(performance.now());
      };
    }""")
    assert run("pit.next==='H' && pit.plan[0].lap===2")
    page.keyboard.press('KeyX')
    assert not run("pit.call")
    page.keyboard.press('KeyK')
    assert run("pit.call")
    page.keyboard.press('KeyT')
    assert run("pit.next==='I'"), 'the key steps through the wet tyres too'
    page.keyboard.press('KeyT')
    page.keyboard.press('KeyT')
    assert run("pit.next==='S'")
    run("testPad.buttons[14]={pressed:true,value:1}")
    draw()
    draw()
    assert run("pit.wing==='change'")
    run("testPad.buttons[14]={pressed:false,value:0}")
    draw()
    shot('grid')
    run("""() => {
      const r=db.race,c=car,T=db.SIM.T;
      r.state='run';r.t=108;r.cars.forEach(o=>{if(o!==c)o.gone=true});
      c.hold=false;c.lap=c.maxLap=1;c.sec=2;
      const i=T.w(Math.round(-323/T.ds));c.s=c.prevS=i*T.ds;c.idx=i;c.lat=0;
      c.x=T.px[i];c.z=T.pz[i];c.h=Math.atan2(T.fx[i],T.fz[i]);
      c.u=60;c.vx=T.fx[i]*60;c.vz=T.fz[i]*60;c.w.fill(60/c.P.R);c.gear=5;
      pit.wear=.73;
      advance(()=>pit.phase==='lane');
    }""")
    page.keyboard.press('KeyT')
    assert run("pit.next==='M'")
    page.keyboard.press('KeyR')
    assert run("pit.phase==='lane'")
    run("advance(()=>pit.phase==='service' && pit.elapsed>pit.tyreTime*.39)")
    assert run("db.meshes.get(car).pivots.every(p=>!p.visible)")
    shot('wheel-change')
    run("advance(()=>pit.elapsed>pit.tyreTime+1.8)")
    assert run("db.meshes.get(car).pivots.every(p=>p.visible) && pit.compound==='M'")
    assert 'Front wing' in page.locator('#pitHeadline').text_content()
    shot('wing')
    run("advance(()=>!pit.phase)")
    assert run("car.lap===2 && pit.history.length===1 && pit.call")
    assert run("db.renderer.getContext().getError()===0")
    run("db.showResults()")
    assert 'wing' in page.locator('#resTable').text_content()
    assert not errors, errors
    page.close()
    print('Race strategy, keyboard and gamepad remapping, service and results passed.')


if __name__=='__main__':
    with sync_playwright() as play:
        browser=play.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        test_pits(browser)
        browser.close()
