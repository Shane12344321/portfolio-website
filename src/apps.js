/* ───────── Desk accessories: Terminal, Chess, Paint, Mail, Notes, and a screen saver ───────── */

/* ── Terminal: a small shell over the portfolio's contents ── */
const TERM_FILES = () => ({
  'about.txt': C.about.join('\n\n'),
  'now.txt': C.now.items.map(([k, v]) => `${k}: ${v}`).join('\n') + `\n(updated ${C.now.updated})`,
  'contact.txt': `email     ${C.contact.email}\ngithub    ${C.contact.github.label}\nlinkedin  ${C.contact.linkedin.label}\nbased in  ${C.location}`,
  'skills.txt': Object.entries(C.skills).map(([k, s]) => `${k}: ${s.items.join(', ')}`).join('\n')
});
const TERM_OPEN = { about: 'about-me', resume: 'resume', now: 'now', notes: 'notes', projects: 'projects', contact: 'contact', mail: 'mail', github: 'github',
  chess: 'chess', paint: 'paint', terminal: 'terminal', finder: 'finder', demos: 'demos', probes: 'demo-probes', race: 'demo-race', testcases: 'demo-testcases', chalkboard: 'demo-chalkboard' };
const TERM_CMDS = ['help', 'ls', 'cat', 'open', 'whoami', 'date', 'uname', 'echo', 'history', 'clear', 'neofetch', 'exit'];
V('terminal', { title: 'Terminal', w: 460, h: 290, render(c, win) {
  c.classList.add('flush', 'tty');
  c.innerHTML = '<div class="tty-out" aria-live="polite"></div><label class="tty-line"><span class="tty-ps">shane@mac ~ %</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command"></label>';
  const out = c.querySelector('.tty-out'), input = c.querySelector('input'), hist = [], born = performance.now();
  let hi = 0;
  const print = (t = '') => { out.insertAdjacentHTML('beforeend', `<div>${esc(t) || '&nbsp;'}</div>`); c.scrollTop = c.scrollHeight; };
  const files = TERM_FILES(), ids = C.projects.map(p => p.id);
  const run = line => {
    const [cmd = '', ...args] = line.trim().split(/\s+/), arg = args.join(' ');
    print(`shane@mac ~ % ${line}`);
    if (!cmd) return;
    hist.push(line); hi = hist.length;
    switch (cmd) {
      case 'help': print('ls [projects]   list files         cat <file>   print a file'); print('open <thing>    open a window      whoami date uname echo history clear neofetch exit'); break;
      case 'ls': print(arg.replace(/\/$/, '') === 'projects' ? ids.join('  ') : Object.keys(files).concat('resume.pdf', 'projects/', 'notes/').join('  ')); break;
      case 'cat': {
        const k = arg.replace(/^\.\//, ''), p = C.projects.find(p => k === 'projects/' + p.id || k === p.id);
        if (files[k]) files[k].split('\n').forEach(l => print(l));
        else if (p) { print(`${p.name} (${p.year}): ${p.kind}`); print(p.summary); p.highlights.forEach(h => print('  * ' + h)); }
        else if (k === 'resume.pdf') print('resume.pdf is a binary file. Try: open resume');
        else print(`cat: ${k || '(nothing)'}: no such file`);
        break;
      }
      case 'open': {
        const id = TERM_OPEN[arg] || (ids.includes(arg) ? 'project-' + arg : null);
        if (id) { WM.open(id); print(`opening ${arg}…`); } else print(`open: ${arg || '(nothing)'}: try ${Object.keys(TERM_OPEN).slice(0, 6).join(', ')}, or a project`);
        break;
      }
      case 'whoami': print('shane: curious about how intelligent systems work'); break;
      case 'date': print(new Date().toString()); break;
      case 'uname': print(args[0] === '-a' ? 'Macintosh 128K System 1.1 (portfolio edition) m68000' : 'Macintosh'); break;
      case 'echo': print(arg); break;
      case 'history': hist.forEach((h, i) => print(`${String(i + 1).padStart(4)}  ${h}`)); break;
      case 'clear': out.innerHTML = ''; break;
      case 'neofetch': {
        const art = ['  ________ ', ' |  ____  |', ' | |    | |', ' | |____| |', ' |    ___ |', ' |________|', '  |______| '];
        const info = [`${C.first.toLowerCase()}@macintosh`, '-'.repeat(16), `Name: ${C.name}`, `Role: ${C.role}`, `Where: ${C.location}`, `Projects: ${C.projects.length}`, `Uptime: ${Math.round((performance.now() - born) / 1000)}s`];
        art.forEach((a, i) => print(a + '   ' + (info[i] || '')));
        break;
      }
      case 'sudo': print(`${C.first.toLowerCase()} is not in the sudoers file. This incident will be reported.`); break;
      case 'exit': WM.close(win); break;
      default: print(`zsh: command not found: ${cmd}`);
    }
  };
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { run(input.value); input.value = ''; }
    else if (e.key === 'ArrowUp' && hi > 0) { e.preventDefault(); input.value = hist[--hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.value.split(' '), last = parts.pop(), pool = parts.length ? [...Object.keys(files), ...Object.keys(TERM_OPEN), ...ids] : TERM_CMDS;
      const hits = pool.filter(w => w.startsWith(last));
      if (hits.length === 1) input.value = [...parts, hits[0]].join(' ') + ' ';
      else if (hits.length > 1) print(hits.join('  '));
    }
    e.stopPropagation();
  });
  c.addEventListener('pointerup', () => { if (!getSelection().toString()) input.focus({ preventScroll: true }); });
  print(`System 1.1 · ${new Date().toDateString()}`); print("Type 'help' to see what's here.");
}, opened(win) { win.content.querySelector('input')?.focus({ preventScroll: true }); } });

