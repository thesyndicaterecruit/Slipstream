"""Render a full grid on each circuit and exercise the graphics controls.

Run python build.py test.html first. Set CHROME to use a system Chromium.
Optional arguments are one or more circuit ids. The smoke test drives the
frame callback itself so it also works on a slow software rasterizer.
"""
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / 'shots'
SHOTS.mkdir(exist_ok=True)


def local_assets(route):
    if 'three.min.js' in route.request.url:
        route.fulfill(path=ROOT / 'node_modules/three/build/three.min.js',
                      content_type='application/javascript')
    elif route.request.url.startswith('file:'):
        route.continue_()
    else:
        route.abort()


def check(browser, circuit, quality):
    page = browser.new_page(viewport={'width': 768, 'height': 432})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error'
            and 'Failed to load resource' not in m.text else None)
    page.route('**/*', local_assets)
    page.add_init_script("""
        window.requestAnimationFrame = fn => { window.paintFrame = fn; };
        localStorage.setItem('slipstream-hyper',JSON.stringify({
          gfx: '%s', gfxAuto: %s, sound: false, opp: 21, line: true, fps: 0
        }));
    """ % ('medium' if quality == 'auto' else quality, str(quality == 'auto').lower()))
    page.goto((ROOT / 'test.html').as_uri() + '#track=' + circuit + '&go=race')
    page.wait_for_function('!!window.paintFrame', polling=100, timeout=60000)
    info = page.evaluate("""() => {
      const d = window.__dbg();
      window.drawFrame = () => window.paintFrame(performance.now());
      window.drawFrame();
      const gl = d.renderer.getContext();
      const maps = [...d.meshes.values()].flatMap(m => m.lv.maps);
      if (new Set(maps).size !== 99) throw Error('Expected 3 unique maps per car and 3 per team');
      return [d.SIM.T.id, d.meshes.size, gl.getError(), d.renderer.info.render.triangles,
              d.SIM.TRACKS.map(t => t.id)];
    }""")
    assert info[:3] == [circuit, 22, 0], (info, errors)
    assert info[3] > 10000
    page.screenshot(path=SHOTS / f'{circuit}-{quality}.png', timeout=60000)
    if circuit == 'monzza':
        for _ in range(4):
            page.keyboard.press('KeyC')
            page.evaluate('drawFrame()')
        state = page.evaluate("""() => {
          const {race, meshes, renderer} = __dbg(), c = race.player, m = meshes.get(c);
          const angle = m.hinge.rotation.x;
          c.smA = 1;
          c.dmg.lost.fwL = true;
          c.dmg.off[3] = true;
          drawFrame();
          return [m.hinge.rotation.x < angle, !m.parts.fwL.visible,
                  !m.pivots[3].visible, m.head.visible, renderer.getContext().getError()];
        }""")
        assert state == [True, True, True, True, 0], state
        for setting in ('low', 'medium', 'high', 'auto'):
            page.evaluate("""value => {
              document.querySelector('input[name=gfx][value='+value+']').click();
              drawFrame();
            }""", setting)
            assert page.evaluate('__dbg().renderer.getContext().getError()') == 0
        # Exercise sustained load, recovery and manual overrides without
        # depending on the host GPU's wall-clock speed.
        auto = page.evaluate("""() => {
          const {renderer, perf, adaptQuality} = __dbg();
          const sample = (frames, dt) => {
            for(let i=0; i<frames; i++) adaptQuality(dt);
            return [perf.level, renderer.getPixelRatio()];
          };
          const initial = sample(0,0);
          const warm = sample(180,1/60);
          adaptQuality(.25);
          const stable = sample(100,1/60);
          const busy = sample(400,1/30);
          drawFrame();
          const recovered = sample(6000,1/60);   // several seconds of steady running for every level on the way back
          drawFrame();
          document.querySelector('input[name=gfx][value=medium]').click();
          const manual = sample(500,1/30);
          const errors = renderer.getContext().getError();
          document.querySelector('input[name=gfx][value=auto]').click();
          drawFrame();
          return [initial, warm, stable, busy, recovered, manual, errors];
        }""")
        assert auto[0] == auto[1] == auto[2] == auto[4] == auto[5], auto
        assert auto[3][0] > 0 and auto[3][1] < auto[0][1] and auto[-1] == 0, auto
        # Cross the same timing point half a second apart. Use the same
        # frame time so physics cannot alter the prescribed positions.
        assert page.locator('#tower li:not(.gap)').count() == 5
        page.evaluate("""() => {
          const {race:r}=__dbg();
          window.freezeAt=performance.now();
          paintFrame(freezeAt);
          r.state='run';r.t=10;
          r.cars.forEach((c,i)=>{c.lap=1;c.s=400-i*10});
          paintFrame(freezeAt);
          r.t=11;
          r.cars.forEach(c=>c.s+=20);
          r.events.push({type:'fastest',car:r.cars[0],t:86.574});
        }""")
        page.keyboard.press('KeyH')
        page.evaluate('paintFrame(freezeAt)')
        assert page.locator('#tower li').count() == 22
        assert page.locator('#tower li:nth-child(2) .g').text_content() == '+0.500'
        assert page.locator('#eventName').text_content() == 'Fastest lap'
        assert page.locator('#tower .me').count() == 1
        assert page.locator('#tower .compound').count() == 22
        page.keyboard.press('KeyH')
        page.evaluate('paintFrame(freezeAt)')
        assert page.locator('#tower li:not(.gap)').count() == 5
        assert page.locator('#tower .me').count() == 1
        page.keyboard.press('KeyI')
        assert page.evaluate("!document.getElementById('frameStats').hidden")
        page.keyboard.press('Escape')
        freeze = page.evaluate("""() => {
          const {race,renderer} = __dbg();
          const start = race.clock, frame = renderer.info.render.frame;
          drawFrame(); drawFrame();
          return race.clock === start && renderer.info.render.frame === frame;
        }""")
        assert freeze
        page.evaluate("document.getElementById('bQuit').click(); drawFrame()")
        names = page.evaluate("""() => {
          const seen = new Set();
          for(let i=0; i<11; i++) {
            document.getElementById('nextTeam').click();
            const c = [...__dbg().meshes.keys()][0];
            if(c.team.name !== document.getElementById('previewName').textContent) return -1;
            seen.add(c.team.id);
          }
          drawFrame();
          return seen.size;
        }""")
        assert names == 11, names
        assert page.evaluate("""() => {
          const click=id=>document.getElementById(id).click();
          click('inspect');
          for(const button of document.querySelectorAll('[data-viewpoint]')){
            button.click();drawFrame();
            if(button.getAttribute('aria-pressed')!=='true')return false;
          }
          const {SIM,meshes}=__dbg(), c=[...meshes.keys()][0];
          const team=SIM.TEAMS.find(t=>t.id===c.team.id);
          const old=meshes.get(c).lv.skin.map.image.toDataURL();
          team.sponsors={title:null};
          click('lookNext');click('lookPrev');drawFrame();
          const m=[...__dbg().meshes.values()][0];
          const next=m.lv.skin.map.image.toDataURL();
          delete team.sponsors;
          click('applyChoice');
          return old!==next && document.querySelectorAll('#teams .crest').length===11
            && document.getElementById('menu').dataset.page==='home';
        }""")
    assert not errors, errors
    print(circuit, quality, info[3], 'triangles', flush=True)
    page.close()
    return info[4]


if __name__ == '__main__':
    with sync_playwright() as p:
        chrome = p.chromium.launch(executable_path=os.environ.get('CHROME') or None,
                                   args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                                         '--ignore-gpu-blocklist'])
        ids = sys.argv[1:]
        first = ids[0] if ids else 'monzza'
        all_tracks = check(chrome, first, 'auto')
        for i, tid in enumerate(ids or all_tracks):
            if tid != first:
                check(chrome, tid, 'low' if i % 2 else 'auto')
        chrome.close()
