/* Shared UI kit for the calculator tabs: tiles, fields, cards, chips, number inputs and a small line chart
   with crosshair tooltips. Exposed as window.CMS.ui. */
(() => {
'use strict';
const { el, sv, fmt, store, showTip, hideTip, SERIES } = window.CMS;
// Optional children are written as `cond ? node : null`: drop null/false so they never render as text.
for (const m of ['replaceChildren', 'append']) { const f = Element.prototype[m]; Element.prototype[m] = function (...k) { k = k.filter(x => x != null && x !== false); return m === 'replaceChildren' && typing(this) ? keepFocus(this, k) : f.apply(this, k); }; }
// Moving the box being typed in (even back to the same place) drops its focus, and on iPad that hides the keyboard.
// When a redraw touches the focused box's container, add and remove the nodes around it instead of moving it.
function typing(box) { const a = document.activeElement; return !!a && a !== box && box.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
function keepFocus(box, kids) {
  const nodes = kids.map(x => x instanceof Node ? x : document.createTextNode(String(x))), keep = new Set(nodes);
  for (const c of [...box.childNodes]) if (!keep.has(c)) c.remove();
  nodes.forEach((n, i) => { const at = box.childNodes[i]; if (at !== n) box.insertBefore(n, at || null); });
}
const opt = (v, t, s) => el('option', { value: v, text: t, selected: s ? true : null });
const tile = (k, v, unit, d, cls) => el('div', { class: 'tile' + (cls ? ' ' + cls : '') }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null), d ? el('div', { class: 'd', text: d }) : null);
// a control keeps one label across redraws, so a card that rebuilds its fields never moves the box being typed in
const field = (label, control, hint) => {
  if (hint && /blank/i.test(hint) && control?.dataset) control.dataset.blank = '1';
  const kids = [label, control, hint ? el('span', { class: 'hint', text: hint }) : null], old = control instanceof Node && control.__field;
  if (old && old.contains(control)) { old.replaceChildren(...kids); return old; }
  const lab = el('label', { class: 'field' }, ...kids); if (control instanceof Node) control.__field = lab; return lab;
};
// values from a to b in steps; never loops forever on a zero, negative, NaN or infinite step
function span(a, b, step, max = 5000) { const out = []; if (!(step > 0) || !Number.isFinite(step) || !Number.isFinite(a) || !Number.isFinite(b)) return out; for (let i = 0, v = a; v <= b + Math.abs(step) * 1e-9 && i < max; i++, v = a + i * step) out.push(v); return out; }
const card = (title, hint, ...kids) => el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: title }), hint ? el('span', { class: 'hint', text: hint }) : null), ...kids.flat().filter(Boolean));
const verdict = (t, kind) => el('p', { class: 'th-verdict' + (kind ? ' ' + kind : ''), text: t });
const note = t => el('p', { class: 'note', text: t });
const num = (v, o = {}) => el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: v, ...o });
const sel = (val, opts) => { const s = el('select', {}, ...opts.map(o => Array.isArray(o) ? opt(o[0], o[1], String(o[0]) === String(val)) : o)); return s; };
const controls = (...f) => { f = f.filter(Boolean); const old = f[0]?.__ctl; // reused across redraws, like field()
  if (old && old.contains(f[0])) { old.replaceChildren(...f); return old; }
  const d = el('div', { class: 'tk-controls' }, ...f); if (f[0]) f[0].__ctl = d; return d; };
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
    n.addEventListener(ev, () => {
      if (n.type === 'number') { // an empty or out-of-range number keeps the last good value until it is fixed
        const v = n.value, x = +v, bad = v === '' ? !n.dataset.blank : !Number.isFinite(x) || (n.min !== '' && x < +n.min) || (n.max !== '' && x > +n.max);
        n.classList.toggle('bad', bad && v !== ''); if (bad) return;
      }
      st[k] = n.type === 'checkbox' ? n.checked : n.type === 'number' ? (n.value === '' ? '' : +n.value) : n.value; store.set(key, st); render();
    });
    if (n.type === 'number') n.addEventListener('blur', () => { if (n.value === '' && !n.dataset.blank || n.classList.contains('bad')) { n.value = st[k]; n.classList.remove('bad'); } });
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
// line chart: series [{pts:[[x,y]], label, color, dash, fill}], o {xlab, ylab, marks:[{x,label}], hlines:[{y,label,left}], unit, xunit, H, y0}
function lineChart(svg, series, o = {}) {
  const W = 600, H = o.H || 250, R = 14, Tp = 16, B = 34; let L = 52;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const xs = series.flatMap(s => s.pts.map(p => p[0])), ys = series.flatMap(s => s.pts.map(p => p[1])).concat((o.hlines || []).map(h => h.y));
  const TX = o.logx ? v => Math.log10(Math.max(v, 1e-9)) : v => v, UX = o.logx ? t => 10 ** t : t => t;
  const xlo = TX(o.xlo ?? Math.min(...xs)), xhi = TX(o.xhi ?? Math.max(...xs));
  const ys2 = ys.concat((o.points || []).map(p => p.y));
  let lo = o.ylo ?? Math.min(o.y0 ?? Infinity, ...ys2), hi = o.yhi ?? Math.max(...ys2);
  const T = o.logy ? v => Math.log10(Math.max(v, 1e-9)) : v => v;
  let tlo = T(lo), thi = T(hi);
  if (o.logy) { tlo = Math.floor(tlo); thi = Math.ceil(thi); tlo = Math.max(tlo, thi - 6); } // at most six decades: a value near zero must not squash the plot else { const pad = (thi - tlo) * 0.08 || 1; if (o.ylo == null) tlo -= pad; thi += pad; }
  const Y = v => Tp + (thi - (o.logy ? Math.max(T(v), tlo) : T(v))) / (thi - tlo || 1) * (H - Tp - B);
  const ys_ = niceStep((thi - tlo) / 5), xs_ = niceStep((xhi - xlo) / 6), g = [];
  const dp = s => s < 1 ? Math.min(3, Math.ceil(-Math.log10(s))) : 0;
  const yt = o.logy ? (o.yticks ? o.yticks.filter(v => T(v) >= tlo - 1e-9 && T(v) <= thi + 1e-9) : Array.from({ length: thi - tlo + 1 }, (_, i) => 10 ** (tlo + i))) : span(Math.ceil(tlo / ys_) * ys_, thi, ys_, 60);
  const ylab = v => o.yfmt ? o.yfmt(v) : o.logy ? fmt(v, v < 1 ? Math.min(6, Math.ceil(-Math.log10(v) - 1e-9)) : 0) : fmt(v, dp(ys_));
  L = Math.max(52, Math.round(30 + 6.4 * Math.max(0, ...yt.map(v => String(ylab(v)).length)))); // room for the widest tick and the axis title
  const X = x => L + (TX(x) - xlo) / (xhi - xlo || 1) * (W - L - R);
  for (const v of yt) g.push(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#2a2e35', 'stroke-width': 1 }),
    sv('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: ylab(v) }));
  if (o.logx) for (const x of (o.xticks || Array.from({ length: Math.max(0, Math.floor(xhi + 1e-9) - Math.ceil(xlo - 1e-9) + 1) }, (_, i) => 10 ** (Math.ceil(xlo - 1e-9) + i))).filter(v => TX(v) >= xlo - 1e-9 && TX(v) <= xhi + 1e-9)) g.push(sv('line', { x1: X(x), x2: X(x), y1: Tp, y2: H - B, stroke: '#2a2e35', 'stroke-width': 1 }), sv('text', { x: X(x), y: H - B + 16, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: o.xfmt ? o.xfmt(x) : fmt(x, x < 1 ? Math.ceil(-Math.log10(x) - 1e-9) : 0) }));
  else for (const x of span(Math.ceil(xlo / xs_) * xs_, xhi, xs_, 60)) g.push(sv('text', { x: X(x), y: H - B + 16, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: o.xfmt ? o.xfmt(x) : fmt(x, dp(xs_)) }));
  g.push(sv('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: o.xlab || '' }),
    sv('text', { x: 12, y: (Tp + H - B) / 2, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, transform: `rotate(-90 12 ${(Tp + H - B) / 2})`, text: o.ylab || '' }),
    sv('line', { x1: L, x2: L, y1: Tp, y2: H - B, stroke: '#3a3f47' }), sv('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: '#3a3f47' }));
  const labs = []; // reference-line labels go on top of the data, with a halo so a line under them never hides them
  for (const m of o.marks || []) { g.push(sv('line', { x1: X(m.x), x2: X(m.x), y1: Tp, y2: H - B, stroke: '#555b64', 'stroke-dasharray': '4 4' })); const nearR = X(m.x) > W - R - 6 * String(m.label).length; labs.push(sv('text', { x: X(m.x) + (nearR ? -4 : 4), 'text-anchor': nearR ? 'end' : null, y: m.low ? H - B - 6 : Tp + 10, class: 'halo', fill: 'var(--text-secondary)', 'font-size': 10, text: m.label })); }
  for (const h of o.hlines || []) { g.push(sv('line', { x1: L, x2: W - R, y1: Y(h.y), y2: Y(h.y), stroke: h.color || 'var(--critical)', 'stroke-width': 1.2, 'stroke-dasharray': '6 4' })); labs.push(sv('text', { x: h.left ? L + 4 : W - R - 4, y: Y(h.y) - 5, 'text-anchor': h.left ? 'start' : 'end', class: 'halo', fill: 'var(--text-secondary)', 'font-size': 10, text: h.label })); }
  series.forEach((s, i) => {
    const c = s.color || SERIES[i % SERIES.length], pts = s.pts.map(p => `${X(p[0])},${Y(p[1])}`);
    if (s.fill) g.push(sv('polygon', { points: [`${X(s.pts[0][0])},${Y(Math.max(lo, 0))}`, ...pts, `${X(s.pts[s.pts.length - 1][0])},${Y(Math.max(lo, 0))}`].join(' '), fill: c, 'fill-opacity': 0.12 }));
    g.push(sv('polyline', { points: pts.join(' '), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-dasharray': s.dash || null, 'stroke-linejoin': 'round' }));
    if (s.marks) for (const p of s.pts) g.push(sv('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4, fill: 'var(--surface-1)', stroke: c, 'stroke-width': 2 }));
  });
  g.push(...labs);
  for (const p of o.points || []) g.push(sv('circle', { cx: X(p.x), cy: Y(p.y), r: 4.5, fill: p.color || 'var(--text-primary)', stroke: 'var(--surface-1)', 'stroke-width': 2 }),
    p.label ? (() => { const end = p.a === 'end' || (p.a == null && X(p.x) + 8 + String(p.label).length * 6 > W - 4), below = Y(p.y) - 8 < 12; // keep the label inside the plot
      return sv('text', { x: X(p.x) + (end ? -8 : 8), y: Y(p.y) + (below ? 16 : -8), 'text-anchor': end ? 'end' : 'start', class: 'halo', fill: 'var(--text-secondary)', 'font-size': 10, text: p.label }); })() : null);
  const cross = sv('line', { y1: Tp, y2: H - B, stroke: 'var(--text-primary)', 'stroke-width': 1, opacity: 0 });
  const hit = sv('rect', { x: L, y: Tp, width: W - L - R, height: H - Tp - B, fill: 'transparent' });
  const move = e => {
    const r = svg.getBoundingClientRect(), tx = xlo + ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (xhi - xlo);
    if (tx < xlo || tx > xhi) return;
    const x = UX(tx), on = s => !o.logx || (x >= s.pts[0][0] && x <= s.pts[s.pts.length - 1][0]);
    const yAt = s => o.logx ? interp(s.pts.map(p => [TX(p[0]), p[1]]), tx) : interp(s.pts, x);
    cross.setAttribute('x1', X(x)); cross.setAttribute('x2', X(x)); cross.setAttribute('opacity', 0.6);
    showTip(e, [el('div', { class: 'tl', text: `${o.xlab || 'x'}: ${o.xfmt ? o.xfmt(x) : fmt(x, dp(xs_ / 10))}` }), ...series.filter(on).map(s => el('div', { class: 'tv' }, el('span', { class: 'swatch', style: `border-color:${s.color || SERIES[series.indexOf(s) % SERIES.length]}` }), `${s.label}: ${o.yfmt ? o.yfmt(yAt(s)) : fmt(yAt(s), 3) + (o.unit ? ' ' + o.unit : '')}`))]);
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); hideTip(); });
  svg.replaceChildren(...g, cross, hit);
  return series.length > 1 ? el('div', { class: 'legend th-legend' }, series.map((s, i) => el('span', {}, el('i', { class: 'swatch', style: `border-color:${s.color || SERIES[i % SERIES.length]};${s.dash ? 'border-top-style:dashed' : ''}` }), s.label))) : null;
}
// Idealised engineering stress–strain curve (strain %, stress MPa) through data-sheet points.
// metal: Ramberg–Osgood to the tensile strength at uniform strain, then a gentle necking drop to elongation at break.
// polymer: tanh curve with the initial modulus through the break point (or the yield point, then straight to break).
function stressStrain({ E, su, eu, sy, ey, metal }) {
  const pts = [], N = 60;
  if (metal) {
    const eU = Math.max(sy / E * 100 + 0.2, eu * 0.55), epU = eU / 100 - su / E;
    if (!(su > sy * 1.01) || epU <= 0.002) { const ee = sy / E * 100; for (let i = 0; i <= N; i++) pts.push([ee * i / N, sy * i / N]); pts.push([eu, sy]); return pts; }
    const n = Math.log(epU / 0.002) / Math.log(su / sy);
    for (let i = 0; i <= N; i++) { const s = su * i / N; pts.push([(s / E + 0.002 * (s / sy) ** n) * 100, s]); }
    for (let i = 1; i <= 12; i++) { const t = i / 12; pts.push([eU + (eu - eU) * t, su * (1 - 0.12 * t * t)]); }
    return pts;
  }
  const fitA = (s, e) => { if (E * e / 100 <= s * 1.02) return null; let lo = s, hi = s * 50; for (let k = 0; k < 80; k++) { const A = (lo + hi) / 2; if (A * Math.tanh(E * e / 100 / A) < s) lo = A; else hi = A; } return (lo + hi) / 2; };
  const [s1, e1] = sy && ey ? [sy, ey] : [su, eu], A = fitA(s1, e1);
  for (let i = 0; i <= N; i++) { const e = e1 * i / N; pts.push([e, A ? A * Math.tanh(E * e / 100 / A) : s1 * i / N]); }
  if (sy && ey && eu > ey) pts.push([eu, su]);
  return pts;
}
const chartBox = () => { const svg = sv('svg', { role: 'img' }); return { svg, node: el('div', { class: 'chart-wrap' }, svg) }; };

// ---------- ⓘ markers on diagrams: tap one to see what that part is and what it is for (texts in info.js) ----------
const INFO = {};
const infoDefs = o => Object.assign(INFO, o);
function ii(x, y, key) {
  return sv('g', { class: 'ifo', 'data-k': key, transform: `translate(${x} ${y})`, tabindex: '0', role: 'button', 'aria-label': `What is ${INFO[key]?.t || 'this'}?` },
    sv('circle', { r: 16, class: 'ifo-hit' }), sv('circle', { r: 8 }), sv('text', { y: 4, 'text-anchor': 'middle', text: 'i' }));
}
const pop = el('div', { class: 'ifo-pop', role: 'dialog', 'aria-live': 'polite', hidden: true });
document.body.append(pop);
let popFor = null;
function hideInfo() { pop.hidden = true; popFor?.classList.remove('on'); popFor = null; }
function showInfo(g) {
  const d = INFO[g.dataset.k]; if (!d) return;
  if (popFor === g) { hideInfo(); return; }
  hideInfo(); popFor = g; g.classList.add('on');
  const line = (k, t) => t ? el('p', {}, el('span', { class: 'k', text: k }), t) : null;
  pop.replaceChildren(el('div', { class: 'ifo-head' }, el('b', { text: d.t }), el('button', { class: 'icon-btn', type: 'button', text: '✕', 'aria-label': 'Close', onclick: hideInfo })),
    el('p', { text: d.d }), line('Used for: ', d.use), line('Check: ', d.chk));
  pop.hidden = false;
  const r = g.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  // below, above, right or left of the marker: the first place it fits without covering the marker
  const cx = Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)), cy = Math.max(8, Math.min(innerHeight - ph - 8, r.top + r.height / 2 - ph / 2));
  const f = (g.closest('.chart-wrap') || g.ownerSVGElement)?.getBoundingClientRect() || r, fx = Math.max(8, Math.min(innerWidth - pw - 8, f.left + f.width / 2 - pw / 2));
  const spots = [[fx, f.bottom + 8], [fx, f.top - ph - 8], [f.right + 8, cy], [f.left - pw - 8, cy], // outside the figure first, so it stays in view
    [cx, r.bottom + 8], [cx, r.top - ph - 8], [r.right + 8, cy], [r.left - pw - 8, cy]];
  const [x, y] = spots.find(([x, y]) => x >= 8 && y >= 8 && x + pw <= innerWidth - 8 && y + ph <= innerHeight - 8) || [cx, Math.max(8, innerHeight - ph - 8)];
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
document.addEventListener('click', e => { const g = e.target.closest?.('.ifo'); if (g) { e.stopPropagation(); e.preventDefault(); showInfo(g); } else if (!pop.contains(e.target)) hideInfo(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideInfo(); else if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.ifo')) { e.preventDefault(); showInfo(e.target.closest('.ifo')); } });
addEventListener('scroll', () => popFor && hideInfo(), true);

// ---------- links between pages: a calculator publishes its results; others offer a chip to use them ----------
const LINKS = Object.assign({}, store.get('links', {}));
function linkPut(key, data) { const old = JSON.stringify(LINKS[key]?.d); if (old === JSON.stringify(data)) return; LINKS[key] = { d: data, at: Date.now() }; store.set('links', LINKS); document.dispatchEvent(new CustomEvent('cms:link', { detail: key })); }
const linkGet = key => LINKS[key]?.d || null;
// srcs: [[key, label, d => summary text, d => apply]]; hidden until one of them has results
function linkRow(srcs, text = 'Use results from another page') {
  const box = el('div', { class: 'link-row' });
  const draw = () => { const av = srcs.filter(s => LINKS[s[0]]); box.hidden = !av.length;
    box.replaceChildren(el('div', { class: 'chips-label', text }), el('div', { class: 'chips' }, av.map(([k, lab, desc, apply]) => el('button', { class: 'chip link-chip', type: 'button', title: 'Copies these values into the fields below',
      onclick: e => { apply(LINKS[k].d); const b = e.currentTarget; b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 900); } }, el('b', { text: '↳ ' + lab }), ' ' + desc(LINKS[k].d))))); };
  document.addEventListener('cms:link', draw); draw(); return box;
}
window.CMS.ui = { opt, tile, field, card, verdict, note, num, sel, controls, tiles, chips, bind, state, lineChart, chartBox, interp, niceStep, stressStrain, span, ii, infoDefs, info: INFO, linkPut, linkGet, linkRow };
})();
