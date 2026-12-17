# Career mode in the browser: create a driver (name, nation, number, seat and programme offers), round 1 goes one-shot qualifying -> strategy screen -> race
# (retire to keep it short), the grid follows qualifying,
# check the result is stored, quit a race midway (nothing stored), finish the season
# and roll into season 2. Builds on test.html (python build.py test.html). Screenshots go to shots/.
import os, json, asyncio, pathlib
from playwright.async_api import async_playwright
os.makedirs('shots', exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 768})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        async def route(r):
            if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
            elif r.request.url.startswith('file:'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)

        async def ready(hud=False):
            for _ in range(150):
                try:
                    if await pg.evaluate("!document.getElementById('boot')" + (" && !document.getElementById('hud').classList.contains('hidden')" if hud else "")): return
                except Exception: pass
                await pg.wait_for_timeout(1000)
            print('stuck:', pg.url, errs[:3], await pg.evaluate("(document.getElementById('boot')||{}).textContent")); await pg.screenshot(path='shots/career_stuck.png'); raise SystemExit('page did not come up')
        async def saved(): return json.loads(await pg.evaluate("localStorage.getItem('slipstream-career') || 'null'"))
        async def retire_and_continue():
            await pg.evaluate("(() => { const d = __dbg(); d.SIM.retire(d.race.player, d.race); })()")
            await pg.wait_for_selector('#results:not(.hidden)', timeout=20000)
            assert await pg.text_content('#bAgain') == 'Continue career'
            assert 'Career' in await pg.text_content('#resEvent'), await pg.text_content('#resEvent')
            await pg.click('#bAgain')
            await pg.wait_for_selector('#careerPage:not([hidden])', timeout=20000)
        async def qualify(shots=False):
            # one-shot qualifying first: wait for the AI laps, then end the attempt and take the strategy screen
            for _ in range(240):
                if await pg.evaluate("(() => { const d = __dbg(); return !!(d.race && d.race.mode === 'osq' && !document.getElementById('hud').classList.contains('hidden')); })()"): break
                await pg.wait_for_timeout(1000)
            else: raise SystemExit('qualifying did not start')
            await pg.wait_for_timeout(1500)
            if shots: await pg.screenshot(path='shots/career_osq.png')
            await pg.evaluate("(() => { const d = __dbg(); d.SIM.retire(d.race.player, d.race); })()")
            await pg.wait_for_selector('#results:not(.hidden)', timeout=20000)
            assert await pg.text_content('#bAgain') == 'Race strategy'
            ev = await pg.text_content('#resEvent'); assert 'Career' in ev and 'qualifying' in ev, ev
            if shots: await pg.screenshot(path='shots/career_osq_results.png')
            grid = await pg.evaluate("(() => { const q = __dbg().qualifying; return q ? [q.position, q.grid.length] : null; })()")
            await pg.click('#bAgain')
            await pg.wait_for_selector('#strategy[open]')
            assert 'Grid P' in await pg.text_content('#planTrack')
            if shots: await pg.wait_for_timeout(500); await pg.screenshot(path='shots/career_strategy.png')
            await pg.click('#confirmPlan')
            await ready(hud=True)
            return grid

        # fresh storage once, then load again with it
        await pg.goto(ROOT + '/test.html')
        await pg.evaluate("localStorage.clear(); localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, sound:false, laps:1}))")
        await pg.goto(ROOT + '/test.html')
        await ready()
        await pg.click('#careerMode')
        # a new career opens on driver creation in three steps: the driver, then a programme, then the seat offers
        await pg.wait_for_selector('#cFirst')
        await pg.wait_for_timeout(500)
        assert await pg.locator('input[name=cSeat], input[name=cProg]').count() == 0, 'no offers before the driver is confirmed'
        assert await pg.is_disabled('#cNext')
        await pg.type('#cFirst', 'Bobby'); await pg.type('#cLast', 'Marsh')
        await pg.select_option('#cNat', 'Britain')
        NUM = await pg.evaluate("[...document.querySelectorAll('#cNum option')].pop().value"); await pg.select_option('#cNum', NUM)
        await pg.click('#cLaps input[value="2"] + span')
        assert await pg.evaluate("JSON.parse(localStorage.getItem('slipstream-hyper')).sound === false"), 'typing M is not a hotkey'
        await pg.screenshot(path='shots/career_new.png')
        await pg.click('#cNext')
        await pg.wait_for_selector('input[name=cProg]', state='attached')
        assert await pg.locator('input[name=cProg]').count() == 4 and await pg.locator('input[name=cSeat]').count() == 0
        assert 'Step 2' in await pg.text_content('#cEyebrow')
        await pg.screenshot(path='shots/career_programme.png')
        # Esc goes back a step and keeps what was typed
        await pg.keyboard.press('Escape')
        await pg.wait_for_selector('#cFirst')
        assert await pg.input_value('#cLast') == 'Marsh' and await pg.input_value('#cNum') == NUM
        await pg.click('#cNext')
        await pg.click('input[name=cProg] >> nth=0 >> xpath=following-sibling::span')
        via = await pg.evaluate("[...document.querySelectorAll('input[name=cProg]')].find(r => r.checked).nextElementSibling.textContent")
        await pg.click('#cNext')
        await pg.wait_for_selector('input[name=cSeat]', state='attached')
        assert await pg.locator('input[name=cSeat]').count() == 3
        # a programme with a partner team brings one seat through it
        if 'Can place you at' in via: assert await pg.locator('.cOfferList .tt:has-text("through the")').count() == 1, via
        await pg.screenshot(path='shots/career_seats.png')
        seat = await pg.get_attribute('input[name=cSeat] >> nth=2', 'value')
        await pg.click('input[name=cSeat] >> nth=2 >> xpath=following-sibling::span')
        await pg.click('#cStart')
        c = await saved()
        team, st = seat.split(':')
        assert c and c['team'] == team and c['seat'] == int(st) and c['round'] == 0 and c['laps'] == 2, c
        assert c['name'] == 'Bobby Marsh' and c['driver']['custom'] and c['driver']['num'] == int(NUM) and c['driver']['nation'] == 'Britain', c['driver']
        assert await pg.locator('[data-cv=driver][aria-pressed=true]').count() == 1, 'My driver tab first'
        assert 'BOBBY MARSH' in (await pg.inner_text('#cRight')).upper()
        TEAM = await pg.evaluate("id => __dbg().SIM.TEAMS.find(t => t.id === id).name", team)
        MATE = await pg.evaluate("() => { const d = __dbg().SIM; return d.career.teammate(d.career.load(JSON.parse(localStorage.getItem('slipstream-career')))).name; }")
        print('career started:', c['name'], '| next:', await pg.inner_text('#cRace'))
        await pg.wait_for_timeout(800)
        await pg.screenshot(path='shots/career_start.png')

        # round 1 reloads onto the first circuit and starts with the full grid
        await pg.click('#cRace')
        await pg.wait_for_timeout(2000)
        await ready()
        grid = await qualify(shots=True)
        info = await pg.evaluate("(() => { const d = __dbg(), r = d.race; return [r.cars.length, r.player.team.id, r.player.driver.name, d.SIM.T.id, r.mode, d.SIM.standings(r).indexOf(r.player) + 1, !!d.careerRace]; })()")
        print('round 1 qualifying grid:', grid, '| race:', info)
        laps = await pg.evaluate("[__dbg().race.laps, JSON.parse(localStorage.getItem('slipstream-hyper')).laps]")
        assert laps == [2, 1], ('career race length is locked, the setting is untouched', laps)
        tower = (await pg.inner_text('#tower')).upper()
        assert 'MARSH' in tower and 'YOU' not in tower.split(), tower
        assert info[0] == 22 and info[1] == team and info[2] == 'Bobby Marsh' and info[3] == 'sakheer' and info[4] == 'race' and info[6], info
        assert grid and grid[1] == 22 and info[5] == grid[0], (grid, info)
        await retire_and_continue()
        c = await saved()
        assert c['round'] == 1 and len(c['results']) == 1 and len(c['results'][0]['rows']) == 22, c['round']
        me = [r for r in c['results'][0]['rows'] if r['player']][0]
        assert me['out'] and me['points'] == 0 and me['name'] == 'Bobby Marsh'
        r1 = c['results'][0].get('rate')
        assert r1 and r1['d']['overall'] < 0 and r1['d']['consistency'] < 0, ('a retirement costs ratings', r1)
        assert c['driver']['overall'] <= 67 and len(c['form']) == 1, c['driver']['overall']
        assert 'Retired' in await pg.inner_text('#cRight'), 'My driver panel shows the last race'
        await pg.screenshot(path='shots/career_driver.png')
        print('round 1 stored; title:', await pg.inner_text('#cTitle'))
        # championship tabs: teams table, then round 1's result from the season list
        await pg.click('[data-cv=teams]')
        assert await pg.locator('#cRight .cTable tr').count() == 12, 'header + 11 teams'
        assert TEAM in await pg.inner_text('#cRight tr.me')
        assert 'TEAM-MATE' in (await pg.inner_text('#cBody')).upper() and MATE.split(' ')[-1].upper() in (await pg.inner_text('.h2h')).upper()
        await pg.screenshot(path='shots/career_teams.png')
        await pg.click('[data-round="0"]')
        head = await pg.inner_text('.cRoundHead')
        assert 'ROUND 1' in head.upper() and await pg.locator('#cRight .cRound tr').count() == 23, head
        assert 'DNF' in await pg.inner_text('#cRight tr.me')
        await pg.screenshot(path='shots/career_round.png')
        await pg.wait_for_timeout(800)
        await pg.screenshot(path='shots/career_after_r1.png')

        # jump to the last round, then quit one attempt midway: nothing is stored
        c['round'] = 11
        await pg.evaluate("s => localStorage.setItem('slipstream-career', s)", json.dumps(c))
        await pg.goto(ROOT + '/test.html')
        await ready()
        await pg.click('#careerMode')
        await pg.click('#cRace')
        await pg.wait_for_timeout(2000)
        await ready()
        # backing out of the qualifying loader returns to the career page with nothing pending
        await pg.wait_for_selector('#qLoad[open]')
        assert await pg.text_content('#qCancel') == 'Back to career'
        await pg.click('#qCancel')
        await pg.wait_for_selector('#careerPage:not([hidden])')
        assert await pg.evaluate("!__dbg().careerRace && !__dbg().race")
        await pg.click('#cRace')
        await qualify()
        last = await pg.evaluate("__dbg().SIM.T.id")
        await pg.keyboard.press('Escape')
        await pg.click('#bQuit')
        await pg.wait_for_selector('#careerPage:not([hidden])')
        assert (await saved())['round'] == 11, 'quitting mid-race must not store a result'
        # same circuit already loaded: no reload this time
        await pg.click('#cRace')
        await qualify()
        await pg.wait_for_timeout(1500)
        await retire_and_continue()
        c = await saved()
        assert c['round'] == 12, c['round']
        title = await pg.text_content('#cTitle')
        print('last round', last, '->', title)
        assert 'complete' in title.lower()
        await pg.wait_for_timeout(800)
        await pg.screenshot(path='shots/career_season_end.png')
        await pg.click('#cNext')
        c = await saved()
        assert c['season'] == 2 and c['round'] == 0 and len(c['history']) == 1, c
        print('season 2:', await pg.inner_text('#cTitle'))
        await pg.wait_for_timeout(800)
        await pg.screenshot(path='shots/career_season2.png')
        print('errors', errs[:5])
        assert not errs, errs
        await b.close()
        print('Career UI test passed.')
asyncio.run(main())
