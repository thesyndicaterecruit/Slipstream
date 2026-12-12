const THREE = require('three'); const fs = require('fs');
const SIM = new Function('THREE', fs.readFileSync('sim.js','utf8') + '; return SIM;')(THREE);
for (const [nm, as] of [['TC on', {abs:true,tc:true,steer:true}], ['TC off', {abs:false,tc:false,steer:true}]]) {
  const R = SIM.createRace({ mode:'race', opp:3, laps:3, diff:0.95, auto:true, assist:as, damage:1, seed:4 });
  const pc = R.player; let th = 0, t100 = 0, t200 = 0, ai = {};
  for (let t = 0; t < 14; t += SIM.H) {
    if (R.state === 'lights') { pc.in.thr = 0.8; } else { pc.in.thr = R.t < 0.25 ? 0 : (th = Math.min(1, th + 4 * SIM.H)); }
    pc.in.steer = 0; SIM.update(R, SIM.H); R.events.length = 0;
    if (R.state === 'run') {
      const k = pc.u * 3.6; if (!t100 && k >= 100) t100 = R.t; if (!t200 && k >= 200) t200 = R.t;
      for (const c of R.cars) if (c.ai) { const a = ai[c.name] ||= {}; if (!a.t100 && c.u * 3.6 >= 100) a.t100 = R.t; if (!a.t200 && c.u * 3.6 >= 200) a.t200 = R.t; }
    }
  }
  console.log(nm, 'player 0-100', t100.toFixed(2), '0-200', t200.toFixed(2), '| AI', Object.entries(ai).map(([n,a])=>`${n} ${a.t100?.toFixed(2)}/${a.t200?.toFixed(2)}`).join(', '));
}
// contact damage: car B drives into stationary car A from behind / side at given closing speed
for (const [kind, sp] of [['rear tap',3],['rear tap',5],['rear hit',9],['rear hit',15],['side rub',2],['side swipe',4],['side hit',8],['side hit',14]]) {
  const R = SIM.createRace({ mode:'attract', opp:2, laps:3, diff:1, damage:1, seed:1 });
  const [A, B] = R.cars; A.ai = B.ai = null; A.hold = B.hold = false; for (const c of [A,B]) { c.in.thr=0; c.in.brk=0; c.in.steer=0; c.assist={abs:true,tc:true,steer:true}; }
  // put both on the main straight at 50 m/s
  const T = SIM.T, i = 100, h = Math.atan2(T.fx[i], T.fz[i]);
  const set = (c, along, lat, u, v) => { c.x = T.px[i] + T.fx[i]*along + T.lx[i]*lat; c.z = T.pz[i] + T.fz[i]*along + T.lz[i]*lat; c.h = h; c.idx = i; c.u = u; c.v = v; c.r = 0; for (let k=0;k<4;k++) c.w[k] = u/0.36; c.gear = 6; c.in.thr = 0.5; };
  if (kind.startsWith('rear')) { set(A, 0, 0, 50, 0); set(B, -6.2, 0, 50 + sp, 0); }
  else { set(A, 0, 0, 50, 0); set(B, 0.5, 2.3, 50, -sp); }
  for (let t = 0; t < 1.5; t += SIM.H) { SIM.update(R, SIM.H); R.events.length = 0; }
  const f = c => { const D = c.dmg; return `fw ${D.fwL.toFixed(2)}/${D.fwR.toFixed(2)} rw ${D.rw.toFixed(2)} susp ${D.susp.map(x=>x.toFixed(2)).join(' ')} yaw ${c.r.toFixed(2)}`; };
  console.log((kind+' '+sp+' m/s').padEnd(18), 'A:', f(A), '| B:', f(B));
}
