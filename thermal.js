/* Thermal expansion of fits: shared engine, material pickers and clearance-vs-temperature chart.
   Used by the Mechanical toolkit (Fits tab) and the Composite "Tooling fits" tab.
   Free, uniform expansion: a diameter D at temperature T is D·(1 + α·(T − T0)). */
(() => {
const stepRange = window.CMS.ui.span;
'use strict';
const { el, sv, fmt, store, showTip, hideTip, SERIES } = window.CMS;
const $ = (s, r = document) => r.querySelector(s);
const opt = (v, t, sel) => el('option', { value: v, text: t, selected: sel ? true : null });
const tile = (k, v, unit, d, cls) => el('div', { class: 'tile' + (cls ? ' ' + cls : '') }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null), d ? el('div', { class: 'd', text: d }) : null);
const field = (label, control, hint) => el('label', { class: 'field' }, label, control, hint ? el('span', { class: 'hint', text: hint }) : null);
const num = (v, o = {}) => el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: v, ...o });
const um = v => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0)}`;

const TH = window.THERM = {};
let MATS = [], SRC = {}, ADH = [];
TH.ready = Promise.all(['data/materials.json', 'data/tooling.json', 'data/adhesives.json'].map(u => fetch(u).then(r => r.json()))).then(([m, t, a]) => {
  MATS = [
    ...t.items.map(i => ({ id: i.id, name: i.name, group: i.group, cte: i.cte, E: i.E, nu: i.nu, tmax: i.tmax, ys: null, est: !!i.estimate, src: i.source, note: i.note })),
    ...m.items.filter(i => i.properties.cte_umK).map(i => ({ id: i.id, name: i.name, group: i.group, cte: i.properties.cte_umK.value, E: i.properties.modulus_GPa.value,
      nu: i.properties.poisson.value, tmax: i.properties.tmax_C.value, ys: i.properties.yield_MPa.value, src: i.properties.cte_umK.source })),
  ];
  SRC = { ...t.sources, ...m.sources };
  ADH = a.adhesives.filter(x => x.status === 'collected');
});
TH.mats = () => MATS;
TH.adhesives = () => ADH;
TH.sources = () => SRC;

// ----- ISO 286 limits (from mech.js), µm -----
function shaftLim(letter, g, D) { return window.CMS.fits.shaftLimits(letter, g, D); }
function holeLim(letter, g, D) { // D–H holes: EI = −es of the matching shaft letter
  const it = window.CMS.fits.itv(g, D), EI = letter === 'H' ? 0 : -shaftLim(letter.toLowerCase(), g, D).es;
  return { EI, ES: EI + it };
}
TH.shaftLim = shaftLim; TH.holeLim = holeLim;
TH.tolSelect = (kind, value) => { // kind 'hole' | 'shaft'; value like 'H7' or 'g6'
  const letters = kind === 'hole' ? ['D', 'E', 'F', 'G', 'H'] : ['c', 'd', 'e', 'f', 'g', 'h', 'js', 'k', 'm', 'n', 'p', 'r', 's'];
  const grades = [5, 6, 7, 8, 9, 10, 11];
  return el('select', {}, ...letters.flatMap(l => grades.map(g => opt(l + g, l + g, l + g === value))));
};
TH.parseTol = v => { const m = /^([A-Za-z]+)(\d+)$/.exec(v); return [m[1], +m[2]]; };
TH.limits = (kind, tol, D) => { const [l, g] = TH.parseTol(tol); return kind === 'hole' ? holeLim(l, g, D) : shaftLim(l, g, D); };

// ----- material picker: library + Ply builder layup + custom CTE -----
// returns { node, get() -> { name, ax, ay, E, nu, tmax, ys, iso, est, src, note } }
TH.matPicker = (key, defId, o = {}) => {
  const st = store.get('th.' + key, { id: defId, cte: 20 });
  const groups = [...new Set(MATS.map(m => m.group))].sort((a, b) => (b === 'Tooling board') - (a === 'Tooling board'));
  const sel = el('select', {},
    o.laminate ? opt('layup', 'Ply builder layup (calculated)', st.id === 'layup') : null,
    ...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.group === g).map(m => opt(m.id, `${m.name} · ${fmt(m.cte, 1)}`, m.id === st.id)))),
    opt('custom', 'Custom CTE…', st.id === 'custom'));
  if (![...sel.options].some(x => x.selected)) sel.value = defId;
  const cteIn = num(st.cte, { min: -5, max: 300, 'aria-label': 'Custom CTE µm/m·K' });
  const customBox = el('div', { class: 'custom-cte' }, cteIn, el('span', { class: 'hint', text: 'µm/m·K' }));
  const info = el('div', { class: 'hint mat-info' });
  const wrap = el('div', { class: 'mat-pick' }, sel, customBox, info);
  let onchange = () => {};
  function get() {
    const id = sel.value;
    if (id === 'layup') {
      const L = window.CMS.laminate();
      if (L) return { name: L.label, ax: L.ax, ay: L.ay, E: 50, nu: 0.3, tmax: null, iso: Math.abs(L.ax - L.ay) < 0.05, est: true, note: 'CTE estimated from your Ply builder layup (micromechanics + CLT).' };
      const q = MATS.find(m => m.id === 'cfrp-qi');
      return { name: q.name + ' (no layup yet)', ax: q.cte, ay: q.cte, E: q.E, nu: q.nu, tmax: q.tmax, iso: true, est: true, note: 'Build a layup in the Ply builder to use its CTE; using typical quasi-isotropic CFRP.' };
    }
    if (id === 'custom') return { name: `Custom (${fmt(+cteIn.value, 1)} µm/m·K)`, ax: +cteIn.value, ay: +cteIn.value, E: 10, nu: 0.3, tmax: null, iso: true, custom: true };
    const m = MATS.find(x => x.id === id);
    return { name: m.name, ax: m.cte, ay: m.cte, E: m.E, nu: m.nu, tmax: m.tmax, ys: m.ys, iso: true, est: m.est, src: m.src, note: m.note };
  }
  function sync() {
    customBox.hidden = sel.value !== 'custom';
    const m = get();
    info.textContent = `${m.iso ? `α ${fmt(m.ax, 1)}` : `αx ${fmt(m.ax, 1)} · αy ${fmt(m.ay, 1)}`} µm/m·K${m.tmax ? ` · max ${fmt(m.tmax)} °C` : ''}${m.est ? ' · estimate' : ''}${m.src ? ' · sourced' : ''}${m.note ? ' · ' + m.note : ''}`;
    store.set('th.' + key, { id: sel.value, cte: +cteIn.value });
  }
  sel.addEventListener('change', () => { sync(); onchange(); });
  cteIn.addEventListener('input', () => { sync(); onchange(); });
  sync();
  return { node: wrap, get, on: f => { onchange = f; }, refresh: sync };
};

// ----- engine -----
// Diametral clearance (µm) at temperature T for a part (shaft/pin) of nominal D in a hole, given limits at T0.
// hole/shaft limits {lo, hi} in µm relative to D; αh, αs in µm/m·K. Returns { min, max } clearance (negative = interference).
TH.clearanceAt = (D, hole, shaft, ah, as, T, T0) => {
  const dT = T - T0, g = (dev, a) => (D + dev / 1000) * (1 + a * 1e-6 * dT) - D; // mm change incl. deviation
  return { min: (g(hole.lo, ah) - g(shaft.hi, as)) * 1000, max: (g(hole.hi, ah) - g(shaft.lo, as)) * 1000 };
};
TH.fitType = c => c.min >= 0 ? 'Clearance' : c.max <= 0 ? 'Interference' : 'Transition';
// Lamé: contact pressure (MPa) for diametral interference δ (mm) on a solid shaft in a hub of outer diameter Do
TH.lame = (delta, D, Do, hub, shaft, Di = 0) => { // Di: bore of a hollow shaft (0 = solid)
  if (delta <= 0) return 0;
  const kh = (Do * Do + D * D) / (Do * Do - D * D), ks = (D * D + Di * Di) / (D * D - Di * Di);
  return delta / (D * ((kh + hub.nu) / (hub.E * 1000) + (ks - shaft.nu) / (shaft.E * 1000)));
};

// ----- tolerance band diagram at temperature -----
// Bands are actual sizes relative to the nominal at the reference temperature (µm), so thermal growth moves them.
// holes: [{ label, a }] (two entries for an oval hole in a directional layup); temps: [{ T, label }]
TH.bands = (svg, D, hole, shaft, holes, as, T0, temps, names = { hole: 'Hole', shaft: 'Shaft' }) => {
  const W = 600, H = 300, L = 54, R = 10, Tp = 34, B = 40;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const size = (dev, a, T) => ((D + dev / 1000) * (1 + a * 1e-6 * (T - T0)) - D) * 1000;
  const cols = temps.map(t => ({ ...t, holes: holes.map(h => ({ ...h, lo: size(hole.lo, h.a, t.T), hi: size(hole.hi, h.a, t.T) })), shaft: { lo: size(shaft.lo, as, t.T), hi: size(shaft.hi, as, t.T) } }));
  const vals = cols.flatMap(c => [c.shaft.lo, c.shaft.hi, ...c.holes.flatMap(h => [h.lo, h.hi])]);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals); const pad = (hi - lo) * 0.12 || 5; lo -= pad; hi += pad;
  const Y = v => Tp + (hi - v) / (hi - lo) * (H - Tp - B), cw = (W - L - R) / cols.length;
  const step = niceStep((hi - lo) / 5), g = [];
  for (const v of stepRange(Math.ceil(lo / step) * step, hi, step)) g.push(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#2a2e35' }),
    sv('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: fmt(v, step < 1 ? 1 : 0) }));
  g.push(sv('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), stroke: 'var(--text-secondary)', 'stroke-width': 1.2 }),
    sv('text', { x: 12, y: (Tp + H - B) / 2, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, transform: `rotate(-90 12 ${(Tp + H - B) / 2})`, text: `µm from Ø${fmt(D)} at ${fmt(T0)} °C` }));
  const mm = v => (D + v / 1000).toFixed(3);
  cols.forEach((c, i) => {
    const x0 = L + i * cw, nh = c.holes.length, bw = Math.min(64, (cw - 30) / (nh + 1));
    g.push(sv('text', { x: x0 + cw / 2, y: 16, 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': 13, 'font-weight': 600, text: `${fmt(c.T)} °C` }),
      sv('text', { x: x0 + cw / 2, y: 29, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 10, text: c.label }));
    if (i) g.push(sv('line', { x1: x0, x2: x0, y1: Tp - 6, y2: H - B + 4, stroke: '#2a2e35' }));
    const start = x0 + (cw - bw * (nh + 1) - 8 * nh) / 2;
    c.holes.forEach((h, j) => {
      const x = start + j * (bw + 8);
      g.push(sv('rect', { x, width: bw, y: Y(h.hi), height: Math.max(2, Y(h.lo) - Y(h.hi)), fill: 'var(--series-1)', 'fill-opacity': 0.35, stroke: 'var(--series-1)', 'stroke-width': 1.5, rx: 3 }),
        sv('text', { x: x + bw / 2, y: H - B + 16, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 10, text: names.hole + h.label }));
      if (j === 0) g.push(sv('text', { x: x + bw / 2, y: Y(h.hi) - 4, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 10, text: mm(h.hi) }));
    });
    const xs = start + nh * (bw + 8);
    g.push(sv('rect', { x: xs, width: bw, y: Y(c.shaft.hi), height: Math.max(2, Y(c.shaft.lo) - Y(c.shaft.hi)), fill: 'var(--series-2)', 'fill-opacity': 0.35, stroke: 'var(--series-2)', 'stroke-width': 1.5, rx: 3 }),
      sv('text', { x: xs + bw / 2, y: H - B + 16, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 10, text: names.shaft }),
      sv('text', { x: xs + bw / 2, y: Y(c.shaft.lo) + 12, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 10, text: mm(c.shaft.lo) }));
    const h0 = c.holes[0], cmin = h0.lo - c.shaft.hi, cmax = h0.hi - c.shaft.lo;
    g.push(sv('text', { x: x0 + cw / 2, y: H - B + 31, 'text-anchor': 'middle', fill: cmin < 0 ? '#ffb3b3' : 'var(--text-primary)', 'font-size': 11, 'font-weight': 600, text: `${um(cmin)} to ${um(cmax)} µm` }));
  });
  svg.replaceChildren(...g);
};

// ----- clearance vs temperature chart (one axis, µm) -----
// series: [{ label, f: T -> {min,max} }]; marks: [{ T, label }]
TH.chart = (svg, series, Tlo, Thi, marks = []) => {
  const W = 600, H = 260, L = 56, R = 16, Tp = 18, B = 34;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const Ts = []; const n = 60; for (let i = 0; i <= n; i++) Ts.push(Tlo + (Thi - Tlo) * i / n);
  const data = series.map(s => Ts.map(T => s.f(T)));
  let lo = Math.min(0, ...data.flat().map(c => c.min)), hi = Math.max(0, ...data.flat().map(c => c.max));
  const pad = (hi - lo) * 0.08 || 5; lo -= pad; hi += pad;
  const X = T => L + (T - Tlo) / (Thi - Tlo || 1) * (W - L - R), Y = v => Tp + (hi - v) / (hi - lo) * (H - Tp - B);
  const step = niceStep((hi - lo) / 5), tstep = niceStep((Thi - Tlo) / 6);
  const g = [];
  g.push(sv('rect', { x: L, y: Y(0), width: W - L - R, height: Math.max(0, Y(lo) - Y(0)), fill: 'rgba(220,60,61,.08)' }),
    sv('text', { x: W - R - 4, y: Y(0) + 14, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: 'interference' }),
    sv('text', { x: W - R - 4, y: Y(0) - 6, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: 'clearance' }));
  for (const v of stepRange(Math.ceil(lo / step) * step, hi, step)) g.push(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#2a2e35', 'stroke-width': 1 }),
    sv('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11, text: fmt(v, step < 1 ? 1 : 0) }));
  for (let T = Math.ceil(Tlo / tstep) * tstep; T <= Thi; T += tstep) g.push(sv('text', { x: X(T), y: H - B + 16, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: fmt(T) }));
  g.push(sv('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, text: 'Temperature (°C)' }),
    sv('text', { x: 12, y: (Tp + H - B) / 2, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': 11, transform: `rotate(-90 12 ${(Tp + H - B) / 2})`, text: 'Diametral clearance (µm)' }),
    sv('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), stroke: 'var(--text-secondary)', 'stroke-width': 1.2 }));
  for (const m of marks) g.push(sv('line', { x1: X(m.T), x2: X(m.T), y1: Tp, y2: H - B, stroke: '#555b64', 'stroke-width': 1, 'stroke-dasharray': '4 4' }),
    sv('text', { x: X(m.T) + 4, y: Tp + 10, fill: 'var(--text-secondary)', 'font-size': 10, text: m.label }));
  data.forEach((d, i) => {
    const c = SERIES[i % SERIES.length], top = d.map((p, j) => `${X(Ts[j])},${Y(p.max)}`), bot = d.map((p, j) => `${X(Ts[j])},${Y(p.min)}`).reverse();
    g.push(sv('polygon', { points: [...top, ...bot].join(' '), fill: c, 'fill-opacity': 0.16 }),
      sv('polyline', { points: top.join(' '), fill: 'none', stroke: c, 'stroke-width': 2 }),
      sv('polyline', { points: bot.reverse().join(' '), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-dasharray': '6 3' }));
  });
  const cross = sv('line', { y1: Tp, y2: H - B, stroke: 'var(--text-primary)', 'stroke-width': 1, opacity: 0 });
  const hit = sv('rect', { x: L, y: Tp, width: W - L - R, height: H - Tp - B, fill: 'transparent' });
  const move = e => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, T = Math.round(Tlo + (x - L) / (W - L - R) * (Thi - Tlo));
    if (T < Tlo || T > Thi) return;
    cross.setAttribute('x1', X(T)); cross.setAttribute('x2', X(T)); cross.setAttribute('opacity', 0.6);
    showTip(e, [el('div', { class: 'tl', text: `${T} °C` }), ...series.map((s, i) => { const c = s.f(T); return el('div', { class: 'tv' }, el('span', { class: 'swatch', style: `border-color:${SERIES[i]}` }), `${s.label}: ${um(c.min)} to ${um(c.max)} µm`); })]);
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); hideTip(); });
  svg.replaceChildren(...g, cross, hit);
  return el('div', { class: 'legend th-legend' }, series.map((s, i) => el('span', {}, el('i', { class: 'swatch', style: `border-color:${SERIES[i]}` }), s.label)),
    el('span', { class: 'hint', text: 'solid = loosest, dashed = tightest' }));
};
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x || 1)), f = x / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }

// ----- temperature row control -----
TH.tempControls = (key, def) => {
  const st = store.get('th.t.' + key, def);
  const ins = { T0: num(st.T0), Tmin: num(st.Tmin), Tmax: num(st.Tmax) };
  let cb = () => {};
  for (const k in ins) ins[k].addEventListener('input', () => { const v = +ins[k].value; if (ins[k].value !== '' && v === v) { st[k] = v; store.set('th.t.' + key, st); cb(); } });
  const presets = el('div', { class: 'chips' }, (def.presets || []).map(T => el('button', { class: 'chip', text: `${T} °C`, onclick: () => { st.Tmax = T; ins.Tmax.value = T; store.set('th.t.' + key, st); cb(); } })));
  return { st, on: f => { cb = f; }, node: el('div', {}, el('div', { class: 'tk-controls' }, field(def.T0label || 'Assembly temperature (°C)', ins.T0), field('Minimum (°C)', ins.Tmin), field(def.Tmaxlabel || 'Maximum (°C)', ins.Tmax)),
    def.presets ? el('div', { class: 'field', style: 'margin-bottom:10px' }, 'Cure temperature presets', presets) : null) };
};

// =====================================================================
// Mechanical: temperature block for the Fits tab
// =====================================================================
TH.fitTempBlock = () => {
  const box = el('div', { class: 'card th-card' });
  let last = null, built = false, hp, sp, tc, DoIn, DiIn, LIn, muIn, out, svg, bsvg, legendBox, note;
  function build() {
    hp = TH.matPicker('fit.hole', '6082-t6'); sp = TH.matPicker('fit.shaft', '42crmo4');
    tc = TH.tempControls('fit', { T0: 20, Tmin: -20, Tmax: 120 });
    const ps = store.get('th.fit.dims', { Do: '', Di: 0, L: '', mu: 0.15 });
    DoIn = num(ps.Do, { min: 0, placeholder: '2 × bore' }); DiIn = num(ps.Di, { min: 0 }); LIn = num(ps.L, { min: 0, placeholder: '1 × bore' }); muIn = num(ps.mu, { min: 0.02, max: 0.6 });
    out = el('div'); svg = sv('svg', { role: 'img', 'aria-label': 'Fit clearance against temperature' }); bsvg = sv('svg', { role: 'img', 'aria-label': 'Tolerance bands at temperature' });
    legendBox = el('div'); note = el('p', { class: 'note' });
    const savePs = () => { store.set('th.fit.dims', { Do: DoIn.value, Di: +DiIn.value || 0, L: LIn.value, mu: +muIn.value }); update(); };
    [DoIn, DiIn, LIn, muIn].forEach(i => i.addEventListener('input', savePs));
    hp.on(update); sp.on(update); tc.on(update);
    box.replaceChildren(el('div', { class: 'card-head' }, el('h2', { text: 'Fit at temperature' }), el('span', { class: 'hint', text: 'thermal expansion of hole and shaft' })),
      el('div', { class: 'tk-controls two' }, field('Machined hole / bush / hub material', hp.node), field('Pin / bolt / shaft material', sp.node)),
      el('div', { class: 'tk-controls' }, field('Hub or bush outside Ø (mm)', DoIn, 'blank = 2 × bore'), field('Shaft or pin bore Ø (mm)', DiIn, '0 = solid'), field('Engaged length (mm)', LIn, 'blank = 1 × bore'), field('Friction μ', muIn, 'press fits, 0.1–0.2 dry steel')),
      tc.node,
      out,
      el('h3', { class: 'th-sub', text: 'Tolerance bands at temperature' }), el('div', { class: 'chart-wrap' }, bsvg),
      el('h3', { class: 'th-sub', text: 'Clearance against temperature' }), el('div', { class: 'chart-wrap' }, svg), legendBox, note);
    built = true;
  }
  function update(fit) {
    if (fit) last = fit;
    if (!MATS.length) { TH.ready.then(() => update()); return; }
    if (!built) build();
    if (!last) return;
    const { D, hole, shaft, name } = last, h = hp.get(), s = sp.get(), { T0, Tmin, Tmax } = tc.st;
    const H = { lo: hole.EI, hi: hole.ES }, S = { lo: shaft.ei, hi: shaft.es };
    const at = T => TH.clearanceAt(D, H, S, h.ax, s.ax, T, T0);
    const temps = [[Tmin, 'Minimum'], [T0, 'Assembly'], [Tmax, 'Maximum']];
    const perK = D * (h.ax - s.ax) * 1e-3; // µm per K
    const tiles = temps.map(([T, lab]) => { const c = at(T); return tile(`${lab} ${fmt(T)} °C`, `${um(c.min)} / ${um(c.max)}`, 'µm', `${TH.fitType(c)} fit · tightest / loosest`, c.max <= 0 || c.min < 0 ? '' : ''); });
    // temperatures where the fit changes character
    const cross = [];
    const c0 = at(T0);
    if (Math.abs(perK) > 1e-9) {
      const Tt = T0 - c0.min / perK, Tl = T0 - c0.max / perK; // tightest / loosest pair reach zero clearance
      const ok = T => Math.abs(T - T0) < 400, f = T => `${fmt(T, 0)} °C`;
      const warm = perK > 0, up = warm ? 'above' : 'below', dn = warm ? 'below' : 'above';
      // direction that opens the fit
      if (c0.max <= 0) { ok(Tl) && cross.push(`loosest pair loses its press fit ${up} ${f(Tl)}`); ok(Tt) && cross.push(`all pairs are loose ${up} ${f(Tt)}`); }
      else if (c0.min < 0 && ok(Tt)) cross.push(`all pairs have clearance ${up} ${f(Tt)}`);
      // direction that closes the fit
      if (c0.min > 0 && ok(Tt)) cross.push(`tightest pair starts to bind ${dn} ${f(Tt)}`);
      if (c0.max > 0 && ok(Tl)) cross.push(`every pair binds ${dn} ${f(Tl)}`);
    }
    tiles.push(tile('Change per 10 °C', um(perK * 10), 'µm', `D·(αhole − αshaft) = ${fmt(D)}·(${fmt(h.ax, 1)} − ${fmt(s.ax, 1)})×10⁻⁶`));
    // press fit at each temperature using the minimum interference
    const press = [];
    const Do = +DoIn.value || 2 * D, Di = +DiIn.value || 0, Lg = +LIn.value || D, mu = +muIn.value;
    const dimWarn = Do <= D ? `Outside Ø ${fmt(Do)} mm must be larger than the bore Ø${fmt(D)}.` : Di >= D ? `Shaft bore Ø${fmt(Di)} must be smaller than Ø${fmt(D)}.` : '';
    tiles.push(tile('Wall', `${fmt((Do - D) / 2, 2)} / ${Di ? fmt((D - Di) / 2, 2) : 'solid'}`, 'mm', `hub (OD ${fmt(Do)}) / shaft (ID ${fmt(Di)})`));
    if (!dimWarn && [Tmin, T0, Tmax].some(T => at(T).min < 0)) {
      for (const [T, lab] of temps) {
        const c = at(T), dMin = Math.max(0, -c.max) / 1000, dMax = Math.max(0, -c.min) / 1000;
        const pMin = TH.lame(dMin, D, Do, h, s, Di), pMax = TH.lame(dMax, D, Do, h, s, Di);
        const torque = mu * pMin * Math.PI * D * D * Lg / 2 / 1000, force = mu * pMin * Math.PI * D * Lg / 1000;
        const hoop = pMax * (Do * Do + D * D) / (Do * Do - D * D);
        press.push(el('tr', {}, el('th', { text: `${lab} ${fmt(T)} °C` }), el('td', { class: 'num', text: fmt(pMin, 1) + ' – ' + fmt(pMax, 1) }), el('td', { class: 'num', text: fmt(torque, torque < 10 ? 1 : 0) }),
          el('td', { class: 'num', text: fmt(force, force < 10 ? 2 : 1) }), el('td', { class: 'num' + (h.ys && hoop > h.ys ? ' warn' : ''), text: fmt(hoop, 0) + (h.ys ? ` (${fmt(hoop / h.ys * 100, 0)}% of yield)` : '') })));
      }
    }
    out.replaceChildren(...[el('div', { class: 'tiles' }, ...tiles),
      cross.length ? el('p', { class: 'th-verdict', text: `${name}: ${cross.join('; ')}.` }) : null,
      dimWarn ? el('p', { class: 'th-verdict bad', text: dimWarn }) : null,
      press.length ? el('div', { class: 'table-wrap', style: 'margin-top:10px' }, el('table', { class: 'data' },
        el('thead', {}, el('tr', {}, ['', 'Contact pressure (MPa)', 'Holding torque, min (N·m)', 'Push-out force, min (kN)', 'Hub hoop stress, max (MPa)'].map(t => el('th', { text: t })))), el('tbody', {}, press))) : null].filter(Boolean));
    const lo = Math.min(Tmin, T0, Tmax), hi = Math.max(Tmin, T0, Tmax);
    TH.bands(bsvg, D, H, S, [{ label: '', a: h.ax }], s.ax, T0, [{ T: Tmin, label: 'minimum' }, { T: T0, label: 'assembly' }, { T: Tmax, label: 'maximum' }], { hole: 'Hole', shaft: 'Shaft' });
    legendBox.replaceChildren(TH.chart(svg, [{ label: name, f: at }], lo - 0.05 * (hi - lo || 10), hi + 0.05 * (hi - lo || 10), [{ T: T0, label: 'assembly' }]));
    note.textContent = 'Uniform temperature, free expansion of both parts. Bands show real sizes: each part grows with its own material, so the bands move apart or together. Press-fit values use thick-cylinder (Lamé) equations with the hub outside Ø and the shaft bore; holding torque and push-out use the minimum interference. Assumes both parts are at the same temperature: a hub heated first opens up more than shown.';
  }
  return { node: box, update };
};

// =====================================================================
// Mechanical: bolted slip joint at temperature (bolt vs clamped material)
// =====================================================================
TH.boltTempBlock = () => {
  const box = el('div', { class: 'card th-card' });
  let last = null, built = false, bp, cp, tc, LkIn, out, bsvg, note;
  function build() {
    bp = TH.matPicker('bolt.bolt', '42crmo4'); cp = TH.matPicker('bolt.clamp', '6082-t6');
    tc = TH.tempControls('bolt', { T0: 20, Tmin: -20, Tmax: 120 });
    LkIn = num(store.get('th.bolt.lk', ''), { min: 0, placeholder: '2 × d' });
    LkIn.addEventListener('input', () => { store.set('th.bolt.lk', LkIn.value); update(); });
    out = el('div'); bsvg = sv('svg', { role: 'img', 'aria-label': 'Bolt and clearance hole bands at temperature' }); note = el('p', { class: 'note' });
    bp.on(update); cp.on(update); tc.on(update);
    box.replaceChildren(el('div', { class: 'card-head' }, el('h2', { text: 'Slip joint at temperature' }), el('span', { class: 'hint', text: 'preload change from bolt vs plate expansion' })),
      el('div', { class: 'tk-controls two' }, field('Bolt / pin material', bp.node), field('Clamped plates (machined hole) material', cp.node)),
      el('div', { class: 'tk-controls' }, field('Clamp (grip) length (mm)', LkIn, 'blank = 2 × d')),
      tc.node, out,
      el('h3', { class: 'th-sub', text: 'Bolt in clearance hole: bands at temperature' }), el('div', { class: 'chart-wrap' }, bsvg), note);
    built = true;
  }
  function update(b) {
    if (b) last = b;
    if (!MATS.length) { TH.ready.then(() => update()); return; }
    if (!built) build();
    if (!last) return;
    const { d, As, dw, dh, FM, rp, slipN, load, cls } = last, Bm = bp.get(), Cm = cp.get(), { T0, Tmin, Tmax } = tc.st;
    const Lk = +LkIn.value || 2 * d;
    // stiffness: bolt over the grip on As; plates as a substitute cylinder (cone half-angle about 27°: dw + Lk/2)
    const Ap = Math.PI / 4 * ((dw + Lk / 2) ** 2 - dh * dh);
    const dS = Lk / (Bm.E * 1000 * As), dP = Lk / (Cm.E * 1000 * Ap); // mm/N
    const Fat = T => FM + (Cm.ax - Bm.ax) * 1e-6 * (T - T0) * Lk / (dS + dP); // N
    const temps = [[Tmin, 'Minimum'], [T0, 'Assembly'], [Tmax, 'Maximum']];
    const rows = temps.map(([T, lab]) => {
      const F = Fat(T), slip = slipN * Math.max(0, F) / 1000, util = F / (rp * As);
      return el('tr', {}, el('th', { text: `${lab} ${fmt(T)} °C` }), el('td', { class: 'num', text: fmt(F / 1000, 1) }), el('td', { class: 'num', text: sgn((F - FM) / FM * 100).replace(/\.\d+$/, '') + ' %' }),
        el('td', { class: 'num', text: fmt(slip, 1) }), el('td', { class: 'num' + (load && slip < load ? ' warn' : ''), text: load ? fmt(slip / load, 2) : '–' }),
        el('td', { class: 'num' + (util > 1 ? ' warn' : ''), text: fmt(util * 100, 0) + ' %' }));
    });
    const perK = (Cm.ax - Bm.ax) * 1e-6 * Lk / (dS + dP) / 1000; // kN/K
    const notes = [];
    const Fhot = Fat(Tmax), Fcold = Fat(Tmin), worstLow = Math.min(Fhot, Fcold), worstHigh = Math.max(Fhot, Fcold);
    if (worstLow < 0.5 * FM) notes.push(el('p', { class: 'th-verdict bad', text: `Preload falls to ${fmt(worstLow / FM * 100, 0)}% of the assembly value at ${fmt(Fhot < Fcold ? Tmax : Tmin)} °C${worstLow <= 0 ? ': the joint goes loose' : ''}. Use a bolt material closer to the plates, a longer grip with spacers, or conical spring washers.` }));
    if (worstHigh > rp * As) notes.push(el('p', { class: 'th-verdict bad', text: `Preload reaches ${fmt(worstHigh / (rp * As) * 100, 0)}% of the bolt's yield load at ${fmt(Fhot > Fcold ? Tmax : Tmin)} °C: the bolt yields and loses preload when it cools.` }));
    if (load && slipN * Math.max(0, worstLow) / 1000 < load) notes.push(el('p', { class: 'th-verdict bad', text: `The joint slips under the ${fmt(load)} kN shear load at ${fmt(Fhot < Fcold ? Tmax : Tmin)} °C.` }));
    if (!notes.length) notes.push(el('p', { class: 'th-verdict good', text: `Preload stays between ${fmt(worstLow / 1000, 1)} and ${fmt(worstHigh / 1000, 1)} kN over ${fmt(Math.min(Tmin, T0))} to ${fmt(Math.max(Tmax, T0))} °C.` }));
    out.replaceChildren(el('div', { class: 'tiles' },
      tile('Preload change', (perK >= 0 ? '+' : '−') + fmt(Math.abs(perK * 10), 2), 'kN/10 K', `${Cm.ax > Bm.ax ? 'plates grow more: preload rises when hot' : Cm.ax < Bm.ax ? 'bolt grows more: preload drops when hot' : 'same CTE: no change'}`),
      tile('Bolt / plate stiffness', `${fmt(1 / dS / 1000, 0)} / ${fmt(1 / dP / 1000, 0)}`, 'kN/mm', `grip ${fmt(Lk)} mm · plate area ${fmt(Ap, 0)} mm²`)),
      el('div', { class: 'table-wrap', style: 'margin-top:10px' }, el('table', { class: 'data' },
        el('thead', {}, el('tr', {}, ['', 'Preload (kN)', 'Change', 'Slip load (kN)', 'Safety vs load', 'Of yield load'].map(t => el('th', { text: t })))), el('tbody', {}, rows))), ...notes);
    // bolt shank (6g major-diameter band, approximate h13 for a plain shank) in an ISO 273 medium clearance hole (H13)
    const it13 = window.CMS.fits.itv(11, d) * 2.5; // ≈ IT13 from IT11 ×2.5 (ISO 286 geometric series)
    TH.bands(bsvg, d, { lo: (dh - d) * 1000, hi: (dh - d) * 1000 + it13 }, { lo: -it13, hi: 0 }, [{ label: '', a: Cm.ax }], Bm.ax, T0,
      [{ T: Tmin, label: 'minimum' }, { T: T0, label: 'assembly' }, { T: Tmax, label: 'maximum' }], { hole: `Hole Ø${fmt(dh)}`, shaft: `Bolt M${fmt(d)}` });
    note.textContent = `Preload change ΔF = (αplate − αbolt)·ΔT·Lk / (δbolt + δplates), a simplified VDI 2230 form: bolt stiffness over the grip on the stress area, plates as a substitute cylinder of diameter dw + Lk/2. Ignores the nut, the thread engagement and loss of preload by embedding or creep (significant for aluminium and plastics when hot). Clearance hole ${fmt(dh)} mm (ISO 273 medium, H13 band) with an h13 shank band.`;
  }
  return { node: box, update };
};

