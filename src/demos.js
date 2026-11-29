/* ───────── Project demos: small, honest, interactive versions of the work ───────── */
const DEMO_NAMES = { probes: 'Probe Explorer', race: 'Path Race', testcases: 'Test Case Builder', chalkboard: 'Chalkboard' };

/* Chess pieces (13×13, 1-bit) and boards, shared with the Chess desk accessory.
   White pieces are outlined, black ones solid; squares are numbered from a8 (0) to h1 (63) */
const PIECE_ART = {
  k: ['      #      ', '     ###     ', '      #      ', '   ### ###   ', '  #...#...#  ', '  #...#...#  ', '   #.....#   ', '    #...#    ', '   #.....#   ', '  #.......#  ', ' #.........# ', ' ########### ', '             '],
  q: ['  #   #   #  ', ' #.# #.# #.# ', '  #.#...#.#  ', '  #.......#  ', '   #.....#   ', '   #.....#   ', '    #...#    ', '   #.....#   ', '  #.......#  ', ' #.........# ', ' ########### ', '             ', '             '],
  r: ['             ', '  ## ### ##  ', '  #.#...#.#  ', '  #.......#  ', '   #.....#   ', '   #.....#   ', '   #.....#   ', '   #.....#   ', '   #.....#   ', '  #.......#  ', ' #.........# ', ' ########### ', '             '],
  b: ['      #      ', '     #.#     ', '    #...#    ', '   #..#..#   ', '   #.#...#   ', '   #.....#   ', '    #...#    ', '     #.#     ', '    #...#    ', '   #.....#   ', '  #.......#  ', '  #########  ', '             '],
  n: ['             ', '     ##      ', '    #..##    ', '   #.....#   ', '  #..#....#  ', ' #........#  ', ' #..###...#  ', '  ##  #...#  ', '     #....#  ', '    #.....#  ', '   #.......# ', '   ######### ', '             '],
  p: ['             ', '             ', '     ###     ', '    #...#    ', '    #...#    ', '     #.#     ', '    #...#    ', '    #...#    ', '   #.....#   ', '  #.......#  ', '  #########  ', '             ', '             ']
};
const PIECES = {}, PIECE_NAMES = {};
for (const [k, rows] of Object.entries(PIECE_ART)) {
  const word = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }[k];
  PIECES[k.toUpperCase()] = bmp(rows); PIECES[k] = bmp(rows.map(r => r.replace(/\./g, '#')));
  PIECE_NAMES[k.toUpperCase()] = 'White ' + word; PIECE_NAMES[k] = 'Black ' + word;
}
const fenCells = fen => fen.split(' ')[0].split('/').flatMap(r => [...r].flatMap(ch => /\d/.test(ch) ? Array(+ch).fill('.') : [ch]));
const boardHTML = (cells, cls = '') => `<div class="board ${cls}">${cells.map((ch, i) =>
  `<span class="sq${((i >> 3) + i) % 2 ? ' dk' : ''}" data-sq="${i}">${ch === '.' ? '' : `<img src="${PIECES[ch]}" alt="${PIECE_NAMES[ch]}">`}</span>`).join('')}</div>`;

/* Real results from the Searchless Chess study (probing_results.npz): the headline metric per concept
   per layer, AUC for yes/no concepts and R² for numeric ones, plus one position from the probing set */
