// Download the rendered Markdown view as MD, PNG or PDF.
function initExport({ markdown, filePath }) {
  const wrap = document.getElementById('exportMenu');
  const btn = document.getElementById('exportBtn');
  const list = document.getElementById('exportList');
  const baseName = (filePath.split('/').pop() || 'document').replace(/\.(md|markdown)$/i, '');
  wrap.hidden = false;

  btn.addEventListener('click', e => { e.stopPropagation(); list.hidden = !list.hidden; });
  document.addEventListener('click', () => { list.hidden = true; });
  list.addEventListener('click', async e => {
    const b = e.target.closest('button[data-fmt]');
    if (!b) return;
    list.hidden = true;
    try {
      if (b.dataset.fmt === 'md') downloadBlob(new Blob([markdown], { type: 'text/markdown' }), `${baseName}.md`);
      else if (b.dataset.fmt === 'pdf') exportPdf();
      else if (b.dataset.fmt === 'png') await exportPng(baseName);
    } catch (err) {
      const t = document.createElement('div');
      t.className = 'md-toast';
      t.textContent = `Export failed: ${err.message}`;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 5000);
    }
  });
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function exportPdf() {
  // Print stylesheet hides chrome; the browser's "Save as PDF" does the rest.
  document.body.classList.remove('view-source', 'view-diff');
  window.print();
}

async function exportPng(baseName) {
  document.body.classList.remove('view-source', 'view-diff');
  const content = document.getElementById('content');
  const clone = content.cloneNode(true);
  clone.removeAttribute('style');
  clone.querySelectorAll('.md-gutter, .md-threads, .md-ln, .md-copy, .dv-expand, .md-ghost').forEach(n => n.remove());

  // Inline images so they survive the SVG round-trip.
  await Promise.all([...clone.querySelectorAll('img')].map(async img => {
    try {
      const blob = await (await fetch(img.src)).blob();
      img.src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    } catch { /* leave as is */ }
  }));

  const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n').replace(/:root/g, '.exp-root');
  const W = 960;
  const theme = document.documentElement.dataset.theme || 'light';
  const html = `<div xmlns="http://www.w3.org/1999/xhtml" class="exp-root" data-theme="${theme}" style="width:${W}px;padding:32px;background:var(--bg);color:var(--ink);font:16px/1.7 var(--font)">
    <style>${css}
      .exp-root .md-block { display:block !important; padding:0 !important; margin:0 0 10px !important; max-width:none !important; }
      .exp-root .md-body { padding:8px 12px; background:none !important; }
    </style>${clone.outerHTML.replace(/<hr>/g, '<hr/>').replace(/<(br|img|input)([^>]*?)(?<!\/)>/g, '<$1$2/>')}</div>`;

  // Measure real height off-screen.
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-99999px;top:0;';
  probe.innerHTML = html;
  document.body.appendChild(probe);
  const H = Math.ceil(probe.firstElementChild.getBoundingClientRect().height);
  probe.remove();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('could not render page')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });

  const scale = Math.min(2, 16000 / H);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('image too large');
  downloadBlob(blob, `${baseName}.png`);
}
