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
const ii = (...a) => window.CMS.ui.ii(...a); // ⓘ marker: what this part is for
const field = window.CMS.ui.field; // shared: keeps one label per control so redraws never move the box being typed in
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
// a wire; coloured conductors that carry current (not earth, not control or dashed links) show it moving along them
const NOFLOW = new Set([INK, DIM, W.E, W.Ey, W.S]);
const wl = (pts, c, o = {}) => { const line = sv('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: c, 'stroke-width': o.w || 2.2, 'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  if (o.dash || NOFLOW.has(c) || (o.w || 2.2) < 2 || o.still) return line;
  return [line, ...window.CMS.mo.dash(`M${pts.map(p => p.join(' ')).join(' L')}`, { speed: 22, w: 1.1, op: 0.55, c: '#fff6d8', da: '3 15' })]; };
// labels with a halo are drawn after the wires, so a wire passing behind one breaks neatly instead of crossing the text
const onTop = k => { const f = k.flat(9).filter(Boolean), up = e => e.matches?.('text.halo') || e.classList?.contains('ifo'); return [...f.filter(e => !up(e)), ...f.filter(up)]; };
const wt = (x, y, t, o = {}) => sv('text', { x, y, class: 'halo', 'text-anchor': o.a || 'middle', fill: o.c || INK, 'font-size': o.fs || 12, 'font-weight': o.fw || null, text: t });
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
  k.push(ii(113, yT + 44, 'fuse'));
  if (ctl === 'switch') { k.push(...contact(x, x + 80, yT, cL, 'Switch', ac ? 'double-pole isolator' : ''), ii(x + 40, yT + 44, 'isolator')); x += 80; }
  else if (ctl === 'stat') { k.push(...contact(x, x + 80, yT, cL, 'Thermostat', `set ≤ ${fmt(o.Tset)} °C`), ii(x + 40, yT + 44, 'thermostat')); x += 80; }
  else {
    k.push(wl([[x, yT], [x + 14, yT]], cL), sv('rect', { x: x + 14, y: yT - 18, width: 60, height: 36, rx: 4, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), wt(x + 44, yT + 5, 'SSR', { fw: 700 }),
      wt(x + 44, yT - 26, `≥ ${fmt(Math.ceil(o.I * 2 / 5) * 5)} A`, { fs: 11, c: DIM }), wl([[x + 74, yT], [x + 88, yT]], cL));
    // controller
    const cx = x + 14, cy = 140;
    k.push(sv('rect', { x: cx - 4, y: cy, width: 68, height: 40, rx: 4, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), wt(cx + 30, cy + 17, 'PID', { fw: 700 }), wt(cx + 30, cy + 32, 'controller', { fs: 10, c: DIM }),
      wl([[cx + 20, cy], [cx + 20, yT + 18]], W.S, { w: 1.4, dash: '4 3' }), wt(cx + 24, cy - 12, 'control', { a: 'start', fs: 10, c: DIM }), ii(x + 82, yT - 18, 'ssr'), ii(cx + 30, cy + 54, 'pid'));
    o.tc = [cx + 64, cy + 20];
    x += 88;
  }
  if (o.tco) { k.push(...contact(x, x + 76, yT, cL, 'Cut-out', `trip ≈ ${fmt(o.Ttrip)} °C`), ii(x + 38, yT + 44, 'cutout')); x += 76; }
  // element bank
  const N = o.N, shown = Math.min(N, 5), x0 = Math.max(x + 100, 430), gap = shown > 1 ? Math.min(52, (640 - x0) / (shown - 1 || 1)) : 0;
  const xs = Array.from({ length: shown }, (_, i) => x0 + i * gap), xEnd = xs[xs.length - 1];
  k.push(wl([[x, yT], [xEnd, yT]], cL), wl([[45, yB], [xEnd, yB]], cN));
  xs.forEach((ex, i) => { k.push(zig(ex, yT, yB, INK)); if (shown > 1) k.push(dot(ex, yT, cL), dot(ex, yB, cN)); });
  if (N > shown) k.push(wt(xEnd + 18, (yT + yB) / 2, `… ${N} total`, { a: 'start', fs: 11, c: DIM }));
  k.push(ii(xs[0] + 18, (yT + yB) / 2 - 30, 'element'));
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
  if (o.tc) k.push(wl([o.tc, [bx, o.tc[1]], [bx + 14, o.tc[1]]], W.S, { w: 1.4, dash: '2 3' }), sv('circle', { cx: bx + 16, cy: o.tc[1], r: 3, fill: W.S }), wt(bx - 6, o.tc[1] - 7, 'thermocouple', { a: 'end', fs: 10, c: DIM }), ii(bx - 6, o.tc[1] + 14, 'tc'));
  if (ac) k.push(ii(70, 310, 'earth'));
  // cable note
  k.push(wt(90, yB + 22, `cable ≥ ${o.cable}`, { a: 'start', fs: 11, c: DIM }));
  svg.append(...k.flat(9).filter(Boolean));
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

// =====================================================================
// Sensors & DC: thermocouples, RTDs, battery packs
// =====================================================================
// EMF (mV) at 100 °C steps, reference junction 0 °C (from NIST ITS-90 tables)
const TC = {
  K: { col: ['green', 'white'], ansi: ['yellow', 'red'], pts: [[-200, -5.891], [-100, -3.554], [0, 0], [100, 4.096], [200, 8.138], [300, 12.209], [400, 16.397], [500, 20.644], [600, 24.905], [700, 29.129], [800, 33.275], [900, 37.326], [1000, 41.276], [1100, 45.119], [1200, 48.838], [1300, 52.410]] },
  J: { col: ['black', 'white'], ansi: ['white', 'red'], pts: [[-200, -7.890], [-100, -4.633], [0, 0], [100, 5.269], [200, 10.779], [300, 16.327], [400, 21.848], [500, 27.393], [600, 33.102], [700, 39.132], [800, 45.494], [900, 51.877], [1000, 57.953], [1100, 63.792], [1200, 69.553]] },
  T: { col: ['brown', 'white'], ansi: ['blue', 'red'], pts: [[-200, -5.603], [-100, -3.379], [0, 0], [100, 4.279], [200, 9.288], [300, 14.862], [400, 20.872]] },
  N: { col: ['pink', 'white'], ansi: ['orange', 'red'], pts: [[-200, -3.990], [-100, -2.407], [0, 0], [100, 2.774], [200, 5.913], [300, 9.341], [400, 12.974], [500, 16.748], [600, 20.613], [700, 24.527], [800, 28.455], [900, 32.371], [1000, 36.256], [1100, 40.087], [1200, 43.846], [1300, 47.513]] },
  E: { col: ['violet', 'white'], ansi: ['purple', 'red'], pts: [[-200, -8.825], [-100, -5.237], [0, 0], [100, 6.319], [200, 13.421], [300, 21.036], [400, 28.946], [500, 36.999], [600, 45.093], [700, 53.112], [800, 61.017], [900, 68.787], [1000, 76.373]] },
};
const CSS_COL = { green: '#2f9e44', white: '#eee', black: '#111', brown: '#7a4a1f', pink: '#f08ab8', violet: '#8e4ad6', purple: '#8e4ad6', yellow: '#ecd42b', red: '#d23c3c', blue: '#2f6fd6', orange: '#ef8a2a' };
function mono(pts) { // monotone cubic (Fritsch–Carlson) through pts
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (d[i - 1] + d[i]) / ((2 * d[i] + d[i - 1]) / d[i - 1] + (d[i] + 2 * d[i - 1]) / d[i]);
  return t => {
    let i = Math.max(0, Math.min(n - 2, x.findIndex((xx, j) => j < n - 1 && t <= x[j + 1])));
    if (i < 0) i = n - 2;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
const invert = (f, lo, hi, v) => { for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (f(mid) < v) lo = mid; else hi = mid; } return (lo + hi) / 2; };
const CVD = { A: 3.9083e-3, B: -5.775e-7, C: -4.183e-12 };
const rtdR = (t, R0) => t >= 0 ? R0 * (1 + CVD.A * t + CVD.B * t * t) : R0 * (1 + CVD.A * t + CVD.B * t * t + CVD.C * (t - 100) * t ** 3);

// ---------- PID tuning suggestion (first-order-plus-dead-time model) ----------
function pidCard() {
  const U = window.CMS.ui;
  const s = U.state('el.pid', { src: 'heater', K: 1.15, tau: 960, L: 60, P: 1440, m: 12, cp: 1000, hold: 1250, dT: 100, Ls: 60, rule: 'simc', tc: 1, Ta: 20, SP: 120 });
  const I = { K: U.num(s.K, { min: 0.0001 }), tau: U.num(s.tau, { min: 0.1 }), L: U.num(s.L, { min: 0.1 }), P: U.num(s.P, { min: 1 }), m: U.num(s.m, { min: 0.01 }), cp: U.num(s.cp, { min: 1 }), hold: U.num(s.hold, { min: 0.1 }), dT: U.num(s.dT, { min: 1 }), Ls: U.num(s.Ls, { min: 0.1 }),
    tc: U.num(s.tc, { min: 0.2, max: 5 }), Ta: U.num(s.Ta), SP: U.num(s.SP) };
  const srcChips = U.chips(s, 'src', [['heater', 'From heater and tool'], ['step', 'From a step test']], () => { store.set('el.pid', s); render(); });
  const ruleChips = U.chips(s, 'rule', [['simc', 'SIMC (smooth, recommended)'], ['zn', 'Ziegler–Nichols (fast)'], ['cc', 'Cohen–Coon']], () => { store.set('el.pid', s); render(); });
  const inBox = el('div'), out = el('div'), ch = U.chartBox(), leg = el('div');
  function render() {
    let K, tau, L;
    if (s.src === 'heater') { const UA = s.hold / s.dT; K = s.P / 100 / UA; tau = s.m * s.cp / UA; L = s.Ls; }
    else { K = s.K; tau = s.tau; L = s.L; }
    inBox.replaceChildren(s.src === 'heater'
      ? U.controls(field('Heater power (W)', I.P), field('Thermal mass (kg)', I.m, 'tool + heated part'), field('Specific heat (J/kg·K)', I.cp, 'CFRP 1000, steel 460, Al 900'), field('Hold power (W)', I.hold, 'power to stay hot'), field('at a rise of (°C)', I.dT), field('Dead time (s)', I.Ls, 'heater → sensor delay, 20–120 s typical'))
      : U.controls(field('Process gain K (°C per % output)', I.K, 'final rise ÷ output step'), field('Time constant τ (s)', I.tau, 'time to 63% of the rise, after the dead time'), field('Dead time L (s)', I.L, 'from the output step to the first movement')));
    let Kp, Ti, Td = 0, name;
    if (s.rule === 'simc') { const tc = s.tc * L; Kp = tau / (K * (tc + L)); Ti = Math.min(tau, 4 * (tc + L)); Td = 0; name = 'PI (SIMC, τc = ' + fmt(s.tc, 1) + ' × L)'; }
    else if (s.rule === 'zn') { Kp = 1.2 * tau / (K * L); Ti = 2 * L; Td = 0.5 * L; name = 'PID (Ziegler–Nichols reaction curve)'; }
    else { const r = L / tau; Kp = (1 / K) * (tau / L) * (4 / 3 + r / 4); Ti = L * (32 + 6 * r) / (13 + 8 * r); Td = L * 4 / (11 + 2 * r); name = 'PID (Cohen–Coon)'; }
    // simulate: FOPDT plant, PID with output 0–100 %, anti-windup by clamping, start at ambient
    const dt = Math.max(0.2, (tau + L) / 600), N = Math.ceil(6 * (tau + L) / dt), delay = Math.round(L / dt), buf = new Array(delay + 1).fill(0);
    let y = 0, iTerm = 0, prevE = s.SP - s.Ta, peak = 0, settle = null; const T = [], O = [];
    for (let k = 0; k <= N; k++) {
      const pv = s.Ta + y, e = s.SP - pv; let d = Td ? (e - prevE) / dt : 0; prevE = e;
      let u = Kp * (e + iTerm / Ti + Td * d); const uc = Math.max(0, Math.min(100, u));
      if (u === uc || Math.sign(e) !== Math.sign(u - uc)) iTerm += e * dt; // integrate only when not saturated the same way
      buf.push(uc); const ud = buf.shift();
      y += (K * ud - y) / tau * dt;
      if (k % 3 === 0) { T.push([k * dt / 60, pv]); O.push([k * dt / 60, uc]); }
      peak = Math.max(peak, pv);
      if (Math.abs(e) > 0.02 * (s.SP - s.Ta)) settle = null; else if (settle == null) settle = k * dt;
    }
    const maxRise = K * 100, reach = maxRise + s.Ta;
    leg.replaceChildren(U.lineChart(ch.svg, [{ pts: T, label: 'Temperature' }, { pts: O.map(([t, u]) => [t, s.Ta + u / 100 * (s.SP - s.Ta)]), label: 'Heater output (start line = 0%, set-point line = 100%)', dash: '4 4', color: 'var(--series-2)' }],
      { xlab: 'Time (min)', ylab: 'Temperature (°C)', unit: '°C', H: 220, hlines: [{ y: s.SP, label: `set point ${s.SP} °C`, color: 'var(--text-secondary)' }] }) || '');
    out.replaceChildren(U.tiles(tile('Proportional gain Kp', fmt(Kp, 2), '%/°C'), tile('Proportional band', fmt(100 / Kp, 1), '°C', 'for controllers set in PB'), tile('Integral time Ti', fmt(Ti, 0), 's', `reset ${fmt(60 / Ti, 3)} repeats/min`), tile('Derivative time Td', fmt(Td, 0), 's', Td ? '' : 'off (PI)'),
      tile('Model', `K ${fmt(K, 2)}`, '°C/%', `τ ${fmt(tau, 0)} s, L ${fmt(L, 0)} s`), tile('Overshoot (simulated)', fmt(Math.max(0, peak - s.SP), 1), '°C', settle ? `settles in ${fmt(settle / 60, 1)} min` : 'not settled'), tile('Max reachable', fmt(reach, 0), '°C', 'at 100% output, steady')),
      reach < s.SP ? U.verdict(`The heater cannot reach ${s.SP} °C: steady state at full power is about ${fmt(reach, 0)} °C. Add power or insulation.`, 'bad') : null,
      U.verdict(name + '. Enter these as starting values, then run an autotune if the controller has one and compare.', ''));
  }
  U.bind('el.pid', s, I, render); render();
  return U.card('PID tuning suggestion', 'heated tool or oven', el('div', { class: 'field', style: 'margin-bottom:8px' }, srcChips), inBox, el('div', { class: 'field', style: 'margin:4px 0 8px' }, 'Tuning rule', ruleChips),
    U.controls(field('Aggressiveness τc/L', I.tc, 'SIMC: 1 = tight, 3 = gentle'), field('Start temperature (°C)', I.Ta), field('Set point (°C)', I.SP)), out, ch.node, leg,
    U.note('The process is modelled as first order plus dead time: gain K, time constant τ, dead time L. From the heater and tool: K = (power/100) ÷ loss coefficient, τ = thermal mass × specific heat ÷ loss coefficient, loss coefficient = hold power ÷ temperature rise. Step test: with the controller in manual, step the output (say 0 → 30%), record the temperature, and read L, τ and K off the curve. Heating-only processes cool slowly, so keep derivative small and avoid overshoot near the resin\'s cure or the tool\'s limit.'));
}

function sensorsView(root) {
  const U = window.CMS.ui;
  // thermocouple
  const s = U.state('el.tc', { type: 'K', dir: 'T', T: 120, mV: 4.9, cj: 20 });
  const type = U.sel(s.type, Object.keys(TC).map(k => [k, `Type ${k}`])), T = U.num(s.T), mV = U.num(s.mV), cj = U.num(s.cj), out = el('div');
  const dirChips = U.chips(s, 'dir', [['T', 'Temperature → mV'], ['mV', 'mV → temperature']], () => { store.set('el.tc', s); tc(); });
  const inBox = el('div');
  function tc() {
    const t = TC[s.type], f = mono(t.pts), lo = t.pts[0][0], hi = t.pts[t.pts.length - 1][0], ecj = f(+s.cj);
    inBox.replaceChildren(s.dir === 'T' ? field('Hot junction (°C)', T) : field('Measured (mV)', mV, 'at the instrument terminals'));
    let rows;
    if (s.dir === 'T') { const e = f(+s.T); rows = [tile('EMF (0 °C reference)', fmt(e, 3), 'mV'), tile('At the terminals', fmt(e - ecj, 3), 'mV', `cold junction at ${s.cj} °C (−${fmt(ecj, 3)} mV)`), tile('Sensitivity', fmt((f(+s.T + 1) - f(+s.T - 1)) / 2 * 1000, 1), 'µV/°C')]; }
    else { const Th = invert(f, lo, hi, +s.mV + ecj); rows = [tile('Hot junction', fmt(Th, 1), '°C', `with ${s.cj} °C cold-junction compensation (+${fmt(ecj, 3)} mV)`), tile('Without compensation', fmt(invert(f, lo, hi, +s.mV), 1), '°C', 'if the instrument assumes 0 °C')]; }
    const sw = c => el('span', { class: 'wire', style: `background:${CSS_COL[c]}`, title: c });
    out.replaceChildren(U.tiles(rows, tile('Range in this table', `${lo} to ${hi}`, '°C')),
      el('div', { class: 'wires' }, el('span', {}, 'IEC 60584-3: ', sw(t.col[0]), ` + ${t.col[0]}, `, sw(t.col[1]), ' − white'), el('span', {}, 'ANSI (US): ', sw(t.ansi[0]), ` + ${t.ansi[0]}, `, sw(t.ansi[1]), ' − red')));
  }
  U.bind('el.tc', s, { type, T, mV, cj }, tc); tc();
  // RTD
  const r = U.state('el.rtd', { R0: 100, dir: 'T', T: 120, R: 146, lead: 0.5, wires: '2' });
  const R0 = U.sel(r.R0, [[100, 'Pt100'], [1000, 'Pt1000']]), rT = U.num(r.T), rR = U.num(r.R, { min: 1 }), lead = U.num(r.lead, { min: 0 }), wires = U.sel(r.wires, [['2', '2-wire'], ['3', '3-wire'], ['4', '4-wire']]), rOut = el('div'), rIn = el('div');
  const rChips = U.chips(r, 'dir', [['T', 'Temperature → Ω'], ['R', 'Ω → temperature']], () => { store.set('el.rtd', r); rtd(); });
  function rtd() {
    const R0v = +r.R0;
    rIn.replaceChildren(r.dir === 'T' ? field('Temperature (°C)', rT) : field('Measured resistance (Ω)', rR));
    const t = r.dir === 'T' ? +r.T : invert(x => rtdR(x, R0v), -200, 850, +r.R), R = rtdR(t, R0v), slope = (rtdR(t + 0.5, R0v) - rtdR(t - 0.5, R0v));
    const leadErr = (r.wires === '2' ? 2 * r.lead : r.wires === '3' ? 0 : 0) / slope;
    rOut.replaceChildren(U.tiles(r.dir === 'T' ? tile('Resistance', fmt(R, 3), 'Ω') : tile('Temperature', fmt(t, 2), '°C'), tile('Sensitivity', fmt(slope, 4), 'Ω/°C'),
      tile('Class A tolerance', `±${fmt(0.15 + 0.002 * Math.abs(t), 2)}`, '°C'), tile('Class B tolerance', `±${fmt(0.3 + 0.005 * Math.abs(t), 2)}`, '°C'),
      tile('Lead-wire error', fmt(leadErr, 2), '°C', r.wires === '2' ? `2 × ${r.lead} Ω read as sensor resistance` : `${r.wires}-wire connection cancels lead resistance`)));
  }
  U.bind('el.rtd', r, { R0, T: rT, R: rR, lead, wires }, rtd); rtd();
  // battery
  const b = U.state('el.batt', { cellV: 3.6, cellAh: 3, S: 4, P: 2, load: 50, dod: 80, eff: 90, crate: 0.5 });
  const B = { cellV: U.num(b.cellV, { min: 0.1 }), cellAh: U.num(b.cellAh, { min: 0.01 }), S: U.num(b.S, { min: 1, step: 1 }), P: U.num(b.P, { min: 1, step: 1 }), load: U.num(b.load, { min: 0 }), dod: U.num(b.dod, { min: 1, max: 100 }), eff: U.num(b.eff, { min: 10, max: 100 }), crate: U.num(b.crate, { min: 0.01 }) };
  const bOut = el('div');
  function batt() {
    const V = b.cellV * b.S, Ah = b.cellAh * b.P, Wh = V * Ah, use = Wh * b.dod / 100 * b.eff / 100, I = b.load / V, rt = use / b.load, Ic = Ah * b.crate;
    bOut.replaceChildren(U.tiles(tile('Pack', `${b.S}S${b.P}P`, '', `${b.S * b.P} cells`), tile('Pack voltage', fmt(V, 1), 'V', 'nominal'), tile('Capacity', fmt(Ah, 2), 'Ah', `${fmt(Wh, 0)} Wh`),
      tile('Runtime', rt >= 1 ? fmt(rt, 1) : fmt(rt * 60, 0), rt >= 1 ? 'h' : 'min', `${fmt(b.load)} W at ${b.dod}% depth, ${b.eff}% efficiency`), tile('Load current', fmt(I, 2), 'A', `${fmt(I / Ah, 2)} C`),
      tile('Charge', fmt(Ic, 2), 'A', `about ${fmt(1 / b.crate * 1.15, 1)} h at ${b.crate} C (CC-CV)`)),
      Wh > 100 ? U.verdict(`${fmt(Wh, 0)} Wh is above 100 Wh: airline and shipping limits apply (UN 38.3, IATA).`, '') : null);
  }
  U.bind('el.batt', b, B, batt); batt();
  root.replaceChildren(el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' },
      U.card('Thermocouple', 'EMF and cold-junction compensation', el('div', { class: 'field', style: 'margin-bottom:8px' }, dirChips), U.controls(field('Type', type), inBox, field('Cold junction (°C)', cj, 'instrument terminal temperature')), out,
        U.note('Interpolated (monotone cubic) from the NIST ITS-90 reference table at 100 °C steps: within about ±0.5 °C. Use the full table or the instrument\'s linearisation for calibration work. Standard-grade tolerance of type K, class 2: ±2.5 °C or ±0.75%.')),
      U.card('Platinum RTD', 'IEC 60751', el('div', { class: 'field', style: 'margin-bottom:8px' }, rChips), U.controls(field('Sensor', R0), rIn, field('Connection', wires), field('Lead resistance per wire (Ω)', lead)), rOut,
        U.note('Callendar–Van Dusen equation with the IEC 60751 coefficients (A = 3.9083e-3, B = −5.775e-7, C = −4.183e-12 below 0 °C).'))),
    el('div', { class: 'tk-col' }, pidCard(), U.card('Battery pack and runtime', 'series / parallel cells',
      U.controls(field('Cell voltage (V)', B.cellV, 'Li-ion 3.6, LiFePO4 3.2, NiMH 1.2'), field('Cell capacity (Ah)', B.cellAh), field('Cells in series', B.S), field('Strings in parallel', B.P), field('Load (W)', B.load), field('Usable depth (%)', B.dod), field('Converter efficiency (%)', B.eff), field('Charge rate (C)', B.crate)), bOut,
      U.note('Runtime from nominal energy; real capacity falls at high discharge rates and low temperature. Fit a BMS with cell balancing and protection for lithium packs.')))));
}

// =====================================================================
// Diagrams: 3-phase heater bank, DOL motor starter, fault loop check
// =====================================================================
const C3 = { L1: '#a5642a', L2: '#cfcfcf', L3: '#8a8a8a' }; // brown, black (drawn light for contrast), grey
function rzig(x1, y1, x2, y2) { // resistor along any line
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux, a = 0.25, b = 0.75, n = 8, pts = [[x1, y1], [x1 + dx * a, y1 + dy * a]];
  for (let i = 0; i < n; i++) { const t = a + (b - a) * (i + 0.5) / n, s = i % 2 ? -8 : 8; pts.push([x1 + dx * t + nx * s, y1 + dy * t + ny * s]); }
  pts.push([x1 + dx * b, y1 + dy * b], [x2, y2]);
  return wl(pts, INK, { w: 2 });
}
function threePhaseCard() {
  const U = window.CMS.ui, s = U.state('el.3ph', { VL: 400, P: 9000, conn: 'star', n: 1 });
  const VL = U.num(s.VL, { min: 1 }), P = U.num(s.P, { min: 1 }), n = U.num(s.n, { min: 1, step: 1 }), out = el('div'), box = el('div', { class: 'chart-wrap' });
  const conn = U.chips(s, 'conn', [['star', 'Star (Y)'], ['delta', 'Delta (Δ)']], () => { store.set('el.3ph', s); draw(); });
  function draw() {
    const star = s.conn === 'star', Ve = star ? s.VL / Math.sqrt(3) : s.VL, N = Math.max(1, Math.round(s.n)), Pe = s.P / 3 / N, R = Ve * Ve / Pe, IL = s.P / (Math.sqrt(3) * s.VL), Ie = Pe / Ve;
    const fuse = FUSES.find(f => f >= IL * 1.25) || FUSES[FUSES.length - 1];
    const svg = sv('svg', { viewBox: '0 0 680 330', role: 'img', 'aria-label': 'Three-phase heater wiring' }), k = [];
    const ys = { L1: 60, L2: 100, L3: 140 }, xA = 500, yA = 60, B = [440, 175], Cc = [560, 175];
    k.push(wt(28, 26, `${s.VL} V three-phase, ${star ? 'star' : 'delta'}`, { a: 'start', fw: 600 }));
    for (const [ph, y] of Object.entries(ys)) {
      k.push(term(40, y), wt(20, y + 4, ph, { fw: 700, fs: 11 }), wl([[45, y], [90, y]], C3[ph]), sv('rect', { x: 90, y: y - 8, width: 40, height: 16, rx: 3, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), wl([[86, y], [134, y]], INK, { w: 1.2 }),
        wl([[130, y], [180, y]], C3[ph]), dot(180, y, INK), wl([[180, y], [214, y - 12]], INK, { w: 2 }), dot(222, y, INK), wl([[222, y], [300, y]], C3[ph]));
    }
    k.push(wt(110, 40, `${fuse} A ×3`, { fs: 11, fw: 600 }), sv('rect', { x: 168, y: 36, width: 66, height: 120, rx: 6, fill: 'none', stroke: DIM, 'stroke-dasharray': '5 4' }), wt(201, 172, 'contactor K1', { fs: 11, c: DIM }),
      wt(201, 186, `AC-1 ≥ ${fmt(Math.ceil(IL * 1.1), 0)} A`, { fs: 10, c: DIM }));
    // routes to the corners: L1 → A, L2 → B, L3 → C (below the bank)
    k.push(wl([[300, 60], [xA, 60]], C3.L1), wl([[300, 100], [410, 100], [410, B[1]], B], C3.L2), wl([[300, 140], [330, 140], [330, 235], [600, 235], [600, Cc[1]], Cc], C3.L3));
    k.push(dot(xA, yA, INK), dot(...B, INK), dot(...Cc, INK));
    if (star) {
      const S = [500, 135];
      k.push(rzig(xA, yA, ...S), rzig(...B, ...S), rzig(...Cc, ...S), dot(...S, INK), wt(S[0] + 10, S[1] + 4, 'star point', { a: 'start', fs: 10, c: DIM }),
        term(40, 270), wt(20, 274, 'N', { fw: 700, fs: 11 }), wl([[45, 270], [640, 270], [640, 135], [S[0] + 60, 135]], W.N, { dash: '6 5' }), wt(560, 262, 'N optional: balanced load', { fs: 10, c: DIM }));
    } else k.push(rzig(xA, yA, ...B), rzig(...B, ...Cc), rzig(...Cc, xA, yA));
    k.push(ii(150, 36, 'fuse'), ii(234, 36, 'contactor'), star ? ii(524, 96, 'element') : ii(536, 112, 'element'), star ? ii(500, 154, 'starpoint') : ii(500, 150, 'delta'), ii(300, 305, 'earth'));
    if (star) k.push(ii(470, 270, 'neutral'));
    k.push(term(40, 305), wt(20, 309, 'E', { fw: 700, fs: 11 }), wl([[45, 305], [660, 305], [660, 205]], W.E, { w: 2.6 }), wl([[45, 305], [660, 305], [660, 205]], W.Ey, { w: 2.6, dash: '8 8' }),
      sv('rect', { x: 395, y: 40, width: 270, height: 165, rx: 6, fill: 'none', stroke: DIM, 'stroke-dasharray': '6 4' }), wt(655, 220, 'earth', { a: 'end', fs: 10, c: DIM }),
      wt(530, 34, `${N > 1 ? `${N} parallel × ` : ''}${eng(R, 'Ω')} per ${N > 1 ? 'element' : 'arm'} · ${fmt(Pe, 0)} W at ${fmt(Ve, 0)} V`, { fs: 11, fw: 600 }));
    svg.append(...onTop(k)); box.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Line current', fmt(IL, 2), 'A'), tile(star ? 'Element voltage' : 'Element voltage (line)', fmt(Ve, 0), 'V', star ? 'VL ÷ √3' : ''), tile('Element resistance', eng(R, '').trim(), 'Ω', `${fmt(Pe, 0)} W each, ${fmt(Ie, 2)} A`),
      tile('Fuses / MCB', String(fuse), 'A', '≥ 1.25 × line current'), tile('If wired the other way', star ? fmt(s.P * 3, 0) : fmt(s.P / 3, 0), 'W', star ? 'delta: 3× power (overload!)' : 'star: ⅓ power')));
  }
  U.bind('el.3ph', s, { VL, P, n }, draw); draw();
  return U.card('Three-phase heater bank', 'star or delta', U.controls(field('Line voltage (V)', VL), field('Total power (W)', P), field('Elements in parallel per arm', n)), el('div', { class: 'field', style: 'margin-bottom:8px' }, conn), box, out);
}
function vContact(x, y, nc, label, o = {}) { // vertical contact from y to y+40
  const k = [wl([[x, y], [x, y + 12]], o.c || INK), dot(x, y + 12, INK), dot(x, y + 32, INK), wl([[x, y + 32], [x, y + 40]], o.c || INK)];
  k.push(nc ? wl([[x, y + 12], [x + 14, y + 34]], INK, { w: 2 }) : wl([[x, y + 12], [x - 13, y + 30]], INK, { w: 2 }));
  if (nc) k.push(wl([[x, y + 32], [x + 16, y + 32]], INK, { w: 1.4 }));
  if (o.mush) k.push(sv('path', { d: `M${x - 30} ${y + 14} a8 8 0 0 1 16 0 z`, fill: '#d23c3c' }), wl([[x - 22, y + 14], [x - 8, y + 22]], DIM, { w: 1.2, dash: '3 2' }));
  if (label) k.push(wt(x + (o.left ? -18 : 22), y + 26, label, { a: o.left ? 'end' : 'start', fs: 11 }));
  return k;
}
function dolCard() {
  const U = window.CMS.ui, s = U.state('el.dol', { kw: 5.5, V: 400, pf: 0.85, eff: 88 });
  const kw = U.num(s.kw, { min: 0.1 }), V = U.num(s.V, { min: 1 }), pf = U.num(s.pf, { min: 0.1, max: 1 }), eff = U.num(s.eff, { min: 10, max: 100 }), out = el('div'), box = el('div', { class: 'chart-wrap' });
  function draw() {
    const FLC = s.kw * 1000 / (s.eff / 100) / (Math.sqrt(3) * s.V * s.pf), fuse = FUSES.find(f => f >= FLC * 1.6) || FUSES[FUSES.length - 1];
    const svg = sv('svg', { viewBox: '0 0 680 400', role: 'img', 'aria-label': 'DOL starter schematic' }), k = [], xs = [70, 100, 130], ph = ['L1', 'L2', 'L3'];
    k.push(wt(30, 22, 'Power circuit', { a: 'start', fw: 600 }), wt(380, 22, 'Control circuit (230 V)', { a: 'start', fw: 600 }));
    xs.forEach((x, i) => {
      const c = C3[ph[i]];
      k.push(wt(x, 42, ph[i], { fs: 11, fw: 700 }), wl([[x, 48], [x, 70]], c), ...vContact(x, 70, false, null, { c }).slice(0, 6), wl([[x, 110], [x, 122]], c),
        sv('rect', { x: x - 7, y: 122, width: 14, height: 28, rx: 2, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), wl([[x, 118], [x, 154]], INK, { w: 1.2 }), wl([[x, 150], [x, 172]], c),
        ...vContact(x, 172, false, null, { c }).slice(0, 6), wl([[x, 212], [x, 232]], c), wl([[x, 262], [x, 296]], c));
    });
    k.push(wl([[60, 85], [140, 85]], DIM, { w: 1, dash: '3 3' }), wt(150, 92, 'Q1 isolator', { a: 'start', fs: 11 }), wt(150, 140, `F1 fuses ${fuse} A aM / MCB D`, { a: 'start', fs: 11 }),
      wl([[60, 190], [140, 190]], DIM, { w: 1, dash: '3 3' }), wt(150, 196, 'K1 main contacts', { a: 'start', fs: 11 }),
      sv('rect', { x: 58, y: 232, width: 84, height: 30, rx: 3, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), wt(100, 251, '⌇ ⌇ ⌇', { fs: 12 }), wt(150, 251, `F2 overload, set ${fmt(FLC, 1)} A`, { a: 'start', fs: 11 }),
      sv('circle', { cx: 100, cy: 324, r: 30, fill: 'none', stroke: INK, 'stroke-width': 2 }), wt(100, 322, 'M', { fw: 700, fs: 15 }), wt(100, 338, '3~', { fs: 11 }), wt(140, 328, `${s.kw} kW, FLC ${fmt(FLC, 1)} A`, { a: 'start', fs: 11 }),
      wl([[100, 354], [100, 380], [60, 380]], W.E, { w: 2.6 }), wl([[100, 354], [100, 380], [60, 380]], W.Ey, { w: 2.6, dash: '6 6' }), wt(54, 384, 'E', { a: 'end', fs: 11, fw: 700 }));
    // control circuit
    const x = 420, xb = 500;
    k.push(wt(x, 42, 'L1 (F3 2 A)', { fs: 11 }), wl([[x, 48], [x, 60]], C3.L1), ...vContact(x, 60, true, 'S0 emergency stop', { mush: true }), ...vContact(x, 100, true, 'S1 stop'),
      wl([[x, 140], [x, 150]], INK), dot(x, 150, INK), ...vContact(x, 150, false, 'S2 start', { left: true }), wl([[x, 150], [xb, 150]], INK), ...vContact(xb, 150, false, 'K1 hold-in'),
      wl([[xb, 190], [x, 190]], INK), dot(x, 190, INK), wl([[x, 190], [x, 205]], INK), ...vContact(x, 205, true, 'F2 overload trip'),
      wl([[x, 245], [x, 262]], INK), sv('rect', { x: x - 18, y: 262, width: 36, height: 26, rx: 2, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), wt(x, 280, 'K1', { fs: 11, fw: 700 }), wt(x + 26, 280, 'contactor coil', { a: 'start', fs: 11 }),
      wl([[x, 288], [x, 320]], W.N), wt(x, 336, 'N', { fs: 11, fw: 700 }));
    k.push(ii(222, 88, 'isolator'), ii(318, 136, 'fuse'), ii(256, 192, 'contactor'), ii(294, 247, 'overload'), ii(130, 296, 'motor3'), ii(80, 380, 'earth'),
      ii(560, 86, 'estop'), ii(498, 126, 'stop'), ii(344, 176, 'start'), ii(592, 176, 'holdin'), ii(548, 231, 'oltrip'), ii(532, 276, 'coil'));
    svg.append(...onTop(k)); box.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Full-load current', fmt(FLC, 1), 'A', 'set the overload here'), tile('Contactor', `AC-3 ≥ ${fmt(Math.ceil(FLC), 0)}`, 'A'), tile('Starting current', `${fmt(FLC * 6, 0)}–${fmt(FLC * 8, 0)}`, 'A', '6–8× FLC direct on line'),
      tile('Short-circuit device', String(fuse), 'A', 'first estimate: check the starter coordination table')),
      U.note('The emergency stop is a latching, positive-break NC contact that drops the contactor; the hold-in contact keeps K1 energised after Start is released, so the motor does not restart by itself after a power cut. Check the required safety category for the machine (ISO 13849): it may need a safety relay and dual-channel stop.'));
  }
  U.bind('el.dol', s, { kw, V, pf, eff }, draw); draw();
  return U.card('Direct-on-line motor starter', 'with emergency stop', U.controls(field('Motor (kW)', kw), field('Line voltage (V)', V), field('Power factor', pf), field('Efficiency (%)', eff)), box, out);
}
function faultCard() {
  const U = window.CMS.ui, s = U.state('el.zs', { U0: 230, Ze: 0.35, A1: 2.5, A2: 1.5, L: 30, type: 'B', In: 20 });
  const I = { U0: U.num(s.U0, { min: 1 }), Ze: U.num(s.Ze, { min: 0 }), A1: U.sel(s.A1, SIZES.map(a => [a, `${a} mm²`])), A2: U.sel(s.A2, SIZES.map(a => [a, `${a} mm²`])), L: U.num(s.L, { min: 0 }), type: U.sel(s.type, [['B', 'Type B (5 × In)'], ['C', 'Type C (10 × In)'], ['D', 'Type D (20 × In)']]), In: U.sel(s.In, FUSES.filter(f => f >= 6 && f <= 63).map(f => [f, `${f} A`])) };
  const out = el('div');
  function calc() {
    const r = COND.cu.rho * 1000, R12 = (r / +s.A1 + r / +s.A2) * s.L / 1000 * 1.2, Zs = +s.Ze + R12, k = { B: 5, C: 10, D: 20 }[s.type], Zmax = 0.95 * s.U0 / (k * +s.In), Ipf = s.U0 / Zs;
    out.replaceChildren(U.tiles(tile('R1 + R2', fmt(R12, 3), 'Ω', `${s.L} m, ×1.20 for 70 °C`), tile('Earth fault loop Zs', fmt(Zs, 3), 'Ω', `Ze ${s.Ze} + R1+R2`), tile(`Max Zs, ${s.type}${s.In}`, fmt(Zmax, 2), 'Ω', '0.4 s disconnection, Cmin 0.95'),
      tile('Prospective fault current', fmt(Ipf, 0), 'A', `needs ${fmt(k * +s.In, 0)} A to trip instantly`), tile('Max length', fmt(Math.max(0, (Zmax - s.Ze) / ((r / +s.A1 + r / +s.A2) / 1000 * 1.2)), 0), 'm', 'for this cable and device')),
      Zs <= Zmax ? U.verdict(`Zs ${fmt(Zs, 3)} Ω ≤ ${fmt(Zmax, 2)} Ω: the device disconnects in time.`, 'good') : U.verdict(`Zs ${fmt(Zs, 3)} Ω > ${fmt(Zmax, 2)} Ω: use a larger CPC, a shorter run, a lower-rated or type B device, or RCD protection.`, 'bad'));
  }
  U.bind('el.zs', s, I, calc); calc();
  return U.card('Earth fault loop check', 'BS 7671 TN systems', U.controls(field('U0 (V)', I.U0), field('Ze (Ω)', I.Ze, 'TN-C-S 0.35, TN-S 0.8 typical max'), field('Line conductor', I.A1), field('Protective conductor (CPC)', I.A2), field('Length (m)', I.L), field('Device', I.type), field('Rating', I.In)), out,
    U.note('Copper conductors, resistance at 20 °C × 1.20 for operating temperature, MCB instantaneous trip current. Measured Zs at the circuit end is the real test.'));
}
// ---- more diagrams ----
const box = (x, y, w, h, o = {}) => sv('rect', { x, y, width: w, height: h, rx: o.rx ?? 3, fill: o.fill || 'none', stroke: o.c || INK, 'stroke-width': o.w || 1.6, 'stroke-dasharray': o.dash || null });
const vfuse = (x, y) => [box(x - 7, y, 14, 26), wl([[x, y - 4], [x, y + 30]], INK, { w: 1.2 })];
const ground = (x, y) => [wl([[x, y], [x, y + 8]], INK), wl([[x - 10, y + 8], [x + 10, y + 8]], INK), wl([[x - 6, y + 12], [x + 6, y + 12]], INK), wl([[x - 2, y + 16], [x + 2, y + 16]], INK)];
const svgBox = (h, label) => sv('svg', { viewBox: `0 0 680 ${h}`, role: 'img', 'aria-label': label });
const flc = (kw, V, pf, eff) => kw * 1000 / (eff / 100) / (Math.sqrt(3) * V * pf);
function supplyStack(xs, k, y0, labels) { // L1-L3 down through isolator, fuses, returns next y
  const ph = ['L1', 'L2', 'L3'];
  xs.forEach((x, i) => { const c = C3[ph[i]]; k.push(wt(x, y0 - 6, ph[i], { fs: 11, fw: 700 }), wl([[x, y0], [x, y0 + 14]], c), ...vContact(x, y0 + 14, false, null, { c }).slice(0, 6), wl([[x, y0 + 54], [x, y0 + 64]], c), ...vfuse(x, y0 + 64), wl([[x, y0 + 90], [x, y0 + 100]], c)); });
  k.push(wl([[xs[0] - 10, y0 + 28], [xs[2] + 10, y0 + 28]], DIM, { w: 1, dash: '3 3' }), wt(xs[2] + 16, y0 + 36, labels[0], { a: 'start', fs: 11 }), wt(xs[2] + 16, y0 + 82, labels[1], { a: 'start', fs: 11 }));
  return y0 + 100;
}
function contactRow(xs, y, cols, label, k) { xs.forEach((x, i) => k.push(...vContact(x, y, false, null, { c: cols[i] }).slice(0, 6))); k.push(wl([[xs[0] - 10, y + 22], [xs[xs.length - 1] + 10, y + 22]], DIM, { w: 1, dash: '3 3' }), wt(xs[xs.length - 1] + 16, y + 26, label, { a: 'start', fs: 11 })); }

function starDeltaCard() {
  const U = window.CMS.ui, s = U.state('el.sd', { kw: 15, V: 400, pf: 0.86, eff: 91 });
  const I = { kw: U.num(s.kw, { min: 0.1 }), V: U.num(s.V, { min: 1 }), pf: U.num(s.pf, { min: 0.1, max: 1 }), eff: U.num(s.eff, { min: 10, max: 100 }) }, out = el('div'), wrap = el('div', { class: 'chart-wrap' });
  function draw() {
    const F = flc(s.kw, s.V, s.pf, s.eff), svg = svgBox(440, 'Star-delta starter power circuit'), k = [], xs = [50, 80, 110], cols = [C3.L1, C3.L2, C3.L3];
    let y = supplyStack(xs, k, 30, ['Q1 isolator', 'F1 fuses']);
    contactRow(xs, y, cols, 'KM1 main', k); y += 40;
    xs.forEach((x, i) => k.push(wl([[x, y], [x, y + 8]], cols[i]))); k.push(box(40, y + 8, 80, 22), wt(80, y + 24, '⌇ ⌇ ⌇', { fs: 12 }), wt(126, y + 24, `F2 overload ${fmt(F / Math.sqrt(3), 1)} A`, { a: 'start', fs: 11 })); y += 30;
    const bus = [y + 14, y + 28, y + 42]; // L1, L2, L3 buses feeding winding starts
    xs.forEach((x, i) => k.push(wl([[x, y], [x, bus[i]], [600, bus[i]]], cols[i])));
    const wx = [250, 330, 410], top = bus[2] + 22, bot = top + 60, nm = ['U', 'V', 'W'];
    wx.forEach((x, i) => { k.push(wl([[x, bus[i]], [x, top]], cols[i]), dot(x, bus[i], INK), rzig(x, top, x, bot), wt(x - 12, top + 10, nm[i] + '1', { a: 'end', fs: 10 }), wt(x - 12, bot, nm[i] + '2', { a: 'end', fs: 10 })); });
    k.push(box(222, top - 6, 216, 72, { dash: '5 4', c: DIM }), wt(330, top - 12, `motor windings, ${s.kw} kW (rated Δ at ${s.V} V)`, { fs: 11, c: DIM }));
    // star contactor KM2: shorts U2 V2 W2
    wx.forEach(x => k.push(wl([[x, bot], [x, bot + 18]], INK), ...vContact(x, bot + 18, false, null).slice(0, 6)));
    k.push(wl([[wx[0], bot + 58], [wx[2], bot + 58]], INK), dot(wx[0], bot + 58, INK), dot(wx[1], bot + 58, INK), dot(wx[2], bot + 58, INK), wt(wx[0] - 16, bot + 46, 'KM2 star', { a: 'end', fs: 11 }), wt(wx[0] - 16, bot + 60, '(shorts the ends)', { a: 'end', fs: 10, c: DIM }));
    // delta contactor KM3: U2→L2, V2→L3, W2→L1
    const dx = [520, 560, 600], dto = [1, 2, 0], ly = [bot + 10, bot + 18, bot + 26];
    dx.forEach((x, i) => { const b = bus[dto[i]];
      k.push(dot(x, b, INK), wl([[x, b], [x, top]], cols[dto[i]]), ...vContact(x, top, false, null).slice(0, 6), wl([[x, top + 40], [x, ly[i]], [wx[i], ly[i]]], INK), dot(wx[i], ly[i], INK)); });
    k.push(wt(560, bot + 48, 'KM3 delta', { fs: 11 }), wt(560, bot + 62, 'U2→L2, V2→L3, W2→L1', { fs: 10, c: DIM }));
    k.push(ii(204, 62, 'isolator'), ii(184, 108, 'fuse'), ii(196, 152, 'km1'), ii(252, 190, 'overload'), ii(448, top + 30, 'windings'), ii(172, bot + 42, 'kmstar'), ii(612, bot + 44, 'kmdelta'));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Full-load current', fmt(F, 1), 'A', 'line, running in delta'), tile('Overload setting', fmt(F / Math.sqrt(3), 1), 'A', '0.58 × FLC (in the winding circuit)'),
      tile('KM1 and KM3', `AC-3 ≥ ${fmt(Math.ceil(F / Math.sqrt(3)), 0)}`, 'A', '0.58 × FLC'), tile('KM2 (star)', `AC-3 ≥ ${fmt(Math.ceil(F / 3), 0)}`, 'A', '0.33 × FLC'),
      tile('Starting current', `${fmt(F * 2, 0)}–${fmt(F * 2.7, 0)}`, 'A', '⅓ of DOL; torque also ⅓')),
      U.note('Sequence: Start energises KM1 and KM2 (star). After the timer (typically 5–10 s, when the motor is near speed) KM2 drops out and KM3 pulls in (delta). KM2 and KM3 must be electrically interlocked (NC auxiliary contacts in each other\'s coil circuits) and preferably mechanically interlocked, with a short changeover delay (~50 ms) so they never close together. The motor must be rated delta at the line voltage (e.g. 400 V Δ / 690 V Y). Only suits light starting loads.'));
  }
  U.bind('el.sd', s, I, draw); draw();
  return U.card('Star-delta starter', 'power circuit', U.controls(field('Motor (kW)', I.kw), field('Line voltage (V)', I.V), field('Power factor', I.pf), field('Efficiency (%)', I.eff)), wrap, out);
}

