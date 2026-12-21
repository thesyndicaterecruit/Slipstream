"""Build test.html, then run python tests/history_ui.py with Playwright."""
import csv,json,os,tempfile,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'shots'
OUT.mkdir(exist_ok=True)
# Reproducible classification order. The real sports, development, contracts
# and archiving systems process all the results, including retirements.
START="""()=>{
 const sim=__dbg().SIM,car=sim.career,m=car.market;
 let c=car.create('haaz',0,3,{name:'Alex Mercer',nation:'Britain',num:78,academy:'ferrarei',developmentSeed:72});
 c.driver.deal.end=2035;
 for(let y=0;y<6;y++){
   if(y)car.nextSeason(c);
   for(let k=0;k<(y===5?9:12);k++){
     const order=c.market.order,all=m.grid(c).map((p,i)=>({p,i}));
     const noise=i=>Math.sin(i*54+k*12.3+y*145.2);
     const perf=({p,i})=>order.indexOf(p.team)*1.28+(92-p.overall)*.12-(p===c.driver?y*1.45:0)+noise(i)*2.85;
     const grid=all.slice().sort((a,b)=>perf(a)-perf(b)),field=grid.slice().sort((a,b)=>perf(a)+noise(9*a.i+7)*2.3-perf(b)-noise(9*b.i+7)*2.3);
     const out=k%3===0?field.splice(2+k,1)[0]:null;
     if(out)field.push(out);
     const rows=field.map((x,i)=>({team:x.p.team,name:x.p.name,player:x.p===c.driver,grid:grid.indexOf(x)+1,
       pos:x===out?0:i+1,out:x===out,pen:0,points:(x===out?0:car.POINTS[i])||0,time:210+i*2,
       best:82+Math.abs(i-(k*7%11))*.11,l1:i+1}));
     const e={rows,round:k,track:car.trackOf(c),season:c.season,order};
     c.results.push(e);c.round++;car.rate(c,e);m.finishRound(c,e);
   }
 }
 localStorage.setItem('slipstream-career',JSON.stringify(c));
}"""

