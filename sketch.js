// Sketch pad: rough sketches with finger or Apple Pencil (pressure), shapes, text, photos, and formulas, graphs or diagrams
// copied in from any page. A sketch has pages (dark or white paper); a ruler can be moved and twisted to draw along.
// Sketches are saved on this device (cms.sketch.*) and export as PNG (page) or PDF (all pages).
(() => {
const { el, store } = window.CMS;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const PW = 1400, PH = 1000; // logical paper size; the canvas scales to fit the screen
const INK = '#e8ecf2';
const COLORS = [INK, '#5aa0ff', '#fbb315', '#5fd38d', '#ff6b6b', '#c08bff'];
const ON_WHITE = { [INK]: '#1d2127', '#5aa0ff': '#1f6fd6', '#fbb315': '#d98a00', '#5fd38d': '#1e9a52', '#ff6b6b': '#d93636', '#c08bff': '#7b3fd1' };
const WIDTHS = [[2, 'Fine'], [4, 'Medium'], [8, 'Bold'], [14, 'Extra bold']];
const TOOLS = [['pen', 'Pen', '✎'], ['pencil', 'Pencil', '✏︎'], ['hl', 'Highlighter', '▬'], ['line', 'Line', '╱'], ['arrow', 'Arrow', '↗'], ['rect', 'Box', '▭'], ['ellipse', 'Circle', '◯'], ['tri', 'Triangle', '△'],
  ['dim', 'Dimension: measured length at the drawing scale', '↔'], ['text', 'Text (tap a text to edit it)', 'T'], ['laser', 'Laser pointer (fades, not saved)', '✦'], ['lasso', 'Lasso select', '➰'], ['move', 'Select, move and resize (double-tap a text to edit)', '✥'],
  ['erase', 'Stroke eraser: removes whole strokes', '⌫'], ['pxerase', 'Pixel eraser: rubs out just what it touches', '◍']];
const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'tri', 'dim'];
const PAPERS = [['grid', 'Grid'], ['dots', 'Dots'], ['lines', 'Lined'], ['iso', 'Isometric'], ['none', 'Plain']];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const list = () => store.get('sketch.list', []), saveList = l => store.set('sketch.list', l);
const clone = o => JSON.parse(JSON.stringify(o));

let doc = null, pg = 0, tool = 'pen', color = INK, width = 4, dash = false, filled = false, snapGrid = store.get('sketch.snap', false), hover = null, laser = [];
let undo = [], redo = [], sel = [], dirty = false;
const imgCache = new Map();
const page = () => doc?.pages[pg], items = () => page().items, white = (p = page()) => p?.bg === 'white';
const ink = (c, p) => (white(p) && ON_WHITE[c]) || c;

// ---------- ruler: centre (x, y) and angle a on the paper; fingers move and twist it, the pen draws along its edges ----------
const RL = 1100, RW = 96;
const ruler = Object.assign({ on: false, x: PW / 2, y: PH / 2, a: 0 }, store.get('sketch.ruler', {}));
const saveRuler = () => store.set('sketch.ruler', ruler);
const toR = (x, y) => { const dx = x - ruler.x, dy = y - ruler.y, c = Math.cos(ruler.a), s = Math.sin(ruler.a); return [dx * c + dy * s, -dx * s + dy * c]; };
const fromR = (u, v) => { const c = Math.cos(ruler.a), s = Math.sin(ruler.a); return [ruler.x + u * c - v * s, ruler.y + u * s + v * c]; };
const knob = () => [RL / 2 - 52, 0];
function rulerHit(x, y) { if (!ruler.on) return null; const [u, v] = toR(x, y), [ku, kv] = knob(); if (Math.hypot(u - ku, v - kv) < 30 / zoom + 8) return 'knob'; return Math.abs(u) < RL / 2 && Math.abs(v) < RW / 2 ? 'body' : null; }
function rulerSnap(x, y, pen) { // which edge a stroke starting here should follow: +1 / -1 or null
  if (!ruler.on) return null; const [u, v] = toR(x, y); if (Math.abs(u) > RL / 2 + 20) return null;
  if (Math.abs(v) < RW / 2 + 34 && (pen || Math.abs(v) > RW / 2)) return Math.sign(v) || 1; return null;
}
const onEdge = (x, y, s, w) => { const [u] = toR(x, y); return fromR(u, s * (RW / 2 + w / 2 + 1)); };
function snapAngle(a) { const d = a * 180 / Math.PI, n = Math.round(d / 15) * 15; return Math.abs(d - n) < 2 ? n * Math.PI / 180 : a; }

// ---------- dialog ----------
const canvas = el('canvas', { class: 'sk-canvas', 'aria-label': 'Sketch area' });
const ctx = canvas.getContext('2d');
const selBar = el('div', { class: 'sk-selbar', hidden: true });
const pageLab = el('span', { class: 'sk-page-lab' });
const btn = (t, title, f, cls = '') => el('button', { class: 'sk-btn ' + cls, type: 'button', title, 'aria-label': title, text: t, onclick: f });
const prevB = btn('‹', 'Previous page', () => goPage(pg - 1)), nextB = btn('›', 'Next page', () => goPage(pg + 1));
const delPageB = btn('🗑', 'Delete this page', () => { if (doc.pages.length < 2) return; if (page().items.length && !confirm(`Delete page ${pg + 1}?`)) return; doc.pages.splice(pg, 1); pg = Math.min(pg, doc.pages.length - 1); sel = []; commit(); syncPage(); });
const pageBar = el('div', { class: 'sk-pages' }, prevB, pageLab, nextB, btn('＋', 'Add a page after this one', () => addPage()), btn('⧉', 'Duplicate this page', () => addPage(true)), delPageB);
const stage = el('div', { class: 'sk-stage no-swipe' }, canvas, selBar, pageBar);
const nameIn = el('input', { type: 'text', class: 'sk-name', placeholder: 'Sketch name', 'aria-label': 'Sketch name' });
const toolBtns = TOOLS.map(([k, n, ic]) => el('button', { class: 'sk-tool', type: 'button', title: n, 'aria-label': n, 'aria-pressed': String(k === tool), text: ic, onclick: () => setTool(k) }));
const pick = el('input', { type: 'color', class: 'sk-pick', title: 'Any colour', 'aria-label': 'Any colour', value: '#ff8800' });
const colorBtns = COLORS.map(c => el('button', { class: 'sk-color', type: 'button', title: 'Colour', 'data-c': c, 'aria-pressed': String(c === color), onclick: () => setColor(c) }));
pick.addEventListener('input', () => setColor(pick.value));
function setColor(c) { color = c; colorBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === c))); pick.classList.toggle('on', !COLORS.includes(c)); const ch = sel.filter(it => it.t !== 'img'); if (ch.length) { ch.forEach(it => it.c = c); commit(); } }
const widthBtns = WIDTHS.map(([w, n]) => el('button', { class: 'sk-width', type: 'button', title: n, 'aria-label': n, 'aria-pressed': String(w === width), onclick: () => { width = w; widthBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(WIDTHS[i][0] === w))); if (sel.length) { sel.forEach(it => { if ('w' in it && it.t !== 'img' && it.t !== 'text') it.w = it.hl ? w * 4 : w; }); commit(); } } }, el('i', { style: `height:${Math.min(w, 10)}px` })));
const dashB = btn('┄', 'Dashed lines and shapes', () => { dash = !dash; dashB.setAttribute('aria-pressed', String(dash)); if (sel.length) { sel.forEach(it => { if (it.a) it.dash = dash; }); commit(); } }, 'sk-dash');
dashB.setAttribute('aria-pressed', 'false');
const fillB = btn('◼', 'Filled boxes, circles and triangles', () => { filled = !filled; fillB.setAttribute('aria-pressed', String(filled)); if (sel.length) { sel.forEach(it => { if (['rect', 'ellipse', 'tri'].includes(it.t)) it.fill = filled || undefined; }); commit(); } }, 'sk-dash');
fillB.setAttribute('aria-pressed', 'false');
const snapB = btn('⌗', 'Snap shapes, lines and text to the grid', () => { snapGrid = !snapGrid; store.set('sketch.snap', snapGrid); snapB.setAttribute('aria-pressed', String(snapGrid)); }, 'sk-dash');
snapB.setAttribute('aria-pressed', String(snapGrid));
const scaleB = btn('', 'Drawing scale for dimensions: how much one grid square is', () => {
  const v = prompt('One grid square equals how many millimetres?', String(doc.scale || 10)); if (v == null) return; const n = parseFloat(v.replace(',', '.'));
  if (!(n > 0) || !Number.isFinite(n)) { alert('Enter a number of millimetres above 0.'); return; } doc.scale = n; scaleLab(); commit();
}, 'sk-scale');
function scaleLab() { scaleB.textContent = `□ = ${fmtLen(doc?.scale || 10)}`; }
function fmtLen(mm) { return mm >= 1000 ? `${+(mm / 1000).toPrecision(4)} m` : mm >= 100 ? `${Math.round(mm)} mm` : `${+mm.toPrecision(3)} mm`; }
const rulerB = btn('📏', 'Ruler: drag to move, twist with two fingers or the ⟳ knob', () => { ruler.on = !ruler.on; if (ruler.on && !rulerVisible()) Object.assign(ruler, { x: (cw / 2 - ox) / scale, y: (ch / 2 - oy) / scale }); saveRuler(); rulerB.setAttribute('aria-pressed', String(ruler.on)); draw(); }, 'sk-ruler');
rulerB.setAttribute('aria-pressed', String(ruler.on));
const paperSel = el('select', { class: 'sk-sel', 'aria-label': 'Paper' }, ...PAPERS.map(([v, t]) => el('option', { value: v, text: t })));
paperSel.addEventListener('change', () => { page().paper = paperSel.value; store.set('sketch.grid', paperSel.value); commit(); });
const bgSel = el('select', { class: 'sk-sel', 'aria-label': 'Paper colour' }, el('option', { value: 'dark', text: 'Dark paper' }), el('option', { value: 'white', text: 'White paper' }));
bgSel.addEventListener('change', () => { page().bg = bgSel.value; store.set('sketch.bg', bgSel.value); swatches(); commit(); });
const photoIn = el('input', { type: 'file', accept: 'image/*', hidden: true });
photoIn.addEventListener('change', () => { const f = photoIn.files[0]; photoIn.value = ''; if (f) addPhoto(f); });
const photoB = btn('🖼', 'Insert a photo or picture', () => photoIn.click());
const zoomB = btn('100%', 'Fit the page to the screen', () => { resetView(); draw(); }, 'sk-zoom');
let fingerPans = store.get('sketch.finger', false);
const fingerB = btn('', 'What one finger does', () => setFinger(!fingerPans), 'sk-finger');
function setFinger(v) { fingerPans = v; store.set('sketch.finger', v); fingerB.textContent = v ? '✋ Finger pans' : '☝︎ Finger draws'; fingerB.setAttribute('aria-pressed', String(v)); }
setFinger(fingerPans);
swatches();
const undoB = btn('↶', 'Undo', () => step(undo, redo)), redoB = btn('↷', 'Redo', () => step(redo, undo));
const exportSel = el('select', { class: 'sk-sel sk-export', 'aria-label': 'Export' }, el('option', { value: '', text: 'Export', selected: true }), el('option', { value: 'png', text: 'This page as PNG' }), el('option', { value: 'pdf', text: 'All pages as PDF' }));
exportSel.addEventListener('change', () => { const v = exportSel.value; exportSel.value = ''; if (v === 'png') exportPng(); if (v === 'pdf') exportPdf(); });
const dlg = el('dialog', { id: 'sketchpad', class: 'sk-dialog' },
  el('div', { class: 'sk-top' },
    btn('‹ Sketches', 'All sketches', () => showList(), 'sk-back'), nameIn,
    el('div', { class: 'sk-spacer' }),
    undoB, redoB, btn('Clear', 'Clear this page', () => { if (items().length && confirm('Clear this page?')) { page().items = []; sel = []; commit(); } }),
    exportSel, btn('Done', 'Save and close', () => close(), 'primary')),
  el('div', { class: 'sk-main' },
    el('div', { class: 'sk-bar no-swipe' }, el('div', { class: 'sk-group sk-tools' }, ...toolBtns), rulerB, el('div', { class: 'sk-group' }, ...colorBtns, pick), el('div', { class: 'sk-group' }, ...widthBtns), dashB, fillB, snapB, scaleB, paperSel, bgSel, photoB, zoomB, fingerB, photoIn),
    stage),
  el('div', { class: 'sk-list', hidden: true }));
