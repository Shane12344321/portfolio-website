/* ───────── The menu bar: the only way around ───────── */
const go = id => o => WM.open(id, o);
WM.setMenus([
  { apple: true, title: 'Apple', items: [
    { label: 'About This Portfolio…', act: go('about-portfolio') }, '-',
    { label: 'Terminal', key: 'E', act: go('terminal') }, { label: 'Chess', act: go('chess') }, { label: 'Paint', act: go('paint') },
    { label: 'Note Pad', act: go('notepad') }, { label: 'Puzzle', act: go('puzzle') }, { label: 'Control Panel', act: go('control') }] },
  { title: 'File', items: [
    { label: 'About Me', key: 'I', act: go('about-me') }, { label: 'Now…', act: go('now') }, { label: 'Résumé', act: go('resume') },
    { label: 'Notes…', key: 'N', act: go('notes') }, '-',
    { label: 'Open Portfolio Disk', key: 'O', act: go('finder') }, '-',
    { label: 'Close Window', act: () => WM.closeActive(), enabled: WM.hasActive },
    { label: 'Close All', act: () => WM.closeAll(), enabled: () => WM.count() > 0 }, '-',
    { label: 'Print…', disabled: true }] },
  { title: 'Projects', items: [
    ...C.projects.map((p, i) => ({ label: p.name, key: i < 9 ? String(i + 1) : undefined, act: go('project-' + p.id) })), '-',
    { label: 'All Projects…', key: 'P', act: go('projects') }, '-',
    ...C.projects.filter(p => p.demo).map(p => ({ label: DEMO_NAMES[p.demo] + '…', act: go('demo-' + p.demo) }))] },
  { title: 'Work', items: [
    ...C.work.map((j, i) => ({ label: j.company, act: go('work-' + i) })), '-',
    { label: 'Timeline…', key: 'T', act: go('timeline') }, { label: 'Education…', act: go('education') }] },
  { title: 'Skills', items: [
    ...Object.keys(C.skills).map(k => ({ label: k + '…', act: go('skills-' + slug(k)) })), '-',
    { label: 'Areas of Interest…', act: go('learning') }] },
  { title: 'Contact', items: [
    { label: 'Contact Card…', key: 'K', act: go('contact') }, { label: 'Send a Message…', key: 'M', act: go('mail') },
    { label: 'Copy Email Address', act: async () => {
      const ok = await copyEmail();
      WM.alert({ icon: 'note', html: ok ? `Copied <b>${esc(C.contact.email)}</b> to the clipboard.` : `Couldn't reach the clipboard. The address is <b>${esc(C.contact.email)}</b>.` });
    } }, '-',
    { label: 'GitHub Profile…', key: 'G', act: go('github') }, { label: 'Availability…', act: () => WM.alert({ icon: 'note', html: `<b>Availability</b><br>${esc(C.contact.availability)}` }) }] },
  { title: 'Special', items: [
    { label: 'Clean Up Windows', act: () => WM.cleanUp(), enabled: () => WM.count() > 0 }, '-',
    { label: 'Screen Saver', act: () => saver.start() },
    { label: 'Step Back', key: '.', act: () => setZoom(false), enabled: () => !view.mobile }, '-',
    { label: 'Restart', act: () => shutDown(true) }, { label: 'Shut Down', act: () => shutDown(false) }] }
]);

/* ───────── Deep links: #about-me, #searchless-chess, #terminal … open that window ───────── */
const ROUTE_ALIAS = { about: 'about-me', work: 'timeline', cv: 'resume', message: 'mail' };
function routeTo(hash) {
  const k = decodeURIComponent(String(hash).replace(/^#\/?/, '')).toLowerCase(), id = ROUTE_ALIAS[k] || k;
  if (!k) return null;
  return WM.VIEWS.has(id) ? id : WM.VIEWS.has('project-' + id) ? 'project-' + id : null;
}
const hashOf = id => '#' + (id.startsWith('project-') ? id.slice(8) : id);
/* The address follows the front window, so any view can be linked from a résumé or a message */
const seen = new Set();
WM.onFront(id => {
  try { history.replaceState(null, '', id ? hashOf(id) : location.pathname + location.search); } catch (e) {}
  /* With analytics on, count each window the first time it opens: which projects people read */
  if (id && !seen.has(id)) { seen.add(id); window.goatcounter?.count?.({ path: hashOf(id), title: WM.VIEWS.get(id)?.title, event: true }); }
});
if (C.analytics) {
  const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = `https://${C.analytics}.goatcounter.com/count`; document.head.append(s);
}
addEventListener('hashchange', () => { const id = routeTo(location.hash); if (id && WM.frontId() !== id) launch(id); });

/* ───────── Boot the page ───────── */
$('#icon-disk img').src = SPR.disk;
$('#icon-trash img').src = SPR.trash;
WM.iconBehavior('icon-disk', o => WM.open('finder', o));
WM.iconBehavior('icon-trash', () => WM.alert({ icon: 'caution', html: 'The Trash is empty. Everything here shipped.' }));
$('#plac-name').textContent = $('#ph-name').textContent = C.name;
$('#plac-role').textContent = $('#ph-role').textContent = C.role;
/* Reach Shane without switching anything on: on the museum label, and on the phone's start screen */
const quickLinks = `<a href="/resume.pdf" target="_blank" rel="noopener">Résumé</a><a href="mailto:${esc(C.contact.email)}">Email</a>`
  + `<a href="${esc(C.contact.github.href)}" target="_blank" rel="noopener">GitHub</a><a href="/text/">Text version</a>`;
$('#plac-links').innerHTML = $('#ph-links').innerHTML = quickLinks;
$('#ph-links').addEventListener('click', e => e.stopPropagation());
screenEl.style.cursor = `url("${SPR.arrow}") 1 1, default`;
applyPrefs();
if (store.get('visited', false)) wake();
updatePlacard();
layout(false);
if (view.mobile || prefs.gfx !== 'high') requestAnimationFrame(lightsUp);
{ const id = routeTo(location.hash); if (id) launch(id); }
