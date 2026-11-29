/* Builds text/index.html: the whole portfolio as one plain, fast, readable page, for search
   engines, screen readers and anyone in a hurry. Run by build.sh from the repo root. */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const C = new Function(readFileSync('src/content.js', 'utf8') + '; return C;')();
const md = new Function(readFileSync('src/md.js', 'utf8') + '; return md;')();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = items => `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
const ext = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`;
const SITE = 'https://shanesarosh.xyz';
/* The two families this page sets, from the same files as the Macintosh */
const FONTS = readFileSync('src/fonts.css', 'utf8').split('\n').filter(l => /IBM Plex Mono|Instrument Serif/.test(l)).join('\n');

const person = {
  '@context': 'https://schema.org', '@type': 'Person', name: C.name, url: SITE + '/', email: 'mailto:' + C.contact.email,
  jobTitle: C.role, address: { '@type': 'PostalAddress', addressLocality: 'Kochi', addressCountry: 'IN' },
  affiliation: { '@type': 'CollegeOrUniversity', name: C.education.school },
  sameAs: [C.contact.github.href, C.contact.linkedin.href], knowsAbout: C.learning
};

const project = p => {
  const k = p.case;
  return `<article id="${p.id}">
    <h3>${esc(p.name)}</h3>
    <p class="meta">${p.year} · ${esc(p.kind)} · ${esc(p.role)} · ${esc(p.status)}</p>
    <p>${esc(p.summary)}</p>
    ${p.stats.length ? `<p class="stats">${p.stats.map(([n, l]) => `<span><b>${esc(n)}</b> ${esc(l)}</span>`).join('')}</p>` : ''}
    ${k ? `<h4>Problem</h4><p>${esc(k.problem)}</p><h4>Approach</h4>${list(k.approach)}<h4>Result</h4>${list(k.result)}${k.limits ? `<h4>Limits</h4>${list(k.limits)}` : ''}` : ''}
    <h4>Highlights</h4>${list(p.highlights)}
    <p class="meta">Built with ${p.stack.map(esc).join(', ')}</p>
    <p>${ext(p.link.href, p.link.label)} · <a href="/#${p.id}">Open it on the Macintosh</a></p>
  </article>`;
};

const notes = C.notes.map(n => {
  const body = md(readFileSync(`notes/${n.slug}.md`, 'utf8')).replace(/^<h2>[\s\S]*?<\/h2>/, '');
  return `<article id="${n.slug}"><h3>${esc(n.title)}</h3><p class="meta">${esc(n.date)}</p>${body.replace(/<h(\d)>/g, (_, d) => `<h${+d + 1}>`).replace(/<\/h(\d)>/g, (_, d) => `</h${+d + 1}>`)}</article>`;
}).join('');

