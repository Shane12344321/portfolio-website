/* ───────── High graphics: a physically lit WebGL studio (three.js) ─────────
   The Mac's screen stays real HTML. The 3D camera never rotates, only moves
   and shifts its lens, so the CRT always projects to an upright rectangle
   and the HTML screen can be pinned onto it with a plain 2D transform. */
let THREE, RoundedBoxGeometry, EffectComposer, FullScreenQuad, UnrealBloomPass, ShaderPass, RectAreaLightUniformsLib;
const G = { cur: null, anim: null, perf: [], dpr: 1, w: 0, h: 0, t: 0, glow: 0, zoomDim: 1, lamp: 0, litAt: 0, lampOn: true, offAt: 0, lampFrom: 1, weather: 0, hot: null, hover: 0, ptr: null, dimK: 0, dimTo: 0, screenOn: false, dirty: true, keys: new Map(),
  par: { x: 0, y: 0, tx: 0, ty: 0, w: 0, on: !reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches } };
const U = { time: { value: 0 } };
const hqWrap = document.createElement('div');
hqWrap.id = 'hq-screen';
const glassHome = screenEl.parentElement;

const GLSL_NOISE = `
float hq_h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hq_h2(i),hq_h2(i+vec2(1,0)),u.x), mix(hq_h2(i+vec2(0,1)),hq_h2(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=p*2.03+vec2(17.1,9.3); a*=.5; } return v; }
float hq_h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hq_h3(i),hq_h3(i+vec3(1,0,0)),f.x),mix(hq_h3(i+vec3(0,1,0)),hq_h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hq_h3(i+vec3(0,0,1)),hq_h3(i+vec3(1,0,1)),f.x),mix(hq_h3(i+vec3(0,1,1)),hq_h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm3(vec3 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*vn3(p); p=p*2.02+vec3(3.1,7.7,1.3); a*=.5; } return v; }
`;

