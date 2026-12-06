/* Composite › Manufacture › Resin infusion & RTM: Darcy fill time and flow front for vacuum infusion (linear, with flow
   medium, or from a point gate) and RTM injection with the mould clamp force; fibre compaction under vacuum (fibre volume,
   thickness, resin needed, and the thickness gradient while filling); permeability from a flow-front test. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, shade, hatch, sect, lead } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);
const ATM = 1.013; // bar

U.infoDefs({
  rfinlet: { t: 'Inlet (gate)', d: 'Where resin enters: a spiral tube, omega channel or a port in the mould.', use: 'Put it where the flow distance to every corner is shortest. Clamp it once the part is full so the laminate settles to its vacuum thickness.' },
  rfvent: { t: 'Vent (vacuum line)', d: 'Where air leaves and vacuum is applied, at the last point to fill.', use: 'Resin reaching the vent last means no trapped air. A resin trap before the pump catches overflow.' },
  rffront: { t: 'Flow front', d: 'The edge of the wet region. In one-dimensional flow its position grows with the square root of time: x = √(2KΔPt ÷ φμ).', use: 'It slows as it goes, so doubling the length takes four times as long. Watch for race-tracking along edges, which traps dry spots.' },
  rfmedia: { t: 'Flow medium', d: 'A coarse mesh on top of the peel ply that resin runs through quickly, then soaks down through the thickness.', use: 'Raises the effective permeability ten to a hundred times. Stop it short of the vent so the front through the laminate catches up.' },
  rfbag: { t: 'Bag and vacuum', d: 'The bag presses the dry stack with the difference between atmospheric and cavity pressure.', use: 'That pressure both drives the resin and compacts the fibres: the deeper the vacuum, the higher the fibre volume.' },
  rfcomp: { t: 'Compaction', d: 'Dry fabric squashes under pressure, non-linearly: the first fraction of a bar does most of it.', use: 'Fibre volume rises only slowly with more pressure, so infusion reaches 50–58% and an autoclave a few percent more.' },
  rfgrad: { t: 'Thickness gradient', d: 'While filling, resin pressure is near atmospheric at the inlet and near vacuum at the front, so the laminate is thicker at the inlet.', use: 'Clamp the inlet after fill and keep vacuum on: the excess resin bleeds out and the thickness evens out (debulk).' },
  rftest: { t: 'Flow-front test', d: 'Infuse a strip of the real stack, marking the front position against time.', use: 'x² against t is a straight line of slope 2KΔP ÷ φμ, which gives the permeability K for that fabric and fibre volume.' },
  rfclamp: { t: 'Mould clamp force', d: 'Injection pressure acting on the projected area pushes the mould halves apart.', use: 'The press or bolts must hold more than pressure × area, plus the force to compress the preform.' },
});

// permeability of the reinforcement at its infusion fibre volume (m²), typical
const PERM = { woven: ['Woven carbon or glass', 3e-11], ncf: ['Non-crimp fabric (biaxial)', 6e-11], ud: ['Unidirectional fabric (along fibres)', 1e-10], csm: ['Chopped strand mat (glass)', 4e-10], media: ['With flow medium on top', 1.5e-9] };
const IPRE = {
  linear: { name: 'Vacuum infusion, linear flow', mode: 'linear', fab: 'woven', K: 3e-11, mu: 300, Vf: 52, L: 250, P: 0.95, gel: 60, W: 300, r0: 6, Pinj: 3 },
  radial: { name: 'Vacuum infusion from a point gate', mode: 'radial', fab: 'media', K: 1.5e-9, mu: 300, Vf: 52, L: 600, P: 0.95, gel: 60, W: 600, r0: 6, Pinj: 3 },
  rtm: { name: 'RTM: closed mould, injection pressure', mode: 'rtm', fab: 'ncf', K: 6e-11, mu: 120, Vf: 55, L: 500, P: 0.95, gel: 30, W: 300, r0: 6, Pinj: 4 },
};
function fillCalc(s) {
  const phi = 1 - s.Vf / 100, mu = s.mu / 1000, L = s.L / 1000, r0 = s.r0 / 1000, dP = (s.mode === 'rtm' ? +s.Pinj + s.P : Math.min(s.P, ATM)) * 1e5, K = +s.K;
  const tAt = x => s.mode === 'radial' ? (x <= r0 ? 0 : phi * mu / (4 * K * dP) * (2 * x * x * Math.log(x / r0) - x * x + r0 * r0)) : phi * mu * x * x / (2 * K * dP);
  const t = tAt(L), area = s.mode === 'radial' ? Math.PI * L * L / 4 : L * s.W / 1000, clamp = s.mode === 'rtm' ? s.Pinj * 1e5 * area : 0;
  return { phi, mu, dP, K, t, tmin: t / 60, tAt, frac: t / 60 / s.gel, area, clamp, v0: K * dP / (phi * mu * L) };
}
function fillSvg(s, c) {
  const k = [title(16, 18, s.mode === 'radial' ? 'Point gate, plan view: resin spreads out in a circle' : s.mode === 'rtm' ? 'RTM in section: resin pushed into a closed mould' : 'Vacuum infusion in section: inlet one end, vent the other')];
  const still = MO.still(), RES = '#d39a36', DRY = '#c9cfd6', grow = (node, attr, a, b, dur, kt) => { if (still) { node.setAttribute(attr, b); return node; } const fr = [0, 0.25, 0.5, 0.75, 1];
    node.append(sv('animate', { attributeName: attr, values: fr.map(f => (a + f * (b - a)).toFixed(1)).join(';'), keyTimes: fr.map(kt).map(v => v.toFixed(4)).join(';'), dur: `${dur}s`, repeatCount: 'indefinite' })); return node; };
  // a pot of resin at top left feeding a hose
  const pot = (x, y, lab) => [path(`M${x} ${y} L${x + 4} ${y + 28} L${x + 36} ${y + 28} L${x + 40} ${y}`, { c: '#aab6c6', w: 1.4 }), rect(x + 3, y + 10, 34, 17, RES, { op: 0.9 }), T(x + 20, y - 4, lab, { s: 9.5, c: C.INK })];
  if (s.mode === 'radial') {
    const X0 = 30, X1 = 420, Y0 = 34, Y1 = 190, fx0 = 66, fx1 = 384, fy0 = 48, fy1 = 176, cx = (fx0 + fx1) / 2, cy = (fy0 + fy1) / 2, R = 150, id = 'rfc' + Math.random().toString(36).slice(2, 8);
    const [gd, gu] = shade('#3d4757', '#2a313c', 0, Y0, 0, Y1);
    k.push(gd, rect(X0, Y0, X1 - X0, Y1 - Y0, gu, { s: '#8d99ab', sw: 1.2, rx: 4 }), rect(X0 + 10, Y0 + 6, X1 - X0 - 20, Y1 - Y0 - 12, 'none', { s: '#e2c25a', sw: 4, rx: 4 }), rect(fx0, fy0, fx1 - fx0, fy1 - fy0, DRY, { op: 0.3 }));
    for (let x = fx0 + 8; x < fx1; x += 10) k.push(ln(x, fy0, x, fy1, { c: DRY, w: 0.6 }));
    for (let y = fy0 + 8; y < fy1; y += 10) k.push(ln(fx0, y, fx1, y, { c: DRY, w: 0.6 }));
    const front = grow(sv('circle', { cx, cy, r: 4, fill: RES, 'fill-opacity': 0.75, stroke: '#ffd38a', 'stroke-width': 1.6 }), 'r', 4, R, 7, f => f * f * (1.2 - 0.2 * f));
    k.push(sv('defs', {}, sv('clipPath', { id }, sv('rect', { x: fx0, y: fy0, width: fx1 - fx0, height: fy1 - fy0 }))), sv('g', { 'clip-path': `url(#${id})` }, front));
    k.push(rect(fx0 - 6, fy0 - 6, fx1 - fx0 + 12, fy1 - fy0 + 12, 'none', { s: '#9aa4b2', sw: 3 }), sv('circle', { cx, cy, r: 6, fill: '#1d232c', stroke: C.AMBER, 'stroke-width': 2.4 }));
    k.push(...dimL(cx, cy + 30, cx + R * 0.6, cy + 30), T(cx + R * 0.3, cy + 26, `radius ${s.L} mm`, { s: 9.5, c: C.INK, h: 1 }));
    k.push(...lead(cx, cy, cx + 60, cy - 50, 'gate (inlet from above)', { a: 'start', h: 1 }), ...lead(fx1 + 6, fy0 + 40, fx1 + 6, Y0 - 6, 'perimeter vent', { a: 'middle', h: 1 }), ...lead(X0 + 10, Y1 - 20, X0 + 2, Y1 + 12, 'sealant tape', { a: 'start' }));
    k.push(ii(cx + 14, cy - 12, 'rfinlet'), ii(fx1 - 8, fy1 - 10, 'rfvent'), ii(cx - 60, cy + 40, 'rffront'));
    if (s.fab === 'media') k.push(ii(fx0 + 10, fy0 + 10, 'rfmedia'));
  } else {
    const rtm = s.mode === 'rtm', X0 = 30, X1 = 420, fx0 = 72, fx1 = 378, fy0 = rtm ? 110 : 112, fy1 = 140, id = 'rfl' + Math.random().toString(36).slice(2, 8);
    // tool (lower mould half)
    k.push(...sect(X0, 140, X1 - X0, rtm ? 26 : 16, '#56657c'));
    if (rtm) {
      k.push(...sect(X0, 76, X1 - X0, 34, '#56657c', { ang: -45 }), rect(fx0 - 14, 104, 6, 6, '#e2c25a', { rx: 3 }), rect(fx1 + 8, 104, 6, 6, '#e2c25a', { rx: 3 }));
      for (const x of [X0 + 14, X1 - 14]) k.push(rect(x - 3, 66, 6, 108, '#9aa6b8'), rect(x - 8, 62, 16, 6, '#aab6c6'), rect(x - 8, 172, 16, 6, '#aab6c6'));
      k.push(rect(fx0 - 4, 76, 8, 36, '#14181e'), rect(fx1 - 4, 76, 8, 36, '#14181e'), ...pot(52, 38, `${s.Pinj} bar`), ...MO.pipe(`M72 66 L72 78`, RES, { w: 4, speed: 30 }), ...MO.pipe(`M${fx1} 78 L${fx1} 52 L404 52`, '#7e8a9c', { w: 4, speed: 30 }));
      k.push(T(225, 94, 'upper mould half (section)', { s: 9.5, c: C.INK, h: 1 }), T(410, 46, 'vent', { a: 'end', s: 9.5, c: C.INK }));
    } else {
      k.push(rect(X0 + 8, 132, 18, 8, '#e2c25a', { rx: 3 }), rect(X1 - 26, 132, 18, 8, '#e2c25a', { rx: 3 }));
      if (s.fab === 'media') k.push(path(Array.from({ length: 31 }, (_, i) => `${i ? 'L' : 'M'}${fx0 + i * (fx1 - 40 - fx0) / 30} ${i % 2 ? 106 : 109}`).join(' '), { c: '#7fd1a8', w: 1.4 }));
      k.push(ln(fx0, 110, fx1, 110, { c: '#e6d7b0', w: 1.6, d: '6 2' }));
      k.push(sv('circle', { cx: 58, cy: 130, r: 8, fill: '#3a2a10', stroke: C.AMBER, 'stroke-width': 2 }), sv('circle', { cx: 392, cy: 130, r: 8, fill: '#1d232c', stroke: '#9aa4b2', 'stroke-width': 2 }));
      k.push(path(`M${X0 + 10} 134 Q${X0 + 10} 104 ${X0 + 36} 102 L${X1 - 36} 102 Q${X1 - 10} 104 ${X1 - 10} 134`, { c: C.BLUE, w: 2 }), T(225, 96, 'vacuum bag', { s: 9.5, c: C.BLUE }));
      k.push(...pot(26, 38, 'resin'), ...MO.pipe('M46 66 L46 90 Q46 102 58 106 L58 122', RES, { w: 4, speed: 30 }));
      k.push(path('M380 40 L380 70 L408 70 L408 40', { c: '#aab6c6', w: 1.4 }), rect(382, 60, 24, 9, RES, { op: 0.6 }), T(394, 34, 'trap', { s: 9.5, c: C.INK }), ...MO.pipe('M392 122 L392 106 Q392 96 392 72', '#7e8a9c', { w: 4, speed: 40 }), ...MO.pipe('M408 50 L440 50', '#7e8a9c', { w: 4, speed: 40 }));
      k.push(T(438, 44, 'pump', { a: 'end', s: 9.5, c: C.INK }));
    }
    // fabric plies: wavy tows, dry; the wetted part spreads from the inlet, slowing as √t
    const plies = rtm ? 5 : 4, ph = (fy1 - fy0) / plies;
    for (let i = 0; i < plies; i++) { const y = fy0 + ph * (i + 0.5); k.push(path(Array.from({ length: 41 }, (_, j) => `${j ? 'L' : 'M'}${(fx0 + j * (fx1 - fx0) / 40).toFixed(1)} ${(y + (j % 2 ? 1.6 : -1.6) * (i % 2 ? -1 : 1)).toFixed(1)}`).join(' '), { c: DRY, w: ph * 0.55, op: 0.65 })); }
    const wet = grow(rect(fx0, fy0 - 2, 0, fy1 - fy0 + 2, RES, { op: 0.78 }), 'width', 0, fx1 - fx0, 7, f => f * f);
    k.push(sv('defs', {}, sv('clipPath', { id }, sv('rect', { x: fx0, y: fy0 - 2, width: fx1 - fx0, height: fy1 - fy0 + 2 }))), sv('g', { 'clip-path': `url(#${id})` }, wet));
    k.push(...dimL(fx0, 178 + (rtm ? 6 : 0), fx1, 178 + (rtm ? 6 : 0)), T(225, 194 + (rtm ? 6 : 0), `flow length ${s.L} mm`, { s: 10, c: C.INK }));
    k.push(...lead(fx1 - 30, fy1 - 6, fx1 - 60, rtm ? 60 : 76, 'dry fabric', { a: 'end', h: 1 }));
    if (!rtm) k.push(...lead(X0 + 17, 136, X0 + 4, 172, 'sealant tape', { a: 'start' }), T(X1 - 6, 152, 'tool', { a: 'end', s: 9.5, c: C.INK, h: 1 }), s.fab === 'media' ? T(fx0 + 4, 120, 'flow medium + peel ply', { a: 'start', s: 9, c: '#7fd1a8', h: 1 }) : null);
    k.push(ii(rtm ? 104 : 72, rtm ? 64 : 118, 'rfinlet'), ii(rtm ? fx1 + 18 : 406, rtm ? 72 : 118, 'rfvent'), ii(225, fy1 + 10 + (rtm ? 0 : 4), 'rffront'), rtm ? ii(X1 - 30, 150, 'rfclamp') : ii(300, 92, 'rfbag'));
    if (s.fab === 'media' && !rtm) k.push(ii(300, 120, 'rfmedia'));
  }
  k.push(...results(452, 52, [['fill time', `${fmt(c.tmin, c.tmin < 10 ? 1 : 0)} min`, c.frac < 0.5 ? C.GREEN : c.frac < 0.8 ? C.AMBER : C.RED], ['of the gel time', `${fmt(c.frac * 100, 0)}%`], s.mode === 'rtm' ? ['mould clamp', `${fmt(c.clamp / 1000, 1)} kN`] : ['driving pressure', `${fmt(c.dP / 1e5, 2)} bar`]]));
  return mk(600, 210, 'Resin flow in infusion or RTM', k);
}
function fillCard() {
  const st = state('comp.infill', Object.assign({ preset: 'linear' }, IPRE.linear));
  const I = { mode: sel(st.mode, [['linear', 'Linear flow (vacuum)'], ['radial', 'Point gate, radial flow (vacuum)'], ['rtm', 'RTM injection']]), fab: sel(st.fab, Object.entries(PERM).map(([k, p]) => [k, p[0]])),
    K: num(st.K, { min: 1e-15 }), mu: num(st.mu, { min: 1 }), Vf: num(st.Vf, { min: 20, max: 75 }), L: num(st.L, { min: 1 }), P: num(st.P, { min: 0.05, max: 1.01, step: 0.01 }), gel: num(st.gel, { min: 1 }), W: num(st.W, { min: 1 }), r0: num(st.r0, { min: 1 }), Pinj: num(st.Pinj, { min: 0, step: 0.5 }) };
  I.fab.addEventListener('change', () => { st.K = PERM[st.fab][1]; I.K.value = st.K; window.CMS.store.set('comp.infill', st); render(); });
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = fillCalc(st);
    ctl.replaceChildren(controls(field('Flow', I.mode), field('Reinforcement', I.fab, 'sets a typical permeability'), field('Permeability K (m²)', I.K, 'measure it: the test card below'), field('Resin viscosity (mPa·s)', I.mu, 'at the infusion temperature'),
      field('Fibre volume (%)', I.Vf), field(st.mode === 'radial' ? 'Distance to the furthest edge (mm)' : 'Flow length (mm)', I.L), st.mode === 'radial' ? field('Gate radius (mm)', I.r0) : field('Part width (mm)', I.W),
      field('Vacuum (bar below atmosphere)', I.P, '0.95 is a good pump and a tight bag'), st.mode === 'rtm' ? field('Injection pressure (bar gauge)', I.Pinj) : null, field('Resin gel time (min)', I.gel)));
    out.replaceChildren(tiles(tile('Fill time', fmt(c.tmin, c.tmin < 10 ? 1 : 0), 'min', st.mode === 'radial' ? 'φμ/4KΔP · (2R² ln(R/r₀) − R² + r₀²)' : 't = φμL² ÷ 2KΔP'), tile('Share of gel time', fmt(c.frac * 100, 0), '%', 'keep under about half'),
      tile('Driving pressure', fmt(c.dP / 1e5, 2), 'bar', st.mode === 'rtm' ? 'injection + vacuum' : 'vacuum only: at most 1 atm'), tile('Porosity φ', fmt(c.phi, 2), '', '1 − fibre volume'),
      st.mode === 'rtm' ? tile('Mould clamp force', fmt(c.clamp / 1000, 1), 'kN', `${st.Pinj} bar × ${fmt(c.area * 1e4, 0)} cm²`) : null),
      c.frac > 0.8 ? verdict('The resin will gel before the part fills. Shorten the flow (more inlets, an inlet down the middle), add flow medium, warm the resin to cut its viscosity, or use a slower hardener.', 'bad') : c.frac > 0.5 ? verdict('Fill takes over half the gel time: little margin for a leak or a cold shop.', 'warn') : null,
      st.mode !== 'rtm' && st.P < 0.9 ? note('A weak vacuum both slows the fill and lowers the fibre volume; it also leaves voids. Check the bag with a drop test (under 5 mbar in 5 minutes).') : null);
    fig.replaceChildren(fillSvg(st, c));
    const xs = Array.from({ length: 50 }, (_, i) => st.L * (i + 1) / 50);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Flow front', pts: xs.map(x => [c.tAt(x / 1000) / 60, x]) }], { xlab: 'Time (min)', ylab: st.mode === 'radial' ? 'Front radius (mm)' : 'Front position (mm)', unit: 'mm', ylo: 0, H: 180, xlo: 0, xhi: c.tmin < st.gel * 3 ? Math.max(c.tmin, st.gel * 1.12) : c.tmin,
      marks: c.tmin < st.gel * 3 ? [{ x: st.gel, label: 'gel', low: 1 }] : [], points: [{ x: c.tmin, y: st.L, label: 'full' }] }) || '');
  }
  bind('comp.infill', st, I, render); render();
  return card('Infusion and RTM fill time', 'Darcy\'s law: how long the resin takes to reach the vent', presetRow('comp.infill', st, I, IPRE, render, 'Process (changes the flow law)'), ctl, fig, out, ch.node, leg,
    note('Darcy flow at constant pressure, with the fibre bed at a fixed fibre volume; the inlet at atmospheric (or injection) pressure, the front at the cavity pressure. Permeability changes by ten times or more with fibre volume, lay-up and nesting, so measure it for the real stack. With a flow medium the front through the thickness lags the medium: keep the medium 25–50 mm short of the vent.'));
}

// ---------- compaction ----------
// fibre volume at 1 bar compaction and the stiffness exponent b: Vf = Vf1 · (P / 1 bar)^b; fibre density g/cm³
const FAB = { wc: ['Woven carbon', 0.55, 0.08, 1.78, 0.6], uc: ['UD carbon', 0.58, 0.07, 1.78, 0.6], ncfg: ['NCF glass (biaxial)', 0.52, 0.08, 2.56, 0.8], wg: ['Woven glass', 0.48, 0.09, 2.56, 0.8], csm: ['Chopped strand mat (glass)', 0.3, 0.15, 2.56, 0.45] };
const resinRho = 1.15;
function compCalc(s) {
  const [name, Vf1, b, rf, gsm0] = FAB[s.fab] || FAB.wc, P = Math.min(s.P, ATM), Vf = Math.min(0.72, Vf1 * P ** b), mf = s.n * s.gsm; // g/m²
  const h = mf / (rf * Vf) / 1000; // mm
  const Vr = h / 1000 * (1 - Vf); // m³ of resin per m² of laminate
  const resin = Vr * resinRho * 1e6 * s.A * (1 + s.waste / 100); // g
  const Pin = Math.max(0.05, P * 0.1), hin = mf / (rf * Math.min(0.72, Vf1 * Pin ** b)) / 1000; // at the inlet while filling, net compaction ~ 10%
  return { name, Vf, h, resin, hin, mass: (mf + Vr * resinRho * 1e6) * s.A / 1000, Vf1, b, rf, Wf: Vf * rf / (Vf * rf + (1 - Vf) * resinRho) };
}
function compSvg(s, c) {
  const k = [title(16, 18, 'The stack under the bag: loose, compacted by vacuum, then infused')], still = MO.still(), base = 150, RES = '#d39a36', DRY = '#c9cfd6';
  const n = Math.max(2, Math.min(8, Math.round(s.n))), hw = Math.min(64, Math.max(14, c.h * 12)), hd = Math.min(90, hw * 1.45), hi = Math.min(96, Math.max(hw + 4, c.hin * 12));
  // a stack of n wavy plies between y top and the tool, optionally wet; the top can slope (wedge while filling)
  const stack = (x0, x1, h0, h1, wet) => { const out = [path(`M${x0} ${base} L${x0} ${base - h0} L${x1} ${base - h1} L${x1} ${base} Z`, { f: wet ? RES : '#2e3540', op: wet ? 0.8 : 1, c: 'none' })];
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; out.push(path(Array.from({ length: 25 }, (_, j) => { const t = j / 24, x = x0 + t * (x1 - x0), top = h0 + (h1 - h0) * t; return `${j ? 'L' : 'M'}${x.toFixed(1)} ${(base - top * f + (j % 2 ? 1 : -1) * Math.min(2, top / n / 4) * (i % 2 ? 1 : -1)).toFixed(1)}`; }).join(' '), { c: wet ? '#f3d6a0' : DRY, w: Math.max(1, Math.min(h0, h1) / n * 0.45), op: 0.8 })); }
    return out; };
  const tool = (x0, x1) => sect(x0 - 6, base, x1 - x0 + 12, 12, '#56657c');
  const P = [[30, 140], [170, 280], [310, 420]];
  for (const [a, b] of P) k.push(...tool(a, b));
  // 1: loose dry fabric
  k.push(...stack(P[0][0], P[0][1], hd, hd, false), T((P[0][0] + P[0][1]) / 2, base + 28, 'dry, as laid', { s: 9.5, c: C.INK }));
  // 2: bag on, vacuum pulls the stack down (animated)
  const g2 = sv('g', {}, sv('g', { transform: `translate(0 ${-base})` }, ...stack(P[1][0], P[1][1], hw, hw, false)));
  if (!still) g2.append(sv('animateTransform', { attributeName: 'transform', type: 'scale', values: `1 ${hd / hw};1 1;1 1`, keyTimes: '0;0.4;1', dur: '4s', repeatCount: 'indefinite' }));
  const g2w = sv('g', { transform: `translate(0 ${base})` }, g2);
  k.push(g2w, path(`M${P[1][0] - 6} ${base} L${P[1][0] - 2} ${base - hw - 3} L${P[1][1] + 2} ${base - hw - 3} L${P[1][1] + 6} ${base}`, { c: C.BLUE, w: 1.8 }));
  for (let i = 0; i < 3; i++) k.push(MO.tug(arrow(P[1][0] + 20 + i * 35, base - hw - 28, P[1][0] + 20 + i * 35, base - hw - 8, C.BLUE, 1.4), 0, 3));
  k.push(T((P[1][0] + P[1][1]) / 2, base - hw - 34, `${fmt(Math.min(s.P, ATM), 2)} bar`, { s: 9.5, c: C.BLUE }), T((P[1][0] + P[1][1]) / 2, base + 28, 'vacuum: compacted', { s: 9.5, c: C.INK }));
  // 3: infused: thicker at the inlet while the resin flows (less net compaction), level once bled
  const wedge = sv('path', { d: `M${P[2][0]} ${base} L${P[2][0]} ${base - hi} L${P[2][1]} ${base - hw} L${P[2][1]} ${base} Z`, fill: RES, 'fill-opacity': 0.25 });
  if (!still) wedge.append(sv('animate', { attributeName: 'fill-opacity', values: '0.45;0.45;0', keyTimes: '0;0.5;1', dur: '4s', repeatCount: 'indefinite' }));
  k.push(...stack(P[2][0], P[2][1], hw, hw, true), wedge, path(`M${P[2][0] - 6} ${base} L${P[2][0] - 2} ${base - hw - 3} L${P[2][1] + 2} ${base - hw - 3} L${P[2][1] + 6} ${base}`, { c: C.BLUE, w: 1.8 }));
  k.push(T(P[2][0] + 2, base - hi - 6, 'at the inlet while filling', { a: 'start', s: 9, c: RES }), T((P[2][0] + P[2][1]) / 2, base + 28, 'infused and bled', { s: 9.5, c: C.INK }));
  k.push(...dimL(P[2][1] + 14, base, P[2][1] + 14, base - hw), T(P[2][1] + 20, base - hw / 2 + 4, `${fmt(c.h, 2)} mm`, { a: 'start', s: 10.5, c: C.INK }));
  k.push(...arrow(P[0][1] + 6, base - 30, P[1][0] - 8, base - 30, C.DIM, 1.2), ...arrow(P[1][1] + 6, base - 30, P[2][0] - 8, base - 30, C.DIM, 1.2));
  k.push(...results(494, 52, [['fibre volume', `${fmt(c.Vf * 100, 1)}%`], ['thickness', `${fmt(c.h, 2)} mm`], ['resin to mix', `${fmt(c.resin, 0)} g`]]));
  k.push(ii(P[2][0] + 14, base - hi - 24, 'rfgrad'), ii(P[1][1] - 8, base - hw - 40, 'rfcomp'));
  return mk(600, 190, 'Compaction and laminate thickness', k);
}
function compCard() {
  const st = state('comp.incomp', { fab: 'wc', n: 8, gsm: 300, P: 0.95, A: 0.5, waste: 25 });
  const I = { fab: sel(st.fab, Object.entries(FAB).map(([k, f]) => [k, f[0]])), n: num(st.n, { min: 1, step: 1 }), gsm: num(st.gsm, { min: 10 }), P: num(st.P, { min: 0.05, max: 1.01, step: 0.01 }), A: num(st.A, { min: 0.001, step: 0.1 }), waste: num(st.waste, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = compCalc(st);
    ctl.replaceChildren(controls(field('Fabric', I.fab), field('Plies', I.n), field('Areal weight per ply (g/m²)', I.gsm), field('Vacuum (bar below atmosphere)', I.P), field('Part area (m²)', I.A), field('Extra resin for lines and media (%)', I.waste, '20–40% typical')));
    out.replaceChildren(tiles(tile('Fibre volume', fmt(c.Vf * 100, 1), '%', `fibre weight ${fmt(c.Wf * 100, 0)}%`), tile('Cured thickness', fmt(c.h, 2), 'mm', `${fmt(c.h / st.n, 3)} mm per ply`), tile('Resin to mix', fmt(c.resin, 0), 'g', `includes ${st.waste}% for lines and media`),
      tile('Part mass', fmt(c.mass, 0), 'g', `${fmt(c.mass / st.A / 1000, 2)} kg/m²`), tile('At the inlet while filling', fmt(c.hin, 2), 'mm', 'clamp the inlet and bleed to even it out')),
      st.P < 0.8 ? verdict('Low vacuum: lower fibre volume, more resin, and voids. Find the leak before infusing.', 'warn') : null);
    fig.replaceChildren(compSvg(st, c));
    const ps = Array.from({ length: 50 }, (_, i) => 0.02 + i * 0.99 / 49);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Fibre volume', pts: ps.map(p => [p, Math.min(72, c.Vf1 * p ** c.b * 100)]) }], { xlab: 'Compaction pressure (bar)', ylab: 'Fibre volume (%)', unit: '%', H: 170, points: [{ x: Math.min(st.P, ATM), y: c.Vf * 100, label: 'you' }] }) || '');
  }
  bind('comp.incomp', st, I, render); render();
  return card('Compaction, thickness and resin', 'what vacuum does to the fibre volume', ctl, fig, out, ch.node, leg,
    note('Power-law compaction Vf = Vf₁·P^b with typical constants per fabric; nesting, binder and debulks shift them. Thickness = plies × areal weight ÷ (fibre density × Vf). The inlet thickness assumes about 10% of the vacuum is left as compaction there during filling; after the inlet is clamped the pressure, and the thickness, even out over time.'));
}

// ---------- permeability test ----------
function permCalc(s) {
  const pts = String(s.data).split(/\n|;/).map(l => l.trim().split(/[\s,]+/).map(Number)).filter(p => p.length >= 2 && p.every(Number.isFinite) && p[0] > 0);
  if (pts.length < 2) return { pts, ok: false };
  // least squares through the origin of x² (m²) on t (s): slope = 2KΔP ÷ φμ
  const X = pts.map(([t, x]) => [t * 60, (x / 1000) ** 2]), slope = X.reduce((a, [t, x2]) => a + t * x2, 0) / X.reduce((a, [t]) => a + t * t, 0);
  const phi = 1 - s.Vf / 100, mu = s.mu / 1000, dP = s.P * 1e5, K = slope * phi * mu / (2 * dP);
  const mean = X.reduce((a, [, x2]) => a + x2, 0) / X.length, ssr = X.reduce((a, [t, x2]) => a + (x2 - slope * t) ** 2, 0), sst = X.reduce((a, [, x2]) => a + (x2 - mean) ** 2, 0);
  return { pts, ok: true, slope, K, r2: 1 - ssr / sst };
}
function permSvg(s, c) {
  const k = [title(16, 18, 'Strip test: mark the front against time')];
  const x0 = 40, x1 = 420, y0 = 64, h = 50, xmax = Math.max(...c.pts.map(p => p[1])) * 1.1, X = x => x0 + 20 + x / xmax * (x1 - x0 - 40);
  k.push(...sect(x0 - 10, y0 + h, x1 - x0 + 20, 12, '#56657c'), rect(x0, y0, x1 - x0, h, '#2e3540'));
  for (let i = 0; i < 4; i++) { const y = y0 + h * (i + 0.5) / 4; k.push(path(Array.from({ length: 61 }, (_, j) => `${j ? 'L' : 'M'}${(x0 + j * (x1 - x0) / 60).toFixed(1)} ${(y + (j % 2 ? 1.5 : -1.5) * (i % 2 ? -1 : 1)).toFixed(1)}`).join(' '), { c: '#c9cfd6', w: h / 4 * 0.5, op: 0.6 })); }
  k.push(path(`M${x0 - 8} ${y0 + h} Q${x0 - 6} ${y0 - 4} ${x0 + 12} ${y0 - 4} L${x1 - 12} ${y0 - 4} Q${x1 + 6} ${y0 - 4} ${x1 + 8} ${y0 + h}`, { c: C.BLUE, w: 1.8 }));
  const wet = rect(x0 + 20, y0, 0, h, '#d39a36', { op: 0.75 }); const last = c.pts[c.pts.length - 1];
  if (!MO.still()) wet.append(sv('animate', { attributeName: 'width', values: [0, ...c.pts.map(p => (X(p[1]) - x0 - 20).toFixed(1))].join(';'), keyTimes: [0, ...c.pts.map(p => (p[0] / last[0]).toFixed(4))].join(';'), dur: '6s', repeatCount: 'indefinite' }));
  else wet.setAttribute('width', X(last[1]) - x0 - 20);
  k.push(wet, sv('circle', { cx: x0 + 10, cy: y0 + h / 2, r: 6, fill: C.AMBER }));
  c.pts.forEach(([t, x], i) => k.push(ln(X(x), y0 - 6, X(x), y0 + h, { c: '#ffe08a', w: 1.2, d: '3 2' }), T(X(x), y0 - 10 - (i % 2) * 11, `${fmt(t, t < 10 ? 1 : 0)} min`, { s: 9 })));
  k.push(T(x0 + 4, y0 + h + 32, 'front position marked on the bag at each time', { a: 'start', s: 10 }));
  k.push(...results(450, 50, [['permeability K', `${(c.K).toExponential(2)} m²`], ['fit r²', fmt(c.r2, 3), c.r2 > 0.97 ? C.GREEN : C.AMBER]]));
  k.push(ii(x1 - 24, y0 + 6, 'rftest'));
  return mk(600, 160, 'Permeability strip test', k);
}
function permCard() {
  const st = state('comp.inperm', { data: '1 62\n2 88\n4 124\n8 176\n12 215\n16 249', mu: 300, Vf: 52, P: 0.95 });
  const I = { data: el('textarea', { rows: 4, placeholder: 'time (min) and front position (mm) on each line' }), mu: num(st.mu, { min: 1 }), Vf: num(st.Vf, { min: 20, max: 75 }), P: num(st.P, { min: 0.05, max: 1.01, step: 0.01 }) };
  I.data.value = st.data;
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = permCalc(st);
    ctl.replaceChildren(field('Readings: time (min), front (mm)', I.data, `${c.pts.length} readings`), controls(field('Resin or test fluid viscosity (mPa·s)', I.mu), field('Fibre volume (%)', I.Vf), field('Vacuum (bar)', I.P)));
    if (!c.ok) { out.replaceChildren(verdict('Enter at least two readings of time and front position.', 'warn')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Permeability K', c.K.toExponential(2), 'm²', 'K = slope · φμ ÷ 2ΔP'), tile('Slope of x² against t', (c.slope * 1e6).toExponential(2), 'mm²/s', 'fitted through zero'), tile('Fit', fmt(c.r2, 3), 'r²', c.r2 > 0.97 ? 'a straight line: steady flow' : 'not straight: check the readings')),
      c.r2 < 0.95 ? verdict('x² is not proportional to t: the vacuum changed, the fluid warmed up, or the front race-tracked along an edge. Repeat with a sealed edge.', 'warn') : null);
    fig.replaceChildren(permSvg(st, c));
    const tm = Math.max(...c.pts.map(p => p[0]));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Readings', pts: c.pts.map(([t, x]) => [t, x * x / 100]), marks: true, dash: '1 6' }, { label: 'Darcy fit', pts: [[0, 0], [tm, c.slope * tm * 60 * 1e6 / 100]] }], { xlab: 'Time (min)', ylab: 'Front position² (cm²)', ylo: 0, H: 170 }) || '');
  }
  bind('comp.inperm', st, I, render); render();
  return card('Permeability from a flow test', 'measure K for your own fabric and stack', ctl, fig, out, ch.node, leg,
    note('Use the real stack (same plies, peel ply and flow medium if any) on a strip about 100 mm wide with sealed edges, and a fluid of known viscosity at the test temperature (resin, or silicone oil). Linear flow: x² = (2KΔP ÷ φμ)·t.'));
}

function refCard() {
  return card('Infusion and RTM reference', 'permeability, viscosity and process rules',
    h4('Typical permeability at infusion fibre volume'),
    table(['Reinforcement', 'K (m²)', 'Note'], [['Woven carbon or glass', '1×10⁻¹¹ – 1×10⁻¹⁰', 'falls fast as fibre volume rises'], ['Non-crimp fabric', '3×10⁻¹¹ – 2×10⁻¹⁰', 'stitch channels help flow'], ['UD, along the fibres', '5×10⁻¹¹ – 5×10⁻¹⁰', 'across the fibres 5–20 × lower'],
      ['Chopped strand mat', '1×10⁻¹⁰ – 1×10⁻⁹', 'low fibre volume'], ['Flow medium (mesh)', '1×10⁻⁹ – 1×10⁻⁸', 'effective, on top of the stack']]),
    h4('Infusion resin viscosity'),
    table(['Resin', 'Viscosity at 25 °C (mPa·s)'], [['Infusion epoxy', '150–400'], ['Vinyl ester', '100–300'], ['Polyester (infusion grade)', '100–250'], ['RTM epoxy at injection temperature', '50–200']]),
    h4('Rules'),
    list(['Degas the mixed resin (or let bubbles rise) and keep the inlet below the resin surface: air in the line ends up in the part.', 'Drop test the bag: close the vacuum valve, it should lose under 5 mbar in 5 minutes.', 'Flow is fastest along edges and gaps (race-tracking): fit the stack tightly to the tool edge or use edge breather deliberately as a runner.',
      'Put the vent where the front arrives last; a second vent or a moving vent clears dry spots.', 'After fill, clamp the inlet and keep the vent on vacuum until gel to bleed excess resin and even the thickness.', 'RTM: inject slowly at first to wet the preform, then raise pressure; the mould must hold pressure × area without deflecting.']),
    note('Ranges are typical published values; permeability depends strongly on the fabric architecture and fibre volume, so test your own stack.'));
}

$('#view-infuse')?.replaceChildren(grid(col(fillCard(), permCard()), col(compCard(), refCard())));
window.CMS.infuse = { fillCalc, compCalc, permCalc, PERM, FAB };
})();