const PROBES = [
  { name: "Material balance", metric: 'R²', best: 1, what: "White minus Black material, counting P 1, N 3, B 3, R 5, Q 9.", label: "+19: White is 19 points of material ahead.", fen: 'Bn3R2/6k1/p1pppP2/1pPP2p1/rP6/8/3QNP2/RNK5 b - - 0 28',
    scores: [0.913, 0.999, 0.997, 0.989, 0.96, 0.884, 0.796, 0.721, 0.593, 0.523, 0.485, 0.439, 0.393, 0.353, 0.328, 0.345, 0.36] },
  { name: "Is in check", metric: 'AUC', best: 3, what: "Is the side to move in check?", label: "Yes: White, to move, is in check.", fen: '1r1q1knr/p1pp1pp1/4pB1p/1p2Q3/5PP1/P4P1P/RbPN4/2K2B1R w - - 5 24',
    scores: [0.583, 0.731, 0.945, 0.991, 0.976, 0.978, 0.973, 0.962, 0.941, 0.928, 0.93, 0.915, 0.904, 0.899, 0.898, 0.896, 0.896] },
  { name: "Castling rights", metric: 'AUC', best: 2, what: "Can either side still castle?", label: "Yes: White can still castle kingside.", fen: '4b1r1/N4kb1/1B2p3/3p1n1p/1nP3P1/3P1P2/P6P/R1N1KB1R b K - 1 24',
    scores: [0.997, 1, 1, 1, 0.996, 0.987, 0.979, 0.97, 0.951, 0.946, 0.938, 0.932, 0.926, 0.922, 0.918, 0.919, 0.921] },
  { name: "Legal moves", metric: 'R²', best: 3, what: "How many legal moves does the side to move have?", label: "51 legal moves for White.", fen: '4k3/Q1pb3r/2N3rp/p4ppP/1b1qP1R1/2P1B2P/PP2KP2/3R1N2 w - - 2 28',
    scores: [0.297, 0.605, 0.698, 0.768, 0.767, 0.763, 0.759, 0.753, 0.703, 0.707, 0.679, 0.663, 0.672, 0.664, 0.647, 0.629, 0.609] },
  { name: "Is endgame", metric: 'AUC', best: 0, what: "Are there ten or fewer pieces left, not counting kings?", label: "Yes: an endgame.", fen: '6k1/7n/8/2r5/3P4/3N4/8/B4N1K b - - 8 84',
    scores: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.999, 0.999, 0.999, 0.998, 0.999, 0.999] },
  { name: "Center control", metric: 'R²', best: 1, what: "How many of d4, d5, e4 and e5 are occupied?", label: "3 of the four centre squares are occupied.", fen: '3n4/8/5p2/3kb1Pr/B2p1P2/p6N/P1Pp4/K2Q4 w - - 4 68',
    scores: [0.27, 0.989, 0.957, 0.887, 0.806, 0.746, 0.675, 0.536, 0.483, 0.426, 0.388, 0.358, 0.332, 0.305, 0.306, 0.295, 0.303] },
  { name: "King safety", metric: 'R²', best: 6, what: "How many of the mover's pieces sit within two squares of its king?", label: "2 of Black's pieces guard its king.", fen: '1n1B4/1N4k1/1n2b3/4p1PP/P7/1N1P3P/3KR3/b4B2 b - - 8 46',
    scores: [0.725, 0.846, 0.844, 0.827, 0.844, 0.854, 0.859, 0.85, 0.829, 0.819, 0.812, 0.8, 0.796, 0.794, 0.789, 0.785, 0.788] },
  { name: "Piece development", metric: 'R²', best: 1, what: "What share of the mover's minor and major pieces have left their starting squares?", label: "86% of Black's pieces have left home.", fen: '1k6/q2b4/1N6/3B1pB1/ppP3PP/N7/PP1K4/R6R b - - 1 48',
    scores: [0.732, 0.92, 0.895, 0.872, 0.877, 0.882, 0.874, 0.864, 0.839, 0.815, 0.804, 0.804, 0.797, 0.807, 0.809, 0.806, 0.797] }
];
const probeNorm = (p, s) => p.metric === 'AUC' ? Math.max(0, (s - 0.5) / 0.5) : Math.max(0, s);
V('demo-probes', { title: 'Probe Explorer', w: 480, h: 360, render(c) {
  c.innerHTML = `<p class="sub">How well a linear probe can read each concept off each layer of DeepMind's 270M-parameter chess transformer. These are my real results: 136 probes over 5,488 positions.</p>
    <div class="pe">
      <div class="pe-list" role="listbox" aria-label="Concept">${PROBES.map((p, i) => `<button type="button" role="option" data-i="${i}">${esc(p.name)}</button>`).join('')}</div>
      <div><canvas class="pe-chart" width="286" height="138" aria-hidden="true"></canvas><p class="pe-read" aria-live="polite"></p></div>
    </div>
    <h3>Every concept, every layer</h3>
    <canvas class="pe-heat" width="348" height="102" aria-hidden="true"></canvas>
    <p class="note pe-hover">Darker cells are easier to read off. Point at one for its score.</p>
    <h3>What it measures</h3>
    <div class="pe-ex"><div class="pe-board"></div><div><p class="pe-what"></p><p class="note pe-label"></p><p class="note">A position from the probing set, which comes from random self-play.</p></div></div>`;
  const chart = c.querySelector('.pe-chart'), heat = c.querySelector('.pe-heat'), hover = c.querySelector('.pe-hover');
  const LW = 110, CW = 14, RH = 12;
  let cur = 0;
  const drawChart = p => paint(chart, (x, w, h) => {
    const L = 30, R = 8, T = 10, B = 22, pw = w - L - R, ph = h - T - B, lo = p.metric === 'AUC' ? 0.5 : 0;
    const X = l => L + l / 16 * pw, Y = s => T + (1 - (Math.max(lo, s) - lo) / (1 - lo)) * ph;
    x.fillStyle = '#000'; x.font = '11px "Pixelify Sans", monospace'; x.textBaseline = 'middle'; x.textAlign = 'right';
    x.fillRect(L, T, 1, ph); x.fillRect(L, T + ph, pw, 1);
    [[1, '1'], [lo + (1 - lo) / 2, String(lo + (1 - lo) / 2)], [lo, String(lo)]].forEach(([v, t]) => { x.fillRect(L - 3, Math.round(Y(v)), 3, 1); x.fillText(t, L - 5, Y(v)); });
    x.fillStyle = '#9a9a9a'; for (let i = L; i < L + pw; i += 4) x.fillRect(i, Math.round(Y(lo + (1 - lo) / 2)), 2, 1);
    x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'top';
    [0, 4, 8, 12, 16].forEach(l => { x.fillRect(Math.round(X(l)), T + ph, 1, 3); x.fillText('L' + l, X(l), T + ph + 6); });
    x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); p.scores.forEach((s, l) => x.lineTo(X(l), Y(s))); x.stroke();
    p.scores.forEach((s, l) => x.fillRect(Math.round(X(l)) - 1, Math.round(Y(s)) - 1, 3, 3));
    const bx = Math.round(X(p.best)), by = Math.round(Y(p.scores[p.best])), low = by < T + 16;
    x.fillRect(bx - 3, by - 3, 7, 7); x.textAlign = p.best > 12 ? 'right' : 'left'; x.textBaseline = low ? 'top' : 'bottom';
    x.fillText(`${p.scores[p.best].toFixed(3)} at L${p.best}`, bx + (p.best > 12 ? -7 : 7), low ? by + 4 : by - 3);
  });
  const drawHeatmap = () => paint(heat, (x) => {
    x.font = '10px "Pixelify Sans", monospace'; x.textBaseline = 'middle';
    PROBES.forEach((p, r) => {
      x.fillStyle = '#000'; x.fillText(p.name, 0, r * RH + RH / 2 + 2);
      p.scores.forEach((s, l) => { const g = Math.round(255 * (1 - probeNorm(p, s))); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(LW + l * CW, r * RH + 2, CW - 1, RH - 1); });
    });
    x.strokeStyle = '#000'; x.lineWidth = 1; x.strokeRect(LW - 1.5, cur * RH + 0.5, 17 * CW + 1, RH + 1);
  });
  const show = i => {
    cur = i; const p = PROBES[i];
    c.querySelectorAll('.pe-list button').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', String(j === i)); });
    drawChart(p); drawHeatmap();
    c.querySelector('.pe-read').innerHTML = `Best at <b>layer ${p.best}</b> (${p.metric} ${p.scores[p.best].toFixed(3)}); by layer 16 it is ${p.scores[16].toFixed(3)}. Chance is ${p.metric === 'AUC' ? '0.5' : '0'}.`;
    c.querySelector('.pe-what').textContent = p.what;
    c.querySelector('.pe-label').textContent = 'Here: ' + p.label;
    c.querySelector('.pe-board').innerHTML = boardHTML(fenCells(p.fen), 'mini');
  };
  const cell = e => { const r = heat.getBoundingClientRect(), k = heat.width / r.width, px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
    return { row: Math.floor((py - 2) / RH), col: Math.floor((px - LW) / CW) }; };
  heat.addEventListener('pointermove', e => { const { row, col } = cell(e), p = PROBES[row];
    hover.textContent = p && col >= 0 && col < 17 ? `${p.name}, layer ${col}: ${p.metric} ${p.scores[col].toFixed(3)}` : 'Darker cells are easier to read off. Point at one for its score.'; });
  heat.addEventListener('click', e => { const { row } = cell(e); if (PROBES[row]) show(row); });
  c.querySelector('.pe-list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });
  show(0);
} });