function reversingCard() {
  const U = window.CMS.ui, s = U.state('el.rev', { kw: 4, V: 400 }), I = { kw: U.num(s.kw, { min: 0.1 }), V: U.num(s.V, { min: 1 }) }, out = el('div'), wrap = el('div', { class: 'chart-wrap' });
  function draw() {
    const F = flc(s.kw, s.V, 0.84, 87), svg = svgBox(470, 'Reversing starter'), k = [], xs = [80, 110, 140], cols = [C3.L1, C3.L2, C3.L3];
    let y = supplyStack(xs, k, 30, ['Q1 isolator', 'F1 fuses']);
    const yb = y + 12; xs.forEach((x, i) => k.push(wl([[x, y], [x, yb]], cols[i]), dot(x, yb, INK), wl([[x, yb], [x + 160, yb]], cols[i], { w: 1.8 })));
    // forward KM1 straight down
    contactRow(xs, yb + 10, cols, '', k); xs.forEach((x, i) => k.push(wl([[x, yb], [x, yb + 10]], cols[i])));
    k.push(wt(110, yb + 66, 'KM1 forward', { fs: 11 }));
    // reverse KM2 at +160, outputs swap L1 and L3
    const rx = xs.map(x => x + 160);
    rx.forEach((x, i) => k.push(wl([[x, yb], [x, yb + 10]], cols[i]), ...vContact(x, yb + 10, false, null, { c: cols[i] }).slice(0, 6)));
    k.push(wl([[rx[0] - 10, yb + 32], [rx[2] + 10, yb + 32]], DIM, { w: 1, dash: '3 3' }), wt(270, yb + 66, 'KM2 reverse', { fs: 11 }));
    const yj = yb + 90, map = [2, 1, 0];
    xs.forEach((x, i) => k.push(wl([[x, yb + 50], [x, yj + 12 * i]], cols[i]), dot(x, yj + 12 * i, INK)));
    rx.forEach((x, i) => { const to = map[i]; k.push(wl([[x, yb + 50], [x, yj + 12 * to], [xs[to], yj + 12 * to]], cols[i])); });
    k.push(wt(rx[2] + 14, yj + 14, 'L1 and L3 swapped', { a: 'start', fs: 11, c: DIM }));
    const yo = yj + 36; xs.forEach((x, i) => k.push(wl([[x, yj + 12 * i], [x, yo]], INK)));
    k.push(box(70, yo, 80, 22), wt(110, yo + 16, '⌇ ⌇ ⌇', { fs: 12 }), wt(158, yo + 16, `F2 overload ${fmt(F, 1)} A`, { a: 'start', fs: 11 }));
    xs.forEach(x => k.push(wl([[x, yo + 22], [x, yo + 44]], INK)));
    k.push(sv('circle', { cx: 110, cy: yo + 74, r: 30, fill: 'none', stroke: INK, 'stroke-width': 2 }), wt(110, yo + 72, 'M', { fw: 700, fs: 15 }), wt(110, yo + 88, '3~', { fs: 11 }));
    // control notes as a mini ladder on the right
    const cx = 400; k.push(wt(cx, 40, 'Control interlocks', { a: 'start', fw: 600 }));
    svg.setAttribute('viewBox', `0 0 680 ${Math.max(yo + 116, 190)}`);
    k.push(ii(234, 62, 'isolator'), ii(214, 108, 'fuse'), ii(156, yb + 62, 'kmfwd'), ii(318, yb + 62, 'kmrev'), ii(428, yj + 10, 'phaseswap'), ii(278, yo + 12, 'overload'), ii(142, yo + 48, 'motor3'), ii(540, 36, 'interlock'));
    ['Forward: Stop → Fwd ∥ KM1 → KM2 NC → KM1 coil', 'Reverse: Stop → Rev ∥ KM2 → KM1 NC → KM2 coil', 'Mechanical interlock KM1 ↔ KM2', 'Optional: NC of the opposite button', 'for direct reversing', '(∥ = hold-in contact in parallel)'].forEach((t, i) => k.push(wt(cx, 64 + i * 18, t, { a: 'start', fs: 10.5, c: i < 3 ? INK : DIM })));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Full-load current', fmt(F, 1), 'A', 'pf 0.84, η 87% assumed'), tile('KM1 / KM2', `AC-3 ≥ ${fmt(Math.ceil(F), 0)}`, 'A', 'AC-4 if plugging or inching'), tile('Overload', fmt(F, 1), 'A')),
      U.note('Swapping any two phases reverses a three-phase motor. Each contactor\'s NC auxiliary contact sits in the other\'s coil circuit so both can never close (that would short L1 to L3). Let the motor stop before reversing unless it is rated for plugging.'));
  }
  U.bind('el.rev', s, I, draw); draw();
  return U.card('Forward / reverse starter', 'with interlocks', U.controls(field('Motor (kW)', I.kw), field('Line voltage (V)', I.V)), wrap, out);
}

