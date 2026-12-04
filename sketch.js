// Sketch pad: rough sketches with finger or Apple Pencil (pressure), shapes, text, and formulas, graphs or diagrams
// copied in from any page. Sketches are saved on this device (cms.sketch.*) and can be exported as PNG.
(() => {
const { el, store } = window.CMS;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const PW = 1400, PH = 1000; // logical paper size; the canvas scales to fit the screen
const COLORS = ['#e8ecf2', '#5aa0ff', '#fbb315', '#5fd38d', '#ff6b6b', '#c08bff'];
const WIDTHS = [[2, 'Fine'], [4, 'Medium'], [8, 'Bold']];
const TOOLS = [['pen', 'Pen', '✎'], ['hl', 'Highlighter', '▬'], ['line', 'Line', '╱'], ['arrow', 'Arrow', '↗'], ['rect', 'Box', '▭'], ['ellipse', 'Circle', '◯'], ['text', 'Text', 'T'], ['move', 'Move / resize', '✥'], ['erase', 'Eraser', '⌫']];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const list = () => store.get('sketch.list', []), saveList = l => store.set('sketch.list', l);

let doc = null, tool = 'pen', color = COLORS[0], width = 4, grid = store.get('sketch.grid', 'grid');
let undo = [], redo = [], sel = null, dirty = false;
const imgCache = new Map();

// ---------- dialog ----------
const canvas = el('canvas', { class: 'sk-canvas', 'aria-label': 'Sketch area' });
const ctx = canvas.getContext('2d');
const stage = el('div', { class: 'sk-stage no-swipe' }, canvas);
const nameIn = el('input', { type: 'text', class: 'sk-name', placeholder: 'Sketch name', 'aria-label': 'Sketch name' });
const toolBtns = TOOLS.map(([k, n, ic]) => el('button', { class: 'sk-tool', type: 'button', title: n, 'aria-label': n, 'aria-pressed': String(k === tool), text: ic, onclick: () => setTool(k) }));
const colorBtns = COLORS.map(c => el('button', { class: 'sk-color', type: 'button', title: 'Colour', style: `--c:${c}`, 'aria-pressed': String(c === color), onclick: () => { color = c; colorBtns.forEach(b => b.setAttribute('aria-pressed', String(b.style.getPropertyValue('--c') === c))); if (sel) { sel.c = c; commit(); } } }));
const widthBtns = WIDTHS.map(([w, n]) => el('button', { class: 'sk-width', type: 'button', title: n, 'aria-pressed': String(w === width), onclick: () => { width = w; widthBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(WIDTHS[i][0] === w))); } }, el('i', { style: `height:${w}px` })));
const gridSel = el('select', { class: 'sk-sel', 'aria-label': 'Paper' }, ...[['grid', 'Grid'], ['dots', 'Dots'], ['iso', 'Isometric'], ['none', 'Plain']].map(([v, t]) => el('option', { value: v, text: t, selected: v === grid })));
gridSel.addEventListener('change', () => { grid = gridSel.value; store.set('sketch.grid', grid); draw(); });
const btn = (t, title, f, cls = '') => el('button', { class: 'sk-btn ' + cls, type: 'button', title, text: t, onclick: f });
const zoomB = btn('100%', 'Fit the page to the screen', () => { resetView(); draw(); }, 'sk-zoom');
let fingerPans = store.get('sketch.finger', false);
const fingerB = btn('', 'What one finger does', () => setFinger(!fingerPans), 'sk-finger');
function setFinger(v) { fingerPans = v; store.set('sketch.finger', v); fingerB.textContent = v ? '✋ Finger pans' : '☝︎ Finger draws'; fingerB.setAttribute('aria-pressed', String(v)); }
setFinger(fingerPans);
const undoB = btn('↶', 'Undo', () => step(undo, redo)), redoB = btn('↷', 'Redo', () => step(redo, undo));
const dlg = el('dialog', { id: 'sketchpad', class: 'sk-dialog' },
  el('div', { class: 'sk-top' },
    btn('‹ Sketches', 'All sketches', () => showList(), 'sk-back'), nameIn,
    el('div', { class: 'sk-spacer' }),
    undoB, redoB, btn('Clear', 'Clear the page', () => { if (doc.items.length && confirm('Clear this sketch?')) { doc.items = []; sel = null; commit(); } }),
    btn('PNG', 'Save as an image', exportPng), btn('Done', 'Save and close', () => close(), 'primary')),
  el('div', { class: 'sk-main' },
    el('div', { class: 'sk-bar no-swipe' }, el('div', { class: 'sk-group' }, ...toolBtns), el('div', { class: 'sk-group' }, ...colorBtns), el('div', { class: 'sk-group' }, ...widthBtns), gridSel, zoomB, fingerB),
    stage),
  el('div', { class: 'sk-list', hidden: true }));
