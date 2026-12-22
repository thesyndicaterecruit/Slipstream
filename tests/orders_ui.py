# A team order in the browser, start to finish, from the repo root after `python build.py test.html`: fourth for Ferrarei with
# the team-mate in the title fight. The pit wall asks for the place, you ask for something and then agree, the team-mate does
# not catch third and does not give the place back, and after the flag it is waiting on your desk.
# Your car is driven by the AI. Screenshots go to shots/orders_*.png (or the folder in SHOTS).
import asyncio, os, time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path.cwd()
SHOTS = Path(os.environ.get('SHOTS', ROOT / 'shots'))
SHOTS.mkdir(exist_ok=True)
AUTO = 'true' if os.environ.get('AUTO') else 'false'   # AUTO=1: automatic graphics

SEED = """() => {
  const car=__dbg().SIM.career,m=car.market;
  const c=car.create('ferrarei',0,3,{name:'Robin Storm',nation:'Britain',num:77,academy:'independent',developmentSeed:501});
  c.driver.deal.end=2036;
  const turns=['lec','ver','ant','you','nor'];
  while(c.round<8) {
    const at=id=>{const i=turns.indexOf(id);return i<0?20:(i+c.round)%3+i;},all=m.grid(c);
    const rows=all.slice().sort((a,b)=>at(a.id)-at(b.id)||all.indexOf(a)-all.indexOf(b)).map((d,i)=>({name:d.name,team:d.team,player:d===c.driver,pos:i+1,grid:i+1,
      points:car.POINTS[i]||0,laps:3,best:80+i*.1,time:300+i*2,pen:0,out:false,l1:i+1}));
    const e={season:c.season,round:c.round,track:car.trackOf(c),order:c.market.order,rows,laps:3};
    c.results.push(e);c.round++;car.rate(c,e);m.finishRound(c,e);
  }
  c.market.politics.desk=[];
  localStorage.setItem('slipstream-career',JSON.stringify(c));
  localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:false,sound:false,weather:'dry',fps:0}));
  return car.politics.brief(c).drivers.lec.stake;
}""".replace('gfxAuto:false', 'gfxAuto:' + AUTO)
# The page's own loop is held: the test asks for frames, and runs the race itself in between
HOLD = """{const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>{if(f.name==='frame')window.tick=f;else return raf(f)};
  let seed=1073;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  window.advance=(n=3)=>{window.clock=performance.now();for(let i=0;i<n;i++)tick(clock+=42);};}"""
DRIVE = """()=>{
  const {race:R,SIM}=__dbg(),c=R.player,by=id=>R.cars.find(x=>x.driver.id===id),g=R.wall.garages.find(g=>g.id===c.team.id);
  c.ai={...by('lec').ai};c.ai.off=c.ai.tOff=c.lat-SIM.T.off[c.idx];
  // the five cars that matter, on the same tyres, without stops. The car in third is quicker than the one let through.
  const keep=['ver','ant','nor','you','lec'];R.cars=R.cars.filter(x=>keep.includes(x.driver.id));R.wall.garages=[g];
  for(const x of R.cars){x.pit.compound='M';x.pit.plan=[];x.pit.call=false;}
  for(const id of ['ver','ant','nor'])by(id).ai.skill*=1.05;
  // a team-mate who keeps what is on offer, and a team that does not take conditions today
  Object.assign(R.wall.brief.drivers.lec,{stake:.9});R.wall.brief.drivers.you.trust=-60;g.t.lean={you:-30,lec:30};g.t.keep={};g.luck=.9;
  const own=c.ai.skill;
  // run on until the pit wall says something about you, then hand the event to the page
  const step=()=>{const d=g.deal,mine=d&&d.from===c;if(c.yld)c.yld.ease=.84;c.mind=mine?d.to:null;c.ai.skill=own*(mine?.985:1);SIM.update(R,SIM.H);};
  window.until=(max=300)=>{
    const t=R.t;
    for(let n=0;R.t-t<max&&n<480*max;n++) {
      step();
      const e=R.events.filter(e=>e.type==='order');
      if(e.length){R.events=e;return e.map(e=>e.order.k+' '+e.what).join(', ');}
      R.events.length=0;if(c.finished||c.out)return 'finished';
    }
    return 'nothing';
  };
  // a few seconds of racing, unless something happens
  window.later=s=>{for(let n=0;n<480*s&&!R.events.some(e=>e.type==='order');n++)step();};
  window.proud=()=>Object.assign(R.wall.brief.drivers.lec,{pro:15,ego:99,loy:15,faith:20});
}"""
STATE = """()=>({card:radioCard.hidden?'':radioLine.textContent,line:radioLine.textContent,topic:radioTopic.textContent,yes:radioAccept.textContent,ask:radioAsk.hidden?'':radioAsk.textContent,no:radioPass.textContent,
  choices:!radioAccept.closest('.rChoices').hidden,strip:orderStrip.hidden?'':orderStrip.innerText.replace(/\\s+/g,' '),
  over:!radioCard.hidden&&!orderStrip.hidden})"""