/* ── Chess: you play White. The Mac looks three plies ahead, which is a lot of search for a
   portfolio about a model that plays without any ── */
const N_OFF = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], K_OFF = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const onB = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;
function chAttacked(b, sq, byWhite) {
  const r = sq >> 3, f = sq & 7, at = (nr, nf, set) => onB(nr, nf) && set.includes(b[nr * 8 + nf]);
  const [P, N, K, BQ, RQ] = byWhite ? ['P', 'N', 'K', 'BQ', 'RQ'] : ['p', 'n', 'k', 'bq', 'rq'], pr = byWhite ? r + 1 : r - 1;
  if (at(pr, f - 1, P) || at(pr, f + 1, P)) return true;
  if (N_OFF.some(([dr, df]) => at(r + dr, f + df, N)) || K_OFF.some(([dr, df]) => at(r + dr, f + df, K))) return true;
  for (const [dirs, set] of [[DIAG, BQ], [ORTH, RQ]]) for (const [dr, df] of dirs) {
    for (let nr = r + dr, nf = f + df; onB(nr, nf); nr += dr, nf += df) { const ch = b[nr * 8 + nf]; if (ch !== '.') { if (set.includes(ch)) return true; break; } }
  }
  return false;
}
function chGen(s) {
  const moves = [], { b, w } = s, own = ch => ch !== '.' && (ch < 'a') === w;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!own(p)) continue;
    const r = i >> 3, f = i & 7, t = p.toLowerCase(), add = (to, x) => moves.push({ from: i, to, ...x });
    if (t === 'p') {
      const dir = w ? -1 : 1, last = w ? 0 : 7, one = i + dir * 8, promo = r + dir === last ? { promo: w ? 'Q' : 'q' } : {};
      if (b[one] === '.') { add(one, promo); if (r === (w ? 6 : 1) && b[one + dir * 8] === '.') add(one + dir * 8, { double: true }); }
      for (const df of [-1, 1]) if (onB(r + dir, f + df)) { const to = (r + dir) * 8 + f + df; if (b[to] !== '.' && !own(b[to])) add(to, promo); else if (to === s.ep) add(to, { ep: true }); }
    } else if (t === 'n' || t === 'k') {
      for (const [dr, df] of t === 'n' ? N_OFF : K_OFF) if (onB(r + dr, f + df)) { const to = (r + dr) * 8 + f + df; if (!own(b[to])) add(to); }
      if (t === 'k') {
        const home = w ? 60 : 4, [ks, qs, R] = w ? ['K', 'Q', 'R'] : ['k', 'q', 'r'], safe = (...sq) => sq.every(q => !chAttacked(b, q, !w));
        if (i === home && s.castle.includes(ks) && b[home + 1] === '.' && b[home + 2] === '.' && b[home + 3] === R && safe(home, home + 1, home + 2)) add(home + 2, { castle: ks });
        if (i === home && s.castle.includes(qs) && b[home - 1] === '.' && b[home - 2] === '.' && b[home - 3] === '.' && b[home - 4] === R && safe(home, home - 1, home - 2)) add(home - 2, { castle: qs });
      }
    } else for (const [dr, df] of t === 'b' ? DIAG : t === 'r' ? ORTH : [...DIAG, ...ORTH]) {
      for (let nr = r + dr, nf = f + df; onB(nr, nf); nr += dr, nf += df) { const to = nr * 8 + nf; if (own(b[to])) break; add(to); if (b[to] !== '.') break; }
    }
  }
  return moves;
}
function chMake(s, m) {
  const b = s.b.slice(); b[m.to] = m.promo || b[m.from]; b[m.from] = '.';
  if (m.ep) b[m.to + (s.w ? 8 : -8)] = '.';
  if (m.castle) { const [rf, rt] = { K: [63, 61], Q: [56, 59], k: [7, 5], q: [0, 3] }[m.castle]; b[rt] = b[rf]; b[rf] = '.'; }
  let castle = s.castle;
  for (const [sq, fl] of [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) castle = castle.replace(new RegExp(`[${fl}]`, 'g'), '');
  return { b, w: !s.w, castle, ep: m.double ? (m.from + m.to) / 2 : -1 };
}
const chLegal = s => chGen(s).filter(m => { const n = chMake(s, m); return !chAttacked(n.b, n.b.indexOf(s.w ? 'K' : 'k'), !s.w); });
const chInCheck = s => chAttacked(s.b, s.b.indexOf(s.w ? 'K' : 'k'), !s.w);
/* Material plus a little positional sense (centralized minor pieces, advanced pawns, a tucked-in king) */
const CH_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function chEval(b) {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (p === '.') continue;
    const white = p < 'a', t = p.toLowerCase(), r = i >> 3, f = i & 7, adv = white ? 6 - r : r - 1;
    const centre = 3.5 - Math.max(Math.abs(3.5 - r), Math.abs(3.5 - f));
    let s = CH_VAL[t] + (t === 'n' || t === 'b' ? centre * 8 : t === 'p' ? adv * 6 + (f > 1 && f < 6 ? centre * 3 : 0) : t === 'q' ? centre * 2 : 0);
    if (t === 'k') s += (white ? r === 7 : r === 0) && (f < 3 || f > 5) ? 18 : 0;
    v += white ? s : -s;
  }
  return v;
}
function chSearch(s, depth, alpha, beta) {
  const moves = chLegal(s);
  if (!moves.length) return chInCheck(s) ? -100000 - depth : 0;
  if (!depth) return (s.w ? 1 : -1) * chEval(s.b);
  moves.sort((a, b) => (s.b[b.to] !== '.' ? CH_VAL[s.b[b.to].toLowerCase()] : 0) - (s.b[a.to] !== '.' ? CH_VAL[s.b[a.to].toLowerCase()] : 0));
  for (const m of moves) { const v = -chSearch(chMake(s, m), depth - 1, -beta, -alpha); if (v >= beta) return beta; if (v > alpha) alpha = v; }
  return alpha;
}
function chBest(s) {
  const moves = chLegal(s).map(m => ({ m, v: -chSearch(chMake(s, m), 2, -1e9, 1e9) + Math.random() * 6 }));
  return moves.sort((a, b) => b.v - a.v)[0]?.m;
}
V('chess', { title: 'Chess', w: 300, h: 372, fixed: true, render(c) {
  c.innerHTML = '<div class="chess"></div><p class="ch-status" aria-live="polite"></p><div class="actions"><button type="button" class="mbtn chess-new">New Game</button><button type="button" class="mbtn chess-undo">Take Back</button></div>';
  const host = c.querySelector('.chess'), status = c.querySelector('.ch-status');
  let s, sel = -1, targets = [], last = null, hist = [], thinking = false, over = false;
  const draw = () => {
    host.innerHTML = `<div class="board big" role="grid" aria-label="Chessboard">${s.b.map((ch, i) => `<button type="button" class="sq${((i >> 3) + i) % 2 ? ' dk' : ''}${i === sel ? ' sel' : ''}${targets.some(m => m.to === i) ? ' tgt' : ''}${last && (last.from === i || last.to === i) ? ' last' : ''}" data-sq="${i}" aria-label="${'abcdefgh'[i & 7]}${8 - (i >> 3)}${ch === '.' ? '' : ' ' + PIECE_NAMES[ch]}">${ch === '.' ? '' : `<img src="${PIECES[ch]}" alt="">`}</button>`).join('')}</div>`;
  };
  const settle = () => {
    const moves = chLegal(s), check = chInCheck(s);
    over = !moves.length || !s.b.some(ch => ch !== '.' && !'Kk'.includes(ch));
    status.textContent = over ? (!moves.length && check ? (s.w ? 'Checkmate. The Mac wins.' : 'Checkmate. You win!') : 'Draw.') : s.w ? (check ? 'Check! Your move.' : 'Your move. You are White.') : 'The Mac is thinking…';
    if (!over && !s.w) { thinking = true; setTimeout(() => { const m = chBest(s); if (m) { hist.push(s); s = chMake(s, m); last = m; audio.tick(); } thinking = false; draw(); settle(); }, 260); }
  };
  const reset = () => { s = { b: fenCells('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), w: true, castle: 'KQkq', ep: -1 }; sel = -1; targets = []; last = null; hist = []; draw(); settle(); };
  host.addEventListener('click', e => {
    const q = e.target.closest('.sq'); if (!q || thinking || over || !s.w) return;
    const i = +q.dataset.sq, m = targets.find(m => m.to === i);
    if (m) { hist.push(s); s = chMake(s, m); last = m; sel = -1; targets = []; audio.tick(); draw(); settle(); return; }
    sel = s.b[i] !== '.' && s.b[i] < 'a' ? i : -1; targets = sel < 0 ? [] : chLegal(s).filter(m => m.from === sel); draw();
    host.querySelector(`[data-sq="${i}"]`)?.focus({ preventScroll: true });
  });
  c.querySelector('.chess-new').addEventListener('click', reset);
  c.querySelector('.chess-undo').addEventListener('click', () => { if (thinking || hist.length < 2) return; hist.pop(); s = hist.pop(); sel = -1; targets = []; last = null; over = false; draw(); settle(); });
  reset();
} });

/* ── Paint: 1-bit pencil, eraser, line, box, oval, spray and fill, with undo and save ── */
const PAINT_TOOLS = [['pencil', 'Pencil'], ['eraser', 'Eraser'], ['line', 'Line'], ['box', 'Box'], ['oval', 'Oval'], ['spray', 'Spray'], ['fill', 'Fill']];
V('paint', { title: 'Paint', w: 440, h: 300, render(c) {
  c.classList.add('flush');
  c.innerHTML = `<div class="paint"><div class="p-tools" role="toolbar" aria-label="Tools">${PAINT_TOOLS.map(([k, l]) => `<button type="button" class="mbtn" data-t="${k}">${l}</button>`).join('')}
    <span class="p-sep"></span><button type="button" class="mbtn p-undo">Undo</button><button type="button" class="mbtn p-clear">Clear</button><button type="button" class="mbtn p-save">Save</button></div>
    <canvas class="p-can" width="352" height="248" aria-label="Drawing canvas"></canvas></div>`;
  const cv = c.querySelector('.p-can'), x = cv.getContext('2d', { willReadFrequently: true }), undo = [];
  let tool = 'pencil', down = false, from = null, snap = null, lastP = null;
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  const setTool = t => { tool = t; c.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('pressed', b.dataset.t === t)); };
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) * cv.width / r.width), Math.floor((e.clientY - r.top) * cv.height / r.height)]; };
  const dot = (px, py, s, ink) => { x.fillStyle = ink; x.fillRect(px - (s >> 1), py - (s >> 1), s, s); };
  const line = ([ax, ay], [bx, by], s, ink) => { const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1); for (let i = 0; i <= n; i++) dot(Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n), s, ink); };
  const shape = (a, b) => {
    x.putImageData(snap, 0, 0);
    if (tool === 'line') return line(a, b, 2, '#000');
    const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    if (tool === 'box') { line([x0, y0], [x1, y0], 2, '#000'); line([x1, y0], [x1, y1], 2, '#000'); line([x1, y1], [x0, y1], 2, '#000'); line([x0, y1], [x0, y0], 2, '#000'); return; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, n = Math.max(24, (rx + ry) * 2);
    let p = [cx + rx, cy]; for (let i = 1; i <= n; i++) { const a2 = i / n * Math.PI * 2, q = [Math.round(cx + rx * Math.cos(a2)), Math.round(cy + ry * Math.sin(a2))]; line(p, q, 2, '#000'); p = q; }
  };
  const fill = ([sx, sy]) => {
    const im = x.getImageData(0, 0, cv.width, cv.height), d = im.data, W = cv.width, H = cv.height, at = (px, py) => d[(py * W + px) * 4] > 127;
    if (!at(sx, sy)) return;
    const stack = [[sx, sy]];
    while (stack.length) {
      const [px, py] = stack.pop(); if (px < 0 || py < 0 || px >= W || py >= H || !at(px, py)) continue;
      const k = (py * W + px) * 4; d[k] = d[k + 1] = d[k + 2] = 0;
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    x.putImageData(im, 0, 0);
  };
  cv.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault(); cv.setPointerCapture?.(e.pointerId);
    undo.push(x.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 20) undo.shift();
    down = true; from = lastP = pt(e); snap = undo[undo.length - 1];
    if (tool === 'fill') { fill(from); down = false; } else if (tool === 'pencil' || tool === 'eraser') dot(...from, tool === 'eraser' ? 8 : 2, tool === 'eraser' ? '#fff' : '#000');
  });
  cv.addEventListener('pointermove', e => {
    if (!down) return;
    const p = pt(e);
    if (tool === 'pencil' || tool === 'eraser') line(lastP, p, tool === 'eraser' ? 8 : 2, tool === 'eraser' ? '#fff' : '#000');
    else if (tool === 'spray') for (let i = 0; i < 12; i++) { const a = Math.random() * 7, r = Math.random() * 10; dot(Math.round(p[0] + Math.cos(a) * r), Math.round(p[1] + Math.sin(a) * r), 1, '#000'); }
    else shape(from, p);
    lastP = p;
  });
  ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { down = false; }));
  c.querySelector('.p-tools').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) setTool(b.dataset.t);
    else if (b.classList.contains('p-undo') && undo.length) x.putImageData(undo.pop(), 0, 0);
    else if (b.classList.contains('p-clear')) { undo.push(x.getImageData(0, 0, cv.width, cv.height)); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); }
    else if (b.classList.contains('p-save')) cv.toBlob(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'drawing.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  });
  setTool('pencil');
} });