/* Inject world-space procedural colour, roughness and micro-bump into a standard material */
function procMat(mat, o) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + GLSL_NOISE);
    if (o.pre) f = f.replace('void main() {', `void main() {\n  vec3 pW=vWP; ${o.pre}`);
    if (o.albedo) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 p=vWP; ${o.albedo} }`);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{ vec3 p=vWP; ${o.rough} }`);
    if (o.bump) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 p=vWP; float hgt=0.; ${o.bump}
  vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); float dhx=dFdx(hgt), dhy=dFdy(hgt);
  vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float det=dot(dpx,r1);
  vec3 nn=abs(det)*normal-sign(det)*(dhx*r1+dhy*r2); if(dot(nn,nn)>1e-24) normal=normalize(nn); }`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'proc-' + o.key;
  return mat;
}

/* Small builders */
function rrect(p, w, h, r, cx = 0, cy = 0) {
  const x = cx - w / 2, y = cy - h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadows = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadows;
  (parent || G.scene).add(m);
  return m;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function rod(a, b, r, mat, parent) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 16), mat, 0, 0, 0, parent);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  return m;
}
/* A tube coiled around a path: springs and the keyboard's curly cord */
function coil(pts, turns, R, tube, mat, parent) {
  const base = new THREE.CatmullRomCurve3(pts), N = Math.max(60, turns * 18), out = [];
  const up = V3(0, 1, 0);
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = base.getPointAt(t), tan = base.getTangentAt(t);
    let n = up.clone().sub(tan.clone().multiplyScalar(up.dot(tan)));
    if (n.lengthSq() < 1e-4) n = V3(1, 0, 0);
    n.normalize();
    const b = new THREE.Vector3().crossVectors(tan, n), a = t * turns * Math.PI * 2;
    out.push(p.clone().addScaledVector(n, Math.cos(a) * R).addScaledVector(b, Math.sin(a) * R));
  }
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out), N * 2, tube, 6), mat, 0, 0, 0, parent);
}
function blob(w, d, x, z, opacity = 0.55) {
  if (!G.blobTex) G.blobTex = canvasTex(128, 128, (c, W) => {
    const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, W);
  });
  const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: G.blobTex, transparent: true, opacity, depthWrite: false, color: 0x000000 }), x, 0.0007, z, null, false);
  m.rotation.x = -Math.PI / 2;
  m.userData.nopick = true;
  m.renderOrder = 1;
  return m;
}

/* ───────── Camera: fixed orientation, moving position, shifted lens ───────── */
const DEG = Math.PI / 180;
const OV = { x: 0.06, y: 0.40, z: 0.98, top: Math.tan(10 * DEG), bot: -Math.tan(30 * DEG), minHalf: 0.5 };
function overviewState() {
  const a = G.w / G.h;
  let t = OV.top, b = OV.bot, half = (t - b) * a / 2;
  if (half < OV.minHalf) { const k = OV.minHalf / half; t *= k; b *= k; half = OV.minHalf; }
  return { x: OV.x, y: OV.y, z: OV.z, t, b, l: -half, r: half };
}
function zoomState() {
  const a = G.w / G.h, T = Math.tan(14 * DEG);
  const vis = Math.max(G.SH * 1.34, G.SW * 1.22 / a), d = vis / 2 / T;
  return { x: G.SC.x, y: G.SC.y, z: G.SC.z + d, t: T, b: -T, l: -T * a, r: T * a };
}
const lerpState = (A, B, e) => { const o = {}; for (const k in A) o[k] = A[k] + (B[k] - A[k]) * e; return o; };
const easeIO = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
/* Parallax: the pointer slides the camera a few centimetres and the lens shifts back,
   so the Mac's front stays pinned while the keyboard and the wall drift apart */
const PAR = { x: 0.05, y: 0.022, f: 0.96 };
function withParallax(s) {
  const P = G.par, dx = P.x * PAR.x * P.w, dy = -P.y * PAR.y * P.w;
  if (!dx && !dy) return s;
  return { x: s.x + dx, y: s.y + dy, z: s.z, l: s.l - dx / PAR.f, r: s.r - dx / PAR.f, t: s.t - dy / PAR.f, b: s.b - dy / PAR.f };
}
function applyCamera(s) {
  const c = G.camera;
  c.position.set(s.x, s.y, s.z);
  c.userData.f = s;
  c.updateProjectionMatrix();
  c.updateMatrixWorld(true);
}
function placeScreen() {
  const v = G._v || (G._v = new THREE.Vector3()), { x, y, z } = G.SC;
  v.set(x - G.SW / 2, y + G.SH / 2, z).project(G.camera);
  const px = (v.x * 0.5 + 0.5) * G.w, py = (-v.y * 0.5 + 0.5) * G.h;
  v.set(x + G.SW / 2, y - G.SH / 2, z).project(G.camera);
  const s = ((v.x * 0.5 + 0.5) * G.w - px) / 640;
  const tf = `translate(${px.toFixed(2)}px,${py.toFixed(2)}px) scale(${s.toFixed(5)})`;
  if (tf !== G.tf) hqWrap.style.transform = G.tf = tf;
}
function resize() {
  G.w = innerWidth; G.h = innerHeight;
  G.renderer.setPixelRatio(G.dpr);
  G.renderer.setSize(G.w, G.h, false);
  G.composer.setPixelRatio(G.dpr);
  G.composer.setSize(G.w, G.h);
  G.finalPass.uniforms.res.value.set(G.w * G.dpr, G.h * G.dpr);
  G.dust.material.uniforms.px.value = 1.4 * G.dpr;
  G.dirty = true;
}

/* ───────── Frame loop ───────── */
const approach = (v, to, k) => { const n = v + (to - v) * k; return Math.abs(to - n) < 1e-3 ? to : n; };
/* The lamp warms up once the room is revealed: a couple of stutters, then a filament glow */
const LAMP_ON = [[0, 0], [0.07, 0.55], [0.12, 0.08], [0.2, 0.7], [0.25, 0.25], [0.34, 0.85], [0.9, 1]];
function lampLevel() {
  if (!G.litAt) return 0;
  if (!G.lampOn) return Math.max(0, G.lampFrom * (1 - (performance.now() - G.offAt) / 160));
  const t = (performance.now() - G.litAt) / 1000;
  if (reduceMotion || t >= 0.9) return 1;
  let i = 1; while (LAMP_ON[i][0] < t) i++;
  const [t0, a] = LAMP_ON[i - 1], [t1, b] = LAMP_ON[i];
  return a + (b - a) * (t - t0) / (t1 - t0);
}
/* ───────── The desk: things to click besides the Mac ───────── */
const WEATHER = [
  { wet: 1, night: 0, dawn: 0, light: '#8594c4', lux: 1.3, tip: 'Clear the sky' },
  { wet: 0, night: 1, dawn: 0, light: '#5d6ba6', lux: 0.7, tip: 'Wait for sunrise' },
  { wet: 0, night: 0, dawn: 1, light: '#ffd0a4', lux: 2.4, tip: 'Bring back the rain' }];
const DESK = {
  mac() { if (view.zoomed) return; if (power === 'off') powerOn(); else setZoom(true); },
  lamp() { if (G.lampOn) { G.lampOn = false; G.offAt = performance.now(); G.lampFrom = G.lamp; } else { G.lampOn = true; G.litAt = performance.now(); } audio.tick(); },
  window() { G.weather = (G.weather + 1) % WEATHER.length; HQ.rainy = G.weather === 0; audio.tick(); },
  floppy() { if (G.disk.anim) return; if (G.disk.inside) return launch('projects'); moveDisk(true, () => { audio.floppy(); launch('projects'); }); },
  mug: () => launch('now'),
  poster: () => launch('about-me')
};
const TIPS = { mac: () => power === 'off' ? 'Switch on the Macintosh' : 'Sit down at the Macintosh', lamp: () => G.lampOn ? 'Switch off the lamp' : 'Switch on the lamp',
  window: () => WEATHER[G.weather].tip, floppy: () => G.disk.inside ? 'Open the Portfolio disk' : 'Insert the Portfolio disk', mug: () => "What I'm up to", poster: () => 'About me' };
function pickAt(x, y) {
  const rc = G._rc || (G._rc = new THREE.Raycaster()), v = G._pv || (G._pv = new THREE.Vector2());
  v.set(x / G.w * 2 - 1, 1 - y / G.h * 2); rc.setFromCamera(v, G.camera);
  const k = rc.intersectObjects(G.pickables, false)[0]?.object.userData.pick, act = k === 'keyboard' || k === 'mouse' ? 'mac' : k;
  return DESK[act] ? act : null;
}
function setHot(k) {
  if (k === G.hot) return;
  G.hot = k; G.renderer.domElement.style.cursor = k ? 'pointer' : 'default';
  G.tip.textContent = k ? TIPS[k]() : ''; G.tip.classList.toggle('on', !!k);
}
/* Returns true while a fade (screen glow, lamp, hover, zoom dimming, vignette) is still moving */
function updateLights(dt, idle) {
  const u = G.finalPass.uniforms, before = G.glow + G.zoomDim + G.lamp + G.hover + G.dimK + u.vig.value, k3 = Math.min(1, dt * 3);
  G.glow = approach(G.glow, G.screenOn ? 1 : 0, Math.min(1, dt * 5));
  G.zoomDim = approach(G.zoomDim, view.zoomed ? 0.5 : 1, k3);
  G.lamp = lampLevel();
  /* Pointing at a switched-off Mac wakes a faint standby shimmer in the glass */
  G.hover = approach(G.hover, !G.screenOn && G.hot === 'mac' ? 1 : 0, Math.min(1, dt * 6));
  G.M.crt.emissive.setRGB(0.003 + 0.016 * G.hover, 0.004 + 0.021 * G.hover, 0.0034 + 0.02 * G.hover);
  u.vig.value = approach(u.vig.value, view.zoomed ? 0.4 : 1, k3);
  G.dimK = approach(G.dimK, G.dimTo, k3); /* a black screen saver barely lights the room */
  const W = WEATHER[G.weather], ru = G.rainU, kw = Math.min(1, dt * 1.4), sky0 = ru.wet.value + ru.night.value + ru.dawn.value;
  ru.wet.value = approach(ru.wet.value, W.wet, kw); ru.night.value = approach(ru.night.value, W.night, kw); ru.dawn.value = approach(ru.dawn.value, W.dawn, kw);
  G.winLight.intensity = approach(G.winLight.intensity, W.lux, kw); G.winLight.color.lerp(G._wc || (G._wc = new THREE.Color()).set(W.light), kw);
  const skyMoving = ru.wet.value + ru.night.value + ru.dawn.value !== sky0;
  const f = (idle ? 1 : 1 + (Math.random() - 0.5) * 0.03) * G.zoomDim * (1 - 0.88 * G.dimK), g = G.glow * f;
  G.screenLight.intensity = 2.4 * g;
  G.glowMat.color.setRGB(1.06 * g, 1.13 * g, 1.17 * g);
  G.haloMat.opacity = 0.42 * G.glow * (0.35 + 0.65 * G.zoomDim) * (1 - 0.9 * G.dimK);
  G.glowMesh.visible = G.haloMesh.visible = G.glow > 0.01;
  G.setLamp(G.lamp);
  u.time.value = G.t;
  return skyMoving || G.glow + G.zoomDim + G.lamp + G.hover + G.dimK + u.vig.value !== before;
}
/* Eases the pointer offset; true while the camera is still moving */
function parallax(dt) {
  const P = G.par, x0 = P.x, y0 = P.y, w0 = P.w, k = Math.min(1, dt * 2.4);
  P.w = approach(P.w, P.on && !view.zoomed ? 1 : 0, Math.min(1, dt * (view.zoomed ? 3 : 1.2)));
  if (!P.w && !w0) return false; // parked while zoomed in: the pointer is working the screen, not the room
  P.x = approach(P.x, P.tx, k); P.y = approach(P.y, P.ty, k);
  return P.x !== x0 || P.y !== y0 || P.w !== w0;
}
function adapt(dt) {
  if (G.adapted) return;
  G.perf.push(dt);
  if (G.perf.length < 100) return;
  const s = G.perf.slice(30), avg = s.reduce((a, b) => a + b, 0) / s.length;
  G.perf = [];
  if (avg > 0.024 && G.dpr > 1.01) { G.dpr = 1; resize(); }
  else { if (avg > 0.03) G.bloom.enabled = false; G.adapted = true; }
}
function tick(now) {
  requestAnimationFrame(tick);
  if (!HQ.on) return;
  const dt = Math.min(0.05, (now - (G.last || now)) / 1000);
  G.last = now; G.t += dt; U.time.value = G.t;
  if (G.anim) {
    const k = Math.min(1, (now - G.anim.t0) / G.anim.dur);
    G.cur = lerpState(G.anim.from, G.anim.to, easeIO(k));
    if (k >= 1) { G.anim = null; hqWrap.style.willChange = view.zoomed ? '' : 'transform'; }
  }
  const drift = parallax(dt);
  if (drift || G.applied !== G.cur) { applyCamera(withParallax(G.cur)); placeScreen(); G.applied = G.cur; }
  if (G.disk.anim) stepDisk(now);
  /* The desk mouse follows yours, a centimetre or so */
  const mx = G.mouseHome.x + G.par.x * 0.014 * G.par.w, mz = G.mouseHome.z + G.par.y * 0.012 * G.par.w;
  if (Math.abs(mx - G.mouseG.position.x) + Math.abs(mz - G.mouseG.position.z) > 2e-4) { G.mouseG.position.set(mx, G.mouseHome.y, mz); G.renderer.shadowMap.needsUpdate = true; }
  if (view.zoomed || G.anim || !G.ptr) setHot(null);
  else if (G.ptrMoved || drift) { G.ptrMoved = false; setHot(pickAt(G.ptr.x, G.ptr.y)); }
  /* Zoomed in, the room is out of view: render only while something changes */
  const idle = view.zoomed && !G.anim, fading = updateLights(dt, idle);
  if (idle && !fading && !drift && !G.dirty) return;
  G.dirty = false;
  G.composer.render(dt);
  if (!view.zoomed && !G.anim) adapt(dt);
}
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  /* Only the room itself is hoverable, not the label or buttons floating over it */
  G.ptr = G.renderer && e.target === G.renderer.domElement ? { x: e.clientX, y: e.clientY } : null; G.ptrMoved = true;
  if (G.tip) G.tip.style.transform = `translate(${e.clientX + 16}px,${e.clientY + 18}px)`;
  G.par.tx = Math.max(-1, Math.min(1, e.clientX / innerWidth * 2 - 1));
  G.par.ty = Math.max(-1, Math.min(1, e.clientY / innerHeight * 2 - 1));
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { G.par.tx = G.par.ty = 0; G.ptr = null; });
/* A touch or a pen has no hover: pick on the tap itself */
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') G.ptr = null; }, { passive: true });

/* ───────── Hooks the rest of the page calls ───────── */
function hqApi() {
  window.__hq = G;
  /* Revealed before the 3D room was ready (slow network): the lamp is simply on */
  if (document.body.classList.contains('lit')) G.litAt = performance.now() - 1e4;
  Object.assign(HQ, {
    ready: true,
    setActive(on) {
      if (on === HQ.on) return;
      HQ.on = on;
      if (on) {
        hqWrap.append(screenEl);
        resize(); G.cur = null; G.tf = ''; HQ.layout(false);
        G.par.w = 0; applyCamera(G.cur); placeScreen(); G.applied = G.cur; updateLights(0, true); G.composer.render(0);
        hqWrap.style.willChange = view.zoomed ? '' : 'transform';
        document.body.classList.add('hq');
        clearTimeout(G.doneT); G.doneT = setTimeout(() => HQ.on && document.body.classList.add('hq-done'), 950);
      } else {
        glassHome.prepend(screenEl);
        hqWrap.style.transform = ''; hqWrap.style.willChange = '';
        document.body.classList.remove('hq', 'hq-done');
      }
    },
    layout(animate) {
      if (innerWidth !== G.w || innerHeight !== G.h) resize();
      const to = view.zoomed ? zoomState() : overviewState();
      if (animate && G.cur && !reduceMotion) {
        G.anim = { from: { ...G.cur }, to, t0: performance.now(), dur: 1450 };
        hqWrap.style.willChange = 'transform';
      } else { G.cur = to; G.anim = null; }
      G.dirty = true;
    },
    lightsUp() { if (!G.litAt) G.litAt = performance.now(); },
    power(on) { G.screenOn = on; },
    dim(on) { G.dimTo = on ? 1 : 0; },
    eject() { if (G.disk.inside && !G.disk.anim) moveDisk(false); },
    key(code, down) {
      const k = G.keys.get(code); if (!k) return;
      G._m = G._m || new THREE.Matrix4();
      G._m.compose(V3(k.p.x, k.p.y - (down ? 0.0022 : 0), k.p.z), new THREE.Quaternion(), k.s);
      G.keyMesh.setMatrixAt(k.i, G._m); G.keyMesh.instanceMatrix.needsUpdate = true;
      G.renderer.shadowMap.needsUpdate = G.dirty = true;
    },
    mouse(down) { if (!G.mouseBtn) return; G.mouseBtn.position.y = G.mouseBtnY - (down ? 0.0012 : 0); G.renderer.shadowMap.needsUpdate = G.dirty = true; }
  });
}
/* ───────── Painted textures ───────── */
function posterTexture() {
  return canvasTex(768, 1040, (x, W, H) => {
    x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, W, H);
    const m = 58, pw = W - 2 * m, ph = H - 2 * m;
    x.save(); x.beginPath(); x.rect(m, m, pw, ph); x.clip();
    x.fillStyle = '#e9dcc0'; x.fillRect(m, m, pw, ph);
    x.fillStyle = '#d24f35'; x.beginPath(); x.arc(m + 120, m + 150, 250, 0, 7); x.fill();
    x.strokeStyle = '#1b1b19'; x.lineWidth = 42; x.beginPath(); x.arc(m + pw + 10, m + 380, 205, 0, 7); x.stroke();
    x.fillStyle = '#1b1b19'; x.fillRect(m, m + 470, pw, 34);
    x.fillStyle = '#d8a13e'; x.fillRect(m, m + 526, pw * 0.56, 34);
    x.fillStyle = '#1b1b19'; x.font = 'italic 92px "Instrument Serif", Georgia, serif';
    x.fillText('Curiosity', m + 34, m + ph - 170); x.fillText('in motion.', m + 34, m + ph - 90);
    x.font = '500 20px "IBM Plex Mono", Menlo, monospace'; x.fillText('N° 07', m + 34, m + ph - 36);
    x.textAlign = 'right'; x.fillText('KOCHI · 1984', m + pw - 34, m + ph - 36);
    x.restore();
    /* Paper tooth and a little foxing, so the print doesn't read as a flat texture */
    const r = rng(5), im = x.getImageData(0, 0, W, H), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
    x.putImageData(im, 0, 0);
    const fox = x.createRadialGradient(W * 0.5, H * 0.45, H * 0.3, W * 0.5, H * 0.5, H * 0.75);
    fox.addColorStop(0, 'rgba(120,90,40,0)'); fox.addColorStop(1, 'rgba(120,90,40,.16)');
    x.fillStyle = fox; x.fillRect(0, 0, W, H);
  });
}
/* CRT halation: light from the picture scattering in the faceplate, a soft rim around it */
function haloTexture(gw, gh, sw, sh) {
  const W = 256, H = Math.round(W * gh / gw);
  return canvasTex(W, H, (x) => {
    const p = rrect(new Path2D(), W * sw / gw, H * sh / gh, W * 0.03, W / 2, H / 2);
    x.fillStyle = '#fff'; x.shadowColor = '#fff';
    for (const [blur, a] of [[20, 0.35], [6, 0.85]]) { x.shadowBlur = blur; x.globalAlpha = a; x.fill(p); }
  });
}
function floppyTexture(label, sub) {
  return canvasTex(512, 512, (x, W) => {
    x.fillStyle = '#2a2a2d'; x.fillRect(0, 0, W, W);
    x.fillStyle = '#b9bdc4'; x.fillRect(130, 0, 250, 190);
    x.fillStyle = '#8e939b'; x.fillRect(300, 26, 50, 130);
    x.fillStyle = '#f2efe6'; x.fillRect(40, 240, 432, 250);
    x.strokeStyle = '#c9c4b6'; x.lineWidth = 2;
    for (let y = 330; y < 480; y += 34) { x.beginPath(); x.moveTo(60, y); x.lineTo(452, y); x.stroke(); }
    x.fillStyle = '#23324f'; x.font = 'italic 64px "Instrument Serif", Georgia, serif'; x.fillText(label, 66, 316);
    x.font = '500 22px "IBM Plex Mono", monospace'; x.fillStyle = '#6a6458'; x.fillText(sub, 70, 368);
  });
}
function appleTexture() {
  return canvasTex(120, 144, (x) => {
    const p = new Path2D('M15 11C10 7.5 2 9 2 19c0 8 5 16 9 16 2 0 2.5-1 4-1s2 1 4 1c4 0 8.5-7 9.5-11-3.5-1.5-5-4.5-4.5-7.5.5-2.5 2-4 3-4.7C24.5 8.5 19 7.5 15 11ZM15 9.5C15 5 18 1.5 22 1c0 4.5-3 8-7 8.5Z');
    x.scale(4, 4); x.clip(p);
    [['#61bb46', 0, 15.5], ['#fdb827', 15.5, 4], ['#f5821f', 19.5, 4], ['#e03a3e', 23.5, 4], ['#963d97', 27.5, 4], ['#009ddc', 31.5, 6]].forEach(([c, y, h]) => { x.fillStyle = c; x.fillRect(0, y, 30, h); });
  });
}

/* ───────── Shaders ───────── */
const VS_UV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/* The window: an out-of-focus Brooklyn night drawn in the shader (bokeh
   lights, traffic, a blinking tower light) behind fogged glass. Each water
   drop is a tiny lens showing a sharp, upside-down copy of the city. */
function rainMaterial(aspect) {
  return new THREE.ShaderMaterial({
    uniforms: { time: U.time, asp: { value: aspect }, wet: { value: 1 }, night: { value: 0 }, dawn: { value: 0 } },
    vertexShader: VS_UV,
    fragmentShader: `