function loopCard() {
  const U = window.CMS.ui, s = U.state('el.loop', { Vs: 24, Vmin: 10, Rin: 250, L: 100, A: 0.5, lo: 0, hi: 200, pv: 120 });
  const I = { Vs: U.num(s.Vs), Vmin: U.num(s.Vmin), Rin: U.num(s.Rin), L: U.num(s.L, { min: 0 }), A: U.num(s.A, { min: 0.05 }), lo: U.num(s.lo), hi: U.num(s.hi), pv: U.num(s.pv) }, out = el('div'), wrap = el('div', { class: 'chart-wrap' });
  function draw() {
    const Rc = 2 * 0.0172 * s.L / s.A, Rmax = (s.Vs - s.Vmin) / 0.02, Rt = Rc + +s.Rin, ma = 4 + 16 * (s.pv - s.lo) / (s.hi - s.lo || 1);
    const svg = svgBox(250, '4–20 mA loop'), k = [];
    k.push(box(30, 60, 120, 110), wt(90, 82, 'Loop supply', { fw: 600, fs: 12 }), wt(90, 100, `${s.Vs} V DC`, { fs: 12 }), wt(140, 128, '+', { fs: 14, fw: 700 }), wt(140, 160, '−', { fs: 14, fw: 700 }),
      wl([[150, 124], [270, 124], [270, 70]], W.P), box(250, 30, 140, 60), wt(320, 52, '2-wire transmitter', { fw: 600, fs: 12 }), wt(320, 70, `${s.lo}–${s.hi} → 4–20 mA`, { fs: 11, c: DIM }), wt(262, 84, '+', { fs: 12, fw: 700 }), wt(378, 84, '−', { fs: 12, fw: 700 }),
      wl([[370, 90], [370, 124], [500, 124]], W.M), box(500, 90, 140, 110), wt(570, 112, 'Controller / PLC AI', { fw: 600, fs: 12 }), wt(512, 128, '+', { fs: 12, fw: 700 }), wt(512, 184, '−', { fs: 12, fw: 700 }),
      rzig(570, 130, 570, 180), wt(588, 158, `${s.Rin} Ω`, { a: 'start', fs: 11 }), wl([[500, 124], [570, 124], [570, 130]], W.M), wl([[570, 180], [570, 186], [500, 186]], W.M),
      wl([[500, 186], [150, 186], [150, 160]], W.M), wt(320, 206, `loop current ${fmt(Math.max(0, ma), 2)} mA → ${fmt(Math.max(0, ma) * s.Rin / 1000, 2)} V across ${s.Rin} Ω`, { fs: 11 }),
      sv('path', { d: 'M200 124 l-8 -5 v10 z', fill: INK }), wt(200, 116, 'I', { fs: 11 }), wt(320, 236, `cable ${s.L} m × 2 cores, ${s.A} mm² = ${fmt(Rc, 1)} Ω`, { fs: 11, c: DIM }),
      ii(150, 60, 'loopsupply'), ii(390, 30, 'transmitter'), ii(640, 90, 'ainput'), ii(546, 155, 'shunt'), ii(470, 232, 'loopcable'));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Current at PV', fmt(ma, 2), 'mA', `PV ${s.pv}`), tile('Loop resistance', fmt(Rt, 0), 'Ω', `${s.Rin} Ω input + ${fmt(Rc, 1)} Ω cable`), tile('Max loop resistance', fmt(Rmax, 0), 'Ω', '(Vs − Vmin) ÷ 20 mA'), tile('Voltage at transmitter (20 mA)', fmt(s.Vs - 0.02 * Rt, 1), 'V', `needs ≥ ${s.Vmin} V`)),
      Rt <= Rmax ? U.verdict(`Loop resistance ${fmt(Rt, 0)} Ω ≤ ${fmt(Rmax, 0)} Ω: the transmitter can drive full scale.`, 'good') : U.verdict(`Loop resistance ${fmt(Rt, 0)} Ω > ${fmt(Rmax, 0)} Ω: raise the supply, use a lower input resistance or thicker cable.`, 'bad'),
      U.note('Under 3.8 mA or over 20.5 mA usually means a fault (NAMUR NE 43: < 3.6 or > 21 mA). One loop, one supply: the current is the same everywhere in the loop, so meters can be added in series. Use twisted, screened pair with the screen earthed at one end.'));
  }
  U.bind('el.loop', s, I, draw); draw();
  return U.card('4–20 mA current loop', 'two-wire transmitter', U.controls(field('Supply (V)', I.Vs), field('Transmitter min voltage (V)', I.Vmin), field('Input resistor (Ω)', I.Rin), field('Cable length (m)', I.L), field('Core size (mm²)', I.A), field('Range low', I.lo), field('Range high', I.hi), field('Process value', I.pv)), wrap, out);
}

