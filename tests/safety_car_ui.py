"""Reproducible screenshots of the actual race model. Build test.html before running."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
shots = root / 'shots'
shots.mkdir(exist_ok=True)
prefix = os.getenv('LABEL', 'Safety-Car')
track = os.getenv('TRACK', 'monzza')
quality = os.getenv('GFX', 'medium')
series = os.getenv('SERIES', 'f1')
width = int(os.getenv('WIDTH','1440'))
angles = [
    ('Front', 5.35, 4.25, 1.28, 26),
    ('Rear', -5.45, -4.15, 1.53, 26),
    ('Side', -.35, 6.3, 1.17, 29),
    ('Chase', -6.65, .3, 1.68, 22),
    ('Top', 5.4, -3.85, 3.7, 28)
]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or None,
        args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width':width, 'height':round(width*.5625)})
    errors=[]
    page.on('pageerror',lambda e: (print(e),errors.append(str(e))))
    def handle(route):
        if 'three.min.js' in route.request.url:
            route.fulfill(path=str(root/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif route.request.url.startswith('file:'):
            route.continue_()
        else:
            route.abort()
    page.route('**/*',handle)
    settings = dict(gfx=quality, gfxAuto=quality == 'auto', laps=3, sound=False,
                    opp=5, line=False, qualifying='off')
    page.add_init_script(f"localStorage.setItem('slipstream-hyper', JSON.stringify({json.dumps(settings)}))")
    page.goto((root/'test.html').as_uri()+f'#series={series}&track={track}&go=race')
    page.wait_for_function("window.__dbg && __dbg().race && !document.getElementById('boot')",timeout=110000)
    page.evaluate("""()=>{
      const d=__dbg(), R=d.race;
      d.SIM.deploySC(R);
      d.SIM.update=()=>{};
      window.__camLock=true;
      window.scRoot=()=>d.scene.children.find(o=>o.userData.lamps);
      document.querySelectorAll('body>*:not(canvas)').forEach(o=>o.style.display='none');
    }""")
    page.wait_for_function('scRoot() && scRoot().visible')
    stats = page.evaluate("""()=>{
      let draws=0,tris=0;
      scRoot().traverse(o=>{if(o.isMesh){draws++; tris+=(o.geometry.index||o.geometry.attributes.position).count/3;}});
      return {draws,tris, wheels:scRoot().userData.wheels.length, lamps:scRoot().userData.lamps.length}
    }""")
    print(stats)
    assert stats['wheels'] == 4 and stats['lamps'] == 4
    for name,f,l,y,angle in angles:
        if name not in os.environ.get('ANGLES',str(angles)): continue
        page.evaluate("""([f,l,y,angle])=>{
           const d=__dbg(), car=scRoot(), cam=d.cam, a=car.rotation.y, c=Math.cos(a),s=Math.sin(a);
           cam.position.set(car.position.x+s*f+c*l,car.position.y+y,car.position.z+c*f-s*l);
           cam.fov=angle;cam.updateProjectionMatrix();cam.lookAt(car.position.x,car.position.y+.66,car.position.z);
           d.renderer.render(d.scene,cam);
        }""",[f,l,y,angle])
        page.wait_for_timeout(270)
        page.screenshot(path=str(shots/f'{prefix}-{name}.png'))
        print(name)
    # Hold simulation time still while checking the visible phase of each beacon bank.
    page.evaluate("""() => {
      const data = scRoot().userData;
      window.beacons = () => data.lamps.map(l => Number(l.material === l.userData.on)).join('');
      window.angles = () => data.wheels.map(w => w.rotation.x);
      window.still = angles();
    }""")
    assert page.evaluate("beacons()") == "1100"
    page.evaluate("() => { __dbg().race.fl.sc.t = .34; }")
    page.wait_for_function("beacons() === '0011'")
    assert page.evaluate("angles().every((x,i) => x === still[i])")
    page.evaluate("() => { __dbg().race.fl.sc.tot += scRoot().userData.radius; }")
    page.wait_for_function("angles().every((x,i) => Math.abs(x - still[i] - 1) < .00001)")
    page.evaluate("() => { Object.assign(__dbg().race.fl.sc, {phase:'in', lights:false}); }")
    page.wait_for_function("beacons() === '0000'")
    assert page.evaluate("scRoot().visible")
    page.evaluate("()=>{__dbg().race.fl.sc.phase='gone'}")
    page.wait_for_function("!scRoot().visible")
    assert not errors,errors
    browser.close()
