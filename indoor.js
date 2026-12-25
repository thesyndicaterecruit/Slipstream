  // ---------- An indoor venue: the hall, the decks that carry the upper road, race control, pits, signals and cameras ----------
  // Laid out in the pixels of the venue's circuit map, the same units as `way` in sim.js. plan(x, y) gives metres in the scene.
  const HALL = INDOOR && (() => {
    const U = T.def._unit, [OX, OY] = T.def.way[0], plan = (x, y) => [(x - OX) * U, (y - OY) * U];
    const BLUE = 0x12a5e0, NAVY = 0x0b1c2e, WHITE = 0xe9eef3, STEEL = 0x59636f, IRON = 0x1f54a8, BLACK = 0x121419, WRAP = 1.9;
    const lin = c => L(c).toArray(), neon = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), yaw = i => Math.atan2(T.fx[i], T.fz[i]);
    const EDGE = .74, SLAB = .34, { x0: X0, x1: X1, z0: Z0, z1: Z1, eaves: EAVES } = CEILING, RIDGE = 12, PIT = [...plan(400, 276), ...plan(706, 350)];
    // every other piece of road near a point, closest first: what stands or passes there
    const roads = (x, z, reach) => { const out = []; for (let j = 0; j < T.n; j++) { const d = Math.hypot(T.px[j] - x, T.pz[j] - z); if (d < reach) out.push([d, j]); } return out; };

    // The road between two of its own bends can be tighter than its barrier is deep: d metres behind the barrier on side s, or the middle of the bend.
    const behind = (i, s, d) => { const k = T.k[i] * s, far = WL(i) + d; return s * (k > .02 ? Math.max(WL(i), Math.min(far, 1 / k - .15)) : far); };

    const columns = [];   // [x, z] of everything a camera should not stand behind

    // ----- the decks and ramps -----
    {
      const side = [], under = [], glowq = [], ledge = [], steelwork = [], lamps = [], mesh = [], rail = [];
      for (let i = 0; i < T.n; i++) {
        const j = (i + 1) % T.n, a = T.y[i], b = T.y[j];
        if (a < .03 && b < .03) continue;
        const e = WL(i) + EDGE, closed = Math.min(a, b) < 2.05 && !roads(T.px[i], T.pz[i], 10.2).some(([, k]) => T.y[k] < a - 1.4);
        const lowA = closed ? 0 : a - SLAB, lowB = closed ? 0 : b - SLAB;
        for (const s of [1, -1]) {
          const p0 = behind(i, s, EDGE), p1 = behind(j, s, EDGE);
          side.push({ p: [at(i, p0, .012), at(i, p0, lowA - a), at(j, p1, .012), at(j, p1, lowB - b)], uv: [[i * T.ds / 3, a / 3], [i * T.ds / 3, lowA / 3], [(i + 1) * T.ds / 3, b / 3], [(i + 1) * T.ds / 3, lowB / 3]] });
          glowq.push({ p: [at(i, p0 + s * .012, -.07), at(i, p0 + s * .012, -.13), at(j, p1 + s * .012, -.07), at(j, p1 + s * .012, -.13)] });
          ledge.push({ p: [at(i, s * WL(i), .006), at(i, p0, .006), at(j, s * WL(j), .006), at(j, p1, .006)] });
          // a guard rail and wire mesh on top of the barrier, once a fall would matter
          if (Math.max(a, b) > .5) {
            const r0 = behind(i, s, EDGE - .06), r1 = behind(j, s, EDGE - .06);
            mesh.push({ p: [at(i, r0, 1.5), at(i, r0, .06), at(j, r1, 1.5), at(j, r1, .06)], uv: [[i * .55, 1], [i * .55, 0], [(i + 1) * .55, 1], [(i + 1) * .55, 0]] });
            for (const y of [1.5, .8]) rail.push({ p: [at(i, r0, y), at(i, r0, y - .05), at(j, r1, y), at(j, r1, y - .05)] });
            if (i % 2 === 0) { const [x, y, z] = at(i, r0, 0), u = T.fx[i] * .03, v = T.fz[i] * .03; rail.push({ p: [[x - u, y + 1.5, z - v], [x - u, y, z - v], [x + u, y + 1.5, z + v], [x + u, y, z + v]] }); }
          }
        }
        if (closed) continue;
        under.push({ p: [at(i, behind(i, -1, EDGE), -SLAB), at(i, behind(i, 1, EDGE), -SLAB), at(j, behind(j, -1, EDGE), -SLAB), at(j, behind(j, 1, EDGE), -SLAB)] });
        const h = yaw(i), top = a - SLAB;
        if (i % 4 === 0) {
          // a cross beam, and a column under each end where the road below leaves room. Otherwise the beam reaches out to the first gap.
          const ends = [1, -1].map(s => { for (let lat = e - .12; lat < e + 6; lat += .3) { const p = at(i, s * lat, 0); if (!roads(p[0], p[2], WL(i) + EDGE + .14).some(([d, k]) => T.y[k] < a + 1.2 && Math.min(Math.abs(k - i), T.n - Math.abs(k - i)) * T.ds > 14)) return s * lat; } return 0; });
          const l = ends[0] || e, r = ends[1] || -e, m = at(i, (l + r) / 2, 0);
          steelwork.push(tint(put(box(l - r + .2, .24, .16), m[0], top - .12, m[2], 0, h), lin(IRON)));
          for (const lat of ends) if (lat) { const p = at(i, lat, 0); columns.push([p[0], p[2]]); steelwork.push(tint(put(box(.2, top - .24, .2), p[0], (top - .24) / 2, p[2], 0, h), lin(IRON)), tint(put(box(.32, WRAP, .32), p[0], WRAP / 2, p[2], 0, h), lin(BLACK))); }
        } else if (i % 4 === 2) for (const lat of [-2, 2]) { const p = at(i, lat, 0); lamps.push(put(box(.16, .05, 1.7), p[0], top - .03, p[2], 0, h)); }
      }
      const panel = draw(256, 256, (g, w, h) => { g.fillStyle = '#c3ccd6'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(12,22,38,.4)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 2, 0, 2, h); } });
      add(quads(side), std({ map: panel, color: L(0x35507a), roughness: .62, metalness: .2, side: THREE.DoubleSide }), true);
      add(quads(under), std({ color: L(0x8f9aa6), roughness: .8, side: THREE.DoubleSide }), true);
      add(quads(glowq), Object.assign(neon(0x3fc4ff), { side: THREE.DoubleSide }), false, false);
      add(merge(steelwork), std({ vertexColors: true, roughness: .5, metalness: .35 }), true);
      if (lamps.length) add(merge(lamps), neon(0xf4f8ff), false, false);
      add(quads(ledge), std({ color: L(0x2a2e34), roughness: .6, side: THREE.DoubleSide }));
      add(quads(rail), std({ color: L(0xaeb7c1), roughness: .4, metalness: .6, side: THREE.DoubleSide }));
      add(quads(mesh), new THREE.MeshBasicMaterial({ map: fenceT, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .5 }), false, false);
    }

    // ----- the barrier: a low black skirt with a row of tyres standing behind it, and a padded tub on the inside of a tight bend -----
    let detail;
    {
      const skirt = [], lip = [], pad = [], tyres = [], tilt = rng(71);
      for (let i = 0; i < T.n; i++) {
        const j = (i + 1) % T.n, u = i * T.ds / 2.5, v = u + T.ds / 2.5;
        for (const s of [1, -1]) {
          const a = s * WL(i), b = s * WL(j), tub = q => T.k[q] * s > .085;
          skirt.push({ p: [at(i, a, .38), at(i, a, 0), at(j, b, .38), at(j, b, 0)], uv: [[u, 1], [u, 0], [v, 1], [v, 0]] });
          lip.push({ p: [at(i, a, .38), at(i, a + s * .035, .38), at(j, b, .38), at(j, b + s * .035, .38)] });
          if (tub(i) && tub(j)) {
            const c = behind(i, s, .3), d = behind(j, s, .3), w = i / 2, x = w + .5, face = (y0, y1, l0, l1, m0, m1) => pad.push({ p: [at(i, l0, y0), at(i, l1, y1), at(j, m0, y0), at(j, m1, y1)], uv: [[w, 1], [w, 0], [x, 1], [x, 0]] });
            face(.56, .38, a - s * .02, a - s * .02, b - s * .02, b - s * .02); face(.56, .56, c, a - s * .02, d, b - s * .02); face(.38, .56, c, c, d, d);
          }
        }
      }
      // where another road at the same height is close, its own barrier is already there
      for (const s of [1, -1]) for (let q = 0; q < T.len; q += .262) {
        const i = Math.floor(q / T.ds) % T.n, f = q - i * T.ds, l = WL(i) + .37, k = T.k[i] * s; if (k > .085 || 1 - k * l < .3) continue;
        const [x, y, z] = atS(q, s * l, 0);
        if (roads(x, z, WL(i) + .3).some(([, m]) => Math.abs(T.y[m] - y) < 1.4)) continue;
        tyres.push([x, y + .315, z, yaw(i) + (tilt() - .5) * .16, (tilt() - .5) * .3]);
      }
      const rubber = draw(512, 64, (g, w, h) => { g.fillStyle = '#23262b'; g.fillRect(0, 0, w, h); for (let k = 0; k < 240; k++) { g.fillStyle = `rgba(${tilt() < .3 ? '120,128,138' : '0,0,0'},${tilt() * .16})`; g.fillRect(tilt() * w, tilt() * h, 10 + tilt() * 70, 1.5); }
        g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(4, 0, 2, h); g.fillStyle = 'rgba(190,198,208,.75)'; for (const x of [22, w / 2, w - 22]) for (const y of [16, 48]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } });
      const foam = draw(128, 32, (g, w, h) => { g.fillStyle = '#19aede'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,30,60,.55)'; g.fillRect(0, 0, 7, h); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(7, 3, w - 7, 6); });
      add(quads(skirt), std({ map: rubber, roughness: .5, side: THREE.DoubleSide }), true);
      add(quads(lip), std({ color: L(0x3b4149), roughness: .5, side: THREE.DoubleSide }), false);
      if (pad.length) add(quads(pad), std({ map: foam, roughness: .45, side: THREE.DoubleSide }), true);
      // a tyre stands on its tread, its axle along the road
      const ring = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n).rotateX(Math.PI / 2);
      const full = ring([[.24, -.108], [.31, -.07], [.31, .07], [.24, .108]], 11), plain = ring([[.26, -.11], [.315, 0], [.26, .11]], 8);
      const row = new THREE.InstancedMesh(full, std({ color: L(0x1b1d21), roughness: .72, envMapIntensity: .8, side: THREE.DoubleSide }), tyres.length);
      tyres.forEach(([x, y, z, h, r], n) => row.setMatrixAt(n, _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(r, h, 0, 'YXZ')), _s.set(1, 1, 1))));
      row.receiveShadow = true; scene.add(row); cullInstances(row, .5);
      detail = fine => { row.geometry = fine ? full : plain; };
    }

    // ----- the hall itself -----
    const cladding = draw(512, 1024, (g, w, h) => {
      // top to bottom: ribbed cladding, a white line, the painted dado
      const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#2b343e'); grad.addColorStop(.75, '#5d6874'); g.fillStyle = grad; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(8,14,24,.34)'; g.fillRect(x, 0, 9, h * .75); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 11, 0, 4, h * .75); }
      g.fillStyle = '#e9eef3'; g.fillRect(0, h * .745, w, h * .012);
      g.fillStyle = '#12a5e0'; g.fillRect(0, h * .757, w, h * .03);
      g.fillStyle = '#0d2036'; g.fillRect(0, h * .787, w, h * .213);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, h * .985, w, h * .015);
    });
    {
      const wall = (ax, az, bx, bz) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / 6); return { p: [[ax, EAVES + 1.8, az], [ax, 0, az], [bx, EAVES + 1.8, bz], [bx, 0, bz]], uv: [[0, 1], [0, 0], [n, 1], [n, 0]] }; };
      add(quads([wall(X0, Z0, X1, Z0), wall(X1, Z0, X1, Z1), wall(X1, Z1, X0, Z1), wall(X0, Z1, X0, Z0)]), std({ map: cladding, roughness: .75, metalness: .15, side: THREE.DoubleSide }), false);
      add(quads([{ p: [[X0, RIDGE, Z0], [X1, RIDGE, Z0], [X0, RIDGE, Z1], [X1, RIDGE, Z1]] }]), std({ color: L(0x202832), roughness: .95, side: THREE.DoubleSide }), false, false);
      // roof trusses, purlins, two air ducts, and columns wherever the floor is clear of track
      const steelRoof = [], duct = [], feet = [], lights = [], span = Z1 - Z0, bays = Math.round((X1 - X0) / 14);
      for (let k = 1; k < bays; k++) {
        const x = X0 + (X1 - X0) * k / bays;
        for (const y of [EAVES, RIDGE - .25]) steelRoof.push(put(box(.2, .2, span), x, y, (Z0 + Z1) / 2));
        const m = Math.round(span / 3.2); for (let q = 0; q < m; q++) { const len = span / m, up = RIDGE - .25 - EAVES; steelRoof.push(put(box(.1, Math.hypot(len, up), .1), x, EAVES + up / 2, Z0 + (q + .5) * len, (q % 2 ? 1 : -1) * Math.atan2(len, up))); }
        if (k % 2) for (let z = Z0 + 19; z < Z1 - 8; z += 22) { const near = [0, 1.5, -1.5, 3, -3, 4.5, -4.5].find(d => clearance(x, z + d) > 1.4 && !(x > PIT[0] && x < PIT[2] && z + d > PIT[1] && z + d < PIT[3])); if (near === undefined) continue; columns.push([x, z + near]);
          feet.push(tint(put(box(.34, EAVES, .34), x, EAVES / 2, z + near), lin(IRON)), tint(put(box(.48, WRAP, .48), x, WRAP / 2, z + near), lin(BLACK))); }
      }
      for (let z = Z0 + 5; z < Z1; z += 9) steelRoof.push(put(box(X1 - X0, .16, .12), (X0 + X1) / 2, RIDGE - .1, z));
      for (const f of [.27, .73]) { const z = Z0 + span * f; duct.push(put(new THREE.CylinderGeometry(.55, .55, X1 - X0 - 8, 14, 1, true), (X0 + X1) / 2, EAVES - .75, z, 0, 0, Math.PI / 2)); for (let x = X0 + 8; x < X1 - 5; x += 7) duct.push(put(new THREE.CylinderGeometry(.6, .6, .12, 14, 1, true), x, EAVES - .75, z, 0, 0, Math.PI / 2)); }
      for (let a = 0; a < CEILING.nx; a++) for (let b = 0; b < CEILING.nz; b++) lights.push([X0 + 6 + a * CEILING.dx, Z0 + 6 + b * CEILING.dz]);
      add(merge(steelRoof), std({ color: L(0x2c4a7c), roughness: .6, metalness: .4 }), false);
      add(merge(duct), std({ color: L(0xb9c2cb), roughness: .32, metalness: .75, side: THREE.DoubleSide }), false);
      add(merge(feet), std({ vertexColors: true, roughness: .55, metalness: .25 }), true);
      const tube = new THREE.InstancedMesh(box(3.4, .07, .3), neon(0xf6faff), lights.length); lights.forEach(([x, z], n) => tube.setMatrixAt(n, _m4.makeTranslation(x, EAVES - .3, z))); scene.add(tube);
    }
    // a sign on a plane; angle 0 faces +z
    const sign = (x, y, z, w, h, angle, texture, lit) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: texture, transparent: true }) : std({ map: texture, transparent: true, roughness: .6 })); m.position.set(x, y, z); m.rotation.y = angle; scene.add(m); return m; };
    const words = (a, b, w = 1024, h = 256) => draw(w, h, g => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = `italic 700 ${h * .74}px ${FONT}`; g.fillText(a, w * .5, h * (b ? .42 : .53), w * .96); if (b) { g.fillStyle = '#5fd0ff'; g.font = `600 ${h * .2}px ${FONT}`; g.fillText(b, w * .5, h * .88, w * .96); } });
    const brand = words('TEEMSPORT', 'INDOOR KARTING  ·  WORRINGTON');
    sign(plan(560, 0)[0], 6.6, Z0 + .08, 26, 6.5, 0, brand); sign(plan(330, 0)[0], 6.4, Z1 - .08, 24, 6, Math.PI, brand); sign(plan(860, 0)[0], 6.4, Z1 - .08, 24, 6, Math.PI, brand);
    sign(X0 + .08, 6.6, plan(0, 390)[1], 22, 5.5, Math.PI / 2, brand); sign(X1 - .08, 6.6, plan(0, 390)[1], 22, 5.5, -Math.PI / 2, brand);
    // the fire exits, where the map has them
    {
      const exitT = draw(256, 128, (g, w, h) => { g.fillStyle = '#0c9a46'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(12, 12, 84, 104); g.fillStyle = '#0c9a46'; g.beginPath(); g.arc(58, 34, 9, 0, 7); g.fill(); g.lineWidth = 11; g.lineCap = 'round'; g.strokeStyle = '#0c9a46'; g.beginPath(); g.moveTo(54, 50); g.lineTo(50, 74); g.lineTo(68, 88); g.lineTo(64, 106); g.moveTo(50, 74); g.lineTo(34, 100); g.moveTo(34, 62); g.lineTo(54, 52); g.lineTo(76, 64); g.stroke();
        g.strokeStyle = g.fillStyle = '#fff'; g.beginPath(); g.moveTo(120, 64); g.lineTo(206, 64); g.stroke(); g.beginPath(); g.moveTo(202, 34); g.lineTo(240, 64); g.lineTo(202, 94); g.fill(); });
      const doorT = draw(128, 192, (g, w, h) => { g.fillStyle = '#d6dde4'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a949e'; g.fillRect(8, 8, w - 16, h - 8); g.fillStyle = '#6f7983'; g.fillRect(w / 2 - 2, 8, 4, h); g.fillStyle = '#2a3440'; g.fillRect(16, 96, 40, 8); g.fillRect(72, 96, 40, 8); });
      for (const [x, y, wall] of [[420, 0, 'top'], [877, 0, 'top'], [0, 272, 'left'], [0, 437, 'left'], [514, 0, 'foot']]) {
        const [px, pz] = plan(x, y), p = wall === 'top' ? [px, Z0 + .1, 0] : wall === 'foot' ? [px, Z1 - .1, Math.PI] : [X0 + .1, pz, Math.PI / 2];
        sign(p[0], 2.95, p[1], 1.5, .75, p[2], exitT, true); sign(p[0], 1.2, p[1], 1.7, 2.4, p[2], doorT);
      }
    }
    // a glazed viewing gallery along the wall behind the start
    {
      const x0 = plan(715, 0)[0], x1 = plan(1035, 0)[0], w = x1 - x0, cx = (x0 + x1) / 2, z = Z0 + 5.4, parts = [];
      parts.push(tint(put(box(w, .35, 5.4), cx, 3.1, Z0 + 2.7), lin(NAVY)), tint(put(box(w, .4, 5.6), cx, 6.5, Z0 + 2.8), lin(NAVY)), tint(put(box(w, .14, .06), cx, 3.35, z + .03), lin(BLUE)));
      for (let x = x0; x <= x1 + .01; x += w / 24) parts.push(tint(put(box(.1, 3.1, .1), x, 4.85, z), lin(0x2a3644)));
      for (let x = x0 + 1; x <= x1; x += w / 9) parts.push(tint(put(box(.3, 3, .3), x, 1.5, z - .3), lin(0x8d98a5)));
      add(merge(parts), std({ vertexColors: true, roughness: .5, metalness: .2 }), false);
      const people = [], m = Math.round(w / 14); for (let k = 0; k < m; k++) { const g = new THREE.PlaneGeometry(w / m, 1.75), uv = g.attributes.uv; for (let q = 0; q < 4; q++) uv.setX(q, uv.getX(q) * .5 + (k % 2) * .5); people.push(put(g, x0 + (k + .5) * w / m, 4.05, z - .7)); }
      add(merge(people), crowdMat, false, false);
      add(put(new THREE.PlaneGeometry(w, 3), cx, 4.8, Z0 + .3), std({ color: L(0x31445a), emissive: L(0x3b4a5c), roughness: .9 }), false, false);
      add(merge([put(box(w - 2, .05, .16), cx, 6.24, Z0 + 1.8), put(box(w - 2, .05, .16), cx, 6.24, Z0 + 3.8)]), neon(0xfff1d8), false, false);
      add(put(new THREE.PlaneGeometry(w, 3), cx, 4.85, z + .02), new THREE.MeshStandardMaterial({ color: L(0x6f93b5), transparent: true, opacity: .16, roughness: .08, metalness: .5, depthWrite: false }), false, false);
    }

    // ----- the infield: pit lane, race control, marshals -----
    {
      const paint = [], q = (x, y, x2, y2, c, h = .008) => { const [a, b] = plan(x, y), [c2, d] = plan(x2, y2); paint.push({ p: [[a, h, d], [c2, h, d], [a, h, b], [c2, h, b]], c: lin(c) }); };
      q(405, 298, 700, 340, 0x0f4c78); q(545, 285, 700, 298, 0x0f4c78); q(405, 331.5, 700, 336, 0xb88200, .012);
      const wallq = []; for (const [xa, xb, y] of [[405, 545, 297], [545, 700, 284], [405, 700, 341]]) for (let x = xa, k = 0; x < xb - 1; x += (xb - xa) / Math.round((xb - xa) / 5.2), k++) {
        const [a, b] = plan(x, y); wallq.push(tint(put(box(1.19, .38, .1), a + .6, .19, b), lin(BLACK))); }
      add(merge(wallq), std({ vertexColors: true, roughness: .7 }), true);
      for (let k = 0; k < 14; k++) q(440 + k * 7.6, 300, 440.6 + k * 7.6, 313, 0xe9eef3, .012);
      q(405, 160, 675, 262, 0x1b2f45);
      add(quads(paint, true), std({ vertexColors: true, roughness: .42 }));
      const chargers = []; for (let k = 0; k < 13; k++) { const [a, b] = plan(444 + k * 7.6, 299.5), c = (w, h, d, x, y, z, col) => chargers.push(tint(put(box(w, h, d), a + x, y, b + z), lin(col)));
        c(.62, 1.75, .36, 0, .875, 0, BLACK); c(.34, .22, .06, 0, 1.36, .2, 0x2b3038); c(.1, .2, .12, .06, 1.34, .26, 0xe9eef3); c(.05, .66, .05, .13, .98, .24, 0x0a0b0d); c(.3, .05, .02, -.1, 1.62, .19, 0x2ee06a); }
      add(merge(chargers), std({ vertexColors: true, roughness: .45 }), true);
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), std({ map: words('PIT LANE'), transparent: true, roughness: .6, depthWrite: false })), [lx, lz] = plan(604, 317); lane.position.set(lx, .016, lz); lane.rotation.x = -Math.PI / 2; scene.add(lane);
      // race control: a cabin on legs over the pit wall, with a stair
      const [x, z] = plan(514, 262), parts = [], c = (w, h, d, a, b, e, col, r = 0) => parts.push(tint(put(box(w, h, d), x + a, b, z + e, r), lin(col)));
      c(7.4, .3, 4.6, 0, 2.55, 0, NAVY); c(7.6, .3, 4.8, 0, 5.35, 0, NAVY); c(7.3, 1, .12, 0, 3.15, 2.2, WHITE); c(7.3, 2.6, .12, 0, 4, -2.2, WHITE); for (const s of [-1, 1]) c(.12, 1, 4.4, s * 3.6, 3.15, 0, WHITE);
      for (const a of [-3.4, 3.4]) for (const b of [-2, 2]) { c(.22, 2.5, .22, a, 1.25, b, STEEL); c(.14, 1.7, .14, a * 1.05, 4.45, b * 1.07, NAVY); }
      for (let k = 0; k < 9; k++) c(.32, .06, 1.1, -4 - k * .32, 2.45 - k * .28, -1.3, STEEL);
      c(7.3, .3, .05, 0, 2.95, 2.28, BLUE);
      add(merge(parts), std({ vertexColors: true, roughness: .55 }), true);
      add(merge([put(box(7.1, 1.6, .05), x, 4.42, z + 2.22), put(box(.05, 1.6, 4.3), x - 3.62, 4.42, z), put(box(.05, 1.6, 4.3), x + 3.62, 4.42, z)]), new THREE.MeshStandardMaterial({ color: L(0x7fa6c8), transparent: true, opacity: .3, roughness: .1, metalness: .6 }), false, false);
      sign(x, 5.95, z + 2.42, 5.4, .95, 0, words('RACE CONTROL', '', 1024, 180), true);
      const screens = draw(512, 128, (g, w, h) => { g.fillStyle = '#07101c'; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { g.fillStyle = ['#1b86c9', '#26c36b', '#f0b429', '#1b86c9'][k]; for (let n = 0; n < 8; n++) g.fillRect(k * 128 + 10, 12 + n * 13, 30 + (n * 37 + k * 23) % 70, 7); } });
      sign(x, 4.6, z - 2.1, 6, 1.5, 0, screens, true);
      // marshal posts, where the map puts them
      const post = [], mark = draw(128, 128, (g, w) => { g.clearRect(0, 0, w, w); g.fillStyle = '#ff9f0a'; g.beginPath(); g.arc(w / 2, w / 2, w * .48, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 88px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', w / 2, w * .54); });
      for (const [mx, my] of [[434, 227], [670, 322]]) { const [a, b] = plan(mx, my); post.push(tint(put(box(1.9, .5, 1.9), a, .25, b), lin(0x2a3644)), tint(put(box(1.9, .08, 1.9), a, .52, b), lin(0xff9f0a)));
        for (const [s, t] of [[-.9, -.9], [.9, -.9], [.9, .9], [-.9, .9]]) post.push(tint(put(box(.07, 1.1, .07), a + s, 1.05, b + t), lin(0xc7ced6))); for (const t of [-.9, .9]) post.push(tint(put(box(1.86, .06, .06), a, 1.58, b + t), lin(0xc7ced6))); sign(a, 2.15, b, .95, .95, 0, mark, true).material.side = THREE.DoubleSide; }
      add(merge(post), std({ vertexColors: true, roughness: .6 }), true);
    }

    // ----- light signals: a panel beside the road at each place the map shows one, driven by race control -----
    // [map x, map y, the corner it stands by]. Green while the road ahead is clear, amber through a yellow flag, red when the race is stopped.
    const signals = [[1055, 234, 1], [760, 317, 3], [937, 396, 5], [514, 471, 10.6], [183, 536, 13], [254, 300, 16.4], [389, 238, 19], [374, 408, 21], [80, 243, 26], [264, 336, 28], [216, 484, 32], [527, 389, 35.4], [725, 389, 36]].map(([x, y, c]) => {
      const [px, pz] = plan(x, y), k = Math.floor(c), A = T.def._at, near = Math.round((A[k] + (A[k + 1] - A[k]) * (c - k)) * T.n); let i = near, best = 1e9;
      for (let q = near - 30; q <= near + 30; q++) { const j = (q + T.n) % T.n, d = Math.hypot(T.px[j] - px, T.pz[j] - pz); if (d < best) { best = d; i = j; } }
      let bend = 0; for (let q = -2; q < 14; q++) bend += T.k[(i + q + T.n) % T.n];
      const side = -Math.sign(bend) || 1, p = at(i, side * (WL(i) + .62), 1.7);
      return { i, s: i * T.ds, side, x: p[0], y: p[1], z: p[2] };
    });
    {
      const dots = draw(64, 128, (g, w, h) => { g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) { g.beginPath(); g.arc(17 + a * 30, 16 + b * 32, 12, 0, 7); g.fill(); } });
      const frame = [];
      for (const s of signals) {
        const p = at(s.i, s.side * (WL(s.i) + .62), 0), h = yaw(s.i) + Math.PI + s.side * .35;
        frame.push(put(box(.08, 2.1, .08), p[0], p[1] + 1.05, p[2]), put(box(.62, 1.16, .1), p[0] - Math.sin(h) * .06, p[1] + 1.72, p[2] - Math.cos(h) * .06, 0, h));
        s.mat = new THREE.MeshBasicMaterial({ map: dots, color: 0x18e05a, toneMapped: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(.54, 1.08), s.mat); m.position.set(p[0], p[1] + 1.72, p[2]); m.rotation.y = h; m.userData.signal = s.s; scene.add(m);
      }
      add(merge(frame), std({ color: L(0x1a2028), roughness: .5 }), true);
    }
    const paintSignal = (s, k) => { if (s.now !== k) { s.now = k; s.mat.color.setHex(k === 'red' ? 0xff2230 : k === 'amber' ? 0xffb010 : k === 'off' ? 0x1c2229 : 0x18e05a); } };
    function signalsFor(R) {
      const F = R.fl, wave = performance.now() % 700 < 350;
      for (const s of signals) {
        const held = R.mode === 'race' && (R.state === 'lights' || F?.red), warn = F?.sc && F.sc.phase !== 'gone' || F?.zones.some(z => { const d = ((z.s - s.s) % T.len + T.len) % T.len; return d < 90 || d > T.len - 15; });
        paintSignal(s, held ? 'red' : warn ? wave ? 'amber' : 'off' : 'green');
      }
    }

    // ----- trackside cameras: for each part of the lap the best one with a clear view, and as few cuts as possible -----
    const cams = [];
    for (let k = 0; k < 50; k++) {
      const i = Math.floor(k * T.n / 50), over = Math.min(...roads(T.px[i], T.pz[i], 9).map(([, j]) => T.y[j]).filter(y => y > T.y[i] + 1.5), 99);
      for (const s of [1, -1]) for (const y of [2.1, 3.6, 5.2]) { const p = at(i, s * (WL(i) + (y > 3 ? .6 : .13)), y); if (p[1] < over - .8 && p[1] < EAVES - 1 && !signals.some(q => (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2 < 4) && !columns.some(q => (q[0] - p[0]) ** 2 + (q[1] - p[2]) ** 2 < 2)) cams.push({ i, s: i * T.ds, sg: s, p: new V3(...p) }); }
    }
    const decks = []; for (let j = 0; j < T.n; j += 2) if (T.y[j] > .5) decks.push(j);
    const hidden = (p, i) => { const x = T.px[i], y = T.y[i] + .55, z = T.pz[i], n = Math.ceil(Math.hypot(p.x - x, p.z - z) / 1.6);
      let wire = 0;
      for (let q = 1; q < n; q++) { const f = q / n, a = x + (p.x - x) * f, b = y + (p.y - y) * f, c = z + (p.z - z) * f; let net = false;
        for (const j of decks) { const d = b - T.y[j]; if (d > 1.55) continue; const r = (T.px[j] - a) ** 2 + (T.pz[j] - c) ** 2; if (r > 25) continue; if (d > .62) net ||= r > 14; else if (d > (T.y[j] < 2.4 ? -9 : -.6) && r < 20) return 30; }
        if (net) wire += 1.2;
        if (q > n - 5 && columns.some(k => (k[0] - a) ** 2 + (k[1] - c) ** 2 < .7)) wire += 2;
        for (const s of signals) if ((s.x - a) ** 2 + (s.z - c) ** 2 < 1 && Math.abs(s.y - b) < .9) return 12; }
      return Math.min(wire, 5); };
    const STEP = 4, M = Math.floor(T.n / STEP), cost = [], shot = new Int16Array(T.n);
    for (let m = 0; m < M; m++) { const i = m * STEP; cost.push(cams.map(c => { const dx = c.p.x - T.px[i], dz = c.p.z - T.pz[i], d = Math.hypot(dx, dz, c.p.y - T.y[i]); if (d > 46) return 99; const ahead = (dx * T.fx[i] + dz * T.fz[i]) / d; return Math.abs(d - 15) / 9 + (d < 5 ? 4 : 0) + (ahead < 0 ? 1.4 : 0) + hidden(c.p, i); })); }
    { let run = cams.map(() => 0); const from = []; for (let m = 0; m < 2 * M; m++) { let low = 0; run.forEach((v, k) => { if (v < run[low]) low = k; }); const jump = run[low] + 7; from.push(run.map((v, k) => v <= jump ? k : low)); run = run.map((v, k) => Math.min(v, jump) + cost[m % M][k]); }
      let k = run.indexOf(Math.min(...run)); for (let m = 2 * M - 1; m >= 0; m--) { if (m < M) for (let q = 0; q < STEP; q++) shot[m * STEP + q] = k; k = from[m][k]; } for (let i = M * STEP; i < T.n; i++) shot[i] = shot[M * STEP - 1]; }

    // ----- the hire karts, parked in the pit lane once the kart models exist -----
    function pits(kart) {
      const body = [], dark = [], cols = [0x12a5e0, 0xe9eef3, 0x0f4f9e];
      for (let k = 0; k < 13; k++) { const [x, z] = plan(444 + k * 7.6, 307); body.push(tint(put(kart.empty, x, 0, z, 0, .35), lin(cols[k % 3]))); dark.push(put(kart.bare, x, 0, z, 0, .35)); }
      add(merge(body), std({ vertexColors: true, roughness: .45 }), true); add(merge(dark), std({ color: L(0x15181d), roughness: .8 }), true);
    }
    return { cams, shot, signalsFor, signals, pits, detail };
  })();