/* ── Adaptive Shortest-Path Framework: profile a graph, let the selector from aspf/selector.py
   pick a solver, then time all of them on a bigger graph of the same kind ── */
const RACE_KINDS = [['unit', 'Road grid'], ['int', 'Small weights'], ['dense', 'Dense'], ['sparse', 'Sparse']];
function raceGraph(kind, V, seed) {
  const r = rng(seed), side = Math.ceil(Math.sqrt(V)), adj = Array.from({ length: V }, () => []), pos = [];
  for (let i = 0; i < V; i++) pos.push([(i % side + 0.5 + (r() - 0.5) * 0.55) / side, (Math.floor(i / side) + 0.5 + (r() - 0.5) * 0.55) / side]);
  const wt = () => kind === 'unit' ? 1 : kind === 'int' ? 1 + (r() * 9 | 0) : Math.round((0.5 + r() * 9.5) * 100) / 100;
  const add = (a, b) => { const w = wt(); adj[a].push([b, w]); adj[b].push([a, w]); };
  if (kind === 'dense') { for (let a = 0; a < V; a++) for (let b = a + 1; b < V; b++) if (r() < 0.62) add(a, b); }
  else for (let i = 0; i < V; i++) {
    const x = i % side;
    if (x + 1 < side && i + 1 < V) add(i, i + 1);
    if (i + side < V) add(i, i + side);
    if (r() < 0.3 && x + 1 < side && i + side + 1 < V) add(i, i + side + 1);
  }
  return { V, adj, pos };
}
/* The analyzer's profile (the real one samples O(√E) edges; a few thousand edges are cheap to read in full) */
function raceProfile(g) {
  let E = 0, unit = true, int = true, maxW = 0;
  for (const es of g.adj) for (const [, w] of es) { E++; if (w !== 1) unit = false; if (w !== Math.round(w)) int = false; if (w > maxW) maxW = w; }
  return { V: g.V, E, density: E / (g.V * (g.V - 1)), unit, int, maxW };
}
/* aspf/selector.py with default_config.json: bucket_threshold 100, dense_threshold 0.5, size_limit 10000 */
function raceSelect(f) {
  if (f.unit) return ['BFS', 'every weight is 1'];
  if (f.int && f.maxW <= 100) return ['DIAL', `integer weights, the largest is ${f.maxW}`];
  if (Math.abs(f.density - 0.5) <= 0.05) return ['HEAP', 'density is too close to 0.5 to risk the array'];
  if (f.density > 0.5 && f.V <= 10000) return ['ARRAY', `dense: ${f.density.toFixed(2)} of all possible edges`];
  return ['HEAP', `sparse (${f.density.toFixed(3)}) with real-valued weights`];
}
const SOLVERS = {
  BFS: { name: 'BFS', ok: f => f.unit, why: 'needs unit weights', run(g) {
    const d = new Float64Array(g.V).fill(Infinity), q = new Int32Array(g.V); let h = 0, t = 0; d[0] = 0; q[t++] = 0;
    while (h < t) { const u = q[h++]; for (const [v] of g.adj[u]) if (d[v] === Infinity) { d[v] = d[u] + 1; q[t++] = v; } }
    return d; } },
  DIAL: { name: 'Dial', ok: f => f.int, why: 'needs integer weights', run(g, f) {
    const d = new Float64Array(g.V).fill(Infinity), C = f.maxW + 1, buckets = Array.from({ length: C }, () => []);
    d[0] = 0; buckets[0].push(0); let pending = 1;
    for (let i = 0; pending; i++) {
      const b = buckets[i % C];
      while (b.length) { const u = b.pop(); pending--; if (d[u] !== i) continue;
        for (const [v, w] of g.adj[u]) { const nd = i + w; if (nd < d[v]) { d[v] = nd; buckets[nd % C].push(v); pending++; } } }
    }
    return d; } },
  ARRAY: { name: 'Array Dijkstra', ok: () => true, run(g) {
    const V = g.V, d = new Float64Array(V).fill(Infinity), done = new Uint8Array(V); d[0] = 0;
    for (let k = 0; k < V; k++) {
      let u = -1, best = Infinity; for (let i = 0; i < V; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; }
      if (u < 0) break; done[u] = 1;
      for (const [v, w] of g.adj[u]) if (d[u] + w < d[v]) d[v] = d[u] + w;
    }
    return d; } },
  HEAP: { name: 'Heap Dijkstra', ok: () => true, run(g) {
    const d = new Float64Array(g.V).fill(Infinity), hk = [], hv = [];
    const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const v = hv[0], k = hk.pop(), x = hv.pop(), n = hk.length; if (n) { let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; }
      hk[i] = k; hv[i] = x; } return v; };
    d[0] = 0; push(0, 0);
    while (hk.length) { const k = hk[0], u = pop(); if (k > d[u]) continue; for (const [v, w] of g.adj[u]) if (k + w < d[v]) { d[v] = k + w; push(d[v], v); } }
    return d; } }
};
V('demo-race', { title: 'Path Race', w: 490, h: 370, render(c) {
  c.innerHTML = `<p class="sub">Pick a kind of graph. The selector from my framework profiles it and picks a shortest-path solver; then all four race on a larger graph of the same kind.</p>
    <div class="cp-row race-kinds">${RACE_KINDS.map(([k, l]) => `<button type="button" class="mbtn" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="race">
      <canvas class="race-g" width="190" height="190" aria-hidden="true"></canvas>
      <div><dl class="kv race-prof"></dl><p class="race-pick" aria-live="polite"></p><div class="actions"><button type="button" class="mbtn def race-go">Race all four</button><button type="button" class="linkbtn race-new">New graph</button></div></div>
    </div>
    <div class="race-out" aria-live="polite"></div>`;
  const cv = c.querySelector('.race-g');
  let kind = 'int', seed = 1, g, f, pick;
  const draw = path => paint(cv, (x, w, h) => {
    const P = ([px, py]) => [8 + px * (w - 16), 8 + py * (h - 16)];
    x.strokeStyle = '#8a8a8a'; x.lineWidth = 1;
    g.adj.forEach((es, a) => es.forEach(([b]) => { if (b > a) { x.beginPath(); x.moveTo(...P(g.pos[a])); x.lineTo(...P(g.pos[b])); x.stroke(); } }));
    if (path) { x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); path.forEach(i => x.lineTo(...P(g.pos[i]))); x.stroke(); }
    x.fillStyle = '#000'; g.pos.forEach((p, i) => { const [px, py] = P(p), s = i === 0 || i === g.V - 1 ? 7 : 3; x.fillRect(px - s / 2 | 0, py - s / 2 | 0, s, s); });
  });
  const pathTo = (d, t) => { const p = [t]; let u = t, guard = g.V;
    while (u !== 0 && guard--) { const [v] = g.adj[u].find(([v, w]) => Math.abs(d[v] + w - d[u]) < 1e-9) || [0]; p.push(v); u = v; } return p; };
  const fresh = () => {
    g = raceGraph(kind, kind === 'dense' ? 26 : 49, seed); f = raceProfile(g); pick = raceSelect(f);
    c.querySelectorAll('.race-kinds .mbtn').forEach(b => b.classList.toggle('pressed', b.dataset.k === kind));
    c.querySelector('.race-prof').innerHTML = `<dt>Vertices</dt><dd>${f.V}</dd><dt>Edges</dt><dd>${f.E}</dd><dt>Density</dt><dd>${f.density.toFixed(3)}</dd>
      <dt>Weights</dt><dd>${f.unit ? 'all 1' : f.int ? `integers up to ${f.maxW}` : `real, up to ${f.maxW.toFixed(1)}`}</dd>`;
    c.querySelector('.race-pick').innerHTML = `Selector picks <b>${SOLVERS[pick[0]].name}</b>: ${esc(pick[1])}.`;
    c.querySelector('.race-out').innerHTML = '';
    draw();
  };
  const race = () => {
    const big = raceGraph(kind, kind === 'dense' ? 360 : 2500, seed + 99), bf = raceProfile(big), res = [];
    let ref = null, agree = true;
    for (const [id, s] of Object.entries(SOLVERS)) {
      if (!s.ok(bf)) { res.push([id, null]); continue; }
      const times = []; let d;
      for (let k = 0; k < 5; k++) { const t0 = performance.now(); d = s.run(big, bf); times.push(performance.now() - t0); }
      times.sort((a, b) => a - b);
      if (ref) { for (let i = 0; i < d.length; i++) if (Math.abs(d[i] - ref[i]) > 1e-6) { agree = false; break; } } else ref = d;
      res.push([id, times[2]]);
    }
    const ran = res.filter(([, t]) => t != null), max = Math.max(...ran.map(([, t]) => t)), win = ran.reduce((a, b) => b[1] < a[1] ? b : a)[0];
    c.querySelector('.race-out').innerHTML = `<h3>Race on ${bf.V.toLocaleString()} vertices, ${bf.E.toLocaleString()} edges</h3><div class="bars">${res.map(([id, t]) =>
      `<div class="b"><span>${SOLVERS[id].name}</span>${t == null ? `<span class="na">n/a: ${SOLVERS[id].why}</span><span></span>`
        : `<div class="bar"><i style="--v:${Math.max(3, t / max * 100).toFixed(1)}%"></i></div><span class="yrs">${t < 10 ? t.toFixed(2) : t.toFixed(0)} ms${id === win ? ' ◀' : ''}</span>`}</div>`).join('')}</div>
      <p class="note">${agree ? '✓ Every solver found the same distances.' : '✗ The solvers disagreed.'} ${win === pick[0] ? 'The selector picked the fastest.' : `Fastest here: ${SOLVERS[win].name}. Timings in a browser are noisy.`} Median of five runs, measured on your machine.</p>`;
    const d = SOLVERS.HEAP.run(g); draw(pathTo(d, g.V - 1));
  };
  c.querySelector('.race-kinds').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { kind = b.dataset.k; fresh(); } });
  c.querySelector('.race-new').addEventListener('click', () => { seed++; fresh(); });
  c.querySelector('.race-go').addEventListener('click', e => { e.currentTarget.textContent = 'Racing…'; setTimeout(() => { race(); c.querySelector('.race-go').textContent = 'Race again'; }, 30); });
  fresh();
} });

/* ── NoteForge: requirement in, traceable test cases out. The requirements are illustrative;
   the real ones were the bank's and stay private ── */
const TESTCASES = [
  { id: 'REQ-UPI-04', title: 'UPI limit', text: 'A UPI person-to-person transfer above ₹1,00,000 in a single transaction must be rejected, and the limit message shown before the customer is asked for their UPI PIN.',
    rules: ['Per-transaction limit: ₹1,00,000, inclusive', 'Check happens before the PIN prompt', 'Rejection shows the limit message'],
    cases: [['Transfer ₹99,999', 'Goes on to the PIN prompt and completes'], ['Transfer exactly ₹1,00,000', 'Allowed: the limit is inclusive'],
      ['Transfer ₹1,00,000.01', 'Rejected with the limit message'], ['Transfer ₹1,50,000', 'Rejected before the PIN is ever requested'], ['Edit ₹1,50,000 down to ₹50,000', 'Proceeds to the PIN prompt']] },
  { id: 'REQ-KYC-11', title: 'eKYC OTP', text: 'During eKYC the customer must enter the OTP sent to their Aadhaar-linked mobile within 10 minutes. Three wrong attempts lock OTP entry for 30 minutes.',
    rules: ['OTP valid for 10 minutes', 'Three wrong attempts lock entry', 'Lock lasts 30 minutes'],
    cases: [['Correct OTP at 2 minutes', 'Verified; eKYC continues'], ['Correct OTP at 11 minutes', 'Expired; a new OTP can be requested'],
      ['Two wrong OTPs, then the right one', 'Verified; the attempt count resets'], ['Three wrong OTPs', 'Locked; the screen shows when entry reopens'], ['Request a new OTP while locked', 'Refused until the 30 minutes are up']] },
  { id: 'REQ-IMPS-02', title: 'IMPS reversal', text: 'If an IMPS transfer times out without a final status, the debit must be reversed by the next working day and the customer told by SMS.',
    rules: ['Timeout without final status triggers reversal', 'Reversal by the next working day', 'Customer notified by SMS'],
    cases: [['Beneficiary bank times out', 'Status shows pending; reversal is queued'], ['Late success arrives before reversal', 'No reversal; the transfer stands'],
      ['Reversal posts the next working day', 'Balance restored and SMS sent'], ['Customer retries with the same reference', 'Rejected as a duplicate'], ['Timeout on a Friday night', 'Reversed on Monday, the next working day']] }
];
V('demo-testcases', { title: 'Test Case Builder', w: 480, h: 360, render(c) {
  c.innerHTML = `<p class="sub">NoteForge turned banking requirements into standardized, traceable test cases, with a person reviewing every one. Pick a requirement and generate.</p>
    <div class="cp-row tc-reqs">${TESTCASES.map((r, i) => `<button type="button" class="mbtn" data-i="${i}">${esc(r.title)}</button>`).join('')}</div>
    <div class="tc-req"></div>
    <div class="actions"><button type="button" class="mbtn def tc-go">Generate test cases</button></div>
    <div class="tc-log" aria-live="polite"></div>
    <table class="list tc-out"></table>
    <p class="note">These requirements are written for this demo. The real ones belonged to the bank and stay private.</p>`;
  let cur = 0, run = 0;
  const pickReq = i => {
    cur = i; run++;
    c.querySelectorAll('.tc-reqs .mbtn').forEach((b, j) => b.classList.toggle('pressed', j === i));
    const r = TESTCASES[i];
    c.querySelector('.tc-req').innerHTML = `<div class="dim"><b>${r.id}</b> · ${esc(r.text)}</div>`;
    c.querySelector('.tc-log').innerHTML = ''; c.querySelector('.tc-out').innerHTML = '';
  };
  const generate = async () => {
    const me = ++run, r = TESTCASES[cur], log = c.querySelector('.tc-log'), out = c.querySelector('.tc-out');
    const alive = () => me === run && c.isConnected, step = async (t, ms) => { log.insertAdjacentHTML('beforeend', `<div>${t}</div>`); await wait(reduceMotion ? 0 : ms); return alive(); };
    log.innerHTML = ''; out.innerHTML = '';
    if (!await step('Reading the requirement…', 450)) return;
    if (!await step(`Found ${r.rules.length} rules: ${r.rules.map(esc).join('; ')}.`, 650)) return;
    if (!await step('Drafting scenarios and cases, each traced to its requirement…', 500)) return;
    out.innerHTML = '<thead><tr><th>ID</th><th>Case</th><th>Expected</th><th>Reviewed</th></tr></thead><tbody></tbody>';
    for (const [i, [cs, exp]] of r.cases.entries()) {
      out.tBodies[0].insertAdjacentHTML('beforeend', `<tr><td class="num">TC-${String(i + 1).padStart(2, '0')}</td><td>${esc(cs)}</td><td>${esc(exp)}</td><td><label class="opt"><input type="checkbox" aria-label="Reviewed"></label></td></tr>`);
      audio.tick(); await wait(reduceMotion ? 0 : 280); if (!alive()) return;
    }
    await step(`✓ ${r.cases.length} cases, all traced to ${r.id}. Tick each one as you review it.`, 0);
  };
  c.querySelector('.tc-reqs').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pickReq(+b.dataset.i); });
  c.querySelector('.tc-go').addEventListener('click', generate);
  pickReq(0);
} });

/* ── CHALK: a lesson arrives as validated steps; ink is drawn in time with the "voice" (here, a caption
   typed word by word), and interrupting stops both without moving anything already on the board ── */
const LESSONS = {
  pythagoras: { title: "Pythagoras' theorem", steps: [
    { say: "Here's a right triangle.", draw: [['line', 70, 180, 250, 180], ['line', 250, 180, 250, 60], ['line', 250, 60, 70, 180]] },
    { say: 'The square marks the right angle.', draw: [['poly', [[250, 166], [236, 166], [236, 180]]]] },
    { say: 'Call the two shorter sides a and b.', draw: [['text', 'a', 262, 124], ['text', 'b', 156, 202]] },
    { say: 'The long side opposite the right angle is c.', draw: [['text', 'c', 146, 108]] },
    { say: 'Square the two short sides and add them: you get c squared.', draw: [['text', 'a² + b² = c²', 44, 44, 24]] },
    { say: 'With sides three and four, the long side is five.', draw: [['text', '9 + 16 = 25', 280, 220, 16]] } ] },
  projectile: { title: 'Projectile motion', steps: [
    { say: 'A ball is thrown up and forward.', draw: [['line', 20, 196, 340, 196], ['arrow', 40, 190, 92, 138]] },
    { say: 'Gravity pulls on it the whole way, so its path is a parabola.', draw: [['curve', 40, 190, 180, 60, 320, 190]] },
    { say: 'Its sideways speed never changes.', draw: [['arrow', 90, 118, 122, 118], ['arrow', 164, 64, 196, 64], ['arrow', 258, 118, 290, 118]] },
    { say: 'At the very top, the vertical speed is zero.', draw: [['dot', 180, 61], ['text', 'vy = 0', 162, 44, 15]] },
    { say: 'The range depends on speed, angle and gravity.', draw: [['text', 'R = v² sin 2θ / g', 96, 232, 18]] } ] },
  circle: { title: 'Area of a circle', steps: [
    { say: 'Start with a circle of radius r.', draw: [['circle', 110, 120, 70], ['line', 110, 120, 180, 120], ['text', 'r', 140, 112]] },
    { say: 'Cut it into thin slices, like a pizza.', draw: [['line', 110, 120, 159, 71], ['line', 110, 120, 110, 50], ['line', 110, 120, 61, 71], ['line', 110, 120, 40, 120], ['line', 110, 120, 61, 169], ['line', 110, 120, 110, 190], ['line', 110, 120, 159, 169]] },
    { say: 'Lay the slices head to tail.', draw: [['poly', [[210, 170], [228, 110], [246, 170], [264, 110], [282, 170], [300, 110], [318, 170], [336, 110]]]] },
    { say: 'That is nearly a rectangle, pi r wide and r tall.', draw: [['text', 'πr', 262, 196, 15], ['text', 'r', 342, 144, 15]] },
    { say: 'So the area is pi r times r: pi r squared.', draw: [['text', 'A = πr²', 214, 60, 24]] } ] }
};
function chalkInk(x, [k, ...a], t) {
  x.beginPath();
  if (k === 'line' || k === 'arrow') {
    const [x1, y1, x2, y2] = a, ex = x1 + (x2 - x1) * t, ey = y1 + (y2 - y1) * t;
    x.moveTo(x1, y1); x.lineTo(ex, ey); x.stroke();
    if (k === 'arrow' && t >= 1) { const an = Math.atan2(y2 - y1, x2 - x1); x.beginPath(); x.moveTo(x2, y2); x.lineTo(x2 - 9 * Math.cos(an - 0.45), y2 - 9 * Math.sin(an - 0.45)); x.moveTo(x2, y2); x.lineTo(x2 - 9 * Math.cos(an + 0.45), y2 - 9 * Math.sin(an + 0.45)); x.stroke(); }
  } else if (k === 'poly') { const pts = a[0], n = (pts.length - 1) * t; x.moveTo(...pts[0]);
    for (let i = 1; i <= Math.ceil(n); i++) { const f = Math.min(1, n - i + 1), [px, py] = pts[i - 1], [qx, qy] = pts[i]; x.lineTo(px + (qx - px) * f, py + (qy - py) * f); } x.stroke();
  } else if (k === 'curve') { const [x0, y0, cx, cy, x1, y1] = a; x.setLineDash([6, 5]);
    for (let i = 0; i <= 40 * t; i++) { const s = i / 40, u = 1 - s; x.lineTo(u * u * x0 + 2 * u * s * (2 * cx - (x0 + x1) / 2) + s * s * x1, u * u * y0 + 2 * u * s * (2 * cy - (y0 + y1) / 2) + s * s * y1); }
    x.stroke(); x.setLineDash([]);
  } else if (k === 'circle') { x.arc(a[0], a[1], a[2], 0, Math.PI * 2 * t); x.stroke();
  } else if (k === 'dot') { if (t > 0) { x.arc(a[0], a[1], 4, 0, 7); x.fill(); }
  } else if (k === 'text') { const [s, tx, ty, size = 20] = a; x.font = `italic ${size}px "Instrument Serif", Georgia, serif`; x.fillText([...s].slice(0, Math.ceil(s.length * t)).join(''), tx, ty); }
}
V('demo-chalkboard', { title: 'Chalkboard', w: 490, h: 370, render(c) {
  c.innerHTML = `<p class="sub">CHALK teaches by talking while it draws. Each lesson step arrives validated, the ink keeps time with the voice, and an interruption stops both. (No voice here: the caption stands in for it.)</p>
    <div class="cp-row ch-topics">${Object.entries(LESSONS).map(([k, l]) => `<button type="button" class="mbtn" data-k="${k}">${esc(l.title)}</button>`).join('')}</div>
    <div class="ch">
      <canvas class="ch-board" width="360" height="248" aria-label="Whiteboard"></canvas>
      <ol class="ch-log" aria-label="Validated lesson steps"></ol>
    </div>
    <p class="ch-say" aria-live="polite">&nbsp;</p>
    <div class="actions"><button type="button" class="mbtn def ch-stop">Interrupt</button><span class="note ch-state"></span></div>`;
  const cv = c.querySelector('.ch-board'), x = cv.getContext('2d'), say = c.querySelector('.ch-say'), log = c.querySelector('.ch-log'), stopBtn = c.querySelector('.ch-stop'), state = c.querySelector('.ch-state');
  let lesson, si = 0, words = 0, paused = false, timer = 0;
  const redraw = partial => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
    x.strokeStyle = x.fillStyle = '#000'; x.lineWidth = 2.5; x.lineCap = x.lineJoin = 'round';
    lesson.steps.slice(0, si).forEach(s => s.draw.forEach(d => chalkInk(x, d, 1)));
    if (partial != null && lesson.steps[si]) { const d = lesson.steps[si].draw, n = d.length * partial; d.forEach((p, i) => chalkInk(x, p, Math.max(0, Math.min(1, n - i)))); }
  };
  const tick = () => {
    if (paused || !c.isConnected) return;
    const s = lesson.steps[si];
    if (!s) { state.textContent = 'Lesson complete.'; stopBtn.textContent = 'Replay'; return; }
    if (words === 0) log.insertAdjacentHTML('beforeend', `<li><code>{"step":${si + 1},"draw":${s.draw.length}}</code> <b>✓ valid</b></li>`);
    const all = s.say.split(' ');
    words++; say.textContent = all.slice(0, words).join(' ');
    redraw(Math.min(1, words / all.length));
    if (words >= all.length) { si++; words = 0; timer = setTimeout(tick, reduceMotion ? 60 : 650); }
    else timer = setTimeout(tick, reduceMotion ? 20 : 230);
  };
  const start = k => {
    clearTimeout(timer); lesson = LESSONS[k]; si = 0; words = 0; paused = false; log.innerHTML = ''; say.innerHTML = '&nbsp;'; state.textContent = '';
    stopBtn.textContent = 'Interrupt';
    c.querySelectorAll('.ch-topics .mbtn').forEach(b => b.classList.toggle('pressed', b.dataset.k === k));
    redraw(); timer = setTimeout(tick, 400);
  };
  stopBtn.addEventListener('click', () => {
    if (!lesson.steps[si]) return start(Object.keys(LESSONS).find(k => LESSONS[k] === lesson));
    paused = !paused; clearTimeout(timer);
    stopBtn.textContent = paused ? 'Carry on' : 'Interrupt';
    state.textContent = paused ? 'Stopped mid-sentence. The ink already drawn stays exactly where it is.' : '';
    if (!paused) tick();
  });
  c.querySelector('.ch-topics').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) start(b.dataset.k); });
  start('pythagoras');
}, closed() {} });