document.body.append(dlg);
dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
nameIn.addEventListener('input', () => { doc.name = nameIn.value; dirty = true; persist(); });
dlg.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { e.preventDefault(); deleteSel(); }
  else if (mod && e.key.toLowerCase() === 'd' && sel.length) { e.preventDefault(); duplicateSel(); }
});

function setTool(k) { tool = k; hover = null; toolBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(TOOLS[i][0] === k))); if (k !== 'move' && k !== 'lasso') sel = []; selUi(); draw(); stage.dataset.tool = k; }
function swatches() { colorBtns.forEach(b => b.style.setProperty('--c', ink(b.dataset.c))); }
const newPage = (from) => ({ items: [], paper: from?.paper || store.get('sketch.grid', 'grid'), bg: from?.bg || store.get('sketch.bg', 'dark') });
function newDoc() { return { id: uid(), name: `Sketch ${new Date().toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}`, at: Date.now(), pages: [newPage()] }; }
function migrate(d) { if (!d.pages) { d.pages = [{ items: d.items || [], paper: store.get('sketch.grid', 'grid'), bg: 'dark' }]; delete d.items; } return d; }
function load(id) { doc = migrate(id ? clone(list().find(s => s.id === id) || newDoc()) : newDoc()); pg = 0; undo = []; redo = []; sel = []; nameIn.value = doc.name; buttons(); syncPage(); scaleLab(); }
const hasContent = () => doc.pages.length > 1 || doc.pages.some(p => p.items.length);
function persist() {
  if (!doc) return; doc.at = Date.now(); doc.thumb = thumb();
  const l = list().filter(s => s.id !== doc.id); if (hasContent() || l.length !== list().length) l.unshift(doc);
  try { saveList(l); } catch (e) { alert('Storage is full: delete some sketches or pages, or export them as PDF.'); }
}
let snapshot = '[]';
const snap = () => JSON.stringify(doc.pages);
function commit() { undo.push(snapshot); snapshot = snap(); redo = []; if (undo.length > 60) undo.shift(); dirty = true; buttons(); syncPage(); draw(); persist(); }
function step(from, to) { if (!from.length) return; to.push(snap()); doc.pages = JSON.parse(from.pop()); snapshot = snap(); pg = Math.min(pg, doc.pages.length - 1); sel = []; selUi(); buttons(); syncPage(); draw(); persist(); }
function buttons() { undoB.disabled = !undo.length; redoB.disabled = !redo.length; }

// ---------- pages ----------
function syncPage() {
  if (!doc) return; const p = page();
  pageLab.textContent = `${pg + 1} / ${doc.pages.length}`; prevB.disabled = pg === 0; nextB.disabled = pg === doc.pages.length - 1; delPageB.disabled = doc.pages.length < 2;
  paperSel.value = p.paper || 'grid'; bgSel.value = p.bg || 'dark'; swatches(); stage.classList.toggle('white', white());
}
function goPage(i) { if (i < 0 || i >= doc.pages.length) return; pg = i; sel = []; selUi(); syncPage(); resetView(); draw(); }
function addPage(copy) { doc.pages.splice(pg + 1, 0, copy ? clone(page()) : newPage(page())); pg++; sel = []; selUi(); commit(); resetView(); draw(); }

function open(id) {
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.sk-list').hidden = true; stage.hidden = false; dlg.classList.remove('listing');
  if (id !== undefined || !doc) load(id); snapshot = snap(); syncPage();
  zoom = 1; requestAnimationFrame(fit);
}
function close() { persist(); dlg.close(); }

