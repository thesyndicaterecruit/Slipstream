function createSimulation(snapshot, seriesId) {
  'use strict';
  // ---------- Series: Formula 1 (2026 rules), Formula 2 or Formula 3 (spec cars) ----------
  // A simulation is built for one series; the game reloads to switch, as it does for a circuit.
  // JR marks the two junior series: spec car, no hybrid, DRS, Sprint and Feature races.
  const SID = ['f2', 'f3', 'kart'].includes((snapshot && snapshot.series) || seriesId) ? ((snapshot && snapshot.series) || seriesId) : 'f1';
  const F2 = SID === 'f2', F3 = SID === 'f3', JR = F2 || F3, KART = SID === 'kart';
  // size: a car's footprint against an F1 car's (collisions, spacing in traffic); vs: its speeds against an F1 car's
  // (what counts as a straight or a slow corner to the AI). Both are exactly 1 for the formula cars.
  const SERIES = KART ? {
    id: 'kart', name: 'Karting', short: 'OK', event: 'KIK World Karting Championship', ers: false, drs: false, seats: 3, reverse: 0, mandatory: false,
    aero: { drag: 0, front: 0, rear: 0 },
    // one set of slicks for the race, a couple of laps to come in; no pit lane, no stops, a rolling start
    cold: 0.06, warm: 0.45, pitScale: 1, formats: [], grid: 6.5, rolling: true, pace: 52 / 3.6, fairing: 5, edge: 0.95,
    size: 0.7, vs: 0.42, noPits: true,
    chassis: 'Team chassis, KIK homologated', engine: '125cc two-stroke, direct drive', engineShort: '125cc two-stroke', tyres: 'LeCount control slicks'
  } : F3 ? {
    id: 'f3', name: 'Formula 3', short: 'F3', ers: false, drs: true, drsLap: 3, drsGap: 1.0, seats: 3, reverse: 12, mandatory: false,
    aero: { drag: 0.15, front: 0, rear: 0.32 },
    // no blankets, and one tyre specification for the weekend: no compulsory stop in either race
    cold: 0.08, warm: 2.4, pitScale: 1.4, formats: ['feature', 'sprint'], grid: 8,
    chassis: 'Dellara F3/25', engine: 'Mekachrome 3.4 V6, naturally aspirated', engineShort: '3.4 V6, no turbo', tyres: 'Talon 16-inch control slicks'
  } : F2 ? {
    id: 'f2', name: 'Formula 2', short: 'F2', ers: false, drs: true, drsLap: 3, drsGap: 1.0, seats: 2, reverse: 10, mandatory: true, grid: 10, engineShort: '3.4 V6 single turbo',
    // DRS opens the upper rear-wing flap only: less drag and rear downforce, the front wing never moves
    aero: { drag: 0.15, front: 0, rear: 0.32 },
    // no tyre blankets: a fresh set needs most of a lap to come in; crews of a junior series are slower
    cold: 0.072, warm: 2.6, pitScale: 1.32, formats: ['feature', 'sprint'],
    chassis: 'Dellara F2/24', engine: 'Mekachrome 3.4 V6 turbo', tyres: 'Talon 18-inch control slicks'
  } : {
    id: 'f1', name: 'Formula 1', short: 'F1', ers: true, drs: false, seats: 2, reverse: 0, mandatory: false, grid: 10, engineShort: '1.6 V6 turbo',
    aero: { drag: 0.3, front: 0.45, rear: 0.5 },
    cold: 0.026, warm: 9, pitScale: 1, formats: [],
    chassis: 'Team-built 2026 chassis', engine: '1.6 V6 turbo hybrid', tyres: 'Talon 18-inch control slicks'
  };
  const SZ = SERIES.size || 1, SZL = KART ? 0.38 : 1, VS = SERIES.vs || 1, VL = KART ? 0.45 : 1;   // VL: distances in traffic   // SZL: lengthwise, a kart is about a third of a car
  const G = 9.81, H = 1 / 480;
  let W = 7, WALL = 18;   // the current circuit's half-width and usual barrier distance (set by setTrack)
  const RIDGEWAY = [[-150,0],[100,0],[430,0],[540,15],[590,75],[570,140],[500,150],[420,118],[340,112],[275,140],[240,210],[250,290],[300,355],[390,390],[480,420],[530,490],[500,565],[400,590],[150,585],[-150,575],[-320,550],[-385,480],[-350,405],[-390,330],[-350,255],[-420,190],[-480,120],[-470,45],[-400,5]];
  // Formula-style hypercar to 2026-style rules: 1.6 V6 turbo (~400 kW) plus a 350 kW MGU-K, 8 speeds, control slick tyres.
  // BASE holds what every car shares; each team's car is built from its own specs by carP().
  const BASE = { m: 798, a: 1.95, b: 1.65, h: 0.3, Iz: 1150, tf: 1.6, tr: 1.55, R: 0.36, IwF: 1.2, IwR: 1.5, Ie: 0.035,
    gears: [14.0, 11.6, 9.8, 8.4, 7.3, 6.3, 5.35, 4.5], eff: 0.92, idle: 4000, launch: 9000, red: 11700, lim: 12000,
    brakeT: 15000, bias: 0.57, kd: 0.72, kl: 2.2, dfF: 0.40, mu: 1.75, ls: 0.13, rsdF: 0.62, kp: 0.09, ap: 0.11, apR: 0.085, muR: 1.07, lsd: 45, lock: 0.38,
    shift: 0.04, turbo: 2.6, ice: 400, kEff: 0.93, up: 11600, dn: 8200, dnGuard: 11000, floor: 7000, eb0: 30, eb1: 0.004, burn: 1 };
  // Formula 2: the spec 3.4 litre single-turbo V6 (620 hp at 8,750 rpm, 570 Nm at 6,000) through a six-speed gearbox.
  // No hybrid. Ratios give about 345 km/h on the limiter in sixth.
  if (F2) Object.assign(BASE, { m: 795, gears: [11.3, 8.9, 7.0, 5.53, 4.36, 3.44], idle: 3000, launch: 6600, red: 8600, lim: 8750,
    brakeT: 13600, shift: 0.04, turbo: 2.2, ice: 462, kEff: 0, up: 8650, dn: 5900, dnGuard: 8200, floor: 5000 });
  // Formula 3: the spec 3.4 litre naturally aspirated V6 (380 hp at 8,000 rpm) in a lighter, smaller car. Six speeds,
  // about 300 km/h on the limiter. No turbo, so throttle response is immediate.
  if (F3) Object.assign(BASE, { m: 680, gears: [11.9, 9.4, 7.4, 5.85, 4.6, 3.62], idle: 3000, launch: 6000, red: 7900, lim: 8000,
    brakeT: 11000, shift: 0.045, turbo: 14, ice: 283, kEff: 0, muR: 1.13, up: 7920, dn: 5500, dnGuard: 7500, floor: 4600 });
  // Karting, OK class: a 125cc two-stroke at up to 16,000 rpm (about 40 hp), driving a solid rear axle through a chain,
  // no gearbox, no clutch to speak of, no differential, no suspension and brakes on the rear axle only. 145 kg with the driver.
  if (KART) Object.assign(BASE, { m: 145, a: 0.6, b: 0.44, h: 0.27, Iz: 100, tf: 1.12, tr: 1.3, R: 0.139, IwF: 0.015, IwR: 0.045, Ie: 0.0012,
    gears: [7.1], eff: 0.95, idle: 3000, launch: 9000, red: 15800, lim: 16000, brakeT: 300, bias: 0, mu: 1.8, ap: 0.1, apR: 0.085, muR: 1.1, lsd: 8, lock: 0.42,
    shift: 0, turbo: 30, ice: 28.8, kEff: 0, up: 1e9, dn: 0, dnGuard: 0, floor: 6000, eb0: 1.2, eb1: 0.00012, burn: 0.08 });
  BASE.Fz0 = (F3 ? 655 : F2 ? 768 : BASE.m) * G / 4;   // the tyre's reference load: the same control tyre on every car
  const WY = [BASE.tf / 2, -BASE.tf / 2, BASE.tr / 2, -BASE.tr / 2];
  const TQ = KART ? [[0,5],[4000,8],[7000,11.5],[9500,15.5],[11500,18.5],[13000,19.8],[14000,19.6],[15000,18],[16000,15.5],[16500,9],[18000,4]]
    : F3 ? [[0,200],[2500,260],[4500,355],[6000,400],[7000,392],[8000,338],[8400,250],[9500,170]]
    : F2 ? [[0,240],[2500,300],[4500,470],[6000,570],[7500,555],[8750,504],[9200,380],[10000,250]]
    : [[0,350],[4000,420],[7000,560],[9000,630],[10500,660],[11500,640],[12000,600],[13000,400]];
  const tq = r => { for (let i = 1; i < TQ.length; i++) if (r <= TQ[i][0]) { const [r0,t0] = TQ[i-1], [r1,t1] = TQ[i]; return t0 + (t1 - t0) * (r - r0) / (r1 - r0); } return 400; };
  let TQPK = 0; for (let r = JR ? 4000 : 6000; r <= BASE.lim; r += 50) TQPK = Math.max(TQPK, tq(r) * r / 9549.3);   // the curve's peak power, kW
  // ---------- Energy rules (2026 style) ----------
  // 4 MJ usable battery, MGU-K up to 350 kW both ways, 8.5 MJ harvest per lap (+0.5 MJ on an Overtake lap),
  // deployment fades from 290 km/h to nothing at 355 km/h (Overtake holds 350 kW to 337 km/h),
  // 350 kW from corner exit to the braking point and 250 kW elsewhere, no deployment off the line until 50 km/h,
  // MGU-K torque capped at 500 Nm, superclipping limited to a few seconds a lap.
  const ERS = { store: 4e6, kMax: 350e3, kElse: 250e3, harvest: 8.5e6, otBonus: 0.5e6, v0: 290 / 3.6, v1: 355 / 3.6, vOt: 337 / 3.6, start: 50 / 3.6, tMax: 500, clipT: 4, gap: 1.0 };
  const ERS_MODES = ['Harvest', 'Balanced', 'Attack'];
  // ---------- Teams: a parody of the real grid ----------
  // Slipstream is a parody: every team, engine maker, driver and team boss is a made-up name. None is affiliated with Formula 1, the FIA or any real team.
  // ---------- Formula 2 (2026 grid, parody names) ----------
  // A spec series: every team runs the same chassis, engine and tyres. What separates them is set-up and
  // engineering, so the per-team figures below differ by fractions of a percent. Budgets ($M) and staff are game estimates.
  const PUS_F2 = { meka: { name: 'Mekachrome', ice: 462, kEff: 0, turbo: 2.2, rel: 0.985 } };
  const f2car = (mech, cla, cda, shift) => ({ pu: 'meka', works: false, mass: 795, cda, cla: +(cla * 0.86).toFixed(3), bal: 38.0, wb: 3.20, wd: 0.455, cg: 0.30, mech: +(mech * 0.975).toFixed(4), brake: 13600, bias: 0.57, shift, diff: 48, rsd: 0.68 });
  const TEAMS_F2 = [
    { id: 'invincta', name: 'Invincta Racing', col: 0x121212, acc: 0xd6ae4a, ...f2car(0.989, 3.00, 1.000, 38), budget: 12, staff: 62, boss: 'Morgan Crestwood', last: 3,
      note: 'The 2025 champions, in black and gold. Quick everywhere and calm in a strategy race.' },
    { id: 'hytech', name: 'Hytech GP', col: 0xf2f3f5, acc: 0xd51f2e, ...f2car(0.988, 2.99, 1.000, 39), budget: 11, staff: 58, boss: 'Oliver Oakleaf', last: 4,
      note: 'A British outfit with a manufacturer partner. Strong engineers who get the tyres working early.' },
    { id: 'kampos', name: 'Kampos Racing', col: 0xd91c24, acc: 0xffd33d, ...f2car(0.990, 3.00, 0.998, 38), budget: 11, staff: 60, boss: 'Adriana Kampos', last: 1,
      note: 'The 2026 teams\' champions. A Spanish team that turns long Feature Race stints into points.' },
    { id: 'damms', name: 'DAMMS', col: 0x0d2c6c, acc: 0x26b8ff, ...f2car(0.986, 2.98, 1.002, 39), budget: 10, staff: 55, boss: 'Grégoire Dreeot', last: 5,
      note: 'A French team with titles in its history. Solid in qualifying, a touch harder on its tyres.' },
    { id: 'mph', name: 'MPH Motorsport', col: 0xff6a14, acc: 0x15171c, ...f2car(0.987, 2.98, 1.000, 39), budget: 10, staff: 56, boss: 'Sander Dorsten', last: 6,
      note: 'The orange Dutch team. Good on the brakes and at managing a Sprint Race from the reverse grid.' },
    { id: 'prima', name: 'Prima Racing', col: 0xce1126, acc: 0xffffff, ...f2car(0.987, 2.99, 1.001, 38), budget: 11, staff: 60, boss: 'Renée Rosinni', last: 7,
      note: 'Italian junior-formula royalty. A rebuilding year with two hungry drivers.' },
    { id: 'rodent', name: 'Rodent Motorsport', col: 0x15171d, acc: 0x2ff2c6, ...f2car(0.989, 3.00, 0.999, 38), budget: 10, staff: 52, boss: 'Trevor Carlyle', last: 2,
      note: 'Took the 2026 drivers\' title with Alex Dunn. Sharp set-ups and strong race pace.' },
    { id: 'part', name: 'PART Grand Prix', col: 0xf4f6fa, acc: 0x14213d, ...f2car(0.986, 2.98, 1.000, 39), budget: 10, staff: 54, boss: 'Sébastien Philippo', last: 8,
      note: 'The team that schooled several champions. Methodical, quick in fast corners.' },
    { id: 'trydent', name: 'Trydent Motorsport', col: 0x234cc4, acc: 0xf2f4f8, ...f2car(0.985, 2.97, 1.001, 40), budget: 9, staff: 50, boss: 'Maurizio Salvadoro', last: 9,
      note: 'An Italian stalwart chasing a return to form after strong pre-season testing.' },
    { id: 'ayex', name: 'AYEX Racing', col: 0x6a1fd0, acc: 0xff3fa4, ...f2car(0.984, 2.97, 1.002, 40), budget: 8, staff: 46, boss: 'Theo Ballard', last: 10,
      note: 'The newest team on the grid. Still building its engineering depth.' },
    { id: 'vanam', name: 'Van Amstelfoot Racing', col: 0x16a8a0, acc: 0x0f1c2e, ...f2car(0.984, 2.96, 1.003, 41), budget: 8, staff: 45, boss: 'Rob Nieuwlander', last: 11,
      note: 'A family team with a long junior record. Changed drivers mid-season and is short of pace.' }];
  // ---------- Formula 3 (2026 grid, parody names) ----------
  // Three cars a team, 30 on the grid. The same organisations as in F2, run as separate F3 operations, so the ids differ.
  // Order and race numbers follow the 2025 teams' standings; 'last' is the 2026 teams' finish (Kampos won; the rest are
  // estimated from the final drivers' points). Budgets (EUR M) and staff are game estimates.
  const PUS_F3 = { meka3: { name: 'Mekachrome', ice: 283, kEff: 0, turbo: 14, rel: 0.99 } };
  const f3car = (mech, cla, cda, shift) => ({ pu: 'meka3', works: false, mass: 680, cda, cla: +(cla * 0.56).toFixed(3), bal: 35.5, wb: 3.15, wd: 0.445, cg: 0.29, mech: +(mech * 0.93).toFixed(4), brake: 11000, bias: 0.565, shift, diff: 44, rsd: 0.66 });
  const TEAMS_F3 = [
    { id: 'kampos3', org: 'kampos', name: 'Kampos Racing', col: 0xd91c24, acc: 0xffd33d, ...f3car(0.990, 3.00, 0.82, 45), budget: 4, staff: 34, boss: 'Adriana Kampos', last: 1,
      note: 'Teams\' champions again, and home of the 2026 F3 champion. The benchmark on long Feature Race stints.' },
    { id: 'trydent3', org: 'trydent', name: 'Trydent Motorsport', col: 0x234cc4, acc: 0xf2f4f8, ...f3car(0.989, 3.00, 0.82, 45), budget: 4, staff: 32, boss: 'Maurizio Salvadoro', last: 2,
      note: 'Ran three of the last four F3 champions. Took a rookie to second in the 2026 title fight.' },
    { id: 'mph3', org: 'mph', name: 'MPH Motorsport', col: 0xff6a14, acc: 0x15171c, ...f3car(0.988, 2.99, 0.82, 46), budget: 4, staff: 32, boss: 'Sander Dorsten', last: 3,
      note: 'Three academy drivers, three different F1 backers. Strong all season, a race winner with its Ferrarei junior.' },
    { id: 'part3', org: 'part', name: 'PART Grand Prix', col: 0xf4f6fa, acc: 0x14213d, ...f3car(0.987, 2.99, 0.82, 46), budget: 4, staff: 31, boss: 'Sébastien Philippo', last: 5,
      note: 'A rookie line-up promoted from its own regional team. Fourth in the drivers\' table with a first-year driver.' },
    { id: 'vanam3', org: 'vanam', name: 'Van Amstelfoot Racing', col: 0x16a8a0, acc: 0x0f1c2e, ...f3car(0.986, 2.98, 0.82, 46), budget: 3, staff: 29, boss: 'Rob Nieuwlander', last: 6,
      note: 'Lost a driver before the season and rebuilt quickly. Steady points from all three cars.' },
    { id: 'rodent3', org: 'rodent', name: 'Rodent Motorsport', col: 0x15171d, acc: 0x2ff2c6, ...f3car(0.988, 2.99, 0.82, 45), budget: 4, staff: 30, boss: 'Trevor Carlyle', last: 4,
      note: 'Ambitious and growing. A rookie podium regular and a McLaran junior in its second year.' },
    { id: 'prima3', org: 'prima', name: 'Prima Racing', col: 0xce1126, acc: 0xffffff, ...f3car(0.985, 2.98, 0.83, 46), budget: 4, staff: 33, boss: 'Renée Rosinni', last: 7,
      note: 'The giant of junior racing, in a rebuilding year after staff changes. Fast on its day.' },
    { id: 'hytech3', org: 'hytech', name: 'Hytech GP', col: 0xf2f3f5, acc: 0xd51f2e, ...f3car(0.985, 2.97, 0.83, 46), budget: 4, staff: 31, boss: 'Oliver Oakleaf', last: 8,
      note: 'Three F3 rookies. A breakthrough win at Spa with its Gazebo-backed driver.' },
    { id: 'ayex3', org: 'ayex', name: 'AYEX Racing', col: 0x6a1fd0, acc: 0xff3fa4, ...f3car(0.983, 2.96, 0.83, 47), budget: 3, staff: 26, boss: 'Theo Ballard', last: 10,
      note: 'A hard year: an injury forced a seat-share, and the team\'s future is uncertain.' },
    { id: 'damms3', org: 'damms', name: 'DAMMS', col: 0x0d2c6c, acc: 0x26b8ff, ...f3car(0.984, 2.97, 0.83, 46), budget: 3, staff: 28, boss: 'Grégoire Dreeot', last: 9,
      note: 'A French team with an Alpain junior leading two rookies. Short of pace, building for 2027.' }];
  // Power units: ICE power (kW), hybrid efficiency, turbo response (1/s), reliability (chance of finishing a race without a PU failure)
  const PUS_F1 = {
    mercedeez: { name: 'Mercedeez', ice: 408, kEff: 0.955, turbo: 2.9, rel: 0.985 },
    ferrarei: { name: 'Ferrarei', ice: 404, kEff: 0.945, turbo: 2.8, rel: 0.98 },
    bulbfjord: { name: 'Bulb-Fjord', ice: 400, kEff: 0.94, turbo: 2.8, rel: 0.975 },
    oddi: { name: 'Oddi', ice: 393, kEff: 0.925, turbo: 2.5, rel: 0.94 },
    hondo: { name: 'Hondo', ice: 389, kEff: 0.915, turbo: 2.4, rel: 0.95 } };
  // chassis: mass with driver (kg), drag and downforce areas CdA / ClA (m²), aero balance (% front), wheelbase (m), weight on the front,
  // CG height (m), mechanical grip (x), brake torque (Nm), brake bias, shift time (ms), diff preload (Nm per rad/s), front roll stiffness share.
  // Team facts for the management game: works or customer engine, budget ($M a season), staff, team boss, 2026 constructors' position. Approximate, for gameplay.
  const TEAMS_F1 = [
    { id: 'mercedeez', name: 'Mercedeez', col: 0xb9bec4, acc: 0x00a19c, pu: 'mercedeez', works: true, mass: 769, cda: 1.12, cla: 3.88, bal: 40.6, wb: 3.40, wd: 0.455, cg: 0.283, mech: 1.012, brake: 15400, bias: 0.57, shift: 24, diff: 48, rsd: 0.62,
      budget: 420, staff: 1250, boss: 'Toto Woolf', last: 1, note: 'The champions. The best engine on the grid in a car that does everything well, especially in fast corners.' },
    { id: 'ferrarei', name: 'Ferrarei', col: 0xdc0000, acc: 0xf2f2f2, pu: 'ferrarei', works: true, mass: 771, cda: 1.14, cla: 3.84, bal: 40.9, wb: 3.40, wd: 0.457, cg: 0.284, mech: 1.010, brake: 15800, bias: 0.575, shift: 24, diff: 50, rsd: 0.62,
      budget: 450, staff: 1450, boss: 'Fred Vasselin', last: 2, note: 'The biggest budget and the best brakes. A sharp front end that loves slow corners; a touch draggy on the straights.' },
    { id: 'redbulb', name: 'Red Bulb', col: 0x23326a, acc: 0xffc906, pu: 'bulbfjord', works: true, mass: 770, cda: 1.09, cla: 3.74, bal: 40.2, wb: 3.38, wd: 0.452, cg: 0.285, mech: 1.008, brake: 15200, bias: 0.565, shift: 23, diff: 46, rsd: 0.6,
      budget: 400, staff: 1400, boss: 'Laurent Meekies', last: 3, note: 'Slippery and pointy, with its own new engine. Brilliant in the right hands, nervous at the rear in anyone else\'s.' },
    { id: 'mclaran', name: 'McLaran', col: 0xff8000, acc: 0x1c1d20, pu: 'mercedeez', works: false, mass: 773, cda: 1.17, cla: 3.82, bal: 41.0, wb: 3.40, wd: 0.458, cg: 0.284, mech: 1.012, brake: 15400, bias: 0.57, shift: 25, diff: 50, rsd: 0.63,
      budget: 400, staff: 1100, boss: 'Andrea Stellar', last: 4, note: 'The most downforce on the grid on customer Mercedeez power. Glued down in corners, a little short on the straights.' },
    { id: 'racingbulbs', name: 'Racing Bulbs', col: 0xf2f2f2, acc: 0x2b4ce0, pu: 'bulbfjord', works: false, mass: 774, cda: 1.13, cla: 3.66, bal: 40.4, wb: 3.38, wd: 0.455, cg: 0.288, mech: 1.002, brake: 15000, bias: 0.57, shift: 26, diff: 45, rsd: 0.61,
      budget: 240, staff: 650, boss: 'Alan Permanent', last: 5, note: 'The sister team, sharing an engine and parts with Red Bulb. Punches well above its budget.' },
    { id: 'alpain', name: 'Alpain', col: 0xf47cb0, acc: 0x1d5fd6, pu: 'mercedeez', works: false, mass: 775, cda: 1.15, cla: 3.62, bal: 40.4, wb: 3.40, wd: 0.456, cg: 0.29, mech: 1.0, brake: 15000, bias: 0.57, shift: 27, diff: 44, rsd: 0.62,
      budget: 270, staff: 1000, boss: 'Flavio Briatori', last: 6, note: 'A works team turned customer. Mercedeez power in a simple, stable chassis that is easy to drive.' },
    { id: 'haaz', name: 'Haaz', col: 0xe4e4e4, acc: 0xcc1f2b, pu: 'ferrarei', works: false, mass: 778, cda: 1.17, cla: 3.64, bal: 40.6, wb: 3.40, wd: 0.457, cg: 0.292, mech: 0.998, brake: 15200, bias: 0.575, shift: 28, diff: 46, rsd: 0.62,
      budget: 200, staff: 420, boss: 'Ayao Komatsoo', last: 7, note: 'The smallest team, buying most of its car from Ferrarei. Cheap, cheerful and kind to its tyres.' },
    { id: 'oddi', name: 'Oddi', col: 0x6b7075, acc: 0xf50537, pu: 'oddi', works: true, mass: 776, cda: 1.14, cla: 3.60, bal: 40.3, wb: 3.40, wd: 0.455, cg: 0.29, mech: 0.998, brake: 14900, bias: 0.57, shift: 28, diff: 45, rsd: 0.62,
      budget: 340, staff: 950, boss: 'Mattia Binotti', last: 8, note: 'A new works team with deep pockets. The chassis is decent; the young engine is short on power and pops too often.' },
    { id: 'willyams', name: 'Willyams', col: 0x1b4fd0, acc: 0x37bedd, pu: 'mercedeez', works: false, mass: 777, cda: 1.11, cla: 3.48, bal: 40.0, wb: 3.40, wd: 0.452, cg: 0.292, mech: 0.996, brake: 14800, bias: 0.565, shift: 30, diff: 42, rsd: 0.6,
      budget: 280, staff: 1000, boss: 'James Vowels', last: 9, note: 'Mid-rebuild. Low drag and a strong engine make it quick on the straights, but it slides around in slow corners.' },
    { id: 'faston', name: 'Faston Martins', col: 0x0a6b4f, acc: 0xcedc00, pu: 'hondo', works: true, mass: 784, cda: 1.18, cla: 3.60, bal: 41.2, wb: 3.38, wd: 0.46, cg: 0.29, mech: 1.0, brake: 15000, bias: 0.575, shift: 27, diff: 46, rsd: 0.63,
      budget: 380, staff: 950, boss: 'Adrian Nooey', last: 10, note: 'Big money, a famous designer in charge and a clever chassis, held back by a Hondo engine that is not there yet.' },
    { id: 'calidac', name: 'Calidac', col: 0x1a1a1a, acc: 0xf2f2f2, pu: 'ferrarei', works: false, mass: 785, cda: 1.20, cla: 3.42, bal: 40.8, wb: 3.40, wd: 0.462, cg: 0.30, mech: 0.99, brake: 14600, bias: 0.58, shift: 33, diff: 44, rsd: 0.63,
      budget: 300, staff: 600, boss: 'Marcin Budkowsky', last: 11, note: 'The newcomer. Customer Ferrarei power in a heavy first car, with everything still to learn.' }];
  // ---------- Karting: the KIK World Championship, OK class (fictitious drivers, parody chassis and engine makers) ----------
  // Karting teams are the chassis factories, each running three works drivers on its own frame and a partner's engine.
  // Engines are 125cc two-strokes from three makers; tyres are a single control slick. Budgets (EUR M) and staff are game estimates.
  const PUS_KART = { vortecks: { name: 'Vortecks', ice: 28.9, kEff: 0, turbo: 30, rel: 0.985 }, iameh: { name: 'IAMEH', ice: 28.7, kEff: 0, turbo: 30, rel: 0.99 },
    tn: { name: 'TN Racing', ice: 28.8, kEff: 0, turbo: 30, rel: 0.985 } };
  const KBRAKE = 0.72;   // a karter feathers the single rear brake: full pedal would lock the axle
  // mech: frame and tyre grip; cda: drag with the driver tucked in; diff: how hard the solid rear axle resists the corner;
  // rsd: share of the cornering load taken across the front (chassis flex)
  const kartcar = (pu, mech, cda, diff, rsd) => ({ pu, works: false, mass: 145, cda, cla: 0.02, bal: 45, wb: 1.04, wd: 0.42, cg: 0.27, mech, brake: 300, bias: 0, shift: 0, diff, rsd });
  const TEAMS_KART = [
    { id: 'tonnykart', name: 'Tonny Kart Racing Team', short: 'Tonny Kart', col: 0x18a144, acc: 0xff8a1c, ...kartcar('vortecks', 1.000, 0.56, 4.0, 0.30), budget: 4.2, staff: 38, boss: 'Roberto Tonnini', last: 1, country: 'Italy',
      note: 'The biggest factory in the paddock and the team every karter wants to join. Won both titles in 2026.' },
    { id: 'kartrepublik', name: 'Kart Republik', short: 'KR', col: 0x16171b, acc: 0xe5202a, ...kartcar('iameh', 0.999, 0.56, 3.8, 0.29), budget: 3.8, staff: 34, boss: 'Dino Chiesatti', last: 2, country: 'Italy',
      note: 'Young, sharp and ruthless about detail. Its frames are the quickest over one lap on a cold track.' },
    { id: 'crj', name: 'CRJ Racing Team', short: 'CRJ', col: 0xd3182b, acc: 0x111214, ...kartcar('tn', 0.997, 0.565, 4.2, 0.30), budget: 3.5, staff: 32, boss: 'Giancarlo Tavernari', last: 4, country: 'Italy',
      note: 'A name from karting\'s golden age, with former world champions on the staff. Strong in the wet.' },
    { id: 'birrel', name: 'Birrel ART Racing', short: 'Birrel ART', col: 0xf2f3f5, acc: 0xd3202d, ...kartcar('tn', 0.997, 0.56, 4.0, 0.31), budget: 3.3, staff: 30, boss: 'Ronni Sala Brivio', last: 3, country: 'Italy',
      note: 'Engineering-led and patient with young drivers. Gentle on its tyres over a full final.' },
    { id: 'sodikarte', name: 'Sodikarte', short: 'Sodi', col: 0x1d4fd0, acc: 0xffffff, ...kartcar('tn', 0.995, 0.565, 3.9, 0.29), budget: 2.9, staff: 28, boss: 'Gilles Ferrandier', last: 5, country: 'France',
      note: 'France\'s factory team, with a long list of graduates now in single-seaters.' },
    { id: 'parolini', name: 'Parolini Motorsport', short: 'Parolini', col: 0xffd21a, acc: 0x15161a, ...kartcar('tn', 0.995, 0.56, 4.1, 0.30), budget: 2.8, staff: 26, boss: 'Ivo Parolini', last: 6, country: 'Italy',
      note: 'A family firm that punches above its size. Fast on high-grip rubbered-in tracks.' },
    { id: 'pragga', name: 'Pragga Kart', short: 'Pragga', col: 0x0c9fb2, acc: 0x0b1f4a, ...kartcar('iameh', 0.994, 0.565, 3.9, 0.29), budget: 2.4, staff: 24, boss: 'Ondřej Malkovec', last: 8, country: 'Czechia',
      note: 'The outsider from Central Europe, building quickly with an engine deal and a young line-up.' },
    { id: 'expritt', name: 'Expritt Racing', short: 'Expritt', col: 0x101935, acc: 0xb6ff1c, ...kartcar('tn', 0.994, 0.57, 4.2, 0.30), budget: 2.3, staff: 22, boss: 'Marco Valsecchio', last: 7, country: 'Italy',
      note: 'A boutique frame with a cult following. Wonderful when the set-up is right, lost when it is not.' },
    { id: 'enerjee', name: 'Enerjee Corse', short: 'Enerjee', col: 0xff6b0f, acc: 0xffffff, ...kartcar('tn', 0.993, 0.57, 4.0, 0.29), budget: 2.1, staff: 20, boss: 'Federico Barzaghini', last: 9, country: 'Italy',
      note: 'Small team, big opinions. Brave strategy calls on tyre pressures that sometimes win a heat.' },
    { id: 'riccardi', name: 'Riccardi Kart', short: 'Riccardi', col: 0x5b2bd6, acc: 0xffcf24, ...kartcar('vortecks', 0.992, 0.57, 4.1, 0.30), budget: 2.0, staff: 20, boss: 'Andrea Riccardi', last: 10, country: 'Italy',
      note: 'A historic frame relaunched under a new name. A season of rebuilding, with a promising rookie.' }];
  const PUS = KART ? PUS_KART : F3 ? PUS_F3 : F2 ? PUS_F2 : PUS_F1;
  const TEAMS = KART ? TEAMS_KART : F3 ? TEAMS_F3 : F2 ? TEAMS_F2 : TEAMS_F1;
  for (const [list, pus, sid] of [[TEAMS_F1, PUS_F1, 'f1'], [TEAMS_F2, PUS_F2, 'f2'], [TEAMS_F3, PUS_F3, 'f3'], [TEAMS_KART, PUS_KART, 'kart']])
    for (const t of list) { const p = pus[t.pu]; t.ice = p.ice; t.kEff = p.kEff; t.turbo = p.turbo; t.puName = p.name; t.rel = p.rel; t.series = sid; }
  // The career ladder: a driver has relationships with teams in their own series and every series above it
  const LADDER = { f1: TEAMS_F1, f2: TEAMS_F2, f3: TEAMS_F3, kart: TEAMS_KART }, ABOVE = { f1: ['f1'], f2: ['f2', 'f1'], f3: ['f3', 'f2', 'f1'], kart: ['kart', 'f3', 'f2', 'f1'] };
  const SEATS = SERIES.seats;
  function carP(t, fuel = KART ? 2 : 12) {
    const m = t.mass + fuel, L = t.wb, b = L * t.wd, a = L - b;
    const p = Object.assign({}, BASE, { m, a, b, L, h: t.cg, Iz: BASE.Iz * (m / BASE.m) * (L / 3.6), kd: 0.6125 * t.cda, kl: 0.6125 * t.cla, dfF: t.bal / 100,
      mu: BASE.mu * t.mech, brakeT: t.brake, bias: t.bias, lsd: t.diff, shift: t.shift / 1000, turbo: t.turbo, rsdF: t.rsd, ice: t.ice, kEff: t.kEff, team: t, fuel });
    p.drive=t.drive??ERS.kMax;p.otPower=t.otPower??ERS.kMax;p.regen=t.regen??ERS.kMax;
    p.wearFactor=t.wearFactor??1;
    p.iceS = t.ice / TQPK; p.WX = [a, a, -b, -b]; p.WY = WY;
    return p;
  }
  const MID = TEAMS.find(t => t.id === 'alpain') || TEAMS[5], P = carP(MID);   // the reference car: racing line colours and the stewards' pace reference
  const WX = P.WX;
  // normalised combined-slip curve: peaks at s = 1, settles to 0.85 when sliding
  const SB = Math.tan(Math.PI / 2 / 1.35), shape = s => Math.sin(1.35 * Math.atan(SB * s));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // 2027 seats, calibrated against the completed 2026 season. See DRIVERS.md.
  // A profile follows the person, not the seat or race number. All grades are game estimates.
  const weights = {pace:45, qualifying:14, racecraft:13, consistency:12, tyres:7, starts:4, experience:5};
  const overall = p => Math.round(Object.entries(weights).reduce((n,[key,w])=>n+p[key]*w,0)/100);
  const ageAt = (born, date) => +date.slice(0,4)- +born.slice(0,4)-(date.slice(5)<born.slice(5)?1:0);
  const teamIds = TEAMS.map(t => t.id);
  const academies = {mercedeez:'Mercedeez Juniors',ferrarei:'Ferrarei Academy',mclaran:'McLaran Development',
    redbulb:'Red Bulb Juniors',alpain:'Alpain Academy',willyams:'Willyams Academy',calidac:'Calidac programme',haaz:'Haaz Development',
    oddi:'Oddi junior programme',faston:'Faston Martins Development',gazebo:'Gazebo Racing (Haaz partner)',hondo:'Hondo junior (Faston Martins engine partner)',
    test:'Willyams test programme',independent:'Independent route'};
  // An engine-maker's junior counts as that maker's F1 team for agency
  const academyTeam = {test:'willyams', gazebo:'haaz', hondo:'faston'};
  // Relationships: 0-100 with each team in the driver's own series and every series above it, never below
  // (drivers do not get relegated). F1 drivers carry an array in TEAMS_F1 order. Junior drivers carry only the
  // ties that have a story (current team, past teams, academy, engine partner); everything else is filled here:
  //  - the F2 team run by the same organisation as an F3 team shares part of that bond;
  //  - an academy's F1 team, and Racing Bulbs for a Red Bulb junior;
  //  - otherwise 'no history': 50, give or take a few points of reputation and chance.
  const sh = str => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; };
  function fillLinks(id, series, academy, given) {
    const out = {};
    for (const sid of ABOVE[series]) for (const t of LADDER[sid]) {
      if (Array.isArray(given)) { out[t.id] = given[TEAMS_F1.indexOf(t)] ?? 50; continue; }
      let v = given[t.id];
      if (v === undefined) {
        const sister = LADDER.f3.find(x => x.org === t.id && given[x.id] !== undefined);
        const acad = academyTeam[academy] || academy;
        if (sister) v = Math.round(50 + (given[sister.id] - 50) * 0.55);
        else if (acad === t.id) v = 84;
        else if (acad === 'redbulb' && t.id === 'racingbulbs') v = 76;
        else v = Math.round(47 + 6 * sh(id + t.id));
      }
      out[t.id] = v;
    }
    return out;
  }
  // How a driver behaves off the track. Professionalism keeps orders obeyed, promises kept and complaints private;
  // ego wants to be the number one and never gives a place away. The F1 grid lists both. Everyone else, including
  // drivers in saves from before they existed, gets them from the rest of their character plus a fixed bit of their own.
  const temper = (id, p) => ({
    professionalism: clamp(Math.round(p.loyalty * 0.3 + p.feedback * 0.2 + p.consistency * 0.22 + 22 - (p.aggression - 70) * 0.25 + (sh(id + '/professional') - 0.5) * 34), 32, 97),
    ego: clamp(Math.round(p.ambition * 0.46 + p.aggression * 0.24 - (p.loyalty - 70) * 0.2 + 5 + (sh(id + '/ego') - 0.5) * 38), 18, 97) });
  function driver(id,name,num,nation,born,academy,debut,ceiling,skills,season,links,report) {
    const [pace,qualifying,racecraft,consistency,tyres,starts,experience,feedback,aggression,ambition,loyalty,adaptability,professionalism,ego] = skills;
    const [rank,points,wins,podiums,qWins,qLosses,rWins,rLosses] = season;
    const series = Array.isArray(links) ? 'f1' : links.series || 'f2';
    const p = {id,name,num,nation,born,academy:academies[academy],academyId:academyTeam[academy]||academy,series,
      debut,age:ageAt(born,'2026-12-15'),pace,qualifying,racecraft,consistency,tyres,starts,experience,
      feedback,aggression,ambition,loyalty,adaptability,report,links:fillLinks(id,series,academy,links),
      season:{rank,points,wins,podiums,qWins,qLosses,rWins,rLosses}};
    Object.assign(p, professionalism === undefined ? temper(id, p) : {professionalism, ego});
    p.overall = overall(p);
    p.potential = Math.max(ceiling,p.overall);
    return p;
  }
  const profiles = [
    driver('ant','Kimi Antonello',12,'Italy','2006-08-25','mercedeez',2025,99,
      [98,96,93,96,94,92,62,84,83,96,93,93,84,62], [1,442,10,18,13,10,17,6],
      [99,76,43,63,39,48,57,56,70,59,43],
      'Converted a close qualifying battle into a 17–6 race advantage. Already a title winner, with room to grow as a technical leader.'),
    driver('rus','George Rustle',63,'Britain','1998-02-15','mercedeez',2019,94,
      [92,95,90,88,89,91,88,93,84,95,87,90,88,78], [3,294,3,9,10,13,6,17],
      [92,64,38,72,40,53,44,65,89,70,52],
      'Can put a car on the front row and defend it hard. Three wins show his ceiling, but the other side of the garage converted more Sundays.'),
    driver('ham','Lewis Hamiltoon',44,'Britain','1985-01-07','mclaran',2007,90,
      [91,88,95,93,96,91,99,98,72,92,86,96,90,84], [5,283,1,7,10,13,13,10],
      [94,93,31,86,37,50,65,61,59,73,55],
      'Edged LeClerk on race days after losing their qualifying duel. Excellent tyre judgement and the experience to guide a new car project.'),
    driver('lec','Charles LeClerk',16,'Monaco','1997-10-16','ferrarei',2018,96,
      [93,97,91,87,89,90,89,92,83,96,96,90,88,66], [6,262,1,6,13,10,10,13],
      [68,99,56,72,42,53,79,81,48,61,54],
      'Still a threat over a single lap. The qualifying advantage over Hamiltoon faded in races, where tyre life and execution cost him points.'),
    driver('ver','Max Verstoppen',3,'Netherlands','1997-09-30','redbulb',2015,98,
      [99,97,98,95,96,94,95,96,96,99,80,98,72,95], [2,341,5,14,13,7,17,3],
      [72,68,96,57,86,38,39,62,50,78,46],
      'Five wins and a 17–3 race record against Hadjaar. Particularly dangerous under braking and exceptionally hard to pass on worn tyres.'),
    driver('had','Isack Hadjaar',6,'France','2004-09-28','redbulb',2025,93,
      [86,91,82,80,81,84,59,78,90,90,78,83,66,72], [8,130,0,3,7,13,3,17],
      [48,58,90,55,93,72,52,62,52,57,49],
      'Outqualified Verstoppen seven times in their shared weekends and reached three podiums. Long-run consistency is the next step.'),
    driver('nor','Lando Morris',1,'Britain','1999-11-13','mclaran',2019,96,
      [94,94,91,89,96,86,87,91,74,96,96,88,84,58], [4,284,3,7,15,8,13,9],
      [70,63,64,99,45,49,51,61,63,70,48],
      'Three wins and an 84-point margin over Pastry. Particularly good at stretching a stint and keeping early pace in reserve.'),
    driver('pia','Oscar Pastry',81,'Australia','2001-04-06','alpain',2023,96,
      [89,88,92,86,87,93,73,87,79,96,77,91,93,62], [7,200,0,5,8,15,9,13],
      [66,72,66,92,50,26,47,67,60,70,51],
      'Five podiums without a win. Decisive in close traffic and quick off the line, but often started behind his team-mate.'),
    driver('law','Liam Lawnson',30,'New Zealand','2002-02-11','redbulb',2023,92,
      [86,83,91,89,87,90,69,80,90,88,72,89,70,80], [9,91,0,0,10,10,16,4],
      [50,55,79,55,96,54,64,68,60,57,49],
      'Level with Lindblood in qualifying, then beat him 16–4 in races. Gets through traffic quickly and can protect a narrow lead.'),
    driver('lin','Arvid Lindblood',41,'Britain','2007-08-08','redbulb',2026,95,
      [81,84,76,72,74,81,43,67,89,93,81,80,64,74], [11,38,0,0,10,10,4,16],
      [52,47,88,64,95,47,51,58,64,51,41],
      'Matched Lawnson on Saturdays in his first season. A strong development prospect who needs cleaner stints before taking a lead seat.'),
    driver('gas','Pierre Gassly',10,'France','1996-02-07','redbulb',2017,89,
      [87,91,86,87,87,84,88,91,72,80,86,90,82,68], [10,54,0,0,19,4,13,9],
      [58,64,40,60,89,97,61,68,64,65,46],
      'Won 19 of 23 qualifying duels. A strong benchmark for a midfield team, especially when a single grid position changes the strategy.'),
    driver('col','Franco Colapinta',43,'Argentina','2003-05-27','willyams',2024,88,
      [79,75,83,78,80,84,58,74,85,84,77,82,66,70], [12,35,0,0,4,19,9,13],
      [52,51,63,52,60,89,62,60,89,52,65],
      'Got much closer to Gassly on Sundays. Capable of recovering places, but a stronger qualifying lap would save him plenty of work.'),
    driver('bea','Ollie Bareman',87,'Britain','2005-05-08','ferrarei',2024,94,
      [84,86,84,80,81,88,61,82,87,90,84,89,80,60], [13,24,0,0,3,1,4,0],
      [57,94,47,66,54,60,96,59,68,62,63],
      'Scored 24 points in a difficult car. Finished ahead of Kamera in all four shared races and now leads the garage.'),
    driver('kam','Rafael Kamera',26,'Brazil','2005-05-05','ferrarei',2026,92,
      [75,79,73,72,74,78,35,67,78,87,83,85,72,58], [25,0,0,0,1,3,0,4],
      [44,93,44,53,53,48,90,55,50,53,59],
      'Third in Formula 2 with 207 points. Four Grands Prix give a small sample, but he already beat Bareman once in qualifying.'),
    driver('hul','Nico Hulkenburger',27,'Germany','1987-08-19','test',2010,83,
      [84,88,86,86,83,79,97,95,65,75,83,92,92,48], [15,14,0,0,13,10,13,10],
      [64,52,47,48,42,78,86,95,79,72,67],
      'Won both team-mate duels by three, yet lost by one point. An experienced development driver who can still find time over a single lap.'),
    driver('bor','Gabriel Bortolotto',5,'Brazil','2004-10-14','mclaran',2025,92,
      [82,82,82,82,86,80,58,83,66,89,84,88,86,50], [14,15,0,0,10,13,10,13],
      [50,56,44,86,49,51,59,94,54,76,57],
      'Edged Hulkenburger by a point. A patient racer with a good feel for tyre wear and time to improve his qualifying speed.'),
    driver('sai','Carlos Sines',55,'Spain','1994-09-01','redbulb',2015,90,
      [88,90,90,91,93,88,95,97,72,85,83,96,86,74], [16,11,0,0,17,6,14,9],
      [67,82,62,91,80,74,51,72,95,78,59],
      'Beat Albun 17–6 in qualifying despite a lean points return. A reliable choice to lead development and judge an undercut.'),
    driver('alb','Alex Albun',23,'Thailand','1996-03-23','redbulb',2019,87,
      [82,80,86,84,89,82,84,90,68,81,91,87,90,42], [19,5,0,0,6,17,9,14],
      [60,55,56,62,83,47,57,67,95,61,57],
      'A difficult year alongside Sines. Narrowed the gap on race day, where his measured style keeps a set of tyres alive.'),
    driver('alo','Fernando Alfonso',14,'Spain','1981-07-29','independent',2001,87,
      [88,92,96,90,95,97,99,99,89,92,68,98,62,96], [18,7,0,0,21,2,12,4],
      [54,76,51,54,42,85,42,65,52,92,60],
      'A 21–2 qualifying margin tells more than seven points. Still exceptional at the start and at denying a faster car a clean pass.'),
    driver('str','Lance Strolls',18,'Canada','1998-10-29','ferrarei',2017,79,
      [73,69,76,71,77,84,86,74,79,66,97,72,64,66], [22,0,0,0,2,21,4,12],
      [52,69,38,43,39,45,54,55,74,99,63],
      'A scoreless year with a difficult car. Starts remain a useful strength, but a lack of qualifying pace leaves too much to recover.'),
    driver('per','Sergio Peres',11,'Mexico','1990-01-26','ferrarei',2011,81,
      [81,78,87,83,92,86,95,88,75,76,82,84,78,64], [24,0,0,0,12,11,16,5],
      [47,72,68,54,45,49,53,73,50,83,96],
      'Neither Calidac scored, but Peres finished ahead 16–5 in their race duel. A useful option for a long opening stint.'),
    driver('bot','Valtteri Bottass',77,'Finland','1989-08-28','test',2013,78,
      [78,82,76,81,81,76,94,93,56,73,87,86,92,36], [23,0,0,0,11,12,5,16],
      [91,53,42,55,37,50,57,83,87,53,95],
      'Almost level with Peres in qualifying. Detailed feedback suits a young constructor, though his race pace needs to recover.')
  ];
  // Formula 2, 2026 season, parody names. Grades are game estimates for a junior grid; birth dates are approximate (mid-year).
  // links: how well each driver gets on with each F2 team, in TEAMS_F2 order. Season records are not modelled yet.
  // Ratings are universal: one scale for every series. The arrays below are each driver's shape within F2;
  // f2() rescales them onto the F1 scale. Anchors: Rafael Kamera, third in the 2026 F2 standings, is a 73 as
  // an F1 rookie, so the F2 champion lands in the mid-70s and the back of the F2 field in the low 60s.
  // F1 experience is scaled down (none of them has started a Grand Prix) and feedback is less developed.
  const junior = (series,id,name,num,nation,born,academy,target,ceiling,k,report,links) => {
    const make = sk => driver(id,name,num,nation,born+'-07-01',academy,2026,ceiling,sk,[0,0,0,0,0,0,0,0],{...links,series},report);
    let p = make(k);
    for (let d = 1; p.overall > target && d < 50; d++) p = make(k.map((v, i) => i < 6 ? v - d : v));
    return p;
  };
  const f2 = (id,name,num,nation,born,academy,target,ceiling,skills,report,links={}) => {
    const k = skills.slice(); k[6] = Math.round(k[6] * .55); k[7] -= 6;
    return junior('f2',id,name,num,nation,born,academy,target,ceiling,k,report,links);
  };
  // F3 arrays already use F1-scale experience and feedback; only the performance skills are shifted.
  const f3 = (id,name,num,nation,born,academy,target,ceiling,skills,report,links={}) =>
    junior('f3',id,name,num,nation,born,academy,target,ceiling,skills,report,links);
  const profilesF2 = [
    f2('sla','Freddie Slayter',1,'Britain','2008','oddi',70,89,[83,85,78,76,74,80,40,70,80,92,70,84],'The 2025 regional European champion and 2026 F3 runner-up with Trydent. Oddi\'s first junior, stepping up with the champions\' team.',{invincta:80, trydent:70, prima:60, hytech:54, ayex:54, oddi:88}),
    f2('dur','Joshua Dürksun',2,'Paraguay','2003','independent',71,80,[82,81,83,82,80,81,68,76,77,84,78,80],'An experienced head at Invincta. Tidy, consistent and good at bringing a car home in the points.',{invincta:78, ayex:60}),
    f2('miy','Ritomo Miyatta',3,'Japan','1999','gazebo',71,76,[80,79,82,84,83,79,80,82,66,80,82,78],'A Super Formula champion backed by Gazebo Racing, Haaz\'s engine-side partner. Methodical, kind to his tyres.',{hytech:78, part:58, rodent:52, haaz:66}),
    f2('her','Colton Hurta',4,'USA','2000','calidac',73,79,[85,84,86,83,82,84,86,85,78,90,76,86],'Calidac\'s test and development driver, here for the licence points a Grand Prix seat needs. A race winner in America, fearless on a street circuit.',{hytech:80, calidac:90}),
    f2('leo','Noel Leeon',5,'Mexico','2005','independent',72,86,[84,83,84,82,81,82,62,74,79,88,80,83],'A key part of Kampos\'s title-winning year. Strong in traffic and quick on worn tyres.',{kampos:80}),
    f2('tso','Nikola Tsolove',6,'Bulgaria','2007','redbulb',75,92,[86,88,82,77,76,84,52,72,85,94,74,85],'Lost the title with a first-lap crash in the decider. A Red Bulb junior, formerly with Alpain. Huge raw speed and a habit of taking pole.',{kampos:88, redbulb:84, racingbulbs:76, alpain:40}),
    f2('beg','Dino Begonevic',7,'Sweden','2004','ferrarei',70,82,[83,84,81,80,78,79,66,78,74,88,82,82],'A steady academy driver who qualifies well and rarely makes mistakes.',{damms:78, hytech:60, prima:64, ferrarei:70}),
    f2('bil','Roman Bilinsky',8,'Poland','2004','independent',68,84,[81,80,80,79,77,82,58,72,76,84,74,80],'A smooth racer who stepped up from the regional series and keeps improving.',{damms:76}),
    f2('min','Gabriele Minni',9,'Italy','2005','alpain',73,86,[84,85,82,80,79,81,64,77,76,90,80,83],'An academy driver with a strong record in the junior categories. Quick and clean.',{mph:80, prima:62, hytech:58, alpain:84}),
    f2('goe','Oliver Gothe',10,'Germany','2004','independent',68,83,[80,81,79,77,78,80,60,72,78,84,76,79],'Gets the most from a Sprint Race start and is hard to pass.',{mph:80, trydent:58, redbulb:54}),
    f2('mon','Sebastián Montoyah',11,'Colombia','2005','independent',68,82,[81,80,81,79,78,80,60,74,77,86,78,80],'Racing in a famous family name, no longer in the Red Bulb programme. Improving fast, especially on race days.',{prima:78, kampos:58, redbulb:54}),
    f2('boy','Mari Boyah',12,'Spain','2004','faston',67,81,[79,78,80,78,79,77,58,72,75,82,80,78],'Faston Martins\' only junior in F2 or F3. Thoughtful, looks after his tyres and picks up places late in a stint.',{prima:76, kampos:60, faston:82}),
    f2('ste','Martinius Stenshorn',14,'Norway','2005','mclaran',71,86,[84,84,83,81,80,81,60,76,78,88,78,82],'A McLaran junior and former F3 race winner. A strong qualifier with a good feel for a car in fast corners.',{rodent:80, trydent:62, hytech:58, mclaran:82}),
    f2('dun','Alex Dunn',15,'Ireland','2005','alpain',76,90,[88,87,87,84,84,85,64,80,84,95,80,87],'The 2026 champion, 17 points clear of Tsolove. Left McLaran\'s programme for Alpain\'s. Fast on Saturdays, decisive on Sundays.',{rodent:86, mph:64, alpain:84, mclaran:38}),
    f2('mai','Kush Mainy',16,'India','2000','alpain',70,76,[80,79,82,80,80,80,78,80,74,82,80,80],'One of the most experienced drivers on the grid. A reliable points scorer.',{part:76, invincta:62, kampos:54, alpain:78}),
    f2('tas','Tasanapol Inthrapuvasak',17,'Thailand','2005','redbulb',66,80,[78,78,78,76,76,79,56,70,76,82,78,78],'An academy driver finding his feet in the series. Good starts.',{part:74, redbulb:80, racingbulbs:74}),
    f2('hoe','Laurens van Hopen',18,'Netherlands','2006','mclaran',68,83,[81,82,79,76,75,80,54,72,80,86,74,80],'A McLaran junior promoted to F2 mid-2025. Aggressive and quick over one lap.',{trydent:80, mclaran:78}),
    f2('ben','John Bennet',19,'Britain','2003','independent',66,76,[76,76,78,78,77,78,62,74,72,80,78,77],'Moved teams to keep his seat. Consistent, rarely in trouble.',{trydent:74, vanam:56}),
    f2('fit','Emerson Fittypaldi Jr.',20,'Brazil','2007','independent',65,80,[77,77,77,75,75,78,48,70,74,84,76,78],'A young driver with a legendary name, learning fast in a new team.',{ayex:74}),
    f2('shi','Cian Shealds',21,'Britain','2005','independent',64,74,[74,74,76,76,77,76,56,70,72,78,80,76],'Steady and dependable. Gets the car to the end and picks up places on strategy.',{ayex:72}),
    f2('ugo','Ugo Ugochukwoo',22,'USA','2007','mclaran',70,90,[80,80,79,76,76,79,52,72,78,88,74,80],'The 2026 F3 champion with Kampos and a McLaran junior. Won the F2 finale in Abu Dhabi on his first weekend.',{vanam:72, kampos:80, mclaran:86}),
    f2('yam','Hiyu Yamakoshy',23,'Japan','2006','hondo',63,78,[75,75,76,75,75,77,46,70,73,82,76,77],'A Hondo junior. Ninth in F3 with Van Amstelfoot, then stepped up for the F2 finale.',{vanam:78, faston:70})
  ];
  // ---------- Formula 3 drivers (2026 grid, parody names) ----------
  // Ratings on the universal scale, anchored on F2: Yamakoshy was ninth in F3 and is a 63 as an F2 driver, and the
  // F3 champion and runner-up both arrive in F2 around 70. Three seats were left by drivers already promoted to the
  // F2 grid (Ugochukwoo, Slayter, Yamakoshy); they go to drivers who raced or stood in during 2026. Birth years are approximate.
  // Final 2026 standings: Ugochukwoo 159, Slayter 145, Tapanen 109, Katoh 105, Nayel 88, Clerault 88, Riviera 87,
  // Badoor 71, Yamakoshy 71, Strømstad 65, del Pinto 57, Gladish 54, Colnaggi 54, Nakamoora 53, Giustie 45, Wharten 39,
  // Davyd 35, Lacorta 33, Sharpe 21, Shie 20. Academies and team ties from team and academy announcements.
  const profilesF3 = [
    f3('nae','Théophile Nayel',1,'France','2006','independent',64,80,[82,82,83,82,81,80,22,66,76,86,78,80],'Fifth in the standings in his second season, after a rookie year with Prima. A consistent scorer.',{kampos3:80, prima3:56}),
    f3('heu','Patrick Housenroder',2,'Australia','2008','independent',56,77,[78,77,78,76,77,78,10,60,74,84,80,78],'Kampos\' test driver, who stood in during pre-season. Takes the seat left by the champion.',{kampos3:72}),
    f3('riv','Ernesto Riviera',3,'Mexico','2008','redbulb',64,87,[85,84,81,76,77,80,12,62,82,92,76,82],'A Red Bulb junior and one of the youngest on the grid at 17. Seventh as a rookie, signed again by Kampos for 2027.',{kampos3:84}),
    f3('esc','Ricardo Escoto',4,'Mexico','2005','independent',56,74,[77,76,78,78,78,77,26,66,74,82,74,80],'Came over from the American ladder and stood in at AYEX mid-season. Takes the Trydent seat vacated by Slayter.',{trydent3:66, ayex3:60}),
    f3('sts','Noah Strømstad',5,'Denmark','2007','independent',62,84,[83,83,80,78,78,79,18,66,78,88,74,80],'Second season with Trydent. Left Mercedeez\'s junior team this year. Tenth in the standings.',{trydent3:80, mercedeez:58}),
    f3('dep','Matteo De Paolo',6,'Italy','2007','mclaran',60,85,[83,84,78,74,75,79,12,62,80,90,82,80],'Runner-up in regional Europe in 2025, then promoted by Trydent. McLaran\'s only F3 junior.',{trydent3:82}),
    f3('tap','Tuukka Tapanen',7,'Finland','2006','ferrarei',67,86,[86,86,84,82,80,82,24,70,80,92,80,84],'A Ferrarei Academy driver since 2023. Third in the championship in his second season, with wins.',{mph3:82}),
    f3('giu','Alessandro Giustie',8,'France','2006','willyams',60,81,[81,80,80,80,80,79,20,68,74,86,82,80],'Willyams\' F3 focus, in his second season with MPH. Fifteenth, steady rather than spectacular.',{mph3:80}),
    f3('cgi','Mattia Colnaggi',9,'Italy','2008','redbulb',61,85,[84,82,80,76,76,79,10,62,80,90,74,82],'A rookie with Red Bulb support. Thirteenth, and moves to Kampos for 2027.',{mph3:76, kampos3:66}),
    f3('kat','Taito Katoh',10,'Japan','2007','independent',66,84,[86,85,82,80,78,81,12,64,78,90,82,82],'Fourth as a rookie, promoted with PART from its regional team. The surprise of the season.',{part3:84}),
    f3('gla','Maciej Gladish',11,'Poland','2008','independent',61,85,[83,82,80,77,76,80,10,62,78,88,78,80],'A 17-year-old rookie. Twelfth with podium pace on his best weekends.',{part3:78}),
    f3('lee','Kanato Lee',12,'Japan','2008','independent',57,78,[79,79,77,76,76,78,10,60,74,84,80,78],'Promoted within PART from regional racing. Still finding his feet.',{part3:80}),
    f3('car','Jesse Carraskedo',14,'Mexico','2007','independent',55,74,[77,76,76,76,76,76,12,60,74,82,70,76],'Signed by Van Amstelfoot, then stepped away before the season for personal reasons. Back for the seat Yamakoshy left.',{vanam3:56}),
    f3('del','Enzo Delignee',15,'France','2006','independent',57,80,[80,79,77,76,77,78,16,62,76,86,72,80],'Announced by Prima, then joined Van Amstelfoot in February after Prima\'s staff changes.',{vanam3:74, prima3:38}),
    f3('pin','Bruno del Pinto',16,'Spain','2007','independent',61,79,[81,80,81,80,79,80,14,64,76,86,80,80],'Eleventh in a rookie season. Tidy and quick at the tracks he knows.',{vanam3:78}),
    f3('bad','Brando Badoor',17,'Italy','2006','mclaran',63,80,[82,83,80,78,78,79,20,66,76,88,80,80],'A McLaran junior and son of a former Grand Prix driver. Eighth in his second season.',{rodent3:80, prima3:58}),
    f3('hoh','Christian Hoh',18,'Singapore','2006','independent',57,73,[78,78,78,78,78,77,18,64,74,82,80,78],'In his second F3 season. Reliable, but rarely at the front.',{rodent3:76}),
    f3('cle','Pedro Clerault',19,'Brazil','2007','independent',64,83,[84,83,83,79,79,80,12,64,80,90,78,82],'Sixth as a rookie, level on points with Nayel. A regular podium threat.',{rodent3:78}),
    f3('wha','James Wharten',20,'Australia','2006','independent',60,82,[82,82,79,77,77,79,22,66,78,88,80,80],'Back at Prima after a year with PART. Sixteenth, below his own expectations.',{prima3:82, part3:60}),
    f3('sha','Louis Sharpe',21,'New Zealand','2007','independent',58,81,[81,80,77,74,75,78,14,62,78,88,78,80],'A quick rookie from New Zealand. Pace in qualifying, points hard to come by.',{prima3:76}),
    f3('gar','José Garfiaz',22,'Mexico','2006','independent',56,77,[78,78,78,76,77,77,14,62,76,84,76,78],'Joined Prima late, replacing Delignee. Learning the car through the year.',{prima3:72}),
    f3('shn','Michael Shinn',23,'South Korea','2007','independent',55,75,[77,77,76,75,76,77,10,60,74,84,78,76],'A rookie who started the year recovering from a broken collarbone.',{hytech3:74}),
    f3('mcl','Fionn McLachlan',24,'Ireland','2008','redbulb',57,86,[82,81,77,72,74,78,8,60,82,92,76,80],'British F4 champion and a Red Bulb junior. A hard rookie year, but rated highly.',{hytech3:80}),
    f3('nak','Jin Nakamoora',25,'Japan','2007','gazebo',61,80,[82,81,79,78,78,79,12,64,76,86,80,80],'Backed by Gazebo Racing. Took a first F3 win at Spa and finished fourteenth.',{hytech3:78, haaz:72}),
    f3('ben3','Brad Benavidez',26,'USA','2006','independent',55,72,[77,76,77,76,76,77,20,62,74,82,78,76],'Second season with AYEX, cut short by an injury at Monoco.',{ayex3:70}),
    f3('dav','Yevan Davyd',27,'Sri Lanka','2007','independent',59,79,[80,80,79,78,78,79,18,64,76,86,80,80],'AYEX\'s best result of the year: a podium and seventeenth overall.',{ayex3:76}),
    f3('bar','Fefo Barrikello',28,'Brazil','2005','independent',54,76,[76,76,76,75,76,77,14,62,74,84,78,78],'Son of a Grand Prix veteran. A difficult rookie year with two points.',{ayex3:72}),
    f3('lac','Nicola Lacorta',29,'Italy','2007','alpain',59,80,[81,80,78,77,77,78,18,64,76,88,82,78],'An Alpain Academy driver in his second year with DAMMS. Nineteenth.',{damms3:80}),
    f3('bhi','Nandhavud Bhiromphakdi',30,'Thailand','2007','independent',54,74,[76,76,76,75,76,76,10,60,72,82,80,76],'A rookie from regional Europe. Slow to start, quicker by the end.',{damms3:74}),
    f3('xie','Gerrard Shie',31,'China','2006','independent',57,74,[78,78,77,76,77,77,18,62,74,82,76,78],'His second F3 season. Raced the first eight rounds.',{damms3:70})
  ];
  // ---------- Karting: 30 fictitious OK drivers, aged 14 to 17 ----------
  // Same universal scale: the world champion is a mid-50s overall today (an F3 rookie would be about 60), with the
  // highest ceilings in the game. Experience and feedback are on the F1 scale too, so they are low.
  // Links: their chassis factory, past frames, academies and test days with single-seater teams; fillLinks does the rest.
  const kart = (id,name,num,nation,born,academy,target,ceiling,skills,report,links={}) =>
    junior('kart',id,name,num,nation,born,academy,target,ceiling,skills,report,links);
  const profilesKart = [
    kart('kcas','Lorenzo Castelvetri',1,'Italy','2010','ferrarei',58,90,[72,74,70,68,66,72,18,50,78,94,74,76],'The reigning world champion, and a Ferrarei Academy signing at 15. Brutal on the brakes, rarely makes the same mistake twice.',{tonnykart:88, kartrepublik:58, prima3:66}),
    kart('kwyn','Oscar Wynfield',12,'Britain','2010','mclaran',56,88,[71,72,69,66,64,70,14,52,74,92,70,78],'European champion in 2026, two wins from the world title. McLaran\'s youngest signing. Clever in a slipstream train.',{tonnykart:84, birrel:52, hytech3:60}),
    kart('karr','Mateo Arrabal',27,'Spain','2011','independent',53,85,[68,67,65,62,62,66,10,46,72,88,76,72],'A rookie in the senior class, promoted from the team\'s junior squad after an unbeaten winter.',{tonnykart:80, kampos3:58}),
    kart('khol','Finn Holmgaard',4,'Denmark','2010','redbulb',57,89,[72,73,68,64,62,70,16,50,82,94,64,74],'A Red Bulb junior since the age of 13. Fastest in qualifying more often than anyone, still learning to finish what he starts.',{kartrepublik:86, tonnykart:46, mph3:60}),
    kart('ktam','Kaspar Tammik',33,'Estonia','2010','independent',54,84,[68,68,67,66,64,66,16,52,70,86,80,72],'Steady and calculating. Third in the 2026 World Championship final from 21st on the grid.',{kartrepublik:78, prima3:55}),
    kart('kdes','Noah Desrosiers',58,'Canada','2011','independent',51,86,[66,66,63,60,60,64,8,44,74,90,70,70],'Raced in North America until last year. Quick everywhere he has tested, untested in a 34-kart final.',{kartrepublik:76}),
    kart('kbel','Chiara Bellandi',8,'Italy','2010','mercedeez',55,86,[69,70,68,67,66,68,14,54,70,90,80,76],'A Mercedeez junior and a winner in the European Championship. Smooth, precise and very hard to pass.',{crj:84, birrel:50, prima3:62}),
    kart('kvan','Daan van Leeuwerden',19,'Netherlands','2009','independent',55,80,[69,68,70,68,66,68,22,56,76,84,74,72],'In his fourth season, the most experienced driver on the grid. A master of the rolling start.',{crj:80, sodikarte:56, mph3:64, vanam3:58}),
    kart('kric','Rafael Ricaldoni',74,'Brazil','2011','independent',51,84,[66,65,64,60,60,64,8,44,78,90,72,70],'Moved to Italy alone at 14 to race in Europe. Aggressive, exciting, and hard on front fairings.',{crj:74}),
    kart('ksto','Henrik Stølsvik',22,'Norway','2010','independent',55,85,[69,69,68,66,66,66,14,54,72,88,78,74],'Calm and analytical. Was in a single-seater test programme within a month of turning 15.',{birrel:82, crj:50, rodent3:60}),
    kart('kmah','Arjun Mahadevan',41,'India','2010','alpain',53,86,[67,68,65,64,64,66,12,50,70,90,76,74],'Alpain\'s first Indian junior. Won his first senior final on a wet track, from the back.',{birrel:80, hytech3:54}),
    kart('kech','Tomás Echeverría',66,'Argentina','2011','independent',50,82,[65,64,64,62,60,64,8,44,72,86,76,70],'A national champion at home. Learning the European tracks one by one.',{birrel:74}),
    kart('kvas','Hugo Vasseur',9,'France','2010','alpain',56,86,[70,71,68,66,64,70,16,52,76,92,82,74],'Alpain\'s brightest karter and Sodikarte\'s team leader. Exceptional in close combat.',{sodikarte:86, part3:62}),
    kart('kbou','Elise Bourdin',31,'France','2011','independent',51,83,[66,66,64,63,62,64,10,48,68,86,80,70],'Grew up at her family\'s track in the Loire. Rarely puts a wheel wrong.',{sodikarte:80}),
    kart('kmei','Jonas Meinhardt',46,'Germany','2009','mercedeez',54,81,[68,67,68,66,66,66,20,56,72,84,74,72],'In his last karting season and already testing for a Formula 4 team. Wins on tyre management.',{sodikarte:76, tonnykart:52, prima3:66, trydent3:58}),
    kart('ksab','Pietro Sabatelli',15,'Italy','2010','independent',53,84,[67,68,66,64,62,66,14,50,74,88,86,72],'Has raced Parolini frames since he was eight. The team\'s reference on set-up.',{parolini:86}),
    kart('koka','Ren Okabayashi',23,'Japan','2010','hondo',53,85,[67,67,66,66,64,66,12,52,68,88,78,76],'A Hondo-backed junior sent to Europe to learn. Precise, polite, and devastating on the last lap.',{parolini:80, crj:48, vanam3:60}),
    kart('know','Mikołaj Nowacki',88,'Poland','2011','independent',50,82,[65,64,64,62,60,64,8,46,74,86,74,68],'A rookie from the Polish championship. Fearless at the first corner.',{parolini:74}),
    kart('khru','Matyáš Hruběš',17,'Czechia','2010','independent',52,82,[66,66,65,64,64,64,14,50,70,86,82,72],'The home hero at Pragga. Knows the frame better than its engineers.',{pragga:84}),
    kart('kcol','Jack Colborne',29,'Australia','2010','willyams',54,85,[68,68,67,64,64,66,12,50,74,90,72,74],'A Willyams junior and Australian champion. Arrived in Europe with a reputation and has lived up to it.',{pragga:80, kartrepublik:50, hytech3:56}),
    kart('kesp','Sofía Espinar',77,'Mexico','2011','independent',50,84,[65,65,64,62,62,64,8,46,70,90,74,70],'Quick from her first senior test. Backed by a Mexican sponsor with single-seater plans.',{pragga:76}),
    kart('kahl','Viktor Ahlqvist',6,'Sweden','2009','independent',54,80,[68,67,68,68,66,66,22,56,70,82,76,72],'An old hand at 17 and a former junior world champion. Consistency itself.',{expritt:82, birrel:56, ayex3:56}),
    kart('kzha','Leon Zhao',52,'China','2011','independent',50,85,[66,65,63,60,60,64,8,44,72,90,72,72],'A raw talent from Shanghai, in his first full European season.',{expritt:76}),
    kart('kwal','Callum Walbrook',95,'Britain','2011','independent',49,83,[64,64,63,60,60,62,8,44,76,88,70,68],'British cadet champion, now finding his feet among the seniors.',{expritt:74}),
    kart('kgar','Diego Garnica',14,'Spain','2010','independent',52,81,[66,66,66,64,64,66,14,50,74,86,78,70],'Wins on tracks with long straights; loses out where it is tight. A specialist in the tow.',{enerjee:80, tonnykart:48}),
    kart('kkov','Taras Kovalyk',39,'Ukraine','2010','independent',51,83,[66,65,64,62,62,64,10,48,74,88,78,70],'Raced through hardship to reach the senior class. Determined and very fit.',{enerjee:78}),
    kart('kmil','Ethan Millbrook',71,'USA','2011','calidac',49,84,[64,64,62,60,60,62,8,46,72,90,72,70],'Calidac\'s first karting junior. American champion, getting used to European rubber.',{enerjee:72}),
    kart('kpel','Santino Peluffo',11,'Uruguay','2010','independent',52,82,[66,66,65,64,62,64,14,50,70,86,80,70],'Riccardi\'s team leader in its first year back. Brings the frame home in the points.',{riccardi:80, parolini:56}),
    kart('kber','Maxime Berthaud',36,'Belgium','2010','independent',53,83,[67,67,66,64,62,66,14,50,72,88,74,72],'Grew up a short drive from the circuit at Ghenk and knows every bump of it.',{riccardi:78, sodikarte:54, damms3:56}),
    kart('kqas','Zayed Al Qasimi',99,'UAE','2011','independent',49,84,[64,64,62,60,60,62,8,46,70,90,76,70],'A rookie with a winter programme in the Gulf series behind him.',{riccardi:72})];
  // the F1 front-runners' driving level: race pace with a quarter of overall, averaged over the top three
  const top3 = list => list.map(p => p.pace * .75 + p.overall * .25).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b) / 3;
  // Keep the other grids available even while racing a kart or a junior formula.
  const profilesF1 = profiles.slice();
  profilesF1.forEach((p,i)=>{p.team=TEAMS_F1[Math.floor(i/2)].id;p.seat=i%2;});
  const F1TOP = top3(profiles);
  if (KART) profiles.splice(0, profiles.length, ...profilesKart);
  else if (F3) profiles.splice(0, profiles.length, ...profilesF3);
  else if (F2) profiles.splice(0, profiles.length, ...profilesF2);
  profiles.forEach((p,i)=>{ p.team=teamIds[Math.floor(i/SEATS)]; p.seat=i%SEATS; });
  // Retain the compact tuple interface used by the garage, camera and race HUD.
  // The driving model reads ratings relative to the series: on the universal scale an F2 field sits about
  // 9-10 points below an F1 field (F3 about 20), and in its own spec car it should race as hard as the F1 field does in its car.
  // F3 sits about 20 points below F1 on the same scale, and races as hard in its own car.
  // The lift is measured, not fixed: each junior series' top three drive their cars as close to the limit as the F1
  // top three drive theirs (about +19 for F2, +27 for F3, +37 for karts), so a series' front-runners are as hard to beat.
  const LIFT = JR || KART ? Math.max(0, Math.round(F1TOP - top3(profiles))) : 0, rr = (p, k) => Math.min(99, p[k] + LIFT);
  const DRIVERS = profiles.map(p=>[p.name,p.num,clamp((rr(p,'pace')-60)/40,0,1)]);

  // Transfer outlook if a seat opens. These are independent scouting grades,
  // not percentages or claims about private negotiations. A move needs both.
  const teamPlans = {
    // reputation, target overall, emphasis on developing youth, engineering need
    mercedeez:[98,93,58,42], ferrarei:[96,92,48,56], redbulb:[96,91,68,51],
    mclaran:[95,91,61,46], racingbulbs:[70,80,99,32], alpain:[70,82,56,72],
    haaz:[61,78,86,61], oddi:[74,83,54,96], willyams:[69,83,47,93],
    faston:[79,86,35,88], calidac:[60,78,42,97]
  };
  // F2 target overalls are on the same universal scale, so they sit well below F1 teams'
  Object.assign(teamPlans, { kampos3:[70,62,82,40], trydent3:[66,61,80,44], mph3:[64,60,84,44], part3:[66,60,84,42],
    vanam3:[56,57,86,46], rodent3:[62,59,82,44], prima3:[72,61,84,42], hytech3:[62,58,84,46], ayex3:[48,55,86,52], damms3:[58,57,84,46] });
  Object.assign(teamPlans, { tonnykart:[92,56,90,40], kartrepublik:[88,55,92,42], crj:[84,54,88,44], birrel:[84,54,92,46],
    sodikarte:[78,53,92,46], parolini:[74,52,90,48], pragga:[66,51,94,52], expritt:[70,51,90,50], enerjee:[64,50,92,52], riccardi:[62,50,94,54] });
  Object.assign(teamPlans, { invincta:[84,71,70,40], hytech:[80,70,72,45], kampos:[86,72,68,38], damms:[78,69,70,46],
    mph:[76,68,74,48], prima:[82,70,78,44], rodent:[83,71,70,42], part:[80,70,76,44], trydent:[72,67,72,50],
    ayex:[62,65,80,55], vanam:[64,65,84,52] });
  function driverMarket(p, team, context={}) {
    const [reputation,standard,youth,engineering] = teamPlans[team.id];
    const home=p.team===team.id, agency=p.academyId===team.id;
    const relation=clamp(Math.round(context.relationship ?? p.links[team.id]),0,100);
    const appeal=context.reputation ?? reputation, target=context.standard ?? standard;
    const current=context.currentReputation ?? teamPlans[p.team][0];
    const room=Math.max(0,p.potential-p.overall);
    const upside=Math.min(15,room)*youth/100;
    const expertise=(p.feedback-80)*engineering/100;
    const cost=Math.max(0,p.overall-83)*2.7+Math.max(0,p.experience-75)*.26;
    const stretch=Math.max(0,cost-(context.budget ?? team.budget)/9);
    const youthSeat=youth>90 && p.age>26;
    const mismatch=Math.max(0,target-p.overall);
    const recruit=58+(p.overall-target)*2.35+(relation-50)*.36+upside*.88+
      expertise*.44+(home?10:0)+(agency?6:0)-stretch*(home?1.1:3.3)-(youthSeat?42:0)-
      Math.max(0,p.age-34)*youth/50;
    const join=54+(appeal-current)*.73+(relation-50)*.45+
      (home?(p.loyalty-50)*.49:-(p.loyalty-50)*.25)+
      (agency?5:0)-Math.max(0,current-appeal)*(p.ambition-55)/115+
      (p.age<25 && youth>80?9:0)-Math.max(0,p.overall-target-3)*.82;
    const grade=v=>clamp(Math.round(v),1,99);
    const teamWants=grade(recruit), driverWants=grade(join);
    const teamReason=home && mismatch<=6?'Continuity':youthSeat?'Youth policy':stretch>5?'Budget stretch':
      mismatch>6?'Below target':upside>7?'High upside':expertise>9?'Car development':
      p.overall>=target+3?'Lead pace':agency?'Academy ties':'Meets brief';
    const driverReason=home?'Current seat':current-appeal>13?'Step down':
      appeal-current>10?'Step up':agency?'Academy ties':relation>=75?'Strong ties':
      relation<42?'Weak ties':p.loyalty>85?'Settled':'Similar level';
    return {team:team.id,driver:p.id,relation,teamWants,driverWants,teamReason,driverReason,
      mutual:Math.round(Math.sqrt(teamWants*driverWants)*.4+Math.min(teamWants,driverWants)*.6)};
  }

  // A future season save can store its own roster and pass it to createRace
  // and qualify. Never age the Quick Race database by playing a short race.
  function developDriver(p,{training=0.65,form=0.5,starts=20}={}) {
    const next={...p,age:p.age+1,links:{...p.links}};
    const exposure=clamp(starts/20,0,1);
    const room=Math.max(0,p.potential-p.overall);
    const gain=Math.min(4,room*.27)*(.35+clamp(training,0,1)*.5+clamp(form,0,1)*.4)*
      (.45+.55*exposure)*(.8+p.adaptability/425)*clamp((35-p.age)/10,.12,1);
    const decline=clamp((p.age-33)*.27,0,4)*(1.2-clamp(form,0,1)*.6);
    for (const key of Object.keys(weights)) {
      const learning=key==='experience'?Math.min(9,(100-p.experience)*.19)*exposure:gain;
      const loss=key==='experience'?0:decline*(['pace','qualifying','starts'].includes(key)?1:.45);
      next[key]=clamp(Math.round(p[key]+learning-loss),1,99);
    }
    next.feedback=clamp(p.feedback+Math.round(exposure*(100-p.feedback)*.09),1,99);
    next.overall=overall(next);
    // Limit development at the ceiling, without taking away already earned pace.
    for (const key of Object.keys(weights)) {
      while (next.overall>p.potential && next[key]>p[key]) { next[key]--; next.overall=overall(next); }
    }
    return next;
  }
  function applyDriver(ai,p,osq) {
    // Keep session-to-session variation while imposing an individual style.
    const starts=rr(p,'starts'), cons=rr(p,'consistency'), craft=rr(p,'racecraft');
    ai.react=clamp(.18+(85-starts)*.0035+(ai.react-.19)*.34,.09,.29);
    ai.clutch=clamp(ai.clutch*.42+(.95+(starts-85)*.008),1.4,1.91);
    ai.cons=clamp(.87+(cons-85)*.007+(ai.cons-.85)*.35,.67,.995);
    ai.def=clamp(.6+(craft-80)*.015+(ai.def-.65)*.4,.32,.98);
    ai.aggr=clamp(.61+(p.aggression-75)*.012+(ai.aggr-.65)*.33,.28,.99);
    ai.brk=1+(ai.brk-1)*.5+(craft-85)*.00029;
    ai.cor=1+(ai.cor-1)*.45+(osq?(rr(p,'qualifying')-85)*.001:(cons-85)*.00028);
    ai.wearRate=clamp(1+(85-rr(p,'tyres'))*.004,.94,1.07);
  }

  // grip the car can use at speed v (per unit mass), allowing for load sensitivity and transfer losses
  const GRIPK = 0.86;
  const grip = (v, P) => { const df = P.kl * v * v, fz = (P.m * G + df) / 4, mu = P.mu * (1 - P.ls * (fz / P.Fz0 - 1)); return GRIPK * mu * (G + df / P.m); };

  // ---------- The calendar: twelve circuits drawn from the real classics ----------
  // Each is a driving sequence from the start line: ['S', metres] a straight, ['T', degrees, radius m] a corner (+ right, − left).
  // trace() closes the loop by stretching two straights and scales it to the real lap length.
  // theme: how the world around it looks (the game reads it); width: half the track width; wall: usual barrier distance from the centre.
  const TRACKS = [
    { id: 'sakheer', name: 'Sakheer', place: 'Sakheer Desert Circuit', country: 'Bahreign', real: 'Bahrain', len: 5412, width: 7.5, wall: 18, runoff: 'asphalt', kind: 'Stop-start, heavy braking',
      prog: [['S', 600], ['T', 120, 22], ['S', 70], ['T', -50, 40], ['S', 100], ['T', 25, 200], ['S', 450], ['T', 90, 30], ['S', 150], ['T', -35, 90], ['T', 40, 80], ['T', -30, 90], ['S', 150], ['T', 170, 17], ['S', 100], ['T', -60, 60], ['S', 80], ['T', -110, 30], ['S', 600], ['T', -100, 45], ['S', 120], ['T', 80, 140], ['S', 280], ['T', 90, 35], ['S', 600], ['T', 60, 35], ['S', 100], ['T', 70, 40], ['S', 490]],
      theme: { sky: 'dusk', ground: 'sand', trees: { palm: 1, density: 0.25 }, hills: 'dunes', city: 'far', lamps: true } },
    { id: 'melbun', name: 'Melbun Park', place: 'Melbun Park Circuit', country: 'Ostralia', real: 'Australian', len: 5278, width: 6.5, wall: 15.5, runoff: 'gravel', kind: 'Fast parkland, walls close',
      prog: [['S', 420], ['T', 62, 55], ['T', -48, 60], ['S', 280], ['T', 92, 28], ['S', 40], ['T', -38, 50], ['S', 200], ['T', 45, 150], ['S', 260], ['T', 82, 50], ['S', 160], ['T', -32, 80], ['S', 380], ['T', 38, 220], ['T', -36, 220], ['S', 620], ['T', -30, 120], ['T', 42, 95], ['S', 160], ['T', 90, 32], ['S', 120], ['T', -40, 60], ['S', 110], ['T', 88, 38], ['S', 180], ['T', 49, 70], ['S', 560]],
      theme: { sky: 'clear', ground: 'grass', trees: { oak: 1, palm: 0.15, density: 0.9 }, hills: 'none', city: 'skyline', water: [{ type: 'infield', margin: 30 }] } },
    { id: 'suzooka', name: 'Suzooka', place: 'Suzooka International Course', country: 'Japon', real: 'Japanese', len: 5807, width: 6.5, wall: 17, runoff: 'gravel', kind: 'Figure of eight, flowing esses', cross: true,
      prog: [['S', 350], ['T', 90, 110], ['S', 60], ['T', 60, 60], ['S', 50], ['T', -45, 80], ['T', 50, 70], ['T', -50, 70], ['T', 45, 80], ['S', 40], ['T', -100, 95], ['S', 300], ['T', 45, 60], ['S', 80], ['T', 75, 45], ['S', 500], ['T', -170, 16], ['S', 200], ['T', 60, 200], ['S', 300], ['T', -150, 55], ['S', 900], ['T', -70, 130], ['S', 250], ['T', 60, 16], ['T', -25, 16], ['S', 80], ['T', 125, 55], ['S', 250]],
      theme: { sky: 'clear', ground: 'grass', trees: { pine: 0.6, oak: 0.6, density: 1.1 }, hills: 'green', city: 'none', ferris: true } },
    { id: 'monoco', name: 'Monoco', place: 'Circuit de Monoco', country: 'Monoco', real: 'Monaco', len: 3337, width: 4.8, wall: 6.6, runoff: 'street', kind: 'Street circuit, no margin for error',
      prog: [['S', 150], ['T', 80, 16], ['S', 200], ['T', -15, 200], ['S', 180], ['T', -60, 45], ['T', 95, 30], ['S', 150], ['T', 90, 15], ['S', 80], ['T', -175, 10], ['S', 60], ['T', 80, 20], ['S', 100], ['T', 85, 20], ['S', 150], ['T', 55, 130], ['S', 250], ['T', -45, 15], ['T', 45, 15], ['S', 150], ['T', -40, 40], ['S', 100], ['T', -25, 22], ['T', 25, 22], ['S', 80], ['T', 25, 20], ['T', -25, 20], ['S', 80], ['T', 110, 12], ['S', 60], ['T', 55, 18], ['S', 300]],
      theme: { sky: 'clear', ground: 'city', trees: { palm: 1, density: 0.12 }, hills: 'rocky', city: 'street', water: [{ type: 'side', from: 0.42, to: 0.82, side: 'out', near: 14, far: 700 }], yachts: true } },
    { id: 'montreel', name: 'Montreel', place: 'Circuit Gilles Villenoove', country: 'Canadia', real: 'Canadian', len: 4361, width: 6.2, wall: 11, runoff: 'grass', kind: 'Island, chicanes and long straights',
      walls: [[0.93, 0.985, 8.2]],
      prog: [['S', 150], ['T', -20, 60], ['T', 150, 15], ['S', 150], ['T', 40, 30], ['T', -40, 30], ['S', 420], ['T', 15, 150], ['S', 300], ['T', 40, 30], ['T', -40, 30], ['S', 480], ['T', 36, 32], ['T', -36, 32], ['S', 320], ['T', 160, 16], ['S', 500], ['T', 30, 300], ['S', 450], ['T', 50, 20], ['T', -25, 20], ['S', 520]],
      theme: { sky: 'clear', ground: 'grass', trees: { oak: 1, density: 0.8 }, hills: 'none', city: 'skyline', water: [{ type: 'side', from: 0.5, to: 0.95, side: 'out', near: 40, far: 260 }, { type: 'side', from: 0.05, to: 0.45, side: 'out', near: 120, far: 900 }] } },
    { id: 'silverstown', name: 'Silverstown', place: 'Silverstown Circuit', country: 'Grate Britain', real: 'British', len: 5891, width: 7.5, wall: 22, runoff: 'gravel', kind: 'High-speed airfield, the esses',
      prog: [['S', 300], ['T', 65, 110], ['T', -30, 120], ['S', 80], ['T', 105, 35], ['S', 80], ['T', -110, 22], ['S', 60], ['T', -30, 60], ['S', 680], ['T', -70, 45], ['S', 50], ['T', 180, 35], ['S', 60], ['T', 20, 150], ['S', 480], ['T', 100, 110], ['S', 120], ['T', -30, 140], ['T', 90, 60], ['T', -60, 90], ['S', 780], ['T', 90, 100], ['S', 200], ['T', -70, 30], ['T', 110, 50], ['S', 360]],
      theme: { sky: 'overcast', ground: 'grass', trees: { oak: 1, density: 0.35 }, hills: 'none', city: 'none', stands: 6 } },
    { id: 'spa', name: 'Spa-Frankenchamps', place: 'Circuit de Spa-Frankenchamps', country: 'Belgique', real: 'Belgian', len: 7004, width: 7, wall: 20, runoff: 'gravel', kind: 'Long, fast, through the forest',
      prog: [['S', 200], ['T', 140, 14], ['S', 400], ['T', -40, 60], ['T', 35, 70], ['T', -60, 100], ['S', 1050], ['T', 60, 30], ['S', 40], ['T', -60, 35], ['S', 120], ['T', 80, 50], ['S', 220], ['T', 130, 20], ['S', 150], ['T', -20, 80], ['S', 60], ['T', -80, 90], ['S', 200], ['T', 40, 40], ['T', -40, 40], ['S', 220], ['T', 90, 45], ['S', 250], ['T', 25, 150], ['S', 500], ['T', -25, 250], ['S', 500], ['T', 70, 18], ['T', -60, 18], ['S', 60], ['T', 75, 80], ['S', 300]],
      theme: { sky: 'overcast', ground: 'grass', trees: { pine: 1, oak: 0.3, density: 1.6 }, hills: 'forest', city: 'none' } },
    { id: 'sandfoort', name: 'Sandfoort', place: 'Circuit Sandfoort', country: 'Nedderlands', real: 'Dutch', len: 4259, width: 6, wall: 14, runoff: 'gravel', kind: 'Narrow, banked, among the dunes',
      prog: [['S', 400], ['T', 180, 25], ['S', 100], ['T', -45, 80], ['S', 80], ['T', -150, 30], ['S', 250], ['T', 60, 50], ['S', 150], ['T', -60, 60], ['S', 200], ['T', 110, 90], ['S', 200], ['T', 70, 40], ['S', 80], ['T', -40, 60], ['T', 40, 60], ['S', 200], ['T', 60, 25], ['T', -40, 25], ['S', 300], ['T', 80, 80], ['S', 200], ['T', 95, 70], ['S', 300]],
      theme: { sky: 'clear', ground: 'grass', trees: { pine: 0.4, density: 0.25 }, hills: 'dunes-near', city: 'none', water: [{ type: 'far', dir: -1, dist: 1400 }] } },
    { id: 'monzza', name: 'Monzza', place: 'Autodromo di Monzza', country: 'Itallia', real: 'Italian', len: 5793, width: 7, wall: 19, runoff: 'gravel', kind: 'The temple of speed',
      prog: [['S', 600], ['T', 60, 15], ['T', -60, 15], ['S', 150], ['T', 75, 330], ['S', 450], ['T', -45, 20], ['T', 45, 20], ['S', 250], ['T', 85, 45], ['S', 150], ['T', 55, 35], ['S', 450], ['T', -10, 400], ['S', 400], ['T', -25, 60], ['T', 40, 50], ['T', -20, 80], ['S', 1000], ['T', 160, 140], ['S', 500]],
      theme: { sky: 'haze', ground: 'grass', trees: { oak: 1, density: 1.5 }, hills: 'far', city: 'none' } },
    { id: 'marinabae', name: 'Marina Bae', place: 'Marina Bae Street Circuit', country: 'Singapoor', real: 'Singapore', len: 4940, width: 6, wall: 8, runoff: 'street', kind: 'Night street race', ccw: true,
      prog: [['S', 200], ['T', -75, 22], ['T', 40, 35], ['T', -55, 25], ['S', 600], ['T', -90, 20], ['S', 700], ['T', -90, 20], ['S', 150], ['T', 90, 20], ['S', 150], ['T', -90, 20], ['S', 250], ['T', 50, 30], ['T', -50, 30], ['S', 250], ['T', -180, 16], ['S', 400], ['T', 90, 20], ['S', 300], ['T', 60, 30], ['T', -60, 30], ['S', 250], ['T', -90, 20], ['S', 150], ['T', 90, 20], ['S', 400]],
      theme: { sky: 'night', ground: 'city', trees: { palm: 1, density: 0.2 }, hills: 'none', city: 'street-tall', water: [{ type: 'side', from: 0.55, to: 0.85, side: 'out', near: 30, far: 600 }], ferris: true, towers: true, lamps: true } },
    { id: 'interlagoon', name: 'Interlagoon', place: 'Autodromo Jose Carlos Pace', country: 'Brazill', real: 'São Paulo', len: 4309, width: 6.5, wall: 15, runoff: 'gravel', kind: 'Anticlockwise, up and down the bowl', ccw: true,
      prog: [['S', 280], ['T', -80, 25], ['T', 60, 35], ['T', -80, 120], ['S', 650], ['T', -80, 40], ['T', -40, 60], ['S', 150], ['T', 70, 60], ['T', 50, 50], ['S', 150], ['T', -30, 60], ['T', -90, 30], ['S', 100], ['T', 150, 18], ['S', 100], ['T', -80, 80], ['S', 120], ['T', -120, 40], ['S', 250], ['T', -90, 300], ['S', 300]],
      theme: { sky: 'clear', ground: 'grass', trees: { oak: 1, palm: 0.3, density: 0.6 }, hills: 'green', city: 'dense', water: [{ type: 'infield', margin: 40 }] } },
    { id: 'yasmarinaa', name: 'Yas Marinaa', place: 'Yas Marinaa Circuit', country: 'Abu Dabby', real: 'Abu Dhabi', len: 5281, width: 7.5, wall: 20, runoff: 'asphalt', kind: 'Twilight finale, long straights', ccw: true,
      prog: [['S', 450], ['T', -90, 30], ['S', 200], ['T', 45, 80], ['T', -45, 100], ['S', 450], ['T', -170, 18], ['S', 100], ['T', 100, 40], ['S', 1100], ['T', -90, 50], ['S', 800], ['T', -100, 40], ['S', 120], ['T', 60, 30], ['S', 120], ['T', -90, 25], ['S', 150], ['T', 60, 25], ['S', 120], ['T', -45, 40], ['S', 320]],
      theme: { sky: 'dusk', ground: 'sand', trees: { palm: 1, density: 0.3 }, hills: 'none', city: 'far', water: [{ type: 'side', from: 0.7, to: 0.95, side: 'out', near: 30, far: 500 }], yachts: true, hotel: true, lamps: true } },
    { id: 'ridgeway', name: 'Ridgeway Park', place: 'Ridgeway Park', country: 'Test track', real: '', len: 0, width: 7, wall: 18, runoff: 'gravel', kind: 'The test track', pts: RIDGEWAY,
      theme: { sky: 'clear', ground: 'grass', trees: { pine: 0.6, oak: 0.4, density: 1 }, hills: 'mountains', city: 'none' } },
    // ---------- Karting circuits: fictitious venues, each inspired by a famous international kart track ----------
    // About 1.2-1.4 km, 8-9 m wide, tyre barriers and grass a few metres off the edge, no pit lane (karts are
    // serviced in the paddock between sessions). kart: true keeps them to the karting series.
    { id: 'lonnato', kart: true, name: 'Lonnato', place: 'South Gardo Karting', country: 'Itallia', real: 'karting', len: 1200, width: 4.6, wall: 11, runoff: 'grass',
      kind: 'Fast first sector, tight infield', inspired: 'South Garda Karting, Lonato',
      prog: [['S', 110], ['T', 100, 30], ['S', 40], ['T', 60, 45], ['S', 60], ['T', -70, 20], ['S', 40], ['T', 165, 10], ['S', 70], ['T', -80, 15], ['S', 50], ['T', -100, 14], ['S', 45], ['T', 110, 14], ['S', 60],
        ['T', 70, 25], ['T', -50, 25], ['S', 40], ['T', 120, 12], ['S', 50], ['T', -60, 22], ['S', 40], ['T', 95, 16], ['S', 120]],
      theme: { sky: 'clear', ground: 'grass', trees: { oak: 0.5, pine: 0.5, cypress: true, density: 0.5 }, hills: 'far', city: 'none', karting: { stands: 'bank', paddock: 'inside', colour: 0xd6202b } } },
    { id: 'ghenk', kart: true, name: 'Ghenk', place: 'Karting Ghenk, Home of Chumpions', country: 'Belgique', real: 'karting', len: 1360, width: 4.5, wall: 10, runoff: 'grass', ccw: true,
      kind: 'Technical, two hairpins', inspired: 'Karting Genk, Home of Champions',
      prog: [['S', 120], ['T', -95, 18], ['S', 50], ['T', 40, 40], ['S', 60], ['T', -130, 16], ['S', 140], ['T', 35, 22], ['T', -35, 22], ['S', 50], ['T', 165, 13], ['S', 35], ['T', -180, 9], ['S', 70],
        ['T', -50, 35], ['T', 40, 40], ['T', -70, 30], ['S', 60], ['T', -60, 20], ['S', 50], ['T', 50, 25], ['T', -70, 20], ['S', 120]],
      theme: { sky: 'overcast', ground: 'grass', trees: { pine: 1, oak: 0.4, density: 1.4 }, hills: 'none', city: 'none', karting: { stands: 'terrace', paddock: 'outside', colour: 0x1f5fd6 } } },
    { id: 'brandum', kart: true, name: 'Brandum', place: 'PFy International, Brandum', country: 'Grate Britain', real: 'karting', len: 1382, width: 4.2, wall: 10, runoff: 'grass',
      kind: 'Fast, flowing, over the bridge', inspired: 'PF International, Brandon', cross: { h: 4.6, flat: 12, ramp: 46 },
      prog: [['S', 130], ['T', 90, 22], ['S', 60], ['T', 40, 35], ['T', -40, 35], ['S', 50], ['T', 170, 12], ['S', 110], ['T', -80, 25], ['S', 70], ['T', -50, 30], ['T', 40, 30], ['S', 50],
        ['T', -100, 15], ['S', 50], ['T', 60, 25], ['T', -130, 14], ['S', 130]],
      theme: { sky: 'overcast', ground: 'grass', trees: { oak: 1, density: 0.45 }, hills: 'none', city: 'none', karting: { stands: 'bank', paddock: 'outside', colour: 0x1c9a4a } } },
    // Indoors, traced from the venue's own circuit map. way: the corners of the centre line as [x, y, radius] in map units, from the
    // start line; len sets the scale. rise: [corner, height in metres], corners counted along the lap, so 18.4 is just after corner 18.
    // The road climbs evenly between two of them. The lower road runs under both decks. pace and form: a slower, later rolling start.
    // look: computer drivers judge their speed over a shorter stretch, because one corner follows straight after another.
    { id: 'worrington', kart: true, indoor: true, name: 'Worrington', place: 'TeemSport Indoor, Worrington', country: 'Grate Britain', real: 'karting', len: 1000, width: 3.8, wall: 4.4, runoff: 'street',
      kind: 'Indoor, tight, over and under', inspired: 'TeamSport, Warrington', step: 1.25, pace: 28 / 3.6, form: 44, look: 0.2,
      way: [
        [961,229,0], [1041,229,36], [1041,314,36], [773,314,34], [773,396,34], [931,396,34], [931,478,36], [806,478,34], [736,560,34], [668,560,40],
        [568,471,60], [462,471,60], [377,553,50], [198,553,32], [198,474,34], [302,378,40], [302,319,28], [158,319,40], [158,233,40], [384,233,26],
        [384,406,26], [292,406,26], [329,336,40], [329,282,26], [155,282,22], [155,202,22], [91,202,22], [91,322,24], [262,322,22], [262,368,22],
        [133,368,22], [133,483,24], [240,483,60], [325,494,50], [425,450,60], [490,392,40], [721,392,26], [721,229,32]],
      rise: [[18.5, 0], [20, 3.3], [22.6, 3.3], [24, 4.8], [27, 4.8], [28, 3.3], [32, 3.3], [34, 0]],
      theme: { sky: 'indoor', ground: 'hall', trees: { density: 0 }, hills: 'none', city: 'none', karting: { stands: 'none', paddock: 'infield', colour: 0x12a5e0 } } }];
  // The centre line of a circuit given as corners: straights joined by arcs. at[k]: how far round the lap corner k is, 0 to 1.
  function follow(def) {
    const P = def.way, m = P.length, pts = [], at = [0]; let run = 0, x = P[0][0], y = P[0][1];
    const go = (nx, ny) => { run += Math.hypot(nx - x, ny - y); x = nx; y = ny; pts.push([x - P[0][0], y - P[0][1]]); };
    pts.push([0, 0]);
    const straight = (nx, ny) => { const d = Math.hypot(nx - x, ny - y), q = Math.max(1, Math.round(d / 9)), ax = x, ay = y; for (let j = 1; j <= q; j++) go(ax + (nx - ax) * j / q, ay + (ny - ay) * j / q); };
    for (let k = 1; k < m; k++) {
      const [ax, ay] = P[k - 1], [bx, by, r] = P[k], [cx, cy] = P[(k + 1) % m];
      const h0 = Math.atan2(by - ay, bx - ax), h1 = Math.atan2(cy - by, cx - bx), turn = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)), cut = r * Math.tan(Math.abs(turn) / 2);
      straight(bx - Math.cos(h0) * cut, by - Math.sin(h0) * cut);
      const q = Math.max(2, Math.ceil(Math.abs(turn) * r / 7)), chord = 2 * r * Math.sin(Math.abs(turn) / q / 2); let h = h0; at[k] = run + Math.abs(turn) * r / 2;
      for (let j = 0; j < q; j++) { h += turn / q / 2; go(x + Math.cos(h) * chord, y + Math.sin(h) * chord); h += turn / q / 2; }
    }
    straight(P[0][0], P[0][1]); pts.pop(); at[m] = run;
    const sc = def.len / run;
    return { unit: sc, pts: pts.map(p => [p[0] * sc, p[1] * sc]), at: at.map(v => v / run), report: `traced, ${sc.toFixed(3)} m per map unit` };
  }
  function trace(def) {
    if (def.pts) return { pts: def.pts, report: 'fixed points' };
    if (def.way) return follow(def);
    const D = Math.PI / 180, prog = def.prog.map(c => c.slice()), target = def.ccw ? -360 : def.cross ? 0 : 360;
    let sum = 0, abs = 0; for (const c of prog) if (c[0] === 'T') { sum += c[1]; abs += Math.abs(c[1]); }
    const fix = (target - sum) / abs; for (const c of prog) if (c[0] === 'T') c[1] += (target - sum) * Math.abs(c[1]) / abs;
    const walk = (p, out) => { let x = 0, z = 0, h = 0; for (const c of p) {
      if (c[0] === 'S') { const n = Math.max(1, Math.round(c[1] / 8)); for (let k = 0; k < n; k++) { x += Math.sin(h) * c[1] / n; z -= Math.cos(h) * c[1] / n; if (out) out.push([x, z]); } }
      else { const a = c[1] * D, n = Math.max(2, Math.ceil(Math.abs(a) * c[2] / 6)); for (let k = 0; k < n; k++) { h += a / n / 2; x += Math.sin(h) * Math.abs(a) * c[2] / n; z -= Math.cos(h) * Math.abs(a) * c[2] / n; h += a / n / 2; if (out) out.push([x, z]); } } }
      return [x, z]; };
    // close the loop: stretch every straight a little, long ones more (least squares on length²); repeat while
    // scaling the straights (never the corners) towards the real lap length
    let E = [0, 0], best = { worst: 0 };
    for (let it = 0; it < 8; it++) {
      E = walk(prog); const sts = []; let h = 0;
      prog.forEach((c, k) => { if (c[0] === 'S' && k !== prog.length - 1 && k !== 0) sts.push({ k, len: c[1], dx: Math.sin(h), dz: -Math.cos(h) }); else if (c[0] === 'T') h += c[1] * D; });
      let a11 = 0, a12 = 0, a22 = 0; for (const t of sts) { const w2 = t.len * t.len; a11 += w2 * t.dx * t.dx; a12 += w2 * t.dx * t.dz; a22 += w2 * t.dz * t.dz; }
      const det = a11 * a22 - a12 * a12, lx = (-E[0] * a22 + E[1] * a12) / det, lz = (-E[1] * a11 + E[0] * a12) / det;
      let worst = 0; for (const t of sts) { const d = t.len * t.len * (t.dx * lx + t.dz * lz); prog[t.k][1] = Math.max(25, t.len + d); worst = Math.max(worst, Math.abs(d) / t.len); }
      if (it === 0) best.worst = worst;
      if (def.len) { let cl = 0, sl = 0; for (const c of prog) if (c[0] === 'S') sl += c[1]; else cl += Math.abs(c[1]) * D * c[2]; const f = clamp((def.len - cl) / sl, 0.5, 2); for (const c of prog) if (c[0] === 'S') c[1] *= f; }
    }
    { const sts = []; let h = 0; E = walk(prog);
      prog.forEach((c, k) => { if (c[0] === 'S' && k !== prog.length - 1 && k !== 0) sts.push({ k, len: c[1], dx: Math.sin(h), dz: -Math.cos(h) }); else if (c[0] === 'T') h += c[1] * D; });
      let a11 = 0, a12 = 0, a22 = 0; for (const t of sts) { const w2 = t.len * t.len; a11 += w2 * t.dx * t.dx; a12 += w2 * t.dx * t.dz; a22 += w2 * t.dz * t.dz; }
      const det = a11 * a22 - a12 * a12, lx = (-E[0] * a22 + E[1] * a12) / det, lz = (-E[1] * a11 + E[0] * a12) / det;
      for (const t of sts) prog[t.k][1] = Math.max(25, t.len + t.len * t.len * (t.dx * lx + t.dz * lz)); }
    const pts = [[0, 0]]; walk(prog, pts); pts.pop();
    let L = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const sc = def.len ? def.len / L : 1;
    const thin = pts.filter((p, i) => i % 2 === 0).map(p => [p[0] * sc, p[1] * sc]);
    return { pts: thin, report: `angles ${(fix * 100).toFixed(1)}%, gap ${Math.hypot(E[0], E[1]).toFixed(0)} m, straights changed up to ${(best.worst * 100).toFixed(0)}%, scale x${sc.toFixed(3)}` };
  }
  // each series sees its own circuits: the karting tracks are too narrow and short for the cars, and the reverse
  const OWN = TRACKS.filter(t => !!t.kart === KART);
  // corners: bends of 25 degrees or more in the design
  const bends = t => (t.prog ? t.prog.filter(c => c[0] === 'T').map(c => c[1]) : (t.way || t.pts).map((b, k, P) => {
    const a = P[(k || P.length) - 1], c = P[(k + 1) % P.length], d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    return Math.atan2(Math.sin(d), Math.cos(d)) * 180 / Math.PI; })).filter(a => Math.abs(a) >= 25).length;
  const TRACK_INFO = OWN.map(({ prog, pts, way, rise, ...m }) => ({ ...m, corners: bends({ prog, pts, way }) }));
  function setTrack(id) {
    const def = OWN.find(t => t.id === id) || OWN[OWN.length - 1];
    if (!def.pts && !def._pts) { const tr = trace(def); def._pts = tr.pts; def._at = tr.at; def._unit = tr.unit; def._report = tr.report; }
    T = buildTrack(Object.assign({}, def, { pts: def.pts || def._pts }));
    T.pit = pitLayout(T);
    for (const k in PROF) delete PROF[k]; STATS = null; developedProfiles=new WeakMap();
    return T;
  }
  // ---------- Track ----------
  let T = null;
  function buildTrack(def) {
    W = def.width; WALL = def.wall;
    const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
    if (def.step) curve.arcLengthDivisions = def.pts.length * 8;
    const len = curve.getLength(), sp = curve.getSpacedPoints(Math.round(len / (def.step || 2.5))); sp.pop();
    const n = sp.length, ds = len / n, A = () => new Float64Array(n), w = i => ((i % n) + n) % n;
    const px = A(), pz = A(), fx = A(), fz = A(), lx = A(), lz = A(), k = A();
    for (let i = 0; i < n; i++) { px[i] = sp[i].x; pz[i] = sp[i].z; }
    for (let i = 0; i < n; i++) {
      const a = w(i - 1), b = w(i + 1), dx = px[b] - px[a], dz = pz[b] - pz[a], d = Math.hypot(dx, dz);
      fx[i] = dx / d; fz[i] = dz / d; lx[i] = fz[i]; lz[i] = -fx[i];
    }
    for (let i = 0; i < n; i++) { const a = w(i - 3), b = w(i + 3); k[i] = -Math.asin(clamp(fx[a] * fz[b] - fz[a] * fx[b], -1, 1)) / (6 * ds); }
    const ks = A(), kerb = new Int8Array(n), grav = new Int8Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let d = -8; d <= 8; d++) s += k[w(i + d)]; ks[i] = s / 17; }
    for (let i = 0; i < n; i++) { let m = 0; for (let d = -10; d <= 10; d++) { const v = ks[w(i + d)]; if (Math.abs(v) > Math.abs(m)) m = v; } kerb[i] = Math.abs(m) > 1 / 260 && !def.indoor ? 1 : 0; grav[i] = def.runoff === 'gravel' && Math.abs(m) > 1 / 120 ? -Math.sign(m) : 0; }
    // barriers: the circuit's usual distance, closer where the definition says so (street sections, walls of champions)
    const wall = new Float32Array(n).fill(def.wall);
    for (const [a, b, d] of def.walls || []) for (let i = Math.floor(a * n); i <= Math.floor(b * n); i++) wall[w(i)] = d;
    // a kart circuit folds back on itself: the tyre wall between two stretches stands halfway between them
    // (at a flyover both branches get narrow parapets)
    if (def.kart && !def.indoor) for (let i = 0; i < n; i++) for (let j = 0; j < n; j += 2) {
      const gap = Math.min(Math.abs(i - j), n - Math.abs(i - j)) * ds; if (gap < 60) continue;
      const d = Math.hypot(sp[i].x - sp[j].x, sp[i].z - sp[j].z);
      if (d / 2 - 0.5 < wall[i]) wall[i] = Math.max(W + 1.6, d / 2 - 0.5);
    }
    for (let pass = 0; pass < 3; pass++) { const c = wall.slice(); for (let i = 0; i < n; i++) wall[i] = Math.min(c[i], (c[w(i - 1)] + c[w(i + 1)]) / 2 + 0.6); }
    // racing line: minimum-curvature relaxation inside the track edges
    const off = A(), lim = W - (SERIES.edge || 1.4);
    for (const s of [24, 12, 6, 3, 1]) for (let it = 0; it < (s > 3 ? 140 : 220); it++) for (let i = 0; i < n; i++) {
      const a2 = w(i - 2 * s), a1 = w(i - s), b1 = w(i + s), b2 = w(i + 2 * s);
      const tx = (-(px[a2] + lx[a2] * off[a2]) + 4 * (px[a1] + lx[a1] * off[a1]) + 4 * (px[b1] + lx[b1] * off[b1]) - (px[b2] + lx[b2] * off[b2])) / 6;
      const tz = (-(pz[a2] + lz[a2] * off[a2]) + 4 * (pz[a1] + lz[a1] * off[a1]) + 4 * (pz[b1] + lz[b1] * off[b1]) - (pz[b2] + lz[b2] * off[b2])) / 6;
      const d = (tx - px[i] - lx[i] * off[i]) * lx[i] + (tz - pz[i] - lz[i] * off[i]) * lz[i];
      off[i] = clamp(off[i] + 0.6 * d, -lim, lim);
    }
    const Lx = A(), Lz = A(), kl = A(), sl = A();
    for (let i = 0; i < n; i++) { Lx[i] = px[i] + lx[i] * off[i]; Lz[i] = pz[i] + lz[i] * off[i]; }
    for (let i = 0; i < n; i++) {
      const a = w(i - 4), b = w(i + 4);
      const ab = Math.hypot(Lx[i] - Lx[a], Lz[i] - Lz[a]), bc = Math.hypot(Lx[b] - Lx[i], Lz[b] - Lz[i]), ca = Math.hypot(Lx[a] - Lx[b], Lz[a] - Lz[b]);
      const cr = (Lx[i] - Lx[a]) * (Lz[b] - Lz[a]) - (Lz[i] - Lz[a]) * (Lx[b] - Lx[a]);
      kl[i] = 2 * Math.abs(cr) / (ab * bc * ca + 1e-9);
      sl[i] = Math.hypot(Lx[w(i + 1)] - Lx[i], Lz[w(i + 1)] - Lz[i]);
    }
    for (let pass = 0; pass < 2; pass++) { const c = kl.slice(); for (let i = 0; i < n; i++) kl[i] = (c[w(i - 2)] + c[w(i - 1)] + c[i] + c[w(i + 1)] + c[w(i + 2)]) / 5; }
    // Heights. A ramp eases into its gradient and out of it over the first and last third, so there is no edge at the foot or the top.
    const y = new Float32Array(n); let cross = null;
    const ease = t => { const e = 0.35, m = 1 / (1 - e); return t <= 0 ? 0 : t >= 1 ? 1 : t < e ? m * t * t / (2 * e) : t > 1 - e ? 1 - m * (1 - t) * (1 - t) / (2 * e) : m * (t - e / 2); };
    // a figure-of-eight crosses itself once: the later branch goes over a bridge
    if (def.cross) {
      let best = 1e9, bi = 0, bj = 0;
      for (let i = 0; i < n; i += 2) for (let j = i + Math.floor(n / 8); j < n - Math.floor(n / 8) + i && j < n; j += 2) { const d = (px[i] - px[j]) ** 2 + (pz[i] - pz[j]) ** 2; if (d < best) { best = d; bi = i; bj = j; } }
      // a kart circuit's flyover is lower and its ramps much shorter than a Grand Prix bridge
      const cd = typeof def.cross === 'object' ? def.cross : { h: 7.5, flat: 55, ramp: 150 }, reach = Math.ceil((cd.flat + cd.ramp) / ds) + 2;
      cross = { lower: bi, upper: bj, h: cd.h };
      for (let q = -reach; q <= reach; q++) { const d = Math.abs(q * ds), t = d < cd.flat ? 1 : d > cd.flat + cd.ramp ? 0 : 1 - (d - cd.flat) / cd.ramp; y[w(bj + q)] = cross.h * ease(t); }
    }
    if (def.rise) {
      const mark = v => { const k = Math.floor(v), a = def._at; return (a[k] + (v - k) * (a[Math.min(k + 1, a.length - 1)] - a[k])) * len; };
      const R = def.rise.map(([c, h]) => [mark(c), h]);
      for (let i = 0; i < n; i++) { const s = i * ds; for (let q = 1; q < R.length; q++) if (s >= R[q - 1][0] && s < R[q][0]) y[i] = R[q - 1][1] + (R[q][1] - R[q - 1][1]) * ease((s - R[q - 1][0]) / (R[q][0] - R[q - 1][0])); }
    }
    // gradient of the road, and how sharply it bends: positive in a dip, negative over a crest
    const slope = A(), bend = A(), hilly = y.some(v => v > 0);
    if (hilly) {
      for (let i = 0; i < n; i++) slope[i] = (y[w(i + 1)] - y[w(i - 1)]) / (2 * ds);
      const near = Math.max(1, Math.round(2.5 / ds));
      for (let i = 0; i < n; i++) bend[i] = (slope[w(i + near)] - slope[w(i - near)]) / (2 * near * ds);
    }
    const climbs = KART && hilly;
    // speed profile for one car: cornering limit, then acceleration (forward) and braking (backward) passes
    function profile(P) {
      const vp = A(), vc = A();
      // on a hill a kart weighs less over the crest and more in the dip, and gravity helps or hinders
      const hold = climbs ? (v, i) => grip(v, P) * clamp(1 + v * v * bend[i] / G, 0.4, 1.5) : v => grip(v, P), pull = climbs ? i => G * slope[i] : () => 0;
      const maxDrive = v => { let best = 0; for (const r of P.gears) { const rpm = v / P.R * r * 9.5493; if (rpm > P.red) continue;
        const we = Math.max(rpm, P.floor) / 9.5493, tk = SERIES.ers && v > ERS.start ? Math.min(ERS.tMax, (.8 * P.drive) * taper(v) / we) : 0;
        best = Math.max(best, (tq(Math.max(rpm, P.floor)) * P.iceS + tk) * r * P.eff / P.R); } return best; };
      for (let i = 0; i < n; i++) { let lo = 5, hi = 110; for (let it = 0; it < 40; it++) { const v = (lo + hi) / 2; if (v * v * kl[i] < hold(v, i)) lo = v; else hi = v; } vp[i] = vc[i] = lo; }
      const comb = (v, i) => { const aT = hold(v, i), aL = v * v * kl[i]; return Math.sqrt(Math.max(0, aT * aT - aL * aL)); };
      const vb = vp.slice();
      for (let pass = 0; pass < 2; pass++) for (let q = n - 1; q >= 0; q--) {
        const i = w(q + 1), v = vb[i];
        vb[q] = Math.min(vb[q], Math.sqrt(v * v + 2 * (comb(v, i) * 0.92 + P.kd * v * v / P.m + pull(i)) * sl[q]));
      }
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
        const j = w(i + 1), v = vp[i];
        const ae = Math.min(comb(v, i) * 0.55, maxDrive(v) / P.m) - P.kd * v * v / P.m - 0.012 * G - pull(i);
        vp[j] = Math.min(vp[j], Math.sqrt(v * v + 2 * Math.max(0, ae) * sl[i]));
      }
      for (let pass = 0; pass < 2; pass++) for (let q = n - 1; q >= 0; q--) {
        const i = w(q + 1), v = vp[i];
        vp[q] = Math.min(vp[q], Math.sqrt(v * v + 2 * (comb(v, i) * 0.92 + P.kd * v * v / P.m + pull(i)) * sl[q]));
      }
      let est = 0; for (let i = 0; i < n; i++) est += sl[i] / vp[i];
      return { vp, vb, vc, est };
    }
    const { vp, vb, vc, est } = profile(P);
    // MGU-K "acceleration zones": from corner exit to the braking point, where 350 kW is allowed (250 kW elsewhere)
    const acc = new Uint8Array(n);
    for (let i = 0; i < n; i++) acc[i] = vp[w(i + 1)] >= vp[i] - 1e-6 && vp[i] < vc[i] * 0.995 ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) if (!acc[i] && acc[w(i - 1)] && acc[w(i + 3)]) acc[i] = 1;
    const apexes = [];
    for (let i = 0; i < n; i++) if (vp[i] < 78 && vp[i] < vp[w(i - 1)] && vp[i] <= vp[w(i + 1)]) { const p = apexes[apexes.length - 1]; if (p !== undefined && i - p < 24) { if (vp[i] < vp[p]) apexes[apexes.length - 1] = i; } else apexes.push(i); }
    const nextApex = new Int32Array(n), side = new Int8Array(n);
    for (let i = 0; i < n; i++) { let best = 1e9, bi = apexes[0]; for (const a of apexes) { const d = (a - i + n) % n; if (d < best) { best = d; bi = a; } } nextApex[i] = bi; }
    for (const a of apexes) side[a] = Math.sign(ks[a]) || 1;
    let turn = 0; for (let i = 0; i < n; i++) turn += k[i] * ds;
    let drs = [], st = -1;
    for (const vz of [78, 70, 62, 55]) { drs = []; st = -1;
    for (let q = 0; q < n * 2; q++) {
      const fast = vp[q % n] > vz;
      if (fast && st < 0) st = q;
      if (!fast && st >= 0) { if ((q - st) * ds > 300 && !drs.some(z => z.b === ((q - 25) % n) * ds)) { const a = ((st + 24) % n) * ds, b = ((q - 25) % n) * ds; drs.push({ a, b, det: (a - 150 + len) % len }); } st = -1; }
      if (q >= n && st < 0) break;
    }
    if (drs.length) break; }
    // karts never reach those speeds: take the fastest stretches of this circuit instead
    if (!drs.length) { const top = Math.max(...vp); for (const [f, min] of [[0.9, 60], [0.82, 60], [0.74, 60], [0.74, 30], [0.6, 15]]) { drs = []; st = -1;
      for (let q = 0; q < n * 2; q++) { const fast = vp[q % n] > top * f;
        if (fast && st < 0) st = q;
        if (!fast && st >= 0) { if ((q - st) * ds > min && !drs.some(z => z.b === ((q - 4) % n) * ds)) { const a = ((st + 4) % n) * ds, b = ((q - 4) % n) * ds; drs.push({ a, b, det: (a - 40 + len) % len }); } st = -1; }
        if (q >= n && st < 0) break; }
      if (drs.length) break; } }
    // F2 and F3 paint their DRS detection lines on the road. One on the starting grid looks like a start line with the front
    // rows beyond it, so it goes just behind the last row instead.
    if (JR) {
      const last = len - 14 - (TEAMS.length * SEATS - 1) * SERIES.grid - 12;
      for (const z of drs) if (z.det > last) z.det = last;
    }
    // Overtake detection: one line a lap, just before the braking point for the corner onto the longest straight
    const main = drs.reduce((p, z) => (z.b - z.a + len) % len > (p.b - p.a + len) % len ? z : p, drs[0]);
    let oi = Math.floor(main.a / ds), lo = oi;
    for (let q = 0; q < 160; q++) { const j = w(oi - q); if (vp[j] < vp[lo]) lo = j; }
    let bp = lo; for (let q = 0; q < 200 && vp[w(bp - 1)] > vp[bp] + 0.02; q++) bp = w(bp - 1);
    const otI = w(bp - 14), ot = { i: otI, s: otI * ds, zone: drs.indexOf(main) };
    return { def, id: def.id, name: def.name, W, wall, runoff: def.runoff, y, slope, bend, climbs, cross, len, n, ds, px, pz, fx, fz, lx, lz, k, kerb, grav, off, Lx, Lz, kl, sl, vp, est, inside: Math.sign(turn), w, nextApex, side, apexes, drs, sm: drs, vb, acc, ot, profile };
  }
  const taper = (v, ot) => v < (ot ? ERS.vOt : ERS.v0) ? 1 : clamp((ERS.v1 - v) / (ERS.v1 - (ot ? ERS.vOt : ERS.v0)), 0, 1);
  // ---------- Cars ----------
  const newDmg = () => ({ fwL: 0, fwR: 0, rw: 0, floor: 0, susp: [0, 0, 0, 0], off: [false, false, false, false], lost: {} });
  const PROF = {};
  // Keep career pace maps separate from the original cars. The worker receives
  // the maps for its own session, with no track solver or reference to the save.
  let developedProfiles = new WeakMap();
  function profFor(t) {
    if(!t.specKey || snapshot)return PROF[t.id] || (PROF[t.id] = T.profile(carP(t)));
    if(!developedProfiles.has(t))developedProfiles.set(t,T.profile(carP(t)));
    return developedProfiles.get(t);
  }
  const raceTeams=o=>SID==='f1' && o?.designs ? o.designs : TEAMS;
  const newErs = (store=ERS.store) => ({ store, soc: store, harv: 0, dep: 0, mode: 1, boost: false, otArm: false, otOn: false, otLap: false, clipT: 0, flow: 0, start: false, lapDep: 0, lapHarv: 0 });
  function newCar(id, name, team, fuel) {
    team = team || MID;
    return { id, name, team, color: team.col, acc: team.acc, P: carP(team, fuel), prof: profFor(team), fuel: fuel ?? (KART ? 2 : 12), ers: newErs(team.store), sm: false, smA: 0, drsZone: -1, x: 0, z: 0, h: 0, u: 0, v: 0, r: 0, vx: 0, vz: 0, steer: 0, gear: 1, rpm: 4000, shiftT: 0, revT: 0,
      clutch: 0, boost: 0, holdT: 0, hm: {}, pen: { time: 0, warn: 0, cwarn: 0, list: [] }, hist: [], histT: 0, exc: null, gb: null, paceR: 0.95, lapInv: false, reset: false, w: [0, 0, 0, 0], wa: [0, 0, 0, 0], ab: [1, 1, 1, 1], tcF: 1, Fz: [0, 0, 0, 0], sl: [0, 0, 0, 0], scrape: [false, false, false, false],
      ax: 0, ay: 0, moved: false, idx: 0, s: 0, prevS: 0, lat: 0, lap: 0, maxLap: 0, lapStart: 0, lastLap: 0, bestLap: 0, sec: 2, secStart: 0, secT: [0, 0, 0],
      finished: false, finishT: 0, out: false, gone: false, outT: 0, in: { steer: 0, steerRad: 0, thr: 0, brk: 0, up: false, dn: false, ot: false }, ai: null, player: false,
      stuck: 0, wrong: 0, slipF: 0, slipR: 0, lockF: false, spinR: false, absAct: false, tcAct: false, surf: 0, hold: true, auto: true,
      assist: { abs: true, tc: true, steer: true }, trace: null, best: null, bin: -1, draft: 1, dirty: 1, dmg: newDmg() };
  }
  function locate(c, full) {
    const { n, px, pz, fx, fz, lx, lz, ds, len } = T;
    let best = 1e18, bi = c.idx;
    // Same 33 samples and tie order, wrapping only at the start/finish line.
    let j = full ? 0 : bi - 16;
    if (j < 0) j += n;
    for (let left = full ? n : 33; left > 0; left--) {
      const dx = c.x - px[j], dz = c.z - pz[j], q = dx * dx + dz * dz;
      if (q < best) { best = q; bi = j; }
      if (++j === n) j = 0;
    }
    c.idx = bi;
    const dx = c.x - px[bi], dz = c.z - pz[bi];
    let s = bi * ds + dx * fx[bi] + dz * fz[bi];
    if (s < 0) s += len; else if (s >= len) s -= len;
    c.s = s; c.lat = dx * lx[bi] + dz * lz[bi];
  }
  function place(c, s, lat) {
    const i = Math.floor(((s % T.len) + T.len) % T.len / T.ds) % T.n, fr = s - i * T.ds;
    c.x = T.px[i] + T.fx[i] * fr + T.lx[i] * lat; c.z = T.pz[i] + T.fz[i] * fr + T.lz[i] * lat;
    c.h = Math.atan2(T.fx[i], T.fz[i]); c.idx = i; locate(c); c.prevS = c.s;
  }
  // Height and gradient of the road under a car, continuous along the lap: T.y only has a value every couple of metres, and
  // reading the nearest one makes whatever follows the car climb a ramp in steps.
  const level = { y: 0, slope: 0 };
  function ground(c, out = level) {
    let i = c.idx, d = (c.x - T.px[i]) * T.fx[i] + (c.z - T.pz[i]) * T.fz[i];
    if (d < 0) { i = i ? i - 1 : T.n - 1; d += T.ds; }
    const j = i + 1 === T.n ? 0 : i + 1, t = clamp(d / T.ds, 0, 1), a = T.y[i], b = T.y[j], m = T.slope[i] * T.ds, q = T.slope[j] * T.ds;
    if (!a && !b && !m && !q) { out.y = out.slope = 0; return out; }
    const t2 = t * t, t3 = t2 * t;
    out.y = (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * b + (t3 - t2) * q;
    out.slope = ((6 * t2 - 6 * t) * (a - b) + (3 * t2 - 4 * t + 1) * m + (3 * t2 - 2 * t) * q) / T.ds;
    return out;
  }
  function sync(c) { const sh = Math.sin(c.h), ch = Math.cos(c.h); c.u = c.vx * sh + c.vz * ch; c.v = c.vx * ch - c.vz * sh; }

  // ---------- Vehicle dynamics: 4 wheels, combined-slip tyres, wheel spin, LSD, aero ----------
  // The two trial evaluations of the implicit wheel solver only need longitudinal force.
  // The final evaluation below computes both components, without per-wheel result arrays.
  function longitudinal(muFz, kap, sy) {
    const sx = kap / P.kp, slip = Math.hypot(sx, sy);
    return slip < 1e-9 ? 0 : muFz * shape(slip) * sx / slip;
  }
  const toe = [0.045, -0.045, -0.03, 0.03];
  function step(c, dt) {
    const I = c.in, D = c.dmg, P = c.P, WX = P.WX, E = c.ers;
    P.m = P.team.mass + c.fuel;
    let thr = I.thr, brk = I.brk;
    if (c.hold) { thr = 0; brk = 1; }
    if (c.out) { thr = 0; if (!c.ai) brk = 1; }
    if (c.roll && !c.ai && c.u > c.roll.v) thr = 0;   // rolling start: held at the formation pace until the green light
    if (c.auto && !c.hold) {
      if (c.gear > 0) { if (c.u < 0.8 && I.brk > 0.5 && I.thr < 0.05) { c.revT += dt; if (c.revT > 0.6) { c.gear = -1; c.revT = 0; } } else c.revT = 0; }
      else if (I.thr > 0.3 && c.u > -1) c.gear = 1;
      if (c.gear === -1) { thr = I.brk; brk = I.thr; }
    }
    if (!c.auto) {
      if (I.up) { if (c.gear === -1) c.gear = 1; else if (c.gear < P.gears.length) { c.gear++; c.shiftT = P.shift; } }
      if (I.dn) { if (c.gear > 1) { c.gear--; c.shiftT = P.shift; } else if (c.gear === 1 && Math.abs(c.u) < 2) c.gear = -1; }
    }
    I.up = I.dn = false;
    const rev = c.gear === -1;
    let ratio = rev ? -P.gears[0] * 1.1 : P.gears[c.gear - 1];
    const wr = (c.w[2] + c.w[3]) / 2, rpm = Math.max(0, wr * ratio * 9.5493);
    const slipping = (c.gear === 1 || rev) && rpm < P.launch - 1500;
    // clutch bites progressively when pulling away; the engine bogs as it takes up the load
    if (c.hold) c.clutch = 0;
    else if (slipping) { if (thr > 0.05) c.clutch = Math.min(1, c.clutch + dt * (c.ai ? c.ai.clutch : 1.6)); }
    else c.clutch = 1;
    const free = P.idle + thr * (P.launch - P.idle);
    let erpm = slipping ? Math.max(rpm, free * (1 - 0.2 * c.clutch)) : Math.max(rpm, P.idle);
    if (c.hold) erpm = P.idle + I.thr * 6500;
    // turbo: boost builds with revs and throttle and takes a moment to arrive
    const bth = c.hold ? I.thr : thr, bmax = clamp((erpm - 4500) / 4500, 0.2, 1);
    c.boost += clamp((bth > 0.05 ? bmax * Math.min(1, bth * 1.2) : 0) - c.boost, -dt * 5, dt * P.turbo);
    if (c.auto && c.gear > 0 && c.shiftT <= 0 && !c.hold) {
      if (c.gear < P.gears.length && erpm > P.up) { c.gear++; c.shiftT = P.shift; }
      else if (c.gear > 1 && erpm < P.dn && erpm * P.gears[c.gear - 2] / P.gears[c.gear - 1] < P.dnGuard) { c.gear--; c.shiftT = P.shift; }
      ratio = P.gears[c.gear - 1];
    }
    c.shiftT -= dt;
    c.rpm += (Math.min(erpm, P.lim + 80) - c.rpm) * Math.min(1, dt * 30);
    let Te = 0;
    if (c.shiftT <= 0 && !c.hold && !c.out) {
      if (thr > 0.01) Te = erpm >= P.lim ? 0 : tq(erpm) * P.iceS * thr * (0.58 + 0.42 * c.boost) * (slipping ? 0.12 + 0.88 * c.clutch : 1);
      else if (!slipping) Te = -(P.eb0 + erpm * P.eb1);
    }
    // ---------- ERS: the MGU-K deploys from the battery or harvests into it ----------
    const v = Math.max(0, c.u), we = Math.max(erpm, 3000) / 9.5493, frac = E.soc / E.store;
    const live = c.gear > 0 && c.shiftT <= 0 && !slipping && !c.hold && !c.out;
    if (E.start && v > ERS.start) E.start = false;
    if (c.player || !c.ai) { E.otOn = E.otArm && I.ot; E.boost = !E.otArm && I.ot; }
    if (E.otOn) E.otLap = true;
    const cap = (E.otOn ? P.otPower : T.acc[c.idx] || (c.osq && P.team.specKey) ? P.drive : Math.min(P.drive,ERS.kElse)) * taper(v, E.otOn);
    let pk = 0, hv = 0;
    if (SERIES.ers && live && !E.start && thr > 0.6 && erpm < P.lim && E.soc > 0) {
      // the energy manager spends the battery where it buys the most time: at low speed out of corners first,
      // reaching further up the straight the fuller the battery is (Attack, Boost and Overtake spend it everywhere)
      const vth = clamp(E.mode === 1 ? 180 + 400 * (frac - 0.25) : 100 + 300 * (frac - 0.25), 80, 360) / 3.6;
      const want = E.mode === 2 || E.boost || E.otOn ? cap : frac < 0.02 ? 0 : cap * (v < vth ? 1 : clamp(1 - (v - vth) / 8, 0.08, 1));
      pk = Math.min(want * clamp((thr - 0.6) / 0.3, 0, 1), ERS.tMax * we);
    }
    const hCap = ERS.harvest + (E.otLap ? ERS.otBonus : 0), canH = SERIES.ers && E.harv < hCap && E.soc < E.store;
    if (canH && live && v > 15) {
      // superclipping: still flat out, but the MGU-K turns generator at the end of the straight
      if (thr > 0.9 && E.mode < 2 && !E.boost && !E.otOn && E.clipT < ERS.clipT && pk < 60e3 && v > (E.mode === 0 ? 64 : 77) && frac < (E.mode === 0 ? 0.98 : 0.5)) {
        const g = Math.min(P.regen * (E.mode === 0 ? 1 : 0.7), ERS.tMax * we); pk = -g; hv = g; E.clipT += dt;
      } else if (thr < 0.05 && brk < 0.05) {   // lift and coast: the rear only feels it on a straight at speed, never mid-corner
        const g = Math.min(P.regen, E.mode === 0 ? 220e3 : 120e3, ERS.tMax * we) * clamp(1 - Math.abs(c.steer) / 0.03, 0, 1) * clamp((v - 40) / 20, 0, 1); if (g > 1e3) { pk = -g; hv = g; } }
      else if (thr < 0.6 && brk < 0.05) hv = 90e3 * (1 - thr / 0.6);   // part throttle: the engine charges the battery
    }
    // braking: the rear brakes are blended with the MGU-K (brake-by-wire), so harvesting doesn't change the stop
    if (canH && brk > 0.05 && v > 8 && !c.out) hv = Math.max(hv, P.regen * clamp(brk * 3, 0, 1) * clamp((v - 8) / 22, 0, 1));
    if (hv > 0) { const e = Math.min(hv * dt, hCap - E.harv); E.harv += e; E.lapHarv += e; E.soc = Math.min(E.store, E.soc + e * P.kEff); }
    if (pk > 0) { const e = pk / P.kEff * dt; if (e > E.soc) { pk *= E.soc / e; E.soc = 0; } else E.soc -= e; E.dep += pk * dt; E.lapDep += pk * dt; }
    E.flow = pk > 0 ? pk : -hv; E.clip = pk < 0 && thr > 0.9;
    if (pk > 0) Te += pk / we * (slipping ? 0 : 1); else if (pk < 0) Te += pk / we;
    if (Te > 0 && (c.assist.tc || c.ai)) Te *= c.tcF;
    if (!c.out && !c.hold) c.fuel = Math.max(0, c.fuel - dt * 0.0208 * P.burn * Math.max(0.05, thr) * (erpm / (11500 * P.lim / 12000)));
    const Ta = Te * ratio * P.eff;
    // aerodynamics: downforce, drag, slipstream and dirty air, damage losses
    const u = c.u, q = u * u;
    const df = P.kl * q * (1 - 0.3 * D.floor) * c.dirty;
    // active aero: in Straight Mode both wings flatten, shedding drag and downforce; Corner Mode snaps back under braking
    c.smA += clamp((c.sm ? 1 : 0) - c.smA, -dt * 5, dt * 3);
    const AE = SERIES.aero;
    const dfF = df * P.dfF * (1 - 0.3 * (D.fwL + D.fwR)) * (1 - AE.front * c.smA), dfR = df * (1 - P.dfF) * (1 - 0.65 * D.rw) * (1 - AE.rear * c.smA);
    const drag = P.kd * (1 - 0.2 * D.rw) * c.draft * (1 - AE.drag * c.smA);
    // wheel loads: static, longitudinal and lateral transfer, downforce
    const dL = P.m * c.ax * P.h / P.L, dLf = P.m * c.ay * P.h * P.rsdF / P.tf, dLr = P.m * c.ay * P.h * (1 - P.rsdF) / P.tr;
    // Hills, in karting: the kart goes light over a crest and heavy in a dip, and gravity pulls it back down the slope (below)
    const hill = T.climbs && !c.test ? ground(c).slope : 0, press = T.climbs && !c.test ? clamp(1 + q * T.bend[c.idx] / G, 0.3, 1.6) : 1;
    const sF = P.m * G * P.b / P.L / 2 * press, sR = P.m * G * P.a / P.L / 2 * press, Fz = c.Fz;
    Fz[0] = Math.max(0, sF - dL / 2 + dfF / 2 - dLf); Fz[1] = Math.max(0, sF - dL / 2 + dfF / 2 + dLf);
    Fz[2] = Math.max(0, sR + dL / 2 + dfR / 2 - dLr); Fz[3] = Math.max(0, sR + dL / 2 + dfR / 2 + dLr);
    // steering: AI commands an angle; the steering help targets peak front slip and counter-steers for you
    let tgt;
    if (c.ai) tgt = I.steerRad;
    else if (c.assist.steer) {
      const bf = Math.atan2(c.v + P.a * c.r, Math.max(Math.abs(u), 1)), wgt = clamp((Math.abs(u) - 6) / 10, 0, 1);
      tgt = (1 - wgt) * I.steer * P.lock + wgt * (bf * Math.sign(u || 1) + I.steer * P.ap);
    } else tgt = I.steer * P.lock / (1 + q / 1500);
    tgt = clamp(tgt, -P.lock, P.lock);
    c.steer += clamp(tgt - c.steer, -3.2 * dt, 3.2 * dt);
    // On the racing surface all four tyres share the same grip. Only project
    // the contact patches close to the white line (wheel radius from CG < 3 m).
    const nearEdge = !c.test && Math.abs(c.lat) > W - 3, i = c.idx;
    const sinH = nearEdge ? Math.sin(c.h) : 0, cosH = nearEdge ? Math.cos(c.h) : 0;
    let Fx = 0, Fy = 0, Mz = 0, sf = 0, sr = 0;
    c.lockF = c.spinR = c.absAct = c.tcAct = false; c.surf = 0;
    let rearKap = -9;
    for (let k = 0; k < 4; k++) {
      const xk = WX[k], yk = WY[k], vxb = u - c.r * yk, vyb = c.v + c.r * xk;
      let smu = 1, rr = 0.012;
      if (nearEdge) {
        const ox = sinH * xk + cosH * yk, oz = cosH * xk - sinH * yk;
        const lat = c.lat + ox * T.lx[i] + oz * T.lz[i], al = Math.abs(lat);
        if (al > W) {
          let surf = 1;
          if (al <= W + 1.4) { smu = .95; rr = .02; }
          else if (T.runoff === 'asphalt' || T.runoff === 'street') { smu = .9; rr = .015; }
          else if (T.grav[i] === Math.sign(lat) && al < Math.min(W + 11, T.wall[i] - 1)) { smu = .38; rr = .3; surf = 3; }
          else { smu = .45; rr = .09; surf = 2; }
          if (surf > c.surf) c.surf = surf;
        }
      }
      if(c.water>0) {
        if(nearEdge&&smu<1)smu*=1-.24*c.water;
        rr+=c.water*.009;
      }
      c.scrape[k] = false;
      if (D.off[k]) { // corner dragging on the ground
        const sp = Math.hypot(vxb, vyb), f = 0.6 * Math.max(Fz[k], 600) / Math.max(sp, 0.6);
        const fx = -vxb * f, fy = -vyb * f; Fx += fx; Fy += fy; Mz += xk * fy - yk * fx; c.scrape[k] = sp > 2; c.w[k] = 0; continue;
      }
      const d = (k < 2 ? c.steer : 0) + toe[k] * D.susp[k], cd = Math.cos(d), sd = Math.sin(d);
      const vx = vxb * cd + vyb * sd, vy = -vxb * sd + vyb * cd;
      const muFz = P.mu * (c.pit ? c.pit.grip : 1) * (c.roadGrip ?? 1) * (k < 2 ? 1 : P.muR) * smu * Math.max(0.5, 1 - P.ls * (Fz[k] / P.Fz0 - 1)) * (1 - 0.25 * D.susp[k]) * Fz[k];
      const den = Math.max(Math.abs(vx), 4), sy = Math.atan(vy / den) / (k < 2 ? P.ap : P.apR);
      // wheel spin: drive, brake and tyre torque, integrated implicitly so it stays stable
      let Tw = 0, Iw = k < 2 ? P.IwF : P.IwR;
      if (k >= 2) {
        const other = D.off[5 - k] ? 0 : 1, share = other ? 0.5 : 1;
        Tw = Ta * share + (other ? (k === 2 ? -1 : 1) * P.lsd * (c.w[2] - c.w[3]) : 0);
        if (!slipping && c.shiftT <= 0) Iw += P.Ie * ratio * ratio * share;
      }
      const useAbs = c.assist.abs || c.ai;
      const Tb = brk * P.brakeT * (k < 2 ? P.bias : 1 - P.bias) / 2 * (useAbs ? c.ab[k] : 1);
      const w0 = c.w[k], f0 = longitudinal(muFz, (w0 * P.R - vx) / den, sy), f1 = longitudinal(muFz, ((w0 + 0.05) * P.R - vx) / den, sy);
      const kw = Math.max(0, (f1 - f0) / 0.05), rrT = rr * Fz[k] * P.R;
      const To = Tw - P.R * f0 - (Math.abs(w0) > 0.3 ? Math.sign(w0) * rrT : 0), dn = Iw + dt * P.R * kw;
      let w1;
      if (Math.abs(w0) < 0.3) w1 = Math.abs(To) <= Tb ? 0 : w0 + dt * (To - Math.sign(To) * Tb) / dn;
      else { w1 = w0 + dt * (To - Math.sign(w0) * Tb) / dn; if (Math.sign(w1) !== Math.sign(w0)) w1 = 0; }
      c.w[k] = w1; c.wa[k] += w1 * dt;
      const kap = (w1 * P.R - vx) / den, sx = kap / P.kp, slip = Math.hypot(sx, sy);
      const s = slip < 1e-9 ? 0 : slip, F = s ? muFz * shape(s) : 0;
      const tx = s ? F * sx / s : 0, ty = s ? -F * sy / s : 0;
      if (useAbs) { if (brk > 0.02 && kap < -P.kp * 1.05 && Math.abs(vx) > 2.5) { c.ab[k] = Math.max(0.1, c.ab[k] - dt * 30); c.absAct = true; } else c.ab[k] = Math.min(1, c.ab[k] + dt * 6); }
      if (k >= 2) rearKap = Math.max(rearKap, kap);
      const bx = tx * cd - ty * sd, by = tx * sd + ty * cd;
      Fx += bx; Fy += by; Mz += xk * by - yk * bx;
      c.sl[k] = s; if (k < 2) { sf = Math.max(sf, s); if (kap < -0.35) c.lockF = true; } else { sr = Math.max(sr, s); if (kap > 0.35) c.spinR = true; }
    }
    if (c.assist.tc || c.ai) {
      // TC reacts to wheel speed. On a wet, loaded rear axle a sudden demand
      // can use the available grip before the controller has pulled torque.
      const load = !KART && !c.ai && c.water>.04 && thr>.5 && u>8 ?
        Math.sqrt(smooth((c.water-.04)/.76))*smooth((thr-.5)/.42)*smooth((u-8)/12)*
        smooth((Math.abs(c.ay)-3)/10)*(1-.7*smooth((c.slipR-2.2)/1.7)) : 0;
      const slipLimit = P.kp*(1.1+load*.55);
      if (rearKap > slipLimit || (sr > 1.08+load*.63 && rearKap > P.kp*.25 && thr>.05)) {
        const response = 1-load*.8*(1-smooth((sr-2.45)/1.4));
        c.tcF = Math.max(.04, c.tcF*(1-dt*40*response)-dt*8*response);
        c.tcAct = thr>.05;
      } else c.tcF = Math.min(1, c.tcF+dt*(rearKap<P.kp*.8 && sr<.95 ? 4 : .5)*(1-.42*load));
    }
    c.slipF = sf; c.slipR = sr;
    Fx -= drag * u * Math.abs(u); Fy -= 1.6 * c.v * Math.abs(c.v);
    // Kart stability help (player only, with traction control and/or steering help on). A 145 kg kart on a 1 m wheelbase
    // with a rear-braked solid axle snaps into a fishtail far faster than anyone can catch on keys. Once the rear tyres are
    // past their peak, yaw beyond what the front wheels ask for is damped, as a karter's hands and hips would. Assists off: raw.
    if (KART && !c.ai && (c.assist.tc || c.assist.steer) && Math.abs(u) > 3) {
      const rMax = P.mu * G * 1.1 / Math.abs(u), ex = c.r - clamp(u * Math.tan(c.steer) / P.L, -rMax, rMax);
      const gate = clamp((sr - 0.4) / 0.5, 0, 1), k = (c.assist.tc ? 0.6 : 0) + (c.assist.steer ? 0.4 : 0);
      Mz -= k * gate * P.Iz * 25 * ex;
      if (gate > 0.5 && Math.abs(ex) > 0.3) c.tcAct = true;
    }
    const axn = Fx / P.m, ayn = Fy / P.m;
    // Lift on the way up and the kart slows, stop there without the brake and it rolls back down
    let gu = 0, gv = 0;
    if (hill) { const sn = Math.sin(c.h), cs = Math.cos(c.h), j = c.idx; gu = -G * hill * (sn * T.fx[j] + cs * T.fz[j]); gv = -G * hill * (cs * T.fx[j] - sn * T.fz[j]); }
    c.u += (axn + gu + c.v * c.r) * dt; c.v += (ayn + gv - c.u * c.r) * dt; c.r += Mz / P.Iz * dt;
    c.ax += (axn - c.ax) * Math.min(1, dt * 14); c.ay += (ayn - c.ay) * Math.min(1, dt * 14);
    if (Math.abs(c.u) < 0.3 && brk > 0.3 && thr < 0.1) { c.u *= 0.9; c.v *= 0.9; c.r *= 0.9; }
    c.h += c.r * dt;
    const sh = Math.sin(c.h), ch = Math.cos(c.h);
    c.vx = sh * c.u + ch * c.v; c.vz = ch * c.u - sh * c.v;
    c.x += c.vx * dt; c.z += c.vz * dt;
  }

  // ---------- Damage ----------
  const dmgF = (v, th, k) => v > th ? ((v - th) / k) ** 1.5 : 0;
  function wheelHit(c, k, v, base, R) {
    const D = c.dmg;
    D.susp[k] = Math.min(1, D.susp[k] + dmgF(v, 9, 13) - dmgF(base, 9, 13));
    if (!D.off[k] && (v > 23 || (D.susp[k] >= 1 && v > 15))) { D.off[k] = true; R.events.push({ type: 'part', car: c, part: 'w' + k, v }); }
  }
  function hurt(c, fx, ly, v, R) {
    if (!R.damage || c.gone) return;
    v *= R.damage;
    if (v < 3) return;
    const D = c.dmg, left = ly > 0, al = Math.abs(ly), before = D.fwL + D.fwR + D.rw;
    // one contact = one hit: repeated physics steps of the same touch only count if they hit harder
    const zone = fx > 1.5 * SZL ? 'f' : fx < -1.2 * SZL ? 'r' : 's', key = zone + (left ? 'L' : 'R'), hm = c.hm[key];
    let base = 0;
    if (hm && R.clock - hm.t < 0.4) { if (v <= hm.v) { hm.t = R.clock; return; } base = hm.v; }
    c.hm[key] = { t: R.clock, v };
    const inc = (th, k) => dmgF(v, th, k) - dmgF(base, th, k);
    if (zone === 'f') {
      if (al < 0.35 * SZ) { const d = inc(3, 16) * 0.7; D.fwL = Math.min(1, D.fwL + d); D.fwR = Math.min(1, D.fwR + d); }
      else if (left) D.fwL = Math.min(1, D.fwL + inc(3, 14)); else D.fwR = Math.min(1, D.fwR + inc(3, 14));
      if (al > 0.45 * SZ && fx < 2.4 * SZL) wheelHit(c, left ? 0 : 1, v, base, R);
      else if (v > 14) { wheelHit(c, left ? 0 : 1, v * 0.85, base * 0.85, R); wheelHit(c, left ? 1 : 0, v * 0.6, base * 0.6, R); }
    } else if (zone === 'r') {
      if (al < 0.55 * SZ || fx < -2.2 * SZL) D.rw = Math.min(1, D.rw + inc(4, 16));
      if (al > 0.45 * SZ && fx > -2.2 * SZL) wheelHit(c, left ? 2 : 3, v, base, R);
      else if (v > 14) { wheelHit(c, left ? 2 : 3, v * 0.8, base * 0.8, R); wheelHit(c, left ? 3 : 2, v * 0.55, base * 0.55, R); }
    } else {
      D.floor = Math.min(1, D.floor + inc(6, 30));
      if (v > 10) wheelHit(c, (fx > 0 ? 0 : 2) + (left ? 0 : 1), v * 0.6, base * 0.6, R);
    }
    for (const p of ['fwL', 'fwR', 'rw']) if (D[p] >= 1 && !D.lost[p]) { D.lost[p] = true; R.events.push({ type: 'part', car: c, part: p, v }); }
    if (c.player && D.fwL + D.fwR + D.rw > before + 0.05) R.events.push({ type: 'damage', car: c });
  }

  // ---------- Contacts ----------
  // contact shapes: three circles along the car (two for a kart) and the wall probes around its outline
  const CIRC = KART ? [0.42, -0.42] : [1.95, 0, -1.75], CR = KART ? 0.72 : 0.95, WALLPTS = KART
    ? [[0.95, 0.5], [0.95, -0.5], [0.55, 0.62], [0.55, -0.62], [-0.45, 0.7], [-0.45, -0.7], [-0.85, 0.6], [-0.85, -0.6]]
    : [[2.75, 0.95], [2.75, -0.95], [1.95, 1.0], [1.95, -1.0], [-1.65, 1.0], [-1.65, -1.0], [-2.55, 0.5], [-2.55, -0.5]];
  function collide(a, b, R) {
    const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 49) return;
    if (Math.abs(T.y[a.idx] - T.y[b.idx]) > 2) return;
    const sa = Math.sin(a.h), ca = Math.cos(a.h), sb = Math.sin(b.h), cb = Math.cos(b.h), Ia = a.P.Iz * 3, Ib = b.P.Iz * 3, ma = a.P.m, mb = b.P.m;
    for (const oa of CIRC) for (const ob of CIRC) {
      const ax = a.x + sa * oa, az = a.z + ca * oa, bx = b.x + sb * ob, bz = b.z + cb * ob;
      let nx = bx - ax, nz = bz - az; const d = Math.hypot(nx, nz); if (d >= 2 * CR || d < 1e-4) continue;
      nx /= d; nz /= d; const pen = (2 * CR - d) * 0.35;
      a.moved = b.moved = true;
      a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
      const cx = ax + nx * CR, cz = az + nz * CR, rax = cx - a.x, raz = cz - a.z, rbx = cx - b.x, rbz = cz - b.z;
      const vn = (b.vx + b.r * rbz - a.vx - a.r * raz) * nx + (b.vz - b.r * rbx - a.vz + a.r * rax) * nz;
      if (vn >= 0) continue;
      const cra = raz * nx - rax * nz, crb = rbz * nx - rbx * nz;
      const j = -(vn < -2 ? 1.15 : 1.0) * vn / (1 / ma + 1 / mb + cra * cra / Ia + crb * crb / Ib);
      a.vx -= j * nx / ma; a.vz -= j * nz / ma; a.r -= j * cra / Ia;
      b.vx += j * nx / mb; b.vz += j * nz / mb; b.r += j * crb / Ib;
      sync(a); sync(b);
      if (-vn > 2.5) noteContact(R, a, b, -vn, [rax * sa + raz * ca, rax * ca - raz * sa], [rbx * sb + rbz * cb, rbx * cb - rbz * sb]);
      hurt(a, rax * sa + raz * ca, rax * ca - raz * sa, -vn, R);
      hurt(b, rbx * sb + rbz * cb, rbx * cb - rbz * sb, -vn, R);
      if (KART) { const fa = rax * sa + raz * ca, fb = rbx * sb + rbz * cb; fairing(a, fa, rax * ca - raz * sa, fb, -vn, R, b); fairing(b, fb, rbx * cb - rbz * sb, fa, -vn, R, a); }
      if (-vn > 2.5) R.events.push({ type: 'hit', a, b, m: -vn, x: cx, z: cz });
    }
  }
  // Karting: a nose into another kart's rear pushes the front fairing back on its mounts. It cannot be refitted
  // on the move, and a kart that takes the flag with its fairing out of place is given a time penalty.
  function fairing(c, fx, ly, ofx, v, R, other) {
    // only a nose driven into the back of the kart ahead (its rear bumper), not side-by-side rubbing
    if (c.fairing || fx < 0.55 || ofx > -0.3 || Math.abs(ly) > 0.5 || v < 3.2 || R.mode !== 'race' || R.state !== 'run' || c.finished) return;
    c.fairing = true;
    if (R.rules.on) say(R, c, 'warn', 'Front fairing displaced', `Contact with ${other.name} · ${SERIES.fairing} s penalty at the finish`, other);
  }
  function wall(c, R) {
    // All wall probes lie within 3 m of the centre, in any orientation.
    const pit=T.pit, d=c.s>T.len/2?c.s-T.len:c.s;
    const barrier = !SERIES.noPits && d>=pit.limit && d<=pit.clear && pit.side*c.lat>0 ? pit.wall : T.wall[c.idx];
    if (Math.abs(c.lat)+3<barrier) return;
    const P = c.P, i = c.idx, lx = T.lx[i], lz = T.lz[i], sh = Math.sin(c.h), ch = Math.cos(c.h);
    for (const [pf, pl] of WALLPTS) {
      const ox = sh * pf + ch * pl, oz = ch * pf - sh * pl, lat = c.lat + ox * lx + oz * lz, pen = Math.abs(lat) - barrier;
      if (pen <= 0) continue;
      const sg = Math.sign(lat), nx = -lx * sg, nz = -lz * sg;
      c.x += nx * pen; c.z += nz * pen; c.lat -= sg * pen;
      const vpx = c.vx + c.r * oz, vpz = c.vz - c.r * ox, vn = vpx * nx + vpz * nz;
      if (vn >= 0) continue;
      const cr = oz * nx - ox * nz, j = -1.15 * vn / (1 / P.m + cr * cr / (P.Iz * 1.6));
      c.vx += j * nx / P.m; c.vz += j * nz / P.m; c.r += j * cr / (P.Iz * 1.6);
      const tx = -nz, tz = nx, vt = (c.vx + c.r * oz) * tx + (c.vz - c.r * ox) * tz, ct = oz * tx - ox * tz;
      const jt = -Math.sign(vt) * Math.min(0.3 * j, Math.abs(vt) / (1 / P.m + ct * ct / P.Iz));
      c.vx += jt * tx / P.m; c.vz += jt * tz / P.m; c.r += jt * ct / P.Iz;
      sync(c);
      hurt(c, pf, pl, -vn, R);
      if (-vn > 2.5) R.events.push({ type: 'hit', a: c, m: -vn, x: c.x + ox, z: c.z + oz });
    }
  }

  // ---------- AI driver ----------
  // Each driver has a character: how hard they attack, how they defend, how consistent they are,
  // and slightly different strengths on the brakes and in the corners.
  const newAI = (skill, seed) => {
    const hz = k => hash(seed * 3.17 + k * 11.3 + skill);
    return { skill, seed, off: 0, tOff: 0, pt: hz(0) * 0.1, react: 0.1 + hz(1) * 0.18, clutch: 1.4 + hz(2) * 0.5,
      aggr: 0.35 + hz(3) * 0.65, def: 0.3 + hz(4) * 0.7, cons: 0.7 + hz(5) * 0.3, brk: 0.99 + hz(6) * 0.03, cor: 0.988 + hz(7) * 0.024,
      mode: 'line', target: null, cover: -1, apex: -1, err: 1, startLane: null };
  };
  const wrapD = d => d > T.len / 2 ? d - T.len : d < -T.len / 2 ? d + T.len : d;
  // o is letting c by: giving a place back to the stewards' order, or moving over for a team order
  const lets = (o, c) => !!(o.gb && o.gb.cars.includes(c)) || !!(o.yld && o.yld.on && o.yld.to === c);
  // the car c has been told, or has agreed, to stay behind: not while that car is in trouble, in the pits or moving over
  const leader = c => { const o = c.mind; return o && !o.out && !o.gone && !o.pit?.phase && !o.hz && !(o.surf >= 2) && o.u > 12 * VS && !lets(o, c) ? o : null; };
  // choose where to be across the track a second from now: racing line vs traffic vs attacking or covering the inside
  function plan(c, cars, t) {
    const A = c.ai, { n, ds, off } = T, vp = c.wetMap || c.prof.vb, i = c.idx, lim = W - 1.3 * SZ, u = Math.max(c.u, 5), tau = 0.9;
    const j = (i + Math.max(4, Math.round((u * tau + 8 * VL) / ds))) % n, ap = T.nextApex[i], dA = ((ap - i + n) % n) * ds;
    const inside = T.side[ap], cornerSoon = dA < 230 * VL && vp[ap] < c.u - 6 * VS, straight = !cornerSoon && vp[j] > 80 * VS;
    const curLat = off[j] + A.off;
    let wl = dA < 70 * VL ? 1.0 : dA < 160 * VL ? 0.3 : 0.03;
    const st = c.lap < 1 ? t : c.rsT !== undefined ? t - c.rsT : 99, noPass = !!c.flag && c.flag !== 'green', held = leader(c);
    if (st < 7) wl *= 0.05;
    // who is around us
    let ahead = null, ga = 1e9, behind = null, gb = 1e9, overlap = false;
    const cars2 = [];
    for (const o of cars) {
      if (o === c || o.gone || o.pit?.phase) continue;
      const d = wrapD(o.s - c.s); if (d < -30 * VL || d > 80 * VL) continue;
      const g = d + (o.u - c.u) * tau, olat = clamp(o.lat + (o.vlat || 0) * 0.4, -W, W);
      cars2.push({ o, d, g, olat });
      if (d > 3 * VL && d < ga && Math.abs(o.lat - c.lat) < 7 * SZ) { ga = d; ahead = o; }
      if (d < -3 * VL && -d < gb) { gb = -d; behind = o; }
      if (Math.abs(d) < 6 * VL && Math.abs(o.lat - c.lat) < 3.6 * SZ) overlap = true;
    }
    A.stuckT = ahead && ga < 6 * VL + u * 0.6 ? (A.stuckT || 0) + 0.1 : Math.max(0, (A.stuckT || 0) - 0.3);
    const ag = Math.min(1, A.aggr + A.stuckT / 25 + (ahead && c.feud?.get(ahead) || 0) * 0.18);   // rivals get less room
    // attack: car ahead, corner coming -> dive down the inside and brake late, or go round the outside if the inside is shut
    const attacking = !noPass && ahead && ahead !== held && cornerSoon && ga < 8 * VL + u * 0.45 * ag && (c.u > ahead.u - 1.5 * VS || ga < 8 * VL);
    const atkSide = attacking ? (ahead.lat * inside > 1.6 * SZ ? -inside : inside) : 0;
    // defend: someone close behind and quicker, before the braking zone, one move per corner
    const threat = behind && gb < 4 * VL + u * 0.4 && (behind.u > c.u - 0.5 * VS || gb < 10 * VL);
    const defending = threat && cornerSoon && (dA > 70 * VL || A.cover === ap) && !c.yld && hash(c.id * 1.7 + ap * 0.37 + c.lap * 5.3) < A.def + (c.feud?.get(behind) || 0) * 0.15;
    if (attacking || defending) wl *= 0.12;
    if (straight && ahead && ga < 40 * VL) wl *= 0.3;
    let best = curLat, bc = 1e18;
    for (let lat = -lim; lat <= lim + 1e-6; lat += 0.5 * SZ) {
      let cost = wl * (lat - off[j]) ** 2 + (st < 6 ? 0.3 : 0.1) * (lat - curLat) ** 2;
      for (const q of cars2) {
        const x = Math.abs(lat - q.olat);
        if (q.g > -6.5 * VL && q.g < 7.5 * VL) { if (x < 2.8 * SZ) cost += 45 * (1 - x / (2.8 * SZ)) ** 2 + 4; }          // never drive into a car we'd be alongside
        else if (q.g >= 7.5 * VL && q.d < 70 * VL && x < 2.5 * SZ) {                                                // stuck behind
          const closing = clamp((c.u - q.o.u) / (4 * VS), 0, 1);
          // on a straight sit in the tow until close, then pull out; elsewhere get out of the dirty air if quicker
          const owed = lets(q.o, c), np = (noPass || q.o === held) && !owed;   // a car giving a place back may be passed
          const early = st < 6, pull = np ? false : early ? closing > 0.5 && q.d < 14 * VL : c.ers.otOn || closing > 0.25 ? q.d < 40 * VL : q.d < 14 * VL;
          const k = np ? -0.5 : straight ? (!pull ? -1.0 * Math.min(1, (c.u / (75 * VS)) ** 2) : 2 + 7 * A.aggr * Math.max(closing, 0.3)) : cornerSoon && closing > 0.3 ? 1 + 3 * A.aggr * closing : 0;
          cost += k * (1 - x / (2.5 * SZ));
        }
      }
      if (attacking) cost -= (2.5 + 2 * ag) * clamp(atkSide * lat / lim, -1, 1);
      if (defending) cost -= 2.6 * A.def * clamp(inside * lat / lim, -1, 1);
      if (cost < bc) { bc = cost; best = lat; }
    }
    // no swerving under braking unless it avoids a car
    if (c.in.brk > 0.35 && !overlap) best = curLat + clamp(best - curLat, -0.4 * SZ, 0.4 * SZ);
    A.tOff = best - off[j];
    A.mode = attacking ? 'attack' : defending ? 'defend' : ahead && ga < 25 * VL ? 'follow' : 'line';
    if (defending) A.cover = ap;
    if (ap !== A.apex) { // new corner: occasionally a small mistake (late on the brakes)
      A.apex = ap; A.err = hash(c.id * 7.7 + ap * 1.3 + c.lap * 3.1) < (1 - A.cons) * (A.pressured ? 0.8 : 0.3) ? 1.035 + 0.03 * hash(c.id + ap) : 1;
      if (A.cover !== ap) A.cover = -1;
    }
    A.target = ahead; A.ga = ga; A.cornerSoon = cornerSoon; A.attacking = attacking; A.ag = ag; A.pressured = !!(behind && gb < 4 * VL + u * 0.5);
    // energy: save it when low, spend it to attack or defend, and use Overtake on the straights when it is armed
    const E = c.ers, fr = E.soc / E.store, close = ahead && ga < 70;
    E.mode = c.osq ? 2 : fr < 0.05 ? 0 : (attacking || (close && straight) || A.pressured) && fr > 0.25 ? 2 : 1;
    E.otOn = E.otArm && !!ahead && ga < 90 && (straight || attacking) && fr > 0.03;
    E.boost = !E.otArm && A.pressured && straight && fr > 0.4 && A.def > 0.5;
  }
  // The speed map's braking pass keeps a safety margin; measured solo, every formula car could brake about 4-5% later
  // with no extra mistakes on every circuit (about 0.5-1.2% a lap, most at Marina Bae). Not on the bunched opening lap, when
  // attacking (that has its own late-braking margin) or with a car close ahead, where it only causes pile-ups. Karts, rear brakes only, could not.
  const AIBRK = KART ? 1 : 1.045;
  // F2 and F3. In F1 the leaders also have the best cars, worth about 1.6% a lap over a midfield team. In a spec series every
  // car is the same, so a front-runner has to find that much by driving better, or anyone at home in a midfield F1 car wins by
  // seconds. The car has no extra grip: they brake later (look, brake), carry the braking speed only up to the turn-in and not
  // through the corner (trail), and steer for the slip angle the front tyres need, as the player's steering help does.
  // corner and stop are the most the car can do anywhere; faster than that, they run off the road (tests/junior_pace_test.js).
  const SHARP = JR ? { look: 0.2, brake: 0.4, up: 1.012, late: 1.06, corner: 1.04, stop: 1.11, trail: 0.12 } : null;
  function aiDrive(c, cars, t, dt, blk, bg, push) {
    const A = c.ai, I = c.in, { n, ds, off, px, pz, lx, lz } = T, vp = c.wetMap || c.prof.vb, i = c.idx, lim = W - 1.2 * SZ, D = c.dmg;
    if (c.out) {
      // a car that is out pulls off the racing surface before it stops, if it still can
      I.thr = 0;
      if (Math.abs(c.u) < 3 || Math.abs(c.lat) > W + 2.5 * SZ) { I.brk = 1; I.steerRad = 0; return; }
      I.brk = c.u > 15 * VS ? 0.35 : 0.12;
      const lt = Math.sign(c.lat || 1) * Math.min(W + 4 * SZ, T.wall[i] - 2 * SZ), j = (i + Math.max(2, Math.round((7 * VL + c.u * 0.6) / ds))) % n;
      const dx = px[j] + lx[j] * lt - c.x, dz = pz[j] + lz[j] * lt - c.z, sh = Math.sin(c.h), ch = Math.cos(c.h);
      const al = Math.atan2(dx * ch - dz * sh, Math.max(dx * sh + dz * ch, 0.5));
      I.steerRad = clamp(Math.atan(2 * c.P.L * Math.sin(al) / Math.hypot(dx, dz)), -0.25, 0.25);
      return;
    }
    A.pt -= dt; if (A.pt <= 0 && !c.roll) { A.pt = 0.1; plan(c, cars, t); }
    if (c.roll) A.tOff = c.roll.lat - off[i];
    const look = Math.max(3, Math.round((c.u * (SHARP ? SHARP.look : T.def.look || 0.45) + 4 * VL) / ds));
    let vt = 1e9; for (let q = 0; q <= look; q++) { const v = vp[(i + q) % n]; if (v < vt) vt = v; }
    const braking = vt < c.u - VS, inCorner = vp[i] < 70 * VS || braking;
    const hurtF = 1 - 0.07 * (D.fwL + D.fwR) - 0.1 * D.rw - 0.05 * D.floor - 0.04 * (D.susp[0] + D.susp[1] + D.susp[2] + D.susp[3]);
    const form = 1 + (hash(c.id * 13.1 + Math.max(0, c.lap) * 7.3) - 0.5) * 0.014 * (2 - A.cons);
    if (c.gb) vt *= 0.86;
    else if (c.yld?.on) vt = Math.min(vt * c.yld.ease, c.yld.cap || 1e9);
    const care = A.attacking || c.lap < 2 || t - (c.rsT ?? -99) < 40 || (blk && bg < 30 * VL), dive = A.attacking ? 1 + 0.035 * (A.ag || A.aggr) : 1;
    let limit = 0;
    if (SHARP && !c.wetMap) {
      const s = A.skill * SHARP.up, kc = Math.min(SHARP.corner, s * A.cor), kb = Math.min(SHARP.stop, s * A.brk * (care ? 1 : SHARP.late) * dive) * A.err;
      const { vb, vc } = c.prof; limit = 1e9;
      for (let q = 0; q <= look; q++) { const z = (i + q) % n, v = vb[z] * (kc + (kb - kc) * clamp((1 - vb[z] / vc[z]) / SHARP.trail, 0, 1)); if (v < limit) limit = v; }
    }
    if (limit) vt = limit;
    vt *= (limit ? 1 : A.skill) * hurtF * form * (limit ? 1 : braking ? A.brk * A.err * (care ? 1 : AIBRK) * dive : A.cor) * (1 + 0.005 * Math.sin(t * 0.13 + A.seed * 7.1)) * (c.lap < 1 || t - (c.rsT ?? -99) < 8 ? 0.96 : 1);
    if(c.wetMap){
      // No extra adhesion. Raincraft affects the driver's margin, not the car.
      const wet=clamp(c.water*3.2,0,1);
      const pace=A.skill*c.wetPace;
      // Keep aggressive difficulty settings competitive without planning for
      // more grip than a wet street circuit can supply.
      const excess=Math.max(0,pace-(T.runoff==='street'?.985:.998));
      vt*=1+(c.wetPace-1-excess*.76)*wet;
      if(braking&&c.lap>=2&&!A.attacking&&t-(c.rsT??-99)>=40&&!(blk&&bg<30*VL))vt/=1+(AIBRK-1)*wet*.7;
      if(c.water>.08&&c.lat!==off[i])vt*=1-.036*wet*clamp(Math.abs(c.lat-off[i])/3,0,1);
    } else if (c.pit) {
      const grip=c.pit.grip;
      // Back off sooner on worn tyres, but don't exceed the car's straight-line speed.
      // Leave a margin for dirty air and side-by-side approaches on fresh softs.
      if (braking || vp[i]<78 * VS) vt *= 1 + (grip-1)*(grip<1 ? .78 : .33);
      else if (grip<.94) vt *= 1+(grip-.94)*.22;
    }
    if (inCorner) vt *= (1 - (vp[i] < 70 * VS ? Math.min(0.06, Math.abs(c.lat - off[i]) * 0.008 / SZ) : 0)) * Math.sqrt(0.6 + 0.4 * c.dirty);
    // car directly ahead in our lane: match its speed rather than run into it
    if (c.roll) vt = c.roll.v;
    else if (blk) vt = Math.min(vt, blk.u + Math.min(0, blk.ax) * 0.12 + Math.max(-3 * VS, bg - 7.5 * VL) * (vp[i] > 80 * VS && !braking ? 0.9 : 0.36));
    // flags: lift through a yellow, slow right down under a red, queue behind the safety car (or the car ahead in the train)
    const fl = c.flag;
    if (fl === 'yellow') vt *= 0.93; else if (fl === 'dyellow') vt *= 0.7;
    // keep station on the car ahead: brake in good time when closing on it, then hold the gap
    const keep = (q, want) => { const ex = q.gap - want; return ex > 0 ? Math.sqrt(q.u * q.u + 2 * 7 * VS * ex) : q.u + Math.max(-4 * VS, ex * 0.5); };
    if ((fl === 'yellow' || fl === 'dyellow') && c.queue && c.queue.gap < 50 * VL) vt = Math.min(vt, keep(c.queue, 12 * VL));
    else if (fl === 'red') vt = Math.min(vt, 22 * VS);
    else if (fl === 'sc' && c.queue) vt = Math.min(vt * 0.85, keep(c.queue, 16 * VL));
    else if (c.mind && leader(c)) { const gap = wrapD(c.mind.s - c.s); if (gap > 0 && gap < 60 * VL) vt = Math.min(vt, keep({ u: c.mind.u, gap }, 10 * VL)); }   // team orders: lift in the tow
    A.off += clamp(A.tOff + push * 0.6 - A.off, -3.5 * SZ * dt, 3.5 * SZ * dt);
    const Ld = 7 * VL + c.u * 0.34, j = (i + Math.max(2, Math.round(Ld / ds))) % n;
    const lt = clamp(off[j] + A.off, -lim, lim);
    const dx = px[j] + lx[j] * lt - c.x, dz = pz[j] + lz[j] * lt - c.z, sh = Math.sin(c.h), ch = Math.cos(c.h);
    const fw = dx * sh + dz * ch, lf = dx * ch - dz * sh, al = Math.atan2(lf, Math.max(fw, 0.5)), dd = Math.hypot(dx, dz);
    const rd = c.u * 2 * Math.sin(al) / dd;
    I.steerRad = Math.atan(2 * c.P.L * Math.sin(al) / dd) + (rd - c.r) * 0.06 + Math.atan2(c.v, Math.max(c.u, 3)) * 0.5;
    if (SHARP && c.u > 6) {
      const x = clamp((rd + (rd - c.r) * 0.6) * c.u * GRIPK / (grip(c.u, c.P) * (c.pit ? c.pit.grip : 1) * (c.roadGrip ?? 1)), -1, 1);
      const slip = 0.55 * x / (1 - 0.45 * Math.abs(x)) * c.P.ap, at = Math.atan2(c.v + c.P.a * c.r, c.u);
      I.steerRad += (at + slip - I.steerRad) * clamp((c.u - 6) / 10, 0, 1);
    }
    const e = vt - c.u;
    if (e > 0.5 * VS) { I.thr = Math.min(1, 0.35 + e * 0.3 / VS); I.brk = 0; }
    else if (e > -0.7 * VS) { I.thr = 0.15; I.brk = 0; }
    else { I.thr = 0; I.brk = Math.min(KART ? KBRAKE : 1, -e / VS * (blk && bg < 25 * VL ? 0.4 : SHARP ? SHARP.brake : 0.22)); }
  }

  // ---------- Stewards: track limits, corner cuts and collisions, judged for every car ----------
  const CARLEN = 5.4 * SZL;
  const turnOf = i => { let best = 0, bd = 1e9; T.apexes.forEach((a, k) => { let d = Math.abs(a - i); d = Math.min(d, T.n - d); if (d < bd) { bd = d; best = k; } }); return bd < 70 ? 'Turn ' + (best + 1) : 'the straight'; };
  // Penalties are F1's tiers (5 s, 10 s) scaled to the race length: a 10 s penalty decides a 55-lap race by a place or two,
  // so a 5-lap race gets 4 s for the same offence and a 2-lap sprint 2 s. Fewer track-limits warnings in short races.
  function rulesFor(o) {
    const laps = o.laps || 3, level = o.stewards === undefined ? 1 : o.stewards, strict = level === 2;
    const k = clamp(0.1 + laps * 0.05, 0.2, 1), sec = x => Math.max(1, Math.round(x * k));
    return { on: level > 0, warnings: Math.max(1, (laps <= 2 ? 1 : laps <= 4 ? 2 : 3) - (strict ? 1 : 0)), limitsPen: sec(5), cutPen: sec(5), colMinor: sec(5), colMajor: sec(10),
      giveBack: 12, cutGain: strict ? 0.35 : 0.5, warnGain: strict ? 0.08 : 0.15, blameMin: strict ? 0.4 : 0.45 };
  }
  const dmgSum = c => { const D = c.dmg; return D.fwL + D.fwR + D.rw + D.floor + D.susp.reduce((x, y) => x + y, 0) + D.off.filter(Boolean).length * 2; };
  function say(R, c, level, text, sub, other) { R.events.push({ type: 'steward', level, car: c, other, text, sub }); }
  function penalise(R, c, sec, reason, other) { c.pen.time += sec; c.pen.list.push({ sec, reason }); say(R, c, 'pen', `${sec} second time penalty`, reason, other); }
  // all four wheels past the white line and kerb on the same side
  function offAll(c) {
    if (Math.abs(c.lat) < W - 3) return 0;
    const i = c.idx, sh = Math.sin(c.h), ch = Math.cos(c.h), lim = W + (T.kerb[i] ? 1.5 : 0.3), WX = c.P.WX; let side = 0;
    for (let k = 0; k < 4; k++) {
      const ox = sh * WX[k] + ch * WY[k], oz = ch * WX[k] - sh * WY[k], lat = c.lat + ox * T.lx[i] + oz * T.lz[i];
      if (Math.abs(lat) - 0.2 <= lim) return 0; const sg = Math.sign(lat); if (side && sg !== side) return 0; side = sg;
    }
    return side;
  }
  function strike(R, c, turn) {
    const p = c.pen, lim = R.rules.warnings; p.warn++;
    if (p.warn > lim) { p.warn = 0; penalise(R, c, R.rules.limitsPen, `Repeatedly leaving the track (${turn})`); }
    else say(R, c, 'warn', `Track limits warning ${p.warn} of ${lim}`, p.warn === lim ? `${turn} · black and white flag, next time is a penalty` : `${turn} · lap time deleted`);
  }
  // after a car rejoins: did it gain time or places by being off the track?
  function judgeExcursion(c, R) {
    const e = c.exc, tAct = R.t - e.t0, dist = total(c) - e.tot0;
    if (dist < 5 || dist > 900 || c.reset) return;
    let tRef = 0; for (let i = e.i0; i !== c.idx; i = (i + 1) % T.n) tRef += T.ds / Math.max(6, c.prof.vp[i] * c.paceR);
    const gain = tRef - tAct, turn = turnOf(e.i0);
    if (R.mode !== 'race') { if (gain > R.rules.warnGain || c.u >= e.u0 * 0.8) { c.lapInv = true; if (c.player) say(R, c, 'info', 'Lap time deleted', `Track limits at ${turn}`); } return; }
    const passed = e.ahead.filter(o => !o.out && !o.gone && total(o) < total(c));
    if (passed.length) { c.lapInv = true; c.gb = { cars: passed, until: R.t + R.rules.giveBack, turn }; say(R, c, 'give', `Give the place back to ${passed.map(o => o.name).join(' and ')}`, `Gained by leaving the track at ${turn}`, passed[0]); return; }
    if (gain >= R.rules.cutGain) { c.lapInv = true; penalise(R, c, R.rules.cutPen, `Cut ${turn} and gained ${gain.toFixed(1)} s`); return; }
    const kept = c.u >= e.u0 * 0.8 && e.maxOff < 7 && tAct < 4;   // ran wide but kept the speed: a track-limits strike
    if (gain >= R.rules.warnGain || (kept && turn !== 'the straight')) { c.lapInv = true; strike(R, c, turn); }
  }
  function snap(c, R, ago) {
    const h = c.hist; let e = h[0];
    for (let k = h.length - 1; k >= 0; k--) if (h[k].t <= R.t - ago) { e = h[k]; break; }
    const offRecent = h.some(x => x.t >= R.t - 1.8 && x.t <= R.t - 0.15 && x.surf >= 2);
    return Object.assign({}, e || { u: c.u, lat: c.lat, vlat: 0, brk: 0, beta: 0, r: 0, surf: 0, idx: c.idx, wrong: 0 }, { offRecent });
  }
  const zoneOf = l => l[0] > 1.5 * SZL ? 'f' : l[0] < -1.2 * SZL ? 'r' : 's';
  // The car in front slowed: was that the braking the corner asks for, or sudden (a spin, a moment off, a hit, a brake test,
  // traffic)? If sudden, could the car behind have stopped or steered round it, allowing a racing driver's reaction time,
  // and did it try? Worked out from the last couple of seconds of both cars' history at the moment of contact.
  function rearCheck(f, v, R) {
    const hf = f.hist, hv = v.hist, n = hv.length;
    const out = { sudden: false, avoidable: true, took: false, brakeTest: false, lostCtl: false };
    if (n < 4 || hf.length < 4) return out;
    const dec = j => (hv[j - 1].u - hv[j].u) / Math.max(0.05, hv[j].t - hv[j - 1].t);
    const ctl = e => Math.abs(e.beta) > 0.22 || Math.abs(e.r) > 1.3 || e.surf >= 2 || e.wrong > 0.3;
    const odd = j => ctl(hv[j]) || (dec(j) > 3.5 * VS && v.prof.vb[hv[j].idx] > hv[j].u + 6 * VS);
    // walk back from the contact through the run of sudden samples (one quiet sample allowed)
    let tb = -1, miss = 0;
    for (let j = n - 1; j >= 1 && hv[j].t > R.t - 2.5; j--) {
      if (odd(j)) { tb = j; miss = 0; } else if (tb < 0 ? hv[j].t < R.t - 0.6 : ++miss > 1) break;
    }
    if (tb < 0) return out;
    const e0 = hv[tb - 1], t0 = e0.t;
    let f0 = hf[0]; for (const e of hf) if (e.t <= t0) f0 = e;
    out.sudden = true;
    out.lostCtl = hv.slice(tb).some(ctl);
    out.brakeTest = !out.lostCtl && hv.slice(tb).some(e => e.brk > 0.6) && !e0.traffic && !v.dmg.off.some(Boolean) && (v.lastHit?.t ?? -9) < t0 - 1;
    // could it stop? Follower holds its speed for a reaction time, then brakes at what its grip allows; the lead slows as it did
    const road=f.roadGrip??1;
    const react = 0.3, Pf = f.P, aF = vv => (KART ? 0.55 : 0.85) * (grip(vv, Pf) * road * 0.92 + Pf.kd * vv * vv / Pf.m);
    const lead = tt => { if (tt >= R.t) return Math.max(0, v.u - Math.max(0, dec(n - 1)) * (tt - R.t)); let k = tb; while (k < n - 1 && hv[k].t < tt) k++; return hv[k].u; };
    let gap = Math.max(0, e0.tot - f0.tot - CARLEN), uf = f0.u, stop = false;
    for (let tt = t0, step = 0.02; tt < t0 + 5; tt += step) {
      const ul = lead(tt);
      if (tt > t0 + react) uf = Math.max(0, uf - aF(uf) * step);
      if (uf <= ul) { stop = true; break; }
      gap -= (uf - ul) * step; if (gap <= 0) break;
    }
    // could it steer round? Room beside the car in front, on the track, with nobody there, and the time to move across
    const avail = R.t - t0, wd = 2 * CR * (KART ? 1.4 : 1.05);
    let steer = false;
    for (const sd of [-1, 1]) {
      const tgt = e0.lat + sd * wd, need = Math.abs(tgt - f0.lat);
      if (Math.abs(tgt) > W - 0.6 * SZ) continue;
      if (R.cars.some(o => o !== f && o !== v && !o.gone && Math.abs(total(o) - f0.tot) < CARLEN * 2 && Math.abs(o.lat - tgt) < wd)) continue;
      if (avail > react + Math.sqrt(2 * need / (0.6 * road * grip(Math.max(10, f0.u), Pf))) + 0.1) steer = true;
    }
    out.avoidable = stop || steer;
    // avoiding action: hard on the brakes, or a clear move sideways, after the reaction time
    const later = hf.filter(e => e.t > t0 + 0.15);
    out.took = later.some(e => e.brk > 0.5) || later.some(e => Math.abs(e.lat - f0.lat) > 0.8 * SZ);
    return out;
  }
  function noteContact(R, a, b, vn, la, lb) {
    if (R.mode !== 'race' || R.state !== 'run' || !R.rules.on || a.out || b.out) return;
    const key = Math.min(a.id, b.id) + '-' + Math.max(a.id, b.id);
    let inc = R.incs.find(x => x.key === key && (x.stage === 0 || R.t - x.last < 5));
    if (inc && inc.stage > 0) { if (inc.stage === 1) { inc.last = R.t; inc.vn = Math.max(inc.vn, vn); } return; }   // same crash still settling
    const traffic = c => R.cars.some(o => o !== a && o !== b && !o.gone && total(o) - total(c) > 0 && total(o) - total(c) < 30 && Math.abs(o.lat - c.lat) < 3);
    if (!inc) {
      // knocked: hit by a third car in the moments before; pushed: shoved from behind into this one
      const knock = (c, o) => c.lastHit && c.lastHit.o !== o && c.lastHit.t > R.t - 1.5, pushed = (c, o) => knock(c, o) && c.lastHit.rear && c.lastHit.t > R.t - 1.2;
      inc = { key, a, b, t0: R.t, last: R.t, vn, la, lb, sa: Object.assign(snap(a, R, 0.35), { traffic: traffic(a) }), sb: Object.assign(snap(b, R, 0.35), { traffic: traffic(b) }), dA: dmgSum(a), dB: dmgSum(b), totA: total(a), totB: total(b), mbA: 0, mbB: 0, offA: false, offB: false, stage: 0, idx: a.idx,
        knockA: knock(a, b), knockB: knock(b, a), pushA: pushed(a, b), pushB: pushed(b, a) };
      const zA = zoneOf(la), zB = zoneOf(lb);
      if ((zA === 'f' && zB === 'r') || (zB === 'f' && zA === 'r')) { const f = zA === 'f' ? a : b; inc.rear = rearCheck(f, f === a ? b : a, R); }
      R.incs.push(inc);
    }
    inc.last = R.t; inc.vn = Math.max(inc.vn, vn);
    a.lastHit = { t: R.t, o: b, rear: zoneOf(la) === 'r' }; b.lastHit = { t: R.t, o: a, rear: zoneOf(lb) === 'r' };
  }
  // who caused it? weigh the evidence from just before the contact
  function decide(R, inc) {
    const { a, b } = inc, ru = R.rules;
    let A = 0, B = 0; const why = { a: '', b: '' };
    const add = (c, v, reason) => { if (c === a) { A += v; if (v > 0.25 && !why.a) why.a = reason; } else { B += v; if (v > 0.25 && !why.b) why.b = reason; } };
    const sn = c => c === a ? inc.sa : inc.sb, knocked = c => c === a ? inc.knockA : inc.knockB;
    const ahead = inc.totB > inc.totA ? b : a, behind = ahead === a ? b : a;
    const overlap = clamp(1 - Math.abs(inc.totB - inc.totA) / CARLEN, 0, 1);
    const zA = zoneOf(inc.la), zB = zoneOf(inc.lb);
    let hitCar = null, note = '';
    if (((zA === 'f' && zB === 'r') || (zB === 'f' && zA === 'r')) && overlap < 0.6) {
      // nose into gearbox: the car behind keeps its distance, unless the one in front slowed suddenly and it had no way out
      const hitter = zA === 'f' ? a : b, hit = hitter === a ? b : a, sh = sn(hitter), sv = sn(hit), closing = sh.u - sv.u, rc = inc.rear || {};
      hitCar = hit;
      if (hitter === a ? inc.pushA : inc.pushB) note = `${hitter.name} was pushed into ${hit.name}`;
      else if (rc.brakeTest && sv.surf < 2) add(hit, 0.9, `Braked unnecessarily in front of ${hitter.name}`);
      else if (sv.offRecent) { /* rejoined in front of it: judged below */ }
      else if (!rc.sudden) add(hitter, 0.55 + 0.35 * clamp(closing / (8 * VS), 0, 1) - (rc.took ? 0.15 : 0), `Ran into the back of ${hit.name}`);
      else if (!rc.avoidable) note = `${hit.name} slowed suddenly, ${hitter.name} could not avoid it`;
      else add(hitter, (rc.took ? 0.3 : 0.5) + 0.25 * clamp(closing / (8 * VS), 0, 1), rc.took ? `Could not stop in time behind ${hit.name}` : `Did not avoid ${hit.name}`);
    } else {
      // side by side: who moved across into the other's space; less blame if squeezed by a third car on the other side
      const toward = (c, o) => sn(c).vlat * Math.sign(sn(o).lat - sn(c).lat);
      const squeezed = (c, o) => R.cars.some(x => x !== c && x !== o && !x.gone && !x.out && Math.abs(total(x) - total(c)) < CARLEN && Math.sign(x.lat - c.lat) === -Math.sign(o.lat - c.lat) && Math.abs(x.lat - c.lat) < 2.8 * SZ);
      const d = toward(a, b) - toward(b, a);
      if (d > 0.6) add(a, clamp(d / 3, 0, 0.8) * (squeezed(a, b) ? 0.5 : 1), overlap > 0.4 ? `Did not leave room for ${b.name}` : `Moved across into ${b.name}`);
      if (d < -0.6) add(b, clamp(-d / 3, 0, 0.8) * (squeezed(b, a) ? 0.5 : 1), overlap > 0.4 ? `Did not leave room for ${a.name}` : `Moved across into ${a.name}`);
      const sb = sn(behind), sa = sn(ahead);
      if (overlap < 0.35 && sb.u - sa.u > 4 * VS && behind.prof.vb[sb.idx] < sb.u - 4 * VS) add(behind, 0.5, `Dived in too late on ${ahead.name}`);
    }
    for (const c of [a, b]) {
      const sc = sn(c), o = c === a ? b : a;
      // a car that spins on its own in front and is hit is not to blame for that; nor is one knocked into a spin by a third car
      if ((Math.abs(sc.beta) > 0.22 || Math.abs(sc.r) > 1.3) && c !== hitCar && !knocked(c)) add(c, 0.6, `Lost control and collected ${o.name}`);
      if (sc.offRecent && !sn(o).offRecent) add(c, 0.6, 'Rejoined the track unsafely');
      if (sc.wrong > 0.3) add(c, 0.9, 'Driving the wrong way');
    }
    const lap1 = Math.min(a.lap, b.lap) <= 1 || R.t - (R.restart ? R.goT : -99) < 25 ? 0.15 : 0, diff = A - B, turn = turnOf(inc.idx), who = `${a.name} and ${b.name}`;
    const nfa = sub => { if (inc.announced) say(R, a.player ? a : b, 'nfa', 'No further action', sub, a.player ? b : a); };
    const file = (by, on, x) => R.clashes.push({ by: by.driver?.id, on: on.driver?.id, ...x });
    if (Math.max(A, B) < ru.blameMin + lap1 || Math.abs(diff) < 0.3 + lap1) { const hurt = dmgSum(a) - inc.dA + dmgSum(b) - inc.dB; if (inc.vn > 4 * VS || hurt > 0.3 || a.out || b.out) file(a, b, { even: true, out: a.out || b.out, v: inc.vn / VS + hurt * 8 }); return nfa(`${turn}: ${note || who + ', racing incident'}`); }
    const f = diff > 0 ? a : b, v = f === a ? b : a, reason = (f === a ? why.a : why.b) || `Caused a collision with ${v.name}`, margin = Math.abs(diff);
    const dv = dmgSum(v) - (v === a ? inc.dA : inc.dB), spun = (v === a ? inc.mbA : inc.mbB) > 0.6, off = v === a ? inc.offA : inc.offB;
    const gained = (v === a ? inc.totA > inc.totB : inc.totB > inc.totA) && total(f) > total(v);
    const major = dv > 0.5 || v.dmg.off.some(Boolean) || spun || off || v.out;
    if (!major && !gained && dv < 0.15 && inc.vn < 5 * VS) return nfa(`${turn}: minor contact between ${who}`);
    file(f, v, { out: !!v.out, major, v: inc.vn / VS + dv * 8 + (gained ? 3 : 0) });
    // the size of the penalty follows the consequence and how clear-cut the blame is
    const sec = v.out || (major && margin >= 0.6) ? ru.colMajor : major || gained ? ru.colMinor : 0;
    // one crash, one penalty: a second car collected in the same accident adds nothing
    const same = f.pen.colT !== undefined && Math.abs(inc.t0 - f.pen.colT) < 4, had = same ? f.pen.colSec : 0;
    if (same && sec <= had) return nfa(`${turn}: ${f.name} already penalised for this accident`);
    f.pen.colT = inc.t0; f.pen.colSec = sec;
    if (sec) penalise(R, f, sec - had, `${reason} (${turn})`, v);
    else { f.pen.cwarn++; if (f.pen.cwarn > 1) { f.pen.cwarn = 0; penalise(R, f, ru.colMinor, `${reason} (${turn}), second warning`, v); } else say(R, f, 'warn', 'Warning for contact', `${reason} (${turn})`, v); }
  }
  function stewardTick(c, R, dt) {
    if (R.state !== 'run' || R.mode === 'attract' || !R.rules.on || c.out || c.finished || c.gone) { c.exc = null; return; }
    const side = offAll(c);
    if (!side && c.surf === 0 && R.t > 4 && Math.abs(c.u) > 5) c.paceR += (clamp(c.u / Math.max(5, c.prof.vp[c.idx]), 0.6, 1.08) - c.paceR) * dt / 8;
    c.histT -= dt;
    if (c.histT <= 0) { c.histT = 0.1; c.hist.push({ t: R.t, u: c.u, lat: c.lat, vlat: c.vlat || 0, brk: c.in.brk, beta: Math.atan2(c.v, Math.max(Math.abs(c.u), 3)), r: c.r, surf: c.surf, idx: c.idx, wrong: c.wrong, tot: total(c), traffic: R.cars.some(o => { const d = total(o) - total(c); return o !== c && !o.gone && d > 0 && Math.abs(o.lat - c.lat) < 2.5 * SZ && (d < 30 * VL || (o.u < c.u - 5 * VS && d < 20 * VL + c.u * c.u / 25)); }) }); if (c.hist.length > 30) c.hist.shift(); }
    if (side) {
      if (!c.exc) c.exc = { t0: R.t, tot0: total(c), i0: c.idx, u0: Math.abs(c.u), side, quiet: 0, maxOff: 0, ahead: R.cars.filter(o => o !== c && !o.out && !o.gone && total(o) > total(c) && total(o) - total(c) < 150) };
      c.exc.quiet = 0; c.exc.maxOff = Math.max(c.exc.maxOff, Math.abs(c.lat) - W);
    } else if (c.exc) { c.exc.quiet += dt; if (c.exc.quiet > 0.4) { judgeExcursion(c, R); c.exc = null; } }
    c.reset = false;
    if (R.mode === 'race') flagRules(c, R, dt);
    const g = c.gb;
    if (g) {
      if (g.cars.every(o => o.out || o.gone || total(o) - total(c) > 2)) { c.gave = { cars: g.cars, t: R.t }; c.gb = null; say(R, c, 'ok', 'Position given back', 'No further action'); }
      else if (R.t > g.until) { c.gb = null; penalise(R, c, g.why ? R.rules.colMinor : R.rules.cutPen, g.why ? `Overtook ${g.why} (${g.turn})` : `Gained a position by leaving the track at ${g.turn}`); }
    }
  }
  function flagRules(c, R, dt) {
    const ban = c.flag && c.flag !== 'green' && c.flag !== 'red';
    if (!ban || c.hz) { c.yAhead = null; c.scPass = 0; c.banT = 0; return; }
    if (c.histT !== 0.1) return;   // check ten times a second, with the history
    if (!c.banT) c.banT = R.t;
    const me = total(c), why = c.flag === 'sc' ? 'under the safety car' : 'under yellow flags';
    // a move already under way as the flag came out is allowed to finish
    if (c.yAhead && R.t - c.banT > 1.5) for (const o of c.yAhead) {
      if (o.out || o.gone || o.finished || o.pit?.phase || o.hz || total(o) > me - 1) continue;
      if (lets(o, c) || (o.gave && o.gave.cars.includes(c) && R.t - o.gave.t < 3)) continue;   // being given a place back
      if (c.gb) { if (!c.gb.cars.includes(o)) c.gb.cars.push(o); continue; }
      const turn = turnOf(c.idx);
      c.gb = { cars: [o], until: R.t + R.rules.giveBack, turn, why };
      say(R, c, 'give', `Give the place back to ${o.name}`, `Overtook ${why} at ${turn}`, o);
    }
    c.yAhead = R.cars.filter(o => { const d = total(o) - me; return o !== c && !o.gone && !o.out && !o.finished && !o.pit?.phase && !o.hz && d > -1 && d < 40 * VL; });   // ahead or alongside
    const sc = R.fl.sc;
    if (c.flag === 'sc' && sc && sc.phase !== 'gone' && me > sc.tot + 2) {
      if (!c.scPass) say(R, c, 'warn', 'Drop back behind the safety car', 'Overtaking the safety car is not allowed');
      c.scPass = (c.scPass || 0) + 0.1;
      if (c.scPass > 5 && c.scPass < 5.15) penalise(R, c, R.rules.colMajor, 'Overtook the safety car');
    } else c.scPass = 0;
  }
  function stewardIncidents(R) {
    for (const inc of R.incs) {
      if (inc.stage > 1) continue;
      for (const [c, k] of [[inc.a, 'A'], [inc.b, 'B']]) { inc['mb' + k] = Math.max(inc['mb' + k], Math.abs(Math.atan2(c.v, Math.max(Math.abs(c.u), 3)))); if (c.surf >= 2) inc['off' + k] = true; }
      if (inc.stage === 0 && R.t - inc.last > 1) {
        inc.stage = 1; inc.tc = R.t;
        if ((inc.a.player || inc.b.player) && inc.vn > 3) { inc.announced = true; say(R, inc.a.player ? inc.a : inc.b, 'inv', 'Incident under investigation', `${turnOf(inc.idx)}: ${inc.a.name} and ${inc.b.name}`); }
      }
      if (inc.stage === 1 && R.t - inc.tc > 2.5) { inc.stage = 2; decide(R, inc); }
    }
    // Resolved incidents are only consulted during a five-second contact cooldown.
    // Preserve the original overflow rule for pile-ups.
    const overflow = R.incs.length > 40;
    let kept = 0;
    for (const inc of R.incs) {
      if (inc.stage < 2 || (!overflow && R.t - inc.last < 5)) R.incs[kept++] = inc;
    }
    R.incs.length = kept;
  }

  // ---------- Flags: yellow, safety car, red, green ----------
  // A hazard is a stricken car (retired, not yet cleared), a car stopped or crawling, spinning, or facing the wrong way.
  // Yellow runs from 180 m before it to 40 m past; double yellow when it sits on the racing surface. No overtaking under yellow.
  // The safety car (not in karting) is kept for the extreme: two stricken cars stranded on the racing surface at once, or one
  // stranded at a fast part of the track. It runs about a lap. A pile-up (three cars out close together within 12 s, four anywhere,
  // or three stranded on the surface) is a red flag: the race is suspended, the cars repaired, and restarted from the grid in race
  // order, the lap that was under way counting as done. A red flag on the last lap ends the race where it stands.
  // safety car pace: near the normal speed through slow corners, held to about half the top speed elsewhere
  const NOHZ = [], REDWAIT = 8, scPace = i => Math.min(T.vb[i] * 0.9, T.scV || (T.scV = 0.5 * Math.max(...T.vb)));
  const leaderOf = R => { let b = null; for (const c of R.cars) if (!c.gone && !c.out && !c.finished && (!b || total(c) > total(b))) b = c; return b; };
  function hazard(c, R) {
    if (c.gone || c.finished || c.pit?.phase) return 0;
    if (c.out) return 2;
    if (R.t - R.goT < 4) return 0;
    return (Math.abs(c.u) < (R.fl.sc ? 2.5 : 6) * VS && !c.hold) || Math.abs(Math.atan2(c.v, Math.max(Math.abs(c.u), 3))) > 0.6 || c.wrong > 0.3 ? 1 : 0;
  }
  function flagTick(R, dt) {
    const F = R.fl;
    if (R.mode !== 'race' || R.state !== 'run') return;
    let hz = null;   // nothing is allocated while the track is clear
    for (const c of R.cars) { const k = hazard(c, R); c.hz = k; if (k) (hz || (hz = [])).push({ c, k, on: Math.abs(c.lat) < W + 0.5 * SZ }); }
    hz = hz || NOHZ;
    F.zones = hz.length ? hz.map(h => ({ s: h.c.s, dbl: h.on && (h.k === 2 || Math.abs(h.c.u) < 3 * VS), car: h.c })) : NOHZ;
    const blocked = hz.length ? hz.filter(h => h.k === 2 && h.on) : NOHZ, fast = blocked.some(h => T.vb[h.c.idx] > 50 * VS);
    F.onT = blocked.length ? F.onT + dt : 0;
    const lead = leaderOf(R);
    if (!F.red && lead) {
      const recent = F.outs.length ? F.outs.filter(o => R.t - o.t < 12) : NOHZ;
      const pile = recent.length >= 4 || recent.some(o => recent.filter(p => Math.abs(wrapD(p.s - o.s)) < 300 * VL).length >= 3) || blocked.length >= 3;
      if (pile) redFlag(R, lead);
      else if (!KART && !F.sc && lead.lap >= 1 && lead.lap < R.laps && ((blocked.length >= 2 && F.onT > 2) || (fast && F.onT > 7))) deploySC(R, lead);
    }
    if (F.sc) scTick(R, dt, lead);
    if (F.red && (F.red.t += dt) > 3) suspend(R);
    // what each car is shown, and who it queues behind under the safety car
    let run = null;
    for (const c of R.cars) {
      let f = 'green';
      if (c.gone || c.finished) { c.flag = f; continue; }
      if (F.red) f = 'red';
      else if (c.scq) f = 'sc';
      else for (const z of F.zones) { const d = wrapD(c.s - z.s); if (z.car !== c && d > -180 * VL && d < 40 * VL) { f = z.dbl ? 'dyellow' : 'yellow'; if (z.dbl) break; } }
      if (c.player && f !== c.flag) R.events.push({ type: 'flag', flag: f, local: true, was: c.flag || 'green' });
      c.flag = f; c.queue = null;
      if (f !== 'green' && f !== 'red' && !c.out && !c.hz) {
        let gap = 1e9, q = null;
        for (const o of run || (run = R.cars.filter(c => !c.gone && !c.out && !c.finished && !c.pit?.phase))) { if (o === c || o.hz || lets(o, c)) continue; const d = wrapD(o.s - c.s); if (d > 0 && d < gap) { gap = d; q = o; } }
        const sc = F.sc;
        if (f === 'sc' && sc && sc.phase !== 'gone') { const d = wrapD(sc.s - c.s); if (d > 0 && d < gap) { gap = d; q = sc; } }
        if (q) c.queue = { u: q.u, gap };
        else if (f === 'sc' && T.len - c.s > 250 * VL) c.queue = { u: scPace(c.idx) * 1.1, gap: 16 * VL };   // leader after the safety car has gone in
      }
    }
  }
  function deploySC(R, lead) {
    const F = R.fl, frac = lead.s / T.len;
    const sc = F.sc = { phase: 'out', t: 0, tot: total(lead) + 260 * VL, u: 0, endLap: Math.min(R.laps + 1, lead.lap + (frac < 0.5 ? 1 : 2)), s: 0, x: 0, z: 0, h: 0, idx: 0, lat: 0, lights: true };
    F.nSC++;
    scPlace(sc); sc.u = scPace(sc.idx);
    for (const c of R.cars) if (!c.out && !c.gone && !c.finished) { c.scq = true; c.sm = false; c.drsZone = -1; c.ers.otOn = false; }
    R.events.push({ type: 'flag', flag: 'sc', laps: sc.endLap - lead.lap });
  }
  function scPlace(sc) {
    const L = T.len; sc.s = ((sc.tot % L) + L) % L;
    const i = Math.floor(sc.s / T.ds) % T.n, fr = sc.s - i * T.ds; sc.idx = i; sc.lat = T.off[i] * 0.6;
    sc.x = T.px[i] + T.fx[i] * fr + T.lx[i] * sc.lat; sc.z = T.pz[i] + T.fz[i] * fr + T.lz[i] * sc.lat; sc.h = Math.atan2(T.fx[i], T.fz[i]); sc.y = ground({ idx: i, x: sc.x, z: sc.z }).y;
  }
  function scTick(R, dt, lead) {
    const F = R.fl, sc = F.sc; sc.t += dt;
    if (!lead) { F.sc = null; return; }
    if (sc.phase !== 'gone') {
      let tgt = scPace(sc.idx);
      if (sc.tot - total(lead) > 160 * VL) tgt *= 0.7;   // let the leader catch up
      sc.u += clamp(tgt - sc.u, -9 * dt, 5 * dt); sc.tot += sc.u * dt; scPlace(sc);
      // the track is clear: lights out, in this lap
      if (sc.phase === 'out' && lead.lap >= sc.endLap - 1 && sc.t > 8) {
        if (F.zones.some(z => z.dbl)) { if (lead.s > T.len * 0.6) sc.endLap = Math.min(R.laps + 1, sc.endLap + 1); }
        else { sc.phase = 'in'; sc.lights = false; R.events.push({ type: 'flag', flag: 'scin' }); }
      }
      // peels off into the pit lane (karts never get here); with no pit lane it leaves 300 m before the line
      if (sc.phase === 'in' && lead.lap >= sc.endLap - 1 && sc.s > T.len + (SERIES.noPits ? -300 : T.pit.entry) && sc.s < T.len - 30) sc.phase = 'gone';
    }
    if (lead.lap >= sc.endLap || lead.finished) {
      F.sc = null; lead.scq = false;
      R.events.push({ type: 'flag', flag: 'green' });
    }
  }
  function redFlag(R, lead) {
    const F = R.fl;
    F.sc = null;
    for (const c of R.cars) if (!c.out && !c.gone && !c.finished) c.scq = true;
    if (lead.lap >= R.laps) {
      // last lap: the race ends as it stands
      const run = R.cars.filter(c => !c.gone && !c.out && !c.finished).sort((a, b) => total(b) - total(a)), lt = total(lead);
      R.events.push({ type: 'flag', flag: 'red', final: true });
      for (const c of run) {
        c.finished = true; c.finishT = R.t + (lt - total(c)) / Math.max(20 * VS, lead.u); c.scq = false; R.events.push({ type: 'finish', car: c });
        if (c.player) { c.ai = newAI(0.8, 0); c.auto = true; R.playerDone = true; } else c.ai.skill *= 0.85;
      }
      return;
    }
    F.red = { t: 0 };
    R.events.push({ type: 'flag', flag: 'red' });
  }
  // the session is stopped: cars wait in the pit lane, crashed cars are cleared, teams repair
  function suspend(R) {
    const F = R.fl;
    for (const inc of R.incs) if (inc.stage < 2) { inc.stage = 2; decide(R, inc); }
    R.incs.length = 0;
    for (const c of R.cars) { if (c.out) c.gone = true; c.u = c.v = c.r = c.vx = c.vz = 0; c.w = [0, 0, 0, 0]; c.in.thr = 0; }
    R.state = 'red'; F.red.t = 0; F.red.wait = REDWAIT;
    R.events.push({ type: 'suspend' });
  }
  function restartRace(R) {
    const F = R.fl;
    const run = R.cars.filter(c => !c.gone && !c.out && !c.finished).sort((a, b) => total(b) - total(a));
    run.forEach((c, k) => {
      if (c.pit?.phase) { c.pit.phase = ''; c.pit.call = false; }
      const lap = c.lap;
      if (R.rolling) { const col = (k % 2 ? -1 : 1) * (T.inside || 1); place(c, T.len - formUp() - Math.floor(k / 2) * SERIES.grid, col * 1.35); c.roll = { k, lat: col * 1.35, v: rollPace() }; }
      else place(c, T.len - 14 - k * SERIES.grid, (k % 2 ? -1 : 1) * 3.2);
      c.lap = c.maxLap = lap;   // crossing the line makes it the next lap: the lap under way when the red flag came out counts as done
      c.u = c.v = c.r = c.vx = c.vz = 0; c.w = [0, 0, 0, 0]; c.gear = 1; c.steer = 0; c.clutch = 0; c.shiftT = 0;
      if (R.rolling) { c.u = rollPace(); c.vx = c.u * Math.sin(c.h); c.vz = c.u * Math.cos(c.h); c.w.fill(c.u / c.P.R); c.clutch = 1; c.rpm = c.u / c.P.R * c.P.gears[0] * 9.5493; }
      c.in.thr = c.in.brk = 0; c.hold = !R.rolling; c.holdT = 0; c.ers.start = true; c.ers.otOn = false;
      if (!R.rolling) delete c.roll;
      c.dmg = newDmg();   // repairs are allowed under a red flag (a displaced kart fairing still counts at the finish)
      c.exc = null; c.gb = null; c.yld = null; c.hist = []; c.histT = 0; c.scq = false; c.stuck = 0; c.wrong = 0; c.fresh = true; c.lapInv = false; c.sm = false; c.drsZone = -1; c.yAhead = null; c.scPass = 0; c.flag = "green"; c.queue = null;
      if (c.trace) { c.trace = new Float32Array(Math.ceil(T.len / 10) + 2); c.bin = -1; }
      if (c.ai) { c.ai.off = c.ai.tOff = c.lat - T.off[c.idx]; c.ai.pt = 0; c.ai.mode = 'line'; c.ai.stuckT = 0; }
    });
    F.red = null; F.restarts++; F.outs.length = 0; F.zones = []; F.onT = 0;
    R.restart = true; R.state = R.rolling ? 'rolling' : 'lights'; R.lightT = 0; R.lights = 0; R.goAt = 4.5 + hash(F.restarts * 9.1 + R.t) * 1.3;
    R.events.push({ type: 'restart' });
  }
  // what happens at lights out (or the green light of a rolling start), first time and after a red flag
  function lightsOut(R) {
    R.state = 'run'; R.lights = 0;
    if (!R.restart) R.t = 0;
    R.goT = R.t;
    for (const c of R.cars) { if (R.restart && !c.gone) { c.rsT = R.t; c.lapStart = R.t; } }
  }

  // ---------- Team orders ----------
  // The career hands a race a brief: plain data on how each garage stands (how far the wall favours each car, what is at
  // stake for each driver, what they think of each other, what they have been promised). Without a brief, as in Quick Race,
  // none of this runs and a race is the same as before. The pit walls look at their own cars twice a second. A call is a
  // small state machine: open, then done, late, passed (the car went by without help), refused or void. A swap can carry a
  // deal: the place comes back if the car let through cannot catch the one ahead. That second call is made near the end.
  const lapsRun = c => (total(c) - T.len) / T.len, toGo = (R, c) => R.laps - lapsRun(c);
  // seconds between two cars at the lap's average speed; the speed of the moment makes a close car look far off in a hairpin
  const apart = (a, b) => (total(a) - total(b)) / T.len * (b.prof.est || 80);
  const calm = (R, c) => (!c.flag || c.flag === 'green') && !R.fl.sc && !R.fl.red;
  // what a place is worth to the driver who would lose it: a win, the podium, points, nothing much
  const placeWorth = pos => pos <= 1 ? 1 : pos <= 3 ? 0.8 : pos === 4 ? 0.5 : pos <= 10 ? 0.35 : 0.1;
  // How much the wall wants car b ahead of car a: a title at stake, the number one's car, or simply more pace behind.
  function wallWants(brief, g, a, b, reach, pace) {
    const t = brief.teams[g.id], x = brief.drivers[a], y = brief.drivers[b];
    const title = (y.stake - x.stake) * 64, status = ((t.lean[b] || 0) - (t.lean[a] || 0)) * 0.21 + (x.soft || 0) * 2.4, speed = pace * 24 + reach * 14;   // a driver who always says yes gets asked
    const v = title + status + speed + (g.luck - 0.5) * 24;
    return { v: t.keep[a] ? -99 : v, bar: 48 - (t.authority - 65) * 0.3 + (t.fair - 60) * 0.06,
      why: title >= 18 && title >= status ? 'title' : status >= 13 ? 'status' : 'pace' };
  }
  // Will a driver do as asked? Professionalism, faith in the team and loyalty against ego, their own title and the place itself.
  function orderWill(d, t, x) {
    const v = d.pro * 0.5 + d.faith * 0.22 + d.loy * 0.12 + x.view * 0.14 + t.authority * 0.16 - d.ego * 0.42 - d.stake * (x.giving ? 19 : 34) - x.worth * 14 +
      (x.back ? 6 + (t.word - 70) * 0.08 : 0) - (x.giving ? 7 : 0) + (x.roll - 0.5) * 34;
    return v >= 44 ? 'obey' : v >= 34 ? 'late' : 'refuse';
  }
  function openWall(R, brief, seed) {
    const by = new Map(R.cars.map(c => [c.driver.id, c]));
    // drivers with a history race each other harder
    for (const [k, h] of Object.entries(brief.heat || {})) {
      const [a, b] = k.split('|').map(id => by.get(id));
      if (a && b) { (a.feud ||= new Map()).set(b, h / 100); (b.feud ||= new Map()).set(a, h / 100); }
    }
    for (const c of R.cars) {
      const d = brief.drivers[c.driver.id]; if (!d || !c.ai) continue;
      // a settled engineer keeps a driver tidy; a driver who has been got at makes a few more mistakes
      c.ai.cons = clamp(c.ai.cons + (d.crew - 55) * 0.0006 - (d.rattled ? 0.05 : 0), 0.6, 0.995);
    }
    const garages = Object.entries(brief.teams).map(([id, t]) => ({ id, t, cars: R.cars.filter(c => c.team.id === id),
      close: 0, used: false, held: false, order: null, deal: null, luck: sh(seed + '/wall/' + id) })).filter(g => g.cars.length > 1);
    R.wall = { brief, seed, garages, list: [], serial: 0, clock: 0, clash: null };
    // First call on strategy. The preferred car gets the sharper crew and the stop it wants; a team-mate planning the same
    // lap moves, rather than waiting behind it in the pit lane.
    for (const g of garages) {
      const lean = c => g.t.lean[c.driver.id] || 0, order = g.cars.slice().sort((a, b) => lean(b) - lean(a)), first = order[0];
      for (const c of order) c.crew = clamp(lean(c) * 0.0007, -0.05, 0.05);
      if (!first.pit || lean(first) < 14) continue;
      const taken = new Set(first.pit.plan.map(s => s.lap));
      for (const c of order.slice(1)) for (const s of c.pit.plan) {
        if (!taken.has(s.lap)) continue;
        if (c.player) { R.wall.clash = { lap: s.lap, by: first }; continue; }
        const free = l => l > 0 && l < R.laps && !taken.has(l) && !c.pit.plan.some(o => o !== s && Math.abs(o.lap - l) < 1);
        const lap = [s.lap + 1, s.lap - 1].find(free); if (lap) s.lap = lap;
        c.pit.plan.sort((a, b) => a.lap - b.lap); c.pit.call = c.pit.plan[0]?.lap === 1; c.pit.next = c.pit.plan[0]?.compound || 'S';
      }
    }
  }
  function issueOrder(R, g, k, from, to, x) {
    const w = R.wall, t = g.t, d = w.brief.drivers[from.driver.id], key = w.seed + '/' + g.id + '/' + k + '/' + from.driver.id;
    const lapT = from.prof.est || 80, pos = 1 + R.cars.reduce((n, c) => n + (c !== from && !c.gone && !c.out && total(c) > total(from) ? 1 : 0), 0);
    const o = { id: ++w.serial, k, team: g.id, from, to, t: R.t, lap: Math.max(1, from.lap), pos, until: Infinity, state: 'open',
      reply: null, asked: null, granted: false, deal: null, extra: null, why: null, target: null, ahead: null, parent: null, back: null, will: null, at: 0, ...x };
    if (!from.player) {
      o.will = orderWill(d, t, { view: t.views[from.driver.id + '>' + to.driver.id] ?? 50, worth: placeWorth(k === 'hold' ? pos - 1 : pos), back: o.deal === 'back', giving: k === 'return', roll: sh(key) });
      o.at = R.t + (o.will === 'late' ? lapT * (k === 'return' ? 0.1 + 0.12 * sh(key + '/late') : 0.22 + 0.2 * sh(key + '/late')) : 2 + 3 * sh(key + '/act'));
      // a driver with standing asks for something in return, and usually gets it
      if (k === 'swap' && o.will !== 'refuse' && d.ego >= 72 && d.trust >= 56 && sh(key + '/ask') < 0.5) { o.asked = o.deal || !o.ahead ? 'favour' : 'back'; o.granted = sh(key + '/grant') < orderOdds(R, o); if (o.granted) grantOrder(o); }
    }
    g.order = o; w.list.push(o);
    if (k === 'hold' && !from.player && o.will !== 'refuse') from.mind = to;
    R.events.push({ type: 'order', what: 'call', order: o });
    return o;
  }
  // the chance the wall agrees to a condition: easier for a trusted driver, a fair team and a tactical swap
  function orderOdds(R, o) {
    const g = R.wall.brief.teams[o.team], d = R.wall.brief.drivers[o.from.driver.id];
    return clamp((o.k === 'return' ? 0.12 : 0.4) + (d.trust - 55) * 0.009 + (g.fair - 60) * 0.005 - (g.authority - 65) * 0.005 + (o.why === 'pace' ? 0.16 : 0) + (g.lean[o.from.driver.id] || 0) * 0.002, 0.05, 0.93);
  }
  function grantOrder(o) { if (o.asked === 'back') { o.deal = 'back'; o.target = o.ahead; } else o.extra = o.asked; }
  // The player's answer: 'obey', 'ignore', or 'ask' once for a condition. Asking keeps the call open.
  function orderReply(R, id, reply) {
    const o = R.wall?.list.find(q => q.id === id);
    if (!o || o.state !== 'open' || !o.from.player || !['obey', 'ask', 'ignore'].includes(reply)) return null;
    if (reply === 'ask') {
      if (o.asked || o.k === 'hold') return null;
      o.asked = o.k === 'return' ? 'keep' : o.deal === 'back' || !o.ahead ? 'favour' : 'back';
      o.granted = sh(R.wall.seed + '/' + o.team + '/grant/' + o.from.driver.id + o.k) < orderOdds(R, o);
      if (o.granted) grantOrder(o);
      R.events.push({ type: 'order', what: o.granted ? 'granted' : 'denied', order: o });
      if (o.granted && o.k === 'return') closeOrder(R, R.wall.garages.find(g => g.order === o), 'excused');
      return o;
    }
    o.reply = reply; o.said = R.t;
    // an AI car will not hang back behind someone who has agreed to move over
    o.from.yld = reply === 'obey' && o.k !== 'hold' ? { to: o.to, on: true, ease: 1 } : null;
    R.events.push({ type: 'order', what: reply, order: o });
    return o;
  }
  function closeOrder(R, g, state) {
    const o = g.order; g.order = null; g.close = 0;
    o.state = state; o.end = R.t; o.from.yld = null;
    if (o.k !== 'hold' || state !== 'done') o.from.mind = null;
    const through = state === 'done' || state === 'late' || state === 'passed';
    if (o.k === 'swap' && through && o.deal === 'back') { o.back = 'open'; g.deal = o; }
    if (o.k === 'swap' && through && !o.from.player) { o.from.mind = o.to; g.rest = { car: o.from, t: o.deal === 'back' ? Infinity : R.t + (o.from.prof.est || 80) * 0.7 }; }
    if (o.k === 'return') o.parent.back = state === 'passed' ? 'taken' : through ? 'given' : state === 'void' ? 'lost' : state === 'excused' ? 'excused' : 'refused';
    R.events.push({ type: 'order', what: state, order: o });
  }
  // an open call: ease off to let the other car by, notice when it is done, and when time has run out
  function followOrder(R, g) {
    const o = g.order, a = o.from, b = o.to, gap = total(a) - total(b);
    if (a.out || b.out || a.gone || b.gone) return closeOrder(R, g, 'void');
    if (o.k === 'hold') {   // a is the car behind, told to stay there
      if (gap > 2) return closeOrder(R, g, b.hz || b.pit?.phase || b.finished ? 'void' : 'refused');
      if (a.finished || b.finished) closeOrder(R, g, 'done');
      return;
    }
    if (gap < -2) return closeOrder(R, g, o.will === 'refuse' || o.reply === 'ignore' ? 'passed' : o.will === 'late' ? 'late' : 'done');
    // a car that did ease off is not to blame if the other never came by
    if (a.finished || b.finished || R.t > o.until) return closeOrder(R, g, !a.player && o.will !== 'refuse' && o.said ? 'void' : 'refused');
    if (a.pit?.phase || b.pit?.phase) return closeOrder(R, g, 'void');   // the stops settle it
    if (!calm(R, a) || !calm(R, b)) { o.until += 0.5; if (a.yld) a.yld.on = false; return; }
    if (a.player) { if (a.yld) a.yld.on = true; if (apart(a, b) > 5) closeOrder(R, g, 'void'); return; }
    if (R.t < o.at) return;
    const back = o.k === 'return';
    if (o.will === 'refuse') { if (!o.said) { o.said = R.t; R.events.push({ type: 'order', what: 'ignore', order: o }); } return; }
    if (!o.said) { o.said = R.t; R.events.push({ type: 'order', what: 'obey', order: o }); }
    if (apart(a, b) > (back ? 9 : 4)) return closeOrder(R, g, 'void');
    a.yld = { to: b, on: true, ease: gap < 45 * VL ? 0.86 : back ? 0.8 : 0.95, cap: back && gap >= 45 * VL ? 60 * VS : 0 };   // well clear: lift on the straights too
  }
  // The second half of the deal: did the car let through catch its target, and if not, does the place come back? While one
  // car has stopped and the other has not, their order on the road settles nothing, so the wall waits for both.
  function dealTick(R, g) {
    const o = g.deal, a = o.from, b = o.to, q = o.target, gap = total(b) - total(a), left = toGo(R, b), end = back => { o.back = back; g.deal = null; if (g.rest) g.rest.t = 0; R.events.push({ type: 'order', what: 'deal', order: o }); };
    const stops = c => c.pit ? c.pit.history.length : 0, level = (x, y) => !x.pit?.phase && !y.pit?.phase && (stops(x) === stops(y) || left < 0.5);
    if (a.out || b.out || a.gone || b.gone) return end('lost');
    if (q && (q.out || q.gone || (total(b) > total(q) + 2 && level(b, q)))) return end('caught');
    const settled = level(a, b);
    if (!settled || b.hz || b.gb || b.surf >= 2) o.trouble = R.t;
    // back in front without being asked: fine if the stops or a mistake did it, otherwise it is going back on the deal
    if (gap < -2 && settled) return end(!a.player || R.t - (o.trouble ?? -99) < 15 ? 'even' : 'snatched');
    if (a.finished || b.finished) return end('lost');
    if (!settled || !calm(R, a) || !calm(R, b)) return;
    const biting = q && (total(q) - total(b)) / Math.max(15, b.u) < 0.8;
    if (left > clamp(0.1 * R.laps + 0.3 + apart(b, a) * 0.05, 0.5, 1.15) || (biting && left > 0.35)) return;   // sooner when there is a gap to give up
    if (apart(b, a) > 6.5) return end('far');   // too far back for it to come back safely
    g.deal = null; if (g.rest) g.rest.t = 0; issueOrder(R, g, 'return', b, a, { parent: o, why: o.why, target: q });
  }
  function considerOrder(R, g, order) {
    const w = R.wall, run = order.filter(c => g.cars.includes(c));
    let a = null, b = null, gap = 0;
    for (let i = 0; i < run.length - 1 && !a; i++) { const t = (total(run[i]) - total(run[i + 1])) / Math.max(15, run[i + 1].u); if (t < 1.5 && !run[i].finished && !run[i + 1].finished) { a = run[i]; b = run[i + 1]; gap = t; } }
    if (!a || a.pit?.phase || b.pit?.phase || a.pit?.call || b.pit?.call || !calm(R, a) || !calm(R, b) || a.gb || b.gb || R.t - R.goT < 20) { g.close = Math.max(0, g.close - 1); return; }
    g.close = g.pair === b ? g.close + 0.5 : 0.5; g.pair = b;
    const done = lapsRun(a), left = toGo(R, a), at = order.indexOf(a), q = order[at - 1], pos = at + 1;
    if (!g.used && done >= Math.max(0.35, 0.18 * R.laps) && left >= Math.max(0.8, 0.2 * R.laps) && g.close >= 6) {
      const ahead = q && q.team !== a.team && !q.pit?.phase ? (total(q) - total(a)) / Math.max(15, a.u) : 99, reach = clamp(1 - (ahead - 1) / 6, 0, 1);
      const tyre = c => c.pit ? c.pit.grip * (c.dmg.fwL + c.dmg.fwR > 0.2 ? 0.96 : 1) : 1, pace = clamp(g.close / 30 + (tyre(b) - tyre(a)) * 5 + (b.pit && a.pit && b.pit.history.length > a.pit.history.length ? 0.2 : 0), 0, 1);
      const x = wallWants(w.brief, g, a.driver.id, b.driver.id, reach, pace);
      if (x.v > x.bar) {
        g.used = true;
        // chasing the car in front: the place comes back if it does not work out. Late in a title fight it is for good.
        const deal = reach > 0 && (x.why === 'pace' || (x.why === 'title' ? !w.brief.decisive : g.t.fair >= 55)) ? 'back' : null;
        issueOrder(R, g, 'swap', a, b, { why: x.why, deal, target: deal ? q : null, ahead: q && q.team !== a.team && !q.out ? q : null, until: R.t + Math.min(0.7, left * 0.5) * (a.prof.est || 80) });
        return;
      }
    }
    // the last lap: bring both cars home when the result is worth more than the fight
    if (!g.held && left < 1.15 && left > 0.15 && gap < 1.1 && g.close >= 3 && pos <= 9) {
      g.held = true;
      const feud = a.feud?.get(b) || 0;
      if (g.luck * 60 + (g.t.authority - 65) * 0.5 + feud * 45 + (pos <= 4 ? 14 : 0) > 44) issueOrder(R, g, 'hold', b, a, { why: feud > 0.5 ? 'feud' : 'points' });
    }
  }
  function wallTick(R, dt) {
    const w = R.wall;
    if (R.mode !== 'race' || R.state !== 'run' || (w.clock -= dt) > 0) return;
    w.clock = 0.5;
    const order = R.cars.filter(c => !c.gone && !c.out).sort((a, b) => total(b) - total(a));
    for (const g of w.garages) {
      if (g.rest && R.t > g.rest.t) { if (g.rest.car.mind && !(g.order?.k === 'hold')) g.rest.car.mind = null; g.rest = null; }
      if (g.order) followOrder(R, g);
      else if (g.deal) dealTick(R, g);
      else considerOrder(R, g, order);
    }
  }
  // What the season keeps of it. A call still open when the player's race ends is judged where it stands.
  function wallReport(R) {
    if (!R.wall) return null;
    for (const g of R.wall.garages) {
      if (g.order) closeOrder(R, g, g.order.k === 'return' ? 'refused' : g.order.k === 'hold' ? 'done' : 'void');
      if (g.deal) { g.deal.back = 'lost'; g.deal = null; }
    }
    return R.wall.list.filter(o => o.k !== 'return' && o.state !== 'void').map(o => ({ k: o.k, team: o.team, from: o.from.driver.id, to: o.to.driver.id,
      why: o.why, deal: o.deal, extra: o.extra, asked: o.asked, end: o.state, reply: o.reply, back: o.back === 'open' ? 'lost' : o.back, lap: o.lap, pos: o.pos, tgt: o.target ? o.target.driver.id : null }));
  }

  // Contact the drivers will still be talking about on Monday: the worst of it for each pair, the heaviest few of the race,
  // and any that involved the player
  function contacts(R) {
    const worst = new Map(), size = c => (c.out ? 60 : 0) + (c.major ? 20 : 0) + (c.even ? 0 : 3) + (c.v || 0), me = R.player?.driver?.id;
    for (const c of R.clashes || []) {
      if (!c.by || !c.on) continue;
      const k = c.by < c.on ? c.by + '|' + c.on : c.on + '|' + c.by, old = worst.get(k);
      if (!old || size(c) > size(old)) worst.set(k, c);
    }
    const list = [...worst.values()].sort((a, b) => size(b) - size(a)), own = c => c.by === me || c.on === me;
    return list.filter(own).slice(0, 3).concat(list.filter(c => !own(c)).slice(0, 3)).map(c => ({ by: c.by, on: c.on, out: !!c.out, ...(c.even ? { even: true } : { major: !!c.major }) }));
  }

  // ---------- Timing and race control ----------
  function reset(c) {
    if (c.pit?.phase) return;
    const i = c.idx;
    place(c, i * T.ds, T.off[i]);
    c.u = 6; c.v = 0; c.r = 0; c.steer = 0; c.gear = Math.max(1, Math.min(c.gear, 2, c.P.gears.length)); c.stuck = 0; c.wrong = 0; c.vx = c.vz = 0;
    for (let k = 0; k < 4; k++) c.w[k] = 6 / P.R;
    if (c.ai) c.ai.off = c.ai.tOff = 0;
    c.exc = null; c.reset = true;
    if (c.osq) c.lapInv = true;
  }
  // Time from lights out, including the launch. Count wraps in both directions
  // so reversing over the line never counts as completing a lap.
  function qualifyingTiming(c, R, ps, dt) {
    const L = T.len;
    if (R.rules.on && offAll(c)) c.lapInv = true;
    if (ps > .75*L && c.s < .25*L) c.lap++;
    else if (ps < .25*L && c.s > .75*L) c.lap--;
    const d = total(c) - L, gate = (c.sec + 1) * L / 3;
    if (d < gate || c.finished) return;
    const step = wrapD(c.s - ps);
    const t = R.t + dt * (step > 0 ? clamp(1 - (d - gate) / step, 0, 1) : 1);
    c.secT[c.sec] = t - c.secStart;
    if (c.player) R.events.push({type:'sector', i:c.sec, t:c.secT[c.sec]});
    c.secStart = t;
    if (++c.sec === 3) {
      c.finished = true; c.finishT = c.lastLap = t; c.lastInv = c.lapInv;
      if (!c.lapInv) c.bestLap = t;
      R.playerDone = true;
      R.events.push({type:'finish', car:c});
    }
  }
  function timing(c, R, dt) {
    const L = T.len, ps = c.prevS, s = c.s; c.prevS = s;
    const E = c.ers;
    if (R.state !== 'run' || c.out) { c.sm = false; E.otOn = false; return; }
    const inZ = (x, a, b) => a <= b ? x >= a && x <= b : x >= a || x <= b, crossed = x => (ps < x && s >= x) || (ps > L * 0.9 && s < L * 0.1 && (x >= ps || x <= s));
    // F1 Straight Mode: every car, every lap, on the designated straights; braking puts the wings back to Corner Mode.
    // F2 DRS: the same zones, but only for a car that was within a second of the one ahead at the zone's detection point.
    if (SERIES.drs && !c.pit?.phase) for (let k = 0; k < T.drs.length; k++) if (crossed(T.drs[k].det)) drsDetect(c, R, k);
    const inSM = !KART && !R.weather?.restricted && T.drs.some((z, k) => inZ(s, z.a, z.b) && (!SERIES.drs || c.drsZone === k));   // karts have no moving aero
    if (!inSM || c.in.brk >= 0.1 || c.surf >= 2) c.sm = false; else if (c.in.brk < 0.05 && !c.sm && c.u > 30) c.sm = true;
    if (c.osq) { qualifyingTiming(c, R, ps, dt); return; }
    // Overtake detection line: within a second of the car ahead arms Overtake for the next lap
    if (c.pit?.phase) { c.sm=false; E.otOn=false; c.drsZone=-1; }
    if (SERIES.ers && !c.pit?.phase && crossed(T.ot.s)) {
      let gap = 1e9, who = null; for (const o of R.cars) if (o !== c && !o.gone && !o.out && !o.pit?.phase) { let d = o.s - c.s; if (d < 0) d += L; if (d < gap) { gap = d; who = o; } }
      const tg = gap / Math.max(c.u, 10), was = E.otArm;
      E.otArm = R.mode !== 'race' || (c.lap >= 1 && R.t > 15 && tg < ERS.gap && !c.scq);
      if (!E.otArm) E.otOn = false;
      if (c.player && R.mode === 'race') R.events.push({ type: 'ot', car: c, on: E.otArm, was, gap: tg, who });
    }
    const sec = Math.min(2, Math.floor(s / (L / 3)));
    if (sec !== c.sec) {
      if (sec === (c.sec + 1) % 3 && c.lap >= 1) { const st = R.t - c.secStart; c.secT[c.sec] = st; if (c.player) R.events.push({ type: 'sector', i: c.sec, t: st }); }
      c.secStart = R.t; c.sec = sec;
    }
    if (ps > L * 0.75 && s < L * 0.25) { c.lap++; if (c.scq && !R.fl.sc && !R.fl.red) c.scq = false; if (c.lap > c.maxLap) { c.maxLap = c.lap; lapDone(c, R); } E.harv = 0; E.clipT = 0; E.otLap = E.otOn; E.lastDep = E.lapDep; E.lastHarv = E.lapHarv; E.lapDep = E.lapHarv = 0; }
    else if (ps < L * 0.25 && s > L * 0.75) c.lap--;
    if (c.player && c.lap >= 1 && c.trace) { const b = Math.floor(s / 10); if (b !== c.bin) { c.bin = b; c.trace[b] = R.t - c.lapStart; } }
  }
  // DRS from lap SERIES.drsLap in a race (free in practice and qualifying), when within drsGap seconds of the car ahead.
  function gapAhead(c, R) {
    let gap = 1e9, who = null;
    for (const o of R.cars) if (o !== c && !o.gone && !o.out && !o.pit?.phase) { let d = o.s - c.s; if (d < 0) d += T.len; if (d < gap) { gap = d; who = o; } }
    return { t: gap / Math.max(c.u, 10), who };
  }
  function drsDetect(c, R, k) {
    const race = R.mode === 'race', open = !R.weather?.restricted && (!race || c.lap >= SERIES.drsLap);
    const { t, who } = race ? gapAhead(c, R) : { t: 0, who: null };
    const was = c.drsZone === k;
    c.drsZone = open && !c.scq && (!race || t < SERIES.drsGap) ? k : -1;
    if (c.player && race) R.events.push({ type: 'drs', on: c.drsZone === k, open, gap: t, who, lap: c.lap, was });
  }
  function lapDone(c, R) {
    const k = c.lap;
    // position at the end of lap 1 (cars already over the line are ahead): the starts rating reads grid slot against it
    if (k === 2 && c.l1 == null && R.mode === 'race') { const tc = total(c); c.l1 = 1 + R.cars.reduce((n, o) => n + (o !== c && !o.gone && total(o) > tc ? 1 : 0), 0); }
    if (k > 1) prepareLap(c,R);
    if (k === 1 || c.fresh) { if (R.mode !== 'race') c.lapStart = R.t; c.fresh = false; }
    else {
      const lt = R.t - c.lapStart, inv = c.lapInv; c.lapStart = R.t; c.lastLap = lt; c.lastInv = inv;
      const pb = !inv && (!c.bestLap || lt < c.bestLap); if (pb) { c.bestLap = lt; if (c.trace) c.best = c.trace.slice(); }
      if (!inv && (!R.fastest || lt < R.fastest.t)) { R.fastest = { t: lt, car: c }; if (R.mode === 'race') R.events.push({ type: 'fastest', car: c, t: lt }); }
      if (c.player) R.events.push({ type: 'lap', t: lt, pb, inv });
    }
    c.lapInv = false;
    if (c.trace) { c.trace = new Float32Array(Math.ceil(T.len / 10) + 2); c.bin = -1; }
    if (R.mode === 'race' && k > R.laps && !c.finished) {
      if (R.format === 'feature' && SERIES.mandatory && R.laps >= 2 && !R.weather?.declared && c.pit && compoundsUsed(c) < 2) penalise(R, c, 30, 'Feature Race: mandatory stop not served, both compounds must be used');
      if (c.fairing && R.rules.on) penalise(R, c, SERIES.fairing, 'Front fairing not in its correct position at the finish');
      c.finished = true; c.finishT = R.t; R.events.push({ type: 'finish', car: c });
      if (c.player) { c.ai = newAI(0.8, 0); c.auto = true; R.playerDone = true; }
      else c.ai.skill *= 0.85;
    }
  }
  function retire(c, R, why) {
    if (c.out || c.finished) return;
    if (c.pit) { c.pit.call=false; if (c.pit.phase) { c.pit.phase=''; c.gone=true; } }
    c.out = true; c.outT = 0; c.why = why || 'DNF';
    if (R.mode === 'race' && R.state === 'run' && R.fl) R.fl.outs.push({ t: R.t, s: c.s });
    R.events.push({ type: 'retire', car: c });
    if (c.player) R.playerDone = true;
  }
  function recover(c, R, dt) {
    if (R.state !== 'run') return;
    const back = Math.sin(c.h) * T.fx[c.idx] + Math.cos(c.h) * T.fz[c.idx] < -0.3;
    c.wrong = back && Math.abs(c.u) > 2 ? c.wrong + dt : 0;
    // marshals clear a stricken car: quickly from the run-off, slower from the racing surface, quickly again behind the safety car
    if (c.out) { c.outT += dt; const need = R.fl?.sc && R.fl.sc.t > 4 ? 4 : R.mode === 'race' && Math.abs(c.lat) < W + 0.5 * SZ ? 12 : 7; if (c.outT > need && Math.abs(c.u) < 2) c.gone = true; return; }
    if (!c.ai) return;
    const D = c.dmg;
    const w = D.off, s = D.susp;
    if (!c.finished && (w[0] || w[1] || w[2] || w[3] || s[0] + s[1] + s[2] + s[3] > 2.6)) retire(c, R);
    c.stuck = Math.abs(c.u) < 1.5 ? c.stuck + dt : 0;
    if (c.stuck > 2.5 || c.wrong > 1.2) reset(c);
  }
  const hash = k => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const GRID = 10;
  // ---------- Garage figures, worked out from each car's own physics ----------
  function measure(t) {
    const p = carP(t, 10), pr = profFor(t);
    // standing start on a flat test strip: engine only until 50 km/h, then the MGU-K joins in
    const c = newCar(0, 'test', t, 10); c.test = true; c.hold = false; c.ers.mode = 2; c.ers.start = true;
    c.idx = T.acc.indexOf(1); let t100 = 0, t200 = 0, th = 0;
    for (let tt = 0; tt < 10 && !t200; tt += H) { c.in.thr = th = Math.min(1, th + 4 * H); step(c, H); const k = c.u * 3.6; if (!t100 && k >= 100) t100 = tt; if (!t200 && k >= 200) t200 = tt; }
    const vmax = p.lim / 9.5493 / p.gears[p.gears.length - 1] * p.R;
    // F1: both figures in Straight Mode, with and without Overtake. F2: DRS closed, then open.
    const dragK = ot => SERIES.ers ? 0.7 : ot ? 1 - SERIES.aero.drag : 1;
    const top = ot => { let lo = 40, hi = 110; for (let i = 0; i < 40; i++) { const v = (lo + hi) / 2, f = (p.ice * 1000 + (SERIES.ers ? ERS.kMax * taper(v, ot) : 0)) * p.eff / v - p.kd * dragK(ot) * v * v - 0.012 * p.m * G; if (f > 0) lo = v; else hi = v; } return Math.min(lo, vmax); };
    const lat = v => { const df = p.kl * v * v, fz = (p.m * G + df) / 4, mu = p.mu * (1 - p.ls * (fz / p.Fz0 - 1)); return mu * (G + df / p.m) / G; };
    let d = 0; for (let v = 300 / 3.6; v > 100 / 3.6;) { const df = p.kl * v * v, fz = (p.m * G + df) / 4, mu = p.mu * (1 - p.ls * (fz / p.Fz0 - 1)), a = Math.min(p.brakeT / p.R / p.m * 0.92, mu * 0.95 * (G + df / p.m)) + p.kd * v * v / p.m; d += v * 0.002; v -= a * 0.002; }
    const kW = SERIES.ers ? ERS.kMax / 1000 : 0, hp = (t.ice + kW) * 1.341;
    return { t, hp, iceHp: t.ice * 1.341, kHp: kW * 1.341, pw: hp / (t.mass / 1000), top: top(false) * 3.6, topOt: top(true) * 3.6, t100, t200, g80: lat(80 / 3.6), g250: lat(250 / 3.6), brk: d,
      ld: t.cla / t.cda, Iz: p.Iz, lap: pr.est, mass: t.mass, fuel: 0 };
  }
  let STATS = null;
  function carStats() {
    if (STATS) return STATS;
    const all = TEAMS.map(measure), rate = (f, lower) => { const v = all.map(f), lo = Math.min(...v), hi = Math.max(...v);
      // spec series: small differences between near-identical cars stay small on the 0-100 bars
      const span = JR ? Math.max(hi - lo, 0.012 * Math.abs(v.reduce((a, b) => a + b, 0) / v.length)) : Math.max(1e-9, hi - lo), base = JR ? 80 : 52, width = JR ? 18 : 46;
      return x => Math.round(base + width * (lower ? hi - f(x) : f(x) - lo) / span); };
    const R = { power: rate(s => s.pw + s.top * 1.2), aero: rate(s => s.g250), grip: rate(s => s.g80), brakes: rate(s => s.brk, true), traction: rate(s => s.t100, true), agility: rate(s => s.Iz / s.mass, true), energy: rate(s => s.t.kEff), overall: rate(s => s.lap, true) };
    for (const s of all) { s.r = {}; for (const k in R) s.r[k] = R[k](s); }
    const order = all.slice().sort((a, b) => a.lap - b.lap); order.forEach((s, i) => s.rank = i + 1);
    return (STATS = all);
  }
  // ---------- Sprint strategy ----------
  // Life is measured in racing laps, so even the short circuits reward a tyre call.
  // F3 runs lighter cars on harder-wearing tyres and no compulsory stop: any race in the game can be run on one set.
  // Karting: one set of control slicks lasts the whole race (all three keys share it, so nothing else changes)
  const KSLICK = {name:'Slick', colour:'#ffce37', life:80, grip:1.0};
  const COMPOUNDS = KART ? { S: KSLICK, M: KSLICK, H: KSLICK } : F3 ? {
    S: {name:'Soft',   colour:'#ff4054', life:2.6,  grip:1.07},
    M: {name:'Medium', colour:'#ffce37', life:4.6,  grip:1.005},
    H: {name:'Hard',   colour:'#f3f5fa', life:8.5,  grip:.962}
  } : F2 ? {
    S: {name:'Soft',   colour:'#ff4054', life:1.75, grip:1.09},
    M: {name:'Medium', colour:'#ffce37', life:3.0,  grip:1.012},
    H: {name:'Hard',   colour:'#f3f5fa', life:5.2,  grip:.955}
  } : {
    S: {name:'Soft',   colour:'#ff4054', life:2.15, grip:1.095},
    M: {name:'Medium', colour:'#ffce37', life:3.65, grip:1.015},
    // Five laps nearly finish a set of hards. Going without a stop saves about 12 s of pit lane and keeps track position,
    // so the last lap has to cost something or it beats every other plan (tests/tyre_test.js).
    H: {name:'Hard',   colour:'#f3f5fa', life:5.1,  grip:.95}
  };
  if(!KART)COMPOUNDS.I={name:'Inter',colour:'#31e481',life:6.5,grip:1};
  COMPOUNDS.W={name:'Wet',colour:'#4ca1ff',life:KART?80:8.5,grip:1};
  const rubbers = ['S','M','H'];
  const tyreChoices=KART?['S','W']:[...rubbers,'I','W'];
  // Weather runs on the session clock, never the leader's lap count or the frame rate.
  // Rain follows a front in world space, water drains separately along each stretch of road.
  const weather = (() => {
    const N=256, mask=N-1;
    const climates={sakheer:.04,melbun:.31,suzooka:.42,monoco:.22,montreel:.36,silverstown:.51,
      spa:.56,sandfoort:.43,monzza:.25,marinabae:.48,interlagoon:.52,yasmarinaa:.045};
    const modes=['dynamic','dry','light','rain','heavy','showers','front','drying'];
    const wet=k=>k==='I'||k==='W';
    const label=r=>r<.04?'Dry':r<.35?'Light rain':r<.72?'Rain':'Heavy rain';
    const talent=p=>Math.round(clamp(.36*p.adaptability+.26*p.tyres+.22*p.consistency+.16*p.racecraft+
      21*(sh('wet/'+p.id)-.5),30,99));
    const compound=d=>KART?(d>.205?'W':'S'):d>.52?'W':d>.164?'I':'S';
    function event(C,track,laps) {
      return {weather:'dynamic',weatherSeed:[C.market.dev?.seed??C.market.seed,SID,C.season,C.round,track].join('/'),track,laps};
    }
    const roofed=id=>!!OWN.find(t=>t.id===id)?.indoor;   // nothing gets wet indoors
    function pattern(o,id) {
      const key=(o.weatherSeed??o.seed??1)+'/'+id;
      const pick=s=>sh(key+'/'+s);
      let mode=modes.includes(o.weather)&&!roofed(id)?o.weather:'dry';
      if(mode==='dynamic'){
        const r=pick('wet'),t=pick('type');
        mode=r>(climates[id]??.4)?'dry':t<.24?'showers':t<.49?'front':t<.69?'drying':t<.81?'light':t<.93?'rain':'heavy';
      }
      return {mode,phase:pick('phase')*6.283,angle:pick('wind')*6.283,
        arrival:.19+.19*pick('arrival'),peak:.64+.35*pick('strength'),
        shift:pick('model')*6.283,drift:pick('drift')*6.283};
    }
    function band(w,p,x) {
      const a=w.phase+p*8+x*3;
      const wave=.055*Math.sin(a)+.038*Math.sin(.7*a+x*3);
      switch(w.mode) {
        case 'light':return .226+wave;
        case 'rain':return .492+wave*1.45;
        case 'heavy':return .916+wave*1.42;
        case 'front':return smooth((p-w.arrival-.22*x+.13)/.31)*(w.peak+wave);
        case 'drying':return (1-smooth((p-w.arrival-.18*x+.14)/.25))*(w.peak+wave);
        case 'showers':{
          const pos=(p-w.arrival)*3.25-.68;
          const cell=smooth(1-Math.abs(x-pos)/1.16);
          const tail=smooth(1-Math.abs(x+.42+pos-1.9)/.76);
          return clamp(cell*(w.peak+.09)+tail*.45+wave*.48,0,1);
        }
        default:return 0;
      }
    }
    function init(o,qualifying=false) {
      const id=o.track||T.id, w=pattern(o,id), match=id===T.id;
      const laps=Number.isFinite(o.laps)?Math.max(1,o.laps):4;
      // Only forecasts for other venues need the unsampled outline.
      const def=match?T.def:OWN.find(t=>t.id===id)||T.def;
      const pts=def.pts||def._pts||trace(def).pts;
      const axis=new Float32Array(N),nx=Math.sin(w.angle),nz=Math.cos(w.angle);
      let low=Infinity,high=-Infinity;
      for(let j=0;j<N;j++){
        const p=pts[Math.floor(j*pts.length/N)],i=Math.floor(j*T.n/N);
        const v=match?T.px[i]*nx+T.pz[i]*nz:p[0]*nx+p[1]*nz;
        axis[j]=v;low=Math.min(low,v);high=Math.max(high,v);
      }
      for(let j=0;j<N;j++)axis[j]=(axis[j]-low)/Math.max(1,high-low)*2-1;
      const lapTime=match?T.est*1.13:(def.len||4000)/(KART?20:53);
      const arr=()=>new Float32Array(N);
      Object.assign(w,{axis,laps,lapTime,duration:lapTime*laps,qualifying,fixedDry:o.weather==='dry'||roofed(id),
        progress:qualifying?-.18:0,clock:0,elapsed:0,serial:0,rain:arr(),water:arr(),line:arr(),
        pools:arr(),passes:arr(),sectors:[0,0,0],restricted:false});
      const drainage=sh(id)*6;
      for(let j=0;j<N;j++){
        const q=6.283185*j/N;
        w.pools[j]=Math.pow(.5+.31*Math.sin(13*q+drainage)+.19*Math.cos(21*q),4);
      }
      refresh(w,0);
      return w;
    }
    function meanRain(w,p) {
      let rain=0;
      for(let j=0;j<N;j+=8)rain+=band(w,p,w.axis[j]);
      return clamp(rain/32,0,1);
    }
    // Timing and intensity errors correlate between updates and decrease towards
    // actual observations. Teams see this estimate, not the future water levels.
    function forecast(w,seconds) {
      const lead=Math.max(0,seconds)/w.duration;
      if(w.fixedDry)return {rain:0,chance:0,confidence:100,label:'Dry'};
      const f=clamp(lead*1.9,0,1), at=w.progress+lead;
      const phase=at*5+w.progress*2;
      const when=at+.165*f*Math.sin(w.shift+phase);
      const rain=clamp(meanRain(w,when)+f*(.14*Math.sin(w.drift+phase*1.3)+.055*Math.cos(when*11)),0,1);
      const confidence=Math.round(98-45*f-(w.mode==='showers'?9*f:0));
      const chance=Math.round(clamp((rain+.012)*350,4+f*8,99-f*21));
      return {rain,chance,confidence,label:label(rain)};
    }
    function flow(v,target,dt,dry,r) {
      return clamp(v+dt*(target>v?(target-v)*3.25:-(v-target)*dry-(r<.05?.115:0)),0,1);
    }
    function refresh(w,elapsed) {
      const dt=elapsed/w.lapTime;
      let sum=0,rain=0,hi=0,lo=1;
      w.sectors.fill(0);
      for(let j=0;j<N;j++){
        const r=w.rain[j]=clamp(band(w,w.progress,w.axis[j]),0,1);
        const pool=w.pools[j], target=r*(.98+.27*pool),drain=1-.46*pool;
        if(!elapsed){
          w.water[j]=clamp(target*1.11,0,1);
          w.line[j]=clamp(target*.95,0,1);
        }else{
          w.water[j]=flow(w.water[j],target,dt,.76*drain,r);
          w.line[j]=Math.min(w.water[j],Math.max(0,flow(w.line[j],target,dt,1.22*drain,r)-w.passes[j]*(.004+.004*w.line[j])*(1-.67*r)));
        }
        w.passes[j]=0;
        const v=w.line[j];
        sum+=v;rain+=r;hi=Math.max(hi,v);lo=Math.min(lo,v);
        w.sectors[Math.floor(3*j/N)]+=v;
      }
      for(let i=0;i<3;i++)w.sectors[i]/=i===0?86:85;
      w.mean=sum/N;w.intensity=rain/N;w.max=hi;w.min=lo;
      if(w.mean*.82+hi*.18>.155||hi>.49)w.declared=true;
      w.restricted=hi>(w.restricted?.22:.33);
      w.serial++;
      if(w.serial%5===1||!elapsed)w.ahead=forecast(w,w.lapTime*.52);
      w.call=w.mean*.69+hi*.13+w.ahead.rain*.18;
    }
    function tick(w,dt) {
      w.clock+=dt;
      if(w.clock-w.elapsed<.4)return;
      const delta=w.clock-w.elapsed;
      w.elapsed=w.clock;
      w.progress=w.qualifying?-.18+.18*Math.min(1,w.clock/w.lapTime):w.clock/w.duration;
      refresh(w,delta);
    }
    function sample(a,f) {
      const i=Math.floor(f);
      return a[i&mask]+(a[(i+1)&mask]-a[i&mask])*(f-i);
    }
    function factor(k,d) {
      if(k==='W')return .71+.17*smooth(d/.45)-.094*smooth((d-.45)/.55);
      if(k==='I')return .81+.135*smooth(d/.215)-.43*smooth((d-.295)/.75);
      return 1-.66*(1-Math.exp(-1.85*d));
    }
    function aquaspeed(k,d) {
      return VS*((k==='W'?73:k==='I'?57:37)+90*(1-d));
    }
    function exposure(c,w) {
      const f=c.s*N/T.len,j=Math.floor(f)&mask;
      const edge=smooth((Math.abs(c.lat-T.off[c.idx])/SZ-.5)/3.6);
      const film=sample(w.line,f), outside=sample(w.water,f);
      c.water=film+(outside-film)*edge;
      c.rain=sample(w.rain,f);
      if(j!==c.cell&&Math.abs(c.u)>7*VS)w.passes[j]+=1-edge;
      c.cell=j;
      if(!c.pit)return;
      const k=c.pit.compound,depth=c.water;
      const onset=aquaspeed(k,depth);
      c.aqua=smooth((depth-.29)/.32)*smooth((Math.abs(c.u)-onset)/(20*VS));
      c.roadGrip=factor(k,depth)*(1-.43*c.aqua);
    }
    return {N,modes,init,event,forecast,wet,label,talent,compound,tick,factor,exposure,aquaspeed,sample};
  })();

  // Recompute only the next braking window, about five times a second per car.
  // Work backwards from each corner's lateral limit through the grip available on
  // the approach. The player's coloured braking guide uses exactly the same map.
  function wetProfile(c,w) {
    const p=c.pit,k=p.compound;
    if(w.max<.012&&!weather.wet(k)){c.wetMap=null;return;}
    const P=c.P,n=T.n,vc=c.prof.vc, ds=T.ds;
    const map=c.wetMap||(c.wetMap=new Float32Array(n));
    const span=Math.min(n-1,Math.ceil((KART?260:760)/ds));
    let v=110;
    for(let q=span;q>=0;q--){
      const i=(c.idx+q)%n, d=weather.sample(w.line,i*weather.N/n);
      const f=Math.min(1,p.grip*weather.factor(k,d)), speed=vc[i];
      const limit=speed>109.9?110:speed*Math.sqrt(f/(1+(1-f)*speed*speed*P.kl/(P.m*G)*.86));
      const a=grip(v,P)*f,b=v*v*T.kl[i];
      const brake=.91*Math.sqrt(Math.max(0,a*a-b*b))+P.kd*v*v/P.m;
      v=Math.min(limit,Math.sqrt(v*v+2*T.sl[i]*brake),d>.35?weather.aquaspeed(k,d)+2*VS:110);
      map[i]=v;
    }

  }
  function wetPlan(c,R,plan,manual) {
    const w=R.weather;
    if(!w)return;
    const skill=weather.talent(c.driver);
    c.wetRating=skill;
    c.wetBias=(sh(c.driver.id+'/crossover')-.5)*(.042+.00065*(100-skill));
    c.wetPace=clamp(1+(skill+LIFT*.65-83)*.00165,.952,1.022);
    const k=weather.compound(w.mean*.82+w.max*.18+(c.ai?c.wetBias:0));
    if(!manual&&(weather.wet(k)||KART||c.osq)){
      plan.start=k;plan.stops=[];
    }
    c.cell=-1;c.mapTick=0;c.aqua=0;c.water=0;c.rain=0;c.roadGrip=1;
  }

  function wetPitCall(c,R) {
    const w=R.weather,p=c.pit;
    if(!w||!c.ai||c.player||c.osq||KART||c.lap<1||c.lap>=R.laps||p.skip||R.mode!=='race')return;
    if(w.mean<.01&&w.max<.04&&w.ahead.rain<.05&&!weather.wet(p.compound)&&!p.weatherCall)return;
    // A team's marginal call can differ from its neighbour's. Weigh the loss
    // against laps left and the cost of a stop. A planned visit costs no extra.
    const d=clamp(w.call+c.wetBias,0,1), current=p.compound;
    const remaining=R.laps-c.lap, dry=stintTyre(remaining);
    let choice=weather.compound(d);
    if(choice==='S')choice=dry;
    const gain=weather.factor(choice,d)*COMPOUNDS[choice].grip-weather.factor(current,d)*p.grip;
    const scheduled=p.plan[0]?.lap===c.lap;
    const urgent=p.wear>.92||c.dmg.fwL+c.dmg.fwR>.64;
    const cost=(c.flag==='sc'?6:13)*SERIES.pitScale;
    const switchNow=choice!==current && (weather.wet(choice)||weather.wet(current)) &&
      (gain*Math.min(remaining,3)*w.lapTime*.81>cost || gain>.23 || (p.weatherCall&&gain>.048));
    const needDry=R.format==='feature'&&SERIES.mandatory&&remaining===1&&!w.declared&&compoundsUsed(c)<2;
    p.weatherCall=switchNow;
    p.call=scheduled||urgent||switchNow||needDry;
    if(!p.call)return;
    if(needDry&&choice===current)choice=current==='S'?'M':'S';
    if(weather.wet(choice)||weather.wet(current)||switchNow)p.plan.length=0;
    p.next=p.plan[0]?.lap===c.lap?p.plan[0].compound:choice;
  }


  const stintTyre = F3 ? n => rubbers.find(k => COMPOUNDS[k].life >= n) || 'H' : n => n <= 2 ? 'S' : n <= 3 ? 'M' : 'H';
  function strategy(laps, count = F3 ? (laps <= COMPOUNDS.H.life ? 0 : 1) : laps < 4 ? 0 : 1, reverse = false) {
    count = clamp(count, 0, Math.min(2,laps-1));
    const parts = count+1, stops = [];
    let lap = 0, start;
    for (let i=0; i<parts; i++) {
      const end = (reverse ? Math.ceil : Math.floor)(laps*(i+1)/parts);
      const compound = stintTyre(end-lap);
      if (!i) start = compound;
      else stops.push({lap, compound});
      lap=end;
    }
    return {start, stops, wing:'auto', assist:true};
  }
  function cleanPlan(plan, laps) {
    const value = plan || strategy(laps);
    const stops = [];
    if (Array.isArray(value.stops)) for (const s of value.stops) {
      if (stops.length === 2) break;
      if (s && Number.isInteger(s.lap) && s.lap > (stops.length ? stops[0].lap : 0) &&
          s.lap < laps && tyreChoices.includes(s.compound)) stops.push({lap:s.lap,compound:s.compound});
    }
    return {start:tyreChoices.includes(value.start) ? value.start : KART ? 'S' : 'M', stops,
      wing:['auto','change','keep'].includes(value.wing) ? value.wing : 'auto', assist:value.assist !== false};
  }
  // Signed metres from start/finish, with all service bays BEFORE the timing line.
  // Artist and simulation use the same offsets, including on anticlockwise tracks.
  function pitLayout(track) {
    return {side:track.inside || 1, entry:-305, manual:-232, limit:-193, clear:4, merge:116,
      speed:80/3.6, lane:track.W+5.8, stall:track.W+11.3, wall:track.W+1.6,
      boxes: TEAMS.map((_,i)=>-150+12*i)};
  }
  function pitDistance(c) {
    const gate=c.pit?.assist===false ? T.pit.manual : T.pit.entry;
    const d=T.len+gate-c.s;
    return d < 0 ? d+T.len : d;
  }
  // The radio edits one visit. Recheck the entry gate when accepting a call
  // because the car may have passed it while the message was on screen.
  function pitWindow(R) {
    const c=R.player,p=c?.pit;
    if (!p || SERIES.noPits || R.mode==='osq' || c.finished || c.out ||
        R.playerDone || p.phase || R.state==='red') return null;
    const gate=p.assist?T.pit.entry:T.pit.manual;
    const lap=Math.max(1,c.lap);
    const first=lap+Number(c.lap>0 && c.s>=T.len+gate);
    const last=R.mode==='practice'?first:R.laps-1;
    if(first>last)return null;
    const next=p.call && first===lap ? {lap,compound:p.next} :
      p.plan.find(s=>s.lap>=first && !(p.skip&&s.lap===lap));
    return {first,last,next:next?{lap:next.lap,compound:p.selected?p.next:next.compound}:null};
  }
  function changePlan(R,edit) {
    const win=pitWindow(R);
    if (!win || !edit) return false;
    const c=R.player,p=c.pit,lap=Math.max(1,c.lap),{compound,wing}=edit;
    if(edit.cancel ? !win.next : !Number.isInteger(edit.lap) || edit.lap<win.first ||
        edit.lap>win.last || !tyreChoices.includes(compound) ||
        !['auto','change','keep'].includes(wing))return false;
    // Keep any distinct, later planned visit. An extra manual call may have
    // been made ahead of the original schedule.
    const later=p.plan.filter(s=>s.lap>(win.next?.lap??lap));
    if(edit.cancel) {
      p.plan=later;
      p.call=false;p.skip=true;p.selected=false;
      p.next=later[0]?.compound||stintTyre(R.laps-lap);
    } else {
      if(weather.wet(compound)&&!R.weather)R.weather=weather.init({weather:'dry',laps:R.laps});
      p.plan=[{lap:edit.lap,compound},...later.filter(s=>s.lap>edit.lap)];
      p.call=edit.lap===lap;p.skip=!p.call;p.selected=false;
      p.next=compound;p.wing=wing;
    }
    return true;
  }
  // F2 Feature Race: at least one stop, using both dry compounds. F2 Sprint Race: no stop needed.
  function mandatoryPlan(plan, laps, flip) {
    if (laps < 2) return plan;
    if (!plan.stops.length) plan = strategy(laps, 1, flip);
    const used = new Set([plan.start, ...plan.stops.map(s => s.compound)]);
    if (used.size < 2) { const last = plan.stops[plan.stops.length - 1]; last.compound = plan.start === 'H' ? 'M' : plan.start === 'M' ? (laps - last.lap <= 2 ? 'S' : 'H') : 'M'; }
    return plan;
  }
  const compoundsUsed = c => new Set([c.pit.history[0]?.from || c.pit.compound, ...c.pit.history.map(h => h.to)]).size;
  function aiStrategy(c, laps, seed, format) {
    if (SERIES.noPits) return { start: 'S', stops: [], wing: 'auto', assist: true };
    if (F3) { const plan = strategy(laps); if (!plan.stops.length && plan.start !== 'H' && hash(seed * 5.3 + c.id * 2.9) < .3) plan.start = rubbers[rubbers.indexOf(plan.start) + 1]; return plan; }
    if (format === 'sprint') return strategy(laps, laps > 6 ? 1 : 0);
    if (format === 'feature') return mandatoryPlan(aiStrategyF1(c, laps, seed), laps, splitStops(c, seed));
    return aiStrategyF1(c, laps, seed);
  }
  // One box per team: the two cars take the early and the late version of a plan, so neither queues behind the other.
  const splitStops = (c, seed) => (hash(seed + teamIds.indexOf(c.team.id) * 31) > .5) !== (c.di % 2 === 1);
  function aiStrategyF1(c, laps, seed) {
    const a = hash(seed*3.13+c.id*1.7), flip = splitStops(c, seed);
    const n = laps<=2 ? 0 : laps===3 ? +(a<.37) : laps<=5 ? +(a<.72) : a < .29 ? 2 : 1;
    const plan = strategy(laps,n,flip);
    if (laps===2 && a < .27) plan.start='M';
    if (laps===3 && !n && a>.89) plan.start='H';
    if (laps===8 && n===1) {
      plan.start = flip ? 'M':'H';
      plan.stops[0] = {lap:flip ? 3:5,compound:flip ? 'H':'M'};
    }
    return plan;
  }
  function prepareLap(c,R) {
    const p=c.pit;
    if (!p || c.finished || c.out) return;
    while (p.plan.length && p.plan[0].lap<c.lap) p.plan.shift();
    const pending = p.plan[0];
    p.call = !!pending && pending.lap===c.lap;
    if(!p.selected) p.next = pending ? pending.compound : R.mode==='practice' ? 'S' : stintTyre(R.laps-c.lap);
    p.skip = false;
  }
  function setupPit(c,R,plan) {
    c.pit={plan:plan.stops, compound:plan.start, next:plan.stops[0]?.compound || 'S', selected:false,
      wing:plan.wing, assist:plan.assist, wear:0, heat:0, age:0, grip:1, tick:0, distance:0,
      box:T.pit.boxes[teamIds.indexOf(c.team.id)], phase:'', d:0, call:false, skip:false,
      history:[], service:0, elapsed:0, wait:0, last:0, change:false, fitted:false, serial:0};
  }
  function pitCommand(R,action) {
    if (R.mode==='osq' || SERIES.noPits) return false;
    const c=R.player,p=c?.pit;
    if (!p || c.out || c.finished || R.playerDone || (c.lap>=R.laps && !p.phase)) return false;
    if (action==='box') {
      if (p.phase) return false;
      // Once past turn-in the next legal visit would be on the following lap.
      const gate=p.assist ? T.pit.entry : T.pit.manual;
      if (c.lap>0 && c.s>=T.len+gate) return false;
      p.call=!p.call; p.skip=!p.call;
      return true;
    }
    if (!['','entry','lane','queue'].includes(p.phase)) return false;
    if (action==='tyre') {
      if(!R.weather)R.weather=weather.init({weather:'dry',laps:R.laps});
      p.next = tyreChoices[(tyreChoices.indexOf(p.next)+1)%tyreChoices.length];
      // A radio choice lasts until the next actual visit, even across a lap line.
      p.selected=true;
    }
    else if (action==='wing') p.wing = p.wing==='auto'?'change':p.wing==='change'?'keep':'auto';
    else return false;
    return true;
  }
  function tyreTick(c, R, dt) {
    const p=c.pit,w=R.weather;
    if(w){
      if(c.mapTick==null)wetPlan(c,R,{},true);
      c.mapTick-=dt;
      if(c.mapTick<=0){
        wetProfile(c,w);
        c.mapTick=.19+(c.id%5)*.009;
      }
      if((c.surfaceTick=(c.surfaceTick||0)-dt)<=0){
        c.surfaceTick=1/50;
        weather.exposure(c,w);
      }
    }
    p.tick+=dt;
    if (p.tick<.05) return;
    const laps=Math.abs(c.u)*p.tick/T.len, spec=COMPOUNDS[p.compound];
    p.tick=0;
    const stress=clamp(Math.max(c.slipF,c.slipR)-.92,0,2);
    if(c.derateAt && c.lap>=c.derateAt) {
      c.derateAt=0;c.P.iceS*=.925;c.P.ice*=.925;
      if(c.player)R.events.push({type:'derate',car:c});
    }
    p.age+=laps;
    // Tread temperature responds over several seconds. Crossing one wet patch
    // cools a rain tyre gradually and cannot reverse existing heat damage.
    const hot=p.compound==='W'?1-smooth(c.water/.46):p.compound==='I'?1-smooth(c.water/.19):0;
    const targetHeat=hot*clamp(Math.abs(c.u)/(35*VS),0,1);
    p.heat+=(targetHeat-p.heat)*(targetHeat>p.heat?.005:.013);
    const heat=1+p.heat*(p.compound==='W'?5.25:3.7);
    p.wear=Math.min(1,p.wear+laps*heat*c.P.wearFactor*(c.ai?.wearRate ?? 1)*(1+.38*stress+(c.surf>=2 ? .45 : 0))/spec.life);
    const fade=clamp((p.wear-.55)/.45,0,1);
    p.grip=spec.grip-.058*p.wear-.068*p.heat-.205*fade*fade-SERIES.cold*Math.max(0,1-p.age*SERIES.warm);
    if(w&&c.strategySerial!==w.serial){
      c.strategySerial=w.serial;
      wetPitCall(c,R);
    }
    if (SERIES.noPits || c.player || c.lap<1 || c.lap>=R.laps || p.call || p.skip || c.out || c.finished) return;
    // A broken nose or a set going off can bring the next scheduled stop forward.
    if (p.wear>.92 || c.dmg.fwL+c.dmg.fwR>.64) {
      if(w&&(w.max>.04||weather.wet(p.compound))){wetPitCall(c,R);return;}
      p.call=true;
      if (p.plan[0]?.lap===c.lap+1) p.plan.shift();
      p.next=stintTyre((p.plan[0]?.lap || R.laps)-c.lap);
    }
  }
  const smooth = t => { t=clamp(t,0,1); return t*t*(3-2*t); };
  function pitEvent(R,c,kind) {
    if (c.player) R.events.push({type:'pit',kind,car:c});
  }
  function tryEntry(c,R) {
    if (SERIES.noPits) return;
    const p=c.pit, a=T.pit;
    if (!p.call || c.lap<1 || c.lap>=R.laps || c.out || c.finished) return;
    const gate = p.assist ? a.entry : a.manual;
    if (c.prevS>=T.len+gate || c.s<T.len+gate || c.s-c.prevS>3) return;
    if (c.u < 1 || (!p.assist && a.side*c.lat < W-1.8)) {
      p.call=false; p.skip=true; pitEvent(R,c,'missed'); return;
    }
    p.weatherCall=false;
    p.phase='entry'; p.d=p.from=c.s-T.len; p.startLat=c.lat; p.startSpeed=c.u;
    p.startTime=R.t; p.serial=++R.pitSerial; p.fitted=false;
    p.wait=p.elapsed=p.service=0; p.change=false; p.call=false;
    c.sm=false; c.ers.otOn=c.ers.boost=false; c.ers.flow=0;
    c.exc=null; c.wrong=c.stuck=0; c.surf=0; c.slipF=c.slipR=0;
    c.absAct=c.tcAct=c.lockF=c.spinR=false;
    c.in.up=c.in.dn=c.in.ot=false; c.in.steer=0; c.sl.fill(0);
    pitEvent(R,c,'entry');
  }
  function startService(c,R) {
    const p=c.pit, D=c.dmg;
    p.phase='service';
    p.change=p.wing==='change'||(p.wing==='auto' && (D.lost.fwL || D.lost.fwR || D.fwL+D.fwR>=.22));
    // Reproducible variation per team, driver and visit, independent of rendering FPS.
    const key=R.pitSeed*17.3+c.id*47.9+p.history.length*7.1;
    const roll=hash(key+.71), f=hash(key+12), sharp=c.crew||0;
    p.quality=roll<.16+sharp?'Quick':roll>.90+sharp?'Slow':'Clean';
    p.tyreTime=p.quality==='Quick'?1.82+.24*f:p.quality==='Slow'?3.35+2.45*f:2.14+.65*f;
    p.tyreTime*=SERIES.pitScale;
    p.service=p.tyreTime+(p.change?3.25*SERIES.pitScale:0);
    p.old=p.compound; p.elapsed=0;
    pitEvent(R,c,'service');
  }
  function fitTyres(c) {
    const p=c.pit;
    c.mapTick=c.surfaceTick=0;c.wetMap=null;
    p.compound=p.next; p.age=p.wear=p.tick=p.heat=0; p.grip=COMPOUNDS[p.compound].grip-SERIES.cold;
    p.fitted=true; p.selected=false; c.tcF=1; c.ab.fill(1);
  }
  function finishService(c,R) {
    const p=c.pit;
    if (p.change) {
      c.dmg.fwL=c.dmg.fwR=0;
      delete c.dmg.lost.fwL; delete c.dmg.lost.fwR;
    }
    p.phase='release'; p.last=p.service; p.elapsed=p.service;
    p.history.push({lap:c.lap,from:p.old,to:p.compound,wing:p.change,quality:p.quality,time:p.service,wait:p.wait});
    pitEvent(R,c,'release');
  }
  function safeMerge(c,R) {
    // Project traffic to our merge point. A stationary car back at the line
    // cannot catch us, but a fast car coming down the straight can.
    const remaining=T.pit.merge-c.pit.d;
    const time=(Math.sqrt(c.u*c.u+20*remaining)-c.u)/10;
    for (const o of R.cars) if (o!==c && !o.out && !o.gone && !o.pit?.phase) {
      const d=wrapD(o.s-c.s);
      if (d>remaining+12 || d<-340)continue;
      if (o.u<3 && d<remaining-22)continue;
      const atMerge=d+Math.max(0,o.u)*time-remaining;
      if (Math.abs(atMerge)<18 || (d<16 && atMerge>=-23)) return false;
    }
    return true;
  }
  function pitPosition(c,p,v,dt) {
    const a=T.pit,d=p.d, s=d<0?d+T.len:d, i=Math.floor(s/T.ds)%T.n, j=(i+1)%T.n;
    const frac=s/T.ds-i, off=a.side*a.lane;
    let lat=off;
    if (d<a.limit) lat=p.startLat+(off-p.startLat)*smooth((d-p.from)/(a.limit-p.from));
    else if (d<p.box+19) lat+=a.side*(a.stall-a.lane)*smooth(1-Math.abs(d-p.box)/19);
    else if (d>24) lat+=(T.off[i]-off)*smooth((d-24)/(a.merge-24));
    const x=T.px[i]+(T.px[j]-T.px[i])*frac+T.lx[i]*lat;
    const z=T.pz[i]+(T.pz[j]-T.pz[i])*frac+T.lz[i]*lat;
    const yaw=Math.atan2(T.fx[i],T.fz[i])+Math.atan2(lat-c.lat,Math.max(.001,v*dt));
    const turn=Math.atan2(Math.sin(yaw-c.h),Math.cos(yaw-c.h));
    c.h+=clamp(turn,-dt*2.8,dt*2.8);
    c.steer=clamp(turn*2,-.4,.4); c.r=c.v=c.vlat=0;
    c.x=x; c.z=z; c.s=s; c.lat=lat; c.idx=i;
    const accel=(v-c.u)/dt;
    c.ax=clamp(accel,-18,12); c.ay=0; c.u=v;
    c.in.brk=accel<-.2 ? .55 : 0; c.in.thr=accel>.2 ? .65 : v>1 ? .18 : 0;
    c.gear=Math.min(c.P.gears.length,v<26?1:v<38?2:3); c.rpm=(4000+Math.min(7250,v*200))*c.P.lim/12000;
    c.vx=v*Math.sin(c.h); c.vz=v*Math.cos(c.h);
    c.smA=Math.max(0,c.smA-dt*5);
    for(let k=0;k<4;k++){ c.w[k]=v/c.P.R; c.wa[k]+=c.w[k]*dt; }
  }
  function pitStep(c,R,dt) {
    const p=c.pit,a=T.pit;
    if (p.phase==='service') {
      p.elapsed+=dt;
      if (!p.fitted && p.elapsed>=p.tyreTime*.68) {fitTyres(c);pitEvent(R,c,'fitted');}
      if (p.elapsed>=p.service) finishService(c,R);
      return;
    }
    let v=c.u, target=a.speed, stop=Infinity, follow=Infinity;
    if (p.phase==='entry') {
      const f=clamp((a.limit-p.d)/(a.limit-p.from),0,1);
      target=Math.sqrt(a.speed*a.speed+(p.startSpeed*p.startSpeed-a.speed*a.speed)*f);
    }
    if (p.phase==='lane' || p.phase==='queue') {
      p.phase='lane'; stop=p.box;
      for (const o of R.cars) {
        const other=o.pit;
        // wait for a team-mate who is ahead in the lane (or in the box); one stuck behind us would never get there
        if (o!==c && other?.phase && o.team===c.team && (other.d>p.d || (other.d===p.d && other.serial<p.serial)) && other.d<p.box+11) {
          stop=p.box-20; p.phase='queue'; break;
        }
      }
    }
    if (p.phase==='release') {
      // Give fast-lane cars priority while the crew holds the car in its box.
      for(const o of R.cars) {
        const other=o.pit;
        if(o!==c && other?.phase && other.box!==p.box && other.d>p.d-22 && other.d<p.d+7 &&
           (Math.abs(other.d-other.box)>12 || other.phase==='queue') && o.u>2) {
          p.wait+=dt; return;
        }
      }
      p.phase='exit';
    }
    if (p.phase==='exit' && p.d>=a.clear) {
      if (safeMerge(c,R)) p.phase='merge';
      else stop=24;
    }
    if (p.phase==='merge') {
      const ahead=T.w(c.idx+14);
      target=Math.min(48,T.vb[ahead]*.86);
    }
    // Follow traffic in the through lane, bypassing cars already pulled into a bay.
    for (const o of R.cars) {
      const q=o.pit;
      if (c===o || !q?.phase || q.d<p.d || (q.d===p.d && q.serial>p.serial)) continue;
      if (q.d-p.d>30 || Math.abs(o.lat-c.lat)>3.6) continue;
      if (p.phase==='lane' && p.box<=q.d-6.5) continue;
      const gap=q.d-p.d-6.5;
      target=Math.min(target, Math.max(0,o.u+gap*2.4));
      // A moving car is not a stationary obstacle. Match its speed without
      // leaving an entire braking distance empty in the queue.
      follow=Math.min(follow,Math.max(p.d,q.d-6.5));
      target=Math.min(target,Math.sqrt(o.u*o.u+28*Math.max(0,gap)));
    }
    v=Math.min(v+dt*(p.phase==='entry'?12:10),target);
    if (Number.isFinite(stop)) v=Math.min(v, Math.sqrt(28*Math.max(0,stop-p.d)));
    if (v<.1 && stop!==p.box) p.wait+=dt;
    p.d=Math.min(stop,follow,p.d+v*dt);
    if (p.phase==='entry' && p.d>=a.limit) { p.phase='lane'; v=Math.min(v,a.speed); }
    if (p.phase==='lane' && p.d>=p.box-.0001 && stop===p.box) {
      p.d=p.box; v=0; startService(c,R);
    }
    pitPosition(c,p,v,dt);
    if (p.d>=a.merge) {
      p.phase=''; c.steer=c.ax=c.ay=0; c.shiftT=0; c.clutch=1; c.in.thr=0; c.in.brk=0;
      if (c.ai) { c.ai.off=c.ai.tOff=c.lat-T.off[c.idx]; c.ai.pt=0; }
      p.history[p.history.length-1].laneTime=R.t-p.startTime;
      pitEvent(R,c,'merge');
    }
  }

  function createRace(o, qualifyingRivals = null) {
    const osq = o.mode === 'osq', attract = o.mode === 'attract', race = o.mode === 'race' || attract || osq;
    const R = { mode: o.mode, laps: osq ? 1 : o.mode === 'race' ? o.laps : Infinity, cars: [], t: 0, state: osq || o.mode === 'race' ? 'lights' : 'run',
      lightT: 0, lights: 0, goAt: 5.5 + Math.random() * 1.3, events: [], clock: 0, incs: [], clashes: [], wall: null, rules: rulesFor(o), fl: { zones: [], outs: [], sc: null, red: null, onT: 0, nSC: 0, restarts: 0 }, goT: 0, restart: false, fastest: null, player: null, playerDone: false, damage: o.damage === undefined ? 1 : o.damage };
    const rainy=!T.def.indoor&&((o.weather&&o.weather!=='dry')||weather.wet(o.strategy?.start)||
      (Array.isArray(o.strategy?.stops)&&o.strategy.stops.some(s=>weather.wet(s?.compound))));
    R.weather=rainy&&!attract?weather.init({...o,track:T.id},osq):null;
    R.pitSeed=o.seed || 1; R.pitSerial=0;
    R.series = SERIES.id; R.format = JR && o.mode === 'race' ? (o.format === 'sprint' ? 'sprint' : 'feature') : null;
    // Karting starts rolling: the field forms up two by two behind the pole-sitter at a set pace, red light on,
    // and the light turns green as the front row reaches the start. Nobody may accelerate before it does.
    R.rolling = !!SERIES.rolling && o.mode === 'race';
    if (R.rolling) R.state = 'rolling';
    const field=raceTeams(o);
    const seed = o.seed || 1, pTeam = field.find(t => t.id === o.team) || field[TEAMS.indexOf(MID)], pt = field.indexOf(pTeam), seat = clamp(o.seat | 0, 0, SEATS - 1);
    // drivers keep their real seats; the player takes one seat in the chosen team and the teammate is always on the grid
    const out = attract ? -1 : pt * SEATS + seat, mates = attract ? [] : Array.from({length: SEATS}, (_, k) => pt * SEATS + k).filter(i => i !== out);
    const roster = o.roster || profiles;
    const pool = roster.map((d, i) => i).filter(i => i !== out).sort((a, b) => mates.includes(b) - mates.includes(a) || hash(a + seed * 13) - hash(b + seed * 13));
    const nAI = race && (!osq || qualifyingRivals) ? Math.min(o.opp, pool.length) : 0;
    const fuel = KART ? 2 : osq ? 3 : o.mode === 'race' ? Math.min(70, 2 + 0.75 * o.laps) : 10;
    const entries = pool.slice(0, nAI).map(di => ({ di, team: field[Math.floor(di / SEATS)], rating:clamp((rr(roster[di],'pace')*.75+(roster[di].overall+LIFT)*.25-60)/40,0,1) }));
    if (!attract) entries.push({ di: -1, team: pTeam, rating: clamp((rr(roster[out],'qualifying')-60)/40,0,1) });
    const grid = o.mode === 'race' && o.grid;
    const qualified = grid && grid.length === entries.length && entries.every(e => grid.includes(e.di));
    if (qualified) {
      entries.sort((a,b) => grid.indexOf(a.di) - grid.indexOf(b.di));
    } else {
      // Default grid without qualifying, based on car speed, driver rating and a little luck.
      for (const e of entries) e.q = profFor(e.team).est * (1 - 0.006 * e.rating) + (hash(seed * 7.1 + e.di * 3.3) - 0.5) * 0.6;
      entries.sort((a, b) => a.q - b.q);
    }
    // F2 Sprint Race: the top ten from qualifying start in reverse order
    const rev = Math.min(SERIES.reverse, entries.length);
    if (R.format === 'sprint') entries.splice(0, rev, ...entries.slice(0, rev).reverse());
    entries.forEach((e, k) => {
      const isP = e.di < 0, c = newCar(k, roster[isP ? out : e.di].name, e.team, fuel), old = e.team.alt;
      // Only one set of a new part arrived: the other car runs last week's specification. It is still the same garage.
      if (old && old.seat === (isP ? seat : e.di % SEATS)) { c.P = carP(old, fuel); c.prof = profFor(old); c.oldSpec = old.part; }
      c.driver = roster[isP ? out : e.di]; c.num = c.driver.num; c.di = e.di;
      // A weak power unit occasionally needs a protective power reduction.
      // Key it by event and driver so a restart never rerolls the fault.
      if(o.mode==='race' && e.team.specKey && sh(c.driver.id+'/'+e.team.specKey+'/thermal')>e.team.rel)
        c.derateAt=1+Math.floor(sh(e.team.specKey+'/'+c.driver.id+'/laps')*R.laps);
      if (osq) {
        place(c, 0, 0);
        c.osq = true; c.lap = c.maxLap = 1; c.sec = 0; c.ers.mode = 2;
      } else if (R.rolling) {
        // two columns at formation speed, the pole-sitter on the inside of the first corner
        const col = (k % 2 ? -1 : 1) * (T.inside || 1);
        place(c, T.len - formUp() - Math.floor(k / 2) * SERIES.grid, col * 1.35);
        c.roll = { k, lat: col * 1.35, v: rollPace() };
      } else place(c, T.len - 14 - k * SERIES.grid, (k % 2 ? -1 : 1) * 3.2);
      c.ers.start = R.state !== 'run';
      if (isP) { c.player = true; c.auto = o.auto; c.assist = o.assist; c.trace = new Float32Array(Math.ceil(T.len / 10) + 2); R.player = c; }
      else {
        // Keep a driver's pace and reaction traits when qualifying changes their grid slot.
        const driver = osq || qualified ? e.di : k;
        const skill = o.diff * (0.975 + 0.04 * e.rating) * (0.996 + 0.008 * hash(driver * 3.7 + seed));
        c.ai = newAI(skill, osq || qualified ? seed * 23 + e.di : k);
        applyDriver(c.ai,c.driver,osq);
        c.ai.off = c.ai.tOff = c.lat - T.off[c.idx];
      }
      c.hold = R.state !== 'run' && !R.rolling;
      if (R.rolling) { c.u = rollPace(); c.vx = c.u * Math.sin(c.h); c.vz = c.u * Math.cos(c.h); c.w.fill(c.u / c.P.R); c.clutch = 1; c.rpm = c.u / c.P.R * c.P.gears[0] * 9.5493; }
      else if (!c.hold) { c.u = 0; }
      if (!attract && (race || o.strategy || R.weather)) {
        const plan = osq ? {start:'S', stops:[]} : isP ? cleanPlan(o.strategy, o.laps || 3) : aiStrategy(c,R.laps,seed,R.format);
        wetPlan(c,R,plan,isP&&!osq&&!!o.strategy);
        if (!race || SERIES.noPits) plan.stops=[];
        setupPit(c,R,plan);
        if(R.weather)weather.exposure(c,R.weather);
        if (plan.stops[0]?.lap===1) c.pit.call=true;
      }
      if (osq && !isP) qualifyingRivals.push(c);
      else R.cars.push(c);
    });
    if (o.mode === 'race' && o.politics && !KART) openWall(R, o.politics, seed);
    return R;
  }
  const rollPace = () => T.def.pace || SERIES.pace, formUp = () => T.def.form || 130;
  function rollingStart(R, dt) {
    R.lightT += dt; R.lights = 5;
    const order = [];
    for (const c of R.cars) if (c.roll) order[c.roll.k] = c;
    const lead = order[0];
    for (const c of R.cars) {
      if (!c.roll) continue;
      const k = c.roll.k;
      // keep station: the car two places ahead is in the same column; the front row runs at the pace
      const ref = k >= 2 ? order[k - 2] : k === 1 ? lead : null;
      const pace = rollPace(); let v = pace;
      if (ref) { const want = k === 1 ? 0 : SERIES.grid, gap = wrapD(ref.s - c.s); v = clamp(ref.u + (gap - want) * 0.7, pace - 5, pace + 4); }
      c.roll.v = v;
    }
    const toLine = T.len - lead.s;
    if ((toLine > 0 && toLine < 22) || lead.s < T.len / 2 || R.lightT > 40) {
      lightsOut(R);
      for (const c of R.cars) delete c.roll;
      R.events.push({ type: 'go', rolling: true });
    }
  }
  function update(R, dt) {
    if (R.mode === 'osq' && R.playerDone) return;
    if (R.state === 'red') { R.clock += dt; if ((R.fl.red.t += dt) > R.fl.red.wait) restartRace(R); return; }
    if (R.state === 'rolling') rollingStart(R, dt);
    if (R.state === 'lights') {
      R.lightT += dt; R.lights = Math.min(5, Math.floor(R.lightT));
      if (R.lightT >= R.goAt) { lightsOut(R); for (const c of R.cars) { if (c.ai) c.holdT = c.ai.react; else c.hold = false; } R.events.push({ type: 'go' }); }
    }
    const cars = R.cars, L = T.len;
    if(R.weather&&R.state==='run')weather.tick(R.weather,dt);
    R.clock += dt;
    for (const c of cars) {
      if (c.gone) continue;
      if (c.pit?.phase) { pitStep(c,R,dt); c.moved=false; continue; }
      if (c.pit && R.state==='run' && !c.out && !c.finished) tyreTick(c,R,dt);
      if (c.holdT > 0) { c.holdT -= dt; if (c.holdT <= 0) c.hold = false; }
      c.draft = 1; c.dirty = 1;
      // AI uses the same neighbours and wrapped distances as the slipstream.
      const driving = c.ai && !c.hold;
      let push = 0, blk = null, bg = 1e9;
      for (const o of cars) {
        if (o === c || o.gone || o.pit?.phase) continue;
        let d = o.s - c.s; if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
        if (d <= -6 * VL || d >= 80 * VL) continue;
        const dl = o.lat - c.lat, gap = Math.abs(dl);
        if (driving) {
          if (d > 0 && d < 45 * VL && gap < 2.3 * SZ && d < bg && !(gap > 0.8 * SZ && lets(o, c))) { bg = d; blk = o; }
          if (d < 6 * VL && gap < 3.2 * SZ) push += (dl > 0 ? -1 : 1) * (3.2 * SZ - gap);
        }
        // the tow; karts have no wings, so no dirty air either
        if (d > 0 && gap < 1.8 * SZ) { c.draft = Math.min(c.draft, 1 - 0.3 * (1 - d / (80 * VL))); if (d < 25 && !KART) c.dirty = Math.min(c.dirty, 1 - 0.1 * (1 - d / 25)); }
      }
      if (driving) aiDrive(c, cars, R.t, dt, blk, bg, push);
      const prevIndex = c.idx;
      step(c, dt); locate(c);
      // Repeat the search only if its window changed or contact displaced the car.
      c.moved = prevIndex !== c.idx;
      c.vlat = c.vx * T.lx[c.idx] + c.vz * T.lz[c.idx];
    }
    for (let i=0; i<cars.length; i++) {
      const a=cars[i]; if(a.gone || a.pit?.phase) continue;
      for(let j=i+1;j<cars.length;j++) {
        const b=cars[j]; if(!b.gone && !b.pit?.phase) collide(a,b,R);
      }
    }
    for (const c of cars) {
      if (c.gone) continue;
      if (c.moved) locate(c);
      if (c.pit?.call && !c.pit.phase) tryEntry(c,R);
      if (c.pit?.phase) { timing(c,R,dt); continue; }
      if (!c.test) wall(c,R);
      timing(c,R,dt); recover(c,R,dt);
      if (!c.osq) stewardTick(c,R,dt);
    }
    if (R.state === 'run' && R.incs.length) stewardIncidents(R);
    flagTick(R, dt);
    if (R.wall) wallTick(R, dt);
    if (R.state === 'run') R.t += dt;
  }
  const total = c => c.lap * T.len + c.s;
  const rank = c => c.finished ? 0 : c.out ? 2 : 1;
  function standings(R) {
    return R.cars.slice().sort((a, b) => rank(a) - rank(b) || (a.finished ? (a.finishT + a.pen.time) - (b.finishT + b.pen.time) : total(b) - total(a)));
  }
  // Workers receive the already sampled circuit and pace profiles. No network,
  // renderer or Three.js dependency is needed to drive the qualifying laps.
  function qualifyingSnapshot(options) {
    const maps=Object.fromEntries(raceTeams(options).flatMap(t=>t.alt?[t,t.alt]:[t]).map(t=>[t.id,profFor(t)]));
    const {w, profile, ...track} = T;
    return {track, profiles:maps, series:SERIES.id};
  }
  function qualifyingRow(c) {
    return {di:c.di, name:c.name, team:c.team.id, sectors:c.secT.slice(),
      time:c.finished && !c.lapInv ? c.finishT : null,
      reason:c.out ? 'DNF' : c.lapInv ? 'Deleted' : !c.finished ? 'No time' : ''};
  }
  // Stable order for ties. An unclassified player joins the back of the grid.
  function qualifyingOrder(rows) {
    return rows.slice().sort((a,b) => a.time===b.time ? 0 : (a.time ?? Infinity) - (b.time ?? Infinity));
  }
  const ghostHz = 20, sampleTicks = Math.round(1 / (ghostHz * H));
  function* qualify(options) {
    const rivals = [], base = createRace({...options, mode:'osq'}, rivals);
    const rows = [];
    let replay = null, best = Infinity;
    for (const c of rivals) {
      // Each rival drives alone from the identical start. Skip only the wait
      // at the red lights. update() still applies each driver's reaction time.
      // Never let a previous qualifying run dry the road for the next entry.
      const R = {...base, cars:[c], player:null, lightT:base.goAt, events:[], incs:[],
        weather:base.weather?weather.init({...options,track:T.id},true):null};
      const path = [c.x, c.z, c.h, 0];
      for (let i=1; !c.finished && !c.out && R.t < 300; i++) {
        update(R, H);
        if (i % sampleTicks === 0 || c.finished) path.push(c.x, c.z, c.h, total(c) - T.len);
        if (i % 960 === 0) yield null;  // time-sliced fallback on the main thread
      }
      const row = qualifyingRow(c);
      rows.push(row);
      if (row.time !== null && row.time < best) {
        best = row.time;
        replay = new Float32Array(path);
      }
      yield {completed:rows.length, total:rivals.length};
    }
    return {rows:qualifyingOrder(rows), replay};
  }
  // ---------- Race engineers ----------
  // One for each car, so team-mates never share a voice on the radio. Read is how early they trust a forecast, strategy how
  // well they judge a stop. The junior teams share a pool of names, spread so that nobody works for two cars in a series.
  const CREWS = {
    mercedeez: [['Alex Ward', 92, 91], ['Robin Hale', 84, 86]], ferrarei: [['Luca Bassi', 83, 76], ['Dario Conti', 78, 81]], redbulb: [['Erin Beck', 90, 94], ['Jonas Krol', 80, 79]],
    mclaran: [['Sam Mercer', 93, 87], ['Priya Nair', 88, 92]], racingbulbs: [['Marco Riva', 79, 75], ['Chiara Sarti', 73, 80]], alpain: [['Camille Rey', 74, 71], ['Louis Perrin', 70, 75]],
    haaz: [['Jess Cole', 76, 80], ['Dan Whitlock', 78, 70]], oddi: [['Felix Haas', 78, 73], ['Nora Stein', 82, 77]], willyams: [['Ben Walsh', 85, 82], ['Holly Marsh', 79, 84]],
    faston: [['Eva Cruz', 86, 84], ['Gareth Lyle', 81, 74]], calidac: [['Nico West', 72, 69], ['Tessa Boyd', 75, 73]]
  };
  const POOL = ['Eli Park', 'Noah Bell', 'Iris Meier', 'Anna Serra', 'Joe Hill', 'Lena Falk', 'Owen Frost', 'Theo Moss', 'Rae Ellis', 'Elio Costa', 'Finn Rose', 'Ren Ito', 'Stef Martin', 'Max Ross',
    'Kit Scott', 'Ari Chen', 'Ines Vidal', 'Jules Roy', 'Mara Webb', 'Evan Cole', 'Alex Silva', 'Dana Flynn', 'Oscar Lund', 'Petra Novak', 'Hugo Blanc', 'Samir Rao', 'Greta Olsen', 'Milo Grant',
    'Tara Quinn', 'Leo Fabbri', 'Nadia Wolf', 'Callum Reid', 'Yuki Mori'];
  function crewFor(team, seat = 0) {
    const i = Math.max(0, seat | 0), id = 'eng/' + team + '/' + i;
    if (CREWS[team]) { const [name, read, strategy] = CREWS[team][i] || CREWS[team][0]; return { id, team, name, read, strategy }; }
    const s = ['f2', 'f3', 'kart'].find(k => LADDER[k].some(t => t.id === team)) || 'f2', at = Math.max(0, LADDER[s].findIndex(t => t.id === team)), ix = at + (s === 'f3' ? 11 : 0) + i * LADDER[s].length;
    return { id, team, name: POOL[ix % POOL.length], read: 65 + (ix * 17 + 15) % 21, strategy: 63 + (ix * 13 + 12) % 22 };
  }

  // ---------- Career: a single driver and market across all four championships ----------
  // Plain data in, plain data out (no DOM, no storage) so it runs in Node and can grow later:
  // contracts, R&D and budgets can hang off the same save. v is the save format version.
  const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  // ---------- Your own driver ----------
  // A career driver is a full profile (the same fields as the grid's), stored in the save with fractional ratings so
  // small changes add up. Ratings are reputation: they never change the car the player drives.
  const NATIONS = ['Argentina', 'Australia', 'Austria', 'Belgium', 'Brazil', 'Britain', 'Canada', 'China', 'Colombia', 'Czechia', 'Denmark',
    'Estonia', 'Finland', 'France', 'Germany', 'Hungary', 'India', 'Ireland', 'Italy', 'Japan', 'Malaysia', 'Mexico', 'Monaco', 'Netherlands',
    'New Zealand', 'Norway', 'Poland', 'Portugal', 'South Africa', 'South Korea', 'Spain', 'Sweden', 'Switzerland', 'Thailand', 'United States', 'Venezuela'];
  const PERF = ['pace', 'qualifying', 'racecraft', 'consistency', 'tyres', 'starts', 'experience'];
  const ROOKIE = { pace: 72, qualifying: 71, racecraft: 68, consistency: 66, tyres: 68, starts: 70, experience: 10, feedback: 58, aggression: 60, ambition: 82, loyalty: 60, adaptability: 72, professionalism: 65, ego: 52 };
  const overallF = p => Object.entries(weights).reduce((n, [key, w]) => n + p[key] * w, 0) / 100;
  // teams from the fastest car to the slowest on the current circuit
  const carOrder = () => TEAMS.slice().sort((a, b) => profFor(a).est - profFor(b).est).map(t => t.id);
  const roundsF1=TRACKS.filter(t=>!t.kart && t.real).map(t=>t.id);
  const path=['kart','f3','f2','f1'];
  const steps={
    kart:{name:'Karting',start:15,cut:8,rounds:TRACKS.filter(t=>t.kart).map(t=>t.id),offset:17},
    f3:{name:'Formula 3',start:16,cut:6,rounds:roundsF1.filter(t=>!['montreel','marinabae'].includes(t)),offset:10},
    f2:{name:'Formula 2',start:17,cut:4,rounds:roundsF1,offset:4},
    f1:{name:'Formula 1',start:19,rounds:roundsF1,offset:0}
  };
  const rules=steps[SID], up=path[path.indexOf(SID)+1];
  const calendar=JR ? rules.rounds.flatMap(t=>[t,t]) : rules.rounds;
  const roundsIn=C=>C.closed?C.round:calendar.length;   // rounds in this season: a kart season finished before Worrington joined had three
  const orderFor=s=>LADDER[s].slice().sort((a,b)=>a.last-b.last).map(t=>t.id);
  const rosterSize=s=>s==='kart'||s==='f3'?3:2;
  function rookieFor(s) {
    const p={...ROOKIE};
    for(const k of PERF) if(k!=='experience')p[k]-=steps[s].offset;
    p.experience=({kart:3,f3:6,f2:9,f1:10})[s];
    return p;
  }
  const career = {
    POINTS, NATIONS, PERF, ROOKIE:rookieFor(SID), carOrder, steps, path, rookieFor,
    format: C=>JR?(C.round%2?'feature':'sprint'):null,
    laps: C=>JR && C.round%2===0?Math.max(2,Math.round(C.laps*.6)):C.laps,
    progress, choices, takeSeat, academyName:id=>academies[id], backingTarget,
    numbers:s=>({f1:profilesF1,f2:profilesF2,f3:profilesF3,kart:profilesKart})[s].map(p=>p.num),
    // offers for a new driver: three seats with the lower teams (the weaker driver of each makes way) and three
    // junior programmes plus the independent route; fixed by name and nationality so they cannot be re-rolled
    // Teams a programme places its juniors with: its own team unless that is a top-four car, an engine maker's
    // customer teams outside the top four, and Racing Bulbs for Red Bulb. Independent drivers get open offers only.
    partners(academy) {
      if(SID!=='f1')return partnersFor(SID,academy);
      const at = academyTeam[academy] || academy, me = TEAMS.find(t => t.id === at); if (!me) return [];
      const order = carOrder(), top = order.slice(0, 4);
      return order.filter(id => !top.includes(id) && (id === at || (me.pu === me.id && TEAMS.find(t => t.id === id).pu === me.pu) || (at === 'redbulb' && id === 'racingbulbs')));
    },
    // offers for a new driver, fixed by name and nationality so they cannot be re-rolled: three junior programmes plus
    // the independent route, then three seats. With a programme, one seat comes through it (a partner team, see
    // partners()); the rest come from the five slowest teams. The weaker driver of each team makes way.
    offers(name, nation, academy) {
      if(SID!=='f1')return juniorOffers(name,nation,academy);
      const seed = String(name).trim().toLowerCase() + '|' + nation, order = carOrder(), pick = (list, n) => list.slice().sort((a, b) => sh(seed + a) - sh(seed + b)).slice(0, n);
      const progs = pick(Object.keys(academies).filter(k => !['test', 'gazebo', 'hondo', 'independent'].includes(k)), 3).concat('independent')
        .map(id => ({ id, name: academies[id], team: id === 'independent' ? null : academyTeam[id] || id, partners: id === 'independent' ? [] : career.partners(id) }));
      const via = academy && academy !== 'independent' ? pick(career.partners(academy), 1)[0] : null;
      const ids = (via ? [via] : []).concat(pick(order.slice(-5).filter(id => id !== via), via ? 2 : 3)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
      const seats = ids.map(id => {
        const ti = TEAMS.findIndex(t => t.id === id), ds = [...Array(SEATS).keys()].map(k => profiles[ti * SEATS + k]);
        const out = ds.reduce((m, d, k) => d.overall < ds[m].overall ? k : m, 0), mate = ds[out === 0 ? 1 : 0];
        const rank = order.indexOf(id) + 1, target = rank <= 7 ? 'Regular points' : rank <= 9 ? 'Points when it counts' : 'Beat your team-mate';
        return { team: id, seat: out, replaces: ds[out].name, mate: mate.name, mateOvr: mate.overall, rank, target, via: id === via ? academies[academy] : null };
      });
      return { seats, progs };
    },
    newDriver({ name, nation, num, team, academy }) {
      const given = {}; given[team] = 72;
      const p = { id: 'you', name, num, nation, born: null, age: rules.start, academy: academies[academy] || academies.independent, academyId: academyTeam[academy] || academy || 'independent',
        series: SID, debut: 2027, ...rookieFor(SID), custom: true, report: 'A rookie with everything to prove.', links: fillLinks('you|' + name, SID, academy || 'independent', given),
        season: { rank: 0, points: 0, wins: 0, podiums: 0, qWins: 0, qLosses: 0, rWins: 0, rLosses: 0 } };
      p.overall = overall(p); p.potential = 94;
      return p;
    },
    // laps: the race length, fixed for the whole career; me: your own driver (else the seat's driver is yours)
    create(team, seat, laps, me) {
      const ti = Math.max(0, TEAMS.findIndex(t => t.id === team)), s = clamp(seat | 0, 0, SEATS - 1);
      const driver = me ? career.newDriver({ ...me, team: TEAMS[ti].id }) : { ...profiles[ti * SEATS + s], links: { ...profiles[ti * SEATS + s].links } };
      const C = { v: 1, series:SID, team: TEAMS[ti].id, seat: s, name: driver.name, laps: clamp(laps | 0 || 3, 1, 99), driver, season: 1, round: 0, results: [], history: [], form: [] };
      C.base = career.snap(C);
      C.confidence = driver.academyId==='independent'?0:65;
      return career.market.setup(C,me?.developmentSeed??Math.floor(Math.random()*4294967296));
    },
    snap: C => Object.fromEntries(PERF.map(k => [k, C.driver[k]]).concat([['overall', overallF(C.driver)]])),
    // the grid as this career sees it: your driver in your seat
    roster(C) {
      if(!C?.market)return profiles.slice();
      return C.series==='f1'?career.market.grid(C):C.market.juniors[C.series].slice();
    },
    // Ratings after a round. Each part is scored in rough 'places': qualifying and the race against what the car should
    // manage (its pace rank), against the team-mate, against the drivers around you (beating better drivers in cars at
    // least as quick counts, losing to weaker ones in cars no quicker costs), best lap against the team-mate, and the
    // result against your own recent form. A retirement always hurts, whatever the team-mate did. Short races move less;
    // gains shrink near your potential and losses shrink at low ratings.
    rate(C, e) {
      const D = C.driver, rows = e.rows, me = rows.find(r => r.player); if (!D || !me) return null;
      const mates=rows.filter(r=>!r.player && r.team===C.team);
      const tm=mates[0], order=e.order||carOrder(), myR=order.indexOf(C.team);
      // Spec machinery has no two-car F1 pace target. Compare drivers on the same scale.
      const exp=SID==='f1'?2*myR+1.5:(rows.length+1)/2;
      const w = clamp(.5 + (e.laps || C.laps || 3) * .08, .6, 1.2)*(JR?.67:1), ovr = {}, notes = [];
      for (const p of career.roster(C)) ovr[p.name] = p.overall;
      let sQ = 0, sR, sO = 0, sP = 0;
      if (me.grid && e.format!=='sprint') { sQ = clamp((exp - me.grid) / 3, -2.5, 2.5);
        if(tm && tm.grid) {
          const ahead=mates.filter(r=>me.grid<r.grid).length;
          sQ+=.9*(2*ahead/mates.length-1);
          notes.push(mates.length>1?'Qualified ahead of '+ahead+' of '+mates.length+' team-mates':ahead?'Out-qualified your team-mate':'Out-qualified by your team-mate');
        } }
      if (me.out) { sR = -2.5; notes.push('Retired (' + (me.why || 'DNF') + ')'); }
      else {
        sR = clamp((exp - me.pos) / 3, -2.5, 2.5);
        if(tm) {
          sR+=mates.reduce((n,r)=>n+(r.out?.4:me.pos<r.pos?1:-1),0)/mates.length;
          if(mates.length>1)notes.push('Beat '+mates.filter(r=>r.out||me.pos<r.pos).length+' of '+mates.length+' team-mates');
          else if(!tm.out)notes.push(me.pos<tm.pos?'Finished ahead of your team-mate':'Finished behind your team-mate');
        }
        for (const o of rows) if (o !== me && !mates.includes(o)) {
          const oR = order.indexOf(o.team), oo = ovr[o.name] || 80, beat = !o.pos || me.pos < o.pos;
          if (beat && (SID==='f1'?oR<=myR:oo>D.overall)) sO += .12 + (oo > D.overall ? .08 : 0);
          if (!beat && (SID!=='f1'||oR>=myR) && oo <= D.overall) sO -= .15;
        }
        sO = clamp(sO, -1.2, 1.2);
        if(sO>=.5)notes.push(SID==='f1'?'Beat drivers in quicker cars':'Beat higher-rated rivals');
        else if(sO<=-.4)notes.push(SID==='f1'?'Beaten by drivers in slower cars':'Beaten by lower-rated rivals');
        if(SID==='f1'){const exceeded = exp - me.pos; if (exceeded >= 3) notes.push('Beat what the car should manage'); else if (exceeded <= -4) notes.push('Below what the car should manage');}
      }
      const times=mates.map(r=>r.best).filter(Boolean);
      if(me.best && times.length){const mean=times.reduce((a,b)=>a+b)/times.length;sP=clamp((mean-me.best)/mean*250,-2,2);}
      if (me.best && career.fastest(e) === me.name) { sP += .3; notes.push('Fastest lap'); }
      if (me.pen) notes.push('Penalty (+' + me.pen + ' s)');
      const S = .3 * sQ + .5 * (sR + sO) + .2 * sP, form = C.form || (C.form = []);
      const avg = form.length >= 2 ? form.reduce((a, b) => a + b, 0) / form.length : S, sF = clamp((S - avg) * .25, -.4, .4);
      if (form.length >= 2 && S - avg > 1.2) notes.push('Above your recent form'); else if (form.length >= 2 && S - avg < -1.2) notes.push('Below your recent form');
      form.push(+S.toFixed(2)); if (form.length > 5) form.shift();
      const raw = {
        pace: .22 * sP + .12 * (sR + sO) + .1 * sQ + sF,
        qualifying: .32 * sQ + .05 * sP,
        racecraft: me.out ? -.4 : .14 * (sR + sO) + .12 * clamp((me.grid ? me.grid - me.pos : 0) / 3, -2, 2) - (me.pen ? .4 : 0),
        consistency: me.out ? -1.6 : .25 - (me.pen ? .35 : 0) + .05 * sR,
        tyres: me.out ? 0 : (me.laps >= 3 ? .1 : .04) * (sR + sO) + (me.laps >= 3 ? .1 : 0),
        starts: me.l1 && me.grid ? .3 * clamp((me.grid - me.l1) / 2, -2, 2) : 0 };
      const before = overallF(D), d = {};
      for (const k of PERF) {
        let v;
        if (k === 'experience') v = (100 - D.experience) * .012 * (me.out ? .5 : 1);   // laps are what teach
        else { v = raw[k] * w; v *= v > 0 ? clamp((D.potential - D[k]) / 20, .1, 1.3) : clamp((D[k] - 40) / 35, .3, 1.2); }
        const nv = clamp(D[k] + v, 1, 99); d[k] = +(nv - D[k]).toFixed(2); D[k] = +nv.toFixed(3);
      }
      D.overall = overall(D); d.overall = +(overallF(D) - before).toFixed(2);
      return e.rate = { d, notes, score: +S.toFixed(2) };
    },
    calendar: () => calendar.slice(),
    // who took pole (grid slot 1, set by qualifying) and the fastest lap in a round
    pole: e => e.format==='sprint'?null:(e.rows.find(r => r.grid === 1) || {}).name,
    fastest: e => { if(e.simulated&&e.fastest)return e.fastest; let b = null; for (const r of e.rows) if (r.best > 0 && (!b || r.best < b.best)) b = r; return b && b.name; },
    // final order of a race: finishers by position, then the cars still running, retirements last (no points)
    classify(R) {
      let pos = 0;
      // cars still running (the player left early) get a projected time at the leader's average speed, marked est
      // total() starts near one lap (the grid sits behind the line, lap 0) and the flag falls at laps + 1
      const end = (R.laps + 1) * T.len, run = R.t - (R.goT || 0), v = run > 0 ? Math.max(...R.cars.map(c => c.finished ? R.laps * T.len / Math.max(1, c.finishT - (R.goT || 0)) : (total(c) - T.len) / run)) : 0;
      return standings(R).map(c => {
        const out = !!c.out, p = out ? 0 : ++pos;
        // grid slot, laps done, race time with penalties, best lap and why a car retired: for the per-round results view
        const row = { name: c.driver ? c.driver.name : c.name, team: c.team.id, pos: p, out, points: POINTS[p - 1] || 0, player: !!c.player,
          grid: c.id + 1, l1: c.l1 || 0, laps: Math.max(0, c.lap - 1), time: c.finished ? +(c.finishT + c.pen.time).toFixed(3) : null, best: c.bestLap ? +c.bestLap.toFixed(3) : 0, pen: c.pen.time || 0 };
        if (out) row.why = c.why || 'DNF';
        else if (!c.finished && v > 0) { row.time = +(R.t + Math.max(0, end - total(c)) / v).toFixed(3); row.est = true; }
        return row;
      });
    },
    trackOf: C => career.calendar()[C.round],
    done: C => !!C.closed || C.round >= career.calendar().length,
    record(C, R) {
      if (career.done(C)) return null;
      if (C.market?.reserve) return null;
      if(C.series!==SID || (R.series && R.series!==SID) || (JR && R.format!==career.format(C))) return null;
      const order=SID==='f1' && R.player.team.specKey ?
        [...new Map(R.cars.map(c=>[c.team.id,profFor(c.team).est])).entries()].sort((a,b)=>a[1]-b[1]).map(row=>row[0]):carOrder();
      const entry = { season:C.season,round:C.round,order,track:career.trackOf(C),rows:career.classify(R),format:R.format||null,laps:R.laps,
        orders:wallReport(R)||[],clashes:contacts(R),...(R.heed?{heed:R.heed.slice()}:{}) };
      if(SID!=='f1') scoreJunior(C,entry,R);
      C.results.push(entry); C.round++;
      if(KART)C.rounds=calendar.length;
      career.rate(C, entry);
      if(SID!=='f1') {
        archive.capture(C,C.series,entry,C.round-1);
        reviewBacking(C,entry);
        career.market.background(C);
        career.politics.round(C,entry,C.series);
        career.market.press.junior(C,entry);
        career.politics.tell(C,C.series);
      } else if(C.market) career.market.finishRound(C, entry);
      return entry;
    },
    standings(C) {
      const table = {};
      for (const e of C.results) for (const r of e.rows) {
        const d = table[r.name] || (table[r.name] = { name: r.name, team: r.team, points: 0, wins: 0, podiums: 0, poles: 0, fl: 0, best: 99, starts: 0 });
        d.points += r.points; d.starts++; d.team = r.team;
        if (r.pos === 1) d.wins++;
        if (r.pos && r.pos <= 3) d.podiums++;
        if (r.pos && r.pos < d.best) d.best = r.pos;
      }
      for (const e of C.results) for (const [k, n] of [['poles', career.pole(e)], ['fl', career.fastest(e)]]) if (table[n]) table[n][k]++;
      return Object.values(table).sort((a,b)=>{
        if(a.points!==b.points)return b.points-a.points;
        if(SID==='f1')return b.wins-a.wins || a.best-b.best || a.name.localeCompare(b.name);
        // Count back every finishing place before falling back to qualifying.
        const finishes=d=>C.results.map(e=>e.rows.find(r=>r.name===d.name)?.pos||99).sort((x,y)=>x-y);
        const x=finishes(a),y=finishes(b);
        for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];
        return b.poles-a.poles || a.name.localeCompare(b.name);
      });
    },
    // constructors: every team's drivers' points together; teams yet to score are listed too
    teamStandings(C) {
      const ros = career.roster(C), table = TEAMS.map((t, ti) => ({ team: t.id, points: 0, wins: 0, poles: 0, best: 99, drivers: [], roster: [...Array(SEATS).keys()].map(k => ros[ti * SEATS + k].name) }));
      const pts = {};
      for (const e of C.results) for (const r of e.rows) {
        const d = table.find(x => x.team === r.team); if (!d) continue;
        d.points += r.points; if (r.pos === 1) d.wins++; if (r.pos && r.pos < d.best) d.best = r.pos;
        pts[r.team + ':' + r.name] = (pts[r.team + ':' + r.name] || 0) + r.points; if (!d.drivers.includes(r.name)) d.drivers.push(r.name);
      }
      for (const e of C.results) { const p = e.format!=='sprint' && e.rows.find(r => r.grid === 1), d = p && table.find(x => x.team === p.team); if (d) d.poles++; }
      for (const d of table) { if (!d.drivers.length) d.drivers = d.roster; d.drivers.sort((a, b) => (pts[d.team + ':' + b] || 0) - (pts[d.team + ':' + a] || 0)); delete d.roster; }
      return table.sort((a, b) => b.points - a.points || b.wins - a.wins || a.best - b.best || TEAMS.findIndex(t => t.id === a.team) - TEAMS.findIndex(t => t.id === b.team));
    },
    // you against your team-mate this season: qualifying (grid), races (a finish beats a retirement), points, poles, best result
    teammate(C, mateIndex=0) {
      const side = () => ({ quali: 0, race: 0, points: 0, poles: 0, best: 0 }), me = side(), tm = side(); let name = null, n = 0;
      const currentMate = career.roster(C).filter(p => p.team === C.team && p.id !== C.driver.id)[mateIndex]?.name;
      for (const e of C.results) {
        const a = e.rows.find(r => r.player), b = e.rows.find(r => r.name===currentMate && r.team===C.team); if (!a || !b || a.team !== C.team || b.name !== currentMate) continue;
        name = b.name; n++;
        for (const [x, y] of [[a, me], [b, tm]]) { y.points += x.points; if (e.format!=='sprint' && x.grid === 1) y.poles++; if (x.pos && (!y.best || x.pos < y.best)) y.best = x.pos; }
        if (e.format!=='sprint' && a.grid && b.grid) (a.grid < b.grid ? me : tm).quali++;
        const ra = a.pos || 99, rb = b.pos || 99; if (ra !== rb) (ra < rb ? me : tm).race++;
      }
      if (!name && currentMate)name=currentMate;
      if (!name) { const ti = TEAMS.findIndex(t => t.id === C.team), ros = career.roster(C); for (let k = 0; k < SEATS; k++) if (k !== C.seat) { name = ros[ti * SEATS + k].name; break; } }
      return { name, rounds: n, me, mate: tm };
    },
    nextSeason(C) {
      if(C.series!==SID || !career.done(C))return null;
      if(SID!=='f1')return null; // Juniors must choose a real offer via takeSeat.
      const st = career.standings(C), me = st.findIndex(d => d.name === C.name);
      C.history.push({ series:SID,team:C.team,season: C.season, champion: st[0] ? st[0].name : '', pos: me + 1, points: me >= 0 ? st[me].points : 0, wins: me >= 0 ? st[me].wins : 0,
        overall: C.driver ? C.driver.overall : 0 });
      if (C.market) career.market.close(C);
      C.season++; C.round = 0; C.results = []; delete C.closed;
      if (C.driver) { C.driver.age = (C.driver.age || 19) + 1; C.base = career.snap(C); }
      return archive.start(career.politics.start(career.market.press.start(C)));
    },
    // a stored save, checked before use; anything unreadable starts nothing rather than crashing
    load(data) {
      if (!data || data.v !== 1 || !TEAMS.some(t => t.id === data.team) || !Array.isArray(data.results)) return null;
      const C = Object.assign({ series:'f1',history: [], form: [] }, data);
      if(C.series!==SID || !Array.isArray(C.history) || !Number.isInteger(C.round) || C.round<0 || C.round>calendar.length)return null;
      if(SID!=='f1' && (!C.driver || !C.market || !C.driver.links || C.results.length!==C.round))return null;
      // Karting had three rounds before the indoor circuit joined. A season already finished then stays finished.
      if(KART && C.round===3 && !C.rounds)C.closed=true;
      // a career from before custom drivers: the seat's driver becomes yours, ratings start moving from here
      if (!C.driver || typeof C.driver !== 'object') { const p = profiles[TEAMS.findIndex(t => t.id === C.team) * SEATS + clamp(C.seat | 0, 0, SEATS - 1)]; C.driver = { ...p, links: { ...p.links } }; }
      if (!C.base) C.base = career.snap(C);
      C.confidence??=C.driver.academyId==='independent'?0:65;
      if (C.market && career.market) {
        const m=C.market;
        if (!Array.isArray(m.grid) || m.grid.length!==22 || new Set(m.grid).size!==22 ||
            !m.people || !m.signed || !Array.isArray(m.offers) || !m.juniors || !Array.isArray(m.news) ||
            m.grid.some(id=>id!==C.driver.id && !m.people[id]?.deal) ||
            (SID==='f1' && !m.reserve && m.grid[teamIds.indexOf(C.team)*2+C.seat]!==C.driver.id)) return null;
        if(SID!=='f1') {
          const grid=m.juniors[SID],i=teamIds.indexOf(C.team)*SEATS+C.seat;
          if(!Array.isArray(grid)||grid.length!==profiles.length||grid[i]?.id!==C.driver.id||
            new Set(grid.map(p=>p.id)).size!==grid.length||m.grid.includes(C.driver.id))return null;
          grid[i]=C.driver;
          if(!Array.isArray(m.results)||!path.slice(0,3).every(s=>Array.isArray(m.juniors[s])&&
              m.juniors[s].length===LADDER[s].length*rosterSize(s)))return null;
          if(JR && C.round%2) {
            const q=C.featureGrid;
            if(!Array.isArray(q)||q.length!==grid.length||new Set(q).size!==q.length||
              q.some(x=>!Number.isInteger(x)||x< -1||x>=grid.length||x===i))return null;
          }else delete C.featureGrid;
        }
      }
      return career.market ? career.market.setup(C) : C;
    }
  };
  // In-game placements. These relationships are stable even as junior grids turn over.
  const routes={
    mercedeez:['tonnykart','prima3','prima'],ferrarei:['birrel','part3','part'],
    mclaran:['kartrepublik','mph3','mph'],redbulb:['crj','kampos3','kampos'],
    alpain:['parolini','rodent3','rodent'],willyams:['sodikarte','hytech3','hytech'],
    calidac:['expritt','damms3','damms'],haaz:['pragga','trydent3','trydent'],
    oddi:['enerjee','vanam3','invincta'],faston:['riccardi','ayex3','ayex']
  };
  function partnersFor(s,academy) {
    return (routes[academy]||[]).filter(id=>LADDER[s].some(t=>t.id===id));
  }
  function juniorOffers(name,nation,academy) {
    const seed=SID+'|'+name.trim().toLowerCase()+'|'+nation;
    const pick=(list,n)=>list.slice().sort((a,b)=>sh(seed+a)-sh(seed+b)).slice(0,n);
    const progs=pick(Object.keys(routes),3).concat('independent').map(id=>({
      id,name:academies[id],team:id==='independent'?null:id,partners:partnersFor(SID,id)
    }));
    const via=partnersFor(SID,academy), order=orderFor(SID);
    const ids=via.concat(pick(order.slice(-6).filter(t=>!via.includes(t)),3-via.length));
    const seats=ids.map(id=>{
      const team=profiles.filter(p=>p.team===id).sort((a,b)=>a.overall-b.overall);
      const out=team[0],mate=team.at(-1),rank=order.indexOf(id)+1;
      return {team:id,seat:out.seat,replaces:out.name,mate:mate.name,mateOvr:mate.overall,
        via:via.includes(id)?academies[academy]:null,rank,target:'Top '+teamTarget(SID,id)};
    });
    return {progs,seats};
  }
  function juniorGrid(C,s,team,seat) {
    const p=C.driver,grid=C.market.juniors[s],n=rosterSize(s),teams=LADDER[s];
    const slot=teams.findIndex(t=>t.id===team)*n+seat;
    Object.assign(p,{team,seat,series:s,pts:0,rounds:0,bestResult:0,deal:null});
    grid[slot]=p;
    // Give the player's number priority. Generated intakes can share a number.
    const used=new Set([p.num]);
    grid.forEach((d,i)=>{
      d.team=teams[Math.floor(i/n)].id;d.seat=i%n;
      if(d===p)return;
      while(used.has(d.num))d.num=d.num>=99?2:d.num+1;
      used.add(d.num);
    });
  }
  function scoreJunior(C,e,R) {
    if(e.format==='sprint'){
      // createRace has already reversed the leading qualifiers. Undo it for
      // the feature and persist only the roster indices, never a replay.
      const grid=R.cars.slice().sort((a,b)=>a.id-b.id).map(c=>c.di);
      C.featureGrid=grid.slice(0,SERIES.reverse).reverse().concat(grid.slice(SERIES.reverse));
      const points=F2?[10,8,6,5,4,3,2,1]:[10,9,8,7,6,5,4,3,2,1];
      for(const r of e.rows)r.points=points[r.pos-1]||0;
    } else if(JR) {
      delete C.featureGrid;
      const pole=e.rows.find(r=>r.grid===1);
      if(pole)pole.points+=2;
    }
    if(JR){
      const name=career.fastest(e),fast=e.rows.find(r=>r.name===name);
      if(fast && !fast.out && fast.pos>0 && fast.pos<=10)fast.points++;
    }
    const results=new Map(e.rows.map(r=>[r.name,r]));
    for(const d of C.market.juniors[SID]){
      const row=results.get(d.name);
      if(!row)continue;
      d.pts+=row.points;
      if(row.pos)d.bestResult=Math.max(d.bestResult||0,e.rows.length-row.pos);
      if(e.format!=='sprint')d.rounds++;
    }
  }
  const teamTarget=(s,id)=>Math.min(LADDER[s].length*rosterSize(s)-3,
    steps[s].cut+2+Math.round(orderFor(s).indexOf(id)*1.05));
  // Rate a performance relative to the field and every team-mate. Finishing,
  // qualifying and discipline count even when no championship points are on offer.
  function marks(e) {
    const me=e.rows.find(r=>r.player),size=e.rows.length;
    const mates=e.rows.filter(r=>!r.player&&r.team===me.team);
    const beaten=me.out?0:mates.filter(r=>r.out||me.pos<r.pos).length;
    const result=me.out?0:(size-me.pos)/(size-1);
    const quali=e.format==='sprint'?result:me.grid?(size-me.grid)/(size-1):.5;
    const grade=clamp(Math.round(55*result+15*quali+20*beaten/Math.max(1,mates.length)+
      (me.out?0:10)-(me.pen?9:0)),0,100);
    return {grade,beaten,duels:mates.length,finish:me.out?0:1};
  }
  function backingTarget(id,stints=0) {
    // The parent team's patience also governs its junior programme.
    const patience=career.market.policies[id]?.patience??70;
    return 59+Math.round((70-patience)/15)+Math.min(5,stints*2);
  }
  function reviewBacking(C,e) {
    const p=C.driver, score=marks(e);
    e.review=score;
    const target=teamTarget(SID,C.team);
    const pos=e.rows.find(r=>r.player).pos;
    p.links[C.team]=clamp((p.links[C.team]||60)+(pos&&pos<=target?2:-2),10,99);
    if(p.academyId==='independent')return;
    // Normalise changes over a season so a three-meeting kart season and a
    // 24-race F2 campaign both give a backer time to assess the whole year.
    const before=C.confidence;
    const bar=backingTarget(p.academyId,C.stints);
    C.confidence=clamp(+(before+(score.grade-bar)*1.52/calendar.length).toFixed(2),0,100);
    score.change=+(C.confidence-before).toFixed(1);
    if(before>=45 && C.confidence<45)e.rate.notes.push('Academy review. Finish the season at 35 or above to keep backing.');
  }
  function progress(C) {
    const standings=career.standings(C), rank=standings.findIndex(d=>d.name===C.name)+1;
    const scores=C.results.filter(e=>e.rows.some(r=>r.player)).map(e=>e.review||marks(e));
    const sum=k=>scores.reduce((a,b)=>a+b[k],0);
    const grade=Math.round(sum('grade')/Math.max(1,scores.length)),finishes=sum('finish');
    const target=teamTarget(SID,C.team), minimum=Math.ceil(roundsIn(C)*2/3);
    const supported=C.driver.academyId!=='independent', dropped=supported && C.confidence<35;
    const scored=rank>0 && standings[rank-1].points>0;
    const onCourse=scored && rank<=rules.cut && grade>=65 && finishes*3>=C.round*2;
    const eligible=onCourse && career.done(C) && finishes>=minimum;
    const retained=rank>0 && rank<=target && grade>=45 && !dropped;
    const scout=!supported && career.done(C) && grade>=75 && rank>0 && rank<=rules.cut+2 ?
      career.market.academy(C,C.driver):null;
    return {rank,scored,grade,finishes,minimum,target,retained,beaten:sum('beaten'),duels:sum('duels'),
      supported,dropped,scout,cut:rules.cut,up,onCourse,eligible};
  }
  // One annual seat at a time. Results unlock the next level, an academy
  // or an affiliated team can improve the offer but cannot bypass the cut.
  function choices(C) {
    if(C.series!==SID || SID==='f1' || !career.done(C))return [];
    const r=progress(C),p=C.driver,offers=[],backer=r.dropped?'independent':p.academyId;
    const junior=(s,keep=false)=>{
      const moving=s!==SID, order=orderFor(s),team=LADDER[SID].find(t=>t.id===C.team);
      const via=partnersFor(s,backer);
      const list=LADDER[s].filter(t=>keep?t.id===C.team:t.id!==C.team).map(t=>{
        const idx=order.indexOf(t.id), partner=via.includes(t.id), linked=team.org===t.id;
        const tie=p.links[t.id]||50;
        const strength=100-idx*4;
        const quality=r.grade+(partner?14:0)+(linked?7:0)+(tie-50)*.15;
        return {team:t.id,series:s,seat:keep?C.seat:rosterSize(s)-1,rank:idx+1,target:teamTarget(s,t.id),
          reason:keep?'Renewal':partner?'Academy placement':linked?'Sister team':moving?'Graduation offer':r.retained?'Transfer':'Open trial',
          score:quality-strength+sh(C.market.seed+'/'+C.season+'/'+t.id)*7,partner,linked};
      });
      const viable=list.filter(o=>keep||o.score>=-4||(moving&&o.partner));
      if(!viable.length)viable.push(list.sort((a,b)=>b.score-a.score)[0]);
      viable.sort((a,b)=>Number(b.partner)-Number(a.partner)||Number(b.linked)-Number(a.linked)||a.rank-b.rank);
      return viable.slice(0,moving && r.grade>=77?2:1);
    };
    if(r.eligible) {
      if(up==='f1') {
        offers.push(...career.market.graduateSeats(C,r));
        if(!offers.length)offers.push({series:'f1',team:TEAMS_F1.some(t=>t.id===backer)?backer:'racingbulbs',
          seat:-1,reserve:true,reason:'Reserve programme'});
      } else offers.push(...junior(up));
    }
    if(r.retained)offers.push(...junior(SID,true));
    if(!r.retained||!r.eligible)offers.push(...junior(SID));
    return offers.map(o=>({...o,key:C.season+'-'+o.series+'-'+o.team}));
  }
  function takeSeat(C,key,acceptBacking=false) {
    const offer=choices(C).find(o=>o.key===key);
    if(!offer)return false;
    return !!advanceJunior(C,offer,acceptBacking);
  }
  function advanceJunior(C,offer,acceptBacking) {
    const r=progress(C),p=C.driver,s=offer.series,oldTeam=C.team;
    const st=career.standings(C),mine=st[r.rank-1];
    const review={series:SID,season:C.season,champion:st[0].name,pos:r.rank,points:mine.points,wins:mine.wins,
      team:C.team,overall:p.overall,grade:r.grade,academy:p.academy,confidence:Math.floor(C.confidence),
      lost:r.dropped,joined:!!(r.scout&&acceptBacking),next:s,nextTeam:offer.team,reserve:!!offer.reserve};
    if(!career.market.rollover(C,offer))return null;
    C.history.push(review);
    if(r.dropped || (r.scout&&acceptBacking)){
      const old=p.academyId;
      if(r.dropped)p.links[old]=Math.max(10,(p.links[old]||65)-25);
      p.academyId=r.dropped?'independent':r.scout;
      p.academy=academies[p.academyId];
      if(!r.dropped)p.links[p.academyId]=Math.max(84,p.links[p.academyId]||0);
      C.confidence=r.dropped?0:65;
    } else if(r.supported)C.confidence=Math.round(65+(C.confidence-65)*.6);
    // A promotion carries the driver's actual ratings, development and bonds
    // into the new car. Off-season preparation depends on performance and funding.
    const developed=developDriver(p,{starts:20,form:r.grade/100,training:p.academyId==='independent'?.3:.8});
    for(const k of PERF) p[k]=Math.max(p[k],developed[k]);
    p.age=developed.age;p.feedback=developed.feedback;p.overall=overall(p);
    if(offer.team===oldTeam)p.loyalty=clamp(p.loyalty+3,1,99);
    p.links[offer.team]=Math.max(70,p.links[offer.team]||0);
    p.series=C.series=s;p.team=C.team=offer.team;p.seat=C.seat=offer.seat;
    C.market.reserve=!!offer.reserve;
    if(s!=='f1')juniorGrid(C,s,offer.team,offer.seat);
    else {
      p.graduate=r.rank;p.debut=2027+C.season;
      if(offer.reserve){p.deal=null;p.tests=0;p.freeSince=p.debut;}
    }
    C.stints=s===SID?(C.stints||0)+1:0;
    C.season++;C.round=0;C.results=[];delete C.closed;C.base=career.snap(C);
    return archive.start(career.politics.start(career.market.press.start(C)));
  }


  // Career F1 development. Work runs between rounds, including when the player
  // is a junior. Only a small, immutable-by-convention spec travels to the grid.
  function makeDevelopment() {
    const teams=TEAMS_F1, ids=teams.map(t=>t.id), base=id=>teams.find(t=>t.id===id);
    const fields=['Downforce','Drag efficiency','Mechanical grip','Braking','Weight saving','Tyre life'];
    const parts=[['Floor edge','Floor and diffuser'],['Rear wing','Low-drag bodywork'],['Rear suspension','Suspension geometry'],
      ['Brake ducts','Brake cooling system'],['Lightweight mounts','Chassis weight programme'],['Hub cooling','Tyre temperature control']];
    // Two preferred departments, appetite for a big package, willingness to
    // switch to next year's car. These are tendencies, not an upgrade order.
    const philosophy={
      mercedeez:[0,2,.41,.43],ferrarei:[3,2,.49,.47],redbulb:[1,0,.67,.39],mclaran:[0,5,.56,.45],
      racingbulbs:[2,1,.35,.54],alpain:[4,0,.54,.61],haaz:[5,3,.24,.52],oddi:[4,1,.50,.69],
      willyams:[1,2,.57,.66],faston:[0,4,.72,.64],calidac:[4,2,.44,.74]
    };
    const names={...Object.fromEntries(Object.entries(PUS_F1).map(([k,v])=>[k,v.name])),
      gm:'General Motion',papaya:'McLaran Power',renno:'Renno'};
    const deals={mclaran:2030,willyams:2030,alpain:2030,calidac:2029,haaz:2028};
    const rules=y=>y>=2030?
      {era:'2.1 L turbo V8',ice:610,drive:100,overtake:200,harvest:200,store:4}:
      {era:'1.6 L turbo V6',ice:y===2027?420:450,drive:300,overtake:350,harvest:y===2027?375:400,store:y===2027?4.5:5};
    const round=x=>Math.round(x*100)/100;
    const rnd=(d,...tags)=>hash(Math.floor(sh([d.seed,d.year,...tags].join('/'))*1e8));
    const noise=(d,id,k)=>rnd(d,id,k,0)+rnd(d,id,k,1)-1;
    const atr=pos=>Math.min(115,65+5*pos);
    const rating=x=>round(clamp(x,48,98));
    const event=(d,at,id,kind,name,detail,status='')=>{
      d.log.unshift({year:d.year,at,id,kind,name,detail,status});
      if(d.log.length>220)d.log.length=220;
    };
    const isFrozen=(year,at)=>year===2029 || (year===2028 && at>6);
    const testBand=gap=>Math.min(5,Math.floor((gap+1e-8)/2));
    const allowance=gap=>{
      const b=testBand(gap);
      return {slots:Math.min(2,b),hours:[0,70,110,150,190,230][b],cash:[0,3,4.65,6.35,8,11][b]};
    };
    function initial(t) {
      return [75+(t.cla-3.6)*55,76+(1.15-t.cda)*220,75+(t.mech-1)*1100,
        75+(t.brake-15000)/56,75+(776-t.mass)*2,76+(t.mech-1)*500+(t.id==='haaz'?6:0)].map(rating);
    }
    // The comparison index is a fast proxy for a balanced circuit. Live
    // sessions use the track solver with physical coefficients, never a rank bonus.
    const weights=[.26,.13,.205,.06,.105,.07,.17];
    const tracks={
      monzza:[.12,.28,.10,.09,.07,.04,.30],montreel:[.16,.19,.14,.14,.08,.05,.24],
      monoco:[.21,.035,.34,.105,.12,.11,.08],marinabae:[.20,.06,.28,.11,.12,.12,.11],
      silverstown:[.38,.13,.14,.035,.08,.08,.155],suzooka:[.36,.10,.18,.04,.09,.09,.14],
      spa:[.28,.19,.13,.045,.075,.06,.22],sakheer:[.19,.12,.21,.10,.08,.12,.18],
      sandfoort:[.335,.07,.24,.06,.08,.09,.125],melbun:[.26,.14,.18,.085,.075,.07,.19],
      interlagoon:[.24,.115,.18,.075,.09,.11,.19],yasmarinaa:[.19,.175,.18,.095,.075,.10,.185]
    };
    const puScore=p=>clamp(90+(p.index-1)*305+(p.eff-.94)*94+(p.rel-.98)*50+(p.turbo-2.8)*2,42,99);
    function score(d,t,track) {
      const w=tracks[track]||weights;
      return round(t.car.reduce((s,v,i)=>s+v*w[i],puScore(d.units[t.pu])*w[6]));
    }
    function table(d,track) {
      return ids.map(id=>({id,score:score(d,d.teams[id],track)})).sort((a,b)=>b.score-a.score);
    }
    function spec(d,t) {
      const [a,b,c,e,f,g]=t.car, u=d.units[t.pu], r=rules(d.year), v8=d.year>=2030;
      return {pu:t.pu,puName:names[t.pu],works:!t.end&&t.id!=='racingbulbs',ice:round(r.ice*u.index),kEff:u.eff,turbo:u.turbo,rel:u.rel,
        cylinders:v8?8:6,store:r.store*1e6,drive:r.drive*1000,otPower:r.overtake*1000,regen:r.harvest*1000,
        cla:3.6+(a-75)/55,cda:1.15-(b-76)/220,mech:1+(c-75)/1100,brake:Math.round(15000+(e-75)*56),
        mass:Math.max(765,round(776-(f-75)/2))-(v8?24:0),wearFactor:1-(g-76)*.0038,
        shift:round(28-(f-75)*.28),budget:t.budget,last:t.last};
    }
    function specs(C) {
      if(C.series!=='f1')return;
      const d=C.market.dev;
      return teams.map(t=>{
        const own=d.teams[t.id],key=[d.seed,d.year,d.round,t.id].join('/'),old=waiting(d,own);
        return {...t,...spec(d,own),specKey:key,...(old?{alt:{...t,...spec(d,old),id:t.id+'/old',seat:own.split.seat,part:own.split.part,specKey:key+'/old'}}:{})};
      });
    }
    // A new part can arrive one set at a time. The other seat keeps the previous specification for one race.
    const waiting=(d,t)=>t.split?.at===d.round+1?{...t,car:t.split.car}:null;
    function late(d,track) {
      const out={};
      for(const t of Object.values(d.teams)) {
        const old=waiting(d,t);
        if(old)out[t.id]={seat:t.split.seat,part:t.split.part,score:score(d,old,track)};
      }
      return out;
    }
    function order(C,track) {
      return table(C.market.dev,track).map(o=>o.id);
    }
    function recordPace(d,at) {
      const line=ids.map(id=>score(d,d.teams[id]));
      d.trend[at-1]=line;
      if(at===1)for(const [i,id] of ids.entries())d.teams[id].start=line[i];
    }
    function classification(C) {
      const d=C.market.dev, pts=Object.fromEntries(ids.map(id=>[id,Array(24).fill(0)]));
      for (const e of C.results)for(const r of e.rows) {
        const v=pts[r.team]; if(!v)continue;
        v[0]+=r.points;if(r.pos)v[r.pos]++;
      }
      return ids.slice().sort((a,b)=>{
        for(let i=0;i<24;i++)if(pts[a][i]!==pts[b][i])return pts[b][i]-pts[a][i];
        return d.teams[a].last-d.teams[b].last;
      });
    }
    function feedback(C,id) {
      const i=ids.indexOf(id)*2, m=C.market;
      const skill=i=>(m.grid[i]===C.driver.id?C.driver:m.people[m.grid[i]])?.feedback??65;
      return (skill(i)+skill(i+1))/2;
    }
    // A funded project occupies an engineering slot. Scope, lead time and
    // predicted improvement are committed before its outcome is resolved.
    function commission(d,t,at) {
      if(t.queue.length>=2 || at>=t.stop || t.funds-t.spent<3.1)return;
      const seq=t.serial++, profile=philosophy[t.id], pick=tag=>rnd(d,t.id,'project',seq,tag);
      let field=0, high=-Infinity;
      for(let i=0;i<fields.length;i++) {
        const repeat=t.queue.some(p=>p.field===i)||t.lastPart===i;
        const value=pick(i)*1.4+(82-t.car[i])*.036+(i===profile[0]?.56:i===profile[1]?.34:0)
          +(t.request===i?.88:t.request<0&&t.review?.focus===i?.74:0)-(repeat?1.2:0);
        if(value>high){high=value;field=i;}
      }
      const available=round(t.funds-t.spent), big=available>=6.8 && pick('size')<profile[2]+(t.funds-28)*.008;
      const cost=round(Math.min(available,(big?6.8:3.1)+pick('cost')*(big?2.3:1.5)));
      const previous=t.queue.at(-1)?.due||at;
      const due=Math.max(previous+1,at+(big?3:2)+(pick('lead')<.30?1:0));
      if(due>12)return;
      const load=field<2?t.atr/100:1, headroom=clamp((101-t.car[field])/25,.26,1.45);
      const planned=round((big?4.9:2.45)*(.82+.36*pick('gain'))*headroom*load*(.79+t.tech*.3));
      const risk=clamp(.25+(big?.113:0)-t.tech*.16-(t.feedback-70)*.0016-(load-1)*.18,.06,.36);
      t.queue.push({seq,field,cost,due,big,planned,risk:round(risk),name:parts[field][+big],start:at});
      t.spent=round(t.spent+cost);
    }
    function deliver(d,t,at) {
      const p=t.queue[0];
      if(!p || p.due>at)return;
      const roll=k=>rnd(d,t.id,'outcome',p.seq,k), i=p.field;
      const fail=roll('test')<p.risk;
      if(fail && !p.retest && at<11 && t.funds-t.spent>=1 && roll('repair')<.48) {
        p.retest=true;p.due++;p.cost=round(p.cost+1);t.spent=round(t.spent+1);
        if(t.queue[1])t.queue[1].due=Math.min(12,Math.max(t.queue[1].due,p.due+1));
        event(d,at,t.id,'Factory',p.name,'Bench test failed. A $1m redesign moves the track test to R'+p.due+'.','Delayed');
        return;
      }
      t.queue.shift();t.lastPart=i;
      const tax=' · $'+p.cost.toFixed(1)+'m';
      if(fail && (!p.retest || roll('retest')<.38)) {
        t.failed++;
        const reason=['Load fell away in yaw','Straight-line drag rose in traffic','Rear instability over kerbs',
          'Brake temperatures ran high','Fatigue test failed','Excessive rear tyre temperatures'][i];
        event(d,at,t.id,'Factory',p.name,reason+'. Previous specification retained'+tax,'Rejected');
        return;
      }
      const actual=p.planned*(p.retest?.7:roll('track')<.2?.32:.82+roll('spread')*.42);
      const before=t.car[i],was=t.car.slice(); t.car[i]=rating(before+actual);
      let detail=fields[i]+' +'+(t.car[i]-before).toFixed(1)+' / +'+p.planned.toFixed(1)+' planned';
      if(p.big && i<3 && roll('cost')<.55) {
        const j=[1,0,5][i],loss=round(actual*(.10+.14*roll('trade')));
        t.car[j]=rating(t.car[j]-loss);
        detail+=' · '+fields[j]+' −'+loss.toFixed(1);
      }
      t.fitted++;
      event(d,at,t.id,'Factory',p.name,detail+tax,actual<p.planned*.62?'Below target':'Fitted');
      return {name:p.name,big:p.big,field:i,before:was};
    }
    function prefer(C,field) {
      if(C.series!=='f1'||C.market.reserve||!Number.isInteger(field)||field< -1||field>=fields.length)return false;
      const t=C.market.dev.teams[C.team];
      if(C.round+1>=t.stop || t.funds-t.spent<3.1)return false;
      t.request=field;return true;
    }
    function teamPlan(C,t) {
      const d=C.market.dev,b=base(t.id),ph=philosophy[t.id],reset=d.change.major;
      t.atr=atr(t.last);t.early=t.atr;t.feedback=feedback(C,t.id);
      t.budget=Math.round(clamp(b.budget+(b.last-t.last)*4+noise(d,t.id,'sponsor')*18,180,480));
      // These are modelled relevant costs, not the team's total turnover.
      t.cap=215;t.limit=Math.min(t.cap,Math.round(137+t.budget*.216));
      t.running=Math.round(138+Math.min(b.staff,1300)*.0105+(t.end?4:0)+(t.programme?3:0));
      const budget=Math.max(0,t.limit-t.running);
      t.winter=round(budget*(.20+.24*ph[3]+(reset?.19:0)+noise(d,t.id,'share')*.07));
      t.funds=round(budget-t.winter);t.spent=0;
      t.stop=clamp(Math.round(10-ph[3]*2-(reset?2:0)+noise(d,t.id,'stop')*2),5,10);
      delete t.review;delete t.split;
      t.startCar=t.car.slice();t.queue=[];t.serial=0;t.request=-1;t.failed=0;t.fitted=0;
      commission(d,t,0);commission(d,t,0);
    }

    // ADUO is measured on the combustion engine over a window. Teams sharing
    // a supplier get one specification and cannot spend its relief themselves.
    const unitList=d=>Object.values(d.units);
    function factory(d,id) {
      const p=PUS_F1[id], v8=d.year>=2030;
      const index=v8?.953+noise(d,id,'launch')*.019:
        ({mercedeez:.988,ferrarei:.978,bulbfjord:1,oddi:.956,hondo:.936}[id]??.95);
      return {id,index,eff:p?.kEff??.927,turbo:p?.turbo??2.6,rel:p?.rel??.948,
        next:d.year===2027?({mercedeez:1,ferrarei:2,oddi:2,hondo:2}[id]||0):0};
    }
    function schedule(d,p,at) {
      if(p.job || p.left<=0 || isFrozen(d.year,at))return;
      const due=at+(at===0?2:1)+Math.floor(rnd(d,p.id,'wait',p.used)*2);
      const cost=round(4.8+rnd(d,p.id,'cost',p.used)*2.4);
      if(due>12 || isFrozen(d.year,due) || p.spent+cost>p.budget+p.relief)return;
      p.job={due,cost};p.spent=round(p.spent+cost);
    }
    function openUnit(d,p) {
      p.left=d.year>=2030?1:isFrozen(d.year,1)?0:p.next;
      p.carry=p.left;p.next=0;p.used=0;p.job=null;p.award=0;p.reviews=[];p.samples=0;p.total=0;
      p.spent=0;p.relief=0;p.hours=0;p.base=p.index;
      p.budget=round(11+rnd(d,p.id,'funding')*5);
      schedule(d,p,0);
    }
    function assess(d,at) {
      const list=unitList(d);
      for(const p of list){p.total+=p.index;p.samples++;}
      if(d.year>=2030 || isFrozen(d.year,at) || ![3,6,9].includes(at))return;
      const high=Math.max(...list.map(p=>p.total/p.samples));
      for(const p of list) {
        const gap=100*(1-p.total/(high*p.samples)), a=allowance(gap);
        // Only the first eligible window grants homologations. The third
        // assessment can add bench time and headroom, not a fresh slot.
        const slots=!p.award && at<9 && !isFrozen(d.year,at+1)?a.slots:0;
        const eligible=(at<9 || p.award>0) && !isFrozen(d.year,at+1);
        const cash=eligible?a.cash:0, hours=eligible?a.hours:0;
        if(slots){p.left+=slots;p.award=slots;p.next=d.year===2027?slots:0;}
        p.relief=round(p.relief+cash);p.hours+=hours;
        p.reviews.push({at,gap:round(gap),slots,cash,hours});
        p.samples=p.total=0;
        if(cash)event(d,at,p.id,'ADUO','ICE deficit '+gap.toFixed(2)+'%',
          (slots?'+'+slots+' approval'+(slots===1?'':'s')+(p.next?' this year and next':' before the freeze'):'No new approvals')+
          ' · +'+hours+' dyno hours · $'+cash+'m extra headroom.','Review');
        schedule(d,p,at);
      }
    }
    function supplyParts(d,p,at) {
      if(isFrozen(d.year,at)){
        if(at===7 && d.year===2028){p.job=null;p.left=0;}
        if(at===8 && p.rel<.988 && p.spent+1<=p.budget+p.relief) {
          p.rel=Math.min(.99,p.rel+.007);p.spent=round(p.spent+1);
          event(d,at,p.id,'Power unit','Cooling seals','Reliability update only. V6 performance is frozen.','Fitted');
        }
        return;
      }
      const job=p.job;
      if(job && job.due===at){
        const roll=k=>rnd(d,p.id,'dyno',p.used,k),v8=d.year>=2030;
        const header=v8?'V8 revision':'ADUO revision '+(p.used+1);
        p.left--;p.used++;p.job=null;
        if(roll('life')<.18-(Math.min(300,p.hours)/3500)) {
          event(d,at,p.id,'Power unit',header,'Durability target missed. Previous unit retained across the supply pool.','Rejected');
        }else {
          const prior=p.index, gap=Math.max(0,Math.max(...unitList(d).map(u=>u.base))-prior);
          const burst=roll('breakthrough')<.19;
          const gain=(.0025+gap*(burst?.52:.28))*(.65+roll('power')*.62)*(v8?.66:1);
          p.index=Math.min(1.024,prior+gain);
          p.eff=Math.min(.965,p.eff+.0015+roll('motor')*.003);
          p.turbo=Math.min(3.15,p.turbo+.045);p.rel=clamp(p.rel+(burst?-.006:.003),.925,.994);
          const delta=(p.index-prior)*rules(d.year).ice;
          event(d,at,p.id,'Power unit',header,'+'+delta.toFixed(1)+' kW ICE · revised hybrid cooling · all supplied teams.',delta>9?'Breakthrough':'Fitted');
        }
      }
      schedule(d,p,at);
    }
    // Works engines and the sister team stay paired. Customers honour their
    // through-years. A new factory needs a funded lead time, then an integration year.
    function suppliers(d,at) {
      if(at===5)for(const [id,unit] of [['mclaran','papaya'],['alpain','renno']]) {
        const t=d.teams[id];
        if(!t.end || t.programme || t.end-d.year!==2 || t.budget<245)continue;
        const chance=(id==='mclaran'?.055:.165)+(t.last>5?.055:0)+(t.budget-300)*.00045;
        if(rnd(d,id,'board')>=chance)continue;
        t.programme={id:unit,year:d.year+3};
        event(d,at,id,'Supply',names[unit]+' works programme','A new factory targets '+(d.year+3)+'. Three seasons of preparation approved.','Announced');
      }
      if(at!==8)return;
      const customers=Object.values(d.teams).filter(t=>t.end===d.year && !t.next);
      const loads={};
      for(const t of Object.values(d.teams))if(!customers.includes(t)) {
        // A known works launch frees the old supplier's capacity. Calidac
        // therefore need not displace Haaz while its final V6 deal runs out.
        const unit=t.programme?.year<=2030?t.programme.id:t.pu;
        loads[unit]=(loads[unit]||0)+1;
      }
      for(const t of customers.sort((a,b)=>a.last-b.last)) {
        let choice=t.programme?.id;
        if(!choice) {
          // Two supplies per maker is a planning assumption from 2031, with
          // existing contracts protected. Price sensitivity rises for small teams.
          const room=2; // New deals already run into the V8 era.
          const list=unitList(d).filter(p=>(loads[p.id]||0)<room).map(p=>{
            const tie=p.id===t.pu?(t.id==='haaz'?5.5:7):0;
            const price=(puScore(p)-65)*clamp((340-t.budget)/660,0,.26);
            return {id:p.id,bid:puScore(p)*.50+tie-price+rnd(d,t.id,p.id,'supplier')*11};
          }).sort((a,b)=>b.bid-a.bid);
          choice=list[0]?.id||t.pu;
        }
        loads[choice]=(loads[choice]||0)+1;
        const end=t.programme?0:d.year+3+Math.floor(3*rnd(d,t.id,'term'));
        t.next={pu:choice,end};
        event(d,at,t.id,'Supply',names[choice]+' from '+(d.year+1),
          end?'Supply agreed through '+end+'.':'The new works programme enters service next year.',choice===t.pu?'Renewed':'Signed');
      }
    }
    function regulation(d) {
      const target=d.year+1;
      if(target===2028)return {year:target,title:'V6 power rebalance',area:-1,major:false};
      if(target===2029)return {year:target,title:'Full V6 performance freeze',area:-1,major:false};
      if(target===2030)return {year:target,title:'2.1 L turbo V8 reset',area:0,major:true};
      if(target===d.reset)return {year:target,title:'New chassis formula',area:0,major:true};
      const area=rnd(d,'rules')<.46?Math.floor(rnd(d,'scope')*fields.length):-1;
      return {year:target,title:area<0?'Stable regulations':['Floor geometry','Rear wing limits','Suspension rules',
        'Brake cooling restrictions','Minimum mass review','New tyre construction'][area],major:false,area};
    }
    function open(C,d) {
      d.round=0;d.trend=[];d.change=regulation(d);
      for(const p of unitList(d))openUnit(d,p);
      for(const t of Object.values(d.teams))teamPlan(C,t);
      recordPace(d,1);
      C.market.order=order(C,roundsF1[0]);
    }
    function setup(C,seed) {
      const m=C.market;
      if(m.dev?.v===1)return;
      // Older saves get a reproducible baseline for their current season.
      const year=2026+C.season, d=m.dev={v:1,year,seed:seed??('legacy/'+m.seed),teams:{},units:{},log:[],history:[],reset:2030};
      if(year>=2030)d.reset=year+4+Math.floor(rnd(d,'era')*3);
      for(const t of teams) {
        const id=t.id,pu=id==='calidac' && year>=2030?'gm':t.pu;
        const end=pu==='gm'?0:deals[id]?Math.max(year,deals[id]):0;
        const tech=clamp(.45+(t.staff-400)*.00027+(t.budget-200)*.00071+noise(d,id,'base')*.085,.43,.93);
        // Winter testing leaves a small amount of uncertainty in the opening grid.
        const launch=noise(d,id,'preseason')*2.6+(t.last===1?-.68:0);
        const car=initial(t).map((x,i)=>rating(x+launch+noise(d,id,'detail'+i)*1.5));
        d.teams[id]={id,pu,end,tech,car,last:t.last,prestige:teamPlans[id][0],
          programme:id==='calidac' && year<2030?{id:'gm',year:2030}:null};
        if(!d.units[pu])d.units[pu]=factory(d,pu);
      }
      open(C,d);
      const results=C.series==='f1'?C.results:m.results||[];
      for(let i=1;i<=results.length;i++)complete({...C,round:i,results:results.slice(0,i)});
    }
    // Re-evaluate only uncommitted money at the halfway review. Signed-off
    // projects keep their test dates and the cap stays exactly the same.
    function reviewProjects(C,rank) {
      const d=C.market.dev,points=Object.fromEntries(ids.map(id=>[id,0]));
      for(const e of C.results)for(const r of e.rows)if(r.team in points)points[r.team]+=r.points;
      const average=fields.map((_,k)=>ids.reduce((n,id)=>n+d.teams[id].car[k],0)/ids.length);
      for(const [i,id] of rank.entries()){
        const t=d.teams[id],integration=t.next&&t.next.pu!==t.pu;
        const gap=points[rank[0]]-points[id],close=i>0&&points[rank[i-1]]-points[id]<=12&&points[rank[i-1]]>0||
          i+1<rank.length&&points[id]>0&&points[id]-points[rank[i+1]]<=12;
        const title=i<3&&gap<=36;
        const reset=d.change.major||integration;
        const push=title||close&&!reset&&t.failed<2&&t.atr>=85;
        const bank=!push&&(reset||t.failed>=2||i+1>=t.last+3||points[id]===0);
        let delta=push?Math.min(t.winter*.19,title?4:2):bank?-Math.min(t.funds-t.spent,reset?4:2.5):0;
        delta=round(delta);
        t.winter=round(t.winter-delta);t.funds=round(t.funds+delta);
        if(delta>0)t.stop=Math.min(11,Math.max(8,t.stop+1));
        if(delta<0)t.stop=Math.max(6,t.stop-1);
        const deficits=t.car.map((v,k)=>average[k]-v-(t.queue.some(p=>p.field===k)?4:0));
        const focus=deficits.indexOf(Math.max(...deficits));
        const reason=title?'Title fight':push?'Close points battle':!bank?'Hold the current programme':
          reset?'Prepare for next year’s rule or engine change':t.failed>=2?'Reassess failed upgrades':'Prioritise next season';
        const change=delta?'$'+Math.abs(delta).toFixed(2)+'m moved to '+(push?'in-season upgrades':'winter development'):'Funding unchanged';
        const detail=change+'. '+fields[focus]+' is the engineering priority.';
        t.review={reason,focus,delta,detail};
        event(d,6,id,'Strategy',reason,detail,'Review');
      }
    }

    function complete(C) {
      const d=C.market.dev, at=C.round;
      if(at!==d.round+1 || at>12 || d.year!==2026+C.season)return;
      d.round=at;
      assess(d,at);
      suppliers(d,at);
      if(at===6) {
        const rank=classification(C);
        for(const t of Object.values(d.teams))t.atr=atr(rank.indexOf(t.id)+1);
        reviewProjects(C,rank);
        event(d,at,'all','Rules','Testing limits revised','The next three aero periods use the mid-season constructors’ order.');
      }
      if(at===12)return;
      for(const p of unitList(d))supplyParts(d,p,at+1);
      for(const t of Object.values(d.teams)) {
        delete t.split;
        while(t.queue[0]?.due<=at+1) {
          const part=deliver(d,t,at+1);
          if(part)career.politics.share(C,t,part,at+1);
        }
        t.feedback=feedback(C,t.id);
        commission(d,t,at);
      }
      recordPace(d,at+1);
      C.market.order=order(C,roundsF1[at]);
    }

    function winter(C) {
      const d=C.market.dev, rule=d.change, rank=classification(C), major=rule.major;
      const last=table(d), mean=fields.map((_,k)=>ids.reduce((s,id)=>s+d.teams[id].car[k],0)/ids.length);
      d.history.unshift({year:d.year,rank,scores:d.trend.at(-1),units:ids.map(id=>d.teams[id].pu)});
      if(d.history.length>12)d.history.length=12;
      d.year++;
      if(major)d.reset=d.year+4+Math.floor(rnd(d,'era')*3);
      const v8=d.year===2030;
      for(const p of unitList(d)) {
        if(d.year===2029)continue;
        const move=noise(d,p.id,'architecture');
        p.index=clamp(v8?.974+(p.index-.98)*.28+move*.034:
          p.index+.28*(.99-p.index)+move*.016,.922,1.023);
        p.rel=clamp((v8?.957:p.rel*.7+.294)+noise(d,p.id,'testing')*.011,.93,.994);
        p.eff=clamp(p.eff*.77+.217+noise(d,p.id,'inverter')*.009,.905,.968);
        p.turbo=clamp(p.turbo+noise(d,p.id,'turbo')*.10,2.35,3.15);
      }
      for(const t of Object.values(d.teams)) {
        const id=t.id, b=base(id), pos=rank.indexOf(id)+1;
        const switched=t.next && t.next.pu!==t.pu;
        if(t.next) {
          t.pu=t.next.pu;t.end=t.next.end;t.next=null;t.programme=null;
          if(!d.units[t.pu])d.units[t.pu]=factory(d,t.pu);
        }
        // Winter work benefits from unspent parts money, additional testing
        // and sustained investment. A rules change discounts old knowledge.
        const funding=t.winter+(t.funds-t.spent)*.65;
        const prep=(funding-(major?29:18))*.11+((t.early+t.atr)/2-92)*.037+
          (t.tech-.71)*4.5+(t.feedback-72)*.023;
        const concept=noise(d,id,'concept')*(major?9.3:6.6)+prep*(major?1.25:.78)-(switched?1.35:0);
        t.car=t.car.map((v,i)=>{
          const rewrite=major || i===rule.area;
          const reuse=major?.44:rewrite?.55:.84;
          const centre=mean[i]*.4+48.6;
          const gain=concept+noise(d,id,'research'+i)*(rewrite?7:3.6)+(i===philosophy[id][0]?.55:0);
          const diff=(centre-v)*(1-reuse)+gain-(major?.55:1.17);
          return rating(v+clamp(diff,rewrite?-16:-6,rewrite?16:6));
        });
        t.last=pos;
        const perfRank=last.findIndex(o=>o.id===id)+1;
        t.prestige=round(clamp(.55*t.prestige+.45*(101-3.9*(.6*pos+.4*perfRank)),58,99));
        t.tech=clamp(t.tech*.85+.15*(.61+(b.budget-220)*.00115)+
          noise(d,id,'personnel')*.068+(pos<=5?.013:0),.44,.95);
      }
      open(C,d);
      for(const t of Object.values(d.teams)) {
        const delta=t.start-d.history[0].scores[ids.indexOf(t.id)];
        event(d,1,t.id,'Winter',rule.title,(delta>=0?'+':'')+delta.toFixed(2)+' car index · '+names[t.pu]+
          (d.history[0].units[ids.indexOf(t.id)]!==t.pu?' integration.':' power.'),major?'Reset':'Launch');
      }
    }
    return {setup,complete,winter,table,order,specs,late,spec,prefer,rules,allowance,fields,names,ids,puScore,isFrozen};
  }
  const development=career.development=makeDevelopment();

  // The archive lives in the shared market so that the player's series and
  // the background championships commit to the same year. No per-frame work.
  function makeArchive() {
    const now=C=>C.market.archive.years.at(-1);
    const ratings=p=>[p.overall,...PERF.map(k=>Math.round(p[k]))];
    const labels=Object.fromEntries(TRACKS.map(t=>[t.id,t.name]));
    const category=Object.fromEntries(path.flatMap(s=>LADDER[s].map(t=>[t.id,s])));
    const rosters=C=>({f1:career.market.grid(C),...C.market.juniors});
    function enter(g,p,team=p.team) {
      let i=g.drivers.findIndex(x=>x.id===p.id&&x.team===team);
      if(i<0){
        i=g.drivers.length;
        g.drivers.push({id:p.id,team,age:p.age,values:ratings(p)});
      }else g.drivers[i].values=ratings(p);
      return i;
    }
    // Compare the actual seats after a swap or a winter. A signed future
    // deal never changes a driver's team on a result already recorded.
    function seats(C,round=0) {
      const m=C.market,book=m.archive,y=now(C),next={},pool={};
      const grids=rosters(C);
      for(const [s,drivers] of Object.entries(grids))for(const p of drivers){
        book.names[p.id]=p.name;next[p.id]=p.team;
        enter(y.groups[s],p);
      }
      for(const p of [...Object.values(m.people),...m.bridge,C.driver]){
        if(next[p.id])continue;
        book.names[p.id]=p.name;
        const team=next[p.id]=m.bridge.includes(p)?'regional':'reserve';
        pool[p.id]={id:p.id,team,age:p.age,values:ratings(p)};
      }
      y.pool=pool;
      const was=book.seats,last=book.years.at(-2);
      if(was)for(const id of new Set([...Object.keys(was),...Object.keys(next)])){
        const from=was[id]||null,to=next[id]||null;
        const deal=!round&&last?.deals[id];
        if(from===to&&!deal)continue;
        const a=category[from],b=category[to];
        const kind=from===to?'Renewal':!to?last?.retiring.includes(id)?'Retirement':'Left the grid':
          to==='reserve'?'Reserve':to==='regional'?'Regional training':!from?'Debut':
          from==='reserve'?'Call-up':from==='regional'||a!==b?'Promotion':'Transfer';
        y.moves.push({id,round,from,to,kind,...(deal?{signed:deal.round,end:deal.end,role:deal.role}:{})});
      }
      book.seats=next;
    }
    // Each result stores four small integers: local driver/team index, grid
    // (negative for projected results), finish (zero for a DNF), and points.
    // A driver who changes team keeps one id and two independent entries.
    function capture(C,s,e,index,lap) {
      const book=C.market.archive;
      if(!book)return;
      const y=now(C),g=y.groups[s];
      if(g.races[index])return;
      if(s==='f1'&&C.market.reserve&&y.pool[C.driver.id])y.pool[C.driver.id].values=ratings(C.driver);
      const grid=s==='f1'?career.market.grid(C):C.market.juniors[s];
      const drivers=new Map(grid.map(p=>[p.name,p]));
      const race={track:e.track,format:e.format||(s==='kart'?'final':'gp'),rows:[],fast:-1};
      if(e.simulated)race.simulated=true;
      const fastest=lap||career.fastest(e);
      for(const r of e.rows){
        const p=drivers.get(r.name)||Object.values(C.market.people).find(p=>p.name===r.name);
        let i;
        if(p){
          book.names[p.id]=p.name;
          i=enter(g,p,r.team);
        } else {
          // A missing driver in an older save has results but no known ratings.
          const id='old/'+r.name;
          book.names[id]=r.name;
          i=g.drivers.findIndex(d=>d.id===id&&d.team===r.team);
          if(i<0)i=g.drivers.push({id,team:r.team,age:null,values:null})-1;
        }
        if(r.name===fastest){
          race.fast=i;
          if(!e.simulated&&r.best>0)race.fastTime=r.best;
        }
        race.rows.push(i,(r.est?-1:1)*(r.grid||0),r.out?0:r.pos||0,r.points||0);
      }
      g.races[index]=race;
    }
    function start(C) {
      const m=C.market, year=2026+C.season;
      if(m.scouts?.year!==year)m.scouts={year,seats:{},enquiry:null};
      if(m.archive?.v===1&&m.archive.years.at(-1)?.year===year)return C;
      const book=m.archive??={v:1,years:[],names:{},seats:null};
      const groups={};
      for(const s of path){
        const rounds=s==='kart'&&C.series!=='kart'?['worldfinal']:steps[s].rounds.slice();
        groups[s]={rounds,races:[],drivers:[]};
      }
      const y={year,active:C.series,groups,deals:{},moves:[],retiring:[]};
      book.years.push(y);
      seats(C);
      // Rebuild just the evidence available at migration. Retain aggregate
      // points for feeder series whose previous grids were never saved.
      const f1=C.series==='f1'?C.results:m.results;
      for(const s of path){
        const rows=s===C.series?C.results:s==='f1'?f1:null;
        if(rows)rows.forEach((e,i)=>capture(C,s,e,i));
        else if(f1.length){
          const g=groups[s],roster=m.juniors[s];
          if(roster.some(p=>p.rounds)){
            g.prior=roster.map(p=>[p.id,p.pts,p.bestResult||0]);
            g.offset=Math.max(...roster.map(p=>p.rounds))*(s==='kart'?1:2);
          }
        }
      }
      for(const d of Object.values(m.signed))y.deals[d.id]={team:d.team,end:d.end,round:null,role:d.role};
      return C;
    }
    function sign(C,p,deal) {
      now(C).deals[p.id]={round:C.round,team:deal.team,end:deal.end,role:deal.role};
    }
    function finish(C) {
      const y=now(C);
      y.retiring=career.market.grid(C).filter(p=>p.retiring).map(p=>p.id);
      y.trend=C.market.dev.trend.map(v=>v.slice());
      y.units=development.ids.map(id=>C.market.dev.teams[id].pu);
    }
    return {start,seats,capture,sign,finish,labels:{...labels,worldfinal:'World final'},category};
  }
  const archive=career.archive=makeArchive();

  // Career driver market. The season owns its grid, contracts, junior fields and decisions.
  // All randomness is keyed to the save, so viewing a screen or reloading never rerolls a bid.
  function makeMarket() {
    const confirmed = 'Confirmed through', minimum = 'Public minimum', reported = 'Reported term';
    // Through-years are the first review dates in-game. See MARKET.md for source notes.
    const terms = {
      ant:[2027,minimum], rus:[2027,minimum], ham:[2027,minimum], lec:[2029,'Estimated • multi-year'],
      ver:[2030,confirmed], had:[2027,confirmed], nor:[2030,minimum], pia:[2028,reported],
      law:[2027,confirmed], lin:[2027,confirmed], gas:[2028,minimum], col:[2027,confirmed],
      bea:[2027,confirmed], kam:[2028,'Estimated • multi-year'], hul:[2027,minimum], bor:[2027,minimum],
      sai:[2028,reported], alb:[2027,confirmed], alo:[2027,confirmed], str:[2027,'Rolling • review'],
      per:[2029,minimum], bot:[2027,minimum]
    };
    // Patient teams absorb a longer run of poor results. Youth and experience are independent:
    // a works team can want both, especially when pairing a rookie with a technical leader.
    const policy = (title, text, patience, youth, experience, academy, loyalty, threshold) =>
      ({title, text, patience, youth, experience, academy, loyalty, threshold});
    const policies = {
      mercedeez:policy('Long-term development','Gives young drivers time to close the gap. Strong qualifying and a long academy record help secure a renewal.',91,78,58,81,83,88),
      ferrarei:policy('Established performers','Backs a proven lead driver across seasons. Looks for wins, technical feedback and a strong academy record.',79,42,85,72,87,87),
      redbulb:policy('Lead driver first','Protects the leader. A persistent deficit in the other car can trigger an immediate swap with Racing Bulbs.',18,73,39,96,30,84),
      mclaran:policy('Equal opportunity','Judges both seats by the same standard. Rewards two quick, closely matched drivers and retains strong pairings.',84,75,53,52,86,86),
      racingbulbs:policy('Junior development','Fast-tracks Red Bulb prospects. Moves graduates up when a senior seat opens and makes room for the next intake.',40,99,8,98,35,71),
      alpain:policy('Form over tenure','Moves quickly when a driver misses the points target. Academy ties help a challenger win a close call.',32,70,45,72,36,76),
      haaz:policy('Partner talent','Looks to Ferrarei juniors for affordable pace. Values an experienced team-mate alongside a rookie.',50,78,52,87,48,70),
      oddi:policy('Works project','Pairs technical experience with a long-term prospect. Strong feedback can outweigh a small pace deficit.',78,64,81,75,70,73),
      willyams:policy('Proven builders','Favours consistent drivers who can develop the car. Rewards technical feedback and continuity.',82,36,94,44,83,76),
      faston:policy('Continuity and pedigree','Protects established relationships. Targets a proven front-runner when the other seat opens.',88,27,93,30,96,72),
      calidac:policy('Experienced foundations','Prioritises feedback and race experience while building the team. A programme graduate can partner a veteran.',75,35,99,83,74,70)
    };
    const year = C => 2026 + C.season;
    const teamAt = slot => TEAMS_F1[Math.floor(slot / 2)];
    const person = (C,id) => id === C.driver.id ? C.driver : C.market.people[id];
    const grid = C => C.market.grid.map(id => person(C,id));
    const next = (C,id) => Object.values(C.market.signed).find(s => s.id === id);
    const dice = (C,key) => sh(C.market.seed + '/' + year(C) + '/' + key);
    const copy = p => ({...p, links:{...p.links}, season:{...p.season}});
    const jrCount = {f2:2, f3:3, kart:3};
    const juniorTeam = (series,i) => LADDER[series][Math.floor(i / jrCount[series])];
    const price = (p,ovr=p.overall) => Math.round(10 * clamp(.65 + Math.max(0,ovr-69)**2 * .056 +
      Math.max(0,p.experience-65)*.045 + Math.max(0,ovr-91)*1.3, .6, 65))/10;
    const contract = (end,basis,p) => ({end,basis,pay:price(p)});
    const log = (C,type,team,title,detail) => {
      C.market.news.unshift({year:year(C), round:C.round, type, team, title, detail});
      C.market.news.length = Math.min(160,C.market.news.length);
    };
    function setup(C,seed) {
      if (C.market) {development.setup(C,seed);return archive.start(politics.start(press.start(C)));}
      const m = C.market = {seed:C.name+'|'+C.driver.nation+'|'+C.team, grid:[], people:{}, signed:{}, offers:[], passed:{},
        news:[], juniors:{}, bridge:[], changes:0, reserve:false, serial:0, order:SID==='f1'?carOrder():orderFor('f1')};
      const mine = C.driver, slot = SID==='f1'?teamIds.indexOf(C.team)*2+C.seat:-1;
      profilesF1.forEach((base,i) => {
        const p = base.id === mine.id ? mine : copy(base);
        if (p !== mine) m.people[p.id] = p;
        const [end,basis] = terms[p.id];
        p.deal = contract(Math.max(end,year(C)),end<year(C)?'Career renewal':basis,p);
        if (i === slot && base.id !== mine.id) {
          p.deal = null; p.freeSince = year(C); p.seat=-1;
          mine.deal = contract(year(C),'Rookie deal',mine);
        }
        m.grid.push(i === slot ? mine.id : p.id);
      });
      mine.team = C.team; mine.seat = C.seat;
      for (const [s,source] of Object.entries({f2:profilesF2,f3:profilesF3,kart:profilesKart})) {
        m.juniors[s] = source.map((a,i) => ({...copy(a), team:juniorTeam(s,i).id,seat:i%jrCount[s], pts:0, rounds:0, seasons:0}));
      }
      if(SID!=='f1') {
        m.results=[];
        juniorGrid(C,SID,C.team,C.seat);
        development.setup(C,seed);
        return archive.start(politics.start(press.start(C)));
      }
      development.setup(C,seed);
      log(C,'Grid',C.team,mine.name+' joins '+teamAt(slot).name,'Contract through '+mine.deal.end+'. The first performance review follows round 3.');
      for (let r=1;r<=C.round;r++) feederRound(C,r);
      if (C.round >= 5) {archive.start(press.start(C));talks(C);}
      return archive.start(politics.start(press.start(C)));
    }

    // Only completed seasons are cached. Saves, reloading and a switch of
    // series all rebuild the same report from the race-time driver/team IDs.
    const reports=new WeakMap();
    function trackRecord(C,id) {
      const years=C.market.archive?.years, key=years?.at(-1);
      if(!key || years.length<2)return null;
      if(reports.has(key))return reports.get(key).get(id);
      const all=new Map();
      const get=id=>{
        if(!all.has(id))all.set(id,{starts:0,wins:0,titles:0,podiums:0,duels:0,beat:0,
          form:0,weight:0,junior:0,service:{},first:null,last:null});
        return all.get(id);
      };
      for(const y of years.slice(-4,-1)){
        const weight=.64**(key.year-y.year-1);
        for(const s of ['kart','f3','f2','f1']){
          const g=y.groups[s],rank=new Map();
          for(const [pid,pts] of g.prior||[])rank.set(pid,{id:pid,pts,wins:0,best:99});
          for(const [i,e] of g.races.entries()){
            if(!e)continue;
            const field=[],cars=new Map();
            for(let k=0;k<e.rows.length;k+=4){
              const p=g.drivers[e.rows[k]],pos=e.rows[k+2],r=get(p.id);
              if(p.values){r.first??=p.values[0];r.last=p.values[0];}
              if(!rank.has(p.id))rank.set(p.id,{id:p.id,pts:0,wins:0,best:99});
              const row=rank.get(p.id);
              row.pts+=e.rows[k+3];row.wins+=+(pos===1);row.best=Math.min(row.best,pos||99);
              if(s!=='f1')continue;
              r.starts++;r.wins+=+(pos===1);r.podiums+=+(pos>0&&pos<=3);
              r.service[p.team]=(r.service[p.team]||0)+1;
              const car={r,pos,team:p.team,grid:Math.abs(e.rows[k+1])};
              field.push(car);
              if(!cars.has(p.team))cars.set(p.team,[]);
              cars.get(p.team).push(car);
            }
            // A P9 in the ninth fastest car counts for more than a P9 in
            // the quickest one. Do not award a duel for a rival's retirement.
            for(const car of field){
              const {r,pos,team,grid}=car,mate=cars.get(team).find(o=>o!==car);
              const pace=y.trend?.[i],at=development.ids.indexOf(team);
              const target=pace?1.5+2*pace.filter(v=>v>pace[at]).length:null;
              const both=pos&&mate?.pos;
              if(both){r.duels++;r.beat+=+(pos<mate.pos);}
              const delta=target&&pos?clamp((target-pos)/7,-1,1):0;
              const duel=both?clamp((mate.pos-pos)/4,-1,1):0;
              const quali=grid&&mate?.grid?Math.sign(mate.grid-grid):0;
              r.form+=weight*(.48*delta+.37*duel+.15*quali);r.weight+=weight;
            }
          }
          const order=[...rank.values()].sort((a,b)=>b.pts-a.pts||b.wins-a.wins||a.best-b.best||
            C.market.archive.names[a.id].localeCompare(C.market.archive.names[b.id]));
          if(s==='f1'&&order.length&&g.races.filter(Boolean).length===g.rounds.length)get(order[0].id).titles++;
          if(s!=='f1')for(const [i,p] of order.slice(0,4).entries())if(p.pts)
            get(p.id).junior=Math.max(get(p.id).junior,weight*(4-i)*(s==='f2'?1:s==='f3'?.6:.25));
        }
      }
      for(const r of all.values()){
        r.form/=Math.max(6,r.weight);
        r.growth=r.first==null?0:r.last-r.first;
        r.credit=clamp(r.form*6+Math.min(2,r.titles)*1.25+Math.min(1.4,r.wins*.16)+
          r.junior*.54+clamp(r.growth*.18,-1.8,1.5),-5,6);
      }
      reports.set(key,all);
      return all.get(id);
    }
    // The board sets a driver payroll separately from the capped car budget.
    // Honour protected contracts and pending player offers before bidding.
    const cash=x=>Math.round(x*10)/10;
    const prestige=(C,id)=>C.market.dev.teams[id]?.prestige??teamPlans[id][0];
    function plan(C,t){
      const m=C.market,dev=m.dev,d=dev.teams[t.id],pol=policies[t.id],i=development.ids.indexOf(t.id);
      const latest=dev.trend.at(-1),rank=1+latest.filter(v=>v>latest[i]).length;
      const progress=latest[i]-d.start;
      const rankGain=d.last-rank;
      const standing=prestige(C,t.id);
      const contender=rank<=3&&(standing>=81||d.last<=4||dev.round>=6);
      const change=dev.change.major||!!(d.next&&d.next.pu!==d.pu);
      const technical=change||d.failed>=2||rankGain<=-3;
      const priority=contender?'Title challenge':technical?'Technical rebuild':
        pol.youth>=90?'Develop juniors':rankGain>=2?'Move up the grid':rank<=6?'Fight for podiums':'Build a points team';
      const target=clamp(Math.round(pol.threshold+.24*(standing-teamPlans[t.id][0])+
        clamp(rankGain*.42,-2,2)+(contender&&pol.threshold<82?3:0)),68,92);
      const slots=[i*2,i*2+1];
      // A team can fall out of the top three after signing a contract.
      // Its annual salary allocation stays fixed until the winter review.
      const base=d.budget*.16+Math.max(0,standing-60)*.78+(d.last<=3?4:0);
      const fixed=slots.map(i=>person(C,m.grid[i]).deal).filter(a=>a?.end>year(C));
      // The team must honour the contracts it wrote before a budget cut.
      // Ring-fence the cost of a replacement instead of promising the
      // entire payroll to the first driver in a two-seat recruitment cycle.
      const protectedPay=fixed.reduce((sum,a)=>sum+a.pay,0);
      const payroll=cash(Math.max(base,protectedPay+(2-fixed.length)*6));
      const committed=slot=>m.signed[slot]?.pay??m.offers.find(o=>o.slot===slot&&!o.now)?.pay??
        (person(C,m.grid[slot]).deal?.end>year(C)?person(C,m.grid[slot]).deal.pay:0);
      const spent=cash(committed(slots[0])+committed(slots[1]));
      const appeal=clamp((6-rank)*1.18+rankGain*.84+clamp(progress-2,-2,3)-d.failed*.6,-9,10);
      // Pick a benchmark for the pair, including any incoming driver.
      // A newly signed rookie therefore changes the brief for the other car.
      const leadership=p=>p.overall*.57+p.experience*.25+p.feedback*.18;
      const leaderScore=i=>{
        const driver=partner(C,i^1);
        if(!driver)return -100;
        if(m.offers.some(o=>o.slot===i&&!o.now))return leadership(C.driver);
        if(!committed(i)&&(driver.retiring||next(C,driver.id)))return -100;
        return leadership(driver)+(committed(i)&&driver.experience>=55?2:0);
      };
      const anchor=leaderScore(slots[0])>=leaderScore(slots[1])?slots[0]:slots[1];
      return {rank,rankGain,priority,progress,contender,technical,change,target,payroll,spent,appeal,slots,anchor,
        room:slot=>cash(Math.max(0,Math.min(payroll*(t.id==='redbulb'?.83:.77),payroll-Math.max(6,committed(slot^1)))))};
    }
    function seatRole(t,other,plan,slot){
      if(t.id==='racingbulbs')return 'Academy prospect';
      if(t.id==='mclaran')return 'Equal partner';
      const lead=slot==null?!other||other.overall<87:slot===plan.anchor;
      if(t.id==='redbulb')return lead?'Lead driver':'Support driver';
      if(lead&&(!other||other.experience<50||plan.technical||policies[t.id].experience>=80&&!plan.contender))
        return 'Development leader';
      if(plan.contender)return lead?'Lead driver':'Race winner';
      if(!lead&&policies[t.id].youth>=60)return 'Young challenger';
      return 'Points scorer';
    }
    function offerRole(brief,p){
      const young=p.experience<50||p.age<=22;
      if(brief==='Development leader'&&(p.experience<55||p.feedback<76)||
        (brief==='Lead driver'||brief==='Race winner')&&p.overall<85)
        return young?'Young challenger':'Points scorer';
      if((brief==='Young challenger'||brief==='Academy prospect')&&p.age>26)
        return p.experience>=75&&p.feedback>=83?'Experienced partner':'Points scorer';
      return brief;
    }
    function chemistry(C,p,t,other){
      if(!other||!p.deal||p.team!==t.id||other.team!==t.id)return 0;
      const pair=C.market.press?.pairs[JSON.stringify(['f1',t.id,...[p.name,other.name].sort()])];
      // A close, productive rivalry is healthy. Persistent one-sided defeats
      // in a tense garage can give the losing driver a reason to move.
      if(!pair||pair.heat<55)return 0;
      const index=p.name<other.name?0:1,deficit=pair.count[1-index]-pair.count[index];
      return deficit>=3?-Math.min(8,(pair.heat-50)*.18):t.id==='mclaran'?3:0;
    }
    // A DNF alone cannot trigger a dismissal. Only the last six starts with this team count.
    function review(C,p,team=p.team) {
      const m=C.market, policy=policies[team], order=m.order;
      const target=1.5+order.indexOf(team)*2, recent=[];
      for (const e of C.results) {
        const a=e.rows.find(r=>r.name===p.name && r.team===team);
        if (!a) continue;
        const b=e.rows.find(r=>r.team===team && r.name!==p.name);
        const exp=1.5+2*(e.order||order).indexOf(team);
        const q=a.grid ? clamp((exp-a.grid)/6,-1,1) : 0;
        const r=a.out ? (a.pen ? -.9 : -.35) : clamp((exp-a.pos)/5,-1,1);
        const gap=b && !a.out && !b.out ? clamp((b.pos-a.pos)/4,-1,1) : 0;
        const dq=b && a.grid && b.grid ? Math.sign(b.grid-a.grid) : 0;
        const score=clamp(.21*q+.41*r+.22*gap+.16*dq-(a.pen ? .08 : 0),-1,1);
        recent.push({score,win:gap>0,loss:gap<0,poor:score<-.38 && (!a.out || a.pen),dq,pts:a.points, pos:a.pos});
      }
      const rows=recent.slice(-6), n=rows.length, count=key=>rows.filter(r=>r[key]).length;
      const form=n?rows.reduce((v,r,i)=>v+r.score*(i+3),0)/(n*(n+5)/2):0;
      const wins=count('win'), losses=count('loss'), poor=count('poor'), rookie=p.age<=23||p.experience<42;
      const mate=grid(C).find(d=>d.team===team && d.id!==p.id);
      const lead=!!mate && (wins-losses)*4 + (p.overall-mate.overall) + ((p.links[team]||50)-(mate.links[team]||50))*.05>0;
      const history=trackRecord(C,p.id);
      const role=p.deal?.role;
      const expectation=role==='Young challenger'||role==='Academy prospect'?policy.patience*.06:
        role==='Lead driver'||role==='Race winner'?-4:0;
      const grace=(rookie?policy.patience*.13:0)+expectation+clamp((history?.credit||0)*policy.patience*.022,-6,10);
      const protection=team==='redbulb' ? (lead?32:-13) : team==='faston' && p.links[team]>=95 ? 18 : 0;
      const pressure=n<3 ? 0 : Math.round(clamp(((-form*70 + poor*7 + (losses-wins)*3) + 19-policy.patience*.45-grace-protection)*Math.min(1,n/4),0,100));
      return {form,n,wins,losses,poor,lead,pressure,target,starts:recent.length,qs:rows.filter(x=>x.dq>0).length,
        best:Math.min(99,...rows.map(x=>x.pos||99)), points:rows.reduce((t,r)=>t+r.pts,0)};
    }
    // Why a seat is under pressure, from the same six starts. A driver can beat the other car and still be in trouble.
    const pressureNote=r=>r.losses>r.wins?r.losses+' defeat'+(r.losses===1?'':'s')+' against the other car in '+r.n+' recent starts.':
      r.poor?r.poor+' of the last '+r.n+' races ended well below what the car should manage.':'Recent results are below what the team expects from this car.';
    const academyFit=(p,t)=>p.academyId===t || (p.academyId==='redbulb' && t==='racingbulbs') ||
      (p.academyId==='ferrarei' && t==='haaz') || (p.academyId==='mercedeez' && t==='willyams');
    const raceOrder=C=>new Map(career.standings(C).map((d,i)=>[d.name,i]));
    function standing(C,s) {
      const grid=C.market.juniors[s].slice();
      // Scouts must use the same countback as the player's championship.
      if(s===C.series && (C.activeOrder || C.results.length)) {
        const order=C.activeOrder || raceOrder(C);
        return grid.sort((a,b)=>order.get(a.name)-order.get(b.name));
      }
      return grid.sort((a,b)=>b.pts-a.pts||(b.bestResult||0)-(a.bestResult||0)||b.overall-a.overall||a.id.localeCompare(b.id));
    }
    function evidence(C,p) {
      if(!policies[p.team]&&p.series!=='f2')return {n:p.tests||0,form:Math.min(.54,(p.tests||0)*.055),rank:p.graduate};
      if (p.series==='f2') {
        const rank=standing(C,'f2').findIndex(d=>d.id===p.id)+1;
        return {n:p.rounds,form:p.rounds?clamp((6-rank)/9,-.6,.6):0,rank};
      }
      const f=review(C,p);
      if (!p.deal && p.tests) {
        f.n=Math.max(f.n,p.tests);
        f.form=Math.max(f.form,Math.min(p===C.driver?.54:.18,p.tests*.055));
      }
      return f;
    }
    // Scouting confidence comes from observations. Knowledge of a junior's
    // ceiling is weaker outside their academy and improves as they race.
    function value(C,p,t,other=null,slot=null,project=plan(C,t)) {
      const pol=policies[t.id],m=C.market,f=evidence(C,p),junior=p.series==='f2',home=p.team===t.id&&!!p.deal;
      const tied=academyFit(p,t.id),link=p.links[t.id]??50,history=trackRecord(C,p.id);
      const service=history?.service[t.id]||0,d=m.dev.teams[t.id];
      const confidence=clamp(26+(tied?24:0)+(home?35:0)+Math.min(35,f.n*5)+Math.min(32,(history?.starts||0)*2)+
        (p.experience>70?15:0),25,100);
      const error=(sh([m.dev.seed,t.id,p.id,year(C),'scout'].join('/'))-.5)*(100-confidence)*.19;
      const ceiling=clamp(Math.round(p.potential+error),p.overall,99);
      const young=clamp((32-p.age)/10,0,1),upside=young*Math.min(16,ceiling-p.overall);
      const base=driverMarket(p,t,{currentReputation:p.deal?prestige(C,p.team):36,reputation:prestige(C,t.id),
        standard:project.target+3,budget:d.budget});
      const form=f.form*Math.min(1,f.n/4),ageTax=Math.max(0,p.age-33)*(.37+pol.youth*.009);
      const pace=p.overall+form*(p.custom?19:10);
      const credit=history?.credit||0;
      const worth=pace+young*1.8+upside*(.12+pol.youth*.0035)-ageTax+credit;
      const role=seatRole(t,other,project,slot);
      const fit=role==='Development leader'?clamp((p.feedback-77)*.14+(p.experience-60)*.084,-7,5):
        role==='Equal partner'?clamp(3-Math.abs((other?.overall??p.overall)-pace)*.41,-4,3):
        role==='Support driver'?clamp((p.consistency-80)*.13+(p.racecraft-80)*.09,-3,3):
        role==='Lead driver'||role==='Race winner'?clamp((pace-88)*.34+(history?.wins?1:0),-6,4):
        role==='Young challenger'||role==='Academy prospect'?young*2.2+(tied?1:0)-Math.max(0,p.age-28)*.25:
        clamp((p.consistency-80)*.1,-2,1.5);
      const rate=price(p,p.overall+form*4+credit*.33);
      const market=cash(rate*(.76+d.budget/1500+(home?.025:0)+(tied?.05:0)+clamp((pace-project.target)*.009,-.07,.14)));
      const room=slot==null?project.payroll:project.room(slot);
      const wage=Math.min(room,market),ratio=wage/Math.max(.1,market);
      const expense=Math.max(0,wage-d.budget*.085)*.57;
      const veteran=(p.experience-60)*.078+(p.feedback-70)*.062;
      const balance=other&&(other.experience<50?(p.experience>=70?2:-3):(young>.65?pol.youth*.024:0));
      const backing=tied?pol.academy*.049:0;
      const continuity=home?pol.loyalty*.038+(p.loyalty-65)*.067+Math.min(1.5,service*.06):0;
      const tradition=t.id==='racingbulbs'&&p.age>25?-16:t.id==='redbulb'&&p.team==='racingbulbs'?5:
        t.id==='faston'&&home&&link>=95?10:t.id==='mercedeez'?(p.qualifying-80)*.11:
        t.id==='willyams'?(p.consistency-80)*.13:t.id==='ferrarei'&&f.best===1?2:0;
      const garage=chemistry(C,p,t,other);
      const support=clamp(((m.press?.mood[p.series+'/'+p.name]??50)-50)*.018,-.75,.75);
      const study=m.scouts?.seats?.[slot]?.find(a=>a.id===p.id);
      const familiarity=Math.min(1.7,(study?.looks||0)*.42),human=politics.weigh(C,p,t,other,home);
      const score=worth+veteran*pol.experience*.012+(balance||0)+backing+continuity+tradition+fit+
        (link-55)*.056+(base.teamWants-50)*.045-expense-(junior?2:0)-(f.pressure||0)*.083+
        support+garage*.21+familiarity+human.score-(1-ratio)*10;
      const blocked=role==='Support driver'&&p.ambition>=85&&p.overall>=87;
      const attraction=project.appeal*(.52+p.ambition*.007)+(project.change?(p.adaptability-75)*.09:0);
      const desire=base.driverWants+(home?5:0)+(p.deal?0:24)+(tied?5:0)+garage+attraction+human.desire-(blocked?15:0)-
        (1-ratio)*52+(home?-(f.pressure||0)*.38:0)+
        (!home&&p.deal?(prestige(C,t.id)-prestige(C,p.team))*(p.ambition-50)*.006-(p.loyalty-65)*.21+
          (f.pressure||0)*.31:0);
      const reason=home&&form>.25?'Strong recent results':history?.titles&&credit>1?'Championship record':
        role==='Development leader'&&fit>2?'Technical leadership':tied?'Academy connection':
        form>.3?'Beating car expectations':credit>2?'Results across seasons':
        pol.experience>=70&&p.experience>80?'Technical experience':upside>7?'Long-term potential':
        home?'Continuity':base.teamWants>=60?base.teamReason:'Squad depth';
      return {score,desire,worth,wage,market,affordable:ratio>=(home?.65:.75)&&wage>=.5,role:offerRole(role,p),brief:role,fit,credit,
        garage,confidence,ceiling,reason,form,pace,tied,rank:f.rank,room};
    }
    // Feeder championships run in the background. The OK world final is a single event.
    // Race order, results, offers and signings are saved, never shared with Quick Race.
    function feederRound(C,r) {
      for (const s of ['f2','f3','kart']) {
        if (s===C.series || (s==='kart' && r!==9) || (s==='f3' && r>10)) continue;
        const seed=s+'/'+r+'/';
        const rating=p=>p.overall+(p.consistency-65)*.09+(p.pace-70)*.1;
        const order=C.market.juniors[s].map(p=>({p,q:rating(p)+(p.qualifying-70)*.14+16*dice(C,seed+'q'+p.id)}))
          .sort((a,b)=>b.q-a.q);
        const run=(kind,points,reverse)=>{
          const field=order.map(({p},i)=>{
            const grid=i<reverse ? reverse-i-1 : i;
            return {p,grid:grid+1,score:rating(p)+15*dice(C,seed+kind+p.id)-grid*.49};
          }).sort((a,b)=>b.score-a.score);
          let fastest;
          if (s!=='kart') {
            const lap=p=>p.pace+22*dice(C,seed+kind+'lap'+p.id);
            fastest=field.reduce((a,b)=>lap(b.p)>lap(a.p)?b:a);
            if (field.indexOf(fastest)<10) fastest.p.pts++;
          }
          field.forEach(({p},i)=>{
            p.pts+=points[i]||0;
            p.bestResult=Math.max(p.bestResult||0,field.length-i);
          });
          const rows=field.map(({p,grid},i)=>({name:p.name,team:p.team,grid,pos:i+1,
            points:(points[i]||0)+(s!=='kart'&&kind==='feature'&&grid===1?2:0)+(i<10&&p===fastest?.p?1:0)}));
          const kart=s==='kart';
          archive.capture(C,s,{rows,simulated:true,format:kart?'final':kind,track:kart?'worldfinal':steps[s].rounds[r-1]},
            kart?0:(r-1)*2+(kind==='feature'?1:0),fastest?.p.name);
        };
        if (s!=='kart') {
          order[0].p.pts+=2;
          run('sprint',s==='f2'?[10,8,6,5,4,3,2,1]:[10,9,8,7,6,5,4,3,2,1],s==='f2'?10:12);
        }
        run('feature',POINTS,0);
        for (const {p} of order) p.rounds++;
      }
    }
    const firstNames='Nico Luca Kei Emil Leon Leo Hugo Finn Tom Eli Enzo Maya Bruno Alex Theo Sam Alexei Max Robin Andre David Arlo Jago Rafael Alessio Ben Oscar Mila Seb Samir Jules Louis Carlos Jae Ivo Diego Kaito Daniel Axel Arthur'.split(' ');
    const surnames='Vidal Schmidt Weber Marino Lind Diaz Ito Silva Bernard Olsen Adams Vogel Morgan Campbell West Archer Rossi Romero Larsen Ellis Hoffmann Bailey Martin Durand Laurent Costa Yamane Ward Ramos Hayes Costa Klein Becker Costa Martins Faria Russo Bell Novak Jensen Meyer Park Taylor Franco Cruz Andersson Reed'.split(' ');
    function intake(C,s,assigned=new Set()) {
      const m=C.market, id='gen'+(++m.serial);
      const rnd=k=>dice(C,id+'/'+k), pick=(a,k)=>a[Math.floor(rnd(k)*a.length)%a.length];
      const academy=rnd('aca')<.5?pick(Object.keys(academies),'backer'):'independent';
      const age={kart:14,f3:17,f2:19}[s]+Math.floor(2*rnd('age'));
      const target={kart:49,f3:57,f2:65}[s]+Math.floor(9*rnd('skill'));
      const skills=[4,3,2,2,1,1].map((v,i)=>target+v+Math.floor(5*rnd(i)));
      // The replacement fields are assembled before they become m.juniors.
      // Reserve every new name immediately, as standings are keyed by name.
      const used=new Set(Object.values(m.people).concat(C.driver,...Object.values(m.juniors),m.bridge).map(p=>p.name));
      const given=pick(firstNames,'first'), start=surnames.indexOf(pick(surnames,'last'));
      let name;
      for(let j=0;j<surnames.length;j++) {
        name=given+' '+surnames[(start+j)%surnames.length];
        if(!assigned.has(name)&&!used.has(name))break;
      }
      if(assigned.has(name)||used.has(name))name+=' '+m.serial;
      assigned.add(name);
      const p=junior(s,id,name,2+Math.floor(96*rnd('no')),pick(NATIONS,'nation'),year(C)-age,academy,
        target,72+Math.floor(26*rnd('ceiling')),skills.concat([age*2-15,...[54,54,62,45,53].map((x,i)=>x+Math.floor((99-x)*rnd('p'+i)))]),
        'New intake for the '+year(C)+' season.',{});
      return {...p,age,pts:0,rounds:0,seasons:0};
    }
    // Academies scout according to the pipeline they already have. A thin
    // age group or an ageing F1 pairing creates demand for a prospect.
    function academy(C,p){
      const m=C.market,candidates=Object.keys(routes);
      const drivers=Object.values(m.juniors).flat(),seniors=grid(C);
      const score=id=>{
        const policy=policies[id],t=m.dev.teams[id];
        const depth=drivers.filter(q=>q!==p&&q.academyId===id&&q.series===p.series).length;
        const pairing=seniors.filter(q=>q.team===id);
        return .14*policy.youth+.08*policy.academy+(p.links[id]-50)*.29-
          6*depth+(partnersFor(p.series,id).includes(p.team)?13:0)+
          (pairing.some(q=>q.age>=34||q.retiring)?6:0)+(t.last>=8?3:0)+
          dice(C,'sponsor/'+p.id+'/'+id)*7;
      };
      return candidates.map(id=>({id,score:score(id)})).sort((a,b)=>b.score-a.score)[0].id;
    }
    function developJunior(C,p) {
      const grid=standing(C,p.series),rank=grid.findIndex(d=>d.id===p.id);
      const backed=p.academyId!=='independent',patient=policies[p.academyId]?.patience||60;
      const enough=p.rounds>=(p.series==='kart'?1:5);
      const lost=backed&&enough&&rank>=grid.length*(.57+patient*.003)&&
        (p.seasons||p.pts===0||patient<45);
      const joined=!backed&&enough&&rank>=0&&rank<=2?academy(C,p):null;
      const improved=developDriver(p,{training:backed?.77:.43,form:1-rank/grid.length,starts:p.rounds?17:0});
      if(lost||joined){
        const id=joined||'independent';
        improved.academyId=id;improved.academy=academies[id];
        if(lost)improved.links[p.academyId]=Math.max(15,(p.links[p.academyId]||65)-19);
        if(joined)improved.links[id]=Math.max(improved.links[id]||0,83);
        log(C,'Academy',joined||p.academyId,p.name+(lost?' loses backing':' joins '+academies[id]),
          'P'+(rank+1)+' in '+(p.series==='kart'?'karting':p.series.toUpperCase())+'.');
      }
      const gain=p.series==='f2'?(p.overall>=75?1:3):4;
      for(const k of PERF)if(k!=='experience')improved[k]=Math.min(improved[k],p[k]+gain);
      improved.overall=overall(improved);
      return {...improved,pts:0,bestResult:0,rounds:0,seasons:p.seasons+1};
    }
    function coaching(C,p){
      const d=C.market.dev.teams[p.team],f=evidence(C,p);
      if(!p.deal)return {field:'experience',label:'Simulator work',training:.36+Math.min(.32,(p.tests||0)*.03)};
      const duels=C.results.flatMap(e=>{
        const a=e.rows.find(r=>r.name===p.name&&r.team===p.team);
        const b=e.rows.find(r=>r.name!==p.name&&r.team===p.team);
        return a&&b?[{a,b}]:[];
      });
      const results=duels.length,losses=duels.filter(({a,b})=>a.grid>b.grid).length;
      const errors=duels.filter(({a})=>a.pen).length;
      const plan=errors>=2?['consistency','Clean racing']:
        results>=3&&losses>=results*.65?['qualifying','Qualifying pace']:
        f.losses>=3?['racecraft','Racecraft']:
        d.failed>=2||C.market.dev.change.major?['feedback','Technical feedback']:
        d.car[5]<75?['tyres','Tyre management']:['pace','Race pace'];
      const tutor=grid(C).find(q=>q!==p&&q.team===p.team);
      const mentor=tutor&&tutor.experience>=80&&p.experience<60;
      const training=clamp(.48+.26*d.tech+(mentor?.13:0)+(academyFit(p,p.team)?.07:0),.42,.97);
      return {field:plan[0],label:plan[1],mentor:mentor?tutor.name:null,training};
    }
    function developSenior(C,p){
      const f=evidence(C,p),work=coaching(C,p);
      const starts=p.deal?(f.starts||0)*1.7:Math.min(9,p.tests||0);
      const result=developDriver(p,{form:.5+f.form*.5,starts,training:work.training});
      if(p.deal&&starts>=8&&p.age<33&&result.overall<p.potential){
        const field=work.field;
        result[field]=Math.min(99,result[field]+1);
        result.overall=overall(result);
      }
      return result;
    }

    // Between championships there is a compressed regional step between karts and F3.
    // Champions leave F2/F3 even without an immediate seat. Other graduates are matched
    // to partner teams, with some places taken by new regional or international entrants.
    function resetJuniors(C,placement) {
      const m=C.market;
      // Preserve the real finishing positions when the player occupies a
      // place in the top four. Their own decision is handled by takeSeat.
      const f2=standing(C,'f2'), f3=standing(C,'f3'), kart=standing(C,'kart');
      const moving=new Set(Object.values(m.signed).map(d=>d.id));
      const rise=f3.filter((p,i)=>p!==C.driver && i<6 && p.age>=16).slice(0,5);
      const bridge=kart.filter((p,i)=>p!==C.driver && i<10 && p.age>=15).slice(0,6);
      const graduate=(p,s)=>{
        const a=developJunior(C,p);
        return {...a,series:s,seasons:0,links:fillLinks(a.id,s,a.academyId,a.links)};
      };
      const assigned=new Set();
      const fill=(s,rows)=>{
        const count=LADDER[s].length*jrCount[s], result=Array(count).fill(null);
        // Reserve the actual seat before choosing AI placements. Filling
        // all seats first would silently evict an already placed graduate.
        const reserved=placement?.series===s?LADDER[s].findIndex(t=>t.id===placement.team)*jrCount[s]+placement.seat:-1;
        if(reserved>=0)result[reserved]=C.driver;
        for (const p of rows.slice(0,count-(reserved>=0?1:0))) {
          const idx=result.map((e,i)=>i).filter(i=>!result[i]).sort((a,b)=>{
            const fit=i=>{
              const t=juniorTeam(s,i);
              const sister=LADDER.f3.some(a=>a.id===p.team&&a.org===t.id);
              const pathway=partnersFor(s,p.academyId).includes(t.id);
              const need=result.some(q=>q&&q.team===t.id&&q.experience<21)&&p.experience>=30;
              return (p.links[t.id]||50)+(p.team===t.id?p.loyalty/5:0)+(sister?12:0)+
                (pathway?20:0)+(need?6:0)+dice(C,p.id+t.id)*13;
            };
            return fit(b)-fit(a);
          })[0];
          p.team=juniorTeam(s,idx).id; p.seat=idx%jrCount[s]; p.links[p.team]=Math.max(73,p.links[p.team]||0);
          result[idx]=p;
        }
        for (let i=0;i<count;i++) if (!result[i]) {
          const p=intake(C,s,assigned); p.team=juniorTeam(s,i).id; p.links[p.team]=78; result[i]=p;
        }
        return result;
      };
      const retain2=f2.filter((p,i)=>p!==C.driver && !moving.has(p.id) && i>0 && p.seasons<2 && p.age<25 && i<19);
      for (const [i,p] of f2.entries()) if (p!==C.driver && !moving.has(p.id) && !retain2.includes(p) && i<4) {
        const a=developJunior(C,p);
        m.people[p.id]={...a,series:'f1',deal:null,freeSince:year(C)+1,graduate:i+1,team:p.team};
        log(C,'Academy',null,p.name+' joins the reserve pool','P'+(i+1)+' in Formula 2. Available for a call-up.');
      }
      const newF2=fill('f2',rise.map(p=>graduate(p,'f2')).concat(retain2.map(p=>developJunior(C,p))));
      const newF3=fill('f3',m.bridge.map(p=>({...developDriver(p),series:'f3',seasons:0})).concat(
        f3.filter((p,i)=>p!==C.driver && i>0 && !rise.includes(p) && p.seasons<1 && p.age<21).map(p=>developJunior(C,p))));
      const newKarts=fill('kart',kart.filter(p=>p!==C.driver && !bridge.includes(p) && p.age<17).map(p=>developJunior(C,p)));
      m.bridge=bridge.map(p=>developJunior(C,p));
      if(rise.length)press.graduate(C,rise[0],newF2.find(p=>p.id===rise[0].id).team,rise.length);
      if (rise.length) log(C,'Academy',null,rise[0].name+' steps up to Formula 2',rise.length+' F3 graduates move up. '+bridge.length+' karters enter regional training.');
      m.juniors={f2:newF2,f3:newF3,kart:newKarts};
    }
    function bringUp(C,id,mid) {
      const m=C.market, existing=person(C,id);
      if (existing) return existing;
      const group=m.juniors.f2, i=group.findIndex(p=>p.id===id), p=group[i];
      if (!p) throw new Error('No driver for signed seat '+id);
      const rank=standing(C,'f2').indexOf(p)+1;
      m.people[id]={...copy(p),series:'f1',debut:year(C)+(mid?0:1),graduate:rank};
      if (mid) {
        const sub=intake(C,'f2'); sub.team=p.team; sub.links[p.team]=75; group[i]=sub;
      }
      return m.people[id];
    }
    function numberGrid(C) {
      const used=new Set();
      const order=grid(C).slice().sort((a,b)=>Number(b===C.driver)-Number(a===C.driver) ||
        Number(!!a.newNumber)-Number(!!b.newNumber));
      for (const p of order) {
        while (used.has(p.num) || (!C.market.grid.includes(C.driver.id) && p.num===C.driver.num)) p.num=p.num>=99?2:p.num+1;
        used.add(p.num); delete p.newNumber;
      }
    }
    const freeSlot=(C,i)=>!C.market.signed[i] && person(C,C.market.grid[i]).deal.end<=year(C);
    const available=(C,p)=>!next(C,p.id) && !p.retiring && (!p.deal || p.deal.end<=year(C));
    function juniorEligible(C,p,now) {
      if(p===C.driver || (now && C.series==='f2' && p.series==='f2'))return false;
      if (p.series!=='f2') return true;
      const rank=standing(C,'f2').indexOf(p)+1;
      return p.age>=18 && p.rounds>=(now?6:5) && rank>0 && rank<=(now?3:5) && p.overall>=68;
    }
    function partner(C,i) {
      const id=C.market.signed[i^1]?.id || C.market.grid[i^1];
      return person(C,id) || C.market.juniors.f2.find(p=>p.id===id);
    }
    function length(C,t,p,v) {
      if (p.age>=35 || v.form<-.23 || t.id==='racingbulbs') return 1;
      if (v.pace>=95 && p.age<31 && p.loyalty>=85) return 4+(p.loyalty>93?1:0);
      if (p.age<29 && (p.overall>=78 || v.tied) && v.score>policies[t.id].threshold+9 && (v.tied || v.form>.28)) return 3;
      return p.age<=32 && (v.tied || v.form>.08 || v.pace>=policies[t.id].threshold+1)?2:1;
    }
    // An in-season release outside the Red Bulb family needs academy backing,
    // compensation headroom and a credible substitute for the vacated seat.
    function recall(C,i,p) {
      const t=teamAt(i), m=C.market;
      if (!p.deal || p.team===t.id || p.academyId!==t.id || p.loyalty>90 ||
          p.team==='racingbulbs' || prestige(C,t.id)-prestige(C,p.team)<12 ||
          C.market.dev.teams[t.id].budget<price(p)*6 || !available(C,p) || evidence(C,p).form<.3) return null;
      const origin=m.grid.indexOf(p.id);
      if (origin<0 || m.offers.some(o=>o.slot===origin)) return null;
      const home=teamAt(origin);
      const list=Object.values(m.people).concat(m.juniors.f2).filter(d=>!d.deal && available(C,d) &&
        d.age<40 && d.id!==p.id && juniorEligible(C,d,true)).map(d=>({d,v:value(C,d,home)}))
        .filter(a=>a.v.pace>=policies[p.team].threshold-5).sort((a,b)=>b.v.score-a.v.score);
      return list[0]?.d || null;
    }
    function shortlist(C,i,now=false,final=false) {
      const m=C.market,t=teamAt(i),other=partner(C,i),project=plan(C,t),current=m.grid[i];
      const pool=Object.values(m.people).concat(m.juniors.f2);
      const list=[];
      for (const p of pool) {
        if (!available(C,p) || !juniorEligible(C,p,now) || p.id===other.id) continue;
        if (now && m.offers.some(o=>o.replaces===p.id)) continue;
        if (now && p.deal && !(t.id==='redbulb' && p.team==='racingbulbs') && !recall(C,i,p)) continue;
        if (!now && p.team===t.id && p.deal && p.id!==current) continue;
        const home=p.id===current;
        if(!home&&!p.deal&&p.team===t.id&&p.freeSince===year(C)&&m.archive?.years.at(-1).moves.some(a=>a.id===p.id&&a.round&&a.from===t.id))continue;
        const v=value(C,p,t,other,now?null:i,project);
        if(!now&&(!v.affordable||v.desire<(final?30:42)))continue;
        if (!p.deal && p.age>=40 && !home) continue;
        if (!home && !final && v.pace<project.target-5 && !v.tied) continue;
        if ((p.series==='f2' || (!p.deal && !policies[p.team])) && prestige(C,t.id)>=90 && (v.rank!==1 || p.overall<80)) continue;
        if (p.series==='f2' && t.id==='racingbulbs' && v.tied) v.score+=4;
        if (p.series==='f2' && !v.tied) v.score-=3;
        if (p.series==='f2' && other.experience<46) v.score-=6;
        if (!p.deal && p.freeSince && !p.graduate) v.score-=2+(year(C)-p.freeSince)*2;
        if (!home && p.deal) v.score-=Math.max(0,70-v.desire)*.19;
        if (home && p.age>=37) v.score-=(p.age-36)*.75;
        if (p.graduate && !p.deal && p.team && !policies[p.team]) v.score+=Math.max(0,4-p.graduate);
        v.score+=dice(C,'interview'+p.id+t.id)*1.8;
        list.push({p,v});
      }
      return list.sort((a,b)=>b.v.score-a.v.score || a.p.id.localeCompare(b.p.id));
    }

    function propose(C,slot,v,now=false) {
      const m=C.market,t=teamAt(slot),y=year(C), p=C.driver, start=now?y:y+1;
      const years=now?1:length(C,t,p,v);
      const offer={key:y+'-'+C.round+'-'+slot+'-'+start,slot,team:t.id,start,end:start+years-1,now,pay:v.wage,
        reason:v.reason,role:v.role,expires:Math.min(career.calendar().length,C.round+(now?0:2)),
        margin:Math.round(v.score-plan(C,t).target),replaces:m.grid[slot]};
      m.offers.push(offer);
      log(C,'Offer',t.id,t.name+(now?' wants you immediately':t.id===C.team && !m.reserve?' offers a renewal':' makes an approach'),
        v.reason+'. '+(now?'Decide before the next round.':'Proposed start in '+start+'.'));
    }
    // The inbox, a direct approach and the scouting screen use one test.
    // A player inquiry can change the timing, never a driver's grade.
    function assessment(C,t){
      const m=C.market,p=C.driver,project=plan(C,t),home=!!p.deal&&p.team===t.id;
      const refuse=message=>({message});
      if(m.passed[t.id])return refuse('Talks closed for the season.');
      if(m.offers.some(o=>o.team===t.id))return refuse('An offer is waiting in your inbox.');
      if(!available(C,p))return refuse('Your contract is already settled for next season.');
      const seats=project.slots.filter(i=>freeSlot(C,i)&&(!home||m.grid[i]===p.id));
      if(!seats.length){
        const taker=home&&m.signed[m.grid.indexOf(p.id)];
        return refuse(taker?taker.name+' has signed for your seat next season.':'Both seats are committed for next season.');
      }
      const keep=i=>{
        const d=person(C,m.grid[i]);
        return d.retiring||next(C,d.id)?-1:value(C,d,t,partner(C,i),i,project).score;
      };
      const i=seats.sort((a,b)=>keep(a)-keep(b))[0],v=value(C,p,t,partner(C,i),i,project);
      const f=evidence(C,p),target=person(C,m.grid[i]),opposition=shortlist(C,i)[0];
      const no=message=>({i,v,message});
      if(f.n<4)return no('The team needs '+(4-f.n)+' more '+(m.reserve?'test':'start')+(4-f.n===1?'':'s')+' to judge your form.');
      if(!v.affordable)return no('The remaining salary budget falls short of your asking price.');
      if(home){
        if(f.pressure>56||v.form<-.26)return no('Your seat is under review. '+(f.losses>=f.wins?'Beat your team-mate to strengthen your case.':'You are ahead of your team-mate, but the team wants better finishes from the car.'));
        if((p.overall<project.target-10&&v.form<.03)||(v.score<project.target-3&&v.form<.05))
          return no('The team needs more finishes above the car’s expected position.');
        if(opposition&&opposition.v.score>v.score+7+policies[t.id].patience*.08&&v.form<.2)
          return no(opposition.p.name+' is ahead in the team’s plans.');
      }else{
        const elite=prestige(C,t.id)>=90;
        if(m.reserve&&(elite||m.order.indexOf(t.id)<5&&!v.tied))return no('The team wants recent race experience in this seat.');
        if(t.id==='racingbulbs'&&p.age>26)return no('This seat is for a junior driver.');
        if(v.form<(elite?.32:.10))return no(m.reserve?'Complete more tests to show your form.':f.wins>f.losses?'You are beating your team-mate. They want to see better finishes from the car as well.':'Improve your recent results against the car and your team-mate.');
        if(elite&&(f.n<6||p.overall<81&&f.best>5))return no(f.n<6?'They want six starts before they decide.':'They want evidence of front-running pace.');
        if(v.score<project.target||v.pace<project.target-(elite?1:5))return no('Your current performance falls short of the '+v.brief.toLowerCase()+' brief.');
        const trial=m.reserve&&p.tests>=8&&m.order.indexOf(t.id)>=6&&p.age<34;
        if(!next(C,target.id)&&!target.retiring&&v.score+(trial?4:1)<keep(i))
          return no('They would rather keep '+target.name+' in this seat.');
        if(opposition&&v.score+(trial?7:3)<opposition.v.score)return no(opposition.p.name+' leads the shortlist for this seat.');
        if(p.deal&&v.desire<32)return no('Your agent sees little sporting benefit in this move.');
      }
      return {i,v,ready:true,message:home?'Ready to discuss a renewal.':'Ready to discuss the '+v.role.toLowerCase()+' role.',
        priority:home?200:prestige(C,t.id)+(v.tied?12:0)+project.appeal*.4+dice(C,t.id+year(C))*4};
    }
    function talks(C){
      const m=C.market;
      if(!available(C,C.driver)||m.offers.some(o=>o.now)||m.offers.length>=3)return;
      const options=TEAMS_F1.map(t=>assessment(C,t)).filter(o=>o.ready);
      for(const o of options.sort((a,b)=>b.priority-a.priority).slice(0,3-m.offers.length))propose(C,o.i,o.v);
    }
    function contact(C,id,send=false){
      const m=C.market,t=TEAMS_F1.find(team=>team.id===id);
      if(!t||C.series!=='f1')return null;
      const result=assessment(C,t),last=m.scouts.enquiry;
      const blocked=result.i==null?result.message:
        C.round<4?'Introductions start after round 4.':C.round>=12?'The deadline for introductions has passed.':
        m.offers.length>=3||m.offers.some(o=>o.now)?'Resolve your open offers first.':
        last&&C.round<last.round+2?'Agent available after round '+(last.round+2)+'.':'';
      if(send&&!blocked){
        m.scouts.enquiry={team:id,round:C.round,message:result.message};
        if(result.ready)propose(C,result.i,result.v);
        else log(C,'Agent',id,t.name+' declines talks',result.message);
      }
      return {...result,blocked};
    }
    function report(C,id){
      const t=TEAMS_F1.find(team=>team.id===id),m=C.market,project=plan(C,t);
      const slots=project.slots.map(i=>{
        const p=person(C,m.grid[i]),signed=m.signed[i],offer=m.offers.find(o=>o.slot===i&&!o.now);
        const open=freeSlot(C,i)&&!offer;
        const list=open?shortlist(C,i).slice(0,3).map(({p,v})=>({name:p.name,series:p.series,home:m.grid[i]===p.id,
          rating:Math.round(v.score),confidence:v.confidence,reason:v.reason,looks:m.scouts.seats[i]?.find(r=>r.id===p.id)?.looks||0})):[];
        return {i,p,signed,offer,open,list,role:seatRole(t,partner(C,i),project,i),review:review(C,p)};
      });
      return {project,slots,agent:contact(C,id)};
    }

    function sign(C,i,p,offer) {
      const m=C.market, t=teamAt(i), y=year(C), home=m.grid[i]===p.id;
      if (!freeSlot(C,i) || !available(C,p)) return false;
      m.signed[i]={id:p.id,name:p.name,team:t.id,end:offer.end,pay:offer.pay,start:y+1,slot:i};
      if(offer.role)m.signed[i].role=offer.role;
      politics.signed(C,i,p,offer);
      const contest=offer.rival?p.name+' chose '+t.name+' over '+offer.rival+' for '+(offer.preference==='higher salary'||offer.preference==='longer contract'?'a ':'')+offer.preference+'.':'';
      archive.sign(C,p,m.signed[i]);
      press.announcement(C,i,p,person(C,m.grid[i]),home?'renew':p.series==='f2'?'promote':'sign',
        {end:offer.end,contest,role:offer.role,reason:offer.reason||'Graduate placement',origin:p.deal?TEAMS_F1.find(t=>t.id===p.team)?.name:null});
      log(C,home?'Renewal':p.series==='f2'?'Academy':'Signing',t.id,
        p.name+(home?' stays at ':' signs for ')+t.name,
        (p.series==='f2'?'Formula 2 promotion. ':home?'':p.deal?'Leaves '+TEAMS_F1.find(a=>a.id===p.team).name+' after this season. ':'')+
        'Signed through '+offer.end+'. '+offer.reason+'.'+(contest?' '+contest:''));
      return true;
    }
    // Reports persist across the approaches window. No observations are
    // credited by opening a menu, loading a save, or reading a rumour.
    function scout(C){
      const m=C.market;
      for(let i=0;i<m.grid.length;i++){
        if(!freeSlot(C,i)){delete m.scouts.seats[i];continue;}
        const prev=m.scouts.seats[i]||[];
        m.scouts.seats[i]=shortlist(C,i).slice(0,3).map(({p})=>{
          const old=prev.find(a=>a.id===p.id);
          return {id:p.id,first:old?.first??C.round,looks:(old?.looks||0)+1};
        });
      }
    }
    // Each team can bid on one seat at a time. Drivers compare all bids for
    // the same window before anyone signs. Losing teams return to their list.
    function bid(C,i,final) {
      const m=C.market,t=teamAt(i),incumbent=person(C,m.grid[i]);
      if(!freeSlot(C,i)||m.offers.some(o=>o.slot===i))return null;
      if(!final&&incumbent===C.driver&&!next(C,incumbent.id))return null;
      if(!final&&m.offers.some(o=>o.now&&o.team===t.id))return null;
      const project=plan(C,t),pol=policies[t.id],vacant=incumbent.retiring||!!next(C,incumbent.id);
      const list=shortlist(C,i,false,final),best=list[0];
      if(!best)return final?{i,t,project,urgent:-100}:null;
      const {p,v}=best,home=p===incumbent;
      const incumbentValue=vacant?0:value(C,incumbent,t,partner(C,i),i,project).score;
      if(!final){
        const patience=pol.patience/100;
        const studied=m.scouts.seats[i]?.find(a=>a.id===p.id)?.looks||0;
        const timing=(C.round>=10?.22:.065)+(home?pol.loyalty*.0015+p.loyalty*.0013:0)+
          (vacant?.12:0)+Math.min(.09,studied*.021)+(v.score>project.target+10?.04:0);
        if(dice(C,'talk'+C.round+'/'+i)>timing)return null;
        if(v.desire<(home?42:53)||v.score<project.target-(home?5:0))return null;
        if(home&&v.form<-.19-patience*.1)return null;
        if(!home&&!vacant&&v.score<incumbentValue+2+patience*3)return null;
        if(p.series==='f2'&&C.round<10)return null;
      }
      const years=length(C,t,p,v);
      const role=v.role==='Lead driver'||v.role==='Equal partner'?3:v.role==='Support driver'?-2:0;
      const terms=(years-1)*(p.age>31?3.5:1.6)+clamp((v.wage/(p.deal?.pay||v.market)-1)*13,-6,6);
      const utility=v.desire+terms+role;
      const urgent=(vacant?28:home?6:0)+Math.min(20,v.score-incumbentValue)+(v.score-project.target)*.38;
      return {i,t,project,p,v,years,utility,urgent};
    }
    function settleBids(C,bids){
      const offers=new Map();
      for(const b of bids){
        if(!b.p)continue;
        if(!offers.has(b.p.id))offers.set(b.p.id,[]);
        offers.get(b.p.id).push(b);
      }
      let count=0;
      for(const choices of offers.values()){
        choices.sort((a,b)=>b.utility-a.utility||b.years-a.years||b.v.wage-a.v.wage||a.i-b.i);
        const {i,t,p,v,years}=choices[0],second=choices[1];
        const preference=second?(v.wage>second.v.wage*1.1?'higher salary':years>second.years?'longer contract':
          p.team===t.id?'continuity':choices[0].project.appeal>second.project.appeal?'car prospects':'career fit'):'';
        const rival=second?.t.name;
        const terms={end:year(C)+years,pay:v.wage,reason:v.reason,role:v.role,rival,preference};
        if(sign(C,i,p,terms))count++;
      }
      return count;
    }
    function negotiateAI(C,final=false) {
      const m=C.market;
      // Reassess team balance, wages and availability after every wave.
      // An empty shortlist waits until every real candidate has been placed.
      for(let wave=0;wave<(final?m.grid.length:1);wave++){
        const bids=[];
        for(let i=0;i<m.grid.length;i+=2){
          const team=[bid(C,i,final),bid(C,i+1,final)].filter(Boolean);
          if(team.length)bids.push(team.sort((a,b)=>b.urgent-a.urgent||a.i-b.i)[0]);
        }
        if(!bids.length)return;
        if(settleBids(C,bids))continue;
        if(!final)return;
        for(const {i,project} of bids){
          // Last resort when every eligible driver has signed or declined.
          const p=intake(C,'f2');p.team='invincta';p.series='f1';p.debut=year(C)+1;
          m.people[p.id]=p;
          sign(C,i,p,{end:year(C)+1,pay:Math.max(.5,Math.min(project.room(i),price(p))),reason:'International reserve call-up'});
        }
      }
    }

    function release(C,p) {
      p.links[p.team]=clamp(p.links[p.team]-16,1,99);
      p.deal=null; p.freeSince=year(C); p.seat=-1;
      if (p===C.driver) {
        C.market.reserve=true; C.seat=-1; C.market.offers=[]; p.tests=0;
      }
    }
    function place(C,i,p,deal) {
      const m=C.market,t=teamAt(i);
      p.team=t.id; p.seat=i%2; p.deal=deal; delete p.freeSince; delete p.tests; delete p.retiring;
      p.links[t.id]=Math.min(99,Math.max(65,p.links[t.id]||0)+4);
      m.grid[i]=p.id;
      if (p===C.driver) { C.team=t.id; C.seat=i%2; m.reserve=false; }
    }
    function replaceNow(C,i,p,pay) {
      const m=C.market,old=person(C,m.grid[i]),t=teamAt(i),from=m.grid.indexOf(p.id),y=year(C);
      if (!freeSlot(C,i) || next(C,old.id) || !available(C,p)) return false;
      const swap=from>=0 && p.team==='racingbulbs' && t.id==='redbulb';
      const cover=from>=0 && !swap ? recall(C,i,p) : null;
      if (from>=0 && !swap && !cover) return false;
      const promoted=p.series==='f2';
      if (promoted) p=bringUp(C,p.id,true);
      if (swap) {
        place(C,from,old,contract(y,'Reassigned',old));
        log(C,'Swap',t.id,p.name+' promoted to '+t.name,old.name+' moves to '+teamAt(from).name+' for the rest of '+y+'.');
      } else {
        if (cover) {
          const fill=bringUp(C,cover.id,true);
          fill.newNumber=true;
          press.announcement(C,from,fill,p,'recall',{destination:t.name});
          place(C,from,fill,contract(y,'Replacement',fill));
          log(C,'Academy',teamAt(from).id,fill.name+' steps in at '+teamAt(from).name,p.name+' has been recalled by '+t.name+'.');
        }
        release(C,old);
        log(C,'Dismissal',t.id,t.name+' releases '+old.name,'Repeated results below target. '+p.name+(promoted?' steps up from F2':' takes over')+' from round '+(C.round+1)+'.');
        p.newNumber=true;
      }
      politics.dropped(C,old,p,t.id);
      press.announcement(C,i,p,old,swap?'swap':'sacked',{destination:swap?teamAt(from).name:null,promoted});
      place(C,i,p,{end:y,basis:'Mid-season deal',pay});
      m.changes++; numberGrid(C);
      archive.seats(C,C.round+1);
      return true;
    }
    function midSeason(C) {
      const m=C.market;
      if (m.changes || m.offers.some(o=>o.now) || ![4,6,8].includes(C.round)) return;
      const cases=grid(C).map((p,i)=>({p,i,f:review(C,p)})).sort((a,b)=>b.f.pressure-a.f.pressure);
      for (const {p,i,f} of cases) {
        const t=teamAt(i), pol=policies[t.id];
        if (!freeSlot(C,i) || next(C,p.id) || m.offers.some(o=>o.slot===i || (p===C.driver && o.team===t.id))) continue;
        if (f.n<4 || f.poor<3 || f.losses<3 || f.pressure<63 || (t.id==='redbulb' && f.lead)) continue;
        if (f.n<6 && pol.patience>55) continue;
        if (dice(C,'review'+i+C.round)>clamp((f.pressure-44-pol.patience*.42)/68,.025,.86)) continue;
        const low=value(C,p,t).score, best=shortlist(C,i,true)[0];
        const player=C.driver;
        if (C.series==='f1' && p!==player && !m.offers.length && available(C,player) && !m.passed[t.id] &&
            (m.reserve || (t.id==='redbulb' && player.team==='racingbulbs') || recall(C,i,player))) {
          const v=value(C,player,t,partner(C,i));
          if (v.form>.24 && v.pace>=pol.threshold-4 && v.score>low+3 && (!best || v.score>=best.v.score-2)) {
            propose(C,i,v,true); return;
          }
        }
        if (best && best.v.score>low+2 && best.v.pace>=pol.threshold-7 && replaceNow(C,i,best.p,best.v.wage)) return;
      }
    }
    function action(C,key,kind) {
      const m=C.market,o=m.offers.find(b=>b.key===key),p=C.driver;
      if (!o || o.expires<C.round || !freeSlot(C,o.slot) || !available(C,p) || m.grid[o.slot]!==o.replaces) return false;
      if (kind==='pass') {
        m.passed[o.team]=true; m.offers=m.offers.filter(a=>a!==o);
        log(C,'Offer',o.team,'Offer declined',teamAt(o.slot).name+' will pursue other drivers.');
      } else if (kind==='sign') {
        if (!(o.now?replaceNow(C,o.slot,p,o.pay):sign(C,o.slot,p,o))) return false;
        m.offers=[];
      } else if (['term','pay'].includes(kind) && !o.counter && !o.now) {
        const t=teamAt(o.slot);
        const ok=kind==='term' ? o.end-o.start<4 && p.age<34 && o.margin>=6 && policies[o.team].patience+o.margin*3>=60 :
          o.margin>=3 && cash(o.pay*1.15)<=plan(C,t).room(o.slot) && o.pay*1.15<m.dev.teams[t.id].budget*.135;
        if (ok && kind==='term') o.end++;
        if (ok && kind==='pay') o.pay=Math.round(o.pay*11.5)/10;
        o.counter=ok?(kind==='term'?'Extra season agreed.':'15% raise agreed.'):'Counter declined. Original terms stand.';
      } else if (kind.startsWith('ask/')) {
        // one promise per set of talks, on top of the one counter on length or pay
        if(!politics.askClause(C,o,kind.slice(4)))return false;
      } else return false;
      if(kind==='pass'||kind==='sign')press.checkTips(C);
      return true;
    }
    function finishRound(C,e) {
      const m=C.market;
      archive.capture(C,'f1',e,C.round-1);
      const previous=m.dev.log[0];
      m.press.day++;
      m.order=e.order || m.order;
      feederRound(C,C.round);
      // A released driver can earn another chance through reserve work.
      if(C.round%3===0)for(const p of Object.values(m.people))if(!p.deal&&!p.retiring&&p.age<40&&!next(C,p.id))
        p.tests=Math.min(5,(p.tests||0)+1);
      for (const o of m.offers) if (o.expires<C.round) {
        m.passed[o.team]=true;
        log(C,'Offer',o.team,teamAt(o.slot).name+' withdraws offer','The decision deadline passed.');
      }
      m.offers=m.offers.filter(o=>o.expires>=C.round);
      for (const p of grid(C)) {
        const f=review(C,p);
        p.links[p.team]=clamp(p.links[p.team]+(f.form>.18?1:f.form<-.35?-2:0),5,99);
        if (f.n>=3 && f.pressure>=50 && !p.warned && !next(C,p.id) && p.deal.end<=year(C)) {
          p.warned=true;
          log(C,'Review',p.team,p.name+' under review',pressureNote(f)+' '+policies[p.team].text);
        }
        if (C.round===6 && p!==C.driver && p.age>=36 && available(C,p) &&
            dice(C,'retire'+p.id)<clamp((p.age-35)*.091-f.form*.28,.02,.96)) {
          p.retiring=true;press.farewell(C,p);
          log(C,'Retirement',p.team,p.name+' will retire','A seat opens for '+(year(C)+1)+' at '+teamAt(m.grid.indexOf(p.id)).name+'.');
        }
      }
      politics.round(C,e);
      midSeason(C);
      if([3,5,7,9,11].includes(C.round))scout(C);
      if (C.series==='f1' && [5,7,9,11,12].includes(C.round)) talks(C);
      if ([6,8,10,11].includes(C.round)) negotiateAI(C);
      development.complete(C);
      press.weekend(C,e,previous);
      politics.tell(C);
    }

    // A released player can keep the same career, do reserve work and earn a return.
    // These rounds use a lightweight result model. They are explicitly flagged in the UI.
    function reserveRound(C) {
      if (!C.market.reserve || career.done(C)) return false;
      const m=C.market, p=C.driver; p.tests=(p.tests||0)+1;
      if (p.tests%4===0 && p.overall<Math.min(77,p.potential)) {
        for (const k of PERF) p[k]=Math.min(99,p[k]+.85);
        p.overall=overall(p);
      }
      simulate(C);
      return true;
    }
    function simulate(C) {
      const m=C.market;
      // Keep the distance between cars, including near ties, in simulated
      // races. Driver skill and weekend variance still matter in a tight field.
      const pace=development.table(m.dev,roundsF1[C.round]);
      const index=Object.fromEntries(pace.map(x=>[x.id,x.score])),late=development.late(m.dev,roundsF1[C.round]);
      m.order=pace.map(x=>x.id);
      const ability=d=>(late[d.team]?.seat===d.seat?late[d.team].score:index[d.team])*1.07+(d.overall-80)*.39;
      const list=grid(C).map(d=>({d,q:ability(d)+dice(C,'q'+C.round+d.id)*8}));
      list.sort((a,b)=>b.q-a.q).forEach((a,i)=>{a.grid=i+1; a.run=a.q*.52+ability(a.d)*.48+dice(C,'g'+C.round+a.d.id)*10;});
      list.sort((a,b)=>b.run-a.run);
      const staged=politics.stage(C,list);
      const rows=list.map(({d,grid},i)=>({name:d.name,team:d.team,grid,pos:i+1,
        points:POINTS[i]||0,laps:C.laps,best:0,out:false,pen:0,player:false}));
      const e={season:C.season,round:C.round,track:roundsF1[C.round],order:m.order,rows,simulated:true,...staged};
      // Background races have no timed laps. Select a simulated fastest
      // driver from race pace without inventing a lap time or awarding points.
      const lap=d=>ability(d)+dice(C,'fastest/'+C.round+'/'+d.id)*12;
      e.fastest=list.reduce((a,b)=>lap(a.d)>=lap(b.d)?a:b).d.name;
      C.results.push(e); C.round++;
      finishRound(C,e);
    }
    // While the player is a junior the F1 paddock has its own race counter
    // and results. No simulated race can score points in the player's series.
    const world=C=>({...C,activeOrder:raceOrder(C),results:C.market.results,round:C.market.results.length});
    function background(C) {
      const season=world(C);
      const target=Math.floor(C.round*roundsF1.length/roundsIn(C));
      while(season.round<target)simulate(season);
    }
    function graduateSeats(C,record) {
      const m=C.market, p=C.driver, w=world(C), options=[];
      for(const t of TEAMS_F1) {
        const pol=policies[t.id];
        const open=m.grid.map((id,i)=>i).filter(i=>teamAt(i)===t && freeSlot(w,i));
        if(!open.length)continue;
        // No graduating rookie jumps straight into a title contender.
        if(prestige(C,t.id)>=90)continue;
        const keep=i=>{
          const old=person(w,m.grid[i]);
          return old.retiring || next(w,old.id)?0:value(w,old,t).score;
        };
        const slot=open.sort((a,b)=>keep(a)-keep(b))[0];
        const v=value(w,p,t,partner(w,slot),slot),comp=shortlist(w,slot)[0];
        if(!v.affordable)continue;
        const bid=v.score+(5-record.rank)*2+record.grade*.045;
        const opposition=Math.max(pol.threshold,Math.min(94,Math.max(keep(slot),comp?.v.score||0))-6);
        // An outstanding title campaign attracts at least a development team
        // if a contract has actually expired. A marginal season needs a fit.
        if(record.rank!==1 && (bid<opposition || v.pace<pol.threshold-5))continue;
        const reason=v.tied?'Academy placement':record.rank===1?'F2 champion':pol.title;
        options.push({series:'f1',team:t.id,slot,seat:slot%2,reason,pay:v.wage,role:v.role,
          score:bid-opposition+pol.youth*.06+(v.tied?5:0)});
      }
      return options.sort((a,b)=>b.score-a.score).slice(0,record.rank===1?2:1);
    }
    function rollover(C,offer) {
      const w=world(C);
      if(offer.series==='f1' && !offer.reserve &&
         !sign(w,offer.slot,C.driver,{...offer,end:year(C)+1}))return false;
      close(w,offer);
      C.market.results=[];
      return true;
    }
    function close(C,placement) {
      const m=C.market, y=year(C);
      m.offers=[];
      m.press.day++;
      negotiateAI(C,true);
      press.checkTips(C,true);
      archive.finish(C);
      const old=grid(C), incoming=old.map((p,i)=>m.signed[i]?m.signed[i].id:p.id);
      const juniors=new Set(m.juniors.f2.map(p=>p.id));
      const all=Object.values(m.people), departures=[];
      // All coaches assess the same end-of-season roster before anyone ages.
      const training=all.map(p=>developSenior(C,p));
      for (const [index,p] of all.entries()) {
        Object.assign(p,training[index]);
        if (!incoming.includes(p.id)) {
          if (p.deal && !p.retiring) {
            press.released(C,p);
            log(C,'Release',p.team,p.name+' leaves '+TEAMS_F1.find(t=>t.id===p.team).name,'Contract not renewed. Available as a reserve.');
            release(C,p);
          }
          if (p.retiring || p.age>44 || y-(p.freeSince||y)>=3) departures.push(p.id);
        }
      }
      if (C.series==='f1' && !incoming.includes(C.driver.id)) {
        if (!m.reserve) {
          press.released(C,C.driver);
          release(C,C.driver);
          log(C,'Release',C.team,'You are a reserve driver','Complete test duties between rounds to rebuild your reputation and earn a new offer.');
        } else {
          const better=developDriver(C.driver,{training:.9,starts:10,form:.8});
          for (const k of PERF.concat(['overall','feedback'])) C.driver[k]=better[k];
        }
      }
      // Bring graduates into the F1 database before clearing the junior season.
      for (const id of incoming) if (juniors.has(id) && id!==C.driver.id) {
        const promoted=bringUp(C,id,false);
        Object.assign(promoted,developDriver(promoted,{training:.9,form:.86,starts:20}));
      }
      resetJuniors(C,placement);
      incoming.forEach((id,i)=>{
        const p=person(C,id), s=m.signed[i]; delete p.warned;
        if (!old.includes(p)) p.newNumber=true;
        if (s) {
          if (p.graduate && !policies[p.team]) p.debut=y+1;
          if (old[i]===p) p.loyalty=clamp(p.loyalty+2,1,99);
          place(C,i,p,{end:s.end,pay:s.pay,basis:'Career contract',role:s.role});
        }
      });
      for (const id of departures) delete m.people[id];
      numberGrid(C);
      m.changes=0; m.signed={}; m.passed={};
      development.winter(C);
    }
    // Paddock news runs on career events only. Store snapshots of the evidence
    // so an article about a rookie doesn't change when that driver changes team.
    function makePress() {
      const clubs=new Map(Object.values(LADDER).flat().map(t=>[t.id,t.name]));
      const club=id=>clubs.get(id)||'The paddock';
      const circuit=id=>TRACKS.find(t=>t.id===id)?.name||'the circuit';
      const pick=(C,key)=>hash(Math.floor(sh([C.market.dev.seed,year(C),C.round,'press',key].join('|'))*1e8));
      const sample=(C,list,key)=>list[Math.floor(pick(C,key)*list.length)];
      const who=id=>'driver/'+id, garage=id=>'garage/'+id;
      const distance=(x,y)=>Math.abs(x-y);
      const tag=s=>s==='kart'?'Karting':s.toUpperCase();
      const stamp=(C,s)=>s==='f1'||s==='kart'?C.round:Math.ceil(C.round/2);
      function publish(C,k,section,id,thread,f,priority=5,series='f1',type='Report') {
        const n=C.market.press;
        const v=n.uses[k]??Math.floor(pick(C,'copy/'+k)*1000);
        n.uses[k]=v+1;
        const mine=id===C.team && !C.market.reserve || thread===who(C.driver.id) ||
          f.who===C.name || f.other===C.name || f.mine===true;
        const a={id:++n.serial,day:n.day,year:year(C),round:stamp(C,series),series,k,section,team:id,
          thread,type,v,priority:priority+(mine?1:0),mine,
          data:{team:club(id),series:tag(series),year:year(C),...f}};
        // A driver can feature in someone else's story, including a title
        // battle or the other side of a transfer. Keep those connections when
        // the driver changes team or graduates into a different championship.
        const roster=series==='f1'?grid(C):C.market.juniors[series];
        const names=[f.who,f.other];
        const drivers=roster.filter(p=>names.includes(p.name)).map(p=>who(p.id));
        if(names.includes(C.name))drivers.push(who(C.driver.id));
        if(f.also)drivers.push(f.also);
        const also=[...new Set(drivers)].filter(k=>k!==thread);
        if(also.length)a.also=also;
        n.items.unshift(a);
        if(n.items.length>240)n.items.length=240;
        return a;
      }
      const signedGap=x=>(x>0?'+':'')+x.toFixed(1);
      const topRows=arr=>arr.slice(0,3).map(d=>[d.name,d.points]);
      const isPlayer=(C,p)=>p.id===C.driver.id;
      // A forecast is an open question, never an instruction to the market.
      // The player sees the source and clues, but not the private shortlist.
      function track(C,a,p,slot,flavour,life) {
        C.market.press.tips.push({start:a.id,slot,pid:p?.id,flavour,until:C.round+life,echo:false});
        a.verdict='Open';
      }
      function settle(n,q,verdict,final) {
        for(const a of n.items)if(a.id===q.start||a.origin===q.start) {
          a.verdict=verdict;a.outcome=final.id;
          final.related??=[];final.related.push(a.id);
        }
        n.tips=n.tips.filter(t=>t!==q);
      }
      function announcement(C,i,p,old,kind,info={}) {
        const n=C.market.press;
        if(!n)return;
        const id=teamAt(i).id, immediate=kind==='swap'||kind==='sacked'||kind==='recall';
        const a=publish(C,kind,'Market',id,who(p.id),{who:p.name,other:old.name,
          mine:isPlayer(C,p)||isPlayer(C,old),also:who(old.id),start:year(C)+(immediate?0:1),next:C.round+1,...info},
          immediate?92:kind==='renew'?53:73,'f1','Official');
        for(const q of n.tips.slice()) {
          if(q.flavour==='gossip')continue;
          const same=q.pid===p.id;
          if(!same&&q.slot!==i)continue;
          const hit=same && teamAt(q.slot).id===id;
          const atRisk=q.flavour==='risk';
          const result=atRisk?(hit?'Retained':same?'Moving on':immediate?'Replaced':'Seat lost'):
            hit?'Confirmed':same?'Signed elsewhere':'Seat filled';
          settle(n,q,result,a);
        }
        return a;
      }
      function checkTips(C,final=false) {
        const n=C.market.press,m=C.market;
        for(const q of n.tips.slice()){
          const first=n.items.find(a=>a.id===q.start);
          if(!first){n.tips=n.tips.filter(t=>t!==q);continue;}
          const id=first.team, f=first.data, thread=first.thread, personHere=m.grid[q.slot]===q.pid;
          const pass=q.flavour==='offer'&&!m.offers.some(o=>o.slot===q.slot);
          const cooled=q.flavour==='risk'&&personHere&&review(C,person(C,q.pid)).pressure<35;
          if(final||pass||cooled||C.round>=q.until) {
            const key=q.flavour==='gossip'?'quiet':cooled?'recover':pass?'withdraw':q.flavour==='risk'?'reprieve':'cold';
            const done=publish(C,key,first.section,id,thread,{who:f.who,other:f.other,subject:f.subject,index:f.index,from:first.round},
              pass||cooled?56:21,'f1',q.flavour==='gossip'?'Gossip':'Follow-up');
            settle(n,q,({quiet:'Unfounded',recover:'Pressure eased',withdraw:'Talks ended',reprieve:'Still racing',cold:'Went cold'})[key],done);
          }else if(!q.echo && C.round-first.round>=1 && C.round<q.until && q.flavour==='link' &&
                   m.grid[q.slot]!==q.pid && freeSlot(C,q.slot) && pick(C,'echo'+q.start)<.51){
            const shortlistNow=shortlist(C,q.slot).slice(0,3);
            if(!shortlistNow.some(x=>x.p.id===q.pid))continue;
            const echo=publish(C,'pursuit','Market',id,thread,{who:f.who,other:f.other,from:first.round},
              51,'f1','Rumour');
            echo.origin=first.id;echo.verdict='Open';q.echo=true;
          }
        }
      }
      function risk(C) {
        const n=C.market.press;
        const cases=grid(C).map((p,i)=>({p,i})).filter(({p,i})=>freeSlot(C,i)&&!p.retiring&&!next(C,p.id)&&
          !n.tips.some(q=>q.pid===p.id)&&!n.items.some(a=>a.year===year(C)&&a.k==='risk'&&a.thread===who(p.id)))
          .map(o=>({...o,r:review(C,o.p)})).filter(o=>o.r.n>=3&&o.r.pressure>=50)
          .sort((a,b)=>b.r.pressure-a.r.pressure);
        if(!cases.length)return;
        const {p,i,r}=cases[0], id=p.team;
        const a=publish(C,'risk','Market',id,who(p.id),{who:p.name,other:person(C,C.market.grid[i^1]).name,
          n:r.n,lost:r.losses,won:r.wins,poor:r.poor,pressure:r.pressure,points:r.points,policy:policies[id].text},76,'f1','Analysis');
        track(C,a,p,i,'risk',3);
      }
      function transfer(C) {
        const n=C.market.press,m=C.market;
        if(C.round>11)return;
        const bid=m.offers.find(o=>!n.tips.some(t=>t.slot===o.slot||t.pid===C.driver.id));
        if(bid && pick(C,'offer')<.75) {
          const a=publish(C,bid.team===C.team&&!m.reserve?'extension':'offer','Market',bid.team,who(C.driver.id),
            {who:C.name,start:bid.start,end:bid.end,reason:bid.reason},77,'f1','Rumour');
          track(C,a,C.driver,bid.slot,'offer',3);
          return;
        }
        if(C.round<2 || n.tips.filter(q=>q.flavour==='link').length>=2 ||
           pick(C,'transfer')>(C.round>=5?.85:.53))return;
        const seats=m.grid.map((key,i)=>({i,p:person(C,key),id:teamAt(i).id}))
          .filter(o=>freeSlot(C,o.i)&&!m.offers.some(b=>b.slot===o.i)&&!n.tips.some(q=>q.slot===o.i))
          .map(o=>({...o,weight:(o.p.retiring||next(C,o.p.id)?1:0)+review(C,o.p).pressure/80+pick(C,'seat'+o.i)}))
          .sort((a,b)=>b.weight-a.weight);
        // Check a small number of real market shortlists. A less fancied
        // candidate can get a mention even when another driver is favourite.
        for(const {i,p,id} of seats.slice(0,4)){
          const names=shortlist(C,i).slice(0,3).filter(({p:x})=>x.id!==p.id &&
            !n.tips.some(t=>t.pid===x.id)&&!n.items.slice(0,55).some(a=>a.thread===who(x.id)&&a.team===id&&a.type==='Rumour'));
          if(!names.length)continue;
          const {p:target,v}=names[pick(C,'rank')<.72?0:names.length-1];
          const a=publish(C,target.series==='f2'?'callup':'link','Market',id,who(target.id),
            {who:target.name,other:p.name,age:target.age,start:year(C)+1,reason:v.reason,
              origin:target.series==='f2'?'Formula 2':target.deal?club(target.team):'the reserve pool',
              rank:target.series==='f2'?v.rank:null,vacant:!!(p.retiring||next(C,p.id))},62,'f1','Rumour');
          track(C,a,target,i,'link',3+Math.floor(pick(C,'duration')*2));
          return;
        }
      }
      function gossip(C) {
        const n=C.market.press;
        if(n.tips.some(q=>q.flavour==='gossip')||C.round>=11)return;
        const id=sample(C,development.ids,'banter'),t=teamAt(development.ids.indexOf(id)*2);
        const subjects=['a chrome livery','a new team anthem','an orange helmet','a pit wall chef','a retro race suit','a new team mascot',
          'a secret kart race','a pink nose cone','a driver documentary','a lucky coffee machine','a sponsor handover','a midnight pit-stop contest'];
        const index=(n.gossip++ + Math.floor(sh(String(C.market.dev.seed)+'chatter')*subjects.length))%subjects.length;
        const a=publish(C,'gossip','Paddock',id,'paddock/'+id,{who:t.boss,subject:subjects[index],index},18,'f1','Gossip');
        track(C,a,null,null,'gossip',2);
      }

      function longShot(C){
        const m=C.market,n=m.press;
        const seats=m.grid.map((pid,i)=>i).filter(i=>freeSlot(C,i)&&!m.offers.some(o=>o.slot===i)&&
          !n.tips.some(q=>q.slot===i)&&m.grid[i]!==C.driver.id);
        if(!seats.length)return;
        const i=sample(C,seats,'idle-seat'),id=teamAt(i).id;
        const serious=new Set(shortlist(C,i).slice(0,3).map(o=>o.p.id));
        const p=sample(C,grid(C).filter(p=>p.team!==id&&available(C,p)&&!serious.has(p.id)&&
          p!==C.driver&&!n.tips.some(q=>q.pid===p.id)&&!p.warned&&!m.passed[p.team]),'idle-name');
        if(!p)return;
        const a=publish(C,'longshot','Market',id,who(p.id),{who:p.name,origin:club(p.team),
          other:person(C,m.grid[i]).name,start:year(C)+1},33,'f1','Gossip');
        track(C,a,p,i,'longshot',2);
      }
      function title(C,e,series) {
        const n=C.market.press, f1=series==='f1', last=f1?12:calendar.length;
        const event=C.round, left=last-event;
        const pointsLeft=f1?25*left:series==='kart'?25*left:
          calendar.slice(event).reduce((s,k,i)=>s+((i+event)%2?28:11),0);
        // The same name-based aggregation as the standings, including drivers
        // who changed seats. A junior player's background world is an F1 table.
        const st=career.standings(C);
        if(f1&&SID!=='f1')st.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.best-b.best||a.name.localeCompare(b.name));
        const [a,b]=st;
        if(!b)return;
        function report(a,b,rows,teams,max) {
          const thread='title/'+series+(teams?'/teams':'/drivers'), prev=n.chases[thread];
          const margin=a.points-b.points, sealed=margin>max;
          const change=prev && prev.who!==a.name;
          const days=event-(prev?.last||0), known=prev?.sealed;
          const state=n.chases[thread]={who:a.name,margin,last:prev?.last||0,sealed:sealed||known||!left};
          const data={who:a.name,other:b.name,points:a.points,second:b.points,gap:margin,
            rows:topRows(rows),left,max,previous:prev?.who,before:prev?.margin,
            recovered:Math.max(0,(prev?.margin||0)-margin),track:circuit(e.track),teams,
            mine:teams&&a.team===C.team||!teams&&[a.name,b.name].includes(C.name)};
          let k;
          if(!left)k=known?'defend':'champion';
          else if(!known&&sealed)k='clinch';
          else if(known||event<2)return;
          else if(!margin)k='tie';
          else if(change)k='lead';
          else if(left===1)k='finale';
          else if(prev&&prev.margin-margin>=6)k='chase';
          else if(days>=3&&event>=4)k='leadWatch';
          if(!k || (teams && !['champion','defend','clinch','finale','lead','tie'].includes(k)))return;
          state.last=event;
          publish(C,k,'Titles',a.team,thread,data,(!left||k==='clinch'?98:change||left===1?83:59)-(teams?4:0),series,
            ['clinch','champion','defend'].includes(k)?'Official':'Analysis');
        }
        report(a,b,st,false,pointsLeft);
        if(!f1)return;
        const table=TEAMS_F1.map(t=>({name:t.name,team:t.id,points:0,best:99,wins:0}));
        const map=new Map(table.map(o=>[o.team,o]));
        for(const race of C.results)for(const row of race.rows) {
          const v=map.get(row.team);
          if(!v)continue;
          v.points+=row.points;
          if(row.pos===1)v.wins++;
          if(row.pos)v.best=Math.min(v.best,row.pos);
        }
        table.sort((x,y)=>y.points-x.points||y.wins-x.wins||x.best-y.best);
        report(table[0],table[1],table,true,43*left);
      }
      // Tension belongs to the actual pair. Reversals, close fights and a
      // fight for the win build it. Uneventful weekends let it subside.
      function garageReport(C,e,series){
        const n=C.market.press,candidates=[];
        // F3 and karting have three seats. Score each pairing separately.
        const duels=[];
        for(const t of LADDER[series]){
          const rows=e.rows.filter(a=>a.team===t.id).sort((a,b)=>(a.pos||99)-(b.pos||99));
          rows.forEach((a,i)=>{for(const b of rows.slice(i+1))duels.push({t,a,b});});
        }
        for(const {t,a,b} of duels){
          const pair=[a.name,b.name].sort(),id=JSON.stringify([series,t.id,...pair]);
          const h=n.pairs[id]??={count:[0,0],heat:0,seen:0,reported:0};
          const contested=a.pos&&b.pos, swap=contested&&a.grid>b.grid;
          const tight=contested&&b.pos-a.pos<=2, reversal=h.won&&h.won!==a.name;
          const front=tight&&a.pos===1;
          const time=tight&&!a.est&&!b.est&&a.time!=null&&b.time!=null?Math.abs(b.time-a.time):null;
          const photo=time!==null&&time>0&&time<1;
          if(contested){
            h.count[pair.indexOf(a.name)]++;h.won=a.name;
          }
          h.heat=clamp(Math.round(h.heat*.72)+(tight?16:0)+(swap?18:0)+(front?14:0)+
            (contested&&reversal?10:0)+(photo?14:0),0,100);
          const cool=h.reported>=48&&h.heat<34;
          if(!contested||C.round<2||C.round-h.seen<2||(!cool&&h.heat<46))continue;
          if(series!=='f1'&&!a.player&&!b.player)continue;
          const f={who:a.name,other:b.name,track:circuit(e.track),pos:a.pos,behind:b.pos,grid:a.grid,alt:b.grid,
            a:h.count[pair.indexOf(a.name)],b:h.count[pair.indexOf(b.name)],heat:h.heat,photo:photo?time.toFixed(3):null};
          candidates.push({t,h,f,key:cool?'cool':photo?'photo':swap?'swapOrder':front?'fight':'tension',
            weight:h.heat+(t.id===C.team?25:0)+(cool?80:0)+pick(C,t.id+'pair')*25});
        }
        const best=candidates.sort((a,b)=>b.weight-a.weight)[0];
        if(!best)return;
        const {t,h,f,key}=best;
        h.seen=C.round;h.reported=h.heat;
        publish(C,key,'Garage',t.id,'duel/'+t.id,f,h.heat>70?70:48,series,'Opinion');
      }
      function crowd(C,e,series) {
        const rows=e.rows.filter(r=>r.pos||r.out);
        const score=r=>r.out?8:clamp(Math.round(53+(r.grid-r.pos)*4+(r.pos===1?35:r.pos<=3?18:r.pos<=10?5:0)-(r.pen?11:0)),9,97);
        const n=C.market.press, candidates=[];
        for(const r of rows){
          const key=series+'/'+r.name, old=n.mood[key]??50;
          const now=clamp(Math.round(old*.57+score(r)*.43),4,98);
          n.mood[key]=now;
          if(!r.out&&Math.abs(r.grid-r.pos)<3&&r.pos>3&&!r.pen&&!r.player)continue;
          const recent=n.items.slice(0,26).some(a=>a.section==='Fans'&&a.data.who===r.name);
          candidates.push({r,old,now,weight:distance(old,now)+pick(C,'crowd'+r.name)*16+(r.player?9:0)-(recent?26:0)});
        }
        if(!candidates.length||pick(C,'crowd'+series)<(series==='f1'?.18:.48))return;
        const {r,old,now}=candidates.sort((a,b)=>b.weight-a.weight)[0];
        const key=r.out?'fansOut':r.pen?'fansPenalty':old<=43&&now-old>=14?'fansTurn':
          old>=65&&now-old<=-15?'fansDip':r.pos===1?'fansWin':r.pos<r.grid?'fansGain':
          r.pos<=3?'fansPodium':r.pos>r.grid?'fansLoss':'fansHold';
        publish(C,key,'Fans',r.team,'crowd/'+r.team,{who:r.name,track:circuit(e.track),pos:r.pos,
          grid:r.grid,pen:r.pen,places:Math.abs(r.grid-r.pos),now,old,delta:now-old},23,series,'Fan view');
      }
      function race(C,e,series) {
        const f1=series==='f1',rows=e.rows, first=rows.find(x=>x.pos===1),me=rows.find(x=>x.player);
        const n=C.market.press,track=circuit(e.track);
        const winner=first && first.name;
        const prior=C.results.slice(0,-1).reverse();
        const streak=first?prior.findIndex(x=>x.rows.find(v=>v.pos===1)?.name!==winner):-1;
        const run=streak===-1?prior.length+1:streak+1;
        const format=e.format==='sprint'?'Sprint':e.format==='feature'?'Feature':f1?'Grand Prix':'Final';
        if(first){
          const runner=rows.find(x=>x.pos===2), clean=runner&&!first.est&&!runner.est&&runner.time!=null&&first.time!=null;
          const diff=clean?Math.abs(runner.time-first.time):null;
          const toppled=prior[0]?.rows.find(v=>v.pos===1)?.name;
          const ended=toppled&&toppled!==winner?prior.findIndex(x=>x.rows.find(v=>v.pos===1)?.name!==toppled):0;
          const unbeaten=ended<0?prior.length:ended;
          const k=diff!==null&&diff>0&&diff<.9?'narrow':unbeaten>=3?'breaker':first.grid>=6?'charge':
            run>=3?'streak':first.grid===1?(e.format==='sprint'?'reverse':'pole'):'victory';
          publish(C,k,'Racing',first.team,'race/'+series,{who:winner,other:runner?.name,track,run,grid:first.grid,format,
            ...(k==='breaker'?{toppled,unbeaten}:{}),
            margin:diff?.toFixed(3),points:first.points,rows:rows.filter(r=>r.pos&&r.pos<=3).sort((a,b)=>a.pos-b.pos).map(r=>[r.name,'P'+r.pos])},
            me?.pos===1?90:k==='narrow'||k==='charge'||k==='breaker'?79:54,series,'Result');
        }
        if(me&&me!==first) {
          const team=rows.filter(r=>r.team===me.team&&!r.player);
          const beaten=team.filter(r=>!me.out&&(r.out||me.pos<r.pos)).length;
          const starts=prior.map(x=>x.rows.find(v=>v.player)).filter(Boolean);
          const breakthrough=me.points>0&&starts.length>=3&&!starts.some(x=>x.points);
          const k=me.out?'out':breakthrough?'breakthrough':me.pos<=3?'podium':me.grid-me.pos>=3?'rally':me.pos-me.grid>3?'fall':me.points?'points':'outside';
          publish(C,k,'Racing',me.team,who(C.driver.id),{who:me.name,grid:me.grid,num:C.driver.num,pos:me.pos,track,format,points:me.points,
            beaten,mates:team.length,pen:me.pen,why:me.why,estimate:me.est,wait:starts.length,tally:starts.reduce((n,x)=>n+x.points,me.points)},breakthrough||me.pos&&me.pos<=3?78:me.out?58:39,series,'Result');
        }
        if(f1) {
          const shock=rows.filter(r=>!r.player&&r!==first&&(r.out&&r.grid<=6||r.pos&&r.pos<=10&&r.grid-r.pos>=6))
            .sort((a,b)=>a.grid-b.grid)[0];
          if(shock)publish(C,shock.out?'shock':'comeback','Racing',shock.team,'race/'+series,
            {who:shock.name,grid:shock.grid,pos:shock.pos,places:shock.grid-shock.pos,track,points:shock.points,why:shock.why},51,series,'Result');
        }
        garageReport(C,e,series);
        title(C,e,series);crowd(C,e,series);
      }

      function junior(C,e) {
        const n=C.market.press;n.day++;
        race(C,e,C.series);
        const r=progress(C),last=career.done(C);
        const f={who:C.name,rank:r.rank,cut:r.cut,confidence:Math.round(C.confidence),academy:C.driver.academy,
          grade:r.grade,up:tag(up),track:circuit(e.track)};
        if(last || (r.supported&&C.confidence<45&&!n.warned)) {
          n.warned=true;
          publish(C,last?r.dropped?'lost':r.eligible?'eligible':'hold':'backing','Juniors',C.team,who(C.driver.id),f,86,C.series,'Analysis');
        }
      }
      function prospect(C) {
        const r=C.round,n=C.market.press;
        let s=r===9?'kart':r===10?'f3':r===12?'f2':r%2?'f3':'f2';
        if(s===C.series)s=s==='f2'?'f3':'f2';
        if(s==='f3'&&r>10)return;
        const final=r===({kart:9,f2:12,f3:10})[s];
        if(!final&&pick(C,'youth')<.39)return;
        const list=standing(C,s),p=final?list[0]:list.slice(0,6).filter(p=>!next(C,p.id)&&
          !n.items.slice(0,55).some(a=>a.thread===who(p.id))).sort((a,b)=>a.age-b.age||
          b.pts-a.pts)[0];
        if(!p?.rounds)return;
        const entry=publish(C,final?'juniorCrown':p.age<=18?'young':'prospect','Juniors',p.team,who(p.id),
          {who:p.name,age:p.age,rank:list.indexOf(p)+1,points:p.pts,academy:p.academy,
            events:p.rounds,leader:list[0].name,gap:list[0].pts-p.pts,
            rows:list.slice(0,3).map(d=>[d.name,d.pts])},final?64:36,s,final?'Result':'Profile');
        entry.round=p.rounds;
      }
      function regulations(C,preview){
        const d=C.market.dev,rule=d.change,y=preview?rule.year:d.year;
        const mode=y===2027?'hybrid':y===2028?'recovery':y===2029?'freeze':y===2030?'reset':
          rule.major&&preview?'rewrite':preview&&rule.area>=0?'scope':'cycle';
        publish(C,mode,'Rules',null,'rules',{target:y,stage:preview?'Next season':'This season',
          rule:preview?rule.title:d.log.find(e=>e.kind==='Winter'&&e.year===y)?.name||'Winter rules',
          reset:d.reset,area:development.fields[rule.area]||'the chassis'},preview&&rule.major?81:44,'f1','Bulletin');
      }
      function workshop(C,previous) {
        const d=C.market.dev,n=C.market.press;
        const fresh=[];
        for(const e of d.log){if(e===previous)break;fresh.push(e);}
        const weight=e=>(e.id===C.team&&C.series==='f1'&&!C.market.reserve?38:0)+
          (['Rejected','Delayed','Breakthrough'].includes(e.status)?26:0)+
          (n.items.slice(0,16).some(a=>a.team===e.id&&a.section==='Tech')?-23:0)+pick(C,'update'+e.id)*20;
        const greatest=items=>items.sort((a,b)=>weight(b)-weight(a))[0];
        const chassis=greatest(fresh.filter(e=>e.kind==='Factory'));
        if(chassis) {
          const {id,name,detail,status,at}=chassis,t=d.teams[id];
          const k=({'Below target':'partial',Rejected:'reject',Delayed:'delay',Fitted:'fit'})[status];
          const order=development.table(d),i=order.findIndex(x=>x.id===id);
          publish(C,k,'Tech',id,garage(id),{part:name.toLowerCase(),detail,at,track:circuit(roundsF1[at-1]),
            gain:signedGap(order[i].score-t.start),rank:i+1,spend:t.spent.toFixed(1),budget:t.funds.toFixed(1),
            mine:C.series==='f1'&&!C.market.reserve&&C.team===id},status==='Fitted'?34:57,'f1','Technical');
        }
        const motor=greatest(fresh.filter(e=>e.kind==='ADUO'||e.kind==='Power unit'));
        if(motor) {
          const {id,name,detail,status,at}=motor, u=d.units[id], users=development.ids.filter(k=>d.teams[k].pu===id);
          const key=motor.kind==='ADUO'?'aduo':status==='Breakthrough'?'surge':status==='Rejected'?'dynoFail':
            development.isFrozen(d.year,at)?'cooling':'engine';
          publish(C,key,'Tech',users[0],'unit/'+id,{unit:development.names[id],part:name,detail,at,users:users.map(club).join(', '),
            power:(u.index*development.rules(d.year).ice).toFixed(1),mine:!C.market.reserve&&users.includes(C.team)},
            key==='surge'?82:54,'f1','Technical');
        }
        for(const e of fresh.filter(e=>e.kind==='Supply')) {
          publish(C,e.status==='Announced'?'programme':e.status==='Renewed'?'supplierStay':'supplier','Tech',e.id,garage(e.id),
            {part:e.name,detail:e.detail,unit:development.names[d.teams[e.id].pu]},77,'f1','Official');
        }
        if(C.round===6) {
          const t=C.series==='f1'&&!C.market.reserve?d.teams[C.team]:Object.values(d.teams).sort((a,b)=>distance(b.atr,b.early)-distance(a.atr,a.early))[0];
          publish(C,'testing','Rules',t.id,'rules',{before:t.early,after:t.atr,plan:t.review?.reason,decision:t.review?.detail},52,'f1','Bulletin');
        }
        if(C.round===8)regulations(C,true);
        if(C.round===11) {
          const table=development.table(d);
          const idx=id=>table.find(a=>a.id===id).score-d.teams[id].start;
          const id=development.ids.slice().sort((a,b)=>idx(b)-idx(a))[0],t=d.teams[id];
          publish(C,'gains','Tech',id,garage(id),{gain:signedGap(idx(id)),fitted:t.fitted,failed:t.failed,rank:table.findIndex(a=>a.id===id)+1},61,'f1','Analysis');
        }
      }
      function start(C) {
        const m=C.market,d=m.dev,prev=m.press,legacy=!prev&&(C.round||C.season>1);
        if(prev?.v===1&&prev.year===year(C))return C;
        const n=m.press=prev?.v===1?prev:{v:1,items:[],uses:{},serial:0,day:0,following:[],gossip:0};
        // Winter softens memories. Retain sentiment for returning drivers and
        // a little tension for unchanged pairings, but reset the season score.
        const mood={},pairs={},rosters={f1:grid(C),...m.juniors};
        for(const [s,drivers] of Object.entries(rosters))for(const p of drivers){
          const key=s+'/'+p.name,old=n.mood?.[key];
          if(old!=null)mood[key]=Math.round(50+(old-50)*.55);
        }
        for(const [key,h] of Object.entries(n.pairs||{})){
          const [s,id,...names]=JSON.parse(key);
          if(names.every(name=>rosters[s].some(p=>p.team===id&&p.name===name)))
            pairs[key]={count:[0,0],heat:Math.round(h.heat*.35),seen:0,reported:0};
        }
        n.day++;n.year=year(C);n.tips=[];n.chases={};n.pairs=pairs;n.mood=mood;n.warned=false;
        n.last=legacy?d.round:0;
        const current=C.driver,history=C.history.at(-1),series=C.series,rank=development.table(d);
        const k=legacy?'welcome':m.reserve?'reserve':history&&(history.series||'f1')!==series?'step':history?'newYear':'first';
        publish(C,k,series==='f1'?'Market':'Juniors',C.team,who(current.id),{who:C.name,num:current.num,
          academy:current.academy,age:current.age,prior:history?tag(history.series||'f1'):'',completed:C.round,
          previous:history?.pos,contract:current.deal?.end},80,series,'Profile');
        if(!legacy){
          const leader=rank[0];
          publish(C,'preview','Tech',leader.id,garage(leader.id),{score:leader.score.toFixed(1),other:club(rank[1].id),
            margin:(leader.score-rank[1].score).toFixed(2),rows:rank.slice(0,3).map(t=>[club(t.id),t.score.toFixed(1)])},57,'f1','Analysis');
          for(const t of Object.values(d.teams)){
            const last=d.history[0]?.units[development.ids.indexOf(t.id)];
            if(last&&last!==t.pu)publish(C,'debut','Tech',t.id,garage(t.id),{unit:development.names[t.pu],
              old:development.names[last],output:development.spec(d,t).ice},71,'f1','Technical');
          }
        }
        const context=series==='f1'?C:world(C);
        regulations(context,false);
        if(context.round<10){longShot(context);gossip(context);}
        return C;
      }
      function weekend(C,e,prev) {
        const n=C.market.press;
        if(n.last>=C.round)return;
        n.last=C.round;
        race(C,e,'f1');
        checkTips(C);
        if(C.round<12){risk(C);transfer(C);}
        if([4,8].includes(C.round))longShot(C);
        if(pick(C,'loose')<.41)gossip(C);
        prospect(C);
        workshop(C,prev);
      }
      function farewell(C,p) {
        const n=C.market.press;
        const a=publish(C,'retire','Market',p.team,who(p.id),{who:p.name,age:p.age,next:year(C)+1},83,'f1','Official');
        for(const q of n.tips.slice())if(q.pid===p.id)settle(n,q,'Retiring',a);
      }
      function released(C,p) {
        publish(C,'release','Market',p.team,who(p.id),{who:p.name,next:year(C)+1},
          p===C.driver?90:49,'f1','Official');
      }
      function graduate(C,p,team,count) {
        const a=publish(C,'graduate','Juniors',team,who(p.id),{who:p.name,count,next:year(C)+1,academy:p.academy},44,'f3','Official');
        a.round=10;
      }
      return {start,weekend,junior,publish,announcement,checkTips,farewell,released,graduate};
    }
    // ---------- Relationships and paddock politics ----------
    // Everyone on a grid has a view of the people around them, 0 to 100 with 50 as neutral: the team principal, the race
    // engineer, the team-mates and the rivals. Views are one-way, and only stored once something has moved them. Until then
    // they come from character, contract and shared history. Your answers and an AI driver's answers run through the same
    // functions, so a row over a team order at another team has the consequences it would have at yours.
    // Every chance is keyed to the save, the season and the round. Opening a screen or reloading never rolls again.
    function makePolitics() {
      const P=C=>C.market.politics;
      const tenth=x=>Math.round(x*10)/10||0, pair=(a,b)=>a<b?a+'|'+b:b+'|'+a;
      const bossOf=id=>'boss/'+id, crewOf=p=>crewFor(p.team,p.seat).id;
      const field=(C,s)=>s==='f1'?grid(C):C.market.juniors[s];
      const find=(C,id)=>{
        let p=person(C,id);
        for(const s of ['f2','f3','kart'])p||=C.market.juniors[s].find(p=>p.id===id);
        return p;
      };
      const matesOf=(C,p)=>field(C,p.series||'f1').filter(d=>d.team===p.team&&d!==p&&d.id!==p.id);
      const racing=C=>!C.market.reserve;
      const mine=(C,p)=>p?.id===C.driver.id&&racing(C);
      const club=id=>LADDER.f1.concat(LADDER.f2,LADDER.f3,LADDER.kart).find(t=>t.id===id);
      // Luck belongs to the save: the same moment always falls the same way, however often it is loaded. A second career under
      // the same name gets a paddock of its own.
      const luck=(C,key)=>dice(C,(C.market.dev?.seed??'')+'/'+key), roll=(C,key)=>luck(C,'politics/'+C.series+C.round+'/'+key);
      // Team principals: how hard an order is pressed, how even-handed the garage is, and what a promise is worth at first.
      const tempers={mercedeez:[72,76,84],ferrarei:[74,60,64],redbulb:[91,27,62],mclaran:[58,95,88],racingbulbs:[70,62,70],
        alpain:[87,36,52],haaz:[62,72,80],oddi:[66,77,86],willyams:[55,84,91],faston:[66,41,70],calidac:[60,68,76]};
      const offices=new Map();
      function office(id) {
        if(!offices.has(id)) {
          const [authority,fair,word]=tempers[id]||[50+Math.round(sh(id+'/authority')*38),42+Math.round(sh(id+'/fair')*48),56+Math.round(sh(id+'/word')*36)];
          offices.set(id,{id:bossOf(id),team:id,name:club(id).boss,authority,fair,word});
        }
        return offices.get(id);
      }
      const wordOf=(C,id)=>P(C).word[id]??office(id).word;
      // Histories the grid arrives with: heat, how much more or less each thinks of the other, and what it was about.
      const lore={};
      for(const [a,b,h,d,why] of [['rus','ver',52,-13,'duels'],['ham','ver',42,-8,'title'],['alo','ham',38,-4,'mates'],['nor','ver',36,-3,'title'],
        ['lec','ver',24,2,'juniors'],['law','per',32,-9,'duels'],['nor','pia',30,0,'title'],['ant','rus',26,1,'title'],['ham','rus',14,5,'mates'],
        ['bor','had',24,0,'juniors'],['ant','bea',18,7,'juniors'],['lec','sai',10,11,'mates'],['nor','sai',6,14,'mates'],['gas','lec',4,14,'juniors'],
        ['alb','rus',6,13,'juniors'],['bot','ham',4,12,'mates'],['hul','bor',8,6,'mates'],['alo','str',8,7,'mates'],['col','gas',14,0,'mates']])
        lore[pair(a,b)]=[h,d,why];

      // ---------- Views, rivalries, character ----------
      let ledger=null, tales=[], now=null;
      // Run something and report what it moved, for the 'what changed' list under a decision.
      function told(fn) {
        const before=ledger; ledger=[];
        try {
          const result=fn(), seen=new Map();
          for(const x of ledger) {
            const k=[x.t,x.a,x.b,x.k].join('/'),old=seen.get(k);
            if(old)old.to=x.to; else seen.set(k,{...x});
          }
          return {result,changes:[...seen.values()].filter(x=>x.from!==x.to||x.t==='trait'||x.t==='promise')};
        } finally {ledger=before;}
      }
      // Grievances weigh on a view for years, fading each winter.
      const weight=(C,m)=>m.w*.7**(year(C)-m.year);
      // Reputation: how a driver deals with trouble follows them to every team. voice: takes it to the press, or keeps it in
      // the room. yields: goes along with the team, or does not. roam: always half out of the door. A fifth fades each winter.
      const NOREP={voice:0,yields:0,roam:0}, rep=(C,id)=>P(C).rep[id]||NOREP;
      function regard(C,p,d) {
        const x=P(C).rep[p.id]||={...NOREP};
        for(const [k,v] of Object.entries(d)) {
          const from=x[k];x[k]=+clamp(from+v,-6,6).toFixed(2)||0;
          if(x[k]!==from)ledger?.push({t:'rep',a:p.id,k,from,to:x[k]});
        }
      }
      const repute=(C,id)=>{
        const r=rep(C,id);
        return r.voice>=2.2?'outspoken':r.yields<=-2.2?'difficult':r.roam>=2.2?'restless':r.yields>=2.4?'loyal':r.voice<=-1.8?'discreet':'';
      };
      // A principal with a firm hand has no time for a driver who goes public. An even-handed one minds a good deal less.
      const standing=(C,o,id)=>{const r=rep(C,id);return clamp(r.yields*1.3-r.roam*1.2+r.voice*((o.fair-62)*.03-(o.authority-60)*.05-.35),-12,10);};
      function base(C,a,b,plain) {
        let v=50;
        if(a.startsWith('boss/')) {
          const p=find(C,b); if(!p)return 50;
          v=38+(p.links[a.slice(5)]??50)*.36+(p.professionalism-70)*.16+standing(C,office(a.slice(5)),b);
        } else if(a.startsWith('eng/')) {
          const p=find(C,b); if(!p)return 50;
          v=54+(p.feedback-75)*.18+(p.professionalism-70)*.2-(p.ego-60)*.1+(sh(a+b)-.5)*22;
        } else {
          const p=find(C,a); if(!p)return 50;
          if(b.startsWith('boss/'))v=46+(p.links[b.slice(5)]??50)*.26+(p.loyalty-70)*.14-(p.ego-60)*.08;
          else if(b.startsWith('eng/'))return base(C,b,a,plain);
          else {
            const q=find(C,b); if(!q)return 50;
            v=50+(sh(a+'>'+b)-.5)*10+(p.nation===q.nation?4:0)+(p.academyId===q.academyId&&p.academyId!=='independent'?3:0)+
              past(C,lore[pair(a,b)]?.[1]||0)+(q.experience>=85&&p.experience<60?5:0)-Math.max(0,p.ego-70)*.12;
          }
        }
        if(!plain)for(const m of P(C).marks)if(m.a===a&&m.b===b)v-=weight(C,m);
        return clamp(tenth(v),4,92);
      }
      const view=(C,a,b)=>P(C).views[a+'>'+b]??base(C,a,b);
      function nudge(C,a,b,d) {
        if(!d||a===b)return 0;
        const from=view(C,a,b);
        // Trust is hard to finish building and quick to lose.
        const to=tenth(clamp(from+d*clamp(d>0?(104-from)/54:(from+4)/54,.12,1.15),0,100));
        if(to===from)return 0;
        P(C).views[a+'>'+b]=to;
        if(a.startsWith('boss/')) {
          // The club remembers its principal's quarrels: the bond shown under team ties follows, more slowly.
          const p=find(C,b),t=a.slice(5),step=Math.round((to-from)*.3);
          if(step&&p?.links)p.links[t]=clamp((p.links[t]??50)+step,1,99);
        }
        ledger?.push({t:'view',a,b,from,to});
        return to-from;
      }
      // old stories lose their edge a little every winter
      const past=(C,x)=>x*.66**Math.max(0,year(C)-2027);
      const heat=(C,a,b)=>P(C).heat[pair(a,b)]?.h??tenth(past(C,lore[pair(a,b)]?.[0]||0));
      const reasons=(C,a,b)=>P(C).heat[pair(a,b)]?.why||(lore[pair(a,b)]?[{k:lore[pair(a,b)][2],year:2026,n:1}]:[]);
      function stir(C,a,b,d,why) {
        if(!d||a===b)return 0;
        const k=pair(a,b),from=heat(C,a,b),x=P(C).heat[k]||={h:from,why:reasons(C,a,b).map(w=>({...w}))};
        x.h=tenth(clamp(from+(d>0?d*clamp((108-from)/70,.15,1.25):d),0,100));
        if(why&&d>0) {
          const old=x.why.find(w=>w.k===why&&w.year===year(C));
          if(old){old.n++;old.round=C.round;}
          else {x.why.unshift({k:why,year:year(C),round:C.round,n:1});if(x.why.length>5)x.why.length=5;}
        }
        ledger?.push({t:'heat',a,b,from,to:x.h});
        return x.h-from;
      }
      const mark=(C,a,b,k,w,d={})=>{
        const all=P(C).marks;
        all.unshift({a,b,k,w,year:year(C),round:C.round,...d});
        if(all.length>90)all.length=90;
      };
      // Drivers become the way they behave. Small shifts add up in the save, the shown rating stays a whole number.
      function drift(C,p,changes) {
        const acc=P(C).drift[p.id]||={};
        for(const [k,v] of Object.entries(changes)) {
          const sum=(acc[k]||0)+v,step=Math.trunc(sum),from=p[k];
          acc[k]=+(sum-step).toFixed(2);
          if(step)p[k]=clamp(p[k]+step,5,99);
          ledger?.push({t:'trait',a:p.id,k,from,to:p[k],d:v});
        }
      }
      const mood=(C,p)=>C.market.press.mood[(p.series||'f1')+'/'+p.name]??50;
      function cheer(C,p,d) {
        const from=mood(C,p),to=clamp(Math.round(from+d),4,98);
        C.market.press.mood[(p.series||'f1')+'/'+p.name]=to;
        ledger?.push({t:'mood',a:p.id,from,to});
      }
      function character(p) {
        const {aggression:a,ambition:m,professionalism:o,loyalty:l,ego:g}=p;
        const sharp=g>=84&&o<72?'Maverick':g>=82?'Superstar':o>=88&&g<=56?'Model professional':a>=85&&o<72?'Firebrand':
          l>=88&&g<=66?'Team player':m>=90&&l<76?'Careerist':g<=44?'Easy-going':m>=94?'Driven':o>=86?'Professional':
          l>=88?'Loyalist':a>=85?'Fighter':g>=74?'Proud':'';
        if(sharp)return sharp;
        // Milder tempers, most of the junior grids, are known for whatever stands out most
        const [k,v]=[['Professional',(o-74)/11],['Free spirit',(72-o)/11],['Proud',(g-64)/12],['Easy-going',(62-g)/12],['Loyalist',(l-78)/6.5],
          ['Careerist',(77-l)/6.5],['Driven',(m-87)/6],['Fighter',(a-77)/8]].sort((x,y)=>y[1]-x[1])[0];
        return v<.62?'Balanced':k;
      }
      const note=(C,k,a,b,team,d={})=>{
        const all=P(C).log;
        all.unshift({year:year(C),round:C.round,s:a?.series||'f1',k,who:a?.name||null,other:b?.name||null,team:team||null,...(mine(C,a)||mine(C,b)?{mine:true}:{}),...d});
        if(all.length>140)all.length=140;
      };
      const tale=(k,p,team,f,priority,type='Report',section='Paddock')=>tales.push({k,p,team,f,priority,type,section});

      // ---------- Who the garage works for ----------
      // Lean runs from -100 to 100. Results, contract role, trust and talent set where it is heading, the principal's
      // even-handedness decides how far it can go, and it moves over a few rounds rather than at once.
      const lean=(C,id)=>P(C).lean[id]||0;
      const shift=(C,p,d)=>{
        const from=lean(C,p.id),others=matesOf(C,p),to=tenth(clamp(from+d,-100,100));
        P(C).lean[p.id]=to;
        for(const q of others)P(C).lean[q.id]=tenth(clamp(lean(C,q.id)-(to-from)/others.length,-100,100));
        ledger?.push({t:'lean',a:p.id,from,to});
      };
      // Where a driver stands inside the garage, against whoever is best placed in the other cars. With two cars this is
      // simply the lean. With three, one team-mate can be the favourite while another is worse off than you.
      const position=(C,p)=>{
        const own=lean(C,p.id),top=matesOf(C,p).sort((a,b)=>lean(C,b.id)-lean(C,a.id))[0],lead=top?lean(C,top.id):-own;
        return {lean:own>=lead?own:-lead,mate:top?.name||null,id:top?.id||null};
      };
      // Points this season, against the best-scoring team-mate
      const tally=(C,p)=>{
        const pts=new Map(career.standings(C).map(d=>[d.name,d.points])),top=matesOf(C,p).sort((a,b)=>(pts.get(b.name)||0)-(pts.get(a.name)||0))[0];
        return {yours:pts.get(p.name)||0,theirs:pts.get(top?.name)||0,rival:top?.name||null};
      };
      // Can another new part still arrive this season? One on the bench, or money and time for one more.
      const partsDue=(C,team)=>{const t=C.market.dev?.teams[team];return !!t&&(t.queue.length>0||C.round<t.stop&&t.funds-t.spent>=3.1);};
      const roundsOf=(s,C)=>s==='f1'?roundsF1.length:roundsIn(C);
      const seniority=r=>({'Lead driver':10,'Development leader':5,'Race winner':3,'Support driver':-8,'Young challenger':-3,'Academy prospect':-2})[r]||0;
      function favour(C,s,opening) {
        const pts=new Map(opening?[]:career.standings(C).map(d=>[d.name,d.points]));
        for(const t of LADDER[s]) {
          const ds=field(C,s).filter(p=>p.team===t.id),o=office(t.id),sum=ds.reduce((n,p)=>n+(pts.get(p.name)||0),0);
          const raw=ds.map(p=>p.overall*1.4+(pts.get(p.name)||0)/Math.max(14,sum)*13*ds.length+(view(C,o.id,p.id)-60)*.5+seniority(p.deal?.role)+(vow(C,p,'lead')?10:0));
          const mean=raw.reduce((a,b)=>a+b,0)/ds.length,k=1.8*(1.35-o.fair/100),key=ds.map(p=>p.id).join();
          const settled=P(C).pairs[t.id]===key;
          P(C).pairs[t.id]=key;
          ds.forEach((p,i)=>{
            const goal=clamp((raw[i]-mean)*k,-100,100),from=lean(C,p.id),to=tenth(settled?from+(goal-from)*.26:goal);
            P(C).lean[p.id]=to;
            if(settled&&from<38&&to>=38&&now)now.leaders.push(p);
          });
        }
      }

      // ---------- Promises ----------
      // lead: number one status. equal: the same treatment. parts: new parts first. car: a car this good by round 8.
      // exit: free to go if the car falls short. Between contracts a principal can also promise the next new part (upgrade),
      // the next call on the road (favour) or no more orders (noorders).
      const vow=(C,p,kind)=>P(C).promises.find(q=>q.state==='open'&&q.to===p.id&&q.kind===kind&&q.team===p.team&&q.start<=year(C));
      // Breaking a promise to a driver who will talk about it costs more than breaking one to a driver who never does.
      const honour=(C,id,to)=>clamp(.12+wordOf(C,id)*.0072+office(id).fair*.0022+clamp(rep(C,to).voice*.03-Math.max(0,rep(C,to).yields)*.02,-.09,.12),.1,.96);
      function pledge(C,kind,team,p,via,x={}) {
        const all=P(C).promises,old=all.find(q=>q.state==='open'&&q.to===p.id&&q.kind===kind&&q.team===team);
        const end=x.end??year(C);
        if(old){old.end=Math.max(old.end,end);return old;}
        const q={id:++P(C).serial,kind,team,to:p.id,via,s:p.series||'f1',start:x.start??year(C),end,year:year(C),round:C.round,state:'open',slips:0,...(x.goal?{goal:x.goal}:{})};
        all.unshift(q);
        for(let i=all.length-1;i>=0&&all.length>110;i--)if(all[i].state!=='open')all.splice(i,1);
        ledger?.push({t:'promise',a:p.id,k:kind,from:0,to:1});
        return q;
      }
      // x: who the promise went to instead, or where the car ranks, for the words on your desk
      function settle(C,q,kept,why=null,x={}) {
        if(q.state!=='open')return;
        const p=find(C,q.to),w=P(C).word,o=office(q.team),from=wordOf(C,q.team);
        q.state=kept?'kept':'broken';q.closed={year:year(C),round:C.round,...(why?{why}:{})};
        if(!p)return;
        w[q.team]=tenth(clamp(from+(kept?2.5:q.via==='contract'?-10:-6),6,97));
        ledger?.push({t:'word',a:o.id,from,to:w[q.team]});
        const about={kind:q.kind,...(q.goal?{goal:q.goal}:{})};
        if(kept) {nudge(C,p.id,o.id,5);note(C,'promiseKept',p,null,q.team,about);return;}
        nudge(C,p.id,o.id,-({lead:16,car:9,exit:18,parts:10,equal:12,noorders:12}[q.kind]||8));
        mark(C,p.id,o.id,'promise',7,{kind:q.kind});
        note(C,'promiseBroken',p,null,q.team,about);
        grievance(C,p,{cause:'promise',...about,team:q.team,...(why?{why}:{}),...x});
      }
      // What a driver of this character asks for at the table. The promise is the team's to keep.
      function clauseFor(C,p,t,role,years,key) {
        const o=office(t.id),rank=development.table(C.market.dev).findIndex(x=>x.id===t.id)+1,mate=field(C,'f1').find(d=>d.team===t.id&&d.id!==p.id);
        const list=[['lead',p.ego*.62+p.ambition*.25-44-(o.fair>85?60:0)+({'Lead driver':20,'Development leader':14}[role]||-14)-(mate&&mate.overall>p.overall+2?16:0)],
          ['equal',26+(80-p.ego)*.3+(o.fair-60)*.3+(role==='Equal partner'?26:0)-(role==='Lead driver'?20:0)],
          ['parts',12+(p.feedback-75)*.5+(p.experience-60)*.1],['car',rank>3?(p.ambition-72)*.9+rank*1.6:-9],
          ['exit',years>1?(84-p.loyalty)*1.1+(p.ambition-80)*.6:-9],[null,34]];
        const w=list.map(([k,v])=>[k,Math.max(0,v)]),sum=w.reduce((n,[,v])=>n+v,0);
        let x=luck(C,'clause/'+key)*sum;
        for(const [k,v] of w)if((x-=v)<0)return k&&{kind:k,...goalFor(k,rank)};
        return null;
      }
      const goalFor=(kind,rank)=>kind==='car'?{goal:Math.max(2,rank-1)}:kind==='exit'?{goal:Math.min(10,rank+1)}:{};
      // The odds on each promise in your own talks. A principal with a loose tongue agrees more easily.
      function clauses(C,o) {
        const t=TEAMS_F1.find(t=>t.id===o.team),b=office(t.id),rank=development.table(C.market.dev).findIndex(x=>x.id===t.id)+1;
        const other=partner(C,o.slot),better=other&&other.overall>C.driver.overall+2,easy=(78-wordOf(C,t.id))*.006,m=clamp(o.margin,-4,14)*.022;
        const odds={lead:(['Lead driver','Development leader'].includes(o.role)?.6:.2)*(b.fair>85?.25:1)-(better?.16:0)+m+easy,equal:.42+(b.fair-60)*.007+m,
          parts:.36-(better?.12:0)+m+easy,car:rank>3?.5+m*.5+easy*1.4:0,exit:o.end>o.start?.3+m+(b.word-70)*.003:0};
        return Object.entries(odds).filter(([,v])=>v>0).map(([kind,v])=>({kind,chance:clamp(v,.05,.92),...goalFor(kind,rank)}));
      }
      function askClause(C,o,kind) {
        const x=clauses(C,o).find(c=>c.kind===kind);
        if(!x||o.asked||o.now)return false;
        o.asked=kind;
        if(luck(C,'clause/'+o.key+'/'+kind)<x.chance)o.clause={kind,...(x.goal?{goal:x.goal}:{})};
        return true;
      }

      // ---------- Answers to a grievance ----------
      // Four ways to take it: say it in public, take it to the principal, let it go, or start looking elsewhere.
      // x: cause ('betrayal' a place was not given back, 'promise' the team broke its word), by the driver concerned if any.
      function respond(C,p,kind,x) {
        const o=office(p.team),q=x.by&&find(C,x.by),fair=x.cause==='betrayal'||x.cause==='promise';
        if(kind==='public') {
          if(q){nudge(C,q.id,p.id,-13);stir(C,p.id,q.id,13,'press');cheer(C,q,-3);P(C).barbs[q.id]=p.id;}
          nudge(C,o.id,p.id,-(q?6:10)*(.55+o.authority/140));
          P(C).word[p.team]=tenth(clamp(wordOf(C,p.team)-3,6,97));
          cheer(C,p,fair?5:-3);
          // An even-handed principal may be furious and still accept the point.
          shift(C,p,o.fair>=72&&view(C,o.id,p.id)>=50?5:-6);
          drift(C,p,{professionalism:-2,ego:1.2,aggression:.7});regard(C,p,{voice:1.5,yields:-.4});
          note(C,'spoke',p,q,p.team,{cause:x.cause});
          tale('outburst',p,p.team,{who:p.name,other:q?.name||o.name,boss:o.name,cause:x.cause,kind:x.kind||null,by:!!q},x.cause==='betrayal'?74:66,'Report');
        } else if(kind==='private') {
          const heard=roll(C,'heard/'+p.id)<clamp(.36+(view(C,o.id,p.id)-52)*.007+(o.fair-60)*.006+(fair?.14:0)+(p.professionalism-70)*.002,.08,.94);
          drift(C,p,{professionalism:1.4,loyalty:.5});regard(C,p,{voice:-.6});
          if(q)nudge(C,q.id,p.id,-3);
          if(heard) {
            nudge(C,o.id,p.id,2.5);nudge(C,p.id,o.id,5);shift(C,p,7);
            const part=(p.series||'f1')==='f1'&&!vow(C,p,'upgrade')&&partsDue(C,p.team),kind=part&&(vow(C,p,'favour')||roll(C,'amends/'+p.id)<.45)?'upgrade':'favour';
            const again=!!vow(C,p,kind);
            pledge(C,kind,p.team,p,'amends');
            note(C,'heard',p,q,p.team,{kind});
            return {heard,kind,...(again?{again}:{})};
          }
          nudge(C,p.id,o.id,-6);nudge(C,o.id,p.id,-1);note(C,'unheard',p,q,p.team);
          return {heard};
        } else if(kind==='accept') {
          nudge(C,o.id,p.id,4.5);shift(C,p,-5);
          if(q){nudge(C,q.id,p.id,7);nudge(C,p.id,q.id,4);stir(C,p.id,q.id,-9);}
          for(const m of P(C).marks)if(m.a===p.id&&m.year===year(C)&&m.round===C.round)m.w*=.5;
          drift(C,p,{ego:-1.5,loyalty:1.5,professionalism:.6});regard(C,p,{yields:1.4,voice:-.4});cheer(C,p,-1);
          note(C,'letGo',p,q,p.team,{cause:x.cause});
        } else if(kind==='explore') {
          P(C).eye[p.id]={year:year(C),round:C.round,why:x.cause||'unhappy'};
          drift(C,p,{loyalty:-2.2,ambition:1});regard(C,p,{roam:1.5,yields:-.2});nudge(C,p.id,o.id,-5);
          const out=roll(C,'leak/'+p.id)<clamp(.62-p.professionalism*.004+(mood(C,p)-50)*.003,.1,.8);
          if(out){nudge(C,o.id,p.id,-8);tale('lookingAround',p,p.team,{who:p.name,boss:o.name,cause:x.cause||null},63,'Rumour','Market');}
          note(C,out?'looking':'quietLook',p,q,p.team);
          if(mine(C,p)&&C.series==='f1') {
            let offers=0;
            // Your agent can make calls again at once, and teams that were turned away will listen.
            C.market.scouts.enquiry=null;
            for(const id of Object.keys(C.market.passed))if(id!==p.team)delete C.market.passed[id];
            const before=C.market.offers.length;
            if(C.round>=3)talks(C);
            offers=C.market.offers.length-before;
            return {out,offers,open:before,signed:!!next(C,p.id),bound:p.deal?.end>year(C)?p.deal.end:0};
          }
          return {out,junior:(p.series||'f1')!=='f1'};
        }
        return {};
      }
      const tilt=(C,key,list)=>{
        const w=list.map(([k,v])=>[k,Math.max(1,v)**1.7]),sum=w.reduce((n,[,v])=>n+v,0);
        let x=roll(C,key)*sum;
        for(const [k,v] of w)if((x-=v)<0)return k;
        return w[0][0];
      };
      // What a driver of this character does when wronged
      const temperament=(C,p)=>tilt(C,'answer/'+p.id,[['public',p.aggression*.4+p.ego*.55-p.professionalism*.62+18],['private',p.professionalism*.6+8],
        ['accept',p.loyalty*.55+p.professionalism*.15-p.ego*.35+8],['explore',p.ambition*.5+p.ego*.2-p.loyalty*.55+(60-view(C,p.id,bossOf(p.team)))*.8+8]]);
      function grievance(C,p,x) {
        if(mine(C,p))return ask(C,x.cause,x,['public','private','accept','explore']);
        const how=temperament(C,p);
        // A broken promise gets out even when nobody complains on the record
        if(x.cause==='promise'&&how!=='public'&&roll(C,'whisper/'+p.id)<.45)
          tale('promiseBroken',p,p.team,{who:p.name,boss:office(p.team).name,kind:x.kind},58,'Rumour');
        return respond(C,p,how,x);
      }

      // ---------- Your desk ----------
      // Decisions wait until the next round. Not answering is an answer too.
      function ask(C,k,x,options) {
        const all=P(C).desk,item={id:++P(C).serial,k,x,options,year:year(C),round:C.round,s:C.series};
        all.unshift(item);
        if(all.length>5)all.length=5;
        return item;
      }
      function decide(C,q,choice) {
        const me=C.driver,o=office(me.team),by=q.x.by&&find(C,q.x.by);
        if(q.k==='betrayal'||q.k==='promise')return respond(C,me,choice,q.x);
        if(q.k==='press')return speak(C,me,q.x,choice);
        if(q.k==='order') {
          // You ignored the pit wall and the principal wants a word
          if(choice==='sorry'){nudge(C,o.id,me.id,5.5);if(by)nudge(C,by.id,me.id,4);drift(C,me,{professionalism:.6,ego:-.8});regard(C,me,{yields:.5});}
          else if(choice==='reason') {
            const ok=q.x.gained||view(C,o.id,me.id)>=58||o.authority<62;
            nudge(C,o.id,me.id,ok?2:-3);drift(C,me,{ego:.2});return {ok};
          } else {nudge(C,o.id,me.id,-6*(o.authority/70));shift(C,me,o.authority<62&&view(C,o.id,me.id)>50?4:-5);cheer(C,me,3);drift(C,me,{ego:1.2,aggression:.4,professionalism:-.6});regard(C,me,{voice:.6,yields:-.8});}
        } else if(q.k==='clash') {
          if(choice==='mend'){nudge(C,by.id,me.id,q.x.guilty?9:6);stir(C,me.id,by.id,-9);drift(C,me,{professionalism:.5,ego:-.5});if(q.x.guilty)cheer(C,me,1);}
          else if(choice==='blame'){nudge(C,by.id,me.id,-9);stir(C,me.id,by.id,11,'press');cheer(C,me,q.x.guilty?-4:2);drift(C,me,{ego:.6,aggression:.4});regard(C,me,{voice:.4});P(C).barbs[by.id]=me.id;}
          else nudge(C,by.id,me.id,-1.5);
        } else if(q.k==='truce') {
          if(choice==='shake'){nudge(C,by.id,me.id,8);stir(C,me.id,by.id,-15);drift(C,me,{ego:-.5,professionalism:.4});note(C,'truce',by,me,me.team);}
          else {nudge(C,by.id,me.id,-7);stir(C,me.id,by.id,6);drift(C,me,{ego:.6});}
        } else if(q.k==='exit') {
          const v=P(C).promises.find(v=>v.id===q.x.promise);
          if(v?.state==='open') {
            if(choice==='leave'){v.state='kept';v.closed={year:year(C),round:C.round};me.deal.end=year(C);nudge(C,o.id,me.id,-8);drift(C,me,{loyalty:-1.2,ambition:.5});regard(C,me,{roam:1.2});note(C,'exit',me,null,me.team);C.market.scouts.enquiry=null;talks(C);}
            else {v.state='void';nudge(C,o.id,me.id,6);drift(C,me,{loyalty:1.2});regard(C,me,{roam:-.5,yields:.3});}
          }
        }
        return {};
      }
      function answer(C,id,choice) {
        const q=P(C).desk.find(d=>d.id===id);
        if(!q||!q.options.includes(choice)||!racing(C))return null;
        P(C).desk=P(C).desk.filter(d=>d!==q);
        const out=told(()=>decide(C,q,choice));
        remember(C,q,choice);tell(C,C.series);
        return {q,choice,...out};
      }
      function remember(C,q,choice) {
        const all=P(C).past;
        all.unshift({year:q.year,round:q.round,s:C.series,team:C.driver.team||null,k:q.k==='press'?'press/'+q.x.q:q.k,choice,other:q.x.name||null});
        if(all.length>60)all.length=60;
      }
      // Unanswered decisions lapse as the next weekend begins. Silence reads as acceptance, with less credit for it.
      function lapse(C) {
        const me=C.driver,o=office(me.team);
        for(const q of P(C).desk) {
          if(q.k==='betrayal'||q.k==='promise'){nudge(C,o.id,me.id,1.5);shift(C,me,-3);}
          else if(q.k==='press')cheer(C,me,-1);
          else if(q.k==='order')nudge(C,o.id,me.id,-3);
          else if(q.k==='truce')nudge(C,q.x.by,me.id,-3);
          else if(q.k==='exit'){const v=P(C).promises.find(v=>v.id===q.x.promise);if(v?.state==='open')v.state='void';}
          remember(C,q,'silence');
        }
        P(C).desk=[];
      }

      // ---------- Press ----------
      // A few drivers face the press each weekend. The question comes from what actually happened to them.
      function question(C,p,e,ds) {
        const at=e.rows.findIndex(r=>r.name===p.name&&r.team===p.team),r=e.rows[at],list=[];
        if(!r)return null;
        const row=d=>e.rows.find(r=>r.name===d.name&&r.team===d.team),mate=ds.find(d=>d.team===p.team&&d!==p),y=year(C),seen=P(C).asked[p.id]||={};
        // the same question is stale for five rounds
        const add=(q,w,tones,x={})=>list.push({w:w+roll(C,'ask/'+p.id+'/'+q)*15-(seen[q]&&C.round-seen[q]<5?46-(C.round-seen[q])*7:0),q:{q,tones,...x}});
        const who=d=>({other:d.id,name:d.name});
        const dig=now.barbs[p.id]||P(C).barbs[p.id],barb=dig&&find(C,dig);
        if(barb)add('barb',62,['praise','jab','dodge'],who(barb));
        const S=p.series||'f1',left=roundsOf(S,C)-C.round,at2=position(C,p),L=at2.lean,mates=matesOf(C,p);
        for(const x of now.orders) {
          const hold=x.o.k==='hold'?{hold:true}:{};
          if(x.a===p&&x.o.end==='done'&&!['refused','far','lost'].includes(x.o.back))add('order',56,['team','demand','dodge'],{...who(x.b),...hold});
          if(x.a===p&&x.o.end==='refused')add('defied',60,['own','demand','dodge'],{...who(x.b),...hold});
          if(x.b===p&&x.o.back==='refused')add('kept',64,['own','jab','dodge'],who(x.a));
        }
        const hit=now.clashes.find(c=>c.a===p||c.b===p),struck=now.clashes.some(c=>c.b===p&&!c.even);
        if(hit)add('clash',50,[hit.a===p&&!hit.even?'own':'praise','jab','dodge'],{...who(hit.a===p?hit.b:hit.a),guilty:hit.a===p&&!hit.even});
        if(now.parts[p.team]?.second===p.id&&mate)add('parts',48,['team','demand','blame'],who(mate));
        if(r.pos===1)add('win',47,['team','pledge','own'],{n:C.results.filter(e=>e.rows.some(r=>r.pos===1&&r.name===p.name)).length});
        else if(r.pos&&r.pos<=3)add('podium',37,['team','pledge','own'],{pos:r.pos});
        // nobody asks a driver who was taken out to explain it as a mistake
        if(r.out)add('out',30,struck?['team','dodge']:['own','blame','dodge']);
        for(const m of mates) {
          // Races in a row on one side of the garage, both cars finishing. A race both retired from settles nothing.
          let ahead=0,behind=0;
          for(const e of C.results.slice().reverse()) {
            const [a,b]=[p,m].map(d=>e.rows.find(r=>r.name===d.name&&r.team===p.team));
            if(!a||!b||!a.pos!==!b.pos)break;
            if(!a.pos)continue;
            if(a.pos<b.pos){if(behind)break;ahead++;}else {if(ahead)break;behind++;}
          }
          // what the driver can fairly ask for depends on who the garage already works for
          if(behind>=3)add('mateAhead',36+Math.min(5,behind)*2,['praise','pledge',L<=-14&&at2.id===m.id?'demand':'own'],{...who(m),n:behind});
          if(ahead>=3)add('mateBehind',33+Math.min(5,ahead)*2,['praise',L>=38?'own':'demand','team'],{...who(m),n:ahead,...(L>=38?{first:true}:{})});
        }
        const foe=ds.filter(d=>d!==p&&d.team!==p.team).map(d=>({d,h:heat(C,p.id,d.id),r:row(d)})).filter(o=>o.h>=48&&o.r).sort((a,b)=>b.h-a.h)[0];
        const near=foe&&Math.abs((foe.r.pos||40)-(r.pos||60))<=2;
        // meeting on track is one reason to ask, bad blood from somewhere else is another
        if(foe&&(near||foe.h>70))add('rival',34+foe.h*.12,['praise','jab','dodge'],{...who(foe.d),...(near&&reasons(C,p.id,foe.d.id).some(w=>w.year===y&&['duels','clash'].includes(w.k))?{road:true}:{})});
        const st=career.standings(C),i=st.findIndex(d=>d.name===p.name),done=C.round/Math.max(1,roundsOf(S,C));
        const best=S==='f1'||S==='kart'?25*left:calendar.slice(C.round).reduce((n,k,i)=>n+((i+C.round)%2?28:11),0);
        if(done>=.4&&left>0&&i>=0&&i<4&&st[0].points&&st[0].points-st[i].points<=Math.min(best,25*(1.2-done)*2)) {
          const q=i?st[0]:st[1],d=q&&ds.find(d=>d.name===q.name);
          if(d)add('title',42,['pledge','team','jab'],{...who(d),gap:Math.abs(q.points-st[i].points),rank:i+1});
        }
        if(S==='f1'&&p.deal&&available(C,p)&&C.round>=4&&C.round<12)add('future',26+(C.market.offers.length&&mine(C,p)?16:0)+(P(C).eye[p.id]?12:0),['stay','open','dodge']);
        const runs=C.results.map(e=>e.rows.find(r=>r.name===p.name)).filter(Boolean).reverse(),scored=runs.findIndex(r=>r.points),dry=scored<0?runs.length:scored;
        if(dry>=3&&field(C,S).filter(d=>d.overall>p.overall).length<12)add('drought',35,['own','blame','pledge'],{n:dry});
        if(C.round===1)add('start',40,['pledge','team','own']);
        // Something to ask on a quiet weekend
        if(mate)add('mate',11,['praise','jab','dodge'],who(mate));
        if(mate&&Math.abs(L)>16)add('status',15,['demand','team','dodge'],{other:at2.id,name:at2.mate,first:L>0,...(Math.abs(L)>=38?{clear:true}:{})});
        if(left>0)add('next',10,['pledge','team','dodge']);
        const rank=S==='f1'?development.table(C.market.dev).findIndex(t=>t.id===p.team)+1:0;
        add('car',12,S==='f1'?['team','blame','own']:['team','own','dodge'],{rank});
        if(!r.out&&!(r.pos<=3)&&!hit&&!now.orders.some(x=>x.a===p||x.b===p))add('quiet',7,['team','demand','own']);
        // nothing can be promised for the next race when there is none
        if(!left)for(const o of list)o.q.tones=o.q.tones.filter(t=>t!=='pledge');
        const top=list.sort((a,b)=>b.w-a.w)[0].q;
        seen[top.q]=C.round;
        return top;
      }
      // What a promise to the press amounts to: a podium after a win or in a title fight, beating the driver you were asked
      // about, or points. A car near the back promises a top 12.
      const claim=(C,p,q)=>q.q==='title'||q.q==='win'?'podium':q.other?'beat':
        (p.series||'f1')==='f1'&&development.table(C.market.dev).findIndex(t=>t.id===p.team)>=7?'top12':'points';
      function speak(C,p,q,tone) {
        const o=office(p.team),eng=crewOf(p),x=q.other&&find(C,q.other),mates=x&&x.team===p.team,out={};
        if(tone==='praise') {
          if(x){nudge(C,x.id,p.id,6);stir(C,p.id,x.id,-6);}
          nudge(C,o.id,p.id,mates?1.6:.5);cheer(C,p,1);drift(C,p,{professionalism:.35,ego:-.4});regard(C,p,{voice:-.1});
        } else if(tone==='jab') {
          if(x){nudge(C,x.id,p.id,-9);stir(C,p.id,x.id,9,'press');P(C).barbs[x.id]=p.id;}
          if(mates)nudge(C,o.id,p.id,-3.5*(o.authority/70));
          cheer(C,p,x&&mood(C,p)<mood(C,x)?-2:2);drift(C,p,{aggression:.4,ego:.45,professionalism:-.4});regard(C,p,{voice:.35});
          tale('quoteJab',p,p.team,{who:p.name,other:x?.name||null,about:q.q},mates?52:46,'Report');
        } else if(tone==='own') {
          nudge(C,o.id,p.id,2.4);nudge(C,eng,p.id,2.4);if(x&&['clash','kept'].includes(q.q)){nudge(C,x.id,p.id,5);stir(C,p.id,x.id,-5);}
          cheer(C,p,2);drift(C,p,{professionalism:.5,ego:-.5});
        } else if(tone==='team') {
          nudge(C,o.id,p.id,2.2);nudge(C,eng,p.id,1.8);for(const m of matesOf(C,p))nudge(C,m.id,p.id,1.4);
          drift(C,p,{loyalty:.45,ego:-.3});regard(C,p,{yields:.12,voice:-.1});
        } else if(tone==='blame') {
          nudge(C,o.id,p.id,-5.5*(.5+o.authority/140));nudge(C,eng,p.id,-7);cheer(C,p,1);
          drift(C,p,{professionalism:-.6,ego:.5});regard(C,p,{voice:.5});
          tale('quoteBlame',p,p.team,{who:p.name,boss:o.name,about:q.q},45,'Report');
        } else if(tone==='demand') {
          // Asking for status in public works on a principal who already leans your way, or who avoids a fight.
          out.ok=lean(C,p.id)>12||o.authority<62&&view(C,o.id,p.id)>=52;
          shift(C,p,out.ok?6:-4);nudge(C,o.id,p.id,out.ok?-1.5:-4.5);
          for(const m of matesOf(C,p)){nudge(C,m.id,p.id,-5);stir(C,p.id,m.id,6,'press');}
          drift(C,p,{ego:.7,ambition:.4});regard(C,p,{voice:.4,yields:-.2});
          tale('quoteDemand',p,p.team,{who:p.name,boss:o.name,other:q.name||position(C,p).mate,ok:out.ok,about:q.q,first:!!q.first},48,'Report');
        } else if(tone==='pledge') {
          const k=claim(C,p,q);
          P(C).claims.push({by:p.id,k,of:x?.id||null,round:C.round,year:year(C),s:p.series||'f1'});
          if(x&&k==='beat')stir(C,p.id,x.id,4,'press');
          nudge(C,o.id,p.id,1);cheer(C,p,1);drift(C,p,{ambition:.4,ego:.3});out.claim=k;
        } else if(tone==='open') {
          P(C).eye[p.id]={year:year(C),round:C.round,why:'press'};
          nudge(C,o.id,p.id,-5);drift(C,p,{loyalty:-.8,ambition:.3});regard(C,p,{roam:.6});
          tale('quoteOpen',p,p.team,{who:p.name,boss:o.name},50,'Report','Market');
        } else if(tone==='stay') {
          delete P(C).eye[p.id];
          nudge(C,o.id,p.id,4.5);cheer(C,p,1);drift(C,p,{loyalty:.9,ambition:-.3});regard(C,p,{roam:-.5});
        } else cheer(C,p,-1);
        return out;
      }
      // How likely this driver is to answer in each tone
      function voice(C,p,q) {
        const x=q.other,see=x?view(C,p.id,x):50,h=x?heat(C,p.id,x):0,faith=view(C,p.id,bossOf(p.team));
        const w={praise:p.professionalism*.45-p.ego*.3+(see-50)*.9+22-h*.2,jab:p.aggression*.4+p.ego*.45-p.professionalism*.6+(50-see)*.7+h*.25,
          own:p.professionalism*.55-p.ego*.45+20,team:p.professionalism*.3+p.loyalty*.45-p.ego*.25+4,blame:p.ego*.4+(56-faith)*.8-p.professionalism*.35,
          demand:p.ego*.7+p.ambition*.15-p.professionalism*.3-24,pledge:p.ambition*.45+p.ego*.25-22,open:p.ambition*.3-p.loyalty*.4+(56-faith)*.8+22+(P(C).eye[p.id]?20:0),
          stay:p.loyalty*.6+(faith-55)*.6-6,dodge:16+p.experience*.12};
        return tilt(C,'voice/'+p.id,q.tones.map(t=>[t,w[t]]));
      }

      // ---------- Private conversations ----------
      // Two a round for you. AI drivers use the same ones when they have a reason to.
      const TALKS=2;
      const scoring=(C,p)=>{const x=tally(C,p);return (x.yours-x.theirs)/Math.max(14,x.yours+x.theirs);};
      // Why a principal won't promise the next part. The words follow the reason, so nobody is told to score more points
      // than a team-mate who has none.
      function refusal(C,p,o) {
        const x=tally(C,p),taken=matesOf(C,p).find(m=>vow(C,m,'upgrade')||vow(C,m,'parts'));
        return taken?{why:'taken',mate:taken.name}:x.yours<x.theirs?{why:'points',mate:x.rival,...x}:view(C,o.id,p.id)<48?{why:'trust'}:
          x.yours>x.theirs?{why:lean(C,p.id)>=14?'edge':o.fair>=70?'fair':'open',mate:x.rival,...x}:{why:'level',mate:x.rival,...x};
      }
      // The last race both of you can talk about: yours, and the other driver's
      function latest(C,q=null) {
        const e=C.results.at(-1),me=e?.rows.find(r=>r.player),r=q&&e?.rows.find(r=>r.name===q.name&&r.team===q.team);
        return {raced:!!e,me:me||null,r:r||null};
      }
      // What a conversation with this person may refer to: only things the season so far bears out
      function context(C,who) {
        const me=C.driver,q=who.includes('/')?null:find(C,who),x=latest(C,q),up=r=>r.grid?r.grid-r.pos:0;
        if(!q)return {perfect:!!x.me?.pos&&(x.me.pos<=3||up(x.me)>=3||x.me.points>0&&up(x.me)>=0)};
        return {drive:!!x.r?.pos&&(x.r.pos<=3||up(x.r)>=3||!!x.me?.pos&&x.r.pos<x.me.pos),
          beaten:!!x.r?.pos&&!!x.me?.pos&&x.me.pos<x.r.pos,ahead:!!x.r?.pos&&(!x.me?.pos||x.r.pos<x.me.pos)};
      }
      const chanceOf={
        // “parts go where the points are”: scoring more than the other car helps, scoring less hurts
        parts:(C,p,o)=>.32+scoring(C,p)*.14+(view(C,o.id,p.id)-55)*.009+lean(C,p.id)*.003-(matesOf(C,p).some(m=>vow(C,m,'upgrade')||vow(C,m,'parts'))?.3:0)+(78-wordOf(C,p.team))*.003,
        equal:(C,p,o)=>.4+(o.fair-60)*.009+(view(C,o.id,p.id)-55)*.007-(o.authority-65)*.004,
        orders:(C,p,o)=>.16+(view(C,o.id,p.id)-55)*.01+lean(C,p.id)*.005-(o.authority-65)*.006,
        release:(C,p,o)=>.14+(P(C).marks.some(m=>m.a===p.id&&m.k==='promise'&&year(C)-m.year<=1)?.34:0)+(48-view(C,o.id,p.id))*.012-(lean(C,p.id)>25?.1:0),
        air:(C,p,q)=>.42+(q.professionalism-70)*.007+(p.professionalism-70)*.004+(view(C,q.id,p.id)-45)*.008-Math.max(0,heat(C,p.id,q.id)-50)*.005-(q.ego-65)*.005,
        pact:(C,p,q)=>.32+(q.professionalism-70)*.009+(view(C,q.id,p.id)-48)*.012-(q.ego-65)*.004,
        needle:(C,p,q)=>.36+(q.ego-60)*.006+(55-q.experience)*.004+(72-q.professionalism)*.006
      };
      const chance=(C,p,k,x)=>clamp(chanceOf[k](C,p,x),.05,.93);
      function converse(C,p,who,k) {
        const o=office(p.team),eng=crewOf(p),q=who.includes('/')?null:find(C,who),ok=()=>roll(C,'talk/'+p.id+'/'+who+'/'+k)<chance(C,p,k,q||o),out={};
        if(k==='status'){const at=position(C,p);Object.assign(out,at,tally(C,p),{trust:view(C,o.id,p.id),frank:wordOf(C,p.team)>=60||at.lean>-14,cars:matesOf(C,p).length+1});}
        else if(k==='parts') {
          out.ok=ok();
          if(out.ok){pledge(C,'upgrade',p.team,p,'talk');nudge(C,p.id,o.id,2);}else {Object.assign(out,refusal(C,p,o));nudge(C,o.id,p.id,-1.5);}
        } else if(k==='equal') {
          out.ok=ok();
          if(out.ok){shift(C,p,Math.max(0,-lean(C,p.id))*.55);pledge(C,'equal',p.team,p,'talk');nudge(C,p.id,o.id,3);}
          else {nudge(C,o.id,p.id,-2);nudge(C,p.id,o.id,-2.5);}
        } else if(k==='orders') {
          out.ok=ok();
          if(out.ok)pledge(C,'noorders',p.team,p,'talk');else nudge(C,o.id,p.id,-2.5);
        } else if(k==='back') {
          shift(C,p,-9);nudge(C,o.id,p.id,6);for(const m of matesOf(C,p)){nudge(C,m.id,p.id,6);stir(C,p.id,m.id,-6);}
          drift(C,p,{loyalty:.8,ego:-1.1,ambition:-.5});
        } else if(k==='sorry') {nudge(C,o.id,p.id,5);drift(C,p,{professionalism:.5,ego:-.5});}
        else if(k==='release') {
          out.ok=ok();
          if(out.ok){p.deal.end=year(C);nudge(C,o.id,p.id,-10);drift(C,p,{loyalty:-1.5});note(C,'released',p,null,p.team);tale('exitClause',p,p.team,{who:p.name,boss:o.name,agreed:true},68,'Official','Market');if(mine(C,p))C.market.scouts.enquiry=null;}
          else {nudge(C,o.id,p.id,-9);shift(C,p,-7);}
        } else if(k==='future') {
          // The usual assessment, asked for in person. It can bring talks forward, not change the verdict.
          const a=assessment(C,TEAMS_F1.find(t=>t.id===p.team));
          out.ok=!!a.ready;out.text=a.message;
          if(a.ready)propose(C,a.i,a.v);
        } else if(k==='debrief') {nudge(C,eng,p.id,4.5);drift(C,p,{professionalism:.35});if(mine(C,p))study(C,p);}
        else if(k==='credit')nudge(C,eng,p.id,3);
        else if(k==='fault'){nudge(C,eng,p.id,-8);P(C).sharp=C.round;drift(C,p,{professionalism:-.6,ego:.4});}
        else if(k==='air') {
          out.ok=ok();
          if(out.ok){nudge(C,q.id,p.id,9);nudge(C,p.id,q.id,6);stir(C,p.id,q.id,-15);note(C,'truce',p,q,p.team===q.team?p.team:null);tale('truce',p,p.team,{who:p.name,other:q.name,mates:p.team===q.team},42);}
          else {nudge(C,q.id,p.id,-2);stir(C,p.id,q.id,3);}
        } else if(k==='pact') {
          out.ok=ok();
          if(out.ok){P(C).pact[pair(p.id,q.id)]=year(C);nudge(C,q.id,p.id,5);nudge(C,p.id,q.id,4);stir(C,p.id,q.id,-7);note(C,'pact',p,q,p.team);}
          else nudge(C,q.id,p.id,-1);
        } else if(k==='needle') {
          out.ok=ok();
          nudge(C,q.id,p.id,out.ok?-6:-3);stir(C,p.id,q.id,out.ok?8:4,'press');drift(C,p,{professionalism:-.5,ego:.3});
          if(out.ok)P(C).shaken[q.id]=year(C)*100+C.round;
        } else if(k==='respect'){nudge(C,q.id,p.id,4.5);stir(C,p.id,q.id,-5);drift(C,p,{ego:-.3});}
        return out;
      }
      // Time with the engineer is how your technical feedback grows between winters. The grid's own is set each winter.
      function study(C,p) {
        const acc=P(C).drift[p.id]||={},sum=(acc.feedback||0)+(100-p.feedback)*.012,step=Math.trunc(sum);
        acc.feedback=+(sum-step).toFixed(2);if(step)p.feedback=Math.min(99,p.feedback+step);
      }
      // What you could raise with someone now. `why` explains a topic that is closed.
      function topics(C,who) {
        const me=C.driver,o=office(me.team),list=[],f1=C.series==='f1',used=P(C).talks.round===C.round&&P(C).talks.year===year(C)?P(C).talks.list:[];
        const add=(k,x=null,why='')=>list.push({k,chance:x==null?null:chance(C,me,k,x),why:why||(used.includes(who+'/'+k)?'You have raised this already.':k!=='status'&&used.length>=TALKS?career.done(C)?'No time left before the winter.':'No time left before the next race.':'')});
        const late=career.done(C);
        if(who===o.id) {
          add('status');
          const L=Math.round(position(C,me).lean);
          if(f1)add('parts',o,vow(C,me,'upgrade')?'The next new part is already promised to you.':late||!partsDue(C,me.team)?'No more parts are coming this season.':'');
          add('equal',o,vow(C,me,'equal')?'Already promised.':late?'The season is over.':L>=14?'The garage already leans your way.':L>-12?'You are on level terms already.':'');
          if(C.series!=='kart')add('orders',o,vow(C,me,'noorders')?'Already promised.':late?'The season is over.':'');
          const plan=f1&&assessment(C,TEAMS_F1.find(t=>t.id===me.team));
          if(f1)add('future',null,plan.i==null&&!plan.ready&&me.deal?.end<=year(C)&&!next(C,me.id)?plan.message:me.deal?.end>year(C)?'Your contract runs through '+me.deal.end+'.':next(C,me.id)?'Next season is already settled.':C.round<3?'Too early. Ask after round 3.':late?'The season is over.':'');
          if(f1&&me.deal?.end>year(C))add('release',o,next(C,me.id)?'Next season is already settled.':C.round<4?'Too early in the season.':late?'The season is over.':'');
          add('back',null,P(C).backed===year(C)?'You have already offered your support this season.':late?'The season is over.':'');
          if(P(C).past.some(d=>d.k==='defied'&&d.year===year(C)&&C.round-d.round<=2&&!d.sorry))add('sorry');
        } else if(who===crewOf(me)) {
          const {raced,me:r}=latest(C);
          add('debrief');add('credit');
          // karts have no pit wall to question
          if(C.series!=='kart')add('fault',null,!raced?'There are no calls to question yet.':r?.pos===1?'You won the last race. There is nothing to question.':'');
        }
        else {
          const q=find(C,who),h=q?heat(C,me.id,who):0; if(!q)return list;
          if(h>=26||view(C,who,me.id)<45)add('air',q);
          if(q.team===me.team)add('pact',q,P(C).pact[pair(me.id,who)]===year(C)?'You have an agreement for this season.':career.done(C)?'The season is over.':view(C,who,me.id)<42?'You are not on good enough terms.':'');
          add('respect');add('needle',q);
        }
        return list;
      }
      function talk(C,who,k) {
        const t=topics(C,who).find(t=>t.k===k),p=P(C);
        if(!racing(C)||!t||t.why)return null;
        const out=told(()=>converse(C,C.driver,who,k));
        tell(C,C.series);
        if(p.talks.round!==C.round||p.talks.year!==year(C))p.talks={year:year(C),round:C.round,list:[]};
        if(k!=='status')p.talks.list.push(who+'/'+k);
        if(k==='back')p.backed=year(C);
        if(k==='sorry')for(const d of p.past)if(d.k==='defied'&&d.year===year(C))d.sorry=true;
        if(k!=='status'){p.past.unshift({year:year(C),round:C.round,s:C.series,team:C.driver.team,k:'talk/'+k,choice:out.result.ok===undefined?'':out.result.ok?'yes':'no',other:find(C,who)?.name||null});if(p.past.length>60)p.past.length=60;}
        return {k,who,...out};
      }
      const talksLeft=C=>TALKS-(P(C).talks.round===C.round&&P(C).talks.year===year(C)?P(C).talks.list.length:0);

      // ---------- What a race leaves behind ----------
      function clashes(C,e,ds) {
        const on=new Map(ds.map(p=>[p.id,p]));let mineSeen=false;
        for(const c of e.clashes||[]) {
          const a=on.get(c.by),b=on.get(c.on); if(!a||!b)continue;
          // it matters more the second time, and more again between team-mates
          const before=reasons(C,a.id,b.id).find(w=>w.k==='clash'&&w.year===year(C))?.n||0;
          const mates=a.team===b.team,k=(c.out?1.7:c.major?1.15:.5)*(mates?1.35:1)*(1+Math.min(3,before)*.3);
          if(c.even){nudge(C,b.id,a.id,-4*k);nudge(C,a.id,b.id,-4*k);stir(C,a.id,b.id,11*k,'clash');}
          else {
            nudge(C,b.id,a.id,-9*k);nudge(C,a.id,b.id,-1.5*k);stir(C,a.id,b.id,18*k,'clash');
            if(c.out)mark(C,b.id,a.id,'clash',4);
          }
          if(mates){nudge(C,bossOf(a.team),a.id,-(c.even?3:6)*k);nudge(C,bossOf(a.team),b.id,c.even?-3*k:-.8);}
          const pact=P(C).pact[pair(a.id,b.id)]===year(C);
          if(pact&&mates){delete P(C).pact[pair(a.id,b.id)];nudge(C,b.id,a.id,-7);note(C,'pactBroken',a,b,a.team);}
          now.clashes.push({a,b,...c});
          if(c.out||c.major||mine(C,a)||mine(C,b))note(C,'clash',a,b,mates?a.team:null,{out:!!c.out,even:!!c.even});
          const me=mine(C,a)?a:mine(C,b)?b:null;
          if(me&&!mineSeen&&(c.out||c.major)) {
            mineSeen=true;const q=me===a?b:a;
            ask(C,'clash',{by:q.id,name:q.name,guilty:me===a&&!c.even,even:!!c.even,out:!!c.out,mates},['mend','blame','shrug']);
          } else if(!me&&!c.even) {
            // A professional picks up the phone. A proud one gives an interview.
            if(roll(C,'sorry/'+a.id+b.id)<(a.professionalism-a.ego*.45)/100){nudge(C,b.id,a.id,6);stir(C,a.id,b.id,-7);}
            else if(roll(C,'fume/'+b.id+a.id)<(b.ego+b.aggression-b.professionalism)/170){nudge(C,a.id,b.id,-6);stir(C,a.id,b.id,7,'press');P(C).barbs[a.id]=b.id;}
          }
        }
      }
      const venue=id=>archive.labels[id]||id;
      // Orders obeyed, refused, paid back or not. The same bookkeeping for a call on your radio and one in a simulated race.
      function settleOrders(C,e,ds) {
        const on=new Map(ds.map(p=>[p.id,p]));
        for(const x of e.orders||[]) {
          const a=on.get(x.from),b=on.get(x.to); if(!a||!b||a.team!==b.team)continue;
          const o=office(a.team),press=o.authority/70,by={by:b.id,name:b.name,why:x.why};
          now.orders.push({o:x,a,b});
          if(x.k==='hold') {
            if(x.end==='done'){nudge(C,o.id,a.id,2.2);nudge(C,b.id,a.id,2);regard(C,a,{yields:.15});}
            else {nudge(C,o.id,a.id,-8*press);nudge(C,b.id,a.id,-11);stir(C,a.id,b.id,13,'order');regard(C,a,{yields:-.6});note(C,'defied',a,b,a.team,{hold:true});scold(C,a,b,x);}
            continue;
          }
          // Was this call one the team had promised not to make?
          for(const kind of ['noorders','favour','lead'])if(x.end!=='refused'||kind!=='favour'){const v=vow(C,a,kind);if(v){settle(C,v,false,'order',{mate:b.name});break;}}
          const equal=vow(C,a,'equal');if(equal&&x.why==='status'){settle(C,equal,false,'order',{mate:b.name});}
          const due=vow(C,b,'favour');if(due&&x.end!=='refused')settle(C,due,true);
          if(x.end==='done'||x.end==='late') {
            nudge(C,o.id,a.id,x.end==='done'?4+Math.max(0,a.ego-72)*.08:1);
            nudge(C,b.id,a.id,x.end==='done'?6:1.5);
            nudge(C,a.id,o.id,-(x.why==='status'?3.4:1.4)*a.ego/62);
            shift(C,a,x.why==='status'?-3:-1.5);regard(C,a,{yields:x.end==='done'?.35:.1});
            // your engineer said “the next one goes your way”, so for you it is that
            if(x.extra){const kind=!mine(C,a)&&(a.series||'f1')==='f1'&&partsDue(C,a.team)&&!vow(C,a,'upgrade')&&roll(C,'extra/'+a.id)<.4?'upgrade':'favour';pledge(C,kind,a.team,a,'order');}
            const was=x.back;
            if(was==='given'){nudge(C,a.id,b.id,8);stir(C,a.id,b.id,-6);nudge(C,o.id,b.id,3.5);nudge(C,a.id,o.id,3);note(C,'given',b,a,a.team);
              tale('placeReturned',b,a.team,{who:b.name,other:a.name,boss:o.name,track:venue(e.track)},mine(C,a)||mine(C,b)?64:47);}
            else if(was==='taken'){nudge(C,a.id,b.id,-8);nudge(C,b.id,a.id,-3);stir(C,a.id,b.id,11,'order');nudge(C,o.id,b.id,-5);}
            else if(was==='snatched'){nudge(C,o.id,a.id,-7*press);nudge(C,b.id,a.id,-7);stir(C,a.id,b.id,8,'order');regard(C,a,{yields:-.6});}
            else if(was==='excused'){pledge(C,'favour',a.team,a,'order');nudge(C,a.id,b.id,-3);}
            else if(was==='far'||was==='lost') {
              // Nobody's fault, but one car is a place down. A decent principal remembers it, and what was said on your radio counts.
              nudge(C,a.id,o.id,-1.5);
              if(!vow(C,a,'favour')&&(was==='far'&&mine(C,a)||roll(C,'owed/'+a.id)<o.fair/130))pledge(C,'favour',a.team,a,'order');
            }
            else if(was==='caught'){nudge(C,a.id,b.id,2);nudge(C,b.id,a.id,3);nudge(C,o.id,a.id,1.5);note(C,'caught',b,a,a.team);}
            else if(was==='refused') {
              nudge(C,a.id,b.id,-19);stir(C,a.id,b.id,23,'betrayal');mark(C,a.id,b.id,'betrayal',11,{track:venue(e.track)});
              nudge(C,o.id,b.id,-(3+o.fair*.08)*press);nudge(C,a.id,o.id,-4.5);regard(C,b,{yields:-.7});
              note(C,'kept',b,a,a.team,{track:venue(e.track)});
              tale('placeKept',b,a.team,{who:b.name,other:a.name,boss:o.name,track:venue(e.track),pos:x.pos},78);
              scold(C,b,a,{...x,k:'return',reply:null});
              grievance(C,a,{cause:'betrayal',...by,team:a.team,track:venue(e.track),pos:x.pos});
            } else {
              note(C,'order',a,b,a.team,{why:x.why});
              if(x.why!=='pace'||roll(C,'order/'+a.team)<.4)tale('orderObeyed',a,a.team,{who:a.name,other:b.name,boss:o.name,track:venue(e.track),reason:x.why,late:x.end==='late',terms:!!x.asked},x.why==='pace'?38:50);
            }
          } else if(x.end==='passed'){nudge(C,o.id,a.id,-2.5*press);nudge(C,b.id,a.id,-3);stir(C,a.id,b.id,5,'order');}
          else if(x.end==='refused') {
            nudge(C,o.id,a.id,-9*press-(x.why==='title'?3:0)-(x.reply==='obey'?3:0));
            nudge(C,b.id,a.id,-11);stir(C,a.id,b.id,14,'order');drift(C,a,{ego:.4,loyalty:-.3});regard(C,a,{yields:-.7});cheer(C,a,1);
            note(C,'defied',a,b,a.team,{why:x.why});
            tale('orderDefied',a,a.team,{who:a.name,other:b.name,boss:o.name,track:venue(e.track),reason:x.why,said:x.reply==='obey',flat:!mine(C,a)||x.reply==='ignore'},66);
            scold(C,a,b,x);
          }
        }
      }
      function scold(C,a,b,x) {
        if(!mine(C,a))return;
        P(C).past.unshift({year:year(C),round:C.round,s:C.series,team:a.team,k:'defied',choice:x.k,other:b.name});
        const e=now.e,r=e.rows.find(r=>r.name===a.name),q=e.rows.find(r=>r.name===b.name);
        ask(C,'order',{by:b.id,name:b.name,why:x.why,said:x.reply==='obey',call:x.k,gained:!!(r?.pos&&q?.pos&&r.pos<q.pos&&r.pos<=x.pos)},['sorry','reason','defiant']);
      }
      // Results, seen by the principal, the engineer and the driver in the other car
      function results(C,e,ds,s) {
        const row=new Map();
        for(const r of e.rows){const d=ds.find(d=>d.name===r.name&&d.team===r.team);if(d)row.set(d,r);}
        const span=ds.length/4.4,order=e.order||C.market.order;
        for(const [p,r] of row) {
          const goal=s==='f1'?1.5+2*order.indexOf(p.team):1+ds.filter(d=>d.overall>p.overall).length;
          const g=r.out?-.3:clamp((goal-r.pos)/span,-1,1),o=bossOf(p.team);
          nudge(C,o,p.id,g*1.5+(r.pos===1?1.6:r.pos&&r.pos<=3?.8:0)-(r.pen?.7:0));
          nudge(C,p.id,o,g*.8);
          nudge(C,crewOf(p),p.id,(r.out?-.4:.55)+g*1.1-(r.pen?.6:0));
        }
        for(const t of LADDER[s]) {
          const cars=ds.filter(d=>d.team===t.id&&row.get(d)?.pos).sort((a,b)=>row.get(a).pos-row.get(b).pos);
          for(let i=0;i<cars.length-1;i++) {
            const a=cars[i],b=cars[i+1],near=row.get(b).pos-row.get(a).pos<=2;
            nudge(C,b.id,a.id,-(.35+Math.max(0,b.ego-45)*.018)*(near?1.3:1));nudge(C,a.id,b.id,.5);
            if(near)stir(C,a.id,b.id,(a.ego+b.ego)/150*2.8,'mates');
          }
        }
        // Cars that keep finding each other on the road
        const line=[...row].filter(([,r])=>r.pos).sort((a,b)=>a[1].pos-b[1].pos);
        for(let i=0;i<line.length-1;i++) {
          const [a,x]=line[i],[b,y]=line[i+1];
          if(a.team===b.team)continue;
          const tight=x.time!=null&&y.time!=null?Math.abs(y.time-x.time)<1.2:roll(C,'tight/'+a.id)<.3;
          if(tight)stir(C,a.id,b.id,(a.aggression+b.aggression)/160*(x.pos<=3?4.2:2.7),'duels');
        }
        // A championship within reach turns the cars around you into the enemy
        const n=s==='f1'?roundsF1.length:roundsIn(C),left=n-C.round;
        if(C.round>=n*.33&&left>=0) {
          const st=career.standings(C).slice(0,4).map(d=>({d,p:ds.find(p=>p.name===d.name)})).filter(o=>o.p&&o.d.points);
          for(let i=0;i<st.length;i++)for(let j=i+1;j<st.length;j++) {
            const gap=st[i].d.points-st[j].d.points; if(gap>10+left*5)continue;
            const k=(6.8-i*1.5-(j-i-1)*1.8)*(1.25-gap/(24+left*8)); if(k<=0)continue;
            stir(C,st[i].p.id,st[j].p.id,k,'title');nudge(C,st[i].p.id,st[j].p.id,-.5);nudge(C,st[j].p.id,st[i].p.id,-.7);
          }
        }
      }
      // Time heals, slowly. Views drift back to where character and memory put them, tempers cool.
      function fade(C,ds) {
        const p=P(C),here=new Set(ds.map(d=>d.id));
        for(const k of Object.keys(p.views)) {
          const [a,b]=k.split('>'),d=here.has(a)?a:here.has(b)?b:null; if(!d)continue;
          p.views[k]=tenth(p.views[k]+(base(C,a,b)-p.views[k])*.035);
        }
        for(const [k,x] of Object.entries(p.heat)) {
          const [a,b]=k.split('|'); if(!here.has(a)&&!here.has(b))continue;
          x.h=tenth(Math.max(0,x.h*.96-.1));
          if(x.h<3)delete p.heat[k];
        }
        for(const [id,x] of Object.entries(p.eye))if(here.has(id)&&(x.year!==year(C)||C.round-x.round>5||next(C,id)))delete p.eye[id];
      }
      // Promises that come due on a date rather than an event
      function vows(C,s) {
        const y=year(C),rank=new Map(development.table(C.market.dev).map((t,i)=>[t.id,i+1])),last=C.round>=(s==='f1'?roundsF1.length:roundsIn(C));
        const turned=(q,p)=>q.kind==='lead'&&lean(C,p.id)<-24||q.kind==='equal'&&lean(C,p.id)<-42;
        for(const q of P(C).promises.slice()) {
          if(q.state!=='open'||q.start>y||q.s!==s)continue;
          const p=find(C,q.to);
          if(!p||p.team!==q.team||s==='f1'&&!p.deal){q.state='void';continue;}
          // the garage came back round: no harm done
          if(q.kind==='lead'&&!turned(q,p))q.slips=0;
          if(q.kind==='car'&&C.round>=8)settle(C,q,rank.get(q.team)<=q.goal,null,{at:rank.get(q.team)});
          else if(q.kind==='exit'&&C.round===8&&p.deal.end>y&&!next(C,p.id)&&rank.get(q.team)>q.goal)escape(C,q,p,rank.get(q.team));
          else if(turned(q,p)) {
            // Two rounds running with the garage working for the other car is an answer in itself
            if(++q.slips>=2)settle(C,q,false,'lean',{mate:position(C,p).mate});
          } else if(['upgrade','favour','noorders'].includes(q.kind)&&last) {
            if(q.kind==='noorders')settle(C,q,true);else {q.state='void';if(q.kind==='upgrade')nudge(C,p.id,bossOf(q.team),-3);}
          } else if(last&&q.end<=y&&q.state==='open')settle(C,q,true);
        }
      }
      // The car has missed the target in the contract: the driver may leave at the end of the season, if the team honours it
      function escape(C,q,p,at) {
        const o=office(q.team);
        if(roll(C,'honour/exit/'+p.id)>honour(C,q.team,p.id))return settle(C,q,false,'exit');
        if(mine(C,p))return ask(C,'exit',{promise:q.id,goal:q.goal,at,team:q.team},['leave','stay']);
        if(view(C,p.id,o.id)<52||p.ambition-p.loyalty*.5+roll(C,'leave/'+p.id)*30>62) {
          q.state='kept';q.closed={year:year(C),round:C.round};p.deal.end=year(C);
          P(C).eye[p.id]={year:year(C),round:C.round,why:'exit'};
          nudge(C,o.id,p.id,-6);note(C,'exit',p,null,q.team);
          tale('exitClause',p,q.team,{who:p.name,boss:o.name,agreed:false,goal:q.goal,at},72,'Official','Market');
        } else q.state='void';
      }
      // What was said to the press last time is checked against the result
      function claims(C,e,ds,s) {
        const p=P(C),list=p.claims.filter(c=>c.s===s);
        p.claims=p.claims.filter(c=>c.s!==s);
        for(const c of list) {
          const d=ds.find(d=>d.id===c.by),q=c.of&&ds.find(d=>d.id===c.of),row=x=>x&&e.rows.find(r=>r.name===x.name&&r.team===x.team),r=row(d),x=row(q);
          if(!r||c.year!==year(C)||c.k==='beat'&&!x)continue;
          const kept=!r.out&&(c.k==='beat'?!!x.out||r.pos<x.pos:c.k==='points'?r.points>0:r.pos<=(c.k==='podium'?3:12));
          cheer(C,d,kept?6:-6);nudge(C,bossOf(d.team),d.id,kept?1.8:-1.2);
          if(mine(C,d))note(C,kept?'claimKept':'claimMissed',d,q||null,d.team,{goal:c.k});
        }
      }
      // Between races the rest of the paddock gets on with it: apologies, demands, digs in the press, calls to agents.
      function mingle(C,ds,s) {
        const p=P(C),y=year(C),left=(s==='f1'?roundsF1.length:roundsIn(C))-C.round;
        for(const t of LADDER[s]) {
          // A principal steps in once two drivers stop talking
          const cars=ds.filter(d=>d.team===t.id),o=office(t.id);
          for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++) {
            const [a,b]=[cars[i],cars[j]];
            const x=p.heat[pair(a.id,b.id)];
            if(!x||x.h<60||x.met&&C.round-x.met<4||roll(C,'summit/'+pair(a.id,b.id))>o.authority*.0055)continue;
            stir(C,a.id,b.id,-12);x.met=C.round;note(C,'summit',a,b,t.id);
          }
        }
        for(const d of ds) {
          if(mine(C,d))continue;
          const o=office(d.team),faith=view(C,d.id,o.id),trust=view(C,o.id,d.id),L=lean(C,d.id),key='life/'+d.id;
          // Someone who has stopped believing in the team looks elsewhere
          if(faith<37&&!p.eye[d.id]&&left>0&&roll(C,key+'/leave')<(50-faith)*.016+(d.ambition-d.loyalty)*.003){respond(C,d,'explore',{cause:'unhappy'});continue;}
          // being moved aside is a reason to go and see the principal
          const moved=now.orders.some(x=>x.a===d&&x.o.k==='swap');
          if(roll(C,key)>(moved?.6:.34))continue;
          const foe=ds.filter(q=>q!==d).map(q=>({q,h:heat(C,d.id,q.id)})).sort((a,b)=>b.h-a.h)[0],mate=matesOf(C,d)[0],list=[['debrief',14+d.feedback*.1]];
          if(foe?.h>=34)list.push(['air',d.professionalism*.42-d.ego*.22+(foe.q.team===d.team?7:0)],['needle',d.ego*.42+d.aggression*.2-d.professionalism*.5]);
          if(L<-18) {
            if(s==='f1'&&partsDue(C,d.team)&&!vow(C,d,'upgrade'))list.push(['parts',d.ambition*.2-L*.4]);
            if(!vow(C,d,'equal'))list.push(['equal',8-L*.5]);
          }
          if(moved&&!vow(C,d,'noorders'))list.push(['orders',d.ego*.55]);
          if(trust<44)list.push(['back',d.loyalty*.3-d.ego*.12],['sorry',d.professionalism*.3-d.ego*.08]);
          if(s==='f1'&&d.deal?.end>y&&C.round>=4&&left>1&&faith<34&&!next(C,d.id))list.push(['release',(40-faith)*1.6+(80-d.loyalty)*.3]);
          if(mate&&!mine(C,mate)&&view(C,mate.id,d.id)>=52&&p.pact[pair(d.id,mate.id)]!==y)list.push(['pact',d.professionalism*.13]);
          const k=tilt(C,key+'/topic',list),who=k==='air'||k==='needle'?foe.q:k==='pact'?mate:null;
          if(who&&mine(C,who)) {
            // It is your turn to answer: an offer of peace waits on your desk, a dig comes up at the next press conference
            if(k==='air'){if(!p.desk.some(q=>q.k==='truce'))ask(C,'truce',{by:d.id,name:d.name,mates:d.team===who.team},['shake','refuse']);}
            else {stir(C,d.id,who.id,6,'press');p.barbs[who.id]=d.id;note(C,'dig',d,who,d.team);}
            continue;
          }
          converse(C,d,who?who.id:k==='debrief'?crewOf(d):o.id,k);
        }
      }
      // Two of the grid face the press after each race, then you do
      function face(C,e,ds,s) {
        const own=s===C.series,p=P(C);
        if(e.format==='sprint')return;
        now.barbs=p.barbs;p.barbs={};
        const news=d=>{
          const r=e.rows.find(r=>r.name===d.name&&r.team===d.team);
          return roll(C,'face/'+d.id)*34+(r?.pos&&r.pos<=3?11:0)+(now.barbs[d.id]?24:0)+(now.orders.some(x=>x.a===d||x.b===d)?20:0)+
            (now.clashes.some(c=>c.a===d||c.b===d)?14:0)+(own&&d.team===C.team?8:0)+d.ego*.1+rep(C,d.id).voice*2.5;
        };
        for(const d of ds.filter(d=>!mine(C,d)).sort((a,b)=>news(b)-news(a)).slice(0,2)) {
          const q=question(C,d,e,ds);
          if(q)speak(C,d,q,voice(C,d,q));
        }
        if(own&&racing(C)) {
          const me=ds.find(d=>mine(C,d)),q=me&&question(C,me,e,ds);
          // no small talk when there is something bigger on your desk
          if(q&&!(['mate','status','next','car','quiet'].includes(q.q)&&p.desk.some(d=>d.k==='betrayal'||d.k==='promise')))ask(C,'press',q,q.tones);
        }
      }
      // Everything a round does to people. The market, the factory and the press then work with the result.
      function round(C,e,s='f1') {
        const p=P(C); if(!p)return;
        const ds=field(C,s),own=s===C.series;
        now={e,s,barbs:{},orders:[],clashes:[],parts:s==='f1'?p.parts:{},leaders:[]};tales=[];
        if(own){if(racing(C))lapse(C);else p.desk=[];}
        fade(C,ds);
        results(C,e,ds,s);clashes(C,e,ds);settleOrders(C,e,ds);claims(C,e,ds,s);
        if(own&&racing(C)&&e.heed)nudge(C,crewOf(C.driver),C.driver.id,clamp((e.heed[0]-e.heed[1])*.6,-2.5,2.5));
        favour(C,s);vows(C,s);mingle(C,ds,s);face(C,e,ds,s);
        for(const [k,h] of Object.entries(p.heat)) {
          // Everyone notices once a rivalry boils over
          if(h.h<66||h.told===year(C))continue;
          const [x,y]=k.split('|').map(id=>ds.find(d=>d.id===id)); if(!x||!y)continue;
          h.told=year(C);
          note(C,'feud',x,y,x.team===y.team?x.team:null);
          tale('feud',x,x.team,{who:x.name,other:y.name,cause:h.why[0]?.k||'duels',mates:x.team===y.team},61,'Analysis');
        }
        for(const d of now.leaders) {
          const x=tally(C,d),m=matesOf(C,d).find(q=>q.name===x.rival);
          note(C,'numberOne',d,m,d.team);tale('numberOne',d,d.team,{who:d.name,other:m?.name||null,boss:office(d.team).name,points:x.yours,theirs:x.theirs,cars:matesOf(C,d).length+1},44,'Analysis');
        }
        if(s==='f1')p.parts={};
      }
      // Hand the round's stories to the newsroom: anything about you, the big ones, and the best two of the rest
      function tell(C,s='f1') {
        const own=s===C.series,about=x=>own&&(x.p.team===C.team&&racing(C)||x.f.who===C.name||x.f.other===C.name);
        const list=tales.filter(x=>s==='f1'||about(x)||x.priority>=74).sort((a,b)=>(b.priority+(about(b)?20:0))-(a.priority+(about(a)?20:0)));
        const must=list.filter(x=>x.priority>=66||about(x)).slice(0,4),rest=list.filter(x=>!must.includes(x)).slice(0,2);
        for(const x of must.concat(rest))press.publish(C,x.k,x.section,x.team,'driver/'+x.p.id,x.f,x.priority,s,x.type);
        tales=[];
      }

      // ---------- Upgrades and favouritism ----------
      // A big part arrives as one set. Someone runs it first, the other car follows a round later.
      function share(C,t,part,at) {
        const p=P(C),ds=p&&grid(C).filter(d=>d.team===t.id),key='part/'+t.id+at;
        if(!p||ds.length<2||t.split||!part.big&&roll(C,key)<.55)return;
        const o=office(t.id),score=d=>lean(C,d.id)+(roll(C,key+d.id)-.5)*(34+o.fair*.5);
        let [a,b]=ds.slice().sort((x,y)=>score(y)-score(x));
        // equal treatment means taking turns
        const owed=d=>vow(C,d,'upgrade')||vow(C,d,'parts')||vow(C,d,'equal')?.slips>=1;
        if(owed(b)&&!owed(a)&&roll(C,'honour/'+key)<honour(C,t.id,b.id))[a,b]=[b,a];
        t.split={at,seat:b.seat,car:part.before,part:part.name};
        p.parts[t.id]={first:a.id,second:b.id,part:part.name,at};
        C.market.dev.log[0].detail+=' · '+a.name+' runs it first';
        nudge(C,a.id,o.id,2);nudge(C,b.id,o.id,-(1.4+Math.max(0,b.ego-50)*.05));
        const won=vow(C,a,'upgrade'),lost=vow(C,b,'upgrade'),deal=vow(C,b,'parts'),level=vow(C,b,'equal'),fair=vow(C,a,'equal');
        if(won)settle(C,won,true);
        if(fair)fair.slips=0;
        if(lost)settle(C,lost,false,'part',{mate:a.name});
        else if(deal)settle(C,deal,false,'part',{mate:a.name});
        else if(level&&++level.slips>=2)settle(C,level,false,'part',{mate:a.name});
        if(mine(C,a)||mine(C,b))note(C,'firstPart',a,b,t.id,{part:part.name});
        if(mine(C,a)||mine(C,b)||roll(C,'tell/'+key)<.3)tale('firstParts',a,t.id,{who:a.name,other:b.name,part:part.name.toLowerCase(),boss:o.name},mine(C,a)||mine(C,b)?56:36,'Technical','Tech');
      }

      // ---------- The race ----------
      // What a race needs to know about the people in it. Plain data: a live race never reads or writes the save.
      function brief(C,s=C.series) {
        const p=P(C); if(!p||s==='kart')return null;
        const ds=field(C,s),st=career.standings(C),rank=new Map(st.map((d,i)=>[d.name,i])),n=s==='f1'?roundsF1.length:roundsIn(C);
        const left=n-C.round,top=st[0]?.points||0,open=!st[1]||top-st[1].points<=25*left;
        const stake=d=>{
          const i=rank.get(d.name),x=st[i];
          if(!x?.points||i>3||!open||C.round<Math.max(2,n*.25)||top-x.points>25*left)return 0;
          return +(clamp(1-(top-x.points)/(8+7*left),0,1)*clamp(.3+C.round/n*.9,0,1)).toFixed(2);
        };
        const out={teams:{},drivers:{},heat:{},decisive:false};
        for(const t of LADDER[s]) {
          const cars=ds.filter(d=>d.team===t.id),o=office(t.id),x=out.teams[t.id]={authority:o.authority,fair:o.fair,word:Math.round(wordOf(C,t.id)),lean:{},views:{},keep:{}};
          for(const d of cars) {
            const kept=q=>q&&luck(C,'keep/'+s+C.round+'/'+q.id)<honour(C,t.id,q.to);
            // a favour owed counts for a lot, a promise not to be moved over is absolute, as long as the team means it
            x.lean[d.id]=Math.round(clamp(lean(C,d.id)+(kept(vow(C,d,'favour'))?45:0),-100,100));
            if(kept(vow(C,d,'noorders'))||kept(vow(C,d,'lead')))x.keep[d.id]=true;
            for(const q of cars)if(q!==d)x.views[d.id+'>'+q.id]=Math.round(view(C,d.id,q.id));
            const k=stake(d);
            if(k>=.45&&left<=3)out.decisive=true;
            out.drivers[d.id]={pro:d.professionalism,ego:d.ego,loy:d.loyalty,faith:Math.round(view(C,d.id,o.id)),trust:Math.round(view(C,o.id,d.id)),stake:k,
              crew:Math.round(view(C,crewOf(d),d.id)),soft:clamp(rep(C,d.id).yields,-4,5),...(p.shaken[d.id]===year(C)*100+C.round?{rattled:true}:{})};
          }
        }
        for(let i=0;i<ds.length;i++)for(let j=i+1;j<ds.length;j++){const h=heat(C,ds[i].id,ds[j].id);if(h>=45)out.heat[pair(ds[i].id,ds[j].id)]=Math.round(h);}
        return out;
      }
      // Races nobody drives still have a pit wall. Team-mates running together get the same calls, judged by the same tests
      // as in a live race, and the finishing order follows from what the drivers do. `list` is the order on the road.
      function stage(C,list) {
        const b=brief(C,'f1'),orders=[],hits=[]; if(!b)return {orders,clashes:hits};
        const move=(x,to)=>{list.splice(list.indexOf(x),1);list.splice(to,0,x);};
        for(const t of TEAMS_F1) {
          const [a,z]=list.filter(x=>x.d.team===t.id),at=list.indexOf(a); if(!z||list.indexOf(z)-at>2)continue;
          const g={id:t.id,t:b.teams[t.id],luck:roll(C,'wall/'+t.id)},key='wall/'+a.d.id,x=b.drivers[a.d.id],y=b.drivers[z.d.id];
          const reach=at?clamp(1-(list[at-1].run-a.run)/3,0,1):0,pos=at+1,see=(p,q)=>g.t.views[p.d.id+'>'+q.d.id]??50;
          const will=(p,q,o)=>orderWill(b.drivers[p.d.id],g.t,{view:see(p,q),worth:placeWorth(o.pos),back:!!o.back,giving:!!o.giving,roll:roll(C,key+o.k)});
          const o={k:'swap',team:t.id,from:a.d.id,to:z.d.id,why:'',deal:null,extra:null,asked:null,end:'',reply:null,back:null,lap:0,pos,tgt:null};
          const want=wallWants(b,g,a.d.id,z.d.id,reach,.3+roll(C,key+'/pace')*.7);
          if(want.v>want.bar-7&&roll(C,key+'/close')<.8) {
            o.why=want.why;o.lap=Math.max(1,Math.round(C.laps*(.4+roll(C,key+'/lap')*.35)));
            if(reach>0&&(want.why==='pace'||(want.why==='title'?!b.decisive:g.t.fair>=55))){o.deal='back';o.tgt=list[at-1].d.id;}
            const says=will(a,z,{k:'/will',pos,back:o.deal});
            o.end={obey:'done',late:'late',refuse:'refused'}[says];orders.push(o);
            if(says==='refuse')continue;
            if(x.ego>=72&&x.trust>=56&&roll(C,key+'/ask')<.4){o.asked='favour';if(roll(C,key+'/grant')<.5)o.extra='favour';}
            move(z,at);
            if(!o.deal)continue;
            if(roll(C,key+'/catch')<.14+reach*.24){o.back='caught';move(z,at-1);}
            else if(roll(C,key+'/far')<.22)o.back='far';
            else if(will(z,a,{k:'/return',pos,giving:true})==='refuse')o.back='refused';
            else {o.back='given';move(a,at);}
          } else if(list.indexOf(z)===at+1&&pos<=9&&roll(C,key+'/close')<.45) {
            // the last lap, nose to tail: hold station
            const feud=heat(C,a.d.id,z.d.id)/100;
            if(g.luck*60+(g.t.authority-65)*.5+feud*45+(pos<=4?14:0)<=44)continue;
            const says=will(z,a,{k:'/hold',pos});
            orders.push({...o,k:'hold',from:z.d.id,to:a.d.id,why:feud>.5?'feud':'points',end:says==='refuse'?'refused':'done',lap:C.laps,pos:pos+1});
            if(says==='refuse')move(z,at);
          }
        }
        // Two cars fighting for the same place sometimes touch, more often when they already dislike each other
        for(let i=0;i<list.length-1&&hits.length<4;i++) {
          const [a,z]=[list[i],list[i+1]],k='touch/'+a.d.id;
          if(roll(C,k)>.1+Math.max(0,heat(C,a.d.id,z.d.id)-20)*.0014+(a.d.aggression+z.d.aggression-150)*.001)continue;
          const wild=d=>d.aggression*.6-d.professionalism*.3+roll(C,k+d.id)*45,[by,on]=wild(z.d)>=wild(a.d)?[z,a]:[a,z];
          const even=roll(C,k+'/even')<.4,major=!even&&roll(C,k+'/major')<.34;
          hits.push({by:by.d.id,on:on.d.id,out:false,...(even?{even:true}:{major})});
          if(major){const to=Math.min(list.length-1,i+2+Math.floor(roll(C,k+'/lost')*3));move(on,to);i=to;}
        }
        return {orders,clashes:hits};
      }

      // ---------- The market ----------
      // Trust at home, a team's reputation for keeping its word and bad blood with the driver in the other seat
      function weigh(C,p,t,other,home) {
        if(!P(C))return {score:0,desire:0};
        const o=office(t.id),open=P(C).eye[p.id];let score=0,desire=(wordOf(C,t.id)-o.word)*.12;
        if(home) {
          score+=clamp((view(C,o.id,p.id)-base(C,o.id,p.id,true))*.08,-3,2);
          desire+=clamp((view(C,p.id,o.id)-base(C,p.id,o.id,true))*.4,-16,6);
        } else {
          score+=standing(C,o,p.id)*.16;
          if(open){score+=1.2;desire+=9;}
        }
        const h=other?heat(C,p.id,other.id):0;
        if(h>55){score-=(h-55)*.1;desire-=(h-50)*.2*p.ego/70;}
        return {score,desire};
      }
      // A signature: the promise that came with it, and the driver who loses the seat
      function signed(C,i,p,offer) {
        if(!P(C))return;
        const t=teamAt(i),y=year(C),old=person(C,C.market.grid[i]),home=old?.id===p.id;
        const clause=p===C.driver?offer.clause:clauseFor(C,p,t,offer.role,offer.end-y,p.id+y);
        if(clause)pledge(C,clause.kind,t.id,p,'contract',{start:y+1,end:offer.end,goal:clause.goal,s:'f1'});
        delete P(C).eye[p.id];
        if(home){nudge(C,p.id,bossOf(t.id),3);return;}
        if(p.deal&&p.team&&policies[p.team]){nudge(C,bossOf(p.team),p.id,-6);note(C,'leaving',p,null,p.team,{to:t.id});}
        if(old&&!old.retiring&&!next(C,old.id)){nudge(C,old.id,p.id,-6);stir(C,old.id,p.id,8,'seat');nudge(C,old.id,bossOf(t.id),-9);}
      }
      // Losing a seat in the middle of a season is remembered for a long time
      function dropped(C,old,p,team) {
        if(!P(C))return;
        nudge(C,old.id,p.id,-9);stir(C,old.id,p.id,14,'seat');nudge(C,old.id,bossOf(team),-20);mark(C,old.id,bossOf(team),'seat',9);
        for(const q of P(C).promises)if(q.state==='open'&&q.to===old.id&&q.team===team)q.state='void';
        note(C,'dropped',old,p,team);
        if(old===C.driver||p===C.driver)P(C).desk=[];
        // a question about life in the garage makes no sense once that team-mate has gone
        else P(C).desk=P(C).desk.filter(q=>!(q.k==='press'&&[old.id,p.id].includes(q.x.other)&&['mate','status','mateAhead','mateBehind'].includes(q.x.q)));
      }

      // ---------- Seasons and saves ----------
      function start(C) {
        const m=C.market,y=year(C),fresh=!m.politics,p=m.politics??={v:1,year:0,serial:0,views:{},heat:{},marks:[],lean:{},pairs:{},word:{},promises:[],desk:[],past:[],
          log:[],claims:[],eye:{},drift:{},rep:{},asked:{},pact:{},shaken:{},barbs:{},parts:{},sharp:-1,backed:0,talks:{year:0,round:0,list:[]}};
        if(p.year===y)return C;
        const everyone=[...Object.values(m.people),...['f2','f3','kart'].flatMap(s=>m.juniors[s]),...(m.bridge||[]),C.driver];
        // Drivers in a save from before this update get their character now. The real grid has it written down.
        for(const d of everyone)if(d.ego==null||d.professionalism==null) {
          const known=profilesF1.find(q=>q.id===d.id)||temper(d.id,d);
          d.professionalism=known.professionalism;d.ego=known.ego;
        }
        p.year=y;
        if(!fresh) {
          const here=new Set(everyone.map(d=>d.id)),known=id=>id.includes('/')||here.has(id);
          for(const k of Object.keys(p.views)) {
            const [a,b]=k.split('>');
            // an engineer stays with the car: a driver who changes team starts again with a new one
            const eng=[a,b].find(id=>id.startsWith('eng/')),d=eng===a?b:a;
            if(!known(a)||!known(b)||eng&&find(C,d)?.team!==eng.split('/')[1]){delete p.views[k];continue;}
            p.views[k]=tenth(p.views[k]+(base(C,a,b)-p.views[k])*.25);
          }
          for(const [k,x] of Object.entries(p.heat)) {
            x.h=tenth(x.h*.66);delete x.met;
            if(x.h<5||k.split('|').some(id=>!here.has(id)))delete p.heat[k];
          }
          p.marks=p.marks.filter(q=>known(q.a)&&known(q.b)&&weight(C,q)>1);
          for(const id of Object.keys(p.drift))if(!here.has(id))delete p.drift[id];
          for(const [id,r] of Object.entries(p.rep)) {
            for(const k in r)r[k]=+(r[k]*.8).toFixed(2)||0;
            if(!here.has(id)||Object.values(r).every(v=>Math.abs(v)<.15))delete p.rep[id];
          }
          for(const id of Object.keys(p.word)){p.word[id]=tenth(p.word[id]+(office(id).word-p.word[id])*.15);}
          for(const q of p.promises)if(q.state==='open'&&(q.end<y||q.via!=='contract'))q.state='void';
        }
        Object.assign(p,{lean:{},pairs:{},desk:[],claims:[],eye:{},asked:{},pact:{},shaken:{},barbs:{},parts:{},sharp:-1,talks:{year:y,round:0,list:[]}});
        if(fresh) {
          // The contracts the grid arrives with carry promises too
          grid(C).forEach((d,i)=>{
            if(d===C.driver||!d.deal)return;
            const t=teamAt(i),clause=clauseFor(C,d,t,seatRole(t,partner(C,i),plan(C,t),i),d.deal.end-y+1,'opening/'+d.id);
            if(clause)pledge(C,clause.kind,t.id,d,'contract',{start:y,end:d.deal.end,goal:clause.goal,s:'f1'});
          });
        }
        const f1=C.series==='f1'?C:world(C);
        favour(f1,'f1',!f1.results.length);
        if(C.series!=='f1')favour(C,C.series,!C.results.length);
        return C;
      }

      // ---------- What the screens show ----------
      const heard=(C,name)=>P(C).log.filter(n=>n.who===name||n.other===name);
      function circle(C) {
        if(!P(C)||!racing(C))return null;
        const me=C.driver,o=office(me.team),eng=crewFor(me.team,me.seat);
        const link=(id,x)=>({id,view:view(C,id,me.id),back:view(C,me.id,id),topics:topics(C,id),scene:context(C,id),...x});
        const human=q=>link(q.id,{name:q.name,team:q.team,num:q.num,character:character(q),rep:repute(C,q.id),heat:heat(C,me.id,q.id),why:reasons(C,me.id,q.id),
          pact:P(C).pact[pair(me.id,q.id)]===year(C),log:heard(C,q.name).filter(n=>n.who===C.name||n.other===C.name).slice(0,6)});
        const others=field(C,C.series).filter(d=>d.team!==me.team).map(human);
        const rivals=others.filter(q=>q.heat>=26).sort((a,b)=>b.heat-a.heat).slice(0,5);
        const allies=others.filter(q=>!rivals.includes(q)&&q.view>=59).sort((a,b)=>b.view-a.view).slice(0,3);
        return {left:talksLeft(C),over:career.done(C),lean:lean(C,me.id),place:position(C,me),rep:{...rep(C,me.id),k:repute(C,me.id)},
          boss:link(o.id,{name:o.name,team:o.team,authority:o.authority,fair:o.fair,word:wordOf(C,o.team)}),
          crew:link(crewOf(me),{name:eng.name,team:me.team}),mates:matesOf(C,me).map(human),rivals,allies,
          rest:others.filter(q=>!rivals.includes(q)&&!allies.includes(q))};
      }
      function paddock(C,s=C.series) {
        if(!P(C))return null;
        const ds=field(C,s),pairs=[];
        for(let i=0;i<ds.length;i++)for(let j=i+1;j<ds.length;j++) {
          const [a,b]=[ds[i],ds[j]],h=heat(C,a.id,b.id);
          if(h>=20)pairs.push({a:a.name,b:b.name,ids:[a.id,b.id],teams:[a.team,b.team],heat:h,why:reasons(C,a.id,b.id),mates:a.team===b.team,mine:mine(C,a)||mine(C,b)});
        }
        return {rivalries:pairs.sort((a,b)=>b.heat-a.heat),log:P(C).log,
          teams:LADDER[s].map(t=>({...office(t.id),id:t.id,boss:office(t.id).name,name:t.name,word:wordOf(C,t.id),
            drivers:ds.filter(d=>d.team===t.id).map(d=>({id:d.id,name:d.name,character:character(d),rep:repute(C,d.id),lean:lean(C,d.id),trust:view(C,bossOf(t.id),d.id),
              faith:view(C,d.id,bossOf(t.id)),eye:!!P(C).eye[d.id],mine:mine(C,d)}))}))};
      }
      // Promises made to you, and what other drivers were promised and did not get
      const promises=C=>({yours:P(C).promises.filter(q=>q.to===C.driver.id),
        others:P(C).promises.filter(q=>q.to!==C.driver.id&&q.state==='broken').map(q=>({...q,name:find(C,q.to)?.name})).filter(q=>q.name)});
      const nameOf=(C,id)=>id.startsWith('boss/')?office(id.slice(5)).name:id.startsWith('eng/')?crewFor(...id.split('/').slice(1)).name:find(C,id)?.name||'';
      return {start,round,tell,share,brief,stage,weigh,signed,dropped,clauses,askClause,answer,talk,topics,circle,paddock,promises,talksLeft,nameOf,
        character,repute,rep:(C,id)=>P(C)?rep(C,id):NOREP,office,view,heat,lean,wordOf,vow,pledge,settle,reasons,respond,nudge,stir,shift,mood,
        desk:C=>P(C)?.desk||[],past:C=>P(C)?.past||[],claim:(C,q)=>claim(C,C.driver,q),sharp:C=>P(C)?.sharp===C.round,eye:(C,id)=>P(C)?.eye[id]||null};
    }
    const press=makePress(), politics=makePolitics();

    const takenName=name=>[profilesF1,profilesF2,profilesF3,profilesKart].some(s=>s.some(p=>p.name.toLowerCase()===name.toLowerCase()));
    return {press,politics,takenName,policies,terms,setup,year,grid,review,value,evidence,standing,next,action,
      trackRecord,pressureNote,assessment,report,contact,academy,coaching,reserveRound,finishRound,close,background,graduateSeats,rollover};
  }
  career.market=makeMarket();
  career.politics=career.market.politics;


  if (snapshot) {
    T = snapshot.track; W = T.W; WALL = T.def.wall;
    T.w = i => ((i % T.n) + T.n) % T.n;
    Object.assign(PROF, snapshot.profiles);
  } else setTrack(KART ? 'lonnato' : 'ridgeway');
  return { SERIES, get T() { return T; }, get W() { return W; }, get WALL() { return WALL; }, P, H, WX, WY, TEAMS, PUS, ERS, ERS_MODES, DRIVERS, SEATS, LADDER, ABOVE, TRACKS: TRACK_INFO, setTrack, trace: id => trace(TRACKS.find(t => t.id === id)),
    profiles, driverMarket, developDriver, overall, weights, ageAt,
    qualify, qualifyingSnapshot, qualifyingOrder, qualifyingRow, ghostHz,
    ground, career, weather, COMPOUNDS, strategy, cleanPlan, pitDistance, pitWindow, changePlan, pitCommand, createRace, update, standings, reset, retire, total, deploySC: R => deploySC(R, leaderOf(R)), orderReply, orderOdds, wallReport, contacts, crewFor, tq, offAll, turnOf, carStats, carP, profFor };
}
// The series (F1, F2 or F3) is picked at page load: the hash `series=` wins, then the saved settings.
const SLIPSTREAM_SERIES = (() => {
  try {
    if (typeof location !== 'undefined') {
      const h = new URLSearchParams(location.hash.slice(1)).get('series');
      if (h === 'f1' || h === 'f2' || h === 'f3' || h === 'kart') return h;
    }
    if (typeof localStorage !== 'undefined') { const v = JSON.parse(localStorage.getItem('slipstream-hyper') || '{}').series; if (v === 'f2' || v === 'f3' || v === 'kart') return v; }
  } catch (e) {}
  return 'f1';
})();
const SIM = createSimulation(null, SLIPSTREAM_SERIES);