/* ── Mail: writes the message in the visitor's own email app ── */
V('mail', { title: 'New Message', w: 400, h: 300, render(c) {
  c.innerHTML = `<form class="mail">
    <div class="m-row"><span>To:</span><b>${esc(C.name)}</b></div>
    <label class="m-row"><span>Subject:</span><input type="text" name="subject" required value="Hello from your Macintosh"></label>
    <textarea class="np" name="body" aria-label="Message" required placeholder="Write your message…"></textarea>
    <div class="actions"><button type="submit" class="mbtn def">Send</button><button type="button" class="mbtn m-copy">Copy Address</button></div>
    <p class="note" aria-live="polite">Send opens your email app with this message filled in.</p></form>`;
  const f = c.querySelector('form'), note = c.querySelector('.note');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const body = f.body.value.trim(); if (!body) { note.textContent = 'Write a message first.'; f.body.focus(); return; }
    const a = document.createElement('a');
    a.href = `mailto:${C.contact.email}?subject=${encodeURIComponent(f.subject.value)}&body=${encodeURIComponent(body + '\n\n(Sent from shanesarosh.xyz)')}`;
    a.click(); note.textContent = 'Opening your email app…'; audio.tick();
  });
  c.querySelector('.m-copy').addEventListener('click', async () => { note.textContent = (await copyEmail(note)) ? `Copied ${C.contact.email}.` : 'Address selected. Press ⌘C to copy it.'; });
}, opened(win) { win.content.querySelector('textarea')?.focus({ preventScroll: true }); } });

