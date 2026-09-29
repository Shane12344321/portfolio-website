/* ───────── A small markdown renderer: headings, paragraphs, lists, tables, quotes, code, links,
   bold and italic. Shared by the MacWrite notes and the text version (tools/text.mjs) ───────── */
function md(src) {
  const mdEsc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inline = t => mdEsc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, l, h) => `<a class="lnk" href="${h}" target="_blank" rel="noopener noreferrer">${l}</a>`);
  const out = [], lines = src.replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (/^```/.test(l)) { const code = []; for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]); i++; out.push(`<pre class="term">${mdEsc(code.join('\n'))}</pre>`); continue; }
    const h = /^(#{1,3})\s+(.*)/.exec(l); if (h) { out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`); i++; continue; }
    if (/^\|/.test(l)) { const rows = []; for (; i < lines.length && /^\|/.test(lines[i]); i++) if (!/^\|[\s:|-]+\|$/.test(lines[i])) rows.push(lines[i].split('|').slice(1, -1).map(s => inline(s.trim())));
      out.push(`<table class="list"><thead><tr>${rows[0].map(s => `<th>${s}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(s => `<td>${s}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue; }
    if (/^\s*([-*]|\d+\.)\s/.test(l)) { const tag = /^\s*\d/.test(l) ? 'ol' : 'ul', items = []; for (; i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i]); i++) items.push(`<li>${inline(lines[i].replace(/^\s*([-*]|\d+\.)\s/, ''))}</li>`); out.push(`<${tag}>${items.join('')}</${tag}>`); continue; }
    if (/^>\s?/.test(l)) { const q = []; for (; i < lines.length && /^>\s?/.test(lines[i]); i++) q.push(lines[i].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`); continue; }
    if (!l.trim()) { i++; continue; }
    const p = []; for (; i < lines.length && lines[i].trim() && !/^(#|```|\||>|\s*([-*]|\d+\.)\s)/.test(lines[i]); i++) p.push(lines[i]); out.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return out.join('');
}
