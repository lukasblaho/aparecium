// Read-only line diff of a PR file against its base version ("Diff" tab).
// Depends on fetchAzureBaseFile (azure-fetch.js) and escapeHtml (render-md.js).

const DIFF_CONTEXT = 3;
const DIFF_MAX_CELLS = 4e6; // LCS table cap; beyond this the changed middle is shown as a block replace

// Returns [{ t: ' '|'+'|'-', text, a (old line no), b (new line no) }].
function diffLines(oldText, newText) {
  const A = oldText ? oldText.split('\n') : [], B = newText ? newText.split('\n') : [];
  let s = 0;
  while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let ea = A.length, eb = B.length;
  while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { ea--; eb--; }

  const out = [];
  for (let i = 0; i < s; i++) out.push({ t: ' ', text: A[i], a: i + 1, b: i + 1 });

  const n = ea - s, m = eb - s;
  if (n * m > DIFF_MAX_CELLS) {
    for (let i = s; i < ea; i++) out.push({ t: '-', text: A[i], a: i + 1 });
    for (let j = s; j < eb; j++) out.push({ t: '+', text: B[j], b: j + 1 });
  } else {
    // lcs[i][j] = LCS length of A[s+i..ea) and B[s+j..eb)
    const w = m + 1, lcs = new Uint32Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      lcs[i * w + j] = A[s + i] === B[s + j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
    }
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && A[s + i] === B[s + j]) { out.push({ t: ' ', text: A[s + i], a: s + i + 1, b: s + j + 1 }); i++; j++; }
      else if (j < m && (i === n || lcs[i * w + j + 1] >= lcs[(i + 1) * w + j])) { out.push({ t: '+', text: B[s + j], b: s + j + 1 }); j++; }
      else { out.push({ t: '-', text: A[s + i], a: s + i + 1 }); i++; }
    }
  }
  for (let i = ea, j = eb; i < A.length; i++, j++) out.push({ t: ' ', text: A[i], a: i + 1, b: j + 1 });
  return out;
}

function renderDiff(el, rows) {
  const keep = new Array(rows.length).fill(false);
  rows.forEach((r, i) => {
    if (r.t === ' ') return;
    for (let k = Math.max(0, i - DIFF_CONTEXT); k <= Math.min(rows.length - 1, i + DIFF_CONTEXT); k++) keep[k] = true;
  });
  const added = rows.filter(r => r.t === '+').length, removed = rows.filter(r => r.t === '-').length;
  let html = `<div class="d-note">${added} added, ${removed} removed</div>`;
  for (let i = 0; i < rows.length; i++) {
    if (!keep[i]) {
      let k = i;
      while (k < rows.length && !keep[k]) k++;
      html += `<div class="d-gap">${k - i} unchanged line${k - i === 1 ? '' : 's'}</div>`;
      i = k - 1;
      continue;
    }
    const r = rows[i];
    const cls = r.t === '+' ? ' d-add' : r.t === '-' ? ' d-del' : '';
    html += `<div class="d-row${cls}"><span class="d-num">${r.a ?? ''}</span><span class="d-num">${r.b ?? ''}</span>` +
      `<span class="d-sign">${r.t === ' ' ? '' : r.t}</span><span class="d-text">${escapeHtml(r.text)}</span></div>`;
  }
  el.innerHTML = html;
}

// Marks changed blocks in the rendered view and inserts removed text as ghost blocks.
function markRenderedChanges(contentEl, rows) {
  const blocks = [...contentEl.querySelectorAll('.md-block')];
  const touch = (from, to) => blocks.forEach(b => {
    if (+b.dataset.lineStart <= to && +b.dataset.lineEnd >= from) b.classList.add('md-changed');
  });
  rows.forEach(r => { if (r.t === '+') touch(r.b, r.b); });

  // A removed run sits just before the next surviving line of the new file.
  const chunks = [];
  let pending = [];
  for (const r of rows) {
    if (r.t === '-') { pending.push(r.text); continue; }
    if (pending.length) { chunks.push({ anchor: r.b, text: pending.join('\n') }); pending = []; }
  }
  if (pending.length) chunks.push({ anchor: Infinity, text: pending.join('\n') });

  for (const { anchor, text } of chunks) {
    if (!text.trim()) continue;
    const ghost = document.createElement('div');
    ghost.className = 'md-ghost';
    const body = document.createElement('div');
    body.className = 'md-body';
    body.innerHTML = marked.parser(marked.lexer(text));
    ghost.appendChild(body);
    const next = blocks.find(b => +b.dataset.lineEnd >= anchor);
    if (next) {
      contentEl.insertBefore(ghost, next);
      if (+next.dataset.lineStart < anchor) next.classList.add('md-changed'); // removal inside a block
    } else contentEl.appendChild(ghost);
  }
}

function initDiffView({ params, pat, baseCommitId, markdown, contentEl }) {
  if (!baseCommitId) return; // no base to compare against
  const tab = document.getElementById('diffTab');
  const toggle = document.getElementById('changesToggle');
  const el = document.getElementById('diff');
  tab.hidden = false;
  toggle.hidden = false;

  let loading = null, base;
  const load = () => loading ??= fetchAzureBaseFile(params, pat, baseCommitId)
    .then(b => { base = b; return diffLines(b ?? '', markdown); })
    .catch(err => { loading = null; throw err; });
  const baseNote = () => base === null
    ? '<div class="d-note">File not found on the base side — new or renamed in this change.</div>' : '';

  tab.addEventListener('click', async () => {
    if (el.dataset.ready) return;
    el.innerHTML = '<div class="d-note">Loading base version…</div>';
    try {
      const rows = await load();
      renderDiff(el, rows);
      el.insertAdjacentHTML('afterbegin', baseNote());
      el.dataset.ready = '1';
    } catch (err) {
      el.innerHTML = `<div class="d-note">Failed to load diff: ${escapeHtml(err.message)}</div>`;
    }
  });

  // Inline changes in the Rendered view: on by default for reviewers.
  let marked_ = false;
  const setChanges = async on => {
    toggle.classList.toggle('on', on);
    try { localStorage.setItem('mdShowChanges', on ? '1' : '0'); } catch {}
    if (on && !marked_) {
      try { markRenderedChanges(contentEl, await load()); marked_ = true; }
      catch (err) { toggle.classList.remove('on'); toggle.title = `Could not load changes: ${err.message}`; return; }
    }
    document.body.classList.toggle('show-changes', on);
  };
  let saved = true;
  try { saved = localStorage.getItem('mdShowChanges') !== '0'; } catch {}
  setChanges(saved);
  toggle.addEventListener('click', () => setChanges(!document.body.classList.contains('show-changes')));
}
