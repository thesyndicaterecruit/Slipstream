# Karting through the real menus: switch series, the showroom kart, three seats, team ties down to F1,
# four kart circuits, no strategy screen, rolling start, race HUD without ERS, DRS or pit widget.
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
            for _ in range(120):
                if await pg.evaluate("!document.getElementById('boot')"): return
                await pg.wait_for_timeout(1000)
            raise SystemExit('boot timed out')
        await pg.goto(ROOT + '/test.html')
        await booted()
        await pg.evaluate("localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, sound:false, opp:21}))")
        await pg.goto(ROOT + '/test.html#x=1'); await pg.reload(); await booted()
        await pg.click('#series input[value=kart] + span')
        await pg.wait_for_timeout(1500); await booted()
        assert await pg.evaluate("SIM.SERIES.id") == 'kart', 'series did not switch'
        assert await pg.evaluate("SIM.DRIVERS.length") == 30
        assert await pg.evaluate("SIM.TRACKS.map(t=>t.id).join()") == 'lonnato,ghenk,brandum,worrington'
        await pg.wait_for_timeout(1200); await pg.screenshot(path='shots/kart_home.png')
        await pg.click('#careerMode'); await pg.wait_for_timeout(400)
        assert 'Create your driver' in await pg.text_content('#cTitle')
        assert await pg.evaluate("document.querySelector('input[name=careerSeries]:checked').value") == 'kart', 'a career starts in the series you are in'
        assert 'Karting' in await pg.text_content('#cBody')
        await pg.click('[data-to="home"]') if await pg.locator('[data-to="home"]:visible').count() else await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(300)
        await pg.click('#nav [data-to="drivers"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='shots/kart_drivers.png')
        await pg.click('#driverTabs [data-book="links"]'); await pg.wait_for_timeout(400)
        groups = await pg.evaluate("[...document.querySelectorAll('#dBody tr.dGroup')].map(e=>e.textContent)")
        rows = await pg.evaluate("document.querySelectorAll('#dBody tbody tr:not(.dGroup)').length")
        print('ties groups', groups, 'rows', rows)
        assert len(groups) == 4 and rows == 10 + 10 + 11 + 11, (groups, rows)
        await pg.screenshot(path='shots/kart_ties.png')
        await pg.click('#nav [data-to="calendar"]'); await pg.wait_for_timeout(500)
        assert await pg.evaluate("document.querySelectorAll('input[name=track]').length") == 4
        kind = await pg.text_content('#cKind'); print('circuit:', kind); assert 'inspired by' in kind
        await pg.screenshot(path='shots/kart_circuits.png')
        await pg.click('#nav [data-to="home"]'); await pg.wait_for_timeout(300)
        await pg.click('#quick'); await pg.wait_for_timeout(300)
        assert await pg.evaluate("+document.getElementById('sOpp').max") == 29
        assert await pg.evaluate("getComputedStyle(document.querySelector('.f2Only')).display") == 'none', 'no race formats in karting'
        go = await pg.text_content('#go'); print('go button:', go)
        await pg.screenshot(path='shots/kart_session.png')
        await pg.click('[data-pick="garage"]'); await pg.wait_for_timeout(600)
        assert await pg.evaluate("document.querySelectorAll('input[name=seat]').length") == 3, 'three seats'
        await pg.screenshot(path='shots/kart_garage.png')
        spec = await pg.text_content('#spec'); assert '125cc' in spec and 'Rear disc only' in spec and 'None' in spec, spec[:300]
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelectorAll('input[name=laps]').forEach(r=>{if(r.value==='3'){r.checked=true;r.onchange();}})")
        await pg.click('#go'); await pg.wait_for_timeout(400)
        assert not await pg.evaluate("document.getElementById('strategy').open"), 'no strategy screen in karting'
        for _ in range(90):
            if await pg.evaluate("!document.getElementById('boot') && !document.getElementById('hud').classList.contains('hidden')"): break
            await pg.wait_for_timeout(1000)
        state = await pg.evaluate("__dbg().race.state")
        print('state at the start:', state); assert state in ('rolling', 'run')
        await pg.wait_for_timeout(4000)
        await pg.screenshot(path='shots/kart_race_rolling.png')
        await pg.wait_for_timeout(12000)
        await pg.screenshot(path='shots/kart_race.png')
        print('session:', await pg.text_content('#sessionName'), '| hud:', await pg.text_content('#aids'))
        assert 'Fairing' in await pg.text_content('#aids')
        assert await pg.evaluate("getComputedStyle(document.getElementById('ers')).display") == 'none'
        assert await pg.evaluate("document.getElementById('pitHud').hidden"), 'no pit widget in karting'
        n = await pg.evaluate("__dbg().race.cars.length"); print('karts in race:', n)
        assert not errors, errors
        print('Kart UI test passed')
        await b.close()
asyncio.run(main())