with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=[
        '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    p=browser.new_page(viewport={'width':1472,'height':960},reduced_motion='reduce',accept_downloads=True)
    p.set_default_timeout(60000)
    errors=[]
    p.on('pageerror',lambda e:(print("ERROR",e),errors.append(str(e))))
    def route(r):
        if 'three.min.js' in r.request.url:r.fulfill(path=str(ROOT/'node_modules/three/build/three.min.js'),content_type='application/javascript')
        elif r.request.url.startswith('file:'):r.continue_()
        else:r.abort()
    p.route('**/*',route)
    # Stored once, from another file: storage opened by the very first script of a file:// page can come up empty or old
    p.goto((ROOT/'package.json').as_uri())
    p.evaluate("auto=>localStorage.setItem('slipstream-hyper',JSON.stringify({gfx:'low',gfxAuto:auto,laps:3,sound:false}))",bool(os.getenv('AUTO')))
    p.add_init_script("""const raf=requestAnimationFrame.bind(window);
        requestAnimationFrame=fn=>fn.name!=='frame'?raf(fn):raf(function pump(t){
         if(window.__dbg && !__dbg().race && window.sawGarage)return raf(pump);
         window.sawGarage=true;fn(t);
        });""")
    def ready():
        p.wait_for_function("!!window.__dbg && !document.querySelector('#boot')")
    def snap(name):
        p.mouse.move(0,0)
        p.wait_for_timeout(140)
        p.screenshot(path=OUT/('History-'+name+'.png'))
        width=p.evaluate("""()=>[...document.querySelectorAll('#cBody,#hbBody,.hbTools,.hbNav,.hbLead,.hbNumbers,.hbHeading,.hbDownloads,.hbGraph,.hbHall')]
          .filter(t=>t.scrollWidth>t.clientWidth+3).map(t=>[t.className,t.scrollWidth-t.clientWidth])""")
        print(name,'overflow',width)
        assert not width
        assert not errors,errors
        assert 'undefined' not in p.inner_text('#cBody')
    def click(css):
        p.locator(css).first.click(timeout=8000)
    def tab(view):
        if p.is_visible('#hbJump'):p.select_option('#hbJump',view)
        else:click('[data-hpage='+view+']')
    def choice(key,value):
        p.select_option('[data-hkey='+key+']',value)
    def mode(key,value):
        click('[data-hswitch='+key+'][data-value='+value+']')
    p.goto((ROOT/'test.html').as_uri())
    ready()
    p.evaluate(START)
    p.reload()
    ready()
    click('#careerMode')
    snap('Hub')
    click('#hbOpen')
    snap('Seasons')
    click('[data-hyear="-1"]')
    assert p.input_value('[data-hkey=year]')=='2031'
    mode('group','teams')
    assert p.locator('.hbTable tbody tr').count()==11
    tab('results')
    snap('Grid')
    assert p.locator('td .hbFL').count()==12
    click('td .hbFL')
    snap('Race')
    assert p.locator('.hbFast').count()==1
    assert p.inner_text('.hbFast')=='1:22.000'
    p.keyboard.press('Escape')
    click('[data-hdriver=you]')
    snap('Career')
    click('[data-hprofile=moves]')
    assert p.input_value('[data-hkey=driver]')=='you'
    assert p.locator('.hbSpells').is_visible()
    snap('Spells')
    click('#hbBack')
    click('#hbBack')
    choice('s','f2')
    mode('format','sprint')
    assert p.locator('.hbCell i').count()==0
    snap('Sprint')
    choice('s','f1')
    tab('ratings')
    snap('Ratings')
    choice('driver','you')
    snap('Progress')
    tab('records')
    click('[data-hsort=wins]')
    snap('AllTime')
    mode('group','records')
    snap('Records')
    assert p.locator('.hbRecords small').filter(has_text='F1 lap record').count()==12,p.text_content('#hbBody')
    tab('mates')
    mode('duel','year')
    snap('Mates')
    tab('moves')
    snap('Moves')
    tab('teams')
    snap('Teams')
    choice('metric','pace')
    snap('Index')
    tab('hall')
    assert p.locator('.hbTable tbody tr').count()==5
    snap('Hall')
    tab('export')
    snap('Downloads')
    for fmt in ['csv','json','xlsx']:
        with p.expect_download() as result:click('[data-hdownload='+fmt+']')
        dest=Path(folder)/('history.'+fmt)
        result.value.save_as(dest)
        print(fmt,dest.stat().st_size)
        if fmt=='csv':
            with dest.open(encoding='utf-8-sig') as f:count=sum(1 for _ in csv.reader(f))-1
        if fmt=='json':
            data=json.loads(dest.read_text())
            assert len(data['seasons'])==24
            assert count==sum(len(e['rows']) for g in data['seasons'] for e in g['races'])
        if fmt=='xlsx':
            with zipfile.ZipFile(dest) as z:
                assert z.testzip() is None
                assert len(ET.fromstring(z.read('xl/workbook.xml'))[0])==14
                assert b's="2"' in z.read('xl/worksheets/sheet4.xml')
    p.set_viewport_size({'width':390,'height':844})
    tab('seasons')
    snap('Small')
    tab('results')
    snap('Phone')
    tab('records')
    mode('group','records')
    snap('PhoneRecords')
    tab('teams')
    choice('metric','points')
    snap('PhoneTeams')
    assert p.evaluate("()=>document.querySelector('.hbPlot').scrollWidth<=document.querySelector('.hbPlot').clientWidth+1")
    tab('hall')
    snap('PhoneHall')
    click('#hbBack')
    p.wait_for_selector('#cRace')
    p.set_viewport_size(dict(width=1366,height=768))
    p.evaluate("""()=>{
      const c=JSON.parse(localStorage.getItem('slipstream-career'));
      delete c.market.archive;
      localStorage.setItem('slipstream-career',JSON.stringify(c));
    }""")
    p.reload()
    ready()
    click('#careerMode')
    click('#hbOpen')
    choice('year','2027')
    assert 'Season summary' in p.inner_text('#hbBody')
    tab('teams')
    choice('metric','index')
    assert p.locator('.hbTable tbody tr').count()==12
    snap('LegacyCars')
    p.evaluate("localStorage.removeItem('slipstream-career')")
    p.goto((ROOT/'test.html').as_uri()+'#series=f3')
    p.reload()
    ready()
    p.evaluate("""()=>{
      const sim=__dbg().SIM,j=sim.career;
      if(sim.SERIES.id!=='f3')throw Error('Series switch failed');
      const c=j.create(sim.TEAMS[0].id,0,3,{name:'Alex Mercer',num:78,nation:'Britain',academy:'redbulb',developmentSeed:18});
      localStorage.setItem('slipstream-career',JSON.stringify(c));
    }""")
    p.reload()
    ready()
    click('#careerMode')
    click('#hbOpen')
    assert p.input_value('[data-hkey=s]')=='f3'
    assert p.locator('.hbTable tbody tr').count()==30
    tab('hall')
    assert 'final race' in p.inner_text('#hbBody')
    click('#hbBack')
    p.wait_for_selector('.cpPanel')
    assert not errors,errors
    browser.close()
    print('History UI passed')