// =====================================================================
// Composite: Tooling fits (bonded bush in a composite tool, pin in a hole, datum spacing)
// =====================================================================
const verdict = (txt, kind) => el('p', { class: 'th-verdict' + (kind ? ' ' + kind : ''), text: txt });
const sgn = v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), Math.abs(v) < 0.1 ? 3 : 2);
function dirs(m) { return m.iso ? [['', m.ax]] : [[' (x)', m.ax], [' (y)', m.ay]]; }

TH.toolingView = root => {
  const st = store.get('th.tool.v2', { scen: 'pin' });
  const body = el('div');
  const tabs = el('div', { class: 'tk-tabs' }, [['pin', 'Pin in hole'], ['bush', 'Bonded bush in composite tool']].map(([k, t]) =>
    el('button', { class: 'chip', 'aria-pressed': String(st.scen === k), text: t, onclick: e => { st.scen = k; store.set('th.tool.v2', st); [...tabs.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.target))); show(); } })));
  function show() { body.replaceChildren(st.scen === 'bush' ? bushScenario() : pinScenario()); }
  root.replaceChildren(el('div', { class: 'card tk-head' }, el('div', { class: 'card-head' }, el('h2', { text: 'Tooling fits at temperature' }), tabs),
    el('p', { class: 'note', text: 'How clearances, bondlines and pin positions change between room temperature and cure. Free, uniform expansion; every material is chosen below, including your Ply builder layup.' })), body);
  show();
};

