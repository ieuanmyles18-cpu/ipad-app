/* Heat › Fluids & process › Fans, pumps & ducts: where a fan or pump curve meets the system curve (operating point,
   power, speed to hit a duty, NPSH for a pump lifting from a tank), duct and pipe pressure drop from friction and fittings,
   and local exhaust ventilation: hood flow from the capture velocity and distance, transport velocity and duct size. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, shade, lead } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);
const G = 9.81;

U.infoDefs({
  fnfan: { t: 'Fan or pump curve', d: 'The pressure (or head) the machine makes at each flow, at one speed. It falls as the flow rises.', use: 'Read it from the maker\'s data. The machine runs wherever its curve crosses the system curve, not at its rating.' },
  fnsys: { t: 'System curve', d: 'The pressure the ducts or pipes need to pass each flow: any static lift plus friction, which rises with flow squared.', use: 'Twice the flow needs four times the friction pressure. A dirty filter or a closed damper makes the curve steeper.' },
  fnop: { t: 'Operating point', d: 'Where the fan or pump curve crosses the system curve.', use: 'Best near the machine\'s best efficiency point (BEP). Far to the left it runs hot and noisy; far to the right a pump can cavitate.' },
  fnstat: { t: 'Static head', d: 'The height the liquid has to be lifted, plus any pressure difference between the two tanks.', use: 'It needs pressure even at zero flow, so a pump that cannot make this head delivers nothing. Closed loops have none.' },
  fnnpsh: { t: 'NPSH', d: 'Net positive suction head: how far the pressure at the pump inlet stays above the liquid\'s vapour pressure.', use: 'Available must exceed required by about 0.5–1 m or the pump cavitates: noise, lost head and pitted impellers. Hot liquid and a suction lift eat it.' },
  fnfric: { t: 'Friction loss', d: 'Darcy: Δp = f · L/D · ρv²/2, with f from the Reynolds number and the wall roughness.', use: 'Pressure drop goes as about 1/D⁵ at a fixed flow: one size up roughly halves to thirds it.' },
  fnfit: { t: 'Fittings', d: 'Bends, tees, valves, entries and exits each lose K velocity pressures (K · ρv²/2).', use: 'In short runs the fittings dominate. Long-radius bends and gentle transitions cost far less than sharp ones.' },
  fnhood: { t: 'Capture hood', d: 'The opening that draws the contaminant in. Air speed falls off very fast in front of it.', use: 'At one diameter in front of a plain opening the speed is about 10% of the face speed. Put the hood as close as you can.' },
  fncap: { t: 'Capture velocity', d: 'The air speed needed at the source to overcome its own motion and draughts and pull it in.', use: '0.25–0.5 m/s for vapour released quietly, 0.5–1 for low-speed fume such as welding, 1–2.5 for spraying and filling, 2.5–10 for grinding.' },
  fntrans: { t: 'Transport velocity', d: 'The duct air speed that keeps dust in suspension so it does not settle and block the duct.', use: 'About 10 m/s for vapour and smoke, 15–20 for most dusts, over 23 for heavy or damp dust.' },
});

// ---------- operating point ----------
const OPRE = {
  fan: { name: 'Fan on a duct system', kind: 'fan', H0: 900, Qmax: 4000, Hs: 0, Qd: 2500, Hd: 550, speed: 100, eta: 72, rho: 1.2 },
  pump: { name: 'Pump lifting to a tank', kind: 'pump', H0: 32, Qmax: 40, Hs: 12, Qd: 25, Hd: 22, speed: 100, eta: 70, rho: 1000 },
};
const pv = Tc => 610.94 * Math.exp(17.625 * Tc / (Tc + 243.04)); // water vapour pressure, Pa
function opCalc(s) {
  const n = s.speed / 100, H0 = s.H0 * n * n, Qm = s.Qmax * n, k = (s.Hd - s.Hs) / (s.Qd * s.Qd);
  const curve = Q => H0 * (1 - (Q / Qm) ** 2), sys = Q => s.Hs + k * Q * Q, Qb = 0.6 * Qm;
  const effAt = Q => s.eta / 100 * Math.max(0, 1 - (Q / Qb - 1) ** 2);
  const Q = H0 > s.Hs ? Math.sqrt((H0 - s.Hs) / (k + H0 / (Qm * Qm))) : 0, H = Q > 0 ? sys(Q) : 0, eta = effAt(Q);
  const toPa = h => s.kind === 'pump' ? s.rho * G * h : h, Qs = Q / 3600, Pf = toPa(H) * Qs, P = eta > 0.05 ? Pf / eta : NaN;
  const nNeed = Math.sqrt((s.Hd + s.H0 * (s.Qd / s.Qmax) ** 2) / s.H0) * 100;
  const out = { n, H0, Qm, k, curve, sys, Q, H, eta, Pf, P, Qb, nNeed, effAt, ratio: Q / Qb };
  if (s.kind === 'pump') {
    const npa = (101325 - pv(s.Tl)) / (s.rho * G) - s.lift - s.sloss * (Q / s.Qd) ** 2, npr = s.npshr * Math.max(0.4, (Q / Qb) ** 2);
    Object.assign(out, { npa, npr, margin: npa - npr });
  }
  return out;
}
function opSvg(s, c) {
  const pump = s.kind === 'pump', k = [title(16, 18, pump ? 'Pump lifting from one tank to a higher one' : 'Extraction system: hood, filter, fan and stack')];
  const sp = Math.max(0.6, 2.8 / Math.max(0.15, c.Q / s.Qd)), still = MO.still(), [md, mu] = shade('#56657c', '#2f3846', 0, 0, 0, 1), [cd, cu] = shade('#6b7a90', '#3a4556', 0, 30, 0, 100);
  const surf = (x1, x2, y) => { const p = path(`M${x1} ${y} Q${(x1 * 3 + x2) / 4} ${y - 2} ${(x1 + x2) / 2} ${y} T${x2} ${y}`, { c: '#9fd3ff', w: 1.2 }); if (!still) p.append(sv('animate', { attributeName: 'd', values: [`M${x1} ${y} Q${(x1 * 3 + x2) / 4} ${y - 2} ${(x1 + x2) / 2} ${y} T${x2} ${y}`, `M${x1} ${y} Q${(x1 * 3 + x2) / 4} ${y + 2} ${(x1 + x2) / 2} ${y} T${x2} ${y}`].concat([`M${x1} ${y} Q${(x1 * 3 + x2) / 4} ${y - 2} ${(x1 + x2) / 2} ${y} T${x2} ${y}`]).join(';'), dur: '2.4s', repeatCount: 'indefinite' })); return p; };
  if (pump) {
    const yl = 150, yu = 58, pcx = 196, pcy = 150;
    // tanks with water
    k.push(rect(26, yl, 96, 38, '#2a5b8a', { op: 0.75 }), path('M24 120 L24 190 L124 190 L124 120', { c: '#8d99ab', w: 2.2 }), surf(26, 122, yl));
    k.push(rect(298, yu, 92, 26, '#2a5b8a', { op: 0.75 }), path('M296 34 L296 86 L392 86 L392 34', { c: '#8d99ab', w: 2.2 }), surf(298, 390, yu));
    // suction with a foot valve, delivery with a check valve, into the upper tank
    k.push(...MO.pipe(`M84 182 L84 108 L150 108 L150 ${pcy} L172 ${pcy}`, '#3d7fc4', { w: 7, speed: 30 / sp }), rect(78, 180, 12, 8, '#7e8a9c'));
    k.push(...MO.pipe(`M${pcx + 12} 120 L${pcx + 12} 40 L330 40 L330 52`, '#3d7fc4', { w: 7, speed: 30 / sp }), ...MO.dots('M330 50 L330 64', { n: 2, dur: 0.8, r: 1.8, c: '#cfe7ff' }));
    k.push(path(`M${pcx + 4} 72 L${pcx + 20} 88 L${pcx + 20} 72 L${pcx + 4} 88 Z`, { f: '#7e8a9c', c: '#c3ccd8', w: 1 }));
    // pump: volute casing with its outlet, coupled to a motor on a baseplate
    k.push(rect(160, 176, 112, 6, '#3a4556', { s: '#8d99ab', sw: 0.8 }), rect(pcx + 2, 116, 20, 24, cu, { s: '#aab6c6', sw: 1 }), sv('circle', { cx: pcx, cy: pcy, r: 24, fill: cu, stroke: '#aab6c6', 'stroke-width': 1.4 }), sv('circle', { cx: pcx, cy: pcy, r: 18, fill: '#1d232c' }), MO.rotor(pcx, pcy, 15, '#9fc3ea', { blades: 5, dur: 0.6 / c.n }));
    k.push(rect(220, pcy - 4, 6, 8, '#aab6c6'), rect(226, pcy - 14, 40, 28, mu, { s: '#9aa6b8', sw: 1, rx: 3 }), ...[0, 1, 2, 3].map(i => ln(232 + i * 8, pcy - 12, 232 + i * 8, pcy + 12, { c: '#1d232c', w: 1.2 })), rect(232, pcy + 14, 30, 12, '#3a4556'), rect(pcx - 10, pcy + 22, 20, 4, '#3a4556'));
    k.push(ln(410, yu, 410, yl, { c: C.AMBER }), ln(400, yu, 418, yu, { c: C.AMBER }), ln(400, yl, 418, yl, { c: C.AMBER }), ...arrow(410, 100, 410, yu + 2, C.AMBER, 1.2), ...arrow(410, 110, 410, yl - 2, C.AMBER, 1.2), T(416, 108, `static ${fmt(s.Hs, 1)} m`, { a: 'start', s: 10, c: C.AMBER }));
    k.push(...lead(84, 128, 44, 100, 'suction', { a: 'start' }), ...lead(pcx + 20, 80, 240, 80, 'check valve'), T(246, pcy + 40, 'motor', { s: 9.5, c: C.INK }), ...lead(78, 186, 40, 204, 'foot valve', { a: 'start' }), T(pcx, 198, `${fmt(c.Q, 1)} m³/h`, { s: 10.5, c: C.INK, w: 600 }));
    k.push(...results(480, 40, [['flow', `${fmt(c.Q, 1)} m³/h`], ['head', `${fmt(c.H, 1)} m`], ['shaft power', isFinite(c.P) ? `${fmt(c.P / 1000, 2)} kW` : '–'], ['NPSH margin', `${fmt(c.margin, 1)} m`, c.margin > 1 ? C.GREEN : c.margin > 0.5 ? C.AMBER : C.RED]], 15));
    k.push(ii(pcx - 28, 122, 'fnfan'), ii(392, 140, 'fnstat'), ii(60, 168, 'fnnpsh'));
    return mk(600, 210, 'Pump system', k);
  }
  // capture hood, pleated filter, centrifugal fan with its scroll casing, discharge stack
  k.push(path('M22 88 L62 108 L62 134 L22 154 Z', { f: '#3a4556', c: '#aab6c6', w: 1.4 }), ln(22, 84, 22, 158, { c: '#aab6c6', w: 3 }));
  k.push(...MO.pipe('M62 121 L104 121', '#8fa3bb', { w: 14, speed: 40 / sp }), ...MO.pipe('M142 121 L160 121 Q170 121 170 111 L170 74 Q170 64 180 64 L250 64', '#8fa3bb', { w: 14, speed: 40 / sp }));
  k.push(rect(104, 100, 38, 42, '#3a4556', { s: '#aab6c6', sw: 1.2 }), path(Array.from({ length: 11 }, (_, i) => `${i ? 'L' : 'M'}${108 + (i % 2) * 30} ${103 + i * 3.6}`).join(' '), { c: '#e2c25a', w: 1.4 }));
  k.push(rect(262, 92, 36, 26, mu, { s: '#9aa6b8', sw: 1, rx: 3 }), ...MO.pipe('M318 42 L380 42 L380 26', '#8fa3bb', { w: 14, speed: 40 / sp }), rect(366, 18, 28, 4, '#aab6c6'));
  k.push(rect(280, 34, 40, 16, cu, { s: '#aab6c6', sw: 1.2 }), sv('circle', { cx: 280, cy: 64, r: 30, fill: cu, stroke: '#aab6c6', 'stroke-width': 1.4 }), sv('circle', { cx: 280, cy: 64, r: 23, fill: '#1d232c' }), MO.rotor(280, 64, 20, '#b9c6d6', { blades: 8, dur: 0.5 / c.n }));
  for (let i = 0; i < 3; i++) k.push(...MO.dots(`M${6} ${100 + i * 14} Q30 ${110 + i * 6} 60 ${116 + i * 5}`, { n: 2, dur: sp * 0.8, r: 1.8, c: '#ffd6a8', off: i * 0.4 }));
  k.push(T(280, 136, `${fmt(c.Q, 0)} m³/h at ${fmt(c.H, 0)} Pa`, { s: 10.5, c: C.INK, w: 600 }), T(42, 172, 'hood', { s: 9.5, c: C.INK }), T(123, 156, 'filter', { s: 9.5, c: C.INK }), T(386, 60, 'stack', { a: 'start', s: 9.5, c: C.INK }), ...lead(250, 82, 216, 100, 'fan', { a: 'end' }));
  k.push(...results(440, 40, [['flow', `${fmt(c.Q, 0)} m³/h`], ['pressure', `${fmt(c.H, 0)} Pa`], ['shaft power', isFinite(c.P) ? `${fmt(c.P / 1000, 2)} kW` : '–'], ['efficiency', `${fmt(c.eta * 100, 0)}%`, c.ratio > 0.75 && c.ratio < 1.25 ? C.GREEN : C.AMBER]], 15));
  k.push(ii(244, 30, 'fnfan'), ii(186, 128, 'fnsys'), ii(372, 96, 'fnop'));
  return mk(600, 196, 'Fan system', k);
}
function opCard() {
  const st = state('heat.fnop', { preset: 'fan', ...OPRE.fan, Tl: 20, lift: 2, sloss: 0.5, npshr: 3 });
  const I = { H0: num(st.H0, { min: 0.1 }), Qmax: num(st.Qmax, { min: 0.1 }), Hs: num(st.Hs, { min: 0 }), Qd: num(st.Qd, { min: 0.01 }), Hd: num(st.Hd, { min: 0.01 }), speed: num(st.speed, { min: 10, max: 150 }), eta: num(st.eta, { min: 5, max: 95 }), rho: num(st.rho, { min: 0.1 }), Tl: num(st.Tl), lift: num(st.lift), sloss: num(st.sloss, { min: 0, step: 0.1 }), npshr: num(st.npshr, { min: 0, step: 0.1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const pump = st.kind === 'pump', hu = pump ? 'm' : 'Pa', qu = 'm³/h', c = opCalc(st);
    ctl.replaceChildren(controls(field(`Shut-off ${pump ? 'head' : 'pressure'} (${hu})`, I.H0, 'curve at zero flow'), field(`Free-flow (${qu})`, I.Qmax, 'curve at zero pressure'), field('Speed (%)', I.speed, 'of the curve\'s speed'), field('Best efficiency (%)', I.eta),
      field(`Static ${pump ? 'head' : 'pressure'} (${hu})`, I.Hs, pump ? 'lift between the liquid levels' : 'usually 0 for ducts'), field(`Duty flow (${qu})`, I.Qd), field(`System needs at duty (${hu})`, I.Hd, 'static + losses at the duty flow'), field('Density (kg/m³)', I.rho),
      ...(pump ? [field('Liquid temperature (°C)', I.Tl, 'water'), field('Suction lift (m)', I.lift, 'pump above the liquid; negative if flooded'), field('Suction line loss at duty (m)', I.sloss), field('NPSH required at BEP (m)', I.npshr, 'from the pump data')] : [])));
    out.replaceChildren(tiles(tile('Operating flow', fmt(c.Q, pump ? 1 : 0), qu, `${fmt(c.Q / st.Qd * 100, 0)}% of the duty`), tile(pump ? 'Head' : 'Pressure', fmt(c.H, pump ? 1 : 0), hu, 'where the curves cross'), tile('Shaft power', isFinite(c.P) ? fmt(c.P / 1000, 2) : '–', 'kW', `${fmt(c.eta * 100, 0)}% efficient here`),
      tile('Speed for the duty', fmt(c.nNeed, 0), '%', 'by the affinity laws'), pump ? tile('NPSH available', fmt(c.npa, 1), 'm', `needs ${fmt(c.npr, 1)} m here`) : null),
      c.Q <= 0 ? verdict(`The machine cannot make the static ${pump ? 'head' : 'pressure'} at this speed: no flow.`, 'bad') : c.ratio < 0.5 ? verdict('Running far left of the best efficiency point: recirculation, heat, noise and vibration. Use a smaller machine or lower speed.', 'warn') : c.ratio > 1.4 ? verdict('Running far right of the best efficiency point: low efficiency and, for a pump, high NPSH needed.', 'warn') : verdict('Running near the best efficiency point.', 'good'),
      pump && c.margin < 0.5 ? verdict('NPSH margin under 0.5 m: the pump will cavitate. Lower the pump, shorten or enlarge the suction line, or cool the liquid.', 'bad') : null,
      c.nNeed < 100 && c.Q > st.Qd * 1.05 ? note(`Slowing to ${fmt(c.nNeed, 0)}% hits the duty and power falls with speed cubed (about ${fmt((c.nNeed / st.speed) ** 3 * 100, 0)}% of now). A damper or throttle valve wastes that pressure instead.`) : null);
    fig.replaceChildren(opSvg(st, c));
    const qs = Array.from({ length: 41 }, (_, i) => i / 40 * Math.max(st.Qmax, c.Qm) * 1.02), ser = [{ label: `${pump ? 'Pump' : 'Fan'} at ${st.speed}%`, pts: qs.filter(q => q <= c.Qm).map(q => [q, c.curve(q)]) }, { label: 'System', pts: qs.map(q => [q, c.sys(q)]) }];
    if (st.speed !== 100) ser.push({ label: 'At 100%', dash: '5 4', pts: qs.filter(q => q <= st.Qmax).map(q => [q, st.H0 * (1 - (q / st.Qmax) ** 2)]) });
    leg.replaceChildren(lineChart(ch.svg, ser, { xlab: `Flow (${qu})`, ylab: `${pump ? 'Head' : 'Pressure'} (${hu})`, unit: hu, ylo: 0, yhi: Math.max(st.H0, c.H0) * 1.15, H: 190, points: Math.abs(c.Q - st.Qd) < 0.08 * st.Qd ? [{ x: c.Q, y: c.H, label: 'runs at the duty' }] : [{ x: c.Q, y: c.H, label: 'runs here' }, { x: st.Qd, y: st.Hd, label: 'duty' }] }) || '');
  }
  bind('heat.fnop', st, I, render); render();
  return card('Fan or pump on its system', 'operating point, power and the speed for a duty', presetRow('heat.fnop', st, I, OPRE, render, 'Machine (a pump adds lift and NPSH)'), ctl, fig, out, ch.node, leg,
    note('Curve modelled as a parabola from shut-off to free flow, best efficiency at 60% of free flow; use the maker\'s curve for selection. Affinity laws: flow ∝ speed, pressure ∝ speed², power ∝ speed³.'));
}

// ---------- duct and pipe pressure drop ----------
const FLUIDS = { air: ['Air 20 °C', 1.2, 1.8e-5], water: ['Water 20 °C', 998, 1.0e-3], glycol: ['Water–glycol 30%, 20 °C', 1040, 2.5e-3], oil: ['Hydraulic oil ISO 46, 40 °C', 870, 0.04] };
const ROUGH = { galv: ['Galvanised steel duct', 0.15], steel: ['Steel pipe', 0.045], pvc: ['Plastic (PVC, PE)', 0.0015], copper: ['Copper', 0.0015], flex: ['Flexible duct', 2] };
const fric = (Re, rr) => Re < 2300 ? 64 / Math.max(Re, 1) : 1 / (-1.8 * Math.log10((rr / 3.7) ** 1.11 + 6.9 / Re)) ** 2; // Haaland
function ductCalc(s) {
  const [name, rho, mu] = FLUIDS[s.fl] || FLUIDS.air, eps = (ROUGH[s.mat] || ROUGH.galv)[1] / 1000;
  const rect = s.shape === 'rect', A = rect ? s.W * s.H / 1e6 : Math.PI * (s.D / 1000) ** 2 / 4, Dh = rect ? 2 * s.W * s.H / (s.W + s.H) / 1000 : s.D / 1000;
  const De = rect ? 1.3 * (s.W * s.H) ** 0.625 / (s.W + s.H) ** 0.25 : s.D; // equal-friction round duct, mm
  const Q = s.Q / 3600, v = Q / A, Re = rho * v * Dh / mu, f = fric(Re, eps / Dh), vp = rho * v * v / 2;
  const K = s.nb * s.Kb + s.nt * 1.0 + s.Kx, dpF = f * s.L / Dh * vp, dpK = K * vp;
  return { name, rho, mu, A, Dh, De, v, Re, f, vp, K, dpF, dpK, dp: dpF + dpK, perM: f / Dh * vp };
}
function ductSvg(s, c) {
  const k = [title(16, 18, 'Pressure falls along the run: steadily by friction, in steps at fittings')];
  const x0 = 40, x1 = 380, y = 70, liquid = s.fl !== 'air', col = liquid ? '#3d7fc4' : '#8fa3bb', sp = 30 * Math.min(3, Math.max(0.3, c.v / (liquid ? 1.5 : 6)));
  k.push(...MO.pipe(`M${x0} ${y} L${x1 - 100} ${y} Q${x1 - 80} ${y} ${x1 - 80} ${y + 20} L${x1 - 80} ${y + 30} Q${x1 - 80} ${y + 50} ${x1 - 60} ${y + 50} L${x1} ${y + 50}`, col, { w: 12, speed: sp }));
  k.push(T(x0, y - 14, `${s.shape === 'rect' ? `${s.W} × ${s.H}` : `Ø${s.D}`} mm, ${s.L} m`, { a: 'start', s: 10, c: C.INK }), T(x1 - 68, y + 30, `${s.nb} bends`, { a: 'start', s: 9.5 }));
  // pressure line below the run
  const py0 = 128, ph = 50, Y = p => py0 + (1 - p / Math.max(c.dp, 1e-9)) * ph, segs = Math.max(1, s.nb + s.nt + (s.Kx > 0 ? 1 : 0)), stepK = c.dpK / segs;
  let p = c.dp, d = `M${x0} ${Y(p).toFixed(1)}`; const dx = (x1 - x0) / (segs + 1);
  for (let i = 1; i <= segs + 1; i++) { p -= c.dpF / (segs + 1); d += ` L${(x0 + i * dx).toFixed(1)} ${Y(Math.max(0, p)).toFixed(1)}`; if (i <= segs) { p -= stepK; d += ` L${(x0 + i * dx).toFixed(1)} ${Y(Math.max(0, p)).toFixed(1)}`; } }
  k.push(ln(x0, py0 + ph, x1, py0 + ph, { c: '#3a4352' }), path(d, { c: C.AMBER, w: 2 }), T(x0, py0 - 6, `${fmt(c.dp, 0)} Pa`, { a: 'start', s: 9.5, c: C.AMBER }), T(x1, py0 + ph + 13, '0', { a: 'end', s: 9.5 }), T((x0 + x1) / 2, py0 + ph + 13, 'pressure along the run', { s: 9.5 }));
  k.push(...results(430, 40, [['velocity', `${fmt(c.v, 2)} m/s`], ['friction', `${fmt(c.dpF, 0)} Pa`], ['fittings', `${fmt(c.dpK, 0)} Pa`], ['total', `${fmt(c.dp, 0)} Pa`]], 15));
  k.push(ii(200, y - 18, 'fnfric'), ii(x1 - 98, y + 30, 'fnfit'));
  return mk(600, 200, 'Duct pressure drop', k);
}
function ductCard() {
  const st = state('heat.fnduct', { fl: 'air', mat: 'galv', shape: 'round', Q: 2500, D: 315, W: 400, H: 250, L: 25, nb: 4, Kb: 0.3, nt: 1, Kx: 1.5 });
  const I = { fl: sel(st.fl, Object.entries(FLUIDS).map(([k, f]) => [k, f[0]])), mat: sel(st.mat, Object.entries(ROUGH).map(([k, r]) => [k, r[0]])), shape: sel(st.shape, [['round', 'Round'], ['rect', 'Rectangular']]), Q: num(st.Q, { min: 0.01 }), D: num(st.D, { min: 1 }), W: num(st.W, { min: 1 }), H: num(st.H, { min: 1 }), L: num(st.L, { min: 0 }), nb: num(st.nb, { min: 0, step: 1 }), Kb: num(st.Kb, { min: 0, step: 0.05 }), nt: num(st.nt, { min: 0, step: 1 }), Kx: num(st.Kx, { min: 0, step: 0.1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = ductCalc(st), liquid = st.fl !== 'air', vr = liquid ? [0.8, 2.5] : [4, 10];
    ctl.replaceChildren(controls(field('Fluid', I.fl), field('Wall', I.mat), field('Shape', I.shape), field('Flow (m³/h)', I.Q), ...(st.shape === 'rect' ? [field('Width (mm)', I.W), field('Height (mm)', I.H)] : [field('Diameter (mm)', I.D)]),
      field('Length (m)', I.L), field('Bends', I.nb), field('K per bend', I.Kb, '0.2–0.3 long radius, 0.9 sharp'), field('Tees (through the branch)', I.nt), field('Other K', I.Kx, 'entry 0.5, exit 1, filter grille, valve…')));
    out.replaceChildren(tiles(tile('Velocity', fmt(c.v, 2), 'm/s', liquid ? 'water lines 1–2.5 m/s' : 'ducts 4–10 m/s'), tile('Pressure drop', fmt(c.dp, 0), 'Pa', liquid ? `${fmt(c.dp / 1e5, 3)} bar` : `${fmt(c.dp / G, 0)} mm water gauge`),
      tile('Per metre', fmt(c.perM, 2), 'Pa/m', liquid ? '100–300 Pa/m is usual' : 'ducts about 1 Pa/m'), tile('Reynolds', fmt(c.Re, 0), '', c.Re < 2300 ? 'laminar' : `turbulent, f ${fmt(c.f, 4)}`), st.shape === 'rect' ? tile('Equal round duct', fmt(c.De, 0), 'mm', 'same friction per metre') : null),
      c.v > vr[1] * 1.2 ? verdict(liquid ? 'Fast: noise, erosion and water hammer. Go up a size.' : 'Fast for a duct: noisy and costly to run. Go up a size, unless this is an extraction duct needing transport velocity.', 'warn') : c.v < vr[0] * 0.7 ? verdict('Slow: the line is bigger than it needs to be.', 'warn') : null,
      note(`Velocity pressure ${fmt(c.vp, 1)} Pa; fittings add ${fmt(c.K, 2)} velocity pressures. Put the total at the duty flow into the operating-point card as what the system needs.`));
    fig.replaceChildren(ductSvg(st, c));
    const ds = Array.from({ length: 40 }, (_, i) => (st.shape === 'rect' ? c.De : st.D) * (0.5 + i * 1.5 / 39));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Total pressure drop', pts: ds.map(D => [D, ductCalc({ ...st, shape: 'round', D }).dp]) }], { xlab: 'Round duct or pipe diameter (mm)', ylab: 'Pressure drop (Pa)', unit: 'Pa', logy: true, H: 180, points: [{ x: st.shape === 'rect' ? c.De : st.D, y: c.dp, label: 'you' }] }) || '');
  }
  bind('heat.fnduct', st, I, render); render();
  return card('Ducts and pipes: pressure drop', 'friction along the run and losses at fittings', ctl, fig, out, ch.node, leg,
    note('Darcy–Weisbach with the Haaland friction factor; rectangular ducts use the hydraulic diameter. K values are typical: check fittings data for large or unusual ones.'));
}

// ---------- local exhaust ventilation ----------
const HPRE = {
  plain: { name: 'Plain opening', hood: 'plain' },
  flange: { name: 'Flanged opening', hood: 'flange' },
  slot: { name: 'Slot along a bench', hood: 'slot' },
  booth: { name: 'Booth (source inside)', hood: 'booth' },
};
const HOOD = { plain: ['Q = V(10x² + A)', 0.93], flange: ['Q = 0.75 V(10x² + A)', 0.49], slot: ['Q = 2.6 L V x (flanged slot)', 1.78], booth: ['Q = V · open face area', 0.5] };
const DUST = { vap: ['Vapour, gas, smoke', 10], fume: ['Welding fume, fine mist', 12.5], light: ['Light dry dust (wood, plastic)', 16], sand: ['Sanding and grinding dust, composites', 20], heavy: ['Heavy or damp dust', 23] };
function levCalc(s) {
  const [form, K] = HOOD[s.hood] || HOOD.plain, x = s.x, A = s.A, V = s.Vc;
  const Qs = s.hood === 'plain' ? V * (10 * x * x + A) : s.hood === 'flange' ? 0.75 * V * (10 * x * x + A) : s.hood === 'slot' ? 2.6 * s.Ls * V * x : V * s.Af;
  const Vt = (DUST[s.dust] || DUST.fume)[1], D = Math.sqrt(4 * Qs / (Math.PI * Vt)), Dmm = Math.max(50, Math.floor(D * 1000 / 5) * 5);
  const v = Qs / (Math.PI * (Dmm / 1000) ** 2 / 4), vp = 1.2 * v * v / 2, hoodP = (1 + K) * vp;
  const f = fric(1.2 * v * (Dmm / 1000) / 1.8e-5, 0.15e-3 / (Dmm / 1000)), ductP = (f * s.Ld / (Dmm / 1000) + s.nb * 0.3) * vp, fanP = hoodP + ductP + s.filt;
  const face = s.hood === 'slot' ? Qs / (s.Ls * 0.05) : s.hood === 'booth' ? V : Qs / Math.max(A, 1e-6);
  return { form, K, Qs, Q: Qs * 3600, Vt, D, Dmm, v, vp, hoodP, ductP, fanP, P: fanP * Qs / 0.6, face };
}
function levSvg(s, c) {
  const booth = s.hood === 'booth', slot = s.hood === 'slot', k = [title(16, 18, booth ? 'Booth: the source works inside the enclosure' : slot ? 'Slot hood draws along the bench' : 'Air speed falls off fast in front of a hood')];
  const hx = 120, hy = 104, still = MO.still();
  k.push(rect(20, 172, 400, 6, '#4a5160'));
  if (booth) {
    k.push(path('M60 172 L60 44 L300 44 L300 172', { c: '#8d97a6', w: 2.4, f: 'none' }), rect(60, 44, 240, 10, '#56657c'), ...MO.pipe('M180 44 L180 26 L360 26', '#8fa3bb', { w: 12, speed: 40 }));
    k.push(rect(140, 140, 70, 32, '#56657c', { s: C.STEEL }), T(175, 160, 'work', { s: 9.5 }));
    for (let i = 0; i < 4; i++) k.push(...MO.dots(`M330 ${70 + i * 24} L${200 - i * 10} ${70 + i * 18} L180 50`, { n: 2, dur: 3 + i * 0.3, r: 2, c: '#d7dee8', off: i * 0.7 }));
    k.push(T(316, 120, `${fmt(s.Vc, 2)} m/s`, { a: 'start', s: 10, c: C.BLUE }), T(316, 134, 'across the face', { a: 'start', s: 9.5 }));
  } else {
    const r = slot ? 18 : 24;
    k.push(rect(hx - (slot ? 10 : 70), hy - r, slot ? 10 : 70, r * 2, '#56657c', { s: C.STEEL }), ...MO.pipe(`M${hx - (slot ? 10 : 70)} ${hy} L30 ${hy} L30 30 L360 30`, '#8fa3bb', { w: 12, speed: 40 }));
    if (s.hood === 'flange') k.push(rect(hx - 4, hy - r - 26, 6, 2 * r + 52, '#6b7686'));
    // speed contours of the opening (Dalla Valle): v = v_face · A ÷ (10x² + A), drawn at a third, two thirds and all the way to the source
    const scale = 110 / Math.max(s.x * 1.6, 0.05), Aeq = slot ? 0.004 : s.A;
    const vs = [];
    [1 / 3, 2 / 3, 1].forEach(fr => {
      const xd = s.x * fr, w = Math.min(280, xd * scale), v = slot ? c.Qs / (2.6 * s.Ls * xd) : c.Qs / ((s.hood === 'flange' ? 0.75 : 1) * (10 * xd * xd + Aeq));
      k.push(path(`M${hx} ${hy - r - w * 0.55} Q${hx + w * 1.15} ${hy - r - w * 0.4} ${hx + w} ${hy} Q${hx + w * 1.15} ${hy + r + w * 0.4} ${hx} ${hy + r + w * 0.55}`, { c: C.BLUE, w: 1, op: 0.55, d: '3 3' }));
      vs.push(fmt(v, v < 1 ? 2 : 1));
    });
    k.push(T(220, 54, `air speed on the contours: ${vs.join(' · ')} m/s`, { a: 'start', s: 9.5, c: C.BLUE }));
    const sx = hx + Math.min(280, s.x * scale);
    k.push(sv('circle', { cx: sx, cy: hy + 10, r: 7, fill: '#e48a3c' }), T(sx, hy + 30, 'source', { s: 9.5 }), ln(hx, 160, sx, 160, { c: C.AMBER }), ln(hx, 154, hx, 166, { c: C.AMBER }), ln(sx, 154, sx, 166, { c: C.AMBER }), T((hx + sx) / 2, 156, `x = ${fmt(s.x * 1000, 0)} mm`, { s: 10, c: C.AMBER }));
    for (let i = 0; i < 3; i++) k.push(...MO.dots(`M${sx} ${hy + 4 - i * 6} Q${(hx + sx) / 2} ${hy - 20 + i * 14} ${hx + 2} ${hy - 6 + i * 6}`, { n: 2, dur: 2.4 + i * 0.4, r: 1.8, c: '#ffd6a8', off: i * 0.6 }));
  }
  k.push(...results(440, 40, [['airflow', `${fmt(c.Q, 0)} m³/h`], ['duct', `Ø${fmt(c.Dmm, 0)} mm`], ['duct speed', `${fmt(c.v, 1)} m/s`], ['fan pressure', `${fmt(c.fanP, 0)} Pa`]], 15));
  k.push(booth ? ii(290, 60, 'fnhood') : ii(hx - 30, hy - 40, 'fnhood'), booth ? ii(330, 150, 'fncap') : ii(hx + Math.min(280, s.x * 110 / Math.max(s.x * 1.6, 0.05)) + 16, hy + 2, 'fncap'), booth ? ii(344, 42, 'fntrans') : ii(250, 22, 'fntrans'));
  return mk(600, 186, 'Local exhaust hood', k);
}
function levCard() {
  const st = state('heat.fnlev', { preset: 'flange', hood: 'flange', x: 0.2, A: 0.05, Ls: 1, Af: 2, Vc: 0.5, dust: 'fume', Ld: 10, nb: 3, filt: 600 });
  const I = { x: num(st.x, { min: 0.01, step: 0.01 }), A: num(st.A, { min: 0.001, step: 0.005 }), Ls: num(st.Ls, { min: 0.05, step: 0.1 }), Af: num(st.Af, { min: 0.05, step: 0.1 }), Vc: num(st.Vc, { min: 0.1, step: 0.05 }), dust: sel(st.dust, Object.entries(DUST).map(([k, d]) => [k, `${d[0]} (${d[1]} m/s)`])), Ld: num(st.Ld, { min: 0 }), nb: num(st.nb, { min: 0, step: 1 }), filt: num(st.filt, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = levCalc(st), booth = st.hood === 'booth', slot = st.hood === 'slot';
    ctl.replaceChildren(controls(...(booth ? [field('Open face area (m²)', I.Af)] : slot ? [field('Slot length (m)', I.Ls), field('Distance to the source (m)', I.x)] : [field('Hood face area (m²)', I.A), field('Distance to the source (m)', I.x)]),
      field(booth ? 'Face velocity (m/s)' : 'Capture velocity (m/s)', I.Vc, booth ? '0.4–0.6 m/s for most booths' : 'see ⓘ'), field('Contaminant', I.dust), field('Duct length (m)', I.Ld), field('Bends', I.nb), field('Filter or collector (Pa)', I.filt, 'at its change-out pressure')));
    out.replaceChildren(tiles(tile('Airflow', fmt(c.Q, 0), 'm³/h', c.form), tile('Duct size', `Ø${fmt(c.Dmm, 0)}`, 'mm', `${fmt(c.v, 1)} m/s, needs ${c.Vt}`), tile('Hood loss', fmt(c.hoodP, 0), 'Pa', `(1 + ${c.K}) × velocity pressure`), tile('Fan pressure', fmt(c.fanP, 0), 'Pa', 'hood + duct + filter'), tile('Fan power', fmt(c.P / 1000, 2), 'kW', 'at 60% fan efficiency')),
      !booth && st.x > 0.4 ? verdict('Capture beyond about 400 mm is unreliable: draughts win. Move the hood closer or enclose the source.', 'warn') : null,
      note('In the UK, LEV needs a thorough examination and test at least every 14 months (COSHH), and an airflow indicator on the hood helps users see it is working.'));
    fig.replaceChildren(levSvg(st, c));
    if (booth) { const vs = Array.from({ length: 30 }, (_, i) => 0.2 + i * 0.03); leg.replaceChildren(lineChart(ch.svg, [{ label: 'Airflow', pts: vs.map(v => [v, levCalc({ ...st, Vc: v }).Q]) }], { xlab: 'Face velocity (m/s)', ylab: 'Airflow (m³/h)', unit: 'm³/h', ylo: 0, H: 170, points: [{ x: st.Vc, y: c.Q, label: 'you' }] }) || ''); return; }
    const xs = Array.from({ length: 40 }, (_, i) => 0.02 + i * Math.max(0.6, st.x * 1.5) / 39);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Airflow needed', pts: xs.map(x => [x * 1000, levCalc({ ...st, x }).Q]) }], { xlab: 'Distance from hood to source (mm)', ylab: 'Airflow (m³/h)', unit: 'm³/h', ylo: 0, H: 170, points: [{ x: st.x * 1000, y: c.Q, label: 'you' }] }) || '');
  }
  bind('heat.fnlev', st, I, render); render();
  return card('Extraction hood (LEV)', 'airflow from capture velocity and distance, and the duct to carry it', presetRow('heat.fnlev', st, I, HPRE, render, 'Hood (changes the flow formula)'), ctl, fig, out, ch.node, leg,
    note('Hood equations from industrial ventilation practice (Dalla Valle for openings); they assume no cross-draught. Duct sized down to the next 5 mm so the speed stays at or above the transport velocity.'));
}

function refCard() {
  return card('Fans, pumps and ducts reference', 'affinity laws, velocities and machine types',
    h4('Affinity laws (same machine, change of speed n or impeller diameter D)'),
    table(['Quantity', 'Speed', 'Impeller diameter'], [['Flow', 'Q ∝ n', 'Q ∝ D'], ['Pressure, head', 'p ∝ n²', 'p ∝ D²'], ['Power', 'P ∝ n³', 'P ∝ D³']]),
    h4('Typical velocities'),
    table(['Duty', 'Velocity (m/s)'], [['Office supply ducts, mains', '4–8'], ['Branch ducts and grilles', '2–4'], ['Industrial ventilation mains', '8–12'], ['Extraction transport (dust)', '15–23'], ['Water, pump suction', '0.6–1.5'], ['Water, delivery', '1–2.5'], ['Compressed air mains', '6–10']]),
    h4('Machine types'),
    table(['Type', 'Good for', 'Notes'], [['Axial fan', 'High flow, low pressure (< 500 Pa)', 'Compact, in-line; noisy at high pressure'], ['Centrifugal, backward curved', 'Ventilation and extraction, 500–3000 Pa', 'Efficient (75–85%), power curve does not overload'], ['Centrifugal, radial blade', 'Dusty air, material handling', 'Self-cleaning, less efficient'], ['Centrifugal, forward curved', 'Low-noise air handling units', 'Power rises with flow: can overload the motor'],
      ['Centrifugal pump', 'Water and thin liquids', 'Not self-priming; avoid running against a closed valve'], ['Positive displacement pump', 'Viscous liquids, metering, high pressure', 'Flow almost fixed by speed; needs a relief valve']]),
    list(['Fans in series add pressure at the same flow; in parallel they add flow at the same pressure (only if the system curve is flat enough).', 'Leave 5 diameters of straight duct before a fan inlet: a bend right at the inlet can cost 20–30% of its performance.', 'Flexible duct costs several times the friction of rigid: keep it short and pulled straight.']),
    note('Typical values for first sizing.'));
}

$('#view-fans')?.replaceChildren(grid(col(opCard(), levCard()), col(ductCard(), refCard())));
window.CMS.fans = { opCalc, ductCalc, levCalc, fric, OPRE };
})();
