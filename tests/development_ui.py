"""Drive the development desk with a saved F1 season. Use LIVE=1 to check on-track specs."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SHOTS=ROOT/'shots'
SHOTS.mkdir(exist_ok=True)
# Deterministic racing order for these menu fixtures. The simulation still plans,
# pays for and tests all parts and engine upgrades and runs the market.
SEED="""([year,round])=>{
  const sim=__dbg().SIM,car=sim.career, m=car.market;
  const c=car.create('faston',0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy:'faston',developmentSeed:9});
  c.driver.deal.end=2035;
  while(m.year(c)<year || c.round<round){
    if(car.done(c)){car.nextSeason(c);continue}
    const order=c.market.order;
    const rows=m.grid(c).sort((a,b)=>order.indexOf(a.team)-order.indexOf(b.team)).map((p,i)=>({
      team:p.team,name:p.name,player:p===c.driver,grid:i+1,pos:i+1,points:car.POINTS[i]||0,pen:0,out:false,best:84+i*.16,l1:i+1}));
    const e={rows,track:car.trackOf(c),round:c.round,season:c.season,order};
    c.results.push(e);c.round++;car.rate(c,e);m.finishRound(c,e);
  }
  localStorage.setItem('slipstream-career',JSON.stringify(c));
}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=[
        '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1472,'height':960},reduced_motion="reduce")
    page.set_default_timeout(90000)
    errors=[]
    page.on('pageerror',lambda e:(print("ERROR",e),errors.append(str(e))))
    page.on('dialog',lambda d:d.accept())

    def route(r):
        if 'three.min.js' in r.request.url:
            r.fulfill(path=str(ROOT/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif r.request.url.startswith('file:'):
            r.continue_()
        else:
            r.abort()
    page.route('**/*',route)
    # Stored once, from another file: storage opened by the very first script of a file:// page can come up empty or old
    page.goto((ROOT/'package.json').as_uri())
    page.evaluate("auto=>localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:auto,laps:3,sound:false}))",bool(os.getenv('AUTO')))
    page.add_init_script("""const raf=requestAnimationFrame.bind(window);
       requestAnimationFrame=fn=>fn.name!=='frame'?raf(fn):raf(function pump(t){
         if(window.__dbg && !__dbg().race && window.sawGarage)return raf(pump);
         window.sawGarage=true;fn(t);
       });""")
    def ready():
        page.wait_for_function("!!window.__dbg && !document.querySelector('#boot')")
    def snap(name):
        page.mouse.move(2,2)
        page.wait_for_timeout(140)
        page.screenshot(path=SHOTS/('Development-'+name+'.png'))
        wide=page.evaluate("""()=>[...document.querySelectorAll('.rdDetail,.rdBoard,.rdMetrics,.rdLayout,.rdBar,.rdHero,.rdMobile,.rdTitle')]
          .filter(t=>t.scrollWidth>t.clientWidth+3).map(t=>[t.className,t.scrollWidth-t.clientWidth])""")
        print(name,'horizontal overflow',wide)
        assert not wide
    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('slipstream-career'))")
    def desk(y=None,r=0):
        if y:page.evaluate(SEED,[y,r])
        page.reload()
        ready()
        page.click('#careerMode')
        page.click('#rdOpen')
        assert page.locator('[data-constructor-id]').count()==11
    def tab(name):
        page.click('.mkNav [data-rd='+name+']')

    page.goto((ROOT/'test.html').as_uri())
    ready()
    desk(2027,0)
    assert page.locator('.rdGraph g').count()==12
    snap('Launch')
    desk(2027,3)
    tab('parts')
    page.select_option('#rdFocus','0')
    assert saved()['market']['dev']['teams']['faston']['request']==0
    snap('Factory')
    desk()
    tab('parts')
    assert page.input_value('#rdFocus')=='0'
    page.click('[data-constructor-id=mercedeez]')
    assert not page.locator('#rdFocus').count()
    page.click('[data-log="1"]')
    assert page.locator('.rdFeed article').count()>3
    page.click('#rdBack')
    page.wait_for_selector('#cRace')
    desk(2027,9)
    snap('Performance')
    tab('pu')
    assert 'ADUO' in page.inner_text('.rdDetail')
    snap('Engines')
    tab('parts')
    assert 'Rejected' in page.text_content('.rdDetail')
    snap('Reports')
    tab('rules')
    snap('Regulations')
    page.set_viewport_size(dict(width=390,height=844))
    for k in ['rules','parts','pu','car']:
        tab(k)
        snap('Phone-'+k)
    page.select_option('#rdTeam','oddi')
    assert 'Oddi' in page.inner_text('.rdHero')
    page.set_viewport_size(dict(width=1366,height=768))
    desk(2032,0)
    page.click('[data-year="1"]')
    snap('History')
    page.click('[data-constructor-id=calidac]')
    tab('pu')
    assert 'General Motion' in page.inner_text('.rdMetrics')
    snap('V8')
    page.keyboard.press('Escape')
    page.wait_for_selector('#cRace')
    if os.getenv('LIVE'):
        page.click('#cRace')
        page.wait_for_function("!!window.__dbg && __dbg().race?.mode==='osq'",timeout=180000)
        assert page.evaluate("__dbg().race.player.P.drive===100000 && __dbg().race.player.team.cylinders===8")
        page.evaluate("()=>{const d=__dbg();d.SIM.retire(d.race.player,d.race)}")
        page.click('#bAgain')
        page.click('#confirmPlan')
        page.wait_for_function("__dbg().race?.mode==='race'")
        assert page.evaluate("""()=>{const r=__dbg().race;return r.cars.length===22 && r.cars.every(c=>
          c.team.specKey&&c.P.drive===100000&&c.P.otPower===200000&&Number.isFinite(c.pit.box)) &&
          r.cars.find(c=>c.team.id==='calidac').team.pu==='gm'}""")
        print('V8 qualifying and race grids passed')
    assert not errors,errors
    browser.close()
    print('Development UI passed')
