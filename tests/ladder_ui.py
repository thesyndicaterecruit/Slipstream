"""Browser coverage of series selection, contracts, save transitions and weekends.
Run python build.py test.html, then python tests/ladder_ui.py. WEEKEND=f2, f3
or kart runs an additional qualifying, retirement and race-resume check."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT/'test.html').as_uri()
SHOTS = ROOT/'shots'
SHOTS.mkdir(exist_ok=True)
WEEKEND = os.getenv('WEEKEND')
# Fix the finishing order only. Use the game's real grids, scoring and offers.
SEASON = """places=>{
  const sim=__dbg().SIM,car=sim.career,C=car.load(JSON.parse(localStorage.getItem('slipstream-career')));
  for(const pos of places){
    const roster=car.roster(C),slot=roster.indexOf(C.driver);
    const grid=roster.map((p,i)=>i).filter(i=>i!==slot);
    grid.push(...grid.splice(0,(C.round*7)%grid.length));
    grid.splice((pos||grid.length+1)-1,0,-1);
    const R=sim.createRace({mode:'race',laps:car.laps(C),format:car.format(C),opp:roster.length-1,team:C.team,
      seat:C.seat,grid:C.featureGrid||grid,roster,seed:14,diff:.95,auto:true,assist:{abs:true,tc:true,steer:true}});
    const field=R.cars.filter(d=>!d.player);
    field.splice((pos||field.length+1)-1,0,R.player);
    field.forEach((p,i)=>{
      p.out=!pos&&p.player;p.finished=!p.out;p.lap=R.laps+1;p.bestLap=70+i*.1;p.finishT=220+i;
    });
    if(!car.record(C,R))throw Error('Recording failed');
  }
  localStorage.setItem('slipstream-career',JSON.stringify(C));
  return [C.series,C.round,C.driver.overall,car.choices(C).map(o=>o.team)];
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=[
        '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    pg = browser.new_page(viewport=dict(width=1440,height=900), reduced_motion="reduce")
    pg.set_default_timeout(90000)
    errors=[]
    pg.on('pageerror',lambda e:(print("ERROR",e),errors.append(str(e))))
    pg.on('dialog',lambda d:d.accept())

    def handle(route):
        if 'three.min.js' in route.request.url:
            route.fulfill(path=str(ROOT/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif route.request.url.startswith('file:'):
            route.continue_()
        else:
            route.abort()

    pg.route('**/*',handle)
    # Stored once, from another file: storage opened by the very first script of a file:// page can come up empty or old
    pg.goto((ROOT/'package.json').as_uri())
    pg.evaluate("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low',gfxAuto:false,sound:false,laps:3,team:'alpain'}))")
    pg.add_init_script("""// Keep SwiftShader from spending the entire test drawing the garage.
    const raf=requestAnimationFrame.bind(window);
    requestAnimationFrame=fn=>fn.name!=='frame'?raf(fn):raf(function pump(t){
      if(window.__dbg && !__dbg().race && window.sawGarage)return raf(pump);
      window.sawGarage=true;fn(t);
    });""")

    def ready(sid):
        pg.wait_for_function("""s=>!!window.__dbg && __dbg().SIM.SERIES.id===s &&
            !document.querySelector('#boot')""",arg=sid,timeout=120000)

    def snap(name):
        pg.mouse.move(3,3)
        pg.wait_for_timeout(180)
        pg.screenshot(path=SHOTS/('Ladder-'+name+'.png'))
        print(name,pg.evaluate("""()=>Array.from(document.querySelectorAll('.cpPanel,.cpLeft,.cpPicker,.cpDecisions,.rack'))
          .filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>e.className)"""))

    def saved():
        return pg.evaluate("JSON.parse(localStorage.getItem('slipstream-career'))")

    def rescore(places):
        print("Season",pg.evaluate(SEASON,places))
        sid=saved()['series']
        pg.reload()
        ready(sid)
        pg.click('#careerMode')
        pg.wait_for_selector('#cRight')

    def advance(sid):
        pg.click('[data-contract*="-'+sid+'-"]')
        ready(sid)
        pg.wait_for_selector('#cRace')
        assert saved()['series']==sid

    def retire():
        pg.evaluate("()=>{const d=__dbg();d.SIM.retire(d.race.player,d.race);}")
        pg.wait_for_selector('#results:not(.hidden)')
        pg.click('#bAgain')

    pg.goto(PAGE)
    ready('f1')
    pg.click('#careerMode')
    pg.fill('#cFirst','Alex')
    pg.fill('#cLast','Mercer')
    target=WEEKEND or 'kart'
    assert pg.locator('[name=careerSeries]').count()==4
    pg.click('[name=careerSeries][value='+target+'] + span')
    assert pg.input_value('#cLast')=='Mercer'
    snap('Start-'+target)
    pg.click('#cNext')
    pg.click('#cNext')
    snap('Seats-'+target)
    pg.click('#cStart')
    ready(target)
    pg.wait_for_selector('.cpPanel')
    assert saved()['driver']['age']==dict(kart=15,f3=16,f2=17)[target]
    snap('Home-'+target)
    if WEEKEND:
        pg.click('#cRace')
        pg.wait_for_function("()=>window.__dbg&&__dbg().race?.mode==='osq'",timeout=180000)
        retire()
        if target!='kart':
            pg.click('#confirmPlan')
        pg.wait_for_function("()=>__dbg().race?.mode==='race'")
        race=pg.evaluate("""()=>{const r=__dbg().race;return [r.player.name,r.format,r.rolling,r.cars.length,r.laps]}""")
        print('Live start',race)
        assert race==['Alex Mercer',None if target=='kart' else 'sprint',target=='kart',22 if target=='f2' else 30,3 if target=='kart' else 2]
        retire()
        pg.wait_for_selector('.cpPanel')
        assert saved()['round']==1
        if target!='kart':
            grid=saved()['featureGrid']
            pg.reload()
            ready(target)
            pg.click('#careerMode')
            pg.click('#cRace')
            pg.click('#cancelPlan')
            pg.click('#cRace')
            pg.click('#confirmPlan')
            assert pg.evaluate("__dbg().race.format==='feature' && __dbg().race.laps===3")
            assert pg.evaluate("__dbg().race.cars.map(c=>c.di)")==grid
            retire()
            assert saved()['round']==2 and 'featureGrid' not in saved()
        print('Weekend passed',target)
    else:
        rescore([2,4,3])
        snap('Progress')
        rescore([1])
        snap('Promotion')
        pg.set_viewport_size(dict(width=390,height=844))
        snap('Phone')
        assert pg.locator('button[data-contract]').count()>=2
        pg.set_viewport_size(dict(width=1440,height=900))
        advance('f3')
        assert saved()['season']==2
        snap('Arrival')
        # Return to a junior save after playing in another category.
        pg.goto(PAGE+'#series=f1')
        pg.reload()
        ready('f1')
        pg.click('#careerMode')
        ready('f3')
        pg.wait_for_selector('.cpPanel')
        rescore([0,27,24,26]*5)
        snap('Release')
        assert pg.locator('[data-contract*="-f2-"]').count()==0
        assert 'withdrew' in pg.inner_text('.cpDecisions')
        advance('f3')
        assert saved()['driver']['academyId']=='independent' and saved()['season']==3
        rescore([2,1,3,2]*5)
        snap('Rebuild')
        assert pg.locator('#cpJoin').is_checked()
        advance('f2')
        assert saved()['driver']['academyId']!='independent'
        rescore([1,2,3,1]*6)
        snap('Graduation')
        advance('f1')
        pg.click('[data-cv=path]')
        assert pg.locator('.cpHistory>div').count()==4
        snap('Record')
        pg.click('#mkOpen')
        assert pg.locator('[data-market=seats]').count()==1
        print('Career ladder UI passed')
    assert not errors,errors
    browser.close()
