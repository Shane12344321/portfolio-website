/* ───────── Windows: what each menu item opens ───────── */
const V = (id, def) => WM.VIEWS.set(id, def);
const tags = list => `<div class="tags">${list.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>`;
const bullets = list => `<ul>${list.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`;
const ext = (href, label, cls = 'mbtn') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;

V('about-me', { title: 'About Me', w: 440, h: 330, render(c) {
  c.innerHTML = `<div class="hd"><img class="portrait" src="${PORTRAIT}" width="80" height="96" alt="${esc(C.name)}"><div><h2>${esc(C.name)}</h2><div class="sub">${esc(C.role)} · ${esc(C.location)}</div></div></div>
    ${C.about.map(p => `<p>${esc(p)}</p>`).join('')}
    <dl class="kv">${C.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <pre class="term">${esc(C.whoami)}</pre>`;
} });

V('now', { title: 'Now', w: 380, h: 220, render(c) {
  c.innerHTML = `<h2>What I'm up to</h2><div class="sub">Updated ${esc(C.now.updated)}</div>
    <dl class="kv">${C.now.items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
} });

V('resume', { title: 'Résumé', w: 470, h: 350, render(c) {
  c.classList.add('doc');
  c.innerHTML = `<div class="dim">Print… is dimmed in the File menu. It's 1984, so ask for a PDF instead.</div>
    <h2>${esc(C.name)}</h2><div class="sub">${esc(C.role)} · ${esc(C.location)} · ${esc(C.contact.email)}</div>
    <h3>Experience</h3>
    ${C.work.map(j => `<div class="row2"><b>${esc(j.title)}, ${esc(j.company)}</b><span>${esc(j.dates)}</span></div>${bullets(j.points)}`).join('')}
    <h3>Selected projects</h3>
    ${bullets(C.projects.map(p => `${p.name}: ${p.kind.toLowerCase()} (${p.year})`))}
    <h3>Education</h3>
    <div class="row2"><b>${esc(C.education.degree)}, ${esc(C.education.school)}</b><span>${esc(C.education.dates)}</span></div>
    <h3>Skills</h3>
    <p>${Object.values(C.skills).flatMap(s => s.items).map(esc).join(' · ')}</p>
    <div class="actions">${ext('https://shanesarosh.xyz/resume.pdf', 'Open full PDF résumé')}</div>`;
} });

/* Each project is a short case study: problem, approach, result, limits */
C.projects.forEach(p => V('project-' + p.id, { title: p.name, w: 470, h: 350, render(c) {
  const k = p.case;
  c.innerHTML = `<canvas class="art" width="420" height="120" aria-hidden="true"></canvas>
    <h2>${esc(p.name)}</h2><div class="sub">${esc(p.kind)}</div>
    <div class="meta"><span>${p.year}</span><span>${esc(p.role)}</span><span>${esc(p.status)}</span></div>
    <p>${esc(p.summary)}</p>
    ${p.stats.length ? `<div class="stats">${p.stats.map(([n, l]) => `<div class="stat"><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}
    ${p.demo ? `<div class="actions"><button type="button" class="mbtn def" data-demo="${p.demo}">Try the demo</button></div>` : ''}
    ${k ? `<h3>Problem</h3><p>${esc(k.problem)}</p><h3>Approach</h3>${bullets(k.approach)}<h3>Result</h3>${bullets(k.result)}${k.limits ? `<h3>Limits</h3>${bullets(k.limits)}` : ''}` : ''}
    <h3>Highlights</h3>${bullets(p.highlights)}
    <h3>Built with</h3>${tags(p.stack)}
    <div class="actions">${ext(p.link.href, p.link.label)}</div>`;
  paint(c.querySelector('canvas'), ART[p.art] || ART.pages);
  c.querySelector('[data-demo]')?.addEventListener('click', e => WM.open('demo-' + p.demo, { from: e.currentTarget.getBoundingClientRect() }));
} }));

/* Finder: icon views of the Portfolio disk and its Demos folder. Click to select, again (or double-click) to open */
const icons = (c, items, head) => {
  c.innerHTML = `<div class="finderhead"><span>${items.length} items</span><span>${head}</span></div>
    <div class="icons">${items.map(([id, label, icon]) => `<button type="button" class="ficon" data-id="${id}"><img src="${SPR[icon]}" alt=""><span>${esc(label)}</span></button>`).join('')}</div>`;
  const go = b => WM.open(b.dataset.id, { from: b.getBoundingClientRect() });
  c.querySelectorAll('.ficon').forEach(b => {
    b.addEventListener('click', () => { if (b.classList.contains('sel')) return go(b); c.querySelectorAll('.ficon').forEach(x => x.classList.toggle('sel', x === b)); });
    b.addEventListener('dblclick', () => go(b));
  });
};
V('finder', { title: 'Portfolio', w: 450, h: 270, render(c) {
  icons(c, [['projects', 'Projects', 'folder'], ['demos', 'Demos', 'folder'], ['notes', 'Notes', 'folder'], ['about-me', 'About Me', 'doc'], ['resume', 'Résumé', 'doc'], ['now', 'Now', 'clock'],
    ['terminal', 'Terminal', 'term'], ['chess', 'Chess', 'knight'], ['paint', 'Paint', 'brush'], ['mail', 'Mail', 'mail'], ['contact', 'Contact Card', 'doc']], '212K in disk');
} });
V('demos', { title: 'Demos', w: 400, h: 190, render(c) {
  icons(c, C.projects.filter(p => p.demo).map(p => ['demo-' + p.demo, DEMO_NAMES[p.demo], 'app']), 'Try the work');
} });

V('projects', { title: 'Projects', w: 430, h: 230, render(c) {
  const used = C.projects.length * 38 + 212;
  c.innerHTML = `<div class="finderhead"><span>${C.projects.length} items</span><span>${used}K in disk</span><span>${400 - used}K available</span></div>
    <table class="list"><thead><tr><th>Name</th><th>Kind</th><th class="num">Year</th></tr></thead>
    <tbody>${C.projects.map(p => `<tr class="row" tabindex="0" data-id="${p.id}"><td><b>${esc(p.name)}</b></td><td>${esc(p.kind)}</td><td class="num">${p.year}</td></tr>`).join('')}</tbody></table>
    <p class="note">Click once to select, again to open. Or use the Projects menu.</p>`;
  c.querySelectorAll('.row').forEach(r => {
    const go = () => WM.open('project-' + r.dataset.id, { from: r.getBoundingClientRect() });
    r.addEventListener('click', () => { if (r.classList.contains('sel')) return go(); c.querySelectorAll('.row').forEach(x => x.classList.toggle('sel', x === r)); });
    r.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  });
} });

C.work.forEach((j, i) => V('work-' + i, { title: j.company, w: 430, h: 290, render(c) {
  c.innerHTML = `<h2>${esc(j.title)}</h2><div class="sub">${esc(j.company)} · ${esc(j.place)}</div>
    <div class="meta"><span>${esc(j.dates)}</span><span>${esc(j.team)} team</span></div>
    <p>${esc(j.summary)}</p><h3>What I did</h3>${bullets(j.points)}<h3>Stack</h3>${tags(j.stack)}`;
} }));

V('timeline', { title: 'Career Timeline', w: 410, h: 290, render(c) {
  c.innerHTML = `<ol class="tl">${C.work.map((j, i) => `<li><span class="yr">${esc(j.dates)}</span><div><b>${esc(j.title)}</b><br>${esc(j.company)}, ${esc(j.place)}<br><button type="button" class="linkbtn" data-i="${i}">Details…</button></div></li>`).join('')}
    <li><span class="yr">${esc(C.education.dates)}</span><div><b>${esc(C.education.degree)}</b><br>${esc(C.education.school)}<br><button type="button" class="linkbtn" data-edu="1">Details…</button></div></li></ol>`;
  c.addEventListener('click', e => {
    const b = e.target.closest('.linkbtn'); if (!b) return;
    WM.open(b.dataset.edu ? 'education' : 'work-' + b.dataset.i, { from: b.getBoundingClientRect() });
  });
} });

V('education', { title: 'Education', w: 380, h: 210, render(c) {
  const e = C.education;
  c.innerHTML = `<h2>${esc(e.degree)}</h2><div class="sub">${esc(e.school)}</div><div class="meta"><span>${esc(e.dates)}</span></div>${bullets(e.notes)}`;
} });

Object.entries(C.skills).forEach(([cat, s]) => V('skills-' + slug(cat), { title: cat, w: 400, h: 270, render(c) {
  c.innerHTML = `<p>${esc(s.blurb)}</p>${tags(s.items)}`;
} }));

V('learning', { title: 'Areas of Interest', w: 340, h: 190, render(c) {
  c.innerHTML = `<p>Topics I keep coming back to:</p>${bullets(C.learning)}`;
} });

async function copyEmail(noteEl) {
  const addr = C.contact.email;
  try { await navigator.clipboard.writeText(addr); return true; }
  catch (e) {
    const t = noteEl?.closest('.content')?.querySelector('.email');
    if (t) { const r = document.createRange(); r.selectNodeContents(t); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    return false;
  }
}
V('contact', { title: 'Contact Card', w: 380, h: 270, render(c) {
  const k = C.contact;
  c.innerHTML = `<h2>${esc(C.name)}</h2><div class="sub">${esc(C.role)}</div>
    <dl class="kv"><dt>Email</dt><dd><span class="email">${esc(k.email)}</span></dd>
    <dt>GitHub</dt><dd>${ext(k.github.href, k.github.label, 'lnk')}</dd>
    <dt>LinkedIn</dt><dd>${ext(k.linkedin.href, k.linkedin.label, 'lnk')}</dd>
    <dt>Based in</dt><dd>${esc(C.location)}</dd><dt>Hours</dt><dd>${esc(C.hours)}</dd></dl>
    <div class="actions"><button type="button" class="mbtn def" id="copy-email">Copy Email</button></div>
    <p class="note" aria-live="polite"></p>`;
  const note = c.querySelector('.note');
  c.querySelector('#copy-email').addEventListener('click', async () => {
    note.textContent = (await copyEmail(note)) ? `Copied ${k.email} to the clipboard.` : 'Address selected. Press ⌘C to copy it.';
  });
} });

/* GitHub, live: recent public activity and recently pushed repositories, cached for an hour */
const GH_USER = C.contact.github.href.split('/').pop();
async function ghData() {
  const hit = store.get('gh', null);
  if (hit && Date.now() - hit.at < 36e5) return hit;
  const get = u => fetch('https://api.github.com' + u, { headers: { Accept: 'application/vnd.github+json' } }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const [repos, events] = await Promise.all([get(`/users/${GH_USER}/repos?sort=pushed&per_page=8`), get(`/users/${GH_USER}/events/public?per_page=100`)]);
  const days = {};
  events.forEach(e => { if (e.type === 'PushEvent') { const d = e.created_at.slice(0, 10); days[d] = (days[d] || 0) + 1; } });
  const data = { at: Date.now(), days, repos: repos.filter(r => !r.fork).slice(0, 6).map(r => [r.name, r.description || '', r.html_url, r.pushed_at]) };
  store.set('gh', data);
  return data;
}
const ago = iso => { const d = Math.round((Date.now() - Date.parse(iso)) / 864e5); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : `${Math.round(d / 30)} mo ago`; };
V('github', { title: 'GitHub Profile', w: 450, h: 330, render(c) {
  c.innerHTML = `<div class="sub">${ext(C.contact.github.href, C.contact.github.label, 'lnk')}</div>
    <h3>Pushes, last twelve weeks</h3><canvas class="heat" aria-hidden="true"></canvas><p class="note gh-sum" aria-live="polite">Asking GitHub…</p>
    <h3>Recently updated</h3>
    <table class="list gh-repos"><thead><tr><th>Repository</th><th>About</th><th class="num">Pushed</th></tr></thead>
    <tbody>${C.repos.map(([n, d, href]) => `<tr><td>${ext(href, n, 'lnk')}</td><td>${esc(d)}</td><td></td></tr>`).join('')}</tbody></table>
    <div class="actions">${ext(C.contact.github.href, 'Open GitHub')}</div>`;
  const cv = c.querySelector('.heat'), sum = c.querySelector('.gh-sum');
  drawActivity(cv, {});
  ghData().then(g => {
    const n = drawActivity(cv, g.days);
    sum.textContent = `${n} push${n === 1 ? '' : 'es'} to public repositories, live from GitHub.`;
    c.querySelector('.gh-repos tbody').innerHTML = g.repos.map(([n, d, href, at]) => `<tr><td>${ext(href, n, 'lnk')}</td><td>${esc(d)}</td><td class="num">${ago(at)}</td></tr>`).join('');
  }).catch(() => { sum.textContent = "Couldn't reach GitHub just now, so here are a few favourites."; });
} });

V('about-portfolio', { title: 'About This Portfolio', w: 390, h: 250, fixed: true, render(c) {
  c.innerHTML = `<div class="about-box"><img src="${SPR.happy}" alt=""><div>
    <h2>${esc(C.first)}'s Macintosh</h2><div class="sub">Portfolio version 1.0 · System 1.1</div>
    <div class="mem" style="margin-top:10px"><span>Portfolio</span><div class="bar"><i style="--v:73%"></i></div><span>94K</span></div>
    <div class="mem"><span>System</span><div class="bar"><i style="--v:27%"></i></div><span>34K</span></div>
    <p class="note">Browse from the menu bar or the Portfolio disk. Shortcuts work with or without ⌘. Back at the desk, the lamp, window, mug, poster and floppy all do something. Esc steps back.</p></div></div>`;
} });

V('notepad', { title: 'Note Pad', w: 300, h: 220, render(c) {
  c.classList.add('flush');
  c.innerHTML = '<textarea class="np" id="notepad" aria-label="Note Pad" spellcheck="false"></textarea>';
  const t = c.firstChild;
  t.value = store.get('notepad', 'Notes you type here stay in this browser.\n\nTry Projects ▸ Searchless Chess next.');
  t.addEventListener('input', () => store.set('notepad', t.value));
} });

V('puzzle', { title: 'Puzzle', w: 200, h: 234, fixed: true, render(c) {
  const tiles = [...Array(15)].map((_, i) => i + 1).concat(0);
  const nb = i => [i - 4, i + 4, i % 4 ? i - 1 : -1, i % 4 < 3 ? i + 1 : -1].filter(j => j >= 0 && j < 16);
  let b = 15, last = -1;
  for (let k = 0; k < 200; k++) { const o = nb(b).filter(j => j !== last), j = o[Math.random() * o.length | 0]; [tiles[b], tiles[j]] = [tiles[j], tiles[b]]; last = b; b = j; }
  c.innerHTML = '<div class="puz"></div><p class="pz-msg" aria-live="polite"></p>';
  const grid = c.firstChild, msg = c.lastChild;
  const draw = () => {
    grid.innerHTML = tiles.map((t, i) => t ? `<button type="button" data-i="${i}">${t}</button>` : '<span class="blank"></span>').join('');
    msg.textContent = tiles.every((t, i) => t === (i + 1) % 16) ? 'Solved. Nicely done.' : 'Slide the tiles into order.';
  };
  grid.addEventListener('click', e => {
    const bt = e.target.closest('button'); if (!bt) return;
    const i = +bt.dataset.i, z = tiles.indexOf(0);
    if (nb(z).includes(i)) { [tiles[z], tiles[i]] = [tiles[i], tiles[z]]; audio.tick(); draw(); grid.querySelector(`[data-i="${z}"]`)?.focus({ preventScroll: true }); }
  });
  draw();
} });

function applyPrefs() {
  $('#desktop').style.setProperty('--desk-pat', `url("${PAT[prefs.pattern] || PAT.gray}")`);
  document.body.classList.toggle('noscan', !prefs.scan);
  syncSoundBtn();
}
V('control', { title: 'Control Panel', w: 330, h: 300, fixed: true, render(c) {
  c.innerHTML = `<h3 style="margin-top:0">Desktop pattern</h3><div class="cp-row">${Object.keys(PAT).map(k => `<button type="button" class="swatch${prefs.pattern === k ? ' on' : ''}" data-p="${k}" aria-label="${k} pattern" aria-pressed="${prefs.pattern === k}" style="background-image:url('${PAT[k]}')"></button>`).join('')}</div>
    <h3>Sound effects</h3><div class="cp-row"><label class="opt"><input type="radio" name="snd" id="snd-on" value="1"> On</label><label class="opt"><input type="radio" name="snd" id="snd-off" value="0"> Off</label></div>
    <h3>Music</h3><div class="cp-row"><label class="opt"><input type="radio" name="mus" id="mus-on" value="1"> Jazz</label><label class="opt"><input type="radio" name="mus" id="mus-off" value="0"> Off</label></div>
    <h3>Screen</h3><div class="cp-row"><label class="opt"><input type="checkbox" id="cp-scan"> CRT scanlines</label></div>`;
  c.querySelector(prefs.sound ? '#snd-on' : '#snd-off').checked = true;
  c.querySelector('#cp-scan').checked = prefs.scan;
  c.querySelector(prefs.music ? '#mus-on' : '#mus-off').checked = true;
  c.addEventListener('click', e => {
    const s = e.target.closest('.swatch'); if (!s) return;
    prefs.pattern = s.dataset.p; savePrefs(); applyPrefs();
    c.querySelectorAll('.swatch').forEach(x => { x.classList.toggle('on', x === s); x.setAttribute('aria-pressed', String(x === s)); });
  });
  c.addEventListener('change', e => {
    if (e.target.name === 'snd') { prefs.sound = e.target.value === '1'; if (prefs.sound) audio.tick(); }
    if (e.target.id === 'cp-scan') prefs.scan = e.target.checked;
    if (e.target.name === 'mus') { setMusic(e.target.value === '1'); return; }
    savePrefs(); applyPrefs();
  });
} });