async def main():
    t0 = time.time()
    async with async_playwright() as api:
        browser = await api.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        page = await browser.new_page(viewport={'width': 1366, 'height': 768}, reduced_motion='reduce', has_touch=True)
        page.set_default_timeout(60000)
        errors = []
        page.on('pageerror', lambda e: (errors.append(str(e)), print('Page error', e)))
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))

        async def route(r):
            if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
            elif r.request.url.startswith('file:'): await r.continue_()
            else: await r.abort()
        await page.route('**/*', route)
        await page.add_init_script(HOLD)

        async def booted(): await page.wait_for_function("typeof window.__dbg==='function'&&!document.getElementById('boot')&&!!window.tick", timeout=120000)
        async def snap(name):
            await page.mouse.move(2, 2)
            await page.screenshot(path=SHOTS / ('orders_' + name + '.png'), timeout=90000)
            print(name, round(time.time() - t0), 's')
        async def look(frames=3):
            await page.evaluate('n=>advance(n)', frames)
            s = await page.evaluate(STATE)
            assert not s['over'], 'the card and the strip never share the screen'
            return s
        async def quiet():
            # let the card run out without drawing every frame of it, so that the strip can show
            for _ in range(5):
                await page.evaluate('later(3)')
                s = await look()
                if not s['card']: return s
            raise SystemExit('the card stayed: ' + s['card'])

        # ---------- To the grid ----------
        await page.goto((ROOT / 'test.html').as_uri())
        await booted()
        assert await page.evaluate(SEED) > .15, 'LeClerk is in the title fight'
        await page.goto('about:blank')
        await page.goto((ROOT / 'test.html').as_uri() + '#go=careerHome')
        await booted()
        await page.click('#cRace')
        await page.wait_for_timeout(400)
        await booted()
        await page.wait_for_function("!!(__dbg().race&&__dbg().race.mode==='osq'&&!hud.classList.contains('hidden'))", timeout=90000)
        await page.evaluate("advance(2);{const d=__dbg();d.SIM.retire(d.race.player,d.race);}")
        for _ in range(60):
            if not await page.evaluate("results.classList.contains('hidden')"): break
            await page.evaluate('advance(4)')
        # fourth on the grid, with the team-mate behind
        await page.evaluate("""()=>{const d=__dbg(),all=d.SIM.career.roster(JSON.parse(localStorage['slipstream-career'])),ix=id=>all.findIndex(p=>p.id===id);
          const g=d.qualifying.grid,front=[ix('ver'),ix('ant'),ix('nor'),-1,ix('lec')],rest=g.filter(i=>!front.includes(i));g.splice(0,g.length,...front,...rest);d.qualifying.position=4;}""")
        await page.click('#bAgain')
        await page.wait_for_selector('#strategy[open]')
        note = await page.evaluate("planGarage.hidden?'':planGarage.textContent")
        print('Strategy screen:', note)
        assert 'first call on the pit wall' in note
        await snap('strategy')
        await page.click('#confirmPlan')
        await page.wait_for_function("!!__dbg().race&&__dbg().race.mode==='race'")
        await page.evaluate(DRIVE)

        # ---------- The call ----------
        assert await page.evaluate('until()') == 'swap call'
        s = await look()
        print('Call:', s['card'], '|', s['yes'], '/', s['ask'], '/', s['no'])
        assert s['topic'] == 'Team order' and 'Let them past' in s['card'] and 'you get the place back' in s['card'], s
        assert s['choices'] and s['yes'] and s['ask'] and s['no'], s
        await snap('call')
        for name, size in [('phone', (844, 390)), ('portrait', (390, 844))]:
            await page.set_viewport_size(dict(width=size[0], height=size[1]))
            await page.evaluate('advance(1)')
            cut = await page.evaluate("()=>[...radioCard.querySelectorAll('button:not([hidden]),p')].map(e=>[e.id,e.getBoundingClientRect(),e.scrollWidth-e.clientWidth]).filter(([,r,w])=>r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||w>1).map(([id,r,w])=>[id,r.left,r.right,r.top,r.bottom,w].join(' '))")
            await snap('call_' + name)
            assert not cut, (name, cut)
        await page.set_viewport_size(dict(width=1366, height=768))
        await page.evaluate('advance(1)')
        # the same three answers in the radio dialog
        await page.keyboard.press('v')
        await page.wait_for_selector('#garageRadio[open]')
        three = await page.evaluate("[rYes,rAsk,rNo].filter(b=>!b.hidden&&b.offsetParent).map(b=>b.textContent)")
        assert len(three) == 3 and all(a.endswith(b) for a, b in zip([s['yes'], s['ask'], s['no']], three)), three   # the card adds the key
        await snap('dialog')
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(4100)   # the countdown after a pause
        await look(4)

        # ---------- Asking, and agreeing ----------
        await page.keyboard.press('u')
        s = await look(2)
        print('Asked:', s['card'])
        assert s['card'].startswith('No') and not s['ask'] and s['choices'], s
        # the card goes, the question stays: a strip with the answers that are left
        s = await quiet()
        print('Strip:', s['strip'])
        assert 'Let LeClerk past' in s['strip'] and 'stay ahead' in s['strip'].lower(), s
        await snap('strip')
        await page.keyboard.press('y')
        s = await look(2)
        print('Agreed:', s['line'])
        assert s['line'].startswith('Copy') and 'stay ahead' not in s['strip'].lower(), s   # another notice may cover the card for a moment
        assert await page.evaluate("__dbg().race.wall.list[0].reply") == 'obey'
        r = await page.evaluate('until()')
        assert r == 'swap done', r
        s = await look()
        print('Through:', s['line'])
        s = await quiet()
        print('Deal:', s['strip'])
        assert 'deal' in s['strip'].lower() and 'back' in s['strip'], s
        await snap('deal')

        # ---------- The place does not come back ----------
        await page.evaluate('proud()')
        r = await page.evaluate('until()')
        assert r == 'return call', r
        print('Return:', (await look())['line'])
        r = await page.evaluate('until()')
        assert r == 'return ignore', r
        s = await look()
        print('Ignored:', s['line'])
        assert 'isn’t giving the place back' in s['line'], s
        await snap('ignored')
        r = await page.evaluate('until()')
        assert r == 'return refused', r
        print('Refused:', (await look())['line'])
        await page.evaluate("()=>{const {race:R,SIM}=__dbg();for(let i=0;i<480*200&&!R.player.finished;i++)SIM.update(R,SIM.H);}")
        for _ in range(80):
            if not await page.evaluate("results.classList.contains('hidden')"): break
            await page.evaluate('advance(6)')
        else: raise SystemExit('no results')

        # ---------- Back in the paddock ----------
        got = await page.evaluate("()=>{const C=JSON.parse(localStorage['slipstream-career']);return {round:C.round,orders:C.results.at(-1).orders,desk:C.market.politics.desk.map(q=>q.k)}}")
        mine = [o for o in got['orders'] if o['from'] == 'you']
        assert got['round'] == 9 and len(mine) == 1 and mine[0]['back'] == 'refused' and mine[0]['reply'] == 'obey', got
        assert 'betrayal' in got['desk'], got
        await page.click('#bAgain')
        await page.wait_for_selector('#careerPage .crAlert')
        print('Afterwards:', ' '.join((await page.text_content('.crAlert')).split()))
        await page.click('.crAlert')
        assert await page.locator('.ppCard').first.locator('[data-answer]').count() == 4
        await snap('desk')
        assert not errors, errors
        print('Team orders in the browser passed in', round(time.time() - t0), 's')
        await browser.close()

asyncio.run(main())
