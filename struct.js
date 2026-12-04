/* Mechanical: beam deflection and bonded lap joints (Beams & joints tab), unit converter and hardness
   conversion (Units tab). Standard closed-form formulas; hardness conversion is approximate (ISO 18265, steels). */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';
let MATS = [], ADH = [];
const ready = Promise.all([fetch('data/materials.json').then(r => r.json()), fetch('data/adhesives.json').then(r => r.json())]).then(([m, a]) => {
  MATS = m.items.map(i => ({ id: i.id, name: i.name, group: i.group, E: i.properties.modulus_GPa?.value, ys: i.properties.yield_MPa?.value, rho: i.properties.density_gcc?.value })).filter(x => x.E);
  ADH = a.adhesives.filter(x => x.status === 'collected' && x.properties.lapShear_MPa);
});
const matSelect = (val, extra = []) => { const s = sel(val, [...extra, ['custom', 'Custom E…']]); ready.then(() => { const groups = [...new Set(MATS.map(m => m.group))]; s.replaceChildren(...groups.map(g => el('optgroup', { label: g }, MATS.filter(m => m.group === g).map(m => U.opt(m.id, `${m.name} · ${m.E} GPa`, m.id === val)))), ...[...extra, ['custom', 'Custom E…']].map(([v, t]) => U.opt(v, t, v === val))); s.dispatchEvent(new Event('change')); }); return s; };

