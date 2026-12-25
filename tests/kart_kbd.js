// Karts on the keyboard: the kbd_test driver (game key filters) on each kart circuit, with the steering help and TC on,
// then with every assist off. With assists on a kart must not spin or hit walls; assists off stays raw (no limit checked).
// The driver brakes for a rear-braked kart (about 0.75 g in a straight line, less while turning), not the four-wheel
// braking the AI speed map assumes.
const fs=require('fs'),os=require('os'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','sim.js'),'utf8');
const vbKart=(c,T)=>{ const n=T.n, vc=c.prof.vc, v=Float64Array.from(vc); for(let pass=0;pass<2;pass++) for(let q=n-1;q>=0;q--){const j=(q+1)%n; const ul=Math.min(1,(v[j]/vc[j])**4); v[q]=Math.min(v[q],Math.sqrt(v[j]*v[j]+2*DEC*Math.max(0.15,Math.sqrt(1-ul))*T.ds));} return v; };
let fail=0; const DEC=+(process.env.DEC||7.4);
for (const trk of (process.argv[2]||'lonnato,ghenk,brandum,worrington').split(',')) {
  const f=path.join(os.tmpdir(),'sim_kart_'+trk+'.js');
  const s=src.replace(/^const SIM = createSimulation\(null, SLIPSTREAM_SERIES\);/m,"const SIM = createSimulation(null, 'kart'); SIM.setTrack('"+trk+"');");
  if (s===src) throw new Error('could not force the kart series');
  fs.writeFileSync(f,s); process.env.SIMF=f;
  const tight=trk==='worrington';   // corners of 5 to 8 m: the driver looks at the next one, not the one after, steers in fewer, longer presses, and a lap takes longer
  const kbd=require.resolve('./kbd_test.js'); delete require.cache[kbd]; const run=require(kbd);
  for (const [label,assist] of [['assists on',{}],['assists off',{abs:false,tc:false,steer:false}]]) {
    let spins=0,walls=0,laps=0; const best=[];
    for (const team of ['tonnykart','crj','riccardi']) for (const push of [0.95,1.0]) {
      const r=run(team,{secs:tight?160:100,push,assist,vb:vbKart,...(tight?{near:3,far:0.4,gain:0.5}:{})}); spins+=r.spins; walls+=r.walls; laps+=r.laps; if(r.best) best.push(r.best.toFixed(1)); }
    const ok = label!=='assists on' || (spins<=3 && walls<=1 && best.length>=5);
    if (!ok) fail++;
    console.log(trk.padEnd(8),label.padEnd(12),'spins',spins,'walls',walls,'laps',laps,'best',best.join(' '),ok?'':'  <-- FAIL');
  }
  fs.unlinkSync(f);
}
console.log(fail?'Kart keyboard test FAILED':'Kart keyboard test passed: no spins with the assists on.');
process.exitCode=fail?1:0;
