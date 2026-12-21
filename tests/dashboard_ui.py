"""Test the shipped Career dashboard. Build index.html first, set AUTO=1 for Auto graphics."""
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / 'shots'
SHOTS.mkdir(exist_ok=True)

# Score controlled races with the actual race recorder, then let the market
# decide when to offer a seat. No database, interface or save fields are mocked.
SEED = """
const make=new Function('THREE',require('fs').readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const sim=make(),car=sim.career,save={};
const c=car.create('haaz',1,5,{name:'Alex Mercer',nation:'Britain',num:78,academy:'ferrarei',developmentSeed:145});
for(const pos of [11,9,7,10,8,4,2,9,5,7,12,6]){
  const roster=car.roster(c),order=c.market.order;
  const grid=roster.map((p,i)=>i).filter(i=>roster[i]!==c.driver).sort((a,b)=>order.indexOf(roster[a].team)-order.indexOf(roster[b].team));
  grid.splice(pos+1,0,-1);
  const race=sim.createRace({mode:'race',opp:roster.length-1,roster,team:c.team,seat:c.seat,laps:c.laps,grid,seed:6,diff:.95});
  const field=race.cars.filter(x=>!x.player);
  field.splice(pos-1,0,race.player);
  field.forEach((d,i)=>{d.finished=true;d.lap=6;d.bestLap=d.player&&pos===7?72:76+.16*i;d.finishT=400+2*i;});
  if(!car.record(c,race))throw Error('Cannot score race');
  if(c.round===9)save.race=JSON.stringify(c);
  if(!save.due&&c.market.offers.some(o=>o.expires===c.round))save.due=JSON.stringify(c);
}
car.nextSeason(c);
save.reserve=JSON.stringify(c);
console.log(JSON.stringify(save));
"""
saves = json.loads(subprocess.check_output(['node', '-e', SEED], cwd=ROOT))
assert 'due' in saves and json.loads(saves['reserve'])['market']['reserve']

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or None, args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1500, 'height': 980}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: (errors.append(str(error)), print(error)))
    page.set_default_timeout(75000)

    def route(request):
        if 'three.min.js' in request.request.url:
            request.fulfill(path=str(ROOT / 'node_modules/three/build/three.min.js'), content_type='application/javascript')
        elif request.request.url.startswith('file:'):
            request.continue_()
        else:
            request.abort()

    page.route('**/*', route)
    # Stored once, from another file: storage opened by the very first script of a file:// page can come up empty or old
    page.goto((ROOT / 'package.json').as_uri())
    page.evaluate("""([auto,save])=>{localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:auto,sound:false}));
      localStorage.setItem('slipstream-career',save);}""", [bool(os.getenv('AUTO')), saves['race']])
    page.add_init_script("""const raf=requestAnimationFrame.bind(window);
      requestAnimationFrame=fn=>fn.name==='frame'?raf(t=>{if(!window.firstFrame){window.firstFrame=true;fn(t)}}):raf(fn);
    """)

    def click(selector):
        page.locator(selector).first.click(timeout=10000)

    def start(key=None):
        if key:
            page.evaluate("s=>localStorage.setItem('slipstream-career',s)", saves[key])
            page.reload()
        else:
            page.goto((ROOT / 'index.html').as_uri())
        page.wait_for_function("!window.__dbg && !document.querySelector('#boot')")
        click('#careerMode')
        page.wait_for_selector('#cRace')

    def check(name=None):
        page.mouse.move(0, 0)
        page.wait_for_timeout(120)
        overflow = page.evaluate("""()=>[...document.querySelectorAll(
          '#careerPage,#careerBar,#crNav,.crGrid,.crWeekend,.crBrief,.crHeadline,.crPoster,.crItem,.crDuel,#cBody,#cRight,.mkNav,.gh,.cDriver')]
          .filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>[x.id||x.className,x.scrollWidth-x.clientWidth])""")
        assert not overflow, (name, overflow)
        assert not errors, errors
        assert all(k not in page.inner_text('#careerPage') for k in ['undefined', 'NaN', '[object Object]'])
        if name:
            page.screenshot(path=SHOTS / ('Career-' + name + '.png'))
            print(name, 'passed')

    start()
    assert page.locator('#crCalendar button').count() == 12
    assert page.locator('#crCalendar .fastest').count() == 1
    assert page.locator('.crHeadline').count() == 3
    assert page.text_content('#mkOpen i') == str(len(json.loads(saves['race'])['market']['offers']))
    check('Overview')
    saved = page.evaluate("localStorage.getItem('slipstream-career')")
    click('[data-preview="10"]')
    assert not page.locator('#cRace').count() and 'Interlagoon' in page.text_content('#crEvent')
    page.keyboard.press('Escape')
    assert 'Marina Bae' in page.text_content('#crEvent')
    assert page.evaluate("localStorage.getItem('slipstream-career')") == saved

    click('[data-round="2"]')
    assert page.locator('.cRound .me .fl').count() == 1
    click('[data-rv="1"]')
    assert 'Monoco' in page.text_content('.cRoundHead')
    click('[data-cv=drivers]')
    click('.cDrivers .me .crLink')
    assert page.input_value('[data-hkey=driver]') == 'you'
    assert page.locator('.hbByYear').count() == 1
    page.keyboard.press('Escape')
    assert page.evaluate("document.activeElement.matches('.cDrivers .me .crLink')")
    click('[data-cv=teams]')
    click('.cTable .me .cTeam .crLink')
    assert page.input_value('[data-hkey=team]') == 'haaz'
    click('#hbBack')
    click('.crDuel [data-target=mates]')
    assert page.input_value('[data-hkey=s]') == 'all'
    click('#hbBack')
    click('.crPlayer')
    assert page.is_visible('.cDriver')
    click('#crHome')
    click('.crItem[data-section=car]')
    assert page.is_visible('.rdFeed')
    click('#rdBack')
    click('.crItem[data-target=plans]')
    assert page.input_value('#mkClub') == 'haaz'
    click('#crHome')
    lead = page.locator('.crHeadline').nth(1)
    title = lead.locator('b').text_content()
    prior = [a['id'] for a in json.loads(saved)['market']['press']['items'] if a.get('read')]
    story = int(lead.get_attribute('data-target'))
    lead.click()
    assert page.text_content('#newsArticle h3') == title
    read = page.evaluate("JSON.parse(localStorage.getItem('slipstream-career')).market.press.items.filter(a=>a.read).map(a=>a.id)")
    assert set(read) == set(prior + [story])
    click('#rdOpen')
    click('#hbOpen')
    click('#mkOpen')
    click('#crHome')
    click('[data-cv=drivers]')
    click('#crHome')
    for w, h in [(1366,768),(1024,768),(820,1180),(844,390),(740,360),(568,320),(320,640),(390,844)]:
        page.set_viewport_size({'width': w, 'height': h})
        check({1366:'Laptop',844:'Landscape',390:'Mobile'}.get(w))
        assert page.locator('#cRace').evaluate('b=>b.getBoundingClientRect().bottom<=innerHeight+2')
    click('#mkOpen')
    click('[data-market=news]')
    check('MobileMarket')
    click('#crHome')
    click('#crMenu summary')
    page.keyboard.press('Escape')
    assert not page.locator('#crMenu').evaluate('x=>x.open')
    click('#crMenu summary')
    click('[data-settings]')
    click('#applyChoice')
    assert page.is_visible('#cRace')
    page.set_viewport_size({'width': 1440, 'height': 900})
    start('due')
    check('Deadline')
    click('.crAlert')
    assert page.is_visible('#mkInbox')
    click('#mkBack')
    start('reserve')
    check('Reserve')
    click('#cRace')
    assert page.evaluate("JSON.parse(localStorage.getItem('slipstream-career')).round") == 1
    assert not errors, errors
    browser.close()
    print('Dashboard UI passed')

