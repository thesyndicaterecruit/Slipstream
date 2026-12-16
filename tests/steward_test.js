// Scripted incidents to check the stewards' decisions
const THREE = require('three'); const fs = require('fs');
const SIM = new Function('THREE', fs.readFileSync('sim.js', 'utf8') + '; return SIM;')(THREE);
const { T, W } = SIM;
function setup(laps = 5, stewards = 1, opp = 1) {
  const R = SIM.createRace({ mode: 'race', opp, laps, diff: 0.95, auto: true, assist: { abs: true, tc: true, steer: true }, damage: 1, stewards, seed: 2 });
  R.state = 'run'; R.t = 30; R.lights = 0;
  for (const c of R.cars) { c.hold = false; c.ai = null; c.lap = 2; c.maxLap = 2; c.assist = { abs: true, tc: true, steer: true }; }
  const A = R.cars.find(c => c.player), [B, C] = R.cars.filter(c => !c.player);
  A.name = 'A'; B.name = 'B'; if (C) C.name = 'C';
  for (const o of [B, C]) if (o && SIM.carP) { o.team = A.team; o.P = SIM.carP(A.team, A.fuel); o.prof = A.prof; }
  if (C) put(C, 3000, 0, 50);
  return { R, A, B, C };
}
function put(c, s, lat, u, headOff = 0) {
  const i = Math.floor(((s % T.len) + T.len) % T.len / T.ds) % T.n;
  c.x = T.px[i] + T.lx[i] * lat; c.z = T.pz[i] + T.lz[i] * lat; c.h = Math.atan2(T.fx[i], T.fz[i]) + headOff; c.idx = i;
  c.u = u; c.v = 0; c.r = 0; c.vx = Math.sin(c.h) * u; c.vz = Math.cos(c.h) * u; for (let k = 0; k < 4; k++) c.w[k] = u / SIM.P.R; c.gear = u > 60 ? 8 : u > 40 ? 6 : u > 20 ? 4 : 2;
  c.prevS = s; c.s = s; c.hist = []; c.paceR = 0.95; c.exc = null;
}
// simple driver: hold a lateral target and a speed target
function drive(c, lat, spd, opts = {}) {
  const i = c.idx, j = (i + 6) % T.n, tx = T.px[j] + T.lx[j] * lat, tz = T.pz[j] + T.lz[j] * lat;
  const sh = Math.sin(c.h), ch = Math.cos(c.h), dx = tx - c.x, dz = tz - c.z, al = Math.atan2(dx * ch - dz * sh, dx * sh + dz * ch);
  c.in.steer = Math.max(-1, Math.min(1, al * 3)); const e = spd - c.u;
  c.in.thr = opts.brake ? 0 : e > 0 ? Math.min(1, 0.3 + e * 0.3) : 0; c.in.brk = opts.brake ? 1 : e < -1 ? Math.min(1, -e * 0.2) : 0;
}
function run(R, secs, fn) { const out = []; for (let t = 0; t < secs; t += SIM.H) { fn && fn(t); SIM.update(R, SIM.H); for (const e of R.events) if (e.type === 'steward') out.push(`[${e.level}] ${e.car.name}: ${e.text} — ${e.sub}`); R.events.length = 0; } return out; }
const show = (name, ev, R) => console.log(`\n${name}\n  ` + (ev.length ? ev.join('\n  ') : '(no steward action)') + `\n  penalties: ${R.cars.map(c => c.name + ' ' + c.pen.time + 's').join(', ')}`);