/* ── Notes: MacWrite-style documents, written as markdown in /notes and fetched on open (md() is in md.js) ── */
V('notes', { title: 'Notes', w: 420, h: 220, render(c) {
  c.innerHTML = `<div class="finderhead"><span>${C.notes.length} document${C.notes.length === 1 ? '' : 's'}</span><span>MacWrite</span></div>
    <table class="list"><thead><tr><th>Title</th><th class="num">Date</th></tr></thead><tbody>${C.notes.map(n => `<tr class="row" tabindex="0" data-slug="${n.slug}"><td><b>${esc(n.title)}</b><br><span class="sub">${esc(n.summary)}</span></td><td class="num">${esc(n.date)}</td></tr>`).join('')}</tbody></table>
    <p class="note">Click once to select, again to open.</p>`;
  c.querySelectorAll('.row').forEach(r => {
    const go = () => WM.open('note-' + r.dataset.slug, { from: r.getBoundingClientRect() });
    r.addEventListener('click', () => { if (r.classList.contains('sel')) return go(); c.querySelectorAll('.row').forEach(x => x.classList.toggle('sel', x === r)); });
    r.addEventListener('dblclick', go); r.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  });
} });
C.notes.forEach(n => V('note-' + n.slug, { title: n.title, w: 480, h: 360, render(c) {
  c.classList.add('macwrite');
  c.innerHTML = '<div class="ruler" aria-hidden="true"></div><div class="mw-body"><p class="note">Opening…</p></div>';
  fetch(`/notes/${n.slug}.md`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => { c.querySelector('.mw-body').innerHTML = md(t); })
    .catch(() => { c.querySelector('.mw-body').innerHTML = `<p>This document couldn't be opened. <a class="lnk" href="/text/#${n.slug}">Read it in the text version</a>.</p>`; });
} }));

