// Flags: yellow, safety car, red flag and restart, in all-AI races with scripted retirements.
// SERIES=f2|f3|kart to run another series (karts have no safety car).
const THREE = require('three'), fs = require('fs');
const SER = process.env.SERIES || 'f1';
const SIM = new Function('THREE', fs.readFileSync('sim.js', 'utf8') + '; return createSimulation(null,"' + SER + '");')(THREE);
const KART = SER === 'kart', track = process.env.TRACK || (KART ? 'lonnato' : 'monzza');
let fails = 0; const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; };
function race(laps = 4, opp = 15) {
  SIM.setTrack(track);
  const R = SIM.createRace({ mode: 'race', team: SIM.TEAMS[3].id, opp, laps, diff: 0.95, auto: true, assist: { abs: true, tc: true, steer: true }, damage: 1, stewards: 1, seed: 3 });
  const pc = R.player; R.cars.splice(R.cars.indexOf(pc), 1); R.player = null;
  return R;
}
// run until fn() is true (or the time runs out); collect flag events and overtakes in the running order
function run(R, secs, fn, log) {
  for (let t = 0; t < secs; t += SIM.H) {
    SIM.update(R, SIM.H);
    for (const e of R.events) { if (log && (e.type === 'pit' || e.type === 'flag' || e.type === 'suspend' || e.type === 'restart' || e.type === 'go')) log.push({ t: R.t, clock: R.clock, ...e }); if (log && e.type === 'steward') log.push({ t: R.t, type: 'steward', level: e.level, who: e.car.name, text: e.text, sub: e.sub }); }
    R.events.length = 0;
    if (fn && fn(R)) return true;
    if (R.cars.every(c => c.finished || c.out || c.gone)) return true;
  }
  return false;
}
const lead = R => SIM.standings(R).find(c => !c.out);
const order = R => SIM.standings(R).filter(c => !c.out && !c.gone).map(c => c.name);
// a car that stops dead where it is (a wheel gone): it cannot pull off
function strand(R, c) { c.dmg.off[0] = true; c.u = c.v = c.vx = c.vz = c.r = 0; c.w = [0, 0, 0, 0]; SIM.retire(c, R, 'Accident'); }

