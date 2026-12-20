"""Playwright check for the contract desk. Run from repo root after python build.py test.html."""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path.cwd()
SHOTS = ROOT / "shots"
SHOTS.mkdir(exist_ok=True)

# Generate a reproducible save with race results. The game itself makes all decisions.
SEED = """() => {
    const car = __dbg().SIM.career, m = car.market;
    const c = car.create('haaz', 1, 5, {name:'Alex Mercer',nation:'Britain',num:78,academy:'ferrarei',developmentSeed:145});
    let seed=145;
    for (const position of [11,9,7,10,8,7,8]) {
      const order=c.market.order;
      const line=()=>{
        const rating=p=>order.indexOf(p.team)*1.6-(p.overall-80)*.21+5*(seed=seed*16807%2147483647)/2147483647;
        const a=car.roster(c).map(p=>({p,v:rating(p)})).sort((a,b)=>a.v-b.v).map(x=>x.p);
        for(const [id,pos] of Object.entries({you:position,had:19,ver:1,law:6})){
          a.splice(pos-1,0,a.splice(a.findIndex(p=>p.id===id),1)[0]);
        }
        return a;
      };
      const qual=line(), rows=line().map((p,i)=>({name:p.name,player:p.id===c.driver.id,team:p.team,pos:i+1,
        grid:qual.indexOf(p)+1,out:false,points:car.POINTS[i]||0,pen:0,best:84+i*.19,l1:i+1}));
      const e={rows,track:car.trackOf(c),round:c.round,season:c.season,order};
      c.results.push(e); c.round++; car.rate(c,e); m.finishRound(c,e);
    }
    localStorage.setItem('slipstream-career',JSON.stringify(c));
    localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:false,sound:false}));
    return c.market.offers;
}"""

async def main():
    async with async_playwright() as api:
        browser = await api.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
        page = await browser.new_page(viewport={'width': 1536, 'height': 1130})
        page.set_default_timeout(60000)
        errors = []
        page.on('pageerror', lambda e: (errors.append(str(e)),print('Page error',e)))
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))

        async def route(r):
            if 'three.min.js' in r.request.url:
                await r.fulfill(path='node_modules/three/build/three.min.js',content_type='application/javascript')
            elif r.request.url.startswith('file:'):
                await r.continue_()
            else:
                await r.abort()
        await page.route('**/*',route)
        async def ready():
            await page.goto((ROOT/'test.html').as_uri())
            await page.wait_for_function("typeof window.__dbg==='function' && !document.getElementById('boot')",timeout=120000)
            print('Booted')
        async def snap(name):
            await page.mouse.move(5,5)
            await page.wait_for_timeout(320)
            await page.screenshot(path=SHOTS/('Slipstream-'+name+'.png'))
            print(name, await page.evaluate("""() => [...document.querySelectorAll('.mkProfile,.mkScroll,.mkLayout,.mkSeat,.mkNav,.mkOffer,.mkJunior')]
                .filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>e.className).slice(0,4)"""))
        async def desk():
            await page.click('#careerMode')
            await page.click('#mkOpen')

        await ready()
        offers=await page.evaluate(SEED)
        print('Bids', [o['team'] for o in offers])
        assert len(offers)>=2
        await ready()
        await desk()
        await snap('Offers')
        await page.click('[data-market=seats]')
        assert await page.locator('button.mkSeat').count()==22
        await page.click('[data-seat-id="4"]')
        await snap('Seats')
        await page.click('[data-market=juniors]')
        assert await page.locator('button.mkJunior').count()==22
        await snap('Academies')
        for series in ['f3','kart']:
            await page.click('[data-jr='+series+']')
            assert await page.locator('button.mkJunior').count()==30
        await page.click('[data-market=news]')
        await page.click('[data-filter=moves]')
        await snap('Activity')
        await page.click('[data-market=offers]')
        target=next(o for o in offers if o['team']=='oddi')
        await page.click('[data-action=review][data-offer="'+target['key']+'"]')
        await page.click('[data-action=pay]')
        assert await page.locator('.mkReply').count()==1
        await snap('Negotiation')
        await page.set_viewport_size({'width':390,'height':844})
        await snap('Mobile')
        await page.click('[data-market=seats]')
        await snap('Mobile-Seats')
        await page.set_viewport_size({'width':1366,'height':768})
        await page.click('[data-market=offers]')
        await page.click('[data-action=review][data-offer="'+target['key']+'"]')
        await page.click('[data-action=sign]')
        await page.wait_for_selector('.mkEmpty')
        await snap('Signed')
        await page.keyboard.press('Escape')
        await page.wait_for_selector('#mkOpen')
        await ready()
        await desk()
        assert await page.locator('.mkEmpty').count()==1
        assert await page.evaluate("""() => {
          const c=JSON.parse(localStorage.getItem('slipstream-career'));
          return !c.market.offers.length && c.team==='haaz' && Object.values(c.market.signed).some(s=>s.id==='you')
        }""")
        # An immediate sister-team transfer uses the same production offer UI.
        urgent=SEED.replace("'haaz', 1","'racingbulbs', 1").replace("'ferrarei'","'redbulb'").replace(
            '[11,9,7,10,8,7,8]','[3,3,3,3]').replace('had:19,ver:1,law:6','had:21,ver:1,law:10')
        bid=await page.evaluate(urgent)
        assert bid and bid[0]['now'],bid
        await page.set_viewport_size({'width':1536,'height':1050})
        await ready()
        await desk()
        await page.click('[data-action=review]')
        await snap('Promotion')
        await page.click('[data-action=sign]')
        await page.wait_for_selector('.mkEmpty')
        assert await page.evaluate("JSON.parse(localStorage.getItem('slipstream-career')).team === 'redbulb'")
        assert not errors, errors
        print('Market UI passed')
        await browser.close()
asyncio.run(main())
