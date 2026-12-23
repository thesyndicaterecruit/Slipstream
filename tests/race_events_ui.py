"""Nothing that happens in a race may stop it. Run after python build.py test.html. Use CHROME to pick a browser.
Optional arguments are series ids; the default is all four.

A part breaking off a kart once failed because karts have no wings to copy. The event stayed in the queue and failed again
on every frame, so the race froze for good while the menus still worked."""
import os
import sys

from playwright.sync_api import sync_playwright
from graphics_test import ROOT, SHOTS, local_assets

SERIES = {'kart': 'ghenk', 'f3': 'monzza', 'f2': 'monzza', 'f1': 'monzza'}


def open_race(browser, series):
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.set_default_timeout(120000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', local_assets)
    page.goto((ROOT/'package.json').as_uri())
    page.evaluate("""s=>localStorage.setItem('slipstream-hyper',JSON.stringify({
      series:s, laps:5, sound:false, gfx:'low', gfxAuto:false, opp:29, fps:0, weather:'dry'}))""", series)
    page.add_init_script('window.requestAnimationFrame=fn=>window.frame=fn;')
    page.goto((ROOT/'test.html').as_uri()+'#series='+series+'&track='+SERIES[series]+'&go=race')
    page.wait_for_function('!!window.frame && !!__dbg().race', polling=200)
    page.evaluate("""()=>{
      const db=__dbg(),r=db.race;
      window.lab={db,r,now:performance.now()+1000};
      // the lights, then a few seconds of racing; the player's own car stands still
      for(let k=0;k<480*12;k++){db.SIM.update(r,db.SIM.H);r.events.length=0;}
      lab.draw=(n=1)=>{for(let k=0;k<n;k++)frame(lab.now+=50);};
      lab.draw(2);
    }""")
    assert page.evaluate("lab.r.state") == 'run', series
    return page, errors


def settle(page):
    # errors are thrown from a timer, after the frame that hit them
    page.evaluate('new Promise(done=>setTimeout(done,60))')
    page.wait_for_timeout(200)


def every_part(page, series):
    """Break everything that can break on your car, on the nearest one and on one far away, by the game's own rules."""
    lost = page.evaluate("""()=>{
      const {db,r}=lab,me=r.player,near=o=>(o.x-me.x)**2+(o.z-me.z)**2;
      const rivals=r.cars.filter(o=>o!==me).sort((a,b)=>near(a)-near(b)),n=[];
      for(const car of [me,rivals[0],rivals.at(-1)]){
        for(const part of ['fwL','fwR','rw','w0','w1','w2','w3']){
          if(part[0]==='w')car.dmg.off[+part[1]]=true;else{car.dmg[part]=1;car.dmg.lost[part]=true;}
          r.events.push({type:'part',car,part,v:20});
          if(car===me)r.events.push({type:'damage',car});
          const t=r.t,f=db.renderer.info.render.frame;
          lab.draw();
          if(r.events.length)throw Error(part+' is still in the queue');
          if(!(r.t>t))throw Error('The race stopped after losing '+part);
          if(db.renderer.info.render.frame===f)throw Error('Nothing drawn after losing '+part);
          n.push(document.querySelector('#eventName').textContent);
        }
      }
      return [...new Set(n)];
    }""")
    if series == 'kart':
        assert not any('wing' in text.lower() for text in lost), lost
        assert page.evaluate("!lab.db.meshes.get(lab.r.player).body.visible"), 'the nose should be gone'
        assert 'OK' not in page.evaluate("document.querySelector('#aids').children[2].textContent")
    return lost


def hard_hit(page):
    """The real thing: a rival thrown at the barrier until something comes off, then pause and resume."""
    result = page.evaluate("""()=>{
      const {db,r}=lab,T=db.SIM.T,live=r.cars.filter(o=>!o.player&&!o.out&&!o.dmg.off.some(Boolean));
      let part=null;const push=r.events.push;
      r.events.push=function(e){if(e.type==='part')part=e.part;return push.apply(this,arguments);};
      for(const o of live){
        const i=o.idx,v=26;
        o.h=Math.atan2(T.lx[i],T.lz[i]);o.vx=T.lx[i]*v;o.vz=T.lz[i]*v;o.u=v;o.v=o.r=0;
        for(let k=0;k<60&&!part;k++)lab.draw();
        if(part)break;
      }
      delete r.events.push;
      if(!part)throw Error('Nothing broke');
      const esc=()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));
      const before=r.t;lab.draw(20);const racing=r.t-before;
      esc();const held=r.t;lab.draw(20);const paused=r.t-held;
      document.querySelector('#bResume').click();
      lab.now=Math.max(lab.now,performance.now())+4500;lab.draw(20);
      return {part,racing,paused,after:r.t-held,queue:r.events.length};
    }""")
    assert result['racing'] > .5 and result['paused'] == 0, result
    assert result['after'] > .5 and result['queue'] == 0, ('did not come back after the pause', result)
    return result['part']


def contained(page, errors):
    """An event the game cannot handle is reported once, on screen and in the console, and the race goes on."""
    result = page.evaluate("""()=>{
      const {db,r}=lab,t=r.t,f=db.renderer.info.render.frame;
      r.events.push({type:'steward',car:null,level:'pen',text:'x'},{type:'hit',a:null,m:9});
      lab.draw(30);
      return {t:r.t-t,frames:db.renderer.info.render.frame-f,queue:r.events.length,
        title:document.querySelector('#eventName').textContent};
    }""")
    settle(page)
    assert result['t'] > 1 and result['frames'] == 30 and result['queue'] == 0, result
    assert result['title'] == 'Game error', result
    assert 1 <= len(errors) <= 2, errors
    errors.clear()


if __name__ == '__main__':
    with sync_playwright() as play:
        for series in sys.argv[1:] or SERIES:
            browser = play.chromium.launch(executable_path=os.environ.get('CHROME') or None,
                args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            page, errors = open_race(browser, series)
            part = hard_hit(page)
            page.screenshot(path=SHOTS/f'events-{series}.png')
            seen = every_part(page, series)
            settle(page)
            assert not errors, errors
            contained(page, errors)
            print(series, 'lost', part, 'in the barrier; messages', seen)
            browser.close()
    print('Race events passed.')