function datumCard(getTool, getPin, temps) {
  const part = TH.matPicker('datum.part', 'cfrp-qi', { laminate: true });
  const s = store.get('th.datum', { L: 500, Tref: 20 });
  const LIn = num(s.L, { min: 1 }), TrIn = num(s.Tref);
  const out = el('div');
  const save = () => { store.set('th.datum', { L: +LIn.value, Tref: +TrIn.value }); update(); };
  LIn.addEventListener('input', save); TrIn.addEventListener('input', save); part.on(update);
  function update() {
    const tool = getTool(), p = part.get(), { Tmax, Tmin } = temps(), L = +LIn.value, Tr = +TrIn.value, pin = getPin();
    const dA = tool.ax - p.ax, mis = T => L * dA * 1e-6 * (T - Tr);
    const mMax = mis(Tmax), mMin = mis(Tmin), worst = Math.max(Math.abs(mMax), Math.abs(mMin));
    const slot = pin.D + worst + 2 * Math.max(0.02, pin.clr / 1000);
    const dT = Tmax - Tr, scale = 1 / (1 + dA * 1e-6 * dT);
    out.replaceChildren(el('div', { class: 'tiles' },
      tile(`Spacing change at ${fmt(Tmax)} °C`, sgn(mMax), 'mm', `tool hole spacing minus part, over ${fmt(L)} mm`),
      Tmin !== Tr ? tile(`At ${fmt(Tmin)} °C`, sgn(mMin), 'mm') : null,
      tile('Slot length, second pin', fmt(slot, 2), 'mm', `pin Ø${fmt(pin.D)} + ${fmt(worst, 2)} movement + clearance; slot along the line between pins`),
      tile('Primary pin central', `±${fmt(worst / 2, 2)}`, 'mm', 'movement each way if the fixed pin is in the middle'),
      tile('Tool scale for a nominal part', fmt(scale * 100, 4), '%', `build tool dimensions × ${fmt(scale, 6)} (${sgn((scale - 1) * L)} mm over ${fmt(L)})`)),
      verdict(worst < 0.05 ? `Movement is small (${fmt(worst, 3)} mm): two round pins are fine at this spacing.`
        : `The tool and part move ${fmt(worst, 2)} mm apart over ${fmt(L)} mm, far more than a fit clearance. Use one round pin and one slotted (diamond) pin, or the part will be strained or the pins will jam.`, worst < 0.05 ? 'good' : 'bad'));
  }
  const card = el('div', { class: 'card th-card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Datum pin spacing' }), el('span', { class: 'hint', text: 'tool vs part growth between pins' })),
    el('div', { class: 'tk-controls two' }, field('Part material (laid up on the tool)', part.node), field('Pin-to-pin distance (mm)', LIn), field('Layup temperature (°C)', TrIn, 'part takes its shape at cure')),
    out, el('p', { class: 'note', text: 'Uses the x-direction CTE where a layup differs by direction. Tool scale: the part freezes on the tool at cure temperature, then both cool, so tool dimensions are corrected by 1/(1 + (αtool − αpart)·ΔT).' }));
  return { card, update };
}