// ---------- list of sketches ----------
function showList() {
  persist();
  const box = dlg.querySelector('.sk-list'), L = list().map(migrate);
  box.replaceChildren(el('div', { class: 'sk-list-head' }, el('h3', { text: 'Sketches' }), btn('+ New sketch', 'Start a new sketch', () => open(null), 'primary')),
    L.length ? el('div', { class: 'sk-grid' }, L.map(s => el('div', { class: 'sk-card' },
      el('button', { class: 'sk-thumb', type: 'button', title: 'Open', onclick: () => open(s.id) }, s.thumb ? el('img', { src: s.thumb, alt: '' }) : el('span', { text: 'Empty' })),
      el('div', { class: 'sk-card-meta' }, el('b', { text: s.name }), el('span', { class: 'meta', text: `${s.pages.length} page${s.pages.length > 1 ? 's' : ''} · ${new Date(s.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` })),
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
const rulerVisible = () => { const sx = ox + ruler.x * scale, sy = oy + ruler.y * scale; return sx > 0 && sx < cw && sy > 0 && sy < ch; };
function fit() {
  const r = { width: stage.clientWidth, height: stage.clientHeight }, dpr = devicePixelRatio || 1, first = !cw; // client size ignores the opening scale animation
  const old = { base, cw, ch }; cw = r.width; ch = r.height; base = Math.min(cw / PW, (ch - 44) / PH) * 0.97;
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  if (first || zoom === 1) resetView(); else { const k = base / old.base; ox = (ox - old.cw / 2) * k + cw / 2; oy = (oy - old.ch / 2) * k + ch / 2; scale = base * zoom; }
  draw();
}
new ResizeObserver(() => { if (dlg.open && !stage.hidden) fit(); }).observe(stage);
const Pxy = (cx, cy) => { const r = canvas.getBoundingClientRect(); return [(cx - r.left - ox) / scale, (cy - r.top - oy) / scale]; };
const P = e => [...Pxy(e.clientX, e.clientY), e.pressure && e.pointerType === 'pen' ? e.pressure : 0.5];

function paper(c, w, h, p = page()) {
  const wt = white(p), g = 40;
  c.fillStyle = wt ? '#ffffff' : '#14171c'; c.fillRect(0, 0, w, h);
  c.strokeStyle = wt ? 'rgba(20,40,80,.10)' : 'rgba(255,255,255,.07)'; c.fillStyle = wt ? 'rgba(20,40,80,.28)' : 'rgba(255,255,255,.16)'; c.lineWidth = 1;
  const grid = p?.paper || 'grid';
  if (grid === 'grid') { c.beginPath(); for (let x = g; x < w; x += g) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = g; y < h; y += g) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); c.strokeStyle = wt ? 'rgba(20,40,80,.18)' : 'rgba(255,255,255,.12)'; c.beginPath(); for (let x = g * 5; x < w; x += g * 5) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = g * 5; y < h; y += g * 5) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }
  else if (grid === 'dots') { for (let x = g; x < w; x += g) for (let y = g; y < h; y += g) c.fillRect(x - 1, y - 1, 2, 2); }
  else if (grid === 'lines') { c.strokeStyle = wt ? 'rgba(40,90,200,.22)' : 'rgba(120,170,255,.16)'; c.beginPath(); for (let y = g * 2; y < h; y += g) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); c.strokeStyle = wt ? 'rgba(220,60,60,.35)' : 'rgba(255,107,107,.3)'; c.beginPath(); c.moveTo(120, 0); c.lineTo(120, h); c.stroke(); }
  else if (grid === 'iso') { c.beginPath(); const t = Math.tan(Math.PI / 6); for (let x = -h / t; x < w; x += g / t * 0.866) { c.moveTo(x, 0); c.lineTo(x + h / t, h); c.moveTo(x, h); c.lineTo(x + h / t, 0); } for (let x = 0; x < w; x += g / t * 0.866) { c.moveTo(x, 0); c.lineTo(x, h); } c.stroke(); }
}
const triPts = it => { const [x, y, w, h] = box(it); return [[x + w / 2, y], [x + w, y + h], [x, y + h]]; };
function drawItem(c, it, p = page(), plain) {
  if (it.cut?.length && !plain) return drawCut(c, it, p);
  const wt = white(p);
  c.save(); c.strokeStyle = c.fillStyle = ink(it.c || INK, p); c.lineCap = 'round'; c.lineJoin = 'round';
  if (it.hl && plain !== 'opaque') { c.globalAlpha = wt ? 0.38 : 0.32; c.globalCompositeOperation = wt ? 'multiply' : 'lighter'; }
  if (it.dash) c.setLineDash([it.w * 3 + 4, it.w * 2.5 + 4]);
  if (it.t === 'stroke') {
    const pts = it.pts;
    if (it.pencil) c.globalAlpha = 0.85;
    if (pts.length === 1) { c.beginPath(); c.arc(pts[0][0], pts[0][1], it.w * (0.5 + pts[0][2]) / 2, 0, 7); c.fill(); }
    if (it.hl) { c.lineWidth = it.w; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const m = [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2]; c.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], m[0], m[1]); } c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); c.stroke(); }
    else for (let i = 1; i < pts.length; i++) { c.lineWidth = it.pencil ? it.w * (0.35 + 0.5 * (pts[i - 1][2] + pts[i][2]) / 2) : it.w * (0.45 + (pts[i - 1][2] + pts[i][2]) / 2); c.beginPath(); const a = i > 1 ? [(pts[i - 2][0] + pts[i - 1][0]) / 2, (pts[i - 2][1] + pts[i - 1][1]) / 2] : pts[0], b = [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2]; c.moveTo(a[0], a[1]); c.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], i === pts.length - 1 ? pts[i][0] : b[0], i === pts.length - 1 ? pts[i][1] : b[1]); c.stroke(); }
  } else if (it.t === 'line' || it.t === 'arrow') {
    c.lineWidth = it.w; c.beginPath(); c.moveTo(...it.a); c.lineTo(...it.b); c.stroke();
    if (it.t === 'arrow') { c.setLineDash([]); const an = Math.atan2(it.b[1] - it.a[1], it.b[0] - it.a[0]), L = 10 + it.w * 2.5; c.beginPath(); c.moveTo(...it.b); c.lineTo(it.b[0] - L * Math.cos(an - 0.45), it.b[1] - L * Math.sin(an - 0.45)); c.lineTo(it.b[0] - L * Math.cos(an + 0.45), it.b[1] - L * Math.sin(an + 0.45)); c.closePath(); c.fill(); }
  } else if (it.t === 'rect' || it.t === 'ellipse' || it.t === 'tri') {
    c.lineWidth = it.w; const [x, y, w, h] = box(it); c.beginPath();
    if (it.t === 'rect') c.roundRect ? c.roundRect(x, y, w, h, 6) : c.rect(x, y, w, h);
    else if (it.t === 'ellipse') c.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 7);
    else { const q = triPts(it); c.moveTo(...q[0]); c.lineTo(...q[1]); c.lineTo(...q[2]); c.closePath(); }
    if (it.fill) { c.save(); c.globalAlpha *= 0.28; c.fill(); c.restore(); } c.stroke();
  }
  else if (it.t === 'dim') drawDim(c, it, p);
  else if (it.t === 'text') { if (it.hidden) { c.restore(); return; } c.font = `${it.mono ? '500' : '600'} ${it.s}px ${it.mono ? 'ui-monospace, Menlo, monospace' : '-apple-system, system-ui, sans-serif'}`; c.textBaseline = 'top'; it.text.split('\n').forEach((ln, i) => c.fillText(ln, it.x, it.y + i * it.s * 1.25)); }
  else if (it.t === 'img') {
    // graphs and diagrams copied from the app are drawn for a dark background: give them a dark card on white paper
    if (wt && (it.dark || String(it.src).startsWith('data:image/svg'))) { c.fillStyle = '#14171c'; c.beginPath(); c.roundRect ? c.roundRect(it.x - 10, it.y - 10, it.w + 20, it.h + 20, 12) : c.rect(it.x - 10, it.y - 10, it.w + 20, it.h + 20); c.fill(); }
    const im = image(it.src); if (im.complete && im.naturalWidth) c.drawImage(im, it.x, it.y, it.w, it.h); else im.onload = () => draw();
  }
  c.restore();
}
// an item with pixel-eraser marks: drawn on a scratch layer, the marks punched out, then laid on the page
let scratch = null;
function drawCut(c, it, p) {
  const cv = c.canvas; if (!scratch) scratch = document.createElement('canvas');
  if (scratch.width !== cv.width || scratch.height !== cv.height) { scratch.width = cv.width; scratch.height = cv.height; }
  const s = scratch.getContext('2d'); s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, scratch.width, scratch.height); s.setTransform(c.getTransform());
  drawItem(s, it, p, 'opaque');
  s.globalCompositeOperation = 'destination-out'; s.fillStyle = '#000'; s.beginPath(); for (const [x, y, r] of it.cut) { s.moveTo(x + r, y); s.arc(x, y, r, 0, 7); } s.fill(); s.globalCompositeOperation = 'source-over';
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (it.hl) { const wt = white(p); c.globalAlpha = wt ? 0.38 : 0.32; c.globalCompositeOperation = wt ? 'multiply' : 'lighter'; }
  c.drawImage(scratch, 0, 0); c.restore();
}
// dimension: arrows at both ends and the length at the drawing scale, kept upright
function drawDim(c, it, p) {
  const [ax, ay] = it.a, [bx, by] = it.b, L = Math.hypot(bx - ax, by - ay), an = Math.atan2(by - ay, bx - ax), h = 8 + it.w * 2.2;
  c.lineWidth = Math.max(1.2, it.w * 0.6); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
  for (const [x, y, d] of [[ax, ay, an], [bx, by, an + Math.PI]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + h * Math.cos(d - 0.4), y + h * Math.sin(d - 0.4)); c.lineTo(x + h * Math.cos(d + 0.4), y + h * Math.sin(d + 0.4)); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x - 12 * Math.sin(an), y + 12 * Math.cos(an)); c.lineTo(x + 12 * Math.sin(an), y - 12 * Math.cos(an)); c.stroke(); }
  const txt = fmtLen(L / 40 * (doc?.scale || 10)), fs = 15 + it.w * 1.5;
  c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.rotate(Math.cos(an) < 0 ? an + Math.PI : an);
  c.font = `700 ${fs}px -apple-system, system-ui, sans-serif`; const tw = c.measureText(txt).width;
  c.fillStyle = white(p) ? '#ffffff' : '#14171c'; c.fillRect(-tw / 2 - 6, -fs - 8, tw + 12, fs + 6);
  c.fillStyle = ink(it.c || INK, p); c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(txt, 0, -5); c.restore();
}
function image(src) { let im = imgCache.get(src); if (!im) { im = new Image(); im.src = src; imgCache.set(src, im); } return im; }
const box = it => it.a ? [Math.min(it.a[0], it.b[0]), Math.min(it.a[1], it.b[1]), Math.abs(it.b[0] - it.a[0]), Math.abs(it.b[1] - it.a[1])] : null;
function bounds(it) {
  if (it.t === 'stroke') { const xs = it.pts.map(p => p[0]), ys = it.pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
  if (it.t === 'text') { ctx.save(); ctx.font = `600 ${it.s}px system-ui`; const lines = it.text.split('\n'), w = Math.max(...lines.map(l => ctx.measureText(l).width)); ctx.restore(); return [it.x, it.y, w * (it.mono ? 1.08 : 1), lines.length * it.s * 1.25]; }
  if (it.t === 'img') return [it.x, it.y, it.w, it.h];
  return box(it);
}
function groupBounds(L = sel) { if (!L.length) return null; const B = L.map(bounds), x0 = Math.min(...B.map(b => b[0])), y0 = Math.min(...B.map(b => b[1])), x1 = Math.max(...B.map(b => b[0] + b[2])), y1 = Math.max(...B.map(b => b[1] + b[3])); return [x0, y0, x1 - x0, y1 - y0]; }
function drawRuler(c) {
  const wt = white(), s = Math.sin(ruler.a);
  c.save(); c.translate(ruler.x, ruler.y); c.rotate(ruler.a);
  c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14; c.fillStyle = wt ? 'rgba(225,232,242,.82)' : 'rgba(58,68,86,.78)';
  c.beginPath(); c.roundRect ? c.roundRect(-RL / 2, -RW / 2, RL, RW, 10) : c.rect(-RL / 2, -RW / 2, RL, RW); c.fill(); c.shadowBlur = 0;
  c.strokeStyle = wt ? 'rgba(30,40,60,.55)' : 'rgba(220,230,245,.6)'; c.lineWidth = 1.2; c.stroke();
  // ticks every 8 units, long ticks every 40 (one grid square) numbered, on both edges
  c.beginPath(); for (let u = -RL / 2 + 30, i = 0; u <= RL / 2 - 30; u += 8, i++) { const L = i % 5 === 0 ? 18 : 8; c.moveTo(u, -RW / 2); c.lineTo(u, -RW / 2 + L); c.moveTo(u, RW / 2); c.lineTo(u, RW / 2 - L); } c.stroke();
  c.fillStyle = wt ? '#2a3240' : '#dfe7f2'; c.font = '600 12px -apple-system, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
  for (let u = -RL / 2 + 30, n = 0; u <= RL / 2 - 30; u += 40, n++) if (Math.abs(u - knob()[0]) > 30) c.fillText(String(n), u, -RW / 2 + 20);
  // angle readout, kept upright
  const deg = ((Math.round(-ruler.a * 180 / Math.PI) % 360) + 540) % 360 - 180, up = Math.cos(ruler.a) < 0;
  c.save(); if (up) c.rotate(Math.PI); c.font = '700 20px -apple-system, system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = wt ? '#1d2127' : '#fff'; c.fillText(`${Math.abs(deg) === 180 ? 180 : deg}°`, 0, 8); c.restore();
  const [ku, kv] = knob(); c.fillStyle = wt ? 'rgba(31,111,214,.9)' : 'rgba(90,160,255,.9)'; c.beginPath(); c.arc(ku, kv, 22, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '700 22px system-ui'; c.textBaseline = 'middle'; c.fillText('⟳', ku, kv + 1);
  c.restore();
}
function renderPage(c, p) { paper(c, PW, PH, p); for (const it of p.items) drawItem(c, it, p); }
function draw(c = ctx) {
  if (!doc) return;
  const dpr = devicePixelRatio || 1;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0d0f13'; c.fillRect(0, 0, cw, ch); c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24; c.fillStyle = white() ? '#fff' : '#14171c'; c.fillRect(ox, oy, PW * scale, PH * scale); c.restore();
  c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  c.save(); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); paper(c, PW, PH);
  for (const it of items()) drawItem(c, it);
  if (live && live.t !== 'lasso') drawItem(c, live);
  c.restore();
  if (live?.t === 'lasso') { c.save(); c.strokeStyle = '#5aa0ff'; c.lineWidth = 1.5 / zoom; c.setLineDash([6 / zoom, 5 / zoom]); c.fillStyle = 'rgba(90,160,255,.08)'; c.beginPath(); live.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  if (laser.length) { const now = performance.now(); c.save(); c.lineCap = c.lineJoin = 'round'; c.shadowColor = '#ff3b3b'; c.shadowBlur = 16;
    for (let i = 1; i < laser.length; i++) { const a = Math.max(0, 1 - (now - laser[i][2]) / 900); if (!a) continue; c.globalAlpha = a; c.strokeStyle = '#ff4d4d'; c.lineWidth = 6 / zoom + 4; c.beginPath(); c.moveTo(laser[i - 1][0], laser[i - 1][1]); c.lineTo(laser[i][0], laser[i][1]); c.stroke(); }
    c.restore(); }
  if (ruler.on) drawRuler(c);
  if (hover && (tool === 'pxerase' || tool === 'erase')) { c.save(); c.strokeStyle = white() ? 'rgba(20,30,50,.7)' : 'rgba(255,255,255,.8)'; c.lineWidth = 1.2 / zoom; c.setLineDash([4 / zoom, 3 / zoom]); c.beginPath(); c.arc(hover[0], hover[1], tool === 'pxerase' ? eraseR() : 8 / zoom, 0, 7); c.stroke(); c.restore(); }
  if (sel.length) { const [x, y, w, h] = groupBounds(); c.save(); c.strokeStyle = '#5aa0ff'; c.setLineDash([6, 4]); c.lineWidth = 1.5; c.strokeRect(x - 6, y - 6, w + 12, h + 12); c.setLineDash([]); c.fillStyle = '#5aa0ff'; c.beginPath(); c.arc(x + w + 6, y + h + 6, 9, 0, 7); c.fill(); c.restore(); }
}
function thumb() { const t = el('canvas', { width: 280, height: 200 }), c = t.getContext('2d'); c.scale(280 / PW, 200 / PH); renderPage(c, doc.pages[0]); return t.toDataURL('image/jpeg', 0.7); }
const fileName = ext => `${(doc.name || 'sketch').replace(/[^\w-]+/g, '_')}${ext}`;
function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function exportPng() {
  const out = el('canvas', { width: PW * 2, height: PH * 2 }), c = out.getContext('2d'); c.scale(2, 2); renderPage(c, page());
  out.toBlob(b => download(b, fileName(doc.pages.length > 1 ? `_p${pg + 1}.png` : '.png')));
}
// all pages as a PDF: each page a JPEG image on an 840 × 600 pt page (the paper's 7:5 shape)
async function exportPdf() {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, head, stream) => { offs[n] = len; put(`${n} 0 obj\n${head}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  const imgs = await Promise.all(doc.pages.map(p => new Promise(res => { const cv = el('canvas', { width: PW * 1.5, height: PH * 1.5 }), c = cv.getContext('2d'); c.scale(1.5, 1.5); renderPage(c, p); cv.toBlob(b => b.arrayBuffer().then(a => res(new Uint8Array(a))), 'image/jpeg', 0.88); })));
  const n = doc.pages.length, kids = doc.pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  imgs.forEach((jpg, i) => {
    const pn = 3 + 3 * i, content = enc.encode('q 840 0 0 600 0 0 cm /Im0 Do Q');
    obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 840 600] /Resources << /XObject << /Im0 ${pn + 2} 0 R >> >> /Contents ${pn + 1} 0 R >>`);
    obj(pn + 1, `<< /Length ${content.length} >>`, content);
    obj(pn + 2, `<< /Type /XObject /Subtype /Image /Width ${PW * 1.5} /Height ${PH * 1.5} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  });
  const xref = len, N = 3 + 3 * n;
  put(`xref\n0 ${N}\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${N} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  download(new Blob(parts, { type: 'application/pdf' }), fileName('.pdf'));
}

// ---------- selection ----------
function selUi() {
  selBar.hidden = !sel.length;
  if (sel.length) selBar.replaceChildren(el('span', { class: 'meta', text: sel.length > 1 ? `${sel.length} selected` : 'Selected' }), btn('Duplicate', 'Duplicate', duplicateSel), btn('To front', 'Bring to front', () => { const p = page(); p.items = [...p.items.filter(i => !sel.includes(i)), ...sel]; commit(); }), btn('Delete', 'Delete', deleteSel), btn('✕', 'Clear selection', () => { sel = []; selUi(); draw(); }));
}
function deleteSel() { page().items = items().filter(i => !sel.includes(i)); sel = []; selUi(); commit(); }
function duplicateSel() { const copies = sel.map(it => { const c = clone(it); moveItem(c, clone(it), 30, 30); return c; }); items().push(...copies); sel = copies; selUi(); commit(); }
const inPoly = (x, y, poly) => { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; };
function lassoPick(poly) {
  return items().filter(it => { if (it.t === 'stroke') return it.pts.filter(q => inPoly(q[0], q[1], poly)).length > it.pts.length / 2; const [x, y, w, h] = bounds(it); return inPoly(x + w / 2, y + h / 2, poly); });
}

// ---------- pointer input ----------
let live = null, drag = null, drawId = null, gest = null, rg = null, holdT = 0, holdAt = null;
const pts = new Map(); // active pointers: id → {x, y, type}
const near = (it, x, y, r) => { if (it.t === 'stroke') return it.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < r + it.w); const [bx, by, bw, bh] = bounds(it); return x > bx - r && x < bx + bw + r && y > by - r && y < by + bh + r; };
const touches = () => [...pts.values()].filter(p => p.type === 'touch');
function startGesture() { // one finger pans; two fingers pan and pinch-zoom
  const T = touches(), r = canvas.getBoundingClientRect(); if (!T.length) { gest = null; return; }
  const m = T.length > 1 ? [(T[0].x + T[1].x) / 2 - r.left, (T[0].y + T[1].y) / 2 - r.top] : [T[0].x - r.left, T[0].y - r.top];
  gest = { n: Math.min(2, T.length), m, d: T.length > 1 ? Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y) : 0, z: zoom, ox, oy };
}
function rulerStart(ids, knobbed) { rg = { ids, knob: knobbed, r0: { x: ruler.x, y: ruler.y, a: ruler.a }, p0: ids.map(id => Pxy(pts.get(id).x, pts.get(id).y)) }; }
function rulerMove() {
  const p = rg.ids.map(id => Pxy(pts.get(id).x, pts.get(id).y)), { r0, p0 } = rg;
  if (p.length > 1) { // twist and move with two fingers
    const d = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) - Math.atan2(p0[1][1] - p0[0][1], p0[1][0] - p0[0][0]);
    const m0 = [(p0[0][0] + p0[1][0]) / 2, (p0[0][1] + p0[1][1]) / 2], m1 = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], vx = r0.x - m0[0], vy = r0.y - m0[1];
    ruler.x = m1[0] + vx * Math.cos(d) - vy * Math.sin(d); ruler.y = m1[1] + vx * Math.sin(d) + vy * Math.cos(d); ruler.a = snapAngle(r0.a + d);
  } else if (rg.knob) ruler.a = snapAngle(r0.a + Math.atan2(p[0][1] - r0.y, p[0][0] - r0.x) - Math.atan2(p0[0][1] - r0.y, p0[0][0] - r0.x));
  else { ruler.x = r0.x + p[0][0] - p0[0][0]; ruler.y = r0.y + p[0][1] - p0[0][1]; }
  draw();
}
function cancelLive() { // a second finger turns a stroke that just started into a gesture
  live = null; clearTimeout(holdT);
  if (drag) { if (drag.orig) sel.forEach((it, i) => Object.assign(it, drag.orig[i])); drag = null; }
  drawId = null;
}
// hold the pen still at the end of a stroke to turn it into a straight line
function straighten() {
  if (!live || live.t !== 'stroke' || live.snap || drawId == null) return;
  const q = live.pts, len = q.reduce((s, p, i) => i ? s + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0, 0);
  if (len < 40) return;
  const shape = recognise(q, len); if (shape) { live = { ...shape, c: live.c, w: live.hl ? live.w : Math.round(live.w * 1.1), hl: live.hl, dash: dash || undefined, fill: filled || undefined, fixed: true }; draw(); return; }
  live = { t: 'line', c: live.c, w: live.hl ? live.w : Math.round(live.w * 1.1), hl: live.hl, dash, a: [q[0][0], q[0][1]], b: [q[q.length - 1][0], q[q.length - 1][1]], straight: true }; draw();
}
// a closed loop held at the end becomes a circle/ellipse or a box, whichever it is closer to
function recognise(q, len) {
  const [s0, s1] = [q[0], q[q.length - 1]]; if (len < 120 || Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) > 0.22 * len) return null;
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1;
  if (rx < 15 || ry < 15) return null;
  let eE = 0, eR = 0; for (const [x, y] of q) { const nx = (x - cx) / rx, ny = (y - cy) / ry; eE += Math.abs(Math.hypot(nx, ny) - 1); eR += Math.min(Math.abs(Math.abs(nx) - 1), Math.abs(Math.abs(ny) - 1)); }
  eE /= q.length; eR /= q.length; if (Math.min(eE, eR) > 0.2) return null;
  return { t: eR < eE * 0.8 ? 'rect' : 'ellipse', a: [x0, y0], b: [x1, y1] };
}
const gridPt = q => snapGrid ? [Math.round(q[0] / 20) * 20, Math.round(q[1] / 20) * 20] : q;
let lastTap = null;
const textHit = (x, y) => [...items()].reverse().find(it => it.t === 'text' && near(it, x, y, 6 / zoom));
function editText(it) { textAt(it.x, it.y, it.text, it); }
const eraseR = () => width * 2.5 + 4;
// pixel eraser: strokes are cut into pieces; other things (shapes, text, pictures) keep a mask of rubbed-out spots
function pxErase(x0, y0, x1, y1) {
  const r = eraseR(), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r / 2))), spots = [];
  for (let i = 0; i <= n; i++) spots.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
  const hitBox = it => { const [bx, by, bw, bh] = bounds(it), pad = r + (it.w || 0); return spots.some(([x, y]) => x > bx - pad && x < bx + bw + pad && y > by - pad && y < by + bh + pad); };
  const out = []; let hit = false;
  for (const it of items()) {
    if (!hitBox(it)) { out.push(it); continue; }
    if (it.t === 'stroke') {
      const pts = densify(it.pts, r / 3), keep = pts.map(p => !spots.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < r + it.w * 0.3));
      if (keep.every(Boolean)) { out.push(it); continue; }
      hit = true; let run = [];
      const flush = () => { if (run.length > 1) out.push({ ...it, pts: run }); run = []; };
      pts.forEach((p, i) => { if (keep[i]) run.push(p); else flush(); }); flush();
    } else {
      const add = spots.filter(([x, y]) => near(it, x, y, r)).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10, r]);
      if (add.length) { hit = true; it.cut = [...(it.cut || []), ...add]; if (it.cut.length > 4000) it.cut = it.cut.slice(-4000); }
      out.push(it);
    }
  }
  if (hit) { page().items = out; sel = []; drag && (drag.hit = true); }
  draw();
}
function densify(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(d / step);
    for (let k = 1; k <= n; k++) { const t = k / (n + 1); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } out.push(b); }
  return out;
}
let laserRaf = 0;
function fadeLaser() { if (laserRaf) return; const tick = () => { const now = performance.now(); laser = laser.filter(q => now - q[2] < 900); draw(); laserRaf = laser.length ? requestAnimationFrame(tick) : 0; }; laserRaf = requestAnimationFrame(tick); }
function snapLine(a, b) { // lines and arrows snap to every 15° when close
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]), s = snapAngle(an); if (s === an) return b; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + L * Math.cos(s), a[1] + L * Math.sin(s)];
}
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen' && !store.get('sketch.penSeen')) { store.set('sketch.penSeen', true); setFinger(true); } // Pencil draws, fingers move the page
  const typing = stage.querySelector('.sk-text'); if (typing) { typing.blur(); e.preventDefault(); return; }
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
  canvas.setPointerCapture(e.pointerId); e.preventDefault();
  const [x, y, pr] = P(e);
  // fingers (and the mouse) on the ruler move and twist it
  if (ruler.on && e.pointerType !== 'pen') {
    if (rg && e.pointerType === 'touch' && rg.ids.length === 1 && pts.get(rg.ids[0])?.type === 'touch') { rulerStart([rg.ids[0], e.pointerId], false); return; }
    const hit = drawId == null && !gest && !rg ? rulerHit(x, y) : null;
    if (hit) { rulerStart([e.pointerId], hit === 'knob'); return; }
  }
  if (e.pointerType === 'touch' && (touches().length > 1 || (fingerPans && tool !== 'move' && tool !== 'lasso'))) {
    if (drawId != null && pts.get(drawId)?.type === 'touch') cancelLive();
    if (drawId == null && !rg) { startGesture(); draw(); return; }
  }
  if (e.pointerType === 'pen') { gest = null; if (drawId != null && pts.get(drawId)?.type !== 'pen') cancelLive(); } // the Pencil wins over a resting palm
  if (drawId != null || gest || rg) return;
  drawId = e.pointerId;
  const sn = ['pen', 'pencil', 'hl', 'line', 'arrow'].includes(tool) ? rulerSnap(x, y, e.pointerType === 'pen') : null;
  const w = tool === 'hl' ? width * 4 : tool === 'pencil' ? Math.max(1.5, width * 0.8) : width;
  if (tool === 'pen' || tool === 'pencil' || tool === 'hl') { const q = sn ? onEdge(x, y, sn, w) : [x, y]; live = { t: 'stroke', c: color, w, hl: tool === 'hl' || undefined, pencil: tool === 'pencil' || undefined, snap: sn || undefined, pts: [[q[0], q[1], pr]] }; holdAt = [e.clientX, e.clientY]; }
  else if (SHAPES.includes(tool)) { const q = sn ? onEdge(x, y, sn, w) : gridPt([x, y]); live = { t: tool, c: color, w, dash: dash || undefined, fill: filled && ['rect', 'ellipse', 'tri'].includes(tool) || undefined, a: q, b: q, snap: sn || undefined }; }
  else if (tool === 'erase') { drag = { erase: true }; erase(x, y); }
  else if (tool === 'pxerase') { drag = { erase: true, last: [x, y] }; pxErase(x, y, x, y); hover = [x, y]; }
  else if (tool === 'laser') { laser.push([x, y, performance.now()]); fadeLaser(); }
  else if (tool === 'text') { drawId = null; const hit = textHit(x, y); if (hit) editText(hit); else { const q = gridPt([x, y]); textAt(q[0], q[1]); } return; }
  else if (tool === 'move' || tool === 'lasso') {
    const gb = groupBounds();
    if (gb) {
      const [bx, by, bw, bh] = gb, hr = 22 / zoom;
      if (Math.hypot(x - (bx + bw + 6), y - (by + bh + 6)) < hr) { drag = { resize: true, x, y, b: gb, orig: clone(sel) }; return; }
      if (x > bx - 8 && x < bx + bw + 8 && y > by - 8 && y < by + bh + 8) { drag = { x, y, orig: clone(sel) }; return; }
    }
    if (tool === 'move') {
      const now = performance.now(), th = textHit(x, y);
      if (th && lastTap && now - lastTap.t < 380 && lastTap.it === th) { lastTap = null; drawId = null; sel = []; selUi(); editText(th); return; } // double-tap a text to edit it
      lastTap = { t: now, it: th };
      const hit = [...items()].reverse().find(it => near(it, x, y, 10 / zoom)); sel = hit ? [hit] : []; if (hit) drag = { x, y, orig: clone(sel) };
    }
    else { sel = []; live = { t: 'lasso', pts: [[x, y]] }; }
    selUi();
  }
  draw();
});
canvas.addEventListener('pointermove', e => {
  const pp = pts.get(e.pointerId);
  if (!pp) { if ((tool === 'pxerase' || tool === 'erase') && e.pointerType !== 'touch') { const [x, y] = P(e); hover = [x, y]; draw(); } return; }
  pp.x = e.clientX; pp.y = e.clientY;
  if (rg && rg.ids.includes(e.pointerId)) { rulerMove(); return; }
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
    if (live?.t === 'stroke') { const l = live.pts[live.pts.length - 1], q = live.snap ? onEdge(x, y, live.snap, live.w) : [x, y]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.2 / zoom) live.pts.push([q[0], q[1], pr]); }
    else if (live?.t === 'lasso') live.pts.push([x, y]);
    else if (live && !live.fixed) live.b = live.snap ? onEdge(x, y, live.snap, live.w) : snapGrid ? gridPt([x, y]) : ['line', 'arrow', 'dim'].includes(live.t) ? snapLine(live.a, [x, y]) : [x, y];
    else if (tool === 'laser' && !live) { laser.push([x, y, performance.now()]); fadeLaser(); }
    else if (drag?.last) { pxErase(drag.last[0], drag.last[1], x, y); drag.last = [x, y]; hover = [x, y]; }
    else if (drag?.erase) erase(x, y);
    else if (drag && sel.length) {
      const dx = x - drag.x, dy = y - drag.y;
      if (drag.resize) { const k = Math.max(0.1, (drag.b[2] + dx) / (drag.b[2] || 1)); sel.forEach((it, i) => scaleItem(it, drag.orig[i], drag.b[0], drag.b[1], k)); }
      else sel.forEach((it, i) => moveItem(it, drag.orig[i], dx, dy));
    }
  }
  if (live?.t === 'stroke' && holdAt && Math.hypot(e.clientX - holdAt[0], e.clientY - holdAt[1]) > 4) { holdAt = [e.clientX, e.clientY]; clearTimeout(holdT); holdT = setTimeout(straighten, 550); }
  draw();
});
const end = e => {
  const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p) return;
  if (rg && rg.ids.includes(e.pointerId)) { const rest = rg.ids.filter(id => id !== e.pointerId && pts.has(id)); if (rest.length) rulerStart(rest, false); else { rg = null; saveRuler(); } return; }
  if (gest && p.type === 'touch') { startGesture(); return; }
  if (e.pointerId !== drawId) return;
  drawId = null; clearTimeout(holdT);
  if (tool === 'pxerase' && p.type === 'touch') hover = null;
  if (live?.t === 'lasso') { sel = live.pts.length > 2 ? lassoPick(live.pts) : []; live = null; selUi(); }
  else if (live) {
    if (live.t === 'stroke' && live.snap && live.pts.length > 1) { // a stroke along the ruler becomes one straight line along its edge
      const us = live.pts.map(q => toR(q[0], q[1])[0]), i0 = us.indexOf(Math.min(...us)), i1 = us.indexOf(Math.max(...us));
      live = { t: 'line', c: live.c, w: live.w, hl: live.hl, dash: dash || undefined, a: live.pts[i0].slice(0, 2), b: live.pts[i1].slice(0, 2) };
    }
    const small = live.t !== 'stroke' && Math.hypot(live.b[0] - live.a[0], live.b[1] - live.a[1]) < 3;
    if (!small) { delete live.snap; delete live.straight; delete live.fixed; items().push(live); live = null; commit(); } else live = null;
  }
  else if (drag) { const changed = drag.erase ? drag.hit : true; drag = null; if (changed) commit(); }
  draw();
};
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('pointerleave', () => { if (hover && !pts.size) { hover = null; draw(); } });
// trackpad / mouse: wheel pans, pinch (ctrl + wheel) zooms
canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); if (e.ctrlKey) setZoom(zoom * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top); else { ox -= e.deltaX; oy -= e.deltaY; } draw(); }, { passive: false });
canvas.addEventListener('dblclick', e => { const [x, y] = P(e); if (rulerHit(x, y)) { ruler.a = 0; saveRuler(); draw(); return; } if (tool === 'move' || tool === 'lasso' || tool === 'text') return; resetView(); draw(); });
function erase(x, y) { const p = page(), n = p.items.length; p.items = p.items.filter(it => !near(it, x, y, 8 / zoom)); if (p.items.length !== n) { drag && (drag.hit = true); draw(); } }
function moveItem(it, o, dx, dy) {
  if (o.cut) it.cut = o.cut.map(([x, y, r]) => [x + dx, y + dy, r]);
  if (it.t === 'stroke') it.pts = o.pts.map(p => [p[0] + dx, p[1] + dy, p[2]]);
  else if (it.a) { it.a = [o.a[0] + dx, o.a[1] + dy]; it.b = [o.b[0] + dx, o.b[1] + dy]; }
  else { it.x = o.x + dx; it.y = o.y + dy; }
}
function scaleItem(it, o, x0, y0, k) {
  const S = ([x, y]) => [x0 + (x - x0) * k, y0 + (y - y0) * k];
  if (o.cut) it.cut = o.cut.map(([x, y, r]) => [...S([x, y]), r * k]);
  if (it.t === 'stroke') it.pts = o.pts.map(p => [...S(p), p[2]]);
  else if (it.a) { it.a = S(o.a); it.b = S(o.b); }
  else if (it.t === 'text') { [it.x, it.y] = S([o.x, o.y]); it.s = Math.max(8, o.s * k); }
  else { [it.x, it.y] = S([o.x, o.y]); it.w = o.w * k; it.h = o.h * k; }
}
function textAt(x, y, init = '', edit = null) {
  const r = canvas.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  const ta = el('textarea', { class: 'sk-text', rows: 1, placeholder: 'Type, then tap outside', style: `left:${r.left - sr.left + ox + x * scale}px;top:${r.top - sr.top + oy + y * scale}px;color:${ink(color)};font-size:${Math.max(12, 22 * scale)}px` });
  if (edit) { ta.style.color = ink(edit.c || INK); ta.style.fontSize = `${Math.max(12, edit.s * scale)}px`; edit.hidden = true; draw(); }
  ta.value = init; stage.append(ta); setTimeout(() => { ta.focus(); if (edit) ta.select(); }, 0);
  const done = () => {
    const v = ta.value.trim(); ta.remove();
    if (edit) { delete edit.hidden; if (!v) page().items = items().filter(i => i !== edit); else edit.text = v; if (v !== init) commit(); else draw(); return; }
    if (v) { items().push({ t: 'text', c: color, x, y, s: 22 + width * 2, text: v }); commit(); }
  };
  ta.addEventListener('blur', done); ta.addEventListener('keydown', e => { if (e.key === 'Escape') { ta.value = ''; ta.blur(); } });
}
// a photo from the camera roll or files, shrunk so the sketch still fits in the device's storage
function addPhoto(file) {
  const im = new Image(), url = URL.createObjectURL(file);
  im.onload = () => {
    const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), cv = el('canvas', { width: w, height: h });
    cv.getContext('2d').drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url);
    const f = Math.min(900 / w, 640 / h, 1), W = w * f, H = h * f;
    place([{ t: 'img', src: cv.toDataURL('image/jpeg', 0.82), x: (PW - W) / 2, y: (PH - H) / 2, w: W, h: H }]);
  };
  im.onerror = () => { URL.revokeObjectURL(url); alert('That picture could not be opened.'); };
  im.src = url;
}