function sensorWiringCard() {
  const U = window.CMS.ui, s = U.state('el.npn', { t: 'pnp' }), wrap = el('div', { class: 'chart-wrap' }), out = el('div');
  function draw() {
    store.set('el.npn', s);
    const pnp = s.t === 'pnp', svg = svgBox(240, 'Sensor wiring'), k = [];
    k.push(box(250, 20, 180, 54, { fill: 'none' }), wt(340, 44, '+24 V DC', { fw: 600 }), wt(340, 62, '0 V', { c: DIM, fs: 11 }));
    k.push(box(40, 100, 150, 110), wt(115, 122, `${pnp ? 'PNP (sourcing)' : 'NPN (sinking)'} sensor`, { fw: 600, fs: 12 }), wt(115, 140, '3-wire, e.g. inductive prox', { fs: 10.5, c: DIM }));
    // output transistor sketch
    k.push(wt(115, 196, pnp ? 'switches +24 V to the output' : 'switches the output to 0 V', { fs: 10.5, c: DIM }));
    k.push(box(470, 100, 170, 110), wt(555, 122, `PLC input card (${pnp ? 'sinking' : 'sourcing'})`, { fw: 600, fs: 12 }), wt(484, 156, 'I0.0', { a: 'start', fs: 11 }), wt(484, 190, 'COM', { a: 'start', fs: 11 }), rzig(600, 150, 600, 190), wt(616, 174, 'input', { a: 'start', fs: 10, c: DIM }));
    k.push(wl([[190, 120], [230, 120], [230, 47], [250, 47]], W.L), wt(200, 114, 'BN', { fs: 10, a: 'start' }));
    k.push(wl([[190, 200], [215, 200], [215, 66], [250, 66]], W.N), wt(196, 216, 'BU', { fs: 10, a: 'start' }));
    k.push(wl([[190, 160], [470, 160], [470, 152], [480, 152]], '#cfcfcf'), wt(320, 154, 'BK signal', { fs: 10 }), wl([[520, 152], [600, 152], [600, 150]], INK, { w: 1.4 }));
    if (pnp) k.push(wl([[480, 186], [450, 186], [450, 232], [440, 232], [440, 74]], W.N), wt(446, 228, 'COM → 0 V', { a: 'end', fs: 10, c: DIM }));
    else k.push(wl([[480, 186], [450, 186], [450, 232], [420, 232], [420, 74]], W.L), wt(446, 228, 'COM → +24 V', { a: 'end', fs: 10, c: DIM }));
    k.push(wl([[520, 186], [600, 186], [600, 190]], INK, { w: 1.4 }), ii(190, 100, pnp ? 'pnp' : 'npn'), ii(640, 100, 'plcin'), ii(430, 20, 'psu24'), ii(540, 190, 'com'), ii(362, 150, 'sigwire'));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.note(pnp ? 'PNP: the output goes to +24 V when active, so current flows from the sensor into the input and back to 0 V: the input card must be sinking (common to 0 V). PNP is the norm in Europe. A broken signal wire reads as "off".'
      : 'NPN: the output pulls to 0 V when active, so the input card must be sourcing (common to +24 V). Common in Asian equipment. Do not mix NPN and PNP sensors on one input group with a shared common.'),
      U.note('Colours per IEC 60947-5-2: BN brown +V, BU blue 0 V, BK black output (WH white second output on 4-wire). NO/NC describes the output state with no target present.'));
  }
  draw();
  return U.card('PNP / NPN sensor wiring', 'to PLC inputs', U.chips(s, 't', [['pnp', 'PNP sensor'], ['npn', 'NPN sensor']], draw), wrap, out);
}

