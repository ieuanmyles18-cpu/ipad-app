/* Composite › Manufacture › Resin infusion & RTM: Darcy fill time and flow front for vacuum infusion (linear, with flow
   medium, or from a point gate) and RTM injection with the mould clamp force; fibre compaction under vacuum (fibre volume,
   thickness, resin needed, and the thickness gradient while filling); permeability from a flow-front test. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow } = window.CMS.fk;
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
  const k = [title(16, 18, s.mode === 'radial' ? 'Point gate: resin spreads in a circle' : s.mode === 'rtm' ? 'RTM: resin pushed into a closed mould' : 'Linear infusion: inlet one end, vent the other')];
  const x0 = 40, x1 = 400, y0 = 52, h = 70, mid = (x0 + x1) / 2, still = MO.still();
  if (s.mode === 'radial') {
    const cx = mid, cy = y0 + 62, R = 70;
    k.push(rect(x0, y0 - 6, x1 - x0, 136, '#2e3540', { s: C.STEEL }), sv('circle', { cx, cy, r: 4, fill: C.AMBER }));
    const circ = sv('circle', { cx, cy, r: R, fill: '#b8862b', 'fill-opacity': 0.55, stroke: C.AMBER, 'stroke-width': 1.5 });
    if (!still) circ.append(sv('animate', { attributeName: 'r', values: `4;${R * 0.55};${R * 0.8};${R}`, keyTimes: '0;0.25;0.6;1', dur: '6s', repeatCount: 'indefinite' }));
    k.push(circ, rect(x1 - 26, y0 - 6, 20, 136, '#3a4556', { s: C.STEEL }), T(x1 - 16, y0 + 144, 'vent', { s: 10 }), T(cx, y0 + 144, 'gate at the centre', { s: 10 }));
    k.push(ii(cx + 10, cy - 24, 'rfinlet'), ii(x1 - 34, y0 + 12, 'rfvent'), ii(cx + R * 0.7, cy + R * 0.7 - 6, 'rffront'));
    if (s.fab === 'media') k.push(ii(x0 + 10, y0 + 2, 'rfmedia'));
  } else {
    const mould = s.mode === 'rtm';
    k.push(rect(x0, y0 + h, x1 - x0, 14, '#56657c', { s: C.STEEL }));
    if (mould) k.push(rect(x0, y0 - 18, x1 - x0, 18, '#56657c', { s: C.STEEL }), T(mid, y0 - 6, 'upper mould half', { s: 10, c: C.INK }));
    else k.push(path(`M${x0 - 8} ${y0 + h} Q${x0} ${y0 - 6} ${x0 + 20} ${y0 - 6} L${x1 - 20} ${y0 - 6} Q${x1} ${y0 - 6} ${x1 + 8} ${y0 + h}`, { c: C.BLUE, w: 2 }), T(mid, y0 - 12, 'vacuum bag', { s: 10, c: C.BLUE }));
    k.push(rect(x0 + 20, y0 + 8, x1 - x0 - 40, h - 8, '#3a4556'));
    for (let i = 1; i < 6; i++) k.push(ln(x0 + 20, y0 + 8 + i * (h - 8) / 6, x1 - 20, y0 + 8 + i * (h - 8) / 6, { c: '#4a5568', w: 0.8 }));
    // wet region: grows as √t (keyTimes spaced so the front slows down)
    const wet = rect(x0 + 20, y0 + 8, x1 - x0 - 40, h - 8, '#b8862b', { op: 0.6 });
    if (!still) { const fr = [0, 0.25, 0.5, 0.75, 1]; wet.append(sv('animate', { attributeName: 'width', values: fr.map(f => (f * (x1 - x0 - 40)).toFixed(1)).join(';'), keyTimes: fr.map(f => (f * f).toFixed(4)).join(';'), dur: '7s', repeatCount: 'indefinite' })); }
    k.push(wet);
    if (s.fab === 'media' && !mould) k.push(path(`M${x0 + 20} ${y0 + 6} L${x1 - 50} ${y0 + 6}`, { c: '#7fd1a8', w: 3, d: '2 2' }), T(x0 + 24, y0 + 2, 'flow medium', { a: 'start', s: 9.5, c: '#7fd1a8' }), ii(x0 + 104, y0 - 8, 'rfmedia'));
    k.push(sv('circle', { cx: x0 + 10, cy: y0 + 4 + h / 2, r: 7, fill: C.AMBER }), sv('circle', { cx: x1 - 10, cy: y0 + 4 + h / 2, r: 7, fill: '#9aa4b2' }));
    k.push(...MO.dots(`M${x0 - 30} ${y0 + 4 + h / 2} L${x0 + 6} ${y0 + 4 + h / 2}`, { n: 3, dur: 1.4, r: 2.4, c: C.AMBER }), ...MO.dots(`M${x1 - 6} ${y0 + 4 + h / 2} L${x1 + 30} ${y0 + 4 + h / 2}`, { n: 3, dur: 1.4, r: 2, c: '#cfd6df' }));
    k.push(T(x0 + 10, y0 + h + 30, mould ? `inject ${s.Pinj} bar` : 'resin in', { s: 10, c: C.AMBER }), T(x1 - 10, y0 + h + 30, mould ? 'vent' : 'to vacuum', { s: 10 }));
    k.push(...dimL(x0 + 20, y0 + h + 42, x1 - 20, y0 + h + 42), T(mid, y0 + h + 56, `flow length ${s.L} mm`, { s: 10, c: C.INK }));
    k.push(ii(x0 + 2, y0 + h / 2 - 16, 'rfinlet'), ii(x1 - 18, y0 + h / 2 - 16, 'rfvent'), ii(mid - 8, y0 + 18, 'rffront'), mould ? ii(mid + 60, y0 - 18, 'rfclamp') : ii(mid + 50, y0 - 26, 'rfbag'));
  }
  k.push(...results(450, 52, [['fill time', `${fmt(c.tmin, c.tmin < 10 ? 1 : 0)} min`, c.frac < 0.5 ? C.GREEN : c.frac < 0.8 ? C.AMBER : C.RED], ['of the gel time', `${fmt(c.frac * 100, 0)}%`], s.mode === 'rtm' ? ['mould clamp', `${fmt(c.clamp / 1000, 1)} kN`] : ['driving pressure', `${fmt(c.dP / 1e5, 2)} bar`]]));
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
  const k = [title(16, 18, 'Dry stack under the bag, then wet')];
  const x0 = 40, x1 = 380, base = 150, still = MO.still(), hd = Math.min(70, c.h * 14 + 20), hw = Math.min(64, c.h * 12), hi = Math.min(76, c.hin * 12);
  k.push(rect(x0, base, x1 - x0, 14, '#56657c', { s: C.STEEL }));
  // left half: during fill (thick at the inlet, thin at the front); right half: after fill and bleed
  k.push(path(`M${x0} ${base} L${x0} ${base - hi} L${(x0 + x1) / 2 - 10} ${base - hw} L${(x0 + x1) / 2 - 10} ${base} Z`, { f: '#b8862b', op: 0.7, c: C.AMBER }), T(x0 + 4, base - hi - 6, 'inlet, while filling', { a: 'start', s: 9.5, c: C.AMBER }));
  const st0 = rect((x0 + x1) / 2 + 10, base - hw, (x1 - x0) / 2 - 10, hw, '#3a4556', { s: C.STEEL });
  if (!still) { st0.append(sv('animate', { attributeName: 'height', values: `${hd};${hw};${hw}`, keyTimes: '0;0.4;1', dur: '4s', repeatCount: 'indefinite' }), sv('animate', { attributeName: 'y', values: `${base - hd};${base - hw};${base - hw}`, keyTimes: '0;0.4;1', dur: '4s', repeatCount: 'indefinite' })); }
  k.push(st0, T((x0 + x1) / 2 + 14, base - hw - 6, 'after vacuum: compacted', { a: 'start', s: 9.5 }));
  k.push(...[0, 1, 2, 3].map(i => arrow((x0 + x1) / 2 + 30 + i * 40, base - hw - 34, (x0 + x1) / 2 + 30 + i * 40, base - hw - 14, C.BLUE, 1.4)).flat(), T((x0 + x1) / 2 + 90, base - hw - 40, `${fmt(Math.min(s.P, ATM), 2)} bar on the stack`, { s: 10, c: C.BLUE }));
  k.push(...dimL(x1 + 12, base, x1 + 12, base - hw), T(x1 + 18, base - hw / 2 + 4, `${fmt(c.h, 2)} mm`, { a: 'start', s: 10.5, c: C.INK }));
  k.push(...results(470, 52, [['fibre volume', `${fmt(c.Vf * 100, 1)}%`], ['thickness', `${fmt(c.h, 2)} mm`], ['resin to mix', `${fmt(c.resin, 0)} g`]]));
  k.push(ii(x0 + 6, base - hi - 30, 'rfgrad'), ii((x0 + x1) / 2 + 160, base - hw - 50, 'rfcomp'));
  return mk(600, 180, 'Compaction and laminate thickness', k);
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
  const x0 = 40, x1 = 420, y0 = 50, h = 50, xmax = Math.max(...c.pts.map(p => p[1])) * 1.1, X = x => x0 + 20 + x / xmax * (x1 - x0 - 40);
  k.push(rect(x0, y0, x1 - x0, h, '#3a4556', { s: C.STEEL }), rect(x0, y0 - 8, x1 - x0, 8, C.BLUE, { op: 0.25 }));
  const wet = rect(x0 + 20, y0, 0, h, '#b8862b', { op: 0.6 }); const last = c.pts[c.pts.length - 1];
  if (!MO.still()) wet.append(sv('animate', { attributeName: 'width', values: [0, ...c.pts.map(p => (X(p[1]) - x0 - 20).toFixed(1))].join(';'), keyTimes: [0, ...c.pts.map(p => (p[0] / last[0]).toFixed(4))].join(';'), dur: '6s', repeatCount: 'indefinite' }));
  else wet.setAttribute('width', X(last[1]) - x0 - 20);
  k.push(wet, sv('circle', { cx: x0 + 10, cy: y0 + h / 2, r: 6, fill: C.AMBER }));
  c.pts.forEach(([t, x], i) => k.push(ln(X(x), y0 + h, X(x), y0 + h + 10, { c: C.INK }), T(X(x), y0 + h + 22 + (i % 2) * 12, `${fmt(t, t < 10 ? 1 : 0)} min`, { s: 9 })));
  k.push(T(x0 + 4, y0 + h + 52, 'front position marked on the bag at each time', { a: 'start', s: 10 }));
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