const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(C.name)}: ${esc(C.role)}</title>
<meta name="description" content="${esc(C.name)} is a computer science undergraduate at VIT working on AI interpretability, developer tools and applied AI. Projects, research notes, experience and contact details.">
<link rel="canonical" href="${SITE}/text/">
<meta name="theme-color" content="#ece9e2">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'%3E%3Crect x='2' width='12' height='14' rx='1.5' fill='%23e6dec8'/%3E%3Crect x='3' y='14' width='10' height='2' fill='%23b3a88f'/%3E%3Crect x='4' y='2' width='8' height='7' fill='%23101210'/%3E%3Crect x='5' y='3' width='6' height='5' fill='%23f4f6fb'/%3E%3Cpath d='M6 4h1v1H6zM9 4h1v1H9zM6 6h1v1H6zM9 6h1v1H9zM7 7h2v1H7z' fill='%23101210'/%3E%3C/svg%3E">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/instrument-serif-400-italic.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">${JSON.stringify(person)}</script>
<style>
${FONTS}
:root{--paper:#ece9e2;--ink:#1b1a18;--mute:#6a665d;--rule:#cdc8bd;--signal:#c4432f;color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 Georgia,"Times New Roman",serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:720px;margin:0 auto;padding:56px 20px 80px}
header{padding-bottom:24px;border-bottom:1px solid var(--rule)}
.kicker,.meta,nav,h4,footer{font-family:"IBM Plex Mono",ui-monospace,Menlo,monospace}
.kicker{margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--mute)}
h1{margin:10px 0 4px;font:italic 400 clamp(40px,8vw,56px)/1 "Instrument Serif",Georgia,serif;letter-spacing:-.01em}
.role{margin:0 0 18px;font:italic 400 22px/1.3 "Instrument Serif",Georgia,serif;color:var(--mute)}
nav{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;letter-spacing:.06em;text-transform:uppercase}
a{color:var(--ink);text-decoration-color:var(--rule);text-underline-offset:3px}
a:hover{text-decoration-color:var(--signal)}
h2{margin:48px 0 8px;font:400 34px/1.1 "Instrument Serif",Georgia,serif}
h3{margin:34px 0 4px;font:400 26px/1.15 "Instrument Serif",Georgia,serif}
h4{margin:18px 0 4px;font-size:12px;font-weight:500;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)}
h5{margin:16px 0 4px;font-size:15px}
.meta{margin:0 0 10px;font-size:13px;color:var(--mute)}
.stats{display:flex;flex-wrap:wrap;gap:6px 20px;font-size:15px}
ul,ol{padding-left:22px}
li{margin:4px 0}
table{width:100%;border-collapse:collapse;font-size:15px;margin:12px 0}
th,td{padding:5px 8px;border-bottom:1px solid var(--rule);text-align:left}
th{font:500 12px/1.4 "IBM Plex Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 18px}dt{font-weight:600}dd{margin:0}
blockquote{margin:12px 0;padding-left:14px;border-left:3px solid var(--rule)}
code,pre{font-family:"IBM Plex Mono",monospace;font-size:14px}
article{padding-bottom:8px;border-bottom:1px solid var(--rule)}
footer{margin-top:48px;font-size:13px;color:var(--mute)}
</style>
</head><body><div class="wrap">
<header>
  <p class="kicker">Portfolio · text version</p>
  <h1>${esc(C.name)}</h1>
  <p class="role">${esc(C.role)} · ${esc(C.location)}</p>
  <nav aria-label="Links"><a href="/resume.pdf">Résumé (PDF)</a><a href="mailto:${esc(C.contact.email)}">Email</a>${ext(C.contact.github.href, 'GitHub')}${ext(C.contact.linkedin.href, 'LinkedIn')}<a href="/">The Macintosh</a></nav>
</header>
<main>
<section id="about"><h2>About</h2>${C.about.map(p => `<p>${esc(p)}</p>`).join('')}
  <dl>${C.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
<section id="now"><h2>Now</h2><dl>${C.now.items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="meta">Updated ${esc(C.now.updated)}</p></section>
<section id="projects"><h2>Projects</h2>${C.projects.map(project).join('')}</section>
<section id="experience"><h2>Experience</h2>${C.work.map(j => `<article><h3>${esc(j.title)}, ${esc(j.company)}</h3><p class="meta">${esc(j.dates)} · ${esc(j.place)}</p><p>${esc(j.summary)}</p>${list(j.points)}<p class="meta">Stack: ${j.stack.map(esc).join(', ')}</p></article>`).join('')}</section>
<section id="education"><h2>Education</h2><h3>${esc(C.education.degree)}</h3><p class="meta">${esc(C.education.school)} · ${esc(C.education.dates)}</p>${list(C.education.notes)}</section>
<section id="skills"><h2>Skills</h2>${Object.entries(C.skills).map(([k, s]) => `<h4>${esc(k)}</h4><p>${s.items.map(esc).join(' · ')}</p>`).join('')}</section>
<section id="notes"><h2>Notes</h2>${notes}</section>
<section id="contact"><h2>Contact</h2><p>${esc(C.contact.availability)}</p>
  <dl><dt>Email</dt><dd><a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a></dd><dt>GitHub</dt><dd>${ext(C.contact.github.href, C.contact.github.label)}</dd><dt>LinkedIn</dt><dd>${ext(C.contact.linkedin.href, C.contact.linkedin.label)}</dd><dt>Based in</dt><dd>${esc(C.location)}</dd></dl></section>
</main>
<footer>This is the plain version of <a href="/">${esc(C.name)}'s Macintosh</a>, generated from the same content.</footer>
</div></body></html>
`;
mkdirSync('text', { recursive: true });
writeFileSync('text/index.html', html);