function rtdWiringCard() {
  const U = window.CMS.ui, s = U.state('el.rtdw', { w: '3', L: 20, A: 0.5 }), I = { L: U.num(s.L, { min: 0 }), A: U.num(s.A, { min: 0.05 }) }, wrap = el('div', { class: 'chart-wrap' }), out = el('div');
  function draw() {
    const n = +s.w, Rl = 0.0172 * s.L / s.A, err = n === 2 ? 2 * Rl / 0.385 : 0, svg = svgBox(220, 'RTD wiring'), k = [];
    k.push(box(40, 60, 70, 110, { dash: '5 4', c: DIM }), rzig(75, 70, 75, 160), wt(75, 190, 'Pt100', { fs: 11, fw: 600 }));
    k.push(box(470, 40, 170, 150), wt(555, 62, 'Transmitter / input', { fw: 600, fs: 12 }));
    const tops = n === 2 ? [70] : n === 3 ? [70] : [70, 70], bots = n === 2 ? [160] : n === 3 ? [160, 160] : [160, 160], cols = ['#d23c3c', '#d23c3c', '#e8e8e8', '#e8e8e8'];
    const wires = n === 2 ? [[70, 'A'], [160, 'B']] : n === 3 ? [[70, 'A'], [160, 'B'], [160, 'b']] : [[70, 'A'], [70, 'a'], [160, 'B'], [160, 'b']];
    wires.forEach(([yy, lab], i) => { const y = 90 + i * (n === 2 ? 60 : n === 3 ? 34 : 26), c = yy === 70 ? '#d23c3c' : '#e8e8e8';
      k.push(wl([[75, yy], [130 + i * 8, yy], [130 + i * 8, y], [470, y]], c, { w: 2 }), dot(75, yy, INK), wt(484, y + 4, lab, { a: 'start', fs: 11, fw: 700 })); });
    k.push(wt(290, 205, `${n} wires × ${s.L} m, ${s.A} mm²: ${fmt(Rl, 3)} Ω each`, { fs: 11, c: DIM }), ii(110, 60, 'rtd'), ii(640, 40, 'rtdinput'), ii(438, 201, 'leadres'));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Lead resistance', fmt(Rl, 3), 'Ω', 'per wire'), tile('Reading error', n === 2 ? '+' + fmt(err, 2) : '≈ 0', '°C', n === 2 ? 'both leads add to the RTD' : n === 3 ? 'cancels if leads are equal' : 'measured separately')),
      U.note(n === 2 ? '2-wire: both leads are in series with the sensor and read as extra temperature (Pt100: 0.385 Ω per °C). Only for short leads or high-resistance sensors (Pt1000).' : n === 3 ? '3-wire: the instrument measures one lead and subtracts it, assuming the other matches. Industrial standard. Colours IEC 60751: red on one end, white on the other (two whites for 3-wire).' : '4-wire: current flows through one pair, voltage is measured on the other, so lead resistance has no effect. Use for lab accuracy and long runs.'));
  }
  U.bind('el.rtdw', s, I, draw);
  return U.card('RTD connections', '2, 3 and 4-wire', U.chips(s, 'w', [['2', '2-wire'], ['3', '3-wire'], ['4', '4-wire']], () => { store.set('el.rtdw', s); draw(); }), U.controls(field('Lead length (m)', I.L), field('Core size (mm²)', I.A)), wrap, (draw(), out));
}