uniform float time; uniform float asp; uniform float wet, night, dawn; varying vec2 vUv;
${GLSL_NOISE}
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float skyH(float x, float dens, float base, float amp, float seed, float soft){
  float g=x*dens+seed, id=floor(g), f=fract(g);
  return mix(base+amp*hq_h2(vec2(id,seed)), base+amp*hq_h2(vec2(id+1.,seed)), smoothstep(1.-soft,1.,f));
}
vec3 bokeh(vec2 p, float blur, float cell, float seed, float dens, float base, float amp, float ss){
  vec3 acc=vec3(0.); vec2 id0=floor(p/cell); float r=mix(.09,.8,blur)*cell;
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){
    vec2 id=id0+vec2(float(i),float(j)); vec3 n=h3(id*1.37+seed);
    if(n.z<.8) continue;
    vec2 c=(id+.25+.5*n.xy)*cell;
    if(c.y>skyH(c.x,dens,base,amp,ss,0.)-.01 || c.y<.045) continue;
    float d=length(p-c), rr=r*(.65+.55*n.y);
    float a=smoothstep(rr,rr*mix(.5,.86,blur),d)*(1.+.5*blur*smoothstep(rr*.45,rr*.95,d));
    vec3 tint=n.x<.16?vec3(.5,.68,1.):mix(vec3(1.,.5,.18),vec3(1.,.74,.4),n.y);
    acc+=tint*a*mix(1.5,.55,blur)*(.35+.65*fract(n.z*13.));
  }
  return acc;
}
vec3 traffic(vec2 p, float blur){
  vec3 acc=vec3(0.); float r=mix(.005,.028,blur);
  for(int k=0;k<7;k++){
    vec3 n=h3(vec2(float(k),11.)); float dir=n.x<.5?1.:-1.;
    float x=fract(n.z+time*(.025+.035*n.y)*dir)*(asp+.3)-.15, y=.016+.016*n.x;
    vec3 c=dir>0.?vec3(1.,.12,.06):vec3(1.,.93,.8);
    for(int s=0;s<2;s++){ float d=length(p-vec2(x+float(s)*.03,y)); acc+=c*smoothstep(r,r*.45,d)*mix(1.8,.7,blur); }
  }
  return acc;
}
vec3 city(vec2 p, float blur){
  float bw=mix(.003,.035,blur), soft=mix(.04,.5,blur);
  vec3 col=mix(vec3(.42,.2,.13),vec3(.02,.03,.075),smoothstep(.12,.55,p.y));
  /* the weather: night drains the dusk glow; sunrise brings a gold horizon under a blue sky */
  col=mix(col,mix(vec3(.05,.045,.08),vec3(.007,.009,.026),smoothstep(.1,.5,p.y)),night);
  vec3 dsk=mix(vec3(.95,.4,.14),vec3(.92,.56,.4),smoothstep(.02,.16,p.y));
  dsk=mix(dsk,vec3(.66,.6,.7),smoothstep(.16,.36,p.y)); dsk=mix(dsk,vec3(.3,.46,.8),smoothstep(.36,.62,p.y));
  dsk+=vec3(1.,.55,.22)*smoothstep(.24,0.,length((p-vec2(.74*asp,.08))*vec2(1.,1.7)))*.85;
  col=mix(col,dsk,dawn);
  col+=vec3(.16,.07,.04)*fbm(vec2(p.x*2.2+time*.006,p.y*4.))*smoothstep(.7,.2,p.y)*(1.-night)*(1.-dawn*.5);
  vec2 sg=floor(p*vec2(150.,150.)); float star=step(.9965,hq_h2(sg))*smoothstep(.42,.85,p.y)*(.6+.4*sin(time*2.+hq_h2(sg+7.)*40.));
  col+=vec3(.85,.88,1.)*star*night*(1.-wet)*.8;
  float lamps=1.-.92*dawn;
  float fh=skyH(p.x,9.,.2,.2,3.,soft);
  col=mix(col,mix(vec3(.07,.055,.09),vec3(.5,.3,.22),dawn),smoothstep(fh+bw,fh-bw,p.y)*.92);
  float nh=skyH(p.x,4.5,.09,.15,7.,soft);
  col=mix(col,mix(vec3(.014,.016,.024),vec3(.13,.085,.07),dawn),smoothstep(nh+bw,nh-bw,p.y));
  col+=bokeh(p,blur,.028,1.,9.,.2,.2,3.)*.4*lamps;
  col+=bokeh(p,blur,.045,2.,4.5,.09,.15,7.)*lamps;
  col+=vec3(1.,.5,.22)*smoothstep(.07,0.,p.y)*.28*lamps;
  for(int k=0;k<3;k++){ float fk=float(k); vec2 c=vec2((.12+.34*fk)*asp,.055+.012*fk); col+=vec3(1.,.7,.35)*smoothstep(mix(.008,.04,blur),0.,length(p-c))*mix(2.,.6,blur)*lamps; }
  col+=traffic(p,blur)*lamps;
  vec2 av=vec2(.61*asp,skyH(.61*asp,9.,.2,.2,3.,0.)+.012);
  col+=vec3(1.,.08,.04)*smoothstep(mix(.004,.022,blur),0.,length(p-av))*step(.55,fract(time*.45))*2.;
  return col;
}
struct Drop{ float m; vec2 c; vec2 n; };
Drop pick(Drop a, Drop b){ if(b.m>a.m) return b; return a; }
Drop beads(vec2 st, float sc, float seed){
  vec2 g=st*sc, id=floor(g), f=fract(g)-.5; vec3 n=h3(id+seed);
  vec2 p=(n.xy-.5)*.6; float r=mix(.05,.18,n.z*n.z); vec2 d=f-p;
  Drop o; o.m=smoothstep(r,r*.7,length(d))*step(.45,n.z); o.c=(id+.5+p)/sc; o.n=d/r; return o;
}
Drop slide(vec2 st, float t, float cols, float seed, out float trail, out Drop td){
  float cw=1./cols, id=floor(st.x*cols); vec3 n=h3(vec2(id,seed));
  float y=1.2-fract(t*mix(.03,.075,n.x)+n.y)*1.5, w=cw*.18, ph=n.z*6.2831;
  float xc=(id+.5)*cw+sin(st.y*13.+ph)*w, xh=(id+.5)*cw+sin(y*13.+ph)*w;
  float rx=cw*mix(.17,.25,n.z); vec2 d=(st-vec2(xh,y))/vec2(rx,rx*1.3);
  Drop o; o.m=smoothstep(1.,.72,length(d)); o.c=vec2(xh,y); o.n=d;
  float above=st.y-y;
  trail=smoothstep(rx*.7,rx*.25,abs(st.x-xc))*smoothstep(0.,.01,above)*smoothstep(.35,0.,above);
  float k=cols*2.2, cell=st.y*k, tf=fract(cell)-.5;
  vec2 tl=vec2((st.x-xc)/(rx*.42),tf*2.4);
  td.m=smoothstep(1.,.68,length(tl))*trail*step(.5,h3(vec2(id,floor(cell)+seed)).x);
  td.c=vec2(xc,(floor(cell)+.5)/k); td.n=tl;
  return o;
}
void main(){
  vec2 uv=vUv, st=vec2(uv.x*asp,uv.y);
  float t1, t2; Drop d1, d2;
  Drop D; D.m=0.; t1=0.; t2=0.;
  if(wet>.01){
    D=beads(st,48.,1.); D=pick(D,beads(st+3.7,30.,2.));
    D=pick(D,slide(st,time,16.,1.,t1,d1)); D=pick(D,d1);
    D=pick(D,slide(st,time*1.07,23.,2.,t2,d2)); D=pick(D,d2);
    D.m*=wet;
  }
  float trail=max(t1,t2)*wet;
  vec3 col=city(st,1.);
  if(D.m>.002){
    /* each drop is a tiny fisheye: it holds the whole street, upside down, lights at the top */
    vec2 q=vec2(D.c.x-D.n.x*.2, clamp(.2-D.n.y*.19+(D.c.y-.5)*.05,.012,.62));
    vec3 lens=city(q,.3)*1.5+vec3(.03,.028,.03);
    float e=length(D.n);
    lens*=1.-.6*smoothstep(.72,1.,e);
    lens+=vec3(1.,.82,.6)*smoothstep(.26,0.,length(D.n-vec2(.36,.4)))*.75;
    lens+=vec3(.95,.78,.6)*smoothstep(.62,.95,e)*smoothstep(-.1,-.75,D.n.y)*.22;
    lens+=vec3(.55,.66,1.)*smoothstep(.22,0.,length(D.n-vec2(-.42,-.46)))*.1;
    col=mix(col,lens,D.m);
  }
  float fog=(1.-D.m)*(1.-trail*.85)*(.42+.3*smoothstep(.45,0.,uv.y))*(.3+.7*wet)*(1.-.5*dawn*(1.-wet));
  col=mix(col,col*.72+vec3(.022,.024,.032),fog);
  float edge=smoothstep(0.,.04,uv.x)*smoothstep(1.,.96,uv.x)*smoothstep(0.,.03,uv.y)*smoothstep(1.,.97,uv.y);
  col*=mix(.6,1.,edge);
  gl_FragColor=vec4(col,1.);
}`
  });
}

/* Soft volumetric cone under the lamp */
function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vH; varying vec3 vN, vV; void main(){ vH=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float k; varying float vH; varying vec3 vN, vV; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.); float a=f*pow(vH,1.6)*.05*k; gl_FragColor=vec4(vec3(1.,.8,.55)*a,1.); }'
  });
}

/* Dust motes drifting in the beam */
function dustPoints(h, R, count) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 3), r = rng(9);
  for (let i = 0; i < count; i++) {
    const t = 0.12 + r() * 0.88, rad = R * t * Math.sqrt(r()), a = r() * Math.PI * 2;
    pos.set([Math.cos(a) * rad, h / 2 - t * h, Math.sin(a) * rad], i * 3);
    seed.set([r(), r(), r()], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: U.time, px: { value: 1 }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time, px; attribute vec3 seed; varying float vA;
void main(){ vec3 p=position; p.x+=sin(time*.21+seed.x*6.28)*.012; p.y+=sin(time*.13+seed.y*6.28)*.018; p.z+=cos(time*.17+seed.z*6.28)*.012;
  vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
  gl_PointSize=px*(1.2+seed.x*2.2)/(-mv.z); vA=.25+.75*(.5+.5*sin(time*(.6+seed.y)+seed.z*40.)); }`,
    fragmentShader: 'uniform float k; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d)*vA*.55*k; gl_FragColor=vec4(vec3(1.,.86,.65)*a,1.); }'
  });
  return new THREE.Points(geo, mat);
}

