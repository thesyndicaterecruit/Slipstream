import os
import pathlib
os.makedirs('shots', exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent.as_uri()
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1366,'height':768})
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def route(r):
            if 'three.min.js' in r.request.url: await r.fulfill(path='node_modules/three/build/three.min.js', content_type='application/javascript')
            elif r.request.url.startswith('file:'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        await pg.add_init_script("if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x',1); localStorage.setItem('slipstream-hyper', JSON.stringify({gfx:'low', gfxAuto:false, sound:false})); }")
        await pg.goto(ROOT + '/index.html')
        for k in range(90):
            if await pg.evaluate("!document.getElementById('boot')"): break
            await pg.wait_for_timeout(1000)
        print('menu up; header:', await pg.evaluate("document.getElementById('trkName') && document.getElementById('trkName').textContent"))
        assert await pg.locator('.mode:disabled').count() == 3
        await pg.click('#quick')
        await pg.click('[data-pick="calendar"]')
        await pg.wait_for_timeout(600)
        await pg.screenshot(path='shots/menu_cal.png')
        await pg.click('.rounds input[value=spa] + .rd')
        await pg.wait_for_timeout(400)
        print('picked:', await pg.evaluate("document.getElementById('cName').textContent + ' | ' + document.getElementById('cRound').textContent"))
        await pg.screenshot(path='shots/menu_cal2.png')
        await pg.click('#applyChoice')
        await pg.click('#go')
        await pg.click('#confirmPlan')
        await pg.wait_for_timeout(3000)
        for k in range(120):
            try:
                if await pg.evaluate("!document.getElementById('boot') && !document.getElementById('hud').classList.contains('hidden')"): break
            except Exception: pass
            await pg.wait_for_timeout(1000)
        print('after reload:', pg.url, await pg.evaluate("document.getElementById('trkName').textContent"), 'hud shown:', await pg.evaluate("!document.getElementById('hud').classList.contains('hidden')"))
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='shots/menu_after.png')
        print('errors', errs[:5])
        assert await pg.is_visible('#hud') and 'Spa' in await pg.inner_text('#trkName')
        assert not errs, errs
        await b.close()
asyncio.run(main())