function boardCard() {
  const U = window.CMS.ui, s = U.state('el.cu', { t: 'rcbo' }), wrap = el('div', { class: 'chart-wrap' }), out = el('div');
  const CIRC = [['Lighting', 6, 'B', '1.5'], ['Sockets (ring)', 32, 'B', '2.5'], ['Cooker', 32, 'B', '6'], ['Shower', 40, 'B', '10'], ['Immersion heater', 16, 'B', '2.5'], ['Workshop heater', 20, 'C', '4']];
  function draw() {
    store.set('el.cu', s);
    const rcbo = s.t === 'rcbo', svg = svgBox(300, 'Distribution board'), k = [];
    k.push(wt(30, 30, 'Supply L', { a: 'start', fs: 11, fw: 700 }), wl([[40, 40], [40, 70]], W.L), wl([[30, 104], [30, 280]], W.N, { w: 1 }));
    k.push(box(20, 70, 40, 40), wt(40, 94, '100A', { fs: 10 }), wt(70, 92, 'main switch', { a: 'start', fs: 10, c: DIM }), ii(140, 88, 'mainswitch'));
    const n = CIRC.length, x0 = 110, dx = 90;
    if (rcbo) {
      k.push(wl([[40, 110], [40, 130], [x0 + dx * (n - 1) + 20, 130]], W.L, { w: 3 }), wt(x0 + 200, 124, 'busbar', { fs: 10, c: DIM }));
      CIRC.forEach(([nm, A, t, cs], i) => { const x = x0 + i * dx + 20; k.push(wl([[x, 130], [x, 150]], W.L), box(x - 18, 150, 36, 48), wt(x, 170, `${t}${A}`, { fs: 11, fw: 700 }), wt(x, 188, '30mA', { fs: 9, c: DIM }), wl([[x, 198], [x, 230]], W.L), wt(x, 248, nm, { fs: 10 }), wt(x, 262, `${cs} mm²`, { fs: 10, c: DIM })); });
      k.push(wt(340, 290, 'RCBO on every circuit: a fault trips only its own circuit', { fs: 11, c: DIM }), ii(x0 + 38, 150, 'rcbo'), ii(345, 120, 'busbar'));
    } else {
      k.push(wl([[40, 110], [40, 130], [x0 + 260, 130]], W.L, { w: 3 }));
      [[0, 3], [3, 6]].forEach(([a, b], g) => { const rx = x0 + g * 270 + 60; k.push(wl([[rx, 130], [rx, 140]], W.L), box(rx - 30, 140, 60, 30), wt(rx, 160, 'RCD 30mA', { fs: 10, fw: 700 }), wl([[rx, 170], [rx, 180], [x0 + a * dx + 20, 180], [x0 + (b - 1) * dx + 20, 180]], W.L, { w: 3 }));
        for (let i = a; i < b; i++) { const [nm, A, t, cs] = CIRC[i], x = x0 + i * dx + 20; k.push(wl([[x, 180], [x, 190]], W.L), box(x - 16, 190, 32, 34), wt(x, 212, `${t}${A}`, { fs: 11, fw: 700 }), wl([[x, 224], [x, 236]], W.L), wt(x, 250, nm, { fs: 10 }), wt(x, 264, `${cs} mm²`, { fs: 10, c: DIM })); } });
      k.push(wt(340, 290, 'Split load: one fault trips every circuit on that RCD', { fs: 11, c: DIM }), ii(x0 + 90, 140, 'rcd'), ii(x0 + 36, 190, 'mcb'));
    }
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.note('Example single-phase board (UK practice): breaker type/rating over the cable size, typical for each circuit. Real ratings depend on the installation method, length and Zs: use the Wire & cable tab and the earth fault loop check. Neutrals and earths go to separate bars; with split-load boards each circuit\'s neutral must land on the bar of its own RCD.'));
  }
  draw();
  return U.card('Distribution board', 'single-phase consumer unit', U.chips(s, 't', [['rcbo', 'RCBO per circuit'], ['split', 'Split load (2 RCDs)']], draw), wrap, out);
}