document.body.append(dlg);
dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
nameIn.addEventListener('input', () => { doc.name = nameIn.value; dirty = true; persist(); });

function setTool(k) { tool = k; toolBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(TOOLS[i][0] === k))); if (k !== 'move') sel = null; draw(); stage.dataset.tool = k; }
function newDoc() { return { id: uid(), name: `Sketch ${new Date().toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}`, at: Date.now(), items: [] }; }
function load(id) { doc = id ? JSON.parse(JSON.stringify(list().find(s => s.id === id) || newDoc())) : newDoc(); undo = []; redo = []; sel = null; nameIn.value = doc.name; buttons(); }
function persist() {
  if (!doc) return; doc.at = Date.now(); doc.thumb = thumb();
  const l = list().filter(s => s.id !== doc.id); if (doc.items.length || l.some(s => s.id === doc.id)) l.unshift(doc);
  try { saveList(l); } catch (e) { alert('Storage is full: delete some sketches or export them as PNG.'); }
}
function commit() { undo.push(snapshot); snapshot = JSON.stringify(doc.items); redo = []; if (undo.length > 80) undo.shift(); dirty = true; buttons(); draw(); persist(); }
let snapshot = '[]';
function step(from, to) { if (!from.length) return; to.push(JSON.stringify(doc.items)); doc.items = JSON.parse(from.pop()); snapshot = JSON.stringify(doc.items); sel = null; buttons(); draw(); persist(); }
function buttons() { undoB.disabled = !undo.length; redoB.disabled = !redo.length; }

function open(id) {
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.sk-list').hidden = true; stage.hidden = false; dlg.classList.remove('listing');
  if (id !== undefined || !doc) load(id); snapshot = JSON.stringify(doc.items);
  zoom = 1; requestAnimationFrame(fit);
}
function close() { persist(); dlg.close(); }