/* Steam curling off the coffee */
function steamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: U.time }, transparent: true, depthWrite: false,
    vertexShader: VS_UV,
    fragmentShader: `uniform float time; varying vec2 vUv;
${GLSL_NOISE}
void main(){ float y=vUv.y; float x=vUv.x-.5;
  float n=fbm(vec2(x*3.+sin(y*4.-time*.7)*.4, y*2.6-time*.45));
  float n2=fbm(vec2(x*6.-time*.12, y*5.-time*.9));
  float sway=(n-.5)*.5*y;
  float w=mix(.08,.3,y);
  float a=smoothstep(w,0.,abs(x+sway))*smoothstep(0.,.12,y)*smoothstep(1.,.35,y)*smoothstep(.38,.8,n2)*.17;
  gl_FragColor=vec4(vec3(.92,.9,.87),a); }`
  });
}

/* Reflections: a stand-in for this room (dusk in the window, the lamp and the pool of light
   it throws, the dim far wall) baked once into the environment map, so glossy things mirror
   the studio instead of a generic white box */
const ENV = { room: ['#101311', 1], dusk: ['#c98a70', 1.1], night: ['#2b3866', 0.9], bulb: ['#ffd9a8', 40], shade: ['#ffb877', 3], pool: ['#ff9e5e', 1.3], far: ['#4a3b2e', 3.2] };
function roomReflections(k = ENV) {
  const s = new THREE.Scene(), O = V3(0, 0.2, 0.05);
  const lit = ([color, i], side = THREE.DoubleSide) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i), side });
  const glow = (geo, c, p, face) => { const m = new THREE.Mesh(geo, lit(c)); m.position.copy(p).sub(O); m.lookAt(face.clone().sub(O)); s.add(m); };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(7, 4.4, 7), lit(k.room, THREE.BackSide)));
  glow(new THREE.PlaneGeometry(1.1, 0.55), k.dusk, V3(-0.98, 0.38, -0.62), O);     // dusk low in the window
  glow(new THREE.PlaneGeometry(1.1, 0.75), k.night, V3(-0.98, 1.03, -0.62), O);    // night sky above it
  glow(new THREE.CircleGeometry(0.035, 24), k.bulb, V3(0.2, 0.36, -0.06), O);      // the bulb
  glow(new THREE.CircleGeometry(0.075, 32), k.shade, V3(0.21, 0.375, -0.08), O);   // inside of the shade
  glow(new THREE.CircleGeometry(0.26, 40), k.pool, V3(0.2, 0, 0.03), V3(0.2, 1, 0.03)); // pool of light on the desk
  glow(new THREE.PlaneGeometry(4.5, 1.8), k.far, V3(0, 0.9, 2.4), O);              // the far side of the room
  return s;
}

/* Scene pass: draw the room into a 4x MSAA target, then resolve it into the
   (single-sample) post-processing chain, dropping any NaN/Inf pixels on the way
   so bloom can't smear them. Only this pass needs anti-aliasing. */