function bushScenario() {
  const tool = TH.matPicker('bush.tool', 'layup', { laminate: true }), bush = TH.matPicker('bush.bush', 'bush-steel'), pin = TH.matPicker('bush.pin', 'bush-steel');
  const tc = TH.tempControls('bush', { T0: 20, Tmin: 20, Tmax: 180, presets: [60, 80, 120, 135, 180], T0label: 'Adhesive cure / bonding (°C)', Tmaxlabel: 'Tool cycle maximum (°C)' });
  const s = store.get('th.bush', { OD: 16, D: 10, bore: 'F7', pinTol: 'g6', gap: 0.1, adh: 'loctite-ea9492', tg: 120, el: 2 });
  const OD = num(s.OD, { min: 1 }), D = num(s.D, { min: 0.5 }), gap = num(s.gap, { min: 0.01 });
  const bore = TH.tolSelect('hole', s.bore), pinTol = TH.tolSelect('shaft', s.pinTol);
  const adhSel = el('select', {}, ...TH.adhesives().filter(a => a.properties.tg_C).map(a => opt(a.id, `${a.brand} ${a.product} · Tg ${fmt(a.properties.tg_C.value)}${a.properties.tg_C.estimate ? '≈' : ''}`, a.id === s.adh)), opt('custom', 'Custom adhesive…', s.adh === 'custom'));
  const tgIn = num(s.tg), elIn = num(s.el, { min: 0.1 });
  const custom = el('div', { class: 'tk-controls' }, field('Adhesive Tg (°C)', tgIn), field('Elongation at break (%)', elIn));
  const out = el('div'), svg = sv('svg', { role: 'img', 'aria-label': 'Pin clearance in bush against temperature' }), leg = el('div'), bsvg = sv('svg', { role: 'img', 'aria-label': 'Bore and pin tolerance bands at temperature' });
  const ctrls = { OD, D, gap, bore, pinTol, adhSel, tgIn, elIn };
  const getPin = () => { const d = +D.value, b = TH.limits('hole', bore.value, d), p = TH.limits('shaft', pinTol.value, d); return { D: d, clr: b.EI - p.es }; };
  const datum = datumCard(() => tool.get(), getPin, () => tc.st);
  function save() { store.set('th.bush', { OD: +OD.value, D: +D.value, gap: +gap.value, bore: bore.value, pinTol: pinTol.value, adh: adhSel.value, tg: +tgIn.value, el: +elIn.value }); update(); }
  for (const c of Object.values(ctrls)) c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input', save);
  [tool, bush, pin].forEach(m => m.on(update)); tc.on(update);
  function update() {
    custom.hidden = adhSel.value !== 'custom';
    const T = tool.get(), B = bush.get(), P = pin.get(), { T0, Tmin, Tmax } = tc.st, d = +D.value, od = +OD.value, g = +gap.value;
    const bl = TH.limits('hole', bore.value, d), pl = TH.limits('shaft', pinTol.value, d);
    const at = Tx => TH.clearanceAt(d, { lo: bl.EI, hi: bl.ES }, { lo: pl.ei, hi: pl.es }, B.ax, P.ax, Tx, T0);
    // adhesive
    const A = adhSel.value === 'custom' ? null : TH.adhesives().find(a => a.id === adhSel.value);
    const tg = A ? A.properties.tg_C.value : +tgIn.value, elong = A ? A.properties.elongation_pct?.value : +elIn.value, tgEst = A && A.properties.tg_C.estimate;
    // bondline radial mismatch per direction, at the extreme temperatures
    const bond = [];
    for (const [lab, a] of dirs(T)) for (const Tx of [Tmin, Tmax]) {
      const dr = od / 2 * (B.ax - a) * 1e-6 * (Tx - T0); // mm, + = bush grows more = bondline squeezed
      bond.push({ lab, Tx, dr, strain: dr / g * 100 });
    }
    const worst = bond.reduce((x, y) => Math.abs(y.strain) > Math.abs(x.strain) ? y : x);
    const cMin = at(Tmin), c0 = at(T0), cMax = at(Tmax);
    const tiles = [
      tile(`Pin in bore at ${fmt(T0)} °C`, `${um(c0.min)} / ${um(c0.max)}`, 'µm', `${bore.value}/${pinTol.value} · tightest / loosest`),
      tile(`At ${fmt(Tmax)} °C`, `${um(cMax.min)} / ${um(cMax.max)}`, 'µm', `${TH.fitType(cMax)} fit`),
      Tmin !== T0 ? tile(`At ${fmt(Tmin)} °C`, `${um(cMin.min)} / ${um(cMin.max)}`, 'µm', `${TH.fitType(cMin)} fit`) : null,
      tile('Bush in tool hole', `Ø${fmt(od + 2 * g, 2)}`, 'mm', `bush Ø${fmt(od)} + 2 × ${fmt(g, 2)} mm bondline`),
      tile(`Bondline radial movement${worst.lab}`, sgn(worst.dr * 1000).replace(/(\d)$/, '$1'), 'µm', `at ${fmt(worst.Tx)} °C · ${worst.dr >= 0 ? 'bush grows more: bondline squeezed, tool hoop tension' : 'tool grows more: bondline pulled (peel risk)'}`),
      tile('Bondline strain', fmt(Math.abs(worst.strain), 1), '%', `${fmt(Math.abs(worst.dr * 1000), 1)} µm over ${fmt(g * 1000)} µm bondline${elong ? ` · adhesive elongation ${fmt(elong)}%` : ''}`),
      tile('Adhesive Tg', fmt(tg), '°C', `${tgEst ? 'estimate · ' : ''}tool reaches ${fmt(Tmax)} °C`),
    ];
    const notes = [];
    if (Tmax > tg - 10) notes.push(verdict(`The tool reaches ${fmt(Tmax)} °C, ${Tmax >= tg ? 'above' : 'within 10 °C of'} the adhesive Tg (${fmt(tg)} °C${tgEst ? ', estimated' : ''}). The bond goes rubbery: the bush can move or tilt under pin load, and the bond creeps. Use an adhesive with Tg at least 15–20 °C above the cure temperature, post-cured if its data sheet allows.`, 'bad'));
    else notes.push(verdict(`Adhesive Tg ${fmt(tg)} °C is ${fmt(tg - Tmax)} °C above the tool maximum.`, 'good'));
    if (elong && Math.abs(worst.strain) > 0.5 * elong) notes.push(verdict(`Bondline strain ${fmt(Math.abs(worst.strain), 1)}% is ${Math.abs(worst.strain) > elong ? 'above' : 'over half'} the adhesive's tensile elongation (${fmt(elong)}%). It is ${worst.dr >= 0 ? 'compressive when hot, which adhesives tolerate better, but it reverses to tension if the bush was bonded hot' : 'tensile (peel risk)'}. Thicken the bondline, choose a tougher adhesive, or use a bush material closer to the tool (e.g. Invar, 1.3 µm/m·K, in CFRP).`, 'bad'));
    if (cMax.min < 0 || cMin.min < 0) notes.push(verdict('The pin can bind in the bore at the temperature extremes (tightest pair). Loosen the pin tolerance or use the same material for pin and bush.', 'bad'));
    if (B.tmax && Tmax > B.tmax) notes.push(verdict(`${B.name} is rated to about ${fmt(B.tmax)} °C.`, 'bad'));
    out.replaceChildren(el('div', { class: 'tiles' }, ...tiles), ...notes);
    const lo = Math.min(Tmin, T0, Tmax), hi = Math.max(Tmin, T0, Tmax), padT = 0.05 * (hi - lo || 10);
    leg.replaceChildren(TH.chart(svg, [{ label: `Pin ${pinTol.value} in bush bore ${bore.value}`, f: at }], lo - padT, hi + padT, [{ T: T0, label: 'bonded' }, { T: Tmax, label: 'max' }]));
    TH.bands(bsvg, d, { lo: bl.EI, hi: bl.ES }, { lo: pl.ei, hi: pl.es }, [{ label: '', a: B.ax }], P.ax, T0, [...(Tmin !== T0 ? [{ T: Tmin, label: 'minimum' }] : []), { T: T0, label: 'bonded' }, { T: Tmax, label: 'maximum' }], { hole: `Bore ${bore.value}`, shaft: `Pin ${pinTol.value}` });
    datum.update();
  }
  update();
  return el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Bush bonded into a composite tool' })),
      el('div', { class: 'tk-controls two' }, field('Tool laminate', tool.node), field('Bush material', bush.node), field('Pin / bolt material', pin.node)),
      el('div', { class: 'tk-controls' }, field('Bush OD (mm)', OD), field('Bush ID / bore (mm)', D), field('Bore tolerance', bore), field('Pin tolerance', pinTol), field('Bondline (radial, mm)', gap, 'typical 0.05–0.25')),
      el('div', { class: 'tk-controls two' }, field('Adhesive (from the library)', adhSel)), custom,
      tc.node, out),
      datum.card),
    el('div', { class: 'tk-col' }, el('div', { class: 'card chart-card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Pin clearance in the bush' })),
      el('h3', { class: 'th-sub', text: 'Tolerance bands at temperature' }), el('div', { class: 'chart-wrap' }, bsvg),
      el('h3', { class: 'th-sub', text: 'Clearance against temperature' }), el('div', { class: 'chart-wrap' }, svg), leg,
      el('p', { class: 'note', text: 'The bush is far stiffer than the bondline, so its bore is taken to expand freely with the bush material, and the bush moves with the tool laminate. Bondline strain = radial mismatch ÷ bondline thickness, a simple guide: it ignores load sharing with the laminate and the stress concentration at the bush ends.' }))));
}


