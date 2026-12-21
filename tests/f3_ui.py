# F3 through the real menus: switch series, three-seat garage, cross-series team ties, no mandatory stop, 30-car race HUD.
import asyncio, os, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1366,'height':768})
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        async def route(r):
            if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
            elif r.request.url.startswith('file:'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        async def booted():
            for _ in range(90):
                if await pg.evaluate("!document.getElementById('boot')"): return
                await pg.wait_for_timeout(1000)
            raise SystemExit('boot timed out')
        await pg.goto(ROOT + '/index.html')
        await booted()
        await pg.evaluate("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, sound:false, opp:21}))")
        await pg.goto(ROOT + '/index.html#x=1'); await pg.reload(); await booted()
        await pg.click('#series input[value=f3] + span')
        await pg.wait_for_timeout(1500); await booted()
        assert await pg.evaluate("SIM.SERIES.id") == 'f3', 'series did not switch'
        assert await pg.evaluate("SIM.DRIVERS.length") == 30
        await pg.wait_for_timeout(800); await pg.screenshot(path='shots/f3_home.png')
        await pg.click('#careerMode'); await pg.wait_for_timeout(400)
        assert 'Create your driver' in await pg.text_content('#cTitle')
        assert await pg.evaluate("document.querySelector('input[name=careerSeries]:checked').value") == 'f3', 'a career starts in the series you are in'
        assert 'Formula 3' in await pg.text_content('#cBody')
        await pg.click('[data-to="home"]') if await pg.locator('[data-to="home"]:visible').count() else await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(300)
        # driver book: ties to F3, F2 and F1 teams, grouped by series
        await pg.click('#nav [data-to="drivers"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='shots/f3_drivers.png')
        for tab in await pg.locator('#driverTabs button').all():
            await tab.click(); await pg.wait_for_timeout(250)
        await pg.click('#driverTabs [data-book="links"]'); await pg.wait_for_timeout(400)
        groups = await pg.evaluate("[...document.querySelectorAll('#dBody tr.dGroup')].map(e=>e.textContent)")
        rows = await pg.evaluate("document.querySelectorAll('#dBody tbody tr:not(.dGroup)').length")
        print('ties groups', groups, 'rows', rows)
        assert len(groups) == 3 and rows == 10 + 11 + 11, (groups, rows)
        await pg.screenshot(path='shots/f3_ties.png')
        await pg.evaluate("document.querySelectorAll('#dBody tr.dGroup')[1].scrollIntoView()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='shots/f3_ties_up.png')
        await pg.click('#nav [data-to="home"]'); await pg.wait_for_timeout(300)
        await pg.click('#quick'); await pg.wait_for_timeout(300)
        assert await pg.evaluate("+document.getElementById('sOpp').max") == 29
        assert await pg.evaluate("+document.getElementById('sOpp').value") == 29, 'full grid stays full'
        await pg.click('.f2Only input[value=feature] + span')
        await pg.screenshot(path='shots/f3_session.png')
        await pg.click('[data-pick="garage"]'); await pg.wait_for_timeout(600)
        assert await pg.evaluate("document.querySelectorAll('input[name=seat]').length") == 3, 'three seats'
        await pg.click('#seats label:nth-child(3) span'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/f3_garage.png')
        spec = await pg.text_content('#spec'); assert 'no turbo' in spec and 'F3/25' in spec, spec[:300]
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelectorAll('input[name=laps]').forEach(r=>{if(r.value==='3'){r.checked=true;r.onchange();}})")
        await pg.click('#go'); await pg.wait_for_timeout(400)
        assert not await pg.evaluate("document.querySelector('#stopCount [data-stops=\"0\"]').disabled"), 'no-stop race allowed in F3'
        note = await pg.text_content('#planNote'); print('plan note:', note); assert 'Formula 3' in note
        await pg.screenshot(path='shots/f3_strategy.png')
        await pg.click('#confirmPlan')
        for _ in range(60):
            if await pg.evaluate("!document.getElementById('boot') && !document.getElementById('hud').classList.contains('hidden')"): break
            await pg.wait_for_timeout(1000)
        await pg.wait_for_timeout(9000)
        await pg.screenshot(path='shots/f3_race.png')
        print('session:', await pg.text_content('#sessionName'), '| hud:', await pg.text_content('#aids'))
        assert await pg.evaluate("getComputedStyle(document.getElementById('ers')).display") == 'none'
        n = await pg.evaluate("(()=>{const r=window.__dbg?__dbg().race:null;return r?r.cars.length:-1})()")
        print('cars in race:', n)
        assert not errors, errors
        print('F3 UI test passed')
        await b.close()
asyncio.run(main())
