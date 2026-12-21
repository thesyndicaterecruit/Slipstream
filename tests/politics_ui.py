# Relationships in the browser, from the repo root after `python build.py test.html`: the place that was not given back lands
# on your desk, is answered and stays answered; conversations, promises, the paddock, a promise asked for in contract talks,
# your own character, a phone, a reserve driver and a junior series. The live calls in a race are in tests/orders_ui.py.
# Screenshots go to shots/politics_*.png (or the folder in SHOTS).
import asyncio, json, os
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path.cwd()
SHOTS = Path(os.environ.get('SHOTS', ROOT / 'shots'))
SHOTS.mkdir(exist_ok=True)
AUTO = 'true' if os.environ.get('AUTO') else 'false'   # AUTO=1: automatic graphics

# Careers are played by the game's own rules, in the page: only the finishing order and what happened on track are given.
TOOLS = """() => {
  const car=__dbg().SIM.career,m=car.market;
  window.begin=(team,seat,seed,end=2036)=>{
    const c=car.create(team,seat,3,{name:'Robin Storm',nation:'Britain',num:77,academy:'independent',developmentSeed:seed});
    c.driver.deal.end=end;return c;};
  window.play=(c,front=[],x={})=>{
    const all=m.grid(c),rank=d=>{const i=front.indexOf(d.id);return i<0?20+all.indexOf(d):i;};
    const rows=all.slice().sort((a,b)=>rank(a)-rank(b)).map((d,i)=>({name:d.name,team:d.team,player:d===c.driver,pos:i+1,grid:i+1,
      points:car.POINTS[i]||0,laps:3,best:80+i*.1,time:300+i*2,pen:0,out:false,l1:i+1}));
    const e={season:c.season,round:c.round,track:car.trackOf(c),order:c.market.order,rows,laps:3,...x};
    c.results.push(e);c.round++;car.rate(c,e);m.finishRound(c,e);};
  window.store=(c,series='f1')=>{localStorage.setItem('slipstream-career',JSON.stringify(c));
    localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:false,sound:false,series}));
    return {desk:car.politics.desk(c).map(q=>q.k),offers:m.offers?.length??c.market.offers.length};};
}""".replace('gfxAuto:false', 'gfxAuto:' + AUTO)
# Fourth for Ferrarei, the team-mate in the title fight. You let the car by, it does not catch third and keeps the place.
BETRAYED = """() => {
  const c=begin('ferrarei',0,501),turns=['lec','ver','ant','you','nor'];
  while(c.round<8)play(c,turns.slice().sort((a,b)=>((turns.indexOf(a)+c.round)%3+turns.indexOf(a))-((turns.indexOf(b)+c.round)%3+turns.indexOf(b))));
  play(c,['ver','ant','lec','you','nor'],{orders:[{k:'swap',team:'ferrarei',from:'you',to:'lec',why:'title',deal:'back',extra:null,asked:null,
    end:'done',reply:'obey',back:'refused',lap:2,pos:4,tgt:'ant'}]});
  return store(c);
}"""
# Good results for a small team in the last year of a contract: somebody makes an offer
WANTED = """() => {
  const c=begin('haaz',1,145,2027);
  while(!c.market.offers.some(o=>!o.now)&&c.round<11)play(c,['ver','ant','nor','you','lec']);
  return store(c);
}"""
RESERVE = """() => {
  const c=begin('alpain',1,12,2027);
  while(c.round<12&&!c.market.reserve)play(c,__dbg().SIM.career.market.grid(c).map(d=>d.id).filter(id=>id!=='you').concat('you'));
  if(!c.market.reserve){c.market.offers=[];__dbg().SIM.career.nextSeason(c);}
  return {reserve:c.market.reserve,...store(c)};
}"""
JUNIOR = """() => {
  const car=__dbg().SIM.career,seat=car.offers('Robin Storm','Britain','redbulb').seats[0];
  const c=car.create(seat.team,seat.seat,3,{name:'Robin Storm',nation:'Britain',num:78,academy:'redbulb',developmentSeed:77});
  return store(c,'f3');
}"""
# Anything that sticks out of the page, or text that does not fit its box
SPILL = """() => {
  const out=[];
  if(document.documentElement.scrollWidth>innerWidth+1)out.push('page '+document.documentElement.scrollWidth);
  for(const e of document.querySelectorAll('#careerPage *')) {
    const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
    if(r.right>innerWidth+1&&!e.closest('#crCalendar,.tabs,.ppList,.crPoster,.cTabs,.tableScroll'))out.push(e.tagName+'.'+e.className+' '+Math.round(r.right));
    if(!e.children.length&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible'&&getComputedStyle(e).textOverflow!=='ellipsis')out.push('cut '+e.textContent.slice(0,40));
  }
  return out.slice(0,8);
}"""


