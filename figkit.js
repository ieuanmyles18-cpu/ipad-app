/* Shared drawing and layout helpers for the calculator pages added from v84 (quality, infusion, NDT, linear motion,
   moulding, reliability, noise, fans and process). Same look as the older pages, which carry their own copies. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui;
const C = { DIM: 'var(--text-secondary)', INK: 'var(--text-primary)', STEEL: '#aab6c6', GREEN: '#5fd38d', AMBER: '#fbb315', RED: '#ff6b6b', BLUE: '#6cb4ff', VIOLET: '#b48cff', TEAL: '#4fd1c5', PANEL: '#3a4556', DARK: '#2b3340' };
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || C.DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, transform: o.r ? `rotate(${o.r} ${x} ${y})` : null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || C.DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null, 'stroke-linecap': o.cap || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = C.INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
const dimL = (x1, y1, x2, y2, c = C.DIM) => [ln(x1, y1, x2, y2, { c, w: 1 }), head(x2, y2, x1, y1, c, 6), head(x1, y1, x2, y2, c, 6)];
const rect = (x, y, w, h, fill, o = {}) => sv('rect', { x, y, width: Math.max(0, w), height: Math.max(0, h), rx: o.rx ?? 0, fill, stroke: o.s || null, 'stroke-width': o.sw || null, 'fill-opacity': o.op ?? null });
const path = (d, o = {}) => sv('path', { d, fill: o.f || 'none', stroke: o.c || C.STEEL, 'stroke-width': o.w || 1.5, 'stroke-dasharray': o.d || null, 'fill-opacity': o.op ?? null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
const mk = (W, H, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: C.INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (hd, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, hd.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
// result lines at the right of a figure: [label, value, colour?]
const results = (x, y, rows, gap = 18) => rows.flatMap(([k, v, c], i) => [T(x, y + i * gap * 2, k, { a: 'start', s: 10.5 }), T(x, y + i * gap * 2 + gap - 2, v, { a: 'start', s: 13.5, w: 700, c: c || C.INK })]);
// a chip row that loads a preset into the state and the inputs
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, label ? el('div', { class: 'chips-label', text: label }) : null,
  U.chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [k, v] of Object.entries(p)) if (k !== 'name') { st[k] = v; if (I[k]) I[k].value = v; } window.CMS.store.set(key, st); render(); }));
// plot frame: maps data to a box, draws the axes, ticks and labels; returns {X, Y, k}
function frame(x0, y0, w, h, xr, yr, o = {}) {
  const [xa, xb] = xr, [ya, yb] = yr, lx = o.logx, X = v => x0 + (lx ? Math.log10(v / xa) / Math.log10(xb / xa) : (v - xa) / (xb - xa)) * w, Y = v => y0 + h - (v - ya) / (yb - ya) * h;
  const k = [rect(x0, y0, w, h, '#1d232c', { s: '#39424f' })];
  const xt = o.xt || (lx ? (() => { const a = []; for (let e = Math.ceil(Math.log10(xa)); e <= Math.log10(xb) + 1e-9; e++) a.push(10 ** e); return a; })() : U.span(Math.ceil(xa / U.niceStep((xb - xa) / 5)) * U.niceStep((xb - xa) / 5), xb, U.niceStep((xb - xa) / 5)));
  const yt = o.yt || U.span(Math.ceil(ya / U.niceStep((yb - ya) / 4)) * U.niceStep((yb - ya) / 4), yb, U.niceStep((yb - ya) / 4));
  for (const v of xt) { const x = X(v); if (x < x0 - 0.5 || x > x0 + w + 0.5) continue; k.push(ln(x, y0, x, y0 + h, { c: '#2c3440' }), T(x, y0 + h + 13, o.xf ? o.xf(v) : fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0), { s: 9.5 })); }
  for (const v of yt) { const y = Y(v); if (y < y0 - 0.5 || y > y0 + h + 0.5) continue; k.push(ln(x0, y, x0 + w, y, { c: '#2c3440' }), T(x0 - 5, y + 3, o.yf ? o.yf(v) : fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0), { s: 9.5, a: 'end' })); }
  if (o.xl) k.push(T(x0 + w / 2, y0 + h + 27, o.xl, { s: 10 }));
  if (o.yl) k.push(T(x0 - 32, y0 + h / 2, o.yl, { s: 10, r: -90 }));
  return { X, Y, k };
}
const poly = (pts, X, Y) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join(' ');
// maths shared by several pages
const erf = x => { const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a); return s * y; };
const phi = z => 0.5 * (1 + erf(z / Math.SQRT2)); // standard normal CDF (|error| < 1.5e-7)
const dB = a => 10 * Math.log10(a), undB = L => 10 ** (L / 10);
// drawing detail for machines and sections (v87): steel shading, hatched cut faces, sand, leader labels
let did = 0;
// a vertical (or horizontal) shaded fill, lighter on one edge: reads as a solid metal part
function shade(c1, c2, x1, y1, x2, y2) { const id = 'fs' + (++did); return [sv('defs', {}, sv('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1, y1, x2, y2 }, sv('stop', { offset: '0%', 'stop-color': c1 }), sv('stop', { offset: '100%', 'stop-color': c2 }))), `url(#${id})`]; }
// 45° hatch for a cut face (section), drawn over the base colour
function hatch(o = {}) { const id = 'fh' + (++did), g = o.gap ?? 6; return [sv('defs', {}, sv('pattern', { id, patternUnits: 'userSpaceOnUse', width: g, height: g, patternTransform: `rotate(${o.ang ?? 45})` }, sv('line', { x1: 0, y1: 0, x2: 0, y2: g, stroke: o.c || '#ffffff', 'stroke-opacity': o.op ?? 0.16, 'stroke-width': o.w ?? 1 }))), `url(#${id})`]; }
// speckled moulding sand
function sand(o = {}) { const id = 'fd' + (++did), d = []; let q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) d.push(sv('circle', { cx: (r() * 16).toFixed(1), cy: (r() * 16).toFixed(1), r: (0.5 + r() * 0.8).toFixed(2), fill: i % 3 ? '#a8936a' : '#43392a', 'fill-opacity': 0.7 }));
  return [sv('defs', {}, sv('pattern', { id, patternUnits: 'userSpaceOnUse', width: 16, height: 16 }, sv('rect', { width: 16, height: 16, fill: o.c || '#6a5b42' }), ...d)), `url(#${id})`]; }
// a sectioned block or path: base colour with hatching and a crisp edge
const sect = (x, y, w, h, base, o = {}) => { const [hd, hu] = hatch(o); return [hd, rect(x, y, w, h, base, { s: o.s || '#8d99ab', sw: o.sw ?? 1.2 }), rect(x, y, w, h, hu)]; };
const sectP = (d, base, o = {}) => { const [hd, hu] = hatch(o); return [hd, path(d, { f: base, c: o.s || '#8d99ab', w: o.sw ?? 1.2 }), path(d, { f: hu, c: 'none' })]; };
// leader label: a dot on the part, a thin line out, the name at the end
const lead = (x1, y1, x2, y2, text, o = {}) => [sv('circle', { cx: x1, cy: y1, r: 1.8, fill: o.c || C.DIM }), ln(x1, y1, x2, y2, { c: o.c || C.DIM, w: 0.8 }),
  T(x2 + (o.a === 'end' ? -3 : o.a === 'middle' ? 0 : 3), y2 + (o.a === 'middle' ? (y2 > y1 ? 10 : -3) : 3.5), text, { a: o.a || 'start', s: o.s || 9.5, c: o.tc || C.INK, h: o.h })];
window.CMS.fk = { shade, hatch, sand, sect, sectP, lead, C, T, ln, head, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, frame, poly, erf, phi, dB, undB };
})();