// ---------- list of sketches ----------
function showList() {
  persist();
  const box = dlg.querySelector('.sk-list'), L = list();
  box.replaceChildren(el('div', { class: 'sk-list-head' }, el('h3', { text: 'Sketches' }), btn('+ New sketch', 'Start a new sketch', () => open(null), 'primary')),
    L.length ? el('div', { class: 'sk-grid' }, L.map(s => el('div', { class: 'sk-card' },
      el('button', { class: 'sk-thumb', type: 'button', title: 'Open', onclick: () => open(s.id) }, s.thumb ? el('img', { src: s.thumb, alt: '' }) : el('span', { text: 'Empty' })),
      el('div', { class: 'sk-card-meta' }, el('b', { text: s.name }), el('span', { class: 'meta', text: new Date(s.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) })),
      el('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { if (confirm(`Delete “${s.name}”?`)) { saveList(list().filter(x => x.id !== s.id)); if (doc?.id === s.id) doc = null; showList(); } } }))))
      : el('p', { class: 'note', text: 'No saved sketches yet. Sketches save automatically as you draw.' }));
  box.hidden = false; stage.hidden = true; dlg.classList.add('listing');
}

// ---------- geometry and drawing ----------
// view: the canvas fills the stage; the paper is drawn at base scale × zoom, offset by (ox, oy) CSS px
let scale = 1, base = 1, zoom = 1, ox = 0, oy = 0, cw = 0, ch = 0;
function resetView() { zoom = 1; scale = base; ox = (cw - PW * base) / 2; oy = (ch - PH * base) / 2; zoomB.textContent = '100%'; }
function setZoom(z, mx, my) { // keep the paper point under (mx, my) still
  z = Math.min(8, Math.max(0.4, z)); const k = z / zoom; ox = mx - (mx - ox) * k; oy = my - (my - oy) * k; zoom = z; scale = base * z; zoomB.textContent = `${Math.round(z * 100)}%`;
}
function fit() {
  const r = { width: stage.clientWidth, height: stage.clientHeight }, dpr = devicePixelRatio || 1, first = !cw; // client size ignores the opening scale animation
  const old = { base, cw, ch }; cw = r.width; ch = r.height; base = Math.min(cw / PW, ch / PH) * 0.97;
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  if (first || zoom === 1) resetView(); else { const k = base / old.base; ox = (ox - old.cw / 2) * k + cw / 2; oy = (oy - old.ch / 2) * k + ch / 2; scale = base * zoom; }
  draw();
}
new ResizeObserver(() => { if (dlg.open && !stage.hidden) fit(); }).observe(stage);
const P = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - ox) / scale, (e.clientY - r.top - oy) / scale, e.pressure && e.pointerType === 'pen' ? e.pressure : 0.5]; };

function paper(c, w, h) {
  c.fillStyle = '#14171c'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.fillStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1;
  const g = 40;
  if (grid === 'grid') { c.beginPath(); for (let x = g; x < w; x += g) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = g; y < h; y += g) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); for (let x = g * 5; x < w; x += g * 5) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = g * 5; y < h; y += g * 5) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }
  else if (grid === 'dots') { for (let x = g; x < w; x += g) for (let y = g; y < h; y += g) c.fillRect(x - 1, y - 1, 2, 2); }
  else if (grid === 'iso') { c.beginPath(); const t = Math.tan(Math.PI / 6); for (let x = -h / t; x < w; x += g / t * 0.866) { c.moveTo(x, 0); c.lineTo(x + h / t, h); c.moveTo(x, h); c.lineTo(x + h / t, 0); } for (let x = 0; x < w; x += g / t * 0.866) { c.moveTo(x, 0); c.lineTo(x, h); } c.stroke(); }
}
function drawItem(c, it) {
  c.save(); c.strokeStyle = c.fillStyle = it.c || '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
  if (it.t === 'stroke') {
    if (it.hl) { c.globalAlpha = 0.32; c.globalCompositeOperation = 'lighter'; }
    const p = it.pts;
    if (p.length === 1) { c.beginPath(); c.arc(p[0][0], p[0][1], it.w * (0.5 + p[0][2]) / 2, 0, 7); c.fill(); }
    if (it.hl) { c.lineWidth = it.w; c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) { const m = [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2]; c.quadraticCurveTo(p[i - 1][0], p[i - 1][1], m[0], m[1]); } c.lineTo(p[p.length - 1][0], p[p.length - 1][1]); c.stroke(); }
    else for (let i = 1; i < p.length; i++) { c.lineWidth = it.w * (0.45 + (p[i - 1][2] + p[i][2]) / 2); c.beginPath(); const a = i > 1 ? [(p[i - 2][0] + p[i - 1][0]) / 2, (p[i - 2][1] + p[i - 1][1]) / 2] : p[0], b = [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2]; c.moveTo(a[0], a[1]); c.quadraticCurveTo(p[i - 1][0], p[i - 1][1], i === p.length - 1 ? p[i][0] : b[0], i === p.length - 1 ? p[i][1] : b[1]); c.stroke(); }
  } else if (it.t === 'line' || it.t === 'arrow') {
    c.lineWidth = it.w; c.beginPath(); c.moveTo(...it.a); c.lineTo(...it.b); c.stroke();
    if (it.t === 'arrow') { const an = Math.atan2(it.b[1] - it.a[1], it.b[0] - it.a[0]), L = 10 + it.w * 2.5; c.beginPath(); c.moveTo(...it.b); c.lineTo(it.b[0] - L * Math.cos(an - 0.45), it.b[1] - L * Math.sin(an - 0.45)); c.lineTo(it.b[0] - L * Math.cos(an + 0.45), it.b[1] - L * Math.sin(an + 0.45)); c.closePath(); c.fill(); }
  } else if (it.t === 'rect') { c.lineWidth = it.w; const [x, y, w, h] = box(it); c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 6) : c.rect(x, y, w, h); c.stroke(); }
  else if (it.t === 'ellipse') { c.lineWidth = it.w; const [x, y, w, h] = box(it); c.beginPath(); c.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 7); c.stroke(); }
  else if (it.t === 'text') { c.font = `${it.mono ? '500' : '600'} ${it.s}px ${it.mono ? 'ui-monospace, Menlo, monospace' : '-apple-system, system-ui, sans-serif'}`; c.textBaseline = 'top'; it.text.split('\n').forEach((ln, i) => c.fillText(ln, it.x, it.y + i * it.s * 1.25)); }
  else if (it.t === 'img') { const im = image(it.src); if (im.complete && im.naturalWidth) c.drawImage(im, it.x, it.y, it.w, it.h); else im.onload = () => draw(); }
  c.restore();
}
function image(src) { let im = imgCache.get(src); if (!im) { im = new Image(); im.src = src; imgCache.set(src, im); } return im; }
const box = it => it.t === 'rect' || it.t === 'ellipse' || it.t === 'line' || it.t === 'arrow' ? [Math.min(it.a[0], it.b[0]), Math.min(it.a[1], it.b[1]), Math.abs(it.b[0] - it.a[0]), Math.abs(it.b[1] - it.a[1])] : null;
function bounds(it) {
  if (it.t === 'stroke') { const xs = it.pts.map(p => p[0]), ys = it.pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
  if (it.t === 'text') { ctx.save(); ctx.font = `600 ${it.s}px system-ui`; const lines = it.text.split('\n'), w = Math.max(...lines.map(l => ctx.measureText(l).width)); ctx.restore(); return [it.x, it.y, w * (it.mono ? 1.08 : 1), lines.length * it.s * 1.25]; }
  if (it.t === 'img') return [it.x, it.y, it.w, it.h];
  return box(it);
}
function draw(c = ctx, forExport = false) {
  const dpr = forExport ? 1 : devicePixelRatio || 1, s = forExport ? 1 : scale;
  if (!forExport) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0d0f13'; c.fillRect(0, 0, cw, ch); c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24; c.fillStyle = '#14171c'; c.fillRect(ox, oy, PW * s, PH * s); c.restore(); }
  c.setTransform(dpr * s, 0, 0, dpr * s, forExport ? 0 : dpr * ox, forExport ? 0 : dpr * oy);
  c.save(); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); paper(c, PW, PH);
  for (const it of doc?.items || []) drawItem(c, it);
  if (live) drawItem(c, live);
  c.restore();
  if (sel && !forExport) { const [x, y, w, h] = bounds(sel); c.save(); c.strokeStyle = '#5aa0ff'; c.setLineDash([6, 4]); c.lineWidth = 1.5; c.strokeRect(x - 6, y - 6, w + 12, h + 12); c.setLineDash([]); c.fillStyle = '#5aa0ff'; c.beginPath(); c.arc(x + w + 6, y + h + 6, 9, 0, 7); c.fill(); c.restore(); }
}
function thumb() { const t = el('canvas', { width: 280, height: 200 }), c = t.getContext('2d'); c.scale(280 / PW, 200 / PH); paper(c, PW, PH); for (const it of doc.items) drawItem(c, it); return t.toDataURL('image/jpeg', 0.7); }
function exportPng() {
  const out = el('canvas', { width: PW * 2, height: PH * 2 }), c = out.getContext('2d'); c.scale(2, 2); paper(c, PW, PH); for (const it of doc.items) drawItem(c, it);
  out.toBlob(b => { const a = el('a', { href: URL.createObjectURL(b), download: `${(doc.name || 'sketch').replace(/[^\w-]+/g, '_')}.png` }); document.body.append(a); a.click(); a.remove(); });
}

