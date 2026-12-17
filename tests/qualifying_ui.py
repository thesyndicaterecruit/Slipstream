"""Exercise Quick Race and the OSQ worker. Run python build.py test.html first."""
import os
from playwright.sync_api import sync_playwright
from graphics_test import ROOT, SHOTS, local_assets


def check(browser):
    page = browser.new_page(viewport={'width': 1064, 'height': 620}, reduced_motion='reduce')
    page.route('**/*', local_assets)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.requestAnimationFrame=fn=>window.frame=fn;
      localStorage.setItem('slipstream-hyper',JSON.stringify({
        track:'monzza',sound:false,gfx:'low',gfxAuto:false,opp:4,laps:5
      }));
      window.workers = 0;
      window.Worker = class extends Worker {
        constructor(url) {
          super(url);
          this.addEventListener('message', e=>{ if (e.data.result) workers++; });
        }
      };
    """)
    page.goto((ROOT/'test.html').as_uri())
    run = page.evaluate

    def click(selector):
        page.locator(selector).first.evaluate('el=>el.click()')

    def wait(condition):
        page.wait_for_function(condition, polling=100, timeout=90000)

    wait('!!window.frame')
    run("""()=>{
      window.draw=()=>frame(performance.now());
      window.drive=limit=>{
        const {SIM:s,race:r}=__dbg();
        while(!r.playerDone && r.clock<limit)s.update(r,s.H);
        draw();
      };
      window.resultOrder=()=>Array.from(document.querySelectorAll('#resTable tr'))
        .slice(1).map(r=>r.cells[1].textContent);
    }""")
    click('#quick')
    assert page.locator('[name=qualifying][value=off]').is_checked()
    click('#go')
    assert run("document.querySelector('#strategy').open")
    click('#cancelPlan')
    click('[name=qualifying][value=ghost]')
    run("()=>{document.getElementById('go').click();document.getElementById('qCancel').click()}")
    assert run('!__dbg().race && !document.querySelector("#qLoad").open')
    click('#go')
    wait('__dbg().race?.mode==="osq"')
    assert run("workers===1 && __dbg().meshes.size===1")
    run("drive(5.2)")
    assert page.locator('#lights i.on').count()==5
    assert run('__dbg().race.t===0')
    page.screenshot(path=SHOTS/'osq-lights.png',timeout=60000)
    run("drive(9)")
    assert run("""()=>{
      const {scene,race:r}=__dbg();
      return scene.getObjectByName('Qualifying ghost').visible &&
        r.cars.length===1 && r.player.draft===1 && r.player.dirty===1;
    }""")
    page.keyboard.press('h')
    run("draw()")
    assert not run("__dbg().scene.getObjectByName('Qualifying ghost').visible")
    # Use the game's AI to drive a complete lap, keeping the car in the player's seat.
    run("""()=>{
      const {SIM:s,race:r}=__dbg(), c=r.player;
      c.ai=s.createRace({mode:'race',opp:1,diff:.94,laps:3,seed:1}).cars.find(a=>a.ai).ai;
      c.ai.off=c.ai.tOff=c.lat-s.T.off[c.idx];
      drive(200);
    }""")
    wait('!document.getElementById("results").classList.contains("hidden")')
    order = run("resultOrder()")
    me = run('__dbg().race.player.name')   # the player's car carries the driver's name, never "You"
    assert len(order)==5 and me in order and 'You' not in order
    assert run('__dbg().race.player.bestLap>0')
    click('#bAgain')
    assert 'P'+str(order.index(me)+1) in page.locator('#planTrack').text_content()
    click('#cancelPlan')
    assert run('resultOrder()')==order
    click('#bAgain')
    click('#confirmPlan')
    assert run('__dbg().race.cars.map(c=>c.name)')==order
    assert run('__dbg().race.mode==="race" && __dbg().race.laps===5')
    page.keyboard.press('Escape')
    click('#bRestart')
    assert run('__dbg().race.cars.map(c=>c.name)')==order
    page.keyboard.press('Escape')
    click('#bQuit')
    click('#quick')
    click('[name=qualifying][value=solo]')
    run("window.Worker=undefined")
    click('#go')
    wait('__dbg().race?.mode==="osq"')
    run('drive(9)')
    assert run("workers===1 && !__dbg().scene.getObjectByName('Qualifying ghost').visible")
    page.keyboard.press('Escape')
    assert page.locator('#bRestart').is_hidden()
    click('#bRetire')
    run("draw()")
    wait('!document.getElementById("results").classList.contains("hidden")')
    assert run("resultOrder().at(-1)===__dbg().race.player.name")
    click('#bMenu')
    click('#practice')
    assert page.locator('[name=qualifying][value=solo]').is_hidden()
    click('#go')
    click('#confirmPlan')
    assert run("__dbg().race.mode==='practice' && __dbg().race.state==='run'")
    assert not errors, errors
    page.close()
    print('OSQ worker, cancel, ghost, fallback, race grid, restart and practice passed.')


if __name__=='__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        check(browser)
        browser.close()