{ // 1. rear-end on the straight
  const { R, A, B } = setup(); put(A, 100, 0, 55); put(B, 116, 0, 50);
  show('1. A runs into the back of B on the straight (8 m/s faster)', run(R, 6, t => { drive(A, 0, 64); drive(B, 0, 50); }), R);
}
{ // 1b. heavy rear-end that breaks the other car's wing
  const { R, A, B } = setup(); put(A, 100, 0, 62); put(B, 114, 0, 44);
  show('1b. A slams into the back of B (18 m/s faster)', run(R, 6, t => { drive(A, 0, 70); drive(B, 0, 44); }), R);
}
{ // 1c. same light rear-end on lap 1 (more lenient)
  const { R, A, B } = setup(); A.lap = B.lap = 1; put(A, 100, 0, 55); put(B, 116, 0, 50);
  show('1c. The light rear-end from test 1, but on lap 1', run(R, 6, t => { drive(A, 0, 64); drive(B, 0, 50); }), R);
}
{ // 2. brake test
  const { R, A, B } = setup(); put(A, 100, 0, 60); put(B, 111, 0, 60);
  show('2. B brakes hard for no reason on the straight, A hits it', run(R, 6, t => { drive(A, 0, 61); drive(B, 0, 60, { brake: t > 0.8 && t < 2.2 }); }), R);
}
{ // 3. squeeze: B moves across into A when alongside
  const { R, A, B } = setup(); put(A, 120, -2.2, 55); put(B, 121, 2.2, 55);
  show('3. Side by side, B swerves across into A', run(R, 6, t => { drive(A, -2.2, 55); drive(B, t > 0.8 ? -3.5 : 2.2, 55); }), R);
}
{ // 4. both drift together a little: racing incident
  const { R, A, B } = setup(); put(A, 120, -1.9, 55); put(B, 120.5, 1.9, 55);
  show('4. Side by side, both edge towards each other', run(R, 6, t => { drive(A, t > 0.8 ? 0.4 : -1.9, 55); drive(B, t > 0.8 ? -0.4 : 1.9, 55); }), R);
}
{ // 5. unsafe rejoin from the grass into A's path
  const { R, A, B } = setup(); put(A, 100, -3, 50); put(B, 143, -(W + 2.5), 25);
  show('5. B rejoins from the grass straight across A', run(R, 6, t => { drive(A, -3, 50); drive(B, t > 0.1 ? -2 : -(W + 2.5), 25); }), R);
}
{ // 6. corner cut: off the track then reappearing 100 m further on (shortcut)
  const { R, A, B } = setup(); put(B, 2000, 0, 50); const i0 = T.apexes[2] - 30, s0 = i0 * T.ds; put(A, s0, W + 4, 40);
  let jumped = false;
  show('6. A cuts the inside of Turn 3, skipping ~100 m', run(R, 5, t => { if (!jumped && t > 0.5) { jumped = true; const u = A.u, ex = A.exc, hist = A.hist; put(A, s0 + 100, W + 4, u); A.exc = ex; A.hist = hist; } drive(A, t > 0.8 ? T.off[A.idx] : W + 4, 40); drive(B, 0, 50); }), R);
}
{ // 7. runs wide into the gravel and loses time
  const { R, A, B } = setup(); put(B, 2000, 0, 50); let gi = 0; for (let i = 300; i < T.n; i++) if (T.grav[i]) { gi = i; break; }
  put(A, gi * T.ds, T.grav[gi] * (W + 4), 38);
  show('7. A runs wide into the gravel, rejoins slowly', run(R, 8, t => { drive(A, t > 1.5 ? 0 : T.grav[gi] * (W + 5), t > 1.5 ? 25 : 38); drive(B, 0, 50); }), R);
}
{ // 8. repeated track limits: runs wide over the exit kerb keeping its speed, at five different corners
  const { R, A, B } = setup(5); put(B, 2000, 0, 50); const log = [];
  for (let n = 0; n < 5; n++) {
    const ap = T.apexes[(n * 2 + 1) % T.apexes.length], ki = (ap + 14) % T.n, sd = -T.side[ap], sp = T.vp[ki] * 0.97;
    put(A, ki * T.ds, sd * (W + 0.3), sp);
    log.push(...run(R, 2.5, t => { drive(A, t < 0.7 ? sd * (W + 3.4) : T.off[A.idx], sp); drive(B, 0, 50); }));
  }
  show('8. A runs wide over the exit kerb at five corners, keeping its speed (5-lap rules: 3 warnings)', log, R);
}
{ // 9a. gains a place off track, gives it back
  const { R, A, B } = setup(); put(B, 300, -2, 45); put(A, 290, W + 3, 50);
  show('9a. A passes B off the track, then lets B back past', run(R, 18, t => { drive(A, t < 2 ? W + 3 : 3, t < 2 ? 52 : (A.gb ? 30 : 50)); drive(B, -2, 45); }), R);
}
{ // 9b. ...and keeps it
  const { R, A, B } = setup(); put(B, 300, -2, 45); put(A, 290, W + 3, 50);
  show('9b. A passes B off the track and keeps the place', run(R, 18, t => { drive(A, t < 2 ? W + 3 : 3, 52); drive(B, -2, 45); }), R);
}
{ // 10. short race rules
  const { R, A, B } = setup(2); put(B, 2000, 0, 50); const log = [];
  for (let n = 0; n < 2; n++) { const ap = T.apexes[(n * 2 + 1) % T.apexes.length], ki = (ap + 14) % T.n, sd = -T.side[ap], sp = T.vp[ki] * 0.97; put(A, ki * T.ds, sd * (W + 0.3), sp);
    log.push(...run(R, 2.5, t => { drive(A, t < 0.7 ? sd * (W + 3.4) : T.off[A.idx], sp); drive(B, 0, 50); })); }
  show('10. Same thing twice in a 2-lap race (1 warning, then 2 s)', log, R);
}

// ---- avoidability: could the car behind have avoided the one in front? ----
// C is stopped in the lane; B brakes hard for it late; A is following B
const stopFor = (B, C) => ({ brake: C.s - B.s < 48 });
{ // 11. A two car-lengths behind B: no time to react
  const { R, A, B, C } = setup(5, 1, 2); put(C, 260, 0, 0); put(A, 182, 0, 50); put(B, 190.5, 0, 50);
  show('11. B brakes hard for a stopped car, A is 3 m behind and cannot react in time (expect no penalty)', run(R, 6, t => { drive(C, 0, 0, { brake: true }); drive(B, 0, 0, stopFor(B, C)); drive(A, 0, 50, { brake: t > 0.6 }); }), R);
}
{ // 12. A 50 m behind, ignores it
  const { R, A, B, C } = setup(5, 1, 2); put(C, 300, 0, 0); put(A, 172, 0, 50); put(B, 225, 0, 50);
  show('12. B brakes hard for a stopped car, A is 50 m behind and drives into B (expect A at fault)', run(R, 6, t => { drive(C, 0, 0, { brake: true }); drive(B, 0, 0, stopFor(B, C)); drive(A, 0, 50); }), R);
}
{ // 13. chain reaction: C rams A, pushing A into B
  const { R, A, B, C } = setup(5, 1, 2); put(C, 90, 0, 62); put(A, 104, 0, 44); put(B, 113, 0, 44);
  show('13. C rams A from behind and pushes A into B (expect only C penalised)', run(R, 6, t => { drive(C, 0, 70); drive(A, 0, 44); drive(B, 0, 44); }), R);
}
{ // 14. penalty sizes by race length
  for (const laps of [2, 3, 5, 8]) { const { R } = setup(laps); const r = R.rules; console.log(`\n14. ${laps} laps: track limits ${r.limitsPen} s, minor collision ${r.colMinor} s, major collision ${r.colMajor} s, ${r.warnings} warnings`); }
}