// ---------- sections: returns { A mm², I mm⁴, c mm (extreme fibre), label } ----------
function section(st) {
  const { shape: s } = st;
  if (s === 'rect') return { A: st.b * st.h, I: st.b * st.h ** 3 / 12, c: st.h / 2, label: `${st.b} × ${st.h} mm` };
  if (s === 'round') return { A: Math.PI / 4 * st.d ** 2, I: Math.PI / 64 * st.d ** 4, c: st.d / 2, label: `Ø${st.d} mm` };
  if (s === 'tube') { const di = Math.max(0, st.d - 2 * st.t); return { A: Math.PI / 4 * (st.d ** 2 - di ** 2), I: Math.PI / 64 * (st.d ** 4 - di ** 4), c: st.d / 2, label: `Ø${st.d} × ${st.t} mm tube` }; }
  if (s === 'box') { const bi = Math.max(0, st.b - 2 * st.t), hi = Math.max(0, st.h - 2 * st.t); return { A: st.b * st.h - bi * hi, I: (st.b * st.h ** 3 - bi * hi ** 3) / 12, c: st.h / 2, label: `${st.b} × ${st.h} × ${st.t} mm box` }; }
  // I-section: flange width b, depth h, flange tf, web tw
  const hw = st.h - 2 * st.tf; return { A: 2 * st.b * st.tf + hw * st.tw, I: (st.b * st.h ** 3 - (st.b - st.tw) * hw ** 3) / 12, c: st.h / 2, label: `I ${st.h} × ${st.b} (tf ${st.tf}, tw ${st.tw})` };
}
// cases: deflection curve y(x) for unit system N, mm, MPa. P point load (N), w UDL (N/mm)
const CASES = {
  cantP: { name: 'Cantilever, end load', M: (P, w, L) => P * L, y: (x, P, w, L, EI) => P * x * x * (3 * L - x) / (6 * EI), fixed: 'left' },
  cantW: { name: 'Cantilever, uniform load', M: (P, w, L) => w * L * L / 2, y: (x, P, w, L, EI) => w * x * x * (6 * L * L - 4 * L * x + x * x) / (24 * EI), fixed: 'left', udl: true },
  ssP: { name: 'Simply supported, centre load', M: (P, w, L) => P * L / 4, y: (x, P, w, L, EI) => { const a = Math.min(x, L - x); return P * a * (3 * L * L - 4 * a * a) / (48 * EI); }, fixed: 'pin' },
  ssW: { name: 'Simply supported, uniform load', M: (P, w, L) => w * L * L / 8, y: (x, P, w, L, EI) => w * x * (L ** 3 - 2 * L * x * x + x ** 3) / (24 * EI), fixed: 'pin', udl: true },
  ffP: { name: 'Both ends fixed, centre load', M: (P, w, L) => P * L / 8, y: (x, P, w, L, EI) => { const a = Math.min(x, L - x); return P * a * a * (3 * L - 4 * a) / (48 * EI); }, fixed: 'both' },
  ffW: { name: 'Both ends fixed, uniform load', M: (P, w, L) => w * L * L / 12, y: (x, P, w, L, EI) => w * x * x * (L - x) ** 2 / (24 * EI), fixed: 'both', udl: true },
};
function beamCard() {
  const st = state('st.beam', { cas: 'ssP', L: 1000, P: 1000, w: 1, self: true, mat: 's355', E: 210, ys: 355, rho: 7.85, shape: 'rect', b: 40, h: 80, d: 50, t: 4, tf: 8, tw: 5, lim: 250 });
  const I = { cas: sel(st.cas, Object.entries(CASES).map(([k, c]) => [k, c.name])), L: num(st.L, { min: 1 }), P: num(st.P), w: num(st.w), self: el('input', { type: 'checkbox', checked: st.self ? true : null }),
    mat: matSelect(st.mat), E: num(st.E, { min: 0.1 }), ys: num(st.ys, { min: 0 }), rho: num(st.rho, { min: 0 }), b: num(st.b, { min: 0.1 }), h: num(st.h, { min: 0.1 }), d: num(st.d, { min: 0.1 }), t: num(st.t, { min: 0.1 }), tf: num(st.tf, { min: 0.1 }), tw: num(st.tw, { min: 0.1 }), lim: num(st.lim, { min: 1 }) };
  const dims = el('div'), custom = controls(field('E (GPa)', I.E), field('Yield (MPa)', I.ys), field('Density (g/cm³)', I.rho)), loadBox = el('div');
  const out = el('div'), ch = chartBox(), draw = sv('svg', { viewBox: '0 0 600 110', role: 'img', 'aria-label': 'Beam sketch' });
  const shapeChips = chips(st, 'shape', [['rect', 'Rectangle'], ['round', 'Round bar'], ['tube', 'Tube'], ['box', 'Box'], ['ibeam', 'I-section']], () => { store.set('st.beam', st); render(); });
  function render() {
    const C = CASES[st.cas], m = MATS.find(x => x.id === st.mat);
    const E = st.mat === 'custom' || !m ? st.E : m.E, ys = st.mat === 'custom' || !m ? st.ys : m.ys, rho = st.mat === 'custom' || !m ? st.rho : (m.rho || 7.85);
    custom.hidden = st.mat !== 'custom';
    dims.replaceChildren(controls(...({ rect: [['Width b', I.b], ['Depth h', I.h]], round: [['Diameter', I.d]], tube: [['Outside Ø', I.d], ['Wall t', I.t]], box: [['Width b', I.b], ['Depth h', I.h], ['Wall t', I.t]], ibeam: [['Flange width b', I.b], ['Depth h', I.h], ['Flange tf', I.tf], ['Web tw', I.tw]] })[st.shape].map(([l, n]) => field(l + ' (mm)', n))));
    loadBox.replaceChildren(C.udl ? field('Uniform load (N/mm = kN/m)', I.w) : field('Point load (N)', I.P));
    const S = section(st), EI = E * 1000 * S.I, wSelf = st.self ? S.A * rho * 1e-6 * 9.81 : 0; // N/mm
    const P = C.udl ? 0 : st.P, w = (C.udl ? st.w : 0) + wSelf, L = st.L;
    // superpose self-weight as UDL of the same support type
    const udlCase = { cantP: 'cantW', cantW: 'cantW', ssP: 'ssW', ssW: 'ssW', ffP: 'ffW', ffW: 'ffW' }[st.cas];
    const yAt = x => (C.udl ? 0 : C.y(x, P, 0, L, EI)) + CASES[udlCase].y(x, 0, w, L, EI);
    const pts = []; for (let i = 0; i <= 80; i++) { const x = L * i / 80; pts.push([x, yAt(x)]); }
    const ymax = Math.max(...pts.map(p => p[1])), M = (C.udl ? 0 : C.M(P, 0, L)) + CASES[udlCase].M(0, w, L), sig = M * S.c / S.I, limit = L / st.lim;
    const legend = lineChart(ch.svg, [{ pts: pts.map(([x, y]) => [x, -y]), label: 'Deflection', fill: true }], { xlab: 'Position (mm)', ylab: 'Deflection (mm)', unit: 'mm', H: 200, hlines: [{ y: -limit, label: `L/${st.lim} = ${fmt(limit, 2)} mm` }] });
    const sf = ys ? ys / sig : null;
    out.replaceChildren(tiles(tile('Max deflection', fmt(ymax, ymax < 1 ? 3 : 2), 'mm', `limit L/${st.lim} = ${fmt(limit, 2)} mm`), tile('Max bending moment', fmt(M / 1000, 1), 'N·m'), tile('Max bending stress', fmt(sig, 1), 'MPa', `at ${fmt(S.c, 1)} mm from the axis`),
      tile('Safety factor on yield', sf ? fmt(sf, 2) : '–', '', ys ? `yield ${ys} MPa` : 'no yield value'), tile('Second moment I', fmt(S.I / 1e4, 2), 'cm⁴', S.label), tile('Section modulus Z', fmt(S.I / S.c / 1000, 2), 'cm³'),
      tile('Mass', fmt(S.A * rho / 1000, 2), 'kg/m', `area ${fmt(S.A, 0)} mm²${st.self ? ' · self-weight included' : ''}`), tile('Stiffness EI', fmt(EI / 1e9, 2), 'kN·m²')),
      ymax > limit ? verdict(`Deflection ${fmt(ymax, 2)} mm exceeds L/${st.lim}. Deflection scales with 1/I: a ${fmt(Math.cbrt(ymax / limit), 2)}× deeper rectangle would meet it.`, 'bad') : verdict(`Within L/${st.lim}.`, 'good'),
      sf != null && sf < 1.5 ? verdict(`Safety factor ${fmt(sf, 2)} on yield is low.`, 'bad') : null);
    // sketch
    const x0 = 60, x1 = 540, yb = 50, g = [sv('line', { x1: x0, x2: x1, y1: yb, y2: yb, stroke: INK, 'stroke-width': 6, 'stroke-linecap': 'round' })];
    const pin = x => sv('polygon', { points: `${x},${yb + 4} ${x - 10},${yb + 22} ${x + 10},${yb + 22}`, fill: 'none', stroke: INK, 'stroke-width': 1.6 });
    const wall = x => [sv('line', { x1: x, x2: x, y1: yb - 26, y2: yb + 26, stroke: INK, 'stroke-width': 2 }), ...[0, 1, 2, 3, 4].map(i => sv('line', { x1: x, x2: x + (x < 300 ? -8 : 8), y1: yb - 22 + i * 11, y2: yb - 14 + i * 11, stroke: DIM }))];
    if (C.fixed === 'left') g.push(...wall(x0)); else if (C.fixed === 'pin') g.push(pin(x0), pin(x1)); else g.push(...wall(x0), ...wall(x1));
    const arrow = x => [sv('line', { x1: x, x2: x, y1: 10, y2: yb - 6, stroke: 'var(--series-2)', 'stroke-width': 2 }), sv('path', { d: `M${x - 5} ${yb - 14} L${x} ${yb - 5} L${x + 5} ${yb - 14}`, fill: 'none', stroke: 'var(--series-2)', 'stroke-width': 2 })];
    if (C.udl) for (let i = 0; i <= 10; i++) g.push(...arrow(x0 + (x1 - x0) * i / 10).map(n => (n.setAttribute('y1', 24), n)));
    else g.push(...arrow(C.fixed === 'left' ? x1 : (x0 + x1) / 2));
    g.push(sv('text', { x: 300, y: 100, 'text-anchor': 'middle', fill: DIM, 'font-size': 11, text: `L = ${fmt(L)} mm · ${C.udl ? `${fmt(st.w, 2)} N/mm` : `${fmt(P)} N`}` }));
    draw.replaceChildren(...g);
  }
  bind('st.beam', st, I, render); render();
  return card('Beam deflection and stress', 'standard load cases', el('div', { class: 'chart-wrap' }, draw),
    controls(field('Load case', I.cas), field('Span L (mm)', I.L), loadBox, field('Material', I.mat), field('Deflection limit L/', I.lim)), custom,
    el('div', { class: 'field', style: 'margin-bottom:10px' }, 'Section', shapeChips), dims, el('label', { class: 'toggle' }, I.self, ' Include self-weight'),
    out, ch.node, note('Euler–Bernoulli beam formulas (Roark). Bending only: shear deflection matters for short, deep beams (L/h below about 10) and for composite or sandwich sections. Check local buckling of thin walls and flanges separately.'));
}

