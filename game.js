(async () => {
  const $ = id => document.getElementById(id);
  const boot = $('boot');
  if (!window.THREE) { boot.textContent = 'The 3D engine could not load. Check your connection and reload.'; throw new Error('three.js missing'); }
  const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const css = c => '#' + c.toString(16).padStart(6, '0');
  const fmt = t => { if (!(t > 0)) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); };

  // ---------- settings ----------
  const S = { weather:'dynamic', series:'f1', f2format:'feature', qualifying:'off', towerSize:'compact', gapMode:'interval', mode: 'race', track: 'monzza', team: 'alpain', seat: 1, steerIn: 'keys', mouseR: 28, opp: 21, laps: 3, diff: 93, auto: true, abs: true, tc: true, steer: true, line: true, damage: 1, stewards: 1, gfx: 'medium', gfxAuto: true, fps: 60, sound: true, vol: 80 };
  try { Object.assign(S, JSON.parse(localStorage.getItem('slipstream-hyper') || '{}')); } catch (e) {}
  // ---------- series: the simulation was built for F1, F2 or F3 before this script ran (see shell.html) ----------
  // JR: a junior spec series (F2 or F3): no hybrid, DRS, Sprint and Feature races. KART: karting (no pits, rolling start). NOF1: no hybrid.
  const SER = SIM.SERIES, KART = SER.id === 'kart', JR = SER.id === 'f2' || SER.id === 'f3', NOF1 = SER.id !== 'f1', SNAME = { f1: 'Formula 1', f2: 'Formula 2', f3: 'Formula 3', kart: 'Karting' }[SER.id], SEATS = SIM.SEATS, RL = SIM.P.lim / 12000;   // RL scales F1 rev bands to this engine
  S.series = SER.id;
  if(!SIM.weather.modes.includes(S.weather))S.weather='dynamic';
  // each series remembers its own team and seat
  if (S['team_' + SER.id]) { S.team = S['team_' + SER.id]; S.seat = S['seat_' + SER.id] ?? S.seat; }
  if (!SIM.TEAMS.some(t => t.id === S.team)) { S.team = NOF1 ? SIM.TEAMS[2].id : 'alpain'; S.seat = 0; }
  if (!(+S.seat < SEATS)) S.seat = 0;
  S.opp = +S.opp >= 21 ? SIM.DRIVERS.length - 1 : Math.max(1, +S.opp || 1);   // a full grid stays full in any series
  const save = () => { S['team_' + SER.id] = S.team; S['seat_' + SER.id] = S.seat; try { localStorage.setItem('slipstream-hyper', JSON.stringify(S)); } catch (e) {} };
  // which circuit to build: the saved choice, or the link after a track change (#track=monzza&go=race)
  const HASH = new URLSearchParams(location.hash.slice(1)), AUTOGO = HASH.get('go');
  if (HASH.get('track')) S.track = HASH.get('track');
  if (!SIM.TRACKS.some(t => t.id === S.track)) S.track = KART ? SIM.TRACKS[0].id : 'monzza';   // karts race on their own circuits
  if (HASH.toString()) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  SIM.setTrack(S.track);
  const { T, W } = SIM, TH = T.def.theme || {}, TRK = SIM.TRACKS.find(t => t.id === T.id);
  const WL = i => T.wall[((i % T.n) + T.n) % T.n];   // barrier distance from the centre line here
  const NIGHT = TH.sky === 'night', DUSK = TH.sky === 'dusk', INDOOR = !!T.def.indoor;


  try { await Promise.race([Promise.all(['700 64px "Barlow Condensed"', '600 64px "Barlow Condensed"', 'italic 600 64px "Barlow Condensed"', ...['Wide', 'Fast', 'Sans', 'Round', 'Script', 'Retro', 'Serif', 'Roman', 'Block'].map(f => `64px Sign${f}`)].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
  // ---------- quality presets ----------
  const QUAL = {
    low: { sh: 1024, shR: 26, trees: 790, fence: false, crowd: true, smoke: 160 },
    medium: { sh: 2048, shR: 38, trees: 1180, fence: true, crowd: true, smoke: 320 },
    high: { sh: 2048, shR: 40, trees: 1500, fence: true, crowd: true, smoke: 480 } };
  // Auto's working level belongs to this session. Older builds saved permanent
  // downgrades after one busy stretch, even with Auto selected.
  if (S.gfxAuto) S.gfx = 'medium';
  let Q = QUAL[S.gfx] || QUAL.medium;
  const scales = [1, .92, .84, .76, .68, .62];
  // Auto's deeper levels also trim the cars, the biggest cost in a full field: a shorter range for the detailed
  // model, and rivals' shadows from the simple proxy at any distance.
  const lodScale = [1, 1, 1, .85, .72, .6];
  const perf = {level:0, seconds:0, frames:0, stable:0, warmup:2};
  function resetSample(warmup = 1) {
    perf.frames = perf.seconds = perf.stable = 0;
    perf.warmup = warmup;
  }

  // ---------- renderer, camera, colour pipeline ----------
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance', stencil: false }); }
  catch (e) { boot.textContent = 'WebGL is not available in this browser, so the game cannot run.'; throw e; }
  function pixelRatio() {
    const d = window.devicePixelRatio || 1;
    if (S.gfxAuto) {
      // Cap the 3D buffer for high-DPI laptop screens. HTML instruments and
      // labels always stay at native resolution, including during adaptation.
      const cap = Math.sqrt(1920 * 1080 / Math.max(1, innerWidth * innerHeight));
      return Math.min(d, 1.25, cap) * scales[perf.level];
    }
    return Q === QUAL.low ? Math.min(d,1)*.85 : Math.min(d,Q === QUAL.medium ? 1.25 : 1.75);
  }
  function applyPR() {
    const ratio = pixelRatio();
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  }
  applyPR();
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Feather the edge of the moving orthographic shadow map, especially at dusk.
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    'return shadow;',
    'vec2 edge=abs(shadowCoord.xy-.5); return mix(shadow,1.,smoothstep(.34,.498,max(edge.x,edge.y)));'
  );
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const L = h => new THREE.Color(h).convertSRGBToLinear();
  const SKIES = {
    clear: { zen: 0x225196, hor: 0xd6dfe8, sunCol: 0xffd9a8, sun: [-0.52, 0.46, -0.72], lit: 0xffe6c4, si: 2.5, hs: 0xcfe0ff, hg: 0x5f6a45, hi: 0.35, haze: 0xc9d6e2, cloud: 0.5, cl: [0xfff3e2, 0x9aa6b8], fog: [350, 3200] },
    haze: { zen: 0x29558f, hor: 0xe6e2d6, sunCol: 0xffe2b0, sun: [-0.4, 0.55, -0.73], lit: 0xffecd5, si: 2.02, hs: 0xdde6f2, hg: 0x625959, hi: 0.4, haze: 0xb0c5da, cloud: 0.47, cl: [0xfff6e8, 0xb4b8be], fog: [250, 2400] },
    overcast: { zen: 0x485e7c, hor: 0xc4c9cf, sunCol: 0xd8dde4, sun: [-0.3, 0.7, -0.64], lit: 0xe8ecf2, si: 1.5, hs: 0xd0d8e2, hg: 0x59604a, hi: 0.6, haze: 0xb9c0c8, cloud: 0.392, cl: [0xe6e9ee, 0x7d8590], fog: [250, 2200] },
    dusk: { zen: 0x313564, hor: 0xf0a060, sunCol: 0xff8a3c, sun: [-0.85, 0.13, -0.5], lit: 0xffaf64, si: 3.7, hs: 0x8fa2d6, hg: 0x5a4636, hi: 0.45, haze: 0xd59a72, cloud: 0.55, cl: [0xffb88a, 0x5b4a6a], fog: [300, 2600] },
    night: { zen: 0x03050c, hor: 0x141c33, sunCol: 0x1a2240, sun: [0.12, 0.96, 0.25], lit: 0xdfe8ff, si: 1.65, hs: 0xabc5fc, hg: 0x624e5e, hi: 0.65, haze: 0x1b2843, cloud: 0.62, cl: [0x2a3150, 0x0c1020], fog: [200, 1800] },
    indoor: { zen: 0x10161f, hor: 0x2b3542, sunCol: 0, sun: [0.16, 0.97, 0.2], lit: 0xf1f6ff, si: 1.5, hs: 0xdde8f8, hg: 0x59636f, hi: 0.72, haze: 0x2a3441, cloud: 9, cl: [0, 0], fog: [260, 700] } };
  const SK = SKIES[TH.sky] || SKIES.clear;
  const HAZE = L(SK.haze);
  renderer.toneMappingExposure = NIGHT ? 1.08 : DUSK ? 1.04 : .88;
  scene.background = HAZE.clone(); scene.fog = new THREE.Fog(HAZE.clone(), SK.fog[0]*.23, SK.fog[1]*.76);
  const cam = new THREE.PerspectiveCamera(62, 1, 0.1, 9000);
  let redraw = true;
  const resize = () => {
    renderer.setDrawingBufferSize(innerWidth,innerHeight,pixelRatio());
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    resetSample(); redraw = true;
  };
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
  // Baked local occlusion follows the chassis, even outside the sun shadow frustum.
  const shadowT = pix(128,256,(x,y,i,p)=>{
    const a=Math.abs((x/127-.5)*3.5), b=(y/255-.5)*7;
    const patch=(w,z,len,fade)=>Math.exp(-((a/w)**fade+Math.abs((b-z)/len)**fade));
    const tire=(z,w)=>Math.exp(-(((a-.79)/w)**2+((b-z)/.35)**2));
    const under=.77*patch(.86,-.21,1.82,4)+.47*patch(.4,1.5,1.25,4)+.74*patch(1,2.76,.36,4)+.37*patch(.59,-2.14,.67,4);
    p[0]=3;p[1]=5;p[2]=10;p[3]=Math.min(.95,under+.24*patch(1.1,0,2.65,2)+.94*(tire(1.95,.26)+tire(-1.65,.31)))*255;
  },false);
  const softDot = draw(64, 64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, false);

  // A common sky for direct viewing and the prefiltered car reflections.
  const SUN = new V3(...SK.sun).normalize();
  const cloudSize = 512, cumulus = fbm(cloudSize, 5, 7, 77, 0.58), cirrus = fbm(cloudSize, 9, 6, 91, 0.52);
  const cloudField = pix(cloudSize, cloudSize, (x, y, i, p) => {
    p[0] = cumulus[i] * 255; p[1] = cirrus[i] * 255; p[2] = 0;
  }, false);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      sunDir: { value: SUN }, zen: { value: L(SK.zen) }, hor: { value: HAZE }, sunCol: { value: L(SK.sunCol) },
      wind: { value: 0 }, noiseMap: { value: cloudField }, density: { value: SK.cloud },
      pearl: { value: L(SK.cl[0]) }, slate: { value: L(SK.cl[1]) }, dusk: { value: +DUSK },
      solar: { value: NIGHT || INDOOR ? 0 : TH.sky === 'overcast' ? 0.13 : 1 }
    },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}',
    fragmentShader: `
      uniform vec3 sunDir, zen, hor, sunCol, pearl, slate;
      uniform float wind, density, solar, dusk;
      uniform sampler2D noiseMap;
      varying vec3 vD;
      void main(){
        vec3 d=normalize(vD);
        float h=max(0.,d.y), s=clamp(dot(d,sunDir),0.,1.);
        vec3 sky=mix(hor,zen,1.-exp(-4.4*h));
        sky+=sunCol*(.28*pow(s,7.)+1.45*pow(s,60.))*solar;
        sky+=vec3(1.,.21,.055)*exp(-9.*h)*dusk*.52;
        vec2 p=d.xz*vec2(.16,.22)/(h+.065)+vec2(wind,0.);
        vec2 n=texture2D(noiseMap,p).rg;
        float field=n.r*.85+n.g*.15+.11*(texture2D(noiseMap,3.3*p).g-.5);
        float light=texture2D(noiseMap,p+sunDir.xz*.013).r;
        float cover=smoothstep(density-.052,density+.115,field)*smoothstep(.012,.15,h);
        vec3 cloud=mix(slate,pearl,clamp(.62+(field-light)*2.5-(field-.55)*2.,0.,1.));
        sky=mix(sky,cloud*(1.+solar*(.35+pow(s,9.)*1.5)),cover*.91);
        sky+=solar*sunCol*(4.*pow(s,520.)+18.*smoothstep(.99986,.99994,s))*(1.-cover*.82);
        gl_FragColor=vec4(mix(hor*.12,sky,smoothstep(-.06,.0,d.y)),1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 40, 20), skyMat);
  sky.renderOrder = 10; sky.visible = !INDOOR; scene.add(sky);
  {
    // Low horizon and paddock strip lights give curved panels distinct highlight lines.
    // These meshes exist only while baking the environment, never in the render loop.
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMat));
    const panel = (x,y,z,w,h,yaw,color) => {
      const obj = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
      obj.position.set(x,y,z); obj.rotation.y=yaw; env.add(obj);
    };
    const r = rng(472);
    for (let i=0;i<32;i++) {
      const a = i*Math.PI/16, x = 30*Math.sin(a), z = 30*Math.cos(a), h = 1+r()*6;
      panel(x, h/2-1.1, z, 6.3, h+1, a, L(NIGHT ? 0x090f1a : r()>.5 ? 0x243141 : 0x475364));
      if (i%4<2) panel(x, h+.1,z,5.8,NIGHT ? 1.2 : .45,a,new THREE.Color(3.4,3.65,4));
    }
    if (INDOOR) for (let k = -3; k <= 3; k++) { panel(k*9,17,0,1.1,56,0,new THREE.Color(3.1,3.3,3.5)); env.children[env.children.length-1].rotation.x = Math.PI/2; }   // rows of ceiling lights
    const floor = new THREE.Mesh(new THREE.CircleGeometry(58, 40), new THREE.MeshBasicMaterial({color:L(NIGHT ? 0x141823 : 0x353940)}));
    floor.rotation.x=-Math.PI/2; floor.position.y=-1; env.add(floor);
    const pm=new THREE.PMREMGenerator(renderer);
    scene.environment=pm.fromScene(env,0).texture; pm.dispose();
    env.children.forEach(obj=>{obj.geometry.dispose(); if(obj.material!==skyMat)obj.material.dispose();});
  }
  const hemi = new THREE.HemisphereLight(L(SK.hs), L(SK.hg), SK.hi); scene.add(hemi);
  if (NIGHT || DUSK) {
    const fill=new THREE.DirectionalLight(L(0xcfe6ff),NIGHT ? .76 : .46);
    fill.position.set(-.65,.38,.6);scene.add(fill);
  }
  const sun = new THREE.DirectionalLight(L(SK.lit), SK.si);
  sun.castShadow = true; sun.shadow.bias = -0.00016; sun.shadow.normalBias = 0.012;
  const setShadow = () => {
    sun.shadow.mapSize.set(Q.sh,Q.sh);
    if(sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map=null; }
    Object.assign(sun.shadow.camera,{left:-Q.shR,right:Q.shR,top:Q.shR,bottom:-Q.shR,near:220,far:563});
    sun.shadow.camera.updateProjectionMatrix();
  };
  setShadow(); scene.add(sun, sun.target);
  // Snap in the light's basis so the shadow edges don't crawl with camera motion.
  const rightSun=new V3(SUN.z,0,-SUN.x).normalize(), upSun=new V3().crossVectors(SUN,rightSun);
  const sunFollow = (x,z) => {
    const step=2*Q.shR/Q.sh, center=sun.target.position.set(x,0,z);
    for(const axis of [rightSun,upSun]){
      const v=center.dot(axis);
      center.addScaledVector(axis,Math.round(v/step)*step-v);
    }
    sun.position.copy(center).addScaledVector(SUN,400);
    sky.position.copy(cam.position);
  };
  // ---------- geometry helpers ----------
  const at = (i, lat, y) => [T.px[i] + T.lx[i] * lat, y + T.y[i], T.pz[i] + T.lz[i] * lat];
  const atS = (s, lat, y) => { s = ((s % T.len) + T.len) % T.len; const i = Math.floor(s / T.ds) % T.n, f = s - i * T.ds; return [T.px[i] + T.fx[i] * f + T.lx[i] * lat, y + T.y[i] + T.slope[i] * f, T.pz[i] + T.fz[i] * f + T.lz[i] * lat]; };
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
  const asphaltMap = INDOOR ? pix(N5, N5, (x, y, i, p) => { const v = 255 * clamp(.205 + (hBl[i] - .5) * .13 + (hFi[i] - .5) * .05 + (hAg[i] - .5) * .018, .05, .9); p[0] = v * .96; p[1] = v * .99; p[2] = v * 1.03; })   // painted concrete
    : pix(N5, N5, (x, y, i, p) => { const ag = hAg[i]; let v = 0.295 + (hBl[i] - 0.5) * 0.07 + (hFi[i] - 0.5) * 0.08; if (ag > 0.66) v += (ag - 0.66) * 0.45; if (ag < 0.3) v -= (0.3 - ag) * 0.3; v = clamp(v, 0.05, 0.9) * 255; p[0] = v * 0.97; p[1] = v * 0.99; p[2] = v * 1.01; });
  const asphaltNrm = normalMap(hAg.map((a, i) => a * 0.75 + hFi[i] * 0.25), N5, 3);
  await progress(0.24, INDOOR ? 'Sweeping the floor' : 'Mowing the grass');
  const gB = fbm(N5, 128, 2, 41, 0.55), gM = fbm(N5, 8, 4, 43, 0.5);
  const grassMap = pix(N5, N5, (x, y, i, p) => { const b = gB[i], m = gM[i], k = 0.82 + b * 0.36; p[0] = (49 + m * 38) * k; p[1] = (81 + m * 31) * k; p[2] = (34 + m * 14) * k; });
  const grassNrm = normalMap(gB, N5, 4);
  // desert sand or city paving instead of grass
  const groundMap = TH.ground === 'sand' ? pix(N5, N5, (x, y, i, p) => { const b = gB[i], m = gM[i], k = 0.86 + b * 0.24; p[0] = (196 + m * 30) * k; p[1] = (166 + m * 24) * k; p[2] = (118 + m * 14) * k; })
    : TH.ground === 'city' ? pix(N5, N5, (x, y, i, p) => { const b = gB[i], m = gM[i], tile = (x % 64 < 2 || y % 64 < 2) ? 0.82 : 1, v = (92 + m * 22 + (b - 0.5) * 16) * tile; p[0] = v; p[1] = v * 0.99; p[2] = v * 0.96; })
    : TH.ground === 'hall' ? pix(N5, N5, (x, y, i, p) => { const v = (62 + (gM[i] - .5) * 13 + (gB[i] - .5) * 5) * (x < 3 || y < 3 ? .72 : 1); p[0] = v * .97; p[1] = v; p[2] = v * 1.04; }) : grassMap;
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
  const skidT = pix(64, 256, (x, y, i, p) => { const col = hAg[(x * 7) % N5] > 0.45 ? 1 : 0.35, f = Math.sin(y / 256 * Math.PI); p[0] = p[1] = p[2] = 255; p[3] = 255 * col * f * (0.6 + 0.4 * hFi[(y * N5 + x * 5) % (N5 * N5)]); }, false);
  for (const t of [asphaltMap, asphaltNrm]) t.repeat.set(1, 1);
  const grassMat = std({ map: groundMap, normalMap: INDOOR ? null : grassNrm, normalScale: new THREE.Vector2(0.6, 0.6), roughness: INDOOR ? 0.5 : 0.95, envMapIntensity: 0.5 });
  groundMap.repeat.set(2400, 2400); grassNrm.repeat.set(2400, 2400);
  grassMat.onBeforeCompile = sh => {
    sh.uniforms.macro = { value: macroT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D macro;varying vec3 vWp;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 mcol = texture2D(macro, vWp.xz / 280.0).rgb * 2.0;\nfloat mow = '+(TH.ground === 'grass' || !TH.ground ? '0.91 + 0.15 * smoothstep(-0.1,0.1,sin(vWp.x*.59 + vWp.z*.33))' : '1.0')+';\ndiffuseColor.rgb *= mcol * mow;');
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8400, 8400, 16, 16), grassMat); ground.rotation.x = -Math.PI / 2; ground.position.y = -.018; ground.receiveShadow = true; scene.add(ground);
  // Track coordinates in metres. Vary the finish across the driving line without a
  // translucent overlay, which otherwise z-fights and can reflect like wet paint.
  const pavement = strip(i=>at(i,W+.48,.02), i=>at(i,-W-.48,.02), (2*W+.96)/4,4);
  const surface = [];
  for (let i=0;i<=T.n;i++) {
    const j=i%T.n, braking=clamp((T.vb[j]-T.vb[(j+12)%T.n])/13,0,1);
    for (const side of [1,-1]) surface.push(side*(W+.48),T.off[j],braking,i*T.ds);
  }
  pavement.setAttribute('roadCoord', new THREE.Float32BufferAttribute(surface,4));
  // Indoors the floor is polished: it shows the rows of ceiling lights, worked out from where they hang. cover: another road overhead hides them.
  const CEILING = INDOOR && (() => { const U = T.def._unit, [ox, oy] = T.def.way[0], g = { x0: (30 - ox) * U, x1: (1112 - ox) * U, z0: (142 - oy) * U, z1: (640 - oy) * U, eaves: 10.2, dx: 9, dz: 8.8 };
    g.nx = Math.ceil((g.x1 - 4 - g.x0 - 6) / g.dx); g.nz = Math.ceil((g.z1 - 3 - g.z0 - 6) / g.dz); return g; })();
  const polished = (sh, cover, shine) => {
    sh.uniforms.lampFrom = { value: new V3(CEILING.x0 + 6, CEILING.eaves - .3, CEILING.z0 + 6) }; sh.uniforms.lampGrid = { value: new THREE.Vector4(CEILING.dx, CEILING.dz, CEILING.nx, CEILING.nz) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec4 floorAt;${cover ? 'attribute float cover;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nfloorAt=vec4((modelMatrix*vec4(transformed,1.)).xyz,${cover ? 'cover' : '0.'});`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 lampFrom; uniform vec4 lampGrid; varying vec4 floorAt;')
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        vec3 ray=normalize(floorAt.xyz-cameraPosition); ray.y=max(.02,abs(ray.y));
        float far=(lampFrom.y-floorAt.y)/ray.y, blur=.06+.017*far;
        vec2 hit=floorAt.xz+ray.xz*far-lampFrom.xz, cell=clamp(floor(hit/lampGrid.xy+.5),vec2(0.),lampGrid.zw-1.), gap=abs(hit-cell*lampGrid.xy);
        gap=vec2(max(0.,gap.x-1.7),gap.y)/(vec2(.15)+blur*(1.+3.*abs(ray.xz)));
        float lamp=exp(-dot(gap,gap))*(.3/(.3+blur));
        outgoingLight+=${shine}*(1.-floorAt.w)*lamp*(.05+.5*pow(1.-ray.y,4.))*vec3(.93,.97,1.);
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  if (INDOOR) { const over = []; for (let i = 0; i <= T.n; i++) { const j = i % T.n; for (const side of [1, -1]) { const x = T.px[j] + T.lx[j] * side * W, z = T.pz[j] + T.lz[j] * side * W; let c = 0; for (let k = 0; k < T.n && !c; k++) if (T.y[k] > T.y[j] + 1.5 && Math.hypot(T.px[k] - x, T.pz[k] - z) < WL(k) + .8) c = 1; over.push(c); } }
    pavement.setAttribute('cover', new THREE.Float32BufferAttribute(over, 1)); }
  const asphalt = std({map:asphaltMap,normalMap:asphaltNrm,normalScale:new THREE.Vector2(INDOOR?.05:.24,INDOOR?.05:.24),roughness:.83,envMapIntensity:INDOOR?1:.46});
  /*RAIN_FX*/
  asphalt.onBeforeCompile = sh => {
    if (INDOOR) polished(sh, true, '1.9');
    sh.uniforms.wetSurface={value:rainFX.film};
    sh.uniforms.lapLength={value:T.len};
    sh.uniforms.wetSky=rainFX.sky;
    sh.uniforms.wear = {value:macroT};
    sh.uniforms.trackWidth = {value:W};
    sh.uniforms.flood = {value:NIGHT ? 1 : TH.lamps ? .45 : 0};
    sh.uniforms.interval = {value:16*T.ds};
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 roadCoord; varying vec4 ribbon;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nribbon=roadCoord;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>',`
      #include <common>
      uniform sampler2D wear, wetSurface;
      uniform float lapLength;
      uniform vec3 wetSky;
      uniform float trackWidth, flood, interval;
      varying vec4 ribbon;`)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float x=ribbon.x, z=ribbon.w;
        float edge=trackWidth-abs(x);
        vec2 m=texture2D(wear,vec2(x/17.,z/48.)).rb-.5;
        float grooves=texture2D(wear,vec2(x*.46,z*.008)).r-.47;
        float lane=abs(x-ribbon.y+grooves*4.0);
        float polish=(1.-smoothstep(0.,2.5,lane))*.55+.45*exp(-pow(abs(lane-.82)*1.8,2.));
        float join=abs(fract(x/3.8+.5+m.y*.05)-.5);
        float seam=1.-smoothstep(.001,.009+fwidth(join),join);
        float power=.5+.5*cos(6.283185*z/interval);
        float pool=flood*(.25+.75*power)*(.48+.52*abs(x)/trackWidth);
        diffuseColor.rgb*=vec3(.89,.94,1.)*max(.45,1.04+m.x*1.6+grooves*2.5-.16*seam);
        diffuseColor.rgb*=1.-polish*(.28+.28*ribbon.z);
        diffuseColor.rgb*=.86+.14*smoothstep(-.4,.9,edge);
        diffuseColor.rgb+=pool*vec3(.048,.056,.068);
        vec3 water=texture2D(wetSurface,vec2(z/lapLength+.5/256.,.5)).rgb;
        float verge=smoothstep(.5,4.1,abs(x-ribbon.y+grooves*2.));
        float depth=mix(water.r,water.g,verge);
        float patches=smoothstep(.035,.8,depth+depth*(m.x*4.+grooves*2.));
        float gloss=min(1.,patches+.32*smoothstep(.0,.22,depth));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.46,.52),gloss);`)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(${INDOOR?'.4-.1*polish+grooves*.5,.24,.6':'.87-.18*polish+grooves-.13*pool,.46,.96'}),.195+m.y*.36+.105*water.b,gloss);`)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,geometryNormal,.77*gloss));`)
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
        float grazing=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);
        float ripple=clamp(.42+grooves*1.7+m.y*.95,.22,.78);
        outgoingLight=mix(outgoingLight,wetSky*ripple,gloss*(.09+.62*grazing));
        float lamps=pow(max(0.,power),6.)*smoothstep(.46,.94,abs(x)/trackWidth);
        outgoingLight+=gloss*flood*lamps*vec3(.29,.32,.39)*(.6+m.x+2.*grooves);
        gl_FragColor = vec4(outgoingLight,diffuseColor.a);`);
  };
  add(pavement,asphalt);
  const decal = o => std({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,...o});
  {
    const r=rng(176), sk=[];
    // Pairs of continuous, feathered lock-up marks. Each follows the apex path.
    for(const a of T.apexes) {
      for(let pass=0;pass<5;pass++){
        const len=5+Math.floor(r()*15), start=a-len-Math.floor(r()*33);
        const i=(start+T.n)%T.n;
        if(T.vb[i]-T.vb[(i+len)%T.n]<2)continue;
        const drift=r()*1.5-.75, off=r()*2-1;
        for(const side of [-1,1])for(let k=0;k<len;k++){
          const pt=(j,edge)=>{
            const b=(i+j)%T.n, lat=off+side*.8+drift*j/len+edge*.16;
            return [T.Lx[b]+T.lx[b]*lat,.026+T.y[b],T.Lz[b]+T.lz[b]*lat];
          };
          sk.push({p:[pt(k,1),pt(k,-1),pt(k+1,1),pt(k+1,-1)],uv:[[0,k/len],[1,k/len],[0,(k+1)/len],[1,(k+1)/len]]});
        }
      }
    }
    if(sk.length)add(quads(sk,true),decal({color:L(0x0d1015),map:skidT,opacity:.43,roughness:.86,envMapIntensity:.14}));
  }
  const paint = std({ color: L(0xeeeeea), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (!INDOOR) for (const sg of [1, -1]) add(strip(i => at(i, sg * (W - 0.05) + (sg < 0 ? 0.25 : 0), 0.03), i => at(i, sg * (W - 0.05) - (sg > 0 ? 0.25 : 0), 0.03), 1, 10), paint);
  await progress(0.36, 'Building kerbs and barriers');
  const kq = [], gq = [];
  for (let i = 0; i < T.n; i++) {
    const j = (i + 1) % T.n, v0 = (i * T.ds) / 4 % 1, v1 = v0 + T.ds / 4;
    if (T.kerb[i]) for (const sg of [1, -1]) {
      const inn = sg * W, mid = sg * (W + (KART ? 0.55 : 0.9)), out = sg * (W + (KART ? 1.0 : 1.5));
      const seg = (a, b, ya, yb, ua, ub) => { const Lh = sg > 0 ? b : a, Rh = sg > 0 ? a : b, yL = sg > 0 ? yb : ya, yR = sg > 0 ? ya : yb, uL = sg > 0 ? ub : ua, uR = sg > 0 ? ua : ub;
        kq.push({ p: [at(i, Lh, yL), at(i, Rh, yR), at(j, Lh, yL), at(j, Rh, yR)], uv: [[uL, v0], [uR, v0], [uL, v1], [uR, v1]] }); };
      const kh = KART ? 0.06 : 0.085; seg(inn, mid, 0.035, kh, 0, 0.6); seg(mid, out, kh, 0.03, 0.6, 1);
    }
    if (T.grav[i]) { const sg = T.grav[i], a = sg * (W + 1.5), b = sg * Math.max(W + 2, Math.min(W + 11, WL(i) - 1)), Lh = sg > 0 ? b : a, Rh = sg > 0 ? a : b, u = l => Math.abs(l) / 5, s0 = i * T.ds / 5, s1 = s0 + T.ds / 5;
      gq.push({ p: [at(i, Lh, 0.016), at(i, Rh, 0.016), at(j, Lh, 0.016), at(j, Rh, 0.016)], uv: [[u(Lh), s0], [u(Rh), s0], [u(Lh), s1], [u(Rh), s1]] }); }
  }
  if(T.runoff!=='street'){
    const apron=std({map:asphaltMap,color:L(TH.ground==='sand'?0x6ad6ff:0x54e9c5).multiplyScalar(3.9),roughness:.77});
    for(const side of [-1,1]){
      const strips=[];
      for(let i=0;i<T.n;i++){
        if(!T.kerb[i]&&!T.grav[i])continue;
        const j=(i+1)%T.n, a=side*(W+1.496),b=side*Math.min(W+2.61,WL(i)-.24);
        if(Math.abs(b)<=Math.abs(a))continue;
        const A=Math.max(a,b),B=Math.min(a,b),v=i*T.ds/3;
        strips.push({p:[at(i,A,.023),at(i,B,.023),at(j,A,.023),at(j,B,.023)],uv:[[0,v],[.35,v],[0,v+T.ds/3],[.35,v+T.ds/3]]});
      }
      if(strips.length)add(quads(strips,true),apron);
    }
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
  if (KART) ADS.splice(0, 8, ['LeCOUNT TYRES', '#ffd51c', '#121212', '#121212'], ['MOTOOL', '#d3182b', '#ffffff', '#ffffff'], ['VORTECKS', '#121212', '#ffffff', '#18a144'], ['IAMEH ENGINES', '#14306b', '#ffffff', '#e8112d'],
    ['KIK KARTING', '#f2f3f5', '#14306b', '#ffd51c'], ['MyCRONY DATA', '#0f6b6b', '#ffffff', '#9ff0e6'], [T.name.toUpperCase(), '#1d5e3a', '#ffffff', '#f5c518'], ['OTKAY FRAMES', '#ff6b0f', '#ffffff', '#121212']);
  if (INDOOR) { ADS[4] = ['TEEMSPORT', '#12a5e0', '#ffffff', '#0b1c2e']; ADS[6][1] = '#0b1c2e'; ADS[6][3] = '#12a5e0'; }
  const adT = draw(2048, 512, (g, w, h) => {
    ADS.forEach(([name, bg, fg, ac], k) => {
      const x = (k % 2) * 1024, y = Math.floor(k / 2) * 128;
      g.fillStyle = bg; g.fillRect(x, y, 1024, 128); g.fillStyle = ac; g.fillRect(x, y + 116, 1024, 12);
      if (k === 0) { g.save(); g.translate(x + 120, y + 64); g.rotate(-0.5); g.fillRect(-12, -60, 24, 120); g.restore(); }
      if (k === 3) { g.beginPath(); g.arc(x + 860, y + 58, 18, 0, 7); g.fill(); }
      g.fillStyle = fg; g.font = `${k === 4 ? 'italic 600' : '700'} ${name.length > 12 ? 74 : 92}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, x + 512, y + 60, 746);
    });
  });
  const fenceT = draw(128, 128, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = '#28313b'; g.lineWidth = 1.42; for (let k = -w; k < w * 2; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + w, w); g.stroke(); g.beginPath(); g.moveTo(k, w); g.lineTo(k + w, 0); g.stroke(); } }, false);
  const onApron = (i,side) => !KART && side===T.pit.side && (i*T.ds >= T.len+T.pit.entry-3 || i*T.ds <= T.pit.merge+3);
  const wallType = new Int8Array(T.n);
  const STREET = T.runoff === 'street';
  for (let i = 0; i < T.n; i++) { let near = 0; for (let d = -10; d <= 10; d++) { const k = (i + d + T.n) % T.n; if (T.kerb[k] || T.grav[k] || (STREET && T.vb[k] < 40)) near = 1; } wallType[i] = near ? 1 : T.vb[i] > 75 || STREET ? 2 : 0; }
  const aq = [], tq2 = [], adq = [], capq = [];
  if (!INDOOR) for (let i = 0; i < T.n; i++) {   // indoor.js has its own
    const j = (i + 1) % T.n, u0 = i * T.ds, t = wallType[i];
    for (const sg of [1, -1]) {
      if (onApron(i,sg)) continue;
      const lat = sg * WL(i), lj = sg * WL(j), top = KART ? (t === 2 ? 0.95 : 0.8) : t === 0 ? 1.0 : t === 1 ? 1.1 : 1.2;
      const P = [at(i, lat, top), at(i, lat, 0), at(j, lj, top), at(j, lj, 0)];
      if (t === 0 && !KART) aq.push({ p: P, uv: [[u0 / 4, 1], [u0 / 4, 0], [(u0 + T.ds) / 4, 1], [(u0 + T.ds) / 4, 0]] });
      else if (t <= 1) tq2.push({ p: P, uv: [[u0 / 2.4, 1], [u0 / 2.4, 0], [(u0 + T.ds) / 2.4, 1], [(u0 + T.ds) / 2.4, 0]] });
      else { const b = Math.floor(i / 20), k = (b * 5 + (sg > 0 ? 3 : 0)) % 8, cu = (k % 2) * 0.5, cv = 1 - Math.floor(k / 2) * 0.25, f0 = (i % 4) / 4, f1 = f0 + 0.25;
        const a0 = sg < 0 ? 1 - f0 : f0, a1 = sg < 0 ? 1 - f1 : f1; adq.push({ p: P, uv: [[cu + a0 * 0.5, cv], [cu + a0 * 0.5, cv - 0.25], [cu + a1 * 0.5, cv], [cu + a1 * 0.5, cv - 0.25]] }); }
      if (t) capq.push({ p: [at(i, lat + sg * 0.5, top), at(i, lat, top), at(j, lj + sg * 0.5, top), at(j, lj, top)] });
    }
  }
  add(quads(aq), std({ map: armcoT, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.42 }), true);
  add(quads(tq2), std({ map: tecT, side: THREE.DoubleSide, roughness: 0.7 }), true);
  add(quads(adq), std({ map: adT, side: THREE.DoubleSide, roughness: .62, envMapIntensity: .6,emissiveMap:adT,emissive:L(NIGHT ? 0x9699ae : 0x242a31) }), true);
  add(quads(capq, true), std({ color: L(0x2b2e33), roughness: 0.8, side: THREE.DoubleSide }));
  // r128 does not cull individual instances. Keep the source transforms and upload
  // a compact prefix only when a batch enters or leaves the camera's field of view.
  const view = new THREE.Frustum(), clip = new THREE.Matrix4(), batches = [];
  function cullInstances(mesh, radius) {
    const attribute = mesh.instanceMatrix, source = attribute.array.slice(), groups = [];
    attribute.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < mesh.count; i += 16) {
      const end = Math.min(i + 16, mesh.count), bounds = new THREE.Box3();
      for (let j = i; j < end; j++) bounds.expandByPoint(_p.fromArray(source, j * 16 + 12));
      bounds.expandByScalar(radius);
      groups.push({bounds, transforms:source.subarray(i * 16, end * 16), visible:true});
    }
    batches.push({mesh, groups});
  }
  function updateView() {
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const batch of batches) {
      const {mesh, groups} = batch;
      if (!mesh.parent.visible) continue;
      let changed = false;
      for (const group of groups) {
        const visible = view.intersectsBox(group.bounds);
        if (group.visible !== visible) { group.visible = visible; changed = true; }
      }
      if (!changed) continue;
      const attr = mesh.instanceMatrix;
      let n = 0;
      for (const g of groups) if (g.visible) {
        attr.array.set(g.transforms, n);
        n += g.transforms.length;
      }
      mesh.count = n / 16;
      mesh.visible = n > 0;
      if (n) { attr.updateRange.count = n; attr.needsUpdate = true; }
    }
  }
  const fence = new THREE.Group(); scene.add(fence);
  if (!INDOOR) {   // indoors only the decks have rails (indoor.js)
    const fq = []; for (let i = 0; i < T.n; i++) { const j = (i + 1) % T.n, u0 = i * T.ds / 2.4; for (const sg of [1, -1]) { if(onApron(i,sg))continue; const lat = sg * (WL(i) + 0.7), lj = sg * (WL(j) + 0.7), fh = KART ? 2.7 : 3.9; fq.push({ p: [at(i, lat, fh), at(i, lat, 1.0), at(j, lj, fh), at(j, lj, 1.0)], uv: [[u0, 1.2], [u0, 0], [u0 + T.ds / 2.4, 1.2], [u0 + T.ds / 2.4, 0]] }); } }
    const fm = new THREE.Mesh(quads(fq),new THREE.MeshBasicMaterial({map:fenceT,transparent:true,depthWrite:false,side:THREE.DoubleSide,opacity:.67}));
    fence.add(fm);
    const rails=[];
    for(let i=0;i<T.n;i++){
      const j=(i+1)%T.n;
      for(const s of [-1,1]){
        if(onApron(i,s))continue;
        const a=s*(WL(i)+.7),b=s*(WL(j)+.7);
        for(const y of KART?[2.71,1.9,1.05]:[3.91,2.83,1.18])rails.push({p:[at(i,a,y),at(i,a,y-.046),at(j,b,y),at(j,b,y-.046)]});
      }
    }
    fence.add(new THREE.Mesh(quads(rails),std({side:THREE.DoubleSide,color:L(0x4c535a),roughness:.55})));
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, KART ? 2.8 : 4, 5), std({ color: L(0x4a4f56), metalness: 0.5, roughness: 0.5 }), Math.ceil(T.n / 4) * 2 + 2);
    let c = 0; for (let i = 0; i < T.n; i += 4) for (const sg of [1, -1]) { if(onApron(i,sg))continue; const p = at(i, sg * (WL(i) + 0.7), KART ? 1.4 : 2); _m4.makeTranslation(p[0], p[1], p[2]); posts.setMatrixAt(c++, _m4); }
    posts.count = c; fence.add(posts); cullInstances(posts, 3);
  }

  // ---------- start line, grid, gantry ----------
  const checkT = draw(64, 64, (g, s) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x * s / 2, y * s / 2, s / 2, s / 2); } });
  add(quads([{ p: [atS(0, W, 0.035), atS(0, -W, 0.035), atS(1.2, W, 0.035), atS(1.2, -W, 0.035)], uv: [[0, 0], [23, 0], [0, 2], [23, 2]] }], true), std({ map: checkT, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  if (KART) { // rolling start: two painted lanes lead to the line, the karts must stay inside them until the green light
    const gl = [], from = T.len - (T.def.form ? T.def.form - 6 : 115), go = T.len - (T.def.form ? 12 : 25); for (const lat of [-2.75, -0.08, 2.75]) for (let s = from; s < T.len - 0.5; s += 1.5) gl.push({ p: [atS(s, lat + 0.08, 0.034), atS(s, lat - 0.08, 0.034), atS(s + 1.5, lat + 0.08, 0.034), atS(s + 1.5, lat - 0.08, 0.034)] });
    for (const s of [from, go]) gl.push({ p: [atS(s, 2.83, 0.034), atS(s, -2.83, 0.034), atS(s + 0.3, 2.83, 0.034), atS(s + 0.3, -2.83, 0.034)] });
    add(quads(gl), std({ color: L(0xf2d43a), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide }));
  } else { const gl = []; for (let k = 0; k < SIM.DRIVERS.length; k++) { const s = T.len - 14 - k * SER.grid + 3.3, lat = (k % 2 ? -1 : 1) * 3.2; gl.push({ p: [atS(s + 0.16, lat + 1.1, 0.034), atS(s + 0.16, lat - 1.1, 0.034), atS(s, lat + 1.1, 0.034), atS(s, lat - 1.1, 0.034)] }); for (const side of [-1,1]) gl.push({p:[atS(s,lat+side*1.16,.034),atS(s,lat+side*1.06,.034),atS(s-1.3,lat+side*1.16,.034),atS(s-1.3,lat+side*1.06,.034)]}); }
    add(quads(gl), std({ color: L(0xe7e7dc), roughness: 0.76, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })); }
  const h0 = Math.atan2(T.fx[0], T.fz[0]), gantryLights = [];
  const steel = std({ color: L(0x23262b), metalness: 0.6, roughness: 0.45 });
  {
    const g = new THREE.Group();
    for (const sg of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.6, 0.6), steel); p.position.set(sg * (W + 2.8), 3.8, 0); p.castShadow = true; g.add(p); }
    if (KART) g.scale.set(1, 0.62, 1);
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
    if (!NOF1) add(quads([{ p: [atS(s0, W, 0.036), atS(s0, -W, 0.036), atS(s0 + 0.5, W, 0.036), atS(s0 + 0.5, -W, 0.036)], uv: [[0, 0], [14, 0], [0, 1], [14, 1]] }], true), lineM);
    const boardT = (a, b, col) => draw(512, 256, (g, w, h) => { g.fillStyle = '#101216'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3f4f6'; g.font = `700 92px ${FONT}`; g.fillText(a, w / 2, h * 0.4); g.fillStyle = col; g.font = `600 54px ${FONT}`; g.fillText(b, w / 2, h * 0.72); });
    const postG = new THREE.BoxGeometry(0.12, 2.4, 0.12), panelG = new THREE.PlaneGeometry(2.6, 1.3);
    const board = (s, tex) => { const m = std({ map: tex, roughness: 0.5, side: THREE.DoubleSide }), i = Math.floor((((s % T.len) + T.len) % T.len) / T.ds) % T.n;
      for (const sg of [1, -1]) { if(onApron(i,sg))continue; const grp = new THREE.Group(), [x, , z] = atS(s, sg * (W + 4.5), 0), post = new THREE.Mesh(postG, steel), pn = new THREE.Mesh(panelG, m);
        post.position.y = 1.2; pn.position.y = 2.75; post.castShadow = pn.castShadow = true; grp.add(post, pn); grp.position.set(x, 0, z); grp.rotation.y = Math.atan2(-T.fx[i], -T.fz[i]); scene.add(grp); } };
    if (KART) { /* no overtaking aids in karting */ }
    else if (JR) {
      // Formula 2: a detection line and board before each DRS zone, an activation board where it opens
      const detT = boardT('DRS', 'DETECTION', '#22c55e'), drsT = boardT('DRS', 'ZONE', '#38c6ff');
      for (const z of T.sm) {
        add(quads([{ p: [atS(z.det, W, 0.036), atS(z.det, -W, 0.036), atS(z.det + 0.5, W, 0.036), atS(z.det + 0.5, -W, 0.036)], uv: [[0, 0], [14, 0], [0, 1], [14, 1]] }], true), lineM);
        board(z.det - 2, detT); board(z.a, drsT);
      }
    } else {
      board(s0 - 2, boardT('OVERTAKE', 'DETECTION', '#22c55e'));
      const smT = boardT('STRAIGHT', 'MODE', '#38c6ff'), cmT = boardT('CORNER', 'MODE', '#f5c518');
      for (const z of T.sm) { board(z.a, smT); board(z.b, cmT); }
    }
  }

  // ---------- grandstands, pit building, bridge ----------
  await progress(0.5, INDOOR ? 'Raising the decks' : 'Filling the grandstands');
  const concN = 256, cn = fbm(concN, 8, 5, 81, 0.55);
  const concT = pix(concN, concN, (x, y, i, p) => { const v = 168 + (cn[i] - 0.5) * 50; p[0] = v; p[1] = v * 0.99; p[2] = v * 0.96; });
  const concrete = std({ map: concT, roughness: 0.9 });
  const crowdT=draw(2048,256,(g,w,h)=>{
    const r=rng(1545),shirts=['#e73531','#faf3e7','#3875bb','#141829','#d26325','#151b26','#cc3027','#ded8d0','#283549','#5e6e8a','#6c98b0'];
    const round=(x,y,a,b,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,6.29);g.fill();};
    for(let x=27;x<w-18;x+=55+r()*9){
      if(r()<.06)continue;
      const y=94+r()*52,skin=['#eca979','#c87b53','#f1ba95','#784832'][Math.floor(4*r())],col=shirts[Math.floor(shirts.length*r())];
      round(x,y+86,27,61,'#12131c');
      for(const s of [-1,1]){
        const up=r()<.31;
        g.beginPath();g.moveTo(x+s*16,y+42);g.lineTo(x+s*30,y+(up?17:76));g.lineTo(x+s*36,y+(up?-19:87));
        g.strokeStyle=skin;g.lineWidth=8;g.stroke();round(x+s*36,y+(up?-19:87),6,8,skin);
      }
      round(x,y+57,25,39,col);round(x+3,y+60,21,38,'rgba(0,0,0,.2)');
      round(x,y+10,13,16,skin);round(x,y+1,14,9,r()>.38?'#302423':col);
      if(r()<.3)round(x,y+7,16,3,'#1f2431');
    }
    const shade=g.createLinearGradient(0,0,0,h);shade.addColorStop(.38,'#0b162000');shade.addColorStop(1,'#051026d0');
    g.globalCompositeOperation='source-atop';g.fillStyle=shade;g.fillRect(0,0,w,h);
  });
  const crowdMat=std({map:crowdT,alphaTest:.39,side:THREE.DoubleSide,roughness:.98,emissiveMap:crowdT,emissive:L(0x657284)});
  const standsMetal=std({color:L(0x818a95),roughness:.52,metalness:.34});
  const stripLights=new THREE.MeshBasicMaterial({color:NIGHT?0xc7eaff:DUSK?0xffedd4:0xc5c8cb,toneMapped:false});
  // Tiled signs keep the aspect ratio of the logo even on the longest stands.
  function fascia(length,height,ad){
    const n=Math.max(1,Math.round(length/(height*8))),signs=[];
    for(let j=0;j<n;j++){
      const sign=new THREE.PlaneGeometry(length/n,height),uv=sign.attributes.uv;
      for(let q=0;q<4;q++)uv.setXY(q,(ad%2)*.5+.002+uv.getX(q)*.496,1-(1+Math.floor(ad/2))*.25+.003+uv.getY(q)*.244);
      sign.translate((j+.5)*length/n-length*.5,0,0);signs.push(sign);
    }
    return new THREE.Mesh(merge(signs),std({map:adT,roughness:.62,emissiveMap:adT,emissive:L(NIGHT?0x8594bc:0x36383a)}));
  }
  // Raised roof pennants use a single cloth mesh per grandstand.
  const colours = {
    monzza:[0x0d934f,0xffffff,0xe32234],monoco:[0xdc1029,0xffffff],suzooka:[0xffffff,0xff1431,0xffffff],
    spa:[0x17181d,0xffdc29,0xe52737],sandfoort:[0xef6221,0xffffff,0x264699],interlagoon:[0x20803e,0xf8cb21,0x2657a1]
  };
  const flagMat=std({vertexColors:true,side:THREE.DoubleSide,roughness:.9,envMapIntensity:.8});

  function pennants(g,length,x,y){
    const parts=[],poles=[],pal=colours[T.id]||[0xe01a38,0xffffff,0x17315b];
    const n=Math.round(length/9);
    for(let i=0;i<n;i++){
      const z=length*((i+.15)/n-.5);
      poles.push(put(new THREE.CylinderGeometry(.04,.045,3.9,6),x,y+1.94,z));
      for(let j=0;j<pal.length;j++){
        const f=new THREE.PlaneGeometry(2.9/pal.length,1.47,5,2),p=f.attributes.position;
        for(let a=0;a<p.count;a++){
          const t=(j+.5)/pal.length+p.getX(a)/2.9;
          p.setXYZ(a,x+.5*t+.27*t*Math.sin(t*8+i*3),y+3.07+p.getY(a)-.32*t*t,z+2.9*t);
        }
        f.computeVertexNormals();parts.push(tint(f,L(pal[j]).toArray()));
      }
    }
    const flags=new THREE.Mesh(merge(parts),flagMat);g.add(flags,new THREE.Mesh(merge(poles),standsMetal));
  }
  flagMat.onBeforeCompile=sh=>{
    sh.uniforms.breeze={value:0};flagMat.userData.shader=sh;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float breeze;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += .12*sin(position.z*3.-breeze+position.y);');
  };
  const crowds = [];
  // where the track is: a coarse grid of centre-line samples, so scenery can keep clear of every part of the circuit
  const GRIDC = 60, tgrid = new Map();
  for (let i = 0; i < T.n; i += 2) { const k = Math.floor(T.px[i] / GRIDC) + ',' + Math.floor(T.pz[i] / GRIDC); if (!tgrid.has(k)) tgrid.set(k, []); tgrid.get(k).push(i); }
  const clearance = (x, z, reach = 2) => { // distance from (x,z) to the nearest barrier, negative inside the circuit's barriers
    let best = 1e9; const cx = Math.floor(x / GRIDC), cz = Math.floor(z / GRIDC);
    for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) { const l = tgrid.get((cx + a) + ',' + (cz + b)); if (l) for (const i of l) { const d = Math.hypot(x - T.px[i], z - T.pz[i]) - (onApron(i,T.pit.side) ? W+32 : WL(i)); if (d < best) best = d; } }
    return best; };
  function grandstand(sMid, len, side, rows, roofAd) {
    const i = Math.round(sMid / T.ds) % T.n, g = new THREE.Group(), WALL = WL(i); g.position.set(...atS(sMid, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
    const tiers = [], seats = [], fans = [];
    for (let t = 0; t < rows; t++) {
      const x = side * (WALL + 6 + t * 1.5), y = 0.8 * (t + 1);
      tiers.push(put(new THREE.BoxGeometry(1.5, y, len), x, y / 2, 0));
      seats.push(put(new THREE.BoxGeometry(0.08, 0.45, len), x + side * 0.55, y + 0.22, 0));
      const pl = new THREE.PlaneGeometry(len, 2.25); const uv = pl.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) * len / 22+t*.318);
      fans.push(put(pl, x + side * 0.1, y + 1.02, 0, 0, -side * Math.PI / 2));
    }
    g.add(Object.assign(new THREE.Mesh(merge(tiers), concrete), { castShadow: true, receiveShadow: true }));
    g.add(Object.assign(new THREE.Mesh(merge(seats), std({ color: L(0x303e51), roughness: 0.86 })), { receiveShadow: true }));
    const cm = new THREE.Mesh(merge(fans), crowdMat); cm.receiveShadow = true; g.add(cm); crowds.push(cm);
    const depth=rows*1.5+3,rx=side*(WALL+6+depth/2-1.5),ry=.8*rows+4.2;
    const roof=new THREE.Mesh(new THREE.BoxGeometry(depth+2,.25,len+4),standsMetal);
    roof.position.set(rx,ry,0);roof.rotation.z=-side*.08;roof.castShadow=true;g.add(roof);
    const front=side*(WALL+3.43),fy=ry+.08*(depth/2+1);
    const fas=fascia(len+4,1.52,roofAd);
    fas.position.set(front,fy-.51,0);fas.rotation.y=-side*Math.PI/2;g.add(fas);
    const frame=[],lights=[];
    const bar=(w,h,l,x,y,z,rz=0)=>put(new THREE.BoxGeometry(w,h,l),x,y,z,0,0,rz);
    const bays=Math.round(len/10);
    for(let i=0;i<=bays;i++){
      const z=len*(i/bays-.5);
      frame.push(bar(.42,ry,.43,side*(WALL+depth+3),ry/2,z),
        bar(depth+1,.18,.23,rx,ry-.38,z,-side*.08),
        bar(depth+.84,.17,.22,rx,ry-1.36,z,-side*.115));
      for(let j=0;j<12;j++){
        const t=(j+.5)/12;
        frame.push(bar(.095,1.79,.104,front+side*(.4+t*(depth+1)),fy-.75-t*2,z,side*(j%2?1:-1)*1.05));
      }
      if(i<bays)lights.push(bar(.22,.08,6.4,front+side*1.13,fy-1.36,z+len/(bays*2)));
    }
    frame.push(bar(.3,ry-1.52,len,side*(WALL+depth+3.33),(ry-1.52)/2,0));
    for(let t=0;t<3;t++)frame.push(bar(.1,.12,len,front+side*(.14+5*t),fy-1.21-t*.595,0));
    g.add(new THREE.Mesh(merge(frame),standsMetal),new THREE.Mesh(merge(lights),stripLights));
    pennants(g,len,front+side*.24,fy+.09);
    scene.add(g);
  }
  const OUT = -T.inside || -1;
  const straightAt = (s, len) => { const i0 = Math.round((s - len / 2) / T.ds); for (let q = 0; q <= Math.round(len / T.ds); q++) { const i = ((i0 + q) % T.n + T.n) % T.n; if (Math.abs(T.k[i]) > 1 / 900 || T.y[i] > 0.1) return false; } return true; };
  const roomFor = (s, side, len, depth) => { for (const f of [-0.5, 0, 0.5]) for (const d of [8, depth]) { const i = Math.round((s + f * len) / T.ds), p = atS(s + f * len, side * (WL(i) + d), 0); if (clearance(p[0], p[2]) < d - 4) return false; } return true; };
  // the main grandstand faces the pits on the start straight; more at the heaviest braking zones
  const STANDS = [T.len - 110];
  if (!INDOOR) grandstand(T.len - 110, KART ? 90 : 160, OUT, KART ? 6 : 10, 6);
  if (!INDOOR) {
    const brakes = T.apexes.map(a => { let b = a; for (let q = 0; q < 200 && T.vp[(b - 1 + T.n) % T.n] > T.vp[b] + 0.02; q++) b = (b - 1 + T.n) % T.n; return { a, b, drop: T.vp[b] - T.vp[a] }; }).sort((x, y) => y.drop - x.drop);
    let placed = 0;
    for (const z of brakes) {
      if (placed >= (TH.stands || 3)) break;
      for (const back of [50, 120, 0]) {
        const sMid = ((z.b * T.ds - back) % T.len + T.len) % T.len, side = -Math.sign(T.k[z.a]) || OUT;
        if (STANDS.some(s => { const d = Math.abs(s - sMid); return Math.min(d, T.len - d) < 260; })) continue;
        if (onApron(T.w(Math.round(sMid/T.ds)),side) || !straightAt(sMid, 110) || !roomFor(sMid, side, 110, 24)) continue;
        grandstand(sMid, KART ? 70 : 110, side, KART ? 5 : 8, (placed * 3) % 8); STANDS.push(sMid); placed++; break;
      }
    }
  }
  // ---------- Kart paddock: race control tower, team awnings and transporters beside the start straight ----------
  function kartPaddock() {
    const glass = std({ color: L(0x2f4a63), metalness: .62, roughness: .16, emissive: L(NIGHT ? 0x243759 : 0) });
    const side0 = TH.karting && TH.karting.paddock === 'inside' ? -OUT : OUT;
    const fits = (s, side, len, depth) => roomFor(s, side, len, depth);
    const PS = fits(T.len - 90, -OUT, 150, 30) ? -OUT : fits(T.len - 90, side0, 150, 30) ? side0 : OUT;   // away from the main grandstand if there is room
    // race control: two floors, glazed on top, a balcony for the clerk of the course and a flag pole
    {
      const s = 14, i = Math.round(s / T.ds) % T.n, x = PS * (WL(i) + 7.5), g = new THREE.Group();
      g.position.set(...atS(s, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
      const base = new THREE.Mesh(new THREE.BoxGeometry(7, 3.4, 9), concrete); base.position.set(x, 1.7, 0);
      const top = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3, 9.6), glass); top.position.set(x, 4.9, 0);
      const parts = [put(new THREE.BoxGeometry(8.6, .3, 10.6), x, 6.55, 0), put(new THREE.BoxGeometry(8.2, .2, 10.2), x, 3.45, 0)];
      for (let z = -4.7; z <= 4.8; z += 1.55) parts.push(put(new THREE.BoxGeometry(.12, 3, .12), x - PS * 3.82, 4.9, z));
      parts.push(put(new THREE.BoxGeometry(.06, 1.1, 10.2), x - PS * 4.15, 4.05, 0), put(new THREE.BoxGeometry(1.2, .1, 10.2), x - PS * 3.6, 3.52, 0));
      parts.push(put(new THREE.CylinderGeometry(.06, .08, 9, 8), x + PS * 2.5, 6.5 + 4.5, 3.5));
      g.add(Object.assign(base, { castShadow: true, receiveShadow: true }), Object.assign(top, { castShadow: true }), Object.assign(new THREE.Mesh(merge(parts), standsMetal), { castShadow: true }));
      const sign = fascia(9.4, 1.1, 4); sign.position.set(x - PS * 4.32, 7.35, 0); sign.rotation.y = -PS * Math.PI / 2; g.add(sign);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), std({ color: L(TH.karting ? TH.karting.colour : 0xd6202b), side: THREE.DoubleSide, roughness: .9 }));
      flag.position.set(x + PS * 2.5, 14.4, 2.7); flag.rotation.y = Math.PI / 2; g.add(flag);
      scene.add(g);
    }
    // team awnings: a canopy in the team colours with the name on the valance, a kart on its trolley, the transporter behind
    const names = draw(1024, 512, (g) => {
      SIM.TEAMS.forEach((t, k) => { const y = k * 51.2; g.fillStyle = css(t.col); g.fillRect(0, y, 1024, 51.2);
        const light = ((t.col >> 16 & 255) * .3 + (t.col >> 8 & 255) * .59 + (t.col & 255) * .11) > 160;
        g.fillStyle = css(t.acc); g.fillRect(0, y + 44, 1024, 7);
        g.fillStyle = light ? '#15171a' : '#ffffff'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(t.name.toUpperCase(), 512, y + 24, 840); LIVERIES.badge(g, t.id, 60, y + 24, 36); LIVERIES.badge(g, t.id, 964, y + 24, 36); });
    });
    const canopy = [], valance = [], legs = [], trucks = [], karts = [];
    SIM.TEAMS.forEach((t, k) => {
      const s = T.len - 178 + k * 16, i = ((Math.round(s / T.ds) % T.n) + T.n) % T.n;
      if (!fits(s, PS, 14, PS === OUT ? 48 : 30)) return;
      const base = WL(i) + (PS === OUT ? 30 : 12), col = L(t.col).toArray(), acc = L(t.acc).toArray(), white = L(0xf3f4f6).toArray();
      const P = (lat, y, ds) => atS(s + ds, PS * lat, y), fx = T.fx[i], fz = T.fz[i], h = Math.atan2(fx, fz);
      const at3 = (lat, y, ds, geo) => { const p = P(lat, y, ds); return put(geo, p[0], p[1], p[2], 0, h, 0); };
      // canopy roof: a shallow ridge, 12 m along the straight and 7 m deep
      const roof = new THREE.BoxGeometry(7.4, .12, 12.4); roof.rotateZ(PS * .08);
      canopy.push(tint(at3(base + 3.5, 3.25, 0, roof), col));
      const v = new THREE.PlaneGeometry(12.4, .62), uv = v.attributes.uv;
      for (let q = 0; q < 4; q++) uv.setY(q, 1 - (k + 1 - uv.getY(q)) / 10);
      v.rotateY(-PS * Math.PI / 2); valance.push(at3(base - .2, 3.02, 0, v));
      for (const a of [0, 7]) for (const b of [-6, 6]) legs.push(at3(base + a, 1.6, b, new THREE.CylinderGeometry(.05, .05, 3.2, 6)));
      // the transporter: a box trailer in white with a team stripe, cab towards the track exit
      trucks.push(tint(at3(base + 11.5, 1.95, -1, new THREE.BoxGeometry(2.55, 3.1, 11)), white), tint(at3(base + 11.5, 2.4, -1, new THREE.BoxGeometry(2.6, .5, 11.05)), col),
        tint(at3(base + 11.5, 1.7, 5.9, new THREE.BoxGeometry(2.5, 2.6, 2.2)), acc), tint(at3(base + 11.5, .35, -1, new THREE.BoxGeometry(2.3, .5, 13.2)), L(0x1c1e22).toArray()));
      // a spare kart on its stand and a tool chest under the awning
      karts.push(tint(at3(base + 4, .45, -2.5, new THREE.BoxGeometry(1.4, .08, .5)), L(0x2a2d33).toArray()),
        tint(at3(base + 4, .78, -2.5, farKart.empty), col), tint(at3(base + 4, .78, -2.5, farKart.bare), L(0x16181c).toArray()),
        tint(at3(base + 5.8, .6, 3.4, new THREE.BoxGeometry(.7, 1.2, 1.3)), acc));
    });
    if (canopy.length) {
      const m = std({ vertexColors: true, roughness: .78, side: THREE.DoubleSide });
      scene.add(Object.assign(new THREE.Mesh(merge(canopy), m), { castShadow: true, receiveShadow: true }),
        new THREE.Mesh(merge(valance), std({ map: names, roughness: .8, side: THREE.DoubleSide })),
        new THREE.Mesh(merge(legs), standsMetal),
        Object.assign(new THREE.Mesh(merge(trucks), std({ vertexColors: true, roughness: .5, metalness: .2 })), { castShadow: true, receiveShadow: true }),
        Object.assign(new THREE.Mesh(merge(karts), std({ vertexColors: true, roughness: .5 })), { castShadow: true }));
    }
  }
  // ---------- Pit apron, timing lines and eleven team bays ----------
  if (!KART) {
    const A=T.pit, side=A.side, white=L(0xeef3f7).toArray(), amber=L(0xffc834).toArray();
    const deck=[],painted=[],blocks=[], equipment=[];
    const pos=(d,r,h)=>atS(d,side*r,h);
    function stripe(list,d,end,r,r2,h,c) {
      for (let n=d;n<end;n+=3) {
        const z=Math.min(n+3,end);
        list.push({p:[pos(n,r,h),pos(n,r2,h),pos(z,r,h),pos(z,r2,h)],c,
          uv:[[r/5,n/5],[r2/5,n/5],[r/5,z/5],[r2/5,z/5]]});
      }
    }
    function block(d,r,h,w,height,len,colour,ry=0) {
      const geo=new THREE.BoxGeometry(w,height,len);
      const i=T.w(Math.round(d/T.ds)), [x,y,z]=pos(d,r,h);
      blocks.push(tint(put(geo,x,y,z,0,Math.atan2(T.fx[i],T.fz[i])+ry),L(colour).toArray()));
    }
    // A continuous tarmac route on both the entry and exit, including the
    // curved approach on the test track.
    stripe(deck,A.entry, A.merge,W+.34,W+17.95,.038);
    stripe(painted,A.limit,A.clear,A.lane-2.25,A.lane-2.09,.051,white);
    stripe(painted,A.limit,A.clear,A.lane+2.1,A.lane+2.28,.051,white);
    for (let d=A.limit;d<A.clear;d+=6) stripe(painted,d,d+2,A.lane+2.65,A.lane+2.8,.052,amber);
    for(const d of [A.limit,A.clear]) stripe(painted,d,d+.65,A.lane-2.2,A.lane+2.2,.053,white);
    for (const [a,b,reverse] of [[A.entry,A.limit,false],[A.clear,A.merge,true]]) {
      const guide=d=>{
        const f=(d-a)/(b-a),v=f*f*(3-2*f);
        return W+.45+(A.lane-W-2.65)*(reverse?1-v:v);
      };
      for(let d=a;d<b;d+=2){
        const end=Math.min(b,d+2),x=guide(d),z=guide(end);
        painted.push({p:[pos(d,x,.055),pos(d,x+.19,.055),pos(end,z,.055),pos(end,z+.19,.055)],c:white});
      }
    }
    const chevron=(d,r)=>{
      for(const s of [-1,1]) painted.push({p:[pos(d,r+s*.88,.059),pos(d+.7,r+s*.88,.059),pos(d+1.42,r,.059),pos(d+2.12,r,.059)],c:amber});
    };
    for(const d of [-254,-241,-228,-215,-177,-100,-25,15,28,41]) chevron(d,A.lane);
    for(const d of [A.limit+1,A.limit+2.4,A.clear-1]) block(d,A.wall,.65,.84,1.3,1.28,0xf4af1d);
    // Continuous inner barrier, sized to the same coordinates as the collision wall.
    for(let d=A.limit;d<A.clear;d+=5) {
      const len=Math.min(5,A.clear-d);
      block(d+len/2,A.wall+.18,.53,.38,1.06,len+.04,0x9ba5ae);
      block(d+len/2,A.wall+.18,1.06,.44,.1,len+.04,0x1e2634);
      block(d+len/2,A.wall+.18,.86,.405,.21,len+.03,d%10===-3 ? 0xcb1c39:0xe2e6e9);
    }
    const laneSign=(d,r,title,caption,colour)=>{
      const tex=draw(512,256,(g,w,h)=>{
        g.fillStyle='#0b1120';g.fillRect(0,0,w,h);
        g.fillStyle=colour;g.fillRect(0,0,w,12);
        g.textAlign='center';g.font='700 122px '+FONT;g.fillText(title,w/2,139);
        g.fillStyle='#f8fafb';g.font='600 54px '+FONT;g.fillText(caption,w/2,214);
      });
      const i=T.w(Math.round(d/T.ds)),m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.7),
        new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
      m.position.set(...pos(d,r,2.62)); m.rotation.y=Math.atan2(-T.fx[i],-T.fz[i]);scene.add(m);
      block(d+.14,r,1.44,.13,2.88,.13,0x414953);
    };
    laneSign(A.entry-9,WL(T.w(Math.round((A.entry-9)/T.ds)))+1.2,'PIT IN',side>0?'KEEP LEFT':'KEEP RIGHT','#ffd047');
    // A coloured gate at the manual turn-in point. Drivers need only reach
    // the edge here, and the lane controller handles the limiter and box.
    stripe(painted,A.manual-.45,A.manual+.45,W+.45,A.lane+2.1,.067,amber);
    laneSign(A.manual,A.lane+4.8,'BOX',side>0?'LEFT':'RIGHT','#ffd047');
    laneSign(A.limit,A.lane+3.86,'80','KM/H','#ff4b53');
    laneSign(A.clear,A.lane+3.86,'EXIT','WATCH TRAFFIC','#52edab');
    for (let k=0;k<A.boxes.length;k++) {
      const d=A.boxes[k], r=A.stall, team=SIM.TEAMS[k], tintCol=L(team.col).toArray();
      stripe(painted,d-5.75,d+5.75,r+3.4,r+5.92,.054,tintCol);
      for (const s of [-1,1]) {
        stripe(painted,d-3.25,d+3.25,r+s*1.38,r+s*1.38+.1,.061,white);
        for (const z of [-1.65,1.95]) stripe(painted,d+z-.12,d+z+.12,r+s*1.1,r+s*1.88,.066,amber);
        stripe(painted,d+s*3.25,d+s*3.25+.14,r-1.45,r+1.48,.06,white);
      }
      // Overhead service booms, team cabinets, tool chests and tyre racks.
      block(d+4.85,r+4.74,1.88,.19,3.76,.25,0x2b3346);
      block(d+4.85,r+2.02,3.68,5.62,.18,.23,team.col);
      block(d+4.85,r-.32,3.36,.72,.56,.22,0x171b24);
      block(d+4.85,r-.32,3.36,.48,.2,.24,0x3eecac);
      for (const z of [-4.8,3.7]) {
        block(d+z,r+4.7,.56,1.14,1.08,1.68,team.col);
        block(d+z,r+4.7,1.13,1.22,.09,1.78,0x222938);
        for(let q=0;q<5;q++) block(d+z,r+4.1,.22+q*.18,.05,.045,1.43,0x475361);
      }
      const i=T.w(Math.round(d/T.ds)),yaw=Math.atan2(T.fx[i],T.fz[i]);
      for(const z of [-2.8,-1.96,2.34])for(let h=0;h<3;h++){
        const [x,y,w]=pos(d+z,r+4.95,.21+h*.392);
        equipment.push(put(new THREE.CylinderGeometry(.36,.36,.37,14),x,y,w,0,yaw));
      }
    }
    // Keep the lit face up on either side of the circuit. Otherwise Three
    // flips the normal for back faces and one set of night pits goes dark.
    for(const q of [...deck,...painted]){
      const [a,b,c,d]=q.p;
      if((b[2]-a[2])*(c[0]-a[0]) < (b[0]-a[0])*(c[2]-a[2])) {
        q.p=[b,a,d,c];
        if(q.uv){const [i,j,k,l]=q.uv;q.uv=[j,i,l,k];}
      }
    }
    add(quads(deck,true),std({map:asphaltMap,color:L(NIGHT?0xe4e8ef:0xbcc1c6),roughness:.83,
      normalMap:asphaltNrm,normalScale:new THREE.Vector2(.19,.19),
      emissive:L(NIGHT?0x989fba:0),emissiveMap:asphaltMap}));
    add(quads(painted,true),std({vertexColors:true,roughness:.64,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    add(merge(blocks),std({vertexColors:true,roughness:.58}),true);
    add(merge(equipment),std({color:L(0x282932),roughness:.88}),true);
  }
  if (!KART) { // pit building (karts: kartPaddock, once the kart models exist)
    const facade = draw(256 * 11, 256, (g, w, h) => {
      g.fillStyle = '#d9dcdf'; g.fillRect(0, 0, w, h);
      const sky = g.createLinearGradient(0, 0, 0, 110); sky.addColorStop(0, '#5d7896'); sky.addColorStop(1, '#a9bfd4'); g.fillStyle = sky; g.fillRect(0, 14, w, 96);
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < w; x += 128) { g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 70, 14); g.lineTo(x + 100, 14); g.lineTo(x + 30, 110); g.fill(); }
      g.fillStyle = '#2b2f35'; for (let x = 0; x <= w; x += 64) g.fillRect(x - 2, 14, 4, 96); g.fillRect(0, 108, w, 6);
      const teams = SIM.TEAMS.map(t => [t.id,t.name.toUpperCase(), css(t.col), ((t.col >> 16 & 255) * 0.3 + (t.col >> 8 & 255) * 0.59 + (t.col & 255) * 0.11) > 160 ? '#15171a' : '#fff']);
      if (OUT>0) teams.reverse();
      teams.forEach(([id, n, c, tc], k) => { const x = k * 256; g.fillStyle = '#b9bdc2'; g.fillRect(x, 118, 14, h - 118); g.fillRect(x + 242, 118, 14, h - 118);
        g.fillStyle = c; g.fillRect(x + 14, 118, 228, 26); g.fillStyle = tc; g.font = `700 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 144, 132,176); LIVERIES.badge(g,id,x+38,131,24);
        g.fillStyle = '#293442'; g.fillRect(x + 14, 144, 228, h - 144); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 148; y < h; y += 7) g.fillRect(x + 14, y, 228, 2); });
    });
    const s = T.len - 90, i = Math.round(s / T.ds) % T.n, len = 132, x = -OUT * (W + 24);
    const g = new THREE.Group(); g.position.set(...atS(s, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
    const fm = std({ map: facade, roughness: 0.4, metalness: 0.1, emissive: NIGHT || DUSK ? L(0x6f7c8c) : 0, emissiveMap: NIGHT || DUSK ? facade : null }), mats = [concrete, concrete, std({ color: L(0x9aa0a6), roughness: 0.6 }), concrete, concrete, concrete];
    mats[OUT > 0 ? 0 : 1] = fm;
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, 9, len), mats); b.position.set(x, 4.5, 0); b.castShadow = b.receiveShadow = true; g.add(b);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(15, 0.4, len + 2), std({ color: L(0xeceef0), roughness: 0.5 })); lip.position.set(x + OUT * 1.5, 9.2, 0); lip.castShadow = true; g.add(lip);
    const frame=[], lights=[], ledge=x+OUT*6.1;
    for(let k=0;k<12;k++){
      const z=len*(k/11-.5);
      frame.push(put(new THREE.BoxGeometry(1.32,8.85,.38),ledge,4.43,z));
      if(k===11)continue;
      for(let a=0;a<5;a++){
        const t=z+(a+.5)*len/55;
        frame.push(put(new THREE.BoxGeometry(.7,3.46,.112),ledge+OUT*.09,6.78,t));
      }
      lights.push(put(new THREE.BoxGeometry(.19,.125,len/11-.52),ledge+OUT*.97,4.81,z+len/22));
    }
    for(const y of [4.94,8.63,9.51]) frame.push(put(new THREE.BoxGeometry(2.65,.217,len+.5),ledge+OUT*.48,y,0));
    for(const y of [9.76,10.32]) frame.push(put(new THREE.BoxGeometry(.074,.062,len),ledge+OUT*.59,y,0));
    for(let z=-len/2;z<=len/2;z+=4)frame.push(put(new THREE.BoxGeometry(.065,1,.073),ledge+OUT*.59,9.85,z));
    const suite=new THREE.Mesh(new THREE.BoxGeometry(8,3.6,len*.59),std({color:L(0x365269),metalness:.62,roughness:.18,emissive:L(NIGHT?0x243759:0x000000)}));
    suite.position.set(x,11.24,0);
    frame.push(put(new THREE.BoxGeometry(11,.31,len*.62),x+OUT*.65,13.12,0));
    for(let z=-46;z<47;z+=4)frame.push(put(new THREE.BoxGeometry(.32,3.54,.19),x+OUT*4,11.18,z));
    const sign=fascia(len*.61,1.05,3);
    sign.rotation.y=OUT*Math.PI/2;sign.position.set(x+OUT*6.18,12.83,0);
    g.add(new THREE.Mesh(merge(frame),standsMetal),new THREE.Mesh(merge(lights),stripLights),suite,sign);
    pennants(g,len*.58,x+OUT*5.84,13.21);
    scene.add(g);
  }
  if (!KART && straightAt(T.len - 350, 30)) { // footbridge over the main straight
    const s = T.len - 350, i = Math.round(s / T.ds) % T.n, WALL = WL(i), g = new THREE.Group(); g.position.set(...atS(s, 0, 0)); g.rotation.y = Math.atan2(T.fx[i], T.fz[i]);
    for (const sg of [1, -1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(3, 8.5, 3), concrete); t.position.set(sg * (WALL + 3.5), 4.25, 0); t.castShadow = true; g.add(t); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2 * WALL + 10, 1.6, 3.2), steel); deck.position.y = 8.2; deck.castShadow = true; g.add(deck);
    for (const sd of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL + 8, 1.4), std({ map: adT, roughness: 0.5 })); const uv = b.geometry.attributes.uv, k = sd > 0 ? 0 : 1, cu = (k % 2) * 0.5, cv = 1 - Math.floor(k / 2) * 0.25;
      for (let q = 0; q < 4; q++) uv.setXY(q, cu + uv.getX(q) * 0.5, cv - 0.25 + uv.getY(q) * 0.25); b.position.set(0, 8.2, sd * 1.62); if (sd < 0) b.rotation.y = Math.PI; g.add(b); }
    scene.add(g);
  }
/*INDOOR*/
  // TV camera platforms and marshal posts
  const tvCams = HALL ? HALL.cams : []; if (!HALL) for (let k = 0; k < 18; k++) { const i = Math.floor((k + 0.5) * T.n / 18), sg = onApron(i,T.pit.side) ? OUT : k % 2 ? 1 : -1; tvCams.push({ s: i * T.ds, p: new V3(...at(i, sg * (WL(i) + (KART ? 4 : 6)), KART ? 5.6 : 9.5)), i, sg }); }
  if (!INDOOR) {
    const tv = merge([put(new THREE.BoxGeometry(2.4, 0.2, 2.4), 0, 8.4, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => put(new THREE.BoxGeometry(0.12, 8.4, 0.12), a * 1.1, 4.2, b * 1.1)), put(new THREE.BoxGeometry(0.5, 0.5, 0.9), 0, 9.0, 0)]);
    const tvm = new THREE.InstancedMesh(tv, steel, tvCams.length);
    tvCams.forEach((t, k) => { const p = at(t.i, t.sg * (WL(t.i) + (KART ? 4.2 : 6.2)), 0); _m4.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(0, Math.atan2(T.fx[t.i], T.fz[t.i]), 0)), _s.set(1, KART ? 0.55 : 1, 1)); tvm.setMatrixAt(k, _m4); });
    tvm.castShadow = true; scene.add(tvm);
    const mp = merge([tint(put(new THREE.BoxGeometry(2, 2.4, 2), 0, 1.2, 0), [0.75, 0.75, 0.75]), tint(put(new THREE.BoxGeometry(2.4, 0.2, 2.4), 0, 2.5, 0), L(0xff7a1a).toArray())]);
    const posts = []; for (let i = 60; i < T.n; i += 120) if (!STREET && !onApron(i,T.pit.side)) posts.push(i);
    const mpm = new THREE.InstancedMesh(mp, std({ vertexColors: true, roughness: 0.7 }), Math.max(1, posts.length)); mpm.count = posts.length;
    posts.forEach((i, k) => { const sg = (k % 2 ? 1 : -1), p = at(i, sg * (WL(i) + 3), 0); _m4.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(0, Math.atan2(T.fx[i], T.fz[i]), 0)), _s.set(1, 1, 1)); mpm.setMatrixAt(k, _m4); });
    mpm.castShadow = true; scene.add(mpm);
  }
  // ---------- run-off: wide asphalt (desert circuits) or pavement to the wall (street circuits) ----------
  if (T.runoff === 'asphalt' || STREET) {
    const ro = std({ map: asphaltMap, normalMap: asphaltNrm, normalScale: new THREE.Vector2(INDOOR ? .05 : 0.4, INDOOR ? .05 : 0.4), color: L(INDOOR ? 0xc6ced8 : STREET ? 0x8d8f93 : 0xb4b6ba), roughness: INDOOR ? .42 : 0.93, envMapIntensity: INDOOR ? 1 : 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (const sg of [1, -1]) add(strip(i => at(i, sg * (sg > 0 ? WL(i) + 0.08 : W + .44), 0.012), i => at(i, sg * (sg > 0 ? W + .44 : WL(i) + .08), 0.012), 1, 7), ro);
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
  await progress(0.6, INDOOR ? 'Switching the lights on' : 'Filling the harbour');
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
    wg.lineWidth=2*(W+34)*mpx; wg.beginPath();
    for(let d=T.pit.entry;d<=T.pit.merge;d+=3) {
      const [x,,z]=atS(d,0,0), m=toM(x,z);
      if(d===T.pit.entry)wg.moveTo(...m);else wg.lineTo(...m);
    }
    wg.stroke();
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
  if (!INDOOR) await progress(0.64, 'Shaping the hills');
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
      const hg = Array.from({length:16}, () => []), r2 = rng(44), dark = NIGHT ? 0.25 : 1, ext = Math.max(x1 - x0, z1 - z0) / 2;
      let made = 0, guard = 0;
      while (made < H.n && guard++ < H.n * 30) {
        const a = r2() * Math.PI * 2, rad = ext + H.r[0] + r2() * (H.r[1] - H.r[0]) - (TH.hills === 'dunes-near' || TH.hills === 'forest' || TH.hills === 'rocky' ? ext * 0.6 : 0), hh = H.h[0] + r2() * (H.h[1] - H.h[0]), wide = H.w[0] + r2() * (H.w[1] - H.w[0]);
        const x = CX + Math.cos(a) * rad, z = CZ + Math.sin(a) * rad;
        if (waterDir !== null && Math.abs(Math.atan2(Math.sin(a - waterDir), Math.cos(a - waterDir))) < 1.1) continue;
        if (inWater(x, z) || !farFrom(x, z, wide + 60)) continue;
        // Eroded ridges, kept within the dry footprint checked above.
        const g=new THREE.PlaneGeometry(2*wide,2*wide,24,24);
        g.rotateX(-Math.PI/2);
        const p=g.attributes.position,c=new Float32Array(p.count*3), phase=r2()*6;
        for(let i=0;i<p.count;i++){
          const u=p.getX(i)/wide,v=p.getZ(i)/wide,edge=Math.max(0,1-u*u-v*v);
          const ridge=Math.sin(u*6+phase)*Math.cos(v*5.2+phase)*.178+Math.sin(u*18+v*9)*.052+Math.cos(u*29-v*20)*.024;
          const t=edge*edge*(.76+ridge+r2()*.042);
          p.setY(i,hh*t-5);
          const rock=clamp((t-.21)*1.51+r2()*.21,0,1);
          for(let k=0;k<3;k++)c[i*3+k]=(H.c0[k]+(H.c1[k]-H.c0[k])*rock)*dark;
        }
        g.setAttribute('color',new THREE.BufferAttribute(c,3));g.computeVertexNormals();
        hg[Math.floor(a * 8 / Math.PI)].push(put(g,x,0,z,0,r2()*3));made++;
      }
      // Keep neighbouring hills together so the camera can reject whole sectors.
      const rockMat = std({vertexColors:true, roughness:1, envMapIntensity:.4});
      for (const sector of hg) if (sector.length) add(merge(sector), rockMat, false, false);
    }
  }

  // ---------- buildings: street circuits are lined with them, cities sit on the horizon ----------
  if (!INDOOR) await progress(0.68, 'Building the city');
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
      const facadeT=draw(512,512,(g,w,h)=>{
        g.fillStyle=tall?'#223247':'#d8d0c4';g.fillRect(0,0,w,h);
        const r=rng(18);
        for(let y=0;y<512;y+=32){
          const gr=g.createLinearGradient(0,y,0,y+29);
          gr.addColorStop(0,'#253345');gr.addColorStop(.23,'#435670');gr.addColorStop(1,'#798ea2');
          for(let x=0;x<512;x+=32){
            const dx=tall?1:5;
            g.fillStyle=gr;g.fillRect(x+dx,y+3,32-dx*2,24);
            g.fillStyle='rgba(10,15,25,'+r()*.56+')';g.fillRect(x+dx,y+3,32-dx*2,24);
            g.fillStyle='#101b29';g.fillRect(x+15,y+3,1.5,24);
            if(!tall){g.fillStyle='#e2dacc';g.fillRect(x,y+25,32,3);}
          }
          g.fillStyle='rgba(8,12,15,.48)';g.fillRect(0,y+28,w,4);
        }
      });
      const litT=draw(512,512,(g,w,h)=>{
        g.fillStyle='#000';g.fillRect(0,0,w,h);
        const r=rng(151);
        for(let y=0;y<h;y+=32){
          const power=r()**1.84, hue=r()<.42?'#ffcd93':r()<.56?'#c6e5ff':'#f8f5ea';
          for(let x=0;x<w;x+=32){
            if(r()>.24+power*.59)continue;
            g.fillStyle=hue;g.globalAlpha=.15+power*(.34+r()*.48);
            const height=9+r()*14;
            g.fillRect(x+3,y+4,26,height);
            g.globalAlpha*=.29;g.fillRect(x+1,y+2,30,24);
            g.clearRect(x+15,y+3,2,25);
            if(r()<.4)g.clearRect(x+5+r()*12,y+9,5+r()*6,17);
          }
        }
      });
      const crowns=[],trim=[];
      const geos = [], col = new THREE.Color();
      for (const [x, z, w, d, h, rot, k] of blds) {
        const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv;
        for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const q = f * 4 + v; if (f === 2 || f === 3) uv.setXY(q, 0.01, 0.01); else uv.setXY(q, Math.floor(k*16)/16+uv.getX(q)*Math.round((f<2?d:w)/2.3)/16, uv.getY(q)*Math.round(h/3.32)/16); }
        if(tall && k>.44){
          const c=k>.89?0xef3856:k>.74?0x816aff:k>.59?0xffc674:0x77d2ff;
          crowns.push(tint(put(new THREE.BoxGeometry(w+.12,.48,d+.12),x,h-.97,z,0,rot),L(c).toArray()));
          if(k>.8) crowns.push(tint(put(new THREE.BoxGeometry(.36,h*.76,.36),w/2,h*.61,d/2).rotateY(rot).translate(x,0,z),L(c).toArray()));
        }
        trim.push(put(new THREE.BoxGeometry(w*.55,1.3+k*2,d*.48),x,h+.61,z,0,rot));
        b.translate(0, h / 2, 0); b.rotateY(rot); b.translate(x, 0, z);
        col.setHSL(TH.city === 'street' ? 0.03 + k * 0.1 : 0.55 + k * 0.1, TH.city === 'street' ? 0.25 + k * 0.3 : 0.06 + k * 0.1, NIGHT ? 0.11 : 0.42 + k * 0.28); tint(b, col.toArray()); geos.push(b);
      }
      if(crowns.length)add(merge(crowns),new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false);
      add(merge(trim),standsMetal,false);
      const bm = add(merge(geos), std({ map: facadeT, vertexColors: true, roughness: 0.78, metalness: 0.08, emissive: NIGHT || DUSK ? L(0xffffff) : L(0), emissiveMap: NIGHT || DUSK ? litT : null, emissiveIntensity: NIGHT ? 1.56 : 0.5 }), true);
      bm.castShadow = !NIGHT;
    }
  }

  // Layered crowns. Bake thousands of branch tips into alpha-tested cards once,
  // then instance the intersecting planes. Draw cost is independent of leaf count.
  if (!INDOOR) await progress(.72,'Planting trees');
  function foliage(kind,seed){
    const r=rng(seed);
    return draw(512,512,(g,w,h)=>{
      function branch(x,y,ex,ey,size,col){
        g.lineWidth=size;g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.stroke();
      }
      function leaves(x,y,rx,ry,lit,n){
        for(let i=0;i<n;i++){
          const a=r()*6.283, t=Math.sqrt(r()), u=Math.cos(a)*t, v=Math.sin(a)*t;
          const shade=clamp(lit-v*14+u*6+13*r(),11,68);
          g.fillStyle='hsl('+(78+24*r())+', '+(21+r()*25)+'%, '+shade+'%)';
          g.beginPath();g.ellipse(x+u*rx,y+v*ry,1+r()*4,1+r()*2,r()*3,0,6.29);g.fill();
        }
      }
      g.lineCap='round';
      if(kind==='palm'){
        for(let i=0;i<90;i++){
          const t=i/90;branch(228+t*t*33,515-t*395,228+t*t*33,509-t*395,15-6*t,r()>.5?'#786148':'#615040');
        }
        for(let k=0;k<21;k++){
          const span=(k%2?1:-1)*(60+160*r()), drop=r()*176, lift=r()*80+36;
          let last=[261,117];
          for(let j=1;j<=57;j++){
            const t=j/57,x=261+span*t,y=117+drop*t*t-lift*Math.sin(2.7*t);
            branch(...last,x,y,3,'#424e26');last=[x,y];
            let f=(.2+Math.sin(t*3.14))*(18+40*r());
            branch(x,y,x+span*.08,y+f,2.3,'hsl(82,39%,'+(23+13*r())+'%)');
            branch(x,y,x+span*.1,y-f*.5,2.1,'hsl(87,39%,'+(30+18*r())+'%)');
          }
        }
      } else if(kind==='pine'){
        branch(256,514,256,48,11,'#3f392b');
        for(let k=0;k<137;k++){
          const t=k/137,y=425-t*394,sz=(1-t*.94)*(78+r()*95);
          const dx=sz*Math.sin(k*5.32),dy=30+r()*29;
          branch(256,y,256+dx,y+dy,3,'#181f14');
          for(let j=0;j<16;j++){
            const f=j/16,x=256+dx*f,b=y+dy*f*f;
            branch(x,b,x+6,b-19,2,'#2d4524');
            leaves(x,b,11+r()*9,11+11*r(),11+t*13+f*5,18);
          }
        }
      } else {
        branch(256,517,246,246,20,'#4a4037');
        const crowns=[];
        for(let k=0;k<66;k++){
          const a=k*2.4,b=Math.sqrt(r()),x=252+Math.cos(a)*b*165,y=217+Math.sin(a)*b*126;
          branch(251,358,x,y,3+r()*6,'#393929');
          crowns.push([x,y,38+30*r()]);
        }
        for(const [x,y,size] of crowns){
          for(let j=0;j<16;j++){
            const a=j*2.4,l=r()*size,dx=l*Math.cos(a),dy=l*Math.sin(a);
            leaves(x+dx,y+dy,12+21*r(),10+15*r(),12+14*(1-y/411)-dy*.136+r()*8,98);
          }
        }
      }
      g.globalCompositeOperation='source-atop';
      const grad=g.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'rgba(255,238,155,.12)');grad.addColorStop(.65,'rgba(0,18,27,.37)');grad.addColorStop(1,'rgba(0,5,13,.68)');
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      g.globalCompositeOperation='destination-over';g.fillStyle='rgba(42,62,29,.16)';g.fillRect(0,0,w,h);
    });
  }
  const trees=[];
  {
    const sp=TH.trees || {pine:.6,oak:.4,density:1}, kinds=['pine','oak','palm'].filter(k=>sp[k]);
    const r=rng(21), lists=kinds.map(()=>[]), total=kinds.reduce((sum,k)=>sum+sp[k],0);
    const wood=TH.hills==='forest'||T.id==='monzza'||T.id==='suzooka', density=sp.density??1;
    const count=Math.round((wood?3000:1650)*density);
    const town=STREET||TH.city==='dense';
    for(let n=0;n<count;n++){
      const i=Math.floor(T.n*r()),side=r()<.5?-1:1;
      const near=wood && n%3===0;
      const d=(town?5:near?7:18)+(near?21:wood?173:315)*r()**1.8;
      const [x,,z]=at(i,side*(WL(i)+d),0);
      if(inWater(x,z)||clearance(x,z)<(town?4:7))continue;
      if((d<32 && (STANDS.some(s=>Math.abs(s-i*T.ds)<98)||i*T.ds<18)))continue;
      if(blds.some(b=>Math.abs(b[0]-x)<Math.max(b[2],b[3])*.7&&Math.abs(b[1]-z)<Math.max(b[2],b[3])*.7))continue;
      let pick=r()*total,v=0;
      while(v<kinds.length-1 && (pick-=sp[kinds[v]])>0)v++;
      const size=(.7+r()*.86)*(wood?1.24:1);
      lists[v].push([x,z,size,r()*3.14,r()]);
    }
    lists.forEach((list,v)=>{
      if(!list.length)return;
      const kind=kinds[v],width=kind==='oak'?12:10,h=kind==='pine'?14:11;
      const geo=merge([0,Math.PI/3,Math.PI*2/3].map(a=>put(new THREE.PlaneGeometry(width,h),0,h*.5-.09,0,0,a)));
      const map=foliage(kind,538+v);
      map.anisotropy=1;
      const mat=new THREE.MeshBasicMaterial({map,alphaTest:.57,side:THREE.DoubleSide});
      const im=new THREE.InstancedMesh(geo,mat,list.length);
      list.forEach(([x,z,size,yaw,k],n)=>{
        _m4.compose(_p.set(x,0,z),_q.setFromEuler(_e.set(0,yaw,0)),_s.set(size,size*(.8+k*.45),size));
        im.setMatrixAt(n,_m4);
        const col=new THREE.Color(.55+.57*k,.68+.42*k,.72+.36*(1-k));
        if(NIGHT)col.multiplyScalar(.095);else if(DUSK)col.multiply(new THREE.Color(.62,.38,.32));
        im.setColorAt(n,col);
      });
      im.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:.6,side:THREE.DoubleSide});
      im.userData.max=list.length;
      scene.add(im);trees.push(im);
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
    // Light housings face inwards. Instanced camera-facing quads model the glow
    // without a full-screen bloom pass or one realtime light per pole.
    const pole=merge([put(new THREE.CylinderGeometry(.107,.224,13.8,7),0,6.9,0),
      put(new THREE.BoxGeometry(.22,.18,4.7),0,13.73,-2.19),put(new THREE.BoxGeometry(.14,.14,3.37),0,12.83,-1.45,.52),
      put(new THREE.BoxGeometry(1.04,.35,3.9),0,13.58,-2.68)]);
    const head=merge(Array.from({length:6},(_,k)=>put(new THREE.BoxGeometry(1.075,.14,.546),0,13.36,-1.11-.633*k)));
    const pts=[];
    for(let i=0;i<T.n;i+=16)for(const sg of [1,-1])if(!onApron(i,sg))pts.push([i,sg]);
    const pm=new THREE.InstancedMesh(pole,standsMetal,pts.length),hm=new THREE.InstancedMesh(head,glow(NIGHT?0xf4fcff:0xffedd5),pts.length);
    const haloM=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{tint:{value:NIGHT?new THREE.Color(.58,.79,1):new THREE.Color(.96,.65,.36)},gain:{value:NIGHT?1:.48}},
      vertexShader:`varying vec2 point;varying float fade;
      void main(){point=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        fade=1.-smoothstep(85.,425.,-p.z);
        p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform vec3 tint;uniform float gain;varying vec2 point;varying float fade;
      void main(){float r=length(point);
        float a=.6*exp(-7.*r)+.16*exp(-3.*r)+.52*exp(-abs(point.y)*64.-abs(point.x)*5.);
        gl_FragColor=vec4(tint,a*gain*fade*(1.-smoothstep(.66,1.,r)));}`});
    const flare=new THREE.InstancedMesh(new THREE.PlaneGeometry(21,14),haloM,pts.length);
    pts.forEach(([i,sg],n)=>{
      const p=at(i,sg*(WL(i)+2),0);
      _m4.compose(_p.set(...p),_q.setFromEuler(_e.set(0,Math.atan2(T.fx[i],T.fz[i])+sg*Math.PI/2,0)),_s.set(1,1,1));
      pm.setMatrixAt(n,_m4);hm.setMatrixAt(n,_m4);
      flare.setMatrixAt(n,_m4.multiply(new THREE.Matrix4().makeTranslation(0,13.25,-2.72)));
    });
    scene.add(pm,hm,flare);
    cullInstances(pm, 15); cullInstances(hm, 15); cullInstances(flare, 14);
  }
  // Long, thin rails and fence panels otherwise span the entire circuit. Share
  // vertex buffers across sections and let Three cull them without re-uploading.
  for (const mesh of fence.children.slice()) {
    if (mesh.isInstancedMesh) continue;
    const src = mesh.geometry, pos = src.attributes.position;
    const chunk = 6 * 2 * (mesh.material.transparent ? 144 : 432);
    for (let i = 0; i < pos.count; i += chunk) {
      const count = Math.min(chunk, pos.count - i), geo = new THREE.BufferGeometry();
      for (const key in src.attributes) geo.setAttribute(key, src.attributes[key]);
      geo.setDrawRange(i, count);
      const box = new THREE.Box3();
      for (let j = i; j < i + count; j++) box.expandByPoint(_p.fromBufferAttribute(pos,j));
      geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      fence.add(new THREE.Mesh(geo, mesh.material));
    }
    fence.remove(mesh);
  }
  // Everything built so far except the sky and sunlight is fixed in world space.
  // Do this before adding moving cars, debris and effects.
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (o !== sky && o !== sun && o !== sun.target) o.matrixAutoUpdate = false;
  });
  let appliedQuality = null;
  const applyQuality = () => {
    applyPR(); redraw = true;
    if (appliedQuality === Q) return;
    appliedQuality = Q;
    setShadow(); fence.visible = Q.fence; if (HALL) HALL.detail(Q !== QUAL.low); crowds.forEach(c => c.visible = Q.crowd);
    trees.forEach(t => { t.count = Math.min(t.userData.max, Math.round(t.userData.max * Q.trees / QUAL.high.trees)); t.castShadow = Q !== QUAL.low; });
  };
  // Observe real frame intervals, independent of the physics catch-up cap.
  // One dropped frame shouldn't lower quality. Recovery deliberately takes
  // much longer than a downshift, so a borderline system won't oscillate.
  function adaptQuality(elapsed) {
    if (!S.gfxAuto || elapsed <= 0) return;
    if (perf.warmup > 0) { perf.warmup -= Math.min(elapsed,.1); return; }
    perf.seconds += Math.min(.08,elapsed); perf.frames++;
    if (perf.seconds < 2) return;
    const average = perf.seconds / perf.frames;
    perf.frames = perf.seconds = 0;
    // judged against the frame limit's target (16.7 ms at 60, 33 ms at 30; 60 Hz when the limit is off)
    const target = 1 / (S.fps > 0 ? S.fps : 60);
    perf.stable = average < target * 1.05 ? perf.stable + 1 : 0;
    const delta = average > target * 1.17 ? 1 : perf.stable >= 6 ? -1 : 0;
    const next = clamp(perf.level + delta, 0, scales.length-1);
    if (next === perf.level) return;
    perf.level = next;
    // Keep the same models and textures. Only use the low shadow and scenery
    // preset if two resolution reductions were insufficient.
    Q = next >= 3 ? QUAL.low : QUAL.medium;
    applyQuality(); resetSample();
  }
  // ---------- car materials ----------
  await progress(0.74, 'Painting the cars');
  const carbonMap = pix(256,256,(x,y,i,p)=>{
    const a=x+y, b=x-y+256, warp=((a>>3)+(b>>3))%4<2;
    const fiber=warp?a:b;
    const v=22+6*Math.sin(fiber*.785)+4*(fiber%2)+(warp?6:0);
    p[0]=v; p[1]=v+2; p[2]=v+6;
  });
  carbonMap.repeat.set(5,5);
  // Longitudinal graining on the slicks, with polished shoulders and fine rubber pickup.
  const tread = pix(512,256,(x,y,i,p)=>{
    const d=Math.abs(y/255-.5)*2;
    const grain=(hAg[i]-.5)*28+(hFi[i]-.5)*16+(hFi[(x>>5)+512*y]-.5)*13;
    const v=47+grain+4*Math.sin(y*1.45)-14*d**4-6*(y===49||y===209);
    p[0]=v;p[1]=v+1;p[2]=v+3;
  });
  const wheelFace = colour => draw(512,512,(ctx,w)=>{
    const r=rng(88);
    ctx.translate(w/2,w/2);
    const ring=(rad,width,color)=>{
      ctx.beginPath();ctx.arc(0,0,rad,0,Math.PI*2);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    };
    ring(128,260,'#26272a');
    for(let i=0;i<190;i++)ring(147+r()*108,r()*1.5,'rgba(0,0,0,.09)');
    ring(239,3,'#121417');ring(235,2,'#45474a');ring(225,7,colour);ring(181,2,colour);
    ring(174,5,'#111216');ring(165,5,'#53565d');ring(158,8,'#1a1b1c');
    function arcLabel(label,mid,rad,size,inc,color) {
      ctx.font='italic 900 '+size+'px Arial,sans-serif';ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='center';
      [...label].forEach((ch,i)=>{ctx.save();ctx.rotate(mid+(i-(label.length-1)/2)*inc);ctx.fillText(ch,0,-rad);ctx.restore();});
    }
    for(const theta of [0,Math.PI]){
      arcLabel('TALON',theta,204,36,.134,colour);
      arcLabel('S L I C K',theta+1.24,204,14,.052,'#b4b3b1');
      arcLabel('325/705 R18',theta-1.09,202,11,.034,'#909191');
      for(let j=0;j<7;j++){ctx.save();ctx.rotate(theta+.53+j*.032);ctx.fillStyle=colour;ctx.fillRect(-1,-216,3,21);ctx.restore();}
    }
    for(let i=0;i<25;i++){ctx.rotate(Math.PI*2/25);ctx.fillStyle='#101116';ctx.fillRect(-8,-155,16,108);}
    ring(58,7,'#747984'); ring(46,9,'#101218'); ring(104,2,'#373a40');
    ring(160,4,'#9b9ea4');ring(164,2,'#454851');ring(33,9,'#bbbec5');ring(24,5,'#626978');
    for(let i=0;i<10;i++){ctx.rotate(Math.PI/5);ctx.fillStyle='#b5bac9';ctx.fillRect(-2,-47,4,6);}
    ring(18,5,'#161923'); ring(12,3,'#888f98');
  });
  const sidewalls = {};
  for(const k of Object.keys(SIM.COMPOUNDS)) sidewalls[k]=std({map:wheelFace(SIM.COMPOUNDS[k].colour),roughness:.71,envMapIntensity:.43});
  const MC = {
    carbon:std({map:carbonMap,roughness:.44,metalness:.34,envMapIntensity:.48}),
    dark:std({color:L(0x0b0e14),roughness:.86,envMapIntensity:.09}),
    metal:std({color:L(0x888f98),roughness:.31,metalness:.86}),
    glass:std({color:L(0xcfe7ff),roughness:.055,metalness:.95,envMapIntensity:1.15}),
    visor:std({color:L(0x314057),roughness:.105,metalness:.88,envMapIntensity:1.4}),
    tyre:std({map:tread,roughness:.58,metalness:.08,envMapIntensity:.61}),
    side:sidewalls.S,
    shadow:new THREE.MeshBasicMaterial({map:shadowT,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1}),
    lens:new THREE.MeshBasicMaterial({map:softDot,color:0xff2010,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false})
  };
  // Six texture references per car. A team's cars share the paint sheet, its finish and the wing maps when their sponsor
  // contracts match. The finish sheet holds roughness and metalness, so chrome, satin and bare carbon sit on one material.
  const teamMaps = new Map(), liveryMaps = new Set();
  function livery(c,num){
    const art=LIVERIES, team=c.team;
    const l=art.resolve(team.id, {...team.sponsors,...c.sponsors}), look=art.lookOf(l).wing;
    let shared=teamMaps.get(l.key);
    if(!shared){
      const k=Q===QUAL.low&&!c.player ? .5 : 1;
      shared={
        skin:draw(art.sheet.w*k,art.sheet.h*k,g=>art.skin(g,l,false)),
        finish:draw(512,256,g=>art.skin(g,l,true),false),
        wing:draw(1024,256,g=>art.wings(g,l))
      };
      teamMaps.set(l.key,shared);
    }
    const {skin,finish,wing}=shared;
    // The player's halo is inches from the camera. Give its existing atlas
    // more pixels without allocating bigger maps for the rest of the field.
    const detail=c.player && Q!==QUAL.low ? 2 : 1;
    const end=draw(512*detail,256*detail,g=>{
      g.scale(detail,detail);art.smallParts(g,l,num);
    });
    const helm=draw(512,256,g=>art.helmet(g,l,num,c.player)), digits=draw(256,256,g=>art.number(g,l,num));
    const maps=[skin,finish,wing,end,helm,digits];
    for(const t of maps){
      t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
      liveryMaps.add(t);
    }
    const paint=(map,props={})=>std({map,roughness:.25,metalness:.16,envMapIntensity:.8,...props});
    return {skin:paint(skin,{roughnessMap:finish,metalnessMap:finish,roughness:1,metalness:1,envMapIntensity:1}),
      wing:paint(wing,{emissiveMap:wing,emissive:L(0xb6c8de),emissiveIntensity:.14,...look.finish}),end:paint(end,look.finish&&{metalness:.45,roughness:.24}),helm:paint(helm,{roughness:.16}),
      digits:paint(digits,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
      vane:paint(null,{color:L(look.vane)}),flap:paint(null,{color:L(look.field.c),roughness:look.field.r,metalness:look.field.m}),
      base:paint(null,{color:L(c.color)}),maps};
  }

  // Atlas coordinates are measured from the top-left, like Canvas2D.
  function wrapPanel(geo,width,height,project){
    const {position:p,uv}=geo.attributes;
    for(let i=0;i<p.count;i++){
      const [x,y]=project(p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i),i);
      uv.setXY(i,x/width,1-y/height);
    }
    return geo;
  }
  // Wrap bodywork onto the team's paint sheet by where it sits on the car (see `sheet` in liveries.js). Each triangle belongs
  // to the left flank, the right flank, the top of the nose or a sidepod deck, so no panel samples across a seam.
  function paintPanel(geo,kind){
    const flat=geo.index?geo.toNonIndexed():geo, p=flat.attributes.position, {w,h,px,flank,deck}=LIVERIES.sheet;
    const a=new V3(),b=new V3(),c=new V3(),e=new V3(),n=new V3();
    let left, view;
    return wrapPanel(flat,w,h,(x,y,z,u,v,i)=>{
      if(i%3===0){
        a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
        n.crossVectors(e.subVectors(b,a),c.sub(a)).normalize();c.add(a);
        left=a.x+b.x+c.x>0;
        const up=n.y>.72, back=(a.z+b.z+c.z)/3;
        view=up&&kind==='tub'&&back>.72?'nose':up&&kind==='pod'?'deck':'side';
      }
      const X=clamp((2.98-z)*100*px,1,w-1);
      if(view==='nose')return [Math.min(X,848),2*flank+106+clamp(x*100,-27.8,27.8)*px];
      if(view==='deck')return [X,2*flank+(left?0:106)+clamp((Math.abs(x)-.3)*100*deck,1,105)];
      return [X,(left?0:flank)+clamp((1.16-y)*100*px,1,flank-2)];
    });
  }
  // smooth bodywork: rounded-box cross-sections lofted along the car (u = around, v = along)
  function loft(secs, M = 22, n = 3.2) {
    if (secs[secs.length - 1].z < secs[0].z) secs = [...secs].reverse();   // rows given front to back would come out inside out
    const pos = [], uv = [], idx = [], z0 = secs[0].z, z1 = secs[secs.length - 1].z;
    secs.forEach(s => { for (let k = 0; k <= M; k++) { const t = -Math.PI / 2 + k / M * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
      pos.push((s.x || 0) + s.w / 2 * Math.sign(c) * Math.abs(c) ** (2 / n), s.y + s.h / 2 * Math.sign(sn) * Math.abs(sn) ** (2 / n), s.z); uv.push(k / M, (s.z - z0) / (z1 - z0)); } });
    for (let s = 0; s < secs.length - 1; s++) for (let k = 0; k < M; k++) { const a = s * (M + 1) + k, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const [s, dir] of [[0, -1], [secs.length - 1, 1]]) { const c = pos.length / 3, S = secs[s]; pos.push(S.x || 0, S.y, S.z); uv.push(0.5, s ? 1 : 0); for (let k = 0; k < M; k++) { const a = s * (M + 1) + k; dir > 0 ? idx.push(c, a, a + 1) : idx.push(c, a + 1, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const rod = (a, b, r) => { const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), g = new THREE.CylinderGeometry(r, r, len, 5); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
  // Cross-sections are [longitudinal station, centre height, width, height, lateral offset].
  const shell = (rows,n=24,e=3)=>loft(rows.map(([z,y,w,h,x])=>({z,y,w,h,x})),n,e);
  const B = (w,h,d,x,y,z,rx=0,ry=0,rz=0)=>put(new THREE.BoxGeometry(w,h,d),x,y,z,rx,ry,rz);
  const pipe = (path,r,n=16)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p=>new V3(...p))),n,r,8);
  // Extruded side elevations, with UVs projected independently onto each face.
  function plate(outline,x,width,bevel=.006){
    const path=new THREE.Shape(outline.map(([z,y])=>new THREE.Vector2(-z,y)));
    const g=new THREE.ExtrudeGeometry(path,{depth:width,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    g.translate(0,0,-width/2);g.rotateY(Math.PI/2);g.translate(x,0,0);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox, {uv,position:p}=g.attributes;
    for(let i=0;i<p.count;i++){
      const u=(p.getZ(i)-min.z)/(max.z-min.z);
      uv.setXY(i,g.attributes.normal.getX(i)>0?1-u:u,(p.getY(i)-min.y)/(max.y-min.y));
    }
    return g;
  }
  // Closed airfoils, with sweep, camber and dihedral varied along their span.
  function foil(a,b,y,z,chord,rise,sweep,tip) {
    const geo=shell(Array.from({length:13},(_,i)=>{
      const t=i/12, f=Math.abs(a+(b-a)*t);
      return [a+(b-a)*t,y+tip*f*f,chord,.029,-z+sweep*f*f];
    }),16,2);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const f=p.getZ(i), u=(p.getX(i)+z-sweep*f*f)/chord;
      p.setY(i,p.getY(i)+rise*u+.034*(u*u-.25));
    }
    geo.computeVertexNormals();geo.rotateY(Math.PI/2);return geo;
  }
  const WPOS = [[.8,1.95,1],[-.8,1.95,1],[.775,-1.65,0],[-.775,-1.65,0]];
  function wheelGeometry(width) {
    const w=width/2;
    const lathe=(profile,steps=48)=>{
      const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),steps);
      g.rotateZ(Math.PI/2);return g;
    };
    const rubber=lathe([[.33,-w],[.352,-w+.012],[.36,-w+.037],[.361,0],[.36,w-.037],[.352,w-.012],[.33,w]],40);
    const sides=[];
    for(const s of [-1,1]){
      // The centre lock, recessed wheel face and rim are one continuous
      // surface. Both sides sample the same compound map, including the metalwork.
      const cheek=s===1?lathe([[0,-w+.025],[.12,-w+.026],[.208,-w+.01],[.226,-w],
        [.265,-w-.008],[.303,-w-.008],[.33,-w]],32):lathe([[0,-w+.008],[.03,-w+.008],[.036,-w-.004],[.05,-w-.004],
        [.055,-w+.025],[.156,-w+.015],[.21,-w+.01],[.221,-w-.003],[.231,-w+.003],
        [.26,-w-.007],[.297,-w-.008],[.33,-w]],36);
      const {position:p,uv}=cheek.attributes;
      for(let i=0;i<p.count;i++)uv.setXY(i,.5-p.getZ(i)/.72,.5+p.getY(i)/.72);
      if(s<0)cheek.rotateY(Math.PI);
      sides.push(cheek);
    }
    return {rubber,side:merge(sides)};
  }
  // A full-face helmet pressed out of a unit sphere, so the artwork and the visor share its longitudes and latitudes: a chin
  // bar pushed forward, a flat base, a tucked nape and a lip across the back. `out` lifts the visor off the shell.
  function helmetShape(geo,out=0){
    const p=geo.attributes.position, ease=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),jaw=ease(.08,-.55,y)*Math.max(0,z),nape=ease(-.12,-.8,y)*Math.max(0,-z);
      const full=y<0?(1-Math.abs(y)**3)**(1/3)/Math.sqrt(Math.max(1e-6,1-y*y)):1;   // squarer below the brow than a ball
      let X=x*full*(.147+out)*(1-.13*jaw), Y=y*(y>0?.166:.172), Z=z*full*(.172+out)+jaw*.022+nape*.022;
      Y+=out*y; if(z<0)Z-=.008*Math.exp(-(((y+.3)/.16)**2))*ease(-.35,-.8,z);
      if(Y<-.122)Y=-.122+(Y+.122)*.34;
      p.setXYZ(i,X,Y+.865,Z-.02);
    }
    geo.computeVertexNormals();
    // the sphere's seam and poles would shade as a crease
    const n=geo.attributes.normal, w=geo.parameters.widthSegments, h=geo.parameters.heightSegments;
    if(geo.parameters.phiLength>6)for(let j=0;j<=h;j++){
      const a=j*(w+1),b=a+w,v=new THREE.Vector3(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
      n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
    }
    return geo;
  }
  // Visor pivots and chin vent: black, from the bottom edge of the helmet artwork.
  function helmetTrim(){
    const parts=[put(new THREE.BoxGeometry(.05,.012,.014),0,.77,.158,.2)];
    for(const s of [-1,1])parts.push(put(new THREE.CylinderGeometry(.017,.019,.01,14),s*.1445,.862,.012,0,0,Math.PI/2));
    for(const g of parts){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.5,.03);}
    return parts;
  }
  const CG=(()=>{
    const tubRows=[
      [-2.52,.34,.16,.17],[-2.17,.36,.28,.31],[-1.35,.375,.46,.46],[-.86,.395,.67,.56],
      [-.45,.404,.75,.61],[-.28,.342,.774,.46],[.05,.326,.775,.445],[.33,.314,.755,.458],
      [.56,.422,.724,.637],[.76,.426,.65,.645],[.92,.417,.604,.632],[1.23,.421,.51,.54],
      [1.63,.442,.408,.416],[1.97,.447,.359,.294],[2.27,.394,.32,.213],
      [2.55,.306,.278,.178],[2.83,.201,.21,.135],[2.945,.16,.158,.105],[2.98,.155,.072,.053]
    ], tub=shell(tubRows,32,3.1);
    // The race number: on the nose, read from in front, and on both sides of the fin.
    const digits=[];
    {
      const [z0,z1]=[2.075,2.205], at=z=>{
        const k=tubRows.findIndex(r=>r[0]>z), [p,q]=[tubRows[k-1],tubRows[k]], t=(z-p[0])/(q[0]-p[0]);
        return p.map((v,i)=>v+(q[i]-v)*t);
      };
      const top=shell([at(z0),at(z1)],32,3.1), {position:p}=top.attributes, keep=[];
      for(let i=0;i<top.index.count;i+=3){
        const t=[0,1,2].map(k=>top.index.getX(i+k));
        if(t.every(k=>k<66&&p.getY(k)>at(z1)[1]+.02)&&new Set(t.map(k=>p.getZ(k))).size>1)keep.push(...t);
      }
      top.setIndex(keep);
      digits.push(wrapPanel(top.toNonIndexed(),256,256,(x,y,z)=>[128+x/.26*254,1+(z-z0)/(z1-z0)*125]).translate(0,.004,0));
      const [cz,cy,w,h]=JR?[-2.02,.965,.36,.18]:[-1.80,.742,.22,.11];
      for(const s of [-1,1]){
        const g=new THREE.PlaneGeometry(w,h);g.rotateY(s*Math.PI/2);g.translate(s*.0165,cy,cz);
        digits.push(wrapPanel(g,256,256,(x,y,z)=>[128-s*(z-cz)/w*254,192-(y-cy)/h*126]));
      }
    }
    const cover=shell([
      [-2.26,.457,.144,.146],[-2.01,.466,.235,.248],[-1.59,.49,.308,.35],[-1.24,.533,.385,.468],
      [-.87,.598,.489,.626],[-.63,.654,.537,.761],[-.44,.716,.54,.849],[-.322,.815,.441,.685],
      [-.26,.946,.36,.435],[-.205,1.017,.304,.297],[-.189,1.029,.281,.264]
    ],28,2.25);
    // the junior spec chassis carry a tall shark fin that runs right back to the rear wing
    const fin=JR?plate([[-2.36,.5],[-2.33,1.06],[-1.3,1.12],[-.52,1.135],[-.43,.74],[-1.52,.48]],0,.017)
      :plate([[-2.125,.495],[-2.08,.79],[-1.04,.99],[-.49,1.115],[-.43,.74],[-1.52,.48]],0,.017);
    const carbon=[],dark=[],pods=[],paint=[],trim=[],metal=[],glass=[];
    dark.push(put(new THREE.SphereGeometry(1,24,12),0,.545,.085,0,0,0,.328,.04,.41),
      put(new THREE.CircleGeometry(1,30),0,1.03,-.187,0,0,0,.116,.103,1));
    carbon.push(B(.012,.215,.022,0,1.034,-.169), B(.048,.07,.076,0,1.176,-.294),
      B(.241,.04,.07,0,1.216,-.294), rod([0,.745,.99],[0,.887,.979],.004));
    const halo=pipe([[-.308,.755,-.36],[-.348,.938,-.16],[-.343,1.005,.112],[-.239,1.034,.355],
      [0,1.037,.456],[.239,1.034,.355],[.343,1.005,.112],[.348,.938,-.16],[.308,.755,-.36]],.028,48);
    // Unwrap the inner and outer faces separately. Cockpit lettering
    // reads left to right from the driver's seat as well as trackside.
    const hoop=halo.toNonIndexed(), hoopP=hoop.attributes.position;
    const centres=Array.from({length:49},(_,i)=>halo.parameters.path.getPointAt(i/48));
    let face=1, segment=0;
    wrapPanel(hoop,512,256,(x,y,z,u,v,i)=>{
      const centre=centres[Math.round(u*48)];
      if(i%3===0){
        const corner=new V3(), pos=new V3();
        for(let k=0;k<3;k++)pos.add(corner.fromBufferAttribute(hoopP,i+k));
        pos.multiplyScalar(1/3);
        const mid=(hoop.attributes.uv.getX(i)+hoop.attributes.uv.getX(i+1)+hoop.attributes.uv.getX(i+2))*16;
        const c=halo.parameters.path.getPointAt(mid/48);
        face=(pos.x-c.x)*c.x+(pos.z-c.z)*(c.z-.03)>0?1:-1;
        segment=Math.round((mid-24)/10);
      }
      const along=(u*48-24-segment*10)*24.5;
      if(Math.abs(segment)>1)return [259,206];
      return [384+face*along,206+segment*33-clamp((y-centre.y)*507,-14,14)];
    });
    carbon.push(plate([[.461,1.026],[.486,1.033],[.514,.996],[.674,.792],[.693,.731],[.594,.728],[.601,.794],[.465,.99]],0,.014,.003),
      shell([[.578,.745,.108,.02],[.614,.755,.092,.055],[.681,.751,.105,.048],[.756,.74,.067,.013]],12),
      B(.28,.045,.1,0,.666,.512));
    // Hide the body floor with a recessed, dark footwell and a padded scuttle.
    dark.push(shell([[-.23,.606,.494,.116],[.077,.553,.557,.088],[.298,.545,.531,.098],[.385,.562,.488,.092],[.451,.61,.453,.125],[.517,.681,.39,.104]],16,4.8));
    carbon.push(pipe([[-.247,.706,.375],[-.211,.728,.457],[0,.752,.529],[.211,.728,.457],[.247,.706,.375]],.02,18));
    metal.push(put(new THREE.CylinderGeometry(.035,.031,.131,12),0,.728,.471,Math.PI/2+.4));
    // Tapered raised diffuser tunnels and carbon strakes behind the rear axle.
    carbon.push(shell([[-2.38,.241,1.165,.035],[-2.24,.189,1.15,.04],[-1.77,.086,1.16,.047],[-1.31,.083,1.18,.05],
      [-1.19,.085,1.66,.049],[.37,.085,1.83,.052],[.83,.089,1.77,.056],[1.12,.113,1.19,.066],[1.32,.139,.49,.033]],20,7));
    for(let k=-3;k<=3;k++) carbon.push(plate([[-2.39,.229],[-1.7,.092],[-1.72,.062],[-2.36,.058]],k*.181,.012,0));
    carbon.push(shell([[-2.535,.362,.115,.238],[-2.26,.37,.237,.27],[-1.68,.363,.29,.278]],16,4));
    metal.push(put(new THREE.CylinderGeometry(.084,.1,.23,24,1,true),0,.558,-2.227,Math.PI/2),
      put(new THREE.TorusGeometry(.083,.009,6,24),0,.558,-2.344));
    dark.push(put(new THREE.CircleGeometry(.08,24),0,.558,-2.334,0,Math.PI));
    for(const s of [-1,1]){
      // The high inlet lip rolls into an undercut sidepod and a narrow coke-bottle tail.
      pods.push(shell([
        [-1.63,.335,.083,.108,.283*s],[-1.42,.362,.197,.208,.332*s],[-1.18,.371,.286,.257,.383*s],
        [-.956,.385,.343,.294,.439*s],[-.7,.424,.427,.331,.519*s],[-.388,.468,.53,.361,.584*s],
        [-.12,.504,.564,.377,.605*s],[.245,.537,.575,.372,.616*s],[.429,.556,.56,.338,.625*s],
        [.591,.57,.531,.291,.62*s],[.681,.58,.494,.234,.612*s],[.711,.599,.425,.185,.607*s]
      ],24,3.6));
      dark.push(shell([[.705,.594,.422,.159,.605*s],[.716,.592,.393,.141,.606*s]],16,3.8));
      carbon.push(B(.019,.15,.026,.587*s,.594,.722),B(.44,.018,.159,.605*s,.502,.729,-.1),
        shell([[.331,.356,.341,.154,.532*s],[.599,.418,.381,.151,.56*s],[.786,.498,.436,.035,.592*s]],16,3));
      for(let k=0;k<6;k++) carbon.push(B(.104,.008,.019,s*(.476-.006*k),.71-k*.009,.21-k*.046,-.16,-s*.18));
      paint.push(shell([[-.55,.607,.169,.253,.294*s],[-.308,.616,.187,.32,.313*s],[-.149,.605,.134,.305,.33*s],
        [.244,.587,.114,.282,.332*s],[.443,.597,.141,.266,.309*s],[.687,.58,.182,.262,.247*s]],16,3));
      dark.push(shell([[-.389,.716,.14,.176,.262*s],[-.205,.729,.109,.154,.261*s],
        [.006,.701,.102,.12,.27*s],[.275,.677,.082,.113,.254*s],[.472,.664,.086,.107,.222*s]],12,3.4));
      carbon.push(pipe([[.278*s,.734,-.33],[.298*s,.74,-.158],[.29*s,.723,.251],[.232*s,.718,.471]],.017),
        plate([[-.163,.701],[.114,.67],[.438,.695],[.451,.605],[.092,.537],[-.122,.555]],s*.232,.022,0));
      for(const z of [.055,.235,.338])metal.push(put(new THREE.CylinderGeometry(.006,.006,.012,7),s*.296,.728,z));
      // A forward mirror stalk, tension brace, recessed glass and a carbon lip.
      carbon.push(rod([.294*s,.72,.609],[.53*s,.816,.718],.011),rod([.682*s,.694,.46],[.69*s,.783,.704],.008),
        B(.214,.008,.086,.615*s,.785,.688),B(.203,.007,.058,.615*s,.85,.674));
      for(let k=0;k<3;k++) carbon.push(plate([[.43,.096],[.787,.21-k*.02],[1.08,.192-k*.02],[.909,.084]],s*(.534+.121*k),.012,0));
      carbon.push(plate([[-1.185,.103],[-1.144,.139],[-.078,.116],[.727,.193],[.746,.109]],.873*s,.019));
      trim.push(wrapPanel(shell([[.658,.819,.218,.074,.615*s],[.704,.817,.228,.08,.615*s],[.785,.818,.174,.041,.611*s]],12,3.6),512,256,(x,y,z)=>[384+clamp((x-s*.615)*1090,-124,124),clamp(141-(y-.819)*344,128,154)]));
      dark.push(B(.204,.062,.01,.615*s,.819,.654));
      glass.push(wrapPanel(put(new THREE.PlaneGeometry(.193,.05),.615*s,.82,.648,0,Math.PI),
        512,64,(x,y,z,u,v)=>[(s>0?0:256)+1+u*254,1+(1-v)*62]));
    }
    for(const [x,z,f] of WPOS){
      const s=Math.sign(x),inX=f?.142:.123,hubX=s*.69;
      for(const [h,outer] of [[.261,.256],[.512,.459]]){
        for(const dir of [-1,1]){
          const wishbone=rod([inX*s,h,z+dir*(f?.391:.42)],[hubX,outer,z+.034*dir],.029);
          // Compress the round section into a blade without moving its pivots.
          const pos=wishbone.attributes.position;
          for(let v=0;v<pos.count;v++){
            const y=h+(outer-h)*(pos.getX(v)-inX*s)/(hubX-inX*s);
            pos.setY(v,y+(pos.getY(v)-y)*.38);
          }
          wishbone.computeVertexNormals();carbon.push(wishbone);
        }
      }
      carbon.push(rod([.17*s,f?.56:.565,z-.164],[hubX,.265,z],.017),rod([.155*s,.391,z+.265],[hubX,.366,z+.133],.013));
      dark.push(put(new THREE.CylinderGeometry(.151,.16,.102,16),s*.585,.359,z,0,0,Math.PI/2));
    }
    const fw=[1,-1].map(s=>{
      const end=plate([[-.355,-.032],[-.353,.21],[-.274,.281],[-.145,.253],[.286,.063],[.31,-.028]],s*.942,.014);
      const main=foil(Math.min(0,s*.948),Math.max(0,s*.948),.03,.168,.31,.061,.112,.011);
      const vane=foil(Math.min(0,s*.935),Math.max(0,s*.935),.091,-.028,.17,.067,.093,.047);
      const flap=foil(Math.min(s*.923,s*.108),Math.max(s*.923,s*.108),.152,-.145,.145,.077,.101,.071);
      wrapPanel(end,512,256,(x,y,z,u,v)=>[260+u*248,3+(1-v)*118]);
      wrapPanel(flap,1024,256,(x,y,z)=>{
        const across=(x-(s<0?-.923:.108))/.815;
        return [(s<0?0:512)+5+across*502,210+(z+.145+.101*x*x)*547];
      });
      return {carbon:merge([main,B(.112,.021,.588,s*.942,-.032,-.021),B(.012,.159,.15,s*.73,.08,-.124,.32)]),
        paint:vane,end,flap};
    });
    const rearCarbon=[foil(-.572,.572,.868,.031,.344,.113,0,.192),foil(-.51,.51,.511,.237,.176,.063,0,.155)];
    const plates=[];
    for(const s of [-1,1]){
      plates.push(plate([[-.255,.753],[-.247,1.134],[-.212,1.16],[.16,1.16],[.294,1.014],[.303,.624],[.123,.568],[-.029,.615]],s*.57,.017));
      rearCarbon.push(plate([[.218,.427],[.079,.429],[-.019,.796],[-.139,.905],[.168,.893],[.14,.808]],s*.107,.024));
    }
    // Hinge the secondary element about its lower edge, retaining the sponsor UVs.
    const flap=put(new THREE.PlaneGeometry(1.107,.208),0,.104,-.019,0,Math.PI);
    wrapPanel(flap,1024,256,(x,y,z,u,v)=>[u*1024,3+(1-v)*159]);
    for(const plate of plates)wrapPanel(plate,512,256,(x,y,z,u,v)=>[2+252*u,2+252*(1-v)]);
    const light=[], leds=[];
    for(let k=-1;k<=1;k++)for(let j=-3;j<=3;j++)light.push(B(.022,.019,.01,k*.031,.361+j*.026,-2.544));
    for(const s of [-1,1])for(let k=0;k<9;k++)leds.push(B(.017,.017,.015,s*.569,.838+k*.029,-.255));
    return {skin:merge([paintPanel(tub,'tub'),paintPanel(merge([cover,fin,...paint]),'side'),paintPanel(merge(pods),'pod')]),digits:merge(digits),trim:merge([...trim,hoop]),glass:merge(glass),metal:merge(metal),
      carbon:merge(carbon),dark:merge(dark),fw,rw:{carbon:merge(rearCarbon),plates:merge(plates),flap,
        back:B(1.107,.207,.035,0,.104,0),leds:merge(leds)},light:merge(light),front:wheelGeometry(.345),rear:wheelGeometry(.422),
      helmet:merge([helmetShape(new THREE.SphereGeometry(1,32,22)),...helmetTrim()]),
      visor:helmetShape(new THREE.SphereGeometry(1,20,6,.36,Math.PI-.72,1.205,.6),.0045),
      shadow:new THREE.PlaneGeometry(3.5,7),flare:put(new THREE.PlaneGeometry(.58,.58),0,.36,-2.573,0,Math.PI)};
  })();
  // One shared silhouette per material beyond the close camera range.
  const farCar=(()=>{
    const chassis=shell([[-2.48,.36,.177,.25],[-1.23,.408,.553,.454],[-.31,.45,.787,.583],
      [.64,.455,.685,.55],[1.84,.398,.394,.336],[2.958,.173,.162,.116]],8);
    const painted=[chassis,shell([[-2.14,.56,.104,.19],[-.39,.763,.381,.791],[-.18,.94,.31,.388]],8)];
    const dark=[B(1.72,.08,2.09,0,.091,-.166),B(1.92,.09,.405,0,.129,2.751),B(1.14,.221,.19,0,1.022,-2.52),
      B(.18,.621,.18,0,.624,-2.287),B(1.56,.075,.071,0,.345,-1.65),B(1.56,.071,.071,0,.352,1.95)];
    for(const s of [1,-1]){
      painted.push(shell([[-1.4,.31,.191,.245,s*.352],[-.268,.492,.535,.376,s*.587],[.693,.57,.504,.252,s*.6]],8));
      painted.push(B(.035,.52,.48,s*.57,.873,-2.419));
    }
    for(const [x,z,f] of WPOS) dark.push(put(new THREE.CylinderGeometry(.36,.36,f?.346:.42,12),x,.36,z,0,0,Math.PI/2));
    return {body:merge(painted),carbon:merge(dark)};
  })();
/*COCKPIT*/
  // Opponent shadow silhouettes share one geometry. Their normal pass writes
  // neither colour nor depth. The shadow pass uses Three's regular depth material.
  const shadowBody = merge([farCar.body, farCar.carbon]);
  const shadowOnly = new THREE.MeshBasicMaterial({colorWrite:false, depthWrite:false});
  class CarGroup extends THREE.Group {
    updateMatrixWorld(force) {
      // Three otherwise updates every hidden wheel and wing at both detail levels.
      if (this.visible) super.updateMatrixWorld(force);
    }
  }
/*KART_MODEL*/
  if (HALL) HALL.pits(farKart); else if (KART) kartPaddock();
  function carMesh(c,num) {
    if (KART) return kartMesh(c,num);
    const g=new CarGroup(), detail=new CarGroup(), b=new THREE.Group(), distant=new CarGroup(),lv=livery(c,num);
    const mk=(geo,mat,par=b,cast=true)=>{
      const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;par.add(m);return m;
    };
    detail.add(b);g.add(detail,distant);
    mk(farCar.body,lv.base,distant);mk(farCar.carbon,MC.dark,distant);
    mk(CG.skin,lv.skin);mk(CG.digits,lv.digits,b,false);mk(CG.trim,lv.end);
    mk(CG.carbon,MC.carbon);mk(CG.metal,MC.metal,b,false);mk(CG.dark,MC.dark);
    const mirrors=mk(CG.glass,MC.glass,b,false);
    const head=new THREE.Group();b.add(head);
    mk(CG.helmet,lv.helm,head);mk(CG.visor,MC.visor,head,false);
    const wheel=new THREE.Group();wheel.position.set(0,.729,.405);wheel.rotation.x=.427;b.add(wheel);
    const controls=makeControls(c,wheel,b,mk,mirrors);
    const lightM=new THREE.MeshBasicMaterial({color:0x800b08,toneMapped:false});
    mk(CG.light,lightM,b,false);
    const flare=mk(CG.flare,MC.lens,b,false);
    const parts={}, flaps=[];
    ['fwL','fwR'].forEach((key,k)=>{
      const p=parts[key]=new THREE.Group(),fw=CG.fw[k];
      p.position.set(0,.11,2.66);b.add(p);
      mk(fw.carbon,MC.carbon,p);mk(fw.paint,lv.vane,p);mk(fw.end,lv.end,p);
      flaps.push(mk(fw.flap,lv.wing,p));
    });
    const wing=parts.rw=new THREE.Group(), hinge=new THREE.Group();
    wing.position.set(0,0,-2.35);b.add(wing);
    mk(CG.rw.carbon,MC.carbon,wing);mk(CG.rw.plates,lv.end,wing);if(!JR)mk(CG.rw.leds,lightM,wing,false);
    hinge.position.set(0,.946,-.098);wing.add(hinge);
    mk(CG.rw.back,lv.flap,hinge);mk(CG.rw.flap,lv.wing,hinge,false);
    const wheels=[],pivots=[];
    WPOS.forEach(([x,z,f])=>{
      const pv=new THREE.Group(),w=new THREE.Group(),geo=f?CG.front:CG.rear;
      pv.position.set(x,.36,z);detail.add(pv);pv.add(w);
      mk(geo.rubber,MC.tyre,w);mk(geo.side,MC.side,w).rotation.y=x>0?Math.PI:0;
      wheels.push(w);pivots.push(pv);
    });
    const sh=mk(CG.shadow,MC.shadow,g,false);
    sh.rotation.x=-Math.PI/2;sh.position.y=.042;sh.receiveShadow=false;
    const casters = [];
    detail.traverse(o => { if (o.castShadow) casters.push(o); });
    const proxy = mk(shadowBody,shadowOnly,g);
    proxy.visible = proxy.receiveShadow = false;
    scene.add(g);
    return {g,b,proxy,casters,prepared:0,wheels,pivots,parts,lightM,lv,flare,hinge,flaps,head,wheel,controls,distant,detail,sh};
  }
  let meshes = new Map();
  function setCars(R) {
    studioRig.clear();
    for (const m of meshes.values()) {
      scene.remove(m.g);
      for (const mat of Object.values(m.lv)) if (mat.isMaterial) mat.dispose();
      m.lightM.dispose();
    }
    for (const t of liveryMaps) t.dispose();
    teamMaps.clear(); liveryMaps.clear(); if (KART) kartTeamMaps.clear();
    meshes = new Map(); clearDebris();
    if (R) R.cars.forEach((c, k) => meshes.set(c, carMesh(c, c.num || [7, 11, 22, 4, 31, 16, 63, 9, 88, 27, 14, 55][k % 12])));
  }
  const carBounds = new THREE.Sphere(new V3(), 4.2);

  // Safety car. All dimensions in metres, nose along +Z. Batch static parts by finish.
  let scCar = null;
  function makeSafetyCar() {
    const car = new THREE.Group(), parts = new Map(), wheels = [], lamps = [];
    car.name = 'Slipstream GT / Race Control';
    const material = (color, roughness, metalness, envMapIntensity = .7) =>
      std({color:L(color), roughness, metalness, envMapIntensity, side:THREE.DoubleSide});
    const lit = color => new THREE.MeshBasicMaterial({color:L(color), toneMapped:false, side:THREE.DoubleSide});
    const body = material(0xdf1029,.23,.38,.77), glass = material(0x122030,.125,.59,.51),
      trim = material(0x151923,.38,.48), black = material(0x080b10,.83,.04,.12),
      alloy = material(0x9ba2af,.32,.86), titanium = material(0x444955,.26,.78),
      white = lit(0xe9faff), red = lit(0xff213c), amber = lit(0xffb018), off = lit(0x572415);
    const addPart = (m,geo) => {
      if (!parts.has(m)) parts.set(m,[]);
      parts.get(m).push(geo);
    };
    // Narrow trim only needs a four-sided cross-section.
    const bead=(path,r,n)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p=>new V3(...p))),n,r,4);
    const between = (a,b,t) => a + (b-a)*t;
    const sample = (a,b,n) => Array.from({length:n+1},(_,i)=>between(a,b,i/n));
    function surface(m,nu,nv,point) {
      const pos=[], uv=[], idx=[];
      for (let i=0;i<=nu;i++) for (let k=0;k<=nv;k++) {
        pos.push(...point(i/nu,k/nv,i,k)); uv.push(i/nu,k/nv);
        const a=i*(nv+1)+k,b=a+nv+1;
        if (i<nu && k<nv) idx.push(a,b,a+1,a+1,b,b+1);
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geo.setIndex(idx); geo.computeVertexNormals(); addPart(m,geo);
    }
    // Interpolate at non-uniform longitudinal stations with shared tangents.
    function profile(keys) {
      const slope=i=>{
        const a=keys[Math.max(0,i-1)], b=keys[Math.min(keys.length-1,i+1)];
        return (b[1]-a[1])/(b[0]-a[0]);
      };
      return z=>{
        let i=0; while (i+2<keys.length && keys[i+1][0]<z) i++;
        const [x,y]=keys[i], [u,v]=keys[i+1], d=u-x, t=clamp((z-x)/d,0,1);
        return between(y,v,t*t*(3-2*t))+d*t*(1-t)*((1-t)*slope(i)-t*slope(i+1));
      };
    }
    const R=-2.31, F=2.35, axes=[-1.36,1.36], radius=.354;
    const width=profile([[R,.945],[-2,.996],[-1.4,1.014],[-.65,.953],[.28,.94],[.87,.968],[1.34,1.004],[1.9,.982],[F,.925]]);
    const hood=profile([[R,.875],[-2.11,.884],[-1.65,.867],[-.6,.805],[.8,.797],[1.06,.789],[1.84,.683],[F,.586]]);
    const shoulder=profile([[R,.828],[-1.86,.89],[-1.36,.916],[-.66,.829],[.32,.796],[.88,.82],[1.38,.884],[1.84,.818],[F,.62]]);
    const bend=(z,t)=>z-(z>0?.21:-.16)*t**4*clamp((Math.abs(z)-1.82)/(.01+Math.abs(z>0?F:R)-1.82),0,1);
    const crown=(z,t)=>{
      const h=hood(z), f=shoulder(z);
      return between(h,f,clamp((t-.47)/.33,0,1))-.014*t*t-.103*Math.pow(t,22)
        -.016*Math.exp(-(((t-.53)*12)**2));
    };
    const upper=(z,t,dy=0)=>[t*width(z),crown(z,Math.abs(t))+dy,bend(z,t)];
    const skin=(z,y,s,d=0)=>{
      const top=crown(z,1), cut=clamp((top-y)/(top-.155),0,1), waist=clamp(1-((Math.abs(z)/1.05)**4),0,1);
      return [s*(width(z)+d-.018*cut-.026*cut**4-waist*.04*Math.sin(Math.PI*cut)**2),y,bend(z,1)];
    };
    const arch=z=>{
      const x=Math.abs(Math.abs(z)-1.36);
      return x>.385?.153:radius+Math.sqrt(Math.max(0,.385**2-x*x));
    };
    // Include the vertical tangencies so the trimmed arches meet the sills cleanly.
    const stations=sample(R,F,43).filter(z=>Math.abs(Math.abs(z)-1.36)>.38);
    for (const axle of axes) {
      stations.push(axle-.386,axle+.386);
      for (const a of sample(-1.568,1.568,20)) stations.push(axle+.385*Math.sin(a));
    }
    stations.sort((a,b)=>a-b);
    surface(body,stations.length-1,28,(u,v,i)=>upper(stations[i],v*2-1));
    for (const s of [-1,1]) {
      surface(body,stations.length-1,4,(u,v,i)=>{
        const z=stations[i]; return skin(z,between(arch(z),crown(z,1),v),s);
      });
      surface(black,stations.length-1,1,(u,v,i)=>{
        const z=stations[i]; return skin(z,arch(z),s,-.33*v);
      });
      for (const axle of axes) {
        addPart(black,put(new THREE.CircleGeometry(.384,24),.73*s,radius,axle,0,Math.PI/2));
        const rim=sample(-1.561,1.561,20).map(a=>skin(axle+.385*Math.sin(a),radius+.385*Math.cos(a),s));
        addPart(body,bead(rim,.009,20));
      }
      addPart(trim,plate([[-.986,.146],[-.885,.217],[-.73,.22],[.85,.186],[.981,.116],[.966,.092],[-.966,.092]],s*.914,.147,0));
      addPart(body,plate([[-.95,.176],[-.62,.19],[.922,.145],[.96,.125],[-.945,.157]],s*.99,.009,0));
      for (let k=0;k<3;k++) surface(trim,5,1,(u,v)=>
        skin(-2.288+.233*u,.36+.037*k+.014*v+.018*u,s,.005));
      const door=[[-.79,.76],[-.85,.67],[-.8,.37],[-.668,.236],[.77,.221],[.857,.3],[.869,.55],[.782,.74]];
      for (let k=1;k<door.length;k++) {
        const [a,b]=door[k-1], [c,d]=door[k];
        addPart(black,bead(sample(0,1,3).map(t=>skin(between(a,c,t),between(b,d,t),s,.001)),.0038,3));
      }
      addPart(trim,plate([[-.673,.694],[-.475,.684],[-.502,.663],[-.665,.668]],s*.938,.022,0));
      for (const z of [1.13,1.225,1.32]) {
        surface(trim,6,1,(u,v)=>upper(z+v*.056+u*.04,s*(.613+.174*u),.005));
      }
      addPart(trim,bead(sample(.969,2.29,20).map(z=>upper(z,s*(.48-.05*(z-1)),.002)),.003,11));
      addPart(trim,plate([[.72,.628],[.901,.666],[.91,.37],[.842,.302]],s*.954,.032,0));
    }
    addPart(black,B(1.53,.18,4.28,0,.214,0));
    // Fascias and flush lighting follow the same curved end surface as the bonnet.
    const end=(z,x,y,d=0)=>[x,y,bend(z,x/skin(z,y,1)[0])+Math.sign(z)*d];
    for (const z of [R,F]) {
      surface(body,28,5,(u,v)=>{
        const t=u*2-1, y=between(.144,crown(z,Math.abs(t)),v);
        return [t*Math.abs(skin(z,y,1)[0]),y,bend(z,t)];
      });
      const depth=z>0?.39:.32, lip=z>0?.048:.036;
      surface(black,22,1,(u,v)=>{
        const t=u*2-1;
        return [t*(.97+.022*v),.109+v*.036,bend(z,t)+Math.sign(z)*(lip-depth*v)];
      });
      surface(black,22,1,(u,v)=>{
        const t=u*2-1;
        return [t*.97,.106+v*.054,bend(z,t)+Math.sign(z)*lip];
      });
      for (const s of [-1,1]) {
        surface(trim,1,1,(u,v)=>[s*(.97+.022*u),.108+v*.052,
          bend(z,1)+Math.sign(z)*(lip-depth*u)]);
      }
    }
    // Bilinear strips support trapezoids, swept DRLs and recessed bumper openings.
    function fascia(m,z,s,a,b,c,d,h=.008) {
      surface(m,10,2,(u,v)=>{
        const x=between(between(a[0],b[0],u),between(d[0],c[0],u),v);
        const y=between(between(a[1],b[1],u),between(d[1],c[1],u),v);
        return end(z,s*x,y,h);
      });
    }
    const line=(m,z,s,path,r,d=.015)=> {
      for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1], [c,e]=path[j];
        const length=Math.hypot(c-a,e-b), dx=r*(b-e)/length, dy=r*(c-a)/length;
        surface(m,Math.max(1,Math.ceil(Math.abs(a-c)*21)),1,(u,v)=>
          end(z,s*(between(a,c,u)+(2*v-1)*dx+(2*u-1)*dy*.7),between(b,e,u)+(2*v-1)*dy-(2*u-1)*dx*.7,d));
      }
    };
    for (const s of [-1,1]) {
      fascia(black,F,s,[0,.195],[.558,.183],[.439,.492],[0,.497]);
      line(trim,F,s,[[0,.18],[.567,.17],[.458,.49],[.426,.51],[0,.51]],.014);
      for (let k=0;k<=8;k++) {
        const x=.024+.05*k;
        line(alloy,F,s,[[x*1.17,.195],[x,.49]],.008,.017);
      }
      fascia(black,F,s,[.589,.185],[.853,.177],[.861,.429],[.542,.428],.009);
      for (let k=0;k<3;k++) {
        const y=.221+.067*k;
        line(trim,F,s,[[.595,y],[.837,y+.01]],.010,.018);
      }
      fascia(trim,F,s,[.398,.482],[.856,.437],[.889,.543],[.451,.577],.009);
      fascia(black,F,s,[.427,.492],[.835,.455],[.866,.53],[.452,.566],.014);
      line(white,F,s,[[.427,.5],[.455,.551],[.855,.52]],.011,.024);
      for (let k=0;k<3;k++) {
        const x=.52+.098*k;
        line(white,F,s,[[x,.54-x*.05],[x+.055,.536-x*.05]],.011,.024);
      }
      fascia(trim,R,s,[0,.548],[.866,.48],[.889,.701],[0,.711],.012);
      line(red,R,s,[[0,.673],[.586,.673],[.847,.647],[.795,.588],[.583,.591]],.014,.022);
      line(red,R,s,[[.636,.634],[.782,.625]],.007,.022);
      for (let k=0;k<3;k++) line(trim,R,s,[[.731,.363+k*.037],[.878,.36+k*.037]],.009,.012);
      fascia(black,R,s,[0,.149],[.895,.154],[.803,.314],[0,.363],.011);
      for (const x of [.174,.366,.769]) addPart(trim,plate([[-2.366,.122],[-2.351,.255],[-2.25,.307],[-2.07,.149]],s*x,.018,0));
      for (const x of [.493,.643]) {
        addPart(titanium,put(new THREE.CylinderGeometry(.064,.074,.15,18,1,true),s*x,.241,-2.301,Math.PI/2));
        addPart(black,put(new THREE.CircleGeometry(.065,18),s*x,.241,-2.355));
      }
    }
    addPart(black,B(1.51,.147,.259,0,.218,-2.201));
    // The window belt, glass, roof and both screens share boundaries.
    const roof=profile([[-1.79,.862],[-1.46,.984],[-1.1,1.139],[-.72,1.254],[-.32,1.283],[.015,1.268],[.18,1.231],[.593,1.011],[1.03,.785]]);
    const belt=profile([[-1.79,.816],[-1.3,.815],[-.6,.78],[.32,.744],[1.03,.758]]);
    const roofWidth=z=>.614+.064*clamp((Math.abs(z+.31)-.39)/.79,0,1);
    const win=(z,t,d=0)=>[t*roofWidth(z),roof(z)-.033*t*t+d,z];
    const side=(z,v,s,d=0)=>[s*(between(.829,roofWidth(z),v)+.022*Math.sin(v*Math.PI)+d),between(belt(z),roof(z)-.033,v),z];
    for(const [start,stop,m] of [[-1.79,-.763,glass],[-.763,.119,body],[.119,1.03,glass]]) {
      surface(m,12,8,(u,v)=>win(between(start,stop,u),2*v-1));
    }
    for (const s of [-1,1]) {
      for (const [a,b,m] of [[-1.79,-1.335,body],[-1.335,.824,glass],[.824,1.03,body]]) {
        surface(m,m===glass?19:6,4,(u,v)=>side(between(a,b,u),v,s));
      }
      surface(body,5,6,(u,v)=>side(between(-1.48,-1.25+.37*v,u),v,s,.005));
      surface(trim,3,4,(u,v)=>side(between(-.754-.082*v,-.684-.082*v,u),v,s,.005));
      addPart(body,bead(sample(-1.46,.88,35).map(z=>side(z,1,s)),.024,22));
      addPart(trim,bead(sample(-1.38,.87,25).map(z=>side(z,0,s)),.012,14));
      addPart(trim,rod([s*.772,.821,.65],[s*.986,.906,.557],.025));
      addPart(trim,shell([[.442,.916,.196,.085,s*1.017],[.53,.918,.228,.102,s*1.025],[.62,.91,.132,.063,s*1.035]],14,2.6));
      addPart(body,shell([[.455,.944,.2,.044,s*1.019],[.52,.947,.23,.058,s*1.025],[.608,.928,.135,.041,s*1.035]],16));
      addPart(alloy,B(.167,.055,.006,s*1.017,.918,.437));
      // Black roof, slim rear aerofoil, swan-neck brackets and endplates.
      addPart(trim,plate([[-2.21,.87],[-2.14,.874],[-2.015,1.059],[-2.042,1.086],[-2.175,1.066],[-2.15,1.04],[-2.116,1.032]],s*.411,.038,0));
      addPart(trim,plate([[-2.388,.994],[-2.4,1.118],[-2.103,1.062],[-2.084,1.017]],s*.887,.018,0));
    }
    surface(trim,8,8,(u,v)=>win(between(-.77,.121,u),1.88*v-.94,.006));
    addPart(trim,shell([[-2.382,1.096,1.759,.022],[-2.303,1.064,1.78,.036],[-2.17,1.046,1.778,.028],[-2.093,1.048,1.74,.014]],16,5));

    // Single decal sheet. UV orientation follows the viewer on each side of the car.
    const sheet=document.createElement('canvas'); sheet.width=1024; sheet.height=1024;
    const ctx=sheet.getContext('2d');
    const text=(str,y,size,max,colour='#ffffff')=>{
      ctx.font='italic 900 '+size+'px Arial, sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='middle';ctx.fillStyle=colour;
      ctx.fillText(str,512,y,max);
    };
    const chevron=(x,y,w,h,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);
      ctx.lineTo(x+w-h*.49,y+h);ctx.lineTo(x-h*.49,y+h);ctx.fill();
    };
    chevron(132,28,889,225,'#121823');
    chevron(81,28,36,225,'#fafbff');chevron(132,261,816,9,'#f9fcff');
    text('SAFETY CAR',158,130,790);
    text('S L I P S T R E A M    /    R A C E   C O N T R O L',65,25,653,'#f4f6ff');
    text('SAFETY CAR',415,154,982);
    text('S L I P S T R E A M',553,84,838);
    ctx.fillStyle='#0b1017';ctx.fillRect(0,640,1024,382);
    text('SAFETY CAR',812,158,908);text('R A C E   C O N T R O L',944,51,761,'#aebcd5');
    const map=new THREE.CanvasTexture(sheet); map.encoding=THREE.sRGBEncoding; map.anisotropy=aniso;
    const ink=new THREE.MeshBasicMaterial({map,alphaTest:.4,side:THREE.DoubleSide,toneMapped:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const mark=(top,bottom,nu,nv,point)=>{
      surface(ink,nu,nv,point);
      const uv=parts.get(ink).slice(-1)[0].attributes.uv;
      for (let i=0;i<uv.count;i++) uv.setY(i,1-between(bottom,top,uv.getY(i))/1024);
    };
    for (const s of [-1,1]) mark(0,300,16,7,(u,v)=>skin(s*(.719-u*1.566),.278+v*.365,s,.005));
    mark(312,504,12,6,(u,v)=>upper(1.81-.35*v,(u-.5)*.862,.007));
    mark(505,608,8,3,(u,v)=>win(.332-.16*v,(u-.5)*1.702,.006));
    mark(650,1008,6,1,(u,v)=>end(R,(.5-u)*.677,.358+.211*v,.018));
    addPart(trim,B(.354,.063,.022,0,.364,2.378));
    addPart(white,B(.114,.012,.012,0,.369,2.395,0,0,-.14));

    // Low-profile tyres with radiused shoulders. Separate hubs, swept split spokes and fixed callipers.
    const lathe=profile=>new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),28).rotateZ(-Math.PI/2);
    const wheelRubber=lathe([[.258,-.131],[.327,-.134],[radius,-.094],
      [radius,.089],[.343,.125],[.303,.144],[.26,.135]]);
    const rim=[lathe([[.26,.139],[.272,.14],[.275,.129],[.26,-.127],[.249,.114],[.26,.139]])];
    const detail=[put(new THREE.TorusGeometry(.265,.005,3,28),.14,0,0,0,Math.PI/2)];
    for (let i=0;i<10;i++) {
      const a=i*Math.PI/5;
      for (const sign of [-1,1]) {
        const spoke=plate([[-.011,.036],[-.012,.134],[sign*.047-.008,.265],[sign*.047+.01,.265],[.012,.13],[.011,.036]],.118,.034,0);
        const pos=spoke.attributes.position;
        for(let k=0;k<pos.count;k++) pos.setX(k,pos.getX(k)+.1*(pos.getY(k)-.169));
        rim.push(spoke.rotateX(a));
      }
      if (i%2===0) detail.push(put(new THREE.CylinderGeometry(.009,.009,.014,6),.139,.042*Math.sin(a),.042*Math.cos(a),0,0,Math.PI/2));
    }
    rim.push(put(new THREE.CylinderGeometry(.061,.055,.068,22),.096,0,0,0,0,Math.PI/2));
    detail.push(put(new THREE.CylinderGeometry(.026,.026,.008,20),.136,0,0,0,0,Math.PI/2));
    const wheelMetal=merge(rim), highlights=merge(detail);
    const brake=material(0x626573,.47,.79), caliper=material(0xffb221,.35,.39);
    const rubber=material(0x14161a,.7,.09,.5);
    for (const z of axes) for (const s of [-1,1]) {
      const w=new THREE.Group(), x=s*.846;
      w.position.set(x,radius,z);
      for (const [geo,m] of [[wheelRubber,rubber],[wheelMetal,titanium],[highlights,alloy]]) {
        const mesh=new THREE.Mesh(geo,m); if(s<0) mesh.rotation.y=Math.PI;
        mesh.castShadow=m===rubber;w.add(mesh);
      }
      addPart(brake,put(new THREE.CircleGeometry(.21,24),x+s*.067,radius,z,0,Math.PI/2));
      addPart(black,put(new THREE.CircleGeometry(.092,16),x+s*.077,radius,z,0,Math.PI/2));
      addPart(caliper,B(.049,.175,.077,x+s*.07,radius,z-.169));
      car.add(w); wheels.push(w);
    }
    // Twin banks alternate on the roof, in the front ducts and beside the rear plate.
    const amberCore=lit(0xffdc67);
    addPart(trim,B(1.054,.032,.193,0,1.324,-.347));
    addPart(trim,B(1.055,.019,.186,0,1.411,-.347));
    for (const s of [-1,1]) {
      addPart(trim,B(.065,.079,.135,s*.387,1.289,-.347));
      addPart(black,B(.027,.083,.187,s*.521,1.375,-.347));
      const bank=[],cores=[];
      for(let k=0;k<6;k++){
        const x=s*(.056+k*.081);
        bank.push(B(.074,.069,.171,x,1.375,-.347));
        cores.push(B(.061,.028,.179,x,1.376,-.347));
      }
      bank.push(B(.148,.035,.024,s*.694,.32,2.297,0,s*.40),B(.126,.031,.022,s*.495,.603,-2.318));
      for (const set of [bank,cores]) {
        const mesh=new THREE.Mesh(merge(set),off);
        mesh.userData.on=set===bank?amber:amberCore;
        car.add(mesh); lamps.push(mesh);
      }
    }
    for (const [m,pieces] of parts) {
      const mesh=new THREE.Mesh(merge(pieces),m);
      mesh.castShadow=m===body || m===glass || m===trim;
      mesh.receiveShadow=m===body;
      car.add(mesh);
    }
    const shadowMap=pix(128,256,(x,y,i,p)=>{
      const a=Math.abs((x/127-.5)*3.3), b=Math.abs((y/255-.5)*6.4);
      const contact=Math.exp(-(((a-.84)/.209)**2+((b-1.36)/.285)**2));
      const blur=Math.exp(-((a/1.015)**6+(b/2.27)**8));
      p[0]=3;p[1]=4;p[2]=8;p[3]=255*Math.min(.96,.91*blur+.75*contact);
    },false);
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.3,6.4),new THREE.MeshBasicMaterial({
      map:shadowMap,transparent:true,toneMapped:false,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1
    }));
    shadow.rotation.x=-Math.PI/2;shadow.position.y=.038;car.add(shadow);
    car.userData={wheels,lamps,off,radius};
    car.visible=false;scene.add(car);return car;
  }
  function updateSC(R) {
    const sc=R.fl && R.fl.sc;
    if (!sc || sc.phase==='gone') { if(scCar) scCar.visible=false; return; }
    if (!scCar) scCar=makeSafetyCar();
    const i=sc.idx, j=(i+1)%T.n, slope=(T.y[j]-T.y[(i-1+T.n)%T.n])/(2*T.ds);
    scCar.visible=true;
    scCar.position.set(sc.x,sc.y ?? T.y[i],sc.z);
    scCar.rotation.set(-Math.atan(slope),sc.h,0,'YXZ');
    const data=scCar.userData;
    for (const w of data.wheels) w.rotation.x=sc.tot/data.radius;
    const phase=sc.t%.62, pulse=phase%.31;
    data.lamps.forEach((lamp,k)=>{
      const on=sc.lights && (k<2)===(phase<.31) && (pulse<.117 || (pulse>.15 && pulse<.276));
      lamp.material=on?lamp.userData.on:data.off;
    });
  }
  // How a car stands on the road: height, and the slope it sees along and across itself. Everything that follows a car reads
  // this and not T.y[c.idx], which only changes every couple of metres and makes a camera climb a ramp in steps.
  const level={y:0,slope:0}, stand={y:0,rise:0,roll:0};
  function stance(c) {
    const g=SIM.ground(c,level), i=c.idx, sh=Math.sin(c.h), ch=Math.cos(c.h);
    stand.y=g.y;
    stand.rise=g.slope*(sh*T.fx[i]+ch*T.fz[i]);
    stand.roll=g.slope*(ch*T.fx[i]-sh*T.fz[i]);
    return stand;
  }
  const roadY=c=>SIM.ground(c,level).y;
  function updateMeshes(R, dt) {
    if (HALL) HALL.signalsFor(R);
    if (!R) return;
    updateView();
    updateSC(R);
    const now = performance.now(), blink = R.weather?.restricted ? R.clock%.41<.27 : (now % 250)<125;
    const lodK=S.gfxAuto?lodScale[perf.level]:1, range=(Q===QUAL.low?34:Q===QUAL.medium?53:80)*Math.max(1,48/cam.fov)*(KART?.6:1)*lodK;
    let warm = null, closest = (range * 1.75) ** 2;
    for (const c of R.cars) {
      const m = meshes.get(c); if (!m) continue;
      if (c.gone) { m.g.visible = false; continue; }
      const D = c.dmg, w = D.off, low = w[0] || w[1] || w[2] || w[3];
      const intact = !low && !D.lost.fwL && !D.lost.fwR && !D.lost.rw;
      const on = stance(c), cy = on.y;
      carBounds.center.set(c.x,cy+.55,c.z);
      const inView = c.player || view.intersectsSphere(carBounds);
      // Off-camera cars can still cast visible shadows, particularly at dusk.
      const rel = _p.copy(carBounds.center).sub(sun.target.position);
      const inShadow = Math.abs(rel.dot(rightSun)) < Q.shR + 4 && Math.abs(rel.dot(upSun)) < Q.shR + 4;
      m.g.visible = inView || inShadow;
      if (!m.g.visible) continue;
      const dist2 = (cam.position.x-c.x)**2 + (cam.position.z-c.z)**2;
      const remote = !c.player && intact && (!inView || dist2 > (range*(m.distant.visible ? .90 : 1.05))**2);
      m.detail.visible = !remote; m.distant.visible = remote;
      // Keep full shadows on the player, damaged cars, close rivals and High.
      const proxy = !remote && !c.player && intact && Q !== QUAL.high && (dist2 > 16*16 || lodK < 1);
      if (m.proxy.visible !== proxy) {
        m.proxy.visible = proxy;
        for (const part of m.casters) part.castShadow = !proxy;
      }
      m.g.position.set(c.x,cy - (low ? .12 : 0) + (c.surf === 1 ? Math.sin(now*.08+c.id)*.006 : 0),c.z);
      const lean = -.07 * ((w[0] || w[2] ? 1 : 0) - (w[1] || w[3] ? 1 : 0));
      m.g.rotation.set(-Math.atan(on.rise),c.h,lean+Math.atan(on.roll),'YXZ');
      m.sh.visible = !low; m.sh.position.y=c.pit?.phase ? .068 : .042;
      if (remote) {
        // Spread first-use uploads over several frames before an approaching
        // car switches to its detailed model. Leave far-away liveries on CPU.
        if (inView && dist2 < closest && m.prepared < m.lv.maps.length) {
          closest = dist2; warm = m;
        }
        continue;
      }
      const onboard=race && c.player && (camMode===1||camMode===2) && !pitShot(c);
      if (m.kart) { updateKart(m, c, D, race && c.player && camMode===2); continue; }
      m.head.visible=!(onboard && camMode===2);
      poseControls(m,c,onboard);
      m.hinge.rotation.x=-.46-c.smA*(JR?.72:.93);
      if(!JR)for(const flap of m.flaps)flap.rotation.x=-c.smA*.23;
      const rubber = c.pit?.compound || 'S';
      if (m.rubber !== rubber) {
        m.rubber=rubber;
        for (const w of m.wheels) {
          w.children[1].material=sidewalls[rubber];
          w.children[0].material=rainFX.tread(rubber);
        }
      }
      m.b.rotation.z = clamp(c.ay * 0.003, -0.03, 0.03); m.b.rotation.x = clamp(-c.ax * 0.002, -0.025, 0.025);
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
      const flash=blink&&(c.water>.1 || c.u>35&&(c.in.brk>.05 || c.in.thr<.1 || c.ers.clip));
      m.flare.visible=flash;
      m.lightM.color.setHex(flash ? 0xff3929 : NIGHT ? 0xf71810 : 0x9c0910);
    }
    if (warm) renderer.initTexture(warm.lv.maps[warm.prepared++]);
  }

  // ---------- Pit service ----------
  // One set of geometry for all eleven teams. Only the closest active boxes
  // need actors. Keep the rigs between stops and race restarts.
  const crewPool = [];
  const crewKit = (() => {
    const suit=[],trim=[],jack=[];
    const sphere=new THREE.SphereGeometry(1,12,8);
    const dark=L(0x161d29).toArray(), stripe=L(0xf0f3fb).toArray();
    const oval=(x,y,z,w,h,d)=>put(sphere,x,y,z,0,0,0,w,h,d);
    const black=g=>trim.push(tint(g,dark)), white=g=>trim.push(tint(g,stripe));
    // Crouched, facing local -X. A wheel gun sits between gloved hands.
    suit.push(oval(0,.67,0,.184,.28,.246),oval(-.115,.876,0,.171,.17,.236));
    suit.push(oval(-.204,1.13,0,.176,.19,.169));
    black(oval(-.266,1.137,0,.153,.137,.173));
    trim.push(tint(oval(-.32,1.16,0,.108,.078,.164),L(0x315068).toArray()));
    white(oval(-.197,1.217,0,.167,.044,.167));
    black(oval(.047,.475,0,.18,.072,.215));
    // Back harness, contrasting shoulder yoke, helmet stripe and earpieces.
    black(B(.068,.29,.246,.136,.714,0,0,0,.23));
    white(B(.073,.055,.212,.144,.751,0,0,0,.23));
    black(oval(-.19,.993,0,.126,.05,.135));
    black(oval(-.198,1.289,0,.106,.033,.044));
    for(const s of [-1,1]) {
      black(oval(-.202,1.101,s*.155,.055,.071,.024));
      black(rod([.063,.91,s*.144],[.167,.54,s*.137],.029));
      const knee=[-.24,.22+s*.08,s*.181], hip=[.055,.49,s*.105], foot=[.204,.108,s*.19];
      suit.push(rod(hip,knee,.117),rod(knee,foot,.092));
      black(oval(...knee,.124,.11,.109)); black(oval(...foot,.19,.075,.104));
      const elbow=[-.19,.64,s*.26], hand=[-.438,.452,s*.085];
      suit.push(rod([-.09,.89,s*.197],elbow,.087),rod(elbow,hand,.078));
      white(rod([-.11,.823,s*.222],[-.122,.779,s*.233],.092));
      black(oval(...hand,.091,.076,.079));
    }
    black(rod([-.439,.462,0],[-.633,.462,0],.078));
    white(rod([-.636,.462,0],[-.73,.462,0],.032));
    jack.push(B(.29,.092,.97,0,.113,-.47),B(.65,.105,.17,0,.119,-.83),
      rod([0,.13,-.4],[0,.57,.18],.043), B(.52,.052,.056,0,.57,.18));
    for(const s of [-1,1]) jack.push(rod([.17*s,.105,-.255],[.25*s,.105,-.255],.098));
    return {suit:merge(suit), trim:merge(trim), jack:merge(jack), trimMat:std({vertexColors:true,roughness:.48}),
      shade:new THREE.CircleGeometry(.47,12), shadow:new THREE.MeshBasicMaterial({color:0x040811,transparent:true,opacity:.42,depthWrite:false})};
  })();
  function crewRig() {
    const root=new THREE.Group(), kit=crewKit, uniform=std({roughness:.55});
    const group=parent=>{const g=new THREE.Group();parent.add(g);return g;};
    const part=(parent,geo,mat)=>{const m=new THREE.Mesh(geo,mat);parent.add(m);return m;};
    function worker() {
      const base=group(root), body=group(base);
      part(body,kit.suit,uniform).castShadow=true; part(body,kit.trim,kit.trimMat);
      const sh=part(base,kit.shade,kit.shadow);sh.rotation.x=-Math.PI/2; sh.position.y=.074;
      return {base,body};
    }
    const corners=WPOS.map(([x,z,f])=>{
      const geo=f?CG.front:CG.rear, side=Math.sign(x);
      function spare(){
        const w=group(root);
        part(w,geo.rubber,MC.tyre);part(w,geo.side,MC.side).rotation.y=x>0?Math.PI:0;
        return w;
      }
      return {x,z,side,off:worker(),on:worker(),used:spare(),fresh:spare()};
    });
    const jacks=[1,-1].map(s=>{
      const op=worker(), tool=part(root,kit.jack,MC.metal);
      tool.rotation.y=s===1?0:Math.PI;
      op.base.rotation.y=-s*Math.PI/2;
      return {s,op,tool};
    });
    const nose=group(root);
    for(const g of CG.fw) {
      part(nose,g.carbon,MC.carbon);part(nose,g.paint,uniform);
      part(nose,g.end,uniform);part(nose,g.flap,uniform);
    }
    scene.add(root);
    return {root,uniform,corners,jacks,nose,changer:worker()};
  }
  const ease = x => {x=clamp(x,0,1);return x*x*(3-2*x);};
  function serviceAnimation(rig,c,m) {
    const p=c.pit, side=T.pit.side, t=p.phase==='service'?p.elapsed:0;
    const work=p.phase==='service', done=p.phase==='release'||p.phase==='exit';
    const f=done?1:t/(p.tyreTime||1);
    const lift=work?ease(t/.23)*ease((p.service-t)/.25):0;
    const reach=work?ease(t/.22)*ease((p.service-t)/.4):0;
    const {root,uniform,nose,changer}=rig;
    root.visible=true;
    const i=T.w(Math.round(p.box/T.ds));
    root.position.set(...atS(p.box,side*T.pit.stall,0));
    root.rotation.y=Math.atan2(T.fx[i],T.fz[i]);
    if(rig.colour!==c.color){uniform.color.copy(L(c.color));rig.colour=c.color;}
    // Raise the chassis while the contact shadow remains on the ground.
    m.g.position.y+=lift*.124;
    m.sh.position.y=.068-lift*.124;
    for(let k=0;k<4;k++) {
      const {x,z,side:s,on,off,used,fresh}=rig.corners[k];
      const lag=(k%2)*.028, out=ease((f-.23-lag)/.21), into=ease((f-.43-lag)/(.25-lag));
      const pull=ease((f-.26-lag)/.22), push=ease((f-.41-lag)/(.25-lag));
      const retreat=.72*(1-reach);
      off.base.position.set(s*(1.7+pull*.55+retreat),.055,z-pull*.77);
      on.base.position.set(s*(2.2-push*.49+retreat+out*ease((f-.71)/.22)*.35),.055,z+.86*(1-push));
      for(const w of [off,on]) {
        w.base.rotation.y=s===1?0:Math.PI;
        w.body.rotation.z=.135*reach-.12+.027*Math.sin(t*31+k);
      }
      used.visible=f>=.23+lag;
      fresh.visible=f<.68;
      used.position.set(x+s*(out*.83+retreat),.49+out*.075,z-out*.77);
      fresh.position.set(x+s*((1-into)*.84+retreat),.49+.075*(1-into),z+.86*(1-into));
      used.children[1].material=sidewalls[(work||done)?p.old:p.compound];
      fresh.children[1].material=sidewalls[p.next];
      if (used.visible && fresh.visible) m.pivots[k].visible=false;
    }
    for (const {s,op,tool} of rig.jacks) {
      const z=s*(s===1?3.64:3.24);
      const dx=side*2.2*(1-reach);
      tool.position.set(dx,.032,z);tool.rotation.x=-s*.10*lift;
      op.base.position.set(dx,.054,z+s*.54);
      op.body.rotation.z=.18*reach;
    }
    changer.base.visible=nose.visible=work && p.change && t>=p.tyreTime;
    if (nose.visible) {
      const w=(t-p.tyreTime)/3.25, fit=ease((w-.27)/.55);
      if (w>.12) m.parts.fwL.visible=m.parts.fwR.visible=false;
      const carry=1-fit;
      nose.position.set(side*2.78*carry,.11+.124*lift+.32*carry,2.66+.63*carry);
      changer.base.rotation.y=side===1?0:Math.PI;
      changer.base.position.set(nose.position.x+side*(1.19+1.48*ease((w-.82)/.18)),.052,nose.position.z+.17);
      changer.body.rotation.z=.28*fit;
    }
  }
  function updateCrews(R) {
    for(const rig of crewPool)rig.root.visible=false;
    if(!race)return;
    let count=0;
    for (const c of R.cars) {
      const p=c.pit;
      if(!p?.phase || p.d<p.box-23 || p.d>p.box+10 || p.phase==='queue')continue;
      const m=meshes.get(c);
      if(!m.g.visible || !m.detail.visible || (!c.player && cam.position.distanceToSquared(m.g.position)>40*40))continue;
      // Reserve rig zero for the player even when the entire field pits.
      const index=c.player?0:++count;
      if(index>2)continue;
      while(crewPool.length<=index)crewPool.push(crewRig());
      serviceAnimation(crewPool[index],c,m);
    }
  }


  // ---------- debris, sparks, tyre smoke and dust ----------
  const debris = [];
  function clearDebris() { for (const d of debris) scene.remove(d.o); debris.length = 0; }
  function spawnPart(c, part) {
    const m = meshes.get(c); if (!m) return;
    const wheel = part[0] === 'w', src = wheel ? m.wheels[+part[1]] : m.parts[part];
    // nothing to throw: a kart's rear bumper is part of its body, and its two front corners share one nose
    if (!src || !src.visible) return;
    src.updateWorldMatrix(true, false);
    const o = src.clone(true); src.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.traverse(x => { x.castShadow = true; }); scene.add(o);
    if (!wheel) src.visible = false;   // drawn again by updateMeshes once it is repaired
    const sp = 0.55 + Math.random() * 0.3;
    debris.push({ o, vx: c.vx * sp + (Math.random() - 0.5) * 8, vy: 3 + Math.random() * 5, vz: c.vz * sp + (Math.random() - 0.5) * 8,
      ax: (Math.random() - 0.5) * 18, ay: (Math.random() - 0.5) * 14, az: (Math.random() - 0.5) * 18, r: !wheel ? 0.12 : KART ? KR[part[1] < 2 ? 0 : 1] : 0.36, life: 40 });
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
  sparks.frustumCulled = sparks.visible = false; scene.add(sparks); let spkI = 0;
  function emit(x, y, z, vx, vz, n) {
    sparks.visible = true;
    for (let k = 0; k < n; k++) { const i = spkI++ % SPK; spkPos[i * 3] = x; spkPos[i * 3 + 1] = y; spkPos[i * 3 + 2] = z;
      spkVel[i * 3] = vx * 0.6 + (Math.random() - 0.5) * 7; spkVel[i * 3 + 1] = 1 + Math.random() * 4; spkVel[i * 3 + 2] = vz * 0.6 + (Math.random() - 0.5) * 7; spkLife[i] = 0.25 + Math.random() * 0.45; }
  }
  function updateSparks(dt) {
    if (!sparks.visible) return;
    let active = false;
    for (let i = 0; i < SPK; i++) {
      if (spkLife[i] <= 0) { spkPos[i * 3 + 1] = -50; continue; }
      active = true; spkLife[i] -= dt; spkVel[i * 3 + 1] -= 9.81 * dt;
      spkPos[i * 3] += spkVel[i * 3] * dt; spkPos[i * 3 + 1] = Math.max(0.03, spkPos[i * 3 + 1] + spkVel[i * 3 + 1] * dt); spkPos[i * 3 + 2] += spkVel[i * 3 + 2] * dt;
    }
    sparks.visible = active;
    if (active) spkGeo.attributes.position.needsUpdate = true;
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
    const pts = new THREE.Points(g, mat); pts.frustumCulled = pts.visible = false; scene.add(pts);
    let n = 0;
    return {
      mat, spawn(x, y, z, vx, vz, s0) { pts.visible = true; const i = n++ % max; pos.set([x, y, z], i * 3); vel.set([vx + (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 1.2, vz + (Math.random() - 0.5) * 1.5], i * 3); life[i] = 1.4 + Math.random() * 1.2; age[i] = 0; size[i] = s0; },
      update(dt) {
        if (!pts.visible) return;
        let active = false;
        const f = Math.exp(-dt * 1.6);
        for (let i = 0; i < max; i++) {
          if (age[i] >= life[i]) { alpha[i] = 0; continue; }
          active = true; age[i] += dt; const t = age[i] / life[i];
          vel[i * 3] *= f; vel[i * 3 + 2] *= f; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          size[i] += dt * 2.2; alpha[i] = 0.42 * (1 - t) * Math.min(1, age[i] * 8);
        }
        pts.visible = active;
        if (active) g.attributes.position.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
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
        if (c.dmg.off[k]) { if (c.scrape[k]) { const [x, z] = WPOS[k]; emit(c.x + sh * z + ch * x, 0.08 + roadY(c), c.z + ch * z - sh * x, c.vx, c.vz, 3); } continue; }
        const [x, z] = WPOS[k], wx = c.x + sh * z + ch * x, wz = c.z + ch * z - sh * x;
        if (!(c.water>.08) && c.sl[k] > 1.35 && sp > 2 && c.surf < 2 && Math.random() < budget * Math.min(1, (c.sl[k] - 1.35) * 1.2)) smoke.spawn(wx, 0.25 + roadY(c), wz, c.vx * 0.25, c.vz * 0.25, 0.9);
        if (c.surf >= 2 && k >= 2 && sp > 4 && Math.random() < budget * 0.9) dust.spawn(wx, 0.3, wz, c.vx * 0.2, c.vz * 0.2, 1.2);
      }
      if (sp > 68 && c.surf === 1 && Math.random() < 0.5) emit(c.x - sh * 1.6, 0.05 + roadY(c), c.z - ch * 1.6, c.vx * 0.7, c.vz * 0.7, 4);
    }
  }
  function scrapeSparks() {}

  // ---------- racing line: speed-coloured chevrons ----------
  const SEG = 2, NS = Math.floor(T.n / SEG), span = Math.min(NS,110);                        // one segment every 5 m
  // A flat, tapered guide with a masked centre costs two triangles per segment.
  const segGeo = new THREE.PlaneGeometry(1.06,3.4);
  segGeo.rotateX(-Math.PI/2);
  const segA = new THREE.InstancedBufferAttribute(new Float32Array(span), 1), segP = new THREE.InstancedBufferAttribute(new Float32Array(span), 1);
  segGeo.setAttribute('ia', segA); segGeo.setAttribute('ip', segP);
  const lineMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { time: { value: 0 } },
    vertexShader: `attribute float ia;attribute float ip;varying vec3 vC;varying float vA;varying vec2 guide;uniform float time;
      void main(){
        guide=uv;vC=instanceColor;vA=ia;
        float red=clamp((instanceColor.r-instanceColor.g)*1.5,0.,1.);
        vA*=1.+red*.2*sin(time*8.-ip*.9);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`varying vec3 vC;varying float vA;varying vec2 guide;
      void main(){
        if(vA<.01)discard;
        float x=abs(guide.x-.5)*2.,y=guide.y-.175*x;
        float a=smoothstep(.0,.07,y)*(1.-smoothstep(.77,.82,y))*(1.-smoothstep(.88,1.,x));
        gl_FragColor=vec4(vC,vA*a*(.42+.37*smoothstep(.55,.61,y)));
      }` });
  // Cache the whole line once. Submit only the 550 m visible window, even when
  // that window crosses the start line. The opacity ramp is fixed in this window.
  const lineMesh = new THREE.InstancedMesh(segGeo, lineMat, span);
  const pathMatrices = new Float32Array(NS * 16);
  for (let k = 0; k < NS; k++) {
    const i = k * SEG, a = (i - 1 + T.n) % T.n, b = (i + 1) % T.n;
    const h = Math.atan2(T.Lx[b] - T.Lx[a], T.Lz[b] - T.Lz[a]);
    _m4.compose(_p.set(T.Lx[i], .06 + T.y[i], T.Lz[i]), _q.setFromEuler(_e.set(0,h,0)), _s.set(1,1,1));
    _m4.toArray(pathMatrices, k * 16);
  }
  for (let q = 0; q < span; q++) segA.setX(q,clamp((q-1.2)/1.5,0,1)*clamp((span-q)/30,0,1));
  lineMesh.frustumCulled = false; lineMesh.renderOrder = 2; lineMesh.visible = false; scene.add(lineMesh);
  let lineFrom = -1;
  const lc = new THREE.Color(), GO = new THREE.Color(0.12, 0.95, 0.38), EASE = new THREE.Color(1, 0.78, 0.06), BRAKE = new THREE.Color(1, 0.05, 0.1);
  function updateLine(pc) {
    lineMesh.visible = !!(S.line && pc && !pc.ai && !pc.out && !pc.pit?.phase);
    if (!lineMesh.visible) return;
    lineMat.uniforms.time.value = performance.now() / 1000;
    const u = Math.abs(pc.u), k0 = Math.floor(pc.idx / SEG) % NS, VP = pc.prof ? pc.prof.vp : T.vp;
    if (k0 !== lineFrom) {
      for (let q = 0; q < span; q++) {
        const k = (k0 + q) % NS;
        lineMesh.setMatrixAt(q, _m4.fromArray(pathMatrices, k * 16));
        segP.setX(q, k);
      }
      lineFrom = k0; lineMesh.instanceMatrix.needsUpdate = segP.needsUpdate = true;
    }
    for (let q = 0; q < span; q++) {
      const k = (k0 + q) % NS, tgt = pc.wetMap ? .97*Math.min(VP[k*SEG],pc.wetMap[k*SEG]||Infinity) : VP[k * SEG] * .97 * Math.sqrt(pc.pit?.grip || 1), over = u - tgt;
      // green when you can push, blending through yellow to red as you get faster than the corner allows
      if (over < -6) lc.copy(GO); else if (over < 0) lc.copy(GO).lerp(EASE, (over + 6) / 6); else lc.copy(EASE).lerp(BRAKE, Math.min(1, over / 2.5));
      lineMesh.setColorAt(q, lc);
    }
    lineMesh.instanceColor.needsUpdate = true;
  }
  await progress(0.9, 'Warming the tyres');
  // ---------- cameras ----------
  let camMode = 0, camYaw = 0, camRise = 0, snapChase = true; const look = new V3(), tmpV = new V3();
  const CAMS = KART ? ['Chase camera', 'Pole camera', 'Helmet camera', 'TV camera'] : ['Chase camera', 'T-cam', 'Cockpit camera', 'TV camera'];
  // Mount the two onboards in car space. Match the body pose used by updateMeshes
  // even on the bridge, a kerb, a broken suspension or a steep braking event.
  function pitShot(c) {
    const p=c.pit;
    return p?.phase && p.d>p.box-11 && p.d<p.box+8 && p.phase!=='queue';
  }
  const mountQ=new THREE.Quaternion(), bodyQ=new THREE.Quaternion(), mountEuler=new THREE.Euler();
  function onboardCamera(c,driver) {
    const {y,rise,roll}=stance(c);
    const w=c.dmg.off, lean=-.07*((w[0]||w[2]?1:0)-(w[1]||w[3]?1:0));
    mountQ.setFromEuler(mountEuler.set(-Math.atan(rise),c.h,lean+Math.atan(roll),'YXZ'));
    bodyQ.setFromEuler(mountEuler.set(clamp(-c.ax*.002,-.025,.025),0,clamp(c.ay*.003,-.03,.03),'XYZ'));
    // Compliance at the helmet, rigid attachment at the airbox. Use race time so
    // a stationary or paused car never vibrates. Keep the driver's eyes on the road.
    const feel=noMotion.matches?0:clamp(Math.abs(c.u)/62,0,1);
    const bump=feel*(c.surf===1?.005:c.surf>=2?.009:.00085);
    const sway=driver?clamp(c.ay*.00035*feel+c.steer*.14,-.046,.046):0;
    const dip=driver?clamp(-c.ax*.00029,-.006,.01)*feel:0;
    const t=race.t;
    cam.position.set(driver?sway:.031,driver?.937-dip:1.309,driver?.023:-.245);
    cam.position.applyQuaternion(bodyQ).applyQuaternion(mountQ);
    cam.position.x+=c.x; cam.position.z+=c.z;
    cam.position.y+=y-(w.some(Boolean)?.12:0)+Math.sin(t*67)*bump;
    if(driver) bodyQ.slerp(identityQ,.64);
    cam.quaternion.copy(mountQ).multiply(bodyQ);
    const pitch=(driver?.16:.277)+dip*.85+Math.sin(t*57)*bump*.32;
    const yaw=driver?clamp(c.r*.035,-.039,.039)*feel:0;
    cam.quaternion.multiply(bodyQ.setFromEuler(mountEuler.set(-pitch,Math.PI+yaw,0,'YXZ')));
    // Keep the wheel and front axles visible on narrower displays.
    const vfov=driver?65:66;
    return Math.min(102,2*Math.atan(Math.tan(vfov*Math.PI/360)*Math.max(1,1.55/cam.aspect))*180/Math.PI);
  }
  const identityQ=new THREE.Quaternion();

  // Broadcast cameras sit just inside the catch fence. Precompute usable ranges
  // on the actual racing line so a lens does not track across a wall at a hairpin.
  const trackLenses=[];
  function makeTrackLenses() {
    const n=Math.ceil(T.len/114), step=T.len/n;
    for(let k=0;k<n;k++) {
      const i=Math.floor((k+.5)*T.n/n), bend=T.k[i], corner=Math.abs(bend)>.003;
      const side=onApron(i,T.pit.side)?OUT:corner?-Math.sign(bend):k%2?1:-1;
      const h=corner?(k%2?3.65:5.3):[2.15,3.1,1.65,6.4][k%4];
      const p=new V3(...at(i,side*(WL(i)-.48),h));
      // For each sample back up the track, check that its sightline to the
      // camera stays inside the track corridor or clears the wall vertically.
      const reach=sg=>{
        const stride=Math.max(1,Math.round(7/T.ds));
        for(let j=stride;j*T.ds<step*1.6;j+=stride) {
          const b=T.w(i+sg*j);
          for(let m=stride;m<j;m+=stride) {
            const a=T.w(i+sg*m), f=m/j;
            if (p.y*(1-f)+(T.y[b]+.58)*f>T.y[a]+1.45) continue;
            const dx=p.x+(T.px[b]-p.x)*f-T.px[a], dz=p.z+(T.pz[b]-p.z)*f-T.pz[a];
            if(Math.abs(dx*T.lx[a]+dz*T.lz[a])>WL(a)-.65)return j*T.ds;
          }
        }
        return step*1.6;
      };
      trackLenses.push({s:i*T.ds,p,back:reach(-1),past:reach(1)});
    }
  }
  let activeLens=null,lastSubject=null;
  function broadcastCamera(c,dt) {
    if(!trackLenses.length)makeTrackLenses();
    const delta=t=>{const d=t.s-c.s;return d<-T.len/2?d+T.len:d>T.len/2?d-T.len:d;};
    const tooClose=t=>(t.p.x-c.x)**2+(t.p.z-c.z)**2<6**2;
    let lens=activeLens, cut=!lens||lastSubject!==c;
    if(!cut) {
      const d=delta(lens);
      cut=tooClose(lens) || d>lens.back || d<-Math.min(lens.past,clamp(Math.abs(c.u)*.7,24,58));
    }
    if(cut){
      let best=Infinity;
      for(const t of trackLenses) {
        const d=delta(t), blocked=Math.max(0,d-t.back,-d-t.past);
        const score=Math.abs(d-54)+blocked*12+(d<-12?70:0)+(tooClose(t)?1000:0);
        if(score<best){best=score;lens=t;}
      }
      activeLens=lens;lastSubject=c;
    }
    cam.position.copy(lens.p);
    const dx=c.x-cam.position.x, dz=c.z-cam.position.z;
    const span=Math.hypot(dx,dz), sin=Math.sin(c.h), cos=Math.cos(c.h);
    // Keep looking room in the direction of travel. Widen for a group, let
    // the car grow in frame on approach and pan through the pass.
    const cross=Math.abs(dx*cos-dz*sin)/Math.max(1,span);
    const lead=clamp(c.u*.021,-.45,1.5)*(.45+.55*cross);
    const ground=roadY(c), distance=Math.hypot(span,cam.position.y-ground-.55);
    look.set(c.x+sin*lead,ground+.57+Math.min(.29,distance*.002),c.z+cos*lead);
    cam.lookAt(look);
    let battle=false;
    if(race)for(const r of race.cars)if(r!==c&&!r.gone&&!r.out&&(r.x-c.x)**2+(r.z-c.z)**2<9**2){battle=true;break;}
    const frame=(2.45+.99*cross+(battle?.86:0)+Math.min(2.1,distance*.014))*Math.max(1,1.62/cam.aspect);
    const target=clamp(2*Math.atan(frame/distance)*180/Math.PI,2.1,83);
    return cut?target:cam.fov+(target-cam.fov)*(1-Math.exp(-dt*(target>cam.fov?23:9)));
  }
  function updateCamera(c, dt, mode) {
    if (!c) return;
    const sh = Math.sin(c.h), ch = Math.cos(c.h), {y:cy,rise} = stance(c);
    // the chase camera takes a moment to tip with the road, like a head following the horizon
    camRise = snapChase || mode!==0 ? rise : camRise+(rise-camRise)*(1-Math.exp(-dt*5));
    let fov = 62;
    const local = (f, l, y) => tmpV.set(c.x + sh * f + ch * l, y + cy + f * rise, c.z + ch * f - sh * l);
    const service=pitShot(c);
    if(mode!==3 || service)activeLens=null;
    if(race) {
      $('hud').classList.toggle('onboard',!KART&&!service&&(mode===1||mode===2));
      $('hud').classList.toggle('airbox',!KART&&!service&&mode===1);
    }
    if (service) {
      fence.visible=Q.fence;
      const a=T.pit, pit=c.pit;
      const dolly=noMotion.matches ? 0 : .75*ease(pit.elapsed/Math.max(.1,pit.service));
      cam.position.set(...atS(pit.box+6.6-dolly,a.side*(a.stall-6.5),2.43-.28*dolly));
      cam.lookAt(...atS(pit.box+.32,a.side*a.stall,.73));
      cam.fov=clamp(56/Math.min(1,cam.aspect),49,94);cam.updateProjectionMatrix();
      snapChase=true;camYaw=c.h;sunFollow(c.x,c.z);return;
    }
    if(mode!==0)snapChase=true;
    if (mode === 0) {
      let d = c.h - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * (1 - Math.exp(-dt * 5));
      const back = KART ? 3.05 : 6.08, tgt = new V3(c.x - Math.sin(camYaw) * back, (KART ? 1.28 : 2.02) + cy - camRise * back * .55, c.z - Math.cos(camYaw) * back);
      if (snapChase || cam.position.distanceToSquared(tgt)>15*15) cam.position.copy(tgt);
      snapChase=false;
      cam.position.lerp(tgt, 1 - Math.exp(-dt * 16)); look.set(c.x + sh * (KART ? 3 : 4), (KART ? 0.42 : 0.62) + cy + camRise * (KART ? 3 : 4), c.z + ch * (KART ? 3 : 4)); cam.lookAt(look);
      fov = 55 + Math.min(13, Math.abs(c.u) * (KART ? 0.3 : 0.14));
    } else if (mode === 1 || mode === 2) {
      if(KART) {
        cam.position.copy(mode===1?local(-1.05,0,1.12):local(-.2,0,.79));
        look.copy(local(20,0,mode===1?-.2:-.45)); cam.lookAt(look); fov=mode===1?70:78;
      } else fov=onboardCamera(c,mode===2);
      camYaw=c.h;
    } else if(!KART) {
      fov=broadcastCamera(c,dt);camYaw=c.h;
    } else {
      let best = tvCams[0], bd = 1e9;
      for (const t of tvCams) { let d = t.s - c.s; if (d < -T.len / 2) d += T.len; if (d > T.len / 2) d -= T.len; if (d > -55 && d < bd) { bd = d; best = t; } }
      if (HALL) best = tvCams[HALL.shot[c.idx]];
      cam.position.copy(best.p); if (!HALL) cam.position.y += 0.6; look.set(c.x, (KART ? 0.35 : 0.6) + cy, c.z); cam.lookAt(look);
      fov = clamp(2 * Math.atan((KART ? 2.6 : 5) / cam.position.distanceTo(look)) * 57.3, 4, 55); camYaw = c.h;
    }
    if (mode===0 || (KART && mode<3)) { // a little road feel: kerbs and speed shake the camera
      const tt = performance.now() * 0.001, a = (c.surf === 1 ? 0.012 : 0) + (c.surf >= 2 ? 0.02 : 0) + Math.min(0.004, Math.abs(c.u) * 0.00005);
      cam.position.y += Math.sin(tt * 47) * a; cam.rotation.z += Math.sin(tt * 31 + 1) * a * 0.4;
    }
    if (Math.abs(cam.fov - fov) > (mode===3?.002:.05)) { cam.fov = fov; cam.updateProjectionMatrix(); }
    fence.visible = Q.fence && mode !== 3;
    sunFollow(c.x, c.z);
  }

  // ---------- input ----------
  const keys = new Set(), kb = { st: 0, th: 0, br: 0 }, pad = { b: [] };
  const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  addEventListener('keydown', e => {
    if(radio.dialogOpen)return;
    if(pitMenu.open || qLoad.open || e.target.id==='dSearch' || e.target.matches?.('input[type=text],select'))return;   // typing a name is not a hotkey
    if(!race || paused){
      if(e.code==='KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey)setSound(!S.sound);
      if(!race || (e.code!=='Escape' && e.code!=='KeyP'))return;
    }
    if (block.has(e.code) && race) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (!race || !$('results').classList.contains('hidden')) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { setPause(!paused); return; }
    if (paused) return;
    const pc = race.player;
    const action=pitActions.find(a=>e.code===S.pitKeys[a]);
    if(action && !e.ctrlKey && !e.metaKey && !e.altKey){e.preventDefault();issuePit(action,'keys');return;}
    if(pc.pit?.phase && ['KeyE','KeyQ','KeyR','KeyB'].includes(e.code))return;
    if (e.code === towerKey) toggleTower();
    if (e.code === 'KeyI') {
      meter.hidden = !meter.hidden;
      meterTime = longest = meterFrames = 0;
      if (!meter.hidden) showText(meter, 'Measuring frame rate…');
    }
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
      if(!KART && press(radioPad) && radio.open())return;
      for(const a of pitActions)if(press(S.pitPad[a]))issuePit(a,'pad');
      if (press(5) && !pc.pit?.phase) pc.in.up = true;
      if (press(4) && !pc.pit?.phase) pc.in.dn = true;
      if (press(3)) { camMode = (camMode + 1) % 4; toast(CAMS[camMode]); } if (press(9)) setPause(true); if (press(2) && !pc.pit?.phase) ersMode(pc);
    }
    if(pc.pit?.phase) {kb.st=kb.br=ms.st=0;return;}
    pc.in.steer = st; pc.in.thr = th; pc.in.brk = br; pc.in.ot = has('KeyF') || (gp ? bv0(gp, 0) > 0.5 : false);
  }
  const bv0 = (gp, i) => gp.buttons[i] ? gp.buttons[i].value : 0;
  const MODE_TIP = ['saves energy: deploys only out of slow corners and superclips on the straights', 'spends what it harvests, keeping a reserve', 'spends the battery everywhere'];
  function ersMode(pc) { if (!pc || pc.ai || !SER.ers) return; pc.ers.mode = (pc.ers.mode + 1) % 3; toast(`ERS ${SIM.ERS_MODES[pc.ers.mode]} · ${MODE_TIP[pc.ers.mode]}`, 1800, pc.ers.mode === 2 ? 'var(--yel)' : pc.ers.mode === 0 ? '#38c6ff' : ''); }

  // ---------- sound: synthesised in the browser, positioned around the camera ----------
  const AU = (() => {
    let x = null, master, comp, noiseBuf, curve, frame = 0, lastGear = 0, lastSm = false, crowd, cheer = 0, menuMode = true;
    const inv = new THREE.Matrix4(), tmp = new V3();
    const A = { on: S.sound !== false, vol: (S.vol ?? 80) / 100, ctx: null };
    const gain = (v, to) => { const g = x.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const osc = (type, f, to) => { const o = x.createOscillator(); o.type = type; o.frequency.value = f; o.start(); if (to) o.connect(to); return o; };
    const filt = (type, f, q, to) => { const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
    const noise = to => { const s = x.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 1.5); if (to) s.connect(to); return s; };
    // Repeating the same target does not change an exponential envelope.
    const targets = new WeakMap();
    function set(p, v, tc = .03) {
      if (targets.get(p) === v) return;
      targets.set(p, v); p.setTargetAtTime(v, x.currentTime, tc);
    }
    const panner = to => { const p = x.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 7; p.rolloffFactor = 1.3; p.maxDistance = 600; p.connect(to); return p; };
    const place = (p, wx, wy, wz) => { tmp.set(wx, wy, wz).applyMatrix4(inv); if (p.positionX) { set(p.positionX, tmp.x, 0.02); set(p.positionY, tmp.y, 0.02); set(p.positionZ, tmp.z, 0.02); } else p.setPosition(tmp.x, tmp.y, tmp.z); return tmp.length(); };
    // one engine voice: hybrid V6 harmonics + exhaust rasp, driven hard through a soft clipper
    function engine(level, rich) {
      const out = gain(0), pan = panner(master); out.connect(pan);
      const eq = filt('peaking', 2400, 1, out); eq.gain.value = 0;
      const lp = filt('lowpass', 1500, 0.8, eq), sh = x.createWaveShaper(); sh.curve = curve; sh.oversample = '2x'; sh.connect(lp);
      const pre = gain(0.6, sh);
      // a single-cylinder two-stroke fires once a revolution: a buzzy square fundamental and a ringing expansion-chamber note
      const h = (KART ? [['square', 1, 0.42], ['sawtooth', 2, 0.3], ['sawtooth', 3, 0.16], ['triangle', 0.5, 0.14]] : [['sawtooth', 1, 0.5], ['sawtooth', 2, 0.28], ['square', 0.5, 0.2], ['triangle', 1.5, 0.12]]).map(([t, m, v]) => ({ o: osc(t, 100, gain(v, pre)), m }));
      h[1].o.detune.value = 8;
      const rbp = filt('bandpass', 800, 1.6, null), rg = gain(0, pre); noise(rbp); rbp.connect(rg);
      return { out, pan, lp, eq, pre, h, rbp, rg, level, rich, d: 0, dop: 1,
        drive(rpm, thr, dop, vol, cylinders) {
          const f = Math.max(30, rpm / 60 * (KART ? 2 : cylinders===8 ? 4 : 3)) * dop;
          for (const k of this.h) set(k.o.frequency, f * k.m, 0.015);
          set(this.rbp.frequency, f * (KART ? 4.5 : 3.2), 0.02); set(this.rg.gain, (KART ? 0.1 : 0.04) + thr * (KART ? 0.4 : 0.28), 0.03);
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
      P.rain=gain(0,dry);P.rainLp=filt('lowpass',2200,.6,P.rain);noise(P.rainLp);
      P.wind = gain(0, dry); P.windLp = filt('lowpass', 400, 0.5, P.wind); noise(P.windLp);
      P.scr = gain(0, dry); noise(filt('bandpass', 2900, 3, P.scr));
      // crowd: two broad bands of noise, louder near the grandstands and when they cheer
      crowd = gain(0, master); noise(filt('bandpass', 650, 0.7, crowd)); noise(filt('bandpass', 1700, 0.9, crowd));
    }
    function burst(dur, type, f, q, vol, at) { // short noise hit (pops, shifts, debris)
      if (!x || !A.on || x.state === 'suspended') return; const s = x.createBufferSource(), b = filt(type, f, q, null), g = gain(0, at || master), t = x.currentTime;
      s.buffer = noiseBuf; s.connect(b); b.connect(g); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
    }
    function tone(f0, f1, dur, vol, type = 'sine', at) {
      if (!x || !A.on || x.state === 'suspended') return; const o = x.createOscillator(), g = gain(0, at || master), t = x.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); o.start(t); o.stop(t + dur + 0.02);
    }
    const near = [], distances = new Float64Array(4);
    const stands = STANDS.map(s => atS(s, OUT * 30, 0));
    let audioTime = 0;
    A.quiet = () => {
      if (!x) return;
      // Fade the engine bus while retaining the menu click sounds.
      set(pv.out.gain, 0); set(crowd.gain, 0);
      for (const v of ai) { v.car = null; set(v.out.gain, 0); }
      for (const key of ['sq','kerb','grav','grass','wind','rain','scr']) set(P[key].gain, 0);
    };
    A.init = (menu) => {
      if (!A.on) return;
      if (!x) { try { build(); } catch (e) { x = null; return; } }
      if (!menu) menuMode = false;
      x.resume().catch(() => {});
    };
    A.menu = m => { menuMode = m; };
    A.update = (R, pc, dt, camMode) => {
      if (!x || !A.on || paused || resultsFinal || x.state !== 'running') return;
      audioTime += dt;
      if (audioTime < 1 / 65) return;
      dt = audioTime; audioTime = 0;
      frame++;
      set(master.gain, A.on && !paused ? 0.4 * A.vol : 0, 0.05);
      cam.updateMatrixWorld(); inv.copy(cam.matrixWorld).invert();
      // nearby opponents get the AI voices, with Doppler from their speed towards or away from the camera
      // Insert directly into four voice slots, without sorting or allocating
      // per-car arrays. Squared distances preserve nearest-first ordering.
      near.length = 0;
      for (const c of R.cars) {
        if (c === pc || c.gone) continue;
        const d = (c.x - cam.position.x)**2 + (c.z - cam.position.z)**2;
        if (d >= 170*170) continue;
        let i = near.length;
        while (i > 0 && d < distances[i-1]) {
          if (i < ai.length) { near[i] = near[i-1]; distances[i] = distances[i-1]; }
          i--;
        }
        if (i < ai.length) { near[i] = c; distances[i] = d; }
      }
      for (const v of ai) if (v.car && !near.includes(v.car)) v.car = null;
      for (const c of near) if (!ai.some(v => v.car === c)) { const v = ai.find(v => !v.car); if (v) { v.car = c; v.d = -1; } }
      for (const v of ai) {
        if (!v.car) { set(v.out.gain, 0, 0.05); continue; }
        const c = v.car, d = place(v.pan, c.x, 0.6, c.z);
        if (v.d >= 0 && dt > 0) { const vr = (d - v.d) / dt; v.dop += (clamp(343 / (343 + vr), 0.7, 1.4) - v.dop) * Math.min(1, dt * 10); } v.d = d;
        v.drive(c.rpm, c.out ? 0 : c.in.thr, v.dop, c.out ? 0 : menuMode ? 0.8 : 1,c.team.cylinders);
      }
      // crowd near the grandstands, swelling when they cheer
      let near2 = 0; for (const p of stands) { near2 = Math.max(near2, clamp(1 - Math.hypot(p[0] - cam.position.x, p[2] - cam.position.z) / 260, 0, 1)); }
      cheer = Math.max(0, cheer - dt * 0.25); set(crowd.gain, (0.025 + cheer * 0.12) * near2 + cheer * 0.03, 0.2);
      if (!pc) { for (const k of ['turbo', 'ers', 'sq', 'kerb', 'grav', 'grass', 'wind', 'rain', 'scr']) set(P[k].gain, 0, 0.05); set(pv.out.gain, 0, 0.05); return; }
      // the player's car
      const sp = Math.abs(pc.u), th = pc.out ? 0 : pc.ai ? pc.in.thr : (pc.gear === -1 && pc.auto ? pc.in.brk : pc.in.thr), onboard = camMode === 1 || camMode === 2;
      const d = place(pv.pan, pc.x, 0.6, pc.z);
      if (pv.d > 0 && dt > 0) { const vr = (d - pv.d) / dt; pv.dop += (clamp(343 / (343 + vr), 0.7, 1.4) - pv.dop) * Math.min(1, dt * 10); } pv.d = d;
      let vol = pc.out ? 0 : 1;
      if (pc.rpm > 11900 * RL && th > 0.5) vol *= frame % 2 ? 0.45 : 1;                     // rev limiter
      pv.drive(pc.rpm, th, camMode === 3 ? pv.dop : 1, vol,pc.team.cylinders);
      if (pc.gear !== lastGear) { if (lastGear && sp > 3) { burst(0.05, 'bandpass', 1300, 1.2, 0.35, pv.out); burst(0.07, 'lowpass', 180, 0.8, 0.5); set(pv.pre.gain, 0.1, 0.008); } lastGear = pc.gear; }
      if (th < 0.08 && pc.rpm > 7500 * RL && sp > 15 && Math.random() < 0.22) burst(0.03 + Math.random() * 0.04, 'bandpass', 700 + Math.random() * 900, 2, 0.2 + Math.random() * 0.25, pv.out);  // overrun pops
      set(P.tOsc.frequency, 1800 + pc.boost * 4200 * (0.5 + pc.rpm / 24000), 0.05); set(P.turbo.gain, KART ? 0 : pc.boost * th * 0.022, 0.08);
      if (pc.boost > 0.7 && th < 0.05 && P.lastTh > 0.6) burst(0.25, 'highpass', 2500, 0.7, 0.12, pv.out);   // wastegate chirp on lift
      P.lastTh = th;
      const fl = pc.ers ? pc.ers.flow : 0; set(P.ersO.frequency, 220 + sp * 24 + (fl < 0 ? 140 : 0), 0.05); set(P.ersBp.frequency, 220 + sp * 24, 0.05); set(P.ers.gain, sp > 8 ? Math.min(0.06, Math.abs(fl) / 350e3 * (fl < 0 ? 0.055 : 0.035)) : 0, 0.08);
      const slip = Math.max(pc.slipF, pc.slipR), sq = pc.surf < 2 && sp > 3 ? clamp((slip - 0.95) * 0.22, 0, 0.2) + (pc.lockF ? 0.08 : 0) : 0;
      set(P.sq.gain, sq, 0.03); set(P.sq1.frequency, 1100 + slip * 180 + (pc.lockF ? 500 : 0), 0.05); set(P.sq2.frequency, 2300 + slip * 260, 0.05);
      set(P.kerb.gain, pc.surf === 1 && sp > 4 ? 0.2 : 0, 0.02); set(P.kerbO.frequency, clamp(sp * 2.2, 25, 160), 0.02);
      set(P.grav.gain, pc.surf === 3 && sp > 2 ? 0.08 + Math.random() * 0.1 : 0, 0.02); set(P.grass.gain, pc.surf === 2 && sp > 2 ? Math.min(0.18, sp * 0.004) : 0, 0.05);
      const hiss=(pc.water||0)*clamp(sp/65,0,1);
      set(P.rain.gain,(.044*(pc.rain||0)+.095*hiss)*(onboard?1:.72),.15);
      set(P.rainLp.frequency,1850+1700*hiss,.1);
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
    A.wheelGun = tightening => {
      burst(.28,'bandpass',tightening?3400:2200,1.7,.34);
      tone(tightening?1220:460,tightening?285:1660,.24,.082,'sawtooth');
      tone(180,65,.12,.22,'triangle');
    };
    A.beep = hi => tone(hi ? 990 : 660, hi ? 990 : 660, 0.14, 0.18, 'sine');
    A.radio = () => {
      if(!A.on||!x||x.state!=='running'||paused)return;
      burst(.11,'bandpass',2650,1.5,.11);
      tone(1220,1190,.115,.063,'sine');
    };
    A.cheer = v => { cheer = Math.min(1, cheer + (v || 1)); };
    A.apply = () => { if (x && master) set(master.gain, A.on ? 0.4 * A.vol : 0, 0.03); };
    A.click = () => !A.on ? 0 : tone(1200, 900, 0.05, 0.08, 'triangle');
    A.alert = lvl => { if (lvl === 'pen') { tone(520, 520, 0.16, 0.16, 'square'); setTimeout(() => tone(390, 390, 0.22, 0.16, 'square'), 170); } else if (lvl === 'warn' || lvl === 'give') { tone(880, 880, 0.1, 0.12); setTimeout(() => tone(880, 880, 0.1, 0.12), 140); } else if (lvl === 'ok' || lvl === 'nfa') tone(660, 990, 0.18, 0.1); else tone(740, 740, 0.12, 0.08); };
    A.reset = () => { audioTime = 0; lastGear = 0; lastSm = false; };
    return A;
  })();
  addEventListener('pointerdown', () => AU.init(!race), { once: true });
  addEventListener('keydown', () => AU.init(!race), { once: true });

  // ---------- HUD ----------
  const leds = $('leds'); leds.innerHTML = '<i></i>'.repeat(15); const ledEls = [...leds.children];
  const secEls = [...$('secs').children], dmgEls = {}; ['dFL', 'dFR', 'dRW', 'dFloor', 'w0', 'w1', 'w2', 'w3'].forEach(id => dmgEls[id] = $(id));
  let toastT = 0;
  let toastPriority=0;
  function toast(msg,ms=1600,color,icon,priority=1){
    if(toastT>0 && priority<toastPriority)return;
    const t=$('toast'), bits=msg.split(' · ');
    const warn=color==='var(--yel)' || color==='var(--red)' || msg==='Wrong way';
    const glyph=icon || (warn?'warn':/Overtake|ERS|Boost|Detection/.test(msg)?'power':/lap/i.test(msg)?'time':'helmet');
    t.style.setProperty('--event',color||'var(--ice)');
    $('eventIcon').setAttribute('href','#'+glyph);
    showText($('eventName'),bits.shift());showText($('eventText'),bits.join(' · '));
    t.classList.toggle('finish',icon==='flag' && priority===5);
    t.classList.add('show');toastT=ms/1000;toastPriority=priority;
  }

  const mapC = $('mapc'), mg = mapC.getContext('2d');
  let mapF;
  { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]); }
    const sc = 320 / Math.max(x1 - x0, z1 - z0), ox = (360 - (x1 - x0) * sc) / 2, oz = (360 - (z1 - z0) * sc) / 2; mapF = (x, z) => [ox + (x - x0) * sc, oz + (z - z0) * sc]; }
  const mapPath = new Path2D(); for (let i = 0; i <= T.n; i++) { const [x, y] = mapF(T.px[i % T.n], T.pz[i % T.n]); i ? mapPath.lineTo(x, y) : mapPath.moveTo(x, y); }
  // Rasterise the stationary circuit outline once. Only the dots move.
  const mapBase = document.createElement('canvas');
  mapBase.width = mapBase.height = 360;
  {
    const mg = mapBase.getContext('2d');
    mg.lineJoin = 'round';
    mg.strokeStyle = '#555b66'; mg.lineWidth = 12; mg.stroke(mapPath); mg.strokeStyle = '#d9dce2'; mg.lineWidth = 4; mg.stroke(mapPath);
    const [sx, sy] = mapF(T.px[0], T.pz[0]); mg.fillStyle = '#e8112d'; mg.fillRect(sx - 3, sy - 9, 6, 18);
  }
  function drawMap(R) {
    mg.clearRect(0, 0, 360, 360); mg.drawImage(mapBase, 0, 0);
    weatherUI.map(R.weather);
    if (R.mode==='osq' && ghost?.visible) {
      const [x,y]=mapF(ghost.position.x,ghost.position.z);
      mg.fillStyle='#77e1ff'; mg.beginPath(); mg.arc(x,y,8,0,7); mg.fill();
      mg.strokeStyle='#102338'; mg.lineWidth=2; mg.stroke();
    }
    const F = R.fl;
    if (F && R.mode === 'race') {
      mg.lineCap = 'round'; mg.lineWidth = 9;
      for (const z of F.zones) {
        mg.strokeStyle = z.dbl ? '#ffb000' : '#ffe14a'; mg.beginPath();
        const i0 = Math.round((z.s - 180 * (KART ? .4 : 1)) / T.ds), i1 = Math.round((z.s + 40) / T.ds);
        for (let i = i0; i <= i1; i += 2) { const k = ((i % T.n) + T.n) % T.n, [x, y] = mapF(T.px[k], T.pz[k]); i === i0 ? mg.moveTo(x, y) : mg.lineTo(x, y); }
        mg.stroke();
      }
      if (F.sc && F.sc.phase !== 'gone') { const [x, y] = mapF(F.sc.x, F.sc.z); mg.fillStyle = '#ffd21a'; mg.fillRect(x - 11, y - 8, 22, 16); mg.fillStyle = '#111'; mg.font = '700 12px sans-serif'; mg.textAlign = 'center'; mg.fillText('SC', x, y + 4.5); }
      if (F.red) { mg.strokeStyle = '#e8112d'; mg.lineWidth = 10; mg.strokeRect(5, 5, 350, 350); }
    }
    for (const c of R.cars) { if (c.player || c.gone) continue; const [x, y] = mapF(c.x, c.z); mg.globalAlpha = c.out ? 0.4 : 1; mg.fillStyle = css(c.color); mg.beginPath(); mg.arc(x, y, 7, 0, 7); mg.fill(); mg.strokeStyle = '#111'; mg.lineWidth = 2; mg.stroke(); }
    mg.globalAlpha = 1;
    const p = R.player; if (p) { const [x, y] = mapF(p.x, p.z); mg.fillStyle = '#e8112d'; mg.beginPath(); mg.arc(x, y, 10, 0, 7); mg.fill(); mg.strokeStyle = '#fff'; mg.lineWidth = 3.5; mg.stroke(); }
  }
  const dcol = d => d < 0.05 ? '#e9ebef' : d < 0.35 ? '#f5c518' : d < 0.7 ? '#ff8a1f' : '#e8112d';
  function paintPart(el, d, lost) { el.style.fill = lost ? 'none' : dcol(d); el.style.stroke = lost ? '#e8112d' : 'none'; el.style.strokeDasharray = lost ? '3 2' : ''; }
  let hudT = 0, bestSec = [0, 0, 0], offT = 0, lastLights = -1, ersT = 0;
  // Preserve text nodes (including the lap delta that appears after lap one).
  function showText(el, value) {
    const str = String(value), node = el.firstChild;
    if (!str) { if (node) el.textContent = ''; }
    else if (!node) el.textContent = str;
    else if (node.data !== str) node.data = str;
  }
  function setClass(el, value) {
    if (el.className !== value) el.className = value;
  }
  const aids = $('aids').children, lightEls = [...$('lights').children];
  let prevLed = -1;
  // Virtual timing loops. Interpolate crossings every 10 m and retain
  // only one lap of timestamps. No physics work or unbounded lap histories.
  const splits=Math.ceil(T.len/10)+2, timingHistory=new WeakMap();
  function sampleTimes(R){
    for(const c of R.cars){
      if(c.out || c.gone)continue;
      const d=SIM.total(c)*.1;
      let a=timingHistory.get(c);
      if(!a){
        a={last:d,time:R.t,high:Math.floor(d),times:new Float64Array(splits),ids:new Int32Array(splits)};
        timingHistory.set(c,a);
      }
      if(d>=a.high+1 && d-a.last<6) {
        for(let j=a.high+1;j<=d;j++){
          const i=j%splits;
          a.ids[i]=j;a.times[i]=a.time+(R.t-a.time)*(j-a.last)/(d-a.last);
        }
      }
      a.last=d;a.high=Math.max(a.high,Math.floor(d));a.time=R.t;
    }
  }
  function splitGap(c,ahead){
    const a=timingHistory.get(c),b=timingHistory.get(ahead);
    if(!a||!b)return null;
    const j=Math.floor(a.last),i=j%splits;
    if(j<1||a.ids[i]!==j||b.ids[i]!==j)return null;
    return Math.max(0,a.times[i]-b.times[i]);
  }
  function interval(c,ahead){
    const value=splitGap(c,ahead);
    return value===null?'—':'+'+value.toFixed(3);
  }
  function rankRow(index,rank,c,gap) {
    const list=$('tower');
    let row=list.children[index];
    if(!row){
      row=document.createElement('li');
      row.innerHTML='<b></b><i></i><strong></strong><small class="pt"></small><span class="compound"></span><span class="g"></span>';
      list.appendChild(row);
    }
    setClass(row,!c?'gap':c.player?'me':c.out?'out':'');
    const cells=row.children;
    if(!c){row.driver=null;return;}
    if(row.driver!==c) {
      row.driver=c;
      cells[1].innerHTML=LIVERIES.crest(c.team.id);
      row.style.setProperty('--stripe',css(c.color));
      const driver=(c.name.split(' ').slice(1).join(' ')||c.name).toUpperCase();
      showText(cells[2],driver);cells[2].dataset.code=driver.slice(0,3);
    }
    const compound=c.pit?.compound;
    if(row.compound!==compound){
      row.compound=compound;
      showText(cells[4],compound||'');
      cells[4].style.setProperty('--compound',SIM.COMPOUNDS[compound]?.colour||'white');
    }
    showText(cells[0],rank);
    showText(cells[3],c.pen.time?'+'+c.pen.time+'s':'');
    showText(cells[5],c.pit?.phase?'PIT':gap);
    cells[5].classList.toggle('inLane',!!c.pit?.phase);
  }
  function showTower(R,st,me){
    const full=S.towerSize==='full',leader=S.gapMode==='leader',n=st.length;
    const racing=R.mode==='race',hud=$('hud');
    hud.classList.toggle('full',full&&racing);hud.classList.toggle('solo',!racing);
    showText($('gapLabel'),leader?'Gap to leader':'Interval');
    const rows=full?n:Math.min(n,innerHeight<500?5:7);
    const start=me<rows-2?0:Math.max(0,Math.min(me-Math.floor(rows/2)+1,n-rows+1));
    let count=0;
    if(racing)for(let i=0;i<n;i++){
      if(i>0&&i<start)continue;
      if(count>=rows+(start>1?1:0))break;
      if(i===start&&start>1)rankRow(count++,'',null,'');
      const c=st[i],ref=st[leader?0:i-1];
      let gap='—';
      if(c.out)gap='DNF';
      else if(i===0)gap=c.finished?'FIN':'Leader';
      else if(c.finished)gap='+'+Math.max(0,c.finishT+c.pen.time-ref.finishT-ref.pen.time).toFixed(3);
      else if(R.state==='run'){
        const laps=Math.floor((SIM.total(ref)-SIM.total(c))/T.len);
        gap=laps>0?'+'+laps+'L':interval(c,ref);
      }
      rankRow(count++,i+1,c,gap);
    }
    const list=$('tower');
    while(list.childElementCount>count)list.lastChild.remove();
  }

  function ersHud(pc) {
    if (NOF1) return;
    const E = pc.ers, f = E.soc / E.store, fl = E.flow;
    $('eFill').style.width = (f * 100).toFixed(1) + '%'; $('eBar').classList.toggle('low', f < 0.15);
    const ot = $('eOt');
    setClass(ot, E.otOn ? 'on' : E.boost ? 'boost' : E.otArm ? 'ready' : '');
    showText(ot, E.otOn ? 'Overtake on' : E.boost ? 'Boost' : E.otArm ? 'Overtake · F' : 'Overtake');
    if ((ersT -= 1) > 0) return; ersT = 6;
    showText($('ePct'), Math.round(f * 100) + '%'); showText($('eMJ'), (E.soc / 1e6).toFixed(1) + ' MJ'); showText($('eMode'), SIM.ERS_MODES[E.mode]);
    const ft = $('eFlowT'), kw = Math.round(Math.abs(fl) / 1000);
    setClass(ft, fl > 2000 ? 'dep' : fl < -2000 ? 'har' : '');
    showText(ft, E.start && pc.u < SIM.ERS.start ? 'MGU-K off until 50 km/h' : fl > 2000 ? `Deploy ${kw} kW` : fl < -2000 ? `${E.clip ? 'Superclip' : 'Harvest'} ${kw} kW` : 'MGU-K idle');
    const cap = SIM.ERS.harvest + (E.otLap ? SIM.ERS.otBonus : 0);
    showText($('eHarv'), `Harvested ${(E.harv / 1e6).toFixed(1)} / ${(cap / 1e6).toFixed(1)} MJ this lap`);
  }
  function hud(dt) {
    const R = race, pc = R.player, D = pc.dmg;
    if(R.mode==='race'&&R.state==='run')sampleTimes(R);
    showText($('rpm'),Math.round(pc.rpm)+' RPM');
    const kmh = Math.abs(pc.u) * 3.6;
    showText($('spd'), Math.round(kmh)); showText($('gear'), pc.gear === -1 ? 'R' : pc.hold && !pc.in.thr ? 'N' : pc.gear);
    const rf = clamp((pc.rpm - 3000 * RL) / (9000 * RL), 0, 1), tf = $('tFill'); tf.setAttribute('stroke-dasharray', `${(rf * 301.6).toFixed(1)} 400`); tf.style.stroke = pc.rpm > 11500 * RL ? '#e8112d' : pc.rpm > 10500 * RL ? '#f5c518' : '#f3f4f6';
    const lit = clamp(Math.round((pc.rpm - 9000 * RL) / (2600 * RL) * 15), 0, 15), flash = pc.rpm > 11650 * RL && (performance.now() % 160 < 80);
    const ledState = flash ? 16 : lit;
    if (ledState !== prevLed) {
      prevLed = ledState;
      ledEls.forEach((e, i) => e.style.background = flash ? '#b04dff' : i < lit ? (i < 5 ? '#2fd36b' : i < 10 ? '#e8112d' : '#b04dff') : '');
    }
    paintPart(dmgEls.dFL, D.fwL, D.lost.fwL); paintPart(dmgEls.dFR, D.fwR, D.lost.fwR); paintPart(dmgEls.dRW, D.rw, D.lost.rw); paintPart(dmgEls.dFloor, D.floor, false);
    for (let k = 0; k < 4; k++) {
      const e = dmgEls['w' + k], s = pc.sl[k];
      if (D.off[k]) { e.style.fill = 'none'; e.style.stroke = '#e8112d'; e.style.strokeDasharray = '3 2'; continue; }
      e.style.fill = s > 1.15 ? '#e8112d' : s > 0.85 ? '#f5c518' : '#59606d';
      e.style.stroke = D.susp[k] > 0.05 ? dcol(D.susp[k]) : 'none'; e.style.strokeWidth = 3; e.style.strokeDasharray = '';
    }
    setClass(aids[0], (pc.assist.abs ? 'on' : '') + (pc.absAct ? ' act' : ''));
    setClass(aids[1], (pc.assist.tc ? 'on' : '') + (pc.tcAct ? ' act' : ''));
    if (KART) {
      setClass(aids[2], pc.fairing ? 'on act' : 'on');
      showText(aids[2], pc.fairing ? 'Fairing +5 s' : pc.dmg.lost.fwL || pc.dmg.lost.fwR ? 'Fairing lost' : 'Fairing OK');
    } else if (JR) {
      setClass(aids[2], pc.sm ? 'on drs' : pc.drsZone >= 0 ? 'on act' : '');
      showText(aids[2], pc.sm ? 'DRS open' : pc.drsZone >= 0 ? 'DRS armed' : 'DRS');
    } else {
      setClass(aids[2], pc.sm ? 'on drs' : 'on');
      showText(aids[2], pc.sm ? 'Straight' : 'Corner');
    }
    showText(aids[3], KART ? 'Direct drive' : pc.auto ? 'Auto' : 'Manual');
    ersHud(pc); $('hint').classList.toggle('fade', R.state === 'run' && R.t > 12);
    const mb = $('mbar'), hideBar = S.steerIn !== 'mouse' || !!pc.ai;
    if (mb.hidden !== hideBar) mb.hidden = hideBar;
    if (!mb.hidden) $('mdot').style.left = (50 - clamp(pc.in.steer, -1, 1) * 50) + '%';
    const cur = R.state === 'run' && (pc.lap >= 1 || R.mode === 'race') && !pc.finished && !pc.out ? R.t - pc.lapStart : 0;
    showText($('tCur'), cur > 0 ? fmt(cur) : '0:00.000');
    const delta = $('tDelta');
    let dl = '';
    if (R.mode==='osq') {
      const d=ghostDelta(pc,R.t);
      if (d!==null) {
        delta.style.color=d<=0?'var(--grn)':'var(--yel)';
        dl=(d<=0?'−':'+')+Math.abs(d).toFixed(3);
      }
      if (pc.finished) showText($('tCur'),fmt(pc.finishT));
      if (pc.lapInv && !qualifying.warned && !R.playerDone) {
        qualifying.warned=true;
        $('qStatus').textContent='Time deleted   /   Start from the back';
        toast('Lap deleted · '+(pc.reset?'Car reset':'Track limits'),2400,'var(--yel)','warn',4);
      }
    } else if (pc.best && pc.lap >= 1 && !pc.finished) {
      const b = Math.floor(pc.s / 10), ref = pc.best[b];
      if (ref > 0 && b > 0) {
        const d = cur - ref;
        delta.style.color = d <= 0 ? 'var(--grn)' : 'var(--yel)';
        dl = (d <= 0 ? '−' : '+') + Math.abs(d).toFixed(2);
      }
    }
    showText(delta, dl);
    showText($('tInv'), pc.lapInv && R.state === 'run' && !pc.finished ? 'Lap time deleted' : '');
    const ru = R.rules; $('tPen').classList.toggle('hidden', !pc.pen.time); showText($('tPen').lastChild, `+${pc.pen.time} s`);
    $('tWarn').classList.toggle('hidden', !(ru.on && R.mode === 'race' && pc.pen.warn)); showText($('tWarn').lastChild, `${pc.pen.warn} / ${ru.warnings}`);
    tickNotices(dt, pc);
    flagHud(R, pc, dt);
    $('lights').classList.toggle('hidden', R.state !== 'lights' && !(resumeT > 0));
    const count = resumeT > 0 ? resumeLights() : R.state === 'lights' ? R.lights : 0;
    if (lastLights !== count) {
      if (count > 0) AU.beep();
      lastLights = count;
      lightEls.forEach((e,i) => e.classList.toggle('on', i < count));
      if (!(resumeT > 0)) gantryLights.forEach((m,i) => m.color.setHex(i < count ? 0xff1a1a : 0x2a0508));   // the gantry is for real starts only
    }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
    if (pc.wrong > 1 && toastT <= 0) toast('Wrong way', 900, 'var(--yel)');
    offT = !pc.pit?.phase && Math.abs(pc.u) < 1.5 && (pc.surf >= 2 || Math.abs(pc.lat) > W) && R.state === 'run' && !pc.ai && !pc.out ? offT + dt : 0;
    if (offT > 3 && toastT <= 0) toast('Press R to rejoin the track', 1500);
    hudT -= dt; if (hudT > 0) return; hudT = 0.25;
    if (R.mode==='osq') { drawMap(R); return; }
    const st = SIM.standings(R), me = st.indexOf(pc);
    showText($('pPos'), R.mode === 'race' ? me + 1 : '–'); showText($('pOf'), R.mode === 'race' ? '/' + st.length : '');
    showText($('pLap'), pc.out ? 'Retired' : R.mode === 'race' ? (pc.finished ? 'Finished' : `Lap ${clamp(pc.lap, 1, R.laps)}/${R.laps}`) : (pc.lap >= 1 ? `Lap ${pc.lap}` : 'Out lap'));
    showText($('tLast'), fmt(pc.lastLap)); showText($('tBest'), fmt(pc.bestLap));
    setClass($('tBest'), R.fastest && R.fastest.car === pc ? 'pur' : '');
    showTower(R,st,me);
    drawMap(R);
  }
  // One event that fails is reported and dropped. Left in the queue it would fail again on every frame and freeze the race.
  function handleEvents(R) {
    for (let k = 0; k < R.events.length; k++) attempt(raceEvent, R, R.events[k]);
    R.events.length = 0;
  }
  // A kart has a front fairing and a rear bumper where a car has wings
  const FRONT = KART ? 'Front fairing' : 'Front wing', REAR = KART ? 'Rear bumper' : 'Rear wing';
  function raceEvent(R, e) {
    if (e.type === 'hit') { if (e.m > 2.5) emit(e.x, 0.25 + roadY(e.a), e.z, e.a.vx, e.a.vz, Math.min(30, e.m * 2) | 0); if (Math.hypot(e.x - cam.position.x, e.z - cam.position.z) < 160) AU.hit(e.m, e.x, e.z); return; }
    if (e.type === 'part') { spawnPart(e.car, e.part); if (Math.hypot(e.car.x - cam.position.x, e.car.z - cam.position.z) < 160) AU.hit(10, e.car.x, e.car.z); if (race && e.car.player) toast(e.part[0] === 'w' ? 'Wheel gone. Esc to retire' : e.part === 'rw' ? REAR + (KART ? ' broken' : ' lost') : FRONT + ' lost', 2400, 'var(--red)'); return; }
    if (!race) return;
    if (R.mode==='osq' && qualifyingEvent(R,e)) return;
    if(e.type==='pit'){
      pitTimer=0;
      if(e.kind==='service' || e.kind==='fitted')AU.wheelGun(e.kind==='fitted');
      if(e.kind==='release')AU.beep(true);
      if(e.kind==='missed')toast('Missed pit entry · stay out',1800,'var(--yel)');
      if(e.kind==='merge')toast('You have control',1400,'var(--grn)','helmet',3);
      return;
    }
    if (e.type === 'derate') toast('Power unit overheating · Reduced engine output',4400,'var(--yel)','power',3);
    if (e.type === 'go') { toast(KART && e.rolling ? 'Green flag!  ·  Go go go' : JR && R.mode === 'race' ? 'Go!  ·  DRS from lap '+SER.drsLap : 'Go!',NOF1?1600:900,'var(--grn)','flag',2); AU.cheer(1); }
    else if (e.type === 'drs') {
      if (!e.open) { /* DRS not enabled yet */ }
      else if (e.on && !e.was) toast(`DRS enabled · ${e.gap.toFixed(2)} s behind ${e.who ? e.who.name : ''}`, 1600, 'var(--grn)');
      else if (!e.on && e.gap < 2.5) toast(`DRS detection · ${e.gap.toFixed(2)} s · need under ${SER.drsGap.toFixed(1)} s`, 1300);
    }
    else if (e.type === 'ot') { if (e.on && !e.was) toast(`Overtake enabled · ${e.gap.toFixed(2)} s behind ${e.who ? e.who.name : ''}`, 2000, 'var(--grn)'); else if (e.on) toast('Overtake enabled for another lap', 1500, 'var(--grn)'); else if (e.was) toast(`Overtake lost · ${e.gap < 9 ? e.gap.toFixed(1) + ' s' : 'over a second'} behind`, 1600, 'var(--yel)'); else if (e.gap < 2.5) toast(`Detection · ${e.gap.toFixed(2)} s · need under 1.0 s for Overtake`, 1500); }
    else if (e.type === 'damage') { const D = e.car.dmg; if (toastT <= 0.2) toast((D.rw > D.fwL + D.fwR ? REAR : FRONT) + ' damage', 1400, 'var(--yel)'); }
    else if (e.type === 'retire' && !e.car.player) toast(`${e.car.name} is out of the race`, 2000);
    else if (e.type === 'lap') {
      const final=R.mode==='race' && R.player.lap===R.laps;
      const label=final?'Final lap':e.inv?'Lap deleted':e.pb?'Personal best':'Lap complete';
      toast(label+' · '+fmt(e.t)+(e.inv?'  /  Track limits':''),2250,e.inv?'var(--yel)':final?'white':e.pb?'var(--grn)':'',final?'flag':'time',final?3:1);
    }
    else if (e.type === 'steward') notice(e);
    else if (e.type === 'order') { if (!radio.relay(e)) orderNews(R, e); }
    else if (e.type === 'flag') flagEvent(R, e);
    else if (e.type === 'restart') { const pc = R.player; toast(`Restart · ${R.rolling ? 'rolling' : 'standing'} start · lap ${clamp(pc.lap + 1, 1, R.laps)} of ${R.laps}`, 2600, 'var(--grn)', 'flag', 4); lastLights = -1; secEls.forEach(s => s.style.background = ''); }
    else if (e.type==='fastest' && R.cars.length>1 && !R.playerDone) {
      toast('Fastest lap · '+e.car.name+'   '+fmt(e.t),2200,'var(--pur)','time',2);
    }
    else if (e.type === 'sector') {
      if (e.i === 0) secEls[1].style.background = secEls[2].style.background = '';
      const pb = !bestSec[e.i] || e.t < bestSec[e.i]; if (pb) bestSec[e.i] = e.t;
      secEls[e.i].style.background = pb ? 'var(--grn)' : 'var(--yel)';
    } else if ((e.type === 'finish' || e.type === 'retire') && e.car.player) { if(e.type==='finish'){
      AU.cheer(1);
      toast('Chequered flag · P'+(SIM.standings(R).indexOf(R.player)+1)+'   /   '+T.name,2000,'#fff','flag',5);
    }else toast('Retired · '+(R.player.why||'Out of the race'),1100,'var(--red)','warn',5);
    setTimeout(() => { if (race === R) showResults(); }, e.type === 'finish' ? 2100 : 1100); }
  }

  // Another team's orders, as the broadcast would pick them up: near the front or near you, and only now and then
  function orderNews(R, { what, order: o }) {
    if (o.from.player || o.to.player || !(what === 'call' && o.k !== 'hold' || what === 'refused') || R.t < (R.newsT || 0)) return;
    const st = SIM.standings(R), at = Math.min(st.indexOf(o.from), st.indexOf(o.to));
    if (at > 5 && Math.abs(at - st.indexOf(R.player)) > 3) return;
    const name = c => c.name.split(' ').slice(1).join(' ') || c.name, a = name(o.from), b = name(o.to);
    R.newsT = R.t + 40;
    toast('Team orders · ' + (what === 'call' ? o.k === 'return' ? a + ' told to give the place back to ' + b : a + ' told to let ' + b + ' past' :
      o.k === 'hold' ? a + ' ignores a call to hold position' : o.k === 'return' ? a + ' won’t give the place back to ' + b : a + ' refuses to let ' + b + ' past'), 2600, '', 'helmet', 0);
  }

  // ---------- flags: what race control is showing the player ----------
  let flagKey = '', greenT = 0;
  function flagHud(R, pc, dt) {
    const F = R.fl, box = $('flagBox');
    let cls = '', name = '', text = '';
    greenT -= dt;
    if (R.mode !== 'race' || !F || pc.finished || pc.out) cls = '';
    else if (R.state === 'red') { cls = 'red'; name = 'Red flag'; text = `Session suspended · restart in ${Math.max(0, Math.ceil(F.red.wait - F.red.t))} s · ${R.rolling ? 'rolling' : 'standing'} start`; }
    else if (F.red) { cls = 'red wave'; name = 'Red flag'; text = 'Slow down · the session is being stopped'; }
    else if (pc.flag === 'sc') {
      const sc = F.sc; cls = 'sc';
      name = !sc || sc.phase === 'gone' ? 'Safety car ending' : sc.phase === 'in' ? 'Safety car in this lap' : 'Safety car';
      text = !sc || sc.phase === 'gone' ? 'No overtaking until the control line' : 'No overtaking · stay within ten car lengths';
    }
    else if (pc.flag === 'dyellow') { cls = 'yel dbl wave'; name = 'Double yellow'; text = 'Slow down, be ready to stop · no overtaking'; }
    else if (pc.flag === 'yellow') { cls = 'yel wave'; name = 'Yellow flag'; text = 'Hazard ahead · no overtaking'; }
    else if (greenT > 0) { cls = 'grn'; name = 'Green flag'; text = 'Track clear'; }
    const key = cls + name + text;
    if (key === flagKey) return; flagKey = key;
    box.hidden = !cls; if (!cls) return;
    box.className = cls; showText($('flagName'), name); showText($('flagText'), text);
  }
  function flagEvent(R, e) {
    const pc = R.player;
    if (e.local) { if (e.flag === 'green' && e.was !== 'sc' && e.was !== 'red') greenT = 2; if (e.flag === 'yellow' || e.flag === 'dyellow') AU.beep(); return; }
    if (e.flag === 'sc') { toast('Safety car deployed · no overtaking', 2600, 'var(--yel)', 'warn', 4); AU.alert('warn'); }
    else if (e.flag === 'scin') toast('Safety car in this lap · get ready', 2200, 'var(--yel)', 'flag', 3);
    else if (e.flag === 'green') { greenT = 2.5; toast(pc && pc.scq ? 'Green flag · overtake after the control line' : 'Green flag · racing resumes', 2000, 'var(--grn)', 'flag', 3); }
    else if (e.flag === 'red') { toast(e.final ? 'Red flag · the race is over, result taken now' : 'Red flag · session suspended', 2600, 'var(--red)', 'warn', 4); AU.alert('pen'); }
  }
  // ---------- stewards' notices ----------
  const notes = [];
  const BW = '<svg viewBox="0 0 26 26"><rect width="26" height="26" fill="#fff"/><path d="M0 0H26V26Z" fill="#111"/></svg>';
  function notice(e) {
    const mine = e.car.player || (e.other && e.other.player);
    if (!mine && e.level !== 'pen') return;
    if (!mine && notes.filter(n => !n.mine).length >= 1) return;
    const el = document.createElement('div');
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
  let resTimer = 0, resultsFinal = false, lastTable = '';
  function renderResults() {
    if (race.mode==='osq') { qualifyingResults(); return; }
    $('resNote').hidden=true;
    const R = race, st = SIM.standings(R), lead = st[0];
    const done = st.every(c => c.finished || c.out) && !R.incs.some(i => i.stage < 2);
    const pos = st.indexOf(R.player) + 1;
    if (done && careerRace) finishCareerRound();
    showText($('resEvent'), (careerRace?'Career  /  Season '+careerRace.season+'  /  Round '+(Math.floor(careerRace.round/(JR?2:1))+1)+'  /  ':'')+(R.format?SER.short+' '+(R.format==='sprint'?'Sprint':'Feature')+' Race  /  ':'')+T.name+'  /  '+(done?'Final classification':'Provisional classification'));
    showText($('resTitle'), R.player.out ? 'Retired from the race' : pos === 1 && done ? 'You won at '+T.name : 'You finished P'+pos+' of '+st.length);
    const ft = c => c.finishT + c.pen.time;
    const table = '<tr><th>Pos</th><th>Driver</th><th>Team</th><th class="n">Time</th><th class="n">Penalty</th><th>Tyres / stops</th><th class="n">Best lap</th></tr>' + st.map((c, k) => {
      const stops=c.pit?.history||[];
      const stint=[stops[0]?.from||c.pit?.compound,...stops.map(s=>s.to)].join(' → ');
      const detail=stops.map(s=>'L'+s.lap+' · '+s.quality+' '+s.time.toFixed(2)+'s'+(s.wing?' incl. wing':'')).join('<br>');
      const tm = c.out ? 'DNF' : c.finished ? (k === 0 ? fmt(ft(c)) : '+' + (ft(c) - ft(lead)).toFixed(3)) : 'Running';
      const best = c.bestLap ? `<span class="${R.fastest && R.fastest.car === c ? 'pur' : ''}">${fmt(c.bestLap)}</span>` : '–';
      return `<tr class="${c.player ? 'me' : ''}"><td>${c.out ? '–' : k + 1}</td><td><i style="display:inline-block;width:6px;height:14px;margin-right:8px;background:${css(c.color)}"></i>${c.name}</td><td style="color:var(--dim)">${c.team ? c.team.name : ''}</td><td class="n">${tm}</td><td class="n" style="color:${c.pen.time ? '#ff5a6e' : 'inherit'}">${c.pen.time ? '+' + c.pen.time + ' s' : '–'}</td><td>${stint}<br><small>${detail}</small></td><td class="n">${best}</td></tr>`;
    }).join('');
    const el = $('resTable');
    if (lastTable !== table) {
      el.innerHTML = table;
      lastTable = table;
    }
    // Keep running until everyone has crossed the line and the stewards
    // have resolved the last incident, then leave the final frame on screen.
    if (done) {
      resultsFinal = true;
      clearInterval(resTimer); AU.quiet();
    }
  }
  function showResults() {
    if (!race || !$('results').classList.contains('hidden')) return;
    renderResults(); $('results').classList.remove('hidden'); $('pause').classList.add('hidden'); paused = false; $('bAgain').focus(); camMode = 3;
    $('resTable').querySelector('.me')?.scrollIntoView({block:'nearest'});
    clearInterval(resTimer); if (!resultsFinal) resTimer = setInterval(() => { if (race && !$('results').classList.contains('hidden')) renderResults(); }, 700);
  }

  // ---------- flow ----------
  let race = null, attract = null, paused = false;
  // Resume countdown: after unpausing a live session the sim waits while five red lights come on, then go out.
  // Inputs are read throughout, so steering and throttle can be set before control returns.
  const RESUME = 3.9; let resumeT = 0, resumeAt = 0;   // on the wall clock, so a slow frame rate does not stretch it
  const resumeLights = () => resumeT > 0 ? clamp(Math.floor((RESUME - resumeT - .3) / .7) + 1, 0, 5) : 0;
  /*DBG*/
  let watch=false, previewAngle=.99, dragging=null;
  const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
  // the header badge: the selected seat's driver, or your own driver on the career page
  function badge(){
    let name, no;
    if(page==='career'&&career&&career.driver){ name=career.driver.name; no='No. '+career.driver.num+'   /   '+(career.market?.reserve?'Reserve':teamById(career.team).name); }
    else { const index=SIM.TEAMS.findIndex(t=>t.id===S.team), d=SIM.DRIVERS[index*SEATS+Number(S.seat)]; name=d[0]; no='No. '+d[1]+'   /   '+SIM.TEAMS[index].name; }
    $('previewDriver').textContent=name; $('carNo').textContent=no;
  }
  function previewInfo(){
    const index=SIM.TEAMS.findIndex(t=>t.id===S.team), t=SIM.TEAMS[index];
    const driver=SIM.DRIVERS[index*SEATS+Number(S.seat)];
    const track=SIM.TRACKS.find(t=>t.id===S.track);
    $('previewName').textContent=t.name;
    $('carNo').textContent='No. '+driver[1]+'   /   '+t.name;
    $('previewDriver').textContent=driver[0];
    badge();
    $('teamIndex').textContent=(index+1)+' / '+SIM.TEAMS.length;
    const identity=LIVERIES.resolve(t.id,t.sponsors);
    $('paint').innerHTML=$('lookCrest').innerHTML=LIVERIES.crest(t.id);
    $('lookName').textContent=t.name;
    $('lookTeam').textContent=(index+1)+' / '+SIM.TEAMS.length;
    $('lookScheme').textContent=identity.name+'  /  Nº '+driver[1];
    showPartners(identity);
    document.documentElement.style.setProperty('--team',css(t.col));
    $('setupTeam').textContent=t.name;
    $('setupDriver').textContent=driver[0]+'  /  #'+driver[1];
    $('setupTrack').textContent=track.name;
    $('setupDistance').textContent=track.country+'   /   '+((track.len||3545)/1000).toFixed(2)+' km';
    $('setupMap').innerHTML=$('venueMap').innerHTML='<path d="'+outline(track.id,120,70,6).d+'"/>';
    $('trkName').textContent=track.name;
    $('trkLen').textContent=((track.id===T.id?T.len:track.len||3545)/1000).toFixed(2);
    $('lapInfo').textContent=S.mode==='race'?LAPS()+' laps':'Practice';
    $('sessionInfo').textContent=t.name+'  /  '+track.name;
    if(!watch && !race && attract && (attract.player?.team.id!==S.team || attract.player?.num!==driver[1]))startAttract();
  }
  function startAttract(){
    attract=SIM.createRace(watch?{mode:'attract',opp:8,laps:99,diff:.95,seed:5,damage:0}:
      {mode:'practice',team:S.team,seat:+S.seat,opp:0,laps:1,seed:5,damage:0});
    if(!watch)AU.quiet();
    setCars(attract);
    if(watch)for(let k=0;k<480*4;k++)SIM.update(attract,SIM.H);
    attract.events.length=0;
    if(cam.view)cam.clearViewOffset();
    if(!watch)prepareStudio();
  }
  // Showroom. The car and mirrored geometry share the race model's
  // materials. The studio and the track never render in the same frame.
  const studio=new THREE.Scene(), displayCam=new THREE.PerspectiveCamera(38,1,.1,100);
  const studioRig=new THREE.Group(), wallCanvas=document.createElement('canvas');
  wallCanvas.width=1920;wallCanvas.height=1080;
  const backdrop=new THREE.CanvasTexture(wallCanvas);
  backdrop.encoding=THREE.sRGBEncoding;
  studio.background=backdrop;studio.environment=scene.environment;
  studio.add(studioRig,new THREE.HemisphereLight(0xe9f1ff,0x888eae,.72));
  function studioLight(col,power,x,y,z){
    const light=new THREE.DirectionalLight(L(col),power);
    light.position.set(x,y,z);studio.add(light);return light;
  }
  studioLight(0xffffff,2.28,-4,6,4);
  studioLight(0xcadfff,3.3,2,2,-5);
  const edgeLight=studioLight(0x8a95ff,.76,6,1,2);
  const floorMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{accent:{value:new THREE.Color()}},
    vertexShader:'varying vec2 pt;void main(){pt=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 pt;uniform vec3 accent;
      void main(){
        float d=length(pt*vec2(.64,.95));
        float noise=fract(sin(dot(floor(gl_FragCoord.xy),vec2(6.35,17.1)))*2853.);
        vec3 col=mix(vec3(.042,.055,.092),vec3(.26,.295,.36),exp(-.08*d*d));
        col+=accent*.19*exp(-.12*distance(pt,vec2(2.,2.))*distance(pt,vec2(2.,2.)));
        vec2 tile=abs(fract(pt/3.+.5)-.5);
        col*=1.-.22*smoothstep(.498,.5,max(tile.x,tile.y));
        col+=(noise-.5)*.024;
        col*=.36+.64*smoothstep(.35,1.9,d);
        gl_FragColor=vec4(col,(1.-smoothstep(3.4,10.,d))*(.79+.21*smoothstep(.5,3.,d)));
      }`
  });
  const dais=new THREE.Mesh(new THREE.PlaneGeometry(32,32),floorMat);
  dais.rotation.x=-Math.PI/2;dais.renderOrder=-1;studio.add(dais);
  function studioWall(c) {
    const ctx=wallCanvas.getContext('2d'), color=css(c.team.col);
    const wash=ctx.createRadialGradient(1340,610,0,1330,540,1050);
    wash.addColorStop(0,'#536176');wash.addColorStop(.46,'#1c283c');wash.addColorStop(1,'#080c16');
    ctx.fillStyle=wash;ctx.fillRect(0,0,1920,1080);
    const glow=ctx.createRadialGradient(1540,570,10,1540,560,730);
    glow.addColorStop(0,color+'95');glow.addColorStop(1,color+'00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,1920,1080);
    ctx.save();ctx.transform(1,0,-.61,1,280,0);
    for(const [x,w,fill] of [[970,2,'#ffffff19'],[1120,55,'#ffffff07'],[1190,545,color+'22'],[1750,14,color+'66'],[1772,7,color+'44'],[1790,150,'#ffffff0b']]){
      ctx.fillStyle=fill;ctx.fillRect(x,0,w,768);
    }
    ctx.restore();
    const ink=ctx.createLinearGradient(0,160,0,636);
    ink.addColorStop(0,'#e8f0ff38');ink.addColorStop(1,'#e8f0ff02');
    ctx.fillStyle=ink;ctx.textAlign='center';ctx.font='400 456px GridWide, Arial';
    ctx.fillText(String(c.num).padStart(2,'0'),1330,556,960);
    for(let y=94;y<710;y+=9)for(let x=670;x<1920;x+=9){
      const u=(x+Math.floor(y*.61))%620;
      if(u<250){ctx.fillStyle='rgba(220,235,255,'+(.085*(1-u/250))+')';ctx.fillRect(x,y,2,2);}
    }
    const fade=ctx.createLinearGradient(0,430,0,785);
    fade.addColorStop(0,'#0b101900');fade.addColorStop(1,'#090d16');
    ctx.fillStyle=fade;ctx.fillRect(0,430,1920,670);
    backdrop.needsUpdate=true;
    edgeLight.color.copy(L(c.team.col));floorMat.uniforms.accent.value.copy(L(c.team.col));
  }
  let lastPreview=-Infinity;
  function prepareStudio() {
    const c=attract.player, m=meshes.get(c);
    m.g.position.set(0,0,0);m.g.rotation.set(0,0,0);
    m.detail.visible=true;m.proxy.visible=m.distant.visible=false;
    const mirror=m.g.clone();mirror.scale.y=-1;
    mirror.traverse(o=>{if(o.material?.transparent)o.visible=false;});
    studioRig.add(m.g,mirror);
    studioWall(c);lastPreview=-Infinity;
    document.fonts.load('400 80px GridWide').then(()=>{
      if(attract?.player===c){studioWall(c);lastPreview=-Infinity;}
    }).catch(()=>{});
  }
  function gridCamera(now) {
    if(page==='livery'){
      const a=innerWidth/innerHeight, dist=11;
      // Fit the wings and tyres between the heading and the controls.
      // Account for perspective: the near wing is larger in three-quarter views.
      const co=Math.cos(showroom.yaw),si=Math.sin(showroom.yaw);
      const up=Math.cos(showroom.pitch),tilt=Math.sin(showroom.pitch);
      let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
      for(const [half,y,z] of carOutline)for(const x of [-half,half]){
        const depth=si*x+co*z, h=y-.57;
        const scale=dist/(dist-up*depth-tilt*h);
        const px=(co*x-si*z)*scale, py=(up*h-tilt*depth)*scale;
        left=Math.min(left,px);right=Math.max(right,px);
        low=Math.min(low,py);high=Math.max(high,py);
      }
      const span=Math.max((right-left)/.88,(high-low)*a/.52)/showroom.zoom;
      displayCam.clearViewOffset();
      displayCam.aspect=a;
      displayCam.position.set(0,.57+dist*Math.sin(showroom.pitch),dist*Math.cos(showroom.pitch));
      displayCam.lookAt(0,.57,0);
      displayCam.fov=2*Math.atan(span/(2*dist*a))*180/Math.PI;
      const px=innerWidth/(2*span);
      displayCam.setViewOffset(innerWidth,innerHeight,px*(left+right),-px*(low+high),innerWidth,innerHeight);
      studioRig.rotation.y=-showroom.yaw;
      renderer.render(studio,displayCam);
      return;
    }
    const portrait=innerWidth<700 && innerHeight>innerWidth;
    const a=innerWidth/innerHeight, dist=9.8, width=portrait?7.4:Math.max(10.15,a*4.5);
    displayCam.position.set(0,portrait?1.49:1.71,dist);displayCam.lookAt(0,.61,0);
    displayCam.fov=2*Math.atan(width/(2*dist*a))*180/Math.PI;
    displayCam.setViewOffset(innerWidth,innerHeight,innerWidth*(portrait?0:-.184),innerHeight*(portrait?.206:-.043),innerWidth,innerHeight);
    studioRig.rotation.y=-previewAngle-(noMotion.matches||dragging?0:.052*Math.sin(now*.00028));
    renderer.render(studio,displayCam);
  }

  // The viewer reuses the menu scene. Only redraw after a camera or car change.
  const carOutline=[
    [.96,.06,2.99],[.96,.4,2.34],[.98,.0,1.95],[.98,.72,1.95],[.97,.36,2.31],
    [.9,.7,.7],[.87,.05,-.95],[.18,1.24,-.3],[.99,.72,-1.65],[.99,0,-1.65],
    [.99,.36,-2.01],[.59,1.16,-2.62],[.58,.55,-2.45],[.58,.15,-2.4]
  ];
  const showroom={yaw:1.34,pitch:.17,zoom:1};
  const angles={side:[Math.PI/2,.08],front:[.83,.30],rear:[2.33,.27],top:[Math.PI/2,1.54]};
  function viewpoint(id){
    if(id){[showroom.yaw,showroom.pitch]=angles[id];showroom.zoom=1;}
    document.querySelectorAll('[data-viewpoint]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.viewpoint===id));
    redraw=true;
  }
  function zoom(delta){showroom.zoom=clamp(showroom.zoom+delta,.85,1.85);redraw=true;}
  $('lookPrev').onclick=()=>$('prevTeam').click();
  $('lookNext').onclick=()=>$('nextTeam').click();
  $('farther').onclick=()=>zoom(-.15);
  $('closer').onclick=()=>zoom(.15);
  document.querySelectorAll('[data-viewpoint]').forEach(b=>b.onclick=()=>viewpoint(b.dataset.viewpoint));
  $('spin').onwheel=e=>{e.preventDefault();zoom(-Math.sign(e.deltaY)*.1);};
  $('spin').onpointerdown=e=>{
    e.target.setPointerCapture(e.pointerId);
    dragging={x:e.clientX,y:e.clientY,...showroom};
    viewpoint(null);
  };
  $('spin').onpointermove=e=>{
    if(!dragging)return;
    showroom.yaw=dragging.yaw+(e.clientX-dragging.x)*6/innerWidth;
    showroom.pitch=clamp(dragging.pitch+(e.clientY-dragging.y)*2/innerHeight,.02,1.55);
    redraw=true;
  };
  $('spin').onlostpointercapture=()=>{dragging=null;};

  $('orbit').onpointerdown=e=>{
    if(watch)return;
    e.target.setPointerCapture(e.pointerId);dragging={x:e.clientX,angle:previewAngle};
  };
  $('orbit').onpointermove=e=>{if(dragging)previewAngle=dragging.angle+(e.clientX-dragging.x)*6/innerWidth;};
  $('orbit').onlostpointercapture=()=>{dragging=null;};
  let page='home', previous='home', lastMode='quick';
  function focusChoice(el) {
    if(!el)return;
    el.focus({preventScroll:true});
    const label=el.closest('.choices label');
    (label||el).scrollIntoView({block:label?'center':'nearest',inline:'nearest'});
  }
  // ---------- Career: one driver, every round in order, results saved after each race ----------
  // The rules and the save format live in SIM.career (sim.js); this is the menu and the race hook.
  const CAREER_KEY = 'slipstream-career', CAL = SIM.career.calendar();
  let career=null,careerRace=null,otherSeries='';
  const storeCareer=(data)=>{
    const json=data && JSON.stringify(data);
    for(const store of ['localStorage','sessionStorage'])try{
      if(data)window[store].setItem(CAREER_KEY,json);
      else window[store].removeItem(CAREER_KEY);
      if(store==='localStorage') {
        try{sessionStorage.removeItem(CAREER_KEY);}catch{}
      }
      return true;
    }catch{}
    return false;
  };
  const saveCareer=()=>storeCareer(career);
  // A Quick Race can be in a different series from the saved career.
  // Only open the save with its own rules and grid.
  for(const store of ['sessionStorage','localStorage'])try {
    const data=JSON.parse(window[store].getItem(CAREER_KEY)||'null');
    if(!data)continue;
    const sid=data.series||'f1';
    if(sid!==SER.id && SIM.career.path.includes(sid))otherSeries=sid;
    else career=SIM.career.load(data);
    break;
  }catch{}
  function switchCareer(s) {
    const track=SIM.career.steps[s].rounds[0];
    location.hash='series='+s+'&track='+track+'&go=careerHome';
    boot2();location.reload();
  }
  if(career && !career.laps){career.laps=+S.laps||3;saveCareer();}
  function LAPS(){return careerRace?careerRace.laps:+S.laps;}
  const eventFormat=()=>careerRace?careerRace.format:S.f2format;
  const raceGridSlot=q=>JR && eventFormat()==='sprint' && q<=SER.reverse?SER.reverse+1-q:q;
  // The Sprint starts the leading qualifiers in reverse, as in the real F2 and F3. Say so wherever a grid place is shown,
  // or a pole that starts twelfth looks like a fault.
  const gridFlipped=q=>raceGridSlot(q)!==q;
  const flipNote=q=>'Reverse grid: the top '+SER.reverse+' in qualifying start the Sprint in reverse order, so '+(q===1?'pole':'P'+q)+' starts P'+raceGridSlot(q)+'.'+
    (careerRace?' Your P'+q+' counts in full for the Feature Race.':' Choose the Feature format to start where you qualify.');
  const trackInfo = id => SIM.TRACKS.find(t => t.id === id);
  const allTeams=new Map(Object.values(SIM.LADDER).flat().map(t=>[t.id,t]));
  const teamById = id => allTeams.get(id);
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function careerTable(rows, me) {
    const driverLink=careerUI.driverLinks();
    return '<div class="tableScroll"><table class="cTable cDrivers"><tr><th>Pos</th><th>Driver</th><th>Team</th><th class="n">Wins</th><th class="n" title="Podiums">Pod</th><th class="n">Poles</th><th class="n" title="Fastest laps">FL</th><th class="n">Pts</th></tr>' +
      rows.map((d, k) => { const t = teamById(d.team);
        return '<tr class="' + (d.name === me ? 'me' : '') + '"><td>' + (career.results.length?k+1:'–') + '</td><td><i style="background:' + css(t.col) + '"></i>' + driverLink(d.name) +
          '</td><td class="dim">' + careerUI.clubLink(t) + '</td><td class="n">' + d.wins + '</td><td class="n">' + (d.podiums || 0) + '</td><td class="n">' + (d.poles || 0) + '</td><td class="n">' + (d.fl || 0) + '</td><td class="n">' + d.points + '</td></tr>'; }).join('') + '</table></div>';
  }
  // Teams' championship: each team's drivers together, a bar for its share of the leader's points
  function teamTable(rows, mine) {
    const top = Math.max(1, rows[0] ? rows[0].points : 0), last = n => n.split(' ').slice(1).join(' ') || n;
    return '<div class="tableScroll"><table class="cTable"><tr><th>Pos</th><th>Team</th><th>Drivers</th><th class="n">Wins</th><th class="n">Poles</th><th class="n">Pts</th></tr>' +
      rows.map((d, k) => { const t = teamById(d.team);
        return '<tr class="' + (d.team === mine ? 'me' : '') + '"><td>' + (career.results.length?k+1:'–') + '</td><td class="cTeam">' + careerUI.clubLink(t) +
          '<span class="cBar" style="--w:' + (100 * d.points / top).toFixed(1) + '%;--tc:' + css(t.col) + '"></span></td><td class="dim">' + d.drivers.map(n => esc(last(n))).join('  ·  ') +
          '</td><td class="n">' + d.wins + '</td><td class="n">' + d.poles + '</td><td class="n">' + d.points + '</td></tr>'; }).join('') + '</table></div>';
  }
  // You against your team-mate: a bar per stat, split by who leads it
  function mateCard(index=0) {
    const h = SIM.career.teammate(career,index), t = teamById(career.team), last = n => n.split(' ').slice(1).join(' ') || n;
    const row = (label, a, b, lowWins) => { const A = a || 0, B = b || 0, show = v => lowWins ? (v ? 'P' + v : '–') : v, tot = lowWins ? 0 : A + B;
      const lead = lowWins ? (A && (!B || A < B) ? 1 : B && (!A || B < A) ? -1 : 0) : Math.sign(A - B), share = tot ? 100 * A / tot : lead > 0 ? 100 : lead < 0 ? 0 : 50;
      return '<div class="h2hRow"><b class="' + (lead > 0 ? 'lead' : '') + '">' + show(A) + '</b><span>' + label + '<i style="--a:' + share.toFixed(1) + '%"></i></span><b class="' + (lead < 0 ? 'lead' : '') + '">' + show(B) + '</b></div>'; };
    return '<div class="h2h" style="--tc:' + css(t.col) + '"><div class="h2hHead"><span>' + esc(last(career.name)) + '</span><em>' + (h.rounds ? h.rounds + (h.rounds === 1 ? ' round' : ' rounds') : 'No rounds yet') + '</em><span>' + esc(last(h.name || '')) + '</span></div>' +
      row('Qualifying', h.me.quali, h.mate.quali) + row('Races', h.me.race, h.mate.race) + row('Points', h.me.points, h.mate.points) + row('Poles', h.me.poles, h.mate.poles) + row('Best finish', h.me.best, h.mate.best, true) + '</div>';
  }
  // One round's classification: grid and places gained, race time or gap, best lap (fastest in purple), points
  function roundTable(e) {
    const driverLink=careerUI.driverLinks();
    const rows = e.rows, win = rows.find(r => r.pos === 1), fast = Math.min(...rows.map(r => r.best || Infinity)), full = rows.some(r => r.grid);
    const gap = r => { if (r.out) return esc(r.why || 'DNF'); if (!win || r.time == null) return win && win.laps > r.laps ? '+' + (win.laps - r.laps) + ' lap' + (win.laps - r.laps > 1 ? 's' : '') : 'Running';
      if (r === win) return fmt(r.time); const d = r.time - win.time, laps = win.laps - r.laps;
      return laps >= 1 && d > .8 * win.time / Math.max(1, win.laps) ? '+' + laps + ' lap' + (laps > 1 ? 's' : '') : '+' + d.toFixed(3); };
    const moved = r => { if (!r.grid || !r.pos) return ''; const d = r.grid - r.pos; return d ? '<em class="' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '▲' : '▼') + Math.abs(d) + '</em>' : ''; };
    return '<div class="tableScroll"><table class="cTable cRound"><tr><th>Pos</th><th>Driver</th><th>Team</th>' + (full ? '<th class="n">Grid</th>' : '') + '<th class="n">Time / gap</th>' + (full ? '<th class="n">Best lap</th>' : '') + '<th class="n">Pts</th></tr>' +
      rows.map(r => { const t = teamById(r.team);
        return '<tr class="' + (r.player ? 'me' : '') + (r.out ? ' out' : '') + '"><td>' + (r.pos || 'DNF') + '</td><td><i style="background:' + css(t.col) + '"></i>' + driverLink(r.name) + (r.pen ? ' <small class="cPen">+' + r.pen + 's</small>' : '') +
          '</td><td class="dim">' + careerUI.clubLink(t) + '</td>' + (full ? '<td class="n">' + (r.grid || '–') + moved(r) + '</td>' : '') + '<td class="n' + (r.est ? ' est' : '') + '">' + gap(r) + '</td>' +
          (full ? '<td class="n' + (r.best && r.best === fast ? ' fl' : '') + '">' + (r.best ? fmt(r.best) : '–') + '</td>' : '') + '<td class="n">' + (r.points ?? '') + '</td></tr>'; }).join('') + '</table></div>';
  }
  // Season detail stays in the dashboard as the player moves between tabs.
  let cView = NOF1?'path':'drivers', cRound = -1;
  function renderStandings(focus) {
    const box = $('cRight'); if (!box || !career) return;
    const res = career.results, has = res.length > 0;
    if (cView === 'results' && !has) cView = 'drivers';
    if (cView === 'results' && !res.some(e => e.round === cRound)) cRound = res[res.length - 1].round;
    const tab = (v, label) => '<button data-cv="' + v + '" aria-pressed="' + (cView === v) + '"' + (v === 'results' && !has ? ' disabled' : '') + '>' + label + '</button>';
    let html = '<div class="tabs cTabs" role="group" aria-label="Championship">' + ((NOF1||career.history.some(h=>h.series&&h.series!=='f1'))?tab('path','Progress'):'') + tab('driver', 'My driver') + tab('drivers', 'Drivers') + tab('teams', 'Teams') + tab('results', 'Results') + '</div>';
    if(cView==='path')html+=ladder.panel();
    else if (cView === 'driver') html += driverPanel();
    else if (cView === 'drivers') {
      let st = SIM.career.standings(career);
      if (!st.length) st = SIM.career.roster(career).map((p, i) => ({ name: p.name, team: SIM.TEAMS[Math.floor(i / SEATS)].id, points: 0, wins: 0 }));
      html += careerUI.tableTitle(has?"Drivers’ championship":"Starting grid") + careerTable(st, career.name);
    } else if (cView === 'teams') {
      html += careerUI.tableTitle(has?"Teams’ championship":"Team line-ups") + teamTable(SIM.career.teamStandings(career), career.market.reserve ? null : career.team);
    } else {
      const k = res.findIndex(e => e.round === cRound), e = res[k], t = trackInfo(e.track), win = e.rows.find(r => r.pos === 1), me = e.rows.find(r => r.player);
      const fl = e.rows.filter(r => r.best).sort((a, b) => a.best - b.best)[0];
      html += '<div class="cRoundHead"><button data-rv="-1" aria-label="Previous round"' + (k > 0 ? '' : ' disabled') + '>‹</button><div><b>Round ' + (Math.floor(e.round/(JR?2:1))+1) + '  /  ' + esc(t.name) + (e.format?' · '+esc(e.format):'') + '</b><span>' +
        (win ? 'Winner ' + esc(win.name) : 'No finishers') + (fl ? '  ·  Fastest lap ' + esc(fl.name) + ' ' + fmt(fl.best) : '') + (me ? '  ·  You ' + (me.out ? 'DNF' : 'P' + me.pos) : '') + (e.simulated ? '  ·  Simulated round' : '') + (e.rows.some(r => r.est) ? '  ·  Times in italics are projected' : '') +
        '</span></div><button data-rv="1" aria-label="Next round"' + (k < res.length - 1 ? '' : ' disabled') + '>›</button></div>' + roundTable(e);
    }
    box.innerHTML = html;
    if(focus)box.scrollTop=0;
    careerUI.markResult(cView==='results'?cRound:-1);
    if (focus) (box.querySelector(focus + ':not(:disabled)') || box.querySelector('[aria-pressed=true]')).focus();
  }
  $('cBody').addEventListener('click', e => {
    const b = e.target.closest('[data-cv],[data-rv],[data-round]'); if (!b || !career) return;
    if (b.dataset.round!=null)careerUI.endPreview();
    if (b.dataset.cv) { cView = b.dataset.cv; renderStandings('[data-cv=' + cView + ']'); }
    else if (b.dataset.rv) { const res = career.results, k = res.findIndex(x => x.round === cRound) + +b.dataset.rv; if (res[k]) cRound = res[k].round; renderStandings('[data-rv="' + b.dataset.rv + '"]'); }
    else { cView = 'results'; cRound = +b.dataset.round; renderStandings('[data-cv=results]'); }
    if (!b.dataset.rv) careerUI.revealDetail();
  });
  // ---------- Your driver: creation page and the My driver panel ----------
  const PERF_LABEL = { pace: 'Pace', qualifying: 'Qualifying', racecraft: 'Racecraft', consistency: 'Consistency', tyres: 'Tyres', starts: 'Starts', experience: 'Experience' };
  const NAME_OK = /^[\p{L}][\p{L}'’ .-]{0,15}$/u;
  const signed = (v, dp = 1) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(dp);
  // rating rows: value, bar, last race and season changes
  function statRows(p, last, base) {
    return '<div class="cStats">' + SIM.career.PERF.map(k => { const v = p[k], dl = last ? last[k] || 0 : 0, ds = base ? v - base[k] : 0;
      return '<div class="cStat"><span>' + PERF_LABEL[k] + '</span><i style="--v:' + v.toFixed(1) + '%"></i><b>' + v.toFixed(1) + '</b>' +
        (last ? '<em class="' + (dl > .005 ? 'up' : dl < -.005 ? 'down' : '') + '">' + (Math.abs(dl) < .005 ? '–' : signed(dl, 2)) + '</em>' : '') +
        (base ? '<em class="' + (ds > .05 ? 'up' : ds < -.05 ? 'down' : '') + '">' + (Math.abs(ds) < .05 ? '–' : signed(ds)) + '</em>' : '') + '</div>'; }).join('') + '</div>';
  }
  // New career in three steps, so nothing is offered until the driver is confirmed:
  // 1 the driver (name, nationality, number, race length), 2 a junior programme, 3 the seat offers.
  let newCareerBack = null;   // Esc on steps 2 and 3 goes back a step
  function renderNewCareer(body) {
    const d = {series:SER.id,first:'',last:'',nat:'Britain',num:7,laps:[2,3,5,8].includes(+S.laps)?+S.laps:3,prog:null,seat:null};
    let nums,rookie,selected=SIM;
    function changeSeries(id) {
      if(id!==d.series){offer=null;d.prog=d.seat=null;}
      d.series=id;
      const used=SIM.career.numbers(id);
      nums=Array.from({length:98},(_,i)=>i+2).filter(n=>!used.includes(n));
      if(!nums.includes(d.num))d.num=nums[0];
      rookie=SIM.career.rookieFor(id);
    }
    let step = 1, offer = null;changeSeries(d.series);
    const full = () => (d.first.trim() + ' ' + d.last.trim()).replace(/\s+/g, ' ');
    const valid = () => { const f = d.first.trim(), l = d.last.trim();
      if (!NAME_OK.test(f) || !NAME_OK.test(l) || l.length < 2) return 'Enter a first and last name (letters, spaces, hyphens).';
      if (SIM.career.market.takenName(full())) return 'That name is already on the grid.';
      return ''; };
    const progName = () => { const p = offer && offer.progs.find(p => p.id === d.prog); return p ? p.name : ''; };
    const note=()=>'<p class="cNote">'+(d.series==='f1'?'Teams judge you against the car and your team-mate. Your ratings affect contract offers.':'Your results decide the next seat. Your academy reviews its support at the end of every season.')+'</p>';
    const steps = () => '<div class="cSteps">' + ['Driver', 'Programme', 'Seat'].map((s, k) => '<span' + (k + 1 === step ? ' class="on"' : k + 1 < step ? ' class="done"' : '') + '>' + (k + 1) + '  ' + s + '</span>').join('') + '</div>';
    function formRack() {
      return '<div class="rack cNew">' + steps() + '<b>Your driver</b><div class="cForm">' +
        '<label><span>First name</span><input id="cFirst" type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="First name" value="' + esc(d.first) + '"></label>' +
        '<label><span>Last name</span><input id="cLast" type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Last name" value="' + esc(d.last) + '"></label>' +
        '<label><span>Nationality</span><select id="cNat">' + SIM.career.NATIONS.map(n => '<option' + (n === d.nat ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
        '<label><span>Race number</span><select id="cNum">' + nums.map(n => '<option' + (n === d.num ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label></div>' +
        '<div class="f"><span>Race length</span><div class="seg" id="cLaps" role="radiogroup" aria-label="Race length">' +
        [2, 3, 5, 8].map(n => '<label><input type="radio" name="careerLaps" value="' + n + '"' + (n === d.laps ? ' checked' : '') + '><span>' + n + ' laps</span></label>').join('') + '</div></div>' +
        '<b>Starting ratings</b>' + statRows({ ...rookie }) + note() + '</div>';
    }
    function summaryRack() {
      return '<div class="rack cNew">' + steps() + '<b>Your driver</b><div class="cDriver" style="--tc:#8b93a6"><div class="cId"><span class="cNum">' + d.num + '</span><div><h3>' + esc(full()) + '</h3><p>' +
        esc(d.nat)+'  ·  '+SIM.career.steps[d.series].name+'  ·  age '+SIM.career.steps[d.series].start+'  ·  rookie  ·  ' + d.laps + '-lap races' + (step === 3 ? '  ·  ' + esc(progName()) : '') + '</p></div></div></div>' +
        '<b>Starting ratings</b>' + statRows({ ...rookie }) + note() + '<div class="cBtns"><button id="cEdit">Edit driver</button></div></div>';
    }
    const card = (name, value, on, t, title, line, small) => '<label><input type="radio" name="' + name + '" value="' + value + '"' + (on ? ' checked' : '') + '><span class="tt" style="--tc:' + (t ? css(t.col) : '#8b93a6') + '">' +
      (t ? LIVERIES.crest(t.id) : '<i class="crest"></i>') + '<b>' + esc(title) + '</b><em>' + esc(line) + '</em>' + (small ? '<small>' + esc(small) + '</small>' : '') + '</span></label>';
    function right() {
      if (step === 1) { const err = valid();
        return ladder.picker(d.series)+'<div class="ladderContinue"><p class="cNote" id="cErr">'+esc(d.first||d.last?err:'')+'</p><button id="cNext" data-step class="pri"'+(err?' disabled':'')+'>Continue</button></div>'; }
      if (step === 2) return '<b>Driver programme</b><p>Three junior programmes want ' + esc(full()) + '. A programme ties you to its team and can place you at a partner team; going independent ties you to no one.</p>' +
        '<div class="choices cOfferList" role="radiogroup" aria-label="Driver programme">' + offer.progs.map(p => { const t = p.team && teamById(p.team);
          const via = p.partners.map(id => teamById(id).name).join(' or ');
          return card('cProg', p.id, p.id === d.prog, t, p.name, t ? d.series==='f1'?'Close ties with '+t.name:'Target grade '+SIM.career.backingTarget(p.id)+' to maintain confidence':'No backer · Open to future approaches',
            t ? (via ? 'Can place you at ' + via : 'No partner seat: open offers only') : 'Open offers only'); }).join('') + '</div>' +
        '<div class="cBtns"><button id="cBack">Back</button><button id="cNext" data-step class="pri">Continue</button></div>';
      return '<b>Seat offers</b><p>Three teams have a seat for ' + esc(full()) + ' this season.</p>' +
        '<div class="choices cOfferList" role="radiogroup" aria-label="Seat offers">' + offer.seats.map(s => { const t = teamById(s.team), v = s.team + ':' + s.seat;
          return card('cSeat', v, v === d.seat, t, t.name, (d.series==='f1'?'Car ' + ordinal(s.rank) + ' fastest':'Last season P'+s.rank)+'  ·  team-mate ' + s.mate + ' (' + s.mateOvr + ')  ·  target: ' + s.target,
            'Replaces ' + s.replaces + (s.via ? '  ·  through the ' + s.via : '')); }).join('') + '</div>' +
        '<div class="cBtns"><button id="cBack">Back</button><button id="cStart" data-step class="pri">Start career as ' + esc(full()) + '</button></div>';
    }
    function go(n) { step = n; draw(); }
    function draw() {
      body.scrollTop=0;
      $('cEyebrow').textContent = 'Career  /  New career  /  Step ' + step + ' of 3';
      $('cSub').textContent=SIM.career.steps[d.series].name+'  /  Age '+SIM.career.steps[d.series].start+'  /  '+ladder.schedule(d.series);
      $('cTitle').textContent = ['Create your driver', 'Choose your programme', 'Choose your seat'][step - 1];
      body.innerHTML = (step === 1 ? formRack() : summaryRack()) + '<div class="rack cOffers" id="cOffers">' + right() + '</div>';
      newCareerBack = step > 1 ? () => { go(step - 1); return true; } : null;
      if (step === 1) {
        const check = () => { const err = valid(); $('cNext').disabled = !!err; $('cErr').textContent = d.first || d.last ? err : ''; };
        for (const id of ['cFirst', 'cLast']) {
          $(id).oninput = () => { d[id === 'cFirst' ? 'first' : 'last'] = $(id).value; check(); };
          $(id).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (id === 'cFirst' && !d.last) $('cLast').focus(); else if (!valid()) next(); else check(); } };
        }
        $('cNat').onchange = () => { d.nat = $('cNat').value; };
        $('cNum').onchange = () => { d.num = +$('cNum').value; };
        document.querySelectorAll('input[name=careerLaps]').forEach(r => r.onchange = () => { d.laps = +r.value; });
        for(const radio of body.querySelectorAll('[name=careerSeries]'))radio.onchange=()=>{
          const n=d.num,offset=body.scrollTop;
          changeSeries(radio.value);draw();body.scrollTop=offset;
          if(n!==d.num)$('cErr').textContent='Number '+n+' is taken in this series. Your new number is '+d.num+'.';
          body.querySelector('[name=careerSeries]:checked').focus({preventScroll:true});
        };
        $('cNext').onclick = next;
        if(!d.first&&!d.last)$('cFirst')?.focus({preventScroll:true});
        return;
      }
      $('cEdit').onclick = () => go(1); $('cBack').onclick = () => go(step - 1);
      const name = step === 2 ? 'cProg' : 'cSeat';
      document.querySelectorAll('input[name=' + name + ']').forEach(r => r.onchange = () => { d[step === 2 ? 'prog' : 'seat'] = r.value; });
      if (step === 2) $('cNext').onclick = seats; else $('cStart').onclick = start;
      focusChoice(document.querySelector('input[name=' + name + ']:checked'));
    }
    function next() {
      if (valid()) return;
      // the offers are drawn once the driver is confirmed; editing the driver keeps them unless the name or nationality changed
      if(selected.SERIES.id!==d.series)selected=d.series===SER.id?SIM:createSimulation(null,d.series);
      const o = selected.career.offers(full(), d.nat);
      if (!offer || JSON.stringify(o.progs) !== JSON.stringify(offer.progs)) { offer = o; d.prog = o.progs[0].id; d.seat = null; }
      go(2);
    }
    // the seat offers follow the programme: one comes through it when it has a partner team
    function seats() {
      offer.seats = selected.career.offers(full(), d.nat, d.prog).seats;
      if (!offer.seats.some(s => s.team + ':' + s.seat === d.seat)) { const s = offer.seats.find(s => s.via) || offer.seats[0]; d.seat = s.team + ':' + s.seat; }
      go(3);
    }
    function start() {
      if (valid() || !d.seat || !d.prog) return;
      const [team, s] = d.seat.split(':');
      const created = selected.career.create(team, +s, d.laps, { name: full(), nation: d.nat, num: d.num, academy: d.prog });
      if(d.series!==SER.id){
        if(!storeCareer(created)){alert('Browser storage is unavailable. Enable storage to change championships.');return;}
        switchCareer(d.series);return;
      }
      career=created;newCareerBack=null;cView=NOF1?'path':'driver';saveCareer();renderCareer();badge();focusChoice($('cRace'));
    }
    draw();
  }
  const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  // the My driver tab: identity, overall, ratings with last-race and season changes, form, what moved them, personality
  function driverPanel() {
    const D = career.driver, t = teamById(career.team), last = [...career.results].reverse().find(e => e.rate), base = career.base;
    const ov = SIM.overall(D), dOv = last ? last.rate.d.overall : 0, sOv = base ? (Object.entries(SIM.weights).reduce((n, [k, w]) => n + D[k] * w, 0) / 100) - base.overall : 0;
    const repute = SIM.career.politics.repute(career, D.id), standing = politicsCopy.reputations[repute];
    const form = career.form || [], trait = ['feedback', 'aggression', 'ambition', 'professionalism', 'loyalty', 'ego', 'adaptability'];
    return '<div class="cDriver" style="--tc:' + css(t.col) + '"><div class="cId"><span class="cNum">' + D.num + '</span><div><h3>' + esc(D.name) + '</h3><p>' + esc(D.nation) + '  ·  age ' + D.age + '  ·  ' + (career.market.reserve?'Reserve':esc(t.name)) + '  ·  ' + esc(D.academy) + '</p></div>' +
      '<div class="cOvr"><b>' + ov + '</b><small>Overall</small><em class="' + (dOv > 0 ? 'up' : dOv < 0 ? 'down' : '') + '">' + (last ? signed(dOv, 2) + ' last race' : 'No races yet') + '</em></div></div>' +
      '<div class="cHead"><span>Rating</span><span></span><span>Now</span><span>Last race</span><span>Season</span></div>' + statRows(D, last ? last.rate.d : {}, base) +
      '<div class="cCols"><div><b>Form</b><div class="cForm5">' + (form.length ? form.map(s => '<i class="' + (s >= 0 ? 'up' : 'down') + '" style="--h:' + Math.min(100, 12 + Math.abs(s) * 22).toFixed(0) + '%" title="' + signed(s, 2) + '"></i>').join('') : '<p class="cNote">Shows after your first race.</p>') + '</div>' +
      (last ? '<b>Last race  /  ' + esc(trackInfo(last.track).name) + '</b><ul class="cNotes">' + (last.rate.notes.length ? last.rate.notes : ['A quiet race']).map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '') + '</div>' +
      '<div><b>Personality  /  ' + esc(SIM.career.politics.character(D)) + '</b><p>' + esc(politicsCopy.characters[SIM.career.politics.character(D)]) + '</p><div class="cTraits"><span>Wet pace<b>' + SIM.weather.talent(D) + '</b></span>' + trait.map(k => '<span>' + k[0].toUpperCase() + k.slice(1) + '<b>' + Math.round(D[k]) + '</b></span>').join('') + '</div>' +
      '<b>Reputation' + (repute ? '  /  ' + esc(standing[0]) : '') + '</b><p>' + esc((repute ? '' : standing[0] + '. ') + standing[1]) + '</p><b>Programme</b><p>' + esc(D.academy) + '</p></div></div></div>';
  }
  /*MARKET_UI*/
  /*LADDER_UI*/
  /*DEVELOPMENT_UI*/
  /*NEWS_COPY*/
  /*NEWS_UI*/
  /*HISTORY*/
  /*POLITICS_UI*/
  /*CAREER_UI*/
  function renderCareer() {
    newCareerBack=null;
    careerUI.home();
  }
  function abandonCareer(){
    if(!confirm('Abandon this career? All its results are deleted.'))return;
    career=null;saveCareer();renderCareer();$('cFirst')?.focus();
  }
  function raceCareerRound() {
    if (!career || career.market?.reserve || SIM.career.done(career)) return;
    S.track = SIM.career.trackOf(career); S.team = career.team; S.seat = career.seat; S.mode = 'race';
    if (S.track !== T.id) { save(); location.hash = 'series=' + SER.id + '&track=' + S.track + '&go=career'; boot2(); location.reload(); return; }
    // one-shot qualifying sets the grid; its results screen leads to the strategy screen, then the race
    careerRace={season:career.season,round:career.round,recorded:false,format:SIM.career.format(career),laps:SIM.career.laps(career)};
    qualifying=null;syncMenu();
    if(JR && career.featureGrid){
      const grid=career.featureGrid;
      qualifying={grid,position:grid.indexOf(-1)+1,options:sessionOptions()};
      openPlan();
    }else beginQualifying();
  }
  // Store the round once the player has finished or retired. Cars still running get a short
  // fast-forward so the order settles; whatever is left is classified where it runs.
  function finishCareerRound() {
    const c = careerRace;
    if (!c || c.recorded || !race || race.mode !== 'race' || !career) return;
    if (!(race.player.finished || race.player.out)) return;
    if (career.season !== c.season || career.round !== c.round) return;
    const until = performance.now() + 1500;
    while (!race.cars.every(x => x.finished || x.out) && performance.now() < until) for (let k = 0; k < 240; k++) SIM.update(race, SIM.H);
    race.events.length = 0;
    if(!SIM.career.record(career,race))return;
    c.recorded=true;cView=NOF1?'path':'driver';saveCareer();
  }
  function activeMode(btn) {
    for(const el of document.querySelectorAll('.mode:enabled'))el.classList.toggle('selected',el===btn);
  }
  function visit(next,from='home') {
    if(race)return;
    if(next==='career' && otherSeries){switchCareer(otherSeries);return;}
    if(next==='spectate'&&S.track!==T.id){
      save();location.hash='series='+SER.id+'&track='+S.track+'&go=watch';boot2();location.reload();return;
    }
    const old=page;
    previous=from;page=next;
    if(watch!==(page==='spectate')){
      watch=page==='spectate';if(watch)AU.init(true);
      startAttract();
    }
    const home=page==='home', setup=page==='session';
    if(page==='livery')viewpoint('side');
    if(page==='drivers') driverBook.open();
    if(page==='career') renderCareer();
    badge();
    $('menu').dataset.page=page;
    document.querySelectorAll('[data-view]').forEach(e=>e.hidden=e.dataset.view!==page);
    document.querySelectorAll('#nav button').forEach(e=>e.setAttribute('aria-current',e.dataset.to===(setup||page==='livery'?'home':page)?'page':'false'));
    $('go').hidden=!setup;$('applyChoice').hidden=home||setup||watch||page==='career';
    $('venue').hidden=$('prompts').hidden=!home;
    $('backGrid').hidden=home;
    $('applyChoice').textContent=page==='drivers'?'Take seat':previous==='session'?'Back to setup':page==='settings'||page==='livery'?'Done':'Confirm';
    $('liveTrack').textContent=T.name;
    $('pitHelp').textContent=pitActions.map(a=>keyText(S.pitKeys[a])+'  '+pitLabels[a]).join('    /    ');
    $('sessionName').textContent=(isRace()?(KART?'OK Final':JR?SER.id.toUpperCase()+' '+(S.f2format==='sprint'?'Sprint':'Feature')+' Race':'Quick Race'):(KART?'Kart practice':JR?SER.id.toUpperCase()+' Practice':'Practice'));
    $('menu').querySelector('[data-view="'+page+'"]').scrollTop=0;
    lastPreview=-Infinity;
    if(home){activeMode($(lastMode));focusChoice($(lastMode));}
    else if(page==='drivers')driverBook.focus();
    else if(page==='career')focusChoice($('cRace')||$('cpOffers')||$('cFirst')||$('cNext'));
    else if(page==='livery')focusChoice(document.querySelector('[data-viewpoint=side]'));
    else if(setup)focusChoice(document.querySelector('[data-pick="'+old+'"]')||$('go'));
    else if(page==='settings')focusChoice(document.querySelector('[data-tab][aria-pressed=true]'));
    else if(watch)focusChoice(document.querySelector('#spectate button'));
    else focusChoice(document.querySelector('[data-view="'+page+'"] input:checked'));
    save();
  }
  function options(tab) {
    document.querySelectorAll('[data-tab]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.tab===tab)));
    document.querySelectorAll('.optionPanel').forEach(e=>e.hidden=e.id!==tab);
  }
  options('driving');
  document.querySelectorAll('[data-tab]').forEach(e=>e.onclick=()=>options(e.dataset.tab));
  document.querySelectorAll('[data-to]').forEach(e=>e.onclick=()=>visit(e.dataset.to,
    e.dataset.to!=='home'&&(page==='session'||previous==='session')?'session':'home'));
  document.querySelectorAll('[data-pick]').forEach(e=>e.onclick=()=>visit(e.dataset.pick,'session'));
  const backPage=()=>page==='drivers'?driverBook.back():page==='career'&&careerUI.back()?true:visit(previous);
  $('backGrid').onclick=backPage;
  $('applyChoice').onclick=()=>page==='drivers'?driverBook.takeSeat():visit(previous);
  for(const el of document.querySelectorAll('.mode:enabled')){
    el.addEventListener('pointerenter',()=>activeMode(el));
    el.addEventListener('focus',()=>activeMode(el));
  }
  $('modes').onpointerleave=()=>activeMode(document.activeElement.matches('.mode')?document.activeElement:$(lastMode));
  for(const mode of ['quick','practice']){
    $(mode).onclick=()=>{lastMode=mode;S.mode=mode==='quick'?'race':'practice';syncMenu();visit('session');};
  }
  $('watch').onclick=()=>{lastMode='watch';visit('spectate');};
  $('careerMode').onclick=()=>{lastMode='careerMode';visit('career');};
  function cycle(e,all,key) {
    if(!all.length)return;
    const dir=key==='ArrowUp'||key==='ArrowLeft'?-1:1;
    let i=all.indexOf(e)+dir;
    // Focus can rest on something that is not a control, such as a decision just taken: carry on from there
    if(e!==document.body&&!all.includes(e)){const next=all.findIndex(x=>e.compareDocumentPosition(x)&4);i=next<0?0:dir>0?next:next-1;}
    focusChoice(all[(i+all.length)%all.length]);
  }
  addEventListener('keydown',e=>{
    if(pitMenu.open||qLoad.open||radio.dialogOpen||e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.code,h=k==='ArrowLeft'||k==='ArrowRight',v=k==='ArrowUp'||k==='ArrowDown';
    const active=document.activeElement;
    if(race){
      const panel=paused?$('pause'):!$('results').classList.contains('hidden')?$('results'):null;
      if(panel&&(v||h)){e.preventDefault();cycle(active,[...panel.querySelectorAll('button:not(.hidden)')],k);}
      return;
    }
    if(e.repeat&&!h&&!v)return;
    if(page==='drivers' && driverBook.key(e))return;
    if(k==='Escape'){if(page!=='home')backPage();return;}
    if(k==='Enter'&&active.matches('.choices input,.cpPicker input')){e.preventDefault();(page==='career'?document.querySelector('#careerPage [data-step]'):$('applyChoice'))?.click();return;}
    if(page==='livery'){
      if(h){e.preventDefault();$(k==='ArrowLeft'?'lookPrev':'lookNext').click();}
      else if(v){
        e.preventDefault();
        const buttons=[...document.querySelectorAll('[data-viewpoint]')];
        cycle(active,buttons,k);document.activeElement.click();
      }else if(k==='Equal'||k==='Minus')zoom(k==='Equal'?.15:-.15);
      return;
    }
    if(!h&&!v||active.matches('#newsTopic,#newsSearch,#hbJump,#mkClub,[data-hkey]')||
      page==='career'&&active.matches('select,input:not([type=radio])'))return;
    if(page==='career' && careerUI.arrows(active,k,h,e))return;
    if(active.closest('#nav')&&h){e.preventDefault();cycle(active,[...$('nav').children],k);return;}
    if(page==='home'){
      e.preventDefault();
      if(h)$(k==='ArrowLeft'?'prevTeam':'nextTeam').click();
      else cycle(active,[...document.querySelectorAll('#modes button:enabled')],k);
    }else if(active.closest('.tabs')&&h){
      e.preventDefault();cycle(active,[...active.parentElement.children].filter(b=>!b.disabled),k);document.activeElement.click();
    }else if(v&&!active.closest('.choices,.cpPicker')){
      const main=document.querySelector('[data-view="'+page+'"]');
      const els=[...main.querySelectorAll('button:enabled,select:enabled,input:not([type=radio]):enabled,input[type=radio]:checked,summary'),
        $('applyChoice'),$('go')].filter(x=>x.getClientRects().length);
      if(els.length){e.preventDefault();cycle(active,els,k);}
    }
  });
  $('menu').addEventListener('change',e=>{
    if(e.target.closest('.choices') && e.target.getClientRects().length)focusChoice(e.target);
    save();
  });

  for(const [id,step] of [['prevTeam',-1],['nextTeam',1]])$(id).onclick=()=>{
    const teams=SIM.TEAMS, i=teams.findIndex(t=>t.id===S.team);
    document.querySelector('input[name=team][value="'+teams[(i+step+teams.length)%teams.length].id+'"]').click();
  };
  function boot2() { const d = document.createElement('div'); d.id = 'boot'; const t = SIM.TRACKS.find(x => x.id === S.track); d.innerHTML = `<div class="ld"><b>Slip<em>stream</em></b><span>Loading ${t ? t.name : ''}</span><i><s style="width:5%"></s></i></div>`; document.body.appendChild(d); }
  /*WEATHER_UI*/
  // ---------- Strategy desk and live pit wall ----------
  const pitMenu=$('strategy'), pitActions=['box','tyre','wing'];
  const pitLabels={box:'Call or cancel',tyre:'Next tyres',wing:'Front wing'};
  const defaultPitKeys={box:'KeyX',tyre:'KeyT',wing:'KeyG'}, defaultPitPad={box:12,tyre:15,wing:13};
  const keyText=v=>v.replace(/^(Key|Digit)/,'');
  const padText=v=>({1:'B / Circle',8:'Back',10:'L3',11:'R3',12:'D-pad ↑',13:'D-pad ↓',14:'D-pad ←',15:'D-pad →'})[v]||('Button '+v);
  // Keep existing pit bindings, even for players who previously chose H.
  const towerKey=['KeyH','KeyJ','KeyK','KeyN'].find(k=>!Object.values(S.pitKeys||{}).includes(k));
  const radioKeys=['KeyV','KeyY','KeyN','KeyU','KeyO','KeyZ','KeyJ','KeyK']
    .filter(k=>k!==towerKey&&!Object.values(S.pitKeys||{}).includes(k)).slice(0,4);
  const radioPad=[1,8,14,11].find(i=>!Object.values(S.pitPad||{}).includes(i));
  $('hudKeys').textContent=keyText(towerKey)+' / I';
  const availableKey=k=>k!==towerKey && (KART||!radioKeys.includes(k)) && /^(Key[A-Z]|Digit[0-9]|BracketLeft|BracketRight|Comma|Period|Slash|Minus|Equal)$/.test(k)
    && !/^Key[WASDQEFBCILRMP]$/.test(k);
  const availablePad=v=>Number.isInteger(v) && v>=0 && v<64 && (KART||v!==radioPad) && ![0,2,3,4,5,6,7,9,16].includes(v);
  function validBindings(map,test) {
    return map && pitActions.every(a=>test(map[a])) && new Set(pitActions.map(a=>map[a])).size===3;
  }
  if (!validBindings(S.pitKeys,availableKey)) S.pitKeys={...defaultPitKeys};
  if (!validBindings(S.pitPad,availablePad)) S.pitPad={...defaultPitPad};
  let draftPlan, binding=null, heldPad=false, pitTimer=0, lastDevice='keys';
  /*TEAM_RADIO*/
  function showBindings(note) {
    $('keySummary').textContent=pitActions.map(a=>keyText(S.pitKeys[a])+' '+({box:'Box',tyre:'Tyre',wing:'Wing'})[a]).join('   ·   ');
    $('bindingList').innerHTML=pitActions.map(a=>{
      const button=(device,name)=> {
        const active=binding?.device===device && binding.action===a;
        return '<button data-action="'+a+'" data-device="'+device+'" class="'+(active?'listening':'')+'">'+(active?'Press now…':name)+'</button>';
      };
      return '<div>'+pitLabels[a]+button('keys',keyText(S.pitKeys[a]))+button('pad',padText(S.pitPad[a]))+'</div>';
    }).join('');
    $('bindStatus').textContent=note||'Choose a key or controller button to rebind it.';
  }
  $('bindingList').onclick=e=>{
    const {action,device}=e.target.dataset;
    if(!action)return;
    binding={action,device};heldPad=true;
    showBindings('Press a '+(device==='keys'?'letter or number':'free controller button')+' or Esc to cancel.');
  };
  $('resetBindings').onclick=()=>{
    S.pitKeys={...defaultPitKeys};S.pitPad={...defaultPitPad};binding=null;save();showBindings();
  };
  function bindPit(value) {
    const {device,action}=binding, onPad=device==='pad', map=onPad?S.pitPad:S.pitKeys;
    if (!(onPad?availablePad:availableKey)(value)) {showBindings('Reserved or unsupported. Choose another.');return;}
    const other=pitActions.find(a=>map[a]===value);
    if (other) map[other]=map[action];
    map[action]=value;binding=null;save();showBindings('Saved');
  }
  addEventListener('keydown',e=>{
    if (!pitMenu.open || !binding)return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.code==='Escape'){binding=null;showBindings();return;}
    if(!e.repeat && binding.device==='keys')bindPit(e.code);
  },true);
  function detectBinding() {
    try {
      const gp=Array.from(navigator.getGamepads()).find(p=>p?.connected);
      if(!gp)return;
      const i=gp.buttons.findIndex(b=>b.pressed);
      if(i<0) heldPad=false;
      else if(!heldPad){pad.b[i]=true;bindPit(i);}
    } catch(e) {showBindings('Controller unavailable in this browser.');}
  }
  $('bindings').ontoggle=()=>{
    if($('bindings').open)pitMenu.scrollTop=pitMenu.scrollHeight;
    else {binding=null;showBindings();}
  };
  pitMenu.onclose=()=>{binding=null;keys.clear();};
  const isRace=()=>S.mode==='race';
  // F2 Feature Race: at least one stop and both a dry compound change (FIA F2 sporting rule; F3 has no such rule)
  const featureRule=()=>SER.mandatory&&!weatherUI.declared&&isRace()&&eventFormat()==='feature'&&LAPS()>=2;
  const planTyres=p=>new Set([p.start,...p.stops.map(x=>x.compound)]).size;
  function featureFix(p){
    if(!featureRule())return p;
    if(p.stops.length&&planTyres(p)>=2)return p;
    if(p.stops.length>=2){p.stops[p.stops.length-1].compound=p.start==='S'?'M':'S';return p;}
    // rebuild as one stop at half distance, each stint on the softest tyre that lasts it
    const laps=LAPS(), lap=clamp(Math.round(laps/2),1,laps-1);
    const pick=(n,ex)=>['S','M','H'].find(k=>k!==ex&&SIM.COMPOUNDS[k].life>=n)||(ex==='H'?'M':'H');
    p.start=pick(lap);p.stops=[{lap,compound:pick(laps-lap,p.start)}];
    return p;
  }
  function openPlan(){
    if (KART) { pitMenu.close?.(); startRace(); return; }   // no strategy in karting: one set of slicks, no pit lane
    const track=SIM.TRACKS.find(t=>t.id===S.track);
    const choice=weatherUI.desk();
    const old=S.planLaps===LAPS()&&S.strategy;
    const dryPlan=old&&!SIM.weather.wet(old.start)&&!old.stops?.some(s=>SIM.weather.wet(s.compound));
    draftPlan=featureFix(SIM.cleanPlan(dryPlan?old:SIM.strategy(LAPS()),LAPS()));
    const previous=SIM.cleanPlan(S.strategy,LAPS());
    draftPlan.wing=previous.wing;draftPlan.assist=previous.assist;
    if(!isRace()){draftPlan.start=Object.hasOwn(SIM.COMPOUNDS,S.practiceTyre)?S.practiceTyre:'S';draftPlan.stops=[];}
    if(SIM.weather.wet(choice)){draftPlan.start=choice;draftPlan.stops=[];}
    else if(!isRace()&&SIM.weather.wet(draftPlan.start))draftPlan.start='S';
    $('planTitle').textContent=JR && careerRace?(eventFormat()==='sprint'?'Sprint strategy':'Feature strategy'):isRace()?'Race strategy':'Practice setup';
    const start=qualifying?.position;
    const gridPos=raceGridSlot(start);
    $('planTrack').textContent=(start?'Grid P'+gridPos+(gridFlipped(start)?' (qualified P'+start+', reverse grid)':''):'02')+'   /   '+track.name+'   /   '+(isRace()?LAPS()+' laps':'Open session');
    $('confirmPlan').textContent=isRace()?'Go to grid':'Drive out';
    // In a career the pit wall already knows which car comes first if both plan the same lap
    const word=careerRace&&isRace()?politicsUI.raceNote():'';
    $('planGarage').hidden=!word;$('planGarage').textContent=word;
    $('pitAssist').checked=draftPlan.assist;$('pitWing').value=draftPlan.wing;
    $('bindings').open=false;showBindings();drawPlan();
    pitMenu.showModal();pitMenu.scrollTop=0;
  }
  $('cancelPlan').onclick=()=>pitMenu.close();
  pitMenu.addEventListener('close',()=>{
    if(!race && careerRace && career?.featureGrid){careerRace=null;qualifying=null;}
  });
  $('confirmPlan').onclick=()=>{
    if(isRace()){S.strategy=SIM.cleanPlan(draftPlan,LAPS());S.planLaps=LAPS();}
    else {
      S.practiceTyre=draftPlan.start;
      S.strategy={...SIM.cleanPlan(S.strategy,S.planLaps||LAPS()),assist:draftPlan.assist,wing:draftPlan.wing};
      if(!S.planLaps) S.planLaps=LAPS();
    }
    pitMenu.close();startRace();
  };
  function drawPlan() {
    const laps=LAPS(), stops=draftPlan.stops, tyres=[draftPlan.start,...stops.map(s=>s.compound)];
    $('stopCount').hidden=$('stintBar').hidden=!isRace();
    for(const b of $('stopCount').children) {
      b.setAttribute('aria-pressed',String(+b.dataset.stops===stops.length));
      b.disabled=+b.dataset.stops>=laps||(featureRule()&&+b.dataset.stops===0);
    }
    let timeline='', long=false, start=0;
    $('stintList').innerHTML=tyres.map((type,i)=>{
      const end=stops[i]?.lap||laps, spec=SIM.COMPOUNDS[type];
      if(end-start>spec.life)long=true;
      for(let j=start;j<end;j++)timeline+='<span style="--compound:'+spec.colour+'">L'+(j+1)+' · '+type+'</span>';
      let label='<b>Start</b>';
      if(i) {
        let opts='';
        for(let l=(stops[i-2]?.lap||0)+1;l<end;l++) opts+='<option value="'+l+'" '+(l===start?'selected':'')+'>L'+l+'</option>';
        label='<label>Box end<select data-stop="'+(i-1)+'" aria-label="Lap for stop '+i+'">'+opts+'</select></label>';
      }
      start=end;
      const buttons=Object.entries(SIM.COMPOUNDS).map(([k,t])=>
        '<button data-tyre="'+k+'" data-stint="'+i+'" aria-pressed="'+(type===k)+'" style="--compound:'+t.colour+'"><i>'+k+'</i><span>'+t.name+'<small>~'+Math.floor(t.life)+' laps</small></span></button>').join('');
      return '<div class="stint">'+label+buttons+'</div>';
    }).join('');
    $('stintBar').innerHTML=timeline;
    const illegal=featureRule()&&(!stops.length||planTyres(draftPlan)<2);
    const only=SIM.COMPOUNDS[draftPlan.start], spent=isRace()&&!stops.length&&laps>3&&laps/only.life>.9&&only.name;
    $('planNote').classList.toggle('warn',(long||illegal)&&isRace());
    $('planNote').textContent=illegal?'Feature Race rule: make one stop and use two different compounds, or take a 30 s penalty.':long&&isRace()?'A stint exceeds the expected tyre life. Grip will drop sharply.':spent?spent+' tyres will be almost worn out by the flag. Expect a slow last lap.':featureRule()?'Feature Race: one stop and two compounds are mandatory. No tyre blankets in F2, so new tyres start cold.':JR&&isRace()?(SER.mandatory?'Sprint Race: no mandatory stop.':'No mandatory stop in '+SNAME+'.')+' No tyre blankets in '+SER.id.toUpperCase()+', so new tyres start cold.':'Soft has the most grip. Hard lasts longest. Sliding wears tyres faster.';
    const advice=weatherUI.advice(tyres[0]);
    if(advice&&!illegal){$('planNote').textContent=advice;$('planNote').classList.toggle('warn',advice.includes('risk')||advice.includes('overheat')||advice.includes('too deep'));}
    const wt=(3.25*SER.pitScale).toFixed(2), wing={auto:'Auto replaces a badly damaged front wing (+'+wt+'s).',change:'A new wing adds '+wt+'s at every stop.',keep:'The crew will leave the front wing as it is.'};
    $('planHelp').textContent=(draftPlan.assist?'Auto turn-in for scheduled or called stops. ':'Reach the pit-side edge by the yellow BOX line for guided service. ')+wing[draftPlan.wing];
    if(stops.length)$('planHelp').textContent+=JR?' Allow 3–4s for a tyre change, plus lane travel.':' Allow 2–3s for a clean tyre change, plus lane travel.';
    $('stintSummary').textContent=tyres.map(k=>SIM.COMPOUNDS[k].name).join('  →  ')+(stops.length?'  ·  Box '+stops.map(s=>'L'+s.lap).join(', '):isRace()?'  ·  No planned stop':'  ·  Call in any lap');
  }
  $('stopCount').onclick=e=>{
    const b=e.target.closest('button');
    if(b){const preset=SIM.strategy(LAPS(),+b.dataset.stops);draftPlan.start=preset.start;draftPlan.stops=preset.stops;featureFix(draftPlan);drawPlan();}
  };
  $('stintList').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const {stint,tyre}=b.dataset;
    if(+stint===0)draftPlan.start=tyre;else draftPlan.stops[+stint-1].compound=tyre;
    drawPlan();
    $('stintList').children[+stint].querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  $('stintList').onchange=e=>{draftPlan.stops[+e.target.dataset.stop].lap=+e.target.value;drawPlan();};
  $('pitAssist').onchange=e=>{draftPlan.assist=e.target.checked;drawPlan();};
  $('pitWing').onchange=e=>{draftPlan.wing=e.target.value;drawPlan();};
  function issuePit(action,device) {
    if (race.mode==='osq') return;
    const p=race.player.pit;
    lastDevice=device;
    if(!SIM.pitCommand(race,action)){toast(p?.phase?'Pit service committed':'Pit window closed',1000);return;}
    radio.clear();
    pitTimer=0;
    toast(action==='box'?(p.call?'Box this lap':'Pit call cancelled'):action==='tyre'?'Fit '+SIM.COMPOUNDS[p.next].name+' tyres':'Front wing · '+p.wing,1150);
  }
  function pitHud(c,dt){
    const p=c.pit;
    if((pitTimer-=dt)>0)return;
    pitTimer=p?.phase ? .045 : .15;
    const hidden=KART||race.mode==='osq'||!p||c.finished||c.out;
    $('pitHud').hidden=hidden;
    if(hidden){$('pitBanner').hidden=true;return;}
    const phase=p.phase, spec=SIM.COMPOUNDS[p.compound], stop=p.plan.find(s=>s.lap>c.lap);
    const key=a=>lastDevice==='pad'?padText(S.pitPad[a]).replace('D-pad ','').split(' / ')[0]:
      ({BracketLeft:'[',BracketRight:']',Period:'.',Comma:',',Minus:'-',Equal:'=',Slash:'/'})[S.pitKeys[a]]||keyText(S.pitKeys[a]);
    const left=Math.round(100*(1-p.wear));
    if($('pitRubber').textContent!==p.compound)$('pitHud').style.setProperty('--compound',spec.colour);
    showText($('pitRubber'),p.compound);
    showText($('pitHealth'),spec.name+'  '+left+'%');
    showText($('pitCount'),p.history.length+(p.history.length===1?' stop':' stops'));
    $('wearRail').firstChild.style.transform='scaleX('+(1-p.wear)+')';
    const b=$('pitCall');
    b.style.color=phase||p.call?'#ffd054':left<20?'#ff666f':'';
    showText(b,phase?'Pit lane':p.call?'Box this lap':c.lap>=race.laps?'Final lap':stop?'Box end of lap '+stop.lap:left<20?'Tyres worn':'No stop planned');
    if(!phase && c.lap>=race.laps){
      showText($('cmdBox'),'Pit window closed');
      showText($('cmdTyre'),'');showText($('cmdWing'),'');
    } else if (!phase || phase==='entry' || phase==='lane' || phase==='queue') {
      showText($('cmdBox'),phase?'In pit':key('box')+(p.call?' Cancel':' Box'));
      showText($('cmdTyre'),key('tyre')+' '+SIM.COMPOUNDS[p.next].name);
      showText($('cmdWing'),key('wing')+' '+p.wing);
    } else {
      showText($('cmdBox'),p.change?'Wing + tyres':'Tyres only');
      showText($('cmdTyre'),'');
      showText($('cmdWing'),phase==='service'?'Working':p.last.toFixed(2)+'s');
    }
    const dist=SIM.pitDistance(c);
    const warn=p.call && c.lap>0 && dist<550;
    $('pitBanner').hidden=!phase && !warn;
    if(!phase&&!warn)return;
    let title,desc;
    const lane=T.pit.side>0?'left':'right';
    $('pitProgress').hidden=phase!=='service';
    if(!phase) {
      title=(p.assist?'Pit assist':'Keep '+lane)+' · '+Math.ceil(dist)+' m';
      desc=p.assist?'Automatic turn-in on the '+lane:'Move to the '+lane+' edge now';
    } else if(phase==='service') {
      const wing=p.change && p.elapsed>=p.tyreTime;
      title=(wing?'Front wing':'Tyre change')+' · '+p.elapsed.toFixed(2)+'s';
      desc=SIM.COMPOUNDS[p.next].name+(p.change?'  +  new wing':'  ·  tyres only');
      if(!wing && p.elapsed>3)desc='Slow stop  ·  '+desc;
      $('pitProgress').firstChild.style.transform='scaleX('+p.elapsed/p.service+')';
    } else if(phase==='queue'||phase==='release'){
      title=phase==='queue'?'Teammate in box':'Hold for traffic';desc='Waiting for a safe release';
    } else if(phase==='exit'||phase==='merge'){
      title=phase==='merge'?'Take control in '+Math.ceil(Math.max(0,T.pit.merge-p.d))+' m':c.u<.5?'Waiting for traffic':'Pit exit';
      desc=p.quality+' stop  ·  '+p.last.toFixed(2)+'s  ·  '+spec.name;
    } else {
      title='Box in '+Math.ceil(p.box-p.d)+' m';
      desc='Limiter 80 km/h  ·  '+SIM.COMPOUNDS[p.next].name+'  ·  Wing '+p.wing;
    }
    showText($('pitHeadline'),title);showText($('pitDetail'),desc);
  }

  // ---------- One-shot qualifying ----------
  let qualifying = null, ghost = null;
  if (NOF1) { $('hint').textContent = 'C Camera · L Line · R Rejoin · Esc Pause'; $('ers').style.display = 'none'; $('aids').children[2].title = KART ? 'Front fairing' : 'DRS'; }
  const qLoad = $('qLoad'), normalHint = $('hint').textContent+(KART?'':' · '+keyText(radioKeys[0])+' Radio');
  function sessionOptions() {
    return {...weatherUI.config(),team:S.team, seat:+S.seat, opp:careerRace?SIM.DRIVERS.length-1:+S.opp, diff:S.diff/100,
      auto:S.auto, assist:{abs:S.abs,tc:S.tc,steer:S.steer}, damage:+S.damage,
      stewards:+S.stewards, format:JR?eventFormat():undefined, seed:1+Math.floor(Math.random()*1000000),
      designs:careerRace&&career?SIM.career.development.specs(career):undefined,
      // who the garage favours, what is at stake and who has fallen out: the pit wall's calls come from this
      politics:careerRace&&career?SIM.career.politics.brief(career)||undefined:undefined,
      roster:careerRace&&career?SIM.career.roster(career):undefined};   // your own driver in your career seat
  }
  function runGridWorker() {
    self.onmessage = ({data}) => {
      const sim = createSimulation(data.snapshot), laps = sim.qualify(data.options);
      for (;;) {
        const step = laps.next();
        if (step.done) {
          const result = step.value;
          self.postMessage({result}, result.replay ? [result.replay.buffer] : []);
          return;
        }
        if (step.value) self.postMessage(step.value);
      }
    };
  }
  function stopGridWorker(q) {
    q.worker?.terminate();
    if (q.url) URL.revokeObjectURL(q.url);
    q.worker = q.url = null;
  }
  function cancelQualifying() {
    if (!qLoad.open) return;
    stopGridWorker(qualifying);
    qualifying = null;
    const back = !race && careerRace; if (!race) careerRace = null;   // a career round given up before it began
    qLoad.close();
    (back ? $('cRace') || $('go') : $('go')).focus();
  }
  $('qCancel').onclick = cancelQualifying;
  qLoad.oncancel = e => { e.preventDefault(); cancelQualifying(); };
  function beginQualifying() {
    if (qLoad.open) return;
    save();
    if (S.track !== T.id) {
      location.hash = 'series='+SER.id+'&track='+S.track+'&go=osq'; boot2(); location.reload(); return;
    }
    const q = qualifying = {options:sessionOptions(), visible:S.qualifying==='ghost'};
    const {opp} = q.options;
    $('qVenue').textContent = T.name+'   /   '+diffName(S.diff)+' '+S.diff+'%';
    const wx=SIM.weather, qw=wx.init(q.options,true), qt=wx.compound(qw.mean*.82+qw.max*.18);
    $('qBrief').textContent = wx.label(qw.intensity)+' · One standing lap on '+SIM.COMPOUNDS[qt].name.toLowerCase()+' tyres. Your time starts at lights out. '+
      (q.visible ? 'Chase the fastest AI ghost.' : 'You have the track to yourself.');
    $('qCancel').textContent = careerRace ? 'Back to career' : 'Back to setup';
    $('qProgress').max = opp; $('qProgress').value = 0;
    $('qCount').textContent = '0 / '+opp;
    qLoad.showModal();
    function report(data) {
      if (qualifying !== q) return;
      if (data.result) {
        stopGridWorker(q);
        Object.assign(q, data.result);
        q.target = q.rows.find(row=>row.time!==null);
        qLoad.close();
        startRace(true);
      } else {
        $('qProgress').value = data.completed;
        $('qCount').textContent = data.completed+' / '+data.total;
      }
    }
    // Some local-file policies block blob workers. Keep the same simulation
    // responsive and cancellable there by yielding between short bursts.
    function fallback() {
      if (qualifying !== q || q.fallback) return;
      q.fallback = true;
      stopGridWorker(q);
      const laps = SIM.qualify(q.options);
      function slice() {
        if (qualifying !== q) return;
        const end = performance.now()+8;
        do {
          const step = laps.next();
          if (step.done) { report({result:step.value}); return; }
          if (step.value) report(step.value);
        } while (performance.now()<end);
        setTimeout(slice, 0);
      }
      setTimeout(slice, 0);
    }
    try {
      const code = [createSimulation.toString(), '\n(', runGridWorker.toString(), ')()'];
      q.url = URL.createObjectURL(new Blob(code, {type:'text/javascript'}));
      const worker = q.worker = new Worker(q.url);
      worker.onmessage = e => { if (worker === q.worker) report(e.data); };
      worker.onerror = e => { e.preventDefault(); if (worker === q.worker) fallback(); };
      worker.postMessage({snapshot:SIM.qualifyingSnapshot(q.options), options:q.options});
    } catch { fallback(); }
  }
  function updateGhost(R) {
    const q = qualifying;
    if (!q.visible || !q.replay || R.playerDone || R.t >= q.target.time || R.state !== 'run') {
      if (ghost) ghost.visible = false;
      return;
    }
    // A single translucent proxy. It has no tyres, slipstream or collisions in SIM.
    if (!ghost) {
      ghost = add(shadowBody, new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, uniforms:{fade:{value:0}},
        vertexShader:'varying float rim; void main(){ vec4 v=modelViewMatrix*vec4(position,1.);'+
          'rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz))); gl_Position=projectionMatrix*v; }',
        fragmentShader:'varying float rim; uniform float fade; void main(){'+
          'float f=rim*rim; gl_FragColor=vec4(mix(vec3(.05,.62,.9), vec3(.7,1.,1.), f), (.27+.48*f)*fade); }'
      }), false, false);
      ghost.name = 'Qualifying ghost';
    }
    const a = q.replay, frame = R.t*SIM.ghostHz, i = Math.min(Math.floor(frame)*4,a.length-8);
    const mix = (R.t-i/(4*SIM.ghostHz))/(Math.min(q.target.time,(i/4+1)/SIM.ghostHz)-i/(4*SIM.ghostHz));
    const x = a[i]+mix*(a[i+4]-a[i]), z = a[i+1]+mix*(a[i+5]-a[i+1]);
    const dh = a[i+6]-a[i+2], h = a[i+2]+mix*Math.atan2(Math.sin(dh),Math.cos(dh));
    const d = a[i+3]+mix*(a[i+7]-a[i+3]), j = T.w(Math.floor(d/T.ds)), k = T.w(j+1);
    const slope = (T.y[k]-T.y[j])/T.ds;
    ghost.position.set(x,T.y[j]+slope*(d-Math.floor(d/T.ds)*T.ds),z);
    ghost.rotation.set(-Math.atan(slope),h,0,'YXZ');
    // Fade out through the player, especially in cockpit view at the start.
    const fade = clamp((Math.hypot(x-R.player.x,z-R.player.z)-4)/6,0,1);
    ghost.material.uniforms.fade.value = fade;
    ghost.visible = fade > 0;
  }
  function ghostDelta(c, t) {
    const a = qualifying.replay, d = SIM.total(c)-T.len;
    if (!a || d < 1 || c.lapInv || c.out) return null;
    if (c.finished) return c.finishT-qualifying.target.time;
    // Compare at the same distance around the circuit, even with the ghost hidden.
    let lo=0, hi=a.length/4-1;
    while (hi-lo>1) {
      const mid=(hi+lo)>>1;
      if (a[mid*4+3]<d) lo=mid; else hi=mid;
    }
    const start = a[lo*4+3], span = a[hi*4+3]-start;
    const mix = span>0 ? clamp((d-start)/span,0,1) : 0;
    const t0=lo/SIM.ghostHz, t1=Math.min(hi/SIM.ghostHz,qualifying.target.time);
    return t-(t0+mix*(t1-t0));
  }
  function ghostLabel() {
    return !qualifying.replay ? 'No valid AI time' : 'Ghost  /  '+(qualifying.visible?'On':'Off');
  }
  function setupQualifyingHud() {
    const q=qualifying, lead=q.target, team=SIM.TEAMS.find(t=>t.id===lead?.team);
    $('qDriver').textContent=lead?.name || 'No time set';
    $('qDriver').style.borderColor=team?css(team.col):'var(--dim)';
    $('qTime').textContent=lead?fmt(lead.time):'–';
    $('qStatus').textContent=ghostLabel()+'   ·   '+SIM.COMPOUNDS[race.player.pit.compound].name+' tyres   ·   1 lap';
    $('hint').textContent=(lead ? keyText(towerKey)+' Ghost   ·   ' : '')+'C Camera   ·   L Line   ·   Esc Pause';
  }
  function qualifyingEvent(R,e) {
    const q = qualifying, c=R.player;
    if (e.type==='sector') {
      const ref=q.target?.sectors[e.i];
      const best=q.rows.every(r=>!r.time || e.t<=r.sectors[e.i]);
      const colour=c.lapInv?'var(--red)':best?'var(--pur)':e.t<=ref?'var(--grn)':'var(--yel)';
      secEls[e.i].style.background=colour;
      if (e.i<2 && !c.lapInv) {
        const diff=ref ? '   '+(e.t<=ref?'−':'+')+Math.abs(e.t-ref).toFixed(3) : '';
        toast('Sector '+(e.i+1)+' · '+e.t.toFixed(3)+'s'+diff,1800,colour,'time',2);
      }
      return true;
    }
    if (e.type!=='finish' && e.type!=='retire') return false;
    const row=SIM.qualifyingRow(c);
    q.results=SIM.qualifyingOrder([...q.rows,row]);
    q.grid=q.results.map(r=>r.di);
    q.position=q.grid.indexOf(-1)+1;
    const valid=row.time!==null;
    if (valid) AU.cheer(1);
    toast((valid?fmt(row.time):row.reason)+(gridFlipped(q.position)?' · Qualified P'+q.position+' · Sprint grid P'+raceGridSlot(q.position):' · Grid position P'+raceGridSlot(q.position)),1300,
      valid?'white':'var(--yel)',valid?'flag':'warn',5);
    setTimeout(()=>{if (race===R) showResults();},valid?1300:600);
    return true;
  }
  function qualifyingResults() {
    const {results,position}=qualifying, me=results[position-1];
    $('resEvent').textContent=(careerRace?'Career  /  Season '+careerRace.season+'  /  Round '+(Math.floor(careerRace.round/(JR?2:1))+1)+'  /  ':'')+T.name+'  /  One-shot qualifying  /  '+(me.time?fmt(me.time):'No valid lap');
    $('resNote').hidden=!gridFlipped(position);$('resNote').textContent=gridFlipped(position)?flipNote(position):'';
    $('resTitle').textContent=JR && eventFormat()==='sprint'?
      careerRace?'Sprint P'+raceGridSlot(position)+'  /  Feature P'+position:'Qualified P'+position+'  /  Sprint P'+raceGridSlot(position):position===1 && me.time ? 'Pole position' : 'Starting P'+position+' of '+results.length;
    const best=[0,1,2].map(i=>Math.min(...results.filter(r=>r.time).map(r=>r.sectors[i])));
    const rows=results.map((r,k)=>{
      const team=SIM.TEAMS.find(t=>t.id===r.team);
      const sectors=r.sectors.map((t,i)=>'<td class="n"><span class="'+
        (r.time && t===best[i]?'pur':'')+'">'+(t?t.toFixed(3):'–')+'</span></td>').join('');
      const gap=r.time && k ? '+'+(r.time-results[0].time).toFixed(3) : '–';
      return '<tr class="'+(r===me?'me':'')+'"><td>'+(k+1)+'</td><td><i class="qStripe" style="background:'+
        css(team.col)+'"></i>'+r.name+'</td><td class="qTeam">'+team.name+'</td>'+sectors+
        '<td class="n qLap">'+(r.time?fmt(r.time):r.reason)+'</td><td class="n">'+gap+'</td></tr>';
    });
    $('resTable').innerHTML='<tr><th>Grid</th><th>Driver</th><th>Team</th>'+
      ['S1','S2','S3','Time','Gap'].map(s=>'<th class="n">'+s+'</th>').join('')+'</tr>'+rows.join('');
    lastTable=''; resultsFinal=true; AU.quiet();
  }


  function startRace(osq=false) {
    if (S.track !== T.id) { save(); location.hash = `series=${SER.id}&track=${S.track}&go=${S.mode}`; boot2(); location.reload(); return; }
    if(cam.view)cam.clearViewOffset();
    save(); clearInterval(resTimer);
    resultsFinal = false; resetSample(2); hudT = ersT = 0; meterTime = longest = meterFrames = 0; redraw = true;
    pitTimer=0;
    weatherUI.reset();
    const strategy=KART?undefined:S.mode==='race'?SIM.cleanPlan(S.planLaps===LAPS()?S.strategy:SIM.strategy(LAPS()),LAPS()):
      {...S.strategy,start:S.practiceTyre||'S',stops:[]};
    const opts=qualifying?.options || sessionOptions();
    race = SIM.createRace({...opts, mode:osq?'osq':S.mode, strategy, grid:qualifying?.grid});
    radio.start(race,careerRace?career:null);
    if (ghost) ghost.visible=false;
    $('hud').classList.remove('full','solo');
    $('hud').classList.toggle('osq',osq);
    $('bRestart').classList.toggle('hidden',osq);
    $('bRetire').textContent=osq?'End qualifying':'Retire from the race';
    $('bAgain').textContent=osq?(KART?'Start the final':'Race strategy'):careerRace?'Continue career':'Race again';
    if (osq) setupQualifyingHud();
    else $('hint').textContent=normalHint;
    attract = null; setCars(race); notes.splice(0).forEach(n => n.el.remove()); bestSec = [0, 0, 0]; secEls.forEach(e => e.style.background = ''); lineFrom = -1;
    kb.st = kb.th = kb.br = 0; camMode = 0; snapChase=true; camYaw = race.player.h; paused = false; acc = 0; resumeT = 0;
    ['menu', 'pause', 'results'].forEach(id => $(id).classList.add('hidden')); $('hud').classList.remove('hidden');
    $('toast').classList.remove('show'); toastT = 0;
    AU.init(false); AU.menu(false); AU.reset();
    if (S.mode !== 'race') toast('Practice · lap timing starts at the line · '+(KART?'one set of tyres, no pit lane':JR?'DRS free in the zones':'Overtake always armed'), 2400);
  }
  function toMenu() {
    radio.clear();
    finishCareerRound();
    const back=careerRace?'career':'home'; careerRace=null;
    qualifying=null;
    if (ghost) ghost.visible=false;
    resultsFinal = false; AU.menu(true); race = null; paused = false; resumeT = 0; clearInterval(resTimer); lineMesh.visible = false; ['pause', 'results', 'hud'].forEach(id => $(id).classList.add('hidden')); $('menu').classList.remove('hidden'); watch=false;startAttract();visit(back); }
  function setPause(p) {
    if (!race || !$('results').classList.contains('hidden')) return;
    paused = p; $('pause').classList.toggle('hidden', !p);
    // back into a live session: five red lights first (not at the start, under a red flag or once the player is done)
    const pc = race.player, live = (race.state === 'run' || race.state === 'rolling') && !race.playerDone && !pc.finished && !pc.out;
    resumeT = !p && live ? RESUME : 0; resumeAt = performance.now() + RESUME * 1000; lastLights = -1;
    if (p) $('lights').classList.add('hidden');
    $('bRetire').classList.toggle('hidden', race.mode === 'practice' || race.player.finished || race.player.out);
    resetSample();
    if (AU.on) {
      if (p) AU.ctx?.suspend().catch(() => {});
      else AU.init(false);
    }
    if(p){
      $('pauseTrack').textContent=T.name;
      $('pauseInfo').textContent=race.mode==='osq'?'One-shot qualifying   /   '+(race.player.lapInv?'Lap deleted':'One attempt'):race.mode==='race'?'Lap '+clamp(race.player.lap,1,race.laps)+' / '+race.laps+'   ·   P'+(SIM.standings(race).indexOf(race.player)+1):'Practice';
      $('bTower').classList.toggle('hidden',race.mode==='osq' && !qualifying.replay);
      $('bTower').textContent=race.mode==='osq'?ghostLabel():'Timing tower  /  '+(S.towerSize==='full'?'Full grid':'Compact');
      $('bResume').focus();
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && race && !paused) setPause(true); });
  function setSound(on) {
    const changed = AU.on !== on;
    S.sound = on; AU.on = on;
    if (changed && on && !paused) AU.init(!race);
    if (!on && AU.ctx) AU.ctx.suspend().catch(() => {});
    AU.apply(); save();
    $('aSound').checked = on; $('bSound').textContent = on ? 'Sound on' : 'Sound off'; $('sVol').disabled = !on;
  }
  function toggleTower(){
    if (race?.mode==='osq') {
      if (!qualifying.replay || race.playerDone) return;
      qualifying.visible=!qualifying.visible;
      if (!race.player.lapInv) setupQualifyingHud();
      $('bTower').textContent=ghostLabel();
      if (!paused) toast(ghostLabel(),1000);
      hudT=0;redraw=true;
      return;
    }
    S.towerSize=S.towerSize==='full'?'compact':'full';save();
    $('bTower').textContent='Timing tower  /  '+(S.towerSize==='full'?'Full grid':'Compact');
    document.querySelector('input[name=towerSize][value="'+S.towerSize+'"]').checked=true;
    hudT=0;redraw=true;
  }
  $('bTower').onclick=toggleTower;
  $('bSound').onclick = () => setSound(!S.sound);
  $('aSound').onchange = e => setSound(e.target.checked);
  $('sVol').value = S.vol; $('vVol').textContent = S.vol + '%';
  $('sVol').oninput = e => { S.vol = +e.target.value; AU.vol = S.vol / 100; AU.apply(); $('vVol').textContent = S.vol + '%'; save(); };
  $('bResume').onclick = () => setPause(false); $('bRestart').onclick = () => { if (race?.mode!=='osq') startRace(); }; $('bQuit').onclick = toMenu;
  $('bRetire').onclick = () => { if (!race) return; SIM.retire(race.player, race); setPause(false); };
  $('bAgain').onclick = () => race?.mode==='osq' ? openPlan() : careerRace ? toMenu() : startRace(); $('bMenu').onclick = toMenu;

  /*DRIVER_BOOK*/

  // garage: eleven teams, each car with its own specs and figures measured from its physics
  const STATS = SIM.carStats(), pct = x => (x * 100).toFixed(1) + '%', kw = x => `${Math.round(x)} kW<small>${Math.round(x * 1.341)} hp</small>`;
  const sur = n => n.split(' ').slice(1).join(' '), nth = k => k + (['th', 'st', 'nd', 'rd'][(k % 100 > 10 && k % 100 < 14) ? 0 : k % 10] || 'th');
  $('teams').innerHTML = STATS.map((st, i) => { const t = st.t, names = SIM.DRIVERS.slice(i * SEATS, i * SEATS + SEATS).map(d => sur(d[0]));
    return `<label><input type="radio" name="team" value="${t.id}"><span class="tt" style="--tc:${css(t.col)}">${LIVERIES.crest(t.id)}<b>${t.name}</b><em>${names.join(' · ')}</em><small>${KART ? t.short + ' chassis · ' + t.puName : JR ? 'Spec car' : t.puName + ' power'} · ${nth(t.last)} in 2026</small></span></label>`; }).join('');
  function seats() {
    const i = SIM.TEAMS.findIndex(t => t.id === S.team);
    $('seats').innerHTML = [...Array(SEATS).keys()].map(k => `<label><input type="radio" name="seat" value="${k}"${+S.seat === k ? ' checked' : ''}><span>${SIM.DRIVERS[i * SEATS + k][0]}</span></label>`).join('');
    document.querySelectorAll('input[name=seat]').forEach(r => r.onchange = () => { S.seat = +r.value; previewInfo(); driverBook.seatLabel(); AU.click(); });
  }
  // The garage directory draws on demand from the same contracts as the car.
  let displayedLivery;
  function showPartners(l){
    displayedLivery=l;
    const grid=$('contracts');
    const partners=[...new Set(Object.values(l.deals).filter(Boolean))];
    $('partnerCount').textContent='Team partners  /  '+partners.length;
    if(!$('partners').open||grid.dataset.key===l.key)return;
    grid.dataset.key=l.key;
    grid.replaceChildren();
    for(const key of partners){
      const [name,,,copy]=LIVERIES.brands[key],tile=document.createElement('div');
      const mark=document.createElement('canvas');
      mark.width=410;mark.height=86;mark.setAttribute('aria-label',name);
      LIVERIES.logo(mark.getContext('2d'),key,205,43,334,55);
      tile.append(mark);
      const description=document.createElement('small');
      const positions=Object.keys(l.deals).filter(slot=>l.deals[slot]===key);
      description.textContent=copy||[...new Set(positions.map(k=>LIVERIES.where(l.id,k)).filter(Boolean))].join(' · ');
      tile.append(description);grid.append(tile);
    }
  }
  $('partners').ontoggle=()=>{if(displayedLivery)showPartners(displayedLivery);};
  function showTeam() {
    const st = STATS.find(x => x.t.id === S.team) || STATS[4], t = st.t;
    $('garage').style.setProperty('--tc', css(t.col));
    if (NOF1) document.querySelector('#garage .gh small').textContent = SNAME + '  /  Team selection';
    $('gRank').textContent = `${t.name} · ${st.rank === 1 ? 'fastest' : st.rank === STATS.length ? 'slowest' : 'predicted ' + nth(st.rank)} of ${STATS.length} on pace`; seats();
    driverBook.seatLabel();
    $('tNote').textContent = t.note;
    const B = [['Overall', 'overall'], ['Power', 'power'], ['Aero grip', 'aero'], ['Slow corners', 'grip'], ['Braking', 'brakes'], ['Traction', 'traction'], ['Agility', 'agility'], ['Hybrid', 'energy']].filter(b => !KART || b[1] !== 'aero').slice(0, NOF1 ? (KART ? 6 : 7) : 8);
    $('bars').innerHTML = B.map(([l, k], i) => `<div class="bar${i ? '' : ' ov'}"><span>${l}</span><i><s style="width:${st.r[k]}%"></s></i><b>${st.r[k]}</b></div>`).join('');
    const df = 0.6125 * t.cla * (250 / 3.6) ** 2 / 9.81, mg = (t.mech - 1) * 100;
    const rows = KART ? [['Team'], ['Team boss', t.boss], ['Base', t.country], ['Chassis', t.short + ', KIK homologated'], ['Engine', t.puName + ' ' + SER.engineShort], ['Tyres', SER.tyres + ', one set per race'], ['Staff', t.staff.toLocaleString()], ['Season budget', `€${t.budget}M`], ['2026 teams\'', nth(t.last)],
      ['Engine'], ['Output', kw(t.ice)], ['Drive', 'Direct, no clutch, no gearbox'], ['Starter', 'On board, push-button'], ['Rev limit', SIM.P.lim.toLocaleString() + ' rpm'], ['Cooling', 'Water, side radiator'],
      ['Chassis'], ['Mass with driver', t.mass + ' kg'], ['Power to weight', Math.round(st.pw).toLocaleString() + ' hp/t'], ['Weight on front', pct(t.wd)], ['Wheelbase', Math.round(t.wb * 1000).toLocaleString() + ' mm'], ['Suspension', 'None, the frame flexes'], ['Rear axle', 'Solid, 50 mm'], ['Brakes', 'Rear disc only'], ['Mechanical grip', (mg >= 0 ? '+' : '−') + Math.abs(mg).toFixed(1) + '%'],
      ['Rules'], ['Start', 'Rolling, two by two'], ['Pit stops', 'None'], ['Front fairing', 'Pushed back at the flag: +' + SER.fairing + ' s'],
      ['Performance'], ['Top speed', Math.round(st.top) + ' km/h'], ['0–100 km/h', st.t100 > 0 ? st.t100.toFixed(2) + ' s' : '–'], ['Grip at 80 km/h', st.g80.toFixed(2) + ' g'], [`Ideal lap, ${T.name}`, fmt(st.lap)]]
    : JR ? [['Team'], ['Team boss', t.boss], ['Chassis', SER.chassis + ', spec'], ['Engine', SER.engine + ', spec'], ['Tyres', SER.tyres], ['Staff', t.staff.toLocaleString()], ['Season budget', `€${t.budget}M`], ['2026 teams\'', nth(t.last)],
      ['Power unit'], ['ICE, ' + SER.engineShort, kw(t.ice)], ['Hybrid', 'None'], ['Turbo spool', (1 / t.turbo).toFixed(2) + ' s'], ['Gearbox', SIM.P.gears.length + '-speed, paddle shift'], ['Gearshift', t.shift + ' ms'], ['Rev limit', SIM.P.lim.toLocaleString() + ' rpm'],
      ['Chassis'], ['Mass with driver', t.mass + ' kg'], ['Power to weight', Math.round(st.pw).toLocaleString() + ' hp/t'], ['Weight on front', pct(t.wd)], ['CG height', Math.round(t.cg * 1000) + ' mm'], ['Wheelbase', Math.round(t.wb * 1000).toLocaleString() + ' mm'], ['Mechanical grip', (mg >= 0 ? '+' : '−') + Math.abs(mg).toFixed(1) + '%'], ['Brake torque', t.brake.toLocaleString() + ' Nm'], ['Brake bias', pct(t.bias) + ' front'], ['Diff locking', t.diff + ' Nm/(rad/s)'], ['Yaw inertia', Math.round(SIM.carP(t).Iz).toLocaleString() + ' kg·m²'],
      ['Aerodynamics'], ['Drag area, CdA', t.cda.toFixed(2) + ' m²'], ['Downforce area, ClA', t.cla.toFixed(2) + ' m²'], ['Lift to drag', st.ld.toFixed(2)], ['Aero balance', t.bal.toFixed(1) + '% front'], ['Downforce at 250 km/h', Math.round(df).toLocaleString() + ' kg'], ['Overtaking aid', 'DRS, rear flap, within ' + SER.drsGap.toFixed(1) + ' s from lap ' + SER.drsLap],
      ['Performance'], ['Top speed, DRS closed', Math.round(st.top) + ' km/h'], ['Top speed, DRS open', Math.round(st.topOt) + ' km/h'], ['0–100 km/h', st.t100.toFixed(2) + ' s'], ['0–200 km/h', st.t200.toFixed(2) + ' s'], ['Braking 300–100 km/h', Math.round(st.brk) + ' m'], ['Grip at 80 km/h', st.g80.toFixed(2) + ' g'], ['Grip at 250 km/h', st.g250.toFixed(2) + ' g'], [`Ideal lap, ${T.name}`, fmt(st.lap)]]
    : [['Team'], ['Team boss', t.boss], ['Engine', `${t.puName}, ${t.works ? 'works team' : 'customer'}`], ['Staff', t.staff.toLocaleString()], ['Season budget', `$${t.budget}M`], ['Cost cap', '$215M'], ['2026 constructors\'', nth(t.last)],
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
  $('rounds').innerHTML = SIM.TRACKS.map((t, k) => { const o = outline(t.id, 120, 70, 6);
    return `<label><input type="radio" name="track" value="${t.id}"><span class="rd"><em>${t.real ? 'Round ' + (k + 1) : 'Test track'}</em><b>${t.name}</b><svg viewBox="0 0 120 70" aria-hidden="true"><path d="${o.d}"/></svg><small>${t.country !== 'Test track' ? t.country + ' · ' : ''}${(SIM.trace ? (t.len || 3545) / 1000 : 0).toFixed(2)} km</small></span></label>`; }).join('');
  function showTrack() {
    const t = SIM.TRACKS.find(x => x.id === S.track) || TRK, k = SIM.TRACKS.indexOf(t), o = outline(t.id, 300, 190, 14);
    $('cMap').innerHTML = `<path d="${o.d}" class="trk"/><circle cx="${o.s[0]}" cy="${o.s[1]}" r="6" class="st"/>`;
    $('venueID').textContent=t.real?String(k+1).padStart(2,'0'):'T';
    $('cName').textContent = t.place; $('cKind').textContent = t.kind + (t.inspired ? ` · inspired by ${t.inspired}` : t.real ? ` · inspired by the ${t.real} Grand Prix` : '');
    const f = [['Round', t.real ? `${k + 1} of ${SIM.TRACKS.filter(x => x.real).length}` : 'Test track'], ['Length', ((t.len || T.len) / 1000).toFixed(3) + ' km'], ['Corners', t.corners], ['Direction', t.ccw ? 'Anticlockwise' : t.cross ? 'Figure of eight' : 'Clockwise'], ['Run-off', { asphalt: 'Wide asphalt', street: 'Walls, no run-off', gravel: 'Gravel traps', grass: 'Grass, walls close' }[t.runoff]], ['Track width', Math.round(t.width * 2) + ' m']];
    $('cFacts').innerHTML = f.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('cRound').textContent = t.id === T.id ? 'Loaded' : 'Loads when you start';
  }
  // menu controls
  const diffName = v => v < 88 ? 'Club' : v < 94 ? 'Amateur' : v < 100 ? 'Pro' : 'Alien';
  const syncMenu = () => {
    document.querySelectorAll('.raceOnly').forEach(e => e.style.display = S.mode === 'race' && (JR || !e.classList.contains('f2Only')) ? '' : 'none');
    $('vOpp').textContent = S.opp; $('vDiff').textContent = diffName(+S.diff) + ' ' + S.diff + '%';
    $('go').textContent = S.mode === 'race' ? S.qualifying==='off'?(KART?'Start the final':'Strategy'):'Qualify' : KART ? 'Drive out' : 'Tyre setup';
    showTeam(); showTrack(); previewInfo();
    $('mRow').style.display = S.steerIn === 'mouse' ? '' : 'none';
  };
  const radios = (name, key, num) => document.querySelectorAll(`input[name=${name}]`).forEach(r => { r.checked = (num ? +r.value : r.value) === S[key]; r.onchange = () => { S[key] = num ? +r.value : r.value; syncMenu(); }; });
  radios('qualifying','qualifying'); radios('f2format','f2format');
  // switching series rebuilds the simulation, so it reloads the page on the home screen
  document.querySelectorAll('input[name=series]').forEach(r => { r.checked = r.value === SER.id; r.onchange = () => {
    if (r.value === SER.id) return; save(); S.series = r.value;
    try { localStorage.setItem('slipstream-hyper', JSON.stringify(S)); } catch (e) {}
    location.hash = 'series=' + r.value; location.reload(); }; });
  setSound(S.sound !== false);
  radios('fps','fps',true);radios('towerSize','towerSize');radios('gapMode','gapMode');radios('track', 'track'); radios('steerIn', 'steerIn'); radios('team', 'team'); radios('laps', 'laps', true); radios('dmg', 'damage', true); radios('stw', 'stewards', true);
  const syncGfx = () => document.querySelectorAll('input[name=gfx]').forEach(r => r.checked = r.value === (S.gfxAuto?'auto':S.gfx));
  document.querySelectorAll('input[name=gfx]').forEach(r => {
    r.onchange = () => {
      S.gfxAuto = r.value === 'auto'; S.gfx = S.gfxAuto ? 'medium' : r.value;
      perf.level = 0; resetSample(2);
      Q = QUAL[S.gfx]; applyQuality(); save();
    };
  });
  syncGfx(); applyQuality();
  $('sOpp').max = SIM.DRIVERS.length - 1; $('sOpp').value = S.opp; $('sOpp').oninput = e => { S.opp = +e.target.value; showText($('vOpp'), S.opp); };
  $('sMouse').value = S.mouseR; $('vMouse').textContent = S.mouseR + '%'; $('sMouse').oninput = e => { S.mouseR = +e.target.value; $('vMouse').textContent = S.mouseR + '%'; save(); };
  $('sDiff').value = S.diff; $('sDiff').oninput = e => { S.diff = +e.target.value; showText($('vDiff'), diffName(S.diff)+' '+S.diff+'%'); };
  for (const [id, k] of [['aAuto', 'auto'], ['aAbs', 'abs'], ['aTc', 'tc'], ['aSteer', 'steer'], ['aLine', 'line']]) { $(id).checked = !!S[k]; $(id).onchange = e => { S[k] = e.target.checked; }; }
  $('sWeather').value=S.weather;
  $('sWeather').onchange=e=>{S.weather=e.target.value;save();};
  $('go').onclick = () => {
    S.weatherSeed=Math.floor(Math.random()*4294967296);
    if(isRace()&&S.qualifying!=='off')beginQualifying();else openPlan();
  };
  document.querySelectorAll('button, .seg span, .chk label, .teams .tt, .rounds .rd').forEach(b => b.addEventListener('click', () => AU.click()));
  $('trkLen').textContent = (T.len / 1000).toFixed(2); $('trkName').textContent = T.name;
  syncMenu();

  // In-race diagnostics are opt-in. Keep the overlay separate from the
  // quality controller so it reports real stalls, even in manual presets.
  const meter = $('frameStats');
  let meterTime = 0, meterFrames = 0, longest = 0;
  function frameStats(elapsed) {
    if (elapsed <= 0) return;
    meterTime += elapsed; meterFrames++;
    longest = Math.max(longest, elapsed);
    if (meterTime < 1) return;
    const size = renderer.domElement;
    showText(meter, Math.round(meterFrames / meterTime) + ' FPS  ·  ' +
      Math.round(longest * 1000) + ' ms peak  ·  ' + size.width + '×' + size.height);
    meterTime = longest = meterFrames = 0;
  }

  // ---------- loop ----------
  let last = performance.now(), acc = 0, nextAt = 0;
  // Each step of a frame stands alone: when one fails, the rest of the race still runs and is drawn. The first failure of
  // each kind goes to the console and on screen, so it can be reported instead of showing up as a frozen picture.
  const faults = new Set();
  function attempt(step, a, b, c) {
    try { step(a, b, c); }
    catch (e) {
      const text = String(e && e.message || e);
      if (faults.has(text)) return;
      faults.add(text);
      setTimeout(() => { throw e; });
      toast('Game error · ' + text.slice(0, 110), 7000, 'var(--red)', 'warn', 6);
    }
  }
  function advance(R, dt) {
    let left = acc + dt, k = 0;
    acc = 0;   // a step that fails must not leave more and more time to catch up
    while (left >= SIM.H && k < 40) { SIM.update(R, SIM.H); left -= SIM.H; k++; }
    acc = k === 40 ? 0 : left;
  }
  function raceSound(dt) { AU.update(race, race.player, dt, camMode); }
  function raceEffects(R, dt) { wheelFx(R, dt); updateDebris(dt); updateSparks(dt); smoke.update(dt); dust.update(dt); }
  // Frame limit (Display > Frame rate). A 120-165 Hz laptop panel would otherwise draw two or three times as many
  // frames as a 60 Hz one; integrated graphics run hot within minutes and then throttle into a stutter. Frames are
  // held to the limit on average, never by a timer (a skipped vsync just waits for the next one).
  function frame(now) {
    requestAnimationFrame(frame);
    const gap = S.fps > 0 ? 1000 / S.fps : 0;
    if (gap) { if (now < nextAt - 1.5) return; nextAt = Math.max(nextAt + gap, now + gap * .5); }
    const elapsed = Math.max(0, (now - last) / 1000), dt = Math.min(.05, elapsed);
    last = now;
    if(qLoad.open) return;
    if(pitMenu.open) {
      if(binding?.device==='pad')detectBinding();
      return;
    }
    if (document.hidden || ((paused || resultsFinal) && !redraw)) return;
    if (!race && !watch) {
      if (page==='career') return;  // The career shell is fully opaque.
      if (redraw || (page==='home' && (dragging || !noMotion.matches && now-lastPreview>1000/30)) || lastPreview===-Infinity){
        gridCamera(now);lastPreview=now;redraw=false;
      }
      return;
    }
    if (race && !paused && !meter.hidden) frameStats(elapsed);
    if (race && !paused && !(resumeT > 0) && !race.playerDone && race.state === 'run') adaptQuality(elapsed);
    redraw = false;
    const R = race || attract;
    if (R && !paused && !resultsFinal && (race || watch)) {
      if (race) { attempt(readInput, dt); if(paused)return; }
      if (race && resumeT > 0) { resumeT = Math.max(0, (resumeAt - now) / 1000); acc = 0; }   // held until the resume lights go out
      else {
        attempt(advance, R, dt);
        handleEvents(R);
        attempt(raceEffects, R, dt);
      }
    }
    if (!R) return;
    if (race) { attempt(updateCamera, race.player, dt, camMode);
      if (!race.playerDone || $('results').classList.contains('hidden')) {
        attempt(updateLine, race.player); attempt(hud, dt); attempt(pitHud, race.player, dt); attempt(weatherUI.hud, race); attempt(radio.update);
      } else lineMesh.visible = false;
      attempt(raceSound, dt);
    }

    else { const lead = SIM.standings(attract)[0]; attempt(updateCamera, lead, dt, 3); AU.update(attract, null, dt, 3); }
    attempt(updateMeshes, R, dt);
    attempt(rainFX.update, R, paused||resumeT>0?0:dt);
    if (R.mode==='osq') attempt(updateGhost, R);
    attempt(updateCrews, R);
    if(flagMat.userData.shader && !noMotion.matches)flagMat.userData.shader.uniforms.breeze.value+=dt*5;
    skyMat.uniforms.wind.value += dt * 0.0012;
    const ps = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); smoke.mat.uniforms.scale.value = dust.mat.uniforms.scale.value = ps;
    renderer.render(scene, cam);
    if (scene.userData.waterNrm) scene.userData.waterNrm.offset.x += dt * 0.012;
  }
  if(!AUTOGO)startAttract();
  await progress(1, 'Ready');
  boot.remove();
  if(AUTOGO==='watch'){lastMode='watch';$('menu').classList.remove('hidden');visit('spectate');}
  else if (AUTOGO==='osq') {
    S.mode='race'; syncMenu(); startAttract();
    $('menu').classList.remove('hidden'); visit('session','home'); beginQualifying();
  }
  else if (AUTOGO==='career' || AUTOGO==='careerHome') {
    startAttract(); $('menu').classList.remove('hidden'); visit('career');   // qualifying loads over the career page
    if (AUTOGO==='career' && career && !SIM.career.done(career) && SIM.career.trackOf(career)===T.id) raceCareerRound();
  }
  else if (AUTOGO) { S.mode = AUTOGO === 'practice' ? 'practice' : 'race'; syncMenu(); startRace(); }
  else { $('menu').classList.remove('hidden');visit('home'); }
  requestAnimationFrame(frame);
})().catch(e => { const b = document.getElementById('boot'); if (b) b.textContent = 'Something went wrong while loading: ' + e.message; console.error(e); });