// Section and plan view of a pin in a blind machined hole, sizes at the chosen temperature (gap exaggerated)
function pinHoleDrawing(svg, o) {
  const { ln, tx, dimH, dimV, hatchDefs } = window.CMS.draw, INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';
  const [hid, defs] = hatchDefs(), g = [defs], W = 640, H = 360;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const { d, boardT, depth, prot, hole, pin, holeY, clr, T, holeName, pinName } = o; // hole/pin: { lo, hi } actual Ø mm
  // section view, to scale vertically and horizontally (gap exaggerated)
  const sc = Math.min(240 / (boardT + prot), 170 / (d * 3)), top = 66 + prot * sc, cx = 200;
  const rp = d / 2 * sc, gap = clr.min < 0 ? -2 : Math.max(3, Math.min(10, clr.max / 2 / 10)), rh = rp + gap, half = Math.max(rh * 2.6, 70);
  const yB = top + boardT * sc, yD = top + Math.min(depth, boardT) * sc;
  const poly = pts => sv('polygon', { points: pts.map(q => q.join(',')).join(' '), fill: `url(#${hid})`, stroke: 'var(--series-1)', 'stroke-width': 1.8 });
  if (depth >= boardT) for (const sg of [-1, 1]) g.push(poly([[cx + sg * half, top], [cx + sg * rh, top], [cx + sg * rh, yB], [cx + sg * half, yB]]));
  else g.push(poly([[cx - half, top], [cx - rh, top], [cx - rh, yD], [cx + rh, yD], [cx + rh, top], [cx + half, top], [cx + half, yB], [cx - half, yB]]));
  const pinBot = yD - Math.min(2, (yD - top) * 0.05) * 1, pinTop = top - prot * sc, ch = Math.min(rp * 0.35, 6);
  g.push(sv('path', { d: `M${cx - rp},${pinBot - ch} L${cx - rp},${pinTop + ch} L${cx - rp + ch},${pinTop} L${cx + rp - ch},${pinTop} L${cx + rp},${pinTop + ch} L${cx + rp},${pinBot - ch} L${cx + rp - ch},${pinBot} L${cx - rp + ch},${pinBot} Z`, fill: '#3a2a20', stroke: 'var(--series-2)', 'stroke-width': 2 }),
    ln(cx, pinTop - 14, cx, yB + 10, { c: DIM, w: 0.8, dash: '10 3 2 3' }),
    tx(cx, 14, `Section at ${fmt(T)} °C`, { c: DIM, fs: 11 }));
  if (clr.min < 0) g.push(tx(cx, top + 14, clr.max <= 0 ? 'interference' : 'tightest pair binds', { c: '#ffb3b3', fs: 10 }));
  const f3 = v => v.toFixed(3);
  g.push(...dimH(cx - rp, cx + rp, pinTop - 18, `${pinName} Ø${f3(pin.lo)}–${f3(pin.hi)}`, pinTop),
    ...dimH(cx - rh, cx + rh, yB + 24, `${holeName} Ø${f3(hole.lo)}–${f3(hole.hi)}`, yD, { below: true }),
    ...dimV(top, yB, cx - half - 18, `${fmt(boardT)} board`, cx - half, { left: true }),
    ...dimV(top, yD, cx + half + 18, `${fmt(depth)} deep`, cx + rh),
    ...(prot > 0 ? dimV(pinTop, top, cx + rp + 22, `${fmt(prot)} proud`, cx + rp) : []));
  // plan view: hole (oval if the layup differs by direction) and pin, play exaggerated
  const px = 510, py = 175, pr = 46, ex = Math.max(4, Math.min(16, clr.max / 2 / 6));
  const play = c => c.min < 0 ? (c.max <= 0 ? -3 : 1) : Math.max(4, Math.min(16, c.max / 2 / 6));
  const rx = pr + play(clr), ry = holeY ? pr + play(holeY.clr) : rx;
  g.push(tx(px, 14, 'Plan view (play exaggerated)', { c: DIM, fs: 11 }),
    sv('rect', { x: px - 90, y: py - 90, width: 180, height: 180, fill: `url(#${hid})`, stroke: 'var(--series-1)', 'stroke-width': 1.5, rx: 4 }),
    sv('ellipse', { cx: px, cy: py, rx, ry, fill: 'var(--surface-1)', stroke: 'var(--series-1)', 'stroke-width': 2 }),
    sv('circle', { cx: px, cy: py, r: pr, fill: '#3a2a20', stroke: 'var(--series-2)', 'stroke-width': 2 }),
    ln(px - 100, py, px + 100, py, { c: DIM, w: 0.8, dash: '10 3 2 3' }), ln(px, py - 100, px, py + 100, { c: DIM, w: 0.8, dash: '10 3 2 3' }),
    tx(px, py + 4, `${um(clr.min / 2)} to ${um(clr.max / 2)} µm`, { fs: 11, fw: 600 }), tx(px, py + 18, holeY ? 'radial play (x)' : 'radial play', { c: DIM, fs: 10 }),
    tx(px, py + 112, holeY ? `x: ${um(clr.min)} to ${um(clr.max)} µm · y: ${um(holeY.clr.min)} to ${um(holeY.clr.max)} µm` : `diametral ${um(clr.min)} to ${um(clr.max)} µm`, { c: DIM, fs: 11 }),
    tx(px, py + 128, holeY ? `hole y Ø${f3(holeY.lo)}–${f3(holeY.hi)} (oval)` : `${o.holeMat}`, { c: DIM, fs: 10 }));
  svg.replaceChildren(...g);
}