// ---------- bonded single-lap joint (Volkersen) ----------
function jointCard() {
  const st = state('st.joint', { adh: '', tauA: 25, G: 0.8, ta: 0.2, L: 25, b: 25, P: 5000, E1: 70, t1: 2, E2: 70, t2: 2, sf: 2 });
  const I = { adh: sel(st.adh, [['', 'Custom']]), tauA: num(st.tauA, { min: 0.1 }), G: num(st.G, { min: 0.01 }), ta: num(st.ta, { min: 0.01 }), L: num(st.L, { min: 1 }), b: num(st.b, { min: 1 }), P: num(st.P, { min: 0 }),
    E1: num(st.E1, { min: 0.1 }), t1: num(st.t1, { min: 0.1 }), E2: num(st.E2, { min: 0.1 }), t2: num(st.t2, { min: 0.1 }), sf: num(st.sf, { min: 1 }) };
  ready.then(() => { I.adh.replaceChildren(U.opt('', 'Custom lap shear', !st.adh), ...ADH.map(a => U.opt(a.id, `${a.brand} ${a.product}${a.variant ? ' ' + a.variant : ''} · ${a.properties.lapShear_MPa.value} MPa`, a.id === st.adh))); render(); });
  const out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    const a = ADH.find(x => x.id === st.adh), tauA = a ? a.properties.lapShear_MPa.value : st.tauA;
    I.tauA.disabled = !!a; if (a) I.tauA.value = tauA;
    const k1 = st.E1 * 1000 * st.t1, k2 = st.E2 * 1000 * st.t2, lam = Math.sqrt(st.G * 1000 / st.ta * (1 / k1 + 1 / k2)); // 1/mm
    const avg = st.P / (st.b * st.L), half = lam * st.L / 2;
    // Volkersen distribution (general, unequal adherends)
    const r = k1 / k2, tau = x => avg * half * (Math.cosh(lam * x) / Math.sinh(half) + ((1 - r) / (1 + r)) * Math.sinh(lam * x) / Math.cosh(half)); // x from centre
    const pts = []; for (let i = 0; i <= 80; i++) { const x = -st.L / 2 + st.L * i / 80; pts.push([x + st.L / 2, tau(x)]); }
    const peak = Math.max(...pts.map(p => Math.abs(p[1]))), Leff = 6 / lam;
    const cap = tauA * st.b * Math.min(st.L, Leff * 1.1) / st.sf; // joint load at allowable average stress over the effective length
    const s1 = st.P / (st.b * st.t1), s2 = st.P / (st.b * st.t2);
    leg.replaceChildren(lineChart(ch.svg, [{ pts, label: 'Adhesive shear stress', fill: true }], { xlab: 'Position along overlap (mm)', ylab: 'Shear stress (MPa)', unit: 'MPa', H: 200, y0: 0, hlines: [{ y: avg, label: `average ${fmt(avg, 2)} MPa`, color: DIM }] }) || '');
    out.replaceChildren(tiles(tile('Average shear', fmt(avg, 2), 'MPa', `P / (b × L)`), tile('Peak shear (Volkersen)', fmt(peak, 2), 'MPa', `${fmt(peak / avg, 2)}× average`), tile('Lap-shear strength', fmt(tauA, 1), 'MPa', a ? 'data sheet (test average)' : 'entered'),
      tile('Safety factor', fmt(tauA / avg, 2), '', `on average stress, target ${st.sf}`), tile('Effective overlap', fmt(Leff, 1), 'mm', 'about 6/λ: more overlap adds little'), tile('Load for target SF', fmt(cap / 1000, 2), 'kN'),
      tile('Adherend stress', `${fmt(s1, 0)} / ${fmt(s2, 0)}`, 'MPa', 'P / (b × t), each side')),
      tauA / avg < st.sf ? verdict(`Safety factor ${fmt(tauA / avg, 2)} is below ${st.sf}: widen the joint${st.L < Leff ? ' or lengthen the overlap' : ''}.`, 'bad') : verdict(`Safety factor ${fmt(tauA / avg, 2)} meets ${st.sf} on average stress.`, 'good'),
      st.L > Leff * 1.2 ? verdict(`Overlap ${st.L} mm is beyond the effective length (${fmt(Leff, 0)} mm): the ends carry the load and the middle is lightly stressed. Extra overlap helps creep and durability, not static strength.`, '') : null);
  }
  bind('st.joint', st, I, render); render();
  return card('Bonded single-lap joint', 'shear stress along the overlap',
    controls(field('Adhesive', I.adh), field('Lap-shear strength (MPa)', I.tauA), field('Adhesive shear modulus G (GPa)', I.G, 'epoxies 0.5–1.5'), field('Bondline (mm)', I.ta), field('Overlap L (mm)', I.L), field('Width b (mm)', I.b), field('Load (N)', I.P), field('Target safety factor', I.sf)),
    controls(field('Adherend 1 E (GPa)', I.E1), field('Adherend 1 t (mm)', I.t1), field('Adherend 2 E (GPa)', I.E2), field('Adherend 2 t (mm)', I.t2)),
    out, ch.node, leg, note('Volkersen shear-lag model: shear only, no peel. Real single-lap joints also see peel stress at the overlap ends from the load-path offset (Goland–Reissner), which governs thick or stiff adherends. Data-sheet lap-shear values are averages from a standard test geometry: use them for comparison and apply a knock-down for temperature, humidity and surface preparation.'));
}

