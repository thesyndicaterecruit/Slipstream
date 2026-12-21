"""Paddock News on desktop and mobile. Build test.html first."""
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
        page.screenshot(path=SHOTS/('News-'+name+'.png'))
        wide=page.evaluate("""()=>[...document.querySelectorAll('#newsArticle,.pnPage,.pnTools,.pnHero,.pnItem,.pnText,.pnRail,.pnNav,.pnData,.pnBy,.pnLayout')]
          .filter(t=>t.scrollWidth>t.clientWidth+3).map(t=>[t.className,t.scrollWidth-t.clientWidth])""")
        print(name,'horizontal overflow',wide)
        assert not wide
    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('slipstream-career'))")
    def desk(y=None,r=0):
        if y: page.evaluate(SEED,[y,r])
        page.reload()
        ready()
        page.click('#careerMode')
        if y:snap('Hub')
        page.click('#newsOpen')
        page.wait_for_selector('.pnItem')

    def tab(view):
        page.click('[data-shelf='+view+']')
    def topic(label):
        page.select_option('#newsTopic',label)

    page.goto((ROOT/'test.html').as_uri())
    ready()
    desk(2027,8)
    snap('Desk')
    tab('follow')
    assert page.is_visible('.pnEmpty')
    tab('rumours')
    snap('Rumours')
    # The market can produce a different signing even with the same finishing
    # order. Exercise a resolved story and its original report in this save.
    items=saved()['market']['press']['items']
    old,follow=next((a,b) for b in items for a in items
        if a.get('outcome')==b['id'] and a['id'] in b.get('related',[])
        and a['thread']==b['thread'] and a['data'].get('who')
        and a['data']['who']==b['data'].get('who'))
    query=old['data']['who'].lower()
    before=sum(1 for i in items if i.get('read'))
    page.fill('#newsSearch',query)
    assert sum(1 for i in saved()['market']['press']['items'] if i.get('read'))==before
    assert page.locator('.pnItem').count()>=2
    tab('all')
    page.fill('#newsSearch',query)
    page.click(f'[data-story="{follow["id"]}"]')
    page.click('#newsFollow')
    assert len(saved()['market']['press']['following'])==1
    snap('FollowUp')
    page.click(f'.pnThread [data-jump="{old["id"]}"]')
    assert page.locator('.pnVerdict').count()
    print('Old report',page.text_content('.pnVerdict'))
    page.click('.pnVerdict')
    page.keyboard.press('Escape')
    tab('all')
    for label in ['Garage','Fans','Juniors','Tech','Rules','Titles','Paddock']:
        topic(label)
        assert page.locator('.pnItem').count()
        if label=='Fans':assert page.locator('blockquote').count()==2
        snap(label)
    page.click('.pnItem')
    tab('mine')
    assert page.locator('.pnItem').count()>0
    tab('all')
    page.click('#newsMore')
    assert page.locator('.pnItem').count()>36
    page.click('#newsRead')
    assert all(i.get('read') for i in saved()['market']['press']['items'])
    page.click('#newsBack')
    page.wait_for_selector('#cRace')
    desk()
    tab('follow')
    assert page.locator('.pnItem').count()>=2
    page.set_viewport_size(dict(width=390,height=844))
    page.wait_for_timeout(170)
    if page.is_visible('#newsArticle'):page.click('#newsBack')
    tab('all')
    snap('Phone')
    page.locator('.pnItem').first.click()
    snap('Article')
    page.click('#newsBack')
    page.set_viewport_size(dict(width=1366,height=768))
    topic('Tech')
    page.click('[data-route=rdOpen]')
    page.wait_for_selector('#rdBack')
    page.click('#rdBack')
    page.wait_for_selector('#newsOpen')
    # Load a junior career in its own series and exercise the alternate hub.
    page.evaluate("localStorage.removeItem('slipstream-career')")
    page.goto((ROOT/'test.html').as_uri()+'#series=f3')
    page.reload()
    ready()
    page.evaluate('''()=>{
      const sim=__dbg().SIM,j=sim.career;
      if(sim.SERIES.id!=='f3')throw Error('Series switch failed');
      const p=j.create(sim.TEAMS[0].id,0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy:'redbulb',developmentSeed:18});
      for(let i=0;i<3;i++){
        const r=sim.createRace({mode:'race',team:p.team,seat:0,opp:sim.profiles.length-1,roster:j.roster(p),diff:.95,
          seed:4,laps:1,format:j.format(p),grid:p.featureGrid});
        const field=r.cars.slice().sort((a,b)=>Number(b.player)-Number(a.player));
        field.forEach((k,i)=>{k.finished=true;k.lap=2;k.finishT=120+i;k.bestLap=80+i;});
        if(!j.record(p,r))throw Error('Cannot score race');
      }
      localStorage.setItem('slipstream-career',JSON.stringify(p));
    }''')
    desk()
    tab('mine')
    snap('Junior')
    assert 'F3' in page.text_content('#newsArticle')
    topic('Racing')
    assert page.is_visible('.pnData')
    page.click('#newsBack')
    page.wait_for_selector('.cpPanel')
    assert not errors,errors
    browser.close()
    print('News UI passed')
