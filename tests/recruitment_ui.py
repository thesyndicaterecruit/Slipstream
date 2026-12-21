"""Playwright checks for Career → Driver market → Team plans.
Build index.html and test.html before running. Set AUTO=1 for auto graphics.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / 'shots'
SHOTS.mkdir(exist_ok=True)
# Only choose results. Scouting, contracts and car decisions use the real simulation.
START = """(num)=>{
  const car=__dbg().SIM.career,m=car.market;
  const c=car.create('haaz',1,5,{name:'Alex Mercer',nation:'Britain',num:78,academy:'ferrarei',developmentSeed:145});
  let seed=145;
  for(const position of [11,9,7,10,8,7,8].slice(0,num)){
    const order=c.market.order;
    const field=()=>{
      const rating=p=>order.indexOf(p.team)*1.6-(p.overall-80)*.21+5*(seed=seed*16807%2147483647)/2147483647;
      const all=car.roster(c).map(p=>({p,v:rating(p)})).sort((a,b)=>a.v-b.v).map(x=>x.p);
      for(const [id,pos] of Object.entries({you:position,had:19,ver:1,law:6}))
        all.splice(pos-1,0,all.splice(all.findIndex(p=>p.id===id),1)[0]);
      return all;
    };
    const grid=field(),rows=field().map((p,i)=>({name:p.name,player:p===c.driver,team:p.team,pos:i+1,grid:grid.indexOf(p)+1,
      out:false,points:car.POINTS[i]||0,pen:0,best:84+i*.19,l1:i+1}));
    const e={rows,track:car.trackOf(c),round:c.round,season:c.season,order};
    c.results.push(e);c.round++;car.rate(c,e);m.finishRound(c,e);
  }
  return JSON.stringify(c);
}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=[
        '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':970},reduced_motion='reduce')
    errors=[]
    page.set_default_timeout(75000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        if 'three.min.js' in r.request.url:
            r.fulfill(path=str(ROOT/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif r.request.url.startswith('file:'):r.continue_()
        else:r.abort()
    page.route('**/*',route)
    # Stored once, from another file: storage opened by the very first script of a file:// page can come up empty or old
    page.goto((ROOT/'package.json').as_uri())
    page.evaluate("auto=>localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:auto,laps:3,sound:false}))",bool(os.getenv('AUTO')))
    page.add_init_script("""const raf=requestAnimationFrame.bind(window);
      requestAnimationFrame=fn=>fn.name==='frame'?raf(t=>{if(!window.sawGarage){window.sawGarage=true;fn(t)}}):raf(fn);
      """)
    def snap(name):
        page.mouse.move(1,1)
        page.wait_for_timeout(100)
        page.screenshot(path=SHOTS/('Recruitment-'+name+'.png'))
        widths=page.evaluate("""()=>[...document.querySelectorAll('#cBody,.mkNav,.mkScroll,.mkLayout,.mkOffer,.mkPair,.mkPlannedSeat,.mkPlanClub')]
          .filter(t=>t.scrollWidth>t.clientWidth+3).map(t=>t.className)""")
        print(name,'overflow',widths,'errors',errors)
        assert not errors and not widths
        assert all(x not in page.inner_text('#cBody') for x in ['undefined','NaN','[object Object]'])
    def click(css):
        page.locator(css).first.click(timeout=10000)
    def open_market(save=None):
        if save:page.evaluate("data=>localStorage.setItem('slipstream-career',data)",save)
        page.goto((ROOT/'index.html').as_uri()) if page.url.endswith('test.html') else page.reload()
        page.wait_for_function("!document.querySelector('#boot') && !window.__dbg")
        click('#careerMode')
        click('#mkOpen')
        click('[data-market=plans]')
        assert page.locator('#mkClub option').count()==11
    page.goto((ROOT/'test.html').as_uri())
    page.wait_for_function("!!window.__dbg && !document.querySelector('#boot')")
    four=page.evaluate(START,4)
    seven=page.evaluate(START,7)
    open_market(four)
    for club in page.locator('#mkClub option').evaluate_all("options=>options.map(o=>o.value)"):
        page.select_option('#mkClub',club)
        assert page.locator('.mkPlannedSeat').count()==2
    page.select_option('#mkClub','mclaran')
    assert page.locator('#mkContact').is_disabled()
    page.select_option('#mkClub','haaz')
    snap('Plans')
    click('#mkContact')
    assert 'Offer received' in page.inner_text('#cBody')
    click('.mkAgent [data-market=offers]')
    assert 'Proposed role' in page.inner_text('#cBody')
    assert 'Young challenger' in page.inner_text('.mkDetail')
    snap('Offer')
    open_market()
    assert 'Offer received' in page.inner_text('#cBody')
    page.select_option('#mkClub','willyams')
    assert page.locator('#mkContact').is_disabled()
    open_market(four)
    page.select_option('#mkClub','mercedeez')
    click('#mkContact')
    assert page.locator('#mkContact').is_disabled()
    assert 'six starts' in page.inner_text('#cBody')
    snap('Reply')
    click('.mkPlannedSeat button')
    assert page.locator('.mkSeat.picked').count()==1
    assert 'Coaching focus' in page.text_content('#cBody')
    click('.mkClubLink')
    assert page.input_value('#mkClub')=='mercedeez'
    open_market(seven)
    page.select_option('#mkClub','redbulb')
    snap('Strategy')
    page.set_viewport_size({'width':1366,'height':768})
    page.select_option('#mkClub','willyams')
    snap('Laptop')
    page.set_viewport_size({'width':390,'height':844})
    page.select_option('#mkClub','haaz')
    snap('Phone')
    page.locator('.mkPair').scroll_into_view_if_needed()
    snap('PhoneSeats')
    page.keyboard.press('Escape')
    page.wait_for_selector('#mkOpen')
    assert not errors,errors
    browser.close()
    print('Recruitment UI passed')