function scenePass(scene, cam) {
  const msaa = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: msaa.texture } }, vertexShader: VS_UV, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); if(any(isnan(c))||any(isinf(c))) c=vec4(0.,0.,0.,1.); gl_FragColor=vec4(min(c.rgb,vec3(64.)),1.); }'
  }));
  return {
    enabled: true, needsSwap: true, clear: false, renderToScreen: false,
    setSize(w, h) { msaa.setSize(w, h); },
    render(r, write) { r.setRenderTarget(msaa); r.render(scene, cam); r.setRenderTarget(write); quad.render(r); },
    dispose() { msaa.dispose(); quad.dispose(); }
  };
}

/* Film finish: tone mapping (three.js supplies toneMapping() and the sRGB encode when
   drawing to the screen), a light split-tone grade, lens vignette, chromatic fringing, grain */
function finalShader() {
  return {
    uniforms: { tDiffuse: { value: null }, time: U.time, res: { value: new THREE.Vector2(1, 1) }, vig: { value: 1 } },
    vertexShader: VS_UV,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vig; uniform vec2 res; varying vec2 vUv;
vec3 grade(vec3 c){
  float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.94,1.,1.07),vec3(1.),smoothstep(0.,.42,l));     /* night-blue shadows */
  c*=mix(vec3(1.),vec3(1.04,1.,.94),smoothstep(.5,1.,l));      /* tungsten highlights */
  return mix(vec3(l),c,1.06);
}
void main(){ vec2 c=vUv-.5; float d=dot(c,c); vec2 o=c*d*.005*vig;
  vec3 hdr=vec3(texture2D(tDiffuse,vUv+o).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv-o).b);
  vec3 col=grade(linearToOutputTexel(vec4(toneMapping(hdr),1.)).rgb);
  float v=smoothstep(.9,.2,length(c*vec2(1.,1.2))); col*=mix(1.,mix(.5,1.,v),vig);
  float g=fract(sin(dot(floor(vUv*res)+fract(time*7.3)*113., vec2(12.9898,78.233)))*43758.5453);
  col+=(g-.5)*.028;
  gl_FragColor=vec4(col,1.); }`
  };
}
/* ───────── Materials ───────── */
function makeMaterials() {
  const M = G.M = {};
  M.plastic = procMat(new THREE.MeshPhysicalMaterial({ color: '#e0d5bd', roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45 }),
    { key: 'plastic', albedo: 'diffuseColor.rgb*=.95+.08*fbm3(p*24.);', bump: 'hgt=fbm3(p*650.)*.000035;' });
  M.plasticDk = procMat(new THREE.MeshPhysicalMaterial({ color: '#b3a88f', roughness: 0.6 }), { key: 'plasticdk', bump: 'hgt=fbm3(p*650.)*.00003;' });
  M.key = procMat(new THREE.MeshPhysicalMaterial({ color: '#b9b1a1', roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
    { key: 'key', albedo: 'diffuseColor.rgb*=.96+.06*fbm3(p*40.);', bump: 'hgt=fbm3(p*900.)*.00002;' });
  M.black = new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.7 });
  M.crt = new THREE.MeshPhysicalMaterial({ color: '#2a2e2a', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#0a0d0b' });
  M.paint = new THREE.MeshPhysicalMaterial({ color: '#131313', roughness: 0.4, metalness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  M.brass = new THREE.MeshStandardMaterial({ color: '#c49a5c', metalness: 1, roughness: 0.3 });
  M.chrome = new THREE.MeshStandardMaterial({ color: '#d4d4d4', metalness: 1, roughness: 0.22 });
  M.steel = new THREE.MeshStandardMaterial({ color: '#0e0f0f', metalness: 0.6, roughness: 0.5 });
  M.cord = new THREE.MeshStandardMaterial({ color: '#cbc2ae', roughness: 0.55 });
  M.wood = procMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.22 }), {
    key: 'wood',
    pre: 'float WN=fbm(vec2(pW.x*1.4,pW.z*6.)), WG=fbm(vec2(pW.x*2.2,pW.z*85.));',
    albedo: `float n=WN; float g=WG; float r=sin((p.z*24.+n*5.5+p.x*.35)*6.2831)*.5+.5;
      vec3 dk=vec3(.028,.012,.006), lt=vec3(.15,.07,.032); diffuseColor.rgb=mix(dk,lt,clamp(.18+.55*n+.22*r*g+.2*g,0.,1.));`,
    rough: 'roughnessFactor=.4+.3*WG;',
    bump: 'hgt=(WG*.6+fbm(vec2(p.x*9.,p.z*300.))*.4)*.00025;'
  });
  M.plaster = procMat(new THREE.MeshStandardMaterial({ color: '#2d3e34', roughness: 0.93 }),
    { key: 'plaster', albedo: 'diffuseColor.rgb*=.8+.3*fbm3(p*3.5)+.12*fbm3(p*22.);', bump: 'hgt=(fbm3(p*55.)*.65+fbm3(p*11.)*.35)*.0016;' });
  /* Unglazed clay: mottled, with a chalky mineral bloom and a darker damp band at the foot */
  M.terracotta = procMat(new THREE.MeshStandardMaterial({ color: '#8f5d48', roughness: 0.96 }), {
    key: 'terra',
    albedo: `float n=fbm3(p*38.), b=smoothstep(.56,.8,fbm3(p*13.+4.));
      diffuseColor.rgb*=.78+.34*n; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.4,.35),b*.5);
      diffuseColor.rgb*=1.-.32*smoothstep(.035,0.,p.y);`,
    bump: 'hgt=fbm3(p*380.)*.00018+fbm3(p*60.)*.0001;'
  });
  /* Potting mix, flecked with perlite */
  M.soil = procMat(new THREE.MeshStandardMaterial({ color: '#241a12', roughness: 1 }), {
    key: 'soil',
    albedo: 'diffuseColor.rgb*=.55+.9*fbm3(p*260.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.68,.63),smoothstep(.76,.84,fbm3(p*700.+7.)));',
    bump: 'hgt=fbm3(p*500.)*.0006;'
  });
  /* Sansevieria 'Laurentii': deep green with broken grey-green cross-bands and golden margins,
     waxy. Drawn in leaf space (vUv): u across the blade, v up it; the integer part of u picks
     each leaf's own pattern */
  M.leaf = procMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.55, specularIntensity: 0.45, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.7, side: THREE.DoubleSide }), {
    key: 'leaf',
    pre: `float LS=floor(vUv.x), LU=fract(vUv.x), LV=vUv.y, LE=abs(LU-.5)*2.;
      float LB=sin((LV*19.+fbm(vec2(LU*2.2+LS*7.3,LV*4.+LS*1.7))*2.2+LU*.6+LS*.37)*6.2831)*.5+.5;
      LB=smoothstep(.3,.92,LB+(fbm(vec2(LU*6.+LS*3.1,LV*34.))-.5)*.7);`,
    albedo: `vec3 c=mix(vec3(.004,.05,.03),vec3(.01,.095,.055),fbm(vec2(LU*3.+LS,LV*12.)));
      c=mix(c,vec3(.03,.2,.13),LB*.55*(1.-LE*.5));
      float mw=.86+.05*fbm(vec2(LV*16.+LS*5.,LS*2.));
      c=mix(c,vec3(.2,.32,.05),smoothstep(mw,mw+.05,LE));
      diffuseColor.rgb=mix(c,vec3(.11,.085,.04),smoothstep(.955,1.,LV)*.85);`,
    rough: 'roughnessFactor=.5+.16*fbm(vec2(LU*6.,LV*40.));',
    bump: 'hgt=LB*.00004+fbm(vec2(LU*40.,LV*400.))*.00002;'
  });
  M.leaf.defines = { USE_UV: '' };
  M.enamel = new THREE.MeshPhysicalMaterial({ color: '#eee8da', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  M.enamelBlue = new THREE.MeshPhysicalMaterial({ color: '#1f3563', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  M.coffee = new THREE.MeshPhysicalMaterial({ color: '#130904', roughness: 0.06, clearcoat: 1 });
  M.fabric = procMat(new THREE.MeshStandardMaterial({ color: '#252a30', roughness: 0.97 }), { key: 'fabric', bump: 'hgt=fbm3(p*1400.)*.00005;' });
}

/* ───────── Room: plaster wall, steel window, walnut desk ───────── */
function buildRoom() {
  const M = G.M, X0 = -1.55, X1 = -0.42, Y0 = 0.1, Y1 = 1.4, CX = (X0 + X1) / 2, CY = (Y0 + Y1) / 2, WW = X1 - X0, WH = Y1 - Y0;
  const wall = new THREE.Shape();
  wall.moveTo(-3.5, -0.05); wall.lineTo(3.5, -0.05); wall.lineTo(3.5, 2.6); wall.lineTo(-3.5, 2.6); wall.lineTo(-3.5, -0.05);
  const hole = new THREE.Path();
  hole.moveTo(X0, Y0); hole.lineTo(X0, Y1); hole.lineTo(X1, Y1); hole.lineTo(X1, Y0); hole.lineTo(X0, Y0);
  wall.holes.push(hole);
  mesh(new THREE.ShapeGeometry(wall), M.plaster, 0, 0, -0.5).castShadow = false;
  const RD = 0.14, rz = -0.5 - RD / 2;
  mesh(new THREE.BoxGeometry(0.02, WH, RD), M.plaster, X0 - 0.01, CY, rz);
  mesh(new THREE.BoxGeometry(0.02, WH, RD), M.plaster, X1 + 0.01, CY, rz);
  mesh(new THREE.BoxGeometry(WW + 0.04, 0.02, RD), M.plaster, CX, Y1 + 0.01, rz);
  mesh(new THREE.BoxGeometry(WW + 0.08, 0.028, RD + 0.06), M.plaster, CX, Y0 - 0.014, rz + 0.03);
  const FZ = -0.6, fp = 0.034, fd = 0.03;
  [[X0 + fp / 2, CY, fp, WH], [X1 - fp / 2, CY, fp, WH], [CX, Y1 - fp / 2, WW, fp], [CX, Y0 + fp / 2, WW, fp]]
    .forEach(([x, y, w, h]) => { mesh(new THREE.BoxGeometry(w, h, fd), M.steel, x, y, FZ).userData.pick = 'window'; });
  for (let i = 1; i < 3; i++) mesh(new THREE.BoxGeometry(0.018, WH, fd * 0.8), M.steel, X0 + WW * i / 3, CY, FZ).userData.pick = 'window';
  for (let i = 1; i < 4; i++) mesh(new THREE.BoxGeometry(WW, 0.018, fd * 0.8), M.steel, CX, Y0 + WH * i / 4, FZ).userData.pick = 'window';
  const glass = mesh(new THREE.PlaneGeometry(WW - 0.01, WH - 0.01), rainMaterial(WW / WH), CX, CY, FZ - 0.008, null, false);
  G.rainU = glass.material.uniforms; glass.userData.pick = 'window';
  mesh(new RoundedBoxGeometry(3.4, 0.04, 0.95, 2, 0.006), M.wood, 0, -0.02, -0.025).castShadow = false;
  const fl = mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#0b0b0a', roughness: 0.9 }), 0, -0.76, 0, null, false);
  fl.rotation.x = -Math.PI / 2;
  G.win = { x: CX, y: CY, w: WW, h: WH };
}

/* ───────── Macintosh 128K ───────── */
function recessGeo(ow, oh, iw, ih, cy, z0, z1) {
  const o = [[-ow / 2, cy - oh / 2], [ow / 2, cy - oh / 2], [ow / 2, cy + oh / 2], [-ow / 2, cy + oh / 2]];
  const i = [[-iw / 2, cy - ih / 2], [iw / 2, cy - ih / 2], [iw / 2, cy + ih / 2], [-iw / 2, cy + ih / 2]], p = [];
  for (let k = 0; k < 4; k++) {
    const a = o[k], b = o[(k + 1) % 4], c = i[(k + 1) % 4], d = i[k];
    p.push(a[0], a[1], z0, b[0], b[1], z0, c[0], c[1], z1, a[0], a[1], z0, c[0], c[1], z1, d[0], d[1], z1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.computeVertexNormals();
  return geo;
}
function buildMac() {
  const M = G.M, g = new THREE.Group();
  g.position.set(0, 0.006, -0.12); G.scene.add(g);
  const W = 0.244, H = 0.344, D = 0.274, bv = 0.004, RW = 0.214, RH = 0.176, RCY = 0.23, GW = 0.194, GH = 0.15, FZ = D / 2;
  const shape = rrect(new THREE.Shape(), W - 2 * bv, H - 2 * bv, 0.011, 0, H / 2);
  shape.holes.push(rrect(new THREE.Path(), RW + 2 * bv, RH + 2 * bv, 0.006, 0, RCY));
  const body = new THREE.ExtrudeGeometry(shape, { depth: D - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 4, curveSegments: 12 });
  body.translate(0, 0, -(D - 2 * bv) / 2);
  mesh(body, M.plastic, 0, 0, 0, g);
  const z0 = FZ - bv, zG = z0 - 0.014;
  mesh(recessGeo(RW, RH, GW, GH, RCY, z0, zG), M.plastic, 0, 0, 0, g);
  const gg = new THREE.PlaneGeometry(GW, GH, 24, 18), pa = gg.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) / (GW / 2), y = pa.getY(i) / (GH / 2); pa.setZ(i, 0.006 * (1 - x * x * 0.8) * (1 - y * y * 0.8)); }
  gg.computeVertexNormals();
  mesh(gg, M.crt, 0, RCY, zG + 0.0003, g);
  G.SW = 0.1806; G.SH = G.SW / 1.4953;
  const zS = zG + 0.0072;
  /* The lit picture (behind the HTML screen, feeding the bloom) and its halation in the glass */
  G.glowMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  G.glowMesh = mesh(new THREE.ShapeGeometry(rrect(new THREE.Shape(), G.SW, G.SH, 0.0047), 6), G.glowMat, 0, RCY, zS - 0.0005, g, false);
  G.haloMat = new THREE.MeshBasicMaterial({ map: haloTexture(GW, GH, G.SW, G.SH), color: '#dde6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  G.haloMesh = mesh(new THREE.PlaneGeometry(GW, GH), G.haloMat, 0, RCY, zS - 0.0008, g, false);
  G.SC = V3(0, 0.006 + RCY, -0.12 + zS);
  mesh(new THREE.BoxGeometry(0.226, 0.0014, 0.002), M.plasticDk, 0, 0.128, FZ - 0.0006, g, false);
  mesh(new THREE.BoxGeometry(0.092, 0.0042, 0.004), M.black, 0.0185, 0.064, FZ - 0.0012, g, false);
  mesh(new THREE.BoxGeometry(0.019, 0.0125, 0.002), M.plasticDk, 0.0755, 0.064, FZ - 0.0003, g, false);
  mesh(new THREE.BoxGeometry(0.012, 0.0036, 0.002), M.black, 0.0755, 0.064, FZ + 0.0004, g, false);
  mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.002, 12), M.black, 0.083, 0.0575, FZ, g, false).rotation.x = Math.PI / 2;
  mesh(new THREE.PlaneGeometry(0.0105, 0.0126), new THREE.MeshStandardMaterial({ map: appleTexture(), transparent: true, roughness: 0.35 }), -0.102, 0.038, FZ + 0.0003, g, false);
  mesh(new RoundedBoxGeometry(W - 0.012, 0.008, D - 0.02, 2, 0.003), M.plasticDk, 0, -0.002, 0, g);
  mesh(new THREE.BoxGeometry(0.13, 0.003, 0.022), M.plasticDk, 0, H - 0.0005, -D / 2 + 0.035, g, false);
  blob(0.36, 0.4, 0, -0.12, 0.7);
}

/* ───────── Keyboard, with real keys that press when you type ───────── */
const KB_ROWS = (() => {
  const P = { '`': 'Backquote', '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', ';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash' };
  const code = ch => /[0-9]/.test(ch) ? 'Digit' + ch : /[A-Z]/.test(ch) ? 'Key' + ch : P[ch];
  const row = (pre, chars, post) => [...pre, ...[...chars].map(ch => [ch, code(ch), 1]), ...post];
  return [
    row([], '`1234567890-=', [['backspace', 'Backspace', 1.9]]),
    row([['tab', 'Tab', 1.5]], 'QWERTYUIOP[]', [['\\', 'Backslash', 1.4]]),
    row([['caps lock', 'CapsLock', 1.8]], "ASDFGHJKL;'", [['return', 'Enter', 2.1]]),
    row([['shift', 'ShiftLeft', 2.3]], 'ZXCVBNM,./', [['shift', 'ShiftRight', 2.3]]),
    [['option', 'AltLeft', 1.5], ['⌘', 'MetaLeft', 1.3], ['', 'Space', 7.4], ['enter', 'NumpadEnter', 1.5], ['option', 'AltRight', 1.5]]
  ];
})();
function buildKeyboard() {
  const M = G.M, g = new THREE.Group();
  g.position.set(0, 0.012, 0.175); g.rotation.x = 0.06; G.scene.add(g);
  mesh(new RoundedBoxGeometry(0.33, 0.024, 0.14, 4, 0.009), M.plastic, 0, 0, 0, g);
  mesh(new THREE.BoxGeometry(0.302, 0.002, 0.108), new THREE.MeshStandardMaterial({ color: '#8d846f', roughness: 0.8 }), 0, 0.0112, -0.0025, g, false);
  const pitch = 0.0195, cap = 0.0172, gap = pitch - cap, keys = [];
  KB_ROWS.forEach((row, r) => {
    let x = -row.reduce((a, k) => a + k[2], 0) * pitch / 2;
    row.forEach(([label, code, u]) => { keys.push({ label, code, x: x + u * pitch / 2, z: -0.041 + r * pitch, w: u * pitch - gap }); x += u * pitch; });
  });
  const im = G.keyMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(cap, 0.0085, cap, 2, 0.0022), M.key, keys.length);
  im.castShadow = im.receiveShadow = true; g.add(im);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  keys.forEach((k, i) => {
    const p = V3(k.x, 0.0162, k.z), s = V3(k.w / cap, 1, 1);
    m4.compose(p, q, s); im.setMatrixAt(i, m4);
    if (!G.keys.has(k.code)) G.keys.set(k.code, { i, p, s });
  });
  const AW = 0.31, AD = 0.106, AZ = -0.0025, ppm = 2048 / AW;
  const tex = canvasTex(2048, Math.round(AD * ppm), x => {
    x.fillStyle = '#5a5347'; x.textBaseline = 'top';
    keys.forEach(k => {
      x.font = `500 ${k.label.length > 1 ? 15 : 22}px "IBM Plex Mono", Menlo, monospace`;
      x.fillText(k.label, (k.x - k.w / 2 + 0.0026 + AW / 2) * ppm, (k.z - cap / 2 + 0.0024 - (AZ - AD / 2)) * ppm);
    });
  });
  mesh(new THREE.PlaneGeometry(AW, AD), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 0, 0.0207, AZ, g, false).rotation.x = -Math.PI / 2;
  coil([V3(0.11, 0.012, 0.104), V3(0.12, 0.006, 0.08), V3(0.11, 0.006, 0.05), V3(0.1, 0.012, 0.022)], 16, 0.0042, 0.0013, M.cord);
  blob(0.42, 0.22, 0, 0.178, 0.6);
}

