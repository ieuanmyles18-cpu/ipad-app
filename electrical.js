/* Electrical mode: basics (Ohm's law, resistor networks, dividers, E-series, RC/RL), resistive heating elements,
   wire and cable sizing (current rating, voltage drop, AWG, fusing, PCB traces) and AC power.
   Formulas are standard; material and cable data are typical or as cited, so check the current standard
   and supplier data before design use. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const $ = (s, r = document) => r.querySelector(s);
const opt = (v, t, sel) => el('option', { value: v, text: t, selected: sel ? true : null });
const tile = (k, v, unit, d, cls) => el('div', { class: 'tile' + (cls ? ' ' + cls : '') }, el('div', { class: 'k', text: k }), el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null), d ? el('div', { class: 'd', text: d }) : null);
const field = (label, control, hint) => el('label', { class: 'field' }, label, control, hint ? el('span', { class: 'hint', text: hint }) : null);
const card = (title, hint, ...kids) => el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: title }), hint ? el('span', { class: 'hint', text: hint }) : null), ...kids);
const verdict = (txt, kind) => el('p', { class: 'th-verdict' + (kind ? ' ' + kind : ''), text: txt });
const sel = (key, val, opts) => el('select', {}, ...opts.map(([v, t]) => opt(v, t, String(v) === String(val))));

// SI-prefixed number: eng(4700, 'Ω') -> "4.7 kΩ"
const PRE = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
function eng(v, unit = '', dp = 3) {
  if (!Number.isFinite(v)) return '–';
  if (v === 0) return `0 ${unit}`;
  const a = Math.abs(v), [m, p] = PRE.find(([m]) => a >= m * 0.9995) || PRE[PRE.length - 1];
  const x = v / m;
  return `${+x.toPrecision(dp)} ${p}${unit}`;
}
const engParts = (v, unit, dp) => { const s = eng(v, unit, dp).split(' '); return [s[0], s[1] || '']; };
const etile = (k, v, unit, d, dp = 4) => { const [n, u] = engParts(v, unit, dp); return tile(k, n, u, d); };
// parse "4k7", "4.7k", "2M2", "100n", "1e-6", "220"
function parseVal(s) {
  if (typeof s === 'number') return s;
  s = String(s).trim().replace(/[ΩFHVAW\s]/g, '').replace('u', 'µ');
  const m = /^([0-9]*\.?[0-9]+(?:e[-+]?\d+)?)([GMkmµnpR]?)([0-9]*)$/i.exec(s);
  if (!m) return NaN;
  const mult = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, 'µ': 1e-6, n: 1e-9, p: 1e-12, R: 1, r: 1, '': 1 }[m[2]];
  return parseFloat(m[1] + (m[3] ? (m[1].includes('.') ? '' : '.') + m[3] : '')) * mult;
}
const txt = (v, ph, w) => el('input', { type: 'text', inputmode: 'decimal', value: v, placeholder: ph || '', autocomplete: 'off', spellcheck: 'false', style: w ? `width:${w}` : null });
const num = (v, o = {}) => el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: v, ...o });
// bind inputs to a stored state object and a render function
function bindAll(key, st, map, render) {
  for (const [k, node] of Object.entries(map)) node.addEventListener(node.tagName === 'SELECT' ? 'change' : 'input', () => { st[k] = node.value; store.set(key, st); render(); });
}

// =====================================================================
// Basics
// =====================================================================
const E = {
  E6: [10, 15, 22, 33, 47, 68], E12: [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82],
  E24: [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91],
  E96: [100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143, 147, 150, 154, 158, 162, 165, 169, 174, 178, 182, 187, 191, 196, 200, 205, 210, 215, 221, 226, 232, 237, 243, 249, 255, 261, 267, 274, 280, 287, 294, 301, 309, 316, 324, 332, 340, 348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453, 464, 475, 487, 499, 511, 523, 536, 549, 562, 576, 590, 604, 619, 634, 649, 665, 681, 698, 715, 732, 750, 768, 787, 806, 825, 845, 866, 887, 909, 931, 953, 976],
};
const TOL = { E6: '±20%', E12: '±10%', E24: '±5%', E96: '±1%' };
function nearestE(v, series) {
  if (!(v > 0)) return null;
  const base = E[series], dec = base[0] >= 100 ? 100 : 10, p = Math.floor(Math.log10(v / dec));
  let best = null;
  for (const k of [p - 1, p, p + 1]) for (const b of base) { const c = b * 10 ** k; if (!best || Math.abs(Math.log(c / v)) < Math.abs(Math.log(best / v))) best = c; }
  return +best.toPrecision(3);
}
const COLOURS = [['black', '#111'], ['brown', '#7a4a1f'], ['red', '#d23c3c'], ['orange', '#ef8a2a'], ['yellow', '#ecd42b'], ['green', '#2f9e44'], ['blue', '#2f6fd6'], ['violet', '#8e4ad6'], ['grey', '#8a8a8a'], ['white', '#f2f2f2']];
function bands(v, five) {
  const digits = five ? 3 : 2, e = Math.floor(Math.log10(v)) - (digits - 1), m = Math.round(v / 10 ** e);
  const ds = String(m).padStart(digits, '0').slice(0, digits).split('').map(Number);
  const mult = e >= -2 ? (e === -1 ? ['gold', '#c9a227'] : e === -2 ? ['silver', '#c0c0c0'] : COLOURS[e]) : null;
  return mult ? [...ds.map(d => COLOURS[d]), mult] : null;
}
function resistorSvg(bs, tol) {
  const svg = el('div', { class: 'res-bands' });
  if (!bs) { svg.textContent = 'out of colour-code range'; return svg; }
  svg.append(...[...bs, tol].map(([n, c]) => el('span', { title: n, style: `background:${c}` })), el('em', { text: [...bs.map(b => b[0]), tol[0]].join(' · ') }));
  return svg;
}

function basicsView(root) {
  // Ohm's law
  const so = store.get('el.ohm', { known: 'VI', a: '12', b: '0.5' });
  const KNOWN = [['VI', 'Voltage & current', 'V', 'A'], ['VR', 'Voltage & resistance', 'V', 'Ω'], ['VP', 'Voltage & power', 'V', 'W'], ['IR', 'Current & resistance', 'A', 'Ω'], ['IP', 'Current & power', 'A', 'W'], ['RP', 'Resistance & power', 'Ω', 'W']];
  const kSel = sel('known', so.known, KNOWN.map(k => [k[0], k[1]])), aIn = txt(so.a), bIn = txt(so.b), aLab = el('span'), bLab = el('span'), ohmOut = el('div');
  function ohm() {
    const k = KNOWN.find(x => x[0] === kSel.value); aLab.textContent = k[2]; bLab.textContent = k[3];
    const a = parseVal(aIn.value), b = parseVal(bIn.value);
    let V, I, R, P;
    ({ VI: () => { V = a; I = b; }, VR: () => { V = a; R = b; }, VP: () => { V = a; P = b; }, IR: () => { I = a; R = b; }, IP: () => { I = a; P = b; }, RP: () => { R = a; P = b; } })[k[0]]();
    if (V == null) V = I != null && R != null ? I * R : I != null ? P / I : Math.sqrt(P * R);
    if (I == null) I = R != null ? V / R : P / V;
    if (R == null) R = V / I;
    if (P == null) P = V * I;
    ohmOut.replaceChildren(el('div', { class: 'tiles' }, etile('Voltage', V, 'V'), etile('Current', I, 'A'), etile('Resistance', R, 'Ω'), etile('Power', P, 'W')));
  }
  bindAll('el.ohm', so, { known: kSel, a: aIn, b: bIn }, ohm); ohm();

  // series / parallel
  const sp = store.get('el.sp', { list: '100, 220, 470' });
  const listIn = txt(sp.list, 'e.g. 4k7, 10k, 2M2'), spOut = el('div');
  function spCalc() {
    const vals = listIn.value.split(/[,;\s]+/).map(parseVal).filter(v => v > 0);
    if (!vals.length) { spOut.replaceChildren(el('p', { class: 'note', text: 'Enter two or more values.' })); return; }
    const ser = vals.reduce((s, v) => s + v, 0), par = 1 / vals.reduce((s, v) => s + 1 / v, 0);
    spOut.replaceChildren(el('div', { class: 'tiles' }, etile('Series (resistors) / parallel (capacitors)', ser, ''), etile('Parallel (resistors) / series (capacitors)', par, ''),
      tile('Values', String(vals.length), '', vals.map(v => eng(v)).join(' + '))));
  }
  bindAll('el.sp', sp, { list: listIn }, spCalc); spCalc();

  // voltage divider
  const sd = store.get('el.div', { vin: '12', r1: '10k', r2: '4k7', target: '3.3', series: 'E24' });
  const vinIn = txt(sd.vin), r1In = txt(sd.r1), r2In = txt(sd.r2), tgtIn = txt(sd.target), dSer = sel('series', sd.series, Object.keys(E).map(k => [k, `${k} (${TOL[k]})`])), divOut = el('div');
  function div() {
    const vin = parseVal(vinIn.value), r1 = parseVal(r1In.value), r2 = parseVal(r2In.value), tgt = parseVal(tgtIn.value);
    const vout = vin * r2 / (r1 + r2), i = vin / (r1 + r2);
    // design: best E-series pair for the target ratio with R1+R2 near the entered total
    let best = null;
    const ratio = tgt / vin;
    if (ratio > 0 && ratio < 1) {
      const total = r1 + r2 > 0 ? r1 + r2 : 10e3;
      for (const k of [-1, 0, 1]) for (const b of E[dSer.value]) {
        const R2 = b * 10 ** (Math.floor(Math.log10(total * ratio)) - (E[dSer.value][0] >= 100 ? 2 : 1) + k), R1 = nearestE(R2 * (1 - ratio) / ratio, dSer.value);
        const v = vin * R2 / (R1 + R2), err = Math.abs(v - tgt);
        if (!best || err < best.err - 1e-12 || (Math.abs(err - best.err) < 1e-12 && Math.abs(Math.log((R1 + R2) / total)) < Math.abs(Math.log((best.R1 + best.R2) / total)))) best = { R1, R2, v, err };
      }
    }
    divOut.replaceChildren(el('div', { class: 'tiles' }, etile('Vout', vout, 'V'), etile('Divider current', i, 'A'), etile('Power R1 / R2', i * i * r1, 'W', `R2: ${eng(i * i * r2, 'W')}`),
      best ? tile(`Nearest ${dSer.value} pair for ${eng(tgt, 'V')}`, `${eng(best.R1, 'Ω')} / ${eng(best.R2, 'Ω')}`, '', `gives ${eng(best.v, 'V', 4)} (${fmt((best.v / tgt - 1) * 100, 2)}%)`) : null),
      el('p', { class: 'note', text: 'Vout = Vin·R2/(R1 + R2), unloaded. A load on Vout acts in parallel with R2: keep the divider current at least 10× the load current.' }));
  }
  bindAll('el.div', sd, { vin: vinIn, r1: r1In, r2: r2In, target: tgtIn, series: dSer }, div); div();

  // E-series and colour code
  const se = store.get('el.e', { v: '4k8', series: 'E24' });
  const eIn = txt(se.v), eSer = sel('series', se.series, Object.keys(E).map(k => [k, `${k} (${TOL[k]})`])), eOut = el('div');
  function ecalc() {
    const v = parseVal(eIn.value), n = nearestE(v, eSer.value);
    if (!n) { eOut.replaceChildren(); return; }
    const five = eSer.value === 'E96', tol = five ? ['brown', '#7a4a1f'] : eSer.value === 'E24' ? ['gold', '#c9a227'] : eSer.value === 'E12' ? ['silver', '#c0c0c0'] : ['none', 'transparent'];
    eOut.replaceChildren(el('div', { class: 'tiles' }, etile(`Nearest ${eSer.value}`, n, 'Ω', `${fmt((n / v - 1) * 100, 2)}% from ${eng(v, 'Ω')}`)), resistorSvg(bands(n, five), tol));
  }
  bindAll('el.e', se, { v: eIn, series: eSer }, ecalc); ecalc();

  // RC / RL
  const sr = store.get('el.rc', { r: '10k', c: '100n', l: '10m' });
  const rIn = txt(sr.r), cIn = txt(sr.c), lIn = txt(sr.l), rcOut = el('div');
  function rc() {
    const R = parseVal(rIn.value), C = parseVal(cIn.value), L = parseVal(lIn.value);
    const tau = R * C, tl = L / R;
    rcOut.replaceChildren(el('div', { class: 'tiles' }, etile('RC time constant τ', tau, 's', `63% in τ, 99.3% in 5τ = ${eng(5 * tau, 's')}`), etile('RC cut-off fc', 1 / (2 * Math.PI * tau), 'Hz', 'fc = 1/(2πRC), −3 dB'),
      etile('RL time constant', tl, 's', 'τ = L/R'), etile('RL cut-off', R / (2 * Math.PI * L), 'Hz'), etile('LC resonance', 1 / (2 * Math.PI * Math.sqrt(L * C)), 'Hz', 'f = 1/(2π√LC)'),
      etile('Capacitor reactance at 50 Hz', 1 / (2 * Math.PI * 50 * C), 'Ω', `inductor: ${eng(2 * Math.PI * 50 * L, 'Ω')}`)));
  }
  bindAll('el.rc', sr, { r: rIn, c: cIn, l: lIn }, rc); rc();

  root.replaceChildren(el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' },
      card("Ohm's law and power", 'enter any two', el('div', { class: 'tk-controls' }, field('Known values', kSel), field(el('span', {}, 'Value 1 (', aLab, ')'), aIn), field(el('span', {}, 'Value 2 (', bLab, ')'), bIn, 'k, M, m, µ allowed: 4k7, 2M2, 100m')), ohmOut),
      card('Voltage divider', 'R1 on top, R2 to ground', el('div', { class: 'tk-controls' }, field('Vin (V)', vinIn), field('R1 (Ω)', r1In), field('R2 (Ω)', r2In), field('Target Vout (V)', tgtIn), field('Series for design', dSer)), divOut),
      card('RC / RL / LC', '', el('div', { class: 'tk-controls' }, field('R (Ω)', rIn), field('C (F)', cIn, 'e.g. 100n, 4µ7'), field('L (H)', lIn, 'e.g. 10m')), rcOut)),
    el('div', { class: 'tk-col' },
      card('Series and parallel', 'resistors, or capacitors reversed', field('Values', listIn, 'comma separated'), spOut),
      card('Standard values and colour code', 'IEC 60063 E-series', el('div', { class: 'tk-controls' }, field('Value (Ω)', eIn), field('Series', eSer)), eOut))));
}

// =====================================================================
// Heating elements
// =====================================================================
// resistivity ρ20 (µΩ·m), mean temperature coefficient α (1/K, 20 °C to working temperature), max element °C, density g/cm³
const ELEM = [
  { id: 'nicr8020', name: 'NiCr 80/20 (Nichrome, Nikrothal 80)', rho: 1.09, a: 0.00006, tmax: 1200, dens: 8.3, note: 'Resistance rises only about 5% hot. Good for open coils in air and wet or oxidising atmospheres.' },
  { id: 'nicr6015', name: 'NiCr 60/15', rho: 1.11, a: 0.00013, tmax: 1150, dens: 8.2 },
  { id: 'fecral-a1', name: 'FeCrAl (Kanthal A-1 type)', rho: 1.45, a: 0.00004, tmax: 1400, dens: 7.1, note: 'Highest temperature and resistivity; becomes brittle after use at temperature.' },
  { id: 'fecral-d', name: 'FeCrAl (Kanthal D type)', rho: 1.35, a: 0.00006, tmax: 1300, dens: 7.25 },
  { id: 'cuni44', name: 'CuNi44 (Constantan)', rho: 0.49, a: 0.00002, tmax: 600, dens: 8.9, note: 'Near-zero temperature coefficient: low-temperature heaters, shunts and precision resistors.' },
  { id: 'ni', name: 'Nickel (Ni 200/201)', rho: 0.095, a: 0.006, tmax: 600, dens: 8.9, note: 'Large positive coefficient: self-limiting and usable as a sensor; high inrush current.' },
  { id: 'ss304', name: 'Stainless steel 304', rho: 0.72, a: 0.001, tmax: 800, dens: 7.9 },
  { id: 'cu', name: 'Copper', rho: 0.01724, a: 0.00393, tmax: 200, dens: 8.96, note: 'Very low resistivity: long lengths needed; limit set here by typical insulation.' },
  { id: 'w', name: 'Tungsten', rho: 0.056, a: 0.0045, tmax: 1500, dens: 19.3, note: 'Vacuum or inert gas only: oxidises rapidly in air above about 400 °C.' },
  { id: 'cf', name: 'Carbon fibre tow (T300/T700 type)', rho: 16, a: -0.0003, tmax: 180, dens: 1.78, tow: true, note: 'Self-heated carbon fibre tools and cure heaters. Resistivity varies with fibre grade; negative coefficient. Max set by a typical epoxy matrix.' },
];
const FIL_D = 7; // µm, typical carbon filament

// ---- wiring diagram for the heater ----
const FUSES = [1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';
const W = { L: '#a5642a', N: '#3d7fe0', E: '#2f9e44', Ey: '#e3c21f', P: '#d23c3c', M: '#9a9a9a', S: 'var(--text-secondary)' };
const wl = (pts, c, o = {}) => sv('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: c, 'stroke-width': o.w || 2.2, 'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
const wt = (x, y, t, o = {}) => sv('text', { x, y, 'text-anchor': o.a || 'middle', fill: o.c || INK, 'font-size': o.fs || 12, 'font-weight': o.fw || null, text: t });
const dot = (x, y, c) => sv('circle', { cx: x, cy: y, r: 3.2, fill: c });
const term = (x, y) => sv('circle', { cx: x, cy: y, r: 5, fill: 'var(--surface, #1b1d22)', stroke: INK, 'stroke-width': 1.6 });
function zig(x, y1, y2, c) { // vertical resistor zigzag between y1 and y2
  const a = y1 + (y2 - y1) * 0.22, b = y2 - (y2 - y1) * 0.22, n = 8, h = (b - a) / n, pts = [[x, y1], [x, a]];
  for (let i = 0; i < n; i++) pts.push([x + (i % 2 ? -9 : 9), a + h * (i + 0.5)]);
  pts.push([x, b], [x, y2]);
  return wl(pts, c, { w: 2 });
}
function contact(x1, x2, y, c, label, sub) { // normally-open switch contact from x1 to x2 (closed drawn slightly open)
  return [wl([[x1, y], [x1 + 10, y]], c), dot(x1 + 10, y, INK), wl([[x1 + 10, y], [x2 - 12, y - 14]], INK, { w: 2 }), dot(x2 - 10, y, INK), wl([[x2 - 10, y], [x2, y]], c),
    wt((x1 + x2) / 2, y - 22, label, { fw: 600 }), sub ? wt((x1 + x2) / 2, y + 20, sub, { c: DIM, fs: 11 }) : null];
}
function wiringDiagram(o) {
  const svg = sv('svg', { viewBox: '0 0 680 360', role: 'img', 'aria-label': 'Heater wiring diagram' });
  const ac = o.sup === 'ac', cL = ac ? W.L : W.P, cN = ac ? W.N : W.M, yT = 70, yB = 250;
  const k = [];
  // supply terminals
  k.push(wt(28, 30, ac ? `Supply ${fmt(o.V)} V AC` : `Supply ${fmt(o.V)} V DC`, { a: 'start', fw: 600 }));
  k.push(term(40, yT), wt(22, yT + 5, ac ? 'L' : '+', { fw: 700, fs: ac ? 12 : 16 }), term(40, yB), wt(22, yB + 5, ac ? 'N' : '−', { fw: 700, fs: ac ? 12 : 16 }));
  if (ac) k.push(term(40, 310), wt(22, 314, 'E', { fw: 700 }));
  // protective device
  k.push(wl([[45, yT], [90, yT]], cL), sv('rect', { x: 90, y: yT - 9, width: 46, height: 18, rx: 3, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), wl([[86, yT], [140, yT]], INK, { w: 1.4 }),
    wt(113, yT - 18, `${o.fuse} A`, { fw: 600 }), wt(113, yT + 26, o.Ct > 1.5 ? 'fuse / MCB type C' : 'fuse / MCB', { c: DIM, fs: 11 }));
  let x = 140;
  // control
  const ctl = o.ctl;
  if (ctl === 'switch') { k.push(...contact(x, x + 80, yT, cL, 'Switch', ac ? 'double-pole isolator' : '')); x += 80; }
  else if (ctl === 'stat') { k.push(...contact(x, x + 80, yT, cL, 'Thermostat', `set ≤ ${fmt(o.Tset)} °C`)); x += 80; }
  else {
    k.push(wl([[x, yT], [x + 14, yT]], cL), sv('rect', { x: x + 14, y: yT - 18, width: 60, height: 36, rx: 4, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), wt(x + 44, yT + 5, 'SSR', { fw: 700 }),
      wt(x + 44, yT - 26, `≥ ${fmt(Math.ceil(o.I * 2 / 5) * 5)} A`, { fs: 11, c: DIM }), wl([[x + 74, yT], [x + 88, yT]], cL));
    // controller
    const cx = x + 14, cy = 140;
    k.push(sv('rect', { x: cx - 4, y: cy, width: 68, height: 40, rx: 4, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), wt(cx + 30, cy + 17, 'PID', { fw: 700 }), wt(cx + 30, cy + 32, 'controller', { fs: 10, c: DIM }),
      wl([[cx + 20, cy], [cx + 20, yT + 18]], W.S, { w: 1.4, dash: '4 3' }), wt(cx + 24, cy - 12, 'control', { a: 'start', fs: 10, c: DIM }));
    o.tc = [cx + 64, cy + 20];
    x += 88;
  }
  if (o.tco) { k.push(...contact(x, x + 76, yT, cL, 'Cut-out', `trip ≈ ${fmt(o.Ttrip)} °C`)); x += 76; }
  // element bank
  const N = o.N, shown = Math.min(N, 5), x0 = Math.max(x + 100, 430), gap = shown > 1 ? Math.min(52, (640 - x0) / (shown - 1 || 1)) : 0;
  const xs = Array.from({ length: shown }, (_, i) => x0 + i * gap), xEnd = xs[xs.length - 1];
  k.push(wl([[x, yT], [xEnd, yT]], cL), wl([[45, yB], [xEnd, yB]], cN));
  xs.forEach((ex, i) => { k.push(zig(ex, yT, yB, INK)); if (shown > 1) k.push(dot(ex, yT, cL), dot(ex, yB, cN)); });
  if (N > shown) k.push(wt(xEnd + 18, (yT + yB) / 2, `… ${N} total`, { a: 'start', fs: 11, c: DIM }));
  // labels
  const lx = x0 - 30, la = 'start';
  k.push(wt(lx, yT - 38, `${N > 1 ? `${N} × ` : ''}${eng(o.Rel, 'Ω')} hot · ${eng(o.Rcold, 'Ω')} cold`, { a: la, fw: 600 }),
    wt(lx, yT - 22, `${o.label}, ${o.L >= 10 ? fmt(o.L, 1) : fmt(o.L, 2)} m${N > 1 ? ' each' : ''} · ${o.mat}`, { a: la, fs: 11, c: DIM }));
  // current arrow on the live
  k.push(sv('path', { d: `M${x + 18} ${yT - 8} l10 8 l-10 8`, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), wt(x + 24, yT - 16, `${fmt(o.I, o.I < 10 ? 2 : 1)} A`, { fw: 600 }));
  // sheath / tool and earth
  const bw = Math.max(xEnd - x0 + 60, 170), bx = (x0 + xEnd) / 2 - bw / 2;
  k.push(sv('rect', { x: bx, y: yT + 18, width: bw, height: yB - yT - 36, rx: 6, fill: 'none', stroke: DIM, 'stroke-width': 1.2, 'stroke-dasharray': '6 4' }),
    wt(bx - 6, yB - 22, o.sheath, { a: 'end', fs: 10, c: DIM }));
  if (ac) k.push(wl([[45, 310], [bx + bw + 16, 310], [bx + bw + 16, (yT + yB) / 2], [bx + bw, (yT + yB) / 2]], W.E, { w: 2.6 }), wl([[45, 310], [bx + bw + 16, 310], [bx + bw + 16, (yT + yB) / 2], [bx + bw, (yT + yB) / 2]], W.Ey, { w: 2.6, dash: '8 8' }),
    wt(bx + bw + 8, 300, 'earth to metal sheath / tool', { a: 'end', fs: 11, c: DIM }));
  if (o.tc) k.push(wl([o.tc, [bx, o.tc[1]], [bx + 14, o.tc[1]]], W.S, { w: 1.4, dash: '2 3' }), sv('circle', { cx: bx + 16, cy: o.tc[1], r: 3, fill: W.S }), wt(bx - 6, o.tc[1] - 7, 'thermocouple', { a: 'end', fs: 10, c: DIM }));
  // cable note
  k.push(wt(90, yB + 22, `cable ≥ ${o.cable}`, { a: 'start', fs: 11, c: DIM }));
  svg.append(...k.filter(Boolean));
  return svg;
}

function heaterView(root) {
  const s = store.get('el.heat', { mat: 'nicr8020', V: 230, P: 1000, T: 600, shape: 'round', d: 0.5, w: 2, t: 0.2, k: 12, n: 1, area: '', smax: '', sup: 'ac', ctl: 'ssr', tco: true });
  const matSel = sel('mat', s.mat, ELEM.map(m => [m.id, `${m.name} · ${m.rho} µΩ·m`]));
  const V = num(s.V, { min: 0 }), P = num(s.P, { min: 0 }), T = num(s.T), shape = sel('shape', s.shape, [['round', 'Round wire'], ['ribbon', 'Ribbon / strip'], ['tow', 'Carbon fibre tow']]);
  const d = num(s.d, { min: 0.01 }), w = num(s.w, { min: 0.01 }), t = num(s.t, { min: 0.005 }), k = sel('k', s.k, [[1, '1K'], [3, '3K'], [6, '6K'], [12, '12K'], [24, '24K'], [50, '50K']]);
  const n = num(s.n, { min: 1, step: 1 }), area = num(s.area, { min: 0, placeholder: 'optional' }), smax = num(s.smax, { min: 0, placeholder: 'optional' });
  const shapeBox = { round: field('Wire Ø (mm)', d), ribbon: el('div', { class: 'tk-controls' }, field('Width (mm)', w), field('Thickness (mm)', t)), tow: field('Tow size', k) };
  const shapeWrap = el('div'), out = el('div'), table = el('div', { class: 'table-wrap' });
  if (!s.sup) Object.assign(s, { sup: 'ac', ctl: 'ssr', tco: true });
  const chips = (k, opts) => el('div', { class: 'chips' }, opts.map(([v, t]) => el('button', { class: 'chip', 'aria-pressed': String(s[k] === v), text: t,
    onclick: e => { s[k] = v; [...e.target.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.target))); store.set('el.heat', s); render(); } })));
  const wireBox = el('div', { class: 'chart-wrap' }), wireNote = el('div');
  function geom(m, sh, dd) { // cross-section mm², perimeter mm
    if (sh === 'ribbon') return { A: +w.value * +t.value, p: 2 * (+w.value + +t.value), label: `${fmt(+w.value)} × ${fmt(+t.value)} mm` };
    if (sh === 'tow') { const fil = +k.value * 1000, A = fil * Math.PI / 4 * (FIL_D / 1000) ** 2; return { A, p: Math.PI * Math.sqrt(4 * A / Math.PI) * 2.5, label: `${k.value}K tow (${fmt(A, 3)} mm² carbon)` }; }
    const D = dd ?? +d.value; return { A: Math.PI / 4 * D * D, p: Math.PI * D, label: `Ø${fmt(D)} mm` };
  }
  function render() {
    shapeWrap.replaceChildren(shapeBox[shape.value]);
    const m = ELEM.find(x => x.id === matSel.value), v = +V.value, p = +P.value, Tw = +T.value, N = Math.max(1, Math.round(+n.value));
    const Rhot = v * v / p, Rel = Rhot * N, Ct = 1 + m.a * (Tw - 20), Rcold = Rel / Ct; // per element
    const I = p / v, g = geom(m, shape.value);
    const rPerM = m.rho / g.A; // Ω/m at 20 °C (µΩ·m / mm² = Ω/m)
    const L = Rcold / rPerM; // m per element
    const surf = p / N / (g.p * L * 1000) * 100; // W/cm²
    const mass = g.A * L * m.dens; // g per element (mm² × m × g/cm³ = g)
    const Pcold = v * v / (Rcold / N);
    const notes = [];
    if (Tw > m.tmax) notes.push(verdict(`${fmt(Tw)} °C is above the typical maximum for ${m.name} (${fmt(m.tmax)} °C).`, 'bad'));
    if (+smax.value && surf > +smax.value) notes.push(verdict(`Surface load ${fmt(surf, 2)} W/cm² is above your limit of ${fmt(+smax.value)} W/cm²: use a larger section (longer element) or lower the power.`, 'bad'));
    if (Math.abs(Ct - 1) > 0.5) notes.push(verdict(`Cold resistance is ${fmt(1 / Ct * 100, 0)}% of hot: switch-on current is ${fmt(Ct, 1)}× the running current (${fmt(I * Ct, 2)} A). Size fuses and switching for it.`, ''));
    if (m.note) notes.push(el('p', { class: 'note', text: m.note }));
    out.replaceChildren(el('div', { class: 'tiles' },
      tile('Current', fmt(I, I < 10 ? 3 : 1), 'A', `${fmt(p)} W at ${fmt(v)} V${N > 1 ? `, ${N} elements in parallel` : ''}`),
      etile(N > 1 ? 'Resistance hot (each)' : 'Resistance hot', Rel, 'Ω', `total ${eng(Rhot, 'Ω')} at ${fmt(Tw)} °C`),
      etile('Resistance cold (20 °C)', Rcold, 'Ω', `hot/cold factor ${fmt(Ct, 3)} · what you measure on the bench`),
      tile('Element length', L >= 10 ? fmt(L, 1) : fmt(L, 3), 'm', `${g.label}${N > 1 ? ' · each element' : ''}`),
      etile('Resistance per metre (cold)', rPerM, 'Ω/m', `hot ${eng(rPerM * Ct, 'Ω/m')}`),
      tile('Surface load', fmt(surf, 2), 'W/cm²', 'power ÷ element surface area'),
      tile('Element mass', fmt(mass * N, mass < 10 ? 2 : 0), 'g', `${fmt(m.dens)} g/cm³`),
      tile('Power at switch-on', fmt(Pcold, 0), 'W', 'cold element at the same voltage'),
      +area.value ? tile('Heated area power density', fmt(p / +area.value / 1e4, 3), 'W/cm²', `${fmt(p / +area.value, 0)} W/m² over ${fmt(+area.value)} m²`) : null), ...notes);
    // diameter table for round wire
    if (shape.value === 'round') {
      const D = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1, 1.2, 1.5, 2, 2.5, 3];
      table.replaceChildren(el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Ø (mm)', 'Ω/m cold', 'Length (m)', 'Surface load (W/cm²)', 'Mass (g)'].map(h => el('th', { text: h })))),
        el('tbody', {}, D.map(dd => { const gg = geom(m, 'round', dd), r = m.rho / gg.A, LL = Rcold / r, sl = p / N / (gg.p * LL * 1000) * 100;
          return el('tr', { class: Math.abs(dd - +d.value) < 1e-9 ? 'hl' : '', onclick: () => { d.value = dd; s.d = dd; store.set('el.heat', s); render(); } },
            [fmt(dd), eng(r, '').trim(), LL >= 10 ? fmt(LL, 1) : fmt(LL, 3), fmt(sl, 2), fmt(gg.A * LL * m.dens * N, 1)].map((c, i) => el('td', { class: i ? 'num' : '', text: c }))); }))));
    } else table.replaceChildren();
    // wiring diagram
    const fuse = FUSES.find(f => f >= I * 1.25) || FUSES[FUSES.length - 1];
    const ci = IZ.C[1].findIndex(z => z >= fuse), cable = ci >= 0 ? `${SIZES[ci]} mm² Cu (method C)` : 'see Wire & cable';
    const ac = s.sup === 'ac';
    wireBox.replaceChildren(wiringDiagram({ sup: s.sup, ctl: s.ctl, tco: s.tco, V: v, I, N, Rel, Rcold, L, Ct, fuse, cable, label: g.label, mat: m.name.split(' (')[0],
      Tset: Tw, Ttrip: Math.min(m.tmax, Tw + 50), sheath: m.tow ? 'tool / laminate' : 'element sheath or tool' }));
    const hv = v > (ac ? 50 : 120);
    wireNote.replaceChildren(...[
      el('div', { class: 'tiles' }, tile('Protective device', String(fuse), 'A', `next size ≥ 1.25 × ${fmt(I, 2)} A (continuous load)`), tile('Supply cable', cable.split(' (')[0], '', `rated for the ${fuse} A device`),
        s.ctl === 'ssr' ? tile('SSR rating', `≥ ${fmt(Math.ceil(I * 2 / 5) * 5)}`, 'A', 'about 2× load current, on a heatsink') : null),
      hv ? verdict(`${fmt(v)} V ${ac ? 'AC' : 'DC'} is above extra-low voltage: earth all exposed metal (sheath, tool, frame), fit RCD protection and have the installation done or checked by a qualified electrician.`, '') : null,
      s.ctl === 'ssr' && !s.tco ? verdict('An SSR usually fails short-circuit. Add an independent over-temperature cut-out that breaks the supply.', 'bad') : null,
      el('p', { class: 'note', text: 'Schematic only. Device ratings are first estimates from the load current; check them against the device data and BS 7671 or your local wiring rules.' })].filter(Boolean));
  }
  bindAll('el.heat', s, { mat: matSel, V, P, T, shape, d, w, t, k, n, area, smax }, render); render();
  root.replaceChildren(el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, card('Resistive heating element', 'from supply voltage and power',
      el('div', { class: 'tk-controls two' }, field('Element material', matSel)),
      el('div', { class: 'tk-controls' }, field('Supply voltage (V)', V), field('Power (W)', P), field('Element temperature (°C)', T, 'working temperature of the wire'),
        field('Section', shape), shapeWrap, field('Elements in parallel', n), field('Heated area (m²)', area, 'blankets, mats, tools'), field('Max surface load (W/cm²)', smax, 'your design limit')),
      out),
      el('div', { class: 'card chart-card drawing' }, el('div', { class: 'card-head' }, el('h2', { text: 'Wiring diagram' }), el('span', { class: 'hint', text: 'schematic' })),
        el('div', { class: 'tk-controls two' }, field('Supply', chips('sup', [['ac', 'AC (L, N, E)'], ['dc', 'DC']])), field('Control', chips('ctl', [['switch', 'Switch'], ['stat', 'Thermostat'], ['ssr', 'SSR + PID']]))),
        el('label', { class: 'toggle' }, (() => { const c = el('input', { type: 'checkbox', checked: s.tco ? true : null }); c.addEventListener('change', () => { s.tco = c.checked; store.set('el.heat', s); render(); }); return c; })(), ' Over-temperature cut-out'),
        wireBox, wireNote)),
    el('div', { class: 'tk-col' }, card('Wire diameter options', 'tap a row to use it', table,
      el('p', { class: 'note', text: 'Same voltage, power and temperature for each diameter. Thicker wire needs more length and runs at a lower surface load (cooler and longer-lived). Typical design surface loads depend strongly on the application (open coil in air, embedded, in a tube or in a silicone mat): use the element supplier\'s guidance.' })),
      card('How it is calculated', '', el('p', { class: 'note', text: 'R_hot = V²/P; R_cold = R_hot / (1 + α·(T − 20)); length = R_cold·A/ρ20; surface load = P / (perimeter × length). Resistivity and mean temperature coefficients are typical handbook values for each alloy (real NiCr and FeCrAl curves are not linear): check the supplier\'s resistance-temperature factor table for accurate cold resistance. Carbon tow area assumes 7 µm filaments; tow surface area is approximate.' })))));
}

// =====================================================================
// Wire and cable
// =====================================================================
const SIZES = [1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120];
// Current-carrying capacity (A), single-core PVC 70 °C copper, 30 °C ambient, BS 7671 Table 4D1A
// [method][phases]: A = enclosed in conduit in an insulated wall, B = conduit/trunking on a wall, C = clipped direct
const IZ = {
  A: { 1: [11, 14.5, 20, 26, 34, 46, 61, 80, 99, 119, 151, 182, 210], 3: [10.5, 13.5, 18, 24, 31, 42, 56, 73, 89, 108, 136, 164, 188] },
  B: { 1: [13.5, 17.5, 24, 32, 41, 57, 76, 101, 125, 151, 192, 232, 269], 3: [12, 15.5, 21, 28, 36, 50, 68, 89, 110, 134, 171, 207, 239] },
  C: { 1: [15.5, 20, 27, 37, 47, 65, 87, 114, 141, 182, 234, 284, 330], 3: [14, 18, 25, 33, 43, 59, 79, 104, 129, 167, 214, 261, 303] },
};
const COND = { cu: { name: 'Copper', rho: 0.017241, a: 0.00393, melt: 1083 }, al: { name: 'Aluminium', rho: 0.02826, a: 0.00403, melt: 660 } };
const awgD = n => 0.127 * 92 ** ((36 - n) / 39); // mm
const AWG = [['0000', -3], ['000', -2], ['00', -1], ['0', 0], ...Array.from({ length: 40 }, (_, i) => [String(i + 1), i + 1])];
function onderdonk(Amm2, t, Ta = 25, Tm = 1083) { // fusing current, A (copper, Onderdonk), area in mm²
  const cmil = Amm2 * 1973.525;
  return cmil * Math.sqrt(Math.log10(1 + (Tm - Ta) / (234 + Ta)) / (33 * t)) / 1;
}

function cableView(root) {
  // --- cable sizing ---
  const s = store.get('el.cable', { by: 'I', I: 20, P: 4, V: 230, pf: 0.95, ph: '1', len: 25, vd: 5, method: 'C', ca: 1, cg: 1, In: '' });
  const by = sel('by', s.by, [['I', 'Load current'], ['P', 'Load power (kW)']]), I = num(s.I, { min: 0 }), P = num(s.P, { min: 0 }), Vs = num(s.V, { min: 1 }), pf = num(s.pf, { min: 0.1, max: 1 });
  const ph = sel('ph', s.ph, [['dc', 'DC (2-wire)'], ['1', 'Single-phase AC'], ['3', 'Three-phase AC']]), len = num(s.len, { min: 0 }), vd = num(s.vd, { min: 0.1 });
  const method = sel('method', s.method, [['A', 'A: in conduit in an insulated wall'], ['B', 'B: in conduit or trunking on a wall'], ['C', 'C: clipped direct']]), ca = num(s.ca, { min: 0.1, max: 1.5 }), cg = num(s.cg, { min: 0.1, max: 1 }), In = num(s.In, { min: 0, placeholder: '= load current' });
  const loadBox = el('div', { class: 'tk-controls' }), out = el('div'), table = el('div', { class: 'table-wrap' });
  function sizing() {
    loadBox.replaceChildren(by.value === 'I' ? field('Load current Ib (A)', I) : field('Load power (kW)', P), field(ph.value === '3' ? 'Line voltage (V)' : 'Voltage (V)', Vs), ph.value === 'dc' ? null : field('Power factor', pf));
    const V = +Vs.value, phases = ph.value, k3 = phases === '3' ? Math.sqrt(3) : 1, PF = phases === 'dc' ? 1 : +pf.value;
    const Ib = by.value === 'I' ? +I.value : +P.value * 1000 / (k3 * V * PF);
    const inom = +In.value || Ib, factor = +ca.value * +cg.value, needIz = inom / factor;
    const col = IZ[method.value][phases === '3' ? 3 : 1];
    const R70 = A => COND.cu.rho * (1 + COND.cu.a * 50) / A; // Ω/m at 70 °C
    const vdrop = A => (phases === '3' ? Math.sqrt(3) : 2) * R70(A) * Ib * +len.value * (phases === 'dc' ? 1 : PF); // V (resistive part)
    const vmax = V * +vd.value / 100;
    const iC = col.findIndex(z => z >= needIz), iV = SIZES.findIndex(A => vdrop(A) <= vmax), iR = Math.max(iC, iV);
    const pick = iR >= 0 && iC >= 0 && iV >= 0 ? SIZES[iR] : null;
    const tiles = [tile('Design current Ib', fmt(Ib, 1), 'A', by.value === 'P' ? `${fmt(+P.value)} kW, ${phases === '3' ? '√3·' : ''}V·PF` : ''),
      tile('Required Iz (tabulated)', fmt(needIz, 1), 'A', `In ${fmt(inom, 1)} A ÷ (Ca ${fmt(+ca.value, 2)} × Cg ${fmt(+cg.value, 2)})`),
      tile('Smallest by current', iC >= 0 ? `${SIZES[iC]}` : '>120', 'mm²', iC >= 0 ? `Iz ${col[iC]} A, method ${method.value}` : 'beyond this table'),
      tile('Smallest by voltage drop', iV >= 0 ? `${SIZES[iV]}` : '>120', 'mm²', `≤ ${fmt(+vd.value)}% = ${fmt(vmax, 2)} V over ${fmt(+len.value)} m`)];
    if (pick) tiles.push(tile('Recommended size', String(pick), 'mm²', `drop ${fmt(vdrop(pick), 2)} V (${fmt(vdrop(pick) / V * 100, 2)}%) · loss ${fmt((phases === '3' ? 3 : 2) * Ib * Ib * R70(pick) * +len.value, 0)} W`));
    out.replaceChildren(el('div', { class: 'tiles' }, ...tiles),
      pick ? verdict(`Use ${pick} mm² copper (method ${method.value}), protective device In ≤ Iz × Ca × Cg = ${fmt(col[iR] * factor, 1)} A.`, 'good') : verdict('Beyond 120 mm² in this table: use parallel cables or check the full standard.', 'bad'));
    table.replaceChildren(el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Size (mm²)', `Iz method ${method.value} (A)`, 'Derated Iz (A)', 'mV/A/m', 'Drop (V)', 'Drop (%)'].map(h => el('th', { text: h })))),
      el('tbody', {}, SIZES.map((A, i) => { const dv = vdrop(A), mvam = (phases === '3' ? Math.sqrt(3) : 2) * R70(A) * 1000;
        return el('tr', { class: A === pick ? 'hl' : '' }, [String(A), fmt(col[i]), fmt(col[i] * factor, 1), fmt(mvam, mvam < 10 ? 2 : 1), fmt(dv, 2), fmt(dv / V * 100, 2)].map((c, j) => el('td', { class: (j ? 'num' : '') + ((j === 2 && col[i] * factor < inom) || (j >= 4 && dv > vmax) ? ' warn' : ''), text: c }))); }))));
  }
  bindAll('el.cable', s, { by, I, P, V: Vs, pf, ph, len, vd, method, ca, cg, In }, sizing); sizing();

  // --- wire gauge ---
  const sw = store.get('el.awg', { mode: 'awg', awg: '18', mm2: 1, dia: 1, mat: 'cu', T: 20, len: 1, I: 5 });
  const wMode = sel('mode', sw.mode, [['awg', 'AWG'], ['mm2', 'Area (mm²)'], ['dia', 'Diameter (mm)']]), awgSel = sel('awg', sw.awg, AWG.map(([n]) => [n, `AWG ${n}`]));
  const mm2 = num(sw.mm2, { min: 0.001 }), dia = num(sw.dia, { min: 0.01 }), wMat = sel('mat', sw.mat, [['cu', 'Copper'], ['al', 'Aluminium']]), wT = num(sw.T), wLen = num(sw.len, { min: 0 }), wI = num(sw.I, { min: 0 });
  const wIn = el('div'), wOut = el('div');
  function gauge() {
    wIn.replaceChildren(wMode.value === 'awg' ? field('Gauge', awgSel) : wMode.value === 'mm2' ? field('Area (mm²)', mm2) : field('Diameter (mm)', dia));
    const c = COND[wMat.value];
    const D = wMode.value === 'awg' ? awgD(AWG.find(a => a[0] === awgSel.value)[1]) : wMode.value === 'mm2' ? Math.sqrt(4 * +mm2.value / Math.PI) : +dia.value;
    const A = Math.PI / 4 * D * D, near = AWG.reduce((b, a) => Math.abs(awgD(a[1]) - D) < Math.abs(awgD(b[1]) - D) ? a : b);
    const r20 = c.rho / A, rT = r20 * (1 + c.a * (+wT.value - 20)), Rl = rT * +wLen.value;
    const metric = SIZES.concat([0.5, 0.75]).sort((a, b) => a - b).find(x => x >= A * 0.97);
    wOut.replaceChildren(el('div', { class: 'tiles' },
      tile('Diameter', fmt(D, 3), 'mm', `${fmt(D / 25.4 * 1000, 1)} thou`), tile('Area', fmt(A, 3), 'mm²', `${fmt(A * 1973.5, 0)} circular mils`),
      tile('Nearest AWG', near[0], '', `Ø${fmt(awgD(near[1]), 3)} mm`), tile('Next metric size up', metric ? String(metric) : '–', 'mm²'),
      etile(`Resistance at ${fmt(+wT.value)} °C`, rT, 'Ω/m', `20 °C: ${eng(r20, 'Ω/m')}`), etile(`Run of ${fmt(+wLen.value)} m (one conductor)`, Rl, 'Ω', `drop ${eng(Rl * +wI.value, 'V')}, loss ${eng(Rl * (+wI.value) ** 2, 'W')} at ${fmt(+wI.value)} A`),
      tile('Fusing current, 1 s', fmt(onderdonk(A, 1, 25, c.melt), 0), 'A', 'Onderdonk, copper constants'), tile('Fusing current, 10 s', fmt(onderdonk(A, 10, 25, c.melt), 0), 'A', 'bare conductor melts: not a rating')));
  }
  bindAll('el.awg', sw, { mode: wMode, awg: awgSel, mm2, dia, mat: wMat, T: wT, len: wLen, I: wI }, gauge); gauge();

  // --- PCB trace ---
  const sp = store.get('el.pcb', { I: 2, dT: 10, oz: 1, layer: 'ext', len: 50 });
  const pI = num(sp.I, { min: 0 }), pdT = num(sp.dT, { min: 1 }), pOz = sel('oz', sp.oz, [[0.5, '0.5 oz (17.5 µm)'], [1, '1 oz (35 µm)'], [2, '2 oz (70 µm)'], [3, '3 oz (105 µm)']]), pLayer = sel('layer', sp.layer, [['ext', 'External layer'], ['int', 'Internal layer']]), pLen = num(sp.len, { min: 0 });
  const pOut = el('div');
  function pcb() {
    const k = pLayer.value === 'ext' ? 0.048 : 0.024, Amil = (+pI.value / (k * (+pdT.value) ** 0.44)) ** (1 / 0.725); // mil²
    const tmil = +pOz.value * 1.378, wmil = Amil / tmil, wmm = wmil * 0.0254, tmm = tmil * 0.0254;
    const R = COND.cu.rho * (1 + COND.cu.a * (+pdT.value + 5)) / (wmm * tmm) * +pLen.value / 1000; // Ω at about 25 °C + rise
    pOut.replaceChildren(el('div', { class: 'tiles' }, tile('Minimum trace width', fmt(wmm, 3), 'mm', `${fmt(wmil, 1)} mil`), tile('Cross-section', fmt(Amil, 0), 'mil²', `${fmt(wmm * tmm, 4)} mm²`),
      etile(`Resistance, ${fmt(+pLen.value)} mm`, R, 'Ω'), etile('Voltage drop', R * +pI.value, 'V', `loss ${eng(R * (+pI.value) ** 2, 'W')}`)),
      el('p', { class: 'note', text: 'IPC-2221 chart fit: I = k·ΔT^0.44·A^0.725 (k = 0.048 external, 0.024 internal, A in mil²). Conservative for most boards; IPC-2152 allows narrower traces with planes nearby.' }));
  }
  bindAll('el.pcb', sp, { I: pI, dT: pdT, oz: pOz, layer: pLayer, len: pLen }, pcb); pcb();

  root.replaceChildren(el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, card('Cable sizing', 'current rating and voltage drop',
      el('div', { class: 'tk-controls' }, field('Size from', by), field('Supply', ph)), loadBox,
      el('div', { class: 'tk-controls' }, field('Route length (m)', len, 'one way'), field('Max voltage drop (%)', vd, 'BS 7671: 3% lighting, 5% other'),
        field('Installation method', method), field('Protective device In (A)', In), field('Ambient factor Ca', ca, '1.0 at 30 °C'), field('Grouping factor Cg', cg, '1.0 for one circuit')),
      out, el('div', { style: 'margin-top:10px' }, table),
      el('p', { class: 'note', text: 'Single-core PVC-insulated copper (70 °C), 30 °C ambient, BS 7671 Table 4D1A reference methods A, B and C. Voltage drop from conductor resistance at 70 °C (resistive part only: reactance matters above about 25 mm²). Values entered from the standard\'s table: check against your current edition, and for other cable types (twin and earth, SWA, XLPE) use their own tables.' }))),
    el('div', { class: 'tk-col' },
      card('Wire gauge and resistance', 'AWG, mm², diameter', el('div', { class: 'tk-controls' }, field('Enter by', wMode), wIn, field('Conductor', wMat), field('Temperature (°C)', wT), field('Length (m)', wLen), field('Current (A)', wI)), wOut,
        el('p', { class: 'note', text: 'AWG d = 0.127 × 92^((36 − n)/39) mm. Resistivity 0.01724 (Cu) and 0.02826 (Al) Ω·mm²/m at 20 °C. Fusing current is the Onderdonk estimate for a bare wire to melt, for comparison only.' })),
      card('PCB trace width', 'IPC-2221', el('div', { class: 'tk-controls' }, field('Current (A)', pI), field('Temperature rise (°C)', pdT), field('Copper weight', pOz), field('Layer', pLayer), field('Trace length (mm)', pLen)), pOut))));
}

// =====================================================================
// Power
// =====================================================================
function powerView(root) {
  const s = store.get('el.ac', { ph: '3', V: 400, I: 32, pf: 0.85, f: 50 });
  const ph = sel('ph', s.ph, [['1', 'Single-phase'], ['3', 'Three-phase']]), V = num(s.V, { min: 1 }), I = num(s.I, { min: 0 }), pf = num(s.pf, { min: 0.05, max: 1 });
  const acOut = el('div');
  function ac() {
    const k = ph.value === '3' ? Math.sqrt(3) : 1, S = k * +V.value * +I.value, P = S * +pf.value, Q = Math.sqrt(Math.max(0, S * S - P * P));
    acOut.replaceChildren(el('div', { class: 'tiles' }, etile('Real power P', P, 'W'), etile('Apparent power S', S, 'VA'), etile('Reactive power Q', Q, 'var'),
      tile('Phase angle', fmt(Math.acos(+pf.value) * 180 / Math.PI, 1), '°'), ph.value === '3' ? etile('Phase voltage', +V.value / Math.sqrt(3), 'V', 'star: line ÷ √3') : null));
  }
  bindAll('el.ac', s, { ph, V, I, pf }, ac); ac();

  const sm = store.get('el.motor', { kw: 7.5, V: 400, ph: '3', pf: 0.85, eff: 90, start: 7 });
  const mkw = num(sm.kw, { min: 0 }), mV = num(sm.V, { min: 1 }), mph = sel('ph', sm.ph, [['1', 'Single-phase'], ['3', 'Three-phase']]), mpf = num(sm.pf, { min: 0.1, max: 1 }), meff = num(sm.eff, { min: 10, max: 100 }), mst = num(sm.start, { min: 1 });
  const mOut = el('div');
  function motor() {
    const k = mph.value === '3' ? Math.sqrt(3) : 1, Pin = +mkw.value * 1000 / (+meff.value / 100), I = Pin / (k * +mV.value * +mpf.value);
    mOut.replaceChildren(el('div', { class: 'tiles' }, tile('Full-load current', fmt(I, 1), 'A'), etile('Input power', Pin, 'W', `losses ${eng(Pin - +mkw.value * 1000, 'W')}`),
      tile('Direct-on-line start', fmt(I * +mst.value, 0), 'A', `${fmt(+mst.value)}× FLC`), tile('Star-delta start', fmt(I * +mst.value / 3, 0), 'A', 'about ⅓ of DOL'),
      etile('Torque at 1,450 rpm', +mkw.value * 1000 / (1450 * 2 * Math.PI / 60), 'N·m', '4-pole 50 Hz, T = P/ω')),
      el('p', { class: 'note', text: 'Use the motor nameplate current where you have it; this estimate needs a realistic power factor and efficiency for the motor size.' }));
  }
  bindAll('el.motor', sm, { kw: mkw, V: mV, ph: mph, pf: mpf, eff: meff, start: mst }, motor); motor();

  const sc = store.get('el.pfc', { kw: 50, pf1: 0.75, pf2: 0.95, V: 400, f: 50 });
  const ckw = num(sc.kw, { min: 0 }), c1 = num(sc.pf1, { min: 0.1, max: 1 }), c2 = num(sc.pf2, { min: 0.1, max: 1 }), cV = num(sc.V, { min: 1 }), cf = num(sc.f, { min: 1 });
  const cOut = el('div');
  function pfc() {
    const P = +ckw.value * 1000, Q = P * (Math.tan(Math.acos(+c1.value)) - Math.tan(Math.acos(+c2.value)));
    const w = 2 * Math.PI * +cf.value, Cdelta = Q / 3 / (w * (+cV.value) ** 2), Cstar = Q / (w * (+cV.value) ** 2);
    cOut.replaceChildren(el('div', { class: 'tiles' }, etile('Capacitor bank', Q, 'var'), etile('Per phase, delta', Cdelta, 'F', `at ${fmt(+cV.value)} V line`), etile('Total, star', Cstar, 'F', 'three capacitors of this each'),
      tile('Current reduction', fmt((1 - +c1.value / +c2.value) * 100, 0), '%', `S from ${eng(P / +c1.value, 'VA')} to ${eng(P / +c2.value, 'VA')}`)));
  }
  bindAll('el.pfc', sc, { kw: ckw, pf1: c1, pf2: c2, V: cV, f: cf }, pfc); pfc();

  const se = store.get('el.energy', { kw: 12, h: 8, duty: 60, cost: 0.25, days: 1 });
  const ekw = num(se.kw, { min: 0 }), eh = num(se.h, { min: 0 }), ed = num(se.duty, { min: 0, max: 100 }), ec = num(se.cost, { min: 0 }), edays = num(se.days, { min: 1 });
  const eOut = el('div');
  function energy() {
    const kwh = +ekw.value * +eh.value * +ed.value / 100 * +edays.value;
    eOut.replaceChildren(el('div', { class: 'tiles' }, tile('Energy', fmt(kwh, kwh < 10 ? 2 : 0), 'kWh'), tile('Cost', fmt(kwh * +ec.value, 2), '', `at ${fmt(+ec.value, 3)} per kWh`),
      tile('Average power', fmt(+ekw.value * +ed.value / 100, 2), 'kW', `${fmt(+ed.value)}% duty`)),
      el('p', { class: 'note', text: 'For ovens, presses and heater blankets, duty is the share of the time the heaters are on once at temperature; the heat-up ramp runs at close to 100%.' }));
  }
  bindAll('el.energy', se, { kw: ekw, h: eh, duty: ed, cost: ec, days: edays }, energy); energy();

  root.replaceChildren(el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' },
      card('AC power', 'P, S, Q from current', el('div', { class: 'tk-controls' }, field('System', ph), field(ph.value === '3' ? 'Line voltage (V)' : 'Voltage (V)', V), field('Current (A)', I), field('Power factor', pf)), acOut),
      card('Motor current', 'from shaft power', el('div', { class: 'tk-controls' }, field('Rated output (kW)', mkw), field('Voltage (V)', mV), field('Supply', mph), field('Power factor', mpf), field('Efficiency (%)', meff), field('Starting current (× FLC)', mst, 'DOL typically 6–8')), mOut)),
    el('div', { class: 'tk-col' },
      card('Power factor correction', 'capacitor sizing', el('div', { class: 'tk-controls' }, field('Load (kW)', ckw), field('Present PF', c1), field('Target PF', c2), field('Line voltage (V)', cV), field('Frequency (Hz)', cf)), cOut),
      card('Energy and running cost', '', el('div', { class: 'tk-controls' }, field('Rated power (kW)', ekw), field('Hours per day', eh), field('Duty (%)', ed), field('Days', edays), field('Tariff (per kWh)', ec)), eOut))));
}

basicsView($('#view-ebasics'));
heaterView($('#view-heaters'));
cableView($('#view-cables'));
powerView($('#view-power'));
})();