// ---------- units ----------
const UNITS = {
  Length: [['mm', 1], ['m', 1000], ['µm', 0.001], ['in', 25.4], ['ft', 304.8], ['thou', 0.0254]],
  Force: [['N', 1], ['kN', 1000], ['kgf', 9.80665], ['lbf', 4.448222], ['kip', 4448.222]],
  Torque: [['N·m', 1], ['N·mm', 0.001], ['kgf·m', 9.80665], ['lbf·ft', 1.355818], ['lbf·in', 0.112985]],
  'Pressure / stress': [['MPa', 1], ['bar', 0.1], ['kPa', 0.001], ['psi', 0.00689476], ['ksi', 6.89476], ['atm', 0.101325], ['inHg', 0.00338639], ['mbar', 0.0001]],
  Mass: [['kg', 1], ['g', 0.001], ['lb', 0.45359237], ['oz', 0.0283495]],
  'Areal mass': [['g/m²', 1], ['oz/yd²', 33.906], ['kg/m²', 1000], ['lb/ft²', 4882.43]],
  Energy: [['J', 1], ['kJ', 1000], ['kWh', 3.6e6], ['Wh', 3600], ['BTU', 1055.06], ['ft·lbf', 1.355818], ['cal', 4.184]],
  Power: [['W', 1], ['kW', 1000], ['hp (metric)', 735.499], ['hp (mech)', 745.7], ['BTU/h', 0.293071]],
  'CTE': [['µm/m·K', 1], ['µin/in·°F', 1.8], ['1/K ×10⁻⁶', 1]],
  Temperature: [['°C', 'C'], ['°F', 'F'], ['K', 'K']],
};
const toC = (v, u) => u === 'C' ? v : u === 'F' ? (v - 32) / 1.8 : v - 273.15, fromC = (c, u) => u === 'C' ? c : u === 'F' ? c * 1.8 + 32 : c + 273.15;
function unitsCard() {
  const st = state('st.units', { cat: 'Length', v: 1, from: 'in' });
  const cat = sel(st.cat, Object.keys(UNITS).map(k => [k, k])), v = num(st.v), from = el('select'), out = el('div');
  function opts() { const list = UNITS[st.cat]; if (!list.some(u => u[0] === st.from)) st.from = list[0][0]; from.replaceChildren(...list.map(([u]) => U.opt(u, u, u === st.from))); }
  function render() {
    const list = UNITS[st.cat], f = list.find(u => u[0] === st.from) || list[0], x = +st.v;
    out.replaceChildren(tiles(list.filter(u => u !== f).map(([u, k]) => { const y = st.cat === 'Temperature' ? fromC(toC(x, f[1]), k) : x * f[1] / k; return tile(u, fmt(y, Math.abs(y) < 1 ? 5 : Math.abs(y) < 100 ? 4 : 2), ''); })));
  }
  cat.addEventListener('change', () => { st.cat = cat.value; opts(); store.set('st.units', st); render(); });
  from.addEventListener('change', () => { st.from = from.value; store.set('st.units', st); render(); });
  v.addEventListener('input', () => { st.v = v.value; store.set('st.units', st); render(); });
  opts(); render();
  return card('Unit converter', '', controls(field('Quantity', cat), field('Value', v), field('From', from)), out);
}
// approx. conversion for steels (ISO 18265 / ASTM E140 style): HV, HB, HRC, Rm MPa
const HARD = [[100, 95, null, 320], [120, 114, null, 385], [140, 133, null, 450], [160, 152, null, 510], [180, 171, null, 575], [200, 190, null, 640], [220, 209, null, 705], [240, 228, 20.3, 770], [260, 247, 24, 835], [280, 266, 27.1, 900],
  [300, 285, 29.8, 965], [320, 304, 32.2, 1030], [340, 323, 34.4, 1095], [360, 342, 36.6, 1155], [380, 361, 38.8, 1220], [400, 380, 40.8, 1290], [420, 399, 42.7, 1350], [450, 428, 45.3, 1455], [480, 456, 47.7, 1555],
  [500, 475, 49.1, 1630], [550, 523, 52.3, 1810], [600, 570, 55.2, 1995], [650, 618, 57.8, 2180], [700, null, 60.1, null], [750, null, 62.2, null], [800, null, 64, null], [850, null, 65.8, null], [900, null, 67, null]];
