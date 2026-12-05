/* Mechanical: Composite joints (Joints group). Bolted joints in fibre-reinforced laminates: bearing, net tension and
   shear-out with geometry rules and a countersink check; clamp-up pressure under washers; and a reference card.
   First estimates with typical allowables: use test data for the laminate, environment and fastener. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);

const DIM = 'var(--text-secondary)', INK = 'var(--text-primary)', STEEL = '#aab6c6', GREEN = '#5fd38d', AMBER = '#fbb315', RED = '#ff6b6b', LAM = '#3f6f94', METAL = '#c9d3df';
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
const MATK = new Set(['lam', 'Fbr', 'Foht', 'tau', 'kf']); // material choices: kept when a load case is picked
const presetRow = (key, st, I, P, render, k = 'preset') => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: 'Load case (sets geometry and loads; material is chosen below)' }), chips(st, k, Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st[k]]; for (const [f, v] of Object.entries(p)) if (f !== 'name' && !MATK.has(f)) { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const uCol = u => u <= 0.8 ? GREEN : u <= 1 ? AMBER : RED;
const rule = (v, good, ok) => v >= good ? 'good' : v >= ok ? 'warn' : 'bad';

// ---------- bolted laminate ----------
function cjCalc(s) {
  const t = s.t, d = s.d, w = s.w, e = s.e, kf = s.kf, ks = s.shear === 'single' ? 0.8 : 1, cs = s.cs || 0;
  const teff = Math.max(0, t - cs / 2), P = s.P * 1000;
  const Pbr = s.Fbr * d * teff * ks * kf, Pnt = s.Foht * w * t * kf, Pso = 2 * Math.max(0, e - d / 2) * t * s.tau * kf;
  const modes = [['bearing', 'Bearing', Pbr], ['net', 'Net tension', Pnt], ['shear', 'Shear-out', Pso]], min = modes.reduce((a, m) => m[2] < a[2] ? m : a);
  return { t, d, w, e, ks, kf, cs, teff, P, Pbr, Pnt, Pso, modes, gov: min[0], Pmin: min[2], MS: min[2] / P - 1, wd: w / d, ed: e / d, dt: d / t, cst: cs / t,
    sbr: P / (d * teff), snt: P / (w * t) };
}
// typical design allowables (illustration only): bearing, open-hole tension (gross), shear-out
const LAMS = { cqi: ['Carbon/epoxy UD, quasi-isotropic', 700, 320, 150], cfab: ['Carbon/epoxy fabric, quasi-isotropic', 650, 280, 140], c0: ['Carbon/epoxy, 0°-heavy (50/40/10)', 600, 450, 70], glass: ['Glass/epoxy woven', 400, 180, 90], custom: ['Type the allowables below'] };
const CPRE = {
  qi: { name: 'Double-shear lug, Ø6.35', lam: 'cqi', t: 4, d: 6.35, w: 32, e: 19, P: 7, Fbr: 700, Foht: 320, tau: 150, kf: 0.8, shear: 'double', cs: 0 },
  csk: { name: 'Countersunk skin, single shear', t: 2.5, d: 4.8, w: 24, e: 12, P: 3, Fbr: 650, Foht: 320, tau: 150, kf: 0.8, shear: 'single', cs: 1.5 },
  zero: { name: 'Short edge distance', t: 4, d: 6.35, w: 32, e: 14, P: 7, Fbr: 600, Foht: 450, tau: 60, kf: 0.8, shear: 'double', cs: 0 },
  glass: { name: 'Thick plate, Ø8', t: 5, d: 8, w: 40, e: 24, P: 6, Fbr: 400, Foht: 180, tau: 90, kf: 0.8, shear: 'double', cs: 0 },
};
function jointCard() {
  const st = state('mech.cjoint', Object.assign({ preset: 'qi' }, CPRE.qi));
  const I = { lam: sel(st.lam || 'custom', Object.entries(LAMS).map(([k, v]) => [k, v[0]])), t: num(st.t, { min: 0.1 }), d: num(st.d, { min: 1 }), w: num(st.w, { min: 1 }), e: num(st.e, { min: 0.5 }), P: num(st.P, { min: 0.0001 }), Fbr: num(st.Fbr, { min: 1 }), Foht: num(st.Foht, { min: 1 }), tau: num(st.tau, { min: 1 }),
    kf: num(st.kf, { min: 0.1, max: 1.5 }), shear: sel(st.shear, [['double', 'Double shear (laminate in the middle)'], ['single', 'Single shear (lap joint)']]), cs: num(st.cs, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = cjCalc(st);
    ctl.replaceChildren(controls(field('Laminate', I.lam), field('Bearing strength (MPa)', I.Fbr, 'design value'), field('Open-hole tension, gross (MPa)', I.Foht), field('Shear-out strength (MPa)', I.tau), field('Environment knock-down', I.kf, 'hot/wet ≈ 0.7–0.8'), field('Laminate thickness t (mm)', I.t), field('Fastener diameter d (mm)', I.d, '6.35 = 1/4 in'), field('Pitch or strip width w (mm)', I.w, 'per fastener'), field('Edge distance e (mm)', I.e, 'hole centre to edge, in the load direction'),
      field('Load per fastener P (kN)', I.P, 'factored'), field('Shear', I.shear), field('Countersink depth (mm)', I.cs, '0 = protruding head'),));
    const nm = { bearing: 'bearing', net: 'net tension', shear: 'shear-out' };
    out.replaceChildren(tiles(tile('Joint strength', fmt(c.Pmin / 1000, 2), 'kN', `governed by ${nm[c.gov]}`), tile('Margin of safety', fmt(c.MS, 2), '', 'strength ÷ load − 1'),
      tile('Bearing stress', fmt(c.sbr, 0), 'MPa', `P ÷ (d·t${c.cs ? 'eff' : ''})`), tile('Gross tension stress', fmt(c.snt, 0), 'MPa', 'P ÷ (w·t)'), tile('w/d', fmt(c.wd, 1), '', 'aim 4–6'), tile('e/d', fmt(c.ed, 1), '', 'aim ≥ 3')),
      c.MS < 0 ? verdict(`Fails by ${nm[c.gov]} at ${fmt(c.Pmin / 1000, 2)} kN: under the ${fmt(st.P, 2)} kN load.`, 'bad') : verdict(`Strength ${fmt(c.Pmin / 1000, 2)} kN, governed by ${nm[c.gov]}.`, c.MS < 0.15 ? 'warn' : 'good'),
      c.gov !== 'bearing' ? verdict(`Aim for bearing to govern: it fails gradually, while ${nm[c.gov]} is sudden. ${c.gov === 'net' ? 'Widen the pitch (w/d 5–6) or use a smaller fastener.' : 'Increase the edge distance to e/d ≥ 3 or add ±45° plies.'}`, 'warn') : null,
      c.wd < 4 ? verdict(`w/d ${fmt(c.wd, 1)} is under 4: net tension usually governs.`, 'warn') : null,
      c.ed < 2.5 ? verdict(`e/d ${fmt(c.ed, 1)} is under 2.5: shear-out and cleavage likely.`, 'bad') : null,
      c.cst > 2 / 3 ? verdict(`Countersink ${fmt(c.cst * 100, 0)}% of the thickness: a knife edge. Keep it under about 2/3 of t, ideally under 1/2, or use a thicker local pad.`, 'bad') : c.cst > 0.5 ? verdict(`Countersink ${fmt(c.cst * 100, 0)}% of the thickness: acceptable but bearing strength falls.`, 'warn') : null,
      c.dt < 1 ? note(`d/t ${fmt(c.dt, 2)}: the fastener is thin for the laminate and bends, loading the hole unevenly; d/t of 1–2 works best.`) : null);
    fig.replaceChildren(jointSvg(st, c));
  }
  I.lam.addEventListener('change', () => { const L = LAMS[I.lam.value]; if (L[1]) [['Fbr', L[1]], ['Foht', L[2]], ['tau', L[3]]].forEach(([k, v]) => { st[k] = v; I[k].value = v; }); });
  for (const k of ['Fbr', 'Foht', 'tau']) I[k].addEventListener('input', () => { st.lam = 'custom'; I.lam.value = 'custom'; });
  bind('mech.cjoint', st, I, render); render();
  return card('Bolted composite joint', 'bearing, net tension and shear-out at one fastener', presetRow('mech.cjoint', st, I, CPRE, render), ctl, fig, out,
    note('Bearing = Fbr·d·teff (× 0.8 in single shear; teff = t − half the countersink depth). Net tension = open-hole tension strength (gross, from coupons at w/d ≈ 6) × w·t. Shear-out = 2·(e − d/2)·t·τ. Each × the knock-down for environment. The values given are typical for illustration: use allowables for your laminate and fastener. With several rows, part of the load bypasses each hole and a bearing–bypass interaction applies.'));
}
function jointSvg(st, c) {
  const k = [title(16, 18, 'Plan view and the three ways it fails')];
  const Lr = st.e + 2.2 * st.w, sc = Math.min(110 / st.w, 300 / Lr), x1 = 340, x0 = x1 - Lr * sc, yc = 128, hw = st.w * sc / 2, hx = x1 - st.e * sc, r = Math.max(4, st.d * sc / 2);
  const col = m => m === c.gov ? RED : AMBER;
  k.push(sv('rect', { x: x0, y: yc - hw, width: x1 - x0, height: 2 * hw, fill: LAM, 'fill-opacity': 0.8, stroke: STEEL }));
  for (let x = x0 + 8; x < x1 - 4; x += 10) k.push(ln(x, yc - hw + 2, x - 6, yc + hw - 2, { c: '#5b86ab', w: 0.6 }));
  k.push(sv('circle', { cx: hx, cy: yc, r, fill: METAL, stroke: '#8d99ab' }));
  // failure paths
  k.push(sv('path', { d: `M${hx + r * 0.2} ${yc - r * 1.25} A${r * 1.3} ${r * 1.3} 0 0 1 ${hx + r * 0.2} ${yc + r * 1.25}`, fill: 'none', stroke: col('bearing'), 'stroke-width': 2.6 }));
  k.push(ln(hx, yc - hw, hx, yc - r, { c: col('net'), w: 2, d: '5 3' }), ln(hx, yc + r, hx, yc + hw, { c: col('net'), w: 2, d: '5 3' }));
  k.push(ln(hx, yc - r, x1, yc - r, { c: col('shear'), w: 2, d: '2 3' }), ln(hx, yc + r, x1, yc + r, { c: col('shear'), w: 2, d: '2 3' }));
  k.push(...arrow(x0 + 30, yc, x0 - 6, yc, RED, 2.2), T(x0 + 4, yc - hw - 8, `P ${fmt(st.P, 1)} kN`, { a: 'start', c: INK, s: 11, w: 600, h: 1 }));
  k.push(...dimL(hx, yc + hw + 14, x1, yc + hw + 14, `e ${fmt(st.e, 1)}`, { ly: yc + hw + 28 }), ...dimL(x0 + 44, yc - hw, x0 + 44, yc + hw, `w ${fmt(st.w, 1)}`, { lx: x0 + 50 }));
  k.push(T(hx, yc - hw - 8, `d ${fmt(st.d, 2)}`, { s: 10.5, c: INK, h: 1 }));
  k.push(ii(hx + r * 1.3 + 10, yc - r - 12, 'cjbear'), ii(hx - 12, yc - hw + 12, 'cjnet'), ii(x1 - 12, yc + r + 12, 'cjshear'), ii(x1 + 14, yc + hw + 14, 'cjedge'));
  // bars
  const bx = 400, bw = 150;
  k.push(T(bx, 52, 'Load ÷ strength', { a: 'start', s: 10.5 }));
  c.modes.forEach(([id, name, Pm], i) => {
    const y = 74 + i * 42, u = c.P / Pm, len = Math.min(1.5, u) / 1.5 * bw;
    k.push(T(bx, y, name, { a: 'start', s: 10.5, c: id === c.gov ? INK : DIM, w: id === c.gov ? 600 : null }), sv('rect', { x: bx, y: y + 6, width: bw, height: 10, rx: 3, fill: '#2a3140' }), sv('rect', { x: bx, y: y + 6, width: Math.max(2, len), height: 10, rx: 3, fill: uCol(u) }),
      ln(bx + bw / 1.5, y + 3, bx + bw / 1.5, y + 19, { c: INK, w: 1 }), T(bx + bw + 6, y + 15, `${fmt(u * 100, 0)}%`, { a: 'start', s: 10.5, c: INK }));
  });
  k.push(T(bx + bw / 1.5, 208, '100%', { s: 9.5 }), T(bx, 226, 'red path: the one that fails first', { a: 'start', s: 10 }));
  if (c.cs) k.push(T(bx, 244, `countersink ${fmt(c.cst * 100, 0)}% of t`, { a: 'start', s: 10, c: c.cst > 2 / 3 ? RED : c.cst > 0.5 ? AMBER : DIM }), ii(bx + 170, 240, 'cjcsk'));
  return mk(600, 256, 'Bolted composite joint plan view', k);
}

// ---------- clamp-up ----------
function clampCalc(s) {
  const A = Math.PI / 4 * (s.Dw ** 2 - s.dh ** 2), F = s.T * 1000 / (s.K * s.d), p = F / A, Tmax = s.pz * A * s.K * s.d / 1000;
  return { A, F, p, Tmax, u: p / s.pz };
}
function clampCard() {
  const st = state('mech.cclamp', { d: 6.35, dh: 6.45, Dw: 14, T: 8, K: 0.2, pz: 250 });
  const I = { d: num(st.d, { min: 1 }), dh: num(st.dh, { min: 1 }), Dw: num(st.Dw, { min: 2 }), T: num(st.T, { min: 0.01 }), K: num(st.K, { min: 0.05, max: 0.5 }), pz: num(st.pz, { min: 1 }) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), leg = el('div');
  function render() {
    if (st.Dw <= st.dh) st.Dw = st.dh + 1;
    const c = clampCalc(st);
    ctl.replaceChildren(controls(field('Fastener diameter d (mm)', I.d), field('Hole diameter (mm)', I.dh), field('Washer or head outer Ø (mm)', I.Dw), field('Tightening torque (N·m)', I.T), field('Nut factor K', I.K, '0.2 dry, 0.15 lubricated'), field('Allowable bearing pressure (MPa)', I.pz, 'through the thickness')));
    out.replaceChildren(tiles(tile('Clamp force', fmt(c.F / 1000, 2), 'kN', 'T ÷ (K·d)'), tile('Pressure under the washer', fmt(c.p, 0), 'MPa', `area ${fmt(c.A, 0)} mm²`), tile('Torque limit', fmt(c.Tmax, 1), 'N·m', 'at the allowable pressure')),
      c.u > 1 ? verdict(`Crushes the laminate: ${fmt(c.p, 0)} MPa is over the ${fmt(st.pz, 0)} MPa allowed. Use a larger washer or less torque.`, 'bad') : verdict(`Pressure is ${fmt(c.u * 100, 0)}% of the allowable.`, c.u > 0.85 ? 'warn' : 'good'));
    const Ds = Array.from({ length: 30 }, (_, i) => st.dh + 2 + i * (3 * st.d - st.dh) / 29);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Torque limit', pts: Ds.map(D => [D, clampCalc({ ...st, Dw: D }).Tmax]) }], { xlab: 'Washer outer Ø (mm)', ylab: 'Torque limit (N·m)', unit: 'N·m', ylo: 0, H: 180, hlines: [{ y: st.T, label: 'your torque', color: AMBER }], points: [{ x: st.Dw, y: c.Tmax, label: 'yours' }] }) || '');
  }
  bind('mech.cclamp', st, I, render); render();
  return card('Clamp-up under washers', 'tighten enough to help, not enough to crush', ctl, out, h4('Torque limit against washer size'), ch.node, leg,
    note('Clamp force from F = T/(K·d); pressure = F ÷ washer area. Carbon and glass laminates allow roughly 200–300 MPa through the thickness at room temperature, less hot/wet. Clamp-up raises bearing strength by up to about 20–30% by stopping the layers from splitting, but resin creep loses some of it over time, so use large washers, controlled torque and check after the first service period.'));
}
function refCard() {
  return card('Composite joint reference', 'fasteners, drilling and sealing',
    h4('Geometry'),
    table(['Rule', 'Typical', 'Why'], [['Pitch w/d', '4–6 (≥ 5 preferred)', 'below 4 net tension governs'], ['Edge distance e/d', '≥ 3 (2.5 minimum)', 'shear-out and cleavage'], ['Side distance', '≥ 2.5d', 'net tension at the edge'], ['d/t', '1–2', 'thin fasteners bend; thick ones waste weight'],
      ['Countersink depth', '< 1/2 t (max 2/3)', 'knife edge cuts bearing and fatigue strength'], ['Lay-up', '≥ 40% ±45°, ≥ 10% each direction', 'bearing and shear-out need off-axis plies']]),
    h4('Fasteners'),
    list(['Carbon is cathodic: use titanium, A286 or stainless (passivated) fasteners. Never bare aluminium or cadmium-plated steel against carbon; aluminium parts need a glass ply or sealant barrier.',
      'Use fasteners made for composites: large heads or washers on both faces, 100° shear-head or tension-head countersinks, lockbolts and blind bolts with a wide blind-side footprint.',
      'Avoid interference fits in carbon unless with sleeved fasteners: they split the layers. Clearance 0.03–0.1 mm is typical.',
      'Control torque: crushing and creep lose clamp-up. Do not use self-tapping screws or ordinary blind rivets in laminates.']),
    h4('Drilling'),
    list(['Sharp carbide or PCD drills, high speed and low feed; a backing board or sacrificial ply to stop exit delamination.', 'Drill undersize and ream to size for close tolerance holes; inspect for fibre breakout and delamination at entry and exit.',
      'Dust extraction for carbon dust (conductive and a health hazard); no coolant into honeycomb or foam cores.']),
    h4('Sealing and moisture'),
    list(['Wet-install fasteners with sealant or primer to keep water out and stop galvanic attack.', 'Seal the cut edges of holes and countersinks in glass laminates and panels near water.', 'Hot/wet conditions can lower bearing strength by 20–30%: test at the worst environment.']),
    note('Typical guidance from composite design practice (for example CMH-17 Volume 3 Chapter 8). Allowables must come from tests for the laminate, fastener, environment and hole quality.'));
}

$('#view-cjoint')?.replaceChildren(grid(col(jointCard(), refCard()), col(clampCard())));
window.CMS.cjoint = { cjCalc, clampCalc };
})();
