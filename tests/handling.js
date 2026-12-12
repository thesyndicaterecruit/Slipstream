const THREE = require('three'); const fs = require('fs');
const SIM = new Function('THREE', fs.readFileSync('sim.js','utf8') + '; return SIM;')(THREE);
function run(name, assist, speed, inputFn, secs=3){
  const R = SIM.createRace({ mode:'practice', auto:true, assist, damage:0, team: process.env.TEAM });
  const c = R.player; c.hold=false; c.test=true;
  // place on long straight, open area irrelevant (walls far) – use s=100
  c.u = speed; for(let k=0;k<4;k++) c.w[k]=speed/SIM.P.R; c.gear = speed>60?8:speed>40?6:3;
  const kb={st:0,th:0,br:0}; let maxR=0,maxSF=0,maxSR=0,maxBeta=0, h0=c.h;
  for(let t=0;t<secs;t+=SIM.H){
    const inp=inputFn(t,c); const dt=SIM.H;
    const ts=inp.steer??0, r=ts!==0&&(Math.sign(ts)===Math.sign(kb.st)||kb.st===0)?Math.max(1.6,3.2-Math.abs(c.u)*0.025):5;
    kb.st+=Math.max(-r*dt,Math.min(r*dt,ts-kb.st));
    c.in.steer=kb.st; c.in.thr=inp.thr??0.6; c.in.brk=inp.brk??0;
    SIM.update(R,dt); R.events.length=0;
    maxR=Math.max(maxR,Math.abs(c.r)); maxSF=Math.max(maxSF,c.slipF); maxSR=Math.max(maxSR,c.slipR); maxBeta=Math.max(maxBeta,Math.abs(Math.atan2(c.v,Math.abs(c.u)+0.1)));
  }
  console.log(name.padEnd(34),'u',c.u.toFixed(1),'dHead',((c.h-h0)*57.3).toFixed(1),'maxR',maxR.toFixed(2),'sF',maxSF.toFixed(2),'sR',maxSR.toFixed(2),'beta°',(maxBeta*57.3).toFixed(1),'ay(g)',(c.ay/9.81).toFixed(2));
}
const on={abs:true,tc:true,steer:true}, off={abs:false,tc:false,steer:false};
for (const [nm,as] of [['assist',on],['raw',off]]) {
  run(nm+' tap right 0.15s @60', as, 60, t=>({steer: t>0.2&&t<0.35?-1:0}), 2);
  run(nm+' tap right 0.3s @30', as, 30, t=>({steer: t>0.2&&t<0.5?-1:0}), 2);
  run(nm+' hold right @70', as, 70, t=>({steer:-1, thr:0.5}), 2);
  run(nm+' hold right @25 full thr', as, 25, t=>({steer:-1, thr:1}), 2);
  run(nm+' brake hard @80 + right', as, 80, t=>({steer: t>0.5?-0.6:0, thr:0, brk:1}), 1.6);
}
run('raw tap right 0.3s @30 thr0.2', off, 30, t=>({steer: t>0.2&&t<0.5?-1:0, thr:0.2}), 2);
run('raw+tc tap right 0.3s @30', {abs:true,tc:true,steer:false}, 30, t=>({steer: t>0.2&&t<0.5?-1:0}), 2);
run('raw+tc hold right @30', {abs:true,tc:true,steer:false}, 30, t=>({steer: -1}), 2);
run('assist launch full thr from 0', on, 0, t=>({thr:1}), 3);
run('raw launch full thr from 0', off, 0, t=>({thr:1}), 3);
