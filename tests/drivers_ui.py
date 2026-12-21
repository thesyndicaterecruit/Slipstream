"""Run python build.py test.html first, then CHROME=/path/to/chromium python tests/drivers_ui.py."""
import os
from playwright.sync_api import sync_playwright
from graphics_test import ROOT, SHOTS, local_assets


def check(browser):
    page = browser.new_page(viewport={'width': 1366, 'height': 768}, reduced_motion='reduce')
    page.route('**/*', local_assets)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
        window.requestAnimationFrame=fn=>window.frame=fn;
        localStorage.setItem('slipstream-hyper',JSON.stringify({
          team:'alpain',seat:1,gfxAuto:false,gfx:'low',sound:false,opp:4,laps:3
        }));
    """)
    page.goto((ROOT/'test.html').as_uri())
    page.wait_for_function('!!window.frame', polling=150, timeout=90000)
    run = page.evaluate

    def click(selector):
        page.locator(selector).first.evaluate('el=>el.click()')

    def name():
        return page.locator('.dIdentity h3').text_content()

    def book(tab):
        click(f'[data-book="{tab}"]')

    click('[data-to=drivers]')
    assert name() == 'Franco Colapinta'
    assert page.locator('#dRows button').count() == 22
    page.keyboard.press('ArrowUp')
    assert name() != 'Franco Colapinta'
    page.keyboard.press('ArrowRight')
    assert page.locator('.dDuel').count() == 2
    book('profile')
    page.locator('#dSearch').fill('ferrarei')
    assert page.locator('#dRows button').count() >= 2
    click('[data-person=lec]')
    assert name() == 'Charles LeClerk'
    page.locator('#dCompare').select_option('ver')
    assert page.locator('.dHint').text_content().find('Verstoppen') >= 0
    assert page.locator('#previewDriver').text_content() == 'Franco Colapinta'
    page.locator('#dSearch').fill('')
    page.locator('#dSort').select_option('potential')
    assert run("document.querySelector('#dRows button').dataset.person==='ant'")
    # Verify both views of all 242 pairings, including each side's independent grade.
    run("""()=>{
      const click=s=>document.querySelector(s).click(), text=s=>document.querySelector(s).textContent;
      const table=()=>Array.from(document.querySelectorAll('.dTable tbody tr'));
      const grades=r=>Array.from(r.cells).slice(2,6).map(td=>Number(td.textContent)).join('/');
      const data = {};
      for (const p of __dbg().SIM.profiles) {
        click('[data-person="'+p.id+'"]');
        if(text('.dIdentity h3')!==p.name || document.querySelectorAll('.dSkill').length!==15)
          throw Error('Profile '+p.name);
        click('[data-book=season]');
        if(text('.dMetrics b')!=='P'+p.season.rank)throw Error('Season '+p.name);
        click('[data-book=links]');
        if(table().length!==11)throw Error('Teams');
        for(const r of table()) data[p.id+r.querySelector('button').dataset.link]=grades(r);
        click('[data-book=profile]');
      }
      click('[data-book=list]');
      for (const team of __dbg().SIM.TEAMS) {
        const input=document.querySelector('#dClub');
        input.value=team.id;
        input.dispatchEvent(new Event('change',{bubbles:true}));
        if(table().length!==22)throw Error('Shortlist');
        for(const r of table()){
          const id=r.querySelector('button').dataset.link;
          if(data[id+team.id]!==grades(r))throw Error('Grades '+id);
        }
      }
    }""")
    click('[data-order=driverWants]')
    assert run("""()=>{
      const values=[...document.querySelectorAll('.dTable tbody tr')].map(r=>+r.cells[4].textContent);
      return values.every((v,i)=>i===0||v<=values[i-1]);
    }""")
    click('[data-link=ant]')
    assert name() == 'Kimi Antonello'
    page.screenshot(path=SHOTS/'drivers-profile.png', timeout=60000)
    book('links')
    click('[data-link=ferrarei]')
    assert page.locator('#dClub').input_value() == 'ferrarei'
    click('[data-link=ver]')
    click('#backGrid')
    assert page.locator('#previewDriver').text_content() == 'Franco Colapinta'
    click('#quick')
    click('[data-pick=garage]')
    click('#inspectDriver')
    click('[data-person=ham]')
    click('#applyChoice')
    assert run("document.querySelector('#menu').dataset.page==='garage'")
    click('#applyChoice')
    assert page.locator('#setupDriver').text_content().startswith('Lewis Hamiltoon')
    click('#go')
    click('#confirmPlan')
    assert run("__dbg().race.player.driver.id==='ham' && __dbg().race.player.num===44")
    assert not errors, errors
    page.close()
    print('Driver book, comparisons, all 242 pairings in both views and seat selection passed.')


if __name__=='__main__':
    with sync_playwright() as play:
        browser=play.chromium.launch(executable_path=os.environ.get('CHROME') or None,
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        check(browser)
        browser.close()