// ---------- copy from the app into the sketch ----------
function svgToDataUrl(svg) {
  const cl = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [cl, ...cl.querySelectorAll('*')];
  const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline'];
  src.forEach((n, i) => { const cs = getComputedStyle(n), d = dst[i]; if (!d.setAttribute) return; for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v && v !== 'normal') d.setAttribute(p, v); } d.removeAttribute('class'); d.style && (d.style.cssText = n.getAttribute('style')?.replace(/var\([^)]*\)/g, '') || ''); if (n.classList?.contains('draw')) { d.setAttribute('stroke-dasharray', 'none'); d.setAttribute('stroke-dashoffset', '0'); } });
  // hidden hover layers (crosshair, hit areas) stay invisible
  const vb = svg.viewBox.baseVal, w = vb && vb.width ? vb.width : svg.clientWidth, h = vb && vb.height ? vb.height : svg.clientHeight;
  cl.querySelectorAll('.ifo').forEach(n => n.remove()); // info markers are for the screen only
  cl.querySelectorAll('.th-dot, .mo-run, animate, animateMotion, animateTransform').forEach(n => n.remove()); // moving dots and replays only make sense on screen
  cl.setAttribute('width', w); cl.setAttribute('height', h); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(cl)), w, h };
}
// a free spot for new content: below what is already on the page, wrapping to the top when full
function freeY(h) { const ys = items().map(it => { const b = bounds(it); return b[1] + b[3]; }); const y = ys.length ? Math.max(...ys) + 40 : 60; return y + h < PH - 20 ? y : 60; }
function place(list) {
  open(); setTool('move');
  requestAnimationFrame(() => { items().push(...list); sel = [list[list.length - 1]]; selUi(); commit(); });
}
function addSvg(svg, title) {
  const { src, w, h } = svgToDataUrl(svg); open();
  const k = Math.min(1000 / w, 560 / h), W = w * k, H = h * k, y = freeY(H + (title ? 44 : 0)), x = (PW - W) / 2;
  place([title ? { t: 'text', c: INK, x, y, s: 28, text: title } : null, { t: 'img', src, x, y: y + (title ? 44 : 0), w: W, h: H, title, dark: true }].filter(Boolean));
}
function addText(text, mono, size = 30) { open(); const lines = String(text).split('\n').length; place([{ t: 'text', c: INK, x: 80, y: freeY(size * 1.3 * lines), s: size, text, mono }]); }