function psuCard() {
  const U = window.CMS.ui, s = U.state('el.psu', { Vac: 12, I: 1, C: 4700, f: 50 }), I = { Vac: U.num(s.Vac, { min: 1 }), I: U.num(s.I, { min: 0 }), C: U.num(s.C, { min: 1 }), f: U.num(s.f, { min: 1 }) }, out = el('div'), wrap = el('div', { class: 'chart-wrap' });
  function draw() {
    const Vpk = Math.SQRT2 * s.Vac - 1.4, dV = s.I / (2 * s.f * s.C * 1e-6), Vmin = Vpk - dV, svg = svgBox(220, 'Rectifier power supply'), k = [];
    k.push(term(30, 60), term(30, 160), wt(20, 64, 'L', { a: 'end', fs: 11, fw: 700 }), wt(20, 164, 'N', { a: 'end', fs: 11, fw: 700 }), wl([[35, 60], [70, 60], [70, 80]], W.L), wl([[35, 160], [70, 160], [70, 140]], W.N));
    for (let i = 0; i < 4; i++) k.push(sv('path', { d: `M70 ${82 + i * 14} a7 7 0 0 1 0 14`, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), sv('path', { d: `M110 ${82 + i * 14} a7 7 0 0 0 0 14`, fill: 'none', stroke: INK, 'stroke-width': 1.8 }));
    k.push(wl([[86, 76], [86, 144]], INK, { w: 1.2 }), wl([[94, 76], [94, 144]], INK, { w: 1.2 }), wt(90, 180, `230 V : ${s.Vac} V`, { fs: 10 }), wl([[110, 80], [110, 60], [200, 60]], INK), wl([[110, 140], [110, 160], [200, 160]], INK));
    const cx = 250, cy = 110, r = 50, D = (x1, y1, x2, y2) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, a = Math.atan2(y2 - y1, x2 - x1); return [wl([[x1, y1], [x2, y2]], INK, { w: 1.4 }), sv('path', { d: 'M-6 -6 L-6 6 L6 0 Z M6 -6 L6 6', fill: INK, stroke: INK, 'stroke-width': 1.6, transform: `translate(${mx} ${my}) rotate(${a * 180 / Math.PI})` })]; };
    k.push(...D(cx - r, cy, cx, cy - r), ...D(cx, cy + r, cx + r, cy), ...D(cx - r, cy, cx, cy + r), ...D(cx, cy - r, cx + r, cy));
    // AC to the top and bottom nodes; DC + from the right node, − from the left node
    k.push(wl([[200, 60], [cx, 60], [cx, cy - r]], INK), wl([[200, 160], [cx, 160], [cx, cy + r]], INK));
    k.push(wl([[cx + r, cy], [420, cy], [420, 70], [600, 70]], W.P), wl([[cx - r, cy], [cx - r - 10, cy], [cx - r - 10, 190], [600, 190]], W.M));
    k.push(wl([[440, 70], [440, 118]], INK), wl([[426, 118], [454, 118]], INK, { w: 2.4 }), sv('path', { d: 'M426 128 Q440 122 454 128', fill: 'none', stroke: INK, 'stroke-width': 2.4 }), wl([[440, 126], [440, 190]], INK), wt(462, 126, `${s.C} µF`, { a: 'start', fs: 11 }), wt(432, 112, '+', { fs: 11 }));
    k.push(rzig(560, 70, 560, 190), wt(576, 134, `load ${s.I} A`, { a: 'start', fs: 11 }), wt(600, 62, `+${fmt(Vpk, 1)} V peak`, { a: 'end', fs: 11, fw: 600 }),
      ii(90, 198, 'transformer'), ii(298, 154, 'bridge'), ii(530, 122, 'smoothcap'), ii(640, 130, 'load'));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Peak DC', fmt(Vpk, 1), 'V', '√2 × Vac − 2 diode drops'), tile('Ripple', fmt(dV, 2), 'V p-p', 'I ÷ (2fC)'), tile('Minimum voltage', fmt(Vmin, 1), 'V', Vmin > 0 ? 'regulator dropout must fit above this' : 'capacitor too small'),
      tile('Diode rating', `≥ ${fmt(Math.SQRT2 * s.Vac * 1.5, 0)} V, ${fmt(s.I * 1.5, 1)} A`, '', 'PIV and current with margin'), tile('Capacitor', `≥ ${fmt(Math.ceil(Vpk * 1.25), 0)}`, 'V', 'ripple current rated')),
      U.note('Transformer secondary voltage is RMS at rated load; off-load it can be 10–20% higher. Choose the capacitor for the ripple you can accept: C = I ÷ (2f·ΔV). For a regulated output add a linear regulator (input ≥ output + dropout at the ripple trough) or use an SMPS module.'));
  }
  U.bind('el.psu', s, I, draw); draw();
  return U.card('Rectifier power supply', 'transformer, bridge, smoothing', U.controls(field('Secondary voltage (V)', I.Vac, 'RMS'), field('Load (A)', I.I), field('Capacitor (µF)', I.C), field('Mains (Hz)', I.f)), wrap, out);
}