console.log(`\n${SER.toUpperCase()} on ${track}`);
{ // 1. yellow: one car retires mid-lap and pulls off; the field lifts past it and nobody overtakes in the zone
  const R = race(); const log = [];
  run(R, 400, R => lead(R).lap >= 2 && lead(R).s > SIM.T.len * 0.3);
  const c = SIM.standings(R)[6]; SIM.retire(c, R, 'Engine');
  let yellowSeen = 0, maxLat = 0, slow = [];
  run(R, 30, R => { maxLat = Math.max(maxLat, Math.abs(c.lat)); for (const o of R.cars) if (o.flag === 'yellow' || o.flag === 'dyellow') yellowSeen++; return c.gone; }, log);
  ok(Math.abs(c.lat) > SIM.W || c.gone, `1. retired car pulled off the racing surface (|lat| ${maxLat.toFixed(1)} m, track half-width ${SIM.W})`);
  ok(yellowSeen > 0, '1. cars saw a yellow flag at the scene');
  ok(!log.some(e => e.flag === 'sc' || e.flag === 'red'), '1. no safety car or red flag for one car pulling off');
  ok(!log.some(e => e.type === 'steward' && /yellow/.test(e.sub || '')), '1. no AI overtakes under yellow: ' + (log.filter(e => e.type === 'steward').map(e => e.who + ' ' + e.text + ' ' + e.sub).join('; ') || 'none'));
  run(R, 600); ok(R.cars.filter(o => o.finished).length === R.cars.length - 1, `1. ${R.cars.filter(o => o.finished).length}/${R.cars.length - 1} finished`);
}
{ // 2. safety car: two cars stranded on the racing surface
  const R = race(); const log = [];
  run(R, 400, R => lead(R).lap >= 1 && lead(R).s > SIM.T.len * 0.4);
  const st = SIM.standings(R).filter(c => !c.out), a = st[st.length - 1], b = st[st.length - 2]; strand(R, a); strand(R, b);   // the last two: nobody right behind them
  const stops = new Map(R.cars.map(c => [c, c.pit ? c.pit.history.length : 0]));
  let scT = 0, passes = 0, prev = null, maxGapLead = 0, before = null;
  const done = run(R, 400, R => {
    if (R.fl.sc && R.fl.sc.t > 2 && !before) before = order(R).filter(n => n !== a.name && n !== b.name);   // moves already under way may finish
    if (R.fl.sc) { scT += SIM.H; const sc = R.fl.sc; if (sc.phase !== 'gone') maxGapLead = Math.max(maxGapLead, sc.tot - SIM.total(lead(R))); }
    return log.some(e => e.flag === 'green');
  }, log);
  const sc = log.find(e => e.flag === 'sc'), scin = log.find(e => e.flag === 'scin'), green = log.find(e => e.flag === 'green');
  if (KART) ok(!sc, '2. karts: no safety car (double yellow instead)');
  else {
    ok(!!sc, '2. safety car deployed for two stranded cars' + (sc ? ` at ${sc.t.toFixed(1)} s` : ''));
    ok(!!scin && !!green, '2. "safety car in this lap", then green');
    const lapT = SIM.T.est * 1.25;
    ok(scT > 0.4 * lapT && scT < 2.4 * lapT, `2. safety car period ${scT.toFixed(0)} s (a lap is about ${lapT.toFixed(0)} s)`);
    const pitted = new Set(R.cars.filter(c => c.pit && c.pit.history.length > stops.get(c)).map(c => c.name)), after = order(R).filter(n => before.includes(n) && !pitted.has(n));
    before.splice(0, before.length, ...before.filter(n => !pitted.has(n)));
    const gb = new Set(log.filter(e => e.type === 'steward' && e.level === 'give').flatMap(e => [e.who, e.text.replace('Give the place back to ', '')]));
    const moved = after.filter((n, k) => n !== before[k]);
    ok(moved.every(n => gb.has(n)), '2. running order behind the safety car kept (any place taken was handed back)' + (moved.every(n => gb.has(n)) ? '' : `\n     before ${before.join(', ')}\n     after  ${after.join(', ')}`));
    const pens = log.filter(e => e.type === 'steward' && e.level === 'pen');
    ok(!pens.length, '2. no penalties under the safety car: ' + (pens.map(e => e.who + ' ' + e.text + ' ' + (e.sub || '')).join('; ') || 'none'));
    ok(a.gone && b.gone, '2. stranded cars cleared');
  }
  run(R, 900); ok(R.cars.filter(o => o.finished).length === R.cars.length - 2, `2. ${R.cars.filter(o => o.finished).length}/${R.cars.length - 2} finished`);
}
{ // 3. red flag: a four-car pile-up; suspended, repaired, restarted from the grid, the lap under way counting as done
  const R = race(5); const log = [];
  run(R, 400, R => lead(R).lap >= 2 && lead(R).s > SIM.T.len * 0.5);
  const L0 = lead(R).lap, st = SIM.standings(R);
  st[3].dmg.fwL = 1; st[3].dmg.rw = 0.8;
  const crashed = [st[5], st[6], st[7], st[8]]; for (const c of crashed) strand(R, c);
  let before = null, susp = false, restartOrder = null, restartLaps = null;
  run(R, 60, R => { if (R.state === 'red' && !susp) { susp = true; before = order(R); } if (log.some(e => e.type === 'restart') && !restartOrder) { restartOrder = R.cars.some(c => c.roll) ? R.cars.filter(c => c.roll).sort((a, b) => a.roll.k - b.roll.k).map(c => c.name) : order(R); restartLaps = R.cars.filter(c => !c.gone).map(c => c.lap); } return log.some(e => e.type === 'go'); }, log);
  ok(log.some(e => e.flag === 'red'), '3. red flag for a pile-up');
  ok(susp, '3. race suspended');
  ok(!!restartOrder && restartOrder.join() === before.join(), '3. restart grid in race order' + (restartOrder && restartOrder.join() === before.join() ? '' : `\n     before ${before.join(', ')}\n     after  ${restartOrder && restartOrder.join(', ')}`));
  ok(st[3].dmg.fwL === 0 && st[3].dmg.rw === 0, '3. damage repaired under the red flag');
  ok(crashed.every(c => c.gone), '3. crashed cars removed');
  const lost = R.cars.filter(c => c.gone).length;
  const ld = lead(R); let laps0 = ld.lap;
  run(R, 30, R => lead(R).lap > laps0);
  ok(lead(R).lap === L0 + 1, `3. leader was on lap ${L0} at the red flag; crossing the line after the restart starts lap ${lead(R).lap}`);
  run(R, 900); const fin = R.cars.filter(o => o.finished).length;
  ok(fin === R.cars.length - lost, `3. ${fin}/${R.cars.length - lost} finished (${lost - 4} more out in the pile-up)` + R.cars.filter(c => !c.finished && !crashed.includes(c)).map(c => ` [${c.name} out ${c.out} ${c.why} gone ${c.gone} lap ${c.lap}]`).join(''));
  ok(R.cars.filter(o => o.finished).every(c => c.bestLap > SIM.T.est * 0.95), '3. no short "lap" recorded across the restart');
}
{ // 4. red flag on the last lap ends the race as it stands
  const R = race(3); const log = [];
  run(R, 600, R => lead(R).lap >= 3 && lead(R).s > SIM.T.len * 0.4);
  const st = SIM.standings(R); for (const c of [st[5], st[6], st[7]]) strand(R, c);
  run(R, 3, null, log);
  ok(log.some(e => e.flag === 'red' && e.final), '4. final-lap red flag');
  const fin = SIM.standings(R).filter(c => c.finished).map(c => c.name);
  ok(fin.length === R.cars.length - 3 && fin[0] === st[0].name, `4. race classified at the red flag (${fin.length} finishers, winner ${fin[0]})`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exitCode = fails ? 1 : 0;