/* ───────── Mouse on a felt pad, cord running behind the Mac ───────── */
function buildMouse() {
  const M = G.M;
  mesh(new RoundedBoxGeometry(0.2, 0.003, 0.24, 2, 0.0012), M.fabric, 0.27, 0.0015, 0.165);
  blob(0.26, 0.3, 0.27, 0.165, 0.45);
  const g = G.mouseG = new THREE.Group();
  g.position.set(0.27, 0.003, 0.17); g.rotation.y = -0.08; G.scene.add(g);
  G.mouseHome = g.position.clone();
  mesh(new RoundedBoxGeometry(0.058, 0.032, 0.106, 4, 0.009), M.plastic, 0, 0.016, 0, g);
  G.mouseBtnY = 0.0305;
  G.mouseBtn = mesh(new RoundedBoxGeometry(0.047, 0.006, 0.041, 2, 0.0018), M.plasticDk, 0, G.mouseBtnY, -0.029, g);
  const pts = [V3(0.266, 0.014, 0.116), V3(0.262, 0.006, 0.09), V3(0.232, 0.0035, 0.02), V3(0.172, 0.0035, -0.08), V3(0.136, 0.0035, -0.19), V3(0.1, 0.02, -0.262)];
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.0021, 8), M.cord);
}

/* ───────── Desk lamp: the key light, with shadows, a beam and dust ───────── */
function buildLamp() {
  const M = G.M, s = G.scene;
  const P0 = V3(0.4, 0.034, -0.27), P1 = V3(0.435, 0.3, -0.232), P2 = V3(0.215, 0.405, -0.1), T = V3(0.2, 0, 0.03);
  mesh(new THREE.CylinderGeometry(0.066, 0.071, 0.022, 48), M.paint, 0.4, 0.011, -0.27);
  mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.014, 24), M.paint, 0.4, 0.029, -0.27);
  const n = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(P1, P0), new THREE.Vector3().subVectors(P2, P1)).normalize();
  [-1, 1].forEach(sg => {
    const o = n.clone().multiplyScalar(0.0075 * sg);
    rod(P0.clone().add(o), P1.clone().add(o), 0.0032, M.paint);
    rod(P1.clone().add(o), P2.clone().add(o), 0.003, M.paint);
  });
  const up = new THREE.Vector3().subVectors(P1, P0), side = V3(-0.014, 0, 0);
  coil([P0.clone().addScaledVector(up, 0.12).add(side), P0.clone().addScaledVector(up, 0.34).add(side), P0.clone().addScaledVector(up, 0.56).add(side)], 22, 0.0042, 0.0009, M.chrome);
  [P0, P1, P2].forEach(P => mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.024, 20), M.brass, P.x, P.y, P.z).quaternion.setFromUnitVectors(V3(0, 1, 0), n));
  const dir = new THREE.Vector3().subVectors(T, P2).normalize();
  const head = new THREE.Group();
  head.position.copy(P2).addScaledVector(dir, 0.014);
  head.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); s.add(head);
  const prof = [[0, -0.014], [0.017, -0.014], [0.021, -0.002], [0.028, 0.018], [0.045, 0.048], [0.064, 0.075], [0.067, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 48), M.paint, 0, 0, 0, head);
  const lining = new THREE.MeshStandardMaterial({ color: '#e8e0cf', roughness: 0.6, side: THREE.BackSide, emissive: '#ffcf8a', emissiveIntensity: 0.35 });
  mesh(new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(v.x * 0.96, v.y + 0.0015)), 48), lining, 0, 0, 0, head, false);
  const bulb = mesh(new THREE.SphereGeometry(0.019, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.4, 3.6) }), 0, 0.05, 0, head, false);
  head.updateMatrixWorld(true);
  const bw = bulb.getWorldPosition(new THREE.Vector3());
  const spot = G.spot = new THREE.SpotLight('#ffc27e', 2.3, 0, 0.5, 0.7, 2);
  spot.position.copy(bw); spot.target.position.copy(T); s.add(spot, spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.00015; spot.shadow.normalBias = 0.012;
  spot.shadow.camera.near = 0.05; spot.shadow.camera.far = 2;
  const spill = new THREE.PointLight('#ffb070', 0.18, 1.6, 2);
  spill.position.copy(P2).add(V3(0.04, 0.06, -0.08)); s.add(spill);
  /* Lamplight bouncing off the walnut: warms the wall, the Mac's flank and the mug */
  const bounce = new THREE.RectAreaLight('#ff9d5c', 0.9, 0.42, 0.3);
  bounce.position.set(T.x + 0.02, 0.004, T.z); bounce.lookAt(T.x + 0.02, 1, T.z); s.add(bounce);
  const bh = 0.52, br = bh * Math.tan(0.5), cone = new THREE.Group();
  cone.position.copy(bw).addScaledVector(dir, 0.015 + bh / 2);
  cone.quaternion.setFromUnitVectors(V3(0, -1, 0), dir); s.add(cone);
  const beam = beamMaterial();
  cone.add(new THREE.Mesh(new THREE.ConeGeometry(br, bh, 48, 1, true), beam));
  cone.traverse(o => { o.userData.nopick = true; });
  G.dust = dustPoints(bh, br, 420); G.dust.userData.nopick = true; cone.add(G.dust);
  blob(0.22, 0.22, 0.4, -0.27, 0.6);
  /* Everything the lamp lights, on one dimmer (0 = off, 1 = on) for the warm-up at the start */
  G.setLamp = k => {
    spot.intensity = 2.3 * k; spill.intensity = 0.18 * k; bounce.intensity = 0.9 * k; G.scene.environmentIntensity = 0.3 + 0.7 * k;
    bulb.material.color.setRGB(0.2 + 8.8 * k, 0.18 + 6.2 * k, 0.15 + 3.45 * k);
    lining.emissiveIntensity = 0.35 * k; beam.uniforms.k.value = k; G.dust.material.uniforms.k.value = k;
  };
}