// ---------- pointer input ----------
let live = null, drag = null, drawId = null, gest = null;
const pts = new Map(); // active pointers: id → {x, y, type}
const near = (it, x, y, r) => { if (it.t === 'stroke') return it.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < r + it.w); const [bx, by, bw, bh] = bounds(it); return x > bx - r && x < bx + bw + r && y > by - r && y < by + bh + r; };
const touches = () => [...pts.values()].filter(p => p.type === 'touch');
function startGesture() { // one finger pans; two fingers pan and pinch-zoom
  const T = touches(), r = canvas.getBoundingClientRect(); if (!T.length) { gest = null; return; }
  const m = T.length > 1 ? [(T[0].x + T[1].x) / 2 - r.left, (T[0].y + T[1].y) / 2 - r.top] : [T[0].x - r.left, T[0].y - r.top];
  gest = { n: Math.min(2, T.length), m, d: T.length > 1 ? Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y) : 0, z: zoom, ox, oy };
}
function cancelLive() { // a second finger turns a stroke that just started into a gesture
  if (live) live = null;
  if (drag) { if (drag.orig && sel) Object.assign(sel, drag.orig); if (drag.hit) commit(); drag = null; }
  drawId = null;
}
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen' && !store.get('sketch.penSeen')) { store.set('sketch.penSeen', true); setFinger(true); } // Pencil draws, fingers move the page
  const typing = stage.querySelector('.sk-text'); if (typing) { typing.blur(); e.preventDefault(); return; }
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
  canvas.setPointerCapture(e.pointerId); e.preventDefault();
  if (e.pointerType === 'touch' && (touches().length > 1 || (fingerPans && tool !== 'move'))) {
    if (drawId != null && pts.get(drawId)?.type === 'touch') cancelLive();
    if (drawId == null) { startGesture(); draw(); return; }
  }
  if (e.pointerType === 'pen') { gest = null; if (drawId != null && pts.get(drawId)?.type !== 'pen') cancelLive(); } // the Pencil wins over a resting palm
  if (drawId != null || gest) return;
  drawId = e.pointerId;
  const [x, y, pr] = P(e);
  if (tool === 'pen' || tool === 'hl') live = { t: 'stroke', c: color, w: tool === 'hl' ? width * 4 : width, hl: tool === 'hl', pts: [[x, y, pr]] };
  else if (['line', 'arrow', 'rect', 'ellipse'].includes(tool)) live = { t: tool, c: color, w: width, a: [x, y], b: [x, y] };
  else if (tool === 'erase') { drag = { erase: true }; erase(x, y); }
  else if (tool === 'text') { drawId = null; textAt(x, y); return; }
  else if (tool === 'move') {
    if (sel) { const [bx, by, bw, bh] = bounds(sel); if (Math.hypot(x - (bx + bw + 6), y - (by + bh + 6)) < 22 / zoom) { drag = { resize: true, x, y, b: [bx, by, bw, bh], orig: JSON.parse(JSON.stringify(sel)) }; return; } }
    sel = [...doc.items].reverse().find(it => near(it, x, y, 10 / zoom)) || null;
    if (sel) drag = { x, y, orig: JSON.parse(JSON.stringify(sel)) };
  }
  draw();
});
canvas.addEventListener('pointermove', e => {
  const pp = pts.get(e.pointerId); if (!pp) return;
  pp.x = e.clientX; pp.y = e.clientY;
  if (gest && e.pointerType === 'touch') {
    const T = touches(), r = canvas.getBoundingClientRect(); if (Math.min(2, T.length) !== gest.n) startGesture();
    const m = T.length > 1 ? [(T[0].x + T[1].x) / 2 - r.left, (T[0].y + T[1].y) / 2 - r.top] : [T[0].x - r.left, T[0].y - r.top];
    zoom = gest.z; ox = gest.ox; oy = gest.oy; scale = base * zoom;
    if (T.length > 1 && gest.d > 10) setZoom(gest.z * Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y) / gest.d, gest.m[0], gest.m[1]);
    ox += m[0] - gest.m[0]; oy += m[1] - gest.m[1];
    draw(); return;
  }
  if (e.pointerId !== drawId) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs) {
    const [x, y, pr] = P(ev);
    if (live?.t === 'stroke') { const l = live.pts[live.pts.length - 1]; if (Math.hypot(x - l[0], y - l[1]) > 1.2 / zoom) live.pts.push([x, y, pr]); }
    else if (live) live.b = [x, y];
    else if (drag?.erase) erase(x, y);
    else if (drag && sel) {
      const dx = x - drag.x, dy = y - drag.y, o = drag.orig;
      if (drag.resize) { const k = Math.max(0.1, (drag.b[2] + dx) / (drag.b[2] || 1)); scaleItem(sel, o, drag.b[0], drag.b[1], k); }
      else moveItem(sel, o, dx, dy);
    }
  }
  draw();
});
const end = e => {
  const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p) return;
  if (gest && p.type === 'touch') { startGesture(); return; }
  if (e.pointerId !== drawId) return;
  drawId = null;
  if (live) { if (live.t !== 'stroke' && Math.hypot(live.b[0] - live.a[0], live.b[1] - live.a[1]) < 3) live = null; else { doc.items.push(live); live = null; commit(); } }
  else if (drag) { const changed = drag.erase ? drag.hit : true; drag = null; if (changed) commit(); }
  draw();
};
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
// trackpad / mouse: wheel pans, pinch (ctrl + wheel) zooms
canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); if (e.ctrlKey) setZoom(zoom * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top); else { ox -= e.deltaX; oy -= e.deltaY; } draw(); }, { passive: false });
canvas.addEventListener('dblclick', e => { if (tool === 'move') return; resetView(); draw(); });
function erase(x, y) { const n = doc.items.length; doc.items = doc.items.filter(it => !near(it, x, y, 8 / zoom)); if (doc.items.length !== n) { drag && (drag.hit = true); draw(); } }
function moveItem(it, o, dx, dy) {
  if (it.t === 'stroke') it.pts = o.pts.map(p => [p[0] + dx, p[1] + dy, p[2]]);
  else if (it.a) { it.a = [o.a[0] + dx, o.a[1] + dy]; it.b = [o.b[0] + dx, o.b[1] + dy]; }
  else { it.x = o.x + dx; it.y = o.y + dy; }
}
function scaleItem(it, o, x0, y0, k) {
  const S = ([x, y]) => [x0 + (x - x0) * k, y0 + (y - y0) * k];
  if (it.t === 'stroke') it.pts = o.pts.map(p => [...S(p), p[2]]);
  else if (it.a) { it.a = S(o.a); it.b = S(o.b); }
  else if (it.t === 'text') { it.s = Math.max(8, o.s * k); }
  else { it.w = o.w * k; it.h = o.h * k; }
}
function textAt(x, y, init = '') {
  const r = canvas.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  const ta = el('textarea', { class: 'sk-text', rows: 1, placeholder: 'Type, then tap outside', style: `left:${r.left - sr.left + ox + x * scale}px;top:${r.top - sr.top + oy + y * scale}px;color:${color};font-size:${Math.max(12, 22 * scale)}px` });
  ta.value = init; stage.append(ta); setTimeout(() => ta.focus(), 0);
  const done = () => { const v = ta.value.trim(); ta.remove(); if (v) { doc.items.push({ t: 'text', c: color, x, y, s: 22 + width * 2, text: v }); commit(); } };
  ta.addEventListener('blur', done); ta.addEventListener('keydown', e => { if (e.key === 'Escape') { ta.value = ''; ta.blur(); } });
}

