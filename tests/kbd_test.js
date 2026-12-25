// A keyboard driver: on/off keys filtered exactly as the game does, braking at the reference braking points,
// steering by tapping/holding arrow keys towards a point ahead on the racing line. Counts slides, spins and walls.
const THREE=require('three'),fs=require('fs');
const file=process.env.SIMF||'sim.js';const SIM=new Function('THREE',fs.readFileSync(file,'utf8')+'; return SIM;')(THREE);
const T=SIM.T, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function run(team, opt={}) {
  const assist={abs:true,tc:true,steer:true,...(opt.assist||{})};
  const R=SIM.createRace({mode:'practice',team,auto:true,assist,damage:0}); const c=R.player;
  const kb={st:0,th:0,br:0}; let keyS=0, keyT=0, keyB=0, braking=false, slides=0, spins=0, walls=0, inSlide=false, inSpin=false, maxB=0, t=0;
  const push=opt.push||0.97, late=opt.late||1.0;
  const refV=opt.vb?opt.vb(c,T):c.prof.vb;   // braking reference (a test may pass its own)
  for (; t<opt.secs; t+=1/60) {
    const i=c.idx, n=T.n, vb=refV;
    // look ahead for the braking reference: the lowest allowed speed in the next ~0.15 s, scaled by how hard the driver pushes
    let vref=99; for (let q=0;q<Math.max(2,Math.round(c.u*0.15/T.ds));q++) vref=Math.min(vref, vb[(i+q)%n]*push);
    vref*=late;
    if (!braking && c.u > vref+0.5) braking=true;
    if (braking && c.u < vref-1.5) braking=false;
    // steering: pure pursuit to a point on the racing line ahead
    const Ld=(opt.near??8)+c.u*(opt.far??0.35), j=(i+Math.max(2,Math.round(Ld/T.ds)))%n;
    const dx=T.px[j]+T.lx[j]*T.off[j]-c.x, dz=T.pz[j]+T.lz[j]*T.off[j]-c.z, sh=Math.sin(c.h), ch=Math.cos(c.h);
    const fw=dx*sh+dz*ch, lf=dx*ch-dz*sh, al=Math.atan2(lf,Math.max(fw,0.5));
    const dem=al/(opt.gain??0.12);   // how much turn the driver feels is needed
    if (keyS===0) { if (Math.abs(dem)>0.35) keyS=Math.sign(dem); } else if (Math.sign(dem)!==keyS || Math.abs(dem)<0.12) keyS=0;
    keyB=braking?1:0;
    keyT=!braking && c.u < vref-0.5 && (Math.abs(dem)<(opt.thrGate||0.9) || c.u<12) ? 1 : 0;
    // the game's key filters
    const ts=keyS, r = ts!==0 && (Math.sign(ts)===Math.sign(kb.st)||kb.st===0) ? Math.max(1.5,3.2-Math.abs(c.u)*0.025) : 6;
    const dt=1/60;
    kb.dem=dem*0.45;
    if (opt.filter) opt.filter(kb, ts, keyT, keyB, c, dt); else {
      kb.st+=clamp(ts-kb.st,-r*dt,r*dt); kb.th+=clamp(keyT-kb.th,-7*dt,4*dt); kb.br+=clamp(keyB-kb.br,-7*dt,6*dt); }
    c.in.steer=kb.st; c.in.thr=kb.th; c.in.brk=kb.br;
    for (let s=0;s<8;s++){ SIM.update(R,SIM.H); for(const e of R.events) if(e.type==='hit'&&!e.b&&e.a===c) walls++; R.events.length=0; }
    const br=Math.abs(Math.atan2(c.v - c.P.b*c.r, Math.max(Math.abs(c.u),3)));
    maxB=Math.max(maxB,br);
    if (br>0.12 && !inSlide) {slides++; inSlide=true;} if (br<0.06) inSlide=false;
    if (br>0.45 && !inSpin) {spins++; inSpin=true; if(opt.log) console.log('  spin at',c.s.toFixed(0),'m u',(c.u*3.6).toFixed(0),'steer',kb.st.toFixed(2),'thr',kb.th.toFixed(2),'brk',kb.br.toFixed(2));} if (br<0.1) inSpin=false;
    if (c.out) break;
  }
  return {team, laps:c.lap, best:c.bestLap||0, slides, spins, walls, maxB:maxB.toFixed(2)};
}
module.exports=run;
if (require.main===module) {
  const secs=+(process.argv[2]||150);
  for (const team of (process.env.TEAMS||'mercedeez,redbulb,alpain,haaz,calidac').split(',')) {
    for (const push of [0.95,1.0]) { const r=run(team,{secs,push,log:process.env.LOG}); console.log(team.padEnd(10),'push',push,'laps',r.laps,'best',r.best.toFixed(2),'slides',r.slides,'spins',r.spins,'walls',r.walls,'max rear slip',r.maxB); }
  }
}