function relayDriverCard() {
  const U = window.CMS.ui, s = U.state('el.rly', { Vo: 3.3, Vc: 12, Rc: 400 }), I = { Vo: U.num(s.Vo, { min: 0.8 }), Vc: U.num(s.Vc, { min: 1 }), Rc: U.num(s.Rc, { min: 1 }) }, out = el('div'), wrap = el('div', { class: 'chart-wrap' });
  function draw() {
    const Ic = s.Vc / s.Rc, Ib = Ic / 10, Rb = (s.Vo - 0.7) / Ib, Rstd = [...E.E12.map(v => v), ...E.E12.map(v => v * 10), ...E.E12.map(v => v * 100), ...E.E12.map(v => v * 1000), ...E.E12.map(v => v * 10000)].filter(v => v <= Rb).pop() || 100;
    const svg = svgBox(240, 'Relay driver'), k = [];
    k.push(box(30, 120, 110, 50), wt(85, 142, 'MCU / PLC', { fw: 600, fs: 12 }), wt(85, 160, `${s.Vo} V output`, { fs: 10.5, c: DIM }), wl([[140, 145], [180, 145]], INK), rzig(180, 145, 260, 145), wt(220, 132, `Rb ${eng(Rstd, 'Ω')}`, { fs: 11 }),
      wl([[260, 145], [300, 145]], INK), sv('circle', { cx: 320, cy: 145, r: 22, fill: 'none', stroke: INK, 'stroke-width': 1.6 }), wl([[304, 133], [304, 157]], INK, { w: 2.4 }), wl([[304, 138], [330, 122]], INK), wl([[304, 152], [330, 168]], INK), sv('path', { d: 'M330 168 l-9 -1 l5 -7 z', fill: INK }),
      wl([[330, 122], [330, 100]], INK), wl([[330, 168], [330, 200]], INK), ...ground(330, 200), wt(356, 150, 'NPN', { a: 'start', fs: 11 }),
      box(310, 50, 40, 50), wt(330, 80, 'K1', { fs: 11, fw: 700 }), wl([[330, 50], [330, 26], [520, 26]], W.P), wt(530, 30, `+${s.Vc} V`, { a: 'start', fs: 11, fw: 600 }),
      wl([[330, 100], [420, 100], [420, 90]], INK), wl([[420, 34], [420, 26]], INK), sv('path', { d: 'M412 82 L428 82 L420 64 Z', fill: INK }), wl([[411, 62], [429, 62]], INK, { w: 2 }), wl([[420, 82], [420, 90]], INK), wl([[420, 62], [420, 34]], INK), wt(436, 70, 'flyback diode', { a: 'start', fs: 11 }), wt(436, 86, '(1N4148 / 1N4007)', { a: 'start', fs: 10, c: DIM }),
      ii(140, 120, 'mcu'), ii(264, 128, 'baseres'), ii(392, 146, 'npnT'), ii(296, 62, 'relay'), ii(530, 66, 'flyback'));
    svg.append(...onTop(k)); wrap.replaceChildren(svg);
    out.replaceChildren(U.tiles(tile('Coil current', fmt(Ic * 1000, 1), 'mA'), tile('Base current', fmt(Ib * 1000, 2), 'mA', 'forced β = 10 for saturation'), tile('Base resistor', eng(Rstd, 'Ω'), '', `E12 below ${eng(Rb, 'Ω')}`), tile('Output pin load', fmt((s.Vo - 0.7) / Rstd * 1000, 2), 'mA', 'check the pin limit')),
      U.note('The diode across the coil (cathode to +V) clamps the voltage spike when the transistor turns off; without it the transistor fails. Use a transistor rated above the coil current (e.g. BC337 to 500 mA) or a logic-level MOSFET. PLC transistor outputs usually have the diode built in; check before adding one.'));
  }
  U.bind('el.rly', s, I, draw); draw();
  return U.card('Relay driver', 'transistor with flyback diode', U.controls(field('Output high (V)', I.Vo), field('Coil voltage (V)', I.Vc), field('Coil resistance (Ω)', I.Rc)), wrap, out);
}

function diagramsView(root) {
  root.replaceChildren(el('div', { class: 'tk-grid' },
    el('div', { class: 'tk-col' }, threePhaseCard(), starDeltaCard(), loopCard(), rtdWiringCard(), psuCard(), faultCard()),
    el('div', { class: 'tk-col' }, dolCard(), reversingCard(), sensorWiringCard(), boardCard(), relayDriverCard())));
}

window.CMS.reheat = () => heaterView($('#view-heaters'));
sensorsView($('#view-sensors'));
diagramsView($('#view-diagrams'));

basicsView($('#view-ebasics'));
heaterView($('#view-heaters'));
cableView($('#view-cables'));
powerView($('#view-power'));
})();
