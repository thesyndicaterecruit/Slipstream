# F2 through the real menus: switch series, garage, Feature Race strategy rule, race HUD, back to F1.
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
        await pg.evaluate("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, sound:false}))")
        await pg.goto(ROOT + '/index.html#x=1'); await pg.reload(); await booted()
        assert await pg.evaluate("SIM.SERIES.id") == 'f1'
        # switch to F2 from the home screen
        await pg.click('#series input[value=f2] + span')
        await pg.wait_for_timeout(1500); await booted()
        assert await pg.evaluate("SIM.SERIES.id") == 'f2', 'series did not switch'
        print('F2 loaded, teams:', await pg.evaluate("SIM.TEAMS.map(t=>t.name).join(', ')"))
        await pg.wait_for_timeout(800); await pg.screenshot(path='shots/f2_home.png')
        await pg.click('#careerMode'); await pg.wait_for_timeout(400)
        assert 'Create your driver' in await pg.text_content('#cTitle')
        assert await pg.evaluate("document.querySelector('input[name=careerSeries]:checked').value") == 'f2', 'a career starts in the series you are in'
        await pg.screenshot(path='shots/f2_career.png')
        await pg.click('[data-to="home"]') if await pg.locator('[data-to="home"]:visible').count() else await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(300)
        await pg.click('#nav [data-to="drivers"]'); await pg.wait_for_timeout(500)
        for tab in await pg.locator('#driverTabs button').all():
            await tab.click(); await pg.wait_for_timeout(250)
        await pg.click('#driverTabs [data-book="season"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/f2_drivers.png')
        await pg.click('#nav [data-to="home"]'); await pg.wait_for_timeout(300)
        await pg.click('#quick'); await pg.wait_for_timeout(300)
        await pg.click('.f2Only input[value=feature] + span')
        await pg.screenshot(path='shots/f2_session.png')
        await pg.click('[data-pick="garage"]'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='shots/f2_garage.png')
        spec = await pg.text_content('#spec'); assert 'Mekachrome' in spec and 'DRS open' in spec, spec[:200]
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelectorAll('input[name=laps]').forEach(r=>{if(r.value==='5'){r.checked=true;r.onchange();}})")
        await pg.click('#go'); await pg.wait_for_timeout(400)
        assert await pg.evaluate("document.querySelector('#stopCount [data-stops=\"0\"]').disabled"), 'no-stop allowed in Feature Race'
        tyres = await pg.evaluate("[...document.querySelectorAll('#stintList [aria-pressed=true] i')].map(e=>e.textContent)")
        print('feature plan tyres', tyres); assert len(set(tyres)) >= 2
        await pg.screenshot(path='shots/f2_strategy.png')
        await pg.click('#confirmPlan')
        for _ in range(60):
            if await pg.evaluate("!document.getElementById('boot') && !document.getElementById('hud').classList.contains('hidden')"): break
            await pg.wait_for_timeout(1000)
        await pg.wait_for_timeout(9000)
        await pg.screenshot(path='shots/f2_race.png')
        print('hud:', await pg.text_content('#aids'), '| ers shown:', await pg.evaluate("getComputedStyle(document.getElementById('ers')).display"))
        assert await pg.evaluate("getComputedStyle(document.getElementById('ers')).display") == 'none'
        print('race series/format:', await pg.evaluate("(()=>{const r=window.__dbg?__dbg().race:null;return r?r.series+' '+r.format:'n/a'})()"))
        assert not errors, errors
        print('F2 UI test passed')
        await b.close()
asyncio.run(main())
