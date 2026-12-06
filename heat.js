/* Thermal mode: conduction and insulation, convection, fins and heatsinks, heat exchangers, thermodynamics,
   humid air, steam and cooling water, and warm-up / cool-down times.
   Textbook correlations (Churchill–Chu, Gnielinski, Churchill–Bernstein, Bar-Cohen–Rohsenow, ε-NTU, ideal-gas
   cycles, Magnus, one-dimensional transient series) as first estimates: data sheets, codes and tests take precedence. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips, interp } = U;
const $ = s => document.querySelector(s);
const SIGMA = 5.670374419e-8, G = 9.80665, K0 = 273.15;

// ---------- drawing helpers (same look as the other modes) ----------
const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', BLUE = '#5aa0ff', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', VIOLET = '#b388ff', HOT = '#ff6b4a', COLD = '#4f9dff';
const ii = (...a) => U.ii(...a);
const T = (x, y, text, o = {}) => sv('text', { x, y, class: o.h ? 'halo' : null, 'text-anchor': o.a || 'middle', fill: o.c || DIM, 'font-size': o.s || 11.5, 'font-weight': o.w || null, text });
const ln = (x1, y1, x2, y2, o = {}) => sv('line', { x1, y1, x2, y2, stroke: o.c || DIM, 'stroke-width': o.w || 1, 'stroke-dasharray': o.d || null, 'stroke-opacity': o.o ?? null });
const head = (x1, y1, x2, y2, c, s = 7) => { const a = Math.atan2(y2 - y1, x2 - x1), p = t => `${x2 - s * Math.cos(a + t)},${y2 - s * Math.sin(a + t)}`; return sv('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, fill: c }); };
const arrow = (x1, y1, x2, y2, c = INK, w = 1.6) => [ln(x1, y1, x2, y2, { c, w }), head(x1, y1, x2, y2, c, 6 + w)];
function dimL(x1, y1, x2, y2, label, o = {}) {
  const c = o.c || DIM, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return [ln(x1, y1, x2, y2, { c }), head(x2, y2, x1, y1, c, 5), head(x1, y1, x2, y2, c, 5), T(o.lx ?? (vert ? mx + 7 : mx), o.ly ?? (vert ? my + 4 : my - 6), label, { a: o.a || (vert ? 'start' : 'middle'), c: o.tc || INK, s: o.s, h: 1 })];
}
let gid = 0;
const mk = (W, Hh, label, ...kids) => { const s = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'cnc-fig', role: 'img', 'aria-label': label }); s.append(...kids.flat(9).filter(Boolean)); return s; };
const figBox = () => el('div', { class: 'chart-wrap cnc-wrap' });
const title = (x, y, t) => T(x, y, t, { a: 'start', c: INK, w: 600, s: 12 });
const h4 = t => el('h4', { class: 'cnc-h', text: t });
const grid = (...c) => el('div', { class: 'tk-grid' }, ...c), col = (...k) => el('div', { class: 'tk-col' }, ...k);
const table = (head, rows) => el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { text: h })))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: String(c) })))))));
const presetRow = (key, st, I, P, render, k = 'preset') => chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { for (const [f, v] of Object.entries(P[st[k]])) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); });
const lerpCol = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); t = Math.max(0, Math.min(1, t)); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
// cold blue → warm amber → hot red, for temperatures scaled 0..1
const tcol = t => { t = Math.max(0, Math.min(1, isFinite(t) ? t : 0)); const S = ['#3d7be0', '#5fb3c9', '#e9c25a', '#ff5a3c']; const i = Math.min(2, Math.floor(t * 3)); return lerpCol(S[i], S[i + 1], t * 3 - i); };
const kW = w => Math.abs(w) >= 1e6 ? [fmt(w / 1e6, 2), 'MW'] : Math.abs(w) >= 1000 ? [fmt(w / 1000, Math.abs(w) >= 1e5 ? 0 : 2), 'kW'] : [fmt(w, Math.abs(w) >= 100 ? 0 : 1), 'W'];
const fT = t => `${fmt(t, Math.abs(t) >= 100 ? 0 : 1)} °C`;
const fTime = s => !isFinite(s) ? 'never' : s < 120 ? `${fmt(s, 0)} s` : s < 7200 ? `${fmt(s / 60, s < 600 ? 1 : 0)} min` : s < 172800 ? `${fmt(s / 3600, 1)} h` : `${fmt(s / 86400, 1)} days`;

// ---------- motion: flow, heat travelling, heat leaving, spinning parts ----------
// Small slow animations; with "reduce motion" switched on only the still drawing is shown.
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const lim = (x, a, b) => Math.max(a, Math.min(b, isFinite(x) ? x : a));
// linear gradient in drawing units: stops [[offset 0..1, colour, opacity?]]
function lgrad(stops, x1, y1, x2, y2) {
  const id = 'tg' + (++gid);
  return [sv('defs', {}, sv('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1, y1, x2, y2 }, ...stops.map(([o, c, a]) => sv('stop', { offset: `${(o * 100).toFixed(1)}%`, 'stop-color': c, 'stop-opacity': a ?? 1 })))), `url(#${id})`];
}
// soft glow behind a hot (or cold) part: a blurred copy that breathes
function glow(tag, attrs, c, o = {}) {
  const id = 'tb' + (++gid);
  return [sv('defs', {}, sv('filter', { id, x: '-60%', y: '-60%', width: '220%', height: '220%' }, sv('feGaussianBlur', { stdDeviation: o.blur ?? 6 }))), sv(tag, { ...attrs, fill: c, stroke: 'none', filter: `url(#${id})`, opacity: o.op ?? 0.55, class: still() ? null : 'th-glow' })];
}
// dots travelling along a path; kt/kp time them (slower where the path resists), fade/fill change them on the way
function dots(d, o = {}) {
  if (still()) return [];
  const n = o.n ?? 4, dur = o.dur ?? 3, out = [];
  for (let i = 0; i < n; i++) {
    const begin = `${(-(i * dur / n) - (o.off || 0)).toFixed(2)}s`, am = { dur: `${dur}s`, repeatCount: 'indefinite', begin, path: d };
    if (o.kt) Object.assign(am, { keyTimes: o.kt, keyPoints: o.kp, calcMode: 'linear' });
    const kids = [sv('animateMotion', am)];
    if (o.fade) kids.push(sv('animate', { attributeName: 'opacity', values: o.fade, dur: `${dur}s`, begin, repeatCount: 'indefinite' }));
    if (o.fill) kids.push(sv('animate', { attributeName: 'fill', values: o.fill, dur: `${dur}s`, begin, repeatCount: 'indefinite' }));
    out.push(sv('circle', { r: o.r ?? 2.4, fill: o.c ?? '#ffffff', 'fill-opacity': o.op ?? 0.85, class: 'th-dot' }, ...kids));
  }
  return out;
}
// a moving dash along a path: shows the direction and speed of a flow (speed in drawing units per second)
const dash = (d, o = {}) => still() ? [] : [sv('path', { d, fill: 'none', stroke: o.c ?? '#ffffff', 'stroke-opacity': o.op ?? 0.5, 'stroke-width': o.w ?? 1.6, 'stroke-linecap': 'round', 'stroke-dasharray': '5 13', class: 'th-flow', style: `animation-duration:${(18 / lim(o.speed ?? 30, 4, 300)).toFixed(2)}s` })];
// a pipe or stream: dark casing, coloured core and a moving dash inside
function pipe(d, c, o = {}) {
  const w = o.w ?? 5, base = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  return [sv('path', { ...base, stroke: '#0d0f12', 'stroke-opacity': 0.6, 'stroke-width': w + 3 }), sv('path', { ...base, stroke: c, 'stroke-width': w }), ...dash(d, { speed: o.speed, w: Math.max(1.2, w * 0.4), op: o.dop ?? 0.5 })];
}
// a wavy arrow for heat leaving or entering a surface; it drifts along its direction and fades
function wave(x, y, ang = -90, o = {}) {
  const L = o.len ?? 20, a = o.amp ?? 2.4, c = o.c ?? HOT, n = Math.max(2, Math.round(L / 6)), s = L / n;
  let d = 'M0 0'; for (let i = 0; i < n; i++) d += ` Q${((i + 0.5) * s).toFixed(1)} ${i % 2 ? a * 2 : -a * 2} ${((i + 1) * s).toFixed(1)} 0`;
  const g = sv('g', still() ? {} : { class: 'th-rise', style: `animation-duration:${o.dur ?? 2.4}s;animation-delay:${(-(o.delay ?? 0)).toFixed(2)}s` },
    sv('path', { d, fill: 'none', stroke: c, 'stroke-width': o.w ?? 1.6, 'stroke-linecap': 'round' }), sv('path', { d: `M${L + 5} 0 L${L - 1} -3.4 L${L - 1} 3.4 Z`, fill: c }));
  return sv('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang})`, opacity: o.op ?? 0.95 }, g);
}
// several waves spread along a line
function waves(x1, y1, x2, y2, n, ang, o = {}) { const out = []; for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : 0.5; out.push(wave(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, ang, { ...o, delay: (o.dur ?? 2.4) * ((i * 0.38) % 1) })); } return out; }
// a spinning rotor: fan or pump impeller of radius r
function rotor(cx, cy, r, c, o = {}) {
  const nb = o.blades ?? 4, bl = [];
  for (let i = 0; i < nb; i++) { const a = i * 2 * Math.PI / nb, b = a + 0.9, p = (rr, t) => `${(cx + rr * Math.cos(t)).toFixed(1)} ${(cy + rr * Math.sin(t)).toFixed(1)}`; bl.push(sv('path', { d: `M${p(r * 0.18, a)} Q${p(r * 0.75, a - 0.15)} ${p(r, b - 0.35)} L${p(r * 0.62, b)} Q${p(r * 0.4, a + 0.6)} ${p(r * 0.18, a + 0.5)} Z`, fill: c, 'fill-opacity': 0.85 })); }
  return sv('g', still() ? {} : { class: 'th-spin', style: `animation-duration:${(o.dur ?? 1.2).toFixed(2)}s` }, sv('circle', { cx, cy, r: r + 0.01, fill: 'none', stroke: 'none' }), ...bl, sv('circle', { cx, cy, r: r * 0.2, fill: '#2b2f36', stroke: c }));
}
// heat packets crossing resistances in series: the time spent in each part is its share of the resistance
function packets(xs, Rs, y, o = {}) {
  const tot = Rs.reduce((a, b) => a + b, 0); if (!(tot > 0)) return [];
  let t = 0; const kt = [0], X = xs[xs.length - 1] - xs[0]; for (const r of Rs) { t += r / tot; kt.push(Math.min(1, t)); } kt[kt.length - 1] = 1;
  const kp = xs.map(x => (x - xs[0]) / X); let ktS = kt, kpS = kp, d = `M${xs[0]} ${y} L${xs[xs.length - 1]} ${y}`;
  if (o.rev) { ktS = kt.map(v => 1 - v).reverse(); kpS = kp.map(v => 1 - v).reverse(); d = `M${xs[xs.length - 1]} ${y} L${xs[0]} ${y}`; ktS = ktS.map(v => v); kpS = kpS.map(v => v); }
  const fix = a => { for (let i = 1; i < a.length; i++) a[i] = Math.max(a[i], a[i - 1]); return a.map(v => v.toFixed(4)).join(';'); };
  return dots(d, { n: o.n ?? 3, dur: o.dur ?? 6, r: o.r ?? 3, c: o.c ?? '#ffd27a', op: 0.9, kt: fix(ktS), kp: fix(kpS), off: o.off });
}
// molecules jiggling inside a box: faster when hotter
function jiggle(x, y, w, h, n, dur, c = '#ffffff') {
  if (still() || w < 8 || h < 8) return [];
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, out = [];
  for (let i = 0; i < n; i++) { const pts = Array.from({ length: 6 }, () => `${(x + 3 + rnd() * (w - 6)).toFixed(1)} ${(y + 3 + rnd() * (h - 6)).toFixed(1)}`); out.push(...dots(`M${pts.join(' L')} Z`, { n: 1, dur: dur * (0.8 + rnd() * 0.4), r: 1.8, c, op: 0.75, off: rnd() * dur })); }
  return out;
}
// a falling drop (condensate)
const drip = (x, y, c = '#7fb6ff', delay = 0) => sv('path', { d: `M${x} ${y} q3 5 0 7 q-3 -2 0 -7 Z`, fill: c, class: still() ? null : 'th-drip', style: still() ? null : `animation-delay:${-delay}s` });
// light texture so each material reads at a glance (brick courses, insulation fibres, concrete grit, wood grain, metal sheen)
function texture(m, x, y, w, h) {
  const g = sv('g', { opacity: 0.35 }), K = MATS[m]?.[1] ?? 1, line = (d, c = '#0d0f12', sw = 0.8) => g.append(sv('path', { d, fill: 'none', stroke: c, 'stroke-width': sw }));
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (m === 'brick') { for (let yy = y + 14; yy < y + h; yy += 14) line(`M${x} ${yy} h${w}`, '#efe6d8'); for (let yy = y, r = 0; yy < y + h - 1; yy += 14, r++) for (let xx = x + (r % 2 ? 11 : 3); xx < x + w - 1; xx += 22) line(`M${xx} ${yy} v${Math.min(14, y + h - yy)}`, '#efe6d8'); }
  else if (m === 'concrete' || m === 'plaster' || m === 'glass') { const nn = Math.round(w * h / (m === 'concrete' ? 90 : 260)); for (let i = 0; i < nn; i++) g.append(sv('circle', { cx: x + 1 + rnd() * (w - 2), cy: y + 1 + rnd() * (h - 2), r: 0.5 + rnd() * (m === 'concrete' ? 1.3 : 0.6), fill: '#0d0f12' })); }
  else if (K < 0.12 && m !== 'air') { for (let yy = y + 6; yy < y + h - 3; yy += 9) { let d = `M${x} ${yy}`; for (let xx = x, i = 0; xx < x + w; xx += 5, i++) d += ` L${Math.min(x + w, xx + 5)} ${yy + (i % 2 ? -2 : 2) * (0.6 + rnd() * 0.6)}`; line(d, '#3b3020', 0.7); } }
  else if (m === 'wood' || m === 'cork') { for (let xx = x + 4; xx < x + w - 2; xx += 7) line(`M${xx} ${y} q3 ${h / 4} 0 ${h / 2} q-3 ${h / 4} 0 ${h / 2}`, '#3b2a18'); }
  else if (K >= 10) { line(`M${x + 2} ${y} v${h}`, '#ffffff', Math.min(2, w / 6)); if (w > 18) line(`M${x + w * 0.62} ${y} v${h}`, '#ffffff', 0.8); }
  return g;
}
function bisect(f, a, b, n = 80) { let fa = f(a); for (let i = 0; i < n; i++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
// buttons that jump to a related tab elsewhere in the app
function related(...links) {
  return el('div', { class: 'chips' }, el('span', { class: 'hint', text: 'Related:' }), links.map(([m, v, t]) => el('button', { class: 'chip', type: 'button', text: t + ' →', onclick: () => { document.querySelector(`.modes [data-mode=${m}]`)?.click(); setTimeout(() => document.querySelector(`button[data-view=${v}]`)?.click(), 30); } })));
}

// ---------- data ----------
const MATS = { // [name, k W/(m·K), density kg/m³, cp J/(kg·K)]
  copper: ['Copper', 390, 8960, 385], alu: ['Aluminium alloy', 167, 2700, 896], steel: ['Mild steel', 50, 7850, 490], ss: ['Stainless steel', 16, 8000, 500], cast: ['Cast iron', 50, 7200, 460], invar: ['Invar', 10, 8100, 515],
  cfrp: ['CFRP (through thickness)', 0.7, 1550, 1000], gfrp: ['GFRP', 0.35, 1900, 1000], epoxy: ['Epoxy, resin', 0.2, 1200, 1100], board: ['Tooling board (PU)', 0.3, 700, 1400], nylon: ['Nylon', 0.25, 1140, 1700], silicone: ['Silicone rubber', 0.25, 1200, 1300],
  glass: ['Glass', 1.0, 2500, 840], concrete: ['Concrete', 1.4, 2300, 880], brick: ['Brick', 0.7, 1800, 840], plaster: ['Plasterboard', 0.21, 700, 1000], wood: ['Wood (softwood)', 0.13, 500, 1600],
  mwool: ['Mineral wool', 0.038, 30, 840], pir: ['PIR foam board', 0.022, 32, 1400], eps: ['Polystyrene (EPS)', 0.036, 20, 1300], cfb: ['Ceramic fibre blanket', 0.09, 128, 1070], aerogel: ['Aerogel blanket', 0.016, 150, 1000], cork: ['Cork', 0.045, 120, 1800],
  air: ['Still air gap', 0.026, 1.2, 1006], water: ['Water', 0.6, 1000, 4180], cell: ['Li-ion cell (radial)', 0.8, 2900, 1000], pad: ['Thermal pad', 3, 2500, 1000], paste: ['Thermal paste', 5, 2500, 800] };
const MAT_OPTS = Object.entries(MATS).map(([k, m]) => [k, `${m[0]} (${m[1]})`]);
const MATCOL = k => ({ copper: '#c8794b', alu: '#a9b4c2', steel: '#7f8b99', ss: '#9aa5b3', cast: '#6c7480', invar: '#8d96a3', cfrp: '#4b5563', gfrp: '#b8c9a3', epoxy: '#c9a86a', board: '#c9915a', nylon: '#e2dccb', silicone: '#d06a4e', glass: '#9fd3e6', concrete: '#a69d8a', brick: '#b5654d', plaster: '#e6e1d6', wood: '#a07a4f', mwool: '#e7d27a', pir: '#efe3a8', eps: '#f2f2f2', cfb: '#f0eadc', aerogel: '#d8e6f0', cork: '#b88a5a', air: '#334155', water: '#4d8fd9', cell: '#6d8c5a', pad: '#8fb3a0', paste: '#cfd6de' }[k] || '#7d8a9c');
// fluid properties at a temperature (°C): rho kg/m³, cp J/(kg·K), k W/(m·K), mu Pa·s, beta 1/K
const logInterp = (tab, t) => Math.exp(interp(tab.map(([a, b]) => [a, Math.log(b)]), t));
const FLUIDS = {
  air: { name: 'Air', props: t => { const TK = t + K0; return { rho: 101325 / (287.05 * TK), cp: 1006, k: 0.0257 * (TK / 293.15) ** 0.82, mu: 1.516e-5 * (TK / 293.15) ** 1.72 * 101325 / (287.05 * TK), beta: 1 / TK }; } },
  water: { name: 'Water', props: t => ({ rho: 1000 - 0.0178 * Math.abs(t - 4) ** 1.7, cp: 4180, k: 0.569 + 0.0019 * t - 7.8e-6 * t * t, mu: 2.414e-5 * 10 ** (247.8 / (t + K0 - 140)), beta: interp([[0, -0.68e-4], [10, 0.88e-4], [20, 2.07e-4], [40, 3.85e-4], [60, 5.23e-4], [80, 6.43e-4], [100, 7.5e-4]], t) }) },
  glycol: { name: 'Water–glycol 50%', props: t => ({ rho: 1075 - 0.45 * t, cp: 3250 + 3.5 * t, k: 0.37 + 0.0008 * t, mu: logInterp([[-20, 0.0204], [0, 0.0071], [20, 0.0038], [40, 0.0022], [60, 0.0014], [80, 0.001], [100, 0.00075]], t), beta: 6e-4 }) },
  oil: { name: 'Mineral oil (SAE 30)', props: t => ({ rho: 890 - 0.6 * t, cp: 1880 + 3.6 * t, k: 0.145 - 0.00012 * t, mu: logInterp([[0, 1.6], [20, 0.29], [40, 0.1], [60, 0.04], [80, 0.02], [100, 0.012], [120, 0.008], [150, 0.0045]], t), beta: 7e-4 }) },
};
const FL_OPTS = Object.entries(FLUIDS).map(([k, f]) => [k, f.name]);
const props = (fl, t) => { const p = FLUIDS[fl].props(t); p.nu = p.mu / p.rho; p.alpha = p.k / (p.rho * p.cp); p.Pr = p.mu * p.cp / p.k; return p; };

// =====================================================================
// CONDUCTION & INSULATION
// =====================================================================
const WALLS = {
  house: { name: 'House wall', geo: 'flat', m1: 'brick', t1: 102, m2: 'mwool', t2: 100, m3: 'concrete', t3: 100, m4: 'plaster', t4: 12.5, Ti: 20, To: 0, hi: 7.7, ho: 25, A: 10, d: 50 },
  tool: { name: 'Heated tool', geo: 'flat', m1: 'alu', t1: 20, m2: 'cfb', t2: 25, m3: 'none', t3: 0, m4: 'none', t4: 0, Ti: 180, To: 20, hi: 1000, ho: 8, A: 1, d: 50 },
  battery: { name: 'Battery box', geo: 'flat', m1: 'alu', t1: 2, m2: 'pir', t2: 20, m3: 'gfrp', t3: 2, m4: 'none', t4: 0, Ti: 25, To: -10, hi: 5, ho: 15, A: 0.5, d: 50 },
  pipe: { name: 'Hot pipe', geo: 'pipe', m1: 'steel', t1: 3, m2: 'mwool', t2: 50, m3: 'none', t3: 0, m4: 'none', t4: 0, Ti: 150, To: 15, hi: 1000, ho: 10, A: 10, d: 54 },
  cold: { name: 'Cold store panel', geo: 'flat', m1: 'steel', t1: 0.6, m2: 'pir', t2: 100, m3: 'steel', t3: 0.6, m4: 'none', t4: 0, Ti: -20, To: 25, hi: 10, ho: 8, A: 20, d: 50 },
};
function wallCalc(s) {
  const L = [1, 2, 3, 4].map(i => [s['m' + i], +s['t' + i]]).filter(([m, t]) => m !== 'none' && MATS[m] && t > 0), R = [];
  if (s.geo === 'pipe') {
    let r = s.d / 2000; const Lm = s.A; R.push(['inside film', 1 / (s.hi * 2 * Math.PI * r * Lm), null, r]);
    for (const [m, t] of L) { const r2 = r + t / 1000; R.push([MATS[m][0], Math.log(r2 / r) / (2 * Math.PI * MATS[m][1] * Lm), m, r2, t]); r = r2; }
    R.push(['outside film', 1 / (s.ho * 2 * Math.PI * r * Lm), null, r]);
  } else { R.push(['inside film', 1 / (s.hi * s.A)]); for (const [m, t] of L) R.push([MATS[m][0], t / 1000 / (MATS[m][1] * s.A), m, null, t]); R.push(['outside film', 1 / (s.ho * s.A)]); }
  const Rt = R.reduce((a, b) => a + b[1], 0), Q = (s.Ti - s.To) / Rt; let t = s.Ti; const temps = [t]; for (const r of R) { t -= Q * r[1]; temps.push(t); }
  return { L, R, Rt, Q, temps, U: 1 / (Rt * s.A) };
}
function wallCard() {
  const st = state('heat.wall', Object.assign({ preset: 'house' }, WALLS.house));
  const MO = [['none', '—'], ...MAT_OPTS];
  const I = { geo: sel(st.geo, [['flat', 'Flat wall or panel'], ['pipe', 'Pipe (layers outside)']]), m1: sel(st.m1, MO), t1: num(st.t1, { min: 0 }), m2: sel(st.m2, MO), t2: num(st.t2, { min: 0 }), m3: sel(st.m3, MO), t3: num(st.t3, { min: 0 }), m4: sel(st.m4, MO), t4: num(st.t4, { min: 0 }),
    Ti: num(st.Ti), To: num(st.To), hi: num(st.hi, { min: 0.1 }), ho: num(st.ho, { min: 0.1 }), A: num(st.A, { min: 0.001 }), d: num(st.d, { min: 1 }) };
  const out = el('div'), fig = figBox(), ch = chartBox(), ctl = el('div');
  function render() {
    const pipe = st.geo === 'pipe', c = wallCalc(st), ts = c.temps, Tsurf = ts[ts.length - 2], flux = pipe ? c.Q / st.A : c.Q / st.A;
    ctl.replaceChildren(controls(field('Shape', I.geo), field('Layer 1 (inside)', I.m1), field('Thickness 1 (mm)', I.t1), field('Layer 2', I.m2), field('Thickness 2 (mm)', I.t2), field('Layer 3', I.m3), field('Thickness 3 (mm)', I.t3), field('Layer 4 (outside)', I.m4), field('Thickness 4 (mm)', I.t4),
      field('Inside temperature (°C)', I.Ti), field('Outside temperature (°C)', I.To), field('Inside film h (W/m²K)', I.hi, 'still air 8, liquid 500–5000'), field('Outside film h (W/m²K)', I.ho, 'indoors 8–10, outdoors 25'), field(pipe ? 'Pipe length (m)' : 'Area (m²)', I.A), pipe ? field('Pipe bore (mm)', I.d) : null));
    out.replaceChildren(tiles(tile('Heat flow', ...kW(c.Q), pipe ? `${fmt(c.Q / st.A, 1)} W per metre` : `${fmt(flux, 1)} W/m²`), tile(pipe ? 'Loss per metre per K' : 'U-value', fmt(c.U, pipe ? 3 : 3), pipe ? 'W/(m·K)' : 'W/(m²·K)', `R total ${fmt(pipe ? c.Rt * st.A : c.Rt * st.A, 3)} ${pipe ? 'm·K/W' : 'm²·K/W'}`), tile('Outer surface', fT(Tsurf), '', `inner surface ${fT(ts[1])}`),
      tile('Energy per day', fmt(Math.abs(c.Q) * 24 / 1000, 2), 'kWh', 'if it runs all day')),
      Tsurf > 60 ? verdict(`Outer surface ${fT(Tsurf)}: a burn risk on contact. Add insulation or a guard.`, 'warn') : null, Tsurf < st.To - 1 && st.To > 15 ? note('The outer surface is colder than the air: check the dew point on the Air, steam & cooling tab for condensation.') : null);
    // diagram: layers to scale (minimum width) coloured by temperature, the profile, heat crossing (slow where the resistance is high) and leaving the far face
    const k = [title(16, 18, `Temperature through the ${pipe ? 'pipe wall and lagging' : 'wall'}`)], x0 = 70, x1 = 530, fw = 46, tot = c.L.reduce((a, [, t]) => a + t, 0) || 1;
    const avail = x1 - x0 - 2 * fw, ws = c.L.map(([, t]) => Math.max(16, t / tot * avail)), sc = avail / ws.reduce((a, b) => a + b, 0), xs = [x0, x0 + fw];
    ws.forEach(w => xs.push(xs[xs.length - 1] + w * sc)); xs.push(x1);
    const tmin = Math.min(...ts), tmax = Math.max(...ts), Y = t => 186 - (t - tmin) / ((tmax - tmin) || 1) * 124, tn = t => (t - tmin) / ((tmax - tmin) || 1), out_ = st.Ti > st.To, n = ts.length;
    const [ga, fa] = lgrad([[0, tcol(tn(ts[0])), 0.06], [1, tcol(tn(ts[1])), 0.4]], x0, 0, x0 + fw, 0), [gb, fb] = lgrad([[0, tcol(tn(ts[n - 2])), 0.4], [1, tcol(tn(ts[n - 1])), 0.06]], x1 - fw, 0, x1, 0);
    k.push(ga, gb, sv('rect', { x: x0, y: 44, width: fw, height: 150, fill: fa }), sv('rect', { x: x1 - fw, y: 44, width: fw, height: 150, fill: fb }));
    c.L.forEach(([m, t], i) => { const xa = xs[i + 1], xb = xs[i + 2], [gd, g] = lgrad([[0, tcol(tn(ts[i + 1]))], [1, tcol(tn(ts[i + 2]))]], xa, 0, xb, 0);
      k.push(gd, sv('rect', { x: xa, y: 44, width: xb - xa, height: 150, fill: MATCOL(m), 'fill-opacity': 0.8 }), sv('rect', { x: xa, y: 44, width: xb - xa, height: 150, fill: g, 'fill-opacity': 0.5 }), texture(m, xa, 44, xb - xa, 150), sv('rect', { x: xa, y: 44, width: xb - xa, height: 150, fill: 'none', stroke: '#1d232c' }), T((xa + xb) / 2, 221, `${t} mm`, { s: 10 }));
      if (xb - xa > 34) k.push(T((xa + xb) / 2, 208, MATS[m][0].split(' (')[0].split(' ')[0], { s: 10, c: INK })); });
    // heat crossing: packets spend longer in the layers that resist most
    const bx = [x0, ...xs.slice(1, -1), x1], Rs = c.R.map(r => r[1]);
    for (const [yy, off] of [[54, 0], [120, 2], [184, 4]]) k.push(...packets(bx, Rs, yy, { rev: !out_, off, c: out_ ? '#ffcf7a' : '#ffcf7a' }));
    // heat arriving at one face and leaving the other
    const nw = lim(Math.round(2 + Math.log10(1 + Math.abs(flux)) * 1.2), 2, 5), wl = lim(12 + Math.log10(1 + Math.abs(flux)) * 6, 12, 30);
    if (out_) k.push(...waves(x0 + 4, 70, x0 + 4, 170, nw, 0, { len: Math.min(wl, fw - 12), c: HOT }), ...waves(x1 - fw + 4, 70, x1 - fw + 4, 170, nw, 0, { len: Math.min(wl, fw - 12), c: HOT, op: 0.8 }));
    else k.push(...waves(x1 - 6, 70, x1 - 6, 170, nw, 180, { len: Math.min(wl, fw - 12), c: HOT }), ...waves(x0 + fw - 6, 70, x0 + fw - 6, 170, nw, 180, { len: Math.min(wl, fw - 12), c: HOT, op: 0.8 }));
    const pts = ts.map((t, i) => [i === 0 ? x0 : i === ts.length - 1 ? x1 : xs[i], Y(t)]);
    k.push(sv('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#0d0f12', 'stroke-opacity': 0.5, 'stroke-width': 4.4 }), sv('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#ffe28a', 'stroke-width': 2.4 }));
    pts.forEach(([x, y], i) => { k.push(sv('circle', { cx: x, cy: y, r: 3.4, fill: '#ffe28a', stroke: '#0d0f12' })); if (i === 0 || i === pts.length - 1 || i === 1 || i === pts.length - 2) k.push(T(x + (i === 0 ? 4 : i === pts.length - 1 ? -4 : i === 1 ? 6 : -6), y - 8, fT(ts[i]), { a: i === 0 || i === 1 ? 'start' : 'end', c: INK, s: 10.5, h: 1 })); });
    k.push(T(x0 + fw / 2, 208, pipe ? 'fluid' : 'inside', { s: 10 }), T(x1 - fw / 2, 208, pipe ? 'air' : 'outside', { s: 10 }));
    k.push(...arrow(260, 30, 340, 30, out_ ? HOT : COLD, 2), T(350, 34, `${fmt(Math.abs(flux), 1)} ${pipe ? 'W/m' : 'W/m²'}`, { a: 'start', c: INK }));
    if (pipe) { const rx = 32, ry = 120, gi = 'tp' + (++gid), ro = 24, rin = 12;
      k.push(sv('defs', {}, sv('radialGradient', { id: gi, cx: rx, cy: ry, r: ro, gradientUnits: 'userSpaceOnUse' }, sv('stop', { offset: `${rin / ro * 100}%`, 'stop-color': tcol(tn(ts[2])) }), sv('stop', { offset: '100%', 'stop-color': tcol(tn(ts[n - 2])) }))));
      k.push(sv('circle', { cx: rx, cy: ry, r: ro, fill: `url(#${gi})`, 'fill-opacity': 0.8, stroke: STEEL }), sv('circle', { cx: rx, cy: ry, r: rin, fill: '#7f8b99', stroke: STEEL }), sv('circle', { cx: rx, cy: ry, r: rin - 3, fill: tcol(tn(ts[0])) }), T(rx, ry + 38, 'section', { s: 9.5 })); }
    const iy = Y(ts[1]) < 120 ? 150 : 74; k.push(ii(x0 + fw / 2, iy, 'filmcoef'), ii(xs[1] + 12, iy, 'conduction'), ii(x1 - fw / 2, 74, 'uvalue'));
    if (!still()) k.push(T(300, 238, 'dots carry the heat across: they slow down in the layers that resist it most', { s: 9.5 }));
    fig.replaceChildren(mk(600, still() ? 230 : 244, 'Layers and temperature profile', k));
    // heat flow against thickness of the best insulating layer
    const li = c.L.length ? c.L.reduce((b, [m], i) => MATS[m][1] < MATS[c.L[b][0]][1] ? i : b, 0) : -1;
    if (li >= 0) { const key = 't' + ([1, 2, 3, 4].filter(i => st['m' + i] !== 'none' && +st['t' + i] > 0)[li]), t0 = +st[key], tm = Math.max(10, t0 * 3), xsx = Array.from({ length: 40 }, (_, i) => tm * i / 39);
      lineChart(ch.svg, [{ label: 'Heat flow', pts: xsx.map(t => [t, Math.abs(wallCalc({ ...st, [key]: t }).Q)]) }], { xlab: `${MATS[c.L[li][0]][0]} thickness (mm)`, ylab: st.Ti >= st.To ? 'Heat loss (W)' : 'Heat gain (W)', unit: 'W', ylo: 0, H: 190, points: [{ x: t0, y: Math.abs(c.Q), label: 'you' }] }); }
  }
  bind('heat.wall', st, I, render); render();
  return card('Heat through walls, panels and pipes', 'layers, U-value, surface temperatures', presetRow('heat.wall', st, I, WALLS, render), ctl, fig, out, h4('Heat flow against insulation thickness'), ch.node,
    note('Each layer and each surface film is a thermal resistance in series: R = t / k for a flat layer, ln(r₂/r₁) / (2πk) per metre for a pipe layer, 1 / h for a film. The first few millimetres of insulation do the most good.'),
    related(['composite', 'process', 'Heater blanket'], ['electrical', 'heaters', 'Heating elements']));
}
function touchCard() {
  const st = state('heat.touch', { geo: 'pipe', Th: 180, Ta: 20, mat: 'mwool', Ts: 50, ho: 10, D: 60 });
  const I = { geo: sel(st.geo, [['pipe', 'Pipe'], ['flat', 'Flat surface']]), Th: num(st.Th), Ta: num(st.Ta), mat: sel(st.mat, MAT_OPTS.filter(([k]) => MATS[k][1] < 0.3)), Ts: num(st.Ts), ho: num(st.ho, { min: 1 }), D: num(st.D, { min: 5 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  const surf = (t, s) => { const k = MATS[s.mat][1]; if (s.geo === 'flat') { const R = t / 1000 / k + 1 / s.ho; return { Ts: s.Ta + (s.Th - s.Ta) / R / s.ho, q: (s.Th - s.Ta) / R }; } const r1 = s.D / 2000, r2 = r1 + t / 1000, R = Math.log(r2 / r1) / (2 * Math.PI * k) + 1 / (s.ho * 2 * Math.PI * r2), q = (s.Th - s.Ta) / R; return { Ts: s.Ta + q / (s.ho * 2 * Math.PI * r2), q }; };
  function render() {
    const ok = st.Ts > st.Ta && st.Ts < st.Th, t = ok ? bisect(x => surf(x, st).Ts - st.Ts, 0, 1000) : NaN, bare = surf(0, st), ins = ok ? surf(t, st) : bare, un = st.geo === 'flat' ? 'W/m²' : 'W/m';
    out.replaceChildren(tiles(tile('Insulation needed', ok ? fmt(t, t < 10 ? 1 : 0) : '—', 'mm', `${MATS[st.mat][0]} for ${st.Ts} °C outside`), tile('Bare surface loses', fmt(bare.q, 0), un, `at ${st.Th} °C`), tile('Insulated loses', fmt(ins.q, 0), un, ok ? `saves ${fmt((1 - ins.q / bare.q) * 100, 0)}%` : '')),
      !ok ? verdict('The target surface temperature must lie between the air and the hot surface.', 'warn') : t > 200 ? verdict('That needs a very thick layer: use a better insulant, a guard cage or a lower surface target.', 'warn') : null);
    const k = [title(16, 18, st.geo === 'pipe' ? 'Lagged pipe, cross-section' : 'Insulated hot surface')], cx = 140, cy = 122, tt = ok ? t : 0, f = (st.Ts - st.Ta) / ((st.Th - st.Ta) || 1), q = lim(ins.q / (bare.q || 1), 0, 1);
    if (st.geo === 'pipe') { const r1 = 30, rf = 24, r2 = r1 + lim(tt / (st.D / 2) * r1, 6, 58), gi = 'tp' + (++gid);
      k.push(sv('defs', {}, sv('radialGradient', { id: gi, cx, cy, r: r2, gradientUnits: 'userSpaceOnUse' }, sv('stop', { offset: `${r1 / r2 * 100}%`, 'stop-color': tcol(0.97) }), sv('stop', { offset: '100%', 'stop-color': tcol(f) }))));
      k.push(...glow('circle', { cx, cy, r: r2 + 4 }, tcol(f), { blur: 7, op: 0.35 }), sv('circle', { cx, cy, r: r2, fill: `url(#${gi})`, 'fill-opacity': 0.85 }));
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + 0.2, p = rr => `${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`, m = (r1 + r2) / 2; if (r2 - r1 > 12) k.push(sv('path', { d: `M${p(r1 + 3)} Q${(cx + m * Math.cos(a + 0.12)).toFixed(1)} ${(cy + m * Math.sin(a + 0.12)).toFixed(1)} ${p(r2 - 3)}`, fill: 'none', stroke: '#0d0f12', 'stroke-opacity': 0.18 })); }
      k.push(sv('circle', { cx, cy, r: r2, fill: 'none', stroke: '#c9d2de', 'stroke-width': 1.6 }), sv('circle', { cx, cy, r: r1, fill: '#7f8b99', stroke: STEEL }), sv('circle', { cx, cy, r: rf, fill: tcol(1) }), ...glow('circle', { cx, cy, r: rf - 3 }, '#ffd08a', { blur: 4, op: 0.5 }));
      k.push(...dots(`M${cx - 12} ${cy} A12 12 0 1 1 ${cx + 12} ${cy} A12 12 0 1 1 ${cx - 12} ${cy}`, { n: 3, dur: 2.4, r: 1.8, c: '#fff4d6' }));
      const L = Math.min(10 + 22 * Math.sqrt(q), 104 - r2); for (let i = 0; i < 8; i++) { const a = i * 45 + 22.5, ar = a * Math.PI / 180; k.push(wave(cx + (r2 + 5) * Math.cos(ar), cy + (r2 + 5) * Math.sin(ar), a, { len: L, c: tcol(Math.max(0.55, f)), op: 0.4 + 0.6 * Math.sqrt(q), delay: i * 0.3 })); }
      k.push(dimL(cx + r1, cy, cx + r2, cy, '', {}), T(cx + (r1 + r2) / 2, cy - 8, `${fmt(tt, 0)} mm`, { c: INK, s: 10.5, h: 1 }), ii(cx - r2 - 12, cy - r2 + 8, 'insulation'));
    } else { const bw = lim(tt * 1.2, 8, 110), [gd, g] = lgrad([[0, tcol(0.97)], [1, tcol(f)]], 90, 0, 90 + bw, 0);
      k.push(...glow('rect', { x: 52, y: 50, width: 30, height: 140 }, tcol(1), { blur: 6, op: 0.4 }), sv('rect', { x: 60, y: 50, width: 30, height: 140, fill: '#7f8b99' }), gd, sv('rect', { x: 90, y: 50, width: bw, height: 140, fill: MATCOL(st.mat), 'fill-opacity': 0.5 }), sv('rect', { x: 90, y: 50, width: bw, height: 140, fill: g, 'fill-opacity': 0.6, stroke: STEEL }), texture(st.mat, 90, 50, bw, 140));
      k.push(...waves(90 + bw + 5, 66, 90 + bw + 5, 174, 4, 0, { len: 10 + 22 * Math.sqrt(q), c: tcol(Math.max(0.55, f)), op: 0.4 + 0.6 * Math.sqrt(q) }), T(75, 205, 'hot', { s: 10 }), T(90 + bw / 2, 205, `${fmt(tt, 0)} mm`, { s: 10, c: INK }), ii(90 + bw + 12, 44, 'insulation')); }
    k.push(T(330, 64, `hot side ${st.Th} °C`, { a: 'start', c: HOT, w: 600 }), T(330, 86, `outside surface ${st.Ts} °C`, { a: 'start', c: tcol(f), w: 600 }), T(330, 108, `air ${st.Ta} °C`, { a: 'start', c: COLD }), ii(318, 82, 'touchtemp'));
    // heat lost: insulated against bare, to scale
    const bwid = 200;
    k.push(T(330, 140, `insulated: ${fmt(ins.q, 0)} ${un}`, { a: 'start', c: INK, s: 10.5 }), sv('rect', { x: 330, y: 146, width: Math.max(2, bwid * q), height: 9, rx: 3, fill: AMBER, 'fill-opacity': 0.85 }),
      T(330, 176, `bare: ${fmt(bare.q, 0)} ${un}`, { a: 'start', s: 10.5 }), sv('rect', { x: 330, y: 182, width: bwid, height: 9, rx: 3, fill: RED, 'fill-opacity': 0.6 }));
    fig.replaceChildren(mk(600, 216, 'Insulation for a touch-safe surface', k));
    const tm = Math.max(20, (ok ? t : 50) * 2.5), xs = Array.from({ length: 40 }, (_, i) => tm * i / 39);
    lineChart(ch.svg, [{ label: 'Surface temperature', pts: xs.map(x => [x, surf(x, st).Ts]) }], { xlab: 'Insulation thickness (mm)', ylab: 'Surface (°C)', unit: '°C', H: 180, hlines: [{ y: st.Ts, label: 'target', color: AMBER }], points: ok ? [{ x: t, y: st.Ts, label: 'needed' }] : [] });
  }
  bind('heat.touch', st, I, render); render();
  return card('Insulation for a safe surface', 'thickness for a touch-safe temperature', controls(field('Shape', I.geo), field('Hot surface (°C)', I.Th), field('Air (°C)', I.Ta), field('Insulation', I.mat), field('Surface target (°C)', I.Ts, 'about 48–55 for brief touch'), field('Outside h (W/m²K)', I.ho, 'convection + radiation, 8–12 indoors'), field('Pipe outside diameter (mm)', I.D)), fig, out, h4('Surface temperature against thickness'), ch.node,
    note('Burn thresholds (EN ISO 13732-1) depend on the material and contact time: bare metal burns in about 1 s above roughly 65 °C, 10 s above about 55 °C; insulation jackets can safely be hotter because they conduct heat away from the skin slowly.'));
}

// =====================================================================
// CONVECTION, FINS & HEATSINKS
// =====================================================================
const GEOS = { vplate: 'Natural: vertical plate (height)', hcyl: 'Natural: horizontal pipe (diameter)', fplate: 'Forced: along a flat plate (length)', xcyl: 'Forced: across a pipe (diameter)', pipe: 'Forced: inside a pipe (bore)' };
function convH(geo, fl, Lm, V, Ts, Tf) {
  const p = props(fl, (Ts + Tf) / 2), dT = Math.abs(Ts - Tf) || 0.01, o = { p };
  if (geo === 'vplate' || geo === 'hcyl') {
    const Ra = G * Math.abs(p.beta) * dT * Lm ** 3 / (p.nu * p.alpha), a = geo === 'vplate' ? [0.825, 0.492] : [0.6, 0.559];
    o.Ra = Ra; o.Nu = (a[0] + 0.387 * Ra ** (1 / 6) / (1 + (a[1] / p.Pr) ** (9 / 16)) ** (8 / 27)) ** 2; o.regime = Ra > 1e9 ? 'turbulent natural convection' : 'laminar natural convection';
  } else {
    const Re = V * Lm / p.nu; o.Re = Re;
    if (geo === 'fplate') { o.Nu = Re < 5e5 ? 0.664 * Re ** 0.5 * p.Pr ** (1 / 3) : (0.037 * Re ** 0.8 - 871) * p.Pr ** (1 / 3); o.regime = Re < 5e5 ? 'laminar boundary layer' : 'turbulent over most of the plate'; }
    else if (geo === 'xcyl') { o.Nu = 0.3 + 0.62 * Re ** 0.5 * p.Pr ** (1 / 3) / (1 + (0.4 / p.Pr) ** (2 / 3)) ** 0.25 * (1 + (Re / 282000) ** (5 / 8)) ** 0.8; o.regime = Re < 2e5 ? 'laminar boundary layer with a wake' : 'turbulent'; }
    else { const lam = 3.66, f = (0.79 * Math.log(Math.max(Re, 3000)) - 1.64) ** -2, gn = (f / 8) * (Math.max(Re, 3000) - 1000) * p.Pr / (1 + 12.7 * Math.sqrt(f / 8) * (p.Pr ** (2 / 3) - 1));
      o.Nu = Re < 2300 ? lam : Re < 3000 ? lam + (gn - lam) * (Re - 2300) / 700 : gn; o.regime = Re < 2300 ? 'laminar pipe flow' : Re < 4000 ? 'transitional' : 'turbulent pipe flow'; }
  }
  o.h = o.Nu * p.k / Lm; return o;
}
function convSvg(geo, o, st) {
  const k = [title(16, 18, { vplate: 'Natural convection up a heated plate', hcyl: 'Plume rising from a hot pipe', fplate: 'Flow along a plate: the boundary layer', xcyl: 'Flow across a pipe', pipe: 'Flow inside a pipe' }[geo])], hot = st.Ts > st.Tf, sc = hot ? HOT : COLD;
  const sf = tcol(hot ? 0.95 : 0.08), nat = geo === 'vplate' || geo === 'hcyl', sp = nat ? lim(10 + 3 * Math.log10(Math.max(1, o.Ra)), 16, 46) : lim(22 + 20 * Math.log2(1 + st.V), 22, 120); // drawing units per second
  if (geo === 'vplate') { const x = 250, y0 = 50, y1 = 200, dl = yy => 4 + 1.6 * Math.pow(hot ? y1 - yy : yy - y0, 0.25) * 6;
    for (const s of [1, -1]) { let d = `M${x + s * 6} ${hot ? y1 : y0}`; const ys = []; for (let yy = y1; yy >= y0; yy -= 10) ys.push(yy); if (!hot) ys.reverse(); for (const yy of ys) d += ` L${x + s * (6 + dl(yy))} ${yy}`;
      const [gd, g] = lgrad([[0, sf, 0.5], [1, sf, 0]], x + s * 6, 0, x + s * 46, 0); k.push(gd, sv('path', { d: d + ` L${x + s * 6} ${hot ? y0 : y1} Z`, fill: g }), sv('path', { d, fill: 'none', stroke: sc, 'stroke-dasharray': '4 3', 'stroke-opacity': 0.8 }));
      for (const fr of [0.35, 0.7]) { let p = `M${x + s * 9} ${hot ? y1 : y0}`; for (const yy of ys) p += ` L${x + s * (6 + dl(yy) * fr)} ${yy}`; k.push(...dots(p, { n: 3, dur: 150 / (sp * (fr < 0.5 ? 1.15 : 0.8)), r: 2, c: hot ? '#ffd2b8' : '#cfe3ff', fade: '0.2;1;1;0.2' })); }
      k.push(...dots(hot ? `M${x + s * 120} ${y1 + 6} Q${x + s * 40} ${y1} ${x + s * 14} ${y1 - 30}` : `M${x + s * 120} ${y0 - 6} Q${x + s * 40} ${y0} ${x + s * 14} ${y0 + 30}`, { n: 2, dur: 4, r: 1.8, c: hot ? '#9cc6ff' : '#ffc2a8', fade: '0;0.9;0.9;0' })); }
    k.push(...glow('rect', { x: x - 8, y: y0, width: 16, height: y1 - y0 }, sf, { blur: 5, op: 0.6 }), sv('rect', { x: x - 6, y: y0, width: 12, height: y1 - y0, rx: 2, fill: sf }));
    k.push(T(x + 50, 60, 'boundary layer grows', { a: 'start', s: 10 }), ii(x + 48, 90, 'bndlayer'), ii(x - 50, 120, 'natconv'));
  } else if (geo === 'hcyl') { const cx = 250, cy = 150, R = 26, s_ = hot ? -1 : 1, yE = hot ? 44 : 214;
    const edge = s => `M${cx + s * R} ${cy} C${cx + s * R} ${cy + s_ * 26} ${cx + s * 12} ${cy + s_ * 44} ${cx + s * 13} ${cy + s_ * 62} S${cx + s * 34} ${yE - s_ * 18} ${cx + s * 36} ${yE}`;
    const [gd, g] = lgrad([[0, sf, 0.55], [1, sf, 0]], 0, cy, 0, yE);
    k.push(gd);
    k.push(sv('path', { d: `M${cx - R} ${cy} C${cx - R} ${cy + s_ * 26} ${cx - 12} ${cy + s_ * 44} ${cx - 13} ${cy + s_ * 62} S${cx - 34} ${yE - s_ * 18} ${cx - 36} ${yE} L${cx + 36} ${yE} C${cx + 34} ${yE - s_ * 18} ${cx + 13} ${cy + s_ * 80} ${cx + 13} ${cy + s_ * 62} S${cx + R} ${cy + s_ * 26} ${cx + R} ${cy} Z`, fill: g }));
    for (const s of [-1, 1]) { k.push(sv('path', { d: edge(s), fill: 'none', stroke: sc, 'stroke-width': 1.4, 'stroke-dasharray': '5 3', 'stroke-opacity': 0.8 }));
      k.push(...dots(`M${cx + s * 14} ${cy + s_ * 26} C${cx + s * 8} ${cy + s_ * 50} ${cx + s * 6} ${cy + s_ * 70} ${cx + s * 18} ${yE}`, { n: 3, dur: 110 / sp, r: 2, c: hot ? '#ffd2b8' : '#cfe3ff', fade: '1;1;0.1' }), ...dots(`M${cx + s * 110} ${cy - s_ * 40} Q${cx + s * 60} ${cy - s_ * 30} ${cx + s * 30} ${cy - s_ * 8}`, { n: 2, dur: 4, r: 1.8, c: hot ? '#9cc6ff' : '#ffc2a8', fade: '0;0.9;0.9;0' })); }
    k.push(...glow('circle', { cx, cy, r: R + 3 }, sf, { blur: 6, op: 0.6 }), sv('circle', { cx, cy, r: R, fill: sf, stroke: STEEL }), sv('circle', { cx, cy, r: R - 6, fill: 'none', stroke: '#0d0f12', 'stroke-opacity': 0.3 }));
    k.push(...arrow(cx, hot ? 80 : 210, cx, hot ? 52 : 228, sc, 1.6), T(cx + 40, 60, hot ? 'warm plume rises' : 'cool air sinks', { a: 'start', s: 10 }), ii(cx + 40, 90, 'natconv'));
  } else if (geo === 'fplate') { const x0 = 120, x1 = 520, y = 180, xtr = o.Re > 5e5 ? x0 + (x1 - x0) * 5e5 / o.Re : null, dB = x => { const f = (x - x0) / (x1 - x0), tur = xtr && x > xtr; return tur ? 22 + 50 * f ** 0.8 : 50 * Math.sqrt(f) * (xtr ? 0.5 : 1); };
    let d = `M${x0} ${y}`; for (let x = x0; x <= x1; x += 8) d += ` L${x} ${y - dB(x)}`;
    const [gd, g] = lgrad([[0, sf, 0.55], [1, sf, 0]], 0, y, 0, y - 75); k.push(gd, sv('path', { d: d + ` L${x1} ${y} Z`, fill: g }), sv('path', { d, fill: 'none', stroke: sc, 'stroke-dasharray': '4 3' }));
    for (const [yy, f] of [[60, 1], [95, 1], [130, 0.8], [160, 0.45]]) k.push(sv('path', { d: `M110 ${yy} H560`, fill: 'none', stroke: '#5a6577', 'stroke-dasharray': '2 5' }), ...dots(`M110 ${yy} H560`, { n: 4, dur: 450 / (sp * f), r: 2.2, c: yy > 140 ? (hot ? '#ffb38f' : '#9cc6ff') : '#cfe3ff', fade: '0;1;1;1;0' }));
    for (const yy of [60, 95, 130, 160]) k.push(...arrow(30, yy, 100, yy, BLUE, 1.2));
    for (let i = 0; i < 6; i++) { const yy = y - 6 - i * 8, l = 40 * Math.min(1, Math.sqrt((i + 0.5) / 4)); k.push(...arrow(330, yy, 330 + l, yy, '#9aa7b8', 1)); }
    if (xtr) { k.push(ln(xtr, y - 70, xtr, y, { c: AMBER, d: '3 3' }), T(xtr, y - 76, 'turbulent from here', { s: 10, c: AMBER })); for (let x = xtr + 30; x < x1 - 10; x += 55) k.push(rotor(x, y - dB(x) / 2, Math.min(8, dB(x) / 3), sc, { blades: 2, dur: 1.6 })); }
    k.push(...waves(380, y - 2, 500, y - 2, 3, hot ? -90 : 90, { len: 12, c: sc, op: 0.8 }).map((w_, i) => hot ? w_ : wave(380 + i * 60, y - 20, 90, { len: 12, c: sc, op: 0.8, delay: i * 0.7 })));
    k.push(...glow('rect', { x: x0, y, width: x1 - x0, height: 10 }, sf, { blur: 4, op: 0.6 }), sv('rect', { x: x0, y, width: x1 - x0, height: 10, rx: 2, fill: sf }));
    k.push(T(60, 52, `${fmt(st.V, 1)} m/s`, { c: INK }), ii(x0 + 60, y - 50, 'bndlayer'), ii(64, 176, 'reynolds'));
  } else if (geo === 'xcyl') { const cx = 260, cy = 125, R = 32;
    const [gd, g] = lgrad([[0, sf, 0.5], [1, sf, 0]], cx + 20, 0, cx + 220, 0); k.push(gd, sv('path', { d: `M${cx + 18} ${cy - 30} Q${cx + 120} ${cy - 32} ${cx + 220} ${cy} Q${cx + 120} ${cy + 32} ${cx + 18} ${cy + 30} Z`, fill: g }));
    for (const dy of [-70, -48, 48, 70]) { const p = `M40 ${cy + dy} C${cx - 80} ${cy + dy} ${cx - 40} ${cy + dy * (Math.abs(dy) < 60 ? 0.75 : 0.9)} ${cx} ${cy + dy * (Math.abs(dy) < 60 ? 0.75 : 0.9)} S${cx + 80} ${cy + dy} 520 ${cy + dy}`; k.push(sv('path', { d: p, fill: 'none', stroke: BLUE, 'stroke-width': 1.2, 'stroke-opacity': 0.7 }), ...dots(p, { n: 3, dur: 480 / sp * (Math.abs(dy) < 60 ? 0.85 : 1), r: 2.2, c: '#cfe3ff', fade: '0;1;1;1;0' })); }
    for (const s of [-1, 1]) k.push(sv('g', { opacity: 0.9 }, rotor(cx + 58, cy + s * 15, 9, sc, { blades: 2, dur: s > 0 ? 1.4 : 1.5 })));
    k.push(...dots(`M${cx + 30} ${cy} L${cx + 200} ${cy}`, { n: 3, dur: 3, r: 2, c: hot ? '#ffb38f' : '#9cc6ff', fade: '1;0.6;0' }));
    k.push(...glow('circle', { cx, cy, r: R + 3 }, sf, { blur: 6, op: 0.6 }), sv('circle', { cx, cy, r: R, fill: sf, stroke: STEEL }), sv('circle', { cx, cy, r: R - 7, fill: 'none', stroke: '#0d0f12', 'stroke-opacity': 0.3 }));
    k.push(T(60, cy - 80, `${fmt(st.V, 1)} m/s`, { c: INK }), T(cx + 150, cy + 4, 'wake', { a: 'start', s: 10, h: 1 }), ii(cx - 50, cy - 40, 'forcedconv'), ii(64, cy + 90, 'reynolds'));
  } else { const y0 = 70, y1 = 170, cy = 120, fc = tcol(hot ? 0.25 : 0.75), lam = o.Re < 2300;
    const [gd, g] = lgrad([[0, sf, 0.55], [0.3, fc, 0.18], [0.7, fc, 0.18], [1, sf, 0.55]], 0, y0, 0, y1); k.push(gd, sv('rect', { x: 80, y: y0, width: 440, height: y1 - y0, fill: g }));
    for (let i = 0; i <= 8; i++) { const y = y0 + 4 + i * (y1 - y0 - 8) / 8, r = Math.abs(y - cy) / 50, u = lam ? 1 - r * r : Math.max(0, 1 - r) ** (1 / 7); k.push(...dots(`M80 ${y} H520`, { n: 2, dur: 440 / (sp * Math.max(0.08, u)), r: 1.8, c: Math.abs(y - cy) > 35 ? (hot ? '#ffb38f' : '#9cc6ff') : '#e6ecf4', fade: '0;1;1;1;0', off: i * 0.4 })); k.push(...arrow(260, y, 260 + Math.max(2, 80 * u), y, '#9aa7b8', 1)); }
    if (!lam) for (let x = 140; x < 500; x += 90) for (const yy of [y0 + 12, y1 - 12]) k.push(rotor(x + (yy > cy ? 40 : 0), yy, 7, sc, { blades: 2, dur: 1.3 }));
    k.push(...waves(110, y0 + 2, 470, y0 + 2, 5, hot ? 90 : -90, { len: 14, c: sc, op: 0.85 }).map((w_, i) => hot ? w_ : wave(110 + i * 90, y0 + 20, -90, { len: 14, c: sc, op: 0.85, delay: i * 0.5 })), ...waves(150, y1 - 2, 510, y1 - 2, 5, hot ? -90 : 90, { len: 14, c: sc, op: 0.85 }).map((w_, i) => hot ? w_ : wave(150 + i * 90, y1 - 20, 90, { len: 14, c: sc, op: 0.85, delay: i * 0.5 })));
    for (const yy of [y0 - 8, y1]) k.push(...glow('rect', { x: 80, y: yy, width: 440, height: 8 }, sf, { blur: 4, op: 0.5 }), sv('rect', { x: 80, y: yy, width: 440, height: 8, fill: sf }));
    k.push(T(300, y1 + 32, lam ? 'laminar: smooth, parabolic profile, low h' : 'turbulent: flat profile, mixing, high h', { s: 10.5 }), ii(120, cy, 'reynolds'), ii(470, cy, 'nusselt'));
  }
  k.push(T(560, 120, `h ${fmt(o.h, o.h < 10 ? 1 : 0)}`, { a: 'end', c: '#ffe28a', w: 700, s: 16, h: 1 }), T(560, 138, 'W/(m²·K)', { a: 'end', s: 10, h: 1 }), T(560, 158, o.Re != null ? `Re ${fmt(o.Re, 0)}` : `Ra ${o.Ra.toExponential(1)}`, { a: 'end', s: 10, h: 1 }));
  return mk(600, 220, 'Convection diagram', k);
}
function convCard() {
  const st = state('heat.conv', { geo: 'fplate', fl: 'air', L: 300, V: 3, Ts: 80, Tf: 20, A: 0.5 });
  const I = { geo: sel(st.geo, Object.entries(GEOS)), fl: sel(st.fl, FL_OPTS), L: num(st.L, { min: 0.1 }), V: num(st.V, { min: 0 }), Ts: num(st.Ts), Tf: num(st.Tf), A: num(st.A, { min: 0.0001 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const nat = st.geo === 'vplate' || st.geo === 'hcyl', o = convH(st.geo, st.fl, st.L / 1000, Math.max(st.V, 1e-4), st.Ts, st.Tf), Q = o.h * st.A * (st.Ts - st.Tf);
    out.replaceChildren(tiles(tile('Heat transfer coefficient h', fmt(o.h, o.h < 10 ? 2 : 0), 'W/(m²·K)', o.regime), tile(nat ? 'Rayleigh number' : 'Reynolds number', nat ? o.Ra.toExponential(2) : fmt(o.Re, 0), ''), tile('Nusselt number', fmt(o.Nu, 1), '', `Prandtl ${fmt(o.p.Pr, 2)}`), tile('Heat flow', ...kW(Q), `over ${st.A} m²`)),
      nat && st.fl === 'air' ? note('In still air, radiation adds roughly as much again (about 5–7 W/m²K for a matt surface near room temperature): see Radiation → Infrared.') : null);
    fig.replaceChildren(convSvg(st.geo, o, st));
    if (nat) { const ds = Array.from({ length: 30 }, (_, i) => 1 + i * Math.max(5, Math.abs(st.Ts - st.Tf)) * 2 / 29); lineChart(ch.svg, [{ label: 'h', pts: ds.map(d => [d, convH(st.geo, st.fl, st.L / 1000, 0, st.Tf + d, st.Tf).h]) }], { xlab: 'Temperature difference (K)', ylab: 'h (W/m²K)', unit: 'W/m²K', ylo: 0, H: 180, points: [{ x: Math.abs(st.Ts - st.Tf), y: o.h, label: 'you' }] }); }
    else { const vm = Math.max(1, st.V * 3), vs = Array.from({ length: 40 }, (_, i) => vm * (i + 1) / 40); lineChart(ch.svg, [{ label: 'h', pts: vs.map(v => [v, convH(st.geo, st.fl, st.L / 1000, v, st.Ts, st.Tf).h]) }], { xlab: 'Velocity (m/s)', ylab: 'h (W/m²K)', unit: 'W/m²K', ylo: 0, H: 180, points: [{ x: st.V, y: o.h, label: 'you' }] }); }
  }
  bind('heat.conv', st, I, render); render();
  return card('Convection coefficient', 'natural and forced, air, water, glycol and oil', controls(field('Situation', I.geo), field('Fluid', I.fl), field('Size (mm)', I.L, 'height, length or diameter'), field('Velocity (m/s)', I.V, 'forced cases'), field('Surface (°C)', I.Ts), field('Fluid (°C)', I.Tf), field('Area (m²)', I.A)), fig, out, h4('How h changes'), ch.node,
    note('Correlations: Churchill–Chu (natural), flat-plate laminar/turbulent, Churchill–Bernstein (cross-flow), Gnielinski (pipe). Properties at the film temperature. Expect ±20–30%.'));
}
const IFACE = { paste: ['Thermal paste', 0.2], pad: ['Thermal pad', 1.2], mica: ['Mica + paste', 0.6], phase: ['Phase-change pad', 0.15], none: ['Dry contact', 2.5] }; // K·cm²/W
function sinkCalc(s, V = s.V) {
  const k = MATS[s.mat][1], Lb = s.Lb / 1000, Wb = s.Wb / 1000, H = s.H / 1000, tf = s.tf / 1000, n = Math.max(1, Math.round(s.n)), gap = n > 1 ? (Wb - n * tf) / (n - 1) : Wb, Af = 2 * H * Lb * n, Ab = Math.max(0, Wb - n * tf) * Lb, Aenv = (Wb + 2 * H) * Lb, eps = s.eps;
  let Ths = s.Ta + 20, h = 5, eta = 1;
  for (let i = 0; i < 40; i++) {
    const p = props('air', (Ths + s.Ta) / 2), dT = Math.max(0.1, Ths - s.Ta);
    if (V <= 0) { const sp = Math.max(gap, 0.0005), Ras = G * p.beta * dT * sp ** 3 / (p.nu * p.alpha), x = Ras * sp / Lb, Nu = (576 / (x * x) + 2.873 / Math.sqrt(x)) ** -0.5; h = Nu * p.k / sp; }
    else { const Re = V * Lb / p.nu, hfp = (Re < 5e5 ? 0.664 * Re ** 0.5 : 0.037 * Re ** 0.8 - 871) * p.Pr ** (1 / 3) * p.k / Lb; h = Math.max(hfp, 7.54 * p.k / (2 * Math.max(gap, 0.0005))); }
    const m = Math.sqrt(2 * h / (k * tf)), Lc = H + tf / 2; eta = Math.tanh(m * Lc) / (m * Lc);
    const Qr = eps * SIGMA * Aenv * ((Ths + K0) ** 4 - (s.Ta + K0) ** 4), Gc = h * (Ab + eta * Af) + Qr / dT, nxt = s.Ta + s.P / Gc; Ths = Ths + 0.6 * (nxt - Ths);
  }
  const Rhs = (Ths - s.Ta) / s.P, Rint = IFACE[s.ifc][1] / Math.max(0.01, s.Ac), Tc = Ths + s.P * Rint, Tj = Tc + s.P * s.Rjc;
  return { Ths, Rhs, Rint, Tc, Tj, h, eta, gap, Af, Ab, n };
}
const SINKS = {
  to220: { name: 'TO-220 regulator', P: 6, Ta: 40, Tjmax: 125, Rjc: 3, ifc: 'pad', Ac: 1.5, Lb: 50, Wb: 40, H: 20, n: 6, tf: 1.5, mat: 'alu', V: 0, eps: 0.85 },
  esc: { name: 'Motor ESC (forced air)', P: 25, Ta: 35, Tjmax: 150, Rjc: 0.8, ifc: 'pad', Ac: 6, Lb: 40, Wb: 40, H: 10, n: 10, tf: 1, mat: 'alu', V: 6, eps: 0.85 },
  led: { name: 'LED light', P: 35, Ta: 30, Tjmax: 120, Rjc: 0.5, ifc: 'paste', Ac: 4, Lb: 100, Wb: 100, H: 35, n: 12, tf: 2, mat: 'alu', V: 0, eps: 0.85 },
  cpu: { name: 'Computer CPU (fan)', P: 65, Ta: 35, Tjmax: 95, Rjc: 0.2, ifc: 'paste', Ac: 9, Lb: 90, Wb: 90, H: 40, n: 30, tf: 0.5, mat: 'alu', V: 2.5, eps: 0.1 },
};
function sinkCard() {
  const st = state('heat.sink', Object.assign({ preset: 'to220' }, SINKS.to220));
  const I = { P: num(st.P, { min: 0.01 }), Ta: num(st.Ta), Tjmax: num(st.Tjmax), Rjc: num(st.Rjc, { min: 0 }), ifc: sel(st.ifc, Object.entries(IFACE).map(([k, v]) => [k, v[0]])), Ac: num(st.Ac, { min: 0.01 }), Lb: num(st.Lb, { min: 5 }), Wb: num(st.Wb, { min: 5 }), H: num(st.H, { min: 1 }), n: num(st.n, { min: 1, max: 200 }), tf: num(st.tf, { min: 0.1 }), mat: sel(st.mat, [['alu', 'Aluminium'], ['copper', 'Copper']]), V: num(st.V, { min: 0 }), eps: sel(st.eps, [[0.85, 'Black anodised (ε 0.85)'], [0.1, 'Bare metal (ε 0.1)']]) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    st.eps = +st.eps; const c = sinkCalc(st), over = c.Tj > st.Tjmax;
    out.replaceChildren(tiles(tile('Junction temperature', fT(c.Tj), '', `limit ${st.Tjmax} °C`), tile('Heatsink', fmt(c.Rhs, 2), 'K/W', `base at ${fT(c.Ths)}`), tile('Interface', fmt(c.Rint, 2), 'K/W', IFACE[st.ifc][0]), tile('Fin efficiency', fmt(c.eta * 100, 0), '%', `h ${fmt(c.h, 1)} W/m²K`), tile('Fin gap', fmt(c.gap * 1000, 1), 'mm', st.V > 0 ? 'forced air' : 'natural: 6–10 mm is best')),
      over ? verdict(`Junction ${fmt(c.Tj - st.Tjmax, 0)} K over its limit: bigger or finned-out heatsink, more airflow, better interface, or less power.`, 'bad') : c.Tj > st.Tjmax - 15 ? verdict('Within 15 K of the limit: little margin for hot days, dust or an ageing fan.', 'warn') : verdict('Comfortable margin below the junction limit.', 'good'),
      st.V <= 0 && c.gap < 0.005 ? verdict('Fins closer than about 5 mm choke natural convection: fewer, wider-spaced fins work better without a fan.', 'warn') : null);
    // diagram: heatsink end view + thermal resistance ladder
    const k = [title(16, 18, 'Heat path: junction → case → interface → heatsink → air')], bx = 40, bw = 240, by = 170, sc = bw / st.Wb, fh = Math.min(110, st.H * sc), tb = 8, nn = Math.min(c.n, 40);
    const tmax = c.Tj, tmin = st.Ta, tn = t => (t - tmin) / ((tmax - tmin) || 1);
    k.push(sv('rect', { x: bx, y: by - tb, width: bw, height: tb, fill: tcol(tn(c.Ths)) }));
    for (let i = 0; i < nn; i++) { const fw = Math.max(1.5, st.tf * sc), x = nn > 1 ? bx + i * (bw - fw) / (nn - 1) : bx + bw / 2 - fw / 2, gi = 'fn' + (++gid);
      k.push(sv('defs', {}, sv('linearGradient', { id: gi, x1: 0, x2: 0, y1: 1, y2: 0 }, sv('stop', { offset: '0%', 'stop-color': tcol(tn(c.Ths)) }), sv('stop', { offset: '100%', 'stop-color': tcol(tn(st.Ta + (c.Ths - st.Ta) * Math.max(0.2, 2 * c.eta - 1))) }))), sv('rect', { x, y: by - tb - fh, width: fw, height: fh, fill: `url(#${gi})` })); }
    k.push(sv('rect', { x: bx + bw / 2 - 22, y: by, width: 44, height: 12, rx: 2, fill: '#2b2f36', stroke: STEEL }), T(bx + bw / 2, by + 26, 'component', { s: 10 }));
    // heat spreading from the component up the fins, and the air carrying it away
    const cx_ = bx + bw / 2, picks = [0.08, 0.3, 0.5, 0.7, 0.92].map(f => bx + f * bw);
    k.push(...glow('rect', { x: cx_ - 24, y: by - 2, width: 48, height: 16 }, tcol(1), { blur: 5, op: 0.55 }));
    picks.forEach((x, i) => k.push(...dots(`M${cx_} ${by + 4} L${cx_} ${by - tb / 2} L${x} ${by - tb / 2} L${x} ${by - tb - fh * 0.9}`, { n: 2, dur: 3, r: 2, c: '#ffe6b0', fade: '1;1;0.15', off: i * 0.5 })));
    if (st.V > 0) { k.push(rotor(bx - 20, by - tb - fh / 2, 11, BLUE, { dur: lim(1.2 / st.V, 0.25, 1.2) })); for (const y of [by - tb - fh * 0.25, by - tb - fh * 0.75]) k.push(...dots(`M${bx - 6} ${y} H${bx + bw + 4}`, { n: 3, dur: lim(6 / st.V, 0.6, 4), r: 1.8, c: '#9cc6ff', fill: `#9cc6ff;${tcol(0.7)}`, fade: '0.9;0.9;0' })); }
    else k.push(...waves(bx + 24, by - tb - fh - 6, bx + bw - 24, by - tb - fh - 6, 4, -90, { len: 18, c: HOT, op: 0.85 }), ...dots(`M${bx - 30} ${by + 4} Q${bx - 6} ${by} ${bx + 4} ${by - tb - fh * 0.4}`, { n: 2, dur: 3.5, r: 1.8, c: '#9cc6ff', fade: '0;0.9;0' }));
    k.push(ii(bx + bw + 10, by - tb - fh / 2, 'heatsink'), ii(bx + bw / 2 + 32, by + 6, 'tim'), ii(bx + 8, by - tb - fh - 14, 'finneff'));
    // ladder
    const lx = 380, ly0 = 40, ly1 = 200, Y = t => ly1 - tn(t) * (ly1 - ly0), segs = [[st.Ta, c.Ths, 'heatsink → air', c.Rhs], [c.Ths, c.Tc, 'interface', c.Rint], [c.Tc, c.Tj, 'junction → case', st.Rjc]];
    segs.forEach(([a, b, t, R], i) => { k.push(sv('rect', { x: lx, y: Y(b), width: 34, height: Math.max(1.5, Y(a) - Y(b)), fill: tcol((tn(a) + tn(b)) / 2), stroke: '#1d232c' })); if (Y(a) - Y(b) > 11) k.push(T(lx + 42, (Y(a) + Y(b)) / 2 + 4, `${t} ${fmt(R, 2)} K/W`, { a: 'start', s: 10 })); });
    k.push(T(lx - 6, Y(st.Ta) + 4, fT(st.Ta), { a: 'end', s: 10 }), T(lx - 6, Y(c.Tj) + 4, fT(c.Tj), { a: 'end', s: 10.5, c: INK, w: 600 }));
    if (st.Tjmax <= tmax * 1.3) { const yl = Math.max(ly0 - 6, Y(st.Tjmax)); k.push(ln(lx - 4, yl, lx + 44, yl, { c: over ? RED : AMBER, d: '4 3', w: 1.5 }), T(lx + 48, yl - 3, `limit ${st.Tjmax} °C`, { a: 'start', s: 10, c: over ? RED : AMBER })); }
    k.push(ii(lx + 17, ly1 + 12, 'rjc'));
    fig.replaceChildren(mk(600, 222, 'Heatsink and thermal resistance ladder', k));
    const vs = Array.from({ length: 31 }, (_, i) => i * 0.2);
    lineChart(ch.svg, [{ label: 'Junction', pts: vs.map(v => [v, sinkCalc(st, v).Tj]) }], { xlab: 'Air speed through the fins (m/s, 0 = natural)', ylab: 'Junction (°C)', unit: '°C', H: 190, hlines: [{ y: st.Tjmax, label: 'limit', color: RED }], points: [{ x: st.V, y: c.Tj, label: 'you' }] });
  }
  bind('heat.sink', st, I, render); render();
  return card('Heatsinks and electronics cooling', 'junction temperature from the thermal path', presetRow('heat.sink', st, I, SINKS, render),
    controls(field('Power dissipated (W)', I.P), field('Air (°C)', I.Ta), field('Junction limit (°C)', I.Tjmax), field('Junction-to-case Rθjc (K/W)', I.Rjc, 'data sheet'), field('Interface', I.ifc), field('Contact area (cm²)', I.Ac, 'TO-220 ≈ 1.5'),
      field('Base length along the fins (mm)', I.Lb), field('Base width (mm)', I.Wb), field('Fin height (mm)', I.H), field('Number of fins', I.n), field('Fin thickness (mm)', I.tf), field('Material', I.mat), field('Air speed (m/s)', I.V, '0 = natural convection'), field('Finish', I.eps)),
    fig, out, h4('Junction temperature against airflow'), ch.node,
    note('Plate-fin heatsink: Bar-Cohen–Rohsenow for natural convection between fins, flat-plate or channel flow for forced air, fin efficiency tanh(mL)/mL and radiation from the outer envelope. Spreading resistance from a small component into a big base is not included: allow 10–30% more.'),
    related(['systems', 'motors', 'Motors & ESC'], ['systems', 'batt', 'Battery heating']));
}
function finCard() {
  const st = state('heat.fin', { mat: 'alu', t: 2, L: 40, h: 25, Tb: 80, Ta: 20 });
  const I = { mat: sel(st.mat, MAT_OPTS.filter(([k]) => MATS[k][1] >= 10)), t: num(st.t, { min: 0.05 }), L: num(st.L, { min: 1 }), h: num(st.h, { min: 0.5 }), Tb: num(st.Tb), Ta: num(st.Ta) };
  const out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  const prof = (k, s) => { const m = Math.sqrt(2 * s.h / (k * s.t / 1000)), L = s.L / 1000, Lc = L + s.t / 2000; return { m, eta: Math.tanh(m * Lc) / (m * Lc), T: x => s.Ta + (s.Tb - s.Ta) * Math.cosh(m * (L - x)) / Math.cosh(m * L), q: Math.sqrt(2 * s.h * k * s.t / 1000) * (s.Tb - s.Ta) * Math.tanh(m * Lc) }; };
  function render() {
    const k = MATS[st.mat][1], p = prof(k, st), tip = p.T(st.L / 1000);
    out.replaceChildren(tiles(tile('Fin efficiency', fmt(p.eta * 100, 0), '%', 'heat ÷ heat if all at base temperature'), tile('Tip temperature', fT(tip), '', `base ${st.Tb} °C`), tile('Heat per metre of fin width', fmt(p.q, 1), 'W/m'), tile('Useful length 1/m', fmt(1000 / p.m, 0), 'mm', 'much longer adds little')),
      p.eta < 0.6 ? verdict('Below 60% efficient: the tip barely helps. Use a thicker fin, a better conductor or shorter fins.', 'warn') : null);
    const kk = [title(16, 18, `${MATS[st.mat][0]} fin, ${st.t} mm thick and ${st.L} mm long`)], x0 = 80, x1 = 520, y = 110, gi = 'fp' + (++gid), stops = [], ex = x => (p.T(x) - st.Ta) / ((st.Tb - st.Ta) || 1);
    for (let i = 0; i <= 10; i++) stops.push(sv('stop', { offset: `${i * 10}%`, 'stop-color': tcol(ex(i / 10 * st.L / 1000)) }));
    kk.push(sv('defs', {}, sv('linearGradient', { id: gi, x1: 0, x2: 1, y1: 0, y2: 0 }, ...stops)), ...glow('rect', { x: 36, y: 36, width: 48, height: 148 }, tcol(1), { blur: 6, op: 0.45 }), sv('rect', { x: 40, y: 40, width: 40, height: 140, fill: tcol(1), 'fill-opacity': 0.8, stroke: STEEL }), T(60, 196, `base ${st.Tb} °C`, { s: 10 }));
    const th = Math.max(8, Math.min(40, st.t * 4)); kk.push(sv('rect', { x: x0, y: y - th / 2, width: x1 - x0, height: th, fill: `url(#${gi})`, stroke: STEEL }), sv('path', { d: `M${x0} ${y - th / 2 + 1.5} H${x1}`, stroke: '#ffffff', 'stroke-opacity': 0.25, fill: 'none' }));
    // heat flowing along the fin and fading as it leaves through the faces
    kk.push(...dots(`M${x0 - 20} ${y} H${x1}`, { n: 5, dur: 4.5, r: 2.4, c: '#ffe6b0', fade: `1;${lim(ex(st.L / 1000), 0.12, 1).toFixed(2)}` }));
    for (const f of [0.25, 0.5, 0.75, 1]) { const x = x0 + f * (x1 - x0); kk.push(T(x - (f === 1 ? 4 : 0), y - th / 2 - 8, fT(p.T(f * st.L / 1000)), { a: f === 1 ? 'end' : 'middle', s: 10, c: INK, h: 1 })); }
    // heat leaving both faces: longer, stronger waves where the fin is hotter
    for (let i = 0; i < 7; i++) { const x = 150 + i * 60, e = lim(ex((x - x0) / (x1 - x0) * st.L / 1000), 0, 1), o = { len: 8 + 26 * e, op: 0.35 + 0.65 * e, c: tcol(Math.max(0.55, e)), delay: i * 0.33 };
      kk.push(wave(x, y + th / 2 + 6, 90, o), wave(x, y - th / 2 - 22, -90, { ...o, delay: i * 0.33 + 1.1 })); }
    kk.push(T(300, 196, `heat leaves both faces to air at ${st.Ta} °C, h ${st.h} W/m²K`, { s: 10 }), ii(x0 + 30, y + 30, 'finneff'));
    fig.replaceChildren(mk(600, 206, 'Fin temperature profile', kk));
    const xs = Array.from({ length: 30 }, (_, i) => i / 29 * st.L);
    leg.replaceChildren(lineChart(ch.svg, [['copper', 'Copper'], ['alu', 'Aluminium'], ['steel', 'Steel'], ['ss', 'Stainless']].map(([m, n]) => ({ label: n, pts: xs.map(x => [x, prof(MATS[m][1], st).T(x / 1000)]), dash: m === st.mat ? null : '5 4' })), { xlab: 'Distance from the base (mm)', ylab: 'Temperature (°C)', unit: '°C', H: 190 }) || '');
  }
  bind('heat.fin', st, I, render); render();
  return card('Fin temperature along its length', 'why fins need a good conductor', controls(field('Material', I.mat), field('Fin thickness (mm)', I.t), field('Fin length (mm)', I.L), field('h (W/m²K)', I.h, 'natural air 5–10, fan 25–100'), field('Base (°C)', I.Tb), field('Air (°C)', I.Ta)), fig, out, h4('Same fin in different metals'), ch.node, leg,
    note('Straight fin with an insulated tip: T(x) − T∞ = (Tb − T∞)·cosh(m(L − x)) / cosh(mL), m = √(2h / kt).'));
}

// =====================================================================
// HEAT EXCHANGERS
// =====================================================================
const HXT = { counter: 'Counter-flow (double pipe)', parallel: 'Parallel flow (double pipe)', shell: 'Shell-and-tube (1 shell, 2 tube passes)', plate: 'Plate (gasketed or brazed)', cross: 'Cross-flow (radiator, both unmixed)' };
function hxEps(type, N, Cr) {
  if (N <= 0) return 0;
  if (type === 'parallel') return (1 - Math.exp(-N * (1 + Cr))) / (1 + Cr);
  if (type === 'shell') { const s = Math.sqrt(1 + Cr * Cr), e = Math.exp(-N * s); return 2 / (1 + Cr + s * (1 + e) / (1 - e)); }
  if (type === 'cross') return Cr < 1e-6 ? 1 - Math.exp(-N) : 1 - Math.exp(N ** 0.22 / Cr * (Math.exp(-Cr * N ** 0.78) - 1));
  return Math.abs(1 - Cr) < 1e-6 ? N / (1 + N) : (1 - Math.exp(-N * (1 - Cr))) / (1 - Cr * Math.exp(-N * (1 - Cr))); // counter and plate
}
const flowUnit = fl => fl === 'air' ? 'm³/min' : 'L/min';
const mdot = (fl, q, t) => props(fl, t).rho * q / (fl === 'air' ? 60 : 60000);
function hxCalc(s, Aover) {
  const A = Aover ?? s.A, mh = mdot(s.hf, s.hq, s.Thi), mc = mdot(s.cf, s.cq, s.Tci), Ch = mh * props(s.hf, s.Thi).cp, Cc = mc * props(s.cf, s.Tci).cp, Cmin = Math.min(Ch, Cc), Cmax = Math.max(Ch, Cc), Cr = Cmin / Cmax, Ueff = 1 / (1 / s.U + s.Rf), Qmax = Cmin * (s.Thi - s.Tci);
  let N, eps, Q;
  if (s.mode === 'size' && Aover == null) { Q = Cc * (s.Tco - s.Tci); eps = Q / Qmax; const lim = hxEps(s.type, 60, Cr); N = eps >= lim || eps <= 0 ? NaN : bisect(n => hxEps(s.type, n, Cr) - eps, 0, 60); }
  else { N = Ueff * A / Cmin; eps = hxEps(s.type, N, Cr); Q = eps * Qmax; }
  const Tho = s.Thi - Q / Ch, Tco = s.Tci + Q / Cc, Aneed = N * Cmin / Ueff;
  const d1 = s.Thi - Tco, d2 = Tho - s.Tci, lmtd = Math.abs(d1 - d2) < 1e-6 ? d1 : (d1 - d2) / Math.log(d1 / d2);
  return { mh, mc, Ch, Cc, Cmin, Cr, Ueff, N, eps, Q, Tho, Tco, Aneed, lmtd, F: Q / (Ueff * Aneed * lmtd) };
}
const HXP = {
  radiator: { name: 'Engine radiator', type: 'cross', hf: 'glycol', Thi: 95, hq: 80, cf: 'air', Tci: 30, cq: 180, U: 70, A: 15, Rf: 0, Tco: 45 },
  oil: { name: 'Oil cooler', type: 'shell', hf: 'oil', Thi: 110, hq: 40, cf: 'water', Tci: 35, cq: 60, U: 250, A: 2, Rf: 0.0002, Tco: 40 },
  plate: { name: 'Water–water plate', type: 'plate', hf: 'water', Thi: 70, hq: 30, cf: 'water', Tci: 10, cq: 30, U: 4000, A: 1.5, Rf: 0.00005, Tco: 50 },
  chiller: { name: 'Battery chiller', type: 'plate', hf: 'glycol', Thi: 35, hq: 40, cf: 'water', Tci: 7, cq: 50, U: 2500, A: 1, Rf: 0.00005, Tco: 15 },
  hrv: { name: 'Heat recovery (air)', type: 'cross', hf: 'air', Thi: 21, hq: 2.5, cf: 'air', Tci: 0, cq: 2.5, U: 25, A: 20, Rf: 0, Tco: 17 },
};
function hxTypeSvg(type, s, c) {
  const k = [title(16, 18, HXT[type])], hcol = HOT, ccol = COLD, lab = (x, y, t, col, a = 'middle') => T(x, y, t, { c: col, s: 10.5, w: 600, a, h: 1 });
  const tn = t => (t - s.Tci) / ((s.Thi - s.Tci) || 1), cH = tcol(tn(s.Thi)), cHo = tcol(tn(c.Tho)), cC = tcol(tn(s.Tci)), cCo = tcol(tn(c.Tco)), sp = lim(20 + 12 * Math.log2(1 + c.Q / 2000), 20, 70);
  if (type === 'counter' || type === 'parallel') {
    const ctr = type === 'counter', [g1, fa] = lgrad([[0, ctr ? cCo : cC], [1, ctr ? cC : cCo]], 110, 0, 490, 0), [g2, ft] = lgrad([[0, cH], [1, cHo]], 80, 0, 520, 0);
    k.push(g1, g2, sv('rect', { x: 110, y: 60, width: 380, height: 70, rx: 8, fill: fa, 'fill-opacity': 0.35, stroke: STEEL }), sv('rect', { x: 80, y: 84, width: 440, height: 22, fill: ft, 'fill-opacity': 0.85, stroke: STEEL }));
    k.push(...dash('M80 95 H520', { speed: sp, w: 2 }), ...(ctr ? [...dash('M490 70 H110', { speed: sp }), ...dash('M490 120 H110', { speed: sp })] : [...dash('M110 70 H490', { speed: sp }), ...dash('M110 120 H490', { speed: sp })]));
    k.push(head(498, 95, 512, 95, '#ffffff', 7), ctr ? head(132, 70, 118, 70, '#dbe8ff', 7) : head(468, 70, 482, 70, '#dbe8ff', 7), ctr ? head(132, 120, 118, 120, '#dbe8ff', 7) : head(468, 120, 482, 120, '#dbe8ff', 7));
    for (const [x, i] of [[150, 0], [215, 1], [345, 2], [410, 3], [470, 4]]) { const e = 1 - (x - 80) / 440 * 0.6; k.push(wave(x, 82, -90, { len: 9, amp: 1.8, c: hcol, op: e, delay: i * 0.4 }), wave(x + 18, 108, 90, { len: 9, amp: 1.8, c: hcol, op: e, delay: i * 0.4 + 1 })); }
    k.push(lab(60, 99, `${fT(s.Thi)}`, hcol, 'end'), lab(540, 99, fT(c.Tho), hcol, 'start'));
    const ci = ctr ? 470 : 130, co = ctr ? 130 : 470; k.push(ln(ci, 60, ci, 40, { c: cC, w: 6 }), ln(co, 130, co, 152, { c: cCo, w: 6 }), lab(ci, 34, `in ${fT(s.Tci)}`, ccol), lab(co, 168, `out ${fT(c.Tco)}`, ccol));
    k.push(ii(300, 52, 'annulus'), ii(250, 84, 'tubes'));
  } else if (type === 'shell') {
    const tm = (s.Thi + c.Tho) / 2, [g1, fs] = lgrad([[0, cC], [1, cCo]], 150, 0, 450, 0), [g2, f1] = lgrad([[0, cH], [1, tcol(tn(tm))]], 120, 0, 480, 0), [g3, f2] = lgrad([[0, cHo], [1, tcol(tn(tm))]], 120, 0, 480, 0);
    k.push(g1, g2, g3, sv('rect', { x: 120, y: 60, width: 360, height: 90, rx: 40, fill: fs, 'fill-opacity': 0.3, stroke: STEEL }), sv('rect', { x: 86, y: 64, width: 34, height: 82, rx: 6, fill: cH, 'fill-opacity': 0.4, stroke: STEEL }), sv('rect', { x: 480, y: 64, width: 30, height: 82, rx: 6, fill: tcol(tn(tm)), 'fill-opacity': 0.35, stroke: STEEL }), ln(86, 105, 120, 105, { c: STEEL, w: 2 }));
    for (let i = 0; i < 6; i++) { const y = 72 + i * 13, d = i < 3 ? `M120 ${y} H480` : `M480 ${y} H120`; k.push(sv('path', { d: `M120 ${y} H480`, stroke: i < 3 ? f1 : f2, 'stroke-width': 3, fill: 'none' }), ...dash(d, { speed: sp, w: 1, op: 0.55 })); }
    for (let i = 0; i < 4; i++) { const x = 180 + i * 80, top = i % 2 === 0; k.push(sv('rect', { x, y: top ? 60 : 92, width: 4, height: 58, fill: STEEL })); }
    const sh = 'M150 60 L150 80 Q200 140 230 80 Q270 30 300 110 Q340 150 380 80 Q410 40 450 110 L450 150';
    k.push(sv('path', { d: 'M150 46 L150 60 M150 80 Q200 140 230 80 Q270 30 300 110 Q340 150 380 80 Q410 40 450 110', fill: 'none', stroke: ccol, 'stroke-width': 1.6, 'stroke-dasharray': '5 3' }), head(440, 98, 450, 112, ccol, 7), ...dots(sh, { n: 5, dur: 520 / sp, r: 2.6, c: cC, fill: `${cC};${cCo}` }));
    k.push(ln(150, 40, 150, 60, { c: cC, w: 6 }), ln(450, 150, 450, 170, { c: cCo, w: 6 }), lab(150, 34, `shell in ${fT(s.Tci)}`, ccol), lab(450, 184, `out ${fT(c.Tco)}`, ccol));
    k.push(...arrow(40, 80, 84, 80, hcol, 2), ...arrow(84, 130, 40, 130, cHo, 2), lab(36, 74, fT(s.Thi), hcol, 'start'), lab(36, 146, fT(c.Tho), hcol, 'start'));
    k.push(ii(300, 52, 'shellside'), ii(240, 168, 'baffle'), ii(102, 160, 'header'));
  } else if (type === 'plate') {
    const [g1, fh] = lgrad([[0, cH], [1, cHo]], 0, 54, 0, 168), [g2, fc] = lgrad([[0, cCo], [1, cC]], 0, 54, 0, 168);
    k.push(g1, g2, sv('rect', { x: 150, y: 46, width: 16, height: 130, fill: '#56657c', stroke: STEEL }), sv('rect', { x: 434, y: 46, width: 16, height: 130, fill: '#56657c', stroke: STEEL }));
    for (let i = 0; i < 26; i++) { const x = 170 + i * 10.3, hotC = i % 2 === 0; k.push(sv('rect', { x, y: 54, width: 8, height: 114, fill: hotC ? fh : fc, 'fill-opacity': 0.75 }), ln(x + 9, 54, x + 9, 168, { c: STEEL, w: 1 }), ...dash(hotC ? `M${x + 4} 56 V166` : `M${x + 4} 166 V56`, { speed: sp * 0.7, w: 1, op: 0.28 })); }
    k.push(...arrow(100, 62, 148, 62, cH, 2), ...arrow(148, 160, 100, 160, cHo, 2), ...arrow(500, 160, 452, 160, cC, 2), ...arrow(452, 62, 500, 62, cCo, 2));
    k.push(lab(96, 66, fT(s.Thi), hcol, 'end'), lab(96, 164, fT(c.Tho), hcol, 'end'), lab(504, 164, fT(s.Tci), ccol, 'start'), lab(504, 66, fT(c.Tco), ccol, 'start'), T(300, 190, 'hot and cold channels alternate between thin corrugated plates', { s: 10 }));
    k.push(ii(300, 40, 'plates'), ii(180, 32, 'gasket'));
  } else {
    const [g1, ft] = lgrad([[0, cH], [1, cHo]], 0, 66, 0, 154), [g2, fa] = lgrad([[0, cC, 0.35], [1, cCo, 0.45]], 160, 0, 440, 0);
    k.push(g1, g2, sv('rect', { x: 160, y: 40, width: 280, height: 26, fill: cH, 'fill-opacity': 0.45, stroke: STEEL }), sv('rect', { x: 160, y: 154, width: 280, height: 26, fill: cHo, 'fill-opacity': 0.4, stroke: STEEL }), sv('rect', { x: 160, y: 66, width: 280, height: 88, fill: '#2b323d', stroke: STEEL }), sv('rect', { x: 160, y: 66, width: 280, height: 88, fill: fa }));
    for (let i = 0; i < 40; i++) { const x = 162 + i * 7; k.push(sv('path', { d: `M${x} 70 l3.5 6 l-3.5 6 l3.5 6 l-3.5 6 l3.5 6 l-3.5 6 l3.5 6 l-3.5 6 l3.5 6 l-3.5 6 l3.5 6 l-3.5 6 l3.5 6`, fill: 'none', stroke: '#8f9bab', 'stroke-width': 0.5 })); }
    for (let i = 0; i < 12; i++) { const x = 176 + i * 22; k.push(sv('path', { d: `M${x} 66 V154`, stroke: ft, 'stroke-width': 3.4, fill: 'none' }), ...dash(`M${x} 66 V154`, { speed: sp * 0.6, w: 1.2, op: 0.55 })); }
    for (const y of [82, 110, 138]) k.push(...arrow(80, y, 150, y, cC, 1.8), ...arrow(450, y, 520, y, cCo, 1.8), ...dots(`M80 ${y} H520`, { n: 3, dur: 440 / sp, r: 2, c: cC, fill: `${cC};${cC};${cCo};${cCo}`, off: y / 60 }));
    k.push(...arrow(300, 18 + 8, 300, 40, cH, 2), T(150, 32, `liquid in ${fT(s.Thi)}`, { a: 'end', c: hcol, s: 10.5, w: 600 }), T(150, 196, `out ${fT(c.Tho)}`, { a: 'end', c: hcol, s: 10.5, w: 600 }));
    k.push(lab(76, 76, `${s.cf === 'air' ? 'air' : 'cold'} ${fT(s.Tci)}`, ccol, 'start'), lab(524, 76, fT(c.Tco), cCo, 'end'));
    k.push(ii(300, 196, 'header'), ii(450, 100, 'hxfins'), ii(160, 110, 'tubes'));
  }
  return mk(600, 206, 'Heat exchanger construction', k);
}
function hxProfileSvg(s, c) {
  const k = [title(16, 18, 'Temperature along the exchanger')], x0 = 70, x1 = 530, n = 60, UA = c.Ueff * (s.mode === 'size' ? c.Aneed : s.A), rows = [];
  const counter = !(s.type === 'parallel');
  if (!isFinite(UA) || UA <= 0) return mk(600, 60, 'profile', k);
  let Th = s.Thi, Tc = counter ? c.Tco : s.Tci; rows.push([Th, Tc]);
  for (let i = 0; i < n; i++) { const dQ = UA / n * (Th - Tc); Th -= dQ / c.Ch; Tc += (counter ? -1 : 1) * dQ / c.Cc; rows.push([Th, Tc]); }
  const all = rows.flat().concat([s.Thi, s.Tci]), tmin = Math.min(...all), tmax = Math.max(...all), Y = t => 186 - (t - tmin) / ((tmax - tmin) || 1) * 136, X = i => x0 + i / n * (x1 - x0);
  const busy = [Y(rows[0][0]) - 6, Y(rows[0][1]) + 14];
  for (let t = Math.ceil(tmin / 10) * 10; t <= tmax; t += Math.max(10, Math.ceil((tmax - tmin) / 50) * 10)) { k.push(ln(x0, Y(t), x1, Y(t), { c: '#2a2e35' })); if (busy.every(b => Math.abs(Y(t) + 4 - b) > 12)) k.push(T(x0 - 6, Y(t) + 4, `${t}`, { a: 'end', s: 10 })); }
  const gi = 'hx' + (++gid); k.push(sv('polygon', { points: rows.map((r, i) => `${X(i)},${Y(r[0])}`).concat(rows.map((r, i) => `${X(i)},${Y(r[1])}`).reverse()).join(' '), fill: VIOLET, 'fill-opacity': 0.1 }));
  k.push(sv('polyline', { points: rows.map((r, i) => `${X(i)},${Y(r[0])}`).join(' '), fill: 'none', stroke: HOT, 'stroke-width': 2.4 }), sv('polyline', { points: rows.map((r, i) => `${X(i)},${Y(r[1])}`).join(' '), fill: 'none', stroke: COLD, 'stroke-width': 2.4 }));
  const mid = Math.round(n / 2); k.push(head(X(mid - 2), Y(rows[mid - 2][0]), X(mid + 2), Y(rows[mid + 2][0]), HOT, 9));
  k.push(counter ? head(X(mid + 2), Y(rows[mid + 2][1]), X(mid - 2), Y(rows[mid - 2][1]), COLD, 9) : head(X(mid - 2), Y(rows[mid - 2][1]), X(mid + 2), Y(rows[mid + 2][1]), COLD, 9));
  const lt = (x, t, col, a, dy) => T(x, Y(t) + dy, fT(t), { a, c: col, s: 10.5, w: 600 });
  k.push(lt(x0 - 4, rows[0][0], HOT, 'end', -6), lt(x1 + 4, rows[n][0], HOT, 'start', -6), lt(x0 - 4, rows[0][1], COLD, 'end', 14), lt(x1 + 4, rows[n][1], COLD, 'start', 14));
  const app = Math.min(...rows.map(r => r[0] - r[1])), ia = rows.findIndex(r => r[0] - r[1] === app);
  // the two streams moving, and heat crossing from hot to cold (stronger where the temperature gap is bigger)
  const ph = 'M' + rows.map((r, i) => `${X(i).toFixed(1)} ${Y(r[0]).toFixed(1)}`).join(' L'), pc0 = rows.map((r, i) => `${X(i).toFixed(1)} ${Y(r[1]).toFixed(1)}`), gapMax = Math.max(...rows.map(r => r[0] - r[1])) || 1;
  k.push(...dash(ph, { speed: 40, w: 1.4 }), ...dash('M' + (counter ? pc0.slice().reverse() : pc0).join(' L'), { speed: 40, w: 1.4 }));
  (ia === 0 ? [0.45, 0.6, 0.75, 0.9] : [0.1, 0.25, 0.45, 0.6]).forEach((f, j) => { const i = Math.round(f * n), y1 = Y(rows[i][0]) + 6, y2 = Y(rows[i][1]) - 6; if (y2 - y1 > 18) k.push(wave(X(i), y1, 90, { len: y2 - y1 - 7, c: '#ff9f80', op: 0.35 + 0.65 * (rows[i][0] - rows[i][1]) / gapMax, delay: j * 0.6 })); });
  k.push(dimL(X(ia) + (ia === n ? -8 : 8), Y(rows[ia][0]), X(ia) + (ia === n ? -8 : 8), Y(rows[ia][1]), `approach ${fmt(app, 1)} K`, { lx: X(ia) + (ia === n ? -14 : 14), a: ia === n ? 'end' : 'start', s: 10 }));
  k.push(T(300, 206, `hot stream (red) gives ${kW(c.Q).join(' ')} to the cold stream (blue)${s.type !== 'counter' && s.type !== 'parallel' && s.type !== 'plate' ? ' · drawn as counter-flow' : ''}`, { s: 10 }), ii(X(Math.round(n * 0.3)), (Y(rows[Math.round(n * 0.3)][0]) + Y(rows[Math.round(n * 0.3)][1])) / 2, 'lmtd'), ii(ia === n ? X(ia) - 26 - `approach ${fmt(app, 1)} K`.length * 5.6 : X(ia) + 26 + `approach ${fmt(app, 1)} K`.length * 5.6, (Y(rows[ia][0]) + Y(rows[ia][1])) / 2 - 4, 'approach'));
  return mk(600, 214, 'Temperature profile along the heat exchanger', k);
}
function hxCard() {
  const st = state('heat.hx', Object.assign({ preset: 'plate', mode: 'rate' }, HXP.plate));
  const I = { type: sel(st.type, Object.entries(HXT)), hf: sel(st.hf, FL_OPTS), Thi: num(st.Thi), hq: num(st.hq, { min: 0.0001 }), cf: sel(st.cf, FL_OPTS), Tci: num(st.Tci), cq: num(st.cq, { min: 0.0001 }), U: num(st.U, { min: 0.1 }), A: num(st.A, { min: 0.0001 }), Rf: num(st.Rf, { min: 0 }), Tco: num(st.Tco) };
  const out = el('div'), ctl = el('div'), tf = figBox(), pf = figBox(), ch = chartBox();
  function render() {
    const c = hxCalc(st), size = st.mode === 'size', bad = st.Thi <= st.Tci;
    ctl.replaceChildren(controls(field('Type', I.type), field('Hot fluid', I.hf), field('Hot in (°C)', I.Thi), field(`Hot flow (${flowUnit(st.hf)})`, I.hq), field('Cold fluid', I.cf), field('Cold in (°C)', I.Tci), field(`Cold flow (${flowUnit(st.cf)})`, I.cq), field('Overall U, clean (W/m²K)', I.U, 'see the U card below'), field('Fouling (m²K/W)', I.Rf, 'water 0.0001–0.0003'),
      size ? field('Cold out wanted (°C)', I.Tco) : field('Area (m²)', I.A)));
    if (bad) { out.replaceChildren(verdict('The hot inlet must be hotter than the cold inlet.', 'bad')); tf.replaceChildren(); pf.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Heat duty', ...kW(c.Q)), tile('Hot out', fT(c.Tho), '', `${fmt(c.mh, 3)} kg/s`), tile('Cold out', fT(c.Tco), '', `${fmt(c.mc, 3)} kg/s`), tile(size ? 'Area needed' : 'Effectiveness', size ? (isFinite(c.Aneed) ? fmt(c.Aneed, 2) : '—') : fmt(c.eps * 100, 0), size ? 'm²' : '%', size ? `effectiveness ${fmt(c.eps * 100, 0)}%` : `NTU ${fmt(c.N, 2)}`),
      tile('LMTD (counter-flow)', fmt(c.lmtd, 1), 'K', st.type === 'shell' || st.type === 'cross' ? `correction F ≈ ${fmt(c.F, 2)}` : ''), tile('Capacity ratio', fmt(c.Cr, 2), '', `Cmin ${fmt(c.Cmin, 0)} W/K (${c.Ch < c.Cc ? 'hot' : 'cold'} side)`)),
      size && !isFinite(c.N) ? verdict(c.eps <= 0 ? 'The cold outlet must be above the cold inlet.' : `This type cannot reach that: the most it can heat the cold stream to is ${fT(st.Tci + hxEps(st.type, 60, c.Cr) * c.Cmin * (st.Thi - st.Tci) / c.Cc)}. Use counter-flow or a plate exchanger, more hot flow, or less cold flow.`, 'bad') : null,
      st.type === 'parallel' && c.eps > 0.45 ? note('Parallel flow can never heat the cold stream above the hot outlet; counter-flow gets more out of the same area.') : null, st.Rf > 0 ? note(`Fouling lowers U from ${fmt(st.U, 0)} to ${fmt(c.Ueff, 0)} W/m²K (${fmt((1 - c.Ueff / st.U) * 100, 0)}% less).`) : null);
    tf.replaceChildren(hxTypeSvg(st.type, st, c)); pf.replaceChildren(isFinite(c.N) ? hxProfileSvg(st, c) : '');
    const a0 = size ? c.Aneed : st.A; if (isFinite(a0) && a0 > 0) { const as = Array.from({ length: 40 }, (_, i) => a0 * 3 * (i + 1) / 40); lineChart(ch.svg, [{ label: 'Duty', pts: as.map(a => [a, hxCalc(st, a).Q / 1000]) }], { xlab: 'Area (m²)', ylab: 'Duty (kW)', unit: 'kW', ylo: 0, H: 180, hlines: [{ y: c.Cmin * (st.Thi - st.Tci) / 1000, label: 'most possible', color: '#7d8a9c' }], points: [{ x: a0, y: c.Q / 1000, label: 'you' }] }); }
  }
  bind('heat.hx', st, I, render); render();
  return card('Heat exchanger', 'outlet temperatures from the area, or the area for a duty (ε-NTU)', presetRow('heat.hx', st, I, HXP, render), chips(st, 'mode', [['rate', 'Find outlet temperatures'], ['size', 'Find the area needed']], () => { store.set('heat.hx', st); render(); }), ctl, tf, out, pf, h4('Duty against area: diminishing returns'), ch.node,
    note('ε-NTU method with fluid properties at the inlet temperatures. U values depend strongly on velocity and construction: use the maker\'s figure for a real unit, and check pressure drop, which this does not cover.'));
}
const SIDES = { water: ['Water, turbulent', 3000], waterlam: ['Water, slow / laminar', 500], glycol: ['Water–glycol, turbulent', 2000], oil: ['Oil', 250], airf: ['Air, forced', 50], airn: ['Air, natural', 6], steam: ['Condensing steam', 10000], boil: ['Boiling water', 8000], refr: ['Refrigerant, evaporating', 3000] };
function uCard() {
  const st = state('heat.u', { si: 'water', so: 'airf', wm: 'copper', wt: 1, rfi: 0.0001, rfo: 0, ai: 1, ao: 10 });
  const I = { si: sel(st.si, Object.entries(SIDES).map(([k, v]) => [k, `${v[0]} (${v[1]})`])), so: sel(st.so, Object.entries(SIDES).map(([k, v]) => [k, `${v[0]} (${v[1]})`])), wm: sel(st.wm, MAT_OPTS.filter(([k]) => MATS[k][1] >= 10)), wt: num(st.wt, { min: 0.01 }), rfi: num(st.rfi, { min: 0 }), rfo: num(st.rfo, { min: 0 }), ao: num(st.ao, { min: 1 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const hi = SIDES[st.si][1], ho = SIDES[st.so][1], ao = st.ao, parts = [['Inside film', 1 / hi * ao, COLD], ['Inside fouling', st.rfi * ao, '#7d8a9c'], ['Wall', st.wt / 1000 / MATS[st.wm][1] * ao, STEEL], ['Outside fouling', st.rfo, '#5b6676'], ['Outside film', 1 / ho, HOT]], R = parts.reduce((a, p) => a + p[1], 0), Uo = 1 / R, big = parts.reduce((a, p) => p[1] > a[1] ? p : a);
    out.replaceChildren(tiles(tile('Overall U (outside area)', fmt(Uo, Uo < 10 ? 2 : 0), 'W/(m²·K)'), tile('Controlling resistance', big[0], '', `${fmt(big[1] / R * 100, 0)}% of the total`)), note(big[0].includes('film') && big[0].startsWith('Outside') && ao === 1 ? 'Improve the controlling side first: add fins or speed up the flow on that side.' : `Improving anything other than the ${big[0].toLowerCase()} changes little.`));
    const k = [title(16, 18, 'Where the resistance to heat flow is')], x0 = 40, w = 520; let x = x0;
    for (const [n, r, c] of parts) { const ww = r / R * w; if (ww < 0.5) continue; k.push(sv('rect', { x, y: 40, width: ww, height: 34, fill: c, 'fill-opacity': 0.6, stroke: '#1d232c' })); if (ww > 46) k.push(T(x + ww / 2, 62, `${fmt(r / R * 100, 0)}%`, { c: '#0d0f12', w: 700, s: 11 })); x += ww; }
    { let xx = x0; const bxs = [x0], rs = []; for (const [, r] of parts) { xx += r / R * w; bxs.push(xx); rs.push(r); } k.push(...packets(bxs, rs, 57, { n: 4, dur: 5, c: '#ffe6b0' })); }
    parts.forEach(([n, r, c], i) => k.push(sv('rect', { x: x0 + i * 106, y: 90, width: 10, height: 10, fill: c, 'fill-opacity': 0.7 }), T(x0 + 14 + i * 106, 99, n, { a: 'start', s: 10 })));
    k.push(ii(578, 57, 'uvalue'));
    fig.replaceChildren(mk(600, 112, 'Thermal resistance shares', k));
  }
  bind('heat.u', st, I, render); render();
  return card('Overall U from the two sides', 'which side limits the heat exchanger', controls(field('Inside', I.si), field('Outside', I.so), field('Wall', I.wm), field('Wall thickness (mm)', I.wt), field('Inside fouling (m²K/W)', I.rfi), field('Outside fouling (m²K/W)', I.rfo), field('Outside ÷ inside area', I.ao, '1 bare tube; 5–20 finned')), fig, out,
    note('1/U = 1/hₒ + Rfₒ + (t/k + Rfᵢ + 1/hᵢ)·(Aₒ/Aᵢ), based on the outside area. A gas side is almost always the limit, which is why radiators and air coolers have fins.'));
}
function hxTypesCard() {
  return card('Types of heat exchanger', 'where each one fits', table(['Type', 'How it works', 'Typical U (W/m²K)', 'Good for', 'Watch for'], [
    ['Double pipe', 'one pipe inside another, true counter-flow', '300–1500 (liquids)', 'small duties, high pressure, easy to clean', 'long and bulky for big duties'],
    ['Shell-and-tube', 'tube bundle in a shell, baffles guide the shell flow', '250–1500 liquids, 1000–4000 condensing', 'oil coolers, condensers, high pressure and temperature', 'fouling inside tubes, vibration, temperature cross with 2 passes'],
    ['Plate (gasketed)', 'stack of corrugated plates, alternate channels', '2000–6000 water–water', 'compact, close approach (1–3 K), can add plates', 'gasket limits about 150 °C, 25 bar; blocks with dirty fluids'],
    ['Brazed plate', 'plates brazed together, no gaskets', '2000–5000', 'refrigeration, heat pumps, small chillers', 'cannot be opened; freeze damage'],
    ['Finned tube / radiator', 'liquid in tubes, air across fins', '25–100 (air side)', 'engine and charge-air cooling, dry coolers', 'fins clog with dirt and insects; fan needed'],
    ['Air-to-air plate / wheel', 'exhaust and fresh air in alternate passages', '15–30', 'ventilation heat recovery (70–90%)', 'condensate and frost in winter'],
  ]));
}

// =====================================================================
// THERMODYNAMICS
// =====================================================================
const GASES = { air: ['Air', 1.4, 287.05], n2: ['Nitrogen', 1.4, 296.8], he: ['Helium', 1.667, 2077], ar: ['Argon', 1.667, 208.1], co2: ['Carbon dioxide', 1.29, 188.9], h2: ['Hydrogen', 1.405, 4124] };
const PROCS = { adiab: 'Adiabatic (fast, no heat flow)', iso: 'Isothermal (slow, constant temperature)', poly: 'Polytropic (pVⁿ = constant)', isobar: 'Constant pressure', isochor: 'Constant volume' };
function gasProc(s) {
  const [, g, R] = GASES[s.gas], p1 = s.p1 * 1e5, T1 = s.T1 + K0, V1 = s.V1 / 1000, m = p1 * V1 / (R * T1), cv = R / (g - 1), r = s.r, n = s.proc === 'adiab' ? g : s.proc === 'iso' ? 1 : s.n;
  let p2, V2, T2, W;
  if (s.proc === 'isochor') { V2 = V1; p2 = p1 * r; T2 = T1 * r; W = 0; }
  else if (s.proc === 'isobar') { V2 = V1 / r; p2 = p1; T2 = T1 / r; W = p1 * (V1 - V2); }
  else { V2 = V1 / r; p2 = p1 * r ** n; T2 = T1 * r ** (n - 1); W = Math.abs(n - 1) < 1e-9 ? p1 * V1 * Math.log(r) : (p2 * V2 - p1 * V1) / (n - 1); }
  const dU = m * cv * (T2 - T1), Q = dU - W; // W = work done ON the gas
  const curve = Array.from({ length: 40 }, (_, i) => { const v = V1 + (V2 - V1) * i / 39; return [v * 1000, (s.proc === 'isochor' ? p1 + (p2 - p1) * i / 39 : s.proc === 'isobar' ? p1 : p1 * (V1 / v) ** n) / 1e5]; });
  return { m, p2, V2, T2, W, dU, Q, curve, n, g };
}
function gasCard() {
  const st = state('heat.gas', { gas: 'air', proc: 'adiab', n: 1.3, p1: 1.013, T1: 20, V1: 1, r: 8 });
  const I = { gas: sel(st.gas, Object.entries(GASES).map(([k, v]) => [k, `${v[0]} (γ ${v[1]})`])), proc: sel(st.proc, Object.entries(PROCS)), n: num(st.n, { min: 0.5, max: 3 }), p1: num(st.p1, { min: 0.001 }), T1: num(st.T1, { min: -270 }), V1: num(st.V1, { min: 1e-6 }), r: num(st.r, { min: 0.01 }) };
  const out = el('div'), ctl = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = gasProc(st), iv = st.proc === 'isochor', J = v => Math.abs(v) >= 1000 ? [fmt(v / 1000, 2), 'kJ'] : [fmt(v, 1), 'J'];
    ctl.replaceChildren(controls(field('Gas', I.gas), field('Process', I.proc), st.proc === 'poly' ? field('Exponent n', I.n, 'real compressors 1.2–1.35') : null, field('Start pressure (bar abs)', I.p1), field('Start temperature (°C)', I.T1), field('Start volume (L)', I.V1), field(iv ? 'Pressure ratio p₂/p₁' : 'Volume ratio V₁/V₂', I.r, iv ? '' : '>1 compression, <1 expansion')));
    out.replaceChildren(tiles(tile('End pressure', fmt(c.p2 / 1e5, c.p2 / 1e5 < 10 ? 3 : 1), 'bar abs'), tile('End temperature', fT(c.T2 - K0)), tile('End volume', fmt(c.V2 * 1000, 3), 'L'), tile('Work done on the gas', ...J(c.W), c.W < 0 ? 'negative: the gas does work' : ''), tile('Heat added', ...J(c.Q), c.Q < 0 ? 'negative: heat removed' : st.proc === 'adiab' ? 'none: adiabatic' : ''), tile('Mass of gas', fmt(c.m * 1000, 3), 'g')),
      st.proc === 'adiab' && c.T2 - K0 > 180 ? verdict('Over about 180 °C: compressor oil can carbonise and ignite. Real compressors cool between stages.', 'warn') : null);
    // two cylinders: before and after
    const k = [title(16, 18, 'Before and after')], Vmax = Math.max(st.V1 / 1000, c.V2), tmin = Math.min(st.T1, c.T2 - K0), tmax = Math.max(st.T1, c.T2 - K0, tmin + 1), tn = t => (t - tmin) / (tmax - tmin);
    const geo = V => { const hh = 120 * V / Vmax; return { hh, y0: 190 - hh }; }, g1 = geo(st.V1 / 1000), g2 = geo(c.V2), mdur = TK => 2.6 * Math.sqrt(293 / Math.max(20, TK));
    const shell = (x, lab, Tc, p, V) => [sv('rect', { x, y: 50, width: 90, height: 140, fill: 'none', stroke: STEEL, 'stroke-width': 2 }), T(x + 45, 206, lab, { c: INK, s: 10.5, w: 600 }), T(x + 105, 120, fT(Tc), { a: 'start', c: INK }), T(x + 105, 138, `${fmt(p / 1e5, 2)} bar`, { a: 'start', s: 10.5 }), T(x + 105, 156, `${fmt(V * 1000, 2)} L`, { a: 'start', s: 10.5 })];
    // 1: the gas at the start, molecules jiggling at its temperature
    k.push(...shell(60, '1 start', st.T1, st.p1 * 1e5, st.V1 / 1000), sv('rect', { x: 62, y: g1.y0, width: 86, height: g1.hh, fill: tcol(tn(st.T1)), 'fill-opacity': 0.55 }), ...jiggle(62, g1.y0, 86, g1.hh, 8, mdur(st.T1 + K0)), sv('rect', { x: 58, y: g1.y0 - 10, width: 94, height: 10, fill: '#56657c', stroke: STEEL }), ln(105, g1.y0 - 10, 105, 34, { c: STEEL, w: 4 }));
    // 2: replays the process: the piston moves from the start position to the end and the gas changes colour, then holds
    const x2 = 330, an = (attr, a, b) => still() ? null : sv('animate', { attributeName: attr, values: `${a};${b};${b}`, keyTimes: '0;0.55;1', dur: '4s', repeatCount: 'indefinite' });
    k.push(...shell(x2, '2 end', c.T2 - K0, c.p2, c.V2), sv('rect', { x: x2 + 2, y: g2.y0, width: 86, height: g2.hh, fill: tcol(tn(c.T2 - K0)), 'fill-opacity': 0.55 }, an('y', g1.y0, g2.y0), an('height', g1.hh, g2.hh), an('fill', tcol(tn(st.T1)), tcol(tn(c.T2 - K0)))));
    const gm = Math.min(g1.hh, g2.hh); k.push(...jiggle(x2 + 2, 190 - gm, 86, gm, 8, mdur(c.T2)));
    k.push(sv('rect', { x: x2 - 2, y: g2.y0 - 10, width: 94, height: 10, fill: '#56657c', stroke: STEEL }, an('y', g1.y0 - 10, g2.y0 - 10)), sv('line', { x1: x2 + 45, y1: g2.y0 - 10, x2: x2 + 45, y2: 34, stroke: STEEL, 'stroke-width': 4 }, an('y1', g1.y0 - 10, g2.y0 - 10)));
    // heat through the walls and work through the piston
    const Qk = c.Q / 1000, Wk = c.W / 1000, big = Math.max(Math.abs(Qk), Math.abs(Wk)) || 1;
    if (Math.abs(Qk) > big * 0.05) k.push(...waves(Qk < 0 ? x2 - 4 : x2 - 26, 150, Qk < 0 ? x2 - 4 : x2 - 26, 182, 3, Qk < 0 ? 180 : 0, { len: 18, c: Qk < 0 ? COLD : HOT }));
    if (Math.abs(Wk) > big * 0.05) k.push(...arrow(x2 + 62, Wk > 0 ? 30 : 46, x2 + 62, Wk > 0 ? 46 : 30, AMBER, 1.8));
    k.push(...arrow(230, 120, 300, 120, INK, 1.6), T(265, 110, PROCS[st.proc].split(' (')[0], { s: 10 }), ii(265, 140, 'gasprocess'), ii(150, 40, 'idealgas'));
    k.push(T(252, 166, `work ${Wk >= 0 ? 'in' : 'out'} ${fmt(Math.abs(Wk), 2)} kJ`, { s: 10, c: AMBER }), T(252, 182, Math.abs(Qk) > big * 0.05 ? `heat ${Qk >= 0 ? 'in' : 'out'} ${fmt(Math.abs(Qk), 2)} kJ` : 'no heat flow', { s: 10, c: Qk >= 0 ? HOT : COLD }));
    fig.replaceChildren(mk(600, 214, 'Gas before and after the process', k));
    const series = [{ label: PROCS[st.proc].split(' (')[0], pts: c.curve, fill: true }];
    if (st.proc !== 'iso' && !iv) series.push({ label: 'Isothermal, for comparison', pts: c.curve.map(([v]) => [v, st.p1 * st.V1 / v]), dash: '5 4' });
    leg.replaceChildren(lineChart(ch.svg, series.map(s => ({ ...s, pts: [...s.pts].sort((a, b) => a[0] - b[0]) })), { xlab: 'Volume (L)', ylab: 'Pressure (bar abs)', unit: 'bar', ylo: 0, H: 200, points: [{ x: st.V1, y: st.p1, label: '1' }, { x: c.V2 * 1000, y: c.p2 / 1e5, label: '2' }] }) || '');
  }
  bind('heat.gas', st, I, render); render();
  return card('Gas compression and expansion', 'ideal-gas processes and the p–V diagram', ctl, fig, out, h4('p–V diagram: the shaded area is the work'), ch.node, leg,
    note('pV = mRT. Adiabatic: pV^γ = const and T₂/T₁ = (V₁/V₂)^(γ−1). Work on the gas = −∫p dV; first law Q = ΔU − W(on). Pressures are absolute: add 1.013 bar to a gauge reading.'));
}
function compCard() {
  const st = state('heat.comp', { p1: 1.013, T1: 20, p2g: 8, fad: 500, eta: 0.7, stages: 1, rh: 60, motor: 0.9 });
  const I = { p1: num(st.p1, { min: 0.1 }), T1: num(st.T1), p2g: num(st.p2g, { min: 0 }), fad: num(st.fad, { min: 1 }), eta: num(st.eta, { min: 0.3, max: 1 }), stages: sel(st.stages, [[1, '1 stage'], [2, '2 stages, intercooled'], [3, '3 stages, intercooled']]), rh: num(st.rh, { min: 0, max: 100 }), motor: num(st.motor, { min: 0.5, max: 1 }) };
  const out = el('div'), fig = figBox();
  const psat = t => 611.2 * Math.exp(17.62 * t / (243.12 + t));
  function render() {
    const ns = +st.stages, p1 = st.p1 * 1e5, p2 = (st.p2g + 1.013) * 1e5, rs = (p2 / p1) ** (1 / ns), T1 = st.T1 + K0, rho1 = p1 / (287.05 * T1), m = st.fad / 60000 * rho1, T2s = T1 * rs ** (0.4 / 1.4), T2 = T1 + (T2s - T1) / st.eta, Pw = ns * m * 1006 * (T2 - T1), Pin = Pw / st.motor, Tafter = st.T1 + 10, Qcool = Pw;
    const w1 = 0.622 * st.rh / 100 * psat(st.T1) / (p1 - st.rh / 100 * psat(st.T1)), w2 = 0.622 * psat(Tafter) / (p2 - psat(Tafter)), water = Math.max(0, m * (w1 - w2)) * 3600;
    out.replaceChildren(tiles(tile('Discharge temperature', fT(T2 - K0), '', ns > 1 ? `each stage, ratio ${fmt(rs, 2)}` : `pressure ratio ${fmt(rs, 2)}`), tile('Shaft power', ...kW(Pw), `motor input ${kW(Pin).join(' ')}`), tile('Specific power', fmt(Pin / 1000 / (st.fad / 1000), 1), 'kW per m³/min', 'good screw compressors 6–7 at 7 bar'), tile('Heat to remove', ...kW(Qcool), 'almost all the input becomes heat'), tile('Water condensed', fmt(water, 2), 'L/h', `in the aftercooler at ${Tafter} °C`)),
      T2 - K0 > 200 ? verdict('Discharge over 200 °C: use more stages with intercooling.', 'warn') : null, note(`About ${fmt(Pw / Pin * 90, 0)}% of the electrical input could be recovered as heat (for example warm water or space heating).`));
    const k = [title(16, 18, 'Air through the compressor')], items = [['intake', st.T1, 'thcomp']];
    for (let i = 0; i < ns; i++) { items.push([`stage ${i + 1}`, T2 - K0, 'thcomp']); items.push([i < ns - 1 ? 'intercooler' : 'aftercooler', i < ns - 1 ? st.T1 + 5 : Tafter, i < ns - 1 ? 'intercool' : 'aftercool']); }
    items.push(['receiver', Tafter, 'receiver']);
    const w = 520 / items.length, tmax = Math.max(...items.map(x => x[1]));
    items.forEach(([n, t, key], i) => { const x = 40 + i * w; k.push(sv('rect', { x: x + 6, y: 70, width: w - 26, height: 60, rx: n === 'receiver' ? 22 : 6, fill: tcol((t - st.T1) / ((tmax - st.T1) || 1)), 'fill-opacity': 0.5, stroke: STEEL }), T(x + w / 2 - 10, 104, n, { s: 10, c: INK, w: 600 }), T(x + w / 2 - 10, 150, fT(t), { s: 10.5, c: INK }), ii(x + w / 2 - 10, 58, key)); if (i < items.length - 1) k.push(...arrow(x + w - 20, 100, x + w + 6, 100, STEEL, 1.4)); });
    // air moving through (behind the boxes), hot stages glowing, coolers shedding heat, water draining from the receiver
    k.splice(1, 0, ...dots('M40 100 H560', { n: 6, dur: 6, r: 2.4, c: '#dbe8ff' }));
    items.forEach(([n, t], i) => { const x = 40 + i * w, hotS = n.startsWith('stage');
      if (hotS) k.splice(1, 0, ...glow('rect', { x: x + 6, y: 70, width: w - 26, height: 60 }, tcol((t - st.T1) / ((tmax - st.T1) || 1)), { blur: 7, op: 0.5 }));
      if (/cooler/.test(n)) k.push(wave(x + w - 26, 76, -55, { len: 16, c: HOT, delay: i * 0.4 }), wave(x + w - 34, 82, -55, { len: 13, c: HOT, delay: i * 0.4 + 1.1 }));
      if (n === 'receiver') k.push(drip(x + w - 34, 132, '#7fb6ff', 0), drip(x + w - 40, 132, '#7fb6ff', 0.9)); });
    k.push(T(300, 184, `${st.fad} L/min free air · ${st.p2g} bar g · ${fmt(water, 1)} L/h of water drained`, { s: 10.5 }));
    fig.replaceChildren(mk(600, 196, 'Compressor stages and temperatures', k));
  }
  bind('heat.comp', st, I, render); render();
  return card('Air compressor', 'discharge temperature, power, heat and condensate', controls(field('Intake pressure (bar abs)', I.p1), field('Intake temperature (°C)', I.T1), field('Delivery pressure (bar g)', I.p2g), field('Free air delivery (L/min)', I.fad), field('Isentropic efficiency', I.eta, '0.6–0.8'), field('Stages', I.stages), field('Intake humidity (%)', I.rh), field('Motor efficiency', I.motor)), fig, out,
    note('T₂ = T₁ + T₁·(r^((γ−1)/γ) − 1)/η per stage, intercooled back near intake temperature between stages.'));
}
const CYC = { carnot: 'Carnot (ideal limit)', otto: 'Otto (petrol engine)', diesel: 'Diesel', brayton: 'Brayton (gas turbine)' };
function cycCalc(s) {
  const g = 1.4, R = 287.05, cv = R / (g - 1), cp = cv * g, T1 = s.T1 + K0, p1 = s.p1 * 1e5, v1 = R * T1 / p1, r = s.r, T3 = s.Tmax + K0, seg = [], pts = [];
  const adia = (va, pa, vb) => Array.from({ length: 24 }, (_, i) => { const v = va + (vb - va) * i / 23; return [v, pa * (va / v) ** g]; }), isoT = (va, pa, vb) => Array.from({ length: 24 }, (_, i) => { const v = va + (vb - va) * i / 23; return [v, pa * va / v]; }), line = (a, b) => [a, b];
  let eta, qin, qout, st = [];
  if (s.cyc === 'otto' || s.cyc === 'diesel') {
    const v2 = v1 / r, T2 = T1 * r ** (g - 1), p2 = p1 * r ** g;
    if (s.cyc === 'otto') { const p3 = p2 * T3 / T2, T4 = T3 / r ** (g - 1), p4 = p1 * T4 / T1; st = [[v1, p1], [v2, p2], [v2, p3], [v1, p4]]; seg.push(adia(v1, p1, v2), line([v2, p2], [v2, p3]), adia(v2, p3, v1), line([v1, p4], [v1, p1])); qin = cv * (T3 - T2); qout = cv * (T4 - T1); }
    else { const v3 = v2 * T3 / T2, T4 = T3 * (v3 / v1) ** (g - 1), p4 = p1 * T4 / T1; st = [[v1, p1], [v2, p2], [v3, p2], [v1, p4]]; seg.push(adia(v1, p1, v2), line([v2, p2], [v3, p2]), adia(v3, p2, v1), line([v1, p4], [v1, p1])); qin = cp * (T3 - T2); qout = cv * (T4 - T1); }
    st.T2 = T2;
  } else if (s.cyc === 'brayton') {
    const p2 = p1 * r, T2 = T1 * r ** ((g - 1) / g), v2 = R * T2 / p2, v3 = R * T3 / p2, T4 = T3 / r ** ((g - 1) / g), v4 = R * T4 / p1;
    st = [[v1, p1], [v2, p2], [v3, p2], [v4, p1]]; seg.push(adia(v1, p1, v2), line([v2, p2], [v3, p2]), adia(v3, p2, v4), line([v4, p1], [v1, p1])); qin = cp * (T3 - T2); qout = cp * (T4 - T1); st.T2 = T2;
  } else {
    const v2 = v1 / r, p2 = p1 * r, k = (T1 / T3) ** (1 / (g - 1)), v3 = v2 * k, p3 = p2 * (v2 / v3) ** g, v4 = v1 * k, p4 = p3 * v3 / v4;
    st = [[v1, p1], [v2, p2], [v3, p3], [v4, p4]]; seg.push(isoT(v1, p1, v2), adia(v2, p2, v3), isoT(v3, p3, v4), adia(v4, p4, v1)); qin = R * T3 * Math.log(v4 / v3); qout = R * T1 * Math.log(v1 / v2); st.T2 = T1;
  }
  eta = 1 - qout / qin;
  return { st, seg, eta, qin, qout, wnet: qin - qout, valid: s.cyc === 'carnot' ? T3 > T1 : T3 > st.T2 };
}
const etaOf = (cyc, r, T1, T3) => cyc === 'otto' ? 1 - 1 / r ** 0.4 : cyc === 'brayton' ? 1 - r ** (-0.4 / 1.4) : cyc === 'carnot' ? 1 - T1 / T3 : (() => { const T2 = T1 * r ** 0.4, rc = T3 / T2; return rc <= 1 ? NaN : 1 - (1 / r ** 0.4) * (rc ** 1.4 - 1) / (1.4 * (rc - 1)); })();
function cycleCard() {
  const st = state('heat.cyc', { cyc: 'otto', T1: 25, p1: 1, r: 10, Tmax: 2000 });
  const I = { T1: num(st.T1), p1: num(st.p1, { min: 0.05 }), r: num(st.r, { min: 1.01 }), Tmax: num(st.Tmax) };
  const out = el('div'), ctl = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const c = cycCalc(st), lab = st.cyc === 'brayton' ? 'Pressure ratio' : st.cyc === 'carnot' ? 'Isothermal compression ratio' : 'Compression ratio';
    ctl.replaceChildren(controls(field('Intake / cold temperature (°C)', I.T1), field('Intake pressure (bar abs)', I.p1), field(lab, I.r, st.cyc === 'otto' ? 'petrol 9–13' : st.cyc === 'diesel' ? 'diesel 15–22' : st.cyc === 'brayton' ? 'gas turbines 10–40' : ''), field(st.cyc === 'carnot' ? 'Hot temperature (°C)' : 'Peak temperature (°C)', I.Tmax, st.cyc === 'brayton' ? 'turbine entry 1100–1500' : '')));
    if (!c.valid) { out.replaceChildren(verdict('The peak temperature must be above the end-of-compression temperature.', 'bad')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Ideal efficiency', fmt(c.eta * 100, 1), '%', 'air-standard, no losses'), tile('Carnot limit', fmt((1 - (st.T1 + K0) / (st.Tmax + K0)) * 100, 1), '%', 'between the same temperatures'), tile('Net work', fmt(c.wnet / 1000, 0), 'kJ/kg', `heat in ${fmt(c.qin / 1000, 0)} kJ/kg`), tile('Real engines reach', { otto: '25–38', diesel: '35–45', brayton: '30–40', carnot: '—' }[st.cyc], '%', st.cyc === 'brayton' ? '60% in combined cycle' : '')));
    const k = [title(16, 18, `${CYC[st.cyc]} on a p–v diagram`)], all = c.seg.flat(), vmax = Math.max(...all.map(p => p[0])), pmax = Math.max(...all.map(p => p[1])), vmin = Math.min(...all.map(p => p[0])), pmin = Math.min(...all.map(p => p[1])), X = v => 150 + Math.log(v / vmin) / Math.log(vmax / vmin) * 360, Y = p => 190 - Math.log(p / pmin) / Math.log(pmax / pmin) * 140;
    k.push(ln(60, 196, 520, 196, { c: '#5b6676' }), ln(60, 196, 60, 40, { c: '#5b6676' }), T(520, 230, 'specific volume (log scale) →', { a: 'end', s: 10 }), T(54, (Y(pmax) + Y(pmin)) / 2, 'p', { a: 'end', s: 11, c: INK }), T(54, (Y(pmax) + Y(pmin)) / 2 + 13, '(log)', { a: 'end', s: 9 }), T(54, Y(pmax) + 4, `${fmt(pmax / 1e5, 0)} bar`, { a: 'end', s: 9.5 }), T(54, Y(pmin) + 4, `${fmt(pmin / 1e5, pmin < 1e5 ? 2 : 1)} bar`, { a: 'end', s: 9.5 }));
    const poly = c.seg.flat().map(p => `${X(p[0])},${Y(p[1])}`).join(' '); k.push(sv('polygon', { points: poly, fill: '#ffe28a', 'fill-opacity': 0.15 }));
    const cx = c.st.reduce((a, q) => a + X(q[0]), 0) / 4, cy = c.st.reduce((a, q) => a + Y(q[1]), 0) / 4;
    // labels sit outside the loop: pushed away from its centre, so they never sit on the lines or on each other
    const lbl = (x, y, nx, ny, d, t, o) => { const L = Math.hypot(nx, ny) || 1, ux = nx / L, uy = ny / L; return T(x + ux * d, y + uy * d + 4, t, { a: ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle', ...o }); };
    const hin = st.cyc === 'carnot' ? 2 : 1, hout = st.cyc === 'carnot' ? 0 : 3;
    c.seg.forEach((sg, i) => { const col = i === hin ? HOT : i === hout ? COLD : STEEL; k.push(sv('polyline', { points: sg.map(p => `${X(p[0])},${Y(p[1])}`).join(' '), fill: 'none', stroke: col, 'stroke-width': 2.2 }));
      if (i !== hin && i !== hout) return;
      const a = sg[0], b = sg[sg.length - 1], m = sg[Math.floor(sg.length / 2)], mx = sg.length === 2 ? (X(a[0]) + X(b[0])) / 2 : X(m[0]), my = sg.length === 2 ? (Y(a[1]) + Y(b[1])) / 2 : Y(m[1]);
      let nx = -(Y(b[1]) - Y(a[1])), ny = X(b[0]) - X(a[0]); if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
      k.push(lbl(mx, my, nx, ny, 14, i === hin ? 'heat in' : 'heat out', { c: col, s: 10.5, w: 600, h: 1 })); });
    c.st.forEach(([v, p], i) => k.push(sv('circle', { cx: X(v), cy: Y(p), r: 4, fill: INK }), lbl(X(v), Y(p), X(v) - cx, Y(p) - cy, 12, String(i + 1), { c: INK, w: 700, h: 1 })));
    k.push(T(cx, cy + 4, 'net work', { s: 10.5, c: '#c9b26a', h: 1 }), ii(560, 70, st.cyc === 'carnot' ? 'carnot' : st.cyc), ii(cx, cy + 22, 'cyclework'));
    k.push(...dots(`M${poly.split(' ').join(' L')} Z`, { n: 1, dur: 5, r: 4.5, c: '#ffe28a', op: 1 }));
    if (st.cyc === 'carnot') { // the Carnot cycle is a rectangle on a temperature–entropy chart: clearer than its thin sliver on p–v
      const Tc = st.T1 + K0, Th = st.Tmax + K0, Ytk = t => 190 - (t - 0) / (Th * 1.1) * 150, xa = 170, xb = 470, yt = Ytk(Th), yb = Ytk(Tc), q = [];
      q.push(title(16, 18, 'Carnot (ideal limit) on a T–s diagram'), ln(80, 190, 540, 190, { c: '#5b6676' }), ln(80, 190, 80, 30, { c: '#5b6676' }), T(540, 208, 'entropy s →', { a: 'end', s: 10 }), T(86, 34, 'T (K)', { a: 'start', s: 10.5, c: INK }));
      q.push(sv('rect', { x: xa, y: yt, width: xb - xa, height: yb - yt, fill: '#ffe28a', 'fill-opacity': 0.15 }), ln(xa, yt, xa, yb, { c: STEEL, w: 2.2 }), ln(xb, yt, xb, yb, { c: STEEL, w: 2.2 }), ln(xa, yt, xb, yt, { c: HOT, w: 2.4 }), ln(xa, yb, xb, yb, { c: COLD, w: 2.4 }));
      q.push(...arrow(xa + 120, yt, xa + 180, yt, HOT, 2), ...arrow(xb - 120, yb, xb - 180, yb, COLD, 2), ...arrow(xa, yb - 30, xa, yb - 60, STEEL, 1.6), ...arrow(xb, yt + 30, xb, yt + 60, STEEL, 1.6));
      q.push(T(300, yt - 10, `heat in at ${fmt(Th, 0)} K (${fmt(c.qin / 1000, 0)} kJ/kg)`, { c: HOT, s: 10.5, w: 600 }), T(300, yb + 18, `heat out at ${fmt(Tc, 0)} K (${fmt(c.qout / 1000, 0)} kJ/kg)`, { c: COLD, s: 10.5, w: 600 }), T(300, (yt + yb) / 2 + 4, `net work ${fmt(c.wnet / 1000, 0)} kJ/kg`, { c: '#c9b26a', s: 11, w: 600 }));
      q.push(T(xa - 8, (yt + yb) / 2 - 2, 'adiabatic', { a: 'end', s: 10 }), T(xa - 8, (yt + yb) / 2 + 11, 'compression', { a: 'end', s: 10 }), T(xb + 8, (yt + yb) / 2 - 2, 'adiabatic', { a: 'start', s: 10 }), T(xb + 8, (yt + yb) / 2 + 11, 'expansion', { a: 'start', s: 10 }), T(74, yt + 4, `${fmt(Th, 0)}`, { a: 'end', s: 10 }), T(74, yb + 4, `${fmt(Tc, 0)}`, { a: 'end', s: 10 }));
      [[xb, yb, 1, 14], [xa, yb, 2, 14], [xa, yt, 3, -8], [xb, yt, 4, -8]].forEach(([x, y, n, dy]) => q.push(sv('circle', { cx: x, cy: y, r: 4, fill: INK }), T(x + (x === xa ? -10 : 10), y + dy, String(n), { c: INK, w: 700 })));
      q.push(...dots(`M${xb} ${yb} L${xa} ${yb} L${xa} ${yt} L${xb} ${yt} Z`, { n: 1, dur: 5, r: 4.5, c: '#ffe28a', op: 1 }));
      q.push(ii(560, 70, 'carnot'), ii(300, (yt + yb) / 2 + 22, 'cyclework'));
      fig.replaceChildren(mk(600, 220, 'Carnot cycle T–s diagram', q));
    } else fig.replaceChildren(mk(600, 236, 'Ideal cycle p–v diagram', k));
    const T1 = st.T1 + K0, T3 = st.Tmax + K0, xs = st.cyc === 'carnot' ? Array.from({ length: 40 }, (_, i) => T1 + 20 + i * (Math.max(T3, T1 + 200) * 1.3 - T1) / 39) : Array.from({ length: 40 }, (_, i) => 1.5 + i * Math.max(st.r * 2, 20) / 39);
    lineChart(ch.svg, [{ label: 'Ideal efficiency', pts: xs.map(x => [st.cyc === 'carnot' ? x - K0 : x, 100 * (st.cyc === 'carnot' ? 1 - T1 / x : etaOf(st.cyc, x, T1, T3))]).filter(p => isFinite(p[1])) }], { xlab: st.cyc === 'carnot' ? 'Hot temperature (°C)' : lab, ylab: 'Efficiency (%)', unit: '%', ylo: 0, H: 180, points: [{ x: st.cyc === 'carnot' ? st.Tmax : st.r, y: c.eta * 100, label: 'you' }] });
  }
  bind('heat.cyc', st, I, render); render();
  return card('Engine and power cycles', 'Carnot, Otto, Diesel and Brayton', chips(st, 'cyc', Object.entries(CYC), () => { store.set('heat.cyc', st); render(); }), ctl, fig, out, h4('Efficiency against the main design number'), ch.node,
    note('Air-standard cycles (γ = 1.4) show the trends; real engines lose heat to the walls, friction and pumping and get roughly half to two-thirds of the ideal figure.'));
}
function hpCard() {
  const st = state('heat.hp', { mode: 'heat', Tsrc: 7, Tsink: 35, frac: 0.5, Q: 8, kwh: 12000, pe: 0.25, pg: 0.07, boil: 0.9 });
  const I = { Tsrc: num(st.Tsrc), Tsink: num(st.Tsink), frac: num(st.frac, { min: 0.1, max: 1 }), Q: num(st.Q, { min: 0.01 }), kwh: num(st.kwh, { min: 0 }), pe: num(st.pe, { min: 0 }), pg: num(st.pg, { min: 0 }), boil: num(st.boil, { min: 0.3, max: 1.1 }) };
  const out = el('div'), ctl = el('div'), fig = figBox(), ch = chartBox();
  const cop = (src, sink, frac, heat) => { const Te = src - 5 + K0, Tc = sink + 5 + K0; return frac * (heat ? Tc / (Tc - Te) : Te / (Tc - Te)); };
  function render() {
    const heat = st.mode === 'heat', C = cop(st.Tsrc, st.Tsink, st.frac, heat), W = st.Q / C, Qs = heat ? st.Q - W : st.Q, Qr = heat ? st.Q : st.Q + W;
    ctl.replaceChildren(controls(field(heat ? 'Heat source (outdoor air / ground, °C)' : 'Space or product to cool (°C)', I.Tsrc), field(heat ? 'Heating flow temperature (°C)' : 'Heat rejected to (outdoor °C)', I.Tsink, heat ? 'underfloor 35, radiators 45–55' : ''), field('Share of the Carnot COP', I.frac, 'good units 0.45–0.55'), field(heat ? 'Heat needed (kW)' : 'Cooling needed (kW)', I.Q),
      heat ? field('Heat per year (kWh)', I.kwh) : null, heat ? field('Electricity price (per kWh)', I.pe, 'any currency') : null, heat ? field('Gas price (per kWh)', I.pg) : null, heat ? field('Boiler efficiency', I.boil) : null));
    const yearHP = st.kwh / C * st.pe, yearG = st.kwh / st.boil * st.pg;
    out.replaceChildren(tiles(tile(heat ? 'COP (heating)' : 'COP (cooling, EER)', fmt(C, 2), '', `ideal ${fmt(C / st.frac, 1)}`), tile('Electrical input', fmt(W, 2), 'kW'), tile(heat ? 'Taken from the source' : 'Rejected outside', fmt(heat ? Qs : Qr, 2), 'kW'),
      heat ? tile('Running cost per year', fmt(yearHP, 0), '', `gas boiler ${fmt(yearG, 0)}`) : null, heat ? tile('Cost per kWh of heat', fmt(st.pe / C, 3), '', `gas ${fmt(st.pg / st.boil, 3)}`) : null),
      heat && st.Tsink > 55 ? verdict('High flow temperatures cut the COP: larger radiators or underfloor heating let it run at 35–45 °C.', 'warn') : null);
    // refrigeration loop
    const k = [title(16, 18, heat ? 'Heat pump: moving heat uphill' : 'Chiller / refrigerator loop')], L = 150, R = 450, Tp = 60, Bt = 170, Tc = st.Tsink + 5, Te = st.Tsrc - 5, spr = lim(20 + 8 * W, 20, 70);
    k.push(...glow('rect', { x: L + 40, y: Tp - 16, width: R - L - 80, height: 32 }, HOT, { blur: 6, op: 0.4 }), ...glow('rect', { x: L + 40, y: Bt - 16, width: R - L - 80, height: 32 }, COLD, { blur: 6, op: 0.4 }));
    k.push(...pipe(`M${R} 93 L${R} ${Tp} L${R - 40} ${Tp}`, HOT, { w: 4, speed: spr }), ...pipe(`M${L + 40} ${Tp} L${L} ${Tp} L${L} 104`, '#ff9f40', { w: 4, speed: spr * 0.6 }), ...pipe(`M${L} 126 L${L} ${Bt} L${L + 40} ${Bt}`, '#7fb6ff', { w: 4, speed: spr }), ...pipe(`M${R - 40} ${Bt} L${R} ${Bt} L${R} 137`, COLD, { w: 4, speed: spr * 1.3 }));
    k.push(sv('rect', { x: L + 40, y: Tp - 16, width: R - L - 80, height: 32, rx: 6, fill: HOT, 'fill-opacity': 0.22, stroke: STEEL }), T(300, Tp + 4, `condenser ${fT(Tc)}`, { c: INK, s: 10.5, w: 600, h: 1 }));
    k.push(sv('rect', { x: L + 40, y: Bt - 16, width: R - L - 80, height: 32, rx: 6, fill: COLD, 'fill-opacity': 0.22, stroke: STEEL }), T(300, Bt + 4, `evaporator ${fT(Te)}`, { c: INK, s: 10.5, w: 600, h: 1 }));
    k.push(sv('circle', { cx: R, cy: 115, r: 22, fill: '#3a4556', stroke: STEEL }), rotor(R, 115, 16, '#c9d2de', { blades: 3, dur: 0.7 }), sv('polygon', { points: `${L - 10},104 ${L + 10},104 ${L},126`, fill: AMBER, 'fill-opacity': 0.7, stroke: STEEL }));
    k.push(head(R, 100, R, 90, HOT, 8), head(L, 92, L, 102, '#ff9f40', 8), head(L + 30, Bt, L + 40, Bt, '#7fb6ff', 8), head(R, 146, R, 138, COLD, 8));
    k.push(...waves(212, Tp - 20, 272, Tp - 20, 3, -90, { len: 12, c: HOT }), ...arrow(300, Tp - 18, 300, 30, HOT, 2.4), T(312, 34, `${fmt(Qr, 1)} kW ${heat ? 'into the house' : 'out'}`, { a: 'start', c: HOT, s: 10.5, w: 600 }));
    k.push(...waves(212, 214, 272, 214, 3, -90, { len: 14, c: COLD }), ...arrow(300, 214, 300, Bt + 18, COLD, 2.4), T(312, 210, `${fmt(Qs, 1)} kW from ${heat ? 'outside' : 'the cold space'}`, { a: 'start', c: COLD, s: 10.5, w: 600 }));
    k.push(...arrow(R + 70, 115, R + 24, 115, AMBER, 2), ...dots(`M${R + 70} 115 L${R + 26} 115`, { n: 2, dur: 0.9, r: 2, c: '#ffe08a' }), T(R + 74, 119, `${fmt(W, 2)} kW`, { a: 'start', c: AMBER, s: 10.5, w: 600 }));
    k.push(ii(R + 30, 92, 'thcomp'), ii(L + 30, Tp - 22, 'thcond'), ii(L - 26, 115, 'thexv'), ii(L + 30, Bt + 22, 'thevap'), ii(L + 20, 148, 'thref'), ii(588, 115, 'cop'));
    fig.replaceChildren(mk(600, 222, 'Vapour-compression loop', k));
    const xs = Array.from({ length: 36 }, (_, i) => heat ? 25 + i : st.Tsrc + 10 + i);
    lineChart(ch.svg, [{ label: 'COP', pts: xs.map(x => [x, cop(st.Tsrc, x, st.frac, heat)]) }], { xlab: heat ? 'Flow temperature (°C)' : 'Heat rejected to (°C)', ylab: 'COP', unit: '', ylo: 0, H: 180, points: [{ x: st.Tsink, y: C, label: 'you' }] });
  }
  bind('heat.hp', st, I, render); render();
  return card('Heat pumps and refrigeration', 'COP, electrical input and running cost', chips(st, 'mode', [['heat', 'Heating (heat pump)'], ['cool', 'Cooling (chiller, fridge)']], () => { store.set('heat.hp', st); render(); }), ctl, fig, out, h4('COP against the temperature lift'), ch.node,
    note('COP = share × Carnot COP, using evaporating 5 K below the source and condensing 5 K above the sink. Every degree less of lift raises the COP by roughly 2–3%. Seasonal figures (SCOP) include defrost and part load.'),
    related(['energy', 'store', 'Energy storage & balance'], ['energy', 'payback', 'Cost & payback']));
}

// =====================================================================
// AIR, STEAM & COOLING
// =====================================================================
const psatHPa = t => 6.112 * Math.exp(17.62 * t / (243.12 + t));
const dewOf = (t, rh) => { const g = Math.log(Math.max(rh, 0.1) / 100) + 17.62 * t / (243.12 + t); return 243.12 * g / (17.62 - g); };
const wOf = (t, rh, p = 1013.25) => { const pv = rh / 100 * psatHPa(t); return 0.622 * pv / (p - pv); };
function psySvg(t, rh, ts, p) {
  const k = [title(16, 18, 'Humid air chart (simplified psychrometric chart)')], X = v => 56 + (v + 10) / 55 * 500, Y = w => 196 - w / 30 * 150, td = dewOf(t, rh), w = wOf(t, rh, p) * 1000;
  for (let v = -10; v <= 45; v += 5) k.push(ln(X(v), 46, X(v), 196, { c: '#2a2e35' }), T(X(v), 210, `${v}`, { s: 9.5 }));
  for (let v = 0; v <= 30; v += 5) k.push(ln(56, Y(v), 556, Y(v), { c: '#2a2e35' }), T(50, Y(v) + 4, `${v}`, { a: 'end', s: 9.5 }));
  k.push(T(556, 222, 'air temperature °C', { a: 'end', s: 9.5 }), T(14, 40, 'g water / kg air', { a: 'start', s: 9.5 }));
  const tsat = Array.from({ length: 111 }, (_, i) => -10 + i * 0.5);
  k.push(sv('polygon', { points: [...tsat.map(v => [X(v), Y(Math.min(30.5, wOf(v, 100, p) * 1000))]), [X(-10), 46]].filter(q => q[1] >= 44).map(q => q.join(',')).join(' ') + ` ${X(-10)},46`, fill: '#5aa0ff', 'fill-opacity': 0.06 }));
  for (let r = 10; r <= 100; r += 10) { const pts = tsat.map(v => [v, wOf(v, r, p) * 1000]).filter(q => q[1] <= 30); k.push(sv('polyline', { points: pts.map(([v, ww]) => `${X(v)},${Y(ww)}`).join(' '), fill: 'none', stroke: r === 100 ? BLUE : '#4a5361', 'stroke-width': r === 100 ? 2 : 1 })); const lp = pts[pts.length - 1]; if (lp && (r % 20 === 0 || r === 100)) k.push(T(X(lp[0]) + (lp[1] > 29 ? 0 : 4), Y(lp[1]) - (lp[1] > 29 ? 4 : 0), `${r}%`, { a: lp[1] > 29 ? 'middle' : 'start', s: 9.5, c: r === 100 ? BLUE : '#8995a6' })); }
  if (w <= 30 && t >= -10 && t <= 45) {
    k.push(ln(X(td), Y(w), X(t), Y(w), { c: AMBER, d: '4 3', w: 1.5 }), sv('circle', { cx: X(td), cy: Y(w), r: 4, fill: AMBER }), T(X(td) - 6, Y(w) - 8, `dew point ${fmt(td, 1)} °C`, { a: 'end', s: 10, c: AMBER }));
    k.push(sv('circle', { cx: X(t), cy: Y(w), r: 6, fill: '#ffe28a', stroke: '#0d0f12' }), T(X(t) + 9, Y(w) + 14, `${t} °C, ${rh}%`, { a: 'start', s: 10.5, c: INK, w: 600 }));
    if (!still()) k.push(sv('circle', { cx: X(t), cy: Y(w), r: 6, fill: 'none', stroke: '#ffe28a', 'stroke-width': 1.5 }, sv('animate', { attributeName: 'r', values: '6;16', dur: '2.2s', repeatCount: 'indefinite' }), sv('animate', { attributeName: 'opacity', values: '0.9;0', dur: '2.2s', repeatCount: 'indefinite' })));
  }
  if (ts >= -10 && ts <= 45) { const wet = ts < td; k.push(ln(X(ts), 46, X(ts), 196, { c: wet ? RED : ts < td + 3 ? AMBER : GREEN, w: 1.6, d: '6 3' }), T(X(ts) + 4, 190, `surface ${ts} °C`, { a: 'start', s: 10, c: wet ? RED : ts < td + 3 ? AMBER : GREEN })); }
  if (ts >= -10 && ts <= 45 && ts < td) k.push(drip(X(ts) + 7, 70, '#7fb6ff', 0), drip(X(ts) + 7, 110, '#7fb6ff', 0.6), drip(X(ts) + 7, 150, '#7fb6ff', 1.2));
  k.push(ii(X(-8), Y(2) - 30, 'psychro'), ii(X(30), Y(27.5), 'relhum'), ii(X(td) + 10, Y(w) + 14, 'dewpoint'));
  return mk(600, 228, 'Psychrometric chart', k);
}
function humidCard() {
  const st = state('heat.hum', { t: 20, rh: 60, p: 1013.25, ts: 16 });
  const I = { t: num(st.t, { min: -40, max: 60 }), rh: num(st.rh, { min: 0.1, max: 100 }), p: num(st.p, { min: 500, max: 1100 }), ts: num(st.ts, { min: -40, max: 80 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const td = dewOf(st.t, st.rh), w = wOf(st.t, st.rh, st.p), pv = st.rh / 100 * psatHPa(st.t) * 100, ah = pv / (461.5 * (st.t + K0)) * 1000, h = 1.006 * st.t + w * (2501 + 1.86 * st.t), RH = st.rh, tw = st.t * Math.atan(0.151977 * Math.sqrt(RH + 8.313659)) + Math.atan(st.t + RH) - Math.atan(RH - 1.676331) + 0.00391838 * RH ** 1.5 * Math.atan(0.023101 * RH) - 4.686035, m = st.ts - td;
    out.replaceChildren(tiles(tile('Dew point', fT(td)), tile('Moisture content', fmt(w * 1000, 2), 'g/kg dry air'), tile('Absolute humidity', fmt(ah, 1), 'g/m³'), tile('Wet-bulb temperature', fT(tw)), tile('Enthalpy', fmt(h, 1), 'kJ/kg dry air'), tile('Surface margin', `${m >= 0 ? '+' : ''}${fmt(m, 1)}`, 'K', 'surface minus dew point')),
      m < 0 ? verdict('The surface is below the dew point: water condenses on it. Do not bond, paint or lay up: warm the surface or dry the air.', 'bad') : m < 3 ? verdict('Less than 3 K above the dew point: condensation risk. Bonding, coating and layup specifications usually ask for at least 3 K.', 'warn') : verdict('More than 3 K above the dew point: no condensation.', 'good'));
    fig.replaceChildren(psySvg(st.t, st.rh, st.ts, st.p));
  }
  bind('heat.hum', st, I, render); render();
  return card('Humid air and dew point', 'condensation risk, moisture and enthalpy', controls(field('Air temperature (°C)', I.t), field('Relative humidity (%)', I.rh), field('Surface temperature (°C)', I.ts, 'tool, part or pipe'), field('Air pressure (hPa)', I.p)), fig, out,
    note('Magnus formula over water, Stull wet-bulb approximation. Cold tools brought into a warm shop, and metal out of a cold store, collect condensation until they warm past the dew point.'),
    related(['composite', 'refc', 'Moisture and temperature in bonding']));
}
const STEAM = [[1.013, 100, 419, 2257, 1.673], [2, 120.2, 505, 2201, 0.885], [3, 133.5, 561, 2163, 0.606], [4, 143.6, 605, 2133, 0.462], [5, 151.8, 640, 2108, 0.375], [6, 158.8, 670, 2086, 0.316], [7, 165, 697, 2066, 0.273], [8, 170.4, 721, 2048, 0.24], [10, 179.9, 763, 2015, 0.194], [12, 188, 798, 1986, 0.163], [15, 198.3, 845, 1947, 0.132], [20, 212.4, 909, 1890, 0.0996]];
const steamAt = pa => { const c = i => interp(STEAM.map(r => [r[0], r[i]]), pa); return { T: c(1), hf: c(2), hfg: c(3), vg: logInterp(STEAM.map(r => [r[0], r[4]]), pa) }; };
function steamCard() {
  const st = state('heat.steam', { pg: 7, Q: 100, p2: 0, vel: 25 });
  const I = { pg: num(st.pg, { min: 0, max: 18.9 }), Q: num(st.Q, { min: 0.01 }), p2: num(st.p2, { min: 0, max: 18 }), vel: num(st.vel, { min: 5, max: 50 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const s1 = steamAt(st.pg + 1.013), s2 = steamAt(Math.min(st.p2, st.pg) + 1.013), m = st.Q / s1.hfg * 3600, flash = Math.max(0, (s1.hf - s2.hf) / s2.hfg), d = Math.sqrt(4 * (m / 3600) * s1.vg / (Math.PI * st.vel)) * 1000;
    out.replaceChildren(tiles(tile('Saturation temperature', fT(s1.T), '', `at ${st.pg} bar g`), tile('Latent heat', fmt(s1.hfg, 0), 'kJ/kg', 'given up as it condenses'), tile('Steam needed', fmt(m, m < 100 ? 1 : 0), 'kg/h', `for ${st.Q} kW`), tile('Flash steam', fmt(flash * 100, 1), '%', `${fmt(m * flash, 1)} kg/h at ${st.p2} bar g`), tile('Steam pipe bore', fmt(d, 0), 'mm', `at ${st.vel} m/s`), tile('Specific volume', fmt(s1.vg, 3), 'm³/kg')),
      note('Condensate leaves the trap at the steam temperature; when it drops to a lower pressure some of it boils off as flash steam, which can be used for low-pressure heating.'));
    const k = [title(16, 18, 'Steam to a heat exchanger, trap and flash vessel')], sps = lim(st.vel * 2.4, 20, 110);
    k.push(...glow('rect', { x: 26, y: 150, width: 58, height: 22 }, '#ff8a3c', { blur: 5, op: 0.7 }), sv('rect', { x: 20, y: 90, width: 70, height: 80, rx: 12, fill: '#56657c', stroke: STEEL }), sv('rect', { x: 26, y: 104, width: 58, height: 30, rx: 6, fill: '#c9d2de', 'fill-opacity': 0.15 }));
    for (const fx of [34, 48, 62, 76]) k.push(sv('path', { d: `M${fx - 5} 168 Q${fx - 6} 158 ${fx} 150 Q${fx + 6} 158 ${fx + 5} 168 Z`, fill: '#ff9a3c', 'fill-opacity': 0.85, class: still() ? null : 'th-glow', style: still() ? null : `animation-duration:${0.9 + (fx % 3) * 0.2}s` }));
    k.push(T(55, 186, 'boiler', { s: 10 }), ...pipe('M90 110 L200 110 L200 70 L230 70', '#e6e9ef', { w: 5, speed: sps }), ...dots('M90 110 L200 110 L200 70 L234 70', { n: 4, dur: 200 / sps, r: 2.6, c: '#ffffff', fade: '0.9;0.5;0.9' }), T(150, 98, `${st.pg} bar g · ${fT(s1.T)}`, { s: 10.5, c: INK }));
    k.push(...glow('rect', { x: 230, y: 50, width: 120, height: 60 }, HOT, { blur: 6, op: 0.35 }), sv('rect', { x: 230, y: 50, width: 120, height: 60, rx: 6, fill: HOT, 'fill-opacity': 0.18, stroke: STEEL }), ...pipe('M240 66 h100 v8 h-100 v8 h100 v8 h-100', '#e6e9ef', { w: 2, speed: sps * 0.4, dop: 0.7 }), T(280, 124, `heat exchanger ${st.Q} kW`, { s: 10 }));
    k.push(...waves(356, 58, 356, 100, 3, 0, { len: 18, c: HOT, op: 0.9 }));
    k.push(...pipe('M342 110 L342 140', '#4d8fd9', { w: 4, speed: 18 }), sv('rect', { x: 330, y: 140, width: 24, height: 20, rx: 3, fill: AMBER, 'fill-opacity': 0.75, stroke: STEEL }), sv('rect', { x: 330, y: 140, width: 24, height: 20, rx: 3, fill: '#ffffff', 'fill-opacity': 0.25, class: still() ? null : 'th-glow', style: still() ? null : 'animation-duration:1.6s' }), T(342, 176, 'trap', { s: 10 }));
    k.push(...pipe('M354 150 L420 150', '#4d8fd9', { w: 4, speed: 18 }), sv('rect', { x: 420, y: 110, width: 40, height: 70, rx: 10, fill: '#3a4556', stroke: STEEL }), sv('rect', { x: 422, y: 150, width: 36, height: 28, rx: 8, fill: '#4d8fd9', 'fill-opacity': 0.45 }), ...jiggle(424, 152, 32, 24, 4, 2.2, '#cfe3ff'), T(440, 196, 'flash vessel', { s: 10, a: 'end' }));
    k.push(sv('polyline', { points: '440,110 440,70 520,70', fill: 'none', stroke: '#c9d2de', 'stroke-width': 3, 'stroke-dasharray': '4 3' }), ...dots('M440 110 L440 70 L520 70', { n: 3, dur: 2.6, r: 3, c: '#e6ecf4', op: 0.6, fade: '0.9;0.6;0' }), T(520, 62, `flash ${fmt(m * flash, 1)} kg/h`, { a: 'end', s: 10.5, c: INK }));
    k.push(...pipe('M460 170 L560 170', '#4d8fd9', { w: 4, speed: 18 }), head(548, 170, 560, 170, '#4d8fd9', 8), T(580, 192, `condensate ${fmt(m * (1 - flash), 0)} kg/h`, { a: 'end', s: 10.5 }), T(150, 132, `${fmt(m, 0)} kg/h`, { s: 10.5, c: '#e6e9ef', w: 600 }));
    k.push(ii(55, 80, 'satsteam'), ii(290, 40, 'latent'), ii(366, 150, 'steamtrap'), ii(470, 120, 'flashsteam'));
    fig.replaceChildren(mk(600, 206, 'Steam system', k));
    lineChart(ch.svg, [{ label: 'Saturation temperature', pts: STEAM.map(r => [r[0] - 1.013, r[1]]) }], { xlab: 'Pressure (bar g)', ylab: 'Temperature (°C)', unit: '°C', H: 170, points: [{ x: st.pg, y: s1.T, label: 'you' }] });
  }
  bind('heat.steam', st, I, render); render();
  return card('Steam', 'saturation, latent heat, steam flow and flash steam', controls(field('Steam pressure (bar g)', I.pg), field('Heat load (kW)', I.Q), field('Condensate return (bar g)', I.p2), field('Steam velocity (m/s)', I.vel, 'saturated mains 15–30')), fig, out, h4('Saturation temperature against pressure'), ch.node,
    note('Saturated steam values interpolated from steam tables (0–19 bar g). Steam systems are pressure systems: written scheme of examination, trained people and safety valves apply.'));
}
const LOOPS = { mould: { name: 'Mould tool', fl: 'water', Q: 5, dT: 4, v: 1.5, L: 20 }, laser: { name: 'Laser / spindle chiller', fl: 'water', Q: 2, dT: 3, v: 1.2, L: 10 }, battery: { name: 'Battery pack', fl: 'glycol', Q: 6, dT: 5, v: 1, L: 8 }, weld: { name: 'Welding torch', fl: 'water', Q: 1.5, dT: 10, v: 1.5, L: 15 }, engine: { name: 'Engine (car)', fl: 'glycol', Q: 60, dT: 8, v: 2, L: 6 } };
function coolCard() {
  const st = state('heat.cool', Object.assign({ preset: 'mould' }, LOOPS.mould));
  const I = { fl: sel(st.fl, FL_OPTS.filter(([k]) => k !== 'air')), Q: num(st.Q, { min: 0.001 }), dT: num(st.dT, { min: 0.1 }), v: num(st.v, { min: 0.1, max: 6 }), L: num(st.L, { min: 0.1 }) };
  const out = el('div'), fig = figBox();
  function render() {
    const p = props(st.fl, 25), m = st.Q * 1000 / (p.cp * st.dT), q = m / p.rho, Lpm = q * 60000, d = Math.sqrt(4 * q / (Math.PI * st.v)), DN = [6, 8, 10, 15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150].find(x => x >= d * 1000) || 150, di = DN / 1000, V = q / (Math.PI * di * di / 4), Re = V * di / p.nu;
    const f = Re < 2300 ? 64 / Re : 0.25 / Math.log10(0.0015e-3 / (3.7 * di) + 5.74 / Re ** 0.9) ** 2, dp = f * st.L / di * p.rho * V * V / 2 * 1.5, Pp = dp * q / 0.5, evap = st.Q / 2400 * 3600;
    out.replaceChildren(tiles(tile('Flow needed', fmt(Lpm, Lpm < 10 ? 2 : 1), 'L/min', `${fmt(m, 3)} kg/s`), tile('Pipe bore', `${DN}`, 'mm', `${fmt(d * 1000, 1)} mm for ${st.v} m/s · actual ${fmt(V, 2)} m/s`), tile('Pressure drop', fmt(dp / 1e5, 2), 'bar', `${st.L} m of pipe + 50% for fittings`), tile('Pump power', ...kW(Pp), '50% efficient'), tile('Chiller size', fmt(st.Q * 1.2, 1), 'kW', '20% margin'), tile('Cooling tower water use', fmt(evap, 1), 'L/h', 'if rejected by evaporation')),
      Re < 4000 ? note('Laminar or transitional flow: heat transfer in the load is poor. Smaller bores or higher flow make it turbulent.') : null);
    const k = [title(16, 18, 'Cooling loop')], Tin = 20, Tout = Tin + st.dT, spc = lim(18 + 10 * Math.log2(1 + Lpm / 5), 18, 90);
    k.push(...glow('rect', { x: 60, y: 70, width: 130, height: 80 }, HOT, { blur: 7, op: 0.35 }), sv('rect', { x: 60, y: 70, width: 130, height: 80, rx: 8, fill: HOT, 'fill-opacity': 0.18, stroke: STEEL }), T(125, 106, LOOPS[st.preset]?.name || 'load', { c: INK, s: 10.5, w: 600 }), T(125, 124, `${st.Q} kW in`, { s: 10.5 }));
    k.push(...waves(90, 182, 160, 182, 3, -90, { len: 22, c: HOT }));
    k.push(sv('rect', { x: 410, y: 70, width: 130, height: 80, rx: 8, fill: COLD, 'fill-opacity': 0.18, stroke: STEEL }), T(475, 106, 'chiller / cooler', { c: INK, s: 10.5, w: 600 }), T(475, 124, `${st.Q} kW out`, { s: 10.5 }), rotor(523, 136, 9, '#9cc6ff', { dur: 0.6 }));
    k.push(...waves(546, 88, 546, 132, 3, 0, { len: 18, c: HOT, op: 0.85 }));
    const [g1, fH] = lgrad([[0, tcol(0.85)], [1, tcol(0.85)]], 190, 0, 410, 0);
    k.push(g1, ...pipe('M190 90 L410 90', fH, { w: 6, speed: spc }), head(395, 90, 410, 90, HOT, 9), T(300, 78, `${fT(Tout)} · ${fmt(Lpm, 1)} L/min`, { c: HOT, s: 10.5, w: 600 }));
    k.push(...pipe('M410 135 L330 135 L300 180 L270 135 L190 135', tcol(0.12), { w: 6, speed: spc }), head(205, 135, 190, 135, COLD, 9), sv('circle', { cx: 300, cy: 165, r: 16, fill: '#3a4556', stroke: STEEL }), rotor(300, 165, 12, '#c9d2de', { dur: lim(2 / Math.log2(2 + Lpm), 0.3, 1.2) }));
    k.push(T(230, 152, fT(Tin), { c: COLD, s: 10.5, w: 600 }), T(340, 196, `pump ${kW(Pp).join(' ')} · ${fmt(dp / 1e5, 2)} bar`, { a: 'start', s: 10 }));
    k.push(ii(125, 60, 'coolingloop'), ii(475, 60, 'chiller'), ii(276, 180, 'pumpth'));
    fig.replaceChildren(mk(600, 206, 'Cooling water loop', k));
  }
  bind('heat.cool', st, I, render); render();
  return card('Cooling water for a heat load', 'flow, pipe size, pressure drop, chiller and tower', presetRow('heat.cool', st, I, LOOPS, render), controls(field('Coolant', I.fl), field('Heat load (kW)', I.Q), field('Temperature rise (K)', I.dT, 'mould tools 2–5, engines 5–10'), field('Pipe velocity (m/s)', I.v, '1–2 for water'), field('Pipe length, both ways (m)', I.L)), fig, out,
    note('Flow = Q / (cp·ΔT). Smooth-pipe friction (Swamee–Jain) with a 50% allowance for fittings; quick-release couplings and long hoses can add much more.'));
}

// =====================================================================
// WARM-UP & COOL-DOWN
// =====================================================================
function besselJ(n, x) { let s = 0, t = (x / 2) ** n / (n ? 1 : 1); for (let k = 0; k < 60; k++) { s += t; t *= -(x * x / 4) / ((k + 1) * (k + 1 + n)); if (Math.abs(t) < 1e-16 && k > 5) break; } return s; }
const J0 = x => besselJ(0, x), J1 = x => besselJ(1, x);
const J0Z = [2.4048, 5.5201, 8.6537, 11.7915, 14.9309, 18.0711, 21.2116, 24.3525], J1Z = [0, 3.8317, 7.0156, 10.1735, 13.3237, 16.4706, 19.6159, 22.7601];
function roots(shape, Bi, n = 8) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (shape === 'plate') out.push(bisect(l => l * Math.tan(l) - Bi, i * Math.PI + 1e-9, i * Math.PI + Math.PI / 2 - 1e-9));
    else if (shape === 'sphere') out.push(bisect(l => 1 - l / Math.tan(l) - Bi, i * Math.PI + 1e-9, (i + 1) * Math.PI - 1e-9));
    else out.push(bisect(l => l * J1(l) - Bi * J0(l), J1Z[i] + 1e-9, J0Z[i] - 1e-9));
  }
  return out;
}
// dimensionless temperature θ = (T − T∞)/(T₀ − T∞) at position x* (0 centre, 1 surface)
function theta(shape, Bi, Fo, xs, ls) {
  let s = 0;
  for (const l of ls) {
    let C, f;
    if (shape === 'plate') { C = 4 * Math.sin(l) / (2 * l + Math.sin(2 * l)); f = Math.cos(l * xs); }
    else if (shape === 'sphere') { C = 4 * (Math.sin(l) - l * Math.cos(l)) / (2 * l - Math.sin(2 * l)); f = xs < 1e-6 ? 1 : Math.sin(l * xs) / (l * xs); }
    else { C = 2 * J1(l) / (l * (J0(l) ** 2 + J1(l) ** 2)); f = J0(l * xs); }
    s += C * Math.exp(-l * l * Fo) * f;
  }
  return Math.max(-0.2, Math.min(1.2, s));
}
const HPICK = [[10, 'Still air'], [25, 'Fan oven'], [60, 'Air jet'], [300, 'Oil bath'], [1000, 'Water quench'], [3000, 'Agitated water']];
const TPRE = { tool: { name: 'Tool warm-up', mat: 'alu', shape: 'plate', dim: 30, T0: 20, Tinf: 180, h: 25, qs: 0, Tt: 175, tmin: 30 }, cfrp: { name: 'Part cool to handle', mat: 'cfrp', shape: 'plate', dim: 5, T0: 180, Tinf: 20, h: 10, qs: 0, Tt: 40, tmin: 10 },
  billet: { name: 'Steel bar quench', mat: 'steel', shape: 'cyl', dim: 50, T0: 850, Tinf: 20, h: 1000, qs: 0, Tt: 100, tmin: 5 }, cell: { name: 'Battery cell warm-up', mat: 'cell', shape: 'cyl', dim: 21, T0: -10, Tinf: 25, h: 15, qs: 0, Tt: 15, tmin: 30 }, blanket: { name: 'Heater blanket on a tool', mat: 'steel', shape: 'plate', dim: 12, T0: 20, Tinf: 20, h: 10, qs: 3000, Tt: 120, tmin: 30 } };
function transCalc(s) {
  const [, k, rho, cp] = MATS[s.mat], a = k / (rho * cp), L = s.shape === 'plate' ? s.dim / 2000 : s.dim / 2000, Bi = s.h * L / k, Tinf = s.Tinf + s.qs / s.h, ls = roots(s.shape, Bi), Lc = s.shape === 'plate' ? L : s.shape === 'cyl' ? L / 2 : L / 3, tau = rho * cp * Lc / s.h;
  const at = (t, x) => { const Fo = Math.max(1e-5, a * t / (L * L)); return Tinf + (s.T0 - Tinf) * (t <= 0 ? 1 : theta(s.shape, Bi, Fo, x, ls)); };
  return { k, a, L, Bi, Tinf, tau, at };
}
function transCard() {
  const st = state('heat.trans', Object.assign({ preset: 'tool' }, TPRE.tool));
  const I = { mat: sel(st.mat, MAT_OPTS.filter(([k]) => !['air', 'paste', 'pad'].includes(k))), shape: sel(st.shape, [['plate', 'Plate (heated both faces)'], ['cyl', 'Long cylinder'], ['sphere', 'Sphere']]), dim: num(st.dim, { min: 0.1 }), T0: num(st.T0), Tinf: num(st.Tinf), h: num(st.h, { min: 0.5 }), qs: num(st.qs), Tt: num(st.Tt), tmin: num(st.tmin, { min: 0 }) };
  const out = el('div'), ctl = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = transCalc(st), t = st.tmin * 60, Tc = c.at(t, 0), Ts = c.at(t, 1), up = c.Tinf > st.T0, reach = up ? st.Tt < c.Tinf && st.Tt > st.T0 : st.Tt > c.Tinf && st.Tt < st.T0;
    const tTo = x => reach ? bisect(tt => (c.at(tt, x) - st.Tt) * (up ? 1 : -1), 0, c.tau * 30 + 60) : Infinity, tc = tTo(0), ts = tTo(1);
    ctl.replaceChildren(controls(field('Material', I.mat), field('Shape', I.shape), field(st.shape === 'plate' ? 'Thickness (mm)' : 'Diameter (mm)', I.dim), field('Start temperature (°C)', I.T0), field('Surroundings (°C)', I.Tinf), field('h (W/m²K)', I.h), field('Heater on the surface (W/m²)', I.qs, '0 if heated by the surroundings'), field('Target (°C)', I.Tt), field('Show at time (min)', I.tmin)));
    out.replaceChildren(tiles(tile('Centre reaches target', fTime(tc), '', `${st.Tt} °C`), tile('Surface reaches target', fTime(ts)), tile(`At ${st.tmin} min`, fT(Tc), '', `centre · surface ${fT(Ts)}`), tile('Biot number', c.Bi < 0.0001 ? '< 0.0001' : c.Bi < 0.1 ? String(+c.Bi.toPrecision(2)) : fmt(c.Bi, c.Bi < 1 ? 2 : 1), '', c.Bi < 0.1 ? 'small: heats evenly' : 'large: centre lags the surface'), tile('Time constant', fTime(c.tau), '', 'lumped, 63% of the way')),
      !reach ? verdict(`The target is out of reach: the part heads for ${fT(c.Tinf)}${st.qs ? ' (surroundings + heater ÷ h)' : ''}.`, 'warn') : null, Math.abs(Ts - Tc) > 20 ? note(`${fmt(Math.abs(Ts - Tc), 0)} K between surface and centre at ${st.tmin} min: thermal stress and uneven cure risk.`) : null);
    // cross-section coloured by temperature
    const k = [title(16, 18, `Temperature inside at ${st.tmin} min`)], lo = Math.min(st.T0, c.Tinf), hi = Math.max(st.T0, c.Tinf), tn = T_ => (T_ - lo) / ((hi - lo) || 1), cx = 170, cy = 116;
    // replays the warm-up (or cool-down) from the start to the time chosen, then holds at the state shown
    const NS = 12, tsx = Array.from({ length: NS }, (_, j) => t * j / (NS - 1)), at = (tt, x) => tt <= 0 ? st.T0 : c.at(tt, x), kt = [...tsx.map((_, j) => (0.7 * j / (NS - 1)).toFixed(3)), '1'].join(';');
    const fillA = x => still() ? null : sv('animate', { attributeName: 'fill', values: [...tsx.map(tt => tcol(tn(at(tt, x)))), tcol(tn(at(t, x)))].join(';'), keyTimes: kt, dur: '5s', repeatCount: 'indefinite' });
    k.push(sv('rect', { x: 30, y: 36, width: 280, height: 162, rx: 10, fill: tcol(tn(c.Tinf)), 'fill-opacity': 0.12, stroke: '#3a4556', 'stroke-dasharray': '5 4' }), T(40, 192, `surroundings ${fT(c.Tinf)}`, { a: 'start', s: 9.5 }));
    const wc = up ? HOT : COLD;
    if (st.shape === 'plate') { const w = 220, hh = 70, n = 30; for (let i = 0; i < n; i++) { const x = -1 + (i + 0.5) / n * 2; k.push(sv('rect', { x: cx - w / 2 + i * w / n, y: cy - hh / 2, width: w / n + 0.5, height: hh, fill: tcol(tn(c.at(t, Math.abs(x)))), 'shape-rendering': 'crispEdges' }, fillA(Math.abs(x)))); } k.push(sv('rect', { x: cx - w / 2, y: cy - hh / 2, width: w, height: hh, fill: 'none', stroke: STEEL }));
      for (const s of [-1, 1]) k.push(...waves(up ? cx + s * (w / 2 + 30) : cx + s * (w / 2 + 4), cy - 18, up ? cx + s * (w / 2 + 30) : cx + s * (w / 2 + 4), cy + 18, 3, up ? (s > 0 ? 180 : 0) : (s > 0 ? 0 : 180), { len: 20, c: wc }));
      k.push(T(cx, cy + hh / 2 + 16, `${st.dim} mm thick (section)`, { s: 10 }));
    } else { const R = 62, n = 16; for (let i = n; i >= 1; i--) k.push(sv('circle', { cx, cy, r: R * i / n, fill: tcol(tn(c.at(t, (i - 0.5) / n))) }, fillA((i - 0.5) / n))); k.push(sv('circle', { cx, cy, r: R, fill: 'none', stroke: STEEL }), T(cx, cy + R + 16, `Ø${st.dim} mm`, { s: 10 }));
      for (const a of [0, 1, 2, 3]) { const an = a * 90 + 45, ar = an * Math.PI / 180, r0 = up ? R + 32 : R + 6; k.push(wave(cx + r0 * Math.cos(ar), cy + r0 * Math.sin(ar), up ? an + 180 : an, { len: 22, c: wc, delay: a * 0.5 })); } }
    k.push(T(370, 80, `centre ${fT(Tc)}`, { a: 'start', c: INK, w: 600 }), T(370, 102, `surface ${fT(Ts)}`, { a: 'start', c: INK }), T(370, 124, `difference ${fmt(Math.abs(Ts - Tc), 1)} K`, { a: 'start', s: 10.5 }), T(370, 150, `Bi ${c.Bi < 0.1 ? +c.Bi.toPrecision(2) : fmt(c.Bi, 2)} · α ${(c.a * 1e6).toFixed(2)} mm²/s`, { a: 'start', s: 10 }));
    const sx = 370, sw = 190; for (let i = 0; i < 20; i++) k.push(sv('rect', { x: sx + i * sw / 20, y: 170, width: sw / 20 + 0.5, height: 10, fill: tcol(i / 19), 'shape-rendering': 'crispEdges' })); k.push(T(sx, 194, fT(lo), { a: 'start', s: 9.5 }), T(sx + sw, 194, fT(hi), { a: 'end', s: 9.5 }));
    k.push(ii(cx, 50, 'transient'), ii(560, 145, 'biot'), ii(296, 50, 'diffusivity'));
    if (!still()) k.push(T(170, 216, `replays 0 → ${st.tmin} min, then holds`, { s: 9.5 }));
    fig.replaceChildren(mk(600, still() ? 208 : 222, 'Temperature through the part', k));
    const tEnd = Math.max(t * 1.3, isFinite(tc) ? tc * 1.4 : 0, c.tau * 4, 60), ts_ = Array.from({ length: 60 }, (_, i) => tEnd * i / 59);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Centre', pts: ts_.map(x => [x / 60, c.at(x, 0)]) }, { label: 'Surface', pts: ts_.map(x => [x / 60, c.at(x, 1)]), dash: '5 4' }], { xlab: 'Time (min)', ylab: 'Temperature (°C)', unit: '°C', H: 200, hlines: [{ y: st.Tt, label: 'target', color: AMBER }], marks: [{ x: st.tmin, label: 'shown' }] }) || '');
  }
  const pick = el('div', { class: 'chips' }, HPICK.map(([v, t]) => el('button', { class: 'chip', type: 'button', text: `${t} ${v}`, onclick: () => { st.h = v; I.h.value = v; store.set('heat.trans', st); render(); } })));
  bind('heat.trans', st, I, render); render();
  return card('Warm-up and cool-down time', 'how long a part, tool or cell takes to heat or cool', presetRow('heat.trans', st, I, TPRE, render), ctl, pick, fig, out, h4('Centre and surface against time'), ch.node, leg,
    note('One-dimensional conduction inside with convection at the surface (series solution for a plate, long cylinder or sphere). A heater on the surface acts like hotter surroundings: T∞ + q/h. Real tools with mass, supports and edges take longer: use thermocouples on the slowest point.'),
    related(['composite', 'process', 'Cure cycle planner'], ['electrical', 'heaters', 'Heating elements']));
}
const SHOCK = { soda: ['Soda-lime glass', 70, 9, 0.22, 50], boro: ['Borosilicate glass', 64, 3.3, 0.2, 50], alumina: ['Alumina ceramic', 370, 8, 0.22, 300], sic: ['Silicon carbide', 410, 4, 0.14, 400], steel: ['Steel (yield)', 200, 12, 0.3, 250], alu: ['Aluminium (yield)', 70, 23, 0.33, 240], granite: ['Granite', 50, 8, 0.25, 10], concrete: ['Concrete', 30, 10, 0.2, 3], cfrp: ['CFRP quasi-isotropic', 60, 2, 0.3, 500, 150, 'the resin softening near its Tg'] };
function shockCard() {
  const st = state('heat.shock', { m: 'soda', dT: 60 });
  const I = { m: sel(st.m, Object.entries(SHOCK).map(([k, v]) => [k, v[0]])), dT: num(st.dT, { min: 0 }) };
  const out = el('div'), fig = figBox();
  const crit0 = v => v[4] * (1 - v[3]) / (v[1] * 1e3 * v[2] * 1e-6), crit = v => Math.min(crit0(v), v[5] ?? Infinity);
  function render() {
    const v = SHOCK[st.m], s = v[1] * 1e3 * v[2] * 1e-6 * st.dT / (1 - v[3]), dc = crit(v);
    out.replaceChildren(tiles(tile('Thermal stress', fmt(s, 0), 'MPa', 'surface fully restrained, sudden change'), tile('Strength used', fmt(s / v[4] * 100, 0), '%', `${v[4]} MPa`), tile('Safe sudden change', fmt(dc, 0), 'K', v[5] && crit0(v) > v[5] ? `limited by ${v[6]}` : 'before cracking or yield')),
      v[5] && st.dT > v[5] ? verdict(`Stress is low, but a change of over about ${v[5]} K is limited by ${v[6]}.`, 'warn') : null,
      s > v[4] ? verdict('Likely to crack or yield: heat or cool more slowly, or choose a material with lower expansion.', 'bad') : s > 0.6 * v[4] ? verdict('Over 60% of the strength: little margin.', 'warn') : verdict('Within the material\'s capacity for a sudden change of this size.', 'good'));
    const k = [title(16, 18, 'Sudden temperature change each material survives')], ents = Object.entries(SHOCK), mx = Math.max(...ents.map(([, x]) => crit(x)), st.dT) * 1.1, X = d => 170 + Math.log10(1 + d) / Math.log10(1 + mx) * 380;
    ents.forEach(([key, x], i) => { const y = 36 + i * 18, d = crit(x); k.push(T(164, y + 11, x[0], { a: 'end', s: 10, c: key === st.m ? INK : DIM, w: key === st.m ? 700 : null }), sv('rect', { x: 170, y: y + 2, width: X(d) - 170, height: 12, rx: 3, fill: key === st.m ? AMBER : '#5b6676', 'fill-opacity': key === st.m ? 0.85 : 0.6 }), T(X(d) + 4, y + 12, `${fmt(d, 0)} K${x[5] && crit0(x) > x[5] ? ' (resin limit)' : ''}`, { a: 'start', s: 9.5 })); });
    const xd = X(st.dT); k.push(ln(xd, 32, xd, 36 + ents.length * 18 + 2, { c: RED, w: 1.6, d: '5 3' }), T(xd, 36 + ents.length * 18 + 16, `your change ${st.dT} K`, { s: 10, c: RED }), ii(560, 44 + ents.length * 9, 'thermshock'));
    fig.replaceChildren(mk(600, 36 + ents.length * 18 + 26, 'Thermal shock resistance', k));
  }
  bind('heat.shock', st, I, render); render();
  return card('Thermal shock', 'stress from a sudden temperature change', controls(field('Material', I.m), field('Sudden change (K)', I.dT)), fig, out,
    note('σ = E·α·ΔT / (1 − ν) is the upper bound for a surface that changes temperature instantly while the core does not. Slower changes, thin sections and good conductors see much less.'));
}
function powerCard() {
  const st = state('heat.pow', { mat: 'alu', m: 50, dT: 160, t: 60, A: 1, h: 10, eta: 1 });
  const I = { mat: sel(st.mat, MAT_OPTS.filter(([k]) => !['air', 'paste', 'pad'].includes(k))), m: num(st.m, { min: 0.001 }), dT: num(st.dT, { min: 0.1 }), t: num(st.t, { min: 0.1 }), A: num(st.A, { min: 0 }), h: num(st.h, { min: 0 }), eta: num(st.eta, { min: 0.1, max: 1 }) };
  const out = el('div'), fig = figBox(), ch = chartBox();
  function render() {
    const cp = MATS[st.mat][3], E = st.m * cp * st.dT, Ps = E / (st.t * 60), Pl = st.h * st.A * st.dT / 2, P = (Ps + Pl) / st.eta, Ph = st.h * st.A * st.dT;
    out.replaceChildren(tiles(tile('Heater power', ...kW(P), `in ${st.t} min`), tile('Into the part', ...kW(Ps), `${fmt(E / 3.6e6, 2)} kWh stored`), tile('Losses on the way', ...kW(Pl), 'average while heating'), tile('Power to hold', ...kW(Ph / st.eta), 'once at temperature')));
    const k = [title(16, 18, 'Where the heater power goes')], w = 520, f = Ps / (Ps + Pl);
    k.push(sv('rect', { x: 40, y: 40, width: w * f, height: 30, fill: HOT, 'fill-opacity': 0.65 }), sv('rect', { x: 40 + w * f, y: 40, width: w * (1 - f), height: 30, fill: '#7d8a9c', 'fill-opacity': 0.55 }));
    if (w * f > 80) k.push(T(40 + w * f / 2, 60, `heating the part ${fmt(f * 100, 0)}%`, { c: '#0d0f12', w: 700, s: 10.5 })); if (w * (1 - f) > 80) k.push(T(40 + w * f + w * (1 - f) / 2, 60, `losses ${fmt((1 - f) * 100, 0)}%`, { c: '#0d0f12', w: 700, s: 10.5 }));
    if (w * (1 - f) > 30) k.push(...waves(Math.max(240, 40 + w * f + 14), 36, 546, 36, lim(Math.round((1 - f) * 8), 1, 6), -90, { len: 12, c: '#c9d2de', op: 0.8 }));
    if (f > 0.05) k.push(...dots(`M40 46 H${40 + w * f - 4}`, { n: 3, dur: 3, r: 2.4, c: '#ffe6b0', fade: '1;1;0.2' }));
    k.push(ii(40, 88, 'heatcap'));
    fig.replaceChildren(mk(600, 100, 'Heater power split', k));
    const tsx = Array.from({ length: 40 }, (_, i) => st.t * (0.2 + 2.8 * i / 39));
    lineChart(ch.svg, [{ label: 'Heater power', pts: tsx.map(x => [x, (E / (x * 60) + Pl) / st.eta / 1000]) }], { xlab: 'Heat-up time (min)', ylab: 'Power (kW)', unit: 'kW', ylo: 0, H: 170, points: [{ x: st.t, y: P / 1000, label: 'you' }] });
  }
  bind('heat.pow', st, I, render); render();
  return card('Power to heat something up', 'heater size from mass, temperature rise and time', controls(field('Material', I.mat), field('Mass (kg)', I.m), field('Temperature rise (K)', I.dT), field('Time allowed (min)', I.t), field('Surface area losing heat (m²)', I.A), field('Loss coefficient h (W/m²K)', I.h, 'insulated 1–3, bare 10–15'), field('Heater efficiency', I.eta)), fig, out, h4('Power against heat-up time'), ch.node,
    note('P = m·cp·ΔT / t + losses (taken at half the final temperature rise while heating). Doubling the time almost halves the heater size when losses are small.'));
}

// ---------- reference ----------
function matTableCard() { return card('Thermal properties of materials', 'conductivity, density, specific heat, diffusivity', table(['Material', 'k (W/m·K)', 'Density (kg/m³)', 'cp (J/kg·K)', 'Diffusivity (mm²/s)'], Object.values(MATS).map(([n, k, r, c]) => [n, k, r, c, fmt(k / (r * c) * 1e6, k / (r * c) * 1e6 < 1 ? 3 : 1)])), note('Typical room-temperature values; insulation conductivity rises with temperature (ceramic fibre roughly doubles by 600 °C).')); }
function fluidTableCard() { return card('Fluid properties', 'at 20 °C and 60 °C', table(['Fluid', 'T (°C)', 'Density', 'cp (J/kg·K)', 'k (W/m·K)', 'Viscosity (mPa·s)', 'Prandtl'], Object.keys(FLUIDS).flatMap(f => [20, 60].map(t => { const p = props(f, t); return [FLUIDS[f].name, t, fmt(p.rho, p.rho < 10 ? 2 : 0), fmt(p.cp, 0), fmt(p.k, 3), fmt(p.mu * 1000, 3), fmt(p.Pr, 2)]; })))); }
function hTableCard() { return card('Typical heat transfer coefficients', 'h in W/(m²·K)', table(['Situation', 'h (W/m²K)'], [['Air, natural convection', '3–10'], ['Air, natural + radiation (room)', '8–12'], ['Air, fan or wind', '10–100'], ['Air jet impingement', '50–300'], ['Oil, forced', '50–1500'], ['Water, natural', '100–1000'], ['Water, forced in pipes', '1000–10000'], ['Boiling water', '2500–35000'], ['Condensing steam', '5000–100000']])); }
function steamTableCard() { return card('Saturated steam', 'by pressure', table(['bar abs', 'bar g', 'T sat (°C)', 'hf (kJ/kg)', 'hfg (kJ/kg)', 'vg (m³/kg)'], STEAM.map(r => [r[0], fmt(r[0] - 1.013, 1), r[1], r[2], r[3], r[4]]))); }

// ---------- assemble ----------
$('#view-cond').replaceChildren(grid(col(wallCard()), col(touchCard())));
$('#view-conv').replaceChildren(grid(col(convCard(), finCard()), col(sinkCard())));
$('#view-hx').replaceChildren(grid(col(hxCard()), col(uCard(), hxTypesCard())));
$('#view-thermo').replaceChildren(grid(col(gasCard(), compCard()), col(cycleCard(), hpCard())));
$('#view-psy').replaceChildren(grid(col(humidCard(), coolCard()), col(steamCard())));
$('#view-trans').replaceChildren(grid(col(transCard()), col(powerCard(), shockCard())));
window.CMS.heat = { wallCalc, convH, hxEps, hxCalc, gasProc, cycCalc, transCalc, dewOf, wOf, steamAt, sinkCalc, props, refCards: () => [matTableCard(), fluidTableCard(), hTableCard(), steamTableCard()] };
})();
