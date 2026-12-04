/* Shared UI kit for the calculator tabs: tiles, fields, cards, chips, number inputs and a small line chart
   with crosshair tooltips. Exposed as window.CMS.ui. */
(() => {
'use strict';
const { el, sv, fmt, store, showTip, hideTip, SERIES } = window.CMS;
// Optional children are written as `cond ? node : null`: drop null/false so they never render as text.
for (const m of ['replaceChildren', 'append']) { const f = Element.prototype[m]; Element.prototype[m] = function (...k) { return f.apply(this, k.filter(x => x != null && x !== false)); }; }
const opt = (v, t, s) => el('option', { value: v, text: t, selected: s ? true : null });
const tile = (k, v, unit, d, cls) => el('div', { class: 'tile' + (cls ? ' ' + cls : '') }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null), d ? el('div', { class: 'd', text: d }) : null);
const field = (label, control, hint) => el('label', { class: 'field' }, label, control, hint ? el('span', { class: 'hint', text: hint }) : null);
const card = (title, hint, ...kids) => el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: title }), hint ? el('span', { class: 'hint', text: hint }) : null), ...kids.flat().filter(Boolean));
const verdict = (t, kind) => el('p', { class: 'th-verdict' + (kind ? ' ' + kind : ''), text: t });
const note = t => el('p', { class: 'note', text: t });
const num = (v, o = {}) => el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: v, ...o });
const sel = (val, opts) => { const s = el('select', {}, ...opts.map(o => Array.isArray(o) ? opt(o[0], o[1], String(o[0]) === String(val)) : o)); return s; };
const controls = (...f) => el('div', { class: 'tk-controls' }, ...f.filter(Boolean));
const tiles = (...t) => el('div', { class: 'tiles' }, ...t.flat().filter(Boolean));
// chips bound to st[k]
function chips(st, k, opts, onchange) {
  return el('div', { class: 'chips' }, opts.map(([v, t]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(st[k] === v), text: t,
    onclick: e => { st[k] = v; [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); onchange(); } })));
}
// bind a map of inputs to a stored state object: numbers saved as numbers
function bind(key, st, map, render) {
  for (const [k, n] of Object.entries(map)) {
    const ev = n.tagName === 'SELECT' || n.type === 'checkbox' ? 'change' : 'input';
    n.addEventListener(ev, () => { st[k] = n.type === 'checkbox' ? n.checked : n.type === 'number' ? (n.value === '' ? '' : +n.value) : n.value; store.set(key, st); render(); });
  }
}
// state with inputs: S('key', {a: 1, b: 'x'}) -> { st, n(k, o), s(k, opts), save }
function state(key, def) {
  const st = Object.assign({}, def, store.get(key, {}));
  return st;
}
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x || 1)), f = x / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
function interp(pts, x) {
  if (!pts.length) return NaN;
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
// line chart: series [{pts:[[x,y]], label, color, dash, fill}], o {xlab, ylab, marks:[{x,label}], hlines:[{y,label}], unit, xunit, H, y0}
function lineChart(svg, series, o = {}) {
  const W = 600, H = o.H || 250, L = 52, R = 14, Tp = 16, B = 34;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const xs = series.flatMap(s => s.pts.map(p => p[0])), ys = series.flatMap(s => s.pts.map(p => p[1])).concat((o.hlines || []).map(h => h.y));
  const xlo = o.xlo ?? Math.min(...xs), xhi = o.xhi ?? Math.max(...xs);
  let lo = o.ylo ?? Math.min(o.y0 ?? Infinity, ...ys), hi = o.yhi ?? Math.max(...ys);
  const pad = (hi - lo) * 0.08 || 1; if (o.ylo == null) lo -= pad; hi += pad;
  const X = x => L + (x - xlo) / (xhi - xlo || 1) * (W - L - R), Y = v => Tp + (hi - v) / (hi - lo || 1) * (H - Tp - B);
  const ys_ = niceStep((hi - lo) / 5), xs_ = niceStep((xhi - xlo) / 6), g = [];
  const dp = s => s < 1 ? Math.min(3, Math.ceil(-Math.log10(s))) : 0;
  for (let v = Math.ceil(lo / ys_) * ys_; v <= hi + 1e-9; v += ys_) g.push(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#2a2e35', 'stroke-width': 1 }),
    sv('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: fmt(v, dp(ys_)) }));
  for (let x = Math.ceil(xlo / xs_) * xs_; x <= xhi + 1e-9; x += xs_) g.push(sv('text', { x: X(x), y: H - B + 16, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: fmt(x, dp(xs_)) }));
  g.push(sv('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: o.xlab || '' }),
    sv('text', { x: 12, y: (Tp + H - B) / 2, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, transform: `rotate(-90 12 ${(Tp + H - B) / 2})`, text: o.ylab || '' }),
    sv('line', { x1: L, x2: L, y1: Tp, y2: H - B, stroke: '#3a3f47' }), sv('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: '#3a3f47' }));
  for (const m of o.marks || []) g.push(sv('line', { x1: X(m.x), x2: X(m.x), y1: Tp, y2: H - B, stroke: '#555b64', 'stroke-dasharray': '4 4' }), sv('text', { x: X(m.x) + 4, y: Tp + 10, fill: 'var(--text-secondary)', 'font-size': 10, text: m.label }));
  for (const h of o.hlines || []) g.push(sv('line', { x1: L, x2: W - R, y1: Y(h.y), y2: Y(h.y), stroke: h.color || 'var(--critical)', 'stroke-width': 1.2, 'stroke-dasharray': '6 4' }), sv('text', { x: W - R - 4, y: Y(h.y) - 5, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 10, text: h.label }));
  series.forEach((s, i) => {
    const c = s.color || SERIES[i % SERIES.length], pts = s.pts.map(p => `${X(p[0])},${Y(p[1])}`);
    if (s.fill) g.push(sv('polygon', { points: [`${X(s.pts[0][0])},${Y(Math.max(lo, 0))}`, ...pts, `${X(s.pts[s.pts.length - 1][0])},${Y(Math.max(lo, 0))}`].join(' '), fill: c, 'fill-opacity': 0.12 }));
    g.push(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-dasharray': s.dash || null, 'stroke-linejoin': 'round' }));
  });
  const cross = sv('line', { y1: Tp, y2: H - B, stroke: 'var(--text-primary)', 'stroke-width': 1, opacity: 0 });
  const hit = sv('rect', { x: L, y: Tp, width: W - L - R, height: H - Tp - B, fill: 'transparent' });
  const move = e => {
    const r = svg.getBoundingClientRect(), x = xlo + ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (xhi - xlo);
    if (x < xlo || x > xhi) return;
    cross.setAttribute('x1', X(x)); cross.setAttribute('x2', X(x)); cross.setAttribute('opacity', 0.6);
    showTip(e, [el('div', { class: 'tl', text: `${o.xlab || 'x'}: ${fmt(x, dp(xs_ / 10))}` }), ...series.map((s, i) => el('div', { class: 'tv' }, el('span', { class: 'swatch', style: `border-color:${s.color || SERIES[i % SERIES.length]}` }), `${s.label}: ${fmt(interp(s.pts, x), 3)}${o.unit ? ' ' + o.unit : ''}`))]);
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); hideTip(); });
  svg.replaceChildren(...g, cross, hit);
  return series.length > 1 ? el('div', { class: 'legend th-legend' }, series.map((s, i) => el('span', {}, el('i', { class: 'swatch', style: `border-color:${s.color || SERIES[i % SERIES.length]};${s.dash ? 'border-top-style:dashed' : ''}` }), s.label))) : null;
}
const chartBox = () => { const svg = sv('svg', { role: 'img' }); return { svg, node: el('div', { class: 'chart-wrap' }, svg) }; };

window.CMS.ui = { opt, tile, field, card, verdict, note, num, sel, controls, tiles, chips, bind, state, lineChart, chartBox, interp, niceStep };
})();