/* ───────── Snake plant in a terracotta pot ───────── */
/* One blade: a pointed strap folded into a shallow V, arched back and slightly twisted.
   The leaf's seed rides in the integer part of its u coordinate (see M.leaf) */
function leafGeo(h, w, arch, twist, seed) {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 40), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let k = 0; k < p.count; k++) {
    const u = p.getX(k), v = p.getY(k) + 0.5, wv = w * Math.pow(Math.sin(Math.PI * (0.14 + 0.86 * v)), 0.7);
    const x = u * wv, z = -Math.pow(Math.abs(u) * 2, 1.5) * wv * 0.2, a = twist * v, c = Math.cos(a), s = Math.sin(a);
    p.setXYZ(k, x * c - z * s, v * h, x * s + z * c + arch * v * v);
    uv.setX(k, seed + 0.002 + uv.getX(k) * 0.996);
  }
  geo.computeVertexNormals();
  return geo;
}
function buildPlant() {
  const M = G.M, g = new THREE.Group(), r = rng(11);
  g.position.set(-0.36, 0, -0.33); G.scene.add(g);
  const lathe = pts => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64), M.terracotta, 0, 0, 0, g);
  lathe([[0, 0], [0.074, 0], [0.079, 0.003], [0.082, 0.013], [0.078, 0.014], [0.074, 0.006], [0, 0.006]]);                       // saucer
  lathe([[0, 0.006], [0.049, 0.006], [0.052, 0.01], [0.066, 0.103], [0.075, 0.105], [0.078, 0.109], [0.079, 0.13],
    [0.077, 0.135], [0.072, 0.136], [0.069, 0.133], [0.066, 0.116], [0.001, 0.116]]);                                          // pot, rolled rim
  mesh(new THREE.CircleGeometry(0.0664, 48), M.soil, 0, 0.12, 0, g).rotation.x = -Math.PI / 2;
  /* Three clumps off the rhizome, each a fan: the middle blades stand tallest, the outer ones lean away */
  let seed = 0;
  for (const [cx, cz, n] of [[-0.021, 0.008, 5], [0.022, -0.006, 4], [0.003, 0.027, 3]]) {
    const face = r() * Math.PI * 2;
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1) - 0.5, h = (0.47 - Math.abs(t) * 0.26) * (0.78 + r() * 0.3), w = 0.037 + r() * 0.02;
      const leaf = mesh(leafGeo(h, w, (0.012 + r() * 0.04) * (0.5 + Math.abs(t) * 2.4), (r() - 0.5) * 1.1, seed++), M.leaf,
        cx + Math.cos(face) * t * 0.016, 0.114, cz - Math.sin(face) * t * 0.016, g);
      leaf.rotation.set(0.04 + r() * 0.08 + Math.abs(t) * 0.22, face + t * 1.1 + (r() - 0.5) * 0.35, t * 0.5, 'YXZ');
    }
  }
  blob(0.27, 0.27, -0.36, -0.33, 0.65);
}

/* ───────── Coffee, floppies, poster ───────── */
/* The mug sits in the lamplight, not out at the frame's corner: the overview's shifted lens
   is wide, and round things near its bottom corners stretch and lean */
