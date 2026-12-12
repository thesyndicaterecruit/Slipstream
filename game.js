(async () => {
  const $ = id => document.getElementById(id);
  const boot = $('boot');
  if (!window.THREE) { boot.textContent = 'The 3D engine could not load. Check your connection and reload.'; throw new Error('three.js missing'); }
  const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const css = c => '#' + c.toString(16).padStart(6, '0');
  const fmt = t => { if (!(t > 0)) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); };

  // ---------- settings ----------
  const S = { mode: 'race', track: 'monzza', team: 'alpain', seat: 1, steerIn: 'keys', mouseR: 28, opp: 21, laps: 3, diff: 93, auto: true, abs: true, tc: true, steer: true, line: true, damage: 1, stewards: 1, gfx: 'medium', gfxAuto: true, sound: true, vol: 80 };
  try { Object.assign(S, JSON.parse(localStorage.getItem('slipstream-hyper') || '{}')); } catch (e) {}
  if (!SIM.TEAMS.some(t => t.id === S.team)) S.team = 'alpain';
  const save = () => { try { localStorage.setItem('slipstream-hyper', JSON.stringify(S)); } catch (e) {} };
  // which circuit to build: the saved choice, or the link after a track change (#track=monzza&go=race)
  const HASH = new URLSearchParams(location.hash.slice(1)), AUTOGO = HASH.get('go');
  if (HASH.get('track')) S.track = HASH.get('track');
  if (!SIM.TRACKS.some(t => t.id === S.track)) S.track = 'monzza';
  if (HASH.toString()) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  SIM.setTrack(S.track);
  const { T, W } = SIM, TH = T.def.theme || {}, TRK = SIM.TRACKS.find(t => t.id === T.id);
  const WL = i => T.wall[((i % T.n) + T.n) % T.n];   // barrier distance from the centre line here
  const NIGHT = TH.sky === 'night', DUSK = TH.sky === 'dusk';


  try { await Promise.race([Promise.all(['700 64px "Barlow Condensed"', '600 64px "Barlow Condensed"', 'italic 600 64px "Barlow Condensed"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
  // ---------- quality presets ----------
  const QUAL = {
    low: { sh: 1024, shR: 55, trees: 420, fence: false, crowd: false, smoke: 160 },
    medium: { sh: 2048, shR: 65, trees: 950, fence: true, crowd: true, smoke: 320 },
    high: { sh: 2048, shR: 80, trees: 1500, fence: true, crowd: true, smoke: 480 } };
  let Q = QUAL[S.gfx] || QUAL.medium;

  // ---------- renderer, camera, colour pipeline ----------
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance', stencil: false }); }
  catch (e) { boot.textContent = 'WebGL is not available in this browser, so the game cannot run.'; throw e; }
  const applyPR = () => { const d = window.devicePixelRatio || 1; renderer.setPixelRatio(Q === QUAL.low ? Math.min(d, 1) * 0.75 : Q === QUAL.medium ? Math.min(d, 1.25) : Math.min(d, 1.75)); };
  applyPR();
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const L = h => new THREE.Color(h).convertSRGBToLinear();
  const SKIES = {
    clear: { zen: 0x3d6fb5, hor: 0xd6dfe8, sunCol: 0xffd9a8, sun: [-0.52, 0.46, -0.72], lit: 0xffe6c4, si: 2.5, hs: 0xcfe0ff, hg: 0x5f6a45, hi: 0.35, haze: 0xc9d6e2, cloud: 0.5, cl: [0xfff3e2, 0x9aa6b8], fog: [350, 3200] },
    haze: { zen: 0x5a83b8, hor: 0xe6e2d6, sunCol: 0xffe2b0, sun: [-0.4, 0.55, -0.73], lit: 0xfff0d6, si: 2.4, hs: 0xdde6f2, hg: 0x6a7048, hi: 0.4, haze: 0xdcdcd2, cloud: 0.6, cl: [0xfff6e8, 0xb4b8be], fog: [250, 2400] },
    overcast: { zen: 0x7f8a99, hor: 0xc4c9cf, sunCol: 0xd8dde4, sun: [-0.3, 0.7, -0.64], lit: 0xe8ecf2, si: 1.5, hs: 0xd0d8e2, hg: 0x59604a, hi: 0.6, haze: 0xb9c0c8, cloud: 0.36, cl: [0xe6e9ee, 0x7d8590], fog: [250, 2200] },
    dusk: { zen: 0x24325e, hor: 0xf0a060, sunCol: 0xff8a3c, sun: [-0.85, 0.13, -0.5], lit: 0xffb27a, si: 2.1, hs: 0x8fa2d6, hg: 0x5a4636, hi: 0.45, haze: 0xd59a72, cloud: 0.55, cl: [0xffb88a, 0x5b4a6a], fog: [300, 2600] },
    night: { zen: 0x03050c, hor: 0x141c33, sunCol: 0x1a2240, sun: [0.12, 0.96, 0.25], lit: 0xdfe8ff, si: 1.25, hs: 0x5b6d9e, hg: 0x1d2128, hi: 0.5, haze: 0x10162a, cloud: 0.62, cl: [0x2a3150, 0x0c1020], fog: [200, 1800] } };
  const SK = SKIES[TH.sky] || SKIES.clear;
  const HAZE = L(SK.haze);
  scene.background = HAZE.clone(); scene.fog = new THREE.Fog(HAZE.clone(), SK.fog[0], SK.fog[1]);
  const cam = new THREE.PerspectiveCamera(62, 1, 0.1, 9000);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const progress = (p, msg) => new Promise(r => { boot.innerHTML = `<div class="ld"><b>Slip<em>stream</em></b><span>${T ? T.name + ' · ' : ''}${msg}</span><i><s style="width:${Math.round(p * 100)}%"></s></i></div>`; setTimeout(r, 0); });

  // ---------- procedural texture library ----------
  const rng = seed => { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
  // tileable fractal value noise, N x N, values 0..1
  function fbm(N, base, oct, seed, gain = 0.5) {
    const out = new Float32Array(N * N); let amp = 1, tot = 0, f = base;
    for (let o = 0; o < oct && f <= N; o++) {
      const r = rng(seed * 977 + o * 131), g = new Float32Array(f * f); for (let i = 0; i < f * f; i++) g[i] = r();
      const sc = f / N;
      for (let y = 0; y < N; y++) {
        const fy = y * sc, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % f) * f, r1 = ((y0 + 1) % f) * f;
        for (let x = 0; x < N; x++) {
          const fx = x * sc, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), c0 = x0 % f, c1 = (x0 + 1) % f;
          const a = g[r0 + c0] + (g[r0 + c1] - g[r0 + c0]) * sx, b = g[r1 + c0] + (g[r1 + c1] - g[r1 + c0]) * sx;
          out[y * N + x] += (a + (b - a) * sy) * amp;
        }
      }
      tot += amp; amp *= gain; f *= 2;
    }
    for (let i = 0; i < N * N; i++) out[i] /= tot;
    return out;
  }
  function finish(c, srgb, rx, ry) {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.encoding = THREE.sRGBEncoding; if (rx) t.repeat.set(rx, ry || rx); return t;
  }
  function pix(W2, H2, fn, srgb = true) {
    const c = document.createElement('canvas'); c.width = W2; c.height = H2;
    const g = c.getContext('2d'), id = g.createImageData(W2, H2), d = id.data, p = [0, 0, 0, 255];
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const i = y * W2 + x; p[3] = 255; fn(x, y, i, p); d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2]; d[i * 4 + 3] = p[3]; }
    g.putImageData(id, 0, 0); return finish(c, srgb);
  }
  function normalMap(h, N, k) {
    return pix(N, N, (x, y, i, p) => {
      const l = h[y * N + (x + N - 1) % N], r = h[y * N + (x + 1) % N], u = h[((y + N - 1) % N) * N + x], d = h[((y + 1) % N) * N + x];
      const nx = (l - r) * k, ny = (d - u) * k, s = 1 / Math.hypot(nx, ny, 1);
      p[0] = (nx * s * 0.5 + 0.5) * 255; p[1] = (ny * s * 0.5 + 0.5) * 255; p[2] = (s * 0.5 + 0.5) * 255;
    }, false);
  }
  function draw(W2, H2, fn, srgb = true) { const c = document.createElement('canvas'); c.width = W2; c.height = H2; fn(c.getContext('2d'), W2, H2); return finish(c, srgb); }
  const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  const shadowT = draw(64, 64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(0,0,0,.7)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, false);
  const tex = (sz, fn, rx, ry) => { const t = draw(sz, sz, fn); if (rx) t.repeat.set(rx, ry || rx); return t; };
  const softDot = draw(64, 64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, false);

  // ---------- sky, clouds, sun and image-based lighting ----------
  const SUN = new V3(...SK.sun).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN }, zen: { value: L(SK.zen) }, hor: { value: L(SK.hor) }, sunCol: { value: L(SK.sunCol) }, gnd: { value: L(NIGHT ? 0x0c0e12 : TH.ground === 'sand' ? 0xb59a72 : 0x6f7a62) } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}',
    fragmentShader: `uniform vec3 sunDir,zen,hor,sunCol,gnd;varying vec3 vD;
      void main(){vec3 d=normalize(vD);float h=max(d.y,0.0);vec3 c=mix(hor,zen,pow(h,0.5));
      float s=max(dot(d,sunDir),0.0);c+=sunCol*(pow(s,5.0)*0.35+pow(s,48.0)*0.9);c+=vec3(8.0,7.2,6.0)*smoothstep(0.99955,0.9998,s)*step(0.0,sunDir.y-0.5)*0.0+vec3(8.0,7.2,6.0)*smoothstep(0.99955,0.9998,s)*(1.0-step(0.9,sunDir.y));
      c=mix(c,gnd,smoothstep(0.0,-0.08,d.y));gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 40, 20), skyMat); sky.renderOrder = -10; scene.add(sky);
  const cloudN = 512, cl = fbm(cloudN, 4, 6, 77, 0.52), cl2 = fbm(cloudN, 8, 5, 91, 0.5);
  const cloudT = pix(cloudN, cloudN, (x, y, i, p) => { const v = Math.max(0, cl[i] - SK.cloud) * 3.4, sh = 0.72 + 0.28 * cl2[i]; p[0] = 255 * sh; p[1] = 255 * sh; p[2] = 255 * Math.min(1, sh * 1.04); p[3] = Math.min(255, v * 255); });
  const cloudMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false,
    uniforms: { map: { value: cloudT }, off: { value: new THREE.Vector2() }, lit: { value: L(SK.cl[0]) }, dark: { value: L(SK.cl[1]) } },
    vertexShader: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv*6.0;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D map;uniform vec2 off;uniform vec3 lit,dark;varying vec2 vU;varying vec3 vW;
      void main(){vec4 t=texture2D(map,vU+off);float d=length(vW.xz-cameraPosition.xz);float a=t.a*(1.0-smoothstep(2500.0,7000.0,d))*0.85;
      vec3 c=mix(dark,lit,t.r);gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      }` });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), cloudMat); clouds.rotation.x = Math.PI / 2; clouds.position.y = 1100; clouds.renderOrder = -9; scene.add(clouds);
  // environment map for reflections and ambient light, rendered once from the same sky
  {
    const env = new THREE.Scene(), es = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat);
    env.add(es); const gm = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: L(NIGHT ? 0x0b0c10 : TH.ground === 'sand' ? 0xa08860 : TH.ground === 'city' ? 0x6b6e70 : 0x5d6b4a) })); gm.rotation.x = -Math.PI / 2; gm.position.y = -2; env.add(gm);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02).texture; pm.dispose();
  }
  const hemi = new THREE.HemisphereLight(L(SK.hs), L(SK.hg), SK.hi); scene.add(hemi);
  const sun = new THREE.DirectionalLight(L(SK.lit), SK.si);
  sun.castShadow = true; sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.02;
  const setShadow = () => { sun.shadow.mapSize.set(Q.sh, Q.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } Object.assign(sun.shadow.camera, { left: -Q.shR, right: Q.shR, top: Q.shR, bottom: -Q.shR, near: 50, far: 700 }); sun.shadow.camera.updateProjectionMatrix(); };
  setShadow(); scene.add(sun, sun.target);
  const sunFollow = (x, z) => { const t = Q.shR * 2 / Q.sh; x = Math.round(x / t) * t; z = Math.round(z / t) * t; sun.position.set(x + SUN.x * 400, SUN.y * 400, z + SUN.z * 400); sun.target.position.set(x, 0, z); sky.position.set(cam.position.x, 0, cam.position.z); };
  // ---------- geometry helpers ----------
  const at = (i, lat, y) => [T.px[i] + T.lx[i] * lat, y + T.y[i], T.pz[i] + T.lz[i] * lat];
  const atS = (s, lat, y) => { s = ((s % T.len) + T.len) % T.len; const i = Math.floor(s / T.ds) % T.n, f = s - i * T.ds; return [T.px[i] + T.fx[i] * f + T.lx[i] * lat, y + T.y[i], T.pz[i] + T.fz[i] * f + T.lz[i] * lat]; };
  function strip(fa, fb, uvW, uvL) {
    const n = T.n, pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
    for (let i = 0; i <= n; i++) { const j = i % n; pos.set(fa(j), i * 6); pos.set(fb(j), i * 6 + 3); const v = i * T.ds / uvL; uv.set([0, v, uvW, v], i * 4); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // quads: p = [A, B, C, D] (A,B at one end, C,D at the next), uv = [[u,v] x4], c = linear rgb
  function quads(list, normalUp) {
    const pos = [], uv = [], col = [];
    for (const q of list) {
      const [A, B, C, D] = q.p, t = q.uv || [[0, 0], [1, 0], [0, 1], [1, 1]];
      pos.push(...A, ...B, ...C, ...B, ...D, ...C); uv.push(...t[0], ...t[1], ...t[2], ...t[1], ...t[3], ...t[2]);
      if (q.c) for (let k = 0; k < 6; k++) col.push(...q.c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals(); if (normalUp) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
    return g;
  }
  function merge(list) {
    const parts = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), hasC = parts.some(g => g.attributes.color), col = hasC ? new Float32Array(n * 3).fill(1) : null;
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3);
      if (!g.attributes.normal) g.computeVertexNormals(); nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); if (hasC && g.attributes.color) col.set(g.attributes.color.array, o * 3); o += c;
    }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) m.setAttribute('color', new THREE.BufferAttribute(col, 3)); return m;
  }
  const _m4 = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new V3(1, 1, 1), _p = new V3();
  const put = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const g = geo.clone(); _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m4); return g; };
  const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
  const add = (g, m, cast, recv = true) => { const x = new THREE.Mesh(g, m); x.castShadow = !!cast; x.receiveShadow = recv; scene.add(x); return x; };

  // ---------- surfaces ----------
  await progress(0.12, 'Laying the asphalt');
  const N5 = 512;
  const hBl = fbm(N5, 4, 5, 11, 0.55), hAg = fbm(N5, 256, 2, 23, 0.6), hFi = fbm(N5, 32, 4, 29, 0.5);
  const asphaltMap = pix(N5, N5, (x, y, i, p) => { const ag = hAg[i]; let v = 0.27 + (hBl[i] - 0.5) * 0.1 + (hFi[i] - 0.5) * 0.08; if (ag > 0.66) v += (ag - 0.66) * 0.45; if (ag < 0.3) v -= (0.3 - ag) * 0.3; v = clamp(v, 0.05, 0.9) * 255; p[0] = v * 0.97; p[1] = v * 0.985; p[2] = v * 1.02; });
  const asphaltNrm = normalMap(hAg.map((a, i) => a * 0.75 + hFi[i] * 0.25), N5, 3);
  await progress(0.24, 'Mowing the grass');
  const gB = fbm(N5, 128, 2, 41, 0.55), gM = fbm(N5, 8, 4, 43, 0.5);
  const grassMap = pix(N5, N5, (x, y, i, p) => { const b = gB[i], m = gM[i], k = 0.82 + b * 0.36; p[0] = (70 + m * 34) * k; p[1] = (104 + m * 26) * k; p[2] = (40 + m * 10) * k; });
  const grassNrm = normalMap(gB, N5, 4);
  // desert sand or city paving instead of grass
  const groundMap = TH.ground === 'sand' ? pix(N5, N5, (x, y, i, p) => { const b = gB[i], m = gM[i], k = 0.86 + b * 0.24; p[0] = (196 + m * 30) * k; p[1] = (166 + m * 24) * k; p[2] = (118 + m * 14) * k; })
    : TH.ground === 'city' ? pix(N5, N5, (x, y, i, p) => { const b = gB[i], m = gM[i], tile = (x % 64 < 2 || y % 64 < 2) ? 0.82 : 1, v = (92 + m * 22 + (b - 0.5) * 16) * tile; p[0] = v; p[1] = v * 0.99; p[2] = v * 0.96; }) : grassMap;
  const macroN = 256, mc = fbm(macroN, 4, 5, 51, 0.55), mc2 = fbm(macroN, 16, 3, 53, 0.5);
  const macroT = pix(macroN, macroN, (x, y, i, p) => { const v = mc[i], w = mc2[i]; p[0] = (0.47 + (v - 0.5) * 0.16 + (w - 0.5) * 0.05) * 255; p[1] = (0.5 + (v - 0.5) * 0.06) * 255; p[2] = (0.46 - (v - 0.5) * 0.12) * 255; }, false);
  const gvA = fbm(N5, 128, 2, 61, 0.7), gvB = fbm(N5, 64, 2, 67, 0.5);
  const gravelMap = pix(N5, N5, (x, y, i, p) => { const a = gvA[i], k = a < 0.42 ? 0.62 : 0.9 + (a - 0.5) * 0.4 + (gvB[i] - 0.5) * 0.2; p[0] = 206 * k; p[1] = 186 * k; p[2] = 146 * k; });
  const gravelNrm = normalMap(gvA, N5, 9);
  const kerbN = 256, kd = fbm(kerbN, 16, 4, 71, 0.5);
  const kerbMap = pix(kerbN, kerbN, (x, y, i, p) => {
    const red = y < kerbN / 2, dirt = 0.86 + kd[i] * 0.2 - (x < 40 ? (40 - x) / 40 * 0.25 : 0), edge = (y % (kerbN / 2)) < 3 ? 0.75 : 1;
    const c = red ? [204, 30, 38] : [236, 234, 228]; p[0] = c[0] * dirt * edge; p[1] = c[1] * dirt * edge; p[2] = c[2] * dirt * edge;
  });
  const kerbNrm = normalMap(Float32Array.from({ length: kerbN * kerbN }, (_, i) => { const x = i % kerbN; return (Math.sin(x / kerbN * Math.PI * 6) * 0.5 + 0.5) * 0.3 + kd[i] * 0.2; }), kerbN, 3);
  const rubT = pix(128, 256, (x, y, i, p) => { const a = Math.exp(-(((x - 64) / 34) ** 2)), s = 0.55 + 0.45 * hFi[(Math.floor(y / 4) * N5 + x * 3) % (N5 * N5)]; p[0] = p[1] = p[2] = 255; p[3] = 255 * a * s; }, false);
  const skidT = pix(64, 256, (x, y, i, p) => { const col = hAg[(x * 7) % N5] > 0.45 ? 1 : 0.35, f = Math.sin(y / 256 * Math.PI); p[0] = p[1] = p[2] = 255; p[3] = 255 * col * f * (0.6 + 0.4 * hFi[(y * N5 + x * 5) % (N5 * N5)]); }, false);
  for (const t of [asphaltMap, asphaltNrm]) t.repeat.set(1, 1);
  const grassMat = std({ map: groundMap, normalMap: grassNrm, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95, envMapIntensity: 0.5 });
  groundMap.repeat.set(2400, 2400); grassNrm.repeat.set(2400, 2400);
  grassMat.onBeforeCompile = sh => {
    sh.uniforms.macro = { value: macroT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D macro;varying vec3 vWp;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 mcol = texture2D(macro, vWp.xz / 1600.0).rgb * 2.0;\nfloat mow = '+(TH.ground === 'grass' || !TH.ground ? '0.93 + 0.12 * step(0.5, fract(vWp.x / 28.0))' : '1.0')+';\ndiffuseColor.rgb *= mcol * mow;');
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8400, 8400), grassMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const road = add(strip(i => at(i, W + 0.5, 0.02), i => at(i, -W - 0.5, 0.02), (2 * W + 1) / 7, 7), std({ map: asphaltMap, normalMap: asphaltNrm, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.92, envMapIntensity: 0.55 }));
  const decal = (o) => std(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o));
  add(strip(i => [T.Lx[i] + T.lx[i] * 1.3, 0.025 + T.y[i], T.Lz[i] + T.lz[i] * 1.3], i => [T.Lx[i] - T.lx[i] * 1.3, 0.025 + T.y[i], T.Lz[i] - T.lz[i] * 1.3], 1, 24), decal({ color: L(0x0b0b0c), alphaMap: rubT, opacity: 0.5, roughness: 0.55 }));
  { // braking-zone tyre marks
    const sk = [];
    for (let i = 0; i < T.n; i++) {
      const j = (i + 1) % T.n, ap = T.nextApex[i], d = (ap - i + T.n) % T.n;
      if (!(d < 70 && T.vb[(i + 6) % T.n] < T.vb[i] - 0.25)) continue;
      for (const o of [0.8, -0.8]) for (const e of [0, 1]) { if (((i * 13 + (o > 0 ? 3 : 0) + e * 5) % 7) > 4) continue;
        const la = o + (e ? 0.45 : -0.45) * Math.sign(o), w = 0.17, a = (lat, k) => [T.Lx[k] + T.lx[k] * lat, 0.027 + T.y[k], T.Lz[k] + T.lz[k] * lat];
        sk.push({ p: [a(la + w, i), a(la - w, i), a(la + w, j), a(la - w, j)], uv: [[0, (i % 4) / 4], [1, (i % 4) / 4], [0, (i % 4 + 1) / 4], [1, (i % 4 + 1) / 4]] }); }
    }
    add(quads(sk, true), decal({ color: L(0x080808), alphaMap: skidT, opacity: 0.6, roughness: 0.6 }));
  }
  const paint = std({ color: L(0xeeeeea), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const sg of [1, -1]) add(strip(i => at(i, sg * (W - 0.05) + (sg < 0 ? 0.25 : 0), 0.03), i => at(i, sg * (W - 0.05) - (sg > 0 ? 0.25 : 0), 0.03), 1, 10), paint);
  await progress(0.36, 'Building kerbs and barriers');
  const kq = [], gq = [];
  for (let i = 0; i < T.n; i++) {
    const j = (i + 1) % T.n, v0 = (i * T.ds) / 4 % 1, v1 = v0 + T.ds / 4;
    if (T.kerb[i]) for (const sg of [1, -1]) {
      const inn = sg * W, mid = sg * (W + 0.9), out = sg * (W + 1.5);
      const seg = (a, b, ya, yb, ua, ub) => { const Lh = sg > 0 ? b : a, Rh = sg > 0 ? a : b, yL = sg > 0 ? yb : ya, yR = sg > 0 ? ya : yb, uL = sg > 0 ? ub : ua, uR = sg > 0 ? ua : ub;
        kq.push({ p: [at(i, Lh, yL), at(i, Rh, yR), at(j, Lh, yL), at(j, Rh, yR)], uv: [[uL, v0], [uR, v0], [uL, v1], [uR, v1]] }); };
      seg(inn, mid, 0.035, 0.085, 0, 0.6); seg(mid, out, 0.085, 0.03, 0.6, 1);
    }
    if (T.grav[i]) { const sg = T.grav[i], a = sg * (W + 1.5), b = sg * Math.max(W + 2, Math.min(W + 11, WL(i) - 1)), Lh = sg > 0 ? b : a, Rh = sg > 0 ? a : b, u = l => Math.abs(l) / 5, s0 = i * T.ds / 5, s1 = s0 + T.ds / 5;
      gq.push({ p: [at(i, Lh, 0.016), at(i, Rh, 0.016), at(j, Lh, 0.016), at(j, Rh, 0.016)], uv: [[u(Lh), s0], [u(Rh), s0], [u(Lh), s1], [u(Rh), s1]] }); }
  }
  add(quads(kq), std({ map: kerbMap, normalMap: kerbNrm, roughness: 0.55, envMapIntensity: 0.7 }));
  add(quads(gq, true), std({ map: gravelMap, normalMap: gravelNrm, normalScale: new THREE.Vector2(1, 1), roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));

  // ---------- barriers: armco, TecPro blocks at the corners, sponsor boards on the straights ----------
  const armcoT = draw(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (const x of [0, w / 2]) { g.fillStyle = '#3d4248'; g.fillRect(x, 18, 18, h - 18); }
    const gr = g.createLinearGradient(0, 30, 0, 82); ['#7f868d', '#d5d9dd', '#8c9399', '#cfd3d7', '#7a8188'].forEach((c, k) => gr.addColorStop(k / 4, c));
    g.fillStyle = gr; g.fillRect(0, 30, w, 52); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 80, w, 3);
    g.fillStyle = '#4a4f55'; for (const x of [9, w / 2 + 9]) for (const y of [44, 68]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  });
  const tecT = draw(512, 128, (g, w, h) => {
    const cs = ['#c62128', '#ecebe6'];
    for (let k = 0; k < 2; k++) {
      const x = k * w / 2; g.fillStyle = '#26282c'; g.fillRect(x, 0, w / 2, h);
      g.fillStyle = cs[k]; g.beginPath(); g.roundRect ? g.roundRect(x + 4, 6, w / 2 - 8, h - 10, 14) : g.rect(x + 4, 6, w / 2 - 8, h - 10); g.fill();
      const sh = g.createLinearGradient(0, 6, 0, h); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(60,40,20,.35)'); g.fillStyle = sh; g.fillRect(x + 4, 6, w / 2 - 8, h - 10);
      g.fillStyle = 'rgba(0,0,0,.25)'; for (const y of [30, 98]) for (const xx of [x + 30, x + w / 2 - 30]) { g.beginPath(); g.arc(xx, y, 4, 0, 7); g.fill(); }
    }
  });
  const ADS = [['KESTREL', '#14306b', '#ffffff', '#ff8a1f'], ['NORTHWIND ENERGY', '#0f6b6b', '#ffffff', '#9ff0e6'], ['VOLTARE', '#f5c518', '#121212', '#121212'], ['ARCLIGHT', '#121212', '#ffffff', '#e8112d'],
    ['MERIDIAN BANK', '#5c1424', '#f3e6d0', '#d6b36a'], ['TALON TYRES', '#c81d25', '#ffffff', '#ffffff'], [T.name.toUpperCase(), '#1d5e3a', '#ffffff', '#f5c518'], ['HALCYON AIR', '#2b7fd6', '#ffffff', '#ffffff']];
  const adT = draw(2048, 512, (g, w, h) => {
    ADS.forEach(([name, bg, fg, ac], k) => {
      const x = (k % 2) * 1024, y = Math.floor(k / 2) * 128;
      g.fillStyle = bg; g.fillRect(x, y, 1024, 128); g.fillStyle = ac; g.fillRect(x, y + 116, 1024, 12);
      if (k === 0) { g.save(); g.translate(x + 120, y + 64); g.rotate(-0.5); g.fillRect(-12, -60, 24, 120); g.restore(); }
      if (k === 3) { g.beginPath(); g.arc(x + 860, y + 58, 18, 0, 7); g.fill(); }
      g.fillStyle = fg; g.font = `${k === 4 ? 'italic 600' : '700'} ${name.length > 12 ? 74 : 92}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, x + 512, y + 60);
    });
  });
  const fenceT = draw(128, 128, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = '#c3c8cc'; g.lineWidth = 2.2; for (let k = -w; k < w * 2; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + w, w); g.stroke(); g.beginPath(); g.moveTo(k, w); g.lineTo(k + w, 0); g.stroke(); } }, false);
  const wallType = new Int8Array(T.n);
  const STREET = T.runoff === 'street';
  for (let i = 0; i < T.n; i++) { let near = 0; for (let d = -10; d <= 10; d++) { const k = (i + d + T.n) % T.n; if (T.kerb[k] || T.grav[k] || (STREET && T.vb[k] < 40)) near = 1; } wallType[i] = near ? 1 : T.vb[i] > 75 || STREET ? 2 : 0; }
  const aq = [], tq2 = [], adq = [], capq = [];
  for (let i = 0; i < T.n; i++) {
    const j = (i + 1) % T.n, u0 = i * T.ds, t = wallType[i];
    for (const sg of [1, -1]) {
      const lat = sg * WL(i), lj = sg * WL(j), top = t === 0 ? 1.0 : t === 1 ? 1.1 : 1.2;
      const P = [at(i, lat, top), at(i, lat, 0), at(j, lj, top), at(j, lj, 0)];
      if (t === 0) aq.push({ p: P, uv: [[u0 / 4, 1], [u0 / 4, 0], [(u0 + T.ds) / 4, 1], [(u0 + T.ds) / 4, 0]] });
      else if (t === 1) tq2.push({ p: P, uv: [[u0 / 2.4, 1], [u0 / 2.4, 0], [(u0 + T.ds) / 2.4, 1], [(u0 + T.ds) / 2.4, 0]] });
      else { const b = Math.floor(i / 4), k = (b * 5 + (sg > 0 ? 3 : 0)) % 8, cu = (k % 2) * 0.5, cv = 1 - Math.floor(k / 2) * 0.25, f0 = (i % 4) / 4, f1 = f0 + 0.25;
        const a0 = sg < 0 ? 1 - f0 : f0, a1 = sg < 0 ? 1 - f1 : f1; adq.push({ p: P, uv: [[cu + a0 * 0.5, cv], [cu + a0 * 0.5, cv - 0.25], [cu + a1 * 0.5, cv], [cu + a1 * 0.5, cv - 0.25]] }); }
      if (t) capq.push({ p: [at(i, lat + sg * 0.5, top), at(i, lat, top), at(j, lj + sg * 0.5, top), at(j, lj, top)] });
    }
  }
  add(quads(aq), std({ map: armcoT, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.42 }), true);
  add(quads(tq2), std({ map: tecT, side: THREE.DoubleSide, roughness: 0.7 }), true);
  add(quads(adq), std({ map: adT, side: THREE.DoubleSide, roughness: 0.5, envMapIntensity: 0.6 }), true);
  add(quads(capq, true), std({ color: L(0x2b2e33), roughness: 0.8, side: THREE.DoubleSide }));
  const fence = new THREE.Group(); scene.add(fence);
  {
    const fq = []; for (let i = 0; i < T.n; i++) { const j = (i + 1) % T.n, u0 = i * T.ds / 2.4; for (const sg of [1, -1]) { const lat = sg * (WL(i) + 0.7), lj = sg * (WL(j) + 0.7); fq.push({ p: [at(i, lat, 3.9), at(i, lat, 1.0), at(j, lj, 3.9), at(j, lj, 1.0)], uv: [[u0, 1.2], [u0, 0], [u0 + T.ds / 2.4, 1.2], [u0 + T.ds / 2.4, 0]] }); } }
    const fm = new THREE.Mesh(quads(fq), std({ map: fenceT, alphaTest: 0.45, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5, color: L(0xd0d4d8) })); fence.add(fm);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 5), std({ color: L(0x4a4f56), metalness: 0.5, roughness: 0.5 }), Math.ceil(T.n / 4) * 2 + 2);
    let c = 0; for (let i = 0; i < T.n; i += 4) for (const sg of [1, -1]) { const p = at(i, sg * (WL(i) + 0.7), 2); _m4.makeTranslation(p[0], p[1], p[2]); posts.setMatrixAt(c++, _m4); }
    posts.count = c; fence.add(posts);
  }

  // ---------- start line, grid, gantry ----------
  const checkT = draw(64, 64, (g, s) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x * s / 2, y * s / 2, s / 2, s / 2); } });
  add(quads([{ p: [atS(0, W, 0.035), atS(0, -W, 0.035), atS(1.2, W, 0.035), atS(1.2, -W, 0.035)], uv: [[0, 0], [23, 0], [0, 2], [23, 2]] }], true), std({ map: checkT, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  { const gl = []; for (let k = 0; k < 22; k++) { const s = T.len - 14 - k * 10 + 3.3, lat = (k % 2 ? -1 : 1) * 3.2; gl.push({ p: [atS(s + 0.3, lat + 1.1, 0.034), atS(s + 0.3, lat - 1.1, 0.034), atS(s, lat + 1.1, 0.034), atS(s, lat - 1.1, 0.034)] }); gl.push({ p: [atS(s, lat + 1.1, 0.034), atS(s, lat + 0.95, 0.034), atS(s - 1.8, lat + 1.1, 0.034), atS(s - 1.8, lat + 0.95, 0.034)] }); }
    add(quads(gl, true), std({ color: L(0xf0f0f0), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })); }
  const h0 = Math.atan2(T.fx[0], T.fz[0]), gantryLights = [];
  const steel = std({ color: L(0x23262b), metalness: 0.6, roughness: 0.45 });
  {
    const g = new THREE.Group();
    for (const sg of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.6, 0.6), steel); p.position.set(sg * (W + 2.8), 3.8, 0); p.castShadow = true; g.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 6.2, 1.3, 0.8), steel); beam.position.y = 7; beam.castShadow = true; g.add(beam);
    for (const sd of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 5.6, 1.0), std({ map: adT, roughness: 0.5 })); const uvs = b.geometry.attributes.uv, k = sd > 0 ? 6 : 3, cu = (k % 2) * 0.5, cv = 1 - Math.floor(k / 2) * 0.25;
      for (let i = 0; i < 4; i++) uvs.setXY(i, cu + uvs.getX(i) * 0.5, cv - 0.25 + uvs.getY(i) * 0.25); b.position.set(0, 7, sd * 0.41); if (sd < 0) b.rotation.y = Math.PI; g.add(b); }
    for (let k = 0; k < 5; k++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 0.5), steel); pod.position.set((k - 2) * 1.25, 8.6, -0.25); g.add(pod);
      const mat = new THREE.MeshBasicMaterial({ color: 0x220306, toneMapped: false });
      for (const y of [9.05, 8.2]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), mat); l.position.set((k - 2) * 1.25, y, -0.51); l.rotation.y = Math.PI; g.add(l); }
      gantryLights.push(mat);
    }
    g.position.set(T.px[0], 0, T.pz[0]); g.rotation.y = h0; scene.add(g);
  }
  // ---------- Overtake detection line and the Straight Mode boards ----------
  {
    const s0 = T.ot.s, lineM = std({ map: draw(64, 16, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#f0f0f0' : '#22c55e'; g.fillRect(x, 0, 16, h); } }), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    add(quads([{ p: [atS(s0, W, 0.036), atS(s0, -W, 0.036), atS(s0 + 0.5, W, 0.036), atS(s0 + 0.5, -W, 0.036)], uv: [[0, 0], [14, 0], [0, 1], [14, 1]] }], true), lineM);
    const boardT = (a, b, col) => draw(512, 256, (g, w, h) => { g.fillStyle = '#101216'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3f4f6'; g.font = `700 92px ${FONT}`; g.fillText(a, w / 2, h * 0.4); g.fillStyle = col; g.font = `600 54px ${FONT}`; g.fillText(b, w / 2, h * 0.72); });
    const postG = new THREE.BoxGeometry(0.12, 2.4, 0.12), panelG = new THREE.PlaneGeometry(2.6, 1.3);
    const board = (s, tex) => { const m = std({ map: tex, roughness: 0.5, side: THREE.DoubleSide }), i = Math.floor((((s % T.len) + T.len) % T.len) / T.ds) % T.n;
      for (const sg of [1, -1]) { const grp = new THREE.Group(), [x, , z] = atS(s, sg * (W + 4.5), 0), post = new THREE.Mesh(postG, steel), pn = new THREE.Mesh(panelG, m);
        post.position.y = 1.2; pn.position.y = 2.75; post.castShadow = pn.castShadow = true; grp.add(post, pn); grp.position.set(x, 0, z); grp.rotation.y = Math.atan2(-T.fx[i], -T.fz[i]); scene.add(grp); } };
    board(s0 - 2, boardT('OVERTAKE', 'DETECTION', '#22c55e'));
    const smT = boardT('STRAIGHT', 'MODE', '#38c6ff'), cmT = boardT('CORNER', 'MODE', '#f5c518');
    for (const z of T.sm) { board(z.a, smT); board(z.b, cmT); }
  }

  // ---------- grandstands, pit building, bridge ----------
  await progress(0.5, 'Filling the grandstands');
  const concN = 256, cn = fbm(concN, 8, 5, 81, 0.55);
  const concT = pix(concN, concN, (x, y, i, p) => { const v = 168 + (cn[i] - 0.5) * 50; p[0] = v; p[1] = v * 0.99; p[2] = v * 0.96; });
  const concrete = std({ map: concT, roughness: 0.9 });
  const crowdT = draw(1024, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); const r = rng(5), shirts = ['#e8112d', '#f2f2f2', '#1b4fa0', '#f5c518', '#222', '#ff8a1f', '#1b998b', '#8e44ad', '#d9d9d9', '#c0392b', '#2e86de'], skin = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
    for (let x = 4; x < w - 4; x += 9 + r() * 4) {
      if (r() < 0.08) continue; const hh = 70 + r() * 18;
      g.fillStyle = shirts[(r() * shirts.length) | 0]; g.beginPath(); g.roundRect ? g.roundRect(x - 5, h - hh + 18, 11, hh - 18, 4) : g.rect(x - 5, h - hh + 18, 11, hh - 18); g.fill();
      g.fillStyle = skin[(r() * skin.length) | 0]; g.beginPath(); g.arc(x + 0.5, h - hh + 11, 5.5, 0, 7); g.fill();
      if (r() < 0.25) { g.fillStyle = shirts[(r() * shirts.length) | 0]; g.fillRect(x - 6, h - hh + 4, 13, 4); }
      if (r() < 0.06) { g.fillStyle = shirts[(r() * 3) | 0]; g.fillRect(x - 2, h - hh - 14, 16, 10); }
    }
  });
  const seatT = draw(256, 64, (g, w, h) => { g.fillStyle = '#5b6068'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 9 < 6 ? '#1f4fa0' : '#e8e8e8'; g.fillRect(x + 2, 6, 12, h - 12); } });
  const crowdMat = std({ map: crowdT, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  const crowds = [];
  // where the track is: a coarse grid of centre-line samples, so scenery can keep clear of every part of the circuit
  const GRIDC = 60, tgrid = new Map();
  for (let i = 0; i < T.n; i += 2) { const k = Math.floor(T.px[i] / GRIDC) + ',' + Math.floor(T.pz[i] / GRIDC); if (!tgrid.has(k)) tgrid.set(k, []); tgrid.get(k).push(i); }
  const clearance = (x, z, reach = 2) => { // distance from (x,z) to the nearest barrier, negative inside the circuit's barriers
    let best = 1e9; const cx = Math.floor(x / GRIDC), cz = Math.floor(z / GRIDC);
    for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) { const l = tgrid.get((cx + a) + ',' + (cz + b)); if (l) for (const i of l) { const d = Math.hypot(x - T.px[i], z - T.pz[i]) - WL(i); if (d < best) best = d; } }
    return best; };
  function grandstand(sMid, len, side, rows, roofAd) {
    const i = Math.round(sMid / T.ds) % T.n, g = new THREE.Group(), WALL = WL(i); g.position.set(...atS(sMid, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
    const tiers = [], seats = [], fans = [];
    for (let t = 0; t < rows; t++) {
      const x = side * (WALL + 6 + t * 1.5), y = 0.8 * (t + 1);
      tiers.push(put(new THREE.BoxGeometry(1.5, y, len), x, y / 2, 0));
      seats.push(put(new THREE.BoxGeometry(0.08, 0.45, len), x + side * 0.55, y + 0.22, 0));
      const pl = new THREE.PlaneGeometry(len, 1.05); const uv = pl.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) * len / 11);
      fans.push(put(pl, x + side * 0.1, y + 0.5, 0, 0, -side * Math.PI / 2));
    }
    g.add(Object.assign(new THREE.Mesh(merge(tiers), concrete), { castShadow: true, receiveShadow: true }));
    g.add(Object.assign(new THREE.Mesh(merge(seats), std({ map: seatT, roughness: 0.6 })), { receiveShadow: true }));
    const cm = new THREE.Mesh(merge(fans), crowdMat); cm.receiveShadow = true; g.add(cm); crowds.push(cm);
    const depth = rows * 1.5 + 3, rx = side * (WALL + 6 + depth / 2 - 1.5), ry = 0.8 * rows + 4.2;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(depth + 2, 0.35, len + 4), std({ color: L(0xe6e8eb), metalness: 0.3, roughness: 0.5 })); roof.position.set(rx, ry, 0); roof.rotation.z = -side * 0.08; roof.castShadow = true; g.add(roof);
    const fas = new THREE.Mesh(new THREE.PlaneGeometry(len + 4, 1.4), std({ map: adT, roughness: 0.5 })); const uv = fas.geometry.attributes.uv, k = roofAd, cu = (k % 2) * 0.5, cv = 1 - Math.floor(k / 2) * 0.25;
    for (let q = 0; q < 4; q++) uv.setXY(q, cu + uv.getX(q) * 0.5, cv - 0.25 + uv.getY(q) * 0.25);
    fas.position.set(side * (WALL + 3.45), ry - 0.35 + 0.08 * (depth / 2 + 1), 0); fas.rotation.y = -side * Math.PI / 2; g.add(fas);
    const cols = []; for (let z = -len / 2; z <= len / 2 + 0.1; z += 16) cols.push(put(new THREE.BoxGeometry(0.4, ry, 0.4), side * (WALL + 6 + depth - 2), ry / 2, z));
    const back = put(new THREE.BoxGeometry(0.4, ry, len), side * (WALL + 6 + depth - 2), ry / 2, 0);
    g.add(Object.assign(new THREE.Mesh(merge([...cols, back]), steel), { castShadow: true }));
    scene.add(g);
  }
  const OUT = -T.inside || -1;
  const straightAt = (s, len) => { const i0 = Math.round((s - len / 2) / T.ds); for (let q = 0; q <= Math.round(len / T.ds); q++) { const i = ((i0 + q) % T.n + T.n) % T.n; if (Math.abs(T.k[i]) > 1 / 900 || T.y[i] > 0.1) return false; } return true; };
  const roomFor = (s, side, len, depth) => { for (const f of [-0.5, 0, 0.5]) for (const d of [8, depth]) { const i = Math.round((s + f * len) / T.ds), p = atS(s + f * len, side * (WL(i) + d), 0); if (clearance(p[0], p[2]) < d - 4) return false; } return true; };
  // the main grandstand faces the pits on the start straight; more at the heaviest braking zones
  const STANDS = [T.len - 110];
  grandstand(T.len - 110, 160, OUT, 10, 6);
  {
    const brakes = T.apexes.map(a => { let b = a; for (let q = 0; q < 200 && T.vp[(b - 1 + T.n) % T.n] > T.vp[b] + 0.02; q++) b = (b - 1 + T.n) % T.n; return { a, b, drop: T.vp[b] - T.vp[a] }; }).sort((x, y) => y.drop - x.drop);
    let placed = 0;
    for (const z of brakes) {
      if (placed >= (TH.stands || 3)) break;
      for (const back of [50, 120, 0]) {
        const sMid = ((z.b * T.ds - back) % T.len + T.len) % T.len, side = -Math.sign(T.k[z.a]) || OUT;
        if (STANDS.some(s => { const d = Math.abs(s - sMid); return Math.min(d, T.len - d) < 260; })) continue;
        if (!straightAt(sMid, 110) || !roomFor(sMid, side, 110, 24)) continue;
        grandstand(sMid, 110, side, 8, (placed * 3) % 8); STANDS.push(sMid); placed++; break;
      }
    }
  }
  { // pit building
    const facade = draw(256 * 11, 256, (g, w, h) => {
      g.fillStyle = '#d9dcdf'; g.fillRect(0, 0, w, h);
      const sky = g.createLinearGradient(0, 0, 0, 110); sky.addColorStop(0, '#5d7896'); sky.addColorStop(1, '#a9bfd4'); g.fillStyle = sky; g.fillRect(0, 14, w, 96);
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < w; x += 128) { g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 70, 14); g.lineTo(x + 100, 14); g.lineTo(x + 30, 110); g.fill(); }
      g.fillStyle = '#2b2f35'; for (let x = 0; x <= w; x += 64) g.fillRect(x - 2, 14, 4, 96); g.fillRect(0, 108, w, 6);
      const teams = SIM.TEAMS.map(t => [t.name.toUpperCase(), css(t.col), ((t.col >> 16 & 255) * 0.3 + (t.col >> 8 & 255) * 0.59 + (t.col & 255) * 0.11) > 160 ? '#15171a' : '#fff']);
      teams.forEach(([n, c, tc], k) => { const x = k * 256; g.fillStyle = '#b9bdc2'; g.fillRect(x, 118, 14, h - 118); g.fillRect(x + 242, 118, 14, h - 118);
        g.fillStyle = c; g.fillRect(x + 14, 118, 228, 26); g.fillStyle = tc; g.font = `700 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 128, 132);
        g.fillStyle = '#5e646c'; g.fillRect(x + 14, 144, 228, h - 144); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 148; y < h; y += 7) g.fillRect(x + 14, y, 228, 2); });
    });
    const s = T.len - 110, i = Math.round(s / T.ds) % T.n, len = 160, WALL = WL(i), x = -OUT * (WALL + 14);
    const g = new THREE.Group(); g.position.set(...atS(s, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
    const fm = std({ map: facade, roughness: 0.4, metalness: 0.1, emissive: NIGHT || DUSK ? L(0x6f7c8c) : 0, emissiveMap: NIGHT || DUSK ? facade : null }), mats = [concrete, concrete, std({ color: L(0x9aa0a6), roughness: 0.6 }), concrete, concrete, concrete];
    mats[OUT > 0 ? 0 : 1] = fm;
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, 9, len), mats); b.position.set(x, 4.5, 0); b.castShadow = b.receiveShadow = true; g.add(b);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(15, 0.4, len + 2), std({ color: L(0xeceef0), roughness: 0.5 })); lip.position.set(x + OUT * 1.5, 9.2, 0); lip.castShadow = true; g.add(lip);
    const wallp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, len - 10), concrete); wallp.position.set(-OUT * (WALL + 4), 0.65, 0); g.add(wallp);
    scene.add(g);
  }
  if (straightAt(T.len - 275, 30)) { // footbridge over the main straight
    const s = T.len - 275, i = Math.round(s / T.ds) % T.n, WALL = WL(i), g = new THREE.Group(); g.position.set(...atS(s, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
    for (const sg of [1, -1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(3, 8.5, 3), concrete); t.position.set(sg * (WALL + 3.5), 4.25, 0); t.castShadow = true; g.add(t); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2 * WALL + 10, 1.6, 3.2), steel); deck.position.y = 8.2; deck.castShadow = true; g.add(deck);
    for (const sd of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL + 8, 1.4), std({ map: adT, roughness: 0.5 })); const uv = b.geometry.attributes.uv, k = sd > 0 ? 0 : 1, cu = (k % 2) * 0.5, cv = 1 - Math.floor(k / 2) * 0.25;
      for (let q = 0; q < 4; q++) uv.setXY(q, cu + uv.getX(q) * 0.5, cv - 0.25 + uv.getY(q) * 0.25); b.position.set(0, 8.2, sd * 1.62); if (sd < 0) b.rotation.y = Math.PI; g.add(b); }
    scene.add(g);
  }
  // TV camera platforms and marshal posts
  const tvCams = []; for (let k = 0; k < 18; k++) { const i = Math.floor((k + 0.5) * T.n / 18), sg = k % 2 ? 1 : -1; tvCams.push({ s: i * T.ds, p: new V3(...at(i, sg * (WL(i) + 6), 9.5)), i, sg }); }
  {
    const tv = merge([put(new THREE.BoxGeometry(2.4, 0.2, 2.4), 0, 8.4, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => put(new THREE.BoxGeometry(0.12, 8.4, 0.12), a * 1.1, 4.2, b * 1.1)), put(new THREE.BoxGeometry(0.5, 0.5, 0.9), 0, 9.0, 0)]);
    const tvm = new THREE.InstancedMesh(tv, steel, tvCams.length);
    tvCams.forEach((t, k) => { const p = at(t.i, t.sg * (WL(t.i) + 6.2), 0); _m4.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(0, Math.atan2(T.fx[t.i], T.fz[t.i]), 0)), _s.set(1, 1, 1)); tvm.setMatrixAt(k, _m4); });
    tvm.castShadow = true; scene.add(tvm);
    const mp = merge([tint(put(new THREE.BoxGeometry(2, 2.4, 2), 0, 1.2, 0), [0.75, 0.75, 0.75]), tint(put(new THREE.BoxGeometry(2.4, 0.2, 2.4), 0, 2.5, 0), L(0xff7a1a).toArray())]);
    const posts = []; for (let i = 60; i < T.n; i += 120) if (!STREET) posts.push(i);
    const mpm = new THREE.InstancedMesh(mp, std({ vertexColors: true, roughness: 0.7 }), Math.max(1, posts.length)); mpm.count = posts.length;
    posts.forEach((i, k) => { const sg = (k % 2 ? 1 : -1), p = at(i, sg * (WL(i) + 3), 0); _m4.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(0, Math.atan2(T.fx[i], T.fz[i]), 0)), _s.set(1, 1, 1)); mpm.setMatrixAt(k, _m4); });
    mpm.castShadow = true; scene.add(mpm);
  }
  // ---------- run-off: wide asphalt (desert circuits) or pavement to the wall (street circuits) ----------
  if (T.runoff === 'asphalt' || STREET) {
    const ro = std({ map: asphaltMap, normalMap: asphaltNrm, normalScale: new THREE.Vector2(0.4, 0.4), color: L(STREET ? 0x8d8f93 : 0xb4b6ba), roughness: 0.93, envMapIntensity: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (const sg of [1, -1]) add(strip(i => at(i, sg * (sg > 0 ? WL(i) - 0.2 : W + 1.45), 0.012), i => at(i, sg * (sg > 0 ? W + 1.45 : WL(i) - 0.2), 0.012), 1, 7), ro);
    if (!STREET) { // red and white stripes painted across the run-off on the outside of corners
      const rs = []; for (let i = 0; i < T.n; i++) { const sg = -Math.sign(T.k[i]); if (Math.abs(T.k[i]) < 1 / 90 || (i % 6) > 2) continue; const j = (i + 1) % T.n;
        rs.push({ p: [at(i, sg * (W + 1.6), 0.014), at(i, sg * (W + 4.6), 0.014), at(j, sg * (W + 1.6), 0.014), at(j, sg * (W + 4.6), 0.014)] }); }
      add(quads(rs, true), std({ color: L(0xd8262e), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
    }
  }
  // ---------- the bridge where a figure-of-eight crosses itself ----------
  if (T.cross) {
    const lo = [], walls = [], under = [];
    for (let q = -90; q <= 90; q++) lo.push((T.cross.lower + q + T.n) % T.n);
    const gap = i => { let d = 1e9; for (const k of lo) d = Math.min(d, Math.hypot(T.px[i] - T.px[k], T.pz[i] - T.pz[k]) - WL(k)); return d < 5; };
    for (let i = 0; i < T.n; i++) { const j = (i + 1) % T.n; if (T.y[i] < 0.15 && T.y[j] < 0.15) continue; const open = gap(i) || gap(j);
      for (const sg of [1, -1]) { const a = at(i, sg * (WL(i) + 0.6), 0), b = at(j, sg * (WL(j) + 0.6), 0);
        if (!open) walls.push({ p: [a, [a[0], 0, a[2]], b, [b[0], 0, b[2]]] });
        else { walls.push({ p: [a, [a[0], a[1] - 1.4, a[2]], b, [b[0], b[1] - 1.4, b[2]]] }); } }
      if (open || T.y[i] > 0.5) under.push({ p: [at(i, WL(i) + 0.6, -(open ? 1.4 : T.y[i])), at(i, -WL(i) - 0.6, -(open ? 1.4 : T.y[i])), at(j, WL(j) + 0.6, -(open ? 1.4 : T.y[j])), at(j, -WL(j) - 0.6, -(open ? 1.4 : T.y[j]))] });
    }
    add(quads(walls), std({ map: concT, roughness: 0.9, side: THREE.DoubleSide }), true);
    add(quads(under), std({ map: concT, color: L(0x8a8c8e), roughness: 0.9, side: THREE.DoubleSide }), true);
    // piers either side of the lower road
    const pg = []; for (const sg of [1, -1]) for (const f of [-1, 0, 1]) { const k = T.cross.lower, p = at(k, sg * (WL(k) + 2.5), 0), up = T.cross.upper, h = T.y[up] - 1.4;
      pg.push(put(new THREE.BoxGeometry(1.4, h, 1.4), p[0] + T.fx[k] * f * 7, h / 2, p[2] + T.fz[k] * f * 7)); }
    add(merge(pg), concrete, true);
  }
  // ---------- water: lakes, harbours and the sea, painted into a mask that trees and buildings keep out of ----------
  await progress(0.6, 'Filling the harbour');
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]); }
  const CX = (x0 + x1) / 2, CZ = (z0 + z1) / 2;
  const BS = Math.max(x1 - x0, z1 - z0) + 3600, BX0 = CX - BS / 2, BZ0 = CZ - BS / 2, MN = 1024, mpx = MN / BS;
  const wcv = document.createElement('canvas'); wcv.width = wcv.height = MN; const wg = wcv.getContext('2d'); wg.fillStyle = '#000'; wg.fillRect(0, 0, MN, MN);
  const toM = (x, z) => [(x - BX0) * mpx, (z - BZ0) * mpx];
  let wmask = null, wsum = [0, 0, 0];
  if (TH.water && TH.water.length) {
    let maxW = 0; for (let i = 0; i < T.n; i++) maxW = Math.max(maxW, T.wall[i]);
    let carve = 8;
    wg.fillStyle = '#fff';
    for (const w of TH.water) {
      wg.beginPath();
      if (w.type === 'infield') { for (let i = 0; i < T.n; i += 3) { const [mx, mz] = toM(T.px[i], T.pz[i]); i ? wg.lineTo(mx, mz) : wg.moveTo(mx, mz); } wg.closePath(); wg.fill('evenodd'); carve = Math.max(carve, w.margin); }
      else if (w.type === 'side') { const side = w.side === 'out' ? OUT : -OUT, a = Math.floor(w.from * T.n), b = Math.floor(w.to * T.n), pts = [];
        for (let i = a; i <= b; i += 3) pts.push(at(i % T.n, side * (WL(i % T.n) + w.near), 0)); for (let i = b; i >= a; i -= 3) pts.push(at(i % T.n, side * (WL(i % T.n) + w.far), 0));
        pts.forEach((p, k) => { const [mx, mz] = toM(p[0], p[2]); k ? wg.lineTo(mx, mz) : wg.moveTo(mx, mz); }); wg.closePath(); wg.fill(); carve = Math.max(carve, w.near); }
      else if (w.type === 'far') { const [ex] = toM(w.dir < 0 ? x0 - w.dist : x1 + w.dist, 0); if (w.dir < 0) wg.fillRect(0, 0, ex, MN); else wg.fillRect(ex, 0, MN - ex, MN); }
    }
    // keep a bank between the water and every part of the circuit
    wg.strokeStyle = '#000'; wg.lineJoin = 'round'; wg.lineWidth = 2 * (maxW + carve) * mpx; wg.beginPath();
    for (let i = 0; i <= T.n; i += 3) { const [mx, mz] = toM(T.px[i % T.n], T.pz[i % T.n]); i ? wg.lineTo(mx, mz) : wg.moveTo(mx, mz); } wg.stroke();
    wmask = wg.getImageData(0, 0, MN, MN).data;
    for (let y = 0; y < MN; y += 4) for (let x = 0; x < MN; x += 4) if (wmask[(y * MN + x) * 4] > 127) { wsum[0] += x; wsum[1] += y; wsum[2]++; }
    // water surface: run-length quads straight from the mask (an alpha map would inherit the ripple map's tiling)
    const WG = 512, cs = MN / WG, wp = [], wu = [];
    for (let r = 0; r < WG; r++) { let s = -1;
      for (let c = 0; c <= WG; c++) { const on = c < WG && wmask[((Math.floor((r + 0.5) * cs)) * MN + Math.floor((c + 0.5) * cs)) * 4] > 127;
        if (on && s < 0) s = c; else if (!on && s >= 0) { const xa = BX0 + s * cs / mpx, xb = BX0 + c * cs / mpx, za = BZ0 + r * cs / mpx, zb = BZ0 + (r + 1) * cs / mpx;
          wp.push(xa, 0, za, xa, 0, zb, xb, 0, zb, xa, 0, za, xb, 0, zb, xb, 0, za); for (const [x, z] of [[xa, za], [xa, zb], [xb, zb], [xa, za], [xb, zb], [xb, za]]) wu.push(x / 40, z / 40); s = -1; } } }
    const wgeo = new THREE.BufferGeometry(); wgeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wgeo.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2));
    wgeo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(wp.length).map((_, k) => k % 3 === 1 ? 1 : 0), 3));
    const wn = fbm(256, 16, 3, 97, 0.5), waterNrm = normalMap(wn, 256, 2);
    const water = new THREE.Mesh(wgeo, std({ color: L(NIGHT ? 0x0a1a24 : DUSK ? 0x23415a : 0x1f5468), roughness: 0.08, metalness: 0.2, normalMap: waterNrm, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    water.position.y = 0.15; water.receiveShadow = true; scene.add(water);
    scene.userData.waterNrm = waterNrm;
  }
  const inWater = (x, z) => { if (!wmask) return false; const mx = Math.floor((x - BX0) * mpx), mz = Math.floor((z - BZ0) * mpx); if (mx < 0 || mz < 0 || mx >= MN || mz >= MN) return false; return wmask[(mz * MN + mx) * 4] > 127; };
  const waterDir = wsum[2] ? Math.atan2(BZ0 + wsum[1] / wsum[2] / mpx - CZ, BX0 + wsum[0] / wsum[2] / mpx - CX) : null;
  const farFrom = (x, z, d) => { for (let i = 0; i < T.n; i += 6) if ((x - T.px[i]) ** 2 + (z - T.pz[i]) ** 2 < d * d) return false; return true; };

  // ---------- distant hills, dunes and mountains ----------
  await progress(0.64, 'Shaping the hills');
  {
    const HILLS = {
      mountains: { n: 44, r: [2300, 3200], h: [140, 440], w: [480, 1000], c0: [0.12, 0.17, 0.09], c1: [0.26, 0.27, 0.19] },
      green: { n: 44, r: [1400, 2600], h: [80, 260], w: [400, 900], c0: [0.1, 0.19, 0.08], c1: [0.17, 0.25, 0.12] },
      forest: { n: 60, r: [700, 2200], h: [110, 330], w: [420, 950], c0: [0.05, 0.11, 0.05], c1: [0.09, 0.16, 0.08] },
      dunes: { n: 70, r: [1300, 3000], h: [25, 90], w: [250, 620], c0: [0.6, 0.48, 0.32], c1: [0.74, 0.62, 0.43] },
      'dunes-near': { n: 90, r: [300, 1300], h: [10, 38], w: [110, 280], c0: [0.42, 0.46, 0.26], c1: [0.72, 0.64, 0.46] },
      rocky: { n: 36, r: [500, 1600], h: [160, 420], w: [380, 800], c0: [0.2, 0.24, 0.14], c1: [0.44, 0.4, 0.34] },
      far: { n: 40, r: [3000, 3900], h: [70, 190], w: [500, 900], c0: [0.3, 0.33, 0.3], c1: [0.42, 0.43, 0.42] } };
    const H = HILLS[TH.hills];
    if (H) {
      const hg = [], r2 = rng(44), dark = NIGHT ? 0.25 : 1, ext = Math.max(x1 - x0, z1 - z0) / 2;
      let made = 0, guard = 0;
      while (made < H.n && guard++ < H.n * 30) {
        const a = r2() * Math.PI * 2, rad = ext + H.r[0] + r2() * (H.r[1] - H.r[0]) - (TH.hills === 'dunes-near' || TH.hills === 'forest' || TH.hills === 'rocky' ? ext * 0.6 : 0), hh = H.h[0] + r2() * (H.h[1] - H.h[0]), wide = H.w[0] + r2() * (H.w[1] - H.w[0]);
        const x = CX + Math.cos(a) * rad, z = CZ + Math.sin(a) * rad;
        if (waterDir !== null && Math.abs(Math.atan2(Math.sin(a - waterDir), Math.cos(a - waterDir))) < 1.1) continue;
        if (inWater(x, z) || !farFrom(x, z, wide + 60)) continue;
        const g = new THREE.ConeGeometry(wide, hh, 12, 6).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = (y + hh / 2) / hh, n = Math.sin(p.getX(i) * 0.03 + made) * Math.cos(p.getZ(i) * 0.027) * Math.min(22, hh * 0.12) * (1 - t);
          p.setXYZ(i, p.getX(i) * (1 + n / 300), y + n, p.getZ(i) * (1 + n / 300)); const rock = clamp((t - 0.45) * 2.2, 0, 1);
          c.set([0, 1, 2].map(k => (H.c0[k] + (H.c1[k] - H.c0[k]) * rock) * dark), i * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3)); hg.push(put(g, x, hh / 2 - 6, z, 0, r2() * 3)); made++;
      }
      if (hg.length) { const hm = merge(hg); hm.computeVertexNormals(); add(hm, std({ vertexColors: true, roughness: 1, flatShading: true, envMapIntensity: 0.4 }), false, false); }
    }
  }

  // ---------- buildings: street circuits are lined with them, cities sit on the horizon ----------
  await progress(0.68, 'Building the city');
  const blds = [];
  {
    const r3 = rng(77), tall = TH.city === 'street-tall';
    const tryB = (x, z, w, d, h, rot, need = 3) => { const half = Math.max(w, d) * 0.6; if (inWater(x, z) || clearance(x, z, 3) < half + need) return false; for (const b of blds) if (Math.hypot(b[0] - x, b[1] - z) < (Math.max(b[2], b[3]) + Math.max(w, d)) * 0.5) return false; blds.push([x, z, w, d, h, rot, r3()]); return true; };
    if (TH.city === 'street' || tall) for (let i = 0; i < T.n; i += 9) for (const sg of [1, -1]) {
      const w = 14 + r3() * 14, d = 12 + r3() * 12, h = tall ? (r3() < 0.25 ? 70 + r3() * 110 : 20 + r3() * 45) : 10 + r3() * 26, rot = Math.atan2(T.fx[i], T.fz[i]);
      for (const row of [0, 1, 2]) { const lat = sg * (WL(i) + 4 + d / 2 + row * (d + 8)), p = at(i, lat, 0); tryB(p[0], p[2], w, d, h * (1 + row * (TH.hills === 'rocky' ? 0.5 : 0.25)), rot); }
    }
    const cluster = (n, dist, spread, hs, fs) => { const a = waterDir !== null ? waterDir : -0.7, cx = CX + Math.cos(a) * dist, cz = CZ + Math.sin(a) * dist; let made = 0, g = 0;
      while (made < n && g++ < n * 20) { const rr = Math.sqrt(r3()) * spread, b = r3() * 6.28, f = fs[0] + r3() * (fs[1] - fs[0]); if (tryB(cx + Math.cos(b) * rr, cz + Math.sin(b) * rr, f, f * (0.7 + r3() * 0.6), hs[0] + r3() * r3() * (hs[1] - hs[0]), r3() * 6.28, 40)) made++; } };
    const ext = Math.max(x1 - x0, z1 - z0) / 2;
    if (TH.city === 'skyline') cluster(55, ext + 1500, 480, [40, 240], [22, 48]);
    if (tall) cluster(40, ext + 900, 500, [60, 230], [25, 50]);
    if (TH.city === 'far') { let made = 0, g = 0; while (made < 90 && g++ < 2000) { const a = r3() * 6.28, rr = ext + 900 + r3() * 1600, f = 18 + r3() * 30; if (tryB(CX + Math.cos(a) * rr, CZ + Math.sin(a) * rr, f, f * 0.8, 8 + r3() * 26, r3() * 6.28, 60)) made++; } }
    if (TH.city === 'dense') { let made = 0, g = 0; while (made < 420 && g++ < 9000) { const a = r3() * 6.28, rr = r3() * (ext + 1400), f = 14 + r3() * 26; if (tryB(CX + Math.cos(a) * rr, CZ + Math.sin(a) * rr, f, f * (0.7 + r3() * 0.6), r3() < 0.15 ? 50 + r3() * 70 : 9 + r3() * 32, r3() * 6.28, 45)) made++; } }
    if (blds.length) {
      const facadeT = draw(256, 256, (g, w, h) => { g.fillStyle = '#c9c6bf'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = '#3d4a57'; g.fillRect(x * 64 + 14, y * 64 + 16, 36, 34); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x * 64 + 14, y * 64 + 16, 36, 6); } g.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 64 + 58, w, 4); });
      const litT = draw(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const r = rng(5); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (r() < 0.55) { g.fillStyle = r() < 0.7 ? '#ffd9a0' : '#cfe4ff'; g.fillRect(x * 64 + 14, y * 64 + 16, 36, 34); } });
      const geos = [], col = new THREE.Color();
      for (const [x, z, w, d, h, rot, k] of blds) {
        const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv;
        for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const q = f * 4 + v; if (f === 2 || f === 3) uv.setXY(q, 0.01, 0.01); else uv.setXY(q, uv.getX(q) * (f < 2 ? d : w) / 12, uv.getY(q) * h / 12); }
        b.translate(0, h / 2, 0); b.rotateY(rot); b.translate(x, 0, z);
        col.setHSL(TH.city === 'street' ? 0.03 + k * 0.1 : 0.55 + k * 0.1, TH.city === 'street' ? 0.25 + k * 0.3 : 0.06 + k * 0.1, NIGHT ? 0.22 : 0.42 + k * 0.28); tint(b, col.toArray()); geos.push(b);
      }
      const bm = add(merge(geos), std({ map: facadeT, vertexColors: true, roughness: 0.78, metalness: 0.08, emissive: NIGHT || DUSK ? L(0xffffff) : L(0), emissiveMap: NIGHT || DUSK ? litT : null, emissiveIntensity: NIGHT ? 1.1 : 0.45 }), true);
      bm.castShadow = Q === QUAL.high;
    }
  }

  // ---------- trees: pines, oaks and palms ----------
  await progress(0.72, 'Planting trees');
  const treeGeo = (() => {
    const r = rng(9), jit = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (r() - 0.5) * a, p.getY(i) + (r() - 0.5) * a * 0.6, p.getZ(i) + (r() - 0.5) * a); return g; };
    const shade = (g, c0, c1, y0, y1) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) - y0) / (y1 - y0), 0, 1); for (let k = 0; k < 3; k++) a[i * 3 + k] = c0[k] + (c1[k] - c0[k]) * t; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const bark = [L(0x3b2a1e).toArray(), L(0x5a4330).toArray()];
    const pine = merge([shade(put(new THREE.CylinderGeometry(0.22, 0.34, 3.2, 6), 0, 1.6, 0), ...bark, 0, 3),
      ...[[3.4, 4.6, 4.2], [2.7, 4.0, 6.4], [1.9, 3.4, 8.4]].map(([rad, h, y]) => shade(jit(put(new THREE.ConeGeometry(rad, h, 8, 2), 0, y, 0).toNonIndexed(), 0.35), L(0x1d3a1f).toArray(), L(0x3f6b34).toArray(), y - h / 2, y + h / 2))]);
    const oak = merge([shade(put(new THREE.CylinderGeometry(0.28, 0.42, 4.2, 6), 0, 2.1, 0), ...bark, 0, 4),
      ...[[0, 6.4, 0, 2.6], [1.5, 5.6, 0.6, 2], [-1.3, 5.8, -0.5, 2.1], [0.3, 7.6, -0.6, 1.9], [-0.5, 5.4, 1.4, 1.8]].map(([x, y, z, rad]) => shade(jit(put(new THREE.IcosahedronGeometry(rad, 1), x, y, z), 0.45), L(0x2c4a22).toArray(), L(0x6b8f3e).toArray(), y - rad, y + rad))]);
    const fronds = []; for (let k = 0; k < 9; k++) { const f = new THREE.BoxGeometry(4.4, 0.08, 0.8).toNonIndexed(); f.translate(2.2, 0, 0); f.rotateZ(-0.38 - (k % 3) * 0.12); f.rotateY(k / 9 * Math.PI * 2 + 0.2); f.translate(0.45, 9.1, 0); fronds.push(shade(f, L(0x2c5a1f).toArray(), L(0x5f8f2e).toArray(), 7.4, 9.2)); }
    const trunk = new THREE.CylinderGeometry(0.2, 0.32, 9.2, 6, 4); { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 4.6; p.setX(i, p.getX(i) + 0.05 * y * y / 9); } }
    const palm = merge([shade(put(trunk, 0, 4.6, 0), L(0x6d5a40).toArray(), L(0x9a8463).toArray(), 0, 9), ...fronds]);
    pine.computeVertexNormals(); oak.computeVertexNormals(); palm.computeVertexNormals();
    return { pine, oak, palm };
  })();
  const trees = [];
  {
    const sp = TH.trees || { pine: 0.6, oak: 0.4, density: 1 }, kinds = ['pine', 'oak', 'palm'].filter(k => sp[k]), wsum2 = kinds.reduce((a, k) => a + sp[k], 0);
    const mask = fbm(128, 4, 4, 33, 0.5), r = rng(21), MAXT = Math.round(1500 * (sp.density ?? 1)), lists = kinds.map(() => []);
    const street = STREET || TH.city === 'dense';
    let guard = 0, total = 0;
    while (total < MAXT && guard++ < MAXT * 50) {
      let x, z; if (r() < 0.72) { const i = Math.floor(r() * T.n), p = at(i, (r() < 0.5 ? 1 : -1) * (WL(i) + 14 + Math.pow(r(), 1.6) * 340), 0); x = p[0]; z = p[2]; if (x < x0 - 600 || x > x1 + 600 || z < z0 - 600 || z > z1 + 600) continue; }
      else { x = x0 - 600 + r() * (x1 - x0 + 1200); z = z0 - 600 + r() * (z1 - z0 + 1200); }
      const mi = Math.floor((x - x0 + 600) / (x1 - x0 + 1200) * 127) * 128 + Math.floor((z - z0 + 600) / (z1 - z0 + 1200) * 127);
      if (mask[mi] < (street ? 0.5 : 0.47) + r() * 0.12) continue;
      if (inWater(x, z) || clearance(x, z) < (street ? 4 : 26)) continue;
      if (blds.length && blds.some(b => Math.abs(b[0] - x) < Math.max(b[2], b[3]) * 0.7 && Math.abs(b[1] - z) < Math.max(b[2], b[3]) * 0.7)) continue;
      let pick = r() * wsum2, v = 0; for (; v < kinds.length - 1; v++) { pick -= sp[kinds[v]]; if (pick <= 0) break; }
      lists[v].push([x, z, 0.75 + r() * 0.7, r() * 6.28, r()]); total++;
    }
    const tmat = std({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 }), col = new THREE.Color();
    lists.forEach((list, v) => {
      const im = new THREE.InstancedMesh(treeGeo[kinds[v]], tmat, Math.max(1, list.length));
      list.forEach(([x, z, s, ry, k], n) => { _m4.compose(_p.set(x, 0, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s * (0.85 + k * 0.35), s)); im.setMatrixAt(n, _m4); col.setRGB(0.85 + k * 0.3, 0.9 + k * 0.15, 0.85 + (1 - k) * 0.2); if (NIGHT) col.multiplyScalar(0.5); im.setColorAt(n, col); });
      im.userData.max = list.length; im.userData.share = list.length / Math.max(1, total) * (sp.density ?? 1); im.count = list.length; im.receiveShadow = true; scene.add(im); trees.push(im);
    });
  }

  // ---------- landmarks ----------
  await progress(0.78, 'Raising the landmarks');
  const spot = (frac, latFrom, need) => { for (let k = 0; k < 40; k++) { const i = Math.floor(((frac + k * 0.023) % 1) * T.n), p = at(i, OUT * (WL(i) + latFrom + (k % 3) * 30), 0); if (!inWater(p[0], p[2]) && clearance(p[0], p[2], 3) > need) return [p[0], p[2], Math.atan2(T.fx[i], T.fz[i])]; } return null; };
  const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  if (TH.ferris) { // observation wheel
    const p = spot(TH.sky === 'night' ? 0.62 : 0.3, 70, 46);
    if (p) { const g = new THREE.Group(), R = 38, cy = R + 9;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.7, 6, 64), NIGHT ? glow(0xa8d8ff) : steel); ring.position.y = cy; g.add(ring);
      const ring2 = ring.clone(); ring2.position.z = 3; g.add(ring2);
      const sg = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; sg.push(put(new THREE.BoxGeometry(0.25, R, 0.25), Math.cos(a) * R / 2, cy + Math.sin(a) * R / 2, 1.5, 0, 0, a - Math.PI / 2)); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) sg.push(put(new THREE.BoxGeometry(0.9, cy + 2, 0.9), sx * 9, cy / 2, sz * 5 + 1.5, sz * 0.18, 0, -sx * 0.2));
      g.add(new THREE.Mesh(merge(sg), steel));
      const cab = []; for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; cab.push(put(new THREE.BoxGeometry(2.4, 2.2, 2.4), Math.cos(a) * (R + 1.6), cy + Math.sin(a) * (R + 1.6) - 1.4, 1.5)); }
      g.add(new THREE.Mesh(merge(cab), NIGHT ? glow(0xfff0c8) : std({ color: L(0xe8e2d6), roughness: 0.5 })));
      g.position.set(p[0], 0, p[1]); g.rotation.y = p[2] + 0.5; g.traverse(o => o.castShadow = true); scene.add(g); }
  }
  if (TH.towers) { // three hotel towers joined by a sky park, across the bay
    const w = (TH.water || [])[0], i = Math.floor(((w ? (w.from + w.to) / 2 : 0.7)) * T.n), side = w && w.side === 'out' ? OUT : -OUT, p = at(i, side * (WL(i) + (w ? w.far + 120 : 500)), 0), h = Math.atan2(T.fx[i], T.fz[i]);
    const g = new THREE.Group(), tm = std({ map: null, color: L(0xb8c2cc), roughness: 0.25, metalness: 0.5, emissive: NIGHT ? L(0x7088a8) : 0 });
    for (const k of [-1, 0, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(34, 195, 22), tm); t.position.set(k * 70, 97.5, 0); t.rotation.z = k * 0.0; g.add(t); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(300, 8, 34), tm); deck.position.set(20, 199, 0); g.add(deck);
    if (NIGHT) { const strip = new THREE.Mesh(new THREE.BoxGeometry(300, 1.2, 35), glow(0x9fd0ff)); strip.position.set(20, 195, 0); g.add(strip); }
    g.position.set(p[0], 0, p[2]); g.rotation.y = h; scene.add(g);
  }
  if (TH.hotel) { // the hotel the track runs through, its lattice shell glowing at dusk
    let bi = Math.floor(0.86 * T.n); for (let k = 0; k < 200; k++) { const i = Math.floor((0.8 + k * 0.001) * T.n) % T.n; if (straightAt(i * T.ds, 130)) { bi = i; break; } }
    const s = bi * T.ds, WALL = WL(bi), g = new THREE.Group(); g.position.set(...atS(s, 0, 0)); g.rotation.y = Math.atan2(T.fx[bi], T.fz[bi]);
    const blk = std({ color: L(0xe9edf0), roughness: 0.35, metalness: 0.2, emissive: L(0x223040) });
    for (const sg of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(14, 30, 120), blk); b.position.set(sg * (WALL + 16), 15, 0); b.castShadow = true; g.add(b); }
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(WALL + 30, WALL + 30, 150, 24, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: L(0x9fb8e0), emissive: L(DUSK || NIGHT ? 0x7a52ff : 0x203060), emissiveIntensity: 0.8, transparent: true, opacity: 0.45, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.4, depthWrite: false }));
    shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1, 0.3); shell.position.y = 30; g.add(shell);
    const ribs = []; for (let z = -70; z <= 70; z += 10) for (let a = 0; a <= 12; a++) { const t = -Math.PI / 2 + a / 12 * Math.PI, R = WALL + 30; ribs.push(put(new THREE.BoxGeometry(0.5, 0.5, 10), Math.sin(t) * R, 30 + Math.cos(t) * R * 0.3, z)); }
    g.add(new THREE.Mesh(merge(ribs), steel)); scene.add(g);
  }
  if (TH.yachts && wmask) { // boats moored along the quays
    const hull = merge([tint(put(new THREE.BoxGeometry(4, 2, 15), 0, 1, 0), [0.95, 0.95, 0.95]), tint(put(new THREE.BoxGeometry(3, 1.8, 6), 0, 2.8, -1), [0.9, 0.92, 0.95]), tint(put(new THREE.BoxGeometry(2.6, 0.5, 4), 0, 3.9, -1.5), [0.15, 0.17, 0.2])]);
    const list = [], r4 = rng(61); let g = 0;
    while (list.length < 90 && g++ < 6000) { const x = BX0 + r4() * BS, z = BZ0 + r4() * BS; if (!inWater(x, z)) continue; const c = clearance(x, z, 6); if (c < 12 || c > 220) continue; list.push([x, z, r4()]); }
    const ym = new THREE.InstancedMesh(hull, std({ vertexColors: true, roughness: 0.35, metalness: 0.1 }), Math.max(1, list.length));
    list.forEach(([x, z, k], n) => { _m4.compose(_p.set(x, 0, z), _q.setFromEuler(_e.set(0, k * 6.28, 0)), _s.setScalar(0.8 + k * 1.1)); ym.setMatrixAt(n, _m4); }); ym.count = list.length; ym.castShadow = true; scene.add(ym);
  }
  if (TH.lamps || NIGHT) { // floodlight poles for the night and twilight races
    const pole = merge([tint(put(new THREE.CylinderGeometry(0.18, 0.26, 16, 6), 0, 8, 0), [0.3, 0.32, 0.35]), tint(put(new THREE.BoxGeometry(0.4, 0.4, 3.2), 0, 15.8, -1.4), [0.3, 0.32, 0.35])]);
    const head = put(new THREE.BoxGeometry(1.1, 0.25, 3.0), 0, 15.55, -1.6);
    const pts = []; for (let i = 0; i < T.n; i += 16) for (const sg of [1, -1]) pts.push([i, sg]);
    const pm = new THREE.InstancedMesh(pole, std({ vertexColors: true, roughness: 0.6, metalness: 0.4 }), pts.length), hm = new THREE.InstancedMesh(head, glow(NIGHT ? 0xffffff : 0xfff1d8), pts.length);
    pts.forEach(([i, sg], n) => { const p = at(i, sg * (WL(i) + 2.6), 0); _m4.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(0, Math.atan2(T.fx[i], T.fz[i]) + (sg > 0 ? -Math.PI / 2 : Math.PI / 2), 0)), _s.set(1, 1, 1)); pm.setMatrixAt(n, _m4); hm.setMatrixAt(n, _m4); });
    scene.add(pm, hm);
  }
  const applyQuality = () => {
    applyPR(); setShadow(); fence.visible = Q.fence; crowds.forEach(c => c.visible = Q.crowd);
    trees.forEach(t => { t.count = Math.min(t.userData.max, Math.round(Q.trees * t.userData.share)); t.castShadow = Q === QUAL.high; });
  };
  // ---------- car materials ----------
  await progress(0.74, 'Painting the cars');
  const carbonN = 256, cw = new Float32Array(carbonN * carbonN);
  const carbonMap = pix(carbonN, carbonN, (x, y, i, p) => {
    const cx = Math.floor(x / 16), cy = Math.floor(y / 16), dir = (cx + cy) % 2, t = dir ? (x % 16) / 16 : (y % 16) / 16, lum = 0.5 + 0.5 * Math.sin(t * Math.PI);
    cw[i] = lum; const v = 22 + lum * 26 + (dir ? 6 : 0); p[0] = v; p[1] = v + 1; p[2] = v + 4;
  });
  carbonMap.repeat.set(3, 3);
  const carbonNrm = normalMap(cw, carbonN, 1.5); carbonNrm.repeat.set(3, 3);
  const tyreT = draw(1024, 128, (g, w, h) => {
    g.fillStyle = '#121212'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1a1a'; g.fillRect(0, h * 0.36, w, h * 0.28);
    for (const y of [h * 0.13, h * 0.87]) { g.fillStyle = '#d8202a'; g.fillRect(0, y - 3, w, 6); }
    g.fillStyle = '#c9c9c9'; g.font = `700 22px ${FONT}`; g.textBaseline = 'middle';
    for (let x = 30; x < w; x += 256) { g.fillText('SLIPSTREAM', x, h * 0.25); g.save(); g.translate(x + 120, h * 0.75); g.scale(1, -1); g.fillText('SLIPSTREAM', 0, 0); g.restore(); }
  });
  const rimT = draw(256, 256, (g, s) => {
    const c = s / 2; g.fillStyle = '#121212'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#2c2f34'; g.beginPath(); g.arc(c, c, c * 0.98, 0, 7); g.fill();
    g.strokeStyle = '#5d636b'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.93, 0, 7); g.stroke();
    g.fillStyle = '#17191c'; for (let k = 0; k < 10; k++) { g.save(); g.translate(c, c); g.rotate(k / 10 * Math.PI * 2); g.beginPath(); g.moveTo(-10, 30); g.lineTo(10, 30); g.lineTo(18, c * 0.86); g.lineTo(-18, c * 0.86); g.fill(); g.restore(); }
    g.fillStyle = '#8a9099'; g.beginPath(); g.arc(c, c, 24, 0, 7); g.fill(); g.fillStyle = '#e8112d'; g.beginPath(); g.arc(c, c, 12, 0, 7); g.fill();
  });
  const MC = {
    carbon: std({ map: carbonMap, normalMap: carbonNrm, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.32, metalness: 0.25 }),
    dark: std({ color: L(0x0b0c0e), roughness: 0.6 }),
    halo: std({ color: L(0x1b1d21), roughness: 0.3, metalness: 0.7 }),
    glass: std({ color: L(0xd8dde4), roughness: 0.05, metalness: 1, envMapIntensity: 1.4 }),
    tyre: std({ map: tyreT, roughness: 0.82, envMapIntensity: 0.4 }),
    rim: std({ map: rimT, roughness: 0.35, metalness: 0.75 }),
    shadow: new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false, opacity: 0.75 }) };
  const ACC = { 0xd7263d: 0xf2f2f2, 0xf2f2f2: 0xd7263d, 0x1b998b: 0xf5c518, 0xf46036: 0x1c1d20, 0x2e86de: 0xf5c518, 0xffc145: 0x1c1d20, 0x8e44ad: 0xf2f2f2,
    0x222222: 0xe8112d, 0x5bc0eb: 0x1c1d20, 0x9bc53d: 0x1c1d20, 0xe55934: 0xf2f2f2, 0xc0c0c0: 0x14306b, 0xe8112d: 0xf2f2f2 };
  const SPONS = ['KESTREL', 'VOLTARE', 'ARCLIGHT', 'NORTHWIND', 'HALCYON', 'TALON', 'MERIDIAN'];
  function livery(c, num) {
    const accHex = c.acc ?? ACC[c.color] ?? 0xf2f2f2, base = css(c.color), acc = css(accHex), dark = '#1c1d20', sp = c.team ? c.team.spon : SPONS[num % SPONS.length], sp2 = SPONS[(num + 3) % SPONS.length];
    const body = draw(1024, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.12, 'rgba(0,0,0,0)'); sh.addColorStop(0.88, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
      g.fillStyle = dark; g.fillRect(0, 0, w * 0.09, h); g.fillRect(w * 0.91, 0, w * 0.09, h);
      g.fillStyle = acc; g.fillRect(w * 0.455, 0, w * 0.09, h); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(w * 0.445, 0, 4, h); g.fillRect(w * 0.555 - 4, 0, 4, h);
      g.fillStyle = acc; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.12); g.lineTo(w * 0.75, h * 0.2); g.lineTo(w * 0.5, h * 0.16); g.lineTo(w * 0.25, h * 0.2); g.lineTo(0, h * 0.12); g.fill();
      // sides: text runs along the car; the texture is ~4.5x more stretched lengthwise, so draw it squeezed
      for (const [x, rot] of [[w * 0.25, Math.PI / 2], [w * 0.75, -Math.PI / 2]]) {
        g.save(); g.translate(x, h * 0.64); g.rotate(rot); g.scale(0.23, 1);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = `700 70px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 0, 4);
        g.fillStyle = acc; g.font = `700 64px ${FONT}`; g.fillText(sp, -560 * Math.sign(rot), 2);
        g.restore();
      }
      g.save(); g.translate(w * 0.5, h * 0.3); g.fillStyle = dark; g.font = `700 60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.rotate(Math.PI / 2); g.scale(0.35, 1); g.fillText(String(num), 0, 0); g.restore();
    });
    const pod = draw(512, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = dark; g.fillRect(0, 0, w * 0.1, h); g.fillRect(w * 0.9, 0, w * 0.1, h);
      g.fillStyle = acc; g.beginPath(); g.moveTo(w * 0.15, h); g.lineTo(w * 0.45, 0); g.lineTo(w * 0.6, 0); g.lineTo(w * 0.3, h); g.fill();
      for (const [x, rot] of [[w * 0.27, Math.PI / 2], [w * 0.73, -Math.PI / 2]]) { g.save(); g.translate(x, h * 0.5); g.rotate(rot); g.scale(0.36, 1); g.fillStyle = '#fff'; g.font = `700 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sp2 === sp ? 'SLIPSTREAM' : sp2, 0, 0); g.restore(); }
    });
    const helm = draw(256, 128, (g, w, h) => { g.fillStyle = c.player ? '#f5c518' : '#f2f2f2'; g.fillRect(0, 0, w, h); g.fillStyle = base; g.fillRect(0, h * 0.25, w, h * 0.12); g.fillStyle = acc; g.fillRect(0, h * 0.37, w, h * 0.05); g.fillStyle = '#0c0e12'; g.beginPath(); g.ellipse(w * 0.25, h * 0.5, w * 0.12, h * 0.09, 0, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(0, h * 0.78, w, h * 0.22); });
    const m = (map, o) => std(Object.assign({ map, roughness: 0.28, metalness: 0.2, envMapIntensity: 1.1 }, o));
    return { body: m(body), pod: m(pod), helm: m(helm, { roughness: 0.2, metalness: 0.1 }), acc: std({ color: L(accHex), roughness: 0.3, metalness: 0.2 }), maps: [body, pod, helm] };
  }
  // smooth bodywork: rounded-box cross-sections lofted along the car (u = around, v = along)
  function loft(secs, M = 22, n = 3.2) {
    const pos = [], uv = [], idx = [], z0 = secs[0].z, z1 = secs[secs.length - 1].z;
    secs.forEach(s => { for (let k = 0; k <= M; k++) { const t = -Math.PI / 2 + k / M * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
      pos.push((s.x || 0) + s.w / 2 * Math.sign(c) * Math.abs(c) ** (2 / n), s.y + s.h / 2 * Math.sign(sn) * Math.abs(sn) ** (2 / n), s.z); uv.push(k / M, (s.z - z0) / (z1 - z0)); } });
    for (let s = 0; s < secs.length - 1; s++) for (let k = 0; k < M; k++) { const a = s * (M + 1) + k, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const [s, dir] of [[0, -1], [secs.length - 1, 1]]) { const c = pos.length / 3, S = secs[s]; pos.push(S.x || 0, S.y, S.z); uv.push(0.5, s ? 1 : 0); for (let k = 0; k < M; k++) { const a = s * (M + 1) + k; dir > 0 ? idx.push(c, a, a + 1) : idx.push(c, a + 1, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const rod = (a, b, r) => { const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), g = new THREE.CylinderGeometry(r, r, len, 5); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
  const WPOS = [[0.8, 1.95, 1], [-0.8, 1.95, 1], [0.775, -1.65, 0], [-0.775, -1.65, 0]];
  const CG = (() => {
    const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const tub = loft([{ z: -2.55, w: 0.24, h: 0.22, y: 0.4 }, { z: -2.0, w: 0.42, h: 0.34, y: 0.45 }, { z: -1.3, w: 0.64, h: 0.5, y: 0.52 }, { z: -0.5, w: 0.8, h: 0.6, y: 0.55 }, { z: 0.2, w: 0.78, h: 0.52, y: 0.5 },
      { z: 0.95, w: 0.6, h: 0.42, y: 0.45 }, { z: 1.65, w: 0.42, h: 0.3, y: 0.38 }, { z: 2.35, w: 0.28, h: 0.2, y: 0.32 }, { z: 2.92, w: 0.15, h: 0.11, y: 0.27 }, { z: 3.0, w: 0.06, h: 0.05, y: 0.27 }]);
    const airbox = loft([{ z: -2.2, w: 0.05, h: 0.08, y: 0.72 }, { z: -1.6, w: 0.18, h: 0.22, y: 0.82 }, { z: -0.9, w: 0.3, h: 0.32, y: 0.92 }, { z: -0.3, w: 0.33, h: 0.36, y: 0.98 }, { z: -0.2, w: 0.31, h: 0.33, y: 0.98 }], 14, 2.6);
    const pods = [1, -1].map(sg => loft([{ z: -1.5, w: 0.2, h: 0.2, y: 0.34, x: sg * 0.42 }, { z: -0.9, w: 0.4, h: 0.34, y: 0.38, x: sg * 0.55 }, { z: -0.2, w: 0.52, h: 0.42, y: 0.4, x: sg * 0.62 }, { z: 0.45, w: 0.52, h: 0.44, y: 0.41, x: sg * 0.64 }, { z: 0.76, w: 0.46, h: 0.38, y: 0.42, x: sg * 0.64 }], 18, 3));
    const fin = (() => { const g = B(0.025, 0.3, 1.3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) < 0) p.setY(i, p.getY(i) - 0.15); g.computeVertexNormals(); return put(g, 0, 0.93, -1.75); })();
    const cockpit = put(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.735, 0.1, 0, 0, 0, 0.27, 0.07, 0.62);
    const inlets = [1, -1].map(sg => put(new THREE.CircleGeometry(1, 18), sg * 0.64, 0.42, 0.765, 0, 0, 0, 0.21, 0.17, 1));
    const intake = put(new THREE.CircleGeometry(1, 16), 0, 0.99, -0.195, 0, 0, 0, 0.12, 0.12, 1);
    const halo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.32, 0.8, -0.35], [0.36, 0.95, -0.02], [0.22, 1.0, 0.3], [0, 1.01, 0.4], [-0.22, 1.0, 0.3], [-0.36, 0.95, -0.02], [-0.32, 0.8, -0.35]].map(p => new V3(...p))), 40, 0.028, 6);
    const pillar = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.0, 0.4], [0, 0.88, 0.56], [0, 0.76, 0.68]].map(p => new V3(...p))), 10, 0.03, 6);
    const susp = [];
    for (const [x, z, f] of WPOS) { const sg = Math.sign(x), hub = [sg * 0.66, 0.4, z];
      susp.push(rod([sg * 0.3, 0.55, z + 0.25], [hub[0], 0.5, z], 0.022), rod([sg * 0.3, 0.55, z - 0.25], [hub[0], 0.5, z], 0.022), rod([sg * 0.25, 0.28, z + 0.3], [hub[0], 0.27, z], 0.022), rod([sg * 0.25, 0.28, z - 0.3], [hub[0], 0.27, z], 0.022), rod([sg * 0.28, 0.62, z - (f ? 0.15 : -0.15)], [hub[0] - sg * 0.05, 0.28, z], 0.018)); }
    const mirrors = [1, -1].flatMap(sg => [rod([sg * 0.34, 0.62, 0.55], [sg * 0.5, 0.74, 0.58], 0.012), put(B(0.18, 0.08, 0.06), sg * 0.52, 0.76, 0.58)]);
    const floor = (() => { const s = new THREE.Shape(); s.moveTo(-0.82, -2.1); s.lineTo(0.82, -2.1); s.lineTo(0.85, 0.7); s.lineTo(0.35, 1.3); s.lineTo(-0.35, 1.3); s.lineTo(-0.85, 0.7); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, 0.11, 0); return g; })();
    const carbonBody = merge([floor, ...susp, ...mirrors, put(B(0.12, 0.06, 0.18), 0, 1.18, -0.32), put(B(0.36, 0.22, 0.5), 0, 0.4, -2.7)]);
    const darkBody = merge([cockpit, ...inlets, intake]);
    const fw = [1, -1].map(sg => ({ carbon: merge([put(B(0.94, 0.025, 0.44), sg * 0.47, 0, 0), put(B(0.025, 0.26, 0.62), sg * 0.95, 0.09, -0.02), put(B(0.9, 0.02, 0.1), sg * 0.47, 0.05, 0.2)]),
      paint: merge([put(B(0.9, 0.02, 0.2), sg * 0.47, 0.07, -0.13, 0.38), put(B(0.86, 0.02, 0.16), sg * 0.45, 0.13, -0.24, 0.6)]) }));
    const rw = { carbon: merge([put(B(1.0, 0.04, 0.34), 0, 0.93, 0), put(B(0.9, 0.03, 0.22), 0, 0.5, 0.05), put(B(0.06, 0.44, 0.1), 0, 0.7, 0.13)]),
      paint: merge([put(B(1.0, 0.03, 0.22), 0, 1.07, -0.06, -0.35), put(B(0.03, 0.56, 0.78), 0.51, 0.86, -0.02), put(B(0.03, 0.56, 0.78), -0.51, 0.86, -0.02)]) };
    const lathe = w => { const pts = [[0.235, -w / 2], [0.3, -w / 2], [0.342, -w / 2 + 0.012], [0.36, -w / 2 + 0.045], [0.36, w / 2 - 0.045], [0.342, w / 2 - 0.012], [0.3, w / 2], [0.235, w / 2]].map(([a, b]) => new THREE.Vector2(a, b)); const g = new THREE.LatheGeometry(pts, 30); g.rotateZ(Math.PI / 2); return g; };
    const rimG = w => merge([put(new THREE.CircleGeometry(0.236, 28), w / 2, 0, 0, 0, Math.PI / 2), put(new THREE.CircleGeometry(0.236, 28), -w / 2, 0, 0, 0, -Math.PI / 2)]);
    const glass = merge([1, -1].map(sg => put(new THREE.PlaneGeometry(0.16, 0.065), sg * 0.52, 0.76, 0.548, 0, Math.PI)));
    return { tub, airbox, pods, fin, glass, halo: merge([halo, pillar]), carbonBody, darkBody, fw, rw, tyreF: lathe(0.36), tyreR: lathe(0.44), rimF: rimG(0.36), rimR: rimG(0.44), helmet: new THREE.SphereGeometry(0.155, 20, 14), light: B(0.12, 0.07, 0.03), shadow: new THREE.PlaneGeometry(2.6, 6.4) };
  })();
  function carMesh(c, num) {
    const g = new THREE.Group(), b = new THREE.Group(), lv = livery(c, num);
    const mk = (geo, mat, par, cast = true, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; (par || b).add(m); return m; };
    mk(merge([CG.tub, CG.airbox, CG.fin]), lv.body); mk(merge(CG.pods), lv.pod); mk(CG.carbonBody, MC.carbon); mk(CG.darkBody, MC.dark, b, false); mk(CG.halo, MC.halo); mk(CG.glass, MC.glass, b, false);
    mk(CG.helmet, lv.helm, b, true, 0, 0.86, -0.02).rotation.y = 0;
    const lightM = new THREE.MeshBasicMaterial({ color: 0x400000, toneMapped: false }); mk(CG.light, lightM, b, false, 0, 0.5, -2.96);
    const parts = {};
    [['fwL', 0, 1], ['fwR', 1, -1]].forEach(([key, k, sg]) => { const p = new THREE.Group(); p.position.set(sg * 0.06, 0.11, 2.66); b.add(p); mk(CG.fw[k].carbon, MC.carbon, p); mk(CG.fw[k].paint, lv.acc, p); parts[key] = p; });
    { const p = new THREE.Group(); p.position.set(0, 0, -2.45); b.add(p); mk(CG.rw.carbon, MC.carbon, p); mk(CG.rw.paint, lv.acc, p); parts.rw = p; }
    g.add(b);
    const wheels = [], pivots = [];
    WPOS.forEach(([x, z, f]) => {
      const pv = new THREE.Group(); pv.position.set(x, 0.36, z); g.add(pv);
      const w = new THREE.Group(); const t = new THREE.Mesh(f ? CG.tyreF : CG.tyreR, MC.tyre); t.castShadow = true; t.receiveShadow = true; w.add(t); w.add(new THREE.Mesh(f ? CG.rimF : CG.rimR, MC.rim));
      pv.add(w); wheels.push(w); pivots.push(pv);
    });
    const sh = new THREE.Mesh(CG.shadow, MC.shadow); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.045; g.add(sh);
    scene.add(g);
    return { g, b, wheels, pivots, parts, lightM, lv, gone: {} };
  }
  let meshes = new Map();
  function setCars(R) {
    for (const m of meshes.values()) { scene.remove(m.g); for (const k of ['body', 'pod', 'helm', 'acc']) m.lv[k].dispose(); m.lv.maps.forEach(t => t.dispose()); m.lightM.dispose(); }
    meshes = new Map(); clearDebris();
    if (R) R.cars.forEach((c, k) => meshes.set(c, carMesh(c, c.num || [7, 11, 22, 4, 31, 16, 63, 9, 88, 27, 14, 55][k % 12])));
  }
  function updateMeshes(R, dt) {
    if (!R) return;
    const blink = (performance.now() % 250) < 125;
    for (const c of R.cars) {
      const m = meshes.get(c); if (!m) continue;
      m.g.visible = !c.gone; if (c.gone) continue;
      const D = c.dmg;
      const cy = T.y[c.idx]; m.g.position.set(c.x, cy, c.z); m.g.rotation.y = c.h;
      m.b.rotation.z = clamp(c.ay * 0.003, -0.03, 0.03); m.b.rotation.x = clamp(-c.ax * 0.002, -0.025, 0.025);
      const low = D.off.filter(Boolean).length;
      m.g.position.y = cy - 0.12 * Math.min(1, low) + (c.surf === 1 ? Math.sin(performance.now() * 0.08 + c.id) * 0.006 : 0);
      m.g.rotation.z = -0.07 * ((D.off[0] || D.off[2] ? 1 : 0) - (D.off[1] || D.off[3] ? 1 : 0));
      for (let k = 0; k < 4; k++) {
        const pv = m.pivots[k], side = k % 2 ? -1 : 1, s = D.susp[k];
        pv.visible = !D.off[k];
        pv.rotation.y = (k < 2 ? c.steer : 0) + [0.045, -0.045, -0.03, 0.03][k] * s * 3;
        pv.rotation.z = side * s * 0.28; pv.position.y = 0.36 - 0.07 * s;
        m.wheels[k].rotation.x = c.wa[k];
      }
      for (const key of ['fwL', 'fwR', 'rw']) {
        const p = m.parts[key], d = D[key];
        p.visible = !D.lost[key];
        if (key === 'rw') { p.rotation.z = d * 0.14; p.rotation.x = -d * 0.22; }
        else { const sg = key === 'fwL' ? 1 : -1; p.rotation.x = d * 0.3; p.rotation.z = -sg * d * 0.18; p.position.y = 0.11 - d * 0.05; }
      }
      m.lightM.color.setHex(c.u > 35 && (c.in.brk > 0.05 || c.in.thr < 0.1 || (c.ers && c.ers.clip)) && blink ? 0xff2020 : 0x400000);
    }
  }

  // ---------- debris, sparks, tyre smoke and dust ----------
  const debris = [];
  function clearDebris() { for (const d of debris) scene.remove(d.o); debris.length = 0; }
  function spawnPart(c, part) {
    const m = meshes.get(c); if (!m) return;
    const src = part[0] === 'w' ? m.wheels[+part[1]] : m.parts[part];
    src.updateWorldMatrix(true, false);
    const o = src.clone(true); src.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.traverse(x => { x.castShadow = true; }); scene.add(o);
    const sp = 0.55 + Math.random() * 0.3;
    debris.push({ o, vx: c.vx * sp + (Math.random() - 0.5) * 8, vy: 3 + Math.random() * 5, vz: c.vz * sp + (Math.random() - 0.5) * 8,
      ax: (Math.random() - 0.5) * 18, ay: (Math.random() - 0.5) * 14, az: (Math.random() - 0.5) * 18, r: part[0] === 'w' ? 0.36 : 0.12, life: 40 });
    if (debris.length > 40) scene.remove(debris.shift().o);
  }
  function updateDebris(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i], o = d.o;
      d.vy -= 9.81 * dt; o.position.x += d.vx * dt; o.position.y += d.vy * dt; o.position.z += d.vz * dt;
      o.rotation.x += d.ax * dt; o.rotation.y += d.ay * dt; o.rotation.z += d.az * dt;
      if (o.position.y < d.r) { o.position.y = d.r; if (d.vy < 0) d.vy *= -0.38; const f = Math.exp(-dt * 2.2); d.vx *= f; d.vz *= f; d.ax *= f; d.ay *= f; d.az *= f; if (Math.abs(d.vy) < 0.6) d.vy = 0; }
      d.life -= dt; if (d.life <= 0) { scene.remove(o); debris.splice(i, 1); }
    }
  }
  const SPK = 500, spkPos = new Float32Array(SPK * 3), spkVel = new Float32Array(SPK * 3), spkLife = new Float32Array(SPK);
  const spkGeo = new THREE.BufferGeometry(); spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
  const sparks = new THREE.Points(spkGeo, new THREE.PointsMaterial({ color: 0xffb04a, size: 0.22, map: softDot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sparks.frustumCulled = false; scene.add(sparks); let spkI = 0;
  function emit(x, y, z, vx, vz, n) {
    for (let k = 0; k < n; k++) { const i = spkI++ % SPK; spkPos[i * 3] = x; spkPos[i * 3 + 1] = y; spkPos[i * 3 + 2] = z;
      spkVel[i * 3] = vx * 0.6 + (Math.random() - 0.5) * 7; spkVel[i * 3 + 1] = 1 + Math.random() * 4; spkVel[i * 3 + 2] = vz * 0.6 + (Math.random() - 0.5) * 7; spkLife[i] = 0.25 + Math.random() * 0.45; }
  }
  function updateSparks(dt) {
    for (let i = 0; i < SPK; i++) {
      if (spkLife[i] <= 0) { spkPos[i * 3 + 1] = -50; continue; }
      spkLife[i] -= dt; spkVel[i * 3 + 1] -= 9.81 * dt;
      spkPos[i * 3] += spkVel[i * 3] * dt; spkPos[i * 3 + 1] = Math.max(0.03, spkPos[i * 3 + 1] + spkVel[i * 3 + 1] * dt); spkPos[i * 3 + 2] += spkVel[i * 3 + 2] * dt;
    }
    spkGeo.attributes.position.needsUpdate = true;
  }
  // soft particles for tyre smoke and dust (size and fade per particle)
  function puffs(max, color) {
    const pos = new Float32Array(max * 3), size = new Float32Array(max), alpha = new Float32Array(max), vel = new Float32Array(max * 3), life = new Float32Array(max), age = new Float32Array(max);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: softDot }, col: { value: L(color) }, scale: { value: 400 } },
      vertexShader: 'attribute float size;attribute float alpha;varying float vA;uniform float scale;void main(){vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*scale/max(-mv.z,0.5);gl_Position=projectionMatrix*mv;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 col;varying float vA;void main(){float a=texture2D(map,gl_PointCoord).a*vA;if(a<0.01)discard;gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        }` });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
    let n = 0;
    return {
      mat, spawn(x, y, z, vx, vz, s0) { const i = n++ % max; pos.set([x, y, z], i * 3); vel.set([vx + (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 1.2, vz + (Math.random() - 0.5) * 1.5], i * 3); life[i] = 1.4 + Math.random() * 1.2; age[i] = 0; size[i] = s0; },
      update(dt) {
        for (let i = 0; i < max; i++) {
          if (age[i] >= life[i]) { alpha[i] = 0; continue; }
          age[i] += dt; const t = age[i] / life[i], f = Math.exp(-dt * 1.6);
          vel[i * 3] *= f; vel[i * 3 + 2] *= f; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          size[i] += dt * 2.2; alpha[i] = 0.42 * (1 - t) * Math.min(1, age[i] * 8);
        }
        g.attributes.position.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
      } };
  }
  const smoke = puffs(480, 0xdcdcdc), dust = puffs(480, 0xb89d72);
  let smokeAcc = 0;
  function wheelFx(R, dt) {
    smokeAcc += dt; const tick = smokeAcc > 1 / 40; if (!tick) return; smokeAcc = 0;
    const budget = Q.smoke / 480;
    for (const c of R.cars) {
      if (c.gone) continue;
      const dx = c.x - cam.position.x, dz = c.z - cam.position.z; if (dx * dx + dz * dz > 160 * 160) continue;
      const sh = Math.sin(c.h), ch = Math.cos(c.h), sp = Math.abs(c.u);
      for (let k = 0; k < 4; k++) {
        if (c.dmg.off[k]) { if (c.scrape[k]) { const [x, z] = WPOS[k]; emit(c.x + sh * z + ch * x, 0.08 + T.y[c.idx], c.z + ch * z - sh * x, c.vx, c.vz, 3); } continue; }
        const [x, z] = WPOS[k], wx = c.x + sh * z + ch * x, wz = c.z + ch * z - sh * x;
        if (c.sl[k] > 1.35 && sp > 2 && c.surf < 2 && Math.random() < budget * Math.min(1, (c.sl[k] - 1.35) * 1.2)) smoke.spawn(wx, 0.25 + T.y[c.idx], wz, c.vx * 0.25, c.vz * 0.25, 0.9);
        if (c.surf >= 2 && k >= 2 && sp > 4 && Math.random() < budget * 0.9) dust.spawn(wx, 0.3, wz, c.vx * 0.2, c.vz * 0.2, 1.2);
      }
      if (sp > 68 && c.surf === 1 && Math.random() < 0.5) emit(c.x - sh * 1.6, 0.05 + T.y[c.idx], c.z - ch * 1.6, c.vx * 0.7, c.vz * 0.7, 4);
    }
  }
  function scrapeSparks() {}

  // ---------- racing line: raised 3D segments ahead of the car, coloured by your speed against the target ----------
  const SEG = 2, NS = Math.floor(T.n / SEG);                        // one segment every 5 m
  const segShape = (() => { const s = new THREE.Shape(), w = 0.6, l = 1.45, r = 0.22; s.moveTo(-w + r, -l); s.lineTo(w - r, -l); s.quadraticCurveTo(w, -l, w, -l + r); s.lineTo(w, l - r); s.quadraticCurveTo(w, l, w - r, l); s.lineTo(-w + r, l); s.quadraticCurveTo(-w, l, -w, l - r); s.lineTo(-w, -l + r); s.quadraticCurveTo(-w, -l, -w + r, -l); return s; })();
  const segGeo = new THREE.ExtrudeGeometry(segShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.06, bevelSegments: 2, curveSegments: 4 });
  segGeo.rotateX(-Math.PI / 2);                                       // lie flat: shape x = across, shape y = along the line
  const segA = new THREE.InstancedBufferAttribute(new Float32Array(NS), 1), segP = new THREE.InstancedBufferAttribute(new Float32Array(NS), 1);
  segGeo.setAttribute('ia', segA); segGeo.setAttribute('ip', segP);
  const lineMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { time: { value: 0 } },
    vertexShader: `attribute float ia;attribute float ip;varying vec3 vC;varying float vA;varying float vShade;uniform float time;
      void main(){vC=instanceColor;vA=ia;
        float edge=smoothstep(0.45,0.66,abs(position.x));float top=step(0.5,normal.y);
        vShade=mix(0.55,1.0,top)*(1.0-0.35*edge);
        float red=clamp((instanceColor.r-instanceColor.g)*1.5,0.0,1.0);vShade*=1.0+red*0.35*(0.5+0.5*sin(time*9.0-ip*0.9));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`,
    fragmentShader: 'varying vec3 vC;varying float vA;varying float vShade;void main(){if(vA<0.01)discard;gl_FragColor=vec4(vC*vShade,vA*0.86);}' });
  const lineMesh = new THREE.InstancedMesh(segGeo, lineMat, NS);
  {
    const col = new THREE.Color(0, 0, 0);
    for (let k = 0; k < NS; k++) {
      const i = k * SEG, a = (i - 1 + T.n) % T.n, b = (i + 1) % T.n, h = Math.atan2(T.Lx[b] - T.Lx[a], T.Lz[b] - T.Lz[a]);
      _m4.compose(_p.set(T.Lx[i], 0.06 + T.y[i], T.Lz[i]), _q.setFromEuler(_e.set(0, h, 0)), _s.set(1, 1, 1)); lineMesh.setMatrixAt(k, _m4); lineMesh.setColorAt(k, col); segP.setX(k, k);
    }
  }
  lineMesh.frustumCulled = false; lineMesh.renderOrder = 2; lineMesh.visible = false; scene.add(lineMesh);
  const lineA = segA.array; let lineFrom = -1;
  const lc = new THREE.Color(), GO = new THREE.Color(0.12, 0.95, 0.38), EASE = new THREE.Color(1, 0.78, 0.06), BRAKE = new THREE.Color(1, 0.05, 0.1);
  function updateLine(pc) {
    lineMesh.visible = !!(S.line && pc && !pc.ai && !pc.out);
    if (!lineMesh.visible) return;
    lineMat.uniforms.time.value = performance.now() / 1000;
    const span = 110, u = Math.abs(pc.u), k0 = Math.floor(pc.idx / SEG), VP = pc.prof ? pc.prof.vp : T.vp;     // ~550 m ahead
    if (lineFrom >= 0) for (let q = 0; q < span; q++) lineA[(lineFrom + q) % NS] = 0;
    lineFrom = k0;
    for (let q = 0; q < span; q++) {
      const k = (k0 + q) % NS, tgt = VP[k * SEG] * 0.97, over = u - tgt;
      // green when you can push, blending through yellow to red as you get faster than the corner allows
      if (over < -6) lc.copy(GO); else if (over < 0) lc.copy(GO).lerp(EASE, (over + 6) / 6); else lc.copy(EASE).lerp(BRAKE, Math.min(1, over / 2.5));
      lineMesh.setColorAt(k, lc);
      lineA[k] = clamp((q - 1.2) / 1.5, 0, 1) * clamp((span - q) / 30, 0, 1);   // hidden behind, fades in just ahead of the nose
    }
    lineMesh.instanceColor.needsUpdate = true; segA.needsUpdate = true;
  }
  await progress(0.9, 'Warming the tyres');
  // ---------- cameras ----------
  let camMode = 0, camYaw = 0; const look = new V3(), tmpV = new V3();
  const CAMS = ['Chase camera', 'T-cam', 'Cockpit camera', 'TV camera'];
  function updateCamera(c, dt, mode) {
    if (!c) return;
    const sh = Math.sin(c.h), ch = Math.cos(c.h), cy = T.y[c.idx];
    let fov = 62;
    const local = (f, l, y) => tmpV.set(c.x + sh * f + ch * l, y + cy, c.z + ch * f - sh * l);
    if (mode === 0) {
      let d = c.h - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * (1 - Math.exp(-dt * 5));
      const tgt = new V3(c.x - Math.sin(camYaw) * 6.4, 1.9 + cy, c.z - Math.cos(camYaw) * 6.4);
      cam.position.lerp(tgt, 1 - Math.exp(-dt * 16)); look.set(c.x + sh * 4, 0.62 + cy, c.z + ch * 4); cam.lookAt(look);
      fov = 60 + Math.min(12, Math.abs(c.u) * 0.12);
    } else if (mode === 1 || mode === 2) {
      cam.position.copy(mode === 1 ? local(-0.45, 0, 1.32) : local(-0.02, 0, 0.9));
      look.copy(local(20, 0, mode === 1 ? 0.9 : 0.6)); cam.lookAt(look); fov = mode === 1 ? 66 : 74; camYaw = c.h;
    } else {
      let best = tvCams[0], bd = 1e9;
      for (const t of tvCams) { let d = t.s - c.s; if (d < -T.len / 2) d += T.len; if (d > T.len / 2) d -= T.len; if (d > -55 && d < bd) { bd = d; best = t; } }
      cam.position.copy(best.p); cam.position.y += 0.6; look.set(c.x, 0.6 + cy, c.z); cam.lookAt(look);
      fov = clamp(2 * Math.atan(5 / cam.position.distanceTo(look)) * 57.3, 5, 55); camYaw = c.h;
    }
    if (mode < 3) { // a little road feel: kerbs and speed shake the camera
      const tt = performance.now() * 0.001, a = (c.surf === 1 ? 0.012 : 0) + (c.surf >= 2 ? 0.02 : 0) + Math.min(0.004, Math.abs(c.u) * 0.00005);
      cam.position.y += Math.sin(tt * 47) * a; cam.rotation.z += Math.sin(tt * 31 + 1) * a * 0.4;
    }
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    fence.visible = Q.fence && mode !== 3;
    sunFollow(c.x, c.z);
  }

  // ---------- input ----------
  const keys = new Set(), kb = { st: 0, th: 0, br: 0 }, pad = { b: [] };
  const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  addEventListener('keydown', e => {
    if (block.has(e.code) && race) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (!race || !$('results').classList.contains('hidden')) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { setPause(!paused); return; }
    if (paused) return;
    const pc = race.player;
    if (e.code === 'KeyE') pc.in.up = true;
    if (e.code === 'KeyQ') pc.in.dn = true;
    if (e.code === 'KeyC') { camMode = (camMode + 1) % 4; toast(CAMS[camMode]); }
    if (e.code === 'KeyL') { S.line = !S.line; save(); $('aLine').checked = S.line; toast(S.line ? 'Racing line on' : 'Racing line off'); }
    if (e.code === 'KeyR' && race.state === 'run' && !pc.finished && !pc.out) { SIM.reset(pc); toast('Back on track'); }
    if (e.code === 'KeyM') { setSound(!S.sound); toast(S.sound ? 'Sound on' : 'Sound off'); }
    if (e.code === 'KeyB') ersMode(pc);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // mouse steering: the cursor's distance from the middle of the screen is the steering angle; left button throttle, right button brake
  const ms = { x: innerWidth / 2, thr: false, brk: false, st: 0 }, mouseOn = () => S.steerIn === 'mouse' && race && race.player && !paused;
  addEventListener('mousemove', e => { ms.x = e.clientX; });
  $('cv').addEventListener('mousedown', e => { if (!mouseOn()) return; if (e.button === 0) ms.thr = true; if (e.button === 2) ms.brk = true; e.preventDefault(); });
  addEventListener('mouseup', e => { if (e.button === 0) ms.thr = false; if (e.button === 2) ms.brk = false; });
  addEventListener('contextmenu', e => { if (mouseOn()) e.preventDefault(); });
  addEventListener('blur', () => { keys.clear(); ms.thr = ms.brk = false; });
  function readInput(dt) {
    const pc = race.player; if (!pc || pc.ai || pc.out) return;
    const has = (...k) => k.some(x => keys.has(x));
    const ts = (has('ArrowLeft', 'KeyA') ? 1 : 0) - (has('ArrowRight', 'KeyD') ? 1 : 0);
    // keyboard steering eases in, more slowly at speed, and centres quickly
    const r = ts !== 0 && (Math.sign(ts) === Math.sign(kb.st) || kb.st === 0) ? Math.max(1.5, 3.2 - Math.abs(pc.u) * 0.025) : 6;
    kb.st += clamp(ts - kb.st, -r * dt, r * dt);
    const mouse = S.steerIn === 'mouse';
    kb.th += clamp((has('ArrowUp', 'KeyW') || (mouse && ms.thr) ? 1 : 0) - kb.th, -7 * dt, 4 * dt);
    kb.br += clamp((has('ArrowDown', 'KeyS', 'Space') || (mouse && ms.brk) ? 1 : 0) - kb.br, -7 * dt, 6 * dt);
    let st = kb.st, th = kb.th, br = kb.br, gp = null;
    if (mouse) {
      let m = clamp((innerWidth / 2 - ms.x) / (innerWidth * S.mouseR / 100), -1, 1);
      m = Math.abs(m) < 0.02 ? 0 : Math.sign(m) * ((Math.abs(m) - 0.02) / 0.98) ** 1.2;
      ms.st += clamp(m - ms.st, -10 * dt, 10 * dt);
      if (ts === 0) st = ms.st;
    }
    try { for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.connected) { gp = p; break; } } catch (e) {}
    if (gp) {
      const ax = gp.axes[0] || 0, gs = Math.abs(ax) < 0.07 ? 0 : -(ax - Math.sign(ax) * 0.07) / 0.93, bv = i => gp.buttons[i] ? gp.buttons[i].value : 0;
      if (Math.abs(gs) > Math.abs(st)) st = Math.sign(gs) * Math.abs(gs) ** 1.35;
      th = Math.max(th, bv(7)); br = Math.max(br, bv(6));
      const press = i => { const v = bv(i) > 0.5, was = pad.b[i]; pad.b[i] = v; return v && !was; };
      if (press(5)) pc.in.up = true; if (press(4)) pc.in.dn = true; if (press(3)) { camMode = (camMode + 1) % 4; toast(CAMS[camMode]); } if (press(9)) setPause(true); if (press(2)) ersMode(pc);
    }
    pc.in.steer = st; pc.in.thr = th; pc.in.brk = br; pc.in.ot = has('KeyF') || (gp ? bv0(gp, 0) > 0.5 : false);
  }
  const bv0 = (gp, i) => gp.buttons[i] ? gp.buttons[i].value : 0;
  const MODE_TIP = ['saves energy: deploys only out of slow corners and superclips on the straights', 'spends what it harvests, keeping a reserve', 'spends the battery everywhere'];
  function ersMode(pc) { if (!pc || pc.ai) return; pc.ers.mode = (pc.ers.mode + 1) % 3; toast(`ERS ${SIM.ERS_MODES[pc.ers.mode]} · ${MODE_TIP[pc.ers.mode]}`, 1800, pc.ers.mode === 2 ? 'var(--yel)' : pc.ers.mode === 0 ? '#38c6ff' : ''); }

  // ---------- sound: synthesised in the browser, positioned around the camera ----------
  const AU = (() => {
    let x = null, master, comp, noiseBuf, curve, frame = 0, lastGear = 0, lastSm = false, crowd, cheer = 0, menuMode = true;
    const inv = new THREE.Matrix4(), tmp = new V3();
    const A = { on: S.sound !== false, vol: (S.vol ?? 80) / 100, ctx: null };
    const gain = (v, to) => { const g = x.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const osc = (type, f, to) => { const o = x.createOscillator(); o.type = type; o.frequency.value = f; o.start(); if (to) o.connect(to); return o; };
    const filt = (type, f, q, to) => { const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
    const noise = to => { const s = x.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 1.5); if (to) s.connect(to); return s; };
    const set = (p, v, tc = 0.03) => p.setTargetAtTime(v, x.currentTime, tc);
    const panner = to => { const p = x.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 7; p.rolloffFactor = 1.3; p.maxDistance = 600; p.connect(to); return p; };
    const place = (p, wx, wy, wz) => { tmp.set(wx, wy, wz).applyMatrix4(inv); if (p.positionX) { set(p.positionX, tmp.x, 0.02); set(p.positionY, tmp.y, 0.02); set(p.positionZ, tmp.z, 0.02); } else p.setPosition(tmp.x, tmp.y, tmp.z); return tmp.length(); };
    // one engine voice: hybrid V6 harmonics + exhaust rasp, driven hard through a soft clipper
    function engine(level, rich) {
      const out = gain(0), pan = panner(master); out.connect(pan);
      const eq = filt('peaking', 2400, 1, out); eq.gain.value = 0;
      const lp = filt('lowpass', 1500, 0.8, eq), sh = x.createWaveShaper(); sh.curve = curve; sh.oversample = '2x'; sh.connect(lp);
      const pre = gain(0.6, sh);
      const h = [['sawtooth', 1, 0.5], ['sawtooth', 2, 0.28], ['square', 0.5, 0.2], ['triangle', 1.5, 0.12]].map(([t, m, v]) => ({ o: osc(t, 100, gain(v, pre)), m }));
      h[1].o.detune.value = 8;
      const rbp = filt('bandpass', 800, 1.6, null), rg = gain(0, pre); noise(rbp); rbp.connect(rg);
      return { out, pan, lp, eq, pre, h, rbp, rg, level, rich, d: 0, dop: 1,
        drive(rpm, thr, dop, vol) {
          const f = Math.max(30, rpm / 60 * 3) * dop;
          for (const k of this.h) set(k.o.frequency, f * k.m, 0.015);
          set(this.rbp.frequency, f * 3.2, 0.02); set(this.rg.gain, 0.04 + thr * 0.28, 0.03);
          set(this.lp.frequency, 380 + thr * 4200 + rpm * 0.28, 0.03); set(this.eq.gain, thr * 7, 0.05); set(this.pre.gain, 0.35 + thr * 0.9, 0.03);
          set(this.out.gain, vol * this.level * (0.42 + 0.58 * thr), 0.025);
        } };
    }
    let pv = null; const ai = [];
    const P = {};
    function build() {
      const C = window.AudioContext || window.webkitAudioContext; x = A.ctx = new C();
      const lim = x.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; lim.connect(x.destination);
      comp = x.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.25; comp.connect(lim);
      master = gain(0.4, comp); A._comp = lim;
      noiseBuf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const v = i / 511.5 - 1; curve[i] = Math.tanh(v * 2.6); }
      pv = engine(1, true); for (let k = 0; k < 4; k++) ai.push(Object.assign(engine(0.75), { car: null }));
      // player extras: turbo whistle, energy-recovery whine, tyres, kerbs, surfaces, wind, scraping
      P.turbo = gain(0, pv.out); P.tOsc = osc('sine', 3000, P.turbo);
      P.ers = gain(0, pv.out); P.ersBp = filt('bandpass', 800, 6, P.ers); P.ersO = osc('sawtooth', 600, P.ersBp);
      const dry = gain(1, master);
      P.sq = gain(0, dry); P.sq1 = filt('bandpass', 1300, 7, P.sq); P.sq2 = filt('bandpass', 2500, 9, P.sq); noise(P.sq1); noise(P.sq2);
      P.kerb = gain(0, dry); P.kerbO = osc('square', 60, filt('lowpass', 380, 0.7, P.kerb));
      P.grav = gain(0, dry); noise(filt('highpass', 1400, 0.7, P.grav)); P.grass = gain(0, dry); noise(filt('lowpass', 450, 0.7, P.grass));
      P.wind = gain(0, dry); P.windLp = filt('lowpass', 400, 0.5, P.wind); noise(P.windLp);
      P.scr = gain(0, dry); noise(filt('bandpass', 2900, 3, P.scr));
      // crowd: two broad bands of noise, louder near the grandstands and when they cheer
      crowd = gain(0, master); noise(filt('bandpass', 650, 0.7, crowd)); noise(filt('bandpass', 1700, 0.9, crowd));
    }
    function burst(dur, type, f, q, vol, at) { // short noise hit (pops, shifts, debris)
      if (!x) return; const s = x.createBufferSource(), b = filt(type, f, q, null), g = gain(0, at || master), t = x.currentTime;
      s.buffer = noiseBuf; s.connect(b); b.connect(g); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
    }
    function tone(f0, f1, dur, vol, type = 'sine', at) {
      if (!x) return; const o = x.createOscillator(), g = gain(0, at || master), t = x.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); o.start(t); o.stop(t + dur + 0.02);
    }
    A.init = (menu) => {
      if (!x) { try { build(); } catch (e) { x = null; return; } }
      if (!menu) menuMode = false;
      x.resume().catch(() => {});
    };
    A.menu = m => { menuMode = m; };
    A.update = (R, pc, dt, camMode) => {
      if (!x) return;
      frame++;
      set(master.gain, A.on && !paused ? 0.4 * A.vol : 0, 0.05);
      cam.updateMatrixWorld(); inv.copy(cam.matrixWorld).invert();
      // nearby opponents get the AI voices, with Doppler from their speed towards or away from the camera
      const near = R ? R.cars.filter(c => c !== pc && !c.gone).map(c => [c, Math.hypot(c.x - cam.position.x, c.z - cam.position.z)]).filter(a => a[1] < 170).sort((a, b) => a[1] - b[1]).slice(0, ai.length).map(a => a[0]) : [];
      for (const v of ai) if (v.car && !near.includes(v.car)) v.car = null;
      for (const c of near) if (!ai.some(v => v.car === c)) { const v = ai.find(v => !v.car); if (v) { v.car = c; v.d = -1; } }
      for (const v of ai) {
        if (!v.car) { set(v.out.gain, 0, 0.05); continue; }
        const c = v.car, d = place(v.pan, c.x, 0.6, c.z);
        if (v.d >= 0 && dt > 0) { const vr = (d - v.d) / dt; v.dop += (clamp(343 / (343 + vr), 0.7, 1.4) - v.dop) * Math.min(1, dt * 10); } v.d = d;
        v.drive(c.rpm, c.out ? 0 : c.in.thr, v.dop, c.out ? 0 : menuMode ? 0.8 : 1);
      }
      // crowd near the grandstands, swelling when they cheer
      let near2 = 0; for (const s of STANDS) { const p = atS(s, OUT * 30, 0); near2 = Math.max(near2, clamp(1 - Math.hypot(p[0] - cam.position.x, p[2] - cam.position.z) / 260, 0, 1)); }
      cheer = Math.max(0, cheer - dt * 0.25); set(crowd.gain, (0.025 + cheer * 0.12) * near2 + cheer * 0.03, 0.2);
      if (!pc) { for (const k of ['turbo', 'ers', 'sq', 'kerb', 'grav', 'grass', 'wind', 'scr']) set(P[k].gain, 0, 0.05); set(pv.out.gain, 0, 0.05); return; }
      // the player's car
      const sp = Math.abs(pc.u), th = pc.out ? 0 : pc.ai ? pc.in.thr : (pc.gear === -1 && pc.auto ? pc.in.brk : pc.in.thr), onboard = camMode === 1 || camMode === 2;
      const d = place(pv.pan, pc.x, 0.6, pc.z);
      if (pv.d > 0 && dt > 0) { const vr = (d - pv.d) / dt; pv.dop += (clamp(343 / (343 + vr), 0.7, 1.4) - pv.dop) * Math.min(1, dt * 10); } pv.d = d;
      let vol = pc.out ? 0 : 1;
      if (pc.rpm > 11900 && th > 0.5) vol *= frame % 2 ? 0.45 : 1;                     // rev limiter
      pv.drive(pc.rpm, th, camMode === 3 ? pv.dop : 1, vol);
      if (pc.gear !== lastGear) { if (lastGear && sp > 3) { burst(0.05, 'bandpass', 1300, 1.2, 0.35, pv.out); burst(0.07, 'lowpass', 180, 0.8, 0.5); set(pv.pre.gain, 0.1, 0.008); } lastGear = pc.gear; }
      if (th < 0.08 && pc.rpm > 7500 && sp > 15 && Math.random() < 0.22) burst(0.03 + Math.random() * 0.04, 'bandpass', 700 + Math.random() * 900, 2, 0.2 + Math.random() * 0.25, pv.out);  // overrun pops
      set(P.tOsc.frequency, 1800 + pc.boost * 4200 * (0.5 + pc.rpm / 24000), 0.05); set(P.turbo.gain, pc.boost * th * 0.022, 0.08);
      if (pc.boost > 0.7 && th < 0.05 && P.lastTh > 0.6) burst(0.25, 'highpass', 2500, 0.7, 0.12, pv.out);   // wastegate chirp on lift
      P.lastTh = th;
      const fl = pc.ers ? pc.ers.flow : 0; set(P.ersO.frequency, 220 + sp * 24 + (fl < 0 ? 140 : 0), 0.05); set(P.ersBp.frequency, 220 + sp * 24, 0.05); set(P.ers.gain, sp > 8 ? Math.min(0.06, Math.abs(fl) / 350e3 * (fl < 0 ? 0.055 : 0.035)) : 0, 0.08);
      const slip = Math.max(pc.slipF, pc.slipR), sq = pc.surf < 2 && sp > 3 ? clamp((slip - 0.95) * 0.22, 0, 0.2) + (pc.lockF ? 0.08 : 0) : 0;
      set(P.sq.gain, sq, 0.03); set(P.sq1.frequency, 1100 + slip * 180 + (pc.lockF ? 500 : 0), 0.05); set(P.sq2.frequency, 2300 + slip * 260, 0.05);
      set(P.kerb.gain, pc.surf === 1 && sp > 4 ? 0.2 : 0, 0.02); set(P.kerbO.frequency, clamp(sp * 2.2, 25, 160), 0.02);
      set(P.grav.gain, pc.surf === 3 && sp > 2 ? 0.08 + Math.random() * 0.1 : 0, 0.02); set(P.grass.gain, pc.surf === 2 && sp > 2 ? Math.min(0.18, sp * 0.004) : 0, 0.05);
      set(P.wind.gain, Math.min(onboard ? 0.22 : 0.12, sp * sp * (onboard ? 0.000035 : 0.00002)), 0.1); set(P.windLp.frequency, 250 + sp * 14, 0.1);
      set(P.scr.gain, pc.scrape.some(Boolean) ? 0.12 + Math.random() * 0.1 : 0, 0.02);
      if (pc.sm !== lastSm) { burst(0.05, 'bandpass', pc.sm ? 2600 : 1800, 2, 0.22); lastSm = pc.sm; }
    };
    A.hit = (m, wx, wz) => {
      if (!x || !A.on) return;
      const p = panner(master); place(p, wx, 0.4, wz); const v = Math.min(1, m / 14);
      tone(95, 32, 0.35, 0.6 * v, 'sine', p); burst(0.35, 'lowpass', 900 + m * 60, 0.8, 0.7 * v, p);
      if (m > 9) { burst(0.6, 'bandpass', 3300, 9, 0.35 * v, p); for (let k = 0; k < 4; k++) setTimeout(() => burst(0.05, 'bandpass', 1500 + Math.random() * 3000, 3, 0.18, p), 80 + k * 90 + Math.random() * 60); }
    };
    A.beep = hi => tone(hi ? 990 : 660, hi ? 990 : 660, 0.14, 0.18, 'sine');
    A.cheer = v => { cheer = Math.min(1, cheer + (v || 1)); };
    A.apply = () => { if (x && master) set(master.gain, A.on ? 0.4 * A.vol : 0, 0.03); };
    A.click = () => !A.on ? 0 : tone(1200, 900, 0.05, 0.08, 'triangle');
    A.alert = lvl => { if (lvl === 'pen') { tone(520, 520, 0.16, 0.16, 'square'); setTimeout(() => tone(390, 390, 0.22, 0.16, 'square'), 170); } else if (lvl === 'warn' || lvl === 'give') { tone(880, 880, 0.1, 0.12); setTimeout(() => tone(880, 880, 0.1, 0.12), 140); } else if (lvl === 'ok' || lvl === 'nfa') tone(660, 990, 0.18, 0.1); else tone(740, 740, 0.12, 0.08); };
    A.reset = () => { lastGear = 0; lastSm = false; };
    return A;
  })();
  addEventListener('pointerdown', () => AU.init(!race), { once: true });
  addEventListener('keydown', () => AU.init(!race), { once: true });

  // ---------- HUD ----------
  const leds = $('leds'); leds.innerHTML = '<i></i>'.repeat(15); const ledEls = [...leds.children];
  const secEls = [...$('secs').children], dmgEls = {}; ['dFL', 'dFR', 'dRW', 'dFloor', 'w0', 'w1', 'w2', 'w3'].forEach(id => dmgEls[id] = $(id));
  let toastT = 0;
  function toast(msg, ms = 1600, color) { const t = $('toast'); t.textContent = msg; t.style.color = color || ''; t.classList.add('show'); toastT = ms / 1000; }
  const mapC = $('mapc'), mg = mapC.getContext('2d');
  let mapF;
  { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]); }
    const sc = 320 / Math.max(x1 - x0, z1 - z0), ox = (360 - (x1 - x0) * sc) / 2, oz = (360 - (z1 - z0) * sc) / 2; mapF = (x, z) => [ox + (x - x0) * sc, oz + (z - z0) * sc]; }
  const mapPath = new Path2D(); for (let i = 0; i <= T.n; i++) { const [x, y] = mapF(T.px[i % T.n], T.pz[i % T.n]); i ? mapPath.lineTo(x, y) : mapPath.moveTo(x, y); }
  function drawMap(R) {
    mg.clearRect(0, 0, 360, 360); mg.lineJoin = 'round';
    mg.strokeStyle = '#555b66'; mg.lineWidth = 12; mg.stroke(mapPath); mg.strokeStyle = '#d9dce2'; mg.lineWidth = 4; mg.stroke(mapPath);
    const [sx, sy] = mapF(T.px[0], T.pz[0]); mg.fillStyle = '#e8112d'; mg.fillRect(sx - 3, sy - 9, 6, 18);
    for (const c of R.cars) { if (c.player || c.gone) continue; const [x, y] = mapF(c.x, c.z); mg.globalAlpha = c.out ? 0.4 : 1; mg.fillStyle = css(c.color); mg.beginPath(); mg.arc(x, y, 7, 0, 7); mg.fill(); mg.strokeStyle = '#111'; mg.lineWidth = 2; mg.stroke(); }
    mg.globalAlpha = 1;
    const p = R.player; if (p) { const [x, y] = mapF(p.x, p.z); mg.fillStyle = '#e8112d'; mg.beginPath(); mg.arc(x, y, 10, 0, 7); mg.fill(); mg.strokeStyle = '#fff'; mg.lineWidth = 3.5; mg.stroke(); }
  }
  const dcol = d => d < 0.05 ? '#e9ebef' : d < 0.35 ? '#f5c518' : d < 0.7 ? '#ff8a1f' : '#e8112d';
  function paintPart(el, d, lost) { el.style.fill = lost ? 'none' : dcol(d); el.style.stroke = lost ? '#e8112d' : 'none'; el.style.strokeDasharray = lost ? '3 2' : ''; }
  let hudT = 0, bestSec = [0, 0, 0], offT = 0, lastLights = 0, ersT = 0;
  function ersHud(pc) {
    const E = pc.ers, f = E.soc / SIM.ERS.store, fl = E.flow;
    $('eFill').style.width = (f * 100).toFixed(1) + '%'; $('eBar').classList.toggle('low', f < 0.15);
    const ot = $('eOt');
    ot.className = E.otOn ? 'on' : E.boost ? 'boost' : E.otArm ? 'ready' : '';
    ot.textContent = E.otOn ? 'Overtake on' : E.boost ? 'Boost' : E.otArm ? 'Overtake · F' : 'Overtake';
    if ((ersT -= 1) > 0) return; ersT = 6;
    $('ePct').textContent = Math.round(f * 100) + '%'; $('eMJ').textContent = (E.soc / 1e6).toFixed(1) + ' MJ'; $('eMode').textContent = SIM.ERS_MODES[E.mode];
    const ft = $('eFlowT'), kw = Math.round(Math.abs(fl) / 1000);
    ft.className = fl > 2000 ? 'dep' : fl < -2000 ? 'har' : '';
    ft.textContent = E.start && pc.u < SIM.ERS.start ? 'MGU-K off until 50 km/h' : fl > 2000 ? `Deploy ${kw} kW` : fl < -2000 ? `${E.clip ? 'Superclip' : 'Harvest'} ${kw} kW` : 'MGU-K idle';
    const cap = SIM.ERS.harvest + (E.otLap ? SIM.ERS.otBonus : 0);
    $('eHarv').textContent = `Harvested ${(E.harv / 1e6).toFixed(1)} / ${(cap / 1e6).toFixed(1)} MJ this lap`;
  }
  function hud(dt) {
    const R = race, pc = R.player, D = pc.dmg;
    const kmh = Math.abs(pc.u) * 3.6;
    $('spd').textContent = Math.round(kmh); $('gear').textContent = pc.gear === -1 ? 'R' : pc.hold && !pc.in.thr ? 'N' : pc.gear;
    const rf = clamp((pc.rpm - 3000) / 9000, 0, 1), tf = $('tFill'); tf.setAttribute('stroke-dasharray', `${(rf * 301.6).toFixed(1)} 400`); tf.style.stroke = pc.rpm > 11500 ? '#e8112d' : pc.rpm > 10500 ? '#f5c518' : '#f3f4f6';
    const lit = clamp(Math.round((pc.rpm - 9000) / 2600 * 15), 0, 15), flash = pc.rpm > 11650 && (performance.now() % 160 < 80);
    ledEls.forEach((e, i) => e.style.background = flash ? '#b04dff' : i < lit ? (i < 5 ? '#2fd36b' : i < 10 ? '#e8112d' : '#b04dff') : '');
    paintPart(dmgEls.dFL, D.fwL, D.lost.fwL); paintPart(dmgEls.dFR, D.fwR, D.lost.fwR); paintPart(dmgEls.dRW, D.rw, D.lost.rw); paintPart(dmgEls.dFloor, D.floor, false);
    for (let k = 0; k < 4; k++) {
      const e = dmgEls['w' + k], s = pc.sl[k];
      if (D.off[k]) { e.style.fill = 'none'; e.style.stroke = '#e8112d'; e.style.strokeDasharray = '3 2'; continue; }
      e.style.fill = s > 1.15 ? '#e8112d' : s > 0.85 ? '#f5c518' : '#59606d';
      e.style.stroke = D.susp[k] > 0.05 ? dcol(D.susp[k]) : 'none'; e.style.strokeWidth = 3; e.style.strokeDasharray = '';
    }
    $('aids').innerHTML = `<span class="${pc.assist.abs ? 'on' : ''} ${pc.absAct ? 'act' : ''}">ABS</span><span class="${pc.assist.tc ? 'on' : ''} ${pc.tcAct ? 'act' : ''}">TC</span><span class="on ${pc.sm ? 'drs' : ''}" title="Active aero: Straight Mode or Corner Mode">${pc.sm ? 'Straight' : 'Corner'}</span><span class="on">${pc.auto ? 'Auto' : 'Manual'}</span>`;
    ersHud(pc); $('hint').classList.toggle('fade', R.state === 'run' && R.t > 12);
    const mb = $('mbar'); mb.hidden = S.steerIn !== 'mouse' || !!pc.ai; if (!mb.hidden) $('mdot').style.left = (50 - clamp(pc.in.steer, -1, 1) * 50) + '%';
    const cur = R.state === 'run' && (pc.lap >= 1 || R.mode === 'race') && !pc.finished && !pc.out ? R.t - pc.lapStart : 0;
    $('tCur').textContent = cur > 0 ? fmt(cur) : '0:00.000';
    let dl = '';
    if (pc.best && pc.lap >= 1 && !pc.finished) { const b = Math.floor(pc.s / 10), ref = pc.best[b]; if (ref > 0 && b > 0) { const d = cur - ref; dl = `<span style="color:${d <= 0 ? 'var(--grn)' : 'var(--yel)'}">${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}</span>`; } }
    $('tDelta').innerHTML = dl;
    $('tInv').textContent = pc.lapInv && R.state === 'run' && !pc.finished ? 'Lap time deleted' : '';
    const ru = R.rules; $('tPen').classList.toggle('hidden', !pc.pen.time); $('tPen').lastChild.textContent = `+${pc.pen.time} s`;
    $('tWarn').classList.toggle('hidden', !(ru.on && R.mode === 'race' && pc.pen.warn)); $('tWarn').lastChild.textContent = `${pc.pen.warn} / ${ru.warnings}`;
    tickNotices(dt, pc);
    $('lights').classList.toggle('hidden', R.state !== 'lights');
    if (R.state === 'lights' && R.lights !== lastLights && R.lights > 0) AU.beep(); lastLights = R.state === 'lights' ? R.lights : 0;
    [...$('lights').children].forEach((e, i) => e.classList.toggle('on', i < R.lights));
    gantryLights.forEach((m, i) => m.color.setHex(R.state === 'lights' && i < R.lights ? 0xff1a1a : 0x2a0508));
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
    if (pc.wrong > 1 && toastT <= 0) toast('Wrong way', 900, 'var(--yel)');
    offT = Math.abs(pc.u) < 1.5 && (pc.surf >= 2 || Math.abs(pc.lat) > W) && R.state === 'run' && !pc.ai && !pc.out ? offT + dt : 0;
    if (offT > 3 && toastT <= 0) toast('Press R to rejoin the track', 1500);
    hudT -= dt; if (hudT > 0) return; hudT = 0.25;
    const st = SIM.standings(R), me = st.indexOf(pc);
    $('pPos').textContent = R.mode === 'race' ? me + 1 : '–'; $('pOf').textContent = R.mode === 'race' ? '/' + st.length : '';
    $('pLap').textContent = pc.out ? 'Retired' : R.mode === 'race' ? (pc.finished ? 'Finished' : `Lap ${clamp(pc.lap, 1, R.laps)}/${R.laps}`) : (pc.lap >= 1 ? `Lap ${pc.lap}` : 'Out lap');
    $('tLast').textContent = fmt(pc.lastLap); $('tBest').textContent = fmt(pc.bestLap);
    $('tBest').className = R.fastest && R.fastest.car === pc ? 'pur' : '';
    const lead = st[0];
    $('tower').style.display = R.mode === 'race' ? '' : 'none';
    const rows = clamp(Math.floor((innerHeight - 390) / 26), 6, 22), show = new Set();
    if (st.length <= rows) st.forEach((c, k) => show.add(k)); else { for (let k = 0; k < 3; k++) show.add(k); const a = clamp(me - Math.floor((rows - 4) / 2), 3, st.length - (rows - 3)); for (let k = a; k < a + rows - 3; k++) show.add(k); }
    if (R.mode === 'race') $('tower').innerHTML = st.map((c, k) => {
      if (!show.has(k)) return k === 3 ? '<li class="gap"><span></span><i></i><span>···</span><span></span></li>' : '';
      let g = '';
      if (c.out) g = 'DNF';
      else if (k === 0) g = c.finished ? 'Flag' : 'Leader';
      else if (c.finished) g = '+' + Math.max(0, (c.finishT + c.pen.time) - (lead.finishT + lead.pen.time)).toFixed(1);
      else if (R.state !== 'run') g = '';
      else { const gl = SIM.total(lead) - SIM.total(c); g = gl > T.len ? '+' + Math.floor(gl / T.len) + 'L' : '+' + ((SIM.total(st[k - 1]) - SIM.total(c)) / Math.max(15, c.u)).toFixed(1); }
      return `<li class="${c.player ? 'me' : ''} ${c.out ? 'out' : ''}"><span>${k + 1}</span><i style="background:${css(c.color)}"></i><span>${c.player ? 'You' : c.name[0] + '. ' + c.name.split(' ').slice(1).join(' ')}${c.pen.time ? `<span class="pt">+${c.pen.time}s</span>` : ''}</span><span class="g">${g}</span></li>`;
    }).join('');
    drawMap(R);
  }
  function handleEvents(R) {
    for (const e of R.events) {
      if (e.type === 'hit') { if (e.m > 2.5) emit(e.x, 0.25 + T.y[e.a.idx], e.z, e.a.vx, e.a.vz, Math.min(30, e.m * 2) | 0); if (Math.hypot(e.x - cam.position.x, e.z - cam.position.z) < 160) AU.hit(e.m, e.x, e.z); continue; }
      if (e.type === 'part') { spawnPart(e.car, e.part); if (Math.hypot(e.car.x - cam.position.x, e.car.z - cam.position.z) < 160) AU.hit(10, e.car.x, e.car.z); if (race && e.car.player) toast(e.part[0] === 'w' ? 'Wheel gone. Esc to retire' : e.part === 'rw' ? 'Rear wing lost' : 'Front wing lost', 2400, 'var(--red)'); continue; }
      if (!race) continue;
      if (e.type === 'go') { toast('Go!', 900); AU.cheer(1); }
      else if (e.type === 'ot') { if (e.on && !e.was) toast(`Overtake enabled · ${e.gap.toFixed(2)} s behind ${e.who ? e.who.name : ''}`, 2000, 'var(--grn)'); else if (e.on) toast('Overtake enabled for another lap', 1500, 'var(--grn)'); else if (e.was) toast(`Overtake lost · ${e.gap < 9 ? e.gap.toFixed(1) + ' s' : 'over a second'} behind`, 1600, 'var(--yel)'); else if (e.gap < 2.5) toast(`Detection · ${e.gap.toFixed(2)} s · need under 1.0 s for Overtake`, 1500); }
      else if (e.type === 'damage') { const D = e.car.dmg; if (toastT <= 0.2) toast(D.rw > D.fwL + D.fwR ? 'Rear wing damage' : 'Front wing damage', 1400, 'var(--yel)'); }
      else if (e.type === 'retire' && !e.car.player) toast(`${e.car.name} is out of the race`, 2000);
      else if (e.type === 'lap') toast(`Lap ${fmt(e.t)}${e.inv ? ' · deleted for track limits' : e.pb ? ' · personal best' : ''}`, 2200, e.inv ? 'var(--yel)' : '');
      else if (e.type === 'steward') notice(e);
      else if (e.type === 'fastest' && R.cars.length > 1) setTimeout(() => { if (race === R) toast(`Fastest lap · ${e.car.name} ${fmt(e.t)}`, 2200, 'var(--pur)'); }, e.car.player ? 2300 : 0);
      else if (e.type === 'sector') {
        if (e.i === 0) secEls[1].style.background = secEls[2].style.background = '';
        const pb = !bestSec[e.i] || e.t < bestSec[e.i]; if (pb) bestSec[e.i] = e.t;
        secEls[e.i].style.background = pb ? 'var(--grn)' : 'var(--yel)';
      } else if ((e.type === 'finish' || e.type === 'retire') && e.car.player) { if (e.type === 'finish') AU.cheer(1); setTimeout(showResults, e.type === 'finish' ? 1600 : 800); }
    }
    R.events.length = 0;
  }
  // ---------- stewards' notices ----------
  const notes = [];
  const BW = '<svg viewBox="0 0 26 26"><rect width="26" height="26" fill="#fff"/><path d="M0 0H26V26Z" fill="#111"/></svg>';
  function notice(e) {
    const mine = e.car.player || (e.other && e.other.player);
    if (!mine && e.level !== 'pen') return;
    if (!mine && notes.filter(n => !n.mine).length >= 1) return;
    const el = document.createElement('div'), lim = race && race.rules ? race.rules.warnings : 3;
    el.className = `sn ${e.level}${mine ? '' : ' minor'}`;
    const title = mine ? (e.car.player || e.level === 'inv' || e.level === 'nfa' ? e.text : `${e.car.name}: ${e.text}`) : `Penalty · ${e.car.name} ${e.text.replace(' second time penalty', ' s')}`;
    el.innerHTML = `<i></i>${e.level === 'warn' && /black and white/.test(e.sub) ? BW : '<span></span>'}<div><b></b><span></span></div>`;
    el.querySelector('b').textContent = title; el.querySelector(':scope > div > span').textContent = e.sub;
    $('stew').prepend(el);
    const n = { el, t: e.level === 'give' ? 99 : mine ? 5 : 3.5, give: e.level === 'give' && e.car.player, mine, sub: e.sub };
    notes.push(n); while (notes.length > 3) notes.shift().el.remove();
    if (e.car.player) AU.alert(e.level);
    // a resolved investigation or a returned place replaces the earlier notice
    if (['nfa', 'pen', 'warn', 'ok'].includes(e.level)) for (const o of notes) if (o !== n && (o.el.classList.contains('inv') || (e.level === 'ok' && o.el.classList.contains('give')) || (e.level === 'pen' && o.el.classList.contains('give')))) o.t = Math.min(o.t, 0.3);
  }
  function tickNotices(dt, pc) {
    for (let k = notes.length - 1; k >= 0; k--) {
      const n = notes[k]; n.t -= dt;
      if (n.give && pc.gb) n.el.querySelector(':scope > div > span').textContent = `${n.sub} · ${Math.max(0, Math.ceil(pc.gb.until - race.t))} s left`;
      if (n.t <= 0) { n.el.remove(); notes.splice(k, 1); }
    }
  }
  let resTimer = 0;
  function renderResults() {
    const R = race, st = SIM.standings(R), lead = st[0];
    const ft = c => c.finishT + c.pen.time;
    $('resTable').innerHTML = '<tr><th>Pos</th><th>Driver</th><th>Team</th><th class="n">Time</th><th class="n">Penalty</th><th class="n">Best lap</th></tr>' + st.map((c, k) => {
      const tm = c.out ? 'DNF' : c.finished ? (k === 0 ? fmt(ft(c)) : '+' + (ft(c) - ft(lead)).toFixed(3)) : 'Running';
      const best = c.bestLap ? `<span class="${R.fastest && R.fastest.car === c ? 'pur' : ''}">${fmt(c.bestLap)}</span>` : '–';
      return `<tr class="${c.player ? 'me' : ''}"><td>${c.out ? '–' : k + 1}</td><td><i style="display:inline-block;width:6px;height:14px;margin-right:8px;background:${css(c.color)}"></i>${c.name}</td><td style="color:var(--dim)">${c.team ? c.team.name : ''}</td><td class="n">${tm}</td><td class="n" style="color:${c.pen.time ? '#ff5a6e' : 'inherit'}">${c.pen.time ? '+' + c.pen.time + ' s' : '–'}</td><td class="n">${best}</td></tr>`;
    }).join('');
  }
  function showResults() {
    if (!race || !$('results').classList.contains('hidden')) return;
    const st = SIM.standings(race), me = st.indexOf(race.player) + 1;
    $('resTitle').textContent = race.player.out ? 'Retired from the race' : me === 1 ? 'You won at Ridgeway Park' : `You finished P${me} of ${st.length}`;
    renderResults(); $('results').classList.remove('hidden'); $('pause').classList.add('hidden'); paused = false; $('bAgain').focus(); camMode = 3;
    clearInterval(resTimer); resTimer = setInterval(() => { if (race && !$('results').classList.contains('hidden')) renderResults(); }, 700);
  }

  // ---------- flow ----------
  let race = null, attract = null, paused = false;
  /*DBG*/
  function startAttract() { attract = SIM.createRace({ mode: 'attract', opp: 8, laps: 99, diff: 0.95, seed: 5, damage: 0 }); setCars(attract); for (let k = 0; k < 480 * 4; k++) SIM.update(attract, SIM.H); attract.events.length = 0; }
  function boot2() { const d = document.createElement('div'); d.id = 'boot'; const t = SIM.TRACKS.find(x => x.id === S.track); d.innerHTML = `<div class="ld"><b>Slip<em>stream</em></b><span>Loading ${t ? t.name : ''}</span><i><s style="width:5%"></s></i></div>`; document.body.appendChild(d); }
  function startRace() {
    if (S.track !== T.id) { save(); location.hash = `track=${S.track}&go=${S.mode}`; boot2(); location.reload(); return; }
    save(); clearInterval(resTimer);
    race = SIM.createRace({ mode: S.mode, team: S.team, seat: +S.seat, opp: +S.opp, laps: +S.laps, diff: S.diff / 100, auto: S.auto, assist: { abs: S.abs, tc: S.tc, steer: S.steer }, damage: +S.damage, stewards: +S.stewards, seed: Math.floor(Math.random() * 1000) });
    attract = null; setCars(race); notes.splice(0).forEach(n => n.el.remove()); bestSec = [0, 0, 0]; secEls.forEach(e => e.style.background = ''); lineFrom = -1;
    lineA.fill(0); segA.needsUpdate = true; lineFrom = -1;
    kb.st = kb.th = kb.br = 0; camMode = 0; camYaw = race.player.h; paused = false; acc = 0;
    ['menu', 'pause', 'results'].forEach(id => $(id).classList.add('hidden')); $('hud').classList.remove('hidden');
    $('toast').classList.remove('show'); toastT = 0;
    AU.init(false); AU.menu(false); AU.reset();
    if (S.mode !== 'race') toast('Practice · lap timing starts at the line · Overtake always armed', 2400);
  }
  function toMenu() { AU.menu(true); race = null; paused = false; clearInterval(resTimer); lineMesh.visible = false; ['pause', 'results', 'hud'].forEach(id => $(id).classList.add('hidden')); $('menu').classList.remove('hidden'); startAttract(); }
  function setPause(p) {
    if (!race || !$('results').classList.contains('hidden')) return;
    paused = p; $('pause').classList.toggle('hidden', !p);
    $('bRetire').classList.toggle('hidden', race.mode !== 'race' || race.player.finished || race.player.out);
    if (AU.ctx) (p ? AU.ctx.suspend() : AU.ctx.resume()).catch(() => {});
    if (p) $('bResume').focus();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && race && !paused) setPause(true); });
  function setSound(on) {
    S.sound = on; AU.on = on; AU.apply(); save();
    $('aSound').checked = on; $('bSound').textContent = on ? 'Sound: on' : 'Sound: off'; $('sVol').disabled = !on;
  }
  $('bSound').onclick = () => setSound(!S.sound);
  $('aSound').onchange = e => setSound(e.target.checked);
  $('sVol').value = S.vol; $('vVol').textContent = S.vol + '%';
  $('sVol').oninput = e => { S.vol = +e.target.value; AU.vol = S.vol / 100; AU.apply(); $('vVol').textContent = S.vol + '%'; save(); };
  $('bResume').onclick = () => setPause(false); $('bRestart').onclick = startRace; $('bQuit').onclick = toMenu;
  $('bRetire').onclick = () => { if (!race) return; SIM.retire(race.player, race); setPause(false); };
  $('bAgain').onclick = startRace; $('bMenu').onclick = toMenu;

  // garage: eleven teams, each car with its own specs and figures measured from its physics
  const STATS = SIM.carStats(), pct = x => (x * 100).toFixed(1) + '%', kw = x => `${Math.round(x)} kW<small>${Math.round(x * 1.341)} hp</small>`;
  const sur = n => n.split(' ').slice(1).join(' '), nth = k => k + (['th', 'st', 'nd', 'rd'][(k % 100 > 10 && k % 100 < 14) ? 0 : k % 10] || 'th');
  $('teams').innerHTML = STATS.map((st, i) => { const t = st.t, a = SIM.DRIVERS[i * 2][0], b = SIM.DRIVERS[i * 2 + 1][0];
    return `<label><input type="radio" name="team" value="${t.id}"><span class="tt" style="--tc:${css(t.col)}"><b>${t.name}</b><em>${sur(a)} · ${sur(b)}</em><small>${t.puName} power · ${nth(t.last)} in 2026</small></span></label>`; }).join('');
  function seats() {
    const i = SIM.TEAMS.findIndex(t => t.id === S.team);
    $('seats').innerHTML = [0, 1].map(k => `<label><input type="radio" name="seat" value="${k}"${+S.seat === k ? ' checked' : ''}><span>Replace ${SIM.DRIVERS[i * 2 + k][0]}</span></label>`).join('');
    document.querySelectorAll('input[name=seat]').forEach(r => r.onchange = () => { S.seat = +r.value; AU.click(); });
  }
  function showTeam() {
    const st = STATS.find(x => x.t.id === S.team) || STATS[4], t = st.t;
    $('garage').style.setProperty('--tc', css(t.col));
    $('gRank').textContent = `${t.name} · ${st.rank === 1 ? 'fastest' : st.rank === STATS.length ? 'slowest' : 'predicted ' + nth(st.rank)} of ${STATS.length} on pace`; seats();
    $('tNote').textContent = t.note;
    const B = [['Overall', 'overall'], ['Power', 'power'], ['Aero grip', 'aero'], ['Slow corners', 'grip'], ['Braking', 'brakes'], ['Traction', 'traction'], ['Agility', 'agility'], ['Hybrid', 'energy']];
    $('bars').innerHTML = B.map(([l, k], i) => `<div class="bar${i ? '' : ' ov'}"><span>${l}</span><i><s style="width:${st.r[k]}%"></s></i><b>${st.r[k]}</b></div>`).join('');
    const df = 0.6125 * t.cla * (250 / 3.6) ** 2 / 9.81, mg = (t.mech - 1) * 100;
    const rows = [['Team'], ['Team boss', t.boss], ['Engine', `${t.puName}, ${t.works ? 'works team' : 'customer'}`], ['Staff', t.staff.toLocaleString()], ['Season budget', `$${t.budget}M`], ['Cost cap', '$215M'], ['2026 constructors\'', nth(t.last)],
      ['Power unit'], ['ICE, 1.6 V6 turbo', kw(t.ice)], ['MGU-K', kw(350)], ['Peak combined', kw(t.ice + 350)], ['Hybrid efficiency', pct(t.kEff)], ['Battery, usable', '4.0 MJ'], ['Turbo spool', (1 / t.turbo).toFixed(2) + ' s'], ['Gearshift', t.shift + ' ms'], ['Rev limit', '12,000 rpm'],
      ['Chassis'], ['Mass with driver', t.mass + ' kg'], ['Power to weight', Math.round(st.pw).toLocaleString() + ' hp/t'], ['Weight on front', pct(t.wd)], ['CG height', Math.round(t.cg * 1000) + ' mm'], ['Wheelbase', Math.round(t.wb * 1000).toLocaleString() + ' mm'], ['Mechanical grip', (mg >= 0 ? '+' : '−') + Math.abs(mg).toFixed(1) + '%'], ['Brake torque', t.brake.toLocaleString() + ' Nm'], ['Brake bias', pct(t.bias) + ' front'], ['Diff locking', t.diff + ' Nm/(rad/s)'], ['Yaw inertia', Math.round(SIM.carP(t).Iz).toLocaleString() + ' kg·m²'],
      ['Aerodynamics'], ['Drag area, CdA', t.cda.toFixed(2) + ' m²'], ['Downforce area, ClA', t.cla.toFixed(2) + ' m²'], ['Lift to drag', st.ld.toFixed(2)], ['Aero balance', t.bal.toFixed(1) + '% front'], ['Downforce at 250 km/h', Math.round(df).toLocaleString() + ' kg'], ['Front roll stiffness', pct(t.rsd)],
      ['Performance'], ['Top speed, Straight Mode', Math.round(st.top) + ' km/h'], ['Top speed, Overtake', Math.round(st.topOt) + ' km/h'], ['0–100 km/h', st.t100.toFixed(2) + ' s'], ['0–200 km/h', st.t200.toFixed(2) + ' s'], ['Braking 300–100 km/h', Math.round(st.brk) + ' m'], ['Grip at 80 km/h', st.g80.toFixed(2) + ' g'], ['Grip at 250 km/h', st.g250.toFixed(2) + ' g'], [`Ideal lap, ${T.name}`, fmt(st.lap)]];
    $('spec').innerHTML = rows.map(r => r.length === 1 ? `<div class="hd">${r[0]}</div>` : `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');
  }
  // calendar: twelve rounds and the test track, each drawn from its own outline
  const OUTL = {}; const outline = (id, w, h, pad) => { const pts = OUTL[id] || (OUTL[id] = SIM.trace(id).pts); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
    const sc = Math.min((w - 2 * pad) / (b - a), (h - 2 * pad) / (d - c)), ox = (w - (b - a) * sc) / 2, oz = (h - (d - c) * sc) / 2;
    return { d: 'M' + pts.filter((p, k) => k % 3 === 0).map(([x, z]) => ((x - a) * sc + ox).toFixed(1) + ' ' + ((z - c) * sc + oz).toFixed(1)).join('L') + 'Z', s: [((pts[0][0] - a) * sc + ox).toFixed(1), ((pts[0][1] - c) * sc + oz).toFixed(1)] }; };
  const corners = id => { const t = SIM.TRACKS.find(x => x.id === id); return t.prog ? t.prog.filter(c => c[0] === 'T' && Math.abs(c[1]) >= 25).length : 12; };
  $('rounds').innerHTML = SIM.TRACKS.map((t, k) => { const o = outline(t.id, 120, 70, 6);
    return `<label><input type="radio" name="track" value="${t.id}"><span class="rd"><em>${t.real ? 'Round ' + (k + 1) : 'Test track'}</em><b>${t.name}</b><svg viewBox="0 0 120 70" aria-hidden="true"><path d="${o.d}"/></svg><small>${t.country !== 'Test track' ? t.country + ' · ' : ''}${(SIM.trace ? (t.len || 3545) / 1000 : 0).toFixed(2)} km</small></span></label>`; }).join('');
  function showTrack() {
    const t = SIM.TRACKS.find(x => x.id === S.track) || TRK, k = SIM.TRACKS.indexOf(t), o = outline(t.id, 300, 190, 14);
    $('cMap').innerHTML = `<path d="${o.d}" class="trk"/><circle cx="${o.s[0]}" cy="${o.s[1]}" r="6" class="st"/>`;
    $('cName').textContent = t.place; $('cKind').textContent = t.kind + (t.real ? ` · inspired by the ${t.real} Grand Prix` : '');
    const f = [['Round', t.real ? `${k + 1} of 12` : 'Test track'], ['Length', ((t.len || T.len) / 1000).toFixed(3) + ' km'], ['Corners', corners(t.id)], ['Direction', t.ccw ? 'Anticlockwise' : t.cross ? 'Figure of eight' : 'Clockwise'], ['Run-off', { asphalt: 'Wide asphalt', street: 'Walls, no run-off', gravel: 'Gravel traps', grass: 'Grass, walls close' }[t.runoff]], ['Track width', Math.round(t.width * 2) + ' m']];
    $('cFacts').innerHTML = f.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('cRound').textContent = t.id === T.id ? 'Loaded' : 'Loads when you start';
  }
  // menu controls
  const diffName = v => v < 88 ? 'Club' : v < 94 ? 'Amateur' : v < 100 ? 'Pro' : 'Alien';
  const syncMenu = () => {
    document.querySelectorAll('.raceOnly').forEach(e => e.style.display = S.mode === 'race' ? '' : 'none');
    $('vOpp').textContent = S.opp; $('vDiff').textContent = diffName(+S.diff) + ' ' + S.diff + '%';
    $('go').textContent = S.mode === 'race' ? 'Start race' : 'Start practice';
    showTeam(); showTrack();
    $('mRow').style.display = S.steerIn === 'mouse' ? '' : 'none';
  };
  const radios = (name, key, num) => document.querySelectorAll(`input[name=${name}]`).forEach(r => { r.checked = (num ? +r.value : r.value) === S[key]; r.onchange = () => { S[key] = num ? +r.value : r.value; syncMenu(); }; });
  setSound(S.sound !== false);
  radios('mode', 'mode'); radios('track', 'track'); radios('steerIn', 'steerIn'); radios('team', 'team'); radios('laps', 'laps', true); radios('dmg', 'damage', true); radios('stw', 'stewards', true);
  const syncGfx = () => document.querySelectorAll('input[name=gfx]').forEach(r => r.checked = r.value === S.gfx);
  document.querySelectorAll('input[name=gfx]').forEach(r => { r.onchange = () => { S.gfx = r.value; S.gfxAuto = false; Q = QUAL[S.gfx]; applyQuality(); save(); $('gfxNote').textContent = ''; }; });
  syncGfx(); applyQuality();
  $('sOpp').value = S.opp; $('sOpp').oninput = e => { S.opp = +e.target.value; syncMenu(); };
  $('sMouse').value = S.mouseR; $('vMouse').textContent = S.mouseR + '%'; $('sMouse').oninput = e => { S.mouseR = +e.target.value; $('vMouse').textContent = S.mouseR + '%'; save(); };
  $('sDiff').value = S.diff; $('sDiff').oninput = e => { S.diff = +e.target.value; syncMenu(); };
  for (const [id, k] of [['aAuto', 'auto'], ['aAbs', 'abs'], ['aTc', 'tc'], ['aSteer', 'steer'], ['aLine', 'line']]) { $(id).checked = !!S[k]; $(id).onchange = e => { S[k] = e.target.checked; }; }
  $('go').onclick = startRace;
  document.querySelectorAll('button, .seg span, .chk label, .teams .tt, .rounds .rd').forEach(b => b.addEventListener('click', () => AU.click()));
  $('trkLen').textContent = (T.len / 1000).toFixed(2); $('trkName').textContent = T.name;
  syncMenu();

  // ---------- loop ----------
  let last = performance.now(), acc = 0; const perf = { t: 0, n: 0, w: 0 };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    const R = race || attract;
    if (R && !paused) {
      if (race) readInput(dt);
      acc += dt; let k = 0;
      while (acc >= SIM.H && k < 40) { SIM.update(R, SIM.H); acc -= SIM.H; k++; }
      if (k === 40) acc = 0;
      handleEvents(R); wheelFx(R, dt); updateDebris(dt); updateSparks(dt); smoke.update(dt); dust.update(dt);
    }
    if (!R) return;
    updateMeshes(R, dt);
    if (race) { updateCamera(race.player, dt, race.state === 'lights' && camMode === 3 ? 0 : camMode); updateLine(race.player); hud(dt); AU.update(race, race.player, dt, camMode); }
    else { const lead = SIM.standings(attract)[0]; updateCamera(lead, dt, 3); AU.update(attract, null, dt, 3); }
    cloudMat.uniforms.off.value.x += dt * 0.0012;
    const ps = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); smoke.mat.uniforms.scale.value = dust.mat.uniforms.scale.value = ps;
    renderer.render(scene, cam);
    // keep it smooth: if the frame rate stays low, step the graphics down once per level
    if (scene.userData.waterNrm) scene.userData.waterNrm.offset.x += dt * 0.012;
    perf.t += dt; perf.n++;
    if (perf.t > 4) { const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
      if (perf.w++ > 0 && S.gfxAuto && fps < 40 && S.gfx !== 'low' && !paused) { S.gfx = S.gfx === 'high' ? 'medium' : 'low'; Q = QUAL[S.gfx]; applyQuality(); save(); syncGfx(); toast && race ? toast(`Graphics set to ${S.gfx} for a smoother frame rate`, 2200) : ($('gfxNote').textContent = `Set to ${S.gfx} automatically for a smoother frame rate.`); } }
  }
  startAttract();
  await progress(1, 'Ready');
  boot.remove();
  if (AUTOGO) { S.mode = AUTOGO === 'practice' ? 'practice' : 'race'; syncMenu(); startRace(); }
  else { $('menu').classList.remove('hidden'); $('go').focus(); }
  requestAnimationFrame(frame);
})().catch(e => { const b = document.getElementById('boot'); if (b) b.textContent = 'Something went wrong while loading: ' + e.message; console.error(e); });
