/* Mechanical: Tolerance stack-up (Fasteners & fits group). A one-dimensional stack of dimensions around a loop to a gap:
   worst case, root-sum-square, statistical with process capability (Cp), inflated RSS and a Monte Carlo run with a
   histogram, the share each dimension contributes, and a loop diagram. Plus position tolerances for floating and fixed
   fasteners (ASME Y14.5 / ISO 1101 practice) with the bonus tolerance at least material condition. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', BLUE = '#6cb4ff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s || 10.5, h: 1 })];
}
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const list = a => el('ul', { class: 'th-list' }, ...a.map(t => el('li', { text: t })));
const presetRow = (key, st, P, apply, label) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => apply(P[st.preset])));
const erf = x => { const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a); return s * y; };
const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// rows: { n name, nom, up (upper deviation, e.g. +0.1), lo (lower deviation, e.g. −0.1), dir +1 / −1 }
function stackCalc(rows, o) {
  const R = rows.map(r => { const t = Math.abs(r.up - r.lo) / 2, mean = r.nom + (r.up + r.lo) / 2; return { ...r, t, mean }; });
  const nom = R.reduce((s, r) => s + r.dir * r.nom, 0), mean = R.reduce((s, r) => s + r.dir * r.mean, 0);
  const wc = R.reduce((s, r) => s + r.t, 0), rss = Math.sqrt(R.reduce((s, r) => s + r.t * r.t, 0)), cp = o.cp || 1;
  const sig = Math.sqrt(R.reduce((s, r) => s + (r.t / (3 * cp)) ** 2, 0));
  const lo = o.gmin, hi = o.gmax, has = Number.isFinite(lo) && Number.isFinite(hi) && hi > lo;
  const pOut = sig > 0 && has ? Phi((lo - mean) / sig) + 1 - Phi((hi - mean) / sig) : 0;
  const share = R.map(r => ({ n: r.n, wc: wc ? r.t / wc : 0, rss: rss ? r.t * r.t / rss ** 2 : 0 }));
  const meth = [['Worst case', wc], ['Root sum square (RSS)', rss], ['Inflated RSS (× 1.5)', 1.5 * rss], [`Statistical, ±3σ at Cp ${fmt(cp, 2)}`, 3 * sig]].map(([n, t]) => ({ n, t, min: mean - t, max: mean + t, ok: !has || (mean - t >= lo - 1e-12 && mean + t <= hi + 1e-12) }));
  const Cpk = sig > 0 && has ? Math.min(hi - mean, mean - lo) / (3 * sig) : null;
  return { R, nom, mean, wc, rss, sig, pOut, ppm: pOut * 1e6, share, meth, Cpk, has };
}
function monteCarlo(rows, o, N = 20000) {
  const r = rng(12345), gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const cp = o.cp || 1, R = rows.map(x => ({ d: x.dir, m: x.nom + (x.up + x.lo) / 2, t: Math.abs(x.up - x.lo) / 2 })), out = new Float64Array(N);
  for (let i = 0; i < N; i++) { let g = 0; for (const x of R) g += x.d * (x.m + (o.dist === 'uniform' ? (2 * r() - 1) * x.t : gauss() * x.t / (3 * cp))); out[i] = g; }
  let bad = 0; if (Number.isFinite(o.gmin) && Number.isFinite(o.gmax)) for (const g of out) if (g < o.gmin || g > o.gmax) bad++;
  let mn = Infinity, mx = -Infinity, s = 0; for (const g of out) { mn = Math.min(mn, g); mx = Math.max(mx, g); s += g; }
  const mean = s / N; let v = 0; for (const g of out) v += (g - mean) ** 2;
  return { out, bad, frac: bad / N, mn, mx, mean, sd: Math.sqrt(v / (N - 1)), N };
}
const TPRE = {
  float: { name: 'Bearing end float in a housing', gmin: 0.1, gmax: 0.9, rows: [['Housing bore depth', 41, 0.1, 0, 1], ['Bearing width', 12, 0, -0.12, -1], ['Spacer', 15, 0.05, -0.05, -1], ['Bearing width', 12, 0, -0.12, -1], ['Circlip thickness', 1.5, 0, -0.06, -1]] },
  board: { name: 'Circuit board in an enclosure', gmin: 0.5, gmax: 3.5, rows: [['Enclosure inside length', 100, 0.3, -0.3, 1], ['Locating rib', 2, 0.1, -0.1, -1], ['Board length', 96, 0.2, -0.2, -1]] },
  hinge: { name: 'Hinge knuckle side clearance', gmin: 0.05, gmax: 0.5, rows: [['Slot between the leaf knuckles', 20, 0.1, 0, 1], ['Centre knuckle width', 19.6, 0, -0.1, -1], ['Thrust washer', 0.2, 0.02, -0.02, -1]] },
  bolt: { name: 'Bolt sticking out through a stack', gmin: 2, gmax: 8, rows: [['Bolt length under head', 30, 0.4, -0.4, 1], ['Washer', 1.6, 0.2, -0.2, -1], ['Plate', 6, 0.15, -0.15, -1], ['Composite laminate', 4.2, 0.3, -0.3, -1], ['Bracket', 8, 0.1, -0.1, -1], ['Nut height', 6.5, 0, -0.36, -1]] },
  tool: { name: 'Part edge to tool stop (composite)', gmin: 0.2, gmax: 1.5, rows: [['Tool stop position', 250, 0.05, -0.05, 1], ['Trimmed part length', 249, 0.5, -0.5, -1], ['Locating pin to edge', 0.2, 0.05, -0.05, -1]] },
};
const rowObj = r => ({ n: r[0], nom: r[1], up: r[2], lo: r[3], dir: r[4] });
function stackCard() {
  const st = state('mech.ts', { preset: 'float', gmin: TPRE.float.gmin, gmax: TPRE.float.gmax, cp: 1, dist: 'normal', rows: TPRE.float.rows.map(rowObj) });
  const I = { gmin: num(st.gmin, { 'data-blank': '1' }), gmax: num(st.gmax), cp: num(st.cp, { min: 0.3, max: 3 }), dist: sel(st.dist, [['normal', 'Normal (±3σ = tolerance ÷ Cp)'], ['uniform', 'Uniform (anywhere in the band)']]) };
  const ctl = el('div'), rowsBox = el('div', { class: 'ts-rows' }), out = el('div'), fig = figBox(), ch = chartBox(), lg = el('div'), shareBox = el('div');
  const save = () => store.set('mech.ts', st);
  function rowsUI() {
    const head = el('div', { class: 'ts-row ts-head' }, ...['Dimension', 'Nominal', 'Upper dev.', 'Lower dev.', 'Direction', ''].map(t => el('span', { text: t })));
    rowsBox.replaceChildren(head, ...st.rows.map((r, i) => {
      const inp = (k, o = {}) => { const n = k === 'n' ? el('input', { type: 'text', value: r.n, 'aria-label': 'Dimension name' }) : num(r[k], { 'aria-label': k, ...o });
        n.addEventListener('input', () => { if (k === 'n') r.n = n.value; else { if (n.value === '' || !Number.isFinite(+n.value)) return; r[k] = +n.value; } save(); compute(); }); return n; };
      const d = sel(r.dir, [[1, '+ adds'], [-1, '− takes']]); d.addEventListener('change', () => { r.dir = +d.value; save(); compute(); });
      const del = el('button', { class: 'ts-btn', type: 'button', text: '✕', title: 'Remove this dimension', onclick: () => { st.rows.splice(i, 1); save(); rowsUI(); compute(); } });
      return el('div', { class: 'ts-row' }, inp('n'), inp('nom'), inp('up'), inp('lo'), d, st.rows.length > 1 ? del : el('span'));
    }), el('button', { class: 'ts-btn ts-add', type: 'button', text: '+ Add a dimension', onclick: () => { st.rows.push({ n: `Dimension ${st.rows.length + 1}`, nom: 10, up: 0.1, lo: -0.1, dir: -1 }); save(); rowsUI(); compute(); } }));
  }
  function compute() {
    ctl.replaceChildren(controls(field('Smallest gap allowed (mm)', I.gmin, 'blank = no limit'), field('Largest gap allowed (mm)', I.gmax), field('Process capability Cp', I.cp, '1.0: tolerance = ±3σ; 1.33 is a good shop'), field('Monte Carlo spread', I.dist)));
    const o = { gmin: st.gmin === '' ? NaN : +st.gmin, gmax: st.gmax === '' ? NaN : +st.gmax, cp: +st.cp, dist: st.dist }, c = stackCalc(st.rows, o), mc = monteCarlo(st.rows, o);
    const wc = c.meth[0], rs = c.meth[1];
    out.replaceChildren(tiles(tile('Nominal gap', fmt(c.nom, 3), 'mm', c.mean !== c.nom ? `mean ${fmt(c.mean, 3)} mm (unequal deviations)` : 'all dimensions at nominal'),
      tile('Worst case', `${fmt(wc.min, 3)} to ${fmt(wc.max, 3)}`, 'mm', `± ${fmt(c.wc, 3)}: every part at its limit`), tile('RSS', `${fmt(rs.min, 3)} to ${fmt(rs.max, 3)}`, 'mm', `± ${fmt(c.rss, 3)}`),
      c.has ? tile('Out of limits (statistical)', c.ppm < 0.1 ? '< 0.1' : fmt(c.ppm, c.ppm < 10 ? 1 : 0), 'ppm', `Cpk ${fmt(c.Cpk, 2)}`) : null,
      c.has ? tile('Out of limits (Monte Carlo)', fmt(mc.frac * 100, mc.frac < 0.01 ? 3 : 2), '%', `${mc.bad} of ${mc.N} builds`) : null, tile('Monte Carlo spread', `${fmt(mc.mn, 3)} to ${fmt(mc.mx, 3)}`, 'mm', `σ ${fmt(mc.sd, 4)} mm`)),
      table(['Method', '±', 'Gap from', 'to', 'Within limits'], c.meth.map(m => [m.n, fmt(m.t, 3), fmt(m.min, 3), fmt(m.max, 3), c.has ? (m.ok ? 'yes' : 'no') : '–'])),
      c.has ? verdict(wc.ok ? 'Fits even with every part at its worst limit: safe for any quantity.' : c.meth[3].ok ? `Worst case can go out of limits, but statistically only about ${c.ppm < 1 ? 'under 1' : fmt(c.ppm, 0)} in a million builds (if each process is centred and capable). Fine for volume production; tighten for small batches or safety parts.` : `Out of limits even statistically (${fmt(c.ppm, 0)} ppm): tighten the biggest contributors below, or change the design so fewer dimensions are in the loop.`, wc.ok ? 'good' : c.meth[3].ok ? 'warn' : 'bad') : null);
    fig.replaceChildren(loopSvg(st.rows, c, o));
    const bins = 40, w = (mc.mx - mc.mn) / bins || 1, h = new Array(bins).fill(0); for (const g of mc.out) h[Math.min(bins - 1, Math.floor((g - mc.mn) / w))]++;
    const pts = []; h.forEach((v, i) => { pts.push([mc.mn + i * w, v / mc.N * 100], [mc.mn + (i + 1) * w, v / mc.N * 100]); });
    const close = Number.isFinite(o.gmin) && Number.isFinite(o.gmax) && (o.gmax - o.gmin) < 0.12 * (Math.max(mc.mx, o.gmax) - Math.min(mc.mn, o.gmin));
    const marks = [Number.isFinite(o.gmin) ? { x: o.gmin, label: close ? '' : 'min' } : null, Number.isFinite(o.gmax) ? { x: o.gmax, label: close ? 'limits' : 'max' } : null].filter(Boolean);
    lg.replaceChildren(lineChart(ch.svg, [{ label: 'Builds', pts, fill: true }], { xlab: 'Gap (mm)', ylab: '% of builds', H: 180, ylo: 0, marks, ...(() => { const a = Math.min(mc.mn, Number.isFinite(o.gmin) ? o.gmin : Infinity), b = Math.max(mc.mx, Number.isFinite(o.gmax) ? o.gmax : -Infinity), pad = (b - a) * 0.12 || 0.01; return { xlo: a - pad, xhi: b + pad }; })() }) || '');
    shareBox.replaceChildren(shareSvg(c));
  }
  function apply(p) { st.rows = p.rows.map(rowObj); st.gmin = p.gmin; st.gmax = p.gmax; I.gmin.value = p.gmin; I.gmax.value = p.gmax; save(); rowsUI(); compute(); }
  bind('mech.ts', st, I, compute); rowsUI(); compute();
  return card('Tolerance stack-up', 'worst case, RSS, statistical and Monte Carlo', presetRow('mech.ts', st, TPRE, apply, 'Assembly (sets the dimensions and the gap limits)'), h4('Dimensions around the loop'), rowsBox, ctl, fig, out,
    h4('Which dimensions matter (share of the spread)'), shareBox, h4(`Monte Carlo: 20,000 builds`), ch.node, lg,
    note('Each dimension becomes a mean (nominal + average of its deviations) and a half-band t. Worst case: ± Σt. RSS: ± √Σt², valid for many independent, centred dimensions. Statistical: each t is ±3σ ÷ Cp; the gap is normal with σ = √Σσᵢ². Inflated RSS (× 1.5) allows for processes that drift. Tighten the dimensions with the largest RSS share first: halving a small one hardly helps.'));
}
function loopSvg(rows, c, o) {
  const n = rows.length, rh = 28, top = 52, H = top + (n + 1) * rh + 34, k = [];
  let x = 0; const xs = [0]; for (const r of rows) { x += r.dir * r.nom; xs.push(x); }
  const lo = Math.min(...xs), hi = Math.max(...xs), sc = 440 / (hi - lo || 1), X = v => 80 + (v - lo) * sc;
  k.push(title(16, 20, 'Stack-up loop: each dimension in turn, ending at the gap'));
  k.push(ln(X(0), top - 10, X(0), top + (n + 1) * rh, { c: DIM, d: '3 3' }), T(X(0), top - 14, 'start', { s: 10 }), ii(X(0) + 26, top - 18, 'tsdatum'));
  let neg = false;
  rows.forEach((r, i) => {
    const y = top + i * rh + 14, a = X(xs[i]), b = X(xs[i + 1]), col = r.dir > 0 ? GREEN : AMBER;
    k.push(ln(b, y - 12, b, y + 16, { c: '#3a3f47', d: '2 3' }));
    if (Math.abs(b - a) > 6) k.push(...arrow(a, y, b, y, col, 2)); else k.push(sv('circle', { cx: a, cy: y, r: 3, fill: col }));
    const t = `${r.dir > 0 ? '+' : '−'} ${r.n} ${fmt(r.nom, 3)} ${r.up === -r.lo ? `±${fmt(r.up, 3)}` : `+${fmt(r.up, 3)}/${fmt(r.lo, 3)}`}`;
    const mid = Math.max(70 + t.length * 2.8, Math.min(560 - t.length * 2.8, (a + b) / 2));
    k.push(T(mid, y - 5, t, { s: 10, c: INK, h: 1 }));
    if (r.dir < 0 && !neg) { neg = true; k.push(ii(Math.min(586, mid + t.length * 2.9 + 12), y - 9, 'tsdir')); }
  });
  const y = top + n * rh + 14, a = X(0), b = X(xs[n]), bad = c.has && !c.meth[0].ok, col = c.has ? (c.meth[0].ok ? GREEN : c.meth[3].ok ? AMBER : RED) : BLUE;
  if (Math.abs(b - a) > 6) k.push(...arrow(a, y, b, y, col, 3)); else k.push(sv('circle', { cx: a, cy: y, r: 4, fill: col }));
  const gt = `gap ${fmt(c.nom, 3)} (worst case ${fmt(c.meth[0].min, 3)} to ${fmt(c.meth[0].max, 3)})`;
  k.push(T(Math.max(70 + gt.length * 2.8, Math.min(560 - gt.length * 2.8, (a + b) / 2)), y + 18, gt, { s: 10.5, c: bad ? RED : INK, w: 600, h: 1 }));
  k.push(ii(Math.min(586, Math.max(70 + gt.length * 2.8, Math.min(560 - gt.length * 2.8, (a + b) / 2)) + gt.length * 2.9 + 14), y + 14, 'tsgap'));
  k.push(T(16, H - 8, 'Green adds to the gap, amber takes from it. Arrow lengths to scale.', { a: 'start', s: 10 }));
  return mk(600, H, 'Tolerance stack-up loop', k);
}
function shareSvg(c) {
  const n = c.share.length, rh = 22, H = 30 + n * rh + 10, k = [], w = 260, x0 = 250;
  k.push(T(16, 18, 'Dimension', { a: 'start', s: 10.5, c: INK, w: 600 }), T(x0, 18, 'share of RSS spread (t² ÷ Σt²)', { a: 'start', s: 10.5, c: INK, w: 600 }), ii(x0 + 196, 14, 'tsshare'));
  const mx = Math.max(...c.share.map(s => s.rss), 1e-9);
  c.share.forEach((s, i) => { const y = 30 + i * rh;
    k.push(T(16, y + 14, s.n.length > 34 ? s.n.slice(0, 33) + '…' : s.n, { a: 'start', s: 10.5 }), sv('rect', { x: x0, y: y + 4, width: Math.max(1, s.rss / mx * w), height: rh - 8, rx: 2, fill: s.rss === mx ? AMBER : BLUE }),
      T(x0 + Math.max(1, s.rss / mx * w) + 6, y + 15, `${fmt(s.rss * 100, 0)}%`, { a: 'start', s: 10, c: INK })); });
  return mk(600, H, 'Contribution of each dimension', k);
}

// ---------- position tolerance for fasteners ----------
function posCalc(s) {
  const F = s.F, H = s.H;
  const floating = H - F, fixed = s.mode === 'fixed' ? H - F - s.T2 : null, T = s.mode === 'fixed' ? fixed : floating, bonus = s.Hmax - H;
  return { floating, fixed, T, bonus, lmc: T + bonus, proj: s.mode === 'fixed' };
}
function posCard() {
  const st = state('mech.tp', { mode: 'floating', F: 8, H: 9, Hmax: 9.2, T2: 0.2 });
  const I = { mode: sel(st.mode, [['floating', 'Floating: clearance holes in both parts, bolt and nut'], ['fixed', 'Fixed: one part tapped or has a pressed pin']]), F: num(st.F, { min: 0.1 }), H: num(st.H, { min: 0.1 }), Hmax: num(st.Hmax, { min: 0.1 }), T2: num(st.T2, { min: 0 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    const c = posCalc(st);
    ctl.replaceChildren(controls(field('Fastener type', I.mode), field('Fastener largest Ø F (mm)', I.F, 'thread major Ø'), field('Clearance hole smallest Ø H (mm)', I.H, 'at maximum material'), field('Clearance hole largest Ø (mm)', I.Hmax, 'at least material'),
      st.mode === 'fixed' ? field('Position tolerance of the tapped hole (mm)', I.T2) : null));
    out.replaceChildren(tiles(tile(st.mode === 'fixed' ? 'Position tolerance, clearance hole' : 'Position tolerance, each part', fmt(c.T, 3), 'mm Ø', st.mode === 'fixed' ? 'T1 = H − F − T2' : 'T = H − F'), tile('Bonus at least material', fmt(c.bonus, 3), 'mm', 'hole larger than its smallest size'), tile('Total at least material', fmt(c.lmc, 3), 'mm Ø', 'when the hole is at its largest')),
      c.T <= 0 ? verdict('No room for position error: use a larger clearance hole or a smaller fastener.', 'bad') : null,
      c.proj ? note('Fixed fasteners: specify a projected tolerance zone (Ⓟ) on the tapped hole at least as high as the clamped part, or a tilted thread can still clash with the clearance hole.') : null,
      note('Write it on the drawing as ⌖ Ø T Ⓜ with datum references: the Ⓜ (maximum material) modifier gives the bonus tolerance automatically as the hole grows.'));
  }
  bind('mech.tp', st, I, render); render();
  return card('Fastener position tolerance', 'floating and fixed fastener formulas', ctl, out);
}

function refCard() {
  return card('Stack-up reference', 'methods, process capability and typical tolerances',
    h4('Methods'),
    table(['Method', 'Gap spread', 'Use'], [['Worst case', '± Σt', 'few parts, low volume, safety-critical fits'], ['RSS', '± √Σt²', 'many parts, high volume, centred processes'], ['Inflated RSS', '± 1.5·√Σt²', 'volume production where processes drift'], ['Monte Carlo', 'simulated', 'odd distributions, non-linear stacks']]),
    h4('Process capability'),
    table(['Cp (centred)', 'Tolerance in σ', 'Parts out (ppm)'], [['0.67', '±2σ', '45,500'], ['1.0', '±3σ', '2,700'], ['1.33', '±4σ', '63'], ['1.67', '±5σ', '0.57'], ['2.0', '±6σ', '0.002']]),
    h4('Typical tolerances (first estimate)'),
    table(['Process', 'Typical ±'], [['CNC machined', '0.02–0.1 mm'], ['Ground or reamed', '0.005–0.02 mm'], ['Sheet metal bent', '0.2–0.5 mm'], ['Injection moulded', '0.1–0.3 mm'], ['Composite moulded, tool side', '0.2–0.5 mm'], ['Composite trimmed edge', '0.3–1 mm'], ['Casting (sand)', '0.5–2 mm'], ['3D printed (FDM)', '0.2–0.5 mm']]),
    h4('Good practice'),
    list(['Draw the loop: start at a datum, go round the parts and end at the gap; the shortest loop is the best design.', 'Fewer parts in the loop means a tighter gap for the same tolerances: dimension parts from the faces that touch.', 'Adjust instead of tolerance: shims, slots or a set screw take a stack out of the loop entirely.',
      'RSS assumes independent, centred processes: parts from one batch or one tool are not independent.', 'Include temperature: different expansion of aluminium and steel can use up the whole gap.']),
    note('RSS and statistical methods as in ASME Y14.5 practice and Fortini, Quality Control and Tolerancing; position formulas from ASME Y14.5 (floating and fixed fastener).'));
}

$('#view-tstack')?.replaceChildren(grid(col(stackCard()), col(posCard(), refCard())));
window.CMS.tstack = { stackCalc, monteCarlo, posCalc, Phi };

})();