// tables: drawn as a picture of the table (header repeated on each block of rows), so it can be annotated on the page
const mctx = document.createElement('canvas').getContext('2d');
const tw = (t, b) => { mctx.font = `${b ? 600 : 400} 13px -apple-system, system-ui, sans-serif`; return mctx.measureText(t).width; };
function tableSvgs(tbl, per = 30) {
  const SVGNS = 'http://www.w3.org/2000/svg', mk = (n, a = {}, txt) => { const e = document.createElementNS(SVGNS, n); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  const clip = t => t.length > 60 ? t.slice(0, 59) + '…' : t;
  const rows = [...tbl.rows].filter(r => !r.hidden && r.style.display !== 'none').map(r => ({ part: r.parentNode.tagName, cells: [...r.cells].map(c => ({ t: clip(c.innerText.replace(/\s+/g, ' ').trim()), span: c.colSpan || 1, th: c.tagName === 'TH' })) }));
  const head = rows.filter(r => r.part === 'THEAD'), body = rows.filter(r => r.part !== 'THEAD');
  const n = Math.max(...rows.map(r => r.cells.reduce((a, c) => a + c.span, 0))), wcol = Array(n).fill(30);
  for (const r of rows) { let i = 0; for (const c of r.cells) { if (c.span === 1) wcol[i] = Math.max(wcol[i], Math.min(260, tw(c.t, c.th || r.part === 'THEAD') + 18)); i += c.span; } }
  const X = [0]; wcol.forEach(w => X.push(X[X.length - 1] + w)); const W = X[n], RH = 26;
  const out = [];
  for (let s0 = 0; s0 < Math.max(1, body.length); s0 += per) {
    const part = [...head.map(r => ({ ...r, hd: true })), ...body.slice(s0, s0 + per)], H = part.length * RH;
    const svg = mk('svg', { viewBox: `0 0 ${W + 2} ${H + 2}` }), g = mk('g', { transform: 'translate(1 1)' });
    part.forEach((r, ri) => {
      const y = ri * RH, fill = r.hd ? '#24364f' : r.part === 'TFOOT' ? '#22303f' : ri % 2 ? '#1b2027' : '#15191f';
      g.append(mk('rect', { x: 0, y, width: W, height: RH, fill }));
      let i = 0;
      for (const c of r.cells) {
        const x = X[i], w = X[i + c.span] - x, bold = r.hd || c.th, num = /^[−\-+]?[\d.,]+(\s|$)/.test(c.t) && !bold;
        let t = c.t; while (t.length > 1 && tw(t, bold) > w - 14) t = t.slice(0, -2) + '…';
        g.append(mk('text', { x: num ? x + w - 8 : x + 8, y: y + 17, 'text-anchor': num ? 'end' : 'start', fill: r.hd ? '#cfe2ff' : '#e8ecf2', 'font-size': 13, 'font-weight': bold ? 600 : 400, 'font-family': '-apple-system, system-ui, sans-serif' }, t));
        if (i) g.append(mk('line', { x1: x, x2: x, y1: y, y2: y + RH, stroke: '#3a4452', 'stroke-width': 1 }));
        i += c.span;
      }
      g.append(mk('line', { x1: 0, x2: W, y1: y + RH, y2: y + RH, stroke: r.hd ? '#5b7aa6' : '#2c343f', 'stroke-width': r.hd ? 1.5 : 1 }));
    });
    g.append(mk('rect', { x: 0, y: 0, width: W, height: H, fill: 'none', stroke: '#4a5566', 'stroke-width': 1.2, rx: 3 }));
    svg.append(g); out.push(svg);
  }
  return { svgs: out, rows: body.length };
}
function tableTitle(wrap) {
  const c = wrap.closest('.card'), h = c?.querySelector('h2')?.textContent || '', chip = c?.querySelector('.chip[aria-pressed=true]')?.textContent;
  const sub = wrap.previousElementSibling?.matches?.('h3, h4') ? wrap.previousElementSibling.textContent : wrap.previousElementSibling?.previousElementSibling?.matches?.('h3') ? wrap.previousElementSibling.previousElementSibling.textContent : '';
  return [h, chip, sub].filter(Boolean).join(' · ');
}
function addTable(wrap) {
  const tbl = wrap.querySelector('table'); if (!tbl) return;
  const { svgs, rows } = tableSvgs(tbl);
  if (rows > 120 && !confirm(`This table has ${rows} rows. Copy them all to the sketch (${svgs.length} blocks)?`)) return;
  const title = tableTitle(wrap);
  svgs.forEach((svg, i) => addSvg(svg, i ? `${title} (cont.)` : title));
}
// full-screen view of a figure: text stays readable on a phone; ⓘ markers still work; turn to landscape for more room
let zoomEl = null;
function closeZoom() { zoomEl?.remove(); zoomEl = null; document.removeEventListener('keydown', zoomKey); }
function zoomKey(e) { if (e.key === 'Escape') closeZoom(); }
function enlarge(w) {
  const src = w.querySelector('svg'); if (!src) return;
  closeZoom();
  const svg = src.cloneNode(true); svg.removeAttribute('style'); svg.classList.add('zoom-svg');
  if (w.classList.contains('running')) svg.classList.add('running');
  const title = w.closest('.card')?.querySelector('h2')?.textContent || 'Figure';
  zoomEl = el('div', { class: 'zoom-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'zoom-head' }, el('b', { text: title }), el('button', { class: 'icon-btn', type: 'button', text: '✕', 'aria-label': 'Close', onclick: closeZoom })),
    el('p', { class: 'zoom-hint', text: 'Turn your phone sideways to read it. Pinch to zoom in.' }),
    el('div', { class: 'zoom-body' }, svg));
  zoomEl.addEventListener('click', e => { if (e.target === zoomEl) closeZoom(); });
  document.body.append(zoomEl); document.addEventListener('keydown', zoomKey);
  zoomEl.querySelector('button').focus();
}
// buttons on every chart / diagram and on formulas
const decorate = () => {
  for (const w of $$('main .chart-wrap')) {
    if (w.querySelector(':scope > .sk-copy') || !w.querySelector('svg')) continue;
    w.classList.add('has-sk');
    w.append(el('button', { class: 'sk-zoom', type: 'button', title: 'Enlarge', 'aria-label': 'Enlarge this figure', text: '⤢', onclick: e => { e.stopPropagation(); enlarge(w); } }));
    w.append(el('button', { class: 'sk-copy', type: 'button', title: 'Copy to sketch pad', 'aria-label': 'Copy to sketch pad', text: '✎ Sketch', onclick: e => { e.stopPropagation(); addSvg(w.querySelector('svg'), w.closest('.card')?.querySelector('h2')?.textContent); } }));
  }
  for (const w of $$('main .chart-wrap')) { // mechanisms: a Run button swaps the labelled still drawing for the moving one
    const has = !!w.querySelector('svg .mo-run'), b = w.querySelector(':scope > .sk-run');
    // mechanisms start running (unless Reduce Motion is on); Stop shows the labelled still drawing
    if (has && !b) { const on0 = !window.CMS.mo?.still?.(); w.classList.toggle('running', on0);
      w.append(el('button', { class: 'sk-run', type: 'button', title: 'Run or stop the mechanism', 'aria-pressed': String(on0), text: on0 ? '❚❚ Stop' : '▶ Run', onclick: e => { e.stopPropagation(); const on = w.classList.toggle('running'); e.currentTarget.textContent = on ? '❚❚ Stop' : '▶ Run'; e.currentTarget.setAttribute('aria-pressed', String(on)); } })); }
    else if (!has && b) { b.remove(); w.classList.remove('running'); }
  }
  for (const w of $$('main .chart-wrap')) { // a hint under diagrams that carry ⓘ markers
    const has = !!w.querySelector('.ifo'), tip = w.nextElementSibling?.classList.contains('ifo-tip') ? w.nextElementSibling : null;
    if (has && !tip) w.after(el('p', { class: 'ifo-tip', text: 'Tap ⓘ to see what each part is and what it is for.' })); else if (!has && tip) tip.remove();
  }
  for (const w of $$('main .table-wrap')) { // tables: a small copy button just above each one
    if (!w.querySelector('table') || w.previousElementSibling?.classList.contains('sk-tcopy')) continue;
    const btn = el('button', { class: 'sk-tcopy', type: 'button', title: 'Copy this table to the sketch pad', text: '✎ Table to sketch', onclick: e => { e.stopPropagation(); const t = btn.nextElementSibling; if (t?.classList.contains('table-wrap')) addTable(t); } });
    w.before(btn);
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
const toScreen = (x, y) => { const r = canvas.getBoundingClientRect(); return [r.left + ox + x * scale, r.top + oy + y * scale]; };
window.CMS.sketch = { enlarge, closeZoom, open, addSvg, addText, addTable, tableSvgs, list, pages: () => doc?.pages.length || 0, goPage, addPage, ruler, toScreen };
})();