// ---------- copy from the app into the sketch ----------
function svgToDataUrl(svg) {
  const clone = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
  const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline'];
  src.forEach((n, i) => { const cs = getComputedStyle(n), d = dst[i]; if (!d.setAttribute) return; for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v && v !== 'normal') d.setAttribute(p, v); } d.removeAttribute('class'); d.style && (d.style.cssText = n.getAttribute('style')?.replace(/var\([^)]*\)/g, '') || ''); if (n.classList?.contains('draw')) { d.setAttribute('stroke-dasharray', 'none'); d.setAttribute('stroke-dashoffset', '0'); } });
  // hidden hover layers (crosshair, hit areas) stay invisible
  const vb = svg.viewBox.baseVal, w = vb && vb.width ? vb.width : svg.clientWidth, h = vb && vb.height ? vb.height : svg.clientHeight;
  clone.setAttribute('width', w); clone.setAttribute('height', h); clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone)), w, h };
}
// a free spot for new content: below what is already on the page, wrapping to the top when full
function freeY(h) { const ys = doc.items.map(it => { const b = bounds(it); return b[1] + b[3]; }); const y = ys.length ? Math.max(...ys) + 40 : 60; return y + h < PH - 20 ? y : 60; }
function place(items) {
  open(); setTool('move');
  requestAnimationFrame(() => { doc.items.push(...items); sel = items[items.length - 1]; commit(); });
}
function addSvg(svg, title) {
  const { src, w, h } = svgToDataUrl(svg); open();
  const k = Math.min(1000 / w, 560 / h), W = w * k, H = h * k, y = freeY(H + (title ? 44 : 0)), x = (PW - W) / 2;
  place([title ? { t: 'text', c: '#e8ecf2', x, y, s: 28, text: title } : null, { t: 'img', src, x, y: y + (title ? 44 : 0), w: W, h: H, title }].filter(Boolean));
}
function addText(text, mono) { open(); place([{ t: 'text', c: '#e8ecf2', x: 80, y: freeY(80), s: 30, text, mono }]); }