function pinScenario() {
  const pin = TH.matPicker('pin.pin', 'bush-steel'), hole = TH.matPicker('pin.hole.v2', 'base-be769', { laminate: true });
  const tc = TH.tempControls('pin', { T0: 20, Tmin: 20, Tmax: 120, presets: [60, 80, 120, 135, 180], T0label: 'Fit-up temperature (°C)', Tmaxlabel: 'Cure temperature (°C)' });
  const s = store.get('th.pin', { D: 10, pinTol: 'h6', holeTol: 'H7' });
  const D = num(s.D, { min: 0.5 }), pinTol = TH.tolSelect('shaft', s.pinTol), holeTol = TH.tolSelect('hole', s.holeTol);
  const gs = store.get('th.pin.geo', { t: 25, depth: '', prot: '', view: 'max' });
  const tIn = num(gs.t, { min: 1 }), depthIn = num(gs.depth, { min: 0.5, placeholder: '1.5 × Ø' }), protIn = num(gs.prot, { min: 0, placeholder: '1 × Ø' });
  const dsvg = sv('svg', { role: 'img', 'aria-label': 'Drawing of the pin in the machined hole' });
  const viewChips = el('div', { class: 'chips' });
  const out = el('div'), svg = sv('svg', { role: 'img', 'aria-label': 'Pin clearance against temperature' }), leg = el('div'), bsvg = sv('svg', { role: 'img', 'aria-label': 'Hole and pin tolerance bands at temperature' });
  const getPin = () => { const d = +D.value, h = TH.limits('hole', holeTol.value, d), p = TH.limits('shaft', pinTol.value, d); return { D: d, clr: h.EI - p.es }; };
  const datum = datumCard(() => hole.get(), getPin, () => tc.st);
  const save = () => { store.set('th.pin', { D: +D.value, pinTol: pinTol.value, holeTol: holeTol.value }); update(); };
  D.addEventListener('input', save); pinTol.addEventListener('change', save); holeTol.addEventListener('change', save);
  const saveGeo = () => { store.set('th.pin.geo', { ...gs, t: +tIn.value, depth: depthIn.value, prot: protIn.value }); update(); };
  [tIn, depthIn, protIn].forEach(i => i.addEventListener('input', saveGeo));
  pin.on(update); hole.on(update); tc.on(update);
  function update() {
    const P = pin.get(), H = hole.get(), { T0, Tmin, Tmax } = tc.st, d = +D.value;
    const hl = TH.limits('hole', holeTol.value, d), pl = TH.limits('shaft', pinTol.value, d);
    const series = dirs(H).map(([lab, a]) => ({ label: `Ø${fmt(d)} ${holeTol.value}/${pinTol.value}${lab}`, f: Tx => TH.clearanceAt(d, { lo: hl.EI, hi: hl.ES }, { lo: pl.ei, hi: pl.es }, a, P.ax, Tx, T0) }));
    const tiles = [], notes = [];
    for (const sr of series) for (const [Tx, lab] of [[T0, 'fit-up'], [Tmax, 'max'], ...(Tmin !== T0 ? [[Tmin, 'min']] : [])]) {
      const c = sr.f(Tx); tiles.push(tile(`${fmt(Tx)} °C ${lab}${sr.label.match(/\(.\)$/) ? ' ' + sr.label.match(/\(.\)$/)[0] : ''}`, `${um(c.min)} / ${um(c.max)}`, 'µm', `${TH.fitType(c)} · tightest / loosest`));
    }
    const perK = d * (H.ax - P.ax) * 1e-3;
    tiles.push(tile('Change per 10 °C', um(perK * 10), 'µm', `Ø${fmt(d)}·(αhole ${fmt(H.ax, 1)} − αpin ${fmt(P.ax, 1)})`));
    const ext = series.map(sr => [sr.f(Tmin), sr.f(Tmax)]).flat();
    const tight = Math.min(...ext.map(c => c.min)), loose = Math.max(...ext.map(c => c.max));
    if (tight < 0) notes.push(verdict(`The pin can jam: the tightest pair reaches ${um(tight)} µm (interference). ${perK < 0 ? 'The pin grows faster than the hole when hot.' : 'The hole shrinks onto the pin when cold.'} Use a looser pin tolerance (e.g. g6 or f7) or a pin material closer to the hole.`, 'bad'));
    else notes.push(verdict(`No binding between ${fmt(Math.min(Tmin, T0))} and ${fmt(Tmax)} °C. Worst location error: up to ${fmt(loose / 2, 0)} µm radial play (loosest pair at ${fmt(loose, 0)} µm).`, loose > 60 ? '' : 'good'));
    if (H.tmax && Tmax > H.tmax) notes.push(verdict(`${H.name} is rated to about ${fmt(H.tmax)} °C, below the ${fmt(Tmax)} °C cycle.`, 'bad'));
    out.replaceChildren(el('div', { class: 'tiles' }, ...tiles), ...notes);
    const lo = Math.min(Tmin, T0, Tmax), hi = Math.max(Tmin, T0, Tmax), padT = 0.05 * (hi - lo || 10);
    leg.replaceChildren(TH.chart(svg, series, lo - padT, hi + padT, [{ T: T0, label: 'fit-up' }, { T: Tmax, label: 'cure' }]));
    TH.bands(bsvg, d, { lo: hl.EI, hi: hl.ES }, { lo: pl.ei, hi: pl.es }, dirs(H).map(([lab, a]) => ({ label: lab, a })), P.ax, T0,
      [...(Tmin !== T0 ? [{ T: Tmin, label: 'minimum' }] : []), { T: T0, label: 'fit-up' }, { T: Tmax, label: 'cure' }], { hole: `Hole ${holeTol.value}`, shaft: `Pin ${pinTol.value}` });
    // drawing at the chosen temperature
    const views = [['fit', T0, 'Fit-up'], ['max', Tmax, 'Cure'], ...(Tmin !== T0 ? [['min', Tmin, 'Minimum']] : [])];
    if (!views.some(v => v[0] === gs.view)) gs.view = 'max';
    viewChips.replaceChildren(...views.map(([k, Tv, lab]) => el('button', { class: 'chip', 'aria-pressed': String(gs.view === k), text: `${lab} ${fmt(Tv)} °C`, onclick: () => { gs.view = k; store.set('th.pin.geo', { ...gs, t: +tIn.value, depth: depthIn.value, prot: protIn.value }); update(); } })));
    const Tv = views.find(v => v[0] === gs.view)[1], grow = (dev, a) => (d + dev / 1000) * (1 + a * 1e-6 * (Tv - T0));
    const holeAt = a => ({ lo: grow(hl.EI, a), hi: grow(hl.ES, a) }), pinAt = { lo: grow(pl.ei, P.ax), hi: grow(pl.es, P.ax) };
    const hx = holeAt(H.ax), cx = series[0].f(Tv);
    const hy = H.iso ? null : { ...holeAt(H.ay), clr: series[1].f(Tv) };
    pinHoleDrawing(dsvg, { d, boardT: +tIn.value || 25, depth: +depthIn.value || 1.5 * d, prot: protIn.value === '' ? d : +protIn.value, hole: hx, pin: pinAt, holeY: hy, clr: cx, T: Tv,
      holeName: `Hole ${holeTol.value}`, pinName: `Pin ${pinTol.value}`, holeMat: H.name });
    datum.update();
  }
  update();
  return el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Pin in a machined hole' })),
      el('div', { class: 'tk-controls two' }, field('Pin / bolt material', pin.node), field('Machined hole or bush material', hole.node)),
      el('div', { class: 'tk-controls' }, field('Nominal Ø (mm)', D), field('Pin tolerance', pinTol), field('Hole tolerance', holeTol)),
      tc.node, out),
      datum.card),
    el('div', { class: 'tk-col' }, el('div', { class: 'card chart-card drawing' }, el('div', { class: 'card-head' }, el('h2', { text: 'Pin in the board hole' })),
        el('div', { class: 'tk-controls' }, field('Board thickness (mm)', tIn), field('Hole depth (mm)', depthIn, 'blank = 1.5 × Ø; ≥ thickness = through'), field('Pin proud of surface (mm)', protIn, 'blank = 1 × Ø')),
        el('div', { class: 'field', style: 'margin-bottom:8px' }, 'Show sizes at', viewChips),
        el('div', { class: 'chart-wrap' }, dsvg),
        el('p', { class: 'note', text: 'Drawn to scale except the radial play, which is exaggerated so you can see it. Limits are the actual sizes at the chosen temperature: the board hole grows with the board, the pin with the pin material.' })),
      el('div', { class: 'card chart-card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Pin clearance against temperature' })),
      el('h3', { class: 'th-sub', text: 'Tolerance bands at temperature' }), el('div', { class: 'chart-wrap' }, bsvg),
      el('h3', { class: 'th-sub', text: 'Clearance against temperature' }), el('div', { class: 'chart-wrap' }, svg), leg,
      el('p', { class: 'note', text: 'A hole in a plate grows with the plate material. In a layup with different x and y CTE the hole goes oval, so both directions are shown. Tooling board heats slowly: during the ramp the pin is hotter than the board and runs tighter than shown.' }))));
}

TH.ready.then(() => { const v = $('#view-tooling'); if (v) TH.toolingView(v); });

})();
