// Full-screen viewer for rendered Mermaid diagrams: pan, zoom, fit, export as PNG / .mmd.
(function () {
  const SVG_ATTRS = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const EXPAND_ICON = `<svg ${SVG_ATTRS}><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`;

  function svgSize(svg) {
    const vb = svg.viewBox && svg.viewBox.baseVal;
    if (vb && vb.width && vb.height) return { w: vb.width, h: vb.height };
    const r = svg.getBoundingClientRect();
    return { w: r.width || 800, h: r.height || 600 };
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function sizedClone(svg) {
    const { w, h } = svgSize(svg);
    const clone = svg.cloneNode(true);
    clone.removeAttribute('style');
    clone.setAttribute('width', w);
    clone.setAttribute('height', h);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return { clone, w, h };
  }

  function exportPng(svg, bg, name) {
    const { clone, w, h } = sizedClone(svg);
    const xml = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.onload = () => {
      const k = 2; // retina-sharp export
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(w * k);
      canvas.height = Math.ceil(h * k);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try { canvas.toBlob(b => b && download(b, name + '.png')); }
      catch { download(new Blob([xml], { type: 'image/svg+xml' }), name + '.svg'); }
    };
    img.onerror = () => download(new Blob([xml], { type: 'image/svg+xml' }), name + '.svg');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }

  function openViewer(svg, source) {
    const { clone, w, h } = sizedClone(svg);
    const bg = getComputedStyle(document.body).getPropertyValue('--surface').trim() || '#fff';

    const ov = document.createElement('div');
    ov.className = 'dv-overlay';
    ov.innerHTML = `
      <div class="dv-bar">
        <span class="dv-title">Diagram</span>
        <button data-a="out" title="Zoom out">−</button>
        <span class="dv-zoom">100%</span>
        <button data-a="in" title="Zoom in">+</button>
        <button data-a="fit" title="Reset to fit">Fit</button>
        <button data-a="one" title="Actual size">1:1</button>
        <span class="dv-sep"></span>
        <button data-a="png" title="Download as PNG">PNG</button>
        <button data-a="mmd" title="Download Mermaid source">.mmd</button>
        <button data-a="close" title="Close (Esc)">✕</button>
      </div>
      <div class="dv-view"><div class="dv-stage"></div></div>`;
    const view = ov.querySelector('.dv-view');
    const stage = ov.querySelector('.dv-stage');
    const zoomEl = ov.querySelector('.dv-zoom');
    stage.style.width = w + 'px';
    stage.style.height = h + 'px';
    stage.style.background = bg;
    stage.appendChild(clone);
    document.body.appendChild(ov);

    let s = 1, x = 0, y = 0;
    const MIN = 0.05, MAX = 10;
    function apply() {
      stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      zoomEl.textContent = Math.round(s * 100) + '%';
    }
    function zoomAt(ns, cx, cy) {
      ns = Math.min(MAX, Math.max(MIN, ns));
      x = cx - (cx - x) * (ns / s);
      y = cy - (cy - y) * (ns / s);
      s = ns;
      apply();
    }
    function center(ns) {
      const vw = view.clientWidth, vh = view.clientHeight;
      s = ns; x = (vw - w * s) / 2; y = (vh - h * s) / 2; apply();
    }
    function fit() {
      const pad = 40;
      center(Math.min(MAX, (view.clientWidth - pad) / w, (view.clientHeight - pad) / h));
    }
    const mid = () => [view.clientWidth / 2, view.clientHeight / 2];

    view.addEventListener('wheel', e => {
      e.preventDefault();
      const r = view.getBoundingClientRect();
      zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    let drag = null;
    view.addEventListener('pointerdown', e => {
      drag = { px: e.clientX, py: e.clientY, x, y };
      view.setPointerCapture(e.pointerId);
      view.classList.add('dragging');
    });
    view.addEventListener('pointermove', e => {
      if (!drag) return;
      x = drag.x + e.clientX - drag.px;
      y = drag.y + e.clientY - drag.py;
      apply();
    });
    const end = () => { drag = null; view.classList.remove('dragging'); };
    view.addEventListener('pointerup', end);
    view.addEventListener('pointercancel', end);
    view.addEventListener('dblclick', fit);

    function close() {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', fit);
      ov.remove();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === '+' || e.key === '=') zoomAt(s * 1.25, ...mid());
      else if (e.key === '-') zoomAt(s / 1.25, ...mid());
      else if (e.key === '0') fit();
    }
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', fit);

    ov.querySelector('.dv-bar').addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'in') zoomAt(s * 1.25, ...mid());
      else if (a === 'out') zoomAt(s / 1.25, ...mid());
      else if (a === 'fit') fit();
      else if (a === 'one') center(1);
      else if (a === 'png') exportPng(svg, bg, 'diagram');
      else if (a === 'mmd') download(new Blob([source], { type: 'text/plain' }), 'diagram.mmd');
      else if (a === 'close') close();
    });
    fit();
  }

  // Wraps a rendered diagram element with an expand button that opens the viewer.
  window.attachDiagramViewer = function (wrapper, source) {
    wrapper.classList.add('dv-host');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dv-expand';
    btn.title = btn.ariaLabel = 'Open diagram viewer (zoom, export)';
    btn.innerHTML = EXPAND_ICON;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const svg = wrapper.querySelector('svg');
      if (svg) openViewer(svg, source);
    });
    wrapper.appendChild(btn);
    wrapper.addEventListener('dblclick', () => btn.click());
  };
})();