function hardnessCard() {
  const st = state('st.hard', { scale: 'HRC', v: 40 });
  const COL = { HV: 0, HB: 1, HRC: 2, Rm: 3 };
  const scale = sel(st.scale, [['HV', 'Vickers HV'], ['HB', 'Brinell HB'], ['HRC', 'Rockwell C'], ['Rm', 'Tensile strength (MPa)']]), v = num(st.v), out = el('div'), table = el('div', { class: 'table-wrap' });
  function render() {
    const c = COL[st.scale], rows = HARD.filter(r => r[c] != null), x = +st.v;
    let res = null;
    for (let i = 1; i < rows.length; i++) if (x >= rows[i - 1][c] && x <= rows[i][c]) { const f = (x - rows[i - 1][c]) / (rows[i][c] - rows[i - 1][c]); res = rows[i].map((y, j) => y == null || rows[i - 1][j] == null ? null : rows[i - 1][j] + f * (y - rows[i - 1][j])); }
    out.replaceChildren(res ? tiles(['HV', 'HB', 'HRC', 'Rm'].filter(k => k !== st.scale).map(k => tile(k === 'Rm' ? 'Tensile strength' : k, res[COL[k]] == null ? '–' : fmt(res[COL[k]], k === 'HRC' ? 1 : 0), k === 'Rm' ? 'MPa' : ''))) : verdict('Outside the conversion range for this scale.', 'bad'));
    table.replaceChildren(el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['HV', 'HB', 'HRC', 'Rm (MPa)'].map(h => el('th', { text: h })))),
      el('tbody', {}, HARD.map(r => el('tr', { class: res && Math.abs(r[0] - res[0]) <= 15 ? 'hl' : '' }, r.map(y => el('td', { class: 'num', text: y == null ? '–' : fmt(y, 1) })))))));
  }
  bind('st.hard', st, { scale, v }, render); render();
  return card('Hardness conversion', 'steels, approximate', controls(field('Scale', scale), field('Value', v)), out, el('details', { class: 'th-press' }, el('summary', { text: 'Conversion table' }), table),
    note('Approximate conversions for unalloyed and low-alloy steels (ISO 18265 / ASTM E140 tables). Not valid for stainless, non-ferrous or case-hardened parts: convert only when you cannot test on the required scale.'));
}

$('#view-struct').replaceChildren(el('div', { class: 'tk-grid' }, el('div', { class: 'tk-col' }, beamCard()), el('div', { class: 'tk-col' }, jointCard())));
$('#view-units').replaceChildren(el('div', { class: 'tk-grid' }, el('div', { class: 'tk-col' }, unitsCard()), el('div', { class: 'tk-col' }, hardnessCard())));
})();