const MUG = { x: 0.405, z: -0.035 };
function buildMug() {
  const M = G.M, g = new THREE.Group();
  g.position.set(MUG.x, 0, MUG.z); g.rotation.y = -0.5; G.scene.add(g);
  const prof = [[0, 0], [0.037, 0], [0.04, 0.003], [0.041, 0.093], [0.0395, 0.096], [0.0365, 0.095], [0.0355, 0.006], [0.0005, 0.006]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 56), M.enamel, 0, 0, 0, g);
  mesh(new THREE.TorusGeometry(0.038, 0.0021, 10, 56), M.enamelBlue, 0, 0.0955, 0, g).rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.0356, 48), M.coffee, 0, 0.079, 0, g, false).rotation.x = -Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.021, 0.0055, 14, 32, Math.PI), M.enamel, 0.04, 0.05, 0, g).rotation.z = -Math.PI / 2;
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.18), steamMaterial());
  steam.userData.nopick = true;
  steam.position.set(MUG.x, 0.18, MUG.z); G.scene.add(steam);
  blob(0.13, 0.13, MUG.x, MUG.z, 0.55);
}
function buildFloppies() {
  const edge = new THREE.MeshStandardMaterial({ color: '#262629', roughness: 0.5 });
  /* In the lamplight, right of the Mac: visible whatever the window's shape, and clear of the label */
  const [, disk] = [['System', 'Startup disk', 0.262, 0.0017, -0.128, 0.5], ['Portfolio', 'System 1.1 · 400K', 0.255, 0.0052, -0.121, 0.74]].map(([l, s, x, y, z, ry]) => {
    const top = new THREE.MeshStandardMaterial({ map: floppyTexture(l, s), roughness: 0.45 }), m = mesh(new THREE.BoxGeometry(0.09, 0.0033, 0.094), [edge, edge, top, edge, edge, edge], x, y, z);
    m.rotation.y = ry; return m;
  });
  disk.userData.pick = 'floppy';
  G.disk = { mesh: disk, home: disk.position.clone(), ry: disk.rotation.y, inside: false, anim: null };
  blob(0.14, 0.14, 0.258, -0.125, 0.5);
}
/* The Portfolio disk's trip: lift off the pile, square up, carry to the drive, slide in shutter first */
const SLOT = { x: 0.0185, y: 0.07, z: 0.017 };
function diskPose(e) {
  const d = G.disk, h = d.home, sm = k => k * k * (3 - 2 * k), seg = (a, b) => sm(Math.min(1, Math.max(0, (e - a) / (b - a))));
  const lift = seg(0, 0.28), carry = seg(0.22, 0.72), push = seg(0.72, 1);
  d.mesh.position.set(h.x + (SLOT.x - h.x) * carry, h.y + 0.07 * lift * (1 - carry) + (SLOT.y - h.y) * carry, h.z + (SLOT.z + 0.07 - h.z) * carry - 0.12 * push);
  d.mesh.rotation.y = d.ry * (1 - Math.max(lift, carry));
}
function moveDisk(inward, done) { G.disk.anim = { t0: performance.now(), inward, done }; }
function stepDisk(now) {
  const a = G.disk.anim, k = Math.min(1, (now - a.t0) / (reduceMotion ? 1 : 1500));
  diskPose(a.inward ? k : 1 - k);
  G.renderer.shadowMap.needsUpdate = G.dirty = true;
  if (k >= 1) { G.disk.anim = null; G.disk.inside = a.inward; a.done?.(); }
}
function buildPoster() {
  const M = G.M, g = new THREE.Group(), W = 0.3, H = 0.4, f = 0.012, d = 0.02;
  g.position.set(0.555, 0.42, -0.492); G.scene.add(g);
  [[0, H / 2 - f / 2, W, f], [0, -H / 2 + f / 2, W, f], [-W / 2 + f / 2, 0, f, H], [W / 2 - f / 2, 0, f, H]]
    .forEach(([x, y, w, h]) => mesh(new THREE.BoxGeometry(w, h, d), M.paint, x, y, 0, g));
  mesh(new THREE.PlaneGeometry(W - 2 * f, H - 2 * f), new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.75 }), 0, 0, -0.002, g);
  mesh(new THREE.PlaneGeometry(W - 2 * f, H - 2 * f), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.1, clearcoat: 1 }), 0, 0, 0.006, g, false);
}

/* ───────── Fill lights: dusk through the window, the CRT's own glow ───────── */
function buildLights() {
  const s = G.scene;
  s.add(new THREE.HemisphereLight('#51608a', '#24170e', 0.45));
  const win = G.winLight = new THREE.RectAreaLight('#8594c4', 1.3, G.win.w, G.win.h * 0.6);
  win.position.set(G.win.x, G.win.y + G.win.h * 0.18, -0.52); win.lookAt(-0.5, 0.5, 1); s.add(win);
  const scr = G.screenLight = new THREE.RectAreaLight('#dfe8ff', 0, G.SW, G.SH);
  scr.position.set(G.SC.x, G.SC.y, G.SC.z + 0.002); scr.lookAt(G.SC.x, G.SC.y - 0.05, 2); s.add(scr);
}
/* ───────── Assemble the scene and hand over from the CSS room ───────── */
function buildHQ() {
  const renderer = G.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const cv = renderer.domElement;
  cv.id = 'hq'; cv.tabIndex = 0;
  cv.setAttribute('role', 'button'); cv.setAttribute('aria-label', 'The Macintosh on the desk. Press Enter to use it.');
  document.body.prepend(cv); document.body.append(hqWrap);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow moves unless a key or the mouse is pressed
  renderer.shadowMap.needsUpdate = true;
  G.dpr = Math.min(devicePixelRatio || 1, 1.75);

  const scene = G.scene = new THREE.Scene();
  scene.background = new THREE.Color('#040504');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(roomReflections(), 0.02, 0.005, 20).texture;
  scene.environmentIntensity = 1;
  pmrem.dispose();
  RectAreaLightUniformsLib.init();

  const cam = G.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 30);
  cam.updateProjectionMatrix = function () {
    const f = this.userData.f; if (!f) return;
    const n = this.near;
    this.projectionMatrix.makePerspective(n * f.l, n * f.r, n * f.t, n * f.b, n, this.far);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  };

  makeMaterials();
  /* Everything a builder adds is tagged with what clicking it does (see DESK); blobs, beams and steam opt out */
  G.pickables = [];
  const tag = (kind, build) => { const n = scene.children.length; build();
    scene.children.slice(n).forEach(o => o.traverse(m => { if (m.isMesh && !m.userData.nopick) { m.userData.pick ??= kind; G.pickables.push(m); } })); };
  tag('wall', buildRoom); tag('mac', buildMac); tag('keyboard', buildKeyboard); tag('mouse', buildMouse); tag('lamp', buildLamp);
  tag('plant', buildPlant); tag('mug', buildMug); tag('pile', buildFloppies); tag('poster', buildPoster); buildLights();
  G.tip = document.createElement('div'); G.tip.id = 'hq-tip'; G.tip.setAttribute('aria-hidden', 'true'); document.body.append(G.tip);

  const comp = G.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  comp.addPass(scenePass(scene, cam));
  G.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.42, 0.96);
  comp.addPass(G.bloom);
  G.finalPass = new ShaderPass(finalShader());
  comp.addPass(G.finalPass);

  cv.addEventListener('click', e => {
    if (view.zoomed) return;
    DESK[pickAt(e.clientX, e.clientY)]?.();
    G.hot = undefined; G.ptrMoved = true; /* the label may have changed ("Switch on the lamp") */
  });
  cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); DESK.mac(); } });
  hqApi();
  HQ.power(power === 'on');
}

/* Phones never show the room, so three.js is only fetched once the window is wide enough to use it */
function whenWide(load) {
  if (!view.mobile) return load();
  addEventListener('resize', function grow() { if (!view.mobile) { removeEventListener('resize', grow); load(); } });
}
/* Compile the room's shaders before the first frame is drawn. The browser builds them off the main thread
   and in parallel; left to the first render, they compile one after another and freeze the page meanwhile.
   Compiled against a float target like the scene pass's, so the programs are the ones that pass will ask for */
async function warmUp() {
  const r = G.renderer, rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  r.setRenderTarget(rt);
  try { await r.compileAsync(G.scene, G.camera); } catch (e) {} finally { r.setRenderTarget(null); rt.dispose(); }
}
/* three.js and its add-ons come as one file from this site (tools/vendor-three.sh builds it).
   If that file can't be had, the same modules are fetched one by one from the CDN in the import map */
async function loadThree() {
  try { return await import('/vendor/three-hq.js?v=0.170.0'); } catch (e) {
    const A = 'three/addons/';
    const m = await Promise.all(['three', A + 'geometries/RoundedBoxGeometry.js', A + 'postprocessing/EffectComposer.js', A + 'postprocessing/Pass.js',
      A + 'postprocessing/UnrealBloomPass.js', A + 'postprocessing/ShaderPass.js', A + 'lights/RectAreaLightUniformsLib.js'].map(s => import(s)));
    return Object.assign({}, ...m);
  }
}
whenWide(async () => {
  try {
    THREE = await loadThree();
    ({ RoundedBoxGeometry, EffectComposer, FullScreenQuad, UnrealBloomPass, ShaderPass, RectAreaLightUniformsLib } = THREE);
    await Promise.all([document.fonts.load('italic 40px "Instrument Serif"'), document.fonts.load('500 20px "IBM Plex Mono"')]).catch(() => {});
    buildHQ();
    await warmUp();
    requestAnimationFrame(tick);
    syncGfxBtn();
    layout(false);
    requestAnimationFrame(lightsUp);
  } catch (e) {
    console.warn('High graphics mode is unavailable:', e);
    HQ.failed = true;
    syncGfxBtn();
    lightsUp();
  }
});
