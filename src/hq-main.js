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