async def main():
    async with async_playwright() as api:
        browser = await api.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        page = await browser.new_page(viewport={'width': 1366, 'height': 768}, reduced_motion='reduce', has_touch=True)
        page.set_default_timeout(30000)
        errors = []
        page.on('pageerror', lambda e: (errors.append(str(e)), print('Page error', e)))
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))

        async def route(r):
            if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
            elif r.request.url.startswith('file:'): await r.continue_()
            else: await r.abort()
        await page.route('**/*', route)
        # these pages need no 3D frames behind them
        await page.add_init_script("{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f);}")

        async def load(at='#go=careerHome'):
            await page.goto('about:blank')
            await page.goto((ROOT / 'test.html').as_uri() + at)
            await page.wait_for_function("typeof window.__dbg==='function'&&!document.getElementById('boot')", timeout=120000)
            if 'careerHome' in at: await page.wait_for_selector('#careerPage #crNav')
        async def seed(script, series='f1'):
            await load('#series=' + series)
            await page.evaluate(TOOLS)
            got = await page.evaluate(script)
            await load()
            return got
        async def saved(what): return await page.evaluate("()=>{const C=JSON.parse(localStorage['slipstream-career']),P=C.market.politics;return " + what + "}")
        async def text(sel): return ' '.join((await page.text_content(sel)).split())
        async def count(sel): return await page.locator(sel).count()
        async def shot(name, spill=True):
            await page.mouse.move(2, 2)
            await page.wait_for_timeout(120)
            await page.screenshot(path=SHOTS / ('politics_' + name + '.png'))
            if spill:
                bad = await page.evaluate(SPILL)
                assert not bad, (name, bad)
        async def tab(k):
            await page.click('.ppNav [data-tab=' + k + ']')
            assert await page.get_attribute('.ppNav [data-tab=' + k + ']', 'aria-pressed') == 'true'

        # ---------- The desk ----------
        got = await seed(BETRAYED)
        assert 'betrayal' in got['desk'], got
        waiting = len(got['desk'])
        # the overview points to it: an alert on top, a count in the navigation, a line in the briefing
        assert 'Pastry' not in await text('.crAlert') and 'place' in await text('.crAlert'), await text('.crAlert')
        assert (await text('#ppOpen i')) == str(waiting)
        assert str(waiting) + ' waiting for an answer' in await page.get_attribute('#ppOpen', 'aria-label')
        assert (await count('.crBrief [data-section=politics]')) == 1
        await shot('overview')
        await page.click('.crAlert')
        assert await text('#cTitle') == 'Relationships'
        assert await page.evaluate("document.activeElement.dataset.tab") == 'desk', 'opening the page never lands on an answer'
        await shot('desk')
        card = page.locator('.ppCard').first
        assert await card.locator('[data-answer]').count() == 4, 'the most serious question comes first'
        labels = await card.locator('[data-answer] b').all_text_contents()
        print('Answers:', ' / '.join(labels))
        was = await saved("{views:{...P.views},heat:{...P.heat}}")
        await card.locator('[data-answer=public]').click()
        done = await text('.ppDone')
        assert await count('.ppDone .ppChanges li') >= 3 and 'What changed' in done, done
        assert await count('[data-answer=explore]') == 0
        now = await saved("{views:P.views,heat:P.heat,left:P.desk.length,past:P.past.map(d=>d.k)}")
        assert now['left'] == waiting - 1 and 'betrayal' in now['past'], now
        assert now['heat']['lec|you']['h'] > was['heat']['lec|you']['h'], 'they are not going to forget it'
        assert now['views']['boss/ferrarei>you'] < was['views']['boss/ferrarei>you']
        await shot('answered')
        # it is decided: a reload shows neither the question nor another way out of it
        await load()
        await page.click('#ppOpen')
        assert await count('[data-answer=explore]') == 0 and await count('.ppDone') == 0
        assert (await saved('P.desk.length')) == waiting - 1
        assert 'Leclair' in await text('.ppStory') or 'place' in await text('.ppStory'), await text('.ppStory')

        # ---------- Conversations ----------
        await tab('people')
        people = await count('[data-who]')
        assert people >= 22, people
        await shot('people')
        async def talk(who, topics):
            await page.click('[data-who="' + who + '"]')
            for k in topics:
                b = page.locator('[data-topic=' + k + ']')
                if await b.count() and await b.is_enabled():
                    await b.click()
                    assert (await text('.ppReply p')).strip()
                    return k
            raise SystemExit('nothing to talk about with ' + who + ': ' + await text('.ppTopics'))
        first = await talk('boss/ferrarei', ['equal', 'back', 'orders', 'parts'])
        await shot('talk')
        await page.click('[data-who="lec"]')
        assert 'Rivalry' in await text('.ppMeters') and await count('.ppWhy .mkTag') >= 1
        await shot('teammate')
        second = await talk('lec', ['air', 'pact', 'respect', 'needle'])
        assert len(await saved('P.talks.list')) == 2
        print('Talked about:', first, '/', second, '| people', people)
        # two conversations before the next race, and no more
        await page.click('[data-who="ver"]')
        assert await page.locator('[data-topic]').count() and await page.locator('[data-topic]:enabled').count() == 0
        assert '0 left' in await text('.ppPerson .mkBar')
        await load()
        await page.click('#ppOpen')
        await tab('people')
        assert '0 left' in await text('.ppPerson .mkBar'), 'a reload does not give them back'

        # ---------- Promises and the paddock ----------
        await tab('promises')
        assert await count('.ppSide .ppWord') == 11
        await shot('promises')
        await tab('paddock')
        assert await count('.ppGarages article') == 11 and await count('.ppRivals article') >= 1
        assert 'Storm' in await text('.ppRivals'), 'your own rivalry is on the list'
        await shot('paddock')
        everyone = await count('.ppSide .ppStory li')
        await page.click('[data-only=own]')
        assert 0 < await count('.ppSide .ppStory li') < everyone
        # character and reputation on your own page
        await page.keyboard.press('Escape')
        await page.wait_for_selector('.crBrief')
        await page.click('.crPlayer')
        me = await text('.cDriver')
        assert 'Personality /' in me and 'Reputation' in me and 'Professionalism' in me and 'Ego' in me, me
        await shot('driver')

        # ---------- Phones ----------
        for name, size in [('portrait', (390, 844)), ('landscape', (844, 390))]:
            await page.set_viewport_size(dict(width=size[0], height=size[1]))
            await load()
            await page.click('#ppOpen')
            for k in ['desk', 'people', 'promises', 'paddock']:
                await tab(k)
                await shot(name + '_' + k)
        await page.set_viewport_size(dict(width=1366, height=768))

        # ---------- A promise in contract talks ----------
        got = await seed(WANTED)
        assert got['offers'], got
        await page.click('#mkOpen')
        await page.locator('[data-action=review]').first.click()
        asks = page.locator('.mkPromise [data-action^="ask/"]')
        assert await asks.count() >= 2, await text('.mkOffer')
        await shot('offer')
        await asks.first.click()
        assert await asks.count() == 0, 'one promise per contract'
        said = await text('.mkPromise [role=status]')
        offer = await saved('C.market.offers.find(o=>o.asked)')
        assert offer and bool(offer.get('clause')) == ('agreed' in said), (said, offer)
        print('Asked for', offer['asked'], '-', said)
        await shot('offer_asked')

        # ---------- Without a race seat, and before Formula 1 ----------
        got = await seed(RESERVE)
        assert got['reserve'], got
        assert await page.locator('#ppOpen i').is_hidden()
        await page.click('#ppOpen')
        assert await count('.ppNav [data-tab]') == 1 and await count('.ppGarages article') == 11
        await shot('reserve')
        await seed(JUNIOR, 'f3')
        await page.click('#ppOpen')
        assert 'hasn’t started' in await text('.ppEmpty')
        await tab('people')
        assert await count('[data-who]') == 31, await count('[data-who]')   # 29 rivals, the principal and the engineer
        await shot('junior')
        await tab('paddock')
        assert await count('.ppGarages article') == 10
        await page.click('[data-only=f1]')
        assert not errors, errors
        print('Relationships passed')
        await browser.close()

asyncio.run(main())