// buttons on every chart / diagram and on formulas
const decorate = () => {
  for (const w of $$('main .chart-wrap')) {
    if (w.querySelector(':scope > .sk-copy') || !w.querySelector('svg')) continue;
    w.append(el('button', { class: 'sk-copy', type: 'button', title: 'Copy to sketch pad', 'aria-label': 'Copy to sketch pad', text: '✎ Sketch', onclick: e => { e.stopPropagation(); addSvg(w.querySelector('svg'), w.closest('.card')?.querySelector('h2')?.textContent); } }));
  }
  for (const r of $$('main .fx-row')) {
    const f = r.querySelector('.fx-f'); if (!f || f.querySelector('.sk-fx')) continue;
    f.append(el('button', { class: 'icon-btn fx-copy sk-fx', type: 'button', title: 'Copy to sketch pad', text: '✎', onclick: () => addText(`${r.querySelector('.fx-name').textContent}\n${f.querySelector('code').textContent}`, true) }));
  }
};
let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorate, 300); }).observe($('main'), { childList: true, subtree: true });
decorate();

// header button
const hb = el('button', { class: 'icon-btn', title: 'Sketch pad', text: 'Sketch', onclick: () => { if (doc) open(); else { const L = list(); if (L.length) { open(); showList(); } else open(null); } } });
const actions = $('.topbar .actions'); if (actions) actions.insertBefore(hb, [...actions.children].find(b => b.textContent === 'Jobs') || null);
window.CMS.sketch = { open, addSvg, addText, list };
})();
