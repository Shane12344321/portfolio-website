/* Terra Viva — procedural nature scene + parallax scroll engine */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.innerWidth < 768;

  /* ================= utils ================= */

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rng = mulberry32(20250601);

  function hash2(x, y) {
    var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    var xf = x - xi, yf = y - yi;
    var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    var u = smooth(xf), v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct) {
    var v = 0, amp = 0.5, f = 1;
    for (var i = 0; i < oct; i++) { v += amp * vnoise(x * f, y * f); amp *= 0.5; f *= 2; }
    return v;
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function gauss(x, c, w) { var d = (x - c) / w; return Math.exp(-d * d); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ================= scroll + parallax engine (always runs) ================= */

  var smoothEl = document.getElementById('smooth');
  var content = document.getElementById('content');
  var target = 0, current = 0, maxScroll = 1;
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-speed]'));
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  var splitEls = Array.prototype.slice.call(document.querySelectorAll('[data-split]'));

  function setHeight() {
    document.body.style.height = content.offsetHeight + 'px';
    maxScroll = Math.max(1, document.body.offsetHeight - window.innerHeight);
  }

  splitEls.forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach(function (w, i) {
      var outer = document.createElement('span');
      outer.className = 'w';
      var inner = document.createElement('span');
      inner.className = 'wi';
      inner.textContent = w;
      inner.style.transitionDelay = (i * 0.035) + 's';
      outer.appendChild(inner);
      el.appendChild(outer);
      el.appendChild(document.createTextNode(' '));
    });
  });

  document.querySelectorAll('[data-goto]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var el = document.querySelector(a.getAttribute('data-goto'));
      if (el) {
        var y = el.getBoundingClientRect().top + window.scrollY - 0;
        window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
      }
    });
  });

  /* ================= loader ================= */

  var loadNum = document.getElementById('loadNum');
  var loader = document.getElementById('loader');
  var loadStart = performance.now();
  function tickLoader(now) {
    var t = clamp((now - loadStart) / 900, 0, 1);
    loadNum.textContent = Math.round(t * 100);
    if (t < 1) { requestAnimationFrame(tickLoader); return; }
    loader.classList.add('done');
    document.body.classList.add('loaded');
    setTimeout(function () { if (loader.parentNode) loader.parentNode.removeChild(loader); }, 1000);
  }
  requestAnimationFrame(tickLoader);

  /* ================= generative card art ================= */

  function drawCards() {
    document.querySelectorAll('canvas[data-art]').forEach(function (cv) {
      var art = cv.getAttribute('data-art');
      var seed = parseInt(cv.getAttribute('data-seed') || '1', 10);
      var r = mulberry32(seed * 7919 + 13);
      var w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = w * dpr; cv.height = h * dpr;
      var ctx = cv.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#efe9db';
      ctx.fillRect(0, 0, w, h);
      if (art === 'fern') drawFern(ctx, w, h, r);
      else if (art === 'bloom') drawBloom(ctx, w, h, r);
      else if (art === 'reeds') drawReeds(ctx, w, h, r);
      else if (art === 'leaf') drawLeaf(ctx, w, h, r);
    });
  }

  function drawFern(ctx, w, h, r) {
    var baseX = w * (0.5 + (r() - 0.5) * 0.1), baseY = h * 0.94;
    var lean = (r() - 0.5) * 0.5, len = h * (0.62 + r() * 0.2);
    ctx.lineCap = 'round';
    var segs = 26;
    var pts = [];
    for (var i = 0; i <= segs; i++) {
      var t = i / segs;
      pts.push({
        x: baseX + Math.sin(t * 2.2 + lean) * len * 0.22 * t + lean * len * t,
        y: baseY - len * t
      });
    }
    function leaflet(p, ang, l, col, wd) {
      ctx.strokeStyle = col; ctx.lineWidth = wd;
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + Math.cos(ang) * l * 0.6, p.y + Math.sin(ang) * l * 0.6 - l * 0.12,
        p.x + Math.cos(ang) * l, p.y + Math.sin(ang) * l);
      ctx.stroke();
    }
    for (var j = 4; j < segs; j++) {
      var t2 = j / segs;
      var p = pts[j];
      var l = (1 - t2) * w * 0.16 * (0.8 + r() * 0.4);
      var dark = 0.32 + t2 * 0.3;
      var col = 'rgba(' + Math.round(lerp(64, 110, dark)) + ',' + Math.round(lerp(120, 168, dark)) + ',' + Math.round(lerp(58, 92, dark)) + ',0.9)';
      leaflet(p, Math.PI * 0.85, l, col, 2.4 - t2 * 1.4);
      leaflet(p, -Math.PI * 0.15, l, col, 2.4 - t2 * 1.4);
    }
    ctx.strokeStyle = 'rgba(47,107,58,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (var k = 1; k <= segs; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.stroke();
  }

  function drawBloom(ctx, w, h, r) {
    var cx = w * 0.5, cy = h * 0.52, R = Math.min(w, h) * 0.34;
    var petalCols = ['#e89bb0', '#e8c476', '#f2e8cf', '#d96f4e'];
    var base = petalCols[Math.floor(r() * petalCols.length)];
    function petal(angle, len, wid, col, alpha) {
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(angle);
      ctx.fillStyle = col; ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(wid, -len * 0.3, wid, -len * 0.75, 0, -len);
      ctx.bezierCurveTo(-wid, -len * 0.75, -wid, -len * 0.3, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    var layers = 2;
    for (var L = layers; L >= 1; L--) {
      var n = 6 + L * 4;
      var len = R * (0.55 + 0.45 * (L / layers));
      for (var i = 0; i < n; i++) {
        petal((i / n) * Math.PI * 2 + L * 0.3, len, R * 0.16, base, 0.85);
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5a3d22';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c476';
    for (var s = 0; s < 12; s++) {
      var a = (s / 12) * Math.PI * 2 + r();
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * R * 0.1, cy + Math.sin(a) * R * 0.1, R * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawReeds(ctx, w, h, r) {
    var n = 6 + Math.floor(r() * 4);
    ctx.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var x = w * (0.12 + 0.76 * (i / (n - 1)) + (r() - 0.5) * 0.05);
      var top = h * (0.12 + r() * 0.3);
      var sway = (r() - 0.5) * w * 0.16;
      var g = 90 + r() * 60;
      ctx.strokeStyle = 'rgba(70,' + Math.round(g) + ',52,0.9)';
      ctx.lineWidth = 2 + r() * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, h * 1.02);
      ctx.quadraticCurveTo(x + sway * 0.3, h * 0.55, x + sway, top);
      ctx.stroke();
      if (r() < 0.6) {
        ctx.fillStyle = 'rgba(122,90,52,0.9)';
        ctx.beginPath();
        ctx.ellipse(x + sway, top, 4.5, 15 + r() * 8, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (var l = 0; l < 4; l++) {
      var lx = w * (0.1 + r() * 0.8);
      ctx.strokeStyle = 'rgba(96,138,74,0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, h);
      ctx.quadraticCurveTo(lx + (r() - 0.5) * 60, h * 0.7, lx + (r() - 0.5) * 110, h * (0.45 + r() * 0.25));
      ctx.stroke();
    }
  }

  function drawLeaf(ctx, w, h, r) {
    var cx = w * 0.5, cy = h * 0.52, L = h * 0.36, Wd = w * 0.3;
    ctx.fillStyle = 'rgba(127,176,105,0.55)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - L);
    ctx.bezierCurveTo(cx + Wd, cy - L * 0.4, cx + Wd * 0.9, cy + L * 0.5, cx, cy + L);
    ctx.bezierCurveTo(cx - Wd * 0.9, cy + L * 0.5, cx - Wd, cy - L * 0.4, cx, cy - L);
    ctx.fill();
    ctx.strokeStyle = 'rgba(47,107,58,0.95)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy - L); ctx.lineTo(cx, cy + L); ctx.stroke();
    var veins = 7 + Math.floor(r() * 3);
    ctx.lineWidth = 1.4;
    for (var i = 1; i < veins; i++) {
      var t = i / veins;
      var y = cy - L + 2 * L * t;
      var half = Wd * Math.sin(Math.PI * t) * 0.92;
      ctx.strokeStyle = 'rgba(47,107,58,0.75)';
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + half, y - L * 0.09); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx - half, y - L * 0.09); ctx.stroke();
    }
  }

  /* card tilt */
  var tiltEls = Array.prototype.slice.call(document.querySelectorAll('[data-tilt]'));
  if (!reduced && !isMobile) {
    tiltEls.forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = 'rotateX(' + (-py * 7) + 'deg) rotateY(' + (px * 9) + 'deg)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = 'rotateX(0deg) rotateY(0deg)';
      });
    });
    Array.prototype.forEach.call(tiltEls, function (c) {
      c.style.transition = 'transform 0.35s ease, box-shadow 0.5s ease';
    });
  }

  /* ================= three.js world ================= */

  var PATH = 300;
  var camPos = { x: 0, y: 3, z: 6 };
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };

  function terrainH(x, z) {
    var h = fbm(x * 0.018 + 13.7, z * 0.018 + 7.3, 4) * 7;
    h += fbm(x * 0.06 + 3.1, z * 0.06 + 9.2, 3) * 1.5;
    var flat = 0.22 + 0.78 * sstep(4, 22, Math.abs(x));
    h *= flat;
    h -= 5.5 * gauss(z, -182, 30);
    var ridge = sstep(-232, -288, z);
    h += ridge * (10 + fbm(x * 0.05 + 3.3, z * 0.05 + 1.1, 3) * 8) * (0.3 + 0.7 * sstep(6, 26, Math.abs(x)));
    return h;
  }

  var zones = [
    { p: 0.00, top: 0x6fbf9e, hor: 0xeef3d8, fog: 0xd9ecdc, sun: 0xfff2cf, hemi: 0.95, dir: 1.0, fogN: 30, fogF: 230, expo: 1.05 },
    { p: 0.27, top: 0x14352a, hor: 0x3d5c48, fog: 0x2a4636, sun: 0xcfe8c9, hemi: 0.5, dir: 0.45, fogN: 16, fogF: 120, expo: 0.95 },
    { p: 0.55, top: 0x1d3a52, hor: 0x6d8ba0, fog: 0x46617a, sun: 0xbfd9e8, hemi: 0.55, dir: 0.5, fogN: 20, fogF: 150, expo: 0.95 },
    { p: 0.80, top: 0xe8956b, hor: 0xffd9a3, fog: 0xf0bd8d, sun: 0xfff3d6, hemi: 0.85, dir: 0.9, fogN: 26, fogF: 200, expo: 1.1 },
    { p: 1.00, top: 0xf2a56f, hor: 0xffe6b8, fog: 0xf6c98f, sun: 0xfff8e0, hemi: 1.0, dir: 1.1, fogN: 32, fogF: 240, expo: 1.12 }
  ];

  var world = null;

  function initWorld() {
    if (!window.THREE) return;
    var canvas = document.getElementById('scene');
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd9ecdc, 30, 230);
    var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 700);

    var hemi = new THREE.HemisphereLight(0xeef3d8, 0x3a5a3c, 0.95);
    scene.add(hemi);
    var dir = new THREE.DirectionalLight(0xfff2cf, 1.0);
    scene.add(dir);
    scene.add(dir.target);

    /* sky dome */
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x6fbf9e) },
        bottom: { value: new THREE.Color(0xeef3d8) }
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vDir; void main(){ float h = pow(max(vDir.y, 0.0), 0.65); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }'
    });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), skyMat);
    scene.add(sky);

    /* sun sprite */
    function radialTex(inner, outer) {
      var c = document.createElement('canvas'); c.width = c.height = 256;
      var g = c.getContext('2d');
      var grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, inner); grad.addColorStop(0.35, outer); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    var sunMat = new THREE.SpriteMaterial({ map: radialTex('rgba(255,255,255,1)', 'rgba(255,240,200,0.55)'), color: 0xfff2cf, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
    var sun = new THREE.Sprite(sunMat);
    sun.scale.set(90, 90, 1);
    scene.add(sun);

    /* terrain */
    var TW = 150, TL = PATH + 90, Z0 = 25;
    var tGeo = new THREE.PlaneGeometry(TW, TL, 80, 240);
    tGeo.rotateX(-Math.PI / 2);
    var tp = tGeo.attributes.position;
    var tCols = [];
    var cGrassA = new THREE.Color(0x5d8a4a), cGrassB = new THREE.Color(0x3f6b3c);
    var cSand = new THREE.Color(0xd9c89a), cRock = new THREE.Color(0x8a8578), cDeep = new THREE.Color(0x2f4f42);
    var tmpC = new THREE.Color();
    for (var i = 0; i < tp.count; i++) {
      var x = tp.getX(i);
      var wz = tp.getZ(i) - TL / 2 + Z0;
      tp.setZ(i, wz);
      var h = terrainH(x, wz);
      tp.setY(i, h);
      var n = fbm(x * 0.08 + 5, wz * 0.08, 3);
      tmpC.copy(cGrassA).lerp(cGrassB, n);
      var sand = gauss(wz, -182, 34);
      tmpC.lerp(cSand, sand * 0.85);
      var ridgeF = sstep(-232, -288, wz) * sstep(6, 26, Math.abs(x));
      tmpC.lerp(cRock, ridgeF * 0.7);
      if (h < -1.2) tmpC.lerp(cDeep, sstep(-1.2, -4.5, h) * 0.8);
      tCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    tGeo.setAttribute('color', new THREE.Float32BufferAttribute(tCols, 3));
    tGeo.computeVertexNormals();
    var terrain = new THREE.Mesh(tGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    scene.add(terrain);

    /* grass — instanced blades with wind sway */
    var bladeGeo = new THREE.PlaneGeometry(0.14, 1, 1, 5);
    bladeGeo.translate(0, 0.5, 0);
    var grassMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff });
    var uTime = { value: 0 };
    grassMat.onBeforeCompile = function (shader) {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
        '  float ph = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;\n' +
        '  float bend = sin(uTime * 1.7 + ph) * 0.6 + sin(uTime * 0.63 + ph * 1.31) * 0.4;\n' +
        '  float hg = position.y * position.y;\n' +
        '  transformed.x += bend * 0.20 * hg;\n' +
        '  transformed.z += sin(uTime * 1.05 + ph * 2.1) * 0.11 * hg;\n'
      );
    };
    var grassCount = isMobile ? 2600 : 5200;
    var grass = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
    var cA = new THREE.Color(0x4c7a3f), cB = new THREE.Color(0x9cc464), cTmp = new THREE.Color();
    var gi = 0;
    while (gi < grassCount) {
      var gx = (rng() * 2 - 1) * 62;
      var gz = 10 - rng() * 78;
      if (Math.abs(gx) < 3.6) continue;
      if (gz < -68 && rng() < 0.75) continue;
      pv.set(gx, terrainH(gx, gz), gz);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      var s = 0.7 + rng() * 1.2;
      sc.set(s * (0.7 + rng() * 0.6), s, s * (0.7 + rng() * 0.6));
      m4.compose(pv, q, sc);
      grass.setMatrixAt(gi, m4);
      cTmp.copy(cA).lerp(cB, rng());
      grass.setColorAt(gi, cTmp);
      gi++;
    }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    scene.add(grass);

    /* flowers — stems + heads sharing matrices */
    var flowerCount = isMobile ? 70 : 150;
    var stemGeo = new THREE.CylinderGeometry(0.014, 0.03, 0.75, 5);
    stemGeo.translate(0, 0.375, 0);
    var headGeo = new THREE.IcosahedronGeometry(0.085, 0);
    headGeo.scale(1, 0.55, 1);
    headGeo.translate(0, 0.78, 0);
    var stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshLambertMaterial({ color: 0x4c7a3f }), flowerCount);
    var heads = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), flowerCount);
    var fCols = [0xf2e8cf, 0xe89bb0, 0xe8c476, 0xd96f4e, 0xf6f1e3];
    for (var f = 0; f < flowerCount; f++) {
      var fx = (rng() * 2 - 1) * 55;
      var fz = 8 - rng() * 70;
      if (Math.abs(fx) < 3.4) { f--; continue; }
      var fs = 0.8 + rng() * 0.9;
      pv.set(fx, terrainH(fx, fz), fz);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      sc.set(fs, fs, fs);
      m4.compose(pv, q, sc);
      stems.setMatrixAt(f, m4);
      heads.setMatrixAt(f, m4);
      heads.setColorAt(f, new THREE.Color(fCols[Math.floor(rng() * fCols.length)]));
    }
    stems.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    scene.add(stems);
    scene.add(heads);

    /* trees — recursive branching, merged into 3 variants, instanced */
    function mergeParts(parts) {
      var pos = [], norm = [], col = [], idx = [], off = 0;
      parts.forEach(function (part) {
        var p = part.geo.attributes.position, n = part.geo.attributes.normal;
        var c = new THREE.Color(part.color);
        for (var i = 0; i < p.count; i++) {
          pos.push(p.getX(i), p.getY(i), p.getZ(i));
          norm.push(n.getX(i), n.getY(i), n.getZ(i));
          col.push(c.r, c.g, c.b);
        }
        var index = part.geo.index;
        if (index) {
          for (var j = 0; j < index.count; j++) idx.push(index.getX(j) + off);
        } else {
          for (var j2 = 0; j2 < p.count; j2++) idx.push(j2 + off);
        }
        off += p.count;
      });
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      return g;
    }
    function buildTree(seed) {
      var trng = mulberry32(seed);
      var parts = [];
      var up = new THREE.Vector3(0, 1, 0);
      function branch(pos, d, len, rad, depth) {
        var geo = new THREE.CylinderGeometry(rad * 0.62, rad, len, 6);
        geo.translate(0, len / 2, 0);
        geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()));
        geo.translate(pos.x, pos.y, pos.z);
        parts.push({ geo: geo, color: depth > 2 ? 0x5a4632 : 0x6b5138 });
        var tip = pos.clone().add(d.clone().normalize().multiplyScalar(len));
        if (depth <= 0) {
          var leaf = new THREE.IcosahedronGeometry(rad * 3.4, 0);
          leaf.translate(tip.x, tip.y, tip.z);
          parts.push({ geo: leaf, color: [0x6f9e4f, 0x7fae5a, 0x5d8f45][Math.floor(trng() * 3)] });
          return;
        }
        var n = 2 + (trng() < 0.55 ? 1 : 0);
        for (var i = 0; i < n; i++) {
          var nd = d.clone();
          nd.x += (trng() - 0.5) * 1.5; nd.y += (trng() - 0.25) * 0.8; nd.z += (trng() - 0.5) * 1.5;
          nd.normalize();
          branch(pos.clone().add(d.clone().normalize().multiplyScalar(len * 0.82)), nd, len * 0.72, rad * 0.62, depth - 1);
        }
      }
      branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3((trng() - 0.5) * 0.25, 1, (trng() - 0.5) * 0.25), 2.4, 0.34, 4);
      return mergeParts(parts);
    }
    var treeGeos = [buildTree(101), buildTree(202), buildTree(303)];
    var treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    var treeCount = isMobile ? 26 : 46;
    var treeMeshes = treeGeos.map(function (g) {
      var m = new THREE.InstancedMesh(g, treeMat, treeCount);
      scene.add(m);
      return m;
    });
    var ti = 0;
    treeMeshes.forEach(function (mesh, vi) {
      for (var t = 0; t < treeCount; t++) {
        var side = t % 2 === 0 ? 1 : -1;
        var tx = side * (7 + rng() * 26);
        var tz;
        if (rng() < 0.72) tz = -66 - rng() * 82;        /* forest band */
        else tz = -8 - rng() * 16;                        /* hero framing trees */
        var ts = 0.8 + rng() * 1.5;
        pv.set(tx, terrainH(tx, tz) - 0.15, tz);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
        sc.set(ts, ts * (0.9 + rng() * 0.3), ts);
        m4.compose(pv, q, sc);
        mesh.setMatrixAt(t, m4);
        ti++;
      }
      mesh.instanceMatrix.needsUpdate = true;
    });

    /* water — lake zone ripple shader */
    var waterMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: {
        uTime: uTime,
        cDeep: { value: new THREE.Color(0x274b63) },
        cShal: { value: new THREE.Color(0x6d9db4) },
        uFog: { value: new THREE.Color(0x46617a) }
      },
      vertexShader: 'varying vec3 vWp; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWp = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'uniform float uTime; uniform vec3 cDeep; uniform vec3 cShal; uniform vec3 uFog; varying vec3 vWp;\n' +
        'void main(){ float r1 = sin(vWp.x * 0.55 + uTime * 1.1 + sin(vWp.z * 0.4 + uTime * 0.7) * 1.6);\n' +
        'float r2 = sin(vWp.z * 1.3 - uTime * 0.8 + vWp.x * 0.3);\n' +
        'float m = 0.5 + 0.5 * (r1 * 0.6 + r2 * 0.4);\n' +
        'vec3 col = mix(cDeep, cShal, m * 0.55);\n' +
        'float d = length(vWp.xz - vec3(0.0, 0.0, -182.0));\n' +
        'col = mix(col, uFog, smoothstep(18.0, 55.0, d) * 0.75);\n' +
        'gl_FragColor = vec4(col, 0.88); }'
    });
    var water = new THREE.Mesh(new THREE.PlaneGeometry(150, 64), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -1.0, -182);
    scene.add(water);

    /* mist sprites over the lake */
    var mistTex = radialTex('rgba(255,255,255,0.85)', 'rgba(220,230,240,0.28)');
    var mists = [];
    for (var mi = 0; mi < 8; mi++) {
      var mm = new THREE.SpriteMaterial({ map: mistTex, color: 0xcfdde8, transparent: true, opacity: 0.10 + rng() * 0.08, depthWrite: false });
      var sp = new THREE.Sprite(mm);
      var sx = (rng() * 2 - 1) * 55, sz = -150 - rng() * 62;
      sp.position.set(sx, terrainH(sx, sz) + 1.6 + rng() * 2, sz);
      var ms = 34 + rng() * 40;
      sp.scale.set(ms, ms * 0.45, 1);
      sp.userData.ph = rng() * Math.PI * 2;
      scene.add(sp);
      mists.push(sp);
    }

    /* pollen (meadow) + fireflies (forest) */
    function makePoints(count, box, color, size, opacity) {
      var g = new THREE.BufferGeometry();
      var pos = new Float32Array(count * 3);
      var base = [];
      for (var i = 0; i < count; i++) {
        var x = box.x[0] + rng() * (box.x[1] - box.x[0]);
        var z = box.z[0] + rng() * (box.z[1] - box.z[0]);
        var y = terrainH(x, z) + box.y[0] + rng() * (box.y[1] - box.y[0]);
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        base.push({ x: x, y: y, z: z, ph: rng() * Math.PI * 2, sp: 0.4 + rng() * 0.8 });
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var mat = new THREE.PointsMaterial({
        map: radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)'),
        color: color, size: size, transparent: true, opacity: opacity,
        depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
      });
      var pts = new THREE.Points(g, mat);
      pts.userData.base = base;
      scene.add(pts);
      return pts;
    }
    var pollen = makePoints(isMobile ? 160 : 320, { x: [-26, 26], y: [0.4, 6], z: [-64, 8] }, 0xfff3c4, 0.5, 0.8);
    var fireflies = makePoints(isMobile ? 220 : 460, { x: [-32, 32], y: [0.4, 5], z: [-148, -72] }, 0xd8ff9a, 0.55, 0.9);

    /* butterflies at dawn */
    var butterflies = [];
    var wingCols = [0xe8c476, 0xe89bb0, 0xf2e8cf, 0xd96f4e];
    for (var b = 0; b < 10; b++) {
      var grp = new THREE.Group();
      var wmat = new THREE.MeshBasicMaterial({ color: wingCols[b % wingCols.length], side: THREE.DoubleSide, transparent: true, opacity: 0 });
      var wl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), wmat);
      var wr = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), wmat);
      wl.geometry.translate(-0.17, 0, 0);
      wr.geometry.translate(0.17, 0, 0);
      grp.add(wl); grp.add(wr);
      grp.userData = {
        wl: wl, wr: wr, mat: wmat,
        bx: (rng() * 2 - 1) * 16, bz: -262 - rng() * 26,
        ph: rng() * Math.PI * 2, sp: 0.5 + rng() * 0.7
      };
      grp.position.set(grp.userData.bx, terrainH(grp.userData.bx, grp.userData.bz) + 2 + rng() * 2, grp.userData.bz);
      scene.add(grp);
      butterflies.push(grp);
    }

    /* zone sampling */
    var cTop = new THREE.Color(), cHor = new THREE.Color(), cFog = new THREE.Color(), cSun = new THREE.Color();
    function sampleZones(p) {
      var i = 0;
      while (i < zones.length - 2 && p > zones[i + 1].p) i++;
      var a = zones[i], b = zones[i + 1];
      var t = clamp((p - a.p) / (b.p - a.p), 0, 1);
      cTop.setHex(a.top).lerp(new THREE.Color(b.top), t);
      cHor.setHex(a.hor).lerp(new THREE.Color(b.hor), t);
      cFog.setHex(a.fog).lerp(new THREE.Color(b.fog), t);
      cSun.setHex(a.sun).lerp(new THREE.Color(b.sun), t);
      return {
        top: cTop, hor: cHor, fog: cFog, sun: cSun,
        hemi: lerp(a.hemi, b.hemi, t), dir: lerp(a.dir, b.dir, t),
        fogN: lerp(a.fogN, b.fogN, t), fogF: lerp(a.fogF, b.fogF, t),
        expo: lerp(a.expo, b.expo, t)
      };
    }

    /* per-frame update */
    var clock = new THREE.Clock();
    function update(t, progress) {
      uTime.value = t;
      var z = sampleZones(progress);
      skyMat.uniforms.top.value.copy(z.top);
      skyMat.uniforms.bottom.value.copy(z.hor);
      scene.fog.color.copy(z.fog);
      scene.fog.near = z.fogN;
      scene.fog.far = z.fogF;
      renderer.setClearColor(z.hor);
      hemi.intensity = z.hemi;
      dir.intensity = z.dir;
      sunMat.color.copy(z.sun);
      renderer.toneMappingExposure = z.expo;

      /* camera path */
      var cz = 6 - progress * PATH;
      var cx = Math.sin(progress * 6.0) * 1.3 + mouse.x * 0.9;
      var cy = terrainH(cx, cz) + 2.4 + Math.sin(t * 0.7) * 0.07;
      if (cz < -148 && cz > -216) cy = Math.max(cy, 0.4);
      camera.position.set(cx, cy, cz);
      camera.lookAt(cx * 0.4 + mouse.x * 3.0, cy - 0.7 - mouse.y * 1.6, cz - 14);
      camPos.x = cx; camPos.y = cy; camPos.z = cz;
      sky.position.copy(camera.position);

      /* sun ahead of camera, elevation varies by zone */
      var elev = lerp(0.32, 0.75, progress);
      var sunDir = new THREE.Vector3(mouse.x * 0.3, elev, -1).normalize();
      sun.position.copy(camera.position).add(sunDir.multiplyScalar(320));
      dir.position.copy(camera.position).add(sunDir.multiplyScalar(120));
      dir.target.position.copy(camera.position).add(new THREE.Vector3(0, -1, -10));

      /* particles drift */
      if (!reduced) {
        drift(pollen, t, 0.25);
        drift(fireflies, t, 0.6);
        mists.forEach(function (sp) {
          sp.position.x += Math.sin(t * 0.14 + sp.userData.ph) * 0.012;
          sp.material.opacity = 0.08 + 0.06 * (0.5 + 0.5 * Math.sin(t * 0.3 + sp.userData.ph));
        });
        var bfVisible = progress > 0.76;
        butterflies.forEach(function (grp) {
          var u = grp.userData;
          grp.visible = bfVisible;
          if (!bfVisible) return;
          u.mat.opacity = clamp((progress - 0.76) / 0.08, 0, 1);
          var ft = t * u.sp + u.ph;
          grp.position.x = u.bx + Math.sin(ft * 0.9) * 5;
          grp.position.y = terrainH(u.bx, u.bz) + 2.2 + Math.sin(ft * 1.7) * 1.1;
          grp.position.z = u.bz + Math.cos(ft * 0.6) * 4;
          var flap = Math.sin(ft * 14) * 1.0;
          u.wl.rotation.y = 0.35 + flap;
          u.wr.rotation.y = -0.35 - flap;
          grp.rotation.y = -ft * 0.9;
        });
      }
    }
    function drift(pts, t, amp) {
      var pos = pts.geometry.attributes.position;
      var base = pts.userData.base;
      for (var i = 0; i < base.length; i++) {
        var b = base[i];
        pos.setXYZ(i,
          b.x + Math.sin(t * 0.3 * b.sp + b.ph) * amp,
          b.y + Math.sin(t * 0.45 * b.sp + b.ph * 1.7) * amp * 0.7,
          b.z + Math.cos(t * 0.25 * b.sp + b.ph) * amp);
      }
      pos.needsUpdate = true;
    }

    function resize() {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);

    world = {
      renderer: renderer, scene: scene, camera: camera,
      update: update, resize: resize,
      render: function () { renderer.render(scene, camera); }
    };
  }

  /* ================= main loop ================= */

  var running = true;
  document.addEventListener('visibilitychange', function () { running = !document.hidden; if (running) requestAnimationFrame(loop); });

  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    var t = now * 0.001;

    /* smooth scroll */
    target = window.scrollY || window.pageYOffset || 0;
    if (reduced) current = target;
    else current += (target - current) * 0.075;
    if (Math.abs(target - current) < 0.05) current = target;
    smoothEl.style.transform = 'translate3d(0,' + (-current) + 'px,0)';
    var progress = clamp(current / maxScroll, 0, 1);

    /* mouse parallax */
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;

    /* DOM parallax layers */
    if (!reduced) {
      var vh = window.innerHeight;
      for (var i = 0; i < parallaxEls.length; i++) {
        var el = parallaxEls[i];
        var r = el.getBoundingClientRect();
        var baseTop = r.top + current - (el._py || 0);
        var off = (baseTop + r.height / 2 - vh / 2) * parseFloat(el.dataset.speed);
        el._py = off;
        el.style.transform = 'translate3d(0,' + off + 'px,0)';
      }
    }

    /* reveals */
    var vh2 = window.innerHeight;
    for (var j = 0; j < revealEls.length; j++) {
      var re = revealEls[j];
      if (re.classList.contains('in')) continue;
      var rr = re.getBoundingClientRect();
      if (rr.top < vh2 * 0.92 && rr.bottom > vh2 * 0.05) re.classList.add('in');
    }
    for (var k = 0; k < splitEls.length; k++) {
      var se = splitEls[k];
      if (se.classList.contains('in')) continue;
      var rs = se.getBoundingClientRect();
      if (rs.top < vh2 * 0.85 && rs.bottom > vh2 * 0.1) se.classList.add('in');
    }

    /* 3D */
    if (world) {
      world.update(reduced ? 0 : t, progress);
      world.render();
    }
  }

  window.addEventListener('mousemove', function (e) {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  window.addEventListener('resize', function () {
    setHeight();
    if (world) world.resize();
    drawCards();
  });

  window.addEventListener('load', function () { setHeight(); drawCards(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setHeight(); });
  setHeight();
  drawCards();
  initWorld();
  requestAnimationFrame(loop);
})();