/* ── Screen saver: a 1-bit starfield after a few minutes idle, or from the Special menu ── */
const saver = (() => {
  let el = null, raf = 0, idle = 0, since = 0;
  function start() {
    if (el || power !== 'on') return;
    el = document.createElement('canvas'); el.className = 'saver'; el.width = 320; el.height = 214; inner.append(el);
    const x = el.getContext('2d'), stars = Array.from({ length: 140 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 90 + 10 }));
    const frame = () => {
      raf = requestAnimationFrame(frame);
      x.fillStyle = '#000'; x.fillRect(0, 0, 320, 214); x.fillStyle = '#fff';
      for (const s of stars) {
        s.z -= reduceMotion ? 0 : 0.9; if (s.z < 1) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 100; }
        const k = 90 / s.z, px = 160 + s.x * k * 60, py = 107 + s.y * k * 60;
        if (px >= 0 && px < 320 && py >= 0 && py < 214) x.fillRect(px | 0, py | 0, s.z < 30 ? 2 : 1, s.z < 30 ? 2 : 1);
      }
    };
    frame(); since = performance.now(); HQ.dim(true);
  }
  function stop() { if (!el) return; cancelAnimationFrame(raf); el.remove(); el = null; HQ.dim(false); }
  function poke() {
    if (el && performance.now() - since < 900) return; /* grace for the click that started it */
    stop(); clearTimeout(idle);
    if (!reduceMotion) idle = setTimeout(() => { if (power === 'on' && (view.zoomed || view.mobile) && !$('.modal') && !document.hidden) start(); }, 150000);
  }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(n => addEventListener(n, poke, { passive: true, capture: true }));
  poke();
  return { start, stop };
})();
