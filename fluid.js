/* Mechanical: Hydraulics & pneumatics. Hydraulic cylinders (push and pull force, speeds, return flow, pressure
   intensification, rod buckling), pump, motor and lines (flow, power, heat, motor speed and torque, line velocity and
   pressure drop with oil viscosity against temperature), bladder accumulators (Boyle / adiabatic sizing) and pneumatic
   cylinders (force, load ratio, air use in free air, compressor power and running cost). First estimates. */
(() => {
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, chips } = U;
const $ = s => document.querySelector(s);
const MO = window.CMS.mo;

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
const presetRow = (key, st, I, P, render, label) => el('div', { class: 'preset-row' }, el('div', { class: 'chips-label', text: label }), chips(st, 'preset', Object.entries(P).map(([id, p]) => [id, p.name]), () => { const p = P[st.preset]; for (const [f, v] of Object.entries(p)) if (f !== 'name') { st[f] = v; if (I[f]) I[f].value = v; } store.set(key, st); render(); }));
const PATM = 1.013; // bar
const area = D => Math.PI * D * D / 4;
const OIL = 'var(--oil, #d9a441)';

// ---------- hydraulic cylinder ----------
const MOUNTS = { pp: ['Pinned both ends (eyes, trunnion)', 1], fp: ['Body fixed, rod end pinned and guided', 0.7], ff: ['Both ends fixed and guided', 0.5], fr: ['Body fixed, rod end free', 2] };
function cylCalc(s) {
  const A = area(s.D), Aa = A - area(s.d), Ar = area(s.d), p = s.p * 0.1, eta = s.eta; // mm², MPa
  const Fp = p * A * eta, Fr = p * Aa * eta, q = s.Q * 1e6 / 60; // N, mm³/s
  const ve = q / A, vr = q / Aa, te = s.stroke / ve, tr = s.stroke / vr;
  const K = (MOUNTS[s.mount] || MOUNTS.pp)[1], I = Math.PI * s.d ** 4 / 64, Pcr = Math.PI ** 2 * s.E * 1000 * I / (K * s.L) ** 2;
  return { A, Aa, Ar, Fp, Fr, ve: ve / 1000, vr: vr / 1000, te, tr, phi: A / Aa, Qret: s.Q * A / Aa, vreg: q / Ar / 1000, Freg: p * Ar * eta, P: s.p * s.Q / 600, Pcr, sb: Pcr / (p * A), K, pint: s.p * A / Aa, srod: p * A / Ar };
}
const HPRE = {
  boom: { name: 'Excavator boom', D: 140, d: 100, p: 300, Q: 200, stroke: 1300, L: 3100, mount: 'pp', eta: 0.95, E: 206 },
  split: { name: 'Log splitter', D: 100, d: 50, p: 200, Q: 40, stroke: 600, L: 1500, mount: 'fp', eta: 0.95, E: 206 },
  press: { name: 'Workshop press', D: 200, d: 140, p: 250, Q: 100, stroke: 400, L: 1100, mount: 'ff', eta: 0.95, E: 206 },
  tip: { name: 'Tipper trailer ram', D: 120, d: 80, p: 180, Q: 60, stroke: 1500, L: 3600, mount: 'pp', eta: 0.95, E: 206 },
  clamp: { name: 'Fixture clamp', D: 40, d: 22, p: 100, Q: 8, stroke: 50, L: 260, mount: 'ff', eta: 0.9, E: 206 },
};
function cylCard() {
  const st = state('mech.hcyl', Object.assign({ preset: 'split' }, HPRE.split));
  const I = { D: num(st.D, { min: 1 }), d: num(st.d, { min: 0.5 }), p: num(st.p, { min: 0 }), Q: num(st.Q, { min: 0.001 }), stroke: num(st.stroke, { min: 1 }), L: num(st.L, { min: 1 }), mount: sel(st.mount, Object.entries(MOUNTS).map(([k, v]) => [k, v[0]])), eta: num(st.eta, { min: 0.5, max: 1 }), E: num(st.E, { min: 1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox();
  function render() {
    const c = cylCalc(st);
    ctl.replaceChildren(controls(field('Bore D (mm)', I.D), field('Rod d (mm)', I.d), field('Pressure (bar)', I.p, 'at the cylinder'), field('Pump flow (L/min)', I.Q), field('Stroke (mm)', I.stroke), field('Length between mounts, extended (mm)', I.L, 'for rod buckling'),
      field('Mounting', I.mount), field('Force efficiency', I.eta, 'seal friction: 0.9–0.95'), field('Rod modulus E (GPa)', I.E)));
    if (st.d >= st.D) { out.replaceChildren(verdict('The rod must be smaller than the bore.', 'bad')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Push force', fmt(c.Fp / 1000, 1), 'kN', `${fmt(c.Fp / 9810, 2)} t`), tile('Pull force', fmt(c.Fr / 1000, 1), 'kN', 'annulus side'), tile('Extend speed', fmt(c.ve, 3), 'm/s', `${fmt(c.te, 1)} s per stroke`),
      tile('Retract speed', fmt(c.vr, 3), 'm/s', `${fmt(c.tr, 1)} s per stroke`), tile('Area ratio', fmt(c.phi, 2), '', 'cap ÷ annulus'), tile('Return flow on retract', fmt(c.Qret, 0), 'L/min', 'from the cap end: size valve and return line for it'),
      tile('Rod buckling safety', fmt(c.sb, 1), '', `Euler, K ${c.K}; aim ≥ 3.5`), tile('Hydraulic power', fmt(c.P, 1), 'kW', 'pressure × flow'), tile('Regenerative extend', fmt(c.vreg, 3), 'm/s', `force ${fmt(c.Freg / 1000, 1)} kN`)),
      c.sb < 2 ? verdict(`Rod may buckle: Euler load ${fmt(c.Pcr / 1000, 0)} kN against ${fmt(c.Fp / 1000, 0)} kN push. Bigger rod, shorter stroke or better guided mounting.`, 'bad') : c.sb < 3.5 ? verdict(`Buckling safety ${fmt(c.sb, 1)} is under the usual 3.5: check with the maker's stroke chart, or add a stop tube.`, 'warn') : null,
      (c.pint > 400 ? (t => verdict(t, 'bad')) : note)(`If the rod-end port is blocked while the cap end is pressurised, the rod side reaches ${fmt(c.pint, 0)} bar (pressure × area ratio). Fit a relief or make sure the circuit cannot trap it.`),
      c.ve > 0.5 ? note(`Extend speed over 0.5 m/s: standard seals are usually rated to 0.5 m/s; cushion the end of the stroke.`) : null);
    fig.replaceChildren(cylSvg(st, c));
  }
  bind('mech.hcyl', st, I, render); render();
  return card('Hydraulic cylinder', 'forces, speeds, return flow and rod buckling', presetRow('mech.hcyl', st, I, HPRE, render, 'Machine (sets sizes, pressure and flow)'), ctl, fig, out,
    note('Push F = p·πD²/4·η, pull F = p·π(D² − d²)/4·η; speed = flow ÷ area. Retracting, the cap end returns flow × area ratio. Rod buckling by Euler: P = π²EI ÷ (K·L)², I = πd⁴/64, with L the extended length between mounts. 1 bar = 0.1 N/mm².'));
}
function cylSvg(st, c) {
  const k = [], x0 = 70, bw = 250, bh = 76, cy = 140, top = cy - bh / 2, rodH = Math.max(10, bh * st.d / st.D), ext = 0.55, px = x0 + 20 + (bw - 40) * ext;
  k.push(title(16, 20, `Ø${fmt(st.D, 0)} / Ø${fmt(st.d, 0)} cylinder at ${fmt(st.p, 0)} bar`));
  k.push(sv('rect', { x: x0, y: top, width: bw, height: bh, rx: 4, fill: '#1c222b', stroke: STEEL, 'stroke-width': 2 }));
  const parts = q => [sv('rect', { x: x0 + 3, y: top + 3, width: q - x0 - 3, height: bh - 6, fill: OIL, 'fill-opacity': 0.55 }), sv('rect', { x: q + 14, y: top + 3, width: x0 + bw - q - 17, height: bh - 6, fill: OIL, 'fill-opacity': 0.25 }),
    sv('rect', { x: q, y: top + 2, width: 14, height: bh - 4, fill: '#4a5566', stroke: INK }), sv('rect', { x: q + 14, y: cy - rodH / 2, width: 260, height: rodH, fill: '#aab6c6', stroke: INK }), sv('circle', { cx: q + 288, cy, r: 9, fill: 'none', stroke: STEEL, 'stroke-width': 2 })];
  // Run: full strokes out and back, the retract quicker in proportion to the areas (same pump flow into the smaller annulus)
  const pa = x0 + 20, pb = x0 + bw - 34, tE = 1 / Math.max(1e-6, c.ve), tR = 1 / Math.max(1e-6, c.vr), tot = 2.4 + 0.6, fe = MO.lim(tE / (tE + tR), 0.2, 0.8);
  const kt = `0;${(fe * 0.8).toFixed(3)};${(fe * 0.8 + 0.1).toFixed(3)};0.9;1`, xs = [pa, pb, pb, pa, pa], runP = parts(pa);
  if (!MO.still()) { const dxs = xs.map(x => x - pa), g = sv('g', {}, runP.slice(2)); MO.sway(g, 0, 0, tot * 1.6, { values: dxs.map(d => `${d.toFixed(1)} 0`).join(';'), mode: 'linear' }); g.lastChild.setAttribute('keyTimes', kt);
    MO.anim(runP[0], 'width', xs.map(x => (x - x0 - 3).toFixed(1)), (tot * 1.6).toFixed(2), { kt, mode: 'linear' }); MO.anim(runP[1], 'x', xs.map(x => x + 14), (tot * 1.6).toFixed(2), { kt, mode: 'linear' }); MO.anim(runP[1], 'width', xs.map(x => (x0 + bw - x - 17).toFixed(1)), (tot * 1.6).toFixed(2), { kt, mode: 'linear' });
    k.push(MO.runLayer(runP[0], runP[1], g)); }
  k.push(MO.stillLayer(parts(px)));
  // oil in at the cap port, out of the annulus port
  k.push(...MO.dots(`M${x0 + 25} ${top - 40} L${x0 + 25} ${top + 8}`, { n: 2, dur: 1.4, r: 2.4, c: OIL, op: 0.95, fade: '0;1;1;0' }), ...MO.dots(`M${x0 + bw - 29} ${top + 8} L${x0 + bw - 29} ${top - 40}`, { n: 2, dur: 1.8, r: 2.2, c: OIL, op: 0.7, fade: '0;1;1;0' }));
  k.push(sv('circle', { cx: x0 - 14, cy, r: 9, fill: 'none', stroke: STEEL, 'stroke-width': 2 }), ln(x0 - 5, cy, x0, cy, { c: STEEL, w: 3 }));
  k.push(sv('rect', { x: x0 + 18, y: top - 14, width: 14, height: 14, fill: '#2a3340', stroke: STEEL }), sv('rect', { x: x0 + bw - 36, y: top - 14, width: 14, height: 14, fill: '#2a3340', stroke: STEEL }));
  k.push(...arrow(x0 + 25, top - 40, x0 + 25, top - 16, OIL, 2), T(x0 + 25, top - 46, `in ${fmt(st.Q, 0)} L/min`, { s: 10.5, c: INK, h: 1 }));
  k.push(...arrow(x0 + bw - 29, top - 16, x0 + bw - 29, top - 40, OIL, 2), T(x0 + bw - 29, top - 46, 'out', { s: 10.5, h: 1 }));
  k.push(...arrow(px + 300, cy, px + 350 > 590 ? 590 : px + 350, cy, AMBER, 2.5), T(Math.min(585, px + 345), cy - 12, `push ${fmt(c.Fp / 1000, 1)} kN`, { a: 'end', c: AMBER, s: 10.5, h: 1 }));
  k.push(...dimL(x0 - 30, top, x0 - 30, top + bh, '', {}), T(x0 - 36, cy + 4, `Ø${fmt(st.D, 0)}`, { a: 'end', s: 10, c: INK }));
  k.push(T((x0 + px) / 2, cy + 4, 'cap end', { s: 10.5, c: INK, h: 1 }), T((px + 14 + x0 + bw) / 2, top + 16, 'annulus', { s: 10, c: INK, h: 1 }), T(px + 150, cy + rodH / 2 + 16, `rod Ø${fmt(st.d, 0)}`, { s: 10.5, h: 1 }));
  k.push(ii((x0 + px) / 2, cy + 22, 'hycap'), ii((px + 14 + x0 + bw) / 2 + 30, top + 12, 'hyann'), ii(px + 200, cy + rodH / 2 + 12, 'hyrod'), ii(x0 + 54, top - 22, 'hyport'));
  k.push(T(16, 250, `Extend ${fmt(c.ve, 2)} m/s · retract ${fmt(c.vr, 2)} m/s · buckling safety ${fmt(c.sb, 1)}`, { a: 'start', s: 10.5, c: c.sb < 3.5 ? AMBER : DIM }), ii(330, 246, 'hybuck'));
  return mk(600, 262, 'Hydraulic cylinder', k);
}

// ---------- pump, motor and lines ----------
const VG = { 22: [22, 4.3], 32: [32, 5.4], 46: [46, 6.8], 68: [68, 8.7], 100: [100, 11.1] }; // cSt at 40 and 100 °C (VI ≈ 100)
function visc(g, T) { // Walther / ASTM D341 through the two points
  const [a, b] = VG[g] || VG[46], W = n => Math.log10(Math.log10(n + 0.7)), x1 = Math.log10(313.15), x2 = Math.log10(373.15);
  const B = (W(a) - W(b)) / (x2 - x1), A = W(a) + B * x1; return 10 ** (10 ** (A - B * Math.log10(T + 273.15))) - 0.7;
}
function lineCalc(Q, D, L, g, T, rho = 870) {
  const v = Q / 60000 / (Math.PI * (D / 1000) ** 2 / 4), nu = visc(g, T) * 1e-6, Re = v * D / 1000 / nu, f = Re < 2300 ? 64 / Re : 0.316 / Re ** 0.25;
  return { v, nu: nu * 1e6, Re, f, dp: f * (L / (D / 1000)) * rho * v * v / 2 / 1e5, lam: Re < 2300 };
}
const VLIM = { suction: [0.6, 1.2], pressure: [3, 6], return: [1.5, 3] };
function pumpCalc(s) {
  const Qt = s.Vp * s.n / 1000, Q = Qt * s.etv, Pin = s.p * Qt / 600 / s.etm, Ph = s.p * Q / 600;
  const nm = Q * 1000 * s.mtv / s.Vm, Tm = s.p * s.Vm * s.mtm / (20 * Math.PI), Pm = Tm * nm * 2 * Math.PI / 60 / 1000;
  const ln_ = lineCalc(Q, s.ID, s.Lm, s.vg, s.T), lim = VLIM[s.line] || VLIM.pressure, Dok = Math.sqrt(4 * Q / 60000 / Math.PI / ((lim[0] + lim[1]) / 2)) * 1000;
  return { Qt, Q, Pin, Ph, nm, Tm, Pm, heat: Pin - Pm, ln: ln_, lim, Dok };
}
const PPRE = {
  mobile: { name: 'Mobile machine drive', Vp: 45, n: 2200, p: 250, etv: 0.93, etm: 0.9, Vm: 160, mtv: 0.95, mtm: 0.92, ID: 19, Lm: 6, vg: 46, T: 50, line: 'pressure' },
  ind: { name: 'Industrial power unit', Vp: 28, n: 1450, p: 160, etv: 0.92, etm: 0.9, Vm: 80, mtv: 0.95, mtm: 0.9, ID: 16, Lm: 4, vg: 46, T: 45, line: 'pressure' },
  winch: { name: 'Winch drive', Vp: 63, n: 1800, p: 210, etv: 0.93, etm: 0.9, Vm: 400, mtv: 0.95, mtm: 0.92, ID: 25, Lm: 10, vg: 68, T: 55, line: 'pressure' },
  cold: { name: 'Cold start (suction line)', Vp: 45, n: 1500, p: 50, etv: 0.95, etm: 0.9, Vm: 160, mtv: 0.95, mtm: 0.9, ID: 32, Lm: 1, vg: 46, T: -5, line: 'suction' },
  small: { name: 'Small power pack', Vp: 4, n: 2800, p: 120, etv: 0.9, etm: 0.85, Vm: 20, mtv: 0.92, mtm: 0.88, ID: 8, Lm: 2, vg: 32, T: 40, line: 'pressure' },
};
function pumpCard() {
  const st = state('mech.hpump', Object.assign({ preset: 'mobile' }, PPRE.mobile));
  const I = { Vp: num(st.Vp, { min: 0.01 }), n: num(st.n, { min: 0 }), p: num(st.p, { min: 0 }), etv: num(st.etv, { min: 0.3, max: 1 }), etm: num(st.etm, { min: 0.3, max: 1 }), Vm: num(st.Vm, { min: 0.01 }), mtv: num(st.mtv, { min: 0.3, max: 1 }), mtm: num(st.mtm, { min: 0.3, max: 1 }),
    ID: num(st.ID, { min: 1 }), Lm: num(st.Lm, { min: 0 }), vg: sel(st.vg, Object.keys(VG).map(g => [g, `ISO VG ${g}`])), T: num(st.T, { min: -40, max: 150 }), line: sel(st.line, [['pressure', 'Pressure line'], ['return', 'Return line'], ['suction', 'Suction line']]) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), lg = el('div');
  function render() {
    const c = pumpCalc(st);
    ctl.replaceChildren(controls(field('Pump displacement (cm³/rev)', I.Vp), field('Pump speed (rpm)', I.n), field('Pressure (bar)', I.p), field('Pump volumetric efficiency', I.etv), field('Pump mechanical efficiency', I.etm),
      field('Motor displacement (cm³/rev)', I.Vm), field('Motor volumetric efficiency', I.mtv), field('Motor mechanical efficiency', I.mtm), field('Line', I.line), field('Line bore (mm)', I.ID), field('Line length (m)', I.Lm), field('Oil grade', I.vg), field('Oil temperature (°C)', I.T)));
    const v = c.ln.v, okv = v >= c.lim[0] * 0.5 && v <= c.lim[1];
    out.replaceChildren(tiles(tile('Pump flow', fmt(c.Q, 1), 'L/min', `${fmt(c.Qt, 1)} theoretical`), tile('Drive power needed', fmt(c.Pin, 1), 'kW', 'at the pump shaft'), tile('Motor speed', fmt(c.nm, 0), 'rpm'), tile('Motor torque', fmt(c.Tm, 0), 'N·m', 'Δp·V ÷ 20π × η'),
      tile('Motor power out', fmt(c.Pm, 1), 'kW', `overall ${fmt(c.Pm / c.Pin * 100, 0)}%`), tile('Heat to remove', fmt(c.heat, 1), 'kW', 'losses before line drops'),
      tile('Line velocity', fmt(v, 2), 'm/s', `${st.line}: ${c.lim[0]}–${c.lim[1]} m/s`), tile('Line pressure drop', fmt(c.ln.dp, 2), 'bar', `${c.ln.lam ? 'laminar' : 'turbulent'}, Re ${fmt(c.ln.Re, 0)}`), tile('Oil viscosity', fmt(c.ln.nu, 1), 'cSt', `at ${fmt(st.T, 0)} °C`)),
      v > c.lim[1] ? verdict(`Line velocity ${fmt(v, 1)} m/s is above ${c.lim[1]} m/s for a ${st.line} line: heat, noise${st.line === 'suction' ? ' and pump cavitation' : ''}. A bore of about ${fmt(c.Dok, 0)} mm suits this flow.`, st.line === 'suction' ? 'bad' : 'warn') : null,
      st.line === 'suction' && c.ln.dp > 0.2 ? verdict(`Suction loss ${fmt(c.ln.dp, 2)} bar: most pumps need the inlet above about −0.2 bar (0.8 bar absolute) or they cavitate.`, 'bad') : null,
      c.ln.nu > 400 ? verdict(`Oil at ${fmt(c.ln.nu, 0)} cSt is too thick to pump safely (cold start limit is usually 400–1000 cSt): warm it or use a thinner grade.`, 'warn') : c.ln.nu < 10 ? verdict(`Oil at ${fmt(c.ln.nu, 1)} cSt is thin: leakage and wear rise. Most pumps want 16–36 cSt in normal running, never under 10.`, 'warn') : null);
    fig.replaceChildren(circSvg(st, c));
    const pts = []; for (let T = -20; T <= 90; T += 2) pts.push([T, lineCalc(c.Q, st.ID, st.Lm, st.vg, T).dp]);
    lg.replaceChildren(lineChart(ch.svg, [{ label: 'Pressure drop in the line', pts }], { xlab: 'Oil temperature (°C)', ylab: 'Δp (bar)', H: 170, ylo: 0, logy: pts[0][1] / pts[pts.length - 1][1] > 30, marks: [{ x: st.T, label: 'now' }] }) || '');
  }
  bind('mech.hpump', st, I, render); render();
  return card('Pump, motor and lines', 'flow, power, heat, torque and line losses', presetRow('mech.hpump', st, I, PPRE, render, 'Circuit (sets pump, motor and line)'), ctl, fig, out, h4('Line pressure drop against oil temperature'), ch.node, lg,
    note('Flow Q = V·n·ηv. Drive power = p·Q_theoretical ÷ (600·ηm) kW with p in bar and Q in L/min. Motor torque = Δp·V ÷ (20π)·ηm N·m (V in cm³). Viscosity from the ISO VG grade by the Walther equation (VI ≈ 100); line loss by Darcy with 64/Re (laminar) or Blasius (turbulent), oil density 870 kg/m³. Fittings and valves add more loss.'));
}
function circSvg(st, c) {
  const k = [], TX = 70, TY = 250, PX = 120, PY = 180, VX = 300, VY = 110, MX = 500, MY = 110;
  k.push(title(16, 20, 'Circuit: pump, relief, valve, motor'));
  k.push(sv('path', { d: `M${TX - 30},${TY - 14} L${TX - 30},${TY} L${TX + 30},${TY} L${TX + 30},${TY - 14}`, fill: 'none', stroke: STEEL, 'stroke-width': 2 }));
  k.push(sv('circle', { cx: PX, cy: PY, r: 20, fill: 'none', stroke: INK, 'stroke-width': 2 }), sv('polygon', { points: `${PX},${PY - 18} ${PX - 8},${PY - 4} ${PX + 8},${PY - 4}`, fill: INK }));
  k.push(ln(PX, PY + 20, PX, TY - 6, { c: OIL, w: 2 }), ln(PX, PY - 20, PX, VY, { c: OIL, w: 2.5 }), ln(PX, VY, VX - 40, VY, { c: OIL, w: 2.5 }));
  const RX = 200; k.push(ln(RX, VY, RX, VY + 30, { c: OIL, w: 2 }), sv('rect', { x: RX - 12, y: VY + 30, width: 24, height: 40, fill: 'none', stroke: INK }), ...arrow(RX - 6, VY + 62, RX + 6, VY + 38, INK, 1), ln(RX, VY + 70, RX, TY - 6, { c: OIL, w: 1.5, d: '4 3' }));
  k.push(sv('path', { d: `M${RX + 12},${VY + 48} l8,-4 l-8,-4 l8,-4 l-8,-4`, fill: 'none', stroke: INK }));
  for (let i = 0; i < 3; i++) k.push(sv('rect', { x: VX - 40 + i * 28, y: VY - 18, width: 28, height: 36, fill: i === 1 ? '#2a3340' : 'none', stroke: INK }));
  k.push(...arrow(VX - 8, VY + 12, VX - 8, VY - 12, INK, 1), ...arrow(VX + 4, VY - 12, VX + 4, VY + 12, INK, 1));
  k.push(ln(VX + 44, VY, MX - 22, VY, { c: OIL, w: 2.5 }), ln(VX + 2, VY + 18, VX + 2, TY - 6, { c: OIL, w: 1.5, d: '4 3' }));
  k.push(sv('circle', { cx: MX, cy: MY, r: 22, fill: 'none', stroke: INK, 'stroke-width': 2 }), sv('polygon', { points: `${MX - 20},${MY} ${MX - 8},${MY - 8} ${MX - 8},${MY + 8}`, fill: INK }), ln(MX + 22, MY, MX + 44, MY, { c: STEEL, w: 4 }));
  k.push(ln(MX, MY + 22, MX, TY - 6, { c: OIL, w: 1.5, d: '4 3' }), ln(TX + 30, TY - 6, MX, TY - 6, { c: OIL, w: 1.5, d: '4 3' }));
  // oil flow: pressure line pump → valve → motor (quick), returns to tank (dashed, slower); motor shaft turns
  const fv = MO.lim(c.ln?.v * 18 || 40, 20, 90);
  k.push(...MO.dots(`M${PX} ${PY - 20} L${PX} ${VY} L${VX - 40} ${VY}`, { n: 3, dur: (PY - 20 - VY + VX - 40 - PX) / fv, r: 2.6, c: OIL, op: 0.95 }), ...MO.dots(`M${VX + 44} ${VY} L${MX - 22} ${VY}`, { n: 2, dur: (MX - 66 - VX) / fv, r: 2.6, c: OIL, op: 0.95 }),
    ...MO.dots(`M${MX} ${MY + 22} L${MX} ${TY - 6} L${TX + 30} ${TY - 6}`, { n: 4, dur: (TY - 28 - MY + MX - TX - 30) / fv * 1.8, r: 2, c: OIL, op: 0.6 }), ...MO.dots(`M${PX} ${TY - 6} L${PX} ${PY + 20}`, { n: 1, dur: (TY - 26 - PY) / fv * 1.8, r: 2, c: OIL, op: 0.6 }));
  k.push(MO.spin(sv('g', {}, ln(MX, MY - 12, MX, MY + 12, { c: STEEL, w: 1.4 })), MX, MY, MO.lim(60 / Math.max(1, c.nm) * 12, 0.8, 6), 1));
  k.push(T(PX + 28, PY + 4, `${fmt(c.Q, 0)} L/min`, { a: 'start', s: 10.5, c: INK, h: 1 }), T(PX + 28, PY + 18, `${fmt(c.Pin, 1)} kW in`, { a: 'start', s: 10, h: 1 }));
  k.push(T((VX + 44 + MX - 22) / 2, VY - 10, `${fmt(st.p, 0)} bar · ${fmt(c.ln.v, 1)} m/s`, { s: 10.5, c: INK, h: 1 }), T(MX, MY - 32, `${fmt(c.nm, 0)} rpm · ${fmt(c.Tm, 0)} N·m`, { s: 10.5, c: INK, h: 1 }));
  k.push(T(TX, TY + 16, 'tank', { s: 10 }), T(RX + 26, VY + 70, 'relief', { a: 'start', s: 10 }), T(VX, VY + 34, 'valve', { s: 10 }), T(TX + 110, TY + 16, `heat ${fmt(c.heat, 1)} kW`, { a: 'start', s: 10.5, c: AMBER, h: 1 }));
  k.push(ii(PX - 32, PY, 'hypump'), ii(RX - 24, VY + 50, 'hyrelief'), ii(VX + 54, VY + 26, 'hyvalve'), ii(MX + 32, MY + 24, 'hymotor'), ii(TX + 46, TY + 12, 'hytank'));
  return mk(600, 280, 'Hydraulic circuit', k);
}

// ---------- accumulator ----------
const STD = [0.16, 0.32, 0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 13, 20, 24, 32, 50];
function accCalc(s) {
  const n = s.proc === 'iso' ? 1 : s.proc === 'poly' ? 1.2 : 1.4, P0 = s.p0 + PATM, P1 = s.p1 + PATM, P2 = s.p2 + PATM;
  const fr = (P0 / P1) ** (1 / n) - (P0 / P2) ** (1 / n), V0 = s.dV / fr;
  return { n, V0, V1: V0 * (P0 / P1) ** (1 / n), V2: V0 * (P0 / P2) ** (1 / n), fr, pick: STD.find(v => v >= V0 * 1.0001) || null, r: P2 / P0, okPre: s.p0 <= 0.9 * s.p1 };
}
function accCard() {
  const st = state('mech.acc', { dV: 1.5, p1: 120, p2: 200, p0: 105, proc: 'adi' });
  const I = { dV: num(st.dV, { min: 0.001 }), p1: num(st.p1, { min: 0 }), p2: num(st.p2, { min: 0 }), p0: num(st.p0, { min: 0 }), proc: sel(st.proc, [['adi', 'Fast (adiabatic, n 1.4): under about 3 minutes'], ['poly', 'In between (n 1.2)'], ['iso', 'Slow (isothermal, n 1.0): leak make-up, hours']]) };
  const ctl = el('div'), out = el('div'), ch = chartBox(), lg = el('div');
  function render() {
    const c = accCalc(st);
    ctl.replaceChildren(controls(field('Oil to deliver ΔV (L)', I.dV), field('Lowest working pressure p1 (bar)', I.p1), field('Highest working pressure p2 (bar)', I.p2), field('Gas pre-charge p0 (bar)', I.p0, 'usually 0.9 × p1'), field('How fast it empties', I.proc)));
    if (!(st.p2 > st.p1 && st.p1 > st.p0)) { out.replaceChildren(verdict('Needs p2 > p1 > p0.', 'bad')); return; }
    out.replaceChildren(tiles(tile('Gas volume needed', fmt(c.V0, 2), 'L', 'accumulator size'), tile('Next standard size', c.pick ? fmt(c.pick, 2) : 'over 50', 'L', c.pick ? '' : 'use several in parallel'), tile('Gas volume at p1 / p2', `${fmt(c.V1, 2)} / ${fmt(c.V2, 2)}`, 'L'), tile('Pressure ratio p2 ÷ p0', fmt(c.r, 2), '', 'bladder: under 4')),
      !c.okPre ? verdict('Pre-charge above 0.9 × p1: the bladder can be pushed into the oil valve at every cycle and wears. Lower p0.', 'warn') : null,
      c.r > 4 ? verdict(`Ratio ${fmt(c.r, 1)} is over 4: the bladder is squeezed too far. Use a piston accumulator or raise p0.`, 'warn') : null,
      note('Danger: an accumulator stays charged when the pump stops. Fit a safety block with a bleed valve and discharge it before work; check pre-charge with nitrogen only, never air or oxygen.'));
    const pts = []; for (let p = st.p0; p <= st.p2 * 1.0001; p += (st.p2 - st.p0) / 40) pts.push([p, c.V0 - c.V0 * ((st.p0 + PATM) / (p + PATM)) ** (1 / c.n)]);
    lg.replaceChildren(lineChart(ch.svg, [{ label: 'Oil stored', pts }], { xlab: 'Pressure (bar)', ylab: 'Oil in the accumulator (L)', H: 160, ylo: 0, marks: [{ x: st.p1, label: 'p1' }, { x: st.p2, label: 'p2' }] }) || '');
  }
  bind('mech.acc', st, I, render); render();
  return card('Accumulator', 'bladder accumulator size from the oil you need', ctl, out, h4('Oil stored against pressure'), ch.node, lg,
    note('Gas law p·Vⁿ = constant in absolute pressure: V0 = ΔV ÷ ((P0/P1)^(1/n) − (P0/P2)^(1/n)). Fast discharge is nearly adiabatic and needs a bigger accumulator than slow.'));
}

// ---------- pneumatic cylinder ----------
function pneuCalc(s) {
  const A = area(s.D), Aa = A - area(s.d), p = s.p * 0.1, Fe = p * A, Fr = p * Aa, Fef = Fe * 0.9;
  const ratio = (s.p + PATM) / PATM, Vc = (A * s.stroke + (s.act === 'double' ? Aa * s.stroke : 0)) / 1e6, Vt = s.act === 'double' ? 2 * Math.PI * (s.tube / 2) ** 2 * s.tl * 1000 / 1e6 : Math.PI * (s.tube / 2) ** 2 * s.tl * 1000 / 1e6; // litres
  const NLc = (Vc + Vt) * ratio, NLm = NLc * s.cpm, peak = A * s.stroke / 1e6 * ratio / s.t * 60;
  const Pc = s.p + 1 + PATM, n = 1.4, kWper = n / (n - 1) * PATM * 1e5 * (1 / 60) * ((Pc / PATM) ** ((n - 1) / n) - 1) / 0.65 / 1000; // kW per Nm³/min
  const kW = kWper * NLm / 1000;
  return { A, Aa, Fe, Fr, Fef, ratio, NLc, NLm, peak, kW, cost: kW * s.hours * s.price, lr: s.load / Fef, v: s.stroke / s.t / 1000, kWper };
}
const NPRE = {
  grip: { name: 'Gripper', D: 25, d: 10, p: 6, stroke: 50, cpm: 30, load: 150, t: 0.3, act: 'double', tube: 4, tl: 1.5, hours: 4000, price: 0.25 },
  press: { name: 'Press-in station', D: 80, d: 25, p: 6, stroke: 100, cpm: 10, load: 2000, t: 1, act: 'double', tube: 8, tl: 2, hours: 4000, price: 0.25 },
  gate: { name: 'Gate or flap', D: 50, d: 20, p: 6, stroke: 300, cpm: 4, load: 400, t: 2, act: 'double', tube: 6, tl: 3, hours: 2000, price: 0.25 },
  pick: { name: 'Fast pick-and-place', D: 32, d: 12, p: 6, stroke: 100, cpm: 60, load: 100, t: 0.25, act: 'double', tube: 4, tl: 1, hours: 6000, price: 0.25 },
  clamp: { name: 'Single-acting clamp', D: 63, d: 20, p: 6, stroke: 25, cpm: 5, load: 1200, t: 0.5, act: 'single', tube: 6, tl: 2, hours: 2000, price: 0.25 },
};
function pneuCard() {
  const st = state('mech.pneu', Object.assign({ preset: 'grip' }, NPRE.grip));
  const I = { D: num(st.D, { min: 1 }), d: num(st.d, { min: 0 }), p: num(st.p, { min: 0 }), stroke: num(st.stroke, { min: 1 }), cpm: num(st.cpm, { min: 0 }), load: num(st.load, { min: 0 }), t: num(st.t, { min: 0.01 }), act: sel(st.act, [['double', 'Double acting'], ['single', 'Single acting (spring return)']]),
    tube: num(st.tube, { min: 0.5 }), tl: num(st.tl, { min: 0 }), hours: num(st.hours, { min: 0 }), price: num(st.price, { min: 0 }) };
  const ctl = el('div'), out = el('div');
  function render() {
    const c = pneuCalc(st);
    ctl.replaceChildren(controls(field('Bore D (mm)', I.D), field('Rod d (mm)', I.d), field('Pressure (bar)', I.p, 'gauge, at the cylinder'), field('Stroke (mm)', I.stroke), field('Type', I.act), field('Load to move (N)', I.load), field('Stroke time (s)', I.t), field('Cycles per minute', I.cpm),
      field('Tube bore to the valve (mm)', I.tube), field('Tube length (m)', I.tl, 'each way'), field('Running hours per year', I.hours), field('Electricity price (per kWh)', I.price)));
    out.replaceChildren(tiles(tile('Force out / in', `${fmt(c.Fe, 0)} / ${fmt(c.Fr, 0)}`, 'N', 'theoretical p·A'), tile('Load ratio', fmt(c.lr * 100, 0), '%', 'aim ≤ 70% moving, ≤ 85% clamping'), tile('Air per cycle', fmt(c.NLc, 2), 'NL', 'free air, with tubes'),
      tile('Air use', fmt(c.NLm, 0), 'NL/min', `${fmt(c.NLm / 1000, 3)} Nm³/min`), tile('Peak flow while moving', fmt(c.peak, 0), 'NL/min', 'pick a valve rated 1.5 × this'), tile('Piston speed', fmt(c.v, 2), 'm/s', 'cushion over 0.5 m/s'),
      tile('Compressor power', fmt(c.kW, 2), 'kW', `${fmt(c.kWper, 1)} kW per Nm³/min`), tile('Running cost', fmt(c.cost, 0), 'per year', `${fmt(st.hours, 0)} h at ${fmt(st.price, 2)}`)),
      c.lr > 0.85 ? verdict(`Load uses ${fmt(c.lr * 100, 0)}% of the force: it may stall or move jerkily. Bigger bore or higher pressure.`, 'bad') : c.lr > 0.7 ? verdict(`Load ratio ${fmt(c.lr * 100, 0)}%: fine for clamping, slow and jerky for moving loads.`, 'warn') : null,
      note('Compressed air costs about ten times the electricity of the work it does: leaks of 20–30% are common. Fix leaks, use the lowest pressure that works and shorten tubes.'));
  }
  bind('mech.pneu', st, I, render); render();
  return card('Pneumatic cylinder', 'force, load ratio, air use and running cost', presetRow('mech.pneu', st, I, NPRE, render, 'Use (sets bore, stroke and cycle)'), ctl, out,
    note('Free air per cycle = swept volume × (p + 1.013) ÷ 1.013, both strokes for double acting, plus the tubes. Compressor power from adiabatic compression to the supply pressure + 1 bar with 65% overall efficiency (typical screw compressor: 6–7 kW per Nm³/min at 7 bar).'));
}

function refCard() {
  return card('Fluid power reference', 'oils, pressures, velocities and safety',
    h4('Hydraulic oil viscosity (VI ≈ 100)'),
    table(['Grade', 'cSt at 40 °C', 'cSt at 100 °C', 'Use'], [['ISO VG 22', '22', '4.3', 'cold climates, small machines'], ['ISO VG 32', '32', '5.4', 'indoor industrial'], ['ISO VG 46', '46', '6.8', 'general and mobile, the most common'], ['ISO VG 68', '68', '8.7', 'hot climates, heavy duty']]),
    h4('Typical pressures'),
    table(['System', 'Pressure'], [['Pneumatics (factory air)', '6–8 bar'], ['Industrial hydraulics', '70–250 bar'], ['Mobile hydraulics', '200–350 bar'], ['Presses and jacks', '350–700 bar']]),
    h4('Line velocities (hydraulic)'),
    table(['Line', 'Velocity'], [['Suction', '0.6–1.2 m/s'], ['Return', '1.5–3 m/s'], ['Pressure, to 100 bar', '3–4 m/s'], ['Pressure, over 200 bar', '5–6 m/s']]),
    h4('Good practice and safety'),
    list(['Cleanliness: most hydraulic failures are dirt. Aim for ISO 4406 17/15/12 for valves, 16/14/11 for servo and proportional valves.', 'Keep oil at 40–60 °C: every 10 °C over 60 °C roughly halves oil life.', 'Never feel for leaks by hand: a pin-hole jet injects oil through skin and needs surgery.',
      'Lower loads and discharge accumulators before work; trapped pressure can remain in cylinders with check valves.', 'Pneumatics: fit soft-start and dump valves; exhaust silencers; never point air at skin.']),
    note('Formulas from standard fluid power practice (ISO 4413 hydraulic and ISO 4414 pneumatic safety); viscosities typical of mineral oils.'));
}

$('#view-fluid')?.replaceChildren(grid(col(cylCard(), accCard(), pneuCard()), col(pumpCard(), refCard())));
window.CMS.fluid = { cylCalc, pumpCalc, lineCalc, visc, accCalc, pneuCalc };

})();
